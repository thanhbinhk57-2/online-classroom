/* Kiểm thử API (node:test + supertest) trên CSDL riêng: online-classroom-test.
 * Chạy: npm test   (cần MongoDB LOCAL đang chạy; đổi MONGO_URI_TEST nếu không dùng cổng mặc định)
 * Test XÓA SẠCH database của nó (dropDatabase) trước và sau khi chạy, nên:
 *  - không đọc server/.env và không bao giờ dùng MONGO_URI chính (Atlas dùng chung của nhóm);
 *  - chỉ chạy với MongoDB local và database có chữ "test" trong tên.
 */
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.ORG_EMAIL_DOMAINS = 'test.vn'; // tài khoản @test.vn là thành viên trường, còn lại là khách
const MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/online-classroom-test';

// Chốt chặn trước mọi kết nối / dropDatabase
{
  const { describeMongoUri } = require('../src/utils/mongoUri');
  const target = describeMongoUri(MONGO_URI);
  const stop = (why) => {
    console.error(`DỪNG TEST: ${why}`);
    console.error(`  URI test: ${target.safe} (${target.label})`);
    console.error('  Test xóa sạch database nên chỉ chạy với MongoDB local, ví dụ MONGO_URI_TEST=mongodb://127.0.0.1:27017/online-classroom-test');
    process.exit(1);
  };
  if (!target.local) stop('MONGO_URI_TEST không trỏ tới MongoDB local (localhost / 127.0.0.1).');
  if (process.env.MONGO_URI && process.env.MONGO_URI.trim() === MONGO_URI.trim()) stop('MONGO_URI_TEST trùng với MONGO_URI chính.');
  if (!/test/i.test(target.dbName)) stop(`tên database "${target.dbName || '(trống)'}" không có chữ "test", có thể là dữ liệu thật.`);
}

const app = require('../src/app');
const User = require('../src/models/User');
const Course = require('../src/models/Course');

const { UPLOAD_DIR } = require('../src/config/paths');

const api = request(app);
const auth = (token) => ({ Authorization: `Bearer ${token}` });

let teacher; let student; let student2;
let course;
let filesBefore;

async function login(email, password) {
  const res = await api.post('/api/auth/login').send({ email, password });
  assert.equal(res.status, 200, res.body.message);
  return res.body.token;
}

before(async () => {
  filesBefore = new Set(fs.readdirSync(UPLOAD_DIR));
  await mongoose.connect(MONGO_URI);
  await mongoose.connection.dropDatabase();
  await User.create([
    { name: 'GV Test', email: 'gv@test.vn', password: 'secret1', role: 'teacher' },
    { name: 'Nguyễn Văn An', email: 'an@test.vn', password: 'secret1', role: 'student' },
    { name: 'Trần Thị Bình', email: 'binh@test.vn', password: 'secret1', role: 'student' },
  ]);
  teacher = { token: await login('gv@test.vn', 'secret1') };
  student = { token: await login('an@test.vn', 'secret1') };
  student2 = { token: await login('binh@test.vn', 'secret1') };
  const res = await api.post('/api/courses').set(auth(teacher.token)).send({ title: 'Lập trình Web nâng cao', isOpen: false });
  assert.equal(res.status, 201);
  course = res.body;
});

