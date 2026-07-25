"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { startScan, stopScan } from "@/lib/orchestrator";
import { AgentStatus, Endpoint, Finding, LogEntry, ScanMode } from "@/lib/types";

interface AgentState {
  name: string; icon: string; color: string;
  status: AgentStatus; progress: number; logs: LogEntry[];
}

const AGENT_DEFS: Pick<AgentState, "name" | "icon" | "color">[] = [
  { name: "WebCrawler AI",    icon: "🕷️", color: "#68D391" },
  { name: "VulnScan AI",     icon: "🛡️", color: "#E53E3E" },
  { name: "AuthBreaker AI",  icon: "🔑", color: "#ECC94B" },
  { name: "NetworkProbe AI", icon: "📡", color: "#8EC3B3" },
  { name: "ReportGen AI",    icon: "🧠", color: "#F6AD55" },
];

const initAgents = (): AgentState[] =>
  AGENT_DEFS.map(d => ({ ...d, status: "idle", progress: 0, logs: [] }));

const SEV_COLORS: Record<string, string> = {
  critical: "var(--critical)", high: "var(--high)",
  medium: "var(--medium)", low: "var(--low)", info: "var(--info)",
};

function showToast(msg: string, type = "success") {
  const c = document.getElementById("toastContainer");
  if (!c) return;
  const icons: Record<string, string> = { success: "✅", error: "❌", warning: "⚠️", info: "ℹ️" };
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${icons[type]}</span><span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

export default function ScannerPage() {
  const router = useRouter();
  const [agents, setAgents]           = useState<AgentState[]>(initAgents());
  const [findings, setFindings]       = useState<Finding[]>([]);
  const [endpoints, setEndpoints]     = useState<Endpoint[]>([]);
  const [counts, setCounts]           = useState({ critical: 0, high: 0, medium: 0, low: 0, info: 0, total: 0 });
  const [overallPct, setOverallPct]   = useState(0);
  const [overallText, setOverallText] = useState("🔄 Inisialisasi agent...");
  const [riskScore, setRiskScore]     = useState<number | null>(null);
  const [riskInfo, setRiskInfo]       = useState<{ grade: string; label: string; color: string } | null>(null);
  const [elapsed, setElapsed]         = useState("00:00");
  const [scanDone, setScanDone]       = useState(false);
  const [targetUrl, setTargetUrl]     = useState("https://example.com");
  const [mode, setMode]               = useState<ScanMode>("quick");

  const termRefs  = useRef<Record<string, HTMLDivElement | null>>({});
  const startRef  = useRef<number>(Date.now());
  const timerRef  = useRef<ReturnType<typeof setInterval> | null>(null);

  const updateRisk = useCallback((fs: Finding[]) => {
    if (!fs.length) return;
    const w: Record<string, number> = { critical: 40, high: 20, medium: 8, low: 3, info: 1 };
    const raw = fs.reduce((a, f) => a + (w[f.severity] || 0), 0);
    const score = Math.min(100, Math.round((raw / Math.max(fs.length * 40, 40)) * 100));
    setRiskScore(score);
    if (score >= 80)       setRiskInfo({ grade: "F", label: "Kritis",            color: "var(--critical)" });
    else if (score >= 60)  setRiskInfo({ grade: "D", label: "Berbahaya",          color: "var(--high)" });
    else if (score >= 40)  setRiskInfo({ grade: "C", label: "Berisiko",           color: "var(--medium)" });
    else if (score >= 20)  setRiskInfo({ grade: "B", label: "Perlu Perhatian",    color: "#63B3ED" });
    else                   setRiskInfo({ grade: "A", label: "Relatif Aman",       color: "var(--low)" });
  }, []);

  useEffect(() => {
    const target = sessionStorage.getItem("scanTarget") || "https://example.com";
    const m = (sessionStorage.getItem("scanMode") || "quick") as ScanMode;
    setTargetUrl(target);
    setMode(m);

    startRef.current = Date.now();
    timerRef.current = setInterval(() => {
      const s = Math.floor((Date.now() - startRef.current) / 1000);
      setElapsed(`${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`);
    }, 1000);

    startScan(target, m, {
      onAgentLog: (name, log) => {
        setAgents(prev => prev.map(a => a.name === name ? { ...a, logs: [...a.logs.slice(-60), log] } : a));
        setTimeout(() => {
          const el = termRefs.current[name];
          if (el) el.scrollTop = el.scrollHeight;
        }, 40);
      },
      onAgentProgress: (name, pct) =>
        setAgents(prev => prev.map(a => a.name === name ? { ...a, progress: pct } : a)),
      onAgentStatus: (name, status) =>
        setAgents(prev => prev.map(a => a.name === name ? { ...a, status } : a)),
      onFinding: f => {
        setFindings(prev => { const next = [f, ...prev]; updateRisk(next); return next; });
        setCounts(prev => ({ ...prev, [f.severity]: prev[f.severity as keyof typeof prev] + 1, total: prev.total + 1 }));
      },
      onEndpoint: ep => setEndpoints(prev => [...prev, ep]),
      onOverallProgress: (pct, text) => { setOverallPct(pct); setOverallText(text); },
      onComplete: () => {
        timerRef.current && clearInterval(timerRef.current);
        setScanDone(true);
        showToast("✅ Scan selesai! Laporan siap.", "success");
      },
    });

    return () => { timerRef.current && clearInterval(timerRef.current); };
  }, [updateRisk]);

  const statusLabel: Record<AgentStatus, string> = {
    idle: "Menunggu...", running: "Berjalan...", done: "✓ Selesai", error: "✗ Error",
  };

  const riskOffset = riskScore !== null ? 283 - (riskScore / 100) * 283 : 283;

  const modeName: Record<string, string> = { quick: "Quick Scan", deep: "Deep Scan", full: "Full Audit" };

  return (
    <div className="scanner-page">
      {/* Top Bar */}
      <div className="scanner-topbar">
        <div className="scan-target-badge">
          <div
            className={`dot${!scanDone ? " active" : ""}`}
            style={scanDone ? { background: "var(--low)", boxShadow: "0 0 8px var(--low)" } : {}}
          />
          <div>
            <div className="scan-target-label">Target URL</div>
            <div className="scan-target-url">{targetUrl}</div>
          </div>
        </div>

        <div className="scan-meta-row">
          {[
            { val: elapsed, lbl: "Elapsed", color: "var(--accent)" },
            { val: counts.total, lbl: "Findings", color: "var(--critical)" },
            { val: endpoints.length, lbl: "Endpoints", color: "var(--medium)" },
            { val: modeName[mode] || mode, lbl: "Mode", color: "var(--low)" },
          ].map(item => (
            <div key={item.lbl} className="scan-meta-item">
              <div className="scan-meta-val" style={{ color: item.color }}>{item.val}</div>
              <div className="scan-meta-lbl">{item.lbl}</div>
            </div>
          ))}
        </div>

        {!scanDone && (
          <button className="btn btn-danger btn-sm" onClick={() => { stopScan(); timerRef.current && clearInterval(timerRef.current); showToast("⏹ Scan dihentikan.", "warning"); }}>
            ⏹ Stop
          </button>
        )}
      </div>

      {/* Overall Progress */}
      <div className="progress-bar-wrap">
        <div className="progress-bar-header">
          <div className="progress-bar-text">{overallText}</div>
          <div className="progress-bar-pct">{overallPct}%</div>
        </div>
        <div className="progress-bar-track">
          <div className="progress-bar-fill" style={{ width: `${overallPct}%` }} />
        </div>
      </div>

      {/* Scanner Body */}
      <div className="scanner-layout">
        {/* Main */}
        <div className="scanner-main">
          {/* Agents Grid */}
          <div style={{ marginBottom: "0.5rem" }}>
            <div className="panel-section-title">🤖 Agent Status</div>
          </div>
          <div className="agents-grid">
            {agents.map(agent => (
              <div
                key={agent.name}
                className={`agent-panel ${agent.status}`}
                style={{ "--agent-color": agent.color } as React.CSSProperties}
              >
                <div className="agent-hdr">
                  <div className="agent-hdr-icon">{agent.icon}</div>
                  <div className="agent-hdr-info">
                    <div className="agent-hdr-name">{agent.name}</div>
                    <div className="agent-hdr-status" style={agent.status === "running" ? { color: agent.color } : {}}>
                      {statusLabel[agent.status]}
                    </div>
                  </div>
                  <div className="agent-hdr-right">
                    <div
                      className={`dot${agent.status === "running" ? " active" : ""}`}
                      style={
                        agent.status === "done"  ? { background: "var(--low)",      boxShadow: "0 0 6px var(--low)" } :
                        agent.status === "error" ? { background: "var(--critical)", boxShadow: "0 0 6px var(--critical)" } :
                        agent.status === "running" ? { background: agent.color, boxShadow: `0 0 6px ${agent.color}` } : {}
                      }
                    />
                    <span className="agent-pct">{agent.progress}%</span>
                  </div>
                </div>

                <div className="agent-prog-bar">
                  <div
                    className="agent-prog-fill"
                    style={{ width: `${agent.progress}%`, background: agent.color }}
                  />
                </div>

                <div
                  className="agent-terminal"
                  ref={el => { termRefs.current[agent.name] = el; }}
                >
                  {agent.logs.length === 0
                    ? <span className="log-line muted"># {agent.name} standby...</span>
                    : agent.logs.map((log, i) => (
                        <span key={i} className={`log-line ${log.type}`}>
                          <span className="log-time">{log.time}</span> {log.msg}
                        </span>
                      ))}
                </div>
              </div>
            ))}
          </div>

          {/* Complete Banner */}
          {scanDone && (
            <div className="complete-banner">
              <div className="complete-banner-icon">✅</div>
              <div className="complete-banner-info">
                <h3>Scanning Selesai!</h3>
                <p>Semua agent telah menyelesaikan tugasnya. Laporan lengkap siap dilihat.</p>
              </div>
              <button
                className="btn btn-primary"
                style={{ marginLeft: "auto", flexShrink: 0 }}
                onClick={() => router.push("/report")}
              >
                📊 Lihat Laporan
              </button>
            </div>
          )}

          {/* Live Findings */}
          <div style={{ marginTop: "1.5rem", marginBottom: "0.5rem" }}>
            <div className="panel-section-title">🔍 Live Findings ({findings.length})</div>
          </div>
          <div className="findings-stream">
            {findings.length === 0 && (
              <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)", fontSize: "0.82rem" }}>
                Menunggu temuan dari agent...
              </div>
            )}
            {findings.map(f => (
              <div key={f.id} className="finding-item">
                <div className={`finding-sev-bar ${f.severity}`} />
                <div className="finding-body">
                  <div className="finding-row">
                    <span className={`badge badge-${f.severity}`}>{f.severity.toUpperCase()}</span>
                    <span className="finding-title">{f.title}</span>
                    <span className="finding-agent">{f.agent}</span>
                  </div>
                  <div className="finding-url">{f.url}</div>
                  <div className="finding-desc-short">{f.description.slice(0, 100)}...</div>
                </div>
                <div className="finding-cvss" style={{ color: SEV_COLORS[f.severity] || "var(--text-muted)" }}>
                  {f.cvss}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sidebar */}
        <div className="scanner-aside">
          {/* Severity Counts */}
          <div className="aside-section">
            <div className="panel-section-title">📊 Severity</div>
            <div className="sev-counts-grid">
              {(["critical", "high", "medium", "low"] as const).map(s => (
                <div key={s} className={`sev-count-card ${s}`}>
                  <div className="sev-count-num">{counts[s]}</div>
                  <div className="sev-count-lbl">{s.charAt(0).toUpperCase() + s.slice(1)}</div>
                </div>
              ))}
            </div>
          </div>

          <hr className="divider" style={{ margin: "1rem 0" }} />

          {/* Risk Ring */}
          <div className="aside-section">
            <div className="panel-section-title">⚠️ Risk Score</div>
            <div className="risk-ring-wrap">
              <div className="risk-ring">
                <svg viewBox="0 0 100 100">
                  <circle className="risk-ring-bg-circle" cx="50" cy="50" r="45" />
                  <circle
                    className="risk-ring-fill-circle"
                    cx="50" cy="50" r="45"
                    style={{
                      strokeDashoffset: riskOffset,
                      stroke: riskInfo?.color || "var(--accent)",
                    }}
                  />
                </svg>
                <div className="risk-ring-val">
                  <div className="risk-ring-num" style={{ color: riskInfo?.color || "var(--text-muted)" }}>
                    {riskScore ?? "—"}
                  </div>
                  <div className="risk-ring-grade">{riskInfo ? `Grade ${riskInfo.grade}` : "—"}</div>
                </div>
              </div>
              <div className="risk-ring-label">{riskInfo?.label || "Menghitung..."}</div>
            </div>
          </div>

          <hr className="divider" style={{ margin: "1rem 0" }} />

          {/* Endpoints */}
          <div className="aside-section">
            <div className="panel-section-title">🔗 Endpoints ({endpoints.length})</div>
            <div className="endpoints-list">
              {endpoints.length === 0
                ? <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", textAlign: "center", padding: "0.75rem" }}>Crawler berjalan...</div>
                : endpoints.map((ep, i) => (
                    <div key={i} className="endpoint-row">
                      <span className={`method-tag ${ep.method}`}>{ep.method}</span>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--text-secondary)" }}>{ep.path}</span>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
