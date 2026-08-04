"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { HistoryEntry, ScanMode, ScanReport } from "@/lib/types";
import CRTCharacter from "@/components/CRTCharacter";
import { useFace } from "@/lib/FaceContext";

/* ================================================================
   Donut Chart (CSS conic-gradient, no external lib)
   ================================================================ */
function DonutChart({ critical = 0, high = 0, medium = 0, low = 0, info = 0 }: {
  critical?: number; high?: number; medium?: number; low?: number; info?: number;
}) {
  const total = critical + high + medium + low + info;

  if (total === 0) {
    return (
      <div className="donut-wrap">
        <div className="donut-empty">
          <div className="donut-empty-icon">[ ]</div>
          <div style={{ fontSize: "0.7rem" }}>Belum ada data</div>
        </div>
        <div className="donut-legend" />
      </div>
    );
  }

  const segments = [
    { label: "Critical", value: critical, color: "#E53E3E" },
    { label: "High",     value: high,     color: "#F56565" },
    { label: "Medium",   value: medium,   color: "#ECC94B" },
    { label: "Low",      value: low,      color: "#68D391" },
    { label: "Info",     value: info,     color: "#718096" },
  ].filter(s => s.value > 0);

  let cumulative = 0;
  const gradients = segments.map(s => {
    const pct = (s.value / total) * 100;
    const from = cumulative;
    cumulative += pct;
    return `${s.color} ${from.toFixed(1)}% ${cumulative.toFixed(1)}%`;
  });

  return (
    <div className="donut-wrap">
      <div
        className="donut-ring"
        style={{ background: `conic-gradient(${gradients.join(", ")})` }}
      >
        <div className="donut-ring-inner">
          <div className="donut-total-num">{total}</div>
          <div className="donut-total-label">Total Bug</div>
        </div>
      </div>

      <div className="donut-legend">
        {segments.map(s => (
          <div key={s.label} className="legend-row">
            <div className="legend-dot" style={{ background: s.color }} />
            <span className="legend-label">{s.label}</span>
            <span className="legend-pct" style={{ color: s.color }}>
              {Math.round((s.value / total) * 100)}%
            </span>
            <span className="legend-count">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================================================================
   Toast helper
   ================================================================ */
function showToast(msg: string, type = "info") {
  const c = document.getElementById("toastContainer");
  if (!c) return;
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

/* ================================================================
   HOME PAGE
   ================================================================ */
export default function HomePage() {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { customFace, setCustomFace } = useFace();   // global, sync semua halaman

  const [url, setUrl]   = useState("");
  const [mode, setMode] = useState<ScanMode>("quick");
  const [lastReport, setLastReport]   = useState<ScanReport | null>(null);
  const [recentScans, setRecentScans] = useState<HistoryEntry[]>([]);
  const [mounted, setMounted]         = useState(false);

  /* ---- Load last report & history ---- */
  useEffect(() => {
    setMounted(true);
    const raw = sessionStorage.getItem("currentReport");
    if (raw) setLastReport(JSON.parse(raw));

    const history: HistoryEntry[] = JSON.parse(localStorage.getItem("scanHistory") || "[]");
    setRecentScans(history.slice(0, 5));
  }, []);

  /* ---- Matrix Rain Canvas — covers full hero incl. stats ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const hero = canvas.parentElement;
    const resize = () => {
      canvas.width  = window.innerWidth;
      canvas.height = hero ? hero.offsetHeight : window.innerHeight;
    };
    resize();

    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789<>{}[]/?!@#$%^&*_+-=;:|`";
    const sz = 13;
    let cols = Math.floor(canvas.width / sz);
    let drops = Array(cols).fill(1);

    const draw = () => {
      ctx.fillStyle = "rgba(24,24,27,0.055)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(142,195,179,0.55)";
      ctx.font = `${sz}px 'JetBrains Mono', monospace`;
      for (let i = 0; i < drops.length; i++) {
        ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * sz, drops[i] * sz);
        if (drops[i] * sz > canvas.height && Math.random() > 0.975) drops[i] = 0;
        drops[i]++;
      }
    };

    const interval = setInterval(draw, 65);
    const onResize = () => { resize(); cols = Math.floor(canvas.width / sz); drops = Array(cols).fill(1); };
    window.addEventListener("resize", onResize);
    return () => { clearInterval(interval); window.removeEventListener("resize", onResize); };
  }, []);

  /* ---- Initiate Scan ---- */
  const handleScan = () => {
    const trimmed = url.trim();
    if (!trimmed) { showToast("Masukkan URL target terlebih dahulu!", "warning"); return; }
    let normalized = trimmed;
    if (!/^https?:\/\//i.test(trimmed)) normalized = "https://" + trimmed;
    try { new URL(normalized); } catch {
      showToast("URL tidak valid. Contoh: https://example.com", "error");
      return;
    }
    sessionStorage.setItem("scanTarget", normalized);
    sessionStorage.setItem("scanMode", mode);
    router.push("/scanner");
  };

  /* ---- Helpers ---- */
  const riskColor = (score: number) =>
    score >= 80 ? "var(--critical)" : score >= 60 ? "var(--high)" : score >= 40 ? "var(--medium)" : "var(--low)";

  const modeLabels: Record<string, string> = { quick: "Quick", deep: "Deep", full: "Full" };

  const counts = lastReport?.counts ?? { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  const totalBugs = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <>
      {/* HERO SECTION */}
      <section className="hero">
        <canvas
          ref={canvasRef}
          style={{ opacity: 0.35, pointerEvents: "none", zIndex: 0 }}
        />
        <div className="hero-glow" />

        {/* Two-column layout: content left, CRT character right */}
        <div className="hero-with-character">
          {/* LEFT: Text & Scanner Input */}
          <div className="hero-content-left">
            <div className="hero-eyebrow anim-fadeInUp">
              AI-Powered Web Security Scanner
            </div>

            <h1 className="hero-title anim-fadeInUp delay-1">
              VULN<span className="title-accent">SCANNER</span> AI
            </h1>

            <p className="hero-subtitle anim-fadeInUp delay-2">
              Temukan celah keamanan website sebelum hacker menemukannya.
            </p>

            {/* Scan Input Box */}
            <div className="scan-box anim-fadeInUp delay-3">
              <div className="scan-box-inner">
                <div className="scan-input-row">
                  <input
                    id="urlInput"
                    type="url"
                    className="input-field mono"
                    placeholder="https://target-website.com"
                    autoComplete="off"
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleScan()}
                  />
                  <button className="btn btn-primary btn-lg" onClick={handleScan}>
                    Mulai Analisis
                  </button>
                </div>

                <div className="scan-modes">
                  {(["quick", "deep", "full"] as const).map(m => (
                    <button
                      key={m}
                      className={`scan-mode-btn${mode === m ? " active" : ""}`}
                      onClick={() => setMode(m)}
                    >
                      <span className="mode-label">
                        {m === "quick" ? "Quick Scan" : m === "deep" ? "Deep Scan" : "Full Audit"}
                      </span>
                      <span className="mode-time">
                        {m === "quick" ? "~2 mnt" : m === "deep" ? "~8 mnt" : "~20 mnt"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="scan-disclaimer anim-fadeInUp delay-4">
              <span>
                Hanya untuk <strong>ethical security testing</strong>. Pastikan Anda memiliki izin
                dari pemilik website sebelum scanning. Penggunaan tanpa izin dapat melanggar hukum.
              </span>
            </div>
          </div>

          {/* RIGHT: CRT Monitor Character + Face Customizer */}
          <div className="hero-character-right anim-fadeInUp delay-2">
            <div className="crt-float">
              <CRTCharacter customFace={customFace} />
            </div>
            {/* Face Customizer */}
            <div className="crt-face-customizer">
              <label className="crt-customizer-label">Custom wajah</label>
              <div className="crt-customizer-row">
                <input
                  type="text"
                  className="crt-customizer-input"
                  placeholder=""
                  maxLength={6}
                  value={customFace}
                  onChange={e => setCustomFace(e.target.value)}
                />
                {customFace && (
                  <button
                    className="crt-customizer-clear"
                    onClick={() => setCustomFace("")}
                    title="Reset"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CARA KERJA SECTION */}
      <section className="cara-kerja-section" id="cara-kerja">
        <div className="container">
          {/* Header row: text left, mini robot right */}
          <div className="cara-kerja-header-row">
            <div>
              <div className="section-eyebrow">Cara Kerja</div>
              <h2 className="section-title">Dari URL ke Laporan Lengkap</h2>
              <p className="section-desc">
                4 langkah sederhana, 5 AI agent, hasil analisis komprehensif dalam hitungan menit.
              </p>
            </div>
            {/* Mini CRT robot — kecil, dekoratif, pakai wajah yg sama */}
            <div className="crt-mini-float" style={{ marginBottom: "0.5rem" }}>
              <CRTCharacter mini label="AI Agent" customFace={customFace} />
            </div>
          </div>

          <div className="steps-grid">
            {[
              { num: "01", title: "Input URL Target", desc: "Masukkan URL website target, pilih mode scan (Quick/Deep/Full Audit), klik Mulai Analisis. Pastikan punya izin dari pemilik." },
              { num: "02", title: "5 Agent Paralel", desc: "WebCrawler menjelajahi struktur, VulnScan menguji payload, AuthBreaker membobol auth, NetworkProbe mengaudit jaringan, semua bersamaan." },
              { num: "03", title: "Deteksi dan Analisis", desc: "Setiap agent menemukan celah di area spesialisasinya: SQLi, XSS, IDOR, JWT flaw, CSRF, header mismatch, SSL/TLS issues, dan lebih banyak lagi." },
              { num: "04", title: "Laporan Terstruktur", desc: "ReportGen AI mengompilasi semua temuan dengan CVSS score, tingkat severity, Proof of Concept, dan rekomendasi perbaikan yang spesifik." },
            ].map((step, i) => (
              <div key={step.num} className={`step-card anim-fadeInUp delay-${i + 1}`}>
                <div className="step-num">{step.num}</div>
                <div className="step-title">{step.title}</div>
                <div className="step-desc">{step.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DASHBOARD / HASIL SCAN SECTION */}
      <section className="dashboard-section section" id="dashboard">
        <div className="container">
          {/* Header row: title + mini robot */}
          <div className="dashboard-header-row">
            <div>
              <div className="section-eyebrow">
                {lastReport ? "Hasil Scan Terakhir" : "Dashboard Keamanan"}
              </div>
              <h2 className="section-title">
                {lastReport
                  ? lastReport.targetUrl.replace(/^https?:\/\//, "")
                  : "Mulai scan pertama Anda"}
              </h2>
              {!lastReport && (
                <p className="section-desc" style={{ marginBottom: "0" }}>
                  Masukkan URL di atas dan klik &quot;Mulai Analisis&quot; — hasil akan muncul di sini.
                </p>
              )}
            </div>
            {/* Mini CRT robot — kecil di pojok kanan header */}
            <div className="crt-mini-float" style={{ marginBottom: "0.25rem" }}>
              <CRTCharacter mini label="Scanner" customFace={customFace} />
            </div>
          </div>

          {lastReport && mounted && (
            <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap", marginBottom: "2rem", marginTop: "0.5rem" }}>
              <span className="report-badge" suppressHydrationWarning>
                {new Date(lastReport.scanDate).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
              </span>
              <span className="report-badge">
                {modeLabels[lastReport.mode] || lastReport.mode}
              </span>
              {lastReport.duration != null && (
                <span className="report-badge">
                  {Math.floor(lastReport.duration / 60)}m {lastReport.duration % 60}s
                </span>
              )}
            </div>
          )}

          {/* Stat Cards Row */}
          <div className="stat-cards-row">
            <div className="stat-card" style={{ "--stat-color": "#E53E3E" } as React.CSSProperties}>
              <div className="stat-card-value">{totalBugs}</div>
              <div className="stat-card-label">Total Bug Ditemukan</div>
              <div className="stat-card-sub">
                {lastReport ? `${counts.critical} critical, ${counts.high} high` : "Belum ada scan"}
              </div>
            </div>

            <div className="stat-card" style={{ "--stat-color": "var(--critical)" } as React.CSSProperties}>
              <div className="stat-card-value">{counts.critical}</div>
              <div className="stat-card-label">Critical / High</div>
              <div className="stat-card-sub">
                {counts.critical + counts.high} butuh penanganan segera
              </div>
            </div>

            <div className="stat-card" style={{ "--stat-color": "var(--accent)" } as React.CSSProperties}>
              <div className="stat-card-value" style={{ fontSize: "1rem", marginTop: "0.35rem", fontFamily: "var(--font-mono)" }}>
                {lastReport
                  ? lastReport.targetUrl.replace(/^https?:\/\//, "").split("/")[0].slice(0, 22)
                  : "N/A"}
              </div>
              <div className="stat-card-label">Target Aktif</div>
              <div className="stat-card-sub">{lastReport ? "Scan selesai" : "Belum ada target"}</div>
            </div>

            <div className="stat-card" style={{ "--stat-color": lastReport ? "var(--low)" : "var(--text-muted)" } as React.CSSProperties}>
              <div className="stat-card-value" style={{ fontSize: "1.5rem", marginTop: "0.35rem" }}>
                {lastReport
                  ? (lastReport.riskInfo?.grade ?? "N/A")
                  : "N/A"}
              </div>
              <div className="stat-card-label">Status / Grade</div>
              <div className="stat-card-sub">{lastReport?.riskInfo?.label ?? "Menunggu scan"}</div>
            </div>
          </div>

          {/* Chart + Table */}
          <div className="dashboard-body">
            {/* Donut Chart */}
            <div className="chart-card">
              <div className="chart-card-title">Distribusi Severity</div>
              <DonutChart {...counts} />

              {lastReport && (
                <div style={{ marginTop: "1.25rem", textAlign: "center" }}>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: "2rem", lineHeight: 1, color: riskColor(lastReport.riskScore) }}>
                    {lastReport.riskScore}<span style={{ fontSize: "1rem", color: "var(--text-muted)" }}>/100</span>
                  </div>
                  <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginTop: "0.2rem" }}>
                    Risk Score — Grade {lastReport.riskInfo?.grade}
                  </div>
                </div>
              )}
            </div>

            {/* Recent Scans Table */}
            <div className="table-card">
              <div className="table-card-header">
                <div className="table-card-title">Recent Scans</div>
                <a href="/history" className="btn btn-ghost btn-xs">Lihat Semua</a>
              </div>

              {recentScans.length === 0 ? (
                <div className="table-empty">
                  <div className="table-empty-icon">[ ]</div>
                  <div>Belum ada riwayat scan</div>
                  <div style={{ marginTop: "0.35rem", fontSize: "0.72rem" }}>
                    Mulai scan pertama Anda
                  </div>
                </div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Target</th>
                      <th>Severity</th>
                      <th>Score</th>
                      <th>Waktu</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentScans.map((scan) => {
                      const d = new Date(scan.scanDate);
                      const timeStr = d.toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
                      return (
                        <tr key={scan.id}>
                          <td>
                            <div className="td-target">
                              {scan.targetUrl.replace(/^https?:\/\//, "").split("/")[0].slice(0, 24)}
                            </div>
                            <div className="td-target-sub">{modeLabels[scan.mode] || scan.mode}</div>
                          </td>
                          <td>
                            <div className="td-sev">
                              {(scan.counts.critical || 0) > 0 && (
                                <span className="sev-chip c">{scan.counts.critical}C</span>
                              )}
                              {(scan.counts.high || 0) > 0 && (
                                <span className="sev-chip h">{scan.counts.high}H</span>
                              )}
                              {(scan.counts.medium || 0) > 0 && (
                                <span className="sev-chip m">{scan.counts.medium}M</span>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="td-score" style={{ color: riskColor(scan.riskScore) }}>
                              {scan.riskScore}
                            </div>
                          </td>
                          <td><div className="td-time">{timeStr}</div></td>
                          <td>
                            <button
                              className="btn btn-ghost btn-xs"
                              onClick={() => {
                                const rep = { ...scan, findings: [], agentStats: {} };
                                sessionStorage.setItem("currentReport", JSON.stringify(rep));
                                router.push("/report");
                              }}
                            >
                              Lihat Detail
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* CTA & FOOTER */}
      <div className="cta-section">
        <h2 className="cta-title">Amankan Website Anda Sekarang</h2>
        <p className="cta-desc">Gratis, cepat, dan komprehensif, powered by 5 AI agents.</p>
        <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); document.getElementById("urlInput")?.focus(); }}
          >
            Mulai Analisis
          </button>
          <a href="/history" className="btn btn-secondary btn-lg">Riwayat Scan</a>
        </div>
      </div>

      <footer className="site-footer">
        <div className="site-footer-logo">VULNSCANNER AI</div>
        <p>Platform keamanan web berbasis AI untuk ethical security testing</p>
        <p style={{ marginTop: "0.35rem", opacity: 0.5 }}>
          Hanya gunakan pada website yang Anda miliki atau dengan izin eksplisit.
        </p>
      </footer>
    </>
  );
}
