<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';

try {
    $db = jl_db();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET') {
        $verifyToken = $_GET['verify'] ?? '';
        if (is_string($verifyToken) && $verifyToken !== '') {
            $userId = jl_consume_token($db, $verifyToken, 'verify');
            if ($userId) {
                $db->prepare('UPDATE users SET email_verified = 1 WHERE id = ?')->execute([$userId]);
                header('Location: /?auth_notice=' . urlencode('Đã xác thực email thành công!'), true, 302);
                exit;
            }
            header('Location: /?auth_error=' . urlencode('Liên kết xác thực không hợp lệ hoặc đã hết hạn.'), true, 302);
            exit;
        }
        jl_json([
            'user' => jl_current_user($db),
            'googleAuthEnabled' => jl_google_enabled(),
        ]);
    }

    if ($method !== 'POST') {
        jl_error('Phương thức không hỗ trợ.', 405);
    }

    $input = jl_require_json_post(16384);
    $action = (string)($input['action'] ?? '');
    $ip = jl_client_ip();

    if ($action === 'logout') {
        jl_clear_session($db);
        jl_json(['ok' => true]);
    }

    if ($action === 'logoutAll') {
        $user = jl_current_user($db);
        if (!$user) {
            jl_error('Vui lòng đăng nhập.', 401);
        }
        $db->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$user['id']]);
        jl_clear_session($db);
        jl_json(['ok' => true]);
    }

    if ($action === 'register') {
        $wait = jl_rate_check($db, 'reg:' . $ip, 5, 900);
        if ($wait > 0) {
            jl_error('Bạn thao tác quá nhanh. Vui lòng thử lại sau ' . (int)ceil($wait / 60) . ' phút.', 429);
        }
        $name = trim((string)($input['name'] ?? ''));
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $password = (string)($input['password'] ?? '');
        $confirm = (string)($input['passwordConfirm'] ?? '');
        $role = (string)($input['role'] ?? 'candidate');
        if (!in_array($role, JL_SELF_ROLES, true)) {
            $role = 'candidate';
        }

        if (!jl_valid($name, 100)) {
            jl_error('Vui lòng nhập họ tên hợp lệ (tối đa 100 ký tự).');
        }
        if (!jl_valid($email, 150) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jl_error('Email chưa đúng định dạng.');
        }
        if (!jl_valid_password($password)) {
            jl_error('Mật khẩu cần 8–128 ký tự, bao gồm cả chữ cái và chữ số.');
        }
        if ($password !== $confirm) {
            jl_error('Mật khẩu nhập lại không khớp.');
        }

        jl_rate_hit($db, 'reg:' . $ip, 900);

        $chk = $db->prepare('SELECT id FROM users WHERE email = ?');
        $chk->execute([$email]);
        if ($chk->fetch()) {
            jl_error('Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng Quên mật khẩu.', 409);
        }

        $id = jl_uuid();
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $now = jl_now_ms();
        $db->prepare("INSERT INTO users (id, email, name, password_hash, email_verified, role, status, created, updated_at) VALUES (?, ?, ?, ?, 0, ?, 'active', ?, ?)")
            ->execute([$id, $email, $name, $hash, $role, $now, $now]);

        jl_create_session($db, $id);
        $sent = jl_send_verify_email($db, $id, $email, $name);
        jl_json([
            'user' => jl_current_user($db),
            'verifyMailSent' => $sent,
        ], 201);
    }

    if ($action === 'login') {
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $password = (string)($input['password'] ?? '');
        if (!jl_valid($email, 150) || $password === '' || strlen($password) > 128) {
            jl_error('Vui lòng nhập email và mật khẩu.');
        }
        $rateKey = 'login:' . $ip . ':' . hash('sha256', $email);
        $wait = jl_rate_check($db, $rateKey, 5, 900);
        if ($wait > 0) {
            jl_error('Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ' . (int)ceil($wait / 60) . ' phút.', 429);
        }

        $st = $db->prepare('SELECT id, email, name, password_hash, email_verified, status FROM users WHERE email = ?');
        $st->execute([$email]);
        $row = $st->fetch();
        $hash = $row ? (string)$row['password_hash'] : '';
        if (!$row || $hash === '' || !password_verify($password, $hash)) {
            jl_rate_hit($db, $rateKey, 900);
            jl_error('Email hoặc mật khẩu chưa đúng.', 401);
        }
        if (($row['status'] ?? 'active') !== 'active') {
            jl_error('Tài khoản đang bị tạm khóa. Vui lòng liên hệ quản trị BPE.', 403);
        }

        jl_rate_clear($db, $rateKey);
        jl_create_session($db, (string)$row['id']);
        jl_json(['user' => jl_current_user($db)]);
    }

    if ($action === 'forgotPassword') {
        $wait = jl_rate_check($db, 'forgot:' . $ip, 5, 900);
        if ($wait > 0) {
            jl_error('Bạn yêu cầu quá nhiều lần. Vui lòng thử lại sau ' . (int)ceil($wait / 60) . ' phút.', 429);
        }
        $email = strtolower(trim((string)($input['email'] ?? '')));
        if (!jl_valid($email, 150) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jl_error('Email chưa đúng định dạng.');
        }
        jl_rate_hit($db, 'forgot:' . $ip, 900);
        $st = $db->prepare('SELECT id, email, name FROM users WHERE email = ?');
        $st->execute([$email]);
        $row = $st->fetch();
        if ($row) {
            jl_send_reset_email($db, (string)$row['id'], (string)$row['email'], (string)$row['name']);
        }
        jl_json(['ok' => true, 'message' => 'Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi (hiệu lực 15 phút).']);
    }

    if ($action === 'resetPassword') {
        $token = trim((string)($input['token'] ?? ''));
        $password = (string)($input['password'] ?? '');
        $confirm = (string)($input['passwordConfirm'] ?? '');
        if (!jl_valid_password($password)) {
            jl_error('Mật khẩu mới cần 8–128 ký tự, bao gồm cả chữ cái và chữ số.');
        }
        if ($password !== $confirm) {
            jl_error('Mật khẩu nhập lại không khớp.');
        }
        $userId = jl_consume_token($db, $token, 'reset');
        if (!$userId) {
            jl_error('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.', 400);
        }
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $db->beginTransaction();
        try {
            $db->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$hash, $userId]);
            $db->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$userId]);
            $db->commit();
        } catch (Throwable $e) {
            $db->rollBack();
            throw $e;
        }
        jl_clear_session($db);
        jl_json(['ok' => true, 'message' => 'Đã đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.']);
    }

    if ($action === 'changePassword') {
        $user = jl_current_user($db);
        if (!$user) {
            jl_error('Vui lòng đăng nhập.', 401);
        }
        $current = (string)($input['currentPassword'] ?? '');
        $next = (string)($input['newPassword'] ?? '');
        $confirm = (string)($input['confirmPassword'] ?? '');
        if (!jl_valid_password($next)) {
            jl_error('Mật khẩu mới cần 8–128 ký tự, bao gồm cả chữ cái và chữ số.');
        }
        if ($next !== $confirm) {
            jl_error('Mật khẩu nhập lại không khớp.');
        }
        $st = $db->prepare('SELECT password_hash FROM users WHERE id = ?');
        $st->execute([$user['id']]);
        $row = $st->fetch();
        $oldHash = $row ? (string)$row['password_hash'] : '';
        if ($oldHash !== '' && !password_verify($current, $oldHash)) {
            jl_error('Mật khẩu hiện tại chưa đúng.', 401);
        }
        $newHash = password_hash($next, PASSWORD_DEFAULT);
        $curToken = (string)($_COOKIE[JL_SESSION_COOKIE] ?? '');
        $curHash = $curToken !== '' ? hash('sha256', $curToken) : '';
        $db->beginTransaction();
        try {
            $db->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$newHash, $user['id']]);
            $db->prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?')->execute([$user['id'], $curHash]);
            $db->commit();
        } catch (Throwable $e) {
            $db->rollBack();
            throw $e;
        }
        jl_json(['ok' => true, 'message' => 'Đã cập nhật mật khẩu và đăng xuất các thiết bị khác.']);
    }

    if ($action === 'updateProfile') {
        $user = jl_current_user($db);
        if (!$user) {
            jl_error('Vui lòng đăng nhập.', 401);
        }
        $name = trim((string)($input['name'] ?? ''));
        $phone = trim((string)($input['phone'] ?? ''));
        $location = trim((string)($input['location'] ?? ''));
        $headline = trim((string)($input['headline'] ?? ''));
        $bio = trim((string)($input['bio'] ?? ''));
        $skills = trim((string)($input['skills'] ?? ''));
        $website = trim((string)($input['website'] ?? ''));
        $reqRole = (string)($input['role'] ?? $user['role']);

        if (!jl_valid($name, 100)) {
            jl_error('Họ và tên cần từ 1 đến 100 ký tự.');
        }
        if ($phone !== '' && (!jl_valid($phone, 25) || !preg_match('/^([+]84|0)[0-9]{9,10}$/', preg_replace('/[ .-]/', '', $phone)))) {
            jl_error('Số điện thoại Việt Nam chưa đúng định dạng.');
        }
        if (mb_strlen($location, 'UTF-8') > 120 || mb_strlen($headline, 'UTF-8') > 150 || mb_strlen($bio, 'UTF-8') > 1000 || mb_strlen($skills, 'UTF-8') > 400) {
            jl_error('Một số trường hồ sơ vượt quá độ dài cho phép.');
        }
        if ($website !== '' && (mb_strlen($website, 'UTF-8') > 250 || !preg_match('/^https?:\/\/\S+$/i', $website))) {
            jl_error('Liên kết portfolio/website cần bắt đầu bằng http:// hoặc https://');
        }
        if ($user['isAdmin']) {
            $nextRole = 'admin';
        } elseif (in_array($reqRole, JL_SELF_ROLES, true)) {
            $nextRole = $reqRole;
        } else {
            jl_error('Vai trò tài khoản chưa hợp lệ.');
        }

        $db->prepare('UPDATE users SET name = ?, role = ?, phone = ?, location = ?, headline = ?, bio = ?, skills = ?, website = ?, updated_at = ? WHERE id = ?')
            ->execute([$name, $nextRole, $phone, $location, $headline, $bio, $skills, $website, jl_now_ms(), $user['id']]);
        jl_json(['ok' => true, 'user' => jl_current_user($db), 'message' => 'Đã cập nhật trang cá nhân thành công.']);
    }

    if ($action === 'resendVerify') {
        $user = jl_current_user($db);
        if (!$user) {
            jl_error('Vui lòng đăng nhập.', 401);
        }
        if ($user['emailVerified']) {
            jl_json(['ok' => true, 'message' => 'Email của bạn đã được xác thực.']);
        }
        $wait = jl_rate_check($db, 'verify:' . $user['id'], 3, 900);
        if ($wait > 0) {
            jl_error('Vui lòng đợi ' . (int)ceil($wait / 60) . ' phút trước khi gửi lại.', 429);
        }
        jl_rate_hit($db, 'verify:' . $user['id'], 900);
        $sent = jl_send_verify_email($db, $user['id'], $user['email'], $user['name']);
        jl_json([
            'ok' => true,
            'sent' => $sent,
            'message' => $sent ? 'Đã gửi lại email xác thực. Vui lòng kiểm tra hộp thư (kể cả mục Spam).' : 'Chưa gửi được email lúc này. Vui lòng kiểm tra cấu hình SMTP.',
        ]);
    }

    jl_error('Thao tác xác thực không hợp lệ.', 400);
} catch (Throwable $e) {
    error_log('JobLink auth error: ' . $e->getMessage());
    jl_error('Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.', 500);
}
