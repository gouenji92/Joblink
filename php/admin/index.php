<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');

$db = jl_db();
$user = jl_current_user($db);
$isAdmin = $user && $user['isAdmin'];

if ($user && !$isAdmin) {
    http_response_code(403);
}
?>
<!doctype html>
<html lang="vi">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quản trị BPE | JobLink</title>
<link rel="stylesheet" href="/styles.css">
<main>
<?php if (!$user): ?>
  <div class="opsbrand">JobLink · BPE</div>
  <h1>Đăng nhập quản trị</h1>
  <div id="notice" role="status"></div>
  <form id="admin-login" class="box" style="max-width:420px">
    <label>Email quản trị<input name="email" type="email" required autocomplete="email"></label>
    <label>Mật khẩu<input name="password" type="password" required autocomplete="current-password"></label>
    <button class="primary" type="submit">Đăng nhập</button>
  </form>
  <p><a href="/">Quay lại trang chủ JobLink</a></p>
  <script>
  document.getElementById('admin-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const n = document.getElementById('notice');
    n.textContent = '';
    const r = await fetch('/api/auth.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', email: f.get('email'), password: f.get('password') })
    });
    const d = await r.json();
    if (!r.ok) { n.textContent = d.error || 'Đăng nhập thất bại.'; return; }
    location.reload();
  });
  </script>
<?php elseif (!$isAdmin): ?>
  <div class="opsbrand">JobLink · BPE</div>
  <h1>Truy cập bị giới hạn</h1>
  <p>Tài khoản <strong><?= htmlspecialchars($user['email'], ENT_QUOTES, 'UTF-8') ?></strong> không thuộc quyền quản trị BPE.</p>
  <p><a href="/">Về trang chủ</a> · <button id="admin-logout" type="button">Đăng xuất</button></p>
  <script>
  document.getElementById('admin-logout').addEventListener('click', async () => {
    await fetch('/api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
    location.reload();
  });
  </script>
<?php else: ?>
  <div class="opsbrand">JobLink · BPE</div>
  <h1>Điều hành tuyển dụng</h1>
  <div id="notice" role="status"></div>
  <section id="admin-panel">Đang tải dữ liệu…</section>
  <p><a href="/">Về trang chủ</a> · <button id="admin-logout" type="button">Đăng xuất (<?= htmlspecialchars($user['email'], ENT_QUOTES, 'UTF-8') ?>)</button></p>
  <script src="/admin.js" defer></script>
  <script>
  document.getElementById('admin-logout').addEventListener('click', async () => {
    await fetch('/api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
    location.reload();
  });
  </script>
<?php endif; ?>
</main>
</html>
