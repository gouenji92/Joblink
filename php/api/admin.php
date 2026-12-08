<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/bootstrap.php';

try {
    $db = jl_db();
    $user = jl_current_user($db);
    if (!$user) {
        jl_error('Vui lòng đăng nhập để truy cập trang quản trị.', 401);
    }
    if (!$user['isAdmin']) {
        jl_error('Chỉ quản trị BPE có quyền truy cập.', 403);
    }

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'POST') {
        $input = jl_require_json_post(5000);
        $item = $input['item'] ?? null;
        $title = $input['title'] ?? null;
        $kind = $input['kind'] ?? null;
        $staff = $input['staff'] ?? null;
        $due = $input['due'] ?? null;
        $note = $input['note'] ?? null;
        $status = $input['status'] ?? null;
        $amount = jl_int($input['amount'] ?? null);

        $validKinds = ['CSKH', 'Kinh doanh', 'Marketing', 'Nhân sự', 'Tài chính', 'Tuyển dụng', 'Hệ thống'];
        $validStatuses = ['Mới', 'Đang xử lý', 'Đã xong'];
        if (!jl_valid($title, 250)
            || !jl_valid($item, 400)
            || !in_array($kind, $validKinds, true)
            || !in_array($status, $validStatuses, true)
            || !is_string($staff) || mb_strlen($staff, 'UTF-8') > 1200
            || !is_string($note) || mb_strlen($note, 'UTF-8') > 1200
            || !is_string($due) || mb_strlen($due, 'UTF-8') > 1200
            || $amount === null || $amount < 0
            || ($due !== '' && !preg_match('/^\d{4}-\d\d-\d\d$/', $due))) {
            jl_error('Kiểm tra lại nội dung công việc.');
        }

        $body = json_encode([
            'title' => $title,
            'kind' => $kind,
            'staff' => $staff,
            'due' => $due,
            'note' => $note,
            'status' => $status,
            'amount' => $amount,
        ], JSON_UNESCAPED_UNICODE);
        $db->prepare('INSERT INTO ops_log(item, body, stamp) VALUES(?, ?, ?)')
            ->execute([$item, $body, jl_now_ms()]);
        jl_json(['ok' => true]);
    }

    if ($method !== 'GET') {
        jl_error('Phương thức chưa hợp lệ.', 405);
    }

    $q = function (string $sql) use ($db): array {
        return $db->query($sql)->fetchAll();
    };

    $companies = $q('SELECT owner, name, plan FROM businesses ORDER BY name');
    $events = array_map(function ($e) {
        $e['created'] = (int)$e['created'];
        return $e;
    }, $q('SELECT company, previous_plan, next_plan, created FROM admin_events ORDER BY rowid DESC LIMIT 50'));
    $people = array_map(function ($p) {
        $p['interviewed'] = (int)$p['interviewed'];
        return $p;
    }, $q("SELECT u.owner, coalesce(json_extract(d.data,'$.cv.name'), json_extract(fw.private,'$.person')) AS name, coalesce(json_extract(d.data,'$.cv.skills'), json_extract(fw.display,'$.skills')) AS skills, coalesce(c.contact, json_extract(d.data,'$.cv.contact'), json_extract(fw.private,'$.phone')) AS contact, coalesce(c.title, json_extract(fw.display,'$.title')) AS title, p.owner IS NOT NULL AS interviewed FROM (SELECT owner FROM profiles UNION SELECT owner FROM dossiers UNION SELECT owner FROM candidate_posts UNION SELECT owner FROM free_cards WHERE role='worker') u LEFT JOIN free_cards fw ON fw.owner=u.owner AND fw.role='worker' LEFT JOIN profiles p USING(owner) LEFT JOIN dossiers d USING(owner) LEFT JOIN candidate_posts c USING(owner)"));
    $jobs = array_map(function ($j) {
        $j['total'] = (int)$j['total'];
        return $j;
    }, $q("SELECT j.id, j.title, j.place, j.trade, coalesce(json_extract(fc.private, '$.company'), json_extract(fc.private, '$.person'), b.name) AS name, json_extract(fc.private, '$.phone') AS phone, json_extract(fc.private, '$.email') AS email, count(d.id) AS total FROM jobs j LEFT JOIN free_cards fc ON fc.id=j.id LEFT JOIN businesses b ON b.owner=j.owner LEFT JOIN deals d ON d.job_id=j.id GROUP BY j.id ORDER BY j.rowid DESC"));
    $deals = array_map(function ($a) {
        $a['stage'] = (int)$a['stage'];
        return $a;
    }, $q("SELECT a.id, a.title, a.stage, b.name AS company, json_extract(d.data,'$.cv.name') AS person FROM deals a LEFT JOIN jobs j ON j.id=a.job_id LEFT JOIN businesses b ON b.owner=j.owner LEFT JOIN dossiers d ON d.owner=a.owner ORDER BY a.rowid DESC"));
    $logs = array_map(function ($x) {
        $b = json_decode((string)$x['body'], true) ?: [];
        return array_merge($b, ['item' => $x['item'], 'stamp' => (int)$x['stamp']]);
    }, $q('SELECT item, body, stamp FROM ops_log ORDER BY seq DESC'));
    $users = array_map(function ($u) {
        $u['email_verified'] = (int)$u['email_verified'];
        $u['created'] = (int)$u['created'];
        return $u;
    }, $q('SELECT id, name, email, role, status, email_verified, headline, location, created FROM users ORDER BY created DESC LIMIT 200'));

    $cfg = jl_config();
    jl_json([
        'plans' => JL_PLANS,
        'ai' => $cfg['OPENAI_API_KEY'] !== '',
        'companies' => $companies,
        'events' => $events,
        'people' => $people,
        'jobs' => $jobs,
        'deals' => $deals,
        'logs' => $logs,
        'users' => $users,
    ]);
} catch (Throwable $e) {
    error_log('JobLink admin API error: ' . $e->getMessage());
    jl_error('Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.', 500);
}
