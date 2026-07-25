/* =============================================
   VulnScanner AI — Orchestrator
   Coordinates all 5 AI agents
   ============================================= */

window.Orchestrator = {
  agents: [
    window.CrawlerAgent,
    window.VulnScanAgent,
    window.AuthBreakerAgent,
    window.NetworkProbeAgent,
    window.ReportGenAgent
  ],
  scanStartTime: null,
  isRunning: false,
  stopped: false,
  finalReport: null,

  reset() {
    this.agents.forEach(a => a.reset());
    this.isRunning = false;
    this.stopped   = false;
    this.finalReport = null;
    this.scanStartTime = null;
  },

  /* ---- Main orchestration ---- */
  async startScan(targetUrl, mode, callbacks) {
    const {
      onAgentLog,       // (agentName, log) => void
      onAgentProgress,  // (agentName, pct) => void
      onAgentStatus,    // (agentName, status) => void
      onFinding,        // (finding) => void
      onEndpoint,       // (endpoint) => void
      onOverallProgress,// (pct, statusText) => void
      onComplete,       // (report) => void
    } = callbacks;

    this.reset();
    this.isRunning = true;
    this.scanStartTime = Date.now();

    const log = (agentName, msg, type) => onAgentLog && onAgentLog(agentName, { msg, type, time: new Date().toLocaleTimeString('id-ID', {hour12:false}) });
    const agProg = (agentName, pct) => onAgentProgress && onAgentProgress(agentName, pct);
    const agStat = (agentName, status) => onAgentStatus && onAgentStatus(agentName, status);

    onOverallProgress && onOverallProgress(3, '🔄 Inisialisasi semua agent...');

    // ---- Phase 1: Crawler (must run first to discover endpoints) ----
    agStat('WebCrawler AI', 'running');
    onOverallProgress && onOverallProgress(5, '🕷️ WebCrawler AI sedang menjelajahi website...');

    const endpoints = await CrawlerAgent.run(
      targetUrl, mode,
      (l) => log('WebCrawler AI', l.msg, l.type),
      (ep) => onEndpoint && onEndpoint(ep),
      (pct) => {
        agProg('WebCrawler AI', pct);
        onOverallProgress && onOverallProgress(5 + Math.round(pct * 0.2), '🕷️ WebCrawler AI sedang berjalan...');
      }
    );
    agStat('WebCrawler AI', 'done');

    if (this.stopped) return;

    onOverallProgress && onOverallProgress(25, '🚀 Meluncurkan 3 agent paralel...');

    // ---- Phase 2: Parallel agents ----
    agStat('VulnScan AI', 'running');
    agStat('AuthBreaker AI', 'running');
    agStat('NetworkProbe AI', 'running');

    // Track individual progress for weighted overall
    const agentProgress = { vuln: 0, auth: 0, net: 0 };

    const updateOverall = () => {
      const avg = (agentProgress.vuln + agentProgress.auth + agentProgress.net) / 3;
      const overall = 25 + Math.round(avg * 0.55);
      const statuses = [];
      if (agentProgress.vuln < 100) statuses.push('🛡️ VulnScan');
      if (agentProgress.auth < 100) statuses.push('🔑 AuthBreaker');
      if (agentProgress.net  < 100) statuses.push('📡 NetworkProbe');
      const text = statuses.length > 0
        ? statuses.join(' & ') + ' AI berjalan paralel...'
        : '✅ Semua agent selesai, menyusun laporan...';
      onOverallProgress && onOverallProgress(overall, text);
    };

    const [vulnFindings, authFindings, netFindings] = await Promise.all([
      VulnScanAgent.run(
        targetUrl, mode, endpoints,
        (l) => log('VulnScan AI', l.msg, l.type),
        (f) => onFinding && onFinding(f),
        (pct) => { agentProgress.vuln = pct; agProg('VulnScan AI', pct); updateOverall(); }
      ),
      AuthBreakerAgent.run(
        targetUrl, mode,
        (l) => log('AuthBreaker AI', l.msg, l.type),
        (f) => onFinding && onFinding(f),
        (pct) => { agentProgress.auth = pct; agProg('AuthBreaker AI', pct); updateOverall(); }
      ),
      NetworkProbeAgent.run(
        targetUrl, mode,
        (l) => log('NetworkProbe AI', l.msg, l.type),
        (f) => onFinding && onFinding(f),
        (pct) => { agentProgress.net = pct; agProg('NetworkProbe AI', pct); updateOverall(); }
      )
    ]);

    agStat('VulnScan AI', 'done');
    agStat('AuthBreaker AI', 'done');
    agStat('NetworkProbe AI', 'done');

    if (this.stopped) return;

    onOverallProgress && onOverallProgress(82, '🧠 ReportGen AI sedang menyusun laporan...');
    agStat('ReportGen AI', 'running');

    // ---- Phase 3: ReportGen ----
    const allFindings = [...vulnFindings, ...authFindings, ...netFindings];

    const report = await ReportGenAgent.run(
      targetUrl, mode, allFindings,
      (l) => log('ReportGen AI', l.msg, l.type),
      (pct) => {
        agProg('ReportGen AI', pct);
        onOverallProgress && onOverallProgress(82 + Math.round(pct * 0.17), '🧠 ReportGen AI sedang bekerja...');
      }
    );

    agStat('ReportGen AI', 'done');

    // Set duration
    const elapsed = Math.round((Date.now() - this.scanStartTime) / 1000);
    report.duration = elapsed;

    this.finalReport  = report;
    this.isRunning    = false;

    onOverallProgress && onOverallProgress(100, '✅ Scanning selesai! Laporan siap.');

    // Save to history
    this.saveToHistory(report);

    // Save to sessionStorage for report page
    sessionStorage.setItem('currentReport', JSON.stringify(report));

    onComplete && onComplete(report);
    return report;
  },

  stop() {
    this.stopped   = true;
    this.isRunning = false;
  },

  saveToHistory(report) {
    const HIST_KEY = 'scanHistory';
    const history  = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    const entry = {
      id:        report.id,
      targetUrl: report.targetUrl,
      mode:      report.mode,
      scanDate:  report.scanDate,
      duration:  report.duration,
      counts:    report.counts,
      riskScore: report.riskScore,
      riskInfo:  report.riskInfo,
      status:    'completed'
    };
    history.unshift(entry);
    // Keep max 100 entries
    if (history.length > 100) history.splice(100);
    localStorage.setItem(HIST_KEY, JSON.stringify(history));
  }
};
