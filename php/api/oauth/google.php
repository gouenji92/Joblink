<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/bootstrap.php';

if (!jl_google_enabled()) {
    header('Location: /?auth_error=' . urlencode('Đăng nhập Google chưa được cấu hình trên máy chủ.'), true, 302);
    exit;
}

$cfg = jl_config();
$state = bin2hex(random_bytes(24));
setcookie('joblink_oauth_state', $state, [
    'expires' => time() + 600,
    'path' => '/',
    'secure' => jl_is_https(),
    'httponly' => true,
    'samesite' => 'Lax',
]);

$redirectUri = jl_origin() . '/api/oauth/google_callback.php';
$params = http_build_query([
    'client_id' => $cfg['GOOGLE_CLIENT_ID'],
    'redirect_uri' => $redirectUri,
    'response_type' => 'code',
    'scope' => 'openid email profile',
    'state' => $state,
    'prompt' => 'select_account',
]);

header('Location: https://accounts.google.com/o/oauth2/v2/auth?' . $params, true, 302);
exit;
