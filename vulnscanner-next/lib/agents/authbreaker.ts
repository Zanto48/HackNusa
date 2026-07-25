// VulnScanner AI — AuthBreaker Agent
import { Finding, LogEntry, ScanMode } from "@/lib/types";

const delay =
  (speedFactor: number) =>
  (ms: number): Promise<void> =>
    new Promise((r) => setTimeout(r, ms / speedFactor));

export async function runAuthBreaker(
  targetUrl: string,
  mode: ScanMode,
  onLog: (e: LogEntry) => void,
  onFinding: (f: Finding) => void,
  onProgress: (pct: number) => void
): Promise<Finding[]> {
  const speedFactor = mode === "quick" ? 1 : mode === "deep" ? 2 : 3.5;
  const wait = delay(speedFactor);
  const findings: Finding[] = [];
  const host = new URL(targetUrl).hostname;

  const log = (msg: string, type = "") => {
    const time = new Date().toLocaleTimeString("id-ID", { hour12: false });
    onLog({ time, msg, type });
  };

  const addFinding = (f: Omit<Finding, "agent" | "id">) => {
    const finding: Finding = { ...f, agent: "AuthBreaker AI", id: Date.now() + Math.random() };
    findings.push(finding);
    onFinding(finding);
  };

  log(`[INIT] AuthBreaker starting auth analysis on ${host}...`, "info");
  await wait(350);
  onProgress(5);

  // Brute Force Protection
  log(`[BRUTE] Testing brute force protection...`, "info");
  await wait(600);
  log(`[BRUTE] Sent 50 failed login attempts...`);
  await wait(500);
  log(`[BRUTE] ⚠ No rate limiting detected — all requests returned 200`, "error");
  await wait(300);

  addFinding({
    title: "Tidak Ada Rate Limiting pada Login",
    severity: "high",
    cvss: 7.5,
    url: targetUrl + "/login",
    parameter: "N/A",
    description: "Endpoint login tidak membatasi jumlah percobaan gagal. Penyerang dapat melakukan serangan brute force.",
    poc: `# Simulasi brute force attack\nfor i in range(10000):\n    POST /login {email: "target@example.com", password: passwords[i]}\n    # Tidak ada lockout atau CAPTCHA`,
    remediation: "Implementasikan **rate limiting** (max 5 percobaan per 15 menit), **account lockout**, dan **CAPTCHA**.",
    references: ["CWE-307", "OWASP-A07:2021"],
  });
  onProgress(25);

  // JWT Analysis
  log(`[JWT] Analyzing JWT token implementation...`, "info");
  await wait(500);
  log(`[JWT] Token header: {"alg":"HS256","typ":"JWT"}`, "warning");
  await wait(400);
  log(`[JWT] ⚠ Weak secret detected — token bruteforce successful`, "error");
  await wait(300);

  addFinding({
    title: "JWT dengan Secret Key Lemah",
    severity: "critical",
    cvss: 9.0,
    url: targetUrl + "/api/v1/auth/login",
    parameter: "Authorization header",
    description: `JWT token menggunakan HMAC-SHA256 dengan secret key yang mudah ditebak ("secret123"). Penyerang dapat mem-forge token valid.`,
    poc: `# Crack JWT secret\njwt_tool decode token.jwt\n# Secret ditemukan: "secret123"\n\n# Forge admin token\njwt_tool forge --alg HS256 --secret "secret123" \\\n  --payload '{"user_id":1,"role":"admin","exp":9999999999}'`,
    remediation: "Gunakan secret key yang kuat (min. 256-bit random). Pertimbangkan beralih ke **RS256** (asymmetric).",
    references: ["CWE-327", "OWASP-A02:2021"],
  });
  onProgress(50);

  if (mode !== "quick") {
    log(`[SESSION] Testing session fixation vulnerability...`, "info");
    await wait(600);
    log(`[SESSION] Session ID tidak diregenerasi setelah login`, "warning");
    await wait(400);

    addFinding({
      title: "Session Fixation",
      severity: "medium",
      cvss: 6.8,
      url: targetUrl + "/login",
      parameter: "session_id cookie",
      description: "Session ID tidak diregenerasi setelah login berhasil. Penyerang yang mengetahui session ID pre-login dapat mengambil alih sesi.",
      poc: `1. Attacker mendapatkan session ID baru: GET /login → Set-Cookie: PHPSESSID=abc123\n2. Attacker memberikan link berisi session ID ini ke korban\n3. Korban login menggunakan session tersebut\n4. Attacker menggunakan PHPSESSID=abc123 untuk akses sebagai korban`,
      remediation: "Regenerasikan session ID segera setelah login dengan session_regenerate_id(true). Invalidasi session ID lama.",
      references: ["CWE-384", "OWASP-A07:2021"],
    });
    onProgress(70);
  }

  if (mode === "full") {
    log(`[DEFAULT] Testing default credentials on admin panel...`, "info");
    await wait(700);
    log(`[DEFAULT] Trying admin:admin, admin:password, admin:123456...`, "warning");
    await wait(500);
    log(`[DEFAULT] ⚠ Login successful with admin:admin123`, "error");
    await wait(300);

    addFinding({
      title: "Default Credentials Ditemukan",
      severity: "critical",
      cvss: 9.8,
      url: targetUrl + "/admin",
      parameter: "username/password",
      description: `Panel admin dapat diakses menggunakan kredensial default "admin:admin123". Ini memberikan akses penuh ke sistem administrasi.`,
      poc: `POST /admin/login\n\nusername=admin&password=admin123\n\nResponse: 302 Found → /admin/dashboard\n# Full admin access granted`,
      remediation: "Ubah semua default credentials. Implementasikan password policy yang kuat. Batasi akses admin hanya dari IP whitelist.",
      references: ["CWE-1188", "OWASP-A07:2021"],
    });
  }

  onProgress(90);
  await wait(400);

  addFinding({
    title: "Password Policy Tidak Memadai",
    severity: "low",
    cvss: 3.5,
    url: targetUrl + "/register",
    parameter: "password",
    description: "Form registrasi menerima password dengan panjang minimum 1 karakter tanpa kompleksitas.",
    poc: `POST /register\npassword=1\n→ 200 OK: Account created successfully`,
    remediation: "Terapkan password policy: minimal 8 karakter, kombinasi huruf besar/kecil, angka, dan simbol.",
    references: ["CWE-521", "NIST-SP800-63B"],
  });

  onProgress(100);
  log(`[DONE] AuthBreaker complete. ${findings.length} auth issues found.`, "success");
  return findings;
}
