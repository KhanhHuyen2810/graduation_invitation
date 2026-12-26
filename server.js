const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const IMAGE_DIR = path.join(ROOT, 'image');
const DATA_DIR = process.env.RSVP_DATA_DIR || path.join(ROOT, 'data');
const RSVP_FILE = path.join(DATA_DIR, 'rsvps.json');
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_KEY = process.env.RSVP_ADMIN_KEY || 'change-this-admin-key';
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(RSVP_FILE)) fs.writeFileSync(RSVP_FILE, '[]', 'utf8');

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  if (Buffer.isBuffer(body) || typeof body === 'string') res.end(body);
  else res.end(JSON.stringify(body));
}
function readRsvps() {
  try {
    const rows = JSON.parse(fs.readFileSync(RSVP_FILE, 'utf8'));
    return Array.isArray(rows) ? rows : [];
  } catch { return []; }
}
function safeText(value, max) {
  return String(value || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 10000) reject(new Error('too_large')); });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('invalid_json')); } });
    req.on('error', reject);
  });
}
function adminAuthorized(req, url) {
  const supplied = req.headers['x-admin-key'] || url.searchParams.get('key') || '';
  const a = Buffer.from(String(supplied));
  const b = Buffer.from(ADMIN_KEY);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method === 'GET' && url.pathname === '/api/invitation') {
    try { return send(res, 200, JSON.parse(fs.readFileSync(path.join(ROOT, 'invitation.json'), 'utf8'))); }
    catch { return send(res, 500, { error: 'Không đọc được nội dung thiệp.' }); }
  }
  if (req.method === 'POST' && url.pathname === '/api/rsvp') {
    try {
      const input = await readBody(req);
      const name = safeText(input.name, 80);
      const status = input.status === 'yes' || input.status === 'no' ? input.status : '';
      if (!name || !status) return send(res, 400, { error: 'Vui lòng nhập tên và chọn phản hồi.' });
      const rows = readRsvps();
      const row = { id: crypto.randomUUID(), name, status, updatedAt: new Date().toISOString() };
      const existing = rows.findIndex(item => item.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'));
      if (existing >= 0) rows[existing] = row; else rows.push(row);
      fs.writeFileSync(RSVP_FILE, JSON.stringify(rows, null, 2), 'utf8');
      return send(res, 200, { ok: true });
    } catch (error) {
      return send(res, error.message === 'too_large' ? 413 : 400, { error: 'Không lưu được phản hồi. Bạn thử lại nhé.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/admin/rsvps') {
    if (!adminAuthorized(req, url)) return send(res, 401, { error: 'Mã quản trị không đúng.' });
    const rows = readRsvps();
    return send(res, 200, {
      yes: rows.filter(row => row.status === 'yes').map(row => ({ name: row.name })),
      no: rows.filter(row => row.status === 'no').map(row => ({ name: row.name }))
    });
  }
  if (req.method === 'GET' && url.pathname === '/admin') {
    const file = path.join(PUBLIC, 'admin.html');
    return send(res, 200, fs.readFileSync(file, 'utf8'), MIME['.html']);
  }
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  const requested = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  const imageRequest = requested.startsWith('image/');
  const baseDir = imageRequest ? ROOT : PUBLIC;
  const allowedDir = imageRequest ? IMAGE_DIR : PUBLIC;
  const file = path.resolve(baseDir, requested);
  if (!file.startsWith(allowedDir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'Không tìm thấy trang.', 'text/plain; charset=utf-8');
  send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
});

server.listen(PORT, () => console.log(`Invitation website listening on http://localhost:${PORT}`));
