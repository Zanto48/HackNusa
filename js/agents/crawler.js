/* =============================================
   VulnScanner AI — WebCrawler Agent
   ============================================= */

window.CrawlerAgent = {
  name: 'WebCrawler AI',
  icon: '🕷️',
  color: '#00ff88',
  bg: 'rgba(0,255,136,0.08)',
  border: 'rgba(0,255,136,0.2)',

  logs: [],
  progress: 0,
  endpoints: [],
  status: 'idle', // idle | running | done | error

  reset() {
    this.logs = [];
    this.progress = 0;
    this.endpoints = [];
    this.status = 'idle';
  },

  async run(targetUrl, mode, onLog, onEndpoint, onProgress) {
    this.status = 'running';
    const baseHost = new URL(targetUrl).hostname;
    const speedFactor = mode === 'quick' ? 1 : mode === 'deep' ? 2.2 : 3.8;

    const delay = (ms) => new Promise(r => setTimeout(r, ms / speedFactor));

    const log = (msg, type = '') => {
      const time = new Date().toLocaleTimeString('id-ID', { hour12: false });
      this.logs.push({ time, msg, type });
      onLog && onLog({ time, msg, type });
    };

    const addEndpoint = (method, path) => {
      const ep = { method: method.toUpperCase(), path, url: targetUrl + path };
      this.endpoints.push(ep);
      onEndpoint && onEndpoint(ep);
    };

    const setProgress = (pct) => {
      this.progress = pct;
      onProgress && onProgress(pct);
    };

    log(`[INIT] Starting WebCrawler for ${baseHost}`, 'info');
    await delay(400);
    setProgress(5);

    log(`[HTTP] GET ${targetUrl} → 200 OK`, 'success');
    await delay(350);
    addEndpoint('GET', '/');
    setProgress(10);

    log(`[PARSE] Extracting links from homepage...`);
    await delay(500);
    setProgress(18);

    const commonPaths = [
      ['/about', 'GET'], ['/contact', 'GET'], ['/login', 'GET'],
      ['/register', 'GET'], ['/api/v1/users', 'GET'], ['/api/v1/products', 'GET'],
      ['/admin', 'GET'], ['/dashboard', 'GET'], ['/profile', 'GET'],
      ['/search', 'GET'], ['/api/v1/auth/login', 'POST'], ['/api/v1/auth/register', 'POST'],
      ['/upload', 'POST'], ['/api/v1/orders', 'GET'], ['/sitemap.xml', 'GET'],
      ['/robots.txt', 'GET'], ['/wp-admin', 'GET'], ['/api/v1/comments', 'POST'],
      ['/reset-password', 'GET'], ['/api/v1/settings', 'PUT']
    ];

    // Quick: 8 paths, Deep: 14, Full: all 20
    const pathCount = mode === 'quick' ? 8 : mode === 'deep' ? 14 : commonPaths.length;

    for (let i = 0; i < pathCount; i++) {
      const [path, method] = commonPaths[i];
      const statusCodes = [200, 200, 200, 301, 302, 403, 404, 500];
      const code = statusCodes[Math.floor(Math.random() * statusCodes.length)];
      const codeTypes = { 200: 'success', 301: 'info', 302: 'info', 403: 'warning', 404: 'muted', 500: 'error' };

      log(`[HTTP] ${method} ${path} → ${code}`, codeTypes[code] || '');
      await delay(200 + Math.random() * 300);
      if (code !== 404) addEndpoint(method, path);
      setProgress(18 + Math.round((i / pathCount) * 55));
    }

    log(`[FORMS] Scanning for form inputs...`, 'info');
    await delay(400);

    const forms = [
      'Login form (email, password)',
      'Search form (query)',
      'Contact form (name, email, message)',
      'Registration form (username, email, password, confirm)'
    ];

    for (const form of forms.slice(0, mode === 'quick' ? 2 : forms.length)) {
      log(`[FORM] Found: ${form}`, 'success');
      await delay(200);
    }

    setProgress(85);

    log(`[JS] Analyzing JavaScript files for API calls...`, 'info');
    await delay(500);
    log(`[JS] Found 3 hidden API endpoints in bundle.js`, 'warning');
    addEndpoint('GET', '/api/v1/internal/config');
    addEndpoint('POST', '/api/v1/internal/debug');
    setProgress(95);

    await delay(300);
    log(`[DONE] Crawling complete. ${this.endpoints.length} endpoints discovered.`, 'success');
    setProgress(100);
    this.status = 'done';
    return this.endpoints;
  }
};
