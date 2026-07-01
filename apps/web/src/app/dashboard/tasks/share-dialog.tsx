"use client";
import { useEffect, useState } from "react";
import { api, SharedList } from "@/lib/api";

export default function ShareDialog({ listId, listName, onClose }: { listId: string; listName: string; onClose: () => void }) {
  const [shared, setShared] = useState<SharedList | null>(null);
  const [loading, setLoading] = useState(true);
  const [memberEmail, setMemberEmail] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.getSharedLists()
      .then((lists) => {
        const found = lists.find((l) => l.id === listId);
        setShared(found ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [listId]);

  const handleShare = async () => {
    setError("");
    setCreating(true);
    try {
      if (!shared) {
        const created = await api.createSharedList({ name: listName, memberUserIds: [] });
        setShared(created);
      } else if (memberEmail.trim()) {
        await api.addSharedListMember(shared.id, memberEmail.trim());
        setMemberEmail("");
        const fresh = await api.getSharedLists();
        setShared(fresh.find((l) => l.id === shared.id) ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to share");
    } finally { setCreating(false); }
  };

  const handleRemove = async (memberUserId: string) => {
    if (!shared) return;
    const prev = shared;
    setShared({ ...shared, members: shared.members.filter((m) => m.userId !== memberUserId) });
    try { await api.removeSharedListMember(shared.id, memberUserId); }
    catch { setShared(prev); setError("Failed to remove member"); }
  };

  const roleLabel = (role: string) => role === "owner" ? "Owner" : role === "editor" ? "Can edit" : "Can view";

  return (
    <div className="cmdk-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="share-dialog">
        <div className="share-hdr">
          <span style={{ fontWeight: 600, fontSize: 15 }}>Share {"\u201c"}{listName}{"\u201d"}</span>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "var(--ink-tertiary)" }}>{"\u00d7"}</button>
        </div>

        {loading ? (
          <div style={{ padding: 20, textAlign: "center", color: "var(--ink-tertiary)" }}>Loading...</div>
        ) : (
          <>
            <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--ui-border)" }}>
              <div style={{ display: "flex", gap: 6 }}>
                <input className="notion-inline" style={{ flex: 1, padding: "6px 8px", fontSize: 14, border: "1px solid var(--ui-border)", borderRadius: "var(--r-sm)" }} placeholder="Enter user ID to invite..." value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleShare(); }} />
                <button onClick={handleShare} disabled={creating} className="btn btn-primary" style={{ fontSize: 13, padding: "5px 12px" }}>{creating ? "..." : "Invite"}</button>
              </div>
              {error && <div style={{ fontSize: 12, color: "var(--danger)", marginTop: 4 }}>{error}</div>}
            </div>

            <div style={{ padding: "8px 16px", maxHeight: 300, overflowY: "auto" }}>
              {shared && shared.members.length > 0 ? (
                shared.members.map((m) => (
                  <div key={m.userId} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
                    <span style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--ui-hover)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 600, color: "var(--ink-secondary)" }}>{m.userId.slice(0, 2).toUpperCase()}</span>
                    <span style={{ flex: 1, fontSize: 14, color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.userId}</span>
                    <span style={{ fontSize: 12, color: "var(--ink-tertiary)" }}>{roleLabel(m.role)}</span>
                    {m.role !== "owner" && <button onClick={() => handleRemove(m.userId)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ink-quiet)", fontSize: 14 }}>{"\u00d7"}</button>}
                  </div>
                ))
              ) : (
                <div style={{ padding: "12px 0", fontSize: 13, color: "var(--ink-quiet)" }}>No members yet. Invite someone to collaborate.</div>
              )}
            </div>

            {shared && (
              <div style={{ padding: "8px 16px", borderTop: "1px solid var(--ui-border)", fontSize: 12, color: "var(--ink-tertiary)" }}>
                Share link: <span style={{ fontFamily: "monospace" }}>dontforget://shared-list/{shared.id}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
