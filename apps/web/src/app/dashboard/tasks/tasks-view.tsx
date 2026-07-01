"use client";
import { useEffect, useState, FormEvent, useRef, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, TaskItem, ListItem, ParsedTask, Tag } from "@/lib/api";
import { useRealtime, RealtimeEvent } from "@/lib/useRealtime";
import Attachments from "./attachments";
import ShareDialog from "./share-dialog";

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
  const [aiBusy, setAiBusy] = useState(false);
  const [aiPreview, setAiPreview] = useState<ParsedTask | null>(null);
  const [aiError, setAiError] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [tagPickerFor, setTagPickerFor] = useState<string | null>(null);
  const [newTagName, setNewTagName] = useState("");
  const [emojiPicker, setEmojiPicker] = useState(false);
  const [suggestingFor, setSuggestingFor] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (!listId) { setLoading(false); return; }
    Promise.all([api.getTasks(listId), api.getLists(), api.getTags()])
      .then(([tr, lr, tgr]) => {
        setTasks(tr.data ?? []);
        const found = (lr.data ?? []).find((l) => l.id === listId);
        setList(found ?? null);
        setTitleDraft(found?.name ?? "");
        setAllTags(tgr.data ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [listId]);

  useRealtime(useCallback((event: RealtimeEvent, payload: any) => {
    if (!listId || !payload) return;
    if (event === "task:created" && payload.listId === listId) {
      setTasks((prev) => prev.some((t) => t.id === payload.id) ? prev : [...prev, payload]);
    } else if (event === "task:updated" && payload.id) {
      setTasks((prev) => prev.map((t) => t.id === payload.id ? { ...t, ...payload, tags: payload.tags ?? t.tags } : t));
    } else if (event === "task:deleted" && payload.id) {
      setTasks((prev) => prev.filter((t) => t.id !== payload.id));
    }
  }, [listId]));

  useEffect(() => {
    if (editingTitle) titleRef.current?.focus();
  }, [editingTitle]);

  useEffect(() => {
    if (!tagPickerFor && !emojiPicker) return;
    const close = () => { setTagPickerFor(null); setEmojiPicker(false); };
    const timer = setTimeout(() => window.addEventListener("click", close), 0);
    return () => { clearTimeout(timer); window.removeEventListener("click", close); };
  }, [tagPickerFor, emojiPicker]);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!newContent.trim() || !listId) return;
    const content = aiPreview?.title || newContent.trim();
    const priority = aiPreview?.priority;
    const dueDate = aiPreview?.dueDate ?? undefined;
    const temp: TaskItem = { id: "t" + Date.now(), listId, content, notes: aiPreview?.notes ?? null, completed: false, completedAt: null, dueDate: dueDate ?? null, priority: priority ?? null, sortOrder: tasks.length, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), tags: [] };
    setTasks((prev) => [...prev, temp]);
    setNewContent("");
    setAiPreview(null);
    api.createTask({ content, listId, priority, dueDate }).catch((err) => {
      setTasks((prev) => prev.filter((t) => t.id !== temp.id));
      setError(err instanceof Error ? err.message : "Failed to create task");
    });
  };

  const handleAiParse = async () => {
    if (!newContent.trim()) return;
    setAiBusy(true);
    setAiError("");
    try {
      const res = await api.aiParse(newContent.trim());
      setAiPreview(res.parsed);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI parse failed");
    } finally { setAiBusy(false); }
  };

  const handleToggle = (task: TaskItem) => {
    setTasks((prev) => prev.map((t) => t.id === task.id ? { ...task, completed: !task.completed } : t));
    api.updateTask(task.id, { completed: !task.completed }).catch(() => {
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...task } : t));
      setError("Failed to update task");
    });
  };

  const handleDelete = (id: string) => {
    const prev = tasks;
    setTasks((p) => p.filter((t) => t.id !== id));
    api.deleteTask(id).catch(() => {
      setTasks(prev);
      setError("Failed to delete task");
    });
  };

  const cyclePriority = (task: TaskItem) => {
    const next = (task.priority ?? 0) >= 3 ? 0 : (task.priority ?? 0) + 1;
    setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, priority: next || null } : t));
    api.updateTask(task.id, { priority: next || undefined }).catch(() => {
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...task } : t));
      setError("Failed to update priority");
    });
  };

  const saveTitle = () => {
    if (!list) return;
    const name = titleDraft.trim() || list.name;
    setEditingTitle(false);
    if (name === list.name) return;
    setList({ ...list, name });
    api.updateList(list.id, { name }).catch(() => setError("Failed to rename list"));
  };

  const toggleTag = async (task: TaskItem, tagId: string) => {
    const has = task.tags.some((t) => t.id === tagId);
    setTasks((prev) => prev.map((t) => {
      if (t.id !== task.id) return t;
      const tag = allTags.find((x) => x.id === tagId);
      if (!tag) return t;
      return { ...t, tags: has ? t.tags.filter((x) => x.id !== tagId) : [...t.tags, tag] };
    }));
    try {
      if (has) await api.removeTag(task.id, tagId);
      else await api.assignTag(task.id, tagId);
    } catch {
      setError("Failed to update tag");
    }
  };

  const toggleFavorite = () => {
    if (!list) return;
    const next = !list.isFavorite;
    setList({ ...list, isFavorite: next });
    api.updateList(list.id, { isFavorite: next }).catch(() => setError("Failed to update favorite"));
  };

  const handleDeleteList = async () => {
    if (!list) return;
    if (!confirm(`Delete "${list.name}" and all its tasks?`)) return;
    try {
      await api.deleteList(list.id);
      router.push("/dashboard");
    } catch {
      setError("Failed to delete list");
    }
  };

  const pickEmoji = (emoji: string) => {
    if (!list) return;
    setList({ ...list, emoji });
    api.updateList(list.id, { emoji }).catch(() => setError("Failed to update emoji"));
  };

  const handleSuggest = async (task: TaskItem) => {
    setSuggestingFor(task.id);
    try {
      const res = await api.aiSuggest(task.content);
      const s = res.suggestion;
      const updates: Partial<{ priority: number; dueDate: string | null }> = {};
      if (s.priority && s.priority !== task.priority) updates.priority = s.priority;
      if (s.dueDate && s.dueDate !== task.dueDate) updates.dueDate = s.dueDate;
      if (Object.keys(updates).length > 0) {
        setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, ...updates } : t));
        await api.updateTask(task.id, updates);
      }
    } catch {
      setError("AI suggest failed");
    } finally { setSuggestingFor(null); }
  };

  const handleCreateTag = async (task: TaskItem) => {
    const name = newTagName.trim().toLowerCase();
    if (!name) return;
    try {
      const res = await api.createTag(name);
      if (res.data) {
        setAllTags((prev) => [...prev, res.data!]);
        await api.assignTag(task.id, res.data.id);
        setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, tags: [...t.tags, res.data!] } : t));
      }
      setNewTagName("");
    } catch {
      setError("Failed to create tag");
    }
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
          {!task.completed && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 5, marginLeft: 8, verticalAlign: "middle" }}>
              {di && <span className={"chip " + di.cls}>{di.label}</span>}
              {task.tags.map((tg) => (
                <span key={tg.id} className="chip chip-tag" style={tg.color ? { color: tg.color } : undefined} title="Click to remove">
                  {tg.color && <span className="chip-dot" style={{ background: tg.color }} />}
                  {tg.name}
                  <span onClick={(e) => { e.stopPropagation(); toggleTag(task, tg.id); }} style={{ marginLeft: 3, opacity: 0.5, cursor: "pointer" }}>{"\u00d7"}</span>
                </span>
              ))}
              <span className="chip tag-add-btn" onClick={(e) => { e.stopPropagation(); setTagPickerFor(tagPickerFor === task.id ? null : task.id); }} title="Add tag">+</span>
            </div>
          )}
          {tagPickerFor === task.id && (
            <div className="tag-picker" onClick={(e) => e.stopPropagation()}>
              <div className="tag-picker-search">
                <input autoFocus placeholder="Search or create tag..." value={newTagName} onChange={(e) => setNewTagName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleCreateTag(task); } }} style={{ width: "100%", border: "none", outline: "none", fontSize: 13, fontFamily: "inherit", background: "transparent" }} />
              </div>
              <div className="tag-picker-list">
                {allTags.filter((t) => newTagName ? t.name.includes(newTagName.toLowerCase()) : true).map((tg) => {
                  const on = task.tags.some((x) => x.id === tg.id);
                  return (
                    <div key={tg.id} className={"tag-picker-item" + (on ? " on" : "")} onClick={() => toggleTag(task, tg.id)}>
                      {tg.color && <span className="chip-dot" style={{ background: tg.color }} />}
                      <span>{tg.name}</span>
                      {on && <span style={{ marginLeft: "auto", color: "var(--accent)" }}>{"\u2713"}</span>}
                    </div>
                  );
                })}
                {newTagName.trim() && !allTags.some((t) => t.name === newTagName.trim().toLowerCase()) && (
                  <div className="tag-picker-item" onClick={() => handleCreateTag(task)}>
                    <span style={{ color: "var(--accent)" }}>+</span>
                    <span>Create {"\u201c"}{newTagName.trim().toLowerCase()}{"\u201d"}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <button className="header-action tip" data-tip={suggestingFor === task.id ? "Thinking..." : "AI suggest date/priority"} onClick={() => handleSuggest(task)} style={{ fontSize: 13, padding: "2px 5px", opacity: suggestingFor === task.id ? 0.6 : 0.7 }}>{"\u2728"}</button>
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

      <div style={{ fontSize: 56, lineHeight: 1, marginTop: 8, marginBottom: 4, cursor: "pointer", position: "relative" }} onClick={() => setEmojiPicker((v) => !v)} title="Click to change icon">
        {listEmoji}
        {emojiPicker && (
          <div className="emoji-picker" onClick={(e) => e.stopPropagation()}>
            {["\u{1f4cb}","\u{1f4bc}","\u{1f3e0}","\u{1f6d2}","\u{1f4a1}","\u{1f4da}","\u{1f389}","\u2615","\u{1f33f}","\u{1f4cc}","\u{1f525}","\u2b50","\u{1f680}","\u{1f4dd}","\u23f0","\u{1f451}","\u{1f3a4}","\u{1f4f8}","\u2764\ufe0f","\u{1f4b0}"].map((em) => (
              <span key={em} className="emoji-cell" onClick={() => { pickEmoji(em); setEmojiPicker(false); }}>{em}</span>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        {editingTitle ? (
          <input ref={titleRef} className="notion-title-input" value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => { if (e.key === "Enter") saveTitle(); if (e.key === "Escape") { setTitleDraft(listName); setEditingTitle(false); } }} placeholder="Untitled" />
        ) : (
          <div className="notion-title" style={{ cursor: "text", flex: 1 }} onClick={() => setEditingTitle(true)} title="Click to rename">{listName}</div>
        )}
        <div style={{ display: "flex", gap: 4, paddingBottom: 6 }}>
          <button className="header-action tip" data-tip={list?.isFavorite ? "Unfavorite" : "Favorite"} onClick={toggleFavorite} style={{ color: list?.isFavorite ? "#d97706" : "var(--ink-quiet)" }}>
            {list?.isFavorite ? "\u2605" : "\u2606"}
          </button>
          <button className="header-action tip" data-tip="Share list" onClick={() => setShareOpen(true)} style={{ color: "var(--ink-quiet)" }}>
            {"\u{1f517}"}
          </button>
          <button className="header-action tip" data-tip="Delete list" onClick={handleDeleteList} style={{ color: "var(--ink-quiet)" }}>
            {"\u{1f5d1}"}
          </button>
        </div>
      </div>
      <div style={{ fontSize: 13, color: "var(--ink-tertiary)", marginBottom: 16 }}>
        {incomplete.length} open {incomplete.length === 1 ? "task" : "tasks"}{complete.length > 0 ? `, ${complete.length} completed` : ""}
      </div>

      {error && (
        <div style={{ padding: "8px 12px", background: "var(--danger-subtle)", color: "var(--danger)", borderRadius: "var(--r-sm)", fontSize: 14, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>{error}</span>
          <button onClick={() => setError("")} style={{ padding: "2px 8px", fontSize: 12, color: "var(--danger)", cursor: "pointer", background: "none", border: "none" }}>Dismiss</button>
        </div>
      )}

      <form onSubmit={handleCreate} style={{ marginBottom: 4, display: "flex", alignItems: "center", gap: 8, padding: "6px 2px", borderRadius: "var(--r-sm)", cursor: "text", marginLeft: -2 }}
        onClick={(e) => { if (e.target === e.currentTarget) (e.currentTarget.querySelector("input") as HTMLInputElement)?.focus(); }}>
        <div style={{ width: 24, display: "flex", justifyContent: "center" }}>
          <div style={{ width: 16, height: 16, borderRadius: "var(--r-sm)", border: "1.5px solid var(--ink-quiet)" }} />
        </div>
        <input className="notion-inline" style={{ flex: 1, padding: "4px 0", fontSize: 16 }} placeholder={'Add a task, or type naturally: "Call Sarah about the report tomorrow"...'} value={newContent} onChange={(e) => { setNewContent(e.target.value); setAiPreview(null); }} />
        {newContent.trim().length > 3 && (
          <button type="button" onClick={handleAiParse} disabled={aiBusy} className="btn btn-ghost tip" data-tip="AI extracts title, date, priority, tags" style={{ fontSize: 13, padding: "3px 10px", flexShrink: 0 }}>
            {aiBusy ? "..." : "\u2728 Parse"}
          </button>
        )}
      </form>
      {aiPreview && (
        <div style={{ marginBottom: 8, padding: "8px 10px", background: "var(--ui-sidebar)", border: "1px solid var(--ui-border)", borderRadius: "var(--r-sm)", fontSize: 13 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <span style={{ color: "var(--ink-tertiary)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em" }}>AI Extracted</span>
            <span className="cmdk-kbd">{Math.round(aiPreview.confidence * 100)}%</span>
          </div>
          <div style={{ color: "var(--ink)", fontWeight: 500, marginBottom: 4 }}>{aiPreview.title}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {aiPreview.dueDate && <span className="chip chip-due">{new Date(aiPreview.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>}
            {aiPreview.priority > 1 && <span className="chip">Priority {aiPreview.priority}</span>}
            {aiPreview.tags.map((t) => <span key={t} className="chip chip-tag">{t}</span>)}
            {aiPreview.listName && <span className="chip">{aiPreview.listName}</span>}
          </div>
          {aiPreview.rationale && <div style={{ marginTop: 4, fontSize: 12, color: "var(--ink-tertiary)" }}>{aiPreview.rationale}</div>}
        </div>
      )}
      {aiError && <div style={{ marginBottom: 8, fontSize: 12, color: "var(--danger)" }}>{aiError}</div>}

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

      <Attachments listId={listId} />

      {shareOpen && list && (
        <ShareDialog listId={listId} listName={listName} onClose={() => setShareOpen(false)} />
      )}
    </div>
  );
}
