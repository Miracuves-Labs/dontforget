"use client";
import { useEffect, useState, Suspense } from "react";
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

export default function SmartView() {
  return (
    <Suspense fallback={<div className="skeleton pulse" style={{ height: 40, width: 220, borderRadius: "var(--r-sm)" }} />}>
      <SmartViewInner />
    </Suspense>
  );
}

function SmartViewInner() {
  const router = useRouter();
  const params = useSearchParams();
  const view = params.get("view") || "today";
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [lists, setLists] = useState<ListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getTasks(), api.getLists()])
      .then(([tr, lr]) => {
        setTasks(tr.data ?? []);
        setLists(lr.data ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const listNameById = new Map(lists.map((l) => [l.id, l.name]));
  const today0 = new Date(); today0.setHours(0, 0, 0, 0);

  const isToday = (t: TaskItem) => {
    if (!t.dueDate) return false;
    const d = new Date(t.dueDate); d.setHours(0, 0, 0, 0);
    return d.getTime() <= today0.getTime();
  };
  const isUpcoming = (t: TaskItem) => {
    if (!t.dueDate) return false;
    const d = new Date(t.dueDate); d.setHours(0, 0, 0, 0);
    return d.getTime() > today0.getTime();
  };
  const isImportant = (t: TaskItem) => (t.priority ?? 1) >= 3;

  const open = tasks.filter((t) => !t.completed);
  const filtered = view === "today" ? open.filter(isToday)
    : view === "upcoming" ? open.filter(isUpcoming)
    : view === "important" ? open.filter(isImportant)
    : [];

  const meta = {
    today: { emoji: "\u{1f4c5}", title: "Today", desc: "Tasks due today or overdue" },
    upcoming: { emoji: "\u{1f4c6}", title: "Upcoming", desc: "Tasks scheduled for future dates" },
    important: { emoji: "\u2b50", title: "Important", desc: "High priority tasks" },
  }[view] ?? { emoji: "\u{1f4c5}", title: "Today", desc: "" };

  const handleToggle = (task: TaskItem) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...task, completed: !task.completed } : t)));
    api.updateTask(task.id, { completed: !task.completed }).catch(() => {});
  };

  if (loading) {
    return (
      <div>
        <div className="skeleton pulse" style={{ height: 36, width: 200, marginBottom: 4, borderRadius: "var(--r-sm)" }} />
        <div className="skeleton pulse" style={{ height: 14, width: 120, marginBottom: 24 }} />
        {[1, 2, 3].map((i) => <div key={i} className="skeleton pulse" style={{ height: 32, marginBottom: 2, borderRadius: "var(--r-sm)" }} />)}
      </div>
    );
  }

  return (
    <div>
      <div className="notion-breadcrumb">
        <button onClick={() => router.push("/dashboard")} style={{ cursor: "pointer", color: "var(--ink-tertiary)", border: "none", background: "none", padding: "3px 6px", borderRadius: "var(--r-sm)", fontSize: 13, fontFamily: "inherit" }}>Don{"\u2019"}t Forget</button>
        <span className="notion-sep">/</span>
        <span style={{ color: "var(--ink-tertiary)", padding: "3px 6px" }}>{meta.title}</span>
      </div>
      <div style={{ fontSize: 56, lineHeight: 1, marginTop: 8, marginBottom: 4 }}>{meta.emoji}</div>
      <div className="notion-title">{meta.title}</div>
      <div style={{ fontSize: 13, color: "var(--ink-tertiary)", marginBottom: 16 }}>{filtered.length} {filtered.length === 1 ? "task" : "tasks"} {meta.desc.toLowerCase()}</div>

      {filtered.length === 0 ? (
        <div className="notion-empty">
          <div style={{ fontSize: 36, marginBottom: 8, opacity: 0.4 }}>{meta.emoji}</div>
          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 4, color: "var(--ink)" }}>Nothing here</h3>
          <p>{meta.desc}. You{"\u2019"}re all caught up.</p>
        </div>
      ) : (
        <div>
          {filtered.map((task) => {
            const di = dueInfo(task.dueDate);
            const ln = listNameById.get(task.listId) ?? "";
            return (
              <div key={task.id} className="notion-block">
                <div className={"pri-dot pri-" + (task.priority || 1)} title={"Priority " + (task.priority || 1)} />
                <div className={"notion-checkbox" + (task.completed ? " checked" : "")} onClick={() => handleToggle(task)} />
                <div className="notion-block-content" style={{ color: "var(--ink)" }}>
                  {task.content}
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 5, marginLeft: 8, verticalAlign: "middle" }}>
                    {di && <span className={"chip " + di.cls}>{di.label}</span>}
                    {ln && <span className="chip" style={{ cursor: "pointer" }} onClick={() => router.push("/dashboard/tasks?listId=" + task.listId)}>{ln}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
