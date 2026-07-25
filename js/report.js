/* =============================================
   VulnScanner AI — Report Page Logic
   Renders report, chart, and handles PDF export
   ============================================= */

(function() {
  'use strict';

  let report = null;
  let allFindings = [];
  let vulnChart = null;
  let currentFilter = 'all';

  /* ---- Toast ---- */
  function showToast(msg, type = 'success', duration = 3500) {
    const icons = { success:'✅', error:'❌', warning:'⚠️', info:'ℹ️' };
    const c = document.getElementById('toastContainer');
    if (!c) return;
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<span>${icons[type]||'📢'}</span><span>${msg}</span>`;
    c.appendChild(t);
    setTimeout(() => t.remove(), duration);
  }

  function escapeHtml(str) {
    if (!str) return '';
    const d = document.createElement('div');
    d.textContent = String(str);
    return d.innerHTML;
  }

  /* ---- Render Report Header ---- */
  function renderHeader(r) {
    const modeLabels = { quick: 'Quick Scan', deep: 'Deep Scan', full: 'Full Audit' };
    const modeBadgeColors = { quick: 'rgba(168,85,247,0.15)', deep: 'rgba(14,165,233,0.15)', full: 'rgba(255,107,53,0.15)' };

    document.getElementById('reportTargetUrl').textContent = r.targetUrl;

    const modeEl = document.getElementById('reportMode');
    if (modeEl) {
      modeEl.textContent = modeLabels[r.mode] || r.mode;
      modeEl.style.background = modeBadgeColors[r.mode] || '';
    }

    const dateEl = document.getElementById('reportDate');
    if (dateEl) {
      const d = new Date(r.scanDate);
      dateEl.textContent = '📅 ' + d.toLocaleString('id-ID', {
        day:'2-digit', month:'short', year:'numeric',
        hour:'2-digit', minute:'2-digit'
      });
    }

    const durEl = document.getElementById('reportDuration');
    if (durEl) {
      const m = Math.floor(r.duration / 60);
      const s = r.duration % 60;
      durEl.textContent = `⏱ ${m > 0 ? m + 'm ' : ''}${s}s`;
    }

    // Summary stats
    document.getElementById('statCritical').textContent = r.counts.critical || 0;
    document.getElementById('statHigh').textContent     = r.counts.high     || 0;
    document.getElementById('statMedium').textContent   = r.counts.medium   || 0;
    document.getElementById('statLow').textContent      = r.counts.low      || 0;
    document.getElementById('statInfo').textContent     = r.counts.info     || 0;
  }

  /* ---- Render Risk Gauge ---- */
  function renderRiskGauge(r) {
    const score    = r.riskScore;
    const info     = r.riskInfo;
    const scoreEl  = document.getElementById('riskGaugeScore');
    const gradeEl  = document.getElementById('riskGaugeGrade');
    const titleEl  = document.getElementById('riskSummaryTitle');
    const descEl   = document.getElementById('riskSummaryDesc');
    const tagsEl   = document.getElementById('riskTags');
    const fillEl   = document.getElementById('riskGaugeFill');

    if (scoreEl) { scoreEl.textContent = score; scoreEl.style.color = info.color; }
    if (gradeEl) { gradeEl.textContent = `Grade ${info.grade}`; gradeEl.style.color = info.color; }

    const titles = {
      'F': 'Website Sangat Rentan — Butuh Tindakan Segera',
      'D': 'Risiko Tinggi — Perbaikan Prioritas Diperlukan',
      'C': 'Berisiko Menengah — Perlu Penanganan Secepatnya',
      'B': 'Risiko Rendah — Beberapa Perbaikan Disarankan',
      'A': 'Website Relatif Aman — Terus Monitor'
    };
    if (titleEl) titleEl.textContent = titles[info.grade] || 'Analisis selesai.';

    const totalFindings = Object.values(r.counts).reduce((a,b) => a+b, 0);
    if (descEl) descEl.textContent = `Ditemukan ${totalFindings} kerentanan total. ${r.counts.critical} critical dan ${r.counts.high} high severity yang perlu ditangani segera.`;

    if (tagsEl) {
      const tags = [];
      if (r.counts.critical > 0) tags.push({ label: `${r.counts.critical} Critical`, cls: 'badge-critical' });
      if (r.counts.high > 0)     tags.push({ label: `${r.counts.high} High`, cls: 'badge-high' });
      if (r.counts.medium > 0)   tags.push({ label: `${r.counts.medium} Medium`, cls: 'badge-medium' });
      tagsEl.innerHTML = tags.map(t => `<span class="badge ${t.cls}">${t.label}</span>`).join('');
    }

    // Animate gauge (circumference = 2π×56 ≈ 351.9)
    if (fillEl) {
      fillEl.style.stroke = info.color;
      setTimeout(() => {
        const offset = 351.9 - (score / 100) * 351.9;
        fillEl.style.strokeDashoffset = offset;
      }, 300);
    }
  }

  /* ---- Render Chart ---- */
  function renderChart(r) {
    const ctx = document.getElementById('vulnChart');
    if (!ctx) return;

    const data = [
      r.counts.critical || 0,
      r.counts.high     || 0,
      r.counts.medium   || 0,
      r.counts.low      || 0,
      r.counts.info     || 0
    ];

    if (vulnChart) vulnChart.destroy();

    vulnChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Critical', 'High', 'Medium', 'Low', 'Info'],
        datasets: [{
          data,
          backgroundColor: [
            'rgba(255,51,102,0.85)',
            'rgba(255,107,53,0.85)',
            'rgba(251,191,36,0.85)',
            'rgba(14,165,233,0.85)',
            'rgba(168,85,247,0.85)'
          ],
          borderColor: [
            '#ff3366', '#ff6b35', '#fbbf24', '#0ea5e9', '#a855f7'
          ],
          borderWidth: 2,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: {
            position: 'right',
            labels: {
              color: '#94a3b8',
              font: { family: 'JetBrains Mono', size: 11 },
              padding: 16,
              pointStyle: 'circle',
              usePointStyle: true
            }
          },
          tooltip: {
            backgroundColor: '#0f1420',
            borderColor: '#1e293b',
            borderWidth: 1,
            titleColor: '#e2e8f0',
            bodyColor: '#94a3b8',
            callbacks: {
              label: ctx => ` ${ctx.label}: ${ctx.raw} temuan`
            }
          }
        }
      }
    });
  }

  /* ---- Render Findings List ---- */
  function renderFindings(findings) {
    const list = document.getElementById('findingsList');
    if (!list) return;
    list.innerHTML = '';

    if (!findings.length) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🔍</div>
          <h3>Tidak ada temuan</h3>
          <p>Tidak ada kerentanan dalam kategori ini.</p>
        </div>`;
      return;
    }

    findings.forEach((f, i) => {
      const card = document.createElement('div');
      card.className = 'finding-card';
      card.dataset.severity = f.severity;

      const severityColors = {
        critical: 'var(--critical)', high: 'var(--high)',
        medium: 'var(--medium)', low: 'var(--low)', info: 'var(--info)'
      };

      const pocHtml = f.poc ? `
        <div>
          <div class="detail-section-label">🔬 Proof of Concept</div>
          <div class="detail-poc">${escapeHtml(f.poc)}</div>
        </div>` : '';

      const refsHtml = f.references?.length ? `
        <div>
          <div class="detail-section-label">🔗 Referensi</div>
          <div class="detail-references">
            ${f.references.map(r => `<span class="ref-link">${escapeHtml(r)}</span>`).join('')}
          </div>
        </div>` : '';

      card.innerHTML = `
        <div class="finding-card-header" onclick="toggleFinding('detail-${i}', 'expand-${i}')">
          <div class="finding-severity-indicator" style="background:${severityColors[f.severity]||'var(--info)'};width:4px;min-height:40px;border-radius:99px;flex-shrink:0;"></div>
          <div class="finding-card-main">
            <div class="finding-card-title-row">
              <span class="badge badge-${f.severity}">${f.severity.toUpperCase()}</span>
              <span class="finding-card-title">${escapeHtml(f.title)}</span>
              <span class="badge" style="background:rgba(148,163,184,0.1);color:var(--text-muted);border:1px solid var(--border);font-size:0.65rem;">${escapeHtml(f.agent||'')}</span>
              ${f.cvss ? `<span style="font-family:var(--font-mono);font-size:0.75rem;font-weight:700;color:${severityColors[f.severity]};">CVSS ${f.cvss}</span>` : ''}
            </div>
            <div class="finding-card-url">${escapeHtml(f.url||'')}</div>
          </div>
          <button class="finding-expand-btn" id="expand-${i}" title="Toggle detail">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>
        </div>
        <div class="finding-detail" id="detail-${i}">
          <div class="finding-detail-inner">
            <div>
              <div class="detail-section-label">📝 Deskripsi</div>
              <div class="detail-description">${escapeHtml(f.description||'')}</div>
            </div>
            ${pocHtml}
            <div>
              <div class="detail-section-label">🛠️ Rekomendasi Perbaikan</div>
              <div class="detail-remediation">${escapeHtml(f.remediation||'')}</div>
            </div>
            ${refsHtml}
          </div>
        </div>
      `;
      list.appendChild(card);
    });
  }

  /* ---- Toggle Finding Detail ---- */
  window.toggleFinding = function(detailId, btnId) {
    const detail = document.getElementById(detailId);
    const btn    = document.getElementById(btnId);
    if (!detail) return;

    const isExpanded = detail.classList.contains('expanded');
    detail.classList.toggle('expanded', !isExpanded);
    if (btn) {
      btn.style.transform = isExpanded ? 'rotate(0deg)' : 'rotate(180deg)';
      btn.style.transition = 'transform 0.3s ease';
    }
  };

  /* ---- Filter Findings ---- */
  window.filterFindings = function(severity, btn) {
    currentFilter = severity;

    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    if (btn) btn.classList.add('active');

    const filtered = severity === 'all'
      ? allFindings
      : allFindings.filter(f => f.severity === severity);

    renderFindings(filtered);
  };

  /* ---- Update Filter Counts ---- */
  function updateFilterCounts(findings) {
    const counts = { all:0, critical:0, high:0, medium:0, low:0, info:0 };
    findings.forEach(f => {
      counts.all++;
      if (counts[f.severity] !== undefined) counts[f.severity]++;
    });

    ['all','critical','high','medium','low','info'].forEach(s => {
      const el = document.getElementById(`fc${s.charAt(0).toUpperCase()+s.slice(1)}`);
      if (el) el.textContent = counts[s];
    });
  }

  /* ---- Render Agent Summary ---- */
  function renderAgentSummary(r) {
    const list = document.getElementById('agentSummaryList');
    if (!list) return;

    const agentDefs = [
      { name: 'WebCrawler AI',    key: 'crawler',     icon: '🕷️', color: '#00ff88' },
      { name: 'VulnScan AI',      key: 'vulnscan',    icon: '🛡️', color: '#ff3366' },
      { name: 'AuthBreaker AI',   key: 'authbreaker', icon: '🔑', color: '#a855f7' },
      { name: 'NetworkProbe AI',  key: 'networkprobe',icon: '📡', color: '#0ea5e9' },
      { name: 'ReportGen AI',     key: 'reportgen',   icon: '🧠', color: '#fbbf24' }
    ];

    list.innerHTML = agentDefs.map(a => {
      const stats  = r.agentStats?.[a.key] || { findings: 0 };
      return `
        <div class="agent-summary-item">
          <div class="agent-summary-icon" style="background:${a.color}22;border:1px solid ${a.color}44;">${a.icon}</div>
          <div class="agent-summary-info">
            <div class="agent-summary-name" style="color:${a.color}">${a.name}</div>
            <div class="agent-summary-count">${a.key === 'reportgen' ? 'Menyusun laporan' : `${stats.findings} temuan`}</div>
          </div>
          <div class="agent-summary-findings" style="color:${a.color}">${a.key === 'reportgen' ? '✅' : stats.findings}</div>
        </div>`;
    }).join('');
  }

  /* ---- Render Scan Info ---- */
  function renderScanInfo(r) {
    const list = document.getElementById('scanInfoList');
    if (!list) return;
    const total = Object.values(r.counts).reduce((a,b) => a+b, 0);
    const d = new Date(r.scanDate);
    const modeLabels = { quick:'Quick Scan (Cepat)', deep:'Deep Scan (Mendalam)', full:'Full Audit (Lengkap)' };

    const items = [
      { label: '🌐 Target',    value: r.targetUrl },
      { label: '🔍 Mode',      value: modeLabels[r.mode] || r.mode },
      { label: '📅 Tanggal',   value: d.toLocaleString('id-ID') },
      { label: '⏱ Durasi',    value: `${Math.floor(r.duration/60)}m ${r.duration%60}s` },
      { label: '⚠️ Total',     value: `${total} kerentanan` },
      { label: '📊 Risk Score',value: `${r.riskScore}/100 (Grade ${r.riskInfo?.grade})` }
    ];

    list.innerHTML = items.map(it => `
      <div style="display:flex;flex-direction:column;gap:0.15rem;padding:0.4rem 0;border-bottom:1px solid var(--border);">
        <span style="font-size:0.68rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;font-family:var(--font-mono);">${it.label}</span>
        <span style="font-size:0.82rem;color:var(--text-primary);word-break:break-all;">${escapeHtml(String(it.value))}</span>
      </div>`).join('');
  }

  /* ---- Render Top Recommendations ---- */
  function renderRecommendations(r) {
    const list = document.getElementById('topRecommendations');
    if (!list) return;

    const criticals = r.findings.filter(f => f.severity === 'critical' || f.severity === 'high').slice(0,5);
    if (!criticals.length) {
      list.innerHTML = '<div style="font-size:0.8rem;color:var(--text-muted);">Tidak ada rekomendasi prioritas.</div>';
      return;
    }

    list.innerHTML = criticals.map((f,i) => `
      <div style="display:flex;gap:0.5rem;align-items:flex-start;padding:0.5rem 0;border-bottom:1px solid var(--border);">
        <span style="font-family:var(--font-mono);font-size:0.75rem;color:var(--text-muted);flex-shrink:0;">${i+1}.</span>
        <div>
          <div style="font-size:0.78rem;font-weight:600;font-family:var(--font-mono);color:var(--text-primary);">${escapeHtml(f.title)}</div>
          <div class="badge badge-${f.severity}" style="margin-top:0.25rem;">${f.severity}</div>
        </div>
      </div>`).join('');
  }

  /* ---- Copy Report Summary ---- */
  window.copyReportSummary = function() {
    if (!report) return;
    const total = Object.values(report.counts).reduce((a,b)=>a+b,0);
    const text = [
      `=== VulnScanner AI — Security Report ===`,
      `Target: ${report.targetUrl}`,
      `Date: ${new Date(report.scanDate).toLocaleString('id-ID')}`,
      `Mode: ${report.mode}`,
      `Risk Score: ${report.riskScore}/100 (Grade ${report.riskInfo?.grade})`,
      ``,
      `Findings Summary:`,
      `  Critical : ${report.counts.critical}`,
      `  High     : ${report.counts.high}`,
      `  Medium   : ${report.counts.medium}`,
      `  Low      : ${report.counts.low}`,
      `  Info     : ${report.counts.info}`,
      `  TOTAL    : ${total}`,
      ``,
      `Top Findings:`,
      ...report.findings.slice(0,5).map((f,i) => `  ${i+1}. [${f.severity.toUpperCase()}] ${f.title}`),
      ``,
      `Generated by VulnScanner AI`
    ].join('\n');

    navigator.clipboard.writeText(text).then(() => {
      showToast('📋 Summary berhasil disalin ke clipboard!', 'success');
    }).catch(() => {
      showToast('Gagal menyalin. Coba lagi.', 'error');
    });
  };

  /* ---- Export PDF ---- */
  window.exportPDF = async function() {
    if (!report) { showToast('Laporan tidak tersedia', 'error'); return; }

    const btn = document.getElementById('pdfBtn');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Generating PDF...'; }

    showToast('⏳ Mempersiapkan PDF... Mohon tunggu.', 'info', 8000);

    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const PAGE_W = 210;
      const MARGIN = 16;
      const CONTENT_W = PAGE_W - MARGIN * 2;
      let y = MARGIN;

      const addPage = () => { doc.addPage(); y = MARGIN; };
      const checkPage = (needed = 20) => { if (y + needed > 280) addPage(); };

      // ---- HEADER ----
      doc.setFillColor(6, 9, 18);
      doc.rect(0, 0, PAGE_W, 50, 'F');

      doc.setTextColor(0, 255, 136);
      doc.setFontSize(20);
      doc.setFont('helvetica', 'bold');
      doc.text('VulnScanner AI', MARGIN, 22);

      doc.setFontSize(11);
      doc.setTextColor(148, 163, 184);
      doc.setFont('helvetica', 'normal');
      doc.text('Web Security Intelligence Report', MARGIN, 30);

      doc.setFontSize(8);
      doc.text(`Generated: ${new Date(report.scanDate).toLocaleString('id-ID')}`, MARGIN, 37);
      doc.text(`Mode: ${report.mode.toUpperCase()}  |  Duration: ${Math.floor(report.duration/60)}m ${report.duration%60}s`, MARGIN, 43);

      y = 60;

      // ---- TARGET ----
      doc.setFillColor(15, 20, 32);
      doc.roundedRect(MARGIN, y, CONTENT_W, 20, 3, 3, 'F');
      doc.setTextColor(0, 255, 136);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text('TARGET URL', MARGIN + 6, y + 7);
      doc.setTextColor(226, 232, 240);
      doc.setFont('courier', 'normal');
      doc.setFontSize(9);
      doc.text(report.targetUrl, MARGIN + 6, y + 14);
      y += 28;

      // ---- RISK SCORE ----
      const riskColors = { F:[255,51,102], D:[255,107,53], C:[251,191,36], B:[14,165,233], A:[0,255,136] };
      const rc = riskColors[report.riskInfo?.grade] || [148,163,184];

      doc.setFillColor(...rc);
      doc.circle(MARGIN + 15, y + 15, 14, 'F');
      doc.setTextColor(6, 9, 18);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(String(report.riskScore), MARGIN + 15, y + 18, { align: 'center' });

      doc.setTextColor(...rc);
      doc.setFontSize(14);
      doc.text(`Grade ${report.riskInfo?.grade || '?'}`, MARGIN + 36, y + 13);
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(report.riskInfo?.label || '', MARGIN + 36, y + 21);
      y += 36;

      // ---- SUMMARY TABLE ----
      doc.setFillColor(15, 20, 32);
      doc.roundedRect(MARGIN, y, CONTENT_W, 8, 2, 2, 'F');
      doc.setTextColor(0, 255, 136);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('SEVERITY BREAKDOWN', MARGIN + 4, y + 5.5);
      y += 12;

      const severities = [
        { label:'CRITICAL', count: report.counts.critical, color:[255,51,102] },
        { label:'HIGH',     count: report.counts.high,     color:[255,107,53] },
        { label:'MEDIUM',   count: report.counts.medium,   color:[251,191,36] },
        { label:'LOW',      count: report.counts.low,      color:[14,165,233] },
        { label:'INFO',     count: report.counts.info,     color:[168,85,247] }
      ];

      const colW = CONTENT_W / severities.length;
      severities.forEach((s, i) => {
        const x = MARGIN + i * colW;
        doc.setFillColor(20, 25, 41);
        doc.roundedRect(x, y, colW - 2, 22, 2, 2, 'F');
        doc.setFillColor(...s.color);
        doc.roundedRect(x, y, colW - 2, 3, 1, 1, 'F');
        doc.setTextColor(...s.color);
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text(String(s.count), x + (colW-2)/2, y + 14, { align: 'center' });
        doc.setFontSize(6);
        doc.setFont('helvetica', 'normal');
        doc.text(s.label, x + (colW-2)/2, y + 19.5, { align: 'center' });
      });
      y += 30;

      // ---- FINDINGS ----
      doc.setFillColor(15, 20, 32);
      doc.roundedRect(MARGIN, y, CONTENT_W, 8, 2, 2, 'F');
      doc.setTextColor(0, 255, 136);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text(`FINDINGS (${report.findings.length} TOTAL)`, MARGIN + 4, y + 5.5);
      y += 14;

      const sevColors = { critical:[255,51,102], high:[255,107,53], medium:[251,191,36], low:[14,165,233], info:[168,85,247] };

      report.findings.forEach((finding, idx) => {
        checkPage(30);
        const fc = sevColors[finding.severity] || [148,163,184];

        // Card background
        doc.setFillColor(15, 20, 32);
        doc.roundedRect(MARGIN, y, CONTENT_W, 3, 1, 1, 'F');
        doc.setFillColor(...fc);
        doc.roundedRect(MARGIN, y, 3, 24, 1, 1, 'F');

        // Title
        doc.setTextColor(226, 232, 240);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        const titleLines = doc.splitTextToSize(`${idx+1}. ${finding.title}`, CONTENT_W - 50);
        doc.text(titleLines[0], MARGIN + 7, y + 7);

        // Severity badge
        doc.setFillColor(...fc);
        doc.roundedRect(PAGE_W - MARGIN - 28, y + 2, 27, 7, 2, 2, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'bold');
        doc.text(finding.severity.toUpperCase(), PAGE_W - MARGIN - 14.5, y + 6.7, { align: 'center' });

        // URL
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(7);
        doc.setFont('courier', 'normal');
        const urlTxt = finding.url ? finding.url.slice(0, 70) : '';
        doc.text(urlTxt, MARGIN + 7, y + 13);

        // Agent
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'normal');
        doc.text(`Agent: ${finding.agent || ''}  |  CVSS: ${finding.cvss || 'N/A'}`, MARGIN + 7, y + 19);

        y += 27;

        // Description (show first 2 lines)
        checkPage(20);
        doc.setFillColor(10, 14, 26);
        doc.roundedRect(MARGIN, y, CONTENT_W, 16, 1, 1, 'F');
        doc.setTextColor(148, 163, 184);
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        const descLines = doc.splitTextToSize(finding.description || '', CONTENT_W - 8);
        descLines.slice(0, 2).forEach((line, li) => doc.text(line, MARGIN + 4, y + 6 + li * 5));
        y += 20;
      });

      // ---- FOOTER ----
      checkPage(20);
      y += 5;
      doc.setDrawColor(30, 41, 59);
      doc.line(MARGIN, y, PAGE_W - MARGIN, y);
      y += 6;
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text('Generated by VulnScanner AI — Multi-Agent Web Security Platform', PAGE_W/2, y, { align: 'center' });
      doc.text('⚠ This report is for authorized security testing purposes only.', PAGE_W/2, y + 5, { align: 'center' });

      // Save
      const filename = `VulnScanner-Report-${new URL(report.targetUrl).hostname}-${new Date().toISOString().slice(0,10)}.pdf`;
      doc.save(filename);
      showToast('✅ PDF berhasil diunduh!', 'success');

    } catch(e) {
      console.error('PDF export error:', e);
      showToast('❌ Gagal membuat PDF: ' + e.message, 'error', 6000);
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '📄 Export PDF'; }
    }
  };

  /* ========================== INIT ========================== */
  window.addEventListener('DOMContentLoaded', () => {
    // Load report from sessionStorage
    const raw = sessionStorage.getItem('currentReport');
    if (!raw) {
      // Try to load from history
      const history = JSON.parse(localStorage.getItem('scanHistory') || '[]');
      if (!history.length) {
        document.getElementById('findingsList').innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">📭</div>
            <h3>Tidak Ada Laporan</h3>
            <p>Lakukan scan terlebih dahulu untuk melihat laporan.</p>
            <a href="index.html" class="btn btn-primary" style="margin-top:1.5rem;">🚀 Mulai Scan</a>
          </div>`;
        return;
      }
    }

    try {
      report = JSON.parse(raw);
    } catch(e) {
      showToast('Gagal memuat laporan.', 'error');
      return;
    }

    allFindings = report.findings || [];

    renderHeader(report);
    renderRiskGauge(report);
    renderChart(report);
    renderFindings(allFindings);
    updateFilterCounts(allFindings);
    renderAgentSummary(report);
    renderScanInfo(report);
    renderRecommendations(report);
  });
})();