after(async () => {
  // Dọn file do test tải lên, giữ nguyên file có sẵn
  fs.readdirSync(UPLOAD_DIR).filter((f) => !filesBefore.has(f)).forEach((f) => fs.rmSync(path.join(UPLOAD_DIR, f), { force: true }));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Mã lớp', () => {
  test('giảng viên thấy mã lớp, sinh viên thì không', async () => {
    assert.match(course.code, /^[A-Z2-9]{6}$/);
    const list = await api.get('/api/courses').set(auth(student.token));
    assert.ok(list.body.every((c) => c.code === undefined));
  });

  test('sinh viên tham gia lớp đã đóng ghi danh bằng mã (không phân biệt hoa thường)', async () => {
    const res = await api.post('/api/courses/join').set(auth(student.token)).send({ code: course.code.toLowerCase() });
    assert.equal(res.status, 201);
    assert.equal(String(res.body.courseId), String(course._id));
    const again = await api.post('/api/courses/join').set(auth(student.token)).send({ code: course.code });
    assert.equal(again.body.alreadyEnrolled, true);
    await api.post('/api/courses/join').set(auth(student2.token)).send({ code: course.code }).expect(201);
  });

  test('mã sai bị từ chối; đổi mã thì mã cũ hết hiệu lực', async () => {
    await api.post('/api/courses/join').set(auth(student.token)).send({ code: 'XXXXXX' }).expect(404);
    const reset = await api.post(`/api/courses/${course._id}/code`).set(auth(teacher.token)).expect(200);
    assert.notEqual(reset.body.code, course.code);
    await api.post('/api/courses/join').set(auth(student2.token)).send({ code: course.code }).expect(404);
    course.code = reset.body.code;
  });

  test('sinh viên không đổi được mã lớp', async () => {
    await api.post(`/api/courses/${course._id}/code`).set(auth(student.token)).expect(403);
  });
});

describe('Kênh', () => {
  let general; let qa;

  test('lớp luôn có kênh Chung', async () => {
    const res = await api.get(`/api/courses/${course._id}/channels`).set(auth(student.token)).expect(200);
    assert.equal(res.body.length, 1);
    [general] = res.body;
    assert.equal(general.isGeneral, true);
  });

  test('giảng viên tạo kênh; trùng tên (khác hoa thường) bị từ chối; sinh viên không tạo được', async () => {
    const res = await api.post(`/api/courses/${course._id}/channels`).set(auth(teacher.token)).send({ name: 'Hỏi đáp' }).expect(201);
    qa = res.body;
    await api.post(`/api/courses/${course._id}/channels`).set(auth(teacher.token)).send({ name: 'hỏi đáp' }).expect(409);
    await api.post(`/api/courses/${course._id}/channels`).set(auth(student.token)).send({ name: 'Khác' }).expect(403);
  });

  test('bài đăng thuộc đúng kênh', async () => {
    await api.post(`/api/courses/${course._id}/posts`).set(auth(student.token))
      .field('content', 'Câu hỏi về bài tập React').field('channel', qa._id).expect(201);
    await api.post(`/api/courses/${course._id}/posts`).set(auth(student.token))
      .field('content', 'Xin chào cả lớp').expect(201);
    const inQa = await api.get(`/api/courses/${course._id}/posts`).query({ channel: qa._id }).set(auth(student.token));
    assert.deepEqual(inQa.body.posts.map((p) => p.content), ['Câu hỏi về bài tập React']);
    const inGeneral = await api.get(`/api/courses/${course._id}/posts`).set(auth(student.token));
    assert.deepEqual(inGeneral.body.posts.map((p) => p.content), ['Xin chào cả lớp']);
  });

  test('không xóa được kênh Chung; xóa kênh thường thì xóa luôn bài đăng', async () => {
    await api.delete(`/api/channels/${general._id}`).set(auth(teacher.token)).expect(400);
    await api.delete(`/api/channels/${qa._id}`).set(auth(teacher.token)).expect(200);
    await api.get(`/api/courses/${course._id}/posts`).query({ channel: qa._id }).set(auth(student.token)).expect(404);
  });
});

