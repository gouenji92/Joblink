// Kiểm thử chào giá, chọn báo giá và các bước giao việc (bid, step, invite trong jl_mutate).
// Quy ước stage: 0 = đã chào giá → 1 = chủ tin chọn → 2 = ứng viên nhận → 3, 4 = chủ tin xác nhận các bước sau.
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { jobPayload, phpMissingReason, register, startServer, workerPayload } from './harness.mjs';

const skip = phpMissingReason() ?? false;

describe('Chào giá và chọn báo giá', { skip }, () => {
  let srv;
  let owner;
  let a;
  let b;
  let jobId;
  const bid = { price: 1800000, days: 7, proposal: 'Hoàn thành trong 7 ngày, 2 lần chỉnh sửa' };
  const dealOf = (who) => srv.db.prepare('SELECT id, stage FROM deals WHERE job_id = ? AND owner = ?').get(jobId, who.user.id);
  const step = (who, deal, stage) => who.act('step', { id: deal.id, stage });

  before(async () => { srv = await startServer(); });
  after(async () => { await srv?.stop(); });
  beforeEach(async () => {
    owner = await register(srv, { role: 'employer' });
    assert.equal((await owner.act('job', jobPayload())).status, 200);
    jobId = srv.db.prepare('SELECT id FROM jobs WHERE owner = ? ORDER BY rowid DESC').get(owner.user.id).id;
    a = await register(srv, { role: 'candidate' });
    b = await register(srv, { role: 'candidate' });
    assert.equal((await a.act('worker', workerPayload('Ngô Văn An'))).status, 200);
    assert.equal((await b.act('worker', workerPayload('Vũ Thị Bích', { phone: '0901112233', email: 'bich@joblink.test' }))).status, 200);
  });

  test('chào giá cần hồ sơ nhận việc', async () => {
    const c = await register(srv, { role: 'candidate' });
    assert.equal((await c.act('bid', { job: jobId, ...bid })).status, 400);
  });

  test('không chào giá trùng hoặc dữ liệu sai', async () => {
    assert.equal((await a.act('bid', { job: jobId, ...bid })).status, 200);
    assert.equal((await a.act('bid', { job: jobId, ...bid })).status, 400, 'chào giá lần 2');
    assert.equal((await b.act('bid', { job: jobId, ...bid, price: 0 })).status, 400);
    assert.equal((await b.act('bid', { job: jobId, ...bid, days: 4000 })).status, 400);
    assert.equal((await b.act('bid', { job: jobId, ...bid, price: '100' })).status, 400, 'giá phải là số');
  });

  test('không tự chào giá vào tin của chính mình', async () => {
    const both = await register(srv, { role: 'both' });
    await both.act('job', jobPayload());
    await both.act('worker', workerPayload('Lý Văn Kép'));
    const own = srv.db.prepare('SELECT id FROM jobs WHERE owner = ?').get(both.user.id).id;
    assert.equal((await both.act('bid', { job: own, ...bid })).status, 400);
  });

  test('trước khi được chọn, chủ tin không thấy SĐT/email của người chào giá', async () => {
    await b.act('bid', { job: jobId, ...bid });
    const s = await owner.state();
    assert.equal(s.json.incoming.length, 1);
    assert.doesNotMatch(s.text, /0901112233|bich@joblink\.test/);
  });

  test('chỉ chủ tin chọn được báo giá; ứng viên và người ngoài bị từ chối', async () => {
    await a.act('bid', { job: jobId, ...bid });
    const deal = dealOf(a);
    assert.equal((await step(a, deal, 0)).status, 409, 'ứng viên tự chọn mình');
    const stranger = await register(srv, { role: 'employer' });
    assert.equal((await step(stranger, deal, 0)).status, 409, 'nhà tuyển dụng khác');
    assert.equal(dealOf(a).stage, 0);
    assert.equal((await step(owner, deal, 0)).status, 200);
    assert.equal(dealOf(a).stage, 1);
  });

  test('chỉ chọn được một báo giá; tin đã chốt không nhận thêm chào giá', async () => {
    await a.act('bid', { job: jobId, ...bid });
    await b.act('bid', { job: jobId, ...bid });
    assert.equal((await step(owner, dealOf(a), 0)).status, 200);
    assert.equal((await step(owner, dealOf(b), 0)).status, 409, 'chọn báo giá thứ hai');
    assert.equal(dealOf(b).stage, 0);
    const c = await register(srv, { role: 'candidate' });
    await c.act('worker', workerPayload('Mai Văn Muộn'));
    assert.equal((await c.act('bid', { job: jobId, ...bid })).status, 400, 'chào giá sau khi đã chốt');
  });

  test('sau khi chọn, hai bên mới thấy liên hệ của nhau', async () => {
    await b.act('bid', { job: jobId, ...bid });
    await step(owner, dealOf(b), 0);
    const ownerState = await owner.state();
    assert.match(ownerState.text, /0901112233/);
    const workerState = await b.state();
    assert.equal(workerState.json.contacts.length, 1);
    assert.equal(a.user.id !== b.user.id, true);
    const outsider = await a.state();
    assert.doesNotMatch(outsider.text, /0901112233/, 'người chào giá khác không thấy');
  });

  test('bước nhận việc (1→2) chỉ ứng viên được chọn làm; các bước sau chỉ chủ tin', async () => {
    await a.act('bid', { job: jobId, ...bid });
    const deal = dealOf(a);
    await step(owner, deal, 0);
    assert.equal((await step(owner, deal, 1)).status, 409, 'chủ tin nhận thay ứng viên');
    assert.equal((await step(b, deal, 1)).status, 409, 'ứng viên khác');
    assert.equal((await step(a, deal, 1)).status, 200);
    assert.equal((await step(a, deal, 2)).status, 409, 'ứng viên tự xác nhận bước 3');
    assert.equal((await step(owner, deal, 2)).status, 200);
    assert.equal((await step(owner, deal, 3)).status, 200);
    assert.equal(dealOf(a).stage, 4);
    assert.equal((await step(owner, deal, 4)).status, 400, 'không có bước sau 4');
  });

  test('gửi lại stage cũ (double click / tab cũ) bị từ chối, không nhảy 2 bước', async () => {
    await a.act('bid', { job: jobId, ...bid });
    const deal = dealOf(a);
    assert.equal((await step(owner, deal, 0)).status, 200);
    assert.equal((await step(owner, deal, 0)).status, 409);
    assert.equal(dealOf(a).stage, 1);
  });

  test('stage và id sai kiểu bị từ chối 400', async () => {
    await a.act('bid', { job: jobId, ...bid });
    const deal = dealOf(a);
    assert.equal((await owner.act('step', { id: deal.id, stage: '0' })).status, 400);
    assert.equal((await owner.act('step', { id: deal.id, stage: -1 })).status, 400);
    assert.equal((await owner.act('step', { id: 123, stage: 0 })).status, 400);
  });

  test('apply cho tin tự do bị chuyển sang luồng chào giá', async () => {
    assert.equal((await a.act('apply', { jobId })).status, 400);
  });
});

describe('Mời ứng viên vào tin', { skip }, () => {
  let srv;
  before(async () => { srv = await startServer(); });
  after(async () => { await srv?.stop(); });

  test('chủ tin mời được một lần; người khác không mời vào tin không phải của mình', async () => {
    const owner = await register(srv, { role: 'employer' });
    await owner.act('job', jobPayload());
    const jobId = srv.db.prepare('SELECT id FROM jobs WHERE owner = ?').get(owner.user.id).id;
    const w = await register(srv, { role: 'candidate' });
    await w.act('worker', workerPayload('Trịnh Văn Mời'));
    const workerId = srv.db.prepare("SELECT id FROM free_cards WHERE owner = ? AND role = 'worker'").get(w.user.id).id;

    const other = await register(srv, { role: 'employer' });
    assert.equal((await other.act('invite', { job: jobId, worker: workerId })).status, 400);
    assert.equal((await owner.act('invite', { job: jobId, worker: workerId })).status, 200);
    assert.equal((await owner.act('invite', { job: jobId, worker: workerId })).status, 400, 'mời trùng');
    const s = await w.state();
    assert.equal(s.json.invites.length, 1);
  });
});
