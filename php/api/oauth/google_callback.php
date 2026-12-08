<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/bootstrap.php';

function jl_oauth_fail(string $msg): never {
    header('Location: /?auth_error=' . urlencode($msg), true, 302);
    exit;
}

try {
    if (!jl_google_enabled()) {
        jl_oauth_fail('Đăng nhập Google chưa được cấu hình.');
    }
    if (!empty($_GET['error'])) {
        jl_oauth_fail('Bạn đã hủy đăng nhập Google.');
    }

    $code = (string)($_GET['code'] ?? '');
    $state = (string)($_GET['state'] ?? '');
    $cookieState = (string)($_COOKIE['joblink_oauth_state'] ?? '');

    // Always clear one-time state cookie immediately
    setcookie('joblink_oauth_state', '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => jl_is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    if ($code === '' || $state === '' || $cookieState === '' || !hash_equals($cookieState, $state)) {
        jl_oauth_fail('Phiên xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.');
    }

    $cfg = jl_config();
    $redirectUri = jl_origin() . '/api/oauth/google_callback.php';

    // Exchange authorization code for access token
    $ch = curl_init('https://oauth2.googleapis.com/token');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded'],
        CURLOPT_POSTFIELDS => http_build_query([
            'code' => $code,
            'client_id' => $cfg['GOOGLE_CLIENT_ID'],
            'client_secret' => $cfg['GOOGLE_CLIENT_SECRET'],
            'redirect_uri' => $redirectUri,
            'grant_type' => 'authorization_code',
        ]),
    ]);
    $tokenResp = curl_exec($ch);
    $tokenCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $tokenData = is_string($tokenResp) ? json_decode($tokenResp, true) : null;
    $accessToken = is_array($tokenData) ? (string)($tokenData['access_token'] ?? '') : '';
    if ($tokenCode < 200 || $tokenCode >= 300 || $accessToken === '') {
        error_log('JobLink Google token exchange failed: HTTP ' . $tokenCode);
        jl_oauth_fail('Không thể xác thực với Google. Kiểm tra lại Redirect URI trên Google Cloud Console.');
    }

    // Fetch verified profile from Google OIDC userinfo
    $ch2 = curl_init('https://openidconnect.googleapis.com/v1/userinfo');
    curl_setopt_array($ch2, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $accessToken],
    ]);
    $infoResp = curl_exec($ch2);
    $infoCode = (int)curl_getinfo($ch2, CURLINFO_HTTP_CODE);
    curl_close($ch2);

    $info = is_string($infoResp) ? json_decode($infoResp, true) : null;
    if ($infoCode < 200 || $infoCode >= 300 || !is_array($info)) {
        jl_oauth_fail('Không lấy được thông tin tài khoản Google.');
    }

    $sub = (string)($info['sub'] ?? '');
    $email = strtolower(trim((string)($info['email'] ?? '')));
    $verified = !empty($info['email_verified']);
    $name = trim((string)($info['name'] ?? ''));
    if ($name === '') {
        $name = strstr($email, '@', true) ?: 'Người dùng Google';
    }
    $name = mb_substr($name, 0, 100, 'UTF-8');

    if ($sub === '' || $email === '' || !$verified) {
        jl_oauth_fail('Tài khoản Google chưa xác thực email.');
    }

    $db = jl_db();
    $now = jl_now_ms();

    $db->beginTransaction();
    try {
        // 1) Look up by Google sub first
        $st = $db->prepare("SELECT user_id FROM oauth_identities WHERE provider = 'google' AND provider_uid = ?");
        $st->execute([$sub]);
        $link = $st->fetch();

        if ($link) {
            $userId = (string)$link['user_id'];
            $uChk = $db->prepare('SELECT status FROM users WHERE id = ?');
            $uChk->execute([$userId]);
            $uRow = $uChk->fetch();
            if ($uRow && ($uRow['status'] ?? 'active') !== 'active') {
                $db->rollBack();
                jl_oauth_fail('Tài khoản đang bị tạm khóa. Vui lòng liên hệ quản trị BPE.');
            }
            $db->prepare('UPDATE users SET email_verified = 1 WHERE id = ?')->execute([$userId]);
        } else {
            // 2) Link to existing account with same verified email, or create new user
            $uSt = $db->prepare('SELECT id, status FROM users WHERE email = ?');
            $uSt->execute([$email]);
            $existing = $uSt->fetch();
            if ($existing) {
                if (($existing['status'] ?? 'active') !== 'active') {
                    $db->rollBack();
                    jl_oauth_fail('Tài khoản đang bị tạm khóa. Vui lòng liên hệ quản trị BPE.');
                }
                $userId = (string)$existing['id'];
                $db->prepare('UPDATE users SET email_verified = 1 WHERE id = ?')->execute([$userId]);
            } else {
                $userId = jl_uuid();
                $db->prepare("INSERT INTO users (id, email, name, password_hash, email_verified, role, status, created, updated_at) VALUES (?, ?, ?, ?, 1, 'both', 'active', ?, ?)")
                    ->execute([$userId, $email, $name, '', $now, $now]);
            }
            $db->prepare("INSERT OR REPLACE INTO oauth_identities (provider, provider_uid, user_id, email, created) VALUES ('google', ?, ?, ?, ?)")
                ->execute([$sub, $userId, $email, $now]);
        }
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }

    jl_create_session($db, $userId);
    header('Location: /?auth_notice=' . urlencode('Đã đăng nhập bằng Google thành công.'), true, 302);
    exit;
} catch (Throwable $e) {
    error_log('JobLink Google OAuth error: ' . $e->getMessage());
    jl_oauth_fail('Lỗi máy chủ khi đăng nhập Google. Vui lòng thử lại.');
}
