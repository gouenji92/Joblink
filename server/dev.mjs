// Local dev chạy đúng mã production: PHP 8.3 built-in server phục vụ thư mục php/.
// Dùng: node server/dev.mjs   (biến tùy chọn: PORT, HOST, PHP_BIN, BPE_ADMIN_EMAIL, OPENAI_API_KEY, SKIP_BUILD=1)
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const PORT = process.env.PORT || '8787';
const HOST = process.env.HOST || '127.0.0.1';
const PHP_BIN = process.env.PHP_BIN || 'php';
const DATA_DIR = resolve(process.env.JOBLINK_DATA_DIR || '.local/php-data');

const probe = spawnSync(PHP_BIN, ['-r', 'echo PHP_VERSION, "|", extension_loaded("pdo_sqlite") ? 1 : 0, "|", extension_loaded("curl") ? 1 : 0;'], { encoding: 'utf8' });
if (probe.error || probe.status !== 0) {
  console.error(`Không chạy được "${PHP_BIN}". Cài PHP 8.2+ (bật pdo_sqlite, curl, mbstring, openssl) hoặc đặt PHP_BIN=đường_dẫn_php.exe.`);
  process.exit(1);
}
const [version, hasSqlite, hasCurl] = probe.stdout.trim().split('|');
if (hasSqlite !== '1') {
  console.error(`PHP ${version} chưa bật pdo_sqlite. Bật extension=pdo_sqlite trong php.ini rồi chạy lại.`);
  process.exit(1);
}
if (hasCurl !== '1') console.warn('Cảnh báo: PHP chưa bật curl, đăng nhập Google và phỏng vấn AI sẽ không chạy.');

if (process.env.SKIP_BUILD !== '1') {
  const build = spawnSync(process.execPath, ['server/build_php.mjs'], { stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

mkdirSync(DATA_DIR, { recursive: true });
const env = {
  ...process.env,
  JOBLINK_DATA_DIR: DATA_DIR,
  JOBLINK_MAIL_LOG: process.env.JOBLINK_MAIL_LOG || resolve(DATA_DIR, 'mail.log'),
  BPE_ADMIN_EMAIL: process.env.BPE_ADMIN_EMAIL || 'admin@joblink.local',
};

console.log(`JobLink local (PHP ${version}) tại http://${HOST}:${PORT} · DB ${resolve(DATA_DIR, 'joblink.sqlite')}`);
console.log(`Admin local: đăng ký bằng ${env.BPE_ADMIN_EMAIL}. Email xác thực/đặt lại mật khẩu ghi vào ${env.JOBLINK_MAIL_LOG}`);
const php = spawn(PHP_BIN, ['-S', `${HOST}:${PORT}`, '-t', 'php'], { stdio: 'inherit', env });
php.on('exit', code => process.exit(code ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => php.kill(sig));
