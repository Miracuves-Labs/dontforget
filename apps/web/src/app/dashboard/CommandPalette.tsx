"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { api, ListItem, SearchResult, SemanticResult } from "@/lib/api";

interface Props {
  open: boolean;
  onClose: () => void;
  lists: ListItem[];
}

interface ActionItem {
  type: "action";
  id: string;
  label: string;
  icon: string;
  hint: string;
  run: () => void;
}
interface ResultItem {
  type: "list" | "task";
  id: string;
  label: string;
  icon: string;
  meta?: string;
  run: () => void;
}
type Item = ActionItem | ResultItem;

export default function CommandPalette({ open, onClose, lists }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [results, setResults] = useState<SearchResult | null>(null);
  const [semantic, setSemantic] = useState<SemanticResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setResults(null);
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
      if (e.key === "Enter") { e.preventDefault(); const a = items.length === 0 ? 0 : Math.min(active, items.length - 1); items[a]?.run(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!query.trim()) { setResults(null); setSemantic([]); return; }
    setLoading(true);
    const t = setTimeout(() => {
      Promise.all([
        api.search(query.trim()).catch(() => null),
        api.aiSearch(query.trim()).then((r) => r.results).catch(() => []),
      ]).then(([r, s]) => {
        setResults(r);
        setSemantic(s ?? []);
        setLoading(false);
      });
    }, 150);
    return () => clearTimeout(t);
  }, [query]);

  if (!open) return null;

  const actions: ActionItem[] = [
    { type: "action", id: "new-list", label: "New list", icon: "\u2795", hint: "Create", run: () => { onClose(); router.push("/dashboard?new=1"); } },
    { type: "action", id: "go-home", label: "Go to Home", icon: "\u{1f3e0}", hint: "Navigate", run: () => { onClose(); router.push("/dashboard"); } },
  ];

  const searchLists: ResultItem[] = (results?.lists ?? []).map((l) => ({
    type: "list", id: l.id, label: l.name, icon: l.emoji || "\u{1f4cb}",
    run: () => { onClose(); router.push("/dashboard/tasks?listId=" + l.id); },
  }));
  const searchTasks: ResultItem[] = (results?.tasks ?? []).map((t) => ({
    type: "task", id: t.id, label: t.content, icon: t.completed ? "\u2705" : "\u2610",
    meta: t.listName, run: () => { onClose(); router.push("/dashboard/tasks?listId=" + t.listId); },
  }));
  const semanticTasks: ResultItem[] = semantic.slice(0, 5).map((t) => ({
    type: "task", id: "ai-" + t.taskId, label: t.content, icon: "\u{1f9e0}",
    meta: t.listName, run: () => { onClose(); router.push("/dashboard/tasks?listId=" + t.listId); },
  }));

  const quickLists: ResultItem[] = lists.slice(0, 5).map((l) => ({
    type: "list", id: l.id, label: l.name, icon: l.emoji || "\u{1f4cb}",
    meta: l.openTaskCount > 0 ? String(l.openTaskCount) : undefined,
    run: () => { onClose(); router.push("/dashboard/tasks?listId=" + l.id); },
  }));

  const hasQuery = query.trim().length > 0;
  let items: Item[] = [];
  if (hasQuery) {
    items = [...searchLists, ...searchTasks, ...semanticTasks];
  } else {
    items = [...actions, ...quickLists];
  }
  const safeActive = items.length === 0 ? 0 : Math.min(active, items.length - 1);

  return (
    <div className="cmdk-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="cmdk">
        <input ref={inputRef} className="cmdk-input" placeholder="Search lists and tasks, or jump to..." value={query} onChange={(e) => setQuery(e.target.value)} />
        <div ref={listRef} className="cmdk-list">
          {items.length === 0 ? (
            <div className="cmdk-empty">{loading ? "Searching..." : "No results found."}</div>
          ) : hasQuery ? (
            <>
              {searchLists.length > 0 && <div className="cmdk-section">Lists</div>}
              {searchLists.map((it, i) => (
                <div key={"l" + it.id} className={"cmdk-item" + (i === safeActive ? " active" : "")} onMouseEnter={() => setActive(i)} onClick={it.run}>
                  <span className="cmdk-icon">{it.icon}</span>
                  <span className="cmdk-text">{it.label}</span>
                </div>
              ))}
              {searchTasks.length > 0 && <div className="cmdk-section">Tasks</div>}
              {searchTasks.map((it, i) => {
                const idx = searchLists.length + i;
                return (
                  <div key={"t" + it.id} className={"cmdk-item" + (idx === safeActive ? " active" : "")} onMouseEnter={() => setActive(idx)} onClick={it.run}>
                    <span className="cmdk-icon">{it.icon}</span>
                    <span className="cmdk-text">{it.label}</span>
                    {it.meta && <span className="cmdk-meta">in {it.meta}</span>}
                  </div>
                );
              })}
              {semanticTasks.length > 0 && <div className="cmdk-section">{"\u{1f9e0} Matches by meaning (AI)"}</div>}
              {semanticTasks.map((it, i) => {
                const idx = searchLists.length + searchTasks.length + i;
                return (
                  <div key={"s" + it.id} className={"cmdk-item" + (idx === safeActive ? " active" : "")} onMouseEnter={() => setActive(idx)} onClick={it.run}>
                    <span className="cmdk-icon">{it.icon}</span>
                    <span className="cmdk-text">{it.label}</span>
                    {it.meta && <span className="cmdk-meta">in {it.meta}</span>}
                  </div>
                );
              })}
            </>
          ) : (
            <>
              <div className="cmdk-section">Quick actions</div>
              {actions.map((it, i) => (
                <div key={it.id} className={"cmdk-item" + (i === safeActive ? " active" : "")} onMouseEnter={() => setActive(i)} onClick={it.run}>
                  <span className="cmdk-icon">{it.icon}</span>
                  <span className="cmdk-text">{it.label}</span>
                  <span className="cmdk-kbd">{it.hint}</span>
                </div>
              ))}
              {quickLists.length > 0 && <div className="cmdk-section">Jump to list</div>}
              {quickLists.map((it, i) => {
                const idx = actions.length + i;
                return (
                  <div key={"q" + it.id} className={"cmdk-item" + (idx === safeActive ? " active" : "")} onMouseEnter={() => setActive(idx)} onClick={it.run}>
                    <span className="cmdk-icon">{it.icon}</span>
                    <span className="cmdk-text">{it.label}</span>
                    {it.meta && <span className="cmdk-meta">{it.meta} open</span>}
                  </div>
                );
              })}
            </>
          )}
        </div>
        <div className="cmdk-foot">
          <span><span className="cmdk-kbd">{"\u2191"}</span> <span className="cmdk-kbd">{"\u2193"}</span> navigate</span>
          <span><span className="cmdk-kbd">{"\u21b5"}</span> select</span>
          <span><span className="cmdk-kbd">esc</span> close</span>
        </div>
      </div>
    </div>
  );
}
