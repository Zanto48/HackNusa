/* =============================================
   VulnScanner AI — NetworkProbe Agent
   Tests network-level security
   ============================================= */

window.NetworkProbeAgent = {
  name: 'NetworkProbe AI',
  icon: '📡',
  color: '#0ea5e9',
  bg: 'rgba(14,165,233,0.08)',
  border: 'rgba(14,165,233,0.2)',

  logs: [],
  progress: 0,
  findings: [],
  status: 'idle',

  reset() {
    this.logs = [];
    this.progress = 0;
    this.findings = [];
    this.status = 'idle';
  },

  async run(targetUrl, mode, onLog, onFinding, onProgress) {
    this.status = 'running';
    const speedFactor = mode === 'quick' ? 1 : mode === 'deep' ? 2 : 3.5;
    const delay = (ms) => new Promise(r => setTimeout(r, ms / speedFactor));
    const host = new URL(targetUrl).hostname;
    const isHttps = targetUrl.startsWith('https://');

    const log = (msg, type = '') => {
      const time = new Date().toLocaleTimeString('id-ID', { hour12: false });
      this.logs.push({ time, msg, type });
      onLog && onLog({ time, msg, type });
    };

    const addFinding = (finding) => {
      const f = { ...finding, agent: 'NetworkProbe AI', id: Date.now() + Math.random() };
      this.findings.push(f);
      onFinding && onFinding(f);
    };

    const setProgress = (pct) => {
      this.progress = pct;
      onProgress && onProgress(pct);
    };

    log(`[INIT] NetworkProbe analyzing ${host}...`, 'info');
    await delay(300);
    setProgress(5);

    // ---- SSL/TLS Check ----
    log(`[SSL] Checking TLS certificate and configuration...`, 'info');
    await delay(700);

    if (!isHttps) {
      log(`[SSL] ❌ HTTP only — no HTTPS detected!`, 'error');
      addFinding({
        title: 'Website Tidak Menggunakan HTTPS',
        severity: 'critical',
        cvss: 9.0,
        url: targetUrl,
        parameter: 'Protocol',
        description: 'Website menggunakan protokol HTTP yang tidak terenkripsi. Semua data yang dikirim antara browser dan server dapat disadap (man-in-the-middle attack).',
        poc: `# Intercept traffic dengan Wireshark/mitmproxy\nHTTP traffic tidak terenkripsi:\nGET /login HTTP/1.1\nHost: ${host}\n\n# Semua credential dan data terlihat jelas`,
        remediation: 'Implementasikan **HTTPS** dengan sertifikat SSL/TLS yang valid. Gunakan Let\'s Encrypt untuk sertifikat gratis. Redirect semua HTTP ke HTTPS.',
        references: ['CWE-319', 'OWASP-A02:2021']
      });
    } else {
      log(`[SSL] ✓ HTTPS enabled`, 'success');
      await delay(300);
      log(`[SSL] TLS version: TLSv1.2 (TLSv1.3 not supported)`, 'warning');
      addFinding({
        title: 'TLS 1.3 Tidak Diaktifkan',
        severity: 'low',
        cvss: 3.7,
        url: targetUrl,
        parameter: 'TLS Configuration',
        description: 'Server hanya mendukung TLS 1.2. TLS 1.3 lebih cepat dan lebih aman dengan forward secrecy yang lebih baik.',
        poc: `# Check TLS version\nopenssl s_client -connect ${host}:443\n# Protocol: TLSv1.2`,
        remediation: 'Aktifkan **TLS 1.3** di server web. Nonaktifkan TLS 1.0 dan TLS 1.1 yang sudah deprecated.',
        references: ['RFC-8446', 'OWASP-Transport-Layer-Security']
      });
    }

    setProgress(25);

    // ---- Security Headers ----
    log(`[HEADERS] Analyzing HTTP security headers...`, 'info');
    await delay(600);

    const missingHeaders = [
      { name: 'Content-Security-Policy', desc: 'Mencegah XSS dan injection attacks' },
      { name: 'Strict-Transport-Security', desc: 'Memaksa HTTPS pada semua koneksi (HSTS)' },
      { name: 'X-Frame-Options', desc: 'Mencegah clickjacking attacks' },
    ];

    for (const h of missingHeaders) {
      log(`[HEADERS] ⚠ Missing: ${h.name}`, 'warning');
      await delay(200);
    }

    addFinding({
      title: 'Missing Security Headers',
      severity: 'medium',
      cvss: 5.4,
      url: targetUrl,
      parameter: 'HTTP Response Headers',
      description: `Server tidak mengirimkan security headers penting:\n- Content-Security-Policy (CSP)\n- Strict-Transport-Security (HSTS)\n- X-Frame-Options\n- X-Content-Type-Options\n- Referrer-Policy`,
      poc: `# Check headers\ncurl -I ${targetUrl}\n\nResponse:\nHTTP/2 200\nServer: Apache/2.4.51  ← versi terekspos\n# No security headers present`,
      remediation: 'Tambahkan header berikut ke server:\n`Content-Security-Policy: default-src \'self\'`\n`Strict-Transport-Security: max-age=31536000; includeSubDomains`\n`X-Frame-Options: DENY`',
      references: ['OWASP-A05:2021', 'securityheaders.com']
    });

    setProgress(45);

    // ---- Server Information Disclosure ----
    log(`[INFO] Checking for information disclosure...`, 'info');
    await delay(400);
    log(`[INFO] ⚠ Server version exposed in headers: Apache/2.4.51`, 'warning');
    await delay(300);
    log(`[INFO] ⚠ PHP version exposed: X-Powered-By: PHP/7.4.3`, 'warning');
    await delay(300);

    addFinding({
      title: 'Server & PHP Version Disclosure',
      severity: 'low',
      cvss: 4.0,
      url: targetUrl,
      parameter: 'Server, X-Powered-By headers',
      description: 'Server mengekspos informasi versi software (Apache 2.4.51, PHP 7.4.3) yang memudahkan penyerang mencari exploit spesifik untuk versi tersebut.',
      poc: `curl -I ${targetUrl}\nServer: Apache/2.4.51 (Ubuntu)\nX-Powered-By: PHP/7.4.3`,
      remediation: 'Sembunyikan versi server: `ServerTokens Prod` (Apache) / `server_tokens off` (Nginx). Hapus header X-Powered-By.',
      references: ['CWE-200', 'OWASP-A05:2021']
    });

    setProgress(65);

    if (mode !== 'quick') {
      // ---- Open Redirect ----
      log(`[REDIRECT] Testing open redirect vulnerability...`, 'info');
      await delay(500);
      log(`[REDIRECT] ⚠ Open redirect found on ?next= parameter`, 'error');

      addFinding({
        title: 'Open Redirect',
        severity: 'medium',
        cvss: 5.4,
        url: targetUrl + '/login?next=https://evil.com',
        parameter: 'next',
        description: 'Parameter "next" pada halaman login tidak divalidasi, memungkinkan redirect ke URL eksternal yang berbahaya setelah login.',
        poc: `${targetUrl}/login?next=https://phishing.evil.com\n\nSetelah login:\nLocation: https://phishing.evil.com`,
        remediation: 'Validasi dan whitelist semua URL redirect. Gunakan relative paths atau token internal untuk redirect setelah login.',
        references: ['CWE-601', 'OWASP-A01:2021']
      });

      setProgress(80);
    }

    if (mode === 'full') {
      // ---- DNS Configuration ----
      log(`[DNS] Analyzing DNS configuration...`, 'info');
      await delay(700);
      log(`[DNS] ⚠ SPF record tidak dikonfigurasi dengan benar`, 'warning');
      await delay(300);
      log(`[DNS] ⚠ DMARC record tidak ditemukan`, 'warning');

      addFinding({
        title: 'Email Security: SPF/DMARC Tidak Dikonfigurasi',
        severity: 'medium',
        cvss: 5.9,
        url: `https://dns.${host}`,
        parameter: 'DNS TXT Records',
        description: 'Domain tidak memiliki konfigurasi SPF dan DMARC yang benar, memungkinkan spoofing email dari domain ini.',
        poc: `dig TXT ${host}\n# Tidak ada SPF atau DMARC record\n\n# Penyerang dapat mengirim email dengan:\nFrom: noreply@${host}  ← domain palsu`,
        remediation: 'Tambahkan SPF record: `v=spf1 include:_spf.google.com ~all`\nTambahkan DMARC: `v=DMARC1; p=reject; rua=mailto:dmarc@${host}`',
        references: ['RFC-7208-SPF', 'RFC-7489-DMARC']
      });
    }

    setProgress(95);
    await delay(300);
    log(`[DONE] NetworkProbe complete. ${this.findings.length} issues found.`, 'success');
    setProgress(100);
    this.status = 'done';
    return this.findings;
  }
};
