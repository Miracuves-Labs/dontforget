"use client";
import { useEffect, useState, FormEvent, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, TaskItem, ListItem } from "@/lib/api";

function dueInfo(due: string | null): { label: string; cls: string } | null {
  if (!due) return null;
  const d = new Date(due);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { label: `${Math.abs(diff)}d overdue`, cls: "chip-due overdue" };
  if (diff === 0) return { label: "Today", cls: "chip-due today" };
  if (diff === 1) return { label: "Tomorrow", cls: "chip-due today" };
  if (diff < 7) return { label: `In ${diff}d`, cls: "chip-due" };
  return { label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }), cls: "chip-due" };
}

export default function TasksView() {
  return (
    <Suspense fallback={<div className="skeleton pulse" style={{ height: 40, width: 220, borderRadius: "var(--r-sm)" }} />}>
      <TasksViewInner />
    </Suspense>
  );
}

function TasksViewInner() {
  const router = useRouter();
  const params = useSearchParams();
  const listId = params.get("listId");
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [list, setList] = useState<ListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newContent, setNewContent] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!listId) { setLoading(false); return; }
    Promise.all([api.getTasks(listId), api.getLists()])
      .then(([tr, lr]) => {
        setTasks(tr.data ?? []);
        const found = (lr.data ?? []).find((l) => l.id === listId);
        setList(found ?? null);
        setTitleDraft(found?.name ?? "");
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [listId]);

  useEffect(() => {
    if (editingTitle) titleRef.current?.focus();
  }, [editingTitle]);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!newContent.trim() || !listId) return;
    const temp: TaskItem = { id: "t" + Date.now(), listId, content: newContent.trim(), notes: null, completed: false, completedAt: null, dueDate: null, priority: null, sortOrder: tasks.length, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), tags: [] };
    setTasks((prev) => [...prev, temp]);
    setNewContent("");
    api.createTask({ content: temp.content, listId }).catch(() => {});
  };

  const handleToggle = (task: TaskItem) => {
    setTasks((prev) => prev.map((t) => t.id === task.id ? { ...task, completed: !task.completed } : t));
    api.updateTask(task.id, { completed: !task.completed }).catch(() => {});
  };

  const handleDelete = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    api.deleteTask(id).catch(() => {});
  };

  const cyclePriority = (task: TaskItem) => {
    const next = (task.priority ?? 0) >= 3 ? 0 : (task.priority ?? 0) + 1;
    setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, priority: next || null } : t));
    api.updateTask(task.id, { priority: next || undefined }).catch(() => {});
  };

  const saveTitle = () => {
    if (!list) return;
    const name = titleDraft.trim() || list.name;
    setEditingTitle(false);
    if (name === list.name) return;
    setList({ ...list, name });
    api.updateList(list.id, { name }).catch(() => setError("Failed to rename list"));
  };

  if (!listId) {
    return (
      <div className="notion-empty">
        <div style={{ fontSize: 32, marginBottom: 8, opacity: 0.4 }}>{"\u{1f448}"}</div>
        <p>Select a list from the sidebar to view its tasks.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div>
        <div className="skeleton pulse" style={{ height: 36, width: 220, marginBottom: 4, borderRadius: "var(--r-sm)" }} />
        <div className="skeleton pulse" style={{ height: 14, width: 100, marginBottom: 24 }} />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="skeleton pulse" style={{ height: 32, marginBottom: 2, borderRadius: "var(--r-sm)" }} />
        ))}
      </div>
    );
  }

  const incomplete = tasks.filter((t) => !t.completed);
  const complete = tasks.filter((t) => t.completed);
  const listName = list?.name || "Untitled";
  const listEmoji = list?.emoji || "\u{1f4cb}";

  const renderTask = (task: TaskItem) => {
    const di = dueInfo(task.dueDate);
    return (
      <div key={task.id} className="notion-block">
        <div className="notion-drag">{"\u2234\u2234"}</div>
        <div className={"pri-dot pri-" + (task.priority || 1)} onClick={() => cyclePriority(task)} title="Click to set priority" />
        <div className={"notion-checkbox" + (task.completed ? " checked" : "")} onClick={() => handleToggle(task)} />
        <div className="notion-block-content" style={{ textDecoration: task.completed ? "line-through" : "none", color: task.completed ? "var(--ink-quiet)" : "var(--ink)" }}>
          {task.content}
          {!task.completed && (di || (task.tags && task.tags.length > 0)) && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 5, marginLeft: 8, verticalAlign: "middle" }}>
              {di && <span className={"chip " + di.cls}>{di.label}</span>}
              {task.tags.map((tg) => (
                <span key={tg.id} className="chip chip-tag" style={tg.color ? { color: tg.color } : undefined}>
                  {tg.color && <span className="chip-dot" style={{ background: tg.color }} />}
                  {tg.name}
                </span>
              ))}
            </div>
          )}
        </div>
        <button className="notion-delete" onClick={() => handleDelete(task.id)}>{"\u00d7"}</button>
      </div>
    );
  };

  return (
    <div>
      {list?.cover && (
        <div className="page-cover-wrap" style={{ marginBottom: 8 }}>
          <img className="page-cover" src={list.cover} alt="" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
        </div>
      )}

      <div className="notion-breadcrumb">
        <button onClick={() => router.push("/dashboard")} style={{ cursor: "pointer", color: "var(--ink-tertiary)", border: "none", background: "none", padding: "3px 6px", borderRadius: "var(--r-sm)", fontSize: 13, fontFamily: "inherit", transition: "background 0.12s" }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = "var(--ui-hover)"}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = "none"}>
          Don{"\u2019"}t Forget
        </button>
        <span className="notion-sep">/</span>
        <span style={{ color: "var(--ink-tertiary)", padding: "3px 6px" }}>{listEmoji} {listName}</span>
      </div>

      <div style={{ fontSize: 56, lineHeight: 1, marginTop: 8, marginBottom: 4 }}>{listEmoji}</div>

      {editingTitle ? (
        <input ref={titleRef} className="notion-title-input" value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => { if (e.key === "Enter") saveTitle(); if (e.key === "Escape") { setTitleDraft(listName); setEditingTitle(false); } }} placeholder="Untitled" />
      ) : (
        <div className="notion-title" style={{ cursor: "text" }} onClick={() => setEditingTitle(true)} title="Click to rename">{listName}</div>
      )}
      <div style={{ fontSize: 13, color: "var(--ink-tertiary)", marginBottom: 16 }}>
        {incomplete.length} open {incomplete.length === 1 ? "task" : "tasks"}{complete.length > 0 ? `, ${complete.length} completed` : ""}
      </div>

      {error && (
        <div style={{ padding: "8px 12px", background: "var(--danger-subtle)", color: "var(--danger)", borderRadius: "var(--r-sm)", fontSize: 14, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>{error}</span>
          <button onClick={() => setError("")} style={{ padding: "2px 8px", fontSize: 12, color: "var(--danger)", cursor: "pointer", background: "none", border: "none" }}>Dismiss</button>
        </div>
      )}

      <form onSubmit={handleCreate} style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 8, padding: "6px 2px", borderRadius: "var(--r-sm)", cursor: "text", marginLeft: -2 }}
        onClick={(e) => { if (e.target === e.currentTarget) (e.currentTarget.querySelector("input") as HTMLInputElement)?.focus(); }}>
        <div style={{ width: 24, display: "flex", justifyContent: "center" }}>
          <div style={{ width: 16, height: 16, borderRadius: "var(--r-sm)", border: "1.5px solid var(--ink-quiet)" }} />
        </div>
        <input className="notion-inline" style={{ flex: 1, padding: "4px 0", fontSize: 16 }} placeholder="Add a task..." value={newContent} onChange={(e) => setNewContent(e.target.value)} />
      </form>

      {incomplete.length === 0 && complete.length === 0 ? (
        <div className="notion-empty">
          <div style={{ fontSize: 36, marginBottom: 8, opacity: 0.4 }}>{"\u{1f4dd}"}</div>
          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 4, color: "var(--ink)" }}>No tasks yet</h3>
          <p>Type above to add your first task to this list.</p>
        </div>
      ) : (
        <div>
          {incomplete.map(renderTask)}
          {complete.length > 0 && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "16px 2px 6px", cursor: "pointer" }}
                onClick={() => {
                  const sec = document.querySelector(".completed-section") as HTMLElement | null;
                  if (sec) sec.style.display = sec.style.display === "none" ? "block" : "none";
                }}>
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ color: "var(--ink-tertiary)" }}>
                  <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-tertiary)" }}>Completed</span>
                <span style={{ fontSize: 13, color: "var(--ink-quiet)" }}>{complete.length}</span>
              </div>
              <div className="completed-section">
                {complete.map(renderTask)}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
