// VulnScanner AI — ReportGen Agent
import { Finding, LogEntry, RiskInfo, ScanMode, ScanReport, Severity } from "@/lib/types";

const delay =
  (speedFactor: number) =>
  (ms: number): Promise<void> =>
    new Promise((r) => setTimeout(r, ms / speedFactor));

export function calculateRiskScore(findings: Finding[]): number {
  if (!findings.length) return 0;
  const weights: Record<string, number> = { critical: 40, high: 20, medium: 8, low: 3, info: 1 };
  let raw = 0;
  findings.forEach((f) => { raw += weights[f.severity] || 0; });
  const maxRaw = findings.length * 40;
  return Math.min(100, Math.round((raw / Math.max(maxRaw, 40)) * 100));
}

export function getRiskGrade(score: number): RiskInfo {
  if (score >= 80) return { grade: "F", label: "Kritis", color: "#ff3366" };
  if (score >= 60) return { grade: "D", label: "Berbahaya", color: "#ff6b35" };
  if (score >= 40) return { grade: "C", label: "Berisiko", color: "#fbbf24" };
  if (score >= 20) return { grade: "B", label: "Perlu Perhatian", color: "#0ea5e9" };
  return { grade: "A", label: "Relatif Aman", color: "#00ff88" };
}

export async function runReportGen(
  targetUrl: string,
  mode: ScanMode,
  allFindings: Finding[],
  onLog: (e: LogEntry) => void,
  onProgress: (pct: number) => void
): Promise<ScanReport> {
  const speedFactor = mode === "quick" ? 1 : mode === "deep" ? 2 : 3.5;
  const wait = delay(speedFactor);

  const log = (msg: string, type = "") => {
    const time = new Date().toLocaleTimeString("id-ID", { hour12: false });
    onLog({ time, msg, type });
  };

  log(`[INIT] ReportGen compiling ${allFindings.length} findings...`, "info");
  await wait(400);
  onProgress(10);

  // Deduplicate
  log(`[DEDUP] Removing duplicate findings...`);
  await wait(300);
  const deduped = allFindings.filter(
    (f, i, arr) => arr.findIndex((f2) => f2.title === f.title) === i
  );
  log(
    `[DEDUP] ${allFindings.length - deduped.length} duplicates removed.`,
    deduped.length < allFindings.length ? "warning" : "success"
  );
  onProgress(25);
  await wait(300);

  // Count
  const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  deduped.forEach((f) => { if (counts[f.severity] !== undefined) counts[f.severity]++; });
  log(
    `[STATS] Critical: ${counts.critical}, High: ${counts.high}, Medium: ${counts.medium}, Low: ${counts.low}`,
    "info"
  );
  onProgress(40);
  await wait(400);

  // Risk score
  log(`[SCORE] Calculating CVSS-based risk score...`, "info");
  await wait(400);
  const riskScore = calculateRiskScore(deduped);
  const riskInfo = getRiskGrade(riskScore);
  log(
    `[SCORE] Risk Score: ${riskScore}/100 — Grade ${riskInfo.grade} (${riskInfo.label})`,
    riskScore >= 60 ? "error" : "warning"
  );
  onProgress(60);
  await wait(350);

  // Sort
  const severityOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  const sorted = [...deduped].sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
  );
  log(`[SORT] Findings sorted by severity (critical first)`, "success");
  onProgress(75);
  await wait(300);

  log(`[GEN] Generating structured report...`, "info");
  await wait(500);

  const report: ScanReport = {
    id: Date.now().toString(),
    targetUrl,
    mode,
    scanDate: new Date().toISOString(),
    duration: null,
    findings: sorted,
    counts,
    riskScore,
    riskInfo,
    agentStats: {
      crawler:     { icon: "🕷️", color: "#00ff88", findings: sorted.filter((f) => f.agent === "WebCrawler AI").length },
      vulnscan:    { icon: "🛡️", color: "#ff3366", findings: sorted.filter((f) => f.agent === "VulnScan AI").length },
      authbreaker: { icon: "🔑", color: "#a855f7", findings: sorted.filter((f) => f.agent === "AuthBreaker AI").length },
      networkprobe:{ icon: "📡", color: "#0ea5e9", findings: sorted.filter((f) => f.agent === "NetworkProbe AI").length },
      reportgen:   { icon: "🧠", color: "#fbbf24", findings: 0 },
    },
  };

  onProgress(90);
  await wait(400);
  log(`[DONE] Report generated. ${sorted.length} findings compiled.`, "success");
  onProgress(100);
  return report;
}
