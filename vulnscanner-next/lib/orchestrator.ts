// VulnScanner AI — Orchestrator
import { runCrawler } from "@/lib/agents/crawler";
import { runVulnScan } from "@/lib/agents/vulnscan";
import { runAuthBreaker } from "@/lib/agents/authbreaker";
import { runNetworkProbe } from "@/lib/agents/networkprobe";
import { runReportGen } from "@/lib/agents/reportgen";
import { Endpoint, Finding, ScanCallbacks, ScanMode, ScanReport } from "@/lib/types";

let stopped = false;
let isRunning = false;
let scanStartTime: number | null = null;

export function stopScan() {
  stopped = true;
  isRunning = false;
}

export function isScanning() {
  return isRunning;
}

function saveToHistory(report: ScanReport) {
  if (typeof window === "undefined") return;
  const HIST_KEY = "scanHistory";
  const history = JSON.parse(localStorage.getItem(HIST_KEY) || "[]");
  const entry = {
    id: report.id,
    targetUrl: report.targetUrl,
    mode: report.mode,
    scanDate: report.scanDate,
    duration: report.duration,
    counts: report.counts,
    riskScore: report.riskScore,
    riskInfo: report.riskInfo,
    status: "completed",
  };
  history.unshift(entry);
  if (history.length > 100) history.splice(100);
  localStorage.setItem(HIST_KEY, JSON.stringify(history));
}

export async function startScan(
  targetUrl: string,
  mode: ScanMode,
  callbacks: ScanCallbacks
): Promise<ScanReport | null> {
  const {
    onAgentLog, onAgentProgress, onAgentStatus,
    onFinding, onEndpoint, onOverallProgress, onComplete,
  } = callbacks;

  stopped = false;
  isRunning = true;
  scanStartTime = Date.now();

  const log = (agentName: string, msg: string, type: string) =>
    onAgentLog(agentName, {
      msg, type,
      time: new Date().toLocaleTimeString("id-ID", { hour12: false }),
    });

  onOverallProgress(3, "🔄 Inisialisasi semua agent...");

  // Phase 1: Crawler
  onAgentStatus("WebCrawler AI", "running");
  onOverallProgress(5, "🕷️ WebCrawler AI sedang menjelajahi website...");

  const endpoints: Endpoint[] = await runCrawler(
    targetUrl, mode,
    (e) => log("WebCrawler AI", e.msg, e.type),
    (ep) => onEndpoint(ep),
    (pct) => {
      onAgentProgress("WebCrawler AI", pct);
      onOverallProgress(5 + Math.round(pct * 0.2), "🕷️ WebCrawler AI sedang berjalan...");
    }
  );
  onAgentStatus("WebCrawler AI", "done");

  if (stopped) return null;

  onOverallProgress(25, "🚀 Meluncurkan 3 agent paralel...");
  onAgentStatus("VulnScan AI", "running");
  onAgentStatus("AuthBreaker AI", "running");
  onAgentStatus("NetworkProbe AI", "running");

  const agentProgress = { vuln: 0, auth: 0, net: 0 };

  const updateOverall = () => {
    const avg = (agentProgress.vuln + agentProgress.auth + agentProgress.net) / 3;
    const overall = 25 + Math.round(avg * 0.55);
    const statuses = [];
    if (agentProgress.vuln < 100) statuses.push("🛡️ VulnScan");
    if (agentProgress.auth < 100) statuses.push("🔑 AuthBreaker");
    if (agentProgress.net < 100)  statuses.push("📡 NetworkProbe");
    const text = statuses.length > 0
      ? statuses.join(" & ") + " AI berjalan paralel..."
      : "✅ Semua agent selesai, menyusun laporan...";
    onOverallProgress(overall, text);
  };

  const [vulnFindings, authFindings, netFindings] = await Promise.all([
    runVulnScan(
      targetUrl, mode, endpoints,
      (e) => log("VulnScan AI", e.msg, e.type),
      (f) => onFinding(f),
      (pct) => { agentProgress.vuln = pct; onAgentProgress("VulnScan AI", pct); updateOverall(); }
    ),
    runAuthBreaker(
      targetUrl, mode,
      (e) => log("AuthBreaker AI", e.msg, e.type),
      (f) => onFinding(f),
      (pct) => { agentProgress.auth = pct; onAgentProgress("AuthBreaker AI", pct); updateOverall(); }
    ),
    runNetworkProbe(
      targetUrl, mode,
      (e) => log("NetworkProbe AI", e.msg, e.type),
      (f) => onFinding(f),
      (pct) => { agentProgress.net = pct; onAgentProgress("NetworkProbe AI", pct); updateOverall(); }
    ),
  ]);

  onAgentStatus("VulnScan AI", "done");
  onAgentStatus("AuthBreaker AI", "done");
  onAgentStatus("NetworkProbe AI", "done");

  if (stopped) return null;

  onOverallProgress(82, "🧠 ReportGen AI sedang menyusun laporan...");
  onAgentStatus("ReportGen AI", "running");

  const allFindings: Finding[] = [...vulnFindings, ...authFindings, ...netFindings];

  const report = await runReportGen(
    targetUrl, mode, allFindings,
    (e) => log("ReportGen AI", e.msg, e.type),
    (pct) => {
      onAgentProgress("ReportGen AI", pct);
      onOverallProgress(82 + Math.round(pct * 0.17), "🧠 ReportGen AI sedang bekerja...");
    }
  );

  onAgentStatus("ReportGen AI", "done");

  const elapsed = Math.round((Date.now() - (scanStartTime || Date.now())) / 1000);
  report.duration = elapsed;
  isRunning = false;

  onOverallProgress(100, "✅ Scanning selesai! Laporan siap.");
  saveToHistory(report);

  if (typeof window !== "undefined") {
    sessionStorage.setItem("currentReport", JSON.stringify(report));
  }

  onComplete(report);
  return report;
}
