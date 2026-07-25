/* =============================================
   VulnScanner AI — ReportGen Agent
   Compiles findings and calculates risk score
   ============================================= */

window.ReportGenAgent = {
  name: 'ReportGen AI',
  icon: '🧠',
  color: '#fbbf24',
  bg: 'rgba(251,191,36,0.08)',
  border: 'rgba(251,191,36,0.2)',

  logs: [],
  progress: 0,
  report: null,
  status: 'idle',

  reset() {
    this.logs = [];
    this.progress = 0;
    this.report = null;
    this.status = 'idle';
  },

  calculateRiskScore(findings) {
    if (!findings.length) return 0;

    const weights = { critical: 40, high: 20, medium: 8, low: 3, info: 1 };
    let raw = 0;
    findings.forEach(f => { raw += weights[f.severity] || 0; });

    // Normalize to 0-100
    const maxRaw = findings.length * 40;
    return Math.min(100, Math.round((raw / Math.max(maxRaw, 40)) * 100));
  },

  getRiskGrade(score) {
    if (score >= 80) return { grade: 'F', label: 'Kritis', color: '#ff3366' };
    if (score >= 60) return { grade: 'D', label: 'Berbahaya', color: '#ff6b35' };
    if (score >= 40) return { grade: 'C', label: 'Berisiko', color: '#fbbf24' };
    if (score >= 20) return { grade: 'B', label: 'Perlu Perhatian', color: '#0ea5e9' };
    return { grade: 'A', label: 'Relatif Aman', color: '#00ff88' };
  },

  async run(targetUrl, mode, allFindings, onLog, onProgress) {
    this.status = 'running';
    const speedFactor = mode === 'quick' ? 1 : mode === 'deep' ? 2 : 3.5;
    const delay = (ms) => new Promise(r => setTimeout(r, ms / speedFactor));

    const log = (msg, type = '') => {
      const time = new Date().toLocaleTimeString('id-ID', { hour12: false });
      this.logs.push({ time, msg, type });
      onLog && onLog({ time, msg, type });
    };

    const setProgress = (pct) => {
      this.progress = pct;
      onProgress && onProgress(pct);
    };

    log(`[INIT] ReportGen compiling ${allFindings.length} findings...`, 'info');
    await delay(400);
    setProgress(10);

    // Deduplicate
    log(`[DEDUP] Removing duplicate findings...`);
    await delay(300);
    const deduped = allFindings.filter((f, i, arr) =>
      arr.findIndex(f2 => f2.title === f.title) === i
    );
    log(`[DEDUP] ${allFindings.length - deduped.length} duplicates removed.`, deduped.length < allFindings.length ? 'warning' : 'success');
    setProgress(25);

    await delay(300);

    // Count by severity
    const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    deduped.forEach(f => { if (counts[f.severity] !== undefined) counts[f.severity]++; });

    log(`[STATS] Critical: ${counts.critical}, High: ${counts.high}, Medium: ${counts.medium}, Low: ${counts.low}`, 'info');
    setProgress(40);

    await delay(400);

    // Risk score
    log(`[SCORE] Calculating CVSS-based risk score...`, 'info');
    await delay(400);
    const riskScore = this.calculateRiskScore(deduped);
    const riskInfo  = this.getRiskGrade(riskScore);
    log(`[SCORE] Risk Score: ${riskScore}/100 — Grade ${riskInfo.grade} (${riskInfo.label})`, riskScore >= 60 ? 'error' : 'warning');
    setProgress(60);

    await delay(350);

    // Sort findings by severity
    const severityOrder = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
    const sorted = [...deduped].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

    log(`[SORT] Findings sorted by severity (critical first)`, 'success');
    setProgress(75);

    await delay(300);

    // Generate report structure
    log(`[GEN] Generating structured report...`, 'info');
    await delay(500);

    this.report = {
      id:        Date.now().toString(),
      targetUrl,
      mode,
      scanDate:  new Date().toISOString(),
      duration:  null, // will be set by orchestrator
      findings:  sorted,
      counts,
      riskScore,
      riskInfo,
      agentStats: {
        crawler:    { icon:'🕷️', color:'#00ff88', findings: sorted.filter(f=>f.agent==='WebCrawler AI').length },
        vulnscan:   { icon:'🛡️', color:'#ff3366', findings: sorted.filter(f=>f.agent==='VulnScan AI').length },
        authbreaker:{ icon:'🔑', color:'#a855f7', findings: sorted.filter(f=>f.agent==='AuthBreaker AI').length },
        networkprobe:{ icon:'📡', color:'#0ea5e9', findings: sorted.filter(f=>f.agent==='NetworkProbe AI').length },
        reportgen:  { icon:'🧠', color:'#fbbf24', findings: 0 }
      }
    };

    setProgress(90);
    await delay(400);
    log(`[DONE] Report generated. ${sorted.length} findings compiled.`, 'success');
    setProgress(100);
    this.status = 'done';
    return this.report;
  }
};
