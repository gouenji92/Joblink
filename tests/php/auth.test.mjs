// Kiểm thử luồng xác thực: php/api/auth.php + phiên cookie trong php/bootstrap.php.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, insertToken, phpMissingReason, register, startServer, uniqueEmail } from './harness.mjs';

const skip = phpMissingReason() ?? false;

describe('Đăng ký, đăng nhập, phiên', { skip }, () => {
  let srv;
  before(async () => { srv = await startServer(); });
  after(async () => { await srv?.stop(); });

  test('đăng ký thành công tạo phiên, vai trò mặc định là candidate', async () => {
    const c = await register(srv, { role: undefined });
    assert.ok(c.session.length >= 64, 'phải có cookie phiên');
    assert.equal(c.user.role, 'candidate');
    assert.equal(c.user.isAdmin, false);
    assert.equal(c.user.emailVerified, false);
    const s = await c.state();
    assert.equal(s.json.authenticated, true);
  });

  test('không tự đăng ký được vai trò admin', async () => {
    const c = await register(srv, { role: 'admin' });
    assert.equal(c.user.role, 'candidate');
    assert.equal(c.user.permissions.admin, false);
  });

  test('từ chối mật khẩu yếu, nhập lại sai và email trùng', async () => {
    srv.db.exec("DELETE FROM auth_attempts WHERE key LIKE 'reg:%'");
    const c = srv.client();
    const email = uniqueEmail('dup');
    let r = await c.auth('register', { name: 'A B', email, password: 'abcdefgh', passwordConfirm: 'abcdefgh' });
    assert.equal(r.status, 400, 'mật khẩu không có số');
    r = await c.auth('register', { name: 'A B', email, password: PASSWORD, passwordConfirm: PASSWORD + 'x' });
    assert.equal(r.status, 400, 'nhập lại không khớp');
    await register(srv, { email });
    srv.db.exec("DELETE FROM auth_attempts WHERE key LIKE 'reg:%'");
    r = await srv.client().auth('register', { name: 'A B', email: email.toUpperCase(), password: PASSWORD, passwordConfirm: PASSWORD });
    assert.equal(r.status, 409, 'email trùng (không phân biệt hoa thường)');
  });

  test('đăng nhập sai trả 401, đúng thì tạo phiên mới', async () => {
    const { email } = await register(srv);
    const c = srv.client();
    let r = await c.auth('login', { email, password: 'SaiMatKhau1' });
    assert.equal(r.status, 401);
    assert.equal(c.session, '');
    r = await c.auth('login', { email: `  ${email.toUpperCase()} `, password: PASSWORD });
    assert.equal(r.status, 200);
    assert.ok(c.session);
    const me = (await c.request('/api/auth.php')).json.user;
    assert.equal(me.email, email);
    assert.equal(me.password_hash, undefined, 'không lộ hash mật khẩu');
  });

  test('khoá tạm sau 5 lần đăng nhập sai, kể cả khi nhập đúng', async () => {
    const { email } = await register(srv);
    const c = srv.client();
    for (let i = 0; i < 5; i++) {
      assert.equal((await c.auth('login', { email, password: 'SaiMatKhau1' })).status, 401);
    }
    const r = await c.auth('login', { email, password: PASSWORD });
    assert.equal(r.status, 429);
    assert.equal(c.session, '');
  });

  test('đăng xuất huỷ phiên phía máy chủ (cookie cũ không dùng lại được)', async () => {
    const c = await register(srv);
    const oldToken = c.session;
    assert.equal((await c.auth('logout')).status, 200);
    const replay = srv.client();
    replay.cookies.set('joblink_session', oldToken);
    const s = await replay.state();
    assert.equal(s.json.authenticated, false);
    assert.equal((await replay.act('post', { title: 'x', body: 'y' })).status, 401);
  });

  test('logoutAll huỷ mọi phiên của tài khoản', async () => {
    const a = await register(srv);
    const b = srv.client();
    await b.auth('login', { email: a.email, password: PASSWORD });
    assert.equal((await a.auth('logoutAll')).status, 200);
    assert.equal((await b.state()).json.authenticated, false);
  });

  test('cookie phiên giả hoặc quá ngắn bị bỏ qua', async () => {
    const c = srv.client();
    c.cookies.set('joblink_session', 'a'.repeat(64));
    assert.equal((await c.state()).json.authenticated, false);
    c.cookies.set('joblink_session', 'short');
    assert.equal((await c.state()).json.authenticated, false);
  });

  test('phiên hết hạn không còn hiệu lực', async () => {
    const c = await register(srv);
    srv.db.prepare('UPDATE sessions SET expires = ? WHERE user_id = ?').run(Math.floor(Date.now() / 1000) - 1, c.user.id);
    assert.equal((await c.state()).json.authenticated, false);
  });
});

