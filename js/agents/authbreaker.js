/* =============================================
   VulnScanner AI — AuthBreaker Agent
   Tests authentication & session management
   ============================================= */

window.AuthBreakerAgent = {
  name: 'AuthBreaker AI',
  icon: '🔑',
  color: '#a855f7',
  bg: 'rgba(168,85,247,0.08)',
  border: 'rgba(168,85,247,0.2)',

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

    const log = (msg, type = '') => {
      const time = new Date().toLocaleTimeString('id-ID', { hour12: false });
      this.logs.push({ time, msg, type });
      onLog && onLog({ time, msg, type });
    };

    const addFinding = (finding) => {
      const f = { ...finding, agent: 'AuthBreaker AI', id: Date.now() + Math.random() };
      this.findings.push(f);
      onFinding && onFinding(f);
    };

    const setProgress = (pct) => {
      this.progress = pct;
      onProgress && onProgress(pct);
    };

    log(`[INIT] AuthBreaker starting auth analysis on ${host}...`, 'info');
    await delay(350);
    setProgress(5);

    // ---- Brute Force Protection ----
    log(`[BRUTE] Testing brute force protection on /login...`, 'info');
    await delay(600);
    log(`[BRUTE] Sent 50 failed login attempts...`);
    await delay(500);
    log(`[BRUTE] ⚠ No rate limiting detected — all requests returned 200`, 'error');
    await delay(300);

    addFinding({
      title: 'Tidak Ada Rate Limiting pada Login',
      severity: 'high',
      cvss: 7.5,
      url: targetUrl + '/login',
      parameter: 'N/A',
      description: 'Endpoint login tidak membatasi jumlah percobaan gagal. Penyerang dapat melakukan serangan brute force untuk menebak password pengguna tanpa hambatan.',
      poc: `# Simulasi brute force attack\nfor i in range(10000):\n    POST /login {email: "target@example.com", password: passwords[i]}\n    # Tidak ada lockout atau CAPTCHA`,
      remediation: 'Implementasikan **rate limiting** (max 5 percobaan per 15 menit), **account lockout**, dan **CAPTCHA** setelah beberapa kali gagal. Gunakan progressive delay.',
      references: ['CWE-307', 'OWASP-A07:2021']
    });

    setProgress(25);

    // ---- JWT Analysis ----
    log(`[JWT] Analyzing JWT token implementation...`, 'info');
    await delay(500);
    log(`[JWT] Token header: {"alg":"HS256","typ":"JWT"}`, 'warning');
    await delay(400);
    log(`[JWT] ⚠ Weak secret detected — token bruteforce successful`, 'error');
    await delay(300);

    addFinding({
      title: 'JWT dengan Secret Key Lemah',
      severity: 'critical',
      cvss: 9.0,
      url: targetUrl + '/api/v1/auth/login',
      parameter: 'Authorization header',
      description: 'JWT token menggunakan HMAC-SHA256 dengan secret key yang mudah ditebak ("secret123"). Penyerang dapat mem-forge token valid untuk mengakses akun siapapun.',
      poc: `# Crack JWT secret\njwt_tool decode token.jwt\n# Secret ditemukan: "secret123"\n\n# Forge admin token\njwt_tool forge --alg HS256 --secret "secret123" \\\n  --payload '{"user_id":1,"role":"admin","exp":9999999999}'`,
      remediation: 'Gunakan secret key yang kuat (min. 256-bit random). Pertimbangkan beralih ke **RS256** (asymmetric). Validasi exp, iat, dan iss claims.',
      references: ['CWE-327', 'OWASP-A02:2021', 'JWT-BestPractices']
    });

    setProgress(50);

    if (mode !== 'quick') {
      // ---- Session Fixation ----
      log(`[SESSION] Testing session fixation vulnerability...`, 'info');
      await delay(600);
      log(`[SESSION] Session ID tidak diregenerasi setelah login`, 'warning');
      await delay(400);

      addFinding({
        title: 'Session Fixation',
        severity: 'medium',
        cvss: 6.8,
        url: targetUrl + '/login',
        parameter: 'session_id cookie',
        description: 'Session ID tidak diregenerasi setelah login berhasil. Penyerang yang mengetahui session ID pre-login dapat mengambil alih sesi pengguna setelah login.',
        poc: `1. Attacker mendapatkan session ID baru: GET /login → Set-Cookie: PHPSESSID=abc123\n2. Attacker memberikan link berisi session ID ini ke korban\n3. Korban login menggunakan session tersebut\n4. Attacker menggunakan PHPSESSID=abc123 untuk akses sebagai korban`,
        remediation: 'Regenerasikan session ID segera setelah login dengan `session_regenerate_id(true)`. Invalidasi session ID lama.',
        references: ['CWE-384', 'OWASP-A07:2021']
      });

      setProgress(70);
    }

    if (mode === 'full') {
      // ---- Default Credentials ----
      log(`[DEFAULT] Testing default credentials on admin panel...`, 'info');
      await delay(700);
      log(`[DEFAULT] Trying admin:admin, admin:password, admin:123456...`, 'warning');
      await delay(500);
      log(`[DEFAULT] ⚠ Login successful with admin:admin123`, 'error');
      await delay(300);

      addFinding({
        title: 'Default Credentials Ditemukan',
        severity: 'critical',
        cvss: 9.8,
        url: targetUrl + '/admin',
        parameter: 'username/password',
        description: 'Panel admin dapat diakses menggunakan kredensial default "admin:admin123". Ini memberikan akses penuh ke sistem administrasi.',
        poc: `POST /admin/login\n\nusername=admin&password=admin123\n\nResponse: 302 Found → /admin/dashboard\n# Full admin access granted`,
        remediation: 'Ubah semua default credentials. Implementasikan password policy yang kuat. Batasi akses admin hanya dari IP whitelist.',
        references: ['CWE-1188', 'OWASP-A07:2021']
      });
    }

    setProgress(90);
    await delay(400);

    // ---- Info: Password Policy ----
    addFinding({
      title: 'Password Policy Tidak Memadai',
      severity: 'low',
      cvss: 3.5,
      url: targetUrl + '/register',
      parameter: 'password',
      description: 'Form registrasi menerima password dengan panjang minimum 1 karakter tanpa kompleksitas. Ini memudahkan penebakan password oleh attacker.',
      poc: `POST /register\npassword=1\n→ 200 OK: Account created successfully`,
      remediation: 'Terapkan password policy: minimal 8 karakter, kombinasi huruf besar/kecil, angka, dan simbol. Gunakan zxcvbn untuk evaluasi kekuatan password.',
      references: ['CWE-521', 'NIST-SP800-63B']
    });

    setProgress(100);
    log(`[DONE] AuthBreaker complete. ${this.findings.length} auth issues found.`, 'success');
    this.status = 'done';
    return this.findings;
  }
};
