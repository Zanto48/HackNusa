/* =============================================
   VulnScanner AI — History Page Logic
   ============================================= */

(function() {
  'use strict';

  const HIST_KEY = 'scanHistory';
  const PER_PAGE = 10;

  let allHistory = [];
  let filteredHistory = [];
  let currentPage = 1;
  let pendingDeleteId = null;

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
    const d = document.createElement('div');
    d.textContent = String(str || '');
    return d.innerHTML;
  }

  /* ---- Load History ---- */
  function loadHistory() {
    try {
      allHistory = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    } catch { allHistory = []; }

    // Seed with demo data if empty
    if (!allHistory.length) {
      allHistory = generateDemoHistory();
      localStorage.setItem(HIST_KEY, JSON.stringify(allHistory));
    }
  }

  /* ---- Generate Demo History ---- */
  function generateDemoHistory() {
    const sites = [
      'https://demo-shop.example.com', 'https://myblog.example.net',
      'https://company-portal.example.org', 'https://api.example.dev',
      'https://testsite.example.com', 'https://admin.example.io'
    ];
    const modes = ['quick','deep','full'];
    const grades = ['F','D','C','B','A'];
    const gradeColors = { F:'#ff3366', D:'#ff6b35', C:'#fbbf24', B:'#0ea5e9', A:'#00ff88' };
    const gradeLabels = { F:'Kritis', D:'Berbahaya', C:'Berisiko', B:'Perlu Perhatian', A:'Relatif Aman' };

    return Array.from({ length: 12 }, (_, i) => {
      const riskScore = Math.floor(Math.random() * 90) + 10;
      const grade     = riskScore >= 80 ? 'F' : riskScore >= 60 ? 'D' : riskScore >= 40 ? 'C' : riskScore >= 20 ? 'B' : 'A';
      const c = {
        critical: Math.floor(Math.random() * (grade === 'F' ? 5 : 2)),
        high:     Math.floor(Math.random() * 4),
        medium:   Math.floor(Math.random() * 6),
        low:      Math.floor(Math.random() * 5),
        info:     Math.floor(Math.random() * 4)
      };
      const d = new Date();
      d.setDate(d.getDate() - i * 3 - Math.floor(Math.random() * 5));

      return {
        id:        `demo-${i}-${Date.now()}`,
        targetUrl: sites[i % sites.length],
        mode:      modes[Math.floor(Math.random() * modes.length)],
        scanDate:  d.toISOString(),
        duration:  Math.floor(Math.random() * 600) + 30,
        counts:    c,
        riskScore,
        riskInfo:  { grade, label: gradeLabels[grade], color: gradeColors[grade] },
        status:    'completed'
      };
    });
  }

  /* ---- Update Stats Row ---- */
  function updateStats() {
    document.getElementById('totalScansCount').textContent = allHistory.length;

    const totalCritical  = allHistory.reduce((a,h) => a + (h.counts?.critical||0), 0);
    const uniqueTargets  = new Set(allHistory.map(h => new URL(h.targetUrl).hostname)).size;
    const totalFindings  = allHistory.reduce((a,h) => {
      return a + Object.values(h.counts||{}).reduce((x,v)=>x+v,0);
    }, 0);

    document.getElementById('totalCriticalCount').textContent = totalCritical;
    document.getElementById('uniqueTargetsCount').textContent = uniqueTargets;
    document.getElementById('totalFindingsCount').textContent = totalFindings;
  }

  /* ---- Filter & Sort ---- */
  window.filterHistory = function() {
    const search    = (document.getElementById('searchInput')?.value || '').toLowerCase();
    const severity  = document.getElementById('severityFilter')?.value || 'all';
    const mode      = document.getElementById('modeFilter')?.value || 'all';
    const sortBy    = document.getElementById('sortFilter')?.value || 'newest';

    filteredHistory = allHistory.filter(h => {
      const matchSearch   = !search || h.targetUrl.toLowerCase().includes(search);
      const matchMode     = mode === 'all' || h.mode === mode;
      const matchSeverity = severity === 'all' ||
        (severity === 'critical' && (h.counts?.critical||0) > 0) ||
        (severity === 'high'     && (h.counts?.high||0) > 0) ||
        (severity === 'medium'   && (h.counts?.medium||0) > 0);
      return matchSearch && matchMode && matchSeverity;
    });

    // Sort
    filteredHistory.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':        return new Date(a.scanDate) - new Date(b.scanDate);
        case 'highest-risk':  return (b.riskScore||0) - (a.riskScore||0);
        case 'most-findings': {
          const af = Object.values(a.counts||{}).reduce((x,v)=>x+v,0);
          const bf = Object.values(b.counts||{}).reduce((x,v)=>x+v,0);
          return bf - af;
        }
        default: return new Date(b.scanDate) - new Date(a.scanDate);
      }
    });

    currentPage = 1;
    renderTable();
  };

  window.resetFilters = function() {
    document.getElementById('searchInput').value   = '';
    document.getElementById('severityFilter').value = 'all';
    document.getElementById('modeFilter').value     = 'all';
    document.getElementById('sortFilter').value     = 'newest';
    filterHistory();
  };

  /* ---- Render Table ---- */
  function renderTable() {
    const tbody     = document.getElementById('historyTableBody');
    const emptyEl   = document.getElementById('historyEmptyState');
    const noResEl   = document.getElementById('noResultsState');
    const paginEl   = document.getElementById('historyPagination');

    if (!tbody) return;

    // Empty states
    if (!allHistory.length) {
      tbody.innerHTML = '';
      emptyEl.style.display  = 'block';
      noResEl.style.display  = 'none';
      paginEl.style.display  = 'none';
      return;
    }

    emptyEl.style.display = 'none';

    if (!filteredHistory.length) {
      tbody.innerHTML = '';
      noResEl.style.display = 'block';
      paginEl.style.display = 'none';
      return;
    }

    noResEl.style.display = 'none';
    paginEl.style.display = 'flex';

    // Paginate
    const totalPages = Math.ceil(filteredHistory.length / PER_PAGE);
    const start      = (currentPage - 1) * PER_PAGE;
    const pageItems  = filteredHistory.slice(start, start + PER_PAGE);

    // Pagination info
    document.getElementById('paginationInfo').textContent =
      `Menampilkan ${start+1}–${Math.min(start+PER_PAGE, filteredHistory.length)} dari ${filteredHistory.length}`;

    // Pagination controls
    const controls = document.getElementById('paginationControls');
    controls.innerHTML = '';

    const addPageBtn = (label, page, disabled = false, active = false) => {
      const btn = document.createElement('button');
      btn.className = `page-btn${active ? ' active' : ''}`;
      btn.textContent = label;
      btn.disabled = disabled;
      btn.onclick = () => { currentPage = page; renderTable(); };
      controls.appendChild(btn);
    };

    addPageBtn('‹', currentPage - 1, currentPage === 1);
    for (let p = Math.max(1, currentPage-2); p <= Math.min(totalPages, currentPage+2); p++) {
      addPageBtn(p, p, false, p === currentPage);
    }
    addPageBtn('›', currentPage + 1, currentPage === totalPages);

    // Render rows
    const modeLabels = { quick:'⚡ Quick', deep:'🔬 Deep', full:'🛡️ Full' };
    const riskClass  = (score) => score >= 80 ? 'danger' : score >= 60 ? 'high' : score >= 40 ? 'medium' : 'low';

    tbody.innerHTML = pageItems.map(h => {
      const d = new Date(h.scanDate);
      const dateStr = d.toLocaleString('id-ID', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
      const mins    = Math.floor(h.duration / 60);
      const secs    = h.duration % 60;
      const durStr  = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
      const total   = Object.values(h.counts||{}).reduce((a,v)=>a+v,0);

      const sevMinis = [
        h.counts?.critical > 0 ? `<span class="sev-mini critical">${h.counts.critical}C</span>` : '',
        h.counts?.high     > 0 ? `<span class="sev-mini high">${h.counts.high}H</span>` : '',
        h.counts?.medium   > 0 ? `<span class="sev-mini medium">${h.counts.medium}M</span>` : '',
        h.counts?.low      > 0 ? `<span class="sev-mini low">${h.counts.low}L</span>` : '',
      ].filter(Boolean).join('') || '<span style="color:var(--text-muted);font-size:0.75rem;">Tidak ada</span>';

      return `
        <tr>
          <td>
            <div class="table-target">
              <div class="table-target-url" title="${escapeHtml(h.targetUrl)}">${escapeHtml(h.targetUrl)}</div>
              <div class="table-target-mode">${modeLabels[h.mode]||h.mode} • ${total} temuan</div>
            </div>
          </td>
          <td><div class="table-severity-breakdown">${sevMinis}</div></td>
          <td>
            <div class="table-risk-score ${riskClass(h.riskScore)}" style="color:${h.riskInfo?.color||'var(--text-secondary)'}">
              ${h.riskScore}/100
            </div>
          </td>
          <td><div class="table-duration">${escapeHtml(durStr)}</div></td>
          <td><div class="table-date">${escapeHtml(dateStr)}</div></td>
          <td>
            <span class="scan-status-chip ${h.status||'completed'}">
              <span>${h.status==='completed' ? '●' : '✗'}</span>
              ${h.status==='completed' ? 'Selesai' : 'Gagal'}
            </span>
          </td>
          <td>
            <div class="table-actions">
              <button class="btn-table-action view" onclick="viewScanReport('${h.id}')" title="Lihat Laporan" data-tooltip="Lihat laporan">👁</button>
              <button class="btn-table-action delete" onclick="deleteScan('${h.id}', '${escapeHtml(h.targetUrl)}')" title="Hapus" data-tooltip="Hapus">🗑</button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  /* ---- View Report ---- */
  window.viewScanReport = function(id) {
    const entry = allHistory.find(h => h.id === id);
    if (!entry) { showToast('Laporan tidak ditemukan', 'error'); return; }

    // Build a minimal report object
    const report = {
      id: entry.id,
      targetUrl: entry.targetUrl,
      mode: entry.mode,
      scanDate: entry.scanDate,
      duration: entry.duration,
      counts: entry.counts,
      riskScore: entry.riskScore,
      riskInfo: entry.riskInfo,
      findings: generateDemoFindings(entry),
      agentStats: {
        crawler:    { findings: 0 },
        vulnscan:   { findings: entry.counts?.critical||0 + entry.counts?.high||0 },
        authbreaker:{ findings: Math.floor((entry.counts?.high||0) / 2) },
        networkprobe:{ findings: entry.counts?.medium||0 },
        reportgen:  { findings: 0 }
      }
    };

    sessionStorage.setItem('currentReport', JSON.stringify(report));
    window.location.href = 'report.html';
  };

  function generateDemoFindings(entry) {
    const findings = [];
    const sevTemplates = {
      critical: [
        { title:'SQL Injection — Login Form', url:entry.targetUrl+'/login', agent:'VulnScan AI', cvss:9.8, description:'Form login rentan terhadap SQL injection.', poc:'email=\' OR \'1\'=\'1', remediation:'Gunakan prepared statements.' },
        { title:'JWT Secret Key Lemah', url:entry.targetUrl+'/api/auth', agent:'AuthBreaker AI', cvss:9.0, description:'JWT menggunakan secret key yang mudah ditebak.', poc:'jwt_tool decode token', remediation:'Gunakan secret key yang kuat.' }
      ],
      high: [
        { title:'Reflected XSS — Search', url:entry.targetUrl+'/search', agent:'VulnScan AI', cvss:7.4, description:'Parameter query rentan XSS.', poc:'?q=<script>alert(1)</script>', remediation:'Terapkan output encoding.' },
        { title:'Tidak Ada Rate Limiting', url:entry.targetUrl+'/login', agent:'AuthBreaker AI', cvss:7.5, description:'Tidak ada perlindungan brute force.', poc:'50 requests tanpa rate limit', remediation:'Implementasikan rate limiting.' }
      ],
      medium: [
        { title:'Missing Security Headers', url:entry.targetUrl, agent:'NetworkProbe AI', cvss:5.4, description:'Security headers tidak dikonfigurasi.', poc:'curl -I '+entry.targetUrl, remediation:'Tambahkan CSP, HSTS headers.' },
        { title:'CSRF Token Tidak Ada', url:entry.targetUrl+'/settings', agent:'VulnScan AI', cvss:6.5, description:'Form tidak menggunakan CSRF token.', poc:'Cross-site form submission', remediation:'Implementasikan CSRF tokens.' }
      ],
      low: [
        { title:'Server Version Disclosure', url:entry.targetUrl, agent:'NetworkProbe AI', cvss:3.5, description:'Versi server terekspos.', poc:'Server: Apache/2.4.51', remediation:'Sembunyikan versi server.' },
        { title:'Password Policy Lemah', url:entry.targetUrl+'/register', agent:'AuthBreaker AI', cvss:3.5, description:'Password terlalu pendek diizinkan.', poc:'password=1 → accepted', remediation:'Terapkan password complexity rules.' }
      ]
    };

    Object.entries(entry.counts || {}).forEach(([sev, count]) => {
      const templates = sevTemplates[sev] || [];
      for (let i = 0; i < Math.min(count, templates.length); i++) {
        findings.push({ ...templates[i], severity: sev, id: Math.random() });
      }
    });

    return findings.sort((a,b) => {
      const order = { critical:0, high:1, medium:2, low:3, info:4 };
      return (order[a.severity]||4) - (order[b.severity]||4);
    });
  }

  /* ---- Delete Scan ---- */
  window.deleteScan = function(id, targetUrl) {
    pendingDeleteId = id;
    document.getElementById('deleteTargetName').textContent = targetUrl;
    document.getElementById('deleteModal').classList.add('open');
  };

  window.closeModal = function() {
    document.getElementById('deleteModal').classList.remove('open');
    pendingDeleteId = null;
  };

  window.confirmDelete = function() {
    if (!pendingDeleteId) return;
    allHistory = allHistory.filter(h => h.id !== pendingDeleteId);
    localStorage.setItem(HIST_KEY, JSON.stringify(allHistory));
    filterHistory();
    updateStats();
    closeModal();
    showToast('🗑️ Riwayat scan berhasil dihapus.', 'success');
  };

  /* ---- Clear All ---- */
  window.clearAllHistory = function() {
    document.getElementById('clearAllModal').classList.add('open');
  };

  window.closeClearModal = function() {
    document.getElementById('clearAllModal').classList.remove('open');
  };

  window.confirmClearAll = function() {
    localStorage.removeItem(HIST_KEY);
    allHistory = [];
    filteredHistory = [];
    updateStats();
    renderTable();
    closeClearModal();
    showToast('🗑️ Semua riwayat scan berhasil dihapus.', 'success');
  };

  /* ---- Close modal on overlay click ---- */
  document.addEventListener('click', e => {
    if (e.target.id === 'deleteModal')   closeModal();
    if (e.target.id === 'clearAllModal') closeClearModal();
  });

  /* ========================== INIT ========================== */
  window.addEventListener('DOMContentLoaded', () => {
    loadHistory();
    filteredHistory = [...allHistory];
    updateStats();
    renderTable();
  });
})();
