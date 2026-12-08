// Harness kiểm thử API PHP: chạy `php -S` trên thư mục php/ với CSDL SQLite tạm,
// mỗi file test có một máy chủ + thư mục dữ liệu riêng nên chạy song song an toàn.
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const PHP_BIN = process.env.PHP_BIN || 'php';
export const ADMIN_EMAIL = 'quantri@bpe.test';
export const PASSWORD = 'MatKhau123';

export function phpMissingReason() {
  const r = spawnSync(PHP_BIN, ['-r', 'echo extension_loaded("pdo_sqlite") ? "ok" : "no";'], { encoding: 'utf8' });
  if (r.error) return `Không tìm thấy PHP CLI (${PHP_BIN}). Cài PHP 8.3 hoặc đặt biến PHP_BIN.`;
  if (r.stdout.trim() !== 'ok') return 'PHP thiếu extension pdo_sqlite.';
  return null;
}

function freePort() {
  return new Promise((ok, fail) => {
    const s = createServer();
    s.once('error', fail);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

export async function startServer() {
  const dataDir = mkdtempSync(join(tmpdir(), 'joblink-test-'));
  const port = await freePort();
  const proc = spawn(PHP_BIN, [
    '-d', 'display_errors=0',
    '-d', 'log_errors=1',
    '-d', `error_log=${join(dataDir, 'php-error.log')}`,
    // Không gửi mail thật: trỏ sendmail/SMTP vào đích không tồn tại để mail() trả false ngay.
    '-d', 'sendmail_path=/nonexistent-sendmail',
    '-d', 'SMTP=127.0.0.1',
    '-d', 'smtp_port=1',
    '-S', `127.0.0.1:${port}`,
    '-t', join(ROOT, 'php'),
  ], {
    env: {
      ...process.env,
      JOBLINK_DATA_DIR: dataDir,
      BPE_ADMIN_EMAIL: ADMIN_EMAIL,
      OPENAI_API_KEY: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      SMTP_HOST: '',
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  proc.stderr.on('data', (c) => { stderr += c; });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    if (proc.exitCode !== null) throw new Error(`php -S thoát sớm: ${stderr}`);
    try {
      const r = await fetch(`${base}/api/auth.php`);
      if (r.ok) break;
    } catch { /* chưa sẵn sàng */ }
    await new Promise((ok) => setTimeout(ok, 100));
  }
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(join(dataDir, 'joblink.sqlite'));
  db.exec('PRAGMA busy_timeout = 5000;');
  return {
    base,
    db,
    client: () => new Client(base),
    async stop() {
      db.close();
      proc.kill();
      await new Promise((ok) => proc.once('exit', ok));
      rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

// Client giữ cookie phiên như trình duyệt.
export class Client {
  constructor(base) {
    this.base = base;
    this.cookies = new Map();
  }

  get session() {
    return this.cookies.get('joblink_session') ?? '';
  }

  absorb(res) {
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const eq = pair.indexOf('=');
      const name = pair.slice(0, eq).trim();
      const value = decodeURIComponent(pair.slice(eq + 1).trim());
      if (value === '' || value === 'deleted') this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async request(path, { method = 'GET', body, headers = {} } = {}) {
    const h = { ...headers };
    if (this.cookies.size) h.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    if (body !== undefined && !('Content-Type' in h)) h['Content-Type'] = 'application/json';
    const res = await fetch(this.base + path, {
      method,
      headers: h,
      body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
      redirect: 'manual',
    });
    this.absorb(res);
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* không phải JSON */ }
    return { status: res.status, json, headers: res.headers, text };
  }

  auth(action, data = {}, opts = {}) {
    return this.request('/api/auth.php', { method: 'POST', body: { action, ...data }, ...opts });
  }

  act(action, payload = {}) {
    return this.request('/api/state.php', { method: 'POST', body: { action, payload } });
  }

  state() {
    return this.request('/api/state.php');
  }
}

let seq = 0;
export function uniqueEmail(prefix = 'user') {
  seq += 1;
  return `${prefix}.${process.pid}.${seq}@joblink.test`;
}

// Đăng ký tài khoản mới. Giới hạn đăng ký 5 lần/IP/15 phút nên xoá bộ đếm trước mỗi lần
// (mọi request test đều đến từ 127.0.0.1).
export async function register(srv, { role = 'candidate', email = uniqueEmail(role), name = 'Nguyễn Văn Test' } = {}) {
  srv.db.exec("DELETE FROM auth_attempts WHERE key LIKE 'reg:%'");
  const c = srv.client();
  const r = await c.auth('register', { name, email, password: PASSWORD, passwordConfirm: PASSWORD, role });
  if (r.status !== 201) throw new Error(`Đăng ký thất bại ${r.status}: ${r.text}`);
  // Phản hồi register trả user=null (cookie chưa có trong cùng request) nên đọc lại phiên.
  c.user = (await c.request('/api/auth.php')).json.user;
  c.email = email;
  return c;
}

// Tạo token một lần (verify/reset) với giá trị biết trước, lưu băm SHA-256 như auth_lib.php.
export function insertToken(srv, userId, purpose, ttlSec = 900) {
  const token = randomBytes(32).toString('hex');
  const hash = createHash('sha256').update(token).digest('hex');
  srv.db.prepare('INSERT INTO auth_tokens (token_hash, user_id, purpose, expires, used) VALUES (?, ?, ?, ?, 0)')
    .run(hash, userId, purpose, Math.floor(Date.now() / 1000) + ttlSec);
  return token;
}

export function identity(person = 'Trần Thị Bình', extra = {}) {
  return {
    type: 'Cá nhân',
    person,
    phone: '0912345678',
    email: 'lienhe@joblink.test',
    address: '12 Lê Lợi, Quận 1, TP.HCM',
    confirmed: 'yes',
    ...extra,
  };
}

export function jobPayload(extra = {}) {
  return {
    ...identity('Lê Văn Chủ'),
    title: 'Thiết kế logo cửa hàng',
    trade: 'Thiết kế đồ hoạ',
    place: 'TP.HCM',
    mode: 'Từ xa',
    unit: 'dự án',
    price: 2000000,
    desc: 'Cần thiết kế logo và bộ nhận diện cơ bản.',
    ...extra,
  };
}

export function workerPayload(person, extra = {}) {
  return {
    ...identity(person),
    title: 'Thiết kế đồ hoạ tự do',
    place: 'TP.HCM',
    availability: 'Buổi tối và cuối tuần',
    skills: 'Illustrator, Photoshop',
    experience: '3 năm thiết kế nhận diện thương hiệu',
    unit: 'dự án',
    price: 1500000,
    ...extra,
  };
}
