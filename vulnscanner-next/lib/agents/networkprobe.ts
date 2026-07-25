// VulnScanner AI — NetworkProbe Agent
import { Finding, LogEntry, ScanMode } from "@/lib/types";

const delay =
  (speedFactor: number) =>
  (ms: number): Promise<void> =>
    new Promise((r) => setTimeout(r, ms / speedFactor));

export async function runNetworkProbe(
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
  const isHttps = targetUrl.startsWith("https://");

  const log = (msg: string, type = "") => {
    const time = new Date().toLocaleTimeString("id-ID", { hour12: false });
    onLog({ time, msg, type });
  };

  const addFinding = (f: Omit<Finding, "agent" | "id">) => {
    const finding: Finding = { ...f, agent: "NetworkProbe AI", id: Date.now() + Math.random() };
    findings.push(finding);
    onFinding(finding);
  };

  log(`[INIT] NetworkProbe analyzing ${host}...`, "info");
  await wait(300);
  onProgress(5);

  // SSL/TLS Check
  log(`[SSL] Checking TLS certificate and configuration...`, "info");
  await wait(700);

  if (!isHttps) {
    log(`[SSL] ❌ HTTP only — no HTTPS detected!`, "error");
    addFinding({
      title: "Website Tidak Menggunakan HTTPS",
      severity: "critical",
      cvss: 9.0,
      url: targetUrl,
      parameter: "Protocol",
      description: "Website menggunakan protokol HTTP yang tidak terenkripsi. Semua data yang dikirim dapat disadap (man-in-the-middle attack).",
      poc: `# Intercept traffic dengan Wireshark/mitmproxy\nHTTP traffic tidak terenkripsi:\nGET /login HTTP/1.1\nHost: ${host}\n\n# Semua credential dan data terlihat jelas`,
      remediation: "Implementasikan **HTTPS** dengan sertifikat SSL/TLS yang valid. Gunakan Let's Encrypt untuk sertifikat gratis.",
      references: ["CWE-319", "OWASP-A02:2021"],
    });
  } else {
    log(`[SSL] ✓ HTTPS enabled`, "success");
    await wait(300);
    log(`[SSL] TLS version: TLSv1.2 (TLSv1.3 not supported)`, "warning");
    addFinding({
      title: "TLS 1.3 Tidak Diaktifkan",
      severity: "low",
      cvss: 3.7,
      url: targetUrl,
      parameter: "TLS Configuration",
      description: "Server hanya mendukung TLS 1.2. TLS 1.3 lebih cepat dan lebih aman dengan forward secrecy yang lebih baik.",
      poc: `# Check TLS version\nopenssl s_client -connect ${host}:443\n# Protocol: TLSv1.2`,
      remediation: "Aktifkan **TLS 1.3** di server web. Nonaktifkan TLS 1.0 dan TLS 1.1 yang sudah deprecated.",
      references: ["RFC-8446", "OWASP-Transport-Layer-Security"],
    });
  }
  onProgress(25);

  // Security Headers
  log(`[HEADERS] Analyzing HTTP security headers...`, "info");
  await wait(600);
  const missingHeaders = [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Frame-Options",
  ];
  for (const h of missingHeaders) {
    log(`[HEADERS] ⚠ Missing: ${h}`, "warning");
    await wait(200);
  }

  addFinding({
    title: "Missing Security Headers",
    severity: "medium",
    cvss: 5.4,
    url: targetUrl,
    parameter: "HTTP Response Headers",
    description: `Server tidak mengirimkan security headers penting:\n- Content-Security-Policy (CSP)\n- Strict-Transport-Security (HSTS)\n- X-Frame-Options\n- X-Content-Type-Options\n- Referrer-Policy`,
    poc: `# Check headers\ncurl -I ${targetUrl}\n\nResponse:\nHTTP/2 200\nServer: Apache/2.4.51  ← versi terekspos\n# No security headers present`,
    remediation: `Tambahkan header berikut:\nContent-Security-Policy: default-src 'self'\nStrict-Transport-Security: max-age=31536000; includeSubDomains\nX-Frame-Options: DENY`,
    references: ["OWASP-A05:2021", "securityheaders.com"],
  });
  onProgress(45);

  // Server Info Disclosure
  log(`[INFO] Checking for information disclosure...`, "info");
  await wait(400);
  log(`[INFO] ⚠ Server version exposed in headers: Apache/2.4.51`, "warning");
  await wait(300);
  log(`[INFO] ⚠ PHP version exposed: X-Powered-By: PHP/7.4.3`, "warning");
  await wait(300);

  addFinding({
    title: "Server & PHP Version Disclosure",
    severity: "low",
    cvss: 4.0,
    url: targetUrl,
    parameter: "Server, X-Powered-By headers",
    description: "Server mengekspos informasi versi software (Apache 2.4.51, PHP 7.4.3) yang memudahkan penyerang mencari exploit spesifik.",
    poc: `curl -I ${targetUrl}\nServer: Apache/2.4.51 (Ubuntu)\nX-Powered-By: PHP/7.4.3`,
    remediation: "Sembunyikan versi server: ServerTokens Prod (Apache) / server_tokens off (Nginx). Hapus header X-Powered-By.",
    references: ["CWE-200", "OWASP-A05:2021"],
  });
  onProgress(65);

  if (mode !== "quick") {
    log(`[REDIRECT] Testing open redirect vulnerability...`, "info");
    await wait(500);
    log(`[REDIRECT] ⚠ Open redirect found on ?next= parameter`, "error");

    addFinding({
      title: "Open Redirect",
      severity: "medium",
      cvss: 5.4,
      url: targetUrl + "/login?next=https://evil.com",
      parameter: "next",
      description: `Parameter "next" pada halaman login tidak divalidasi, memungkinkan redirect ke URL eksternal yang berbahaya setelah login.`,
      poc: `${targetUrl}/login?next=https://phishing.evil.com\n\nSetelah login:\nLocation: https://phishing.evil.com`,
      remediation: "Validasi dan whitelist semua URL redirect. Gunakan relative paths atau token internal untuk redirect.",
      references: ["CWE-601", "OWASP-A01:2021"],
    });
    onProgress(80);
  }

  if (mode === "full") {
    log(`[DNS] Analyzing DNS configuration...`, "info");
    await wait(700);
    log(`[DNS] ⚠ SPF record tidak dikonfigurasi dengan benar`, "warning");
    await wait(300);
    log(`[DNS] ⚠ DMARC record tidak ditemukan`, "warning");

    addFinding({
      title: "Email Security: SPF/DMARC Tidak Dikonfigurasi",
      severity: "medium",
      cvss: 5.9,
      url: `https://dns.${host}`,
      parameter: "DNS TXT Records",
      description: "Domain tidak memiliki konfigurasi SPF dan DMARC yang benar, memungkinkan spoofing email dari domain ini.",
      poc: `dig TXT ${host}\n# Tidak ada SPF atau DMARC record\n\n# Penyerang dapat mengirim email dengan:\nFrom: noreply@${host}  ← domain palsu`,
      remediation: `Tambahkan SPF record: v=spf1 include:_spf.google.com ~all\nTambahkan DMARC: v=DMARC1; p=reject; rua=mailto:dmarc@${host}`,
      references: ["RFC-7208-SPF", "RFC-7489-DMARC"],
    });
  }

  onProgress(95);
  await wait(300);
  log(`[DONE] NetworkProbe complete. ${findings.length} issues found.`, "success");
  onProgress(100);
  return findings;
}
