<?php
declare(strict_types=1);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
$cssV = @filemtime(__DIR__ . '/styles.css') ?: 1;
$jsV = @filemtime(__DIR__ . '/app.js') ?: 1;
?>
<!doctype html>
<html lang="vi">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>JobLink | Việc làm tự do đa ngành</title>
<meta name="description" content="Kết nối chuyên gia tự do với doanh nghiệp cần nhân lực theo dự án, bán thời gian hoặc tư vấn.">
<style>body:not(.is-authed) #nav-links,body:not(.is-authed) .nav-post,body:not(.is-authed) .nav-burger{display:none!important}</style>
<link rel="stylesheet" href="/styles.css?v=<?= $cssV ?>">
<body>
<header>
  <nav aria-label="Điều hướng">
    <button type="button" class="brand" data-view="jobs" aria-label="JobLink — Về trang chủ">JobLink</button>
    <div class="nav-links" id="nav-links" hidden>
      <button data-view="market">Việc làm ngay</button>
      <button data-view="jobs">Tìm việc</button>
      <button data-view="education">Ngành đào tạo</button>
      <button data-view="profile">Ứng viên</button>
      <button data-view="community">Cộng đồng</button>
      <button data-view="deals">Giao việc</button>
      <button data-view="business">Doanh nghiệp</button>
    </div>
    <div class="nav-right">
      <button class="nav-post" data-view="post" hidden>Đăng việc</button>
      <span id="auth-nav" class="auth-nav"></span>
      <button type="button" class="nav-burger" aria-label="Mở menu điều hướng" aria-expanded="false" hidden onclick="const m=document.getElementById('nav-links');const o=m.classList.toggle('is-open');this.setAttribute('aria-expanded',String(o))">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
    </div>
  </nav>
</header>
<main><div id="notice" role="status"></div><div id="screen"></div></main>
<footer>JobLink · Việc làm tự do đa ngành · Phần mềm do BPE cung cấp</footer>
<script src="/app.js?v=<?= $jsV ?>" defer></script>
</body>
</html>
