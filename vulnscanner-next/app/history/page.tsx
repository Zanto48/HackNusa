"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HistoryEntry, ScanMode, Severity } from "@/lib/types";

const HIST_KEY = "scanHistory";
const PER_PAGE = 10;

function genDemoHistory(): HistoryEntry[] {
  const sites = [
    "https://demo-shop.example.com", "https://myblog.example.net",
    "https://company-portal.example.org", "https://api.example.dev",
    "https://testsite.example.com", "https://admin-panel.example.io",
  ];
  const modes: ScanMode[] = ["quick", "deep", "full"];
  return Array.from({ length: 12 }, (_, i) => {
    const score = Math.floor(Math.random() * 85) + 10;
    const grade = score >= 80 ? "F" : score >= 60 ? "D" : score >= 40 ? "C" : score >= 20 ? "B" : "A";
    const gradeColors: Record<string, string> = { F: "var(--critical)", D: "var(--high)", C: "var(--medium)", B: "#63B3ED", A: "var(--low)" };
    const gradeLabels: Record<string, string> = { F: "Kritis", D: "Berbahaya", C: "Berisiko", B: "Perlu Perhatian", A: "Relatif Aman" };
    const d = new Date(); d.setDate(d.getDate() - i * 3);
    return {
      id: `demo-${i}-${Date.now()}`,
      targetUrl: sites[i % sites.length],
      mode: modes[i % modes.length],
      scanDate: d.toISOString(),
      duration: 30 + Math.floor(Math.random() * 500),
      counts: {
        critical: Math.floor(Math.random() * (grade === "F" ? 4 : 2)),
        high:     Math.floor(Math.random() * 4),
        medium:   Math.floor(Math.random() * 5),
        low:      Math.floor(Math.random() * 4),
        info:     Math.floor(Math.random() * 3),
      },
      riskScore: score,
      riskInfo: { grade, label: gradeLabels[grade], color: gradeColors[grade] },
      status: "completed",
    };
  });
}

function riskColor(score: number) {
  if (score >= 80) return "var(--critical)";
  if (score >= 60) return "var(--high)";
  if (score >= 40) return "var(--medium)";
  return "var(--low)";
}