describe('Chống CSRF ở biên POST', { skip }, () => {
  let srv;
  before(async () => { srv = await startServer(); });
  after(async () => { await srv?.stop(); });

  test('Origin khác miền bị chặn 403', async () => {
    const c = await register(srv);
    const r = await c.request('/api/state.php', {
      method: 'POST',
      body: { action: 'post', payload: { title: 'Chủ đề', body: 'Nội dung' } },
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(r.status, 403);
    const login = await srv.client().request('/api/auth.php', {
      method: 'POST', body: { action: 'login', email: c.email, password: PASSWORD }, headers: { Origin: 'https://evil.example' },
    });
    assert.equal(login.status, 403);
  });

  test('Content-Type không phải JSON (form submit) bị chặn 403', async () => {
    const c = await register(srv);
    const r = await c.request('/api/state.php', {
      method: 'POST',
      body: JSON.stringify({ action: 'post', payload: { title: 'a', body: 'b' } }),
      headers: { 'Content-Type': 'text/plain' },
    });
    assert.equal(r.status, 403);
  });

  test('Origin cùng miền được chấp nhận', async () => {
    const c = await register(srv);
    const r = await c.request('/api/state.php', {
      method: 'POST',
      body: { action: 'post', payload: { title: 'Chủ đề', body: 'Nội dung' } },
      headers: { Origin: srv.base },
    });
    assert.equal(r.status, 200);
  });
});

describe('Token một lần: xác thực email, đặt lại & đổi mật khẩu', { skip }, () => {
  let srv;
  before(async () => { srv = await startServer(); });
  after(async () => { await srv?.stop(); });

  test('link xác thực email dùng được đúng một lần', async () => {
    const c = await register(srv);
    const token = insertToken(srv, c.user.id, 'verify');
    let r = await srv.client().request(`/api/auth.php?verify=${token}`);
    assert.equal(r.status, 302);
    assert.match(r.headers.get('location'), /auth_notice=/);
    assert.equal((await c.state()).json.user.emailVerified, true);
    r = await srv.client().request(`/api/auth.php?verify=${token}`);
    assert.match(r.headers.get('location'), /auth_error=/);
  });

  test('token đặt lại mật khẩu không dùng được cho xác thực email', async () => {
    const c = await register(srv);
    const token = insertToken(srv, c.user.id, 'reset');
    const r = await srv.client().request(`/api/auth.php?verify=${token}`);
    assert.match(r.headers.get('location'), /auth_error=/);
  });

  test('forgotPassword không tiết lộ email có tồn tại hay không', async () => {
    const { email } = await register(srv);
    srv.db.exec("DELETE FROM auth_attempts WHERE key LIKE 'forgot:%'");
    const known = await srv.client().auth('forgotPassword', { email });
    const unknown = await srv.client().auth('forgotPassword', { email: uniqueEmail('ghost') });
    assert.equal(known.status, 200);
    assert.equal(unknown.status, 200);
    assert.equal(known.json.message, unknown.json.message);
  });

  test('resetPassword: đổi mật khẩu, huỷ mọi phiên cũ, token chỉ dùng một lần', async () => {
    const c = await register(srv);
    const token = insertToken(srv, c.user.id, 'reset');
    const next = 'MatKhauMoi456';
    let r = await srv.client().auth('resetPassword', { token, password: next, passwordConfirm: next });
    assert.equal(r.status, 200);
    assert.equal((await c.state()).json.authenticated, false, 'phiên cũ phải bị huỷ');
    r = await srv.client().auth('resetPassword', { token, password: next, passwordConfirm: next });
    assert.equal(r.status, 400, 'token đã dùng');
    assert.equal((await srv.client().auth('login', { email: c.email, password: PASSWORD })).status, 401);
    assert.equal((await srv.client().auth('login', { email: c.email, password: next })).status, 200);
  });

  test('resetPassword từ chối token hết hạn hoặc sai định dạng', async () => {
    const c = await register(srv);
    const expired = insertToken(srv, c.user.id, 'reset', -10);
    let r = await srv.client().auth('resetPassword', { token: expired, password: 'MatKhauMoi456', passwordConfirm: 'MatKhauMoi456' });
    assert.equal(r.status, 400);
    r = await srv.client().auth('resetPassword', { token: 'zz', password: 'MatKhauMoi456', passwordConfirm: 'MatKhauMoi456' });
    assert.equal(r.status, 400);
  });

  test('changePassword: sai mật khẩu hiện tại bị từ chối; đúng thì giữ phiên hiện tại, huỷ phiên khác', async () => {
    const a = await register(srv);
    const other = srv.client();
    await other.auth('login', { email: a.email, password: PASSWORD });
    const next = 'MatKhauMoi789';
    let r = await a.auth('changePassword', { currentPassword: 'SaiMatKhau1', newPassword: next, confirmPassword: next });
    assert.equal(r.status, 401);
    r = await a.auth('changePassword', { currentPassword: PASSWORD, newPassword: next, confirmPassword: next });
    assert.equal(r.status, 200);
    assert.equal((await a.state()).json.authenticated, true);
    assert.equal((await other.state()).json.authenticated, false);
  });

  test('changePassword yêu cầu đăng nhập', async () => {
    const r = await srv.client().auth('changePassword', { currentPassword: PASSWORD, newPassword: 'MatKhauMoi789', confirmPassword: 'MatKhauMoi789' });
    assert.equal(r.status, 401);
  });
});
