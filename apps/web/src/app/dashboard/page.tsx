"use client";
import { useEffect, useState, FormEvent, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ListItem } from "@/lib/api";
import SmartView from "./tasks/smart-view";

function DashboardHome() {
  const router = useRouter();
  const params = useSearchParams();
  const showNew = params.get("new") === "1";
  const view = params.get("view");
  const [lists, setLists] = useState<ListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(showNew);

  useEffect(() => {
    api.getLists().then((res) => {
      setLists(res.data ?? []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => { setShowCreate(showNew); }, [showNew]);

  const userName = (() => {
    try { const u = JSON.parse(localStorage.getItem("user") || "{}"); return u.name || "there"; } catch { return "there"; }
  })();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await api.createList({ name: newName.trim(), emoji: "\u{1f4cb}" });
      setLists((prev) => [res.data!, ...prev]);
      setNewName("");
      setShowCreate(false);
      router.push("/dashboard/tasks?listId=" + res.data!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create list");
    } finally { setCreating(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this list and all its tasks?")) return;
    try {
      await api.deleteList(id);
      setLists((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete list");
    }
  };

  const favorites = lists.filter((l) => l.isFavorite);
  const recent = [...lists].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 6);
  const totalOpen = lists.reduce((s, l) => s + l.openTaskCount, 0);

  if (view) {
    return (
      <Suspense fallback={<div className="skeleton pulse" style={{ height: 40, width: 220, borderRadius: "var(--r-sm)" }} />}>
        <SmartView />
      </Suspense>
    );
  }

  if (loading) {
    return (
      <div>
        <div className="skeleton pulse" style={{ height: 32, width: 280, marginBottom: 8, borderRadius: "var(--r-sm)" }} />
        <div className="skeleton pulse" style={{ height: 16, width: 160, marginBottom: 32 }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="skeleton pulse" style={{ height: 80, borderRadius: "var(--r-md)" }} />)}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-0.02em", color: "var(--ink)", marginBottom: 6 }}>
        {greeting}, {userName.split(" ")[0]}.
      </div>
      <div style={{ fontSize: 15, color: "var(--ink-tertiary)", marginBottom: 32 }}>
        {totalOpen > 0 ? `You have ${totalOpen} open task${totalOpen === 1 ? "" : "s"} across ${lists.length} list${lists.length === 1 ? "" : "s"}.` : "You're all caught up. Nothing open right now."}
      </div>

      {error && (
        <div style={{ padding: "8px 12px", background: "var(--danger-subtle)", color: "var(--danger)", borderRadius: "var(--r-sm)", fontSize: 14, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>{error}</span>
          <button onClick={() => setError("")} style={{ padding: "2px 8px", fontSize: 12, color: "var(--danger)", cursor: "pointer", background: "none", border: "none" }}>Dismiss</button>
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} style={{ marginBottom: 24, display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", background: "var(--ui-sidebar)", border: "1px solid var(--ui-border)", borderRadius: "var(--r-md)" }}>
          <span style={{ fontSize: 18 }}>{("\u{1f4cb}")}</span>
          <input autoFocus className="notion-inline" style={{ flex: 1, padding: "4px 0", fontSize: 15 }} placeholder="Name your new list..." value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button type="button" className="btn btn-ghost" onClick={() => { setShowCreate(false); setNewName(""); }}>Cancel</button>
          <button type="submit" disabled={creating || !newName.trim()} className="btn btn-primary" style={{ padding: "5px 12px", fontSize: 13 }}>{creating ? "..." : "Create"}</button>
        </form>
      )}

      {favorites.length > 0 && (
        <>
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--ink-tertiary)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 10 }}>Favorites</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 32 }}>
            {favorites.map((list) => (
              <div key={list.id} className="home-card" onClick={() => router.push("/dashboard/tasks?listId=" + list.id)}>
                <div className="home-card-head">
                  <span className="home-card-emoji">{list.emoji || "\u{1f4cb}"}</span>
                  <span className="home-card-name">{list.name}</span>
                  {list.openTaskCount > 0 && <span className="home-count-pill">{list.openTaskCount}</span>}
                </div>
                <div className="home-card-meta">{list.openTaskCount} of {list.taskCount} open</div>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ fontSize: 11, fontWeight: 600, color: "var(--ink-tertiary)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 10 }}>All lists</div>
      {lists.length === 0 ? (
        <div className="notion-empty">
          <div style={{ fontSize: 40, marginBottom: 8, opacity: 0.5 }}>{"\u{1f4cb}"}</div>
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4, color: "var(--ink)" }}>No lists yet</h3>
          <p style={{ marginBottom: 16 }}>Create your first list to start organizing your tasks.</p>
          <button onClick={() => setShowCreate(true)} className="btn btn-primary" style={{ fontSize: 14 }}>Create a list</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {recent.map((list) => (
            <div key={list.id} onClick={() => router.push("/dashboard/tasks?listId=" + list.id)}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 6px", borderRadius: "var(--r-sm)", cursor: "pointer", transition: "background 0.1s", position: "relative" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--ui-hover)"; const del = (e.currentTarget as HTMLElement).querySelector(".del-btn") as HTMLElement; if (del) del.style.opacity = "1"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; const del = (e.currentTarget as HTMLElement).querySelector(".del-btn") as HTMLElement; if (del) del.style.opacity = "0"; }}>
              <span style={{ fontSize: 18, width: 24, textAlign: "center", lineHeight: 1.2 }}>{list.emoji || "\u{1f4cb}"}</span>
              <span style={{ flex: 1, fontSize: 15, color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{list.name}</span>
              {list.openTaskCount > 0 && <span className="chip">{list.openTaskCount} open</span>}
              {list.isFavorite && <span style={{ fontSize: 12, color: "#d97706" }}>{"\u2605"}</span>}
              <button className="del-btn" onClick={(e) => { e.stopPropagation(); handleDelete(list.id); }} style={{ padding: "2px 6px", fontSize: 14, color: "var(--ink-quiet)", cursor: "pointer", background: "none", border: "none", opacity: 0, transition: "opacity 0.12s" }}>{"\u00d7"}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="skeleton pulse" style={{ height: 40, width: 280, borderRadius: "var(--r-sm)" }} />}>
      <DashboardHome />
    </Suspense>
  );
}
