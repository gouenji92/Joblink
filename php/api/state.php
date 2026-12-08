<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';

try {
    $db = jl_db();
    $user = jl_current_user($db);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET') {
        jl_json(jl_read_state($db, $user));
    }
    if ($method !== 'POST') {
        jl_error('Phương thức không hỗ trợ.', 405);
    }
    if (!$user) {
        jl_error('Vui lòng đăng nhập để thực hiện thao tác này.', 401);
    }

    $input = jl_require_json_post(1450000);
    if (!isset($input['action'], $input['payload']) || !is_string($input['action']) || !is_array($input['payload'])) {
        jl_error('Thiếu dữ liệu yêu cầu.', 400);
    }

    jl_json(jl_mutate($db, $user, $input['action'], $input['payload']));
} catch (Throwable $e) {
    error_log('JobLink state error: ' . $e->getMessage());
    jl_error('Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.', 500);
}
