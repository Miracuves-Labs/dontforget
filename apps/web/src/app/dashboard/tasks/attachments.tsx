"use client";
import { useEffect, useState, useRef } from "react";
import { api, Attachment } from "@/lib/api";

function fmtSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
}

export default function Attachments({ listId }: { listId: string }) {
  const [items, setItems] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.getAttachments(listId).then(setItems).catch(() => {});
  }, [listId]);

  const handleFile = async (file: File) => {
    setUploading(true);
    setError("");
    try {
      const target = await api.createUploadTarget(listId, file.name);
      const putRes = await fetch(target.uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      });
      if (!putRes.ok) throw new Error("Upload to storage failed");
      const id = "att-" + Date.now();
      const record = await api.createAttachment({
        id, listId, fileName: file.name,
        contentType: file.type || "application/octet-stream",
        sizeBytes: file.size, storageKey: target.storageKey,
      });
      setItems((prev) => [record, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally { setUploading(false); }
  };

  const handleDelete = async (id: string) => {
    const prev = items;
    setItems((p) => p.filter((a) => a.id !== id));
    try { await api.deleteAttachment(id); }
    catch { setItems(prev); setError("Failed to delete attachment"); }
  };

  return (
    <div style={{ marginTop: 24, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "var(--ink-tertiary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Attachments</span>
        {items.length > 0 && <span style={{ fontSize: 11, color: "var(--ink-quiet)" }}>{items.length}</span>}
        <input ref={fileRef} type="file" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }} />
        <button onClick={() => fileRef.current?.click()} disabled={uploading} className="btn btn-ghost" style={{ fontSize: 12, padding: "2px 8px", marginLeft: "auto" }}>
          {uploading ? "Uploading..." : "+ Add file"}
        </button>
      </div>
      {error && <div style={{ fontSize: 12, color: "var(--danger)", marginBottom: 6 }}>{error}</div>}
      {items.length === 0 ? (
        <div style={{ fontSize: 13, color: "var(--ink-quiet)", padding: "4px 0" }}>No attachments yet.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {items.map((att) => (
            <div key={att.id} className="notion-block" style={{ padding: "4px 2px", borderRadius: "var(--r-sm)" }}>
              <span style={{ fontSize: 14, marginRight: 8 }}>{att.contentType.startsWith("image/") ? "\u{1f5bc}" : "\u{1f4ce}"}</span>
              <span style={{ fontSize: 14, color: "var(--ink)" }}>{att.fileName}</span>
              <span style={{ fontSize: 12, color: "var(--ink-quiet)", marginLeft: 8 }}>{fmtSize(att.sizeBytes)}</span>
              <button onClick={() => handleDelete(att.id)} className="notion-delete">{"\u00d7"}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
