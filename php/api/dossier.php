<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';

try {
    $db = jl_db();
    $user = jl_current_user($db);
    if (!$user) {
        jl_error('Vui lòng đăng nhập để xem hồ sơ.', 401);
    }
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        jl_error('Phương thức chưa hợp lệ.', 405);
    }

    $owner = $user['id'];
    $appId = $_GET['application'] ?? '';
    if (is_string($appId) && $appId !== '') {
        $st = $db->prepare('SELECT d.dossier AS data, d.answers FROM deals d JOIN jobs j ON j.id=d.job_id WHERE d.id=? AND j.owner=?');
        $st->execute([$appId, $owner]);
    } else {
        $st = $db->prepare('SELECT d.data, p.answers FROM dossiers d JOIN profiles p ON p.owner=d.owner WHERE d.owner=?');
        $st->execute([$owner]);
    }
    $row = $st->fetch();
    if (!$row || empty($row['data'])) {
        jl_error('Không tìm thấy bộ hồ sơ.', 404);
    }
    $data = json_decode((string)$row['data'], true) ?: [];
    $data['answers'] = json_decode((string)$row['answers'], true) ?: [];
    jl_json($data);
} catch (Throwable $e) {
    error_log('JobLink dossier error: ' . $e->getMessage());
    jl_error('Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.', 500);
}