describe('Chat nâng cao + gọi video', () => {
  let conv; let first; let me1;

  test('tạo chat, trả lời, nhắc tên, cảm xúc', async () => {
    const users = await User.find({ email: { $in: ['an@test.vn', 'binh@test.vn'] } }).sort({ email: 1 });
    me1 = users.find((u) => u.email === 'an@test.vn');
    const other = users.find((u) => u.email === 'binh@test.vn');
    const c = await api.post('/api/chat/conversations').set(auth(student.token)).send({ userIds: [String(other._id)] }).expect(201);
    conv = c.body;

    first = (await api.post(`/api/chat/conversations/${conv._id}/messages`).set(auth(student.token))
      .field('text', 'Mai họp nhóm nhé').expect(201)).body;
    const reply = await api.post(`/api/chat/conversations/${conv._id}/messages`).set(auth(student2.token))
      .field('text', '@Nguyễn Văn An ok bạn').field('replyTo', first._id).field('mentions', JSON.stringify([String(me1._id)]))
      .expect(201);
    assert.equal(reply.body.replyTo.text, 'Mai họp nhóm nhé');
    assert.equal(reply.body.mentions[0].name, 'Nguyễn Văn An');

    const r = await api.post(`/api/chat/messages/${first._id}/reactions`).set(auth(student2.token)).send({ type: 'like' }).expect(200);
    assert.equal(r.body.reactions.length, 1);
  });

  test('chỉ người gửi sửa / thu hồi được', async () => {
    await api.put(`/api/chat/messages/${first._id}`).set(auth(student2.token)).send({ text: 'hack' }).expect(403);
    const edited = await api.put(`/api/chat/messages/${first._id}`).set(auth(student.token)).send({ text: 'Mai 8h họp nhóm' }).expect(200);
    assert.equal(edited.body.text, 'Mai 8h họp nhóm');
    assert.ok(edited.body.editedAt);
    const recalled = await api.delete(`/api/chat/messages/${first._id}`).set(auth(student.token)).expect(200);
    assert.equal(recalled.body.text, '');
    assert.ok(recalled.body.deletedAt);
    await api.post(`/api/chat/messages/${first._id}/reactions`).set(auth(student2.token)).send({ type: 'like' }).expect(400);
  });

  test('bắt đầu cuộc gọi: có phòng Jitsi, bấm gọi lại ngay thì không đổ chuông lần nữa', async () => {
    const start = await api.post(`/api/chat/conversations/${conv._id}/call`).set(auth(student.token)).expect(201);
    assert.match(start.body.roomName, /^OC-call-/);
    assert.equal(start.body.title, 'Trần Thị Bình');
    const again = await api.post(`/api/chat/conversations/${conv._id}/call`).set(auth(student2.token)).expect(200);
    assert.equal(again.body.roomName, start.body.roomName);
    const join = await api.get(`/api/chat/conversations/${conv._id}/call`).set(auth(student2.token)).expect(200);
    assert.equal(join.body.title, 'Nguyễn Văn An');
    const msgs = await api.get(`/api/chat/conversations/${conv._id}/messages`).set(auth(student.token));
    assert.equal(msgs.body.messages.filter((m) => m.kind === 'call').length, 1);
    await api.get(`/api/chat/conversations/${conv._id}/call`).set(auth(teacher.token)).expect(404);
  });
});

describe('Tìm kiếm', () => {
  test('không dấu vẫn tìm ra nội dung có dấu', async () => {
    const res = await api.get('/api/search').query({ q: 'xin chao' }).set(auth(student.token)).expect(200);
    assert.equal(res.body.posts.length, 1);
    const c = await api.get('/api/search').query({ q: 'lap trinh web' }).set(auth(student.token));
    assert.equal(c.body.courses[0].title, 'Lập trình Web nâng cao');
  });

  test('tin nhắn đã thu hồi không xuất hiện; người ngoài không thấy tin nhắn', async () => {
    const mine = await api.get('/api/search').query({ q: 'ok bạn' }).set(auth(student.token));
    assert.equal(mine.body.messages.length, 1);
    const recalled = await api.get('/api/search').query({ q: 'hop nhom' }).set(auth(student.token));
    assert.equal(recalled.body.messages.length, 0);
    const outsider = await api.get('/api/search').query({ q: 'ok bạn' }).set(auth(teacher.token));
    assert.equal(outsider.body.messages.length, 0);
  });

  test('từ khóa quá ngắn bị từ chối', async () => {
    await api.get('/api/search').query({ q: 'a' }).set(auth(student.token)).expect(400);
  });
});

