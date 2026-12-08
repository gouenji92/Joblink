<?php
declare(strict_types=1);

function jl_client_ip(): string {
    return (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
}

function jl_valid_password(string $pw): bool {
    $len = strlen($pw);
    return $len >= 8 && $len <= 128 && preg_match('/\p{L}/u', $pw) && preg_match('/\d/', $pw);
}

function jl_google_enabled(): bool {
    $cfg = jl_config();
    return $cfg['GOOGLE_CLIENT_ID'] !== '' && $cfg['GOOGLE_CLIENT_SECRET'] !== '';
}

function jl_rate_check(PDO $db, string $key, int $limit, int $windowSec): int {
    $now = time();
    $st = $db->prepare('SELECT count, reset_at FROM auth_attempts WHERE key = ?');
    $st->execute([$key]);
    $row = $st->fetch();
    if (!$row || (int)$row['reset_at'] <= $now) {
        return 0;
    }
    if ((int)$row['count'] >= $limit) {
        return max(1, (int)$row['reset_at'] - $now);
    }
    return 0;
}

function jl_rate_hit(PDO $db, string $key, int $windowSec): void {
    $now = time();
    $st = $db->prepare('SELECT count, reset_at FROM auth_attempts WHERE key = ?');
    $st->execute([$key]);
    $row = $st->fetch();
    if (!$row || (int)$row['reset_at'] <= $now) {
        $db->prepare('INSERT INTO auth_attempts (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at')
            ->execute([$key, $now + $windowSec]);
    } else {
        $db->prepare('UPDATE auth_attempts SET count = count + 1 WHERE key = ?')->execute([$key]);
    }
}

function jl_rate_clear(PDO $db, string $key): void {
    $db->prepare('DELETE FROM auth_attempts WHERE key = ?')->execute([$key]);
}

function jl_create_token(PDO $db, string $userId, string $purpose, int $ttlSec): string {
    $token = bin2hex(random_bytes(32));
    $hash = hash('sha256', $token);
    $now = time();
    $db->prepare('DELETE FROM auth_tokens WHERE expires <= ? OR (user_id = ? AND purpose = ?)')
        ->execute([$now, $userId, $purpose]);
    $db->prepare('INSERT INTO auth_tokens (token_hash, user_id, purpose, expires, used) VALUES (?, ?, ?, ?, 0)')
        ->execute([$hash, $userId, $purpose, $now + $ttlSec]);
    return $token;
}

function jl_consume_token(PDO $db, string $token, string $purpose): ?string {
    if (strlen($token) < 32 || !ctype_xdigit($token)) {
        return null;
    }
    $hash = hash('sha256', $token);
    $now = time();
    $db->beginTransaction();
    try {
        $st = $db->prepare('SELECT user_id FROM auth_tokens WHERE token_hash = ? AND purpose = ? AND used = 0 AND expires > ?');
        $st->execute([$hash, $purpose, $now]);
        $row = $st->fetch();
        if (!$row) {
            $db->rollBack();
            return null;
        }
        $upd = $db->prepare('UPDATE auth_tokens SET used = 1 WHERE token_hash = ? AND used = 0');
        $upd->execute([$hash]);
        if (!$upd->rowCount()) {
            $db->rollBack();
            return null;
        }
        $db->commit();
        return (string)$row['user_id'];
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function jl_smtp_read($fp): string {
    $out = '';
    while (($line = fgets($fp, 512)) !== false) {
        $out .= $line;
        if (strlen($line) >= 4 && $line[3] === ' ') {
            break;
        }
    }
    return $out;
}

function jl_smtp_cmd($fp, string $cmd, array $okCodes): bool {
    fwrite($fp, $cmd . "\r\n");
    $resp = jl_smtp_read($fp);
    $code = (int)substr($resp, 0, 3);
    return in_array($code, $okCodes, true);
}

function jl_send_mail(string $to, string $subject, string $htmlBody): bool {
    // Chỉ local dev (server/dev.mjs đặt biến này): ghi email ra file thay vì gửi thật.
    $mailLog = getenv('JOBLINK_MAIL_LOG');
    if (is_string($mailLog) && $mailLog !== '') {
        $entry = '[' . date('c') . "] To: {$to}\nSubject: {$subject}\n{$htmlBody}\n\n";
        return file_put_contents($mailLog, $entry, FILE_APPEND | LOCK_EX) !== false;
    }
    $cfg = jl_config();
    $fromEmail = $cfg['MAIL_FROM'] !== '' ? $cfg['MAIL_FROM'] : 'no-reply@joblink.bpe.com.vn';
    $encodedSubj = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $host = $cfg['SMTP_HOST'];
    $user = $cfg['SMTP_USER'];
    $pass = $cfg['SMTP_PASS'];
    $port = (int)($cfg['SMTP_PORT'] !== '' ? $cfg['SMTP_PORT'] : 465);

    if ($host !== '' && $user !== '' && $pass !== '') {
        try {
            $prefix = $port === 465 ? 'ssl://' : 'tcp://';
            $fp = @stream_socket_client($prefix . $host . ':' . $port, $errno, $errstr, 10);
            if (!$fp) {
                error_log("JobLink SMTP connect failed: $errstr ($errno)");
                return false;
            }
            stream_set_timeout($fp, 10);
            jl_smtp_read($fp);
            $ehlo = $_SERVER['HTTP_HOST'] ?? 'joblink.bpe.com.vn';
            if (!jl_smtp_cmd($fp, 'EHLO ' . $ehlo, [250])) {
                fclose($fp);
                return false;
            }
            if ($port !== 465) {
                if (jl_smtp_cmd($fp, 'STARTTLS', [220])) {
                    stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
                    jl_smtp_cmd($fp, 'EHLO ' . $ehlo, [250]);
                }
            }
            if (!jl_smtp_cmd($fp, 'AUTH LOGIN', [334])
                || !jl_smtp_cmd($fp, base64_encode($user), [334])
                || !jl_smtp_cmd($fp, base64_encode($pass), [235])) {
                error_log('JobLink SMTP auth failed');
                fclose($fp);
                return false;
            }
            if (!jl_smtp_cmd($fp, 'MAIL FROM:<' . $fromEmail . '>', [250])
                || !jl_smtp_cmd($fp, 'RCPT TO:<' . $to . '>', [250, 251])
                || !jl_smtp_cmd($fp, 'DATA', [354])) {
                fclose($fp);
                return false;
            }
            $msg = "From: JobLink <{$fromEmail}>\r\n"
                . "To: <{$to}>\r\n"
                . "Subject: {$encodedSubj}\r\n"
                . "MIME-Version: 1.0\r\n"
                . "Content-Type: text/html; charset=UTF-8\r\n"
                . "Content-Transfer-Encoding: base64\r\n\r\n"
                . chunk_split(base64_encode($htmlBody)) . "\r\n.";
            $ok = jl_smtp_cmd($fp, $msg, [250]);
            jl_smtp_cmd($fp, 'QUIT', [221]);
            fclose($fp);
            return $ok;
        } catch (Throwable $e) {
            error_log('JobLink SMTP error: ' . $e->getMessage());
            return false;
        }
    }

    $headers = "MIME-Version: 1.0\r\n"
        . "Content-Type: text/html; charset=UTF-8\r\n"
        . "From: JobLink <{$fromEmail}>\r\n";
    return @mail($to, $encodedSubj, $htmlBody, $headers);
}

function jl_send_verify_email(PDO $db, string $userId, string $email, string $name): bool {
    $token = jl_create_token($db, $userId, 'verify', 86400);
    $link = jl_origin() . '/api/auth.php?verify=' . urlencode($token);
    $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
    $html = "<p>Xin chào <strong>{$safeName}</strong>,</p>"
        . "<p>Vui lòng nhấn vào liên kết dưới đây để xác thực email tài khoản JobLink (có hiệu lực trong 24 giờ):</p>"
        . "<p><a href=\"{$link}\">{$link}</a></p>"
        . "<p>Nếu bạn không thực hiện đăng ký này, hãy bỏ qua email này.</p>";
    return jl_send_mail($email, 'Xác thực email tài khoản JobLink', $html);
}

function jl_send_reset_email(PDO $db, string $userId, string $email, string $name): bool {
    $token = jl_create_token($db, $userId, 'reset', 900);
    $link = jl_origin() . '/?reset=' . urlencode($token);
    $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
    $html = "<p>Xin chào <strong>{$safeName}</strong>,</p>"
        . "<p>Bạn vừa yêu cầu đặt lại mật khẩu tài khoản JobLink. Liên kết dưới đây có hiệu lực trong 15 phút và chỉ dùng một lần:</p>"
        . "<p><a href=\"{$link}\">{$link}</a></p>"
        . "<p>Nếu bạn không yêu cầu, hãy bỏ qua email này — mật khẩu của bạn vẫn an toàn.</p>";
    return jl_send_mail($email, 'Đặt lại mật khẩu JobLink', $html);
}
