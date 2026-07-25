/* =============================================
   VulnScanner AI — Scanner Dashboard Logic
   ============================================= */

(function() {
  'use strict';

  /* ---- State ---- */
  const state = {
    targetUrl: '',
    mode: 'quick',
    startTime: null,
    findings: [],
    endpoints: [],
    counts: { critical:0, high:0, medium:0, low:0, info:0 },
    elapsedTimer: null,
    agentProgresses: {},
    agentStatuses: {}
  };

  const AGENT_DEFS = [
    { name: 'WebCrawler AI',    icon:'🕷️', color:'#00ff88', bg:'rgba(0,255,136,0.08)',   border:'rgba(0,255,136,0.2)' },
    { name: 'VulnScan AI',      icon:'🛡️', color:'#ff3366', bg:'rgba(255,51,102,0.08)',  border:'rgba(255,51,102,0.2)' },
    { name: 'AuthBreaker AI',   icon:'🔑', color:'#a855f7', bg:'rgba(168,85,247,0.08)', border:'rgba(168,85,247,0.2)' },
    { name: 'NetworkProbe AI',  icon:'📡', color:'#0ea5e9', bg:'rgba(14,165,233,0.08)', border:'rgba(14,165,233,0.2)' },
    { name: 'ReportGen AI',     icon:'🧠', color:'#fbbf24', bg:'rgba(251,191,36,0.08)',  border:'rgba(251,191,36,0.2)' }
  ];

  /* ---- Helper ---- */
  function showToast(msg, type = 'success', duration = 3500) {
    const icons = { success:'✅', error:'❌', warning:'⚠️', info:'ℹ️' };
    const c = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<span>${icons[type]||'📢'}</span><span>${msg}</span>`;
    c.appendChild(t);
    setTimeout(() => t.remove(), duration);
  }

  function formatTime(seconds) {
    const m = String(Math.floor(seconds / 60)).padStart(2,'0');
    const s = String(seconds % 60).padStart(2,'0');
    return `${m}:${s}`;
  }

  /* ---- Render Agent Panels ---- */
  function renderAgentPanels() {
    const grid = document.getElementById('agentsGrid');
    if (!grid) return;

    grid.innerHTML = '';
    AGENT_DEFS.forEach(agent => {
      state.agentProgresses[agent.name] = 0;
      state.agentStatuses[agent.name]   = 'idle';

      const panelId   = `agent-${agent.name.replace(/\s/g,'_')}`;
      const termId    = `term-${agent.name.replace(/\s/g,'_')}`;
      const progId    = `prog-${agent.name.replace(/\s/g,'_')}`;
      const statusId  = `status-${agent.name.replace(/\s/g,'_')}`;

      const panel = document.createElement('div');
      panel.className = 'agent-panel idle';
      panel.id = panelId;
      panel.style.setProperty('--agent-color', agent.color);
      panel.style.setProperty('--agent-bg', agent.bg);
      panel.style.setProperty('--agent-border', agent.border);

      panel.innerHTML = `
        <div class="agent-panel-header">
          <div class="agent-panel-icon">${agent.icon}</div>
          <div class="agent-panel-info">
            <div class="agent-panel-name">${agent.name}</div>
            <div class="agent-panel-status" id="${statusId}">Menunggu...</div>
          </div>
          <div style="display:flex;align-items:center;gap:0.4rem;">
            <div class="status-dot idle" id="dot-${agent.name.replace(/\s/g,'_')}"></div>
            <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--text-muted);" id="pct-${agent.name.replace(/\s/g,'_')}">0%</span>
          </div>
        </div>
        <div class="agent-progress-mini">
          <div class="agent-progress-mini-fill" id="${progId}" style="width:0%;background:${agent.color};"></div>
        </div>
        <div class="agent-terminal" id="${termId}">
          <span class="log-line muted"># ${agent.name} ready...</span>
        </div>
      `;
      grid.appendChild(panel);
    });
  }

  /* ---- Update Agent Panel ---- */
  function updateAgentPanel(agentName, { msg, type, time } = {}, progress, status) {
    const key    = agentName.replace(/\s/g,'_');
    const panel  = document.getElementById(`agent-${key}`);
    const term   = document.getElementById(`term-${key}`);
    const progEl = document.getElementById(`prog-${key}`);
    const statEl = document.getElementById(`status-${key}`);
    const dotEl  = document.getElementById(`dot-${key}`);
    const pctEl  = document.getElementById(`pct-${key}`);

    if (!panel) return;

    // Status
    if (status) {
      state.agentStatuses[agentName] = status;
      panel.className = `agent-panel ${status}`;

      const statusTexts = { idle: 'Menunggu...', running: 'Berjalan...', done: '✓ Selesai', error: '✗ Error' };
      if (statEl) statEl.textContent = statusTexts[status] || status;

      if (dotEl) {
        dotEl.className = `status-dot ${status === 'running' ? 'active' : status === 'done' ? 'active' : status === 'error' ? 'error' : 'idle'}`;
        if (status === 'done') {
          dotEl.style.background = '#00ff88';
          dotEl.style.boxShadow = '0 0 8px #00ff88';
        }
      }
    }

    // Progress
    if (progress !== undefined) {
      state.agentProgresses[agentName] = progress;
      if (progEl) progEl.style.width = progress + '%';
      if (pctEl)  pctEl.textContent = progress + '%';
    }

    // Log
    if (msg && term) {
      const typeMap = { success:'success', error:'error', warning:'warning', info:'info', muted:'muted' };
      const cls = typeMap[type] || '';
      const line = document.createElement('span');
      line.className = `log-line ${cls}`;
      line.innerHTML = `<span class="log-time">${time || ''}</span>${escapeHtml(msg)}`;
      term.appendChild(line);
      term.appendChild(document.createTextNode('\n'));
      term.scrollTop = term.scrollHeight;
    }
  }

  /* ---- Add Finding to Stream ---- */
  function addFindingToStream(finding) {
    state.findings.push(finding);
    state.counts[finding.severity]++;

    // Update counters in sidebar
    ['critical','high','medium','low','info'].forEach(s => {
      const el = document.getElementById(`count${s.charAt(0).toUpperCase()+s.slice(1)}`);
      if (el) el.textContent = state.counts[s];
    });

    const totalEl = document.getElementById('countTotal');
    if (totalEl) totalEl.textContent = state.findings.length;

    const metaEl = document.getElementById('metaFindings');
    if (metaEl) metaEl.textContent = state.findings.length;

    const countLabel = document.getElementById('findingsCount');
    if (countLabel) countLabel.textContent = state.findings.length + ' temuan';

    // Update risk score live
    updateLiveRiskScore();

    // Add to stream
    const stream = document.getElementById('findingsStream');
    if (!stream) return;

    const item = document.createElement('div');
    item.className = 'finding-item';
    item.innerHTML = `
      <div class="finding-severity-bar ${finding.severity}"></div>
      <div class="finding-content">
        <div class="finding-header">
          <span class="badge badge-${finding.severity}">${finding.severity.toUpperCase()}</span>
          <span class="finding-name">${escapeHtml(finding.title)}</span>
          <span class="finding-agent-tag">${finding.agent}</span>
        </div>
        <div class="finding-url">${escapeHtml(finding.url || '')}</div>
        <div class="finding-desc">${escapeHtml(finding.description?.slice(0,120) || '')}...</div>
      </div>
      <div style="font-family:var(--font-mono);font-size:0.8rem;font-weight:700;color:${getCvssColor(finding.cvss)};">
        ${finding.cvss}
      </div>
    `;
    stream.insertBefore(item, stream.firstChild);
  }

  /* ---- Add Endpoint to Sidebar ---- */
  function addEndpointToSidebar(ep) {
    state.endpoints.push(ep);
    const list = document.getElementById('endpointsList');
    if (!list) return;

    // Remove placeholder
    const placeholder = list.querySelector('[style*="text-align:center"]');
    if (placeholder) placeholder.remove();

    const methodColors = { GET:'', POST:'post', PUT:'put', DELETE:'del', PATCH:'put' };
    const item = document.createElement('div');
    item.className = 'endpoint-item';
    item.innerHTML = `
      <span class="endpoint-method ${methodColors[ep.method]||''}">${ep.method}</span>
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ep.path}</span>
    `;
    list.appendChild(item);

    const metaEl = document.getElementById('metaEndpoints');
    if (metaEl) metaEl.textContent = state.endpoints.length;
  }

  /* ---- Live Risk Score ---- */
  function updateLiveRiskScore() {
    if (!state.findings.length) return;
    const score = ReportGenAgent.calculateRiskScore(state.findings);
    const info  = ReportGenAgent.getRiskGrade(score);

    const numEl   = document.getElementById('riskNumber');
    const gradeEl = document.getElementById('riskGrade');
    const labelEl = document.getElementById('riskLabel');
    const fillEl  = document.getElementById('riskRingFill');

    if (numEl) { numEl.textContent = score; numEl.style.color = info.color; }
    if (gradeEl) gradeEl.textContent = `Grade ${info.grade}`;
    if (labelEl) labelEl.textContent = info.label;

    // Animate ring (circumference = 2π×45 ≈ 283)
    if (fillEl) {
      const dashOffset = 283 - (score / 100) * 283;
      fillEl.style.strokeDashoffset = dashOffset;
      fillEl.style.stroke = info.color;
    }
  }

  /* ---- Update Overall Progress ---- */
  function updateOverallProgress(pct, text) {
    const fill   = document.getElementById('overallFill');
    const pctEl  = document.getElementById('overallPct');
    const textEl = document.getElementById('overallStatusText');

    if (fill)   fill.style.width = pct + '%';
    if (pctEl)  pctEl.textContent = pct + '%';
    if (textEl) textEl.textContent = text || '';
  }

  /* ---- Elapsed Timer ---- */
  function startTimer() {
    state.startTime = Date.now();
    state.elapsedTimer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - state.startTime) / 1000);
      const el = document.getElementById('metaElapsed');
      if (el) el.textContent = formatTime(elapsed);
    }, 1000);
  }

  function stopTimer() {
    if (state.elapsedTimer) clearInterval(state.elapsedTimer);
  }

  /* ---- Stop Scan ---- */
  window.stopScan = function() {
    if (!Orchestrator.isRunning) return;
    Orchestrator.stop();
    stopTimer();
    showToast('⏹ Scan dihentikan oleh pengguna.', 'warning');
    document.getElementById('scanStatusDot').className = 'status-dot idle';
    updateOverallProgress(Orchestrator.finalReport ? 100 : 50, '⏹ Scan dihentikan.');
    document.getElementById('stopScanBtn').style.display = 'none';
  };

  /* ---- On Complete ---- */
  function onScanComplete(report) {
    stopTimer();

    document.getElementById('scanStatusDot').className = 'status-dot';
    document.getElementById('scanStatusDot').style.background = '#00ff88';
    document.getElementById('stopScanBtn').style.display = 'none';

    // Show complete banner
    const banner = document.getElementById('scanCompleteBanner');
    if (banner) banner.style.display = 'flex';

    showToast('✅ Scanning selesai! Laporan lengkap siap dilihat.', 'success', 5000);
  }

  /* ---- Escape HTML ---- */
  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function getCvssColor(score) {
    if (score >= 9.0) return 'var(--critical)';
    if (score >= 7.0) return 'var(--high)';
    if (score >= 4.0) return 'var(--medium)';
    return 'var(--low)';
  }

  /* ========================== INIT ========================== */
  window.addEventListener('DOMContentLoaded', () => {
    // Auth guard
    const user = requireAuth();
    if (!user) return;

    // Get scan params
    state.targetUrl = sessionStorage.getItem('scanTarget') || 'https://example.com';
    state.mode      = sessionStorage.getItem('scanMode')   || 'quick';

    // Update UI
    const targetDisplay = document.getElementById('scanTargetDisplay');
    if (targetDisplay) targetDisplay.textContent = state.targetUrl;

    const modeEl = document.getElementById('metaMode');
    if (modeEl) modeEl.textContent = state.mode.toUpperCase();

    // Render agent panels
    renderAgentPanels();

    // Start timer
    startTimer();

    // Start scan
    Orchestrator.startScan(state.targetUrl, state.mode, {
      onAgentLog: (agentName, logObj) => {
        updateAgentPanel(agentName, logObj, undefined, undefined);
      },
      onAgentProgress: (agentName, pct) => {
        updateAgentPanel(agentName, undefined, pct, undefined);
      },
      onAgentStatus: (agentName, status) => {
        updateAgentPanel(agentName, undefined, undefined, status);
      },
      onFinding: (finding) => {
        addFindingToStream(finding);
      },
      onEndpoint: (ep) => {
        addEndpointToSidebar(ep);
      },
      onOverallProgress: (pct, text) => {
        updateOverallProgress(pct, text);
      },
      onComplete: (report) => {
        onScanComplete(report);
      }
    });
  });

})();
