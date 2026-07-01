"use client";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { api, ListItem } from "@/lib/api";
import { useRealtime, RealtimeEvent } from "@/lib/useRealtime";
import CommandPalette from "./CommandPalette";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [lists, setLists] = useState<ListItem[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const currentListId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("listId") : null;
  const currentView = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("view") : null;

  const fetchLists = useCallback(() => {
    api.getLists().then((res) => {
      setLists(res.data ?? []);
      setAuthLoading(false);
    }).catch(() => setAuthLoading(false));
  }, []);

  useRealtime(useCallback((event: RealtimeEvent, payload: any) => {
    if (event === "list:created" && payload) {
      setLists((prev) => prev.some((l) => l.id === payload.id) ? prev : [...prev, payload]);
    } else if (event === "list:updated" && payload?.id) {
      setLists((prev) => prev.map((l) => l.id === payload.id ? { ...l, ...payload } : l));
    } else if (event === "list:deleted" && payload?.id) {
      setLists((prev) => prev.filter((l) => l.id !== payload.id));
    } else if (event.startsWith("task:") ) {
      fetchLists();
    }
  }, [fetchLists]));

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      fetchLists();
    } else {
      api.demoSignIn().then((res) => {
        if (res.success && res.data) {
          localStorage.setItem("token", res.data.token);
          localStorage.setItem("user", JSON.stringify(res.data.user));
          fetchLists();
        }
      }).catch(() => setAuthLoading(false));
    }
  }, [fetchLists]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        router.push("/dashboard?new=1");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const favorites = lists.filter((l) => l.isFavorite);
  const otherLists = lists.filter((l) => !l.isFavorite);

  const navItem = (key: string, emoji: string, label: string, href: string, badge?: number) => {
    const isActive = (key === "home" && !currentListId && !currentView && (pathname === "/dashboard" || pathname === "/dashboard/"))
      || (key !== "home" && currentView === key)
      || (currentListId === key);
    return (
      <button key={key} className={"sidebar-item" + (isActive ? " active" : "")} onClick={() => router.push(href)}>
        <span className="sidebar-emoji">{emoji}</span>
        <span className="sidebar-text">{label}</span>
        {badge !== undefined && badge > 0 && <span style={{ fontSize: 11, color: "var(--ink-tertiary)", marginLeft: "auto" }}>{badge}</span>}
      </button>
    );
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "var(--ui-canvas)" }}>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} lists={lists} />
      <aside className="sidebar">
        <div className="sidebar-hdr">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" style={{ flexShrink: 0 }}>
            <rect x="1" y="1" width="18" height="18" rx="5" fill="var(--accent)"/>
            <path d="M5.5 10.5l3 3 6-6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>Don{"\u2019"}t Forget</span>
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" style={{ marginLeft: "auto", color: "var(--ink-tertiary)" }}>
            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div className="sidebar-scroll">
          <button className="sidebar-item" onClick={() => setPaletteOpen(true)} style={{ marginBottom: 4 }}>
            <span className="sidebar-emoji">{"\u{1f50d}"}</span>
            <span className="sidebar-text" style={{ color: "var(--ink-tertiary)" }}>Search</span>
            <span className="cmdk-kbd" style={{ marginLeft: "auto" }}>{"\u2318"}K</span>
          </button>
          <div className="sidebar-label">Private</div>
          {navItem("home", "\u{1f3e0}", "Home", "/dashboard")}
          {navItem("today", "\u{1f4c5}", "Today", "/dashboard?view=today")}
          {navItem("upcoming", "\u{1f4c6}", "Upcoming", "/dashboard?view=upcoming")}
          {navItem("important", "\u2b50", "Important", "/dashboard?view=important")}

          {favorites.length > 0 && <div className="sidebar-label">Favorites</div>}
          {favorites.map((list) => {
            const isActive = list.id === currentListId;
            return (
              <button key={list.id} className={"sidebar-item" + (isActive ? " active" : "")} onClick={() => router.push("/dashboard/tasks?listId=" + list.id)}>
                <span className="sidebar-emoji">{list.emoji || "\u{1f4cb}"}</span>
                <span className="sidebar-text">{list.name}</span>
                {list.openTaskCount > 0 && <span style={{ fontSize: 11, color: "var(--ink-tertiary)", marginLeft: "auto" }}>{list.openTaskCount}</span>}
              </button>
            );
          })}
          <div className="sidebar-label">Lists</div>
          {authLoading ? (
            <div style={{ padding: "6px 8px" }}>
              <div className="skeleton pulse" style={{ height: 26, marginBottom: 2 }} />
              <div className="skeleton pulse" style={{ height: 26, marginBottom: 2 }} />
              <div className="skeleton pulse" style={{ height: 26 }} />
            </div>
          ) : otherLists.length === 0 && favorites.length === 0 ? (
            <button className="sidebar-item" onClick={() => router.push("/dashboard?new=1")} style={{ color: "var(--ink-tertiary)", fontStyle: "italic" }}>
              <span className="sidebar-emoji" style={{ color: "var(--ink-quiet)" }}>+</span>
              <span className="sidebar-text">Add a list</span>
            </button>
          ) : (
            otherLists.map((list) => {
              const isActive = list.id === currentListId;
              return (
                <button key={list.id} className={"sidebar-item" + (isActive ? " active" : "")} onClick={() => router.push("/dashboard/tasks?listId=" + list.id)}>
                  <span className="sidebar-emoji">{list.emoji || "\u{1f4cb}"}</span>
                  <span className="sidebar-text">{list.name}</span>
                  {list.openTaskCount > 0 && <span style={{ fontSize: 11, color: "var(--ink-tertiary)", marginLeft: "auto" }}>{list.openTaskCount}</span>}
                </button>
              );
            })
          )}
        </div>
        <div style={{ padding: "6px", borderTop: "1px solid var(--ui-border)" }}>
          <button onClick={() => router.push("/dashboard?new=1")} className="sidebar-item" style={{ margin: 0 }}>
            <span className="sidebar-emoji" style={{ color: "var(--ink-tertiary)" }}>+</span>
            <span className="sidebar-text" style={{ color: "var(--ink-tertiary)" }}>New list</span>
            <span className="cmdk-kbd" style={{ marginLeft: "auto" }}>{"\u2318"}N</span>
          </button>
        </div>
      </aside>
      <main className="page-area">
        <div className="topbar">
          <button className="topbar-btn" onClick={() => router.push("/dashboard")}>
            Don{"\u2019"}t Forget
          </button>
          {currentListId && lists.filter((l) => l.id === currentListId).map((l) => (
            <span key={l.id}><span className="topbar-sep">/</span><span style={{ color: "var(--ink)", padding: "3px 6px" }}>{l.emoji || "\u{1f4cb}"} {l.name}</span></span>
          ))}
          <button className="topbar-btn tip" data-tip="Search (Cmd+K)" onClick={() => setPaletteOpen(true)} style={{ marginLeft: "auto", padding: "4px 8px" }}>
            {"\u{1f50d}"}
          </button>
        </div>
        <div className="notion-page">{children}</div>
      </main>
    </div>
  );
}