describe('Hồ sơ cá nhân', () => {
  test('đổi trạng thái và lời nhắn', async () => {
    const s = await api.put('/api/auth/me/status').set(auth(student.token)).send({ status: 'dnd' }).expect(200);
    assert.equal(s.body.user.status, 'dnd');
    await api.put('/api/auth/me/status').set(auth(student.token)).send({ status: 'ngu' }).expect(400);
    const p = await api.put('/api/auth/me').set(auth(student.token)).send({ statusMessage: 'Đang ôn thi' }).expect(200);
    assert.equal(p.body.user.statusMessage, 'Đang ôn thi');
  });

  test('đổi mật khẩu cần đúng mật khẩu cũ', async () => {
    await api.put('/api/auth/me/password').set(auth(student.token)).send({ currentPassword: 'sai', newPassword: 'newpass1' }).expect(400);
    const ok = await api.put('/api/auth/me/password').set(auth(student.token))
      .send({ currentPassword: 'secret1', newPassword: 'newpass1' }).expect(200);
    assert.ok(ok.body.token);
    await login('an@test.vn', 'newpass1');
  });

  test('tải ảnh đại diện, xem công khai, xóa', async () => {
    // PNG 1x1
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const up = await api.post('/api/auth/me/avatar').set(auth(student.token)).attach('avatar', png, 'me.png').expect(200);
    assert.match(up.body.user.avatar, /^avatar-/);
    await api.get(`/api/avatars/${up.body.user.avatar}`).expect(200).expect('Content-Type', /image\/png/);
    await api.get('/api/avatars/..%2F..%2F.env').expect(404);
    await api.post('/api/auth/me/avatar').set(auth(student.token)).attach('avatar', Buffer.from('x'), 'a.txt').expect(400);
    await api.delete('/api/auth/me/avatar').set(auth(student.token)).expect(200);
    await api.get(`/api/avatars/${up.body.user.avatar}`).expect(404);
  });
});

describe('Tệp và bảng điểm', () => {
  test('tab Tệp gom file đính kèm bài đăng', async () => {
    await api.post(`/api/courses/${course._id}/posts`).set(auth(teacher.token))
      .field('content', 'Đề cương').attach('file', Buffer.from('noi dung'), 'de-cuong.txt').expect(201);
    const res = await api.get(`/api/courses/${course._id}/files`).set(auth(student.token)).expect(200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].name, 'de-cuong.txt');
    assert.equal(res.body[0].location, 'Chung');
  });

  test('xuất bảng điểm Excel (chỉ giảng viên)', async () => {
    const created = await Course.findById(course._id);
    assert.ok(created);
    await api.post(`/api/courses/${course._id}/assignments`).set(auth(teacher.token))
      .send({ title: 'BT1', dueDate: new Date(Date.now() + 86400000), maxScore: 10 }).expect(201);
    const res = await api.get(`/api/courses/${course._id}/grades/export`).set(auth(teacher.token))
      .buffer(true).parse((r, cb) => { const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks))); })
      .expect(200);
    assert.match(res.headers['content-type'], /spreadsheetml/);
    assert.equal(res.body.slice(0, 2).toString(), 'PK'); // file xlsx là zip
    await api.get(`/api/courses/${course._id}/grades/export`).set(auth(student.token)).expect(403);
  });
});

