"use client";
import { useRouter } from "next/navigation";

export default function Landing() {
  const r = useRouter();
  return (
    <div>
      <nav style={{
        position: "fixed", top: 0, left: 0, right: 0, height: 48, zIndex: 100,
        background: "var(--ui-surface)",
        borderBottom: "1px solid var(--ui-border)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <div style={{ maxWidth: 1080, width: "100%", padding: "0 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <rect x="1" y="1" width="18" height="18" rx="5" fill="var(--accent)"/>
              <path d="M5.5 10.5l3 3 6-6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span style={{ fontSize: 15, fontWeight: 600, color: "var(--ink)" }}>Don{"\u2019"}t Forget</span>
          </div>
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <button onClick={() => r.push("/login")} className="btn btn-ghost" style={{ fontSize: 14 }}>Sign in</button>
            <button onClick={() => r.push("/login")} className="btn btn-primary" style={{ fontSize: 14, padding: "6px 12px" }}>Get started</button>
          </div>
        </div>
      </nav>

      <main>
        <section style={{
          padding: "120px 24px 80px", textAlign: "center",
          background: "var(--ui-canvas)",
        }}>
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <h1 style={{
              fontSize: 56, fontWeight: 700, letterSpacing: "-0.03em",
              lineHeight: 1.1, marginBottom: 20, color: "var(--ink)",
            }}>
              Your tasks,<br />organized beautifully.
            </h1>
            <p style={{
              fontSize: 18, color: "var(--ink-secondary)",
              maxWidth: 480, margin: "0 auto 32px", lineHeight: 1.6,
            }}>
              Capture thoughts in seconds, organize effortlessly, and never let what matters slip through the cracks.
            </p>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center" }}>
              <button onClick={() => r.push("/dashboard")} className="btn btn-primary" style={{ padding: "8px 18px", fontSize: 15, fontWeight: 500 }}>Get started for free</button>
              <button onClick={() => r.push("/dashboard")} className="btn btn-ghost" style={{ padding: "8px 14px", fontSize: 15, fontWeight: 500 }}>Sign in</button>
            </div>
          </div>
        </section>

        <section style={{ padding: "80px 24px", background: "var(--ui-canvas)", borderTop: "1px solid var(--ui-border)", borderBottom: "1px solid var(--ui-border)" }}>
          <div style={{ maxWidth: 960, margin: "0 auto" }}>
            <div style={{ background: "var(--ui-surface)", border: "1px solid var(--ui-border)", borderRadius: 12, padding: 0, overflow: "hidden", boxShadow: "var(--shadow-md)" }}>
              <div style={{ display: "flex", height: 480 }}>
                <div style={{ width: 220, background: "var(--ui-sidebar)", borderRight: "1px solid var(--ui-border)", padding: "12px 8px" }}>
                  <div style={{ padding: "6px 8px", fontSize: 13, fontWeight: 600, color: "var(--ink)", display: "flex", alignItems: "center", gap: 6 }}>
                    <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                      <rect x="1" y="1" width="18" height="18" rx="5" fill="var(--accent)"/>
                      <path d="M5.5 10.5l3 3 6-6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    Don{"\u2019"}t Forget
                  </div>
                  <div style={{ padding: "12px 8px 4px", fontSize: 11, fontWeight: 600, color: "var(--ink-tertiary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>Private</div>
                  {[
                    { e: "\u26a1", t: "Inbox", n: "3" },
                    { e: "\u{1f4c5}", t: "Today" },
                    { e: "\u{1f4c6}", t: "Upcoming" },
                    { e: "\u2b50", t: "Important" },
                  ].map((item, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 8px", borderRadius: 4, fontSize: 14, color: i === 0 ? "var(--ink)" : "var(--ink-secondary)", background: i === 0 ? "var(--ui-hover)" : "transparent", fontWeight: i === 0 ? 500 : 400 }}>
                      <span style={{ fontSize: 14 }}>{item.e}</span>
                      <span style={{ flex: 1 }}>{item.t}</span>
                      {item.n && <span style={{ fontSize: 12, color: "var(--ink-tertiary)" }}>{item.n}</span>}
                    </div>
                  ))}
                </div>
                <div style={{ flex: 1, padding: "32px 48px" }}>
                  <div style={{ fontSize: 32, fontWeight: 700, color: "var(--ink)", letterSpacing: "-0.03em", marginBottom: 4, lineHeight: 1.2 }}>{"\u26a1"} Inbox</div>
                  <div style={{ fontSize: 13, color: "var(--ink-tertiary)", marginBottom: 20 }}>3 tasks</div>
                  {[
                    { c: false, t: "Review Q3 product roadmap with Sarah", tag: "Work", color: "var(--accent)" },
                    { c: false, t: "Call dentist to reschedule appointment", tag: "Personal", color: "#4f9e5c" },
                    { c: false, t: "Finish reading Designing Data-Intensive Apps", tag: "Learning", color: "#d97706" },
                    { c: true, t: "Submit expense report to finance", tag: "Work", color: "var(--accent)" },
                  ].map((task, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "6px 4px", borderRadius: 4 }}>
                      <div style={{ width: 16, height: 16, minWidth: 16, borderRadius: 4, border: "1.5px solid var(--ink-quiet)", marginTop: 3, background: task.c ? "var(--accent)" : "transparent", borderColor: task.c ? "var(--accent)" : "var(--ink-quiet)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {task.c && <span style={{ color: "white", fontSize: 10, lineHeight: 1 }}>{"\u2713"}</span>}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 15, color: task.c ? "var(--ink-quiet)" : "var(--ink)", textDecoration: task.c ? "line-through" : "none", lineHeight: 1.5 }}>{task.t}</div>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 4, marginTop: 3 }}>
                          <span style={{ fontSize: 11, color: "var(--ink-tertiary)", padding: "1px 6px", borderRadius: 3, background: "var(--ui-hover)" }}>{task.tag}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section style={{ padding: "96px 24px", background: "var(--ui-surface)" }}>
          <div style={{ maxWidth: 960, margin: "0 auto" }}>
            <h2 style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-0.02em", marginBottom: 8, textAlign: "center", color: "var(--ink)" }}>Everything you need</h2>
            <p style={{ fontSize: 16, color: "var(--ink-tertiary)", textAlign: "center", marginBottom: 56, maxWidth: 440, margin: "0 auto 56px" }}>A complete task management system that works the way you do.</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 32 }}>
              {[
                { icon: "\u26a1", title: "Natural Capture", desc: "Type naturally. \"Call Sarah about the report tomorrow at 2pm\" becomes a scheduled, prioritized task instantly \u2014 powered by on-device AI." },
                { icon: "\u{1f9e0}", title: "AI Smart Capture", desc: "An LLM extracts the title, due date, priority, and tags from free text. Search by meaning, not just keywords." },
                { icon: "\u{1f514}", title: "Smart Reminders", desc: "Time-based, location-based, and recurring reminders that adapt to your patterns." },
                { icon: "\u{1f4c5}", title: "Calendar View", desc: "See your week at a glance. Drag tasks to reschedule. Never miss a deadline." },
                { icon: "\u{1f50d}", title: "Instant Search", desc: "Find any task, list, or tag in milliseconds. Full-text search across everything." },
                { icon: "\u{1f91d}", title: "Shared Lists", desc: "Collaborate with family, friends, or teammates in real time." },
                { icon: "\u{1f30d}", title: "Offline First", desc: "Works without internet. Everything syncs the moment you reconnect." },
              ].map((f) => (
                <div key={f.title} style={{ textAlign: "left" }}>
                  <div style={{ fontSize: 28, marginBottom: 12 }}>{f.icon}</div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6, color: "var(--ink)", letterSpacing: "-0.01em" }}>{f.title}</h3>
                  <p style={{ fontSize: 14, color: "var(--ink-secondary)", lineHeight: 1.6, maxWidth: "none" }}>{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section style={{ padding: "96px 24px", textAlign: "center", background: "var(--ui-canvas)", borderTop: "1px solid var(--ui-border)" }}>
          <div style={{ maxWidth: 480, margin: "0 auto" }}>
            <h2 style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-0.02em", marginBottom: 12, color: "var(--ink)" }}>Start organizing today.</h2>
            <p style={{ fontSize: 16, color: "var(--ink-secondary)", marginBottom: 28, lineHeight: 1.6 }}>
              Free forever. No credit card. Your second brain is one click away.
            </p>
            <button onClick={() => r.push("/dashboard")} className="btn btn-primary" style={{ padding: "10px 24px", fontSize: 15, fontWeight: 500 }}>Get started for free</button>
          </div>
        </section>

        <footer style={{ padding: "24px", textAlign: "center", fontSize: 13, color: "var(--ink-tertiary)", borderTop: "1px solid var(--ui-border)" }}>
          Don{"\u2019"}t Forget
        </footer>
      </main>
    </div>
  );
}
