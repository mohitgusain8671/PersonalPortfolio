/*
  Portfolio server — zero dependencies.
  Serves static pages, public JSON data, and an authenticated admin API
  that reads/writes the JSON files in /data.
  Auth credentials live in .env (ADMIN_USERNAME / ADMIN_PASSWORD).
*/
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const PORT = process.env.PORT || 3000;

/* ---------- .env (parsed manually, no deps) ---------- */
(function loadEnv() {
  try {
    const raw = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    }
  } catch (_) { /* .env is optional */ }
})();

const ADMIN_USER = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'change-me';

/* ---------- helpers ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const DATA_NAMES = new Set(['profile', 'education', 'experience', 'projects', 'skills', 'contact']);
const PRIVATE_DATA = new Set(['contact']); // never served statically, auth required

const sessions = new Set(); // sid -> authed (single process memory)

function send(res, status, body, type) {
  res.writeHead(status, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}
function sendJSON(res, status, obj) { send(res, status, JSON.stringify(obj)); }

function readBody(req, cb) {
  let buf = '';
  req.on('data', (c) => {
    buf += c;
    if (buf.length > 1024 * 1024) { req.destroy(); }
  });
  req.on('end', () => cb(buf));
}

function isAuthed(req) {
  const cookies = req.headers.cookie || '';
  const m = cookies.match(/(?:^|;\s*)sid=([A-Za-z0-9]+)/);
  return !!(m && sessions.has(m[1]));
}

function safeEq(a, b) {
  const A = Buffer.from(String(a)), B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

function dataPath(name) { return path.join(DATA_DIR, name + '.json'); }

/* ---------- routes ---------- */
const PAGES = {
  '/': 'index.html',
  '/education': 'education.html',
  '/experience': 'experience.html',
  '/projects': 'projects.html',
  '/skills': 'skills.html',
  '/contact': 'contact.html',
  '/admin': 'admin.html',
};

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0].replace(/\/+$/, '') || '/';

  /* ---- API ---- */
  if (url.startsWith('/api/')) {
    if (req.method === 'POST' && url === '/api/login') {
      return readBody(req, (body) => {
        let creds = {};
        try { creds = JSON.parse(body || '{}'); } catch (_) {}
        if (safeEq(creds.username || '', ADMIN_USER) && safeEq(creds.password || '', ADMIN_PASS)) {
          const sid = crypto.randomBytes(24).toString('hex');
          sessions.add(sid);
          res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Lax; Path=/`);
          return sendJSON(res, 200, { ok: true });
        }
        return sendJSON(res, 401, { ok: false, error: 'Invalid credentials' });
      });
    }

    if (req.method === 'POST' && url === '/api/logout') {
      const cookies = req.headers.cookie || '';
      const m = cookies.match(/(?:^|;\s*)sid=([A-Za-z0-9]+)/);
      if (m) sessions.delete(m[1]);
      res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
      return sendJSON(res, 200, { ok: true });
    }

    if (req.method === 'GET' && url === '/api/session') {
      return sendJSON(res, 200, { authed: isAuthed(req) });
    }

    // Public contact submissions (writes only, reads require auth)
    if (req.method === 'POST' && url === '/api/contact') {
      return readBody(req, (body) => {
        let d = {};
        try { d = JSON.parse(body || '{}'); } catch (_) {}
        const entry = {
          id: crypto.randomBytes(8).toString('hex'),
          name: String(d.name || '').slice(0, 120),
          email: String(d.email || '').slice(0, 160),
          message: String(d.message || '').slice(0, 4000),
          at: new Date().toISOString(),
        };
        if (!entry.name || !entry.email || !entry.message) {
          return sendJSON(res, 400, { ok: false, error: 'All fields are required.' });
        }
        const file = dataPath('contact');
        let list = [];
        try { list = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) {}
        if (!Array.isArray(list)) list = [];
        list.unshift(entry);
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(file, JSON.stringify(list, null, 2));
        return sendJSON(res, 200, { ok: true });
      });
    }

    const dm = url.match(/^\/api\/data\/([a-z]+)$/);
    if (dm && DATA_NAMES.has(dm[1])) {
      const name = dm[1];
      const file = dataPath(name);

      if (req.method === 'GET') {
        if (PRIVATE_DATA.has(name) && !isAuthed(req)) {
          return sendJSON(res, 401, { ok: false, error: 'Unauthorized' });
        }
        try {
          return send(res, 200, fs.readFileSync(file), 'application/json; charset=utf-8');
        } catch (_) {
          return send(res, 200, (name === 'profile' || name === 'skills') ? '{}' : '[]', 'application/json; charset=utf-8');
        }
      }

      if (req.method === 'PUT') {
        if (!isAuthed(req)) return sendJSON(res, 401, { ok: false, error: 'Unauthorized' });
        return readBody(req, (body) => {
          let data;
          try { data = JSON.parse(body); } catch (_) {
            return sendJSON(res, 400, { ok: false, error: 'Invalid JSON' });
          }
          try {
            fs.mkdirSync(DATA_DIR, { recursive: true });
            fs.writeFileSync(file, JSON.stringify(data, null, 2));
            return sendJSON(res, 200, { ok: true });
          } catch (e) {
            return sendJSON(res, 500, { ok: false, error: 'Write failed: ' + e.message });
          }
        });
      }
    }

    return sendJSON(res, 404, { ok: false, error: 'Not found' });
  }

  /* ---- static ---- */
  let rel = PAGES[url] || null;
  if (!rel) {
    // clean file path under the site root; block server internals
    rel = decodeURIComponent(url).replace(/^\/+/, '');
    if (rel.startsWith('data/')) {
      const name = path.basename(rel, '.json');
      if (!DATA_NAMES.has(name) || PRIVATE_DATA.has(name)) {
        return send(res, 404, 'Not found', 'text/plain');
      }
    }
  }
  const filePath = path.normalize(path.join(ROOT, rel));
  if (!filePath.startsWith(ROOT)) return send(res, 403, 'Forbidden', 'text/plain');
  if (/[\\/](server\.js|\.env|package(-lock)?\.json)$/.test(filePath)) {
    return send(res, 403, 'Forbidden', 'text/plain');
  }

  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Not found', 'text/plain');
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'max-age=3600',
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`Portfolio running at http://localhost:${PORT}  (admin: http://localhost:${PORT}/admin)`);
});