describe('Thành viên lớp: link mời, thêm / xóa', () => {
  let c2;
  let binhId;
  before(async () => {
    const res = await api.post('/api/courses').set(auth(teacher.token)).send({ title: 'Cấu trúc dữ liệu' }).expect(201);
    c2 = res.body;
  });

  test('xem trước lớp qua link mời (không lộ mã), tham gia xong thì thành viên', async () => {
    const pre = await api.get(`/api/courses/join/${c2.code.toLowerCase()}`).set(auth(student.token)).expect(200);
    assert.equal(pre.body.title, 'Cấu trúc dữ liệu');
    assert.equal(pre.body.teacher.name, 'GV Test');
    assert.equal(pre.body.enrolled, false);
    assert.equal(pre.body.memberCount, 0);
    assert.equal(pre.body.canManage, false);
    assert.equal(pre.body.code, undefined);
    await api.post('/api/courses/join').set(auth(student.token)).send({ code: c2.code }).expect(201);
    const again = await api.get(`/api/courses/join/${c2.code}`).set(auth(student.token)).expect(200);
    assert.equal(again.body.enrolled, true);
    assert.equal(again.body.memberCount, 1);
    await api.get('/api/courses/join/ZZZZZZ').set(auth(student.token)).expect(404);
  });

  test('giảng viên tìm và thêm sinh viên; bỏ qua người đã ở trong lớp, giảng viên, email chưa có tài khoản', async () => {
    const found = await api.get(`/api/courses/${c2._id}/candidates?q=binh`).set(auth(teacher.token)).expect(200);
    assert.deepEqual(found.body.map((u) => u.email), ['binh@test.vn']);
    binhId = found.body[0]._id;
    const inClass = await api.get(`/api/courses/${c2._id}/candidates?q=an@test`).set(auth(teacher.token)).expect(200);
    assert.equal(inClass.body.length, 0); // An đã ở trong lớp

    const res = await api.post(`/api/courses/${c2._id}/members`).set(auth(teacher.token))
      .send({ userIds: [binhId], emails: ['AN@test.vn', 'gv@test.vn', 'khongco@test.vn'] }).expect(201);
    assert.deepEqual(res.body.added.map((u) => u.email), ['binh@test.vn']);
    const reasons = Object.fromEntries(res.body.skipped.map((s) => [s.email, s.reason]));
    assert.equal(reasons['an@test.vn'], 'Đã ở trong lớp');
    assert.equal(reasons['gv@test.vn'], 'Không phải tài khoản sinh viên');
    assert.equal(reasons['khongco@test.vn'], 'Chưa có tài khoản');

    const mine = await api.get('/api/courses/mine').set(auth(student2.token)).expect(200);
    assert.ok(mine.body.some((c) => c._id === c2._id));
  });

  test('sinh viên không thêm / xóa được; giảng viên xóa thì sinh viên mất quyền xem lớp', async () => {
    await api.post(`/api/courses/${c2._id}/members`).set(auth(student.token)).send({ emails: ['binh@test.vn'] }).expect(403);
    await api.delete(`/api/courses/${c2._id}/members/${binhId}`).set(auth(student.token)).expect(403);
    await api.get(`/api/courses/${c2._id}/members`).set(auth(student2.token)).expect(200);
    await api.delete(`/api/courses/${c2._id}/members/${binhId}`).set(auth(teacher.token)).expect(200);
    await api.get(`/api/courses/${c2._id}/members`).set(auth(student2.token)).expect(403);
    await api.delete(`/api/courses/${c2._id}/members/${binhId}`).set(auth(teacher.token)).expect(404);
  });
});

