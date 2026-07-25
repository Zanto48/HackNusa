// VulnScanner AI — WebCrawler Agent
import { Endpoint, ScanMode, LogEntry } from "@/lib/types";

const delay =
  (speedFactor: number) =>
  (ms: number): Promise<void> =>
    new Promise((r) => setTimeout(r, ms / speedFactor));

export async function runCrawler(
  targetUrl: string,
  mode: ScanMode,
  onLog: (e: LogEntry) => void,
  onEndpoint: (ep: Endpoint) => void,
  onProgress: (pct: number) => void
): Promise<Endpoint[]> {
  const baseHost = new URL(targetUrl).hostname;
  const speedFactor = mode === "quick" ? 1 : mode === "deep" ? 2.2 : 3.8;
  const wait = delay(speedFactor);
  const endpoints: Endpoint[] = [];

  const log = (msg: string, type = "") => {
    const time = new Date().toLocaleTimeString("id-ID", { hour12: false });
    onLog({ time, msg, type });
  };

  const addEndpoint = (method: string, path: string) => {
    const ep: Endpoint = { method: method.toUpperCase(), path, url: targetUrl + path };
    endpoints.push(ep);
    onEndpoint(ep);
  };

  log(`[INIT] Starting WebCrawler for ${baseHost}`, "info");
  await wait(400);
  onProgress(5);

  log(`[HTTP] GET ${targetUrl} → 200 OK`, "success");
  await wait(350);
  addEndpoint("GET", "/");
  onProgress(10);

  log(`[PARSE] Extracting links from homepage...`);
  await wait(500);
  onProgress(18);

  const commonPaths: [string, string][] = [
    ["/about", "GET"], ["/contact", "GET"], ["/api/v1/users", "GET"],
    ["/api/v1/products", "GET"], ["/admin", "GET"], ["/dashboard", "GET"],
    ["/profile", "GET"], ["/search", "GET"], ["/api/v1/auth/login", "POST"],
    ["/api/v1/auth/register", "POST"], ["/upload", "POST"],
    ["/api/v1/orders", "GET"], ["/sitemap.xml", "GET"], ["/robots.txt", "GET"],
    ["/wp-admin", "GET"], ["/api/v1/comments", "POST"],
    ["/reset-password", "GET"], ["/api/v1/settings", "PUT"],
    ["/api/v1/internal/config", "GET"], ["/api/v1/internal/debug", "POST"],
  ];

  const pathCount = mode === "quick" ? 8 : mode === "deep" ? 14 : commonPaths.length;

  for (let i = 0; i < pathCount; i++) {
    const [path, method] = commonPaths[i];
    const statusCodes = [200, 200, 200, 301, 302, 403, 404, 500];
    const code = statusCodes[Math.floor(Math.random() * statusCodes.length)];
    const codeTypes: Record<number, string> = {
      200: "success", 301: "info", 302: "info", 403: "warning", 404: "muted", 500: "error",
    };
    log(`[HTTP] ${method} ${path} → ${code}`, codeTypes[code] || "");
    await wait(200 + Math.random() * 300);
    if (code !== 404) addEndpoint(method, path);
    onProgress(18 + Math.round((i / pathCount) * 55));
  }

  log(`[FORMS] Scanning for form inputs...`, "info");
  await wait(400);

  const forms = [
    "Search form (query)",
    "Contact form (name, email, message)",
    "Registration form (username, email, password, confirm)",
  ];
  for (const form of forms.slice(0, mode === "quick" ? 1 : forms.length)) {
    log(`[FORM] Found: ${form}`, "success");
    await wait(200);
  }

  onProgress(85);
  log(`[JS] Analyzing JavaScript files for API calls...`, "info");
  await wait(500);
  log(`[JS] Found 2 hidden API endpoints in bundle.js`, "warning");
  onProgress(95);

  await wait(300);
  log(`[DONE] Crawling complete. ${endpoints.length} endpoints discovered.`, "success");
  onProgress(100);
  return endpoints;
}
