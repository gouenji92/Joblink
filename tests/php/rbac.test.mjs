// Kiểm thử phân quyền 4 vai trò (candidate, employer, both, admin) qua jl_mutate, api/admin.php, api/dossier.php.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN_EMAIL, PASSWORD, jobPayload, phpMissingReason, register, startServer, workerPayload } from './harness.mjs';

const skip = phpMissingReason() ?? false;

describe('Phân quyền theo vai trò trong /api/state.php', { skip }, () => {
  let srv;
  before(async () => { srv = await startServer(); });
  after(async () => { await srv?.stop(); });

  test('khách chưa đăng nhập không ghi được dữ liệu (401)', async () => {
    const r = await srv.client().act('post', { title: 'Chủ đề', body: 'Nội dung' });
    assert.equal(r.status, 401);
  });

  test('candidate không đăng việc hay tạo doanh nghiệp được (403)', async () => {
    const c = await register(srv, { role: 'candidate' });
    assert.deepEqual(c.user.permissions, { candidate: true, employer: false, admin: false });
    for (const [action, payload] of [['job', jobPayload()], ['business', { name: 'Công ty A' }], ['plan', { name: 'Cơ bản' }], ['invite', { worker: 'x', job: 'y' }]]) {
      const r = await c.act(action, payload);
      assert.equal(r.status, 403, `candidate gọi ${action}`);
    }
  });

  test('employer không làm thao tác của ứng viên được (403)', async () => {
    const e = await register(srv, { role: 'employer' });
    assert.deepEqual(e.user.permissions, { candidate: false, employer: true, admin: false });
    for (const [action, payload] of [['deposit', { duration: 48 }], ['worker', workerPayload('Phạm Văn Một')], ['bid', { job: 'x', price: 1, days: 1, proposal: 'p' }], ['apply', { jobId: 'x' }], ['candidatePost', { title: 't', contact: 'c' }]]) {
      const r = await e.act(action, payload);
      assert.equal(r.status, 403, `employer gọi ${action}`);
    }
  });

  test('employer đăng việc được; both làm được cả hai phía', async () => {
    const e = await register(srv, { role: 'employer' });
    assert.equal((await e.act('job', jobPayload())).status, 200);
    const b = await register(srv, { role: 'both' });
    assert.equal((await b.act('job', jobPayload())).status, 200);
    assert.equal((await b.act('deposit', { duration: 48 })).status, 200);
  });

  test('người dùng thường không gọi được adminPlan / adminUser (403)', async () => {
    const b = await register(srv, { role: 'both' });
    assert.equal((await b.act('business', { name: 'Công ty B' })).status, 200);
    let r = await b.act('adminPlan', { company: b.user.id, plan: 'Chuyên nghiệp' });
    assert.equal(r.status, 403);
    r = await b.act('adminUser', { userId: b.user.id, role: 'admin', status: 'active' });
    assert.equal(r.status, 403);
    const row = srv.db.prepare('SELECT role FROM users WHERE id = ?').get(b.user.id);
    assert.equal(row.role, 'both');
  });

  test('updateProfile không cho tự nâng lên admin, nhưng đổi được giữa các vai trò thường', async () => {
    const c = await register(srv, { role: 'candidate' });
    const base = { name: 'Nguyễn Văn Test' };
    let r = await c.auth('updateProfile', { ...base, role: 'admin' });
    assert.equal(r.status, 400);
    r = await c.auth('updateProfile', { ...base, role: 'employer' });
    assert.equal(r.status, 200);
    assert.equal((await c.act('job', jobPayload())).status, 200, 'đổi sang employer thì đăng việc được');
    assert.equal((await c.act('deposit', { duration: 48 })).status, 403);
  });

  test('vai trò lạ trong CSDL được coi là both, không phải admin', async () => {
    const c = await register(srv);
    srv.db.prepare("UPDATE users SET role = 'superuser' WHERE id = ?").run(c.user.id);
    const me = (await c.request('/api/auth.php')).json.user;
    assert.equal(me.role, 'both');
    assert.equal(me.isAdmin, false);
  });

  test('khách xem danh sách hồ sơ nhận việc không thấy SĐT/email riêng tư', async () => {
    const w = await register(srv, { role: 'candidate' });
    assert.equal((await w.act('worker', workerPayload('Hoàng Thị Riêng', { phone: '0987654321', email: 'rieng@joblink.test' }))).status, 200);
    const anon = await srv.client().state();
    assert.equal(anon.status, 200);
    assert.ok(anon.json.workers.length > 0);
    assert.doesNotMatch(anon.text, /0987654321|rieng@joblink\.test|Hoàng Thị/);
  });
});