describe('Tài khoản do admin cấp, khách phải chờ duyệt', () => {
  let admin; let guest; let guest2; let c3;
  before(async () => {
    await User.create({ name: 'Admin Test', email: 'admin@test.vn', password: 'secret1', role: 'admin' });
    admin = { token: await login('admin@test.vn', 'secret1') };
    const res = await api.post('/api/courses').set(auth(teacher.token)).send({ title: 'Mạng máy tính' }).expect(201);
    c3 = res.body;
  });

  test('tự đăng ký chỉ tạo được tài khoản khách; email trường và giảng viên do admin cấp', async () => {
    const cfg = await api.get('/api/auth/config').expect(200);
    assert.deepEqual(cfg.body.orgDomains, ['test.vn']);
    await api.post('/api/auth/register').send({ name: 'X', email: 'gv2@gmail.com', password: 'secret1', role: 'teacher' }).expect(403);
    await api.post('/api/auth/register').send({ name: 'X', email: 'moi@TEST.vn', password: 'secret1' }).expect(403);
    const res = await api.post('/api/auth/register').send({ name: 'Khách Một', email: 'khach1@gmail.com', password: 'secret1' }).expect(201);
    assert.equal(res.body.user.role, 'student');
    assert.equal(res.body.user.isGuest, true);
    guest = { token: res.body.token, id: res.body.user._id };
    const g2 = await api.post('/api/auth/register').send({ name: 'Khách Hai', email: 'khach2@gmail.com', password: 'secret1' }).expect(201);
    guest2 = { token: g2.body.token, id: g2.body.user._id };

    const made = await api.post('/api/users').set(auth(admin.token))
      .send({ name: 'GV Mới', email: 'gvmoi@test.vn', password: 'secret1', role: 'teacher' }).expect(201);
    assert.equal(made.body.isGuest, false);
    await login('gvmoi@test.vn', 'secret1');
    await api.post('/api/users').set(auth(admin.token)).send({ name: 'Trùng', email: 'gvmoi@test.vn', password: 'secret1' }).expect(409);
    await api.post('/api/users').set(auth(admin.token)).send({ name: 'A', email: 'a2@test.vn', password: 'secret1', role: 'admin' }).expect(400);
    await api.post('/api/users').set(auth(teacher.token)).send({ name: 'B', email: 'b@test.vn', password: 'secret1' }).expect(403);
  });

  test('khách vào bằng mã thì thành yêu cầu chờ duyệt, chưa xem được lớp', async () => {
    const res = await api.post('/api/courses/join').set(auth(guest.token)).send({ code: c3.code }).expect(202);
    assert.equal(res.body.status, 'pending');
    await api.post('/api/courses/join').set(auth(guest.token)).send({ code: c3.code }).expect(202); // gửi lại không tạo trùng
    const pre = await api.get(`/api/courses/join/${c3.code}`).set(auth(guest.token)).expect(200);
    assert.equal(pre.body.pending, true);
    assert.equal(pre.body.needsApproval, true);
    const detail = await api.get(`/api/courses/${c3._id}`).set(auth(guest.token)).expect(200);
    assert.equal(detail.body.enrolled, false);
    assert.equal(detail.body.pendingRequest, true);
    await api.get(`/api/courses/${c3._id}/members`).set(auth(guest.token)).expect(403);
    const mine = await api.get('/api/courses/mine/requests').set(auth(guest.token)).expect(200);
    assert.deepEqual(mine.body.map((r) => r.title), ['Mạng máy tính']);

    // ghi danh từ danh sách khóa học cũng thành yêu cầu
    await api.post(`/api/courses/${c3._id}/enroll`).set(auth(guest2.token)).expect(202);
    const t = await api.get(`/api/courses/${c3._id}`).set(auth(teacher.token)).expect(200);
    assert.equal(t.body.requestCount, 2);
  });

  test('giảng viên duyệt / từ chối; sinh viên tự hủy được yêu cầu của mình', async () => {
    await api.get(`/api/courses/${c3._id}/requests`).set(auth(guest.token)).expect(403);
    const list = await api.get(`/api/courses/${c3._id}/requests`).set(auth(teacher.token)).expect(200);
    assert.deepEqual(list.body.map((r) => r.student.email), ['khach1@gmail.com', 'khach2@gmail.com']);

    await api.post(`/api/courses/${c3._id}/requests/${guest.id}`).set(auth(teacher.token)).expect(200);
    await api.get(`/api/courses/${c3._id}/members`).set(auth(guest.token)).expect(200);
    const again = await api.post('/api/courses/join').set(auth(guest.token)).send({ code: c3.code }).expect(200);
    assert.equal(again.body.alreadyEnrolled, true);

    await api.delete(`/api/courses/${c3._id}/requests/${guest2.id}`).set(auth(teacher.token)).expect(200);
    await api.delete(`/api/courses/${c3._id}/requests/${guest2.id}`).set(auth(teacher.token)).expect(404);
    await api.get(`/api/courses/${c3._id}/members`).set(auth(guest2.token)).expect(403);

    await api.post('/api/courses/join').set(auth(guest2.token)).send({ code: c3.code }).expect(202);
    await api.delete(`/api/courses/${c3._id}/request`).set(auth(guest2.token)).expect(200);
    await api.delete(`/api/courses/${c3._id}/request`).set(auth(guest2.token)).expect(404);
    const left = await api.get(`/api/courses/${c3._id}/requests`).set(auth(teacher.token)).expect(200);
    assert.equal(left.body.length, 0);
  });

  test('email trường vào thẳng; giảng viên thêm khách thì không cần duyệt', async () => {
    await api.post('/api/courses/join').set(auth(student2.token)).send({ code: c3.code }).expect(201);
    await api.post('/api/courses/join').set(auth(guest2.token)).send({ code: c3.code }).expect(202);
    const res = await api.post(`/api/courses/${c3._id}/members`).set(auth(teacher.token))
      .send({ emails: ['khach2@gmail.com'] }).expect(201);
    assert.equal(res.body.added.length, 1);
    const left = await api.get(`/api/courses/${c3._id}/requests`).set(auth(teacher.token)).expect(200);
    assert.equal(left.body.length, 0);
  });
});