function showToast(msg: string, type = "success") {
  const c = document.getElementById("toastContainer");
  if (!c) return;
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

export default function HistoryPage() {
  const router = useRouter();
  const [all, setAll]           = useState<HistoryEntry[]>([]);
  const [filtered, setFiltered] = useState<HistoryEntry[]>([]);
  const [page, setPage]         = useState(1);
  const [search, setSearch]     = useState("");
  const [modeF, setModeF]       = useState("all");
  const [sevF, setSevF]         = useState("all");
  const [sortF, setSortF]       = useState("newest");
  const [delModal, setDelModal] = useState<{ open: boolean; id?: string; url?: string }>({ open: false });
  const [clearModal, setClearModal] = useState(false);

  const applyFilters = (
    history: HistoryEntry[], s: string, m: string, sev: string, sort: string
  ) => {
    let result = history.filter(h => {
      const matchS = !s || h.targetUrl.toLowerCase().includes(s.toLowerCase());
      const matchM = m === "all" || h.mode === m;
      const matchSev =
        sev === "all" ||
        (sev === "critical" && (h.counts.critical || 0) > 0) ||
        (sev === "high"     && (h.counts.high     || 0) > 0) ||
        (sev === "medium"   && (h.counts.medium   || 0) > 0);
      return matchS && matchM && matchSev;
    });
    result.sort((a, b) => {
      if (sort === "oldest")       return new Date(a.scanDate).getTime() - new Date(b.scanDate).getTime();
      if (sort === "highest-risk") return (b.riskScore || 0) - (a.riskScore || 0);
      if (sort === "most-findings") {
        const ta = Object.values(a.counts).reduce((x, v) => x + v, 0);
        const tb = Object.values(b.counts).reduce((x, v) => x + v, 0);
        return tb - ta;
      }
      return new Date(b.scanDate).getTime() - new Date(a.scanDate).getTime();
    });
    setFiltered(result);
    setPage(1);
  };

  const loadHistory = () => {
    let h: HistoryEntry[] = [];
    try { h = JSON.parse(localStorage.getItem(HIST_KEY) || "[]"); } catch { h = []; }
    if (!h.length) { h = genDemoHistory(); localStorage.setItem(HIST_KEY, JSON.stringify(h)); }
    setAll(h);
    return h;
  };

  useEffect(() => {
    const h = loadHistory();
    applyFilters(h, "", "all", "all", "newest");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = (s = search, m = modeF, sev = sevF, sort = sortF) => {
    setSearch(s); setModeF(m); setSevF(sev); setSortF(sort);
    applyFilters(all, s, m, sev, sort);
  };

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const start = (page - 1) * PER_PAGE;
  const pageItems = filtered.slice(start, start + PER_PAGE);

  const totalScans    = all.length;
  const totalCritical = all.reduce((a, h) => a + (h.counts.critical || 0), 0);
  const uniqueTargets = new Set(all.map(h => { try { return new URL(h.targetUrl).hostname; } catch { return h.targetUrl; } })).size;
  const totalFindings = all.reduce((a, h) => a + Object.values(h.counts).reduce((x, v) => x + v, 0), 0);

  const modeLabels: Record<string, string> = { quick: "Quick", deep: "Deep", full: "Full" };

  const viewReport = (entry: HistoryEntry) => {
    const rep = {
      id: entry.id, targetUrl: entry.targetUrl, mode: entry.mode, scanDate: entry.scanDate,
      duration: entry.duration, counts: entry.counts, riskScore: entry.riskScore,
      riskInfo: entry.riskInfo, findings: [], agentStats: {
        crawler:      { icon: "", color: "var(--low)",      findings: 0 },
        vulnscan:     { icon: "", color: "var(--critical)", findings: (entry.counts.critical || 0) + (entry.counts.high || 0) },
        authbreaker:  { icon: "", color: "var(--medium)",   findings: Math.ceil((entry.counts.high || 0) / 2) },
        networkprobe: { icon: "", color: "var(--accent)",   findings: entry.counts.medium || 0 },
        reportgen:    { icon: "", color: "#F6AD55",         findings: 0 },
      },
    };
    sessionStorage.setItem("currentReport", JSON.stringify(rep));
    router.push("/report");
  };

  const deleteScan = (id: string) => {
    const next = all.filter(h => h.id !== id);
    localStorage.setItem(HIST_KEY, JSON.stringify(next));
    setAll(next);
    applyFilters(next, search, modeF, sevF, sortF);
    setDelModal({ open: false });
    showToast("Riwayat scan berhasil dihapus.", "success");
  };

  const clearAll = () => {
    localStorage.removeItem(HIST_KEY);
    setAll([]); setFiltered([]); setClearModal(false);
    showToast("Semua riwayat scan dihapus.", "success");
  };

  return (
    <div className="history-page">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-eyebrow">Riwayat Scan</div>
        <h1 className="page-header-title" style={{ fontFamily: "var(--font-display)", letterSpacing: "0.04em" }}>
          SCAN HISTORY
        </h1>
        <div className="page-header-sub">
          Semua hasil scan yang telah dilakukan. Klik &quot;Lihat Detail&quot; untuk melihat laporan lengkap.
        </div>
      </div>

      {/* Stats */}
      <div className="history-stats">
        {[
          { num: totalScans,    label: "Total Scans",    color: "var(--accent)" },
          { num: totalCritical, label: "Critical Bugs",  color: "var(--critical)" },
          { num: uniqueTargets, label: "Unique Targets", color: "var(--medium)" },
          { num: totalFindings, label: "Total Findings", color: "var(--low)" },
        ].map(s => (
          <div key={s.label} className="history-stat-card">
            <div>
              <div className="history-stat-num" style={{ color: s.color }}>{s.num}</div>
              <div className="history-stat-label">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <div className="filter-search-wrap">
          <input
            className="filter-search"
            placeholder="Cari URL target..."
            value={search}
            onChange={e => onChange(e.target.value)}
          />
        </div>
        <select className="select-field" value={sevF} onChange={e => onChange(search, modeF, e.target.value)}>
          <option value="all">Semua Severity</option>
          <option value="critical">Ada Critical</option>
          <option value="high">Ada High</option>
          <option value="medium">Ada Medium</option>
        </select>
        <select className="select-field" value={modeF} onChange={e => onChange(search, e.target.value)}>
          <option value="all">Semua Mode</option>
          <option value="quick">Quick Scan</option>
          <option value="deep">Deep Scan</option>
          <option value="full">Full Audit</option>
        </select>
        <select className="select-field" value={sortF} onChange={e => onChange(search, modeF, sevF, e.target.value)}>
          <option value="newest">Terbaru</option>
          <option value="oldest">Terlama</option>
          <option value="highest-risk">Risk Tertinggi</option>
          <option value="most-findings">Paling Banyak Temuan</option>
        </select>
        <button className="btn btn-danger btn-sm" onClick={() => setClearModal(true)}>Hapus Semua</button>
      </div>

      {/* Table */}
      <div className="history-table-wrap">
        {all.length === 0 ? (
          <div className="table-empty">
            <div className="table-empty-icon">[ ]</div>
            <div style={{ marginBottom: "0.35rem", fontWeight: 600 }}>Belum ada riwayat scan</div>
            <div style={{ fontSize: "0.78rem" }}>Mulai scan dari halaman utama.</div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="table-empty">
            <div className="table-empty-icon">[ ]</div>
            <div>Tidak ada hasil yang cocok dengan filter.</div>
          </div>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>Target URL</th>
                <th>Severity</th>
                <th>Risk Score</th>
                <th>Durasi</th>
                <th>Waktu Scan</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map(h => {
                const totalF = Object.values(h.counts).reduce((a, v) => a + v, 0);
                const mins = Math.floor(h.duration / 60);
                const secs = h.duration % 60;
                return (
                  <tr key={h.id}>
                    <td>
                      <div className="h-target-url">{h.targetUrl}</div>
                      <div className="h-target-mode">{modeLabels[h.mode]} · {totalF} temuan</div>
                    </td>
                    <td>
                      <div className="td-sev">
                        {(h.counts.critical || 0) > 0 && <span className="sev-chip c">{h.counts.critical}C</span>}
                        {(h.counts.high     || 0) > 0 && <span className="sev-chip h">{h.counts.high}H</span>}
                        {(h.counts.medium   || 0) > 0 && <span className="sev-chip m">{h.counts.medium}M</span>}
                        {(h.counts.low      || 0) > 0 && <span className="sev-chip l">{h.counts.low}L</span>}
                      </div>
                    </td>
                    <td>
                      <div className="h-risk-score" style={{ color: riskColor(h.riskScore) }}>
                        {h.riskScore}<span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>/100</span>
                      </div>
                    </td>
                    <td>
                      <div className="h-duration">{mins > 0 ? `${mins}m ${secs}s` : `${secs}s`}</div>
                    </td>
                    <td>
                      <div className="h-date">
                        {new Date(h.scanDate).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </td>
                    <td>
                      <span className="h-status-chip">
                        <span>●</span> Selesai
                      </span>
                    </td>
                    <td>
                      <div className="h-actions">
                        <button className="h-action-btn view" title="Lihat Detail" onClick={() => viewReport(h)}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="8" strokeWidth="3" />
                            <line x1="12" y1="12" x2="12" y2="16" />
                          </svg>
                        </button>
                        <button className="h-action-btn delete" title="Hapus" onClick={() => setDelModal({ open: true, id: h.id, url: h.targetUrl })}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {filtered.length > PER_PAGE && (
        <div className="pagination">
          <div className="pagination-info">
            {start + 1}–{Math.min(start + PER_PAGE, filtered.length)} dari {filtered.length} scan
          </div>
          <div className="pagination-controls">
            <button className="page-btn" disabled={page === 1} onClick={() => setPage(p => p - 1)}>&#8249;</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(p => Math.abs(p - page) <= 2)
              .map(p => (
                <button key={p} className={`page-btn${p === page ? " active" : ""}`} onClick={() => setPage(p)}>{p}</button>
              ))}
            <button className="page-btn" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>&#8250;</button>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      <div className={`modal-overlay${delModal.open ? " open" : ""}`}
        onClick={e => e.target === e.currentTarget && setDelModal({ open: false })}>
        <div className="modal-box">
          <div className="modal-title">Hapus Riwayat Scan?</div>
          <div className="modal-desc">Scan untuk:<br /><strong style={{ fontFamily: "var(--font-mono)", fontSize: "0.85rem" }}>{delModal.url}</strong></div>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setDelModal({ open: false })}>Batal</button>
            <button className="btn btn-danger" onClick={() => delModal.id && deleteScan(delModal.id)}>Hapus</button>
          </div>
        </div>
      </div>

      {/* Clear All Modal */}
      <div className={`modal-overlay${clearModal ? " open" : ""}`}
        onClick={e => e.target === e.currentTarget && setClearModal(false)}>
        <div className="modal-box">
          <div className="modal-title">Hapus Semua Riwayat?</div>
          <div className="modal-desc">{all.length} riwayat scan akan dihapus permanen dan tidak bisa dikembalikan.</div>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setClearModal(false)}>Batal</button>
            <button className="btn btn-danger" onClick={clearAll}>Hapus Semua</button>
          </div>
        </div>
      </div>
    </div>
  );
}
