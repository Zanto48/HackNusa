"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Finding, ScanReport, Severity } from "@/lib/types";

const SEV_COLORS: Record<string, string> = {
  critical: "var(--critical)", high: "var(--high)",
  medium: "var(--medium)", low: "var(--low)", info: "var(--info)",
};

function FindingCard({ finding, idx }: { finding: Finding; idx: number }) {
  const [open, setOpen] = useState(false);
  const sev = finding.severity;
  return (
    <div className={`finding-card${open ? " expanded" : ""}`}>
      <div className="finding-card-hdr" onClick={() => setOpen(o => !o)}>
        <div className="finding-card-sev-bar" style={{ background: SEV_COLORS[sev] || "var(--info)" }} />
        <div className="finding-card-main">
          <div className="finding-card-title-row">
            <span className={`badge badge-${sev}`}>{sev.toUpperCase()}</span>
            <span className="finding-card-title">{finding.title}</span>
            <span
              className="badge"
              style={{ background: "rgba(255,255,255,0.05)", color: "var(--text-muted)", border: "1px solid var(--border)", fontSize: "0.62rem", marginLeft: "auto" }}
            >
              {finding.agent}
            </span>
            {finding.cvss && (
              <span className="finding-card-cvss" style={{ color: SEV_COLORS[sev] }}>
                CVSS {finding.cvss}
              </span>
            )}
          </div>
          <div className="finding-card-url">{finding.url}</div>
        </div>
        <div className="finding-card-meta">
          <span className="finding-card-chevron">▾</span>
        </div>
      </div>

      {open && (
        <div className="finding-card-body">
          <div className="detail-section">
            <div className="detail-label">📝 Deskripsi</div>
            <div className="detail-text">{finding.description}</div>
          </div>
          {finding.poc && (
            <div className="detail-section">
              <div className="detail-label">🔬 Proof of Concept</div>
              <pre className="detail-poc">{finding.poc}</pre>
            </div>
          )}
          <div className="detail-section">
            <div className="detail-label">🛠️ Rekomendasi Perbaikan</div>
            <div className="detail-text">{finding.remediation}</div>
          </div>
          {finding.references?.length > 0 && (
            <div className="detail-section">
              <div className="detail-label">🔗 Referensi</div>
              <div className="detail-refs">
                {finding.references.map(r => <span key={r} className="ref-tag">{r}</span>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ReportPage() {
  const router = useRouter();
  const [report, setReport]         = useState<ScanReport | null>(null);
  const [activeFilter, setActiveFilter] = useState<"all" | Severity>("all");
  const gaugeFillRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem("currentReport");
    if (!raw) { router.push("/history"); return; }
    const r: ScanReport = JSON.parse(raw);
    setReport(r);
    setTimeout(() => {
      if (gaugeFillRef.current && r.riskScore != null) {
        gaugeFillRef.current.style.strokeDashoffset = String(351.9 - (r.riskScore / 100) * 351.9);
        gaugeFillRef.current.style.stroke = r.riskInfo?.color || "var(--accent)";
      }
    }, 350);
  }, [router]);

  if (!report) {
    return (
      <div style={{ paddingTop: 80, textAlign: "center", color: "var(--text-muted)", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div>
          <div style={{ fontSize: "2rem", marginBottom: "0.75rem" }}>🔄</div>
          <div>Memuat laporan...</div>
        </div>
      </div>
    );
  }

  const modeLabels: Record<string, string> = { quick: "⚡ Quick Scan", deep: "🔬 Deep Scan", full: "🛡️ Full Audit" };
  const total = Object.values(report.counts).reduce((a, b) => a + b, 0);

  const d = new Date(report.scanDate);
  const dateStr = d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const durStr = report.duration != null
    ? `${Math.floor(report.duration / 60)}m ${report.duration % 60}s`
    : "—";

  const filtered = activeFilter === "all"
    ? report.findings
    : report.findings.filter(f => f.severity === activeFilter);

  const chipCounts: Record<string, number> = { all: report.findings.length };
  (["critical", "high", "medium", "low", "info"] as Severity[]).forEach(s => {
    chipCounts[s] = report.findings.filter(f => f.severity === s).length;
  });

  const riskTitles: Record<string, string> = {
    F: "Website Sangat Rentan — Tindakan Segera",
    D: "Risiko Tinggi — Prioritas Perbaikan",
    C: "Risiko Menengah — Perlu Penanganan",
    B: "Risiko Rendah — Beberapa Saran Perbaikan",
    A: "Relatif Aman — Terus Monitor",
  };

  return (
    <div className="report-page">
      {/* Report Header */}
      <div className="report-hdr">
        <div className="report-hdr-top">
          <div>
            <div className="page-header-eyebrow">Security Report</div>
            <div className="report-target">{report.targetUrl}</div>
            <div className="report-badges">
              <span className="report-badge">{modeLabels[report.mode] || report.mode}</span>
              <span className="report-badge">📅 {dateStr}</span>
              <span className="report-badge">⏱ {durStr}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.65rem", flexShrink: 0 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => router.back()}>← Kembali</button>
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}>📥 Export PDF</button>
          </div>
        </div>

        <div className="report-stats">
          {(["critical", "high", "medium", "low", "info"] as Severity[]).map(s => (
            <div key={s} className={`report-stat-pill ${s}`}>
              <div className="report-stat-num">{report.counts[s] || 0}</div>
              <div className="report-stat-lbl">{s.charAt(0).toUpperCase() + s.slice(1)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="report-body">
        {/* Main: Findings */}
        <div className="report-main">
          <div style={{ fontFamily: "var(--font-display)", fontSize: "1.4rem", letterSpacing: "0.04em", marginBottom: "1rem" }}>
            🔍 DAFTAR TEMUAN ({total})
          </div>

          <div className="filter-chips">
            {(["all", "critical", "high", "medium", "low", "info"] as const).map(s => (
              <button
                key={s}
                className={`filter-chip${activeFilter === s ? ` active ${s}` : ""}`}
                onClick={() => setActiveFilter(s)}
              >
                {s === "all" ? "Semua" : s.charAt(0).toUpperCase() + s.slice(1)} ({chipCounts[s] || 0})
              </button>
            ))}
          </div>

          <div className="findings-list">
            {filtered.length === 0 ? (
              <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)" }}>
                <div style={{ fontSize: "2rem", marginBottom: "0.75rem" }}>🔍</div>
                <div>Tidak ada temuan dalam kategori ini</div>
              </div>
            ) : (
              filtered.map((f, i) => <FindingCard key={f.id} finding={f} idx={i} />)
            )}
          </div>
        </div>

        {/* Aside */}
        <div className="report-aside">
          {/* Risk Gauge */}
          <div className="report-gauge-wrap">
            <div style={{ fontSize: "0.65rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "1rem" }}>
              ⚠️ Risk Score
            </div>
            <div className="report-gauge">
              <svg viewBox="0 0 120 120" style={{ transform: "rotate(-90deg)", width: "100%", height: "100%" }}>
                <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
                <circle
                  ref={gaugeFillRef}
                  cx="60" cy="60" r="56"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray="351.9"
                  strokeDashoffset="351.9"
                  style={{ transition: "stroke-dashoffset 1s ease, stroke 0.3s ease" }}
                />
              </svg>
              <div className="report-gauge-val">
                <div className="report-gauge-score" style={{ color: report.riskInfo?.color || "var(--text)" }}>
                  {report.riskScore}
                </div>
                <div className="report-gauge-grade">Grade {report.riskInfo?.grade}</div>
              </div>
            </div>
            <div className="report-gauge-title" style={{ color: report.riskInfo?.color || "var(--text)" }}>
              {riskTitles[report.riskInfo?.grade || "A"]}
            </div>
            <div className="report-gauge-desc">
              {total} temuan total, {report.counts.critical} critical dan {report.counts.high} high butuh perhatian segera.
            </div>

            <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", marginTop: "0.75rem", justifyContent: "center" }}>
              {(["critical", "high", "medium"] as Severity[]).map(s =>
                (report.counts[s] || 0) > 0 ? (
                  <span key={s} className={`badge badge-${s}`}>{report.counts[s]} {s.charAt(0).toUpperCase() + s.slice(1)}</span>
                ) : null
              )}
            </div>
          </div>

          <hr className="divider" style={{ margin: "1.25rem 0" }} />

          {/* Agent Summary */}
          <div>
            <div style={{ fontSize: "0.65rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "0.75rem" }}>
              🤖 Agent Summary
            </div>
            <div className="agent-summary-list">
              {Object.entries(report.agentStats || {}).map(([key, stat]) => {
                const names: Record<string, string> = {
                  crawler: "WebCrawler AI", vulnscan: "VulnScan AI",
                  authbreaker: "AuthBreaker AI", networkprobe: "NetworkProbe AI", reportgen: "ReportGen AI",
                };
                return (
                  <div key={key} className="agent-summary-row">
                    <div className="agent-summary-icon">{stat.icon}</div>
                    <div className="agent-summary-name">{names[key] || key}</div>
                    <div className="agent-summary-count" style={{ color: stat.color }}>{stat.findings}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <hr className="divider" style={{ margin: "1.25rem 0" }} />

          {/* Severity Bars */}
          <div>
            <div style={{ fontSize: "0.65rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "0.75rem" }}>
              📊 Distribusi
            </div>
            <div className="sev-bars">
              {(["critical", "high", "medium", "low", "info"] as Severity[]).map(s => {
                const count = report.counts[s] || 0;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={s} className="sev-bar-row">
                    <div className="sev-bar-header">
                      <span className="sev-bar-label">{s.charAt(0).toUpperCase() + s.slice(1)}</span>
                      <span className="sev-bar-count" style={{ color: SEV_COLORS[s] }}>{count}</span>
                    </div>
                    <div className="sev-bar-track">
                      <div className="sev-bar-fill" style={{ width: `${pct}%`, background: SEV_COLORS[s] }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