describe('Nhập tài khoản từ Excel', () => {
  let admin;
  const ExcelJS = require('exceljs');
  const xlsx = async (rows, header = ['Họ và tên', 'Email', 'Vai trò', 'Mật khẩu']) => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Tài khoản');
    ws.addRow(['Danh sách lớp K15']); // dòng tiêu đề phụ phía trên vẫn đọc được
    ws.addRow(header);
    rows.forEach((r) => ws.addRow(r));
    return Buffer.from(await wb.xlsx.writeBuffer());
  };
  before(async () => {
    admin = { token: await login('admin@test.vn', 'secret1') };
  });

  test('tải file mẫu; người không phải admin không nhập được', async () => {
    const tpl = await api.get('/api/users/import/template').set(auth(admin.token)).buffer(true)
      .parse((res, cb) => { const d = []; res.on('data', (c) => d.push(c)); res.on('end', () => cb(null, Buffer.concat(d))); })
      .expect(200);
    assert.equal(tpl.body.slice(0, 2).toString(), 'PK');
    const file = await xlsx([['A', 'a@test.vn']]);
    await api.post('/api/users/import').set(auth(teacher.token)).attach('file', file, 'ds.xlsx').expect(403);
    await api.post('/api/users/import').set(auth(admin.token)).attach('file', Buffer.from('x'), 'ds.csv').expect(400);
    await api.post('/api/users/import').set(auth(admin.token)).attach('file', Buffer.from('khong phai excel'), 'ds.xlsx').expect(400);
    const noHeader = await xlsx([['A', 'a@test.vn']], ['Cột 1', 'Cột 2']);
    const bad = await api.post('/api/users/import').set(auth(admin.token)).attach('file', noHeader, 'ds.xlsx').expect(400);
    assert.match(bad.body.message, /Họ tên/);
  });

  test('kiểm tra trước (dryRun) không tạo gì; nhập thật thì tạo dòng hợp lệ, bỏ qua dòng lỗi', async () => {
    const file = await xlsx([
      ['Phạm Gia Huy', 'Huy.Pham@test.vn', 'Sinh viên', ''],
      ['Đặng Thu Lan', 'lan.dang@gmail.com', '', 'matkhau9'],
      ['Võ Minh Quân', 'quan.vo@test.vn', 'GV', ''],
      ['Trùng', 'huy.pham@test.vn', 'Sinh viên', ''],
      ['Đã có', 'an@test.vn', '', ''],
      ['', 'thieuten@test.vn', '', ''],
      ['Sai email', 'abc', '', ''],
      ['Sai vai trò', 'x1@test.vn', 'Admin', ''],
      ['Mật khẩu ngắn', 'x2@test.vn', '', '123'],
      [],
    ]);
    const check = await api.post('/api/users/import?dryRun=1').set(auth(admin.token)).attach('file', file, 'ds.xlsx').expect(200);
    assert.equal(check.body.total, 9);
    assert.deepEqual(check.body.valid.map((v) => [v.email, v.role, v.isGuest]), [
      ['huy.pham@test.vn', 'student', false], ['lan.dang@gmail.com', 'student', true], ['quan.vo@test.vn', 'teacher', false],
    ]);
    assert.deepEqual(check.body.skipped.map((s) => [s.row, s.reason.split(' ')[0]]), [
      [6, 'Trùng'], [7, 'Email'], [8, 'Thiếu'], [9, 'Email'], [10, 'Vai'], [11, 'Mật'],
    ]);
    assert.equal(check.body.created.length, 0);
    assert.equal(await User.countDocuments({ email: 'huy.pham@test.vn' }), 0);

    const res = await api.post('/api/users/import').set(auth(admin.token)).attach('file', file, 'ds.xlsx').expect(201);
    assert.equal(res.body.created.length, 3);
    const huy = res.body.created.find((c) => c.email === 'huy.pham@test.vn');
    assert.match(huy.password, /^[A-Za-z2-9]{10}$/); // mật khẩu tự tạo
    await login('huy.pham@test.vn', huy.password);
    await login('lan.dang@gmail.com', 'matkhau9'); // mật khẩu có trong file
    const quan = await User.findOne({ email: 'quan.vo@test.vn' });
    assert.equal(quan.role, 'teacher');

    // nhập lại cùng file: mọi dòng đều đã có tài khoản
    const again = await api.post('/api/users/import').set(auth(admin.token)).attach('file', file, 'ds.xlsx').expect(201);
    assert.equal(again.body.created.length, 0);
    assert.equal(again.body.skipped.filter((s) => s.reason === 'Email đã có tài khoản').length, 4);
  });
});