describe('Quản trị BPE', { skip }, () => {
  let srv;
  let admin;
  before(async () => {
    srv = await startServer();
    admin = await register(srv, { email: ADMIN_EMAIL });
  });
  after(async () => { await srv?.stop(); });

  test('email BPE_ADMIN_EMAIL được nhận là admin', () => {
    assert.equal(admin.user.isAdmin, true);
    assert.equal(admin.user.role, 'admin');
    assert.deepEqual(admin.user.permissions, { candidate: true, employer: true, admin: true });
  });

  test('/api/admin.php: khách 401, người dùng thường 403, admin 200', async () => {
    assert.equal((await srv.client().request('/api/admin.php')).status, 401);
    const u = await register(srv, { role: 'both' });
    assert.equal((await u.request('/api/admin.php')).status, 403);
    const r = await admin.request('/api/admin.php');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json.users));
    assert.ok(r.json.users.every((x) => !('password_hash' in x)), 'không trả hash mật khẩu');
  });

  test('POST /api/admin.php (ghi nhật ký vận hành) chỉ dành cho admin', async () => {
    const body = { item: 'Gọi lại khách', title: 'CSKH', kind: 'CSKH', staff: '', due: '', note: '', status: 'Mới', amount: 0 };
    const u = await register(srv, { role: 'employer' });
    assert.equal((await u.request('/api/admin.php', { method: 'POST', body })).status, 403);
    assert.equal((await admin.request('/api/admin.php', { method: 'POST', body })).status, 200);
  });

  test('admin khoá tài khoản: phiên bị huỷ và không đăng nhập lại được', async () => {
    const u = await register(srv, { role: 'candidate' });
    const r = await admin.act('adminUser', { userId: u.user.id, role: 'candidate', status: 'locked' });
    assert.equal(r.status, 200);
    assert.equal((await u.state()).json.authenticated, false);
    const login = await srv.client().auth('login', { email: u.email, password: PASSWORD });
    assert.equal(login.status, 403);
  });

  test('phiên còn sống của tài khoản bị khoá trực tiếp trong CSDL cũng bị từ chối', async () => {
    const u = await register(srv, { role: 'candidate' });
    srv.db.prepare("UPDATE users SET status = 'locked' WHERE id = ?").run(u.user.id);
    assert.equal((await u.state()).json.authenticated, false);
    assert.equal((await u.act('deposit', { duration: 48 })).status, 401);
  });

  test('admin cấp quyền admin cho tài khoản khác, tài khoản đó vào được trang quản trị', async () => {
    const u = await register(srv, { role: 'employer' });
    assert.equal((await admin.act('adminUser', { userId: u.user.id, role: 'admin', status: 'active' })).status, 200);
    assert.equal((await u.request('/api/admin.php')).status, 200);
  });

  test('admin không tự khoá hoặc tự hạ quyền mình', async () => {
    let r = await admin.act('adminUser', { userId: admin.user.id, role: 'admin', status: 'locked' });
    assert.equal(r.status, 400);
    r = await admin.act('adminUser', { userId: admin.user.id, role: 'candidate', status: 'active' });
    assert.equal(r.status, 400);
  });

  test('adminUser từ chối vai trò/trạng thái ngoài whitelist và tài khoản không tồn tại', async () => {
    const u = await register(srv);
    assert.equal((await admin.act('adminUser', { userId: u.user.id, role: 'root', status: 'active' })).status, 400);
    assert.equal((await admin.act('adminUser', { userId: u.user.id, role: 'candidate', status: 'deleted' })).status, 400);
    assert.equal((await admin.act('adminUser', { userId: 'khong-ton-tai', role: 'candidate', status: 'active' })).status, 404);
  });

  test('admin đổi gói doanh nghiệp và ghi admin_events', async () => {
    const e = await register(srv, { role: 'employer' });
    await e.act('business', { name: 'Công ty Gói' });
    assert.equal((await admin.act('adminPlan', { company: e.user.id, plan: 'Cơ bản' })).status, 200);
    const biz = srv.db.prepare('SELECT plan FROM businesses WHERE owner = ?').get(e.user.id);
    assert.equal(biz.plan, 'Cơ bản');
    const ev = srv.db.prepare('SELECT next_plan FROM admin_events WHERE company = ?').get('Công ty Gói');
    assert.equal(ev.next_plan, 'Cơ bản');
    assert.equal((await admin.act('adminPlan', { company: e.user.id, plan: 'Vàng' })).status, 400);
  });
});

describe('Hồ sơ ứng tuyển (api/dossier.php) chỉ chủ tin xem được', { skip }, () => {
  let srv;
  before(async () => { srv = await startServer(); });
  after(async () => { await srv?.stop(); });

  test('chủ tin xem được, nhà tuyển dụng khác nhận 404, khách nhận 401', async () => {
    const owner = await register(srv, { role: 'employer' });
    await owner.act('job', jobPayload());
    const jobId = srv.db.prepare('SELECT id FROM jobs WHERE owner = ?').get(owner.user.id).id;
    const w = await register(srv, { role: 'candidate' });
    await w.act('worker', workerPayload('Đỗ Văn Ứng'));
    assert.equal((await w.act('bid', { job: jobId, price: 1800000, days: 7, proposal: 'Làm trong 7 ngày' })).status, 200);
    const dealId = srv.db.prepare('SELECT id FROM deals WHERE job_id = ?').get(jobId).id;
    srv.db.prepare('UPDATE deals SET dossier = ? WHERE id = ?').run(JSON.stringify({ cv: { name: 'Đỗ Văn Ứng' } }), dealId);

    const path = `/api/dossier.php?application=${encodeURIComponent(dealId)}`;
    const mine = await owner.request(path);
    assert.equal(mine.status, 200);
    assert.equal(mine.json.cv.name, 'Đỗ Văn Ứng');
    const other = await register(srv, { role: 'employer' });
    assert.equal((await other.request(path)).status, 404);
    assert.equal((await w.request(path)).status, 404, 'ứng viên không xem qua mã hồ sơ của tin người khác');
    assert.equal((await srv.client().request(path)).status, 401);
  });
});
