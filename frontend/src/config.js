const host = typeof window !== 'undefined' ? window.location.hostname : '';
const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';

let API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim();

if (!API_BASE_URL) {
  if (isLocalHost) {
    // Local development: hit the local backend server
    API_BASE_URL = 'http://localhost:5000';
  } else {
    // Production (any host including cPanel subdomains):
    // ALWAYS use the dedicated API subdomain — never use window.location.origin,
    // because that would send API calls to Apache (which serves the React SPA)
    // instead of the Node.js backend, causing "Route GET /index.html not found".
    API_BASE_URL = 'https://api.bexchangebroker.online';
  }
}

// Clean trailing slash or accidental /api suffix so calls don't get double /api
API_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '').replace(/\/$/, '');

// ─── HTTPS ENFORCEMENT ──────────────────────────────────────────────────────
// Force HTTPS for all non-localhost environments to prevent:
//   • Mixed-content browser blocks (HTTPS page → HTTP API call)
//   • CORS preflight failures caused by HTTP → HTTPS redirect chains
//   • "Failed to fetch" / SSL errors in cPanel hosted environments
//
// This is the single safest catch-all: even if the build was accidentally
// produced with an `http://` API URL, or a legacy env var slipped through,
// the browser will always communicate with the backend over an encrypted channel.
if (!isLocalHost && API_BASE_URL.startsWith('http://')) {
  API_BASE_URL = API_BASE_URL.replace(/^http:\/\//, 'https://');
}
// ────────────────────────────────────────────────────────────────────────────

export default API_BASE_URL;