describe('Điều khiển phòng họp của giảng viên', () => {
  let meeting; let other;

  before(async () => {
    const c = await api.post('/api/courses').set(auth(teacher.token)).send({ title: 'Lớp có buổi họp', isOpen: false }).expect(201);
    await api.post('/api/courses/join').set(auth(student.token)).send({ code: c.body.code }).expect(201);
    meeting = (await api.post(`/api/courses/${c.body._id}/meetings`).set(auth(teacher.token))
      .send({ title: 'Ôn tập', startAt: new Date().toISOString(), durationMin: 60 }).expect(201)).body;
    other = await User.create({ name: 'GV Khác', email: 'gv2@test.vn', password: 'secret1', role: 'teacher' });
  });

  test('buổi họp mới chưa khóa gì; vào phòng thấy trạng thái khóa', async () => {
    assert.deepEqual(meeting.controls, { micLocked: false, shareLocked: false });
    const join = await api.get(`/api/meetings/${meeting._id}/join`).set(auth(student.token)).expect(200);
    assert.equal(join.body.isModerator, false);
    assert.deepEqual(join.body.meeting.controls, { micLocked: false, shareLocked: false });
  });

  test('giảng viên khóa mic / chặn chia sẻ màn hình; giá trị sai bị từ chối', async () => {
    const r = await api.patch(`/api/meetings/${meeting._id}/controls`).set(auth(teacher.token)).send({ shareLocked: true }).expect(200);
    assert.deepEqual(r.body.controls, { micLocked: false, shareLocked: true });
    const r2 = await api.patch(`/api/meetings/${meeting._id}/controls`).set(auth(teacher.token)).send({ micLocked: true }).expect(200);
    assert.deepEqual(r2.body.controls, { micLocked: true, shareLocked: true });
    await api.patch(`/api/meetings/${meeting._id}/controls`).set(auth(teacher.token)).send({ micLocked: 'yes' }).expect(400);
    await api.patch(`/api/meetings/${meeting._id}/controls`).set(auth(teacher.token)).send({}).expect(400);
    const join = await api.get(`/api/meetings/${meeting._id}/join`).set(auth(student.token)).expect(200);
    assert.deepEqual(join.body.meeting.controls, { micLocked: true, shareLocked: true });
  });

  test('giảng viên tắt mic / dừng chia sẻ của sinh viên; thao tác lạ bị từ chối', async () => {
    await api.post(`/api/meetings/${meeting._id}/moderate`).set(auth(teacher.token)).send({ action: 'mute' }).expect(200);
    await api.post(`/api/meetings/${meeting._id}/moderate`).set(auth(teacher.token))
      .send({ action: 'stopShare', userId: String(other._id) }).expect(200);
    await api.post(`/api/meetings/${meeting._id}/moderate`).set(auth(teacher.token)).send({ action: 'kick' }).expect(400);
    await api.post(`/api/meetings/${meeting._id}/moderate`).set(auth(teacher.token)).send({ action: 'mute', userId: 'abc' }).expect(400);
  });

  test('sinh viên và giảng viên lớp khác không điều khiển được', async () => {
    const otherToken = await login('gv2@test.vn', 'secret1');
    await api.patch(`/api/meetings/${meeting._id}/controls`).set(auth(student.token)).send({ micLocked: false }).expect(403);
    await api.post(`/api/meetings/${meeting._id}/moderate`).set(auth(student.token)).send({ action: 'mute' }).expect(403);
    await api.patch(`/api/meetings/${meeting._id}/controls`).set(auth(otherToken)).send({ micLocked: false }).expect(403);
    await api.post(`/api/meetings/${meeting._id}/moderate`).set(auth(otherToken)).send({ action: 'mute' }).expect(403);
  });
});
