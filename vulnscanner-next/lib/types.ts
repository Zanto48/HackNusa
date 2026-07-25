// VulnScanner AI — Types
export type ScanMode = "quick" | "deep" | "full";
export type Severity = "critical" | "high" | "medium" | "low" | "info";
export type AgentStatus = "idle" | "running" | "done" | "error";

export interface LogEntry {
  time: string;
  msg: string;
  type: string;
}

export interface Endpoint {
  method: string;
  path: string;
  url: string;
}

export interface Finding {
  id: number;
  title: string;
  severity: Severity;
  cvss: number;
  url: string;
  parameter: string;
  description: string;
  poc: string;
  remediation: string;
  references: string[];
  agent: string;
}

export interface RiskInfo {
  grade: string;
  label: string;
  color: string;
}

export interface ScanReport {
  id: string;
  targetUrl: string;
  mode: ScanMode;
  scanDate: string;
  duration: number | null;
  findings: Finding[];
  counts: Record<Severity, number>;
  riskScore: number;
  riskInfo: RiskInfo;
  agentStats: Record<string, { icon: string; color: string; findings: number }>;
}

export interface HistoryEntry {
  id: string;
  targetUrl: string;
  mode: ScanMode;
  scanDate: string;
  duration: number;
  counts: Record<Severity, number>;
  riskScore: number;
  riskInfo: RiskInfo;
  status: string;
}

export interface AgentCallbacks {
  onLog: (entry: LogEntry) => void;
  onProgress: (pct: number) => void;
}

export interface ScanCallbacks {
  onAgentLog: (agentName: string, log: LogEntry) => void;
  onAgentProgress: (agentName: string, pct: number) => void;
  onAgentStatus: (agentName: string, status: AgentStatus) => void;
  onFinding: (finding: Finding) => void;
  onEndpoint: (endpoint: Endpoint) => void;
  onOverallProgress: (pct: number, statusText: string) => void;
  onComplete: (report: ScanReport) => void;
}
