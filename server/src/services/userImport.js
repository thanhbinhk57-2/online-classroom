/* Nhập nhiều tài khoản từ file Excel (.xlsx) cho quản trị viên.
 * Cột nhận diện theo tiêu đề (không phân biệt hoa thường, dấu): Họ tên, Email, Vai trò, Mật khẩu.
 * Vai trò để trống = Sinh viên; mật khẩu để trống = hệ thống tạo ngẫu nhiên.
 */
const crypto = require('crypto');
const ExcelJS = require('exceljs');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { httpError } = require('../utils/httpError');
const { isOrgEmail } = require('../utils/orgDomain');

const MAX_ROWS = 200;
const EMAIL_RE = /^\S+@\S+\.\S+$/;
const PASSWORD_CHARS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomPassword = () => Array.from(crypto.randomBytes(10), (b) => PASSWORD_CHARS[b % PASSWORD_CHARS.length]).join('');

// "Họ và tên" -> "hovaten": bỏ dấu, khoảng trắng, ký tự lạ để so tiêu đề cột
const key = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');

const COLUMNS = {
  name: ['hoten', 'hovaten', 'ten', 'name', 'fullname'],
  email: ['email', 'mail', 'diachiemail', 'thudientu'],
  role: ['vaitro', 'role', 'loaitaikhoan'],
  password: ['matkhau', 'password', 'matkhaubandau'],
};

const ROLES = {
  '': 'student', sinhvien: 'student', sv: 'student', student: 'student', hocvien: 'student',
  giangvien: 'teacher', gv: 'teacher', teacher: 'teacher', giaovien: 'teacher',
};

const cellText = (row, col) => (col ? String(row.getCell(col).text ?? '').trim() : '');

// Đọc trang tính đầu tiên; dòng tiêu đề nằm trong 5 dòng đầu (cho phép có dòng tên file phía trên)
async function readRows(buffer) {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw httpError(400, 'Không đọc được file. Hãy lưu file dạng Excel (.xlsx) rồi thử lại.');
  }
  const ws = wb.worksheets[0];
  if (!ws) throw httpError(400, 'File không có trang tính nào');

  let headerRow = 0;
  let cols = {};
  for (let r = 1; r <= Math.min(5, ws.rowCount) && !headerRow; r++) {
    const found = {};
    ws.getRow(r).eachCell((cell, col) => {
      const k = key(cell.text);
      Object.entries(COLUMNS).forEach(([field, names]) => {
        if (!found[field] && names.includes(k)) found[field] = col;
      });
    });
    if (found.name && found.email) {
      headerRow = r;
      cols = found;
    }
  }
  if (!headerRow) throw httpError(400, 'Không tìm thấy dòng tiêu đề có cột "Họ tên" và "Email". Hãy dùng file mẫu.');

  const rows = [];
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const item = {
      row: r,
      name: cellText(row, cols.name),
      email: cellText(row, cols.email).toLowerCase(),
      role: cellText(row, cols.role),
      password: cellText(row, cols.password),
    };
    if (item.name || item.email || item.role || item.password) rows.push(item);
  }
  if (!rows.length) throw httpError(400, 'File không có dòng dữ liệu nào bên dưới dòng tiêu đề');
  if (rows.length > MAX_ROWS) throw httpError(400, `Mỗi lần nhập tối đa ${MAX_ROWS} tài khoản (file có ${rows.length} dòng)`);
  return rows;
}

// Kiểm tra từng dòng: dòng hợp lệ sẽ được tạo, dòng lỗi bị bỏ qua kèm lý do
async function plan(rows) {
  const emails = rows.map((r) => r.email).filter(Boolean);
  const existing = new Set((await User.find({ email: { $in: emails } }).select('email')).map((u) => u.email));
  const seen = new Set();
  const valid = [];
  const skipped = [];

  rows.forEach((r) => {
    const role = ROLES[key(r.role)];
    let reason = '';
    if (!r.name) reason = 'Thiếu họ tên';
    else if (r.name.length > 100) reason = 'Họ tên dài quá 100 ký tự';
    else if (!r.email) reason = 'Thiếu email';
    else if (!EMAIL_RE.test(r.email)) reason = 'Email không hợp lệ';
    else if (!role) reason = `Vai trò "${r.role}" không hợp lệ (dùng Sinh viên hoặc Giảng viên)`;
    else if (r.password && r.password.length < 6) reason = 'Mật khẩu dưới 6 ký tự';
    else if (seen.has(r.email)) reason = 'Trùng email với một dòng phía trên';
    else if (existing.has(r.email)) reason = 'Email đã có tài khoản';

    if (r.email) seen.add(r.email);
    if (reason) skipped.push({ row: r.row, name: r.name, email: r.email, reason });
    else {
      valid.push({
        row: r.row, name: r.name, email: r.email, role, password: r.password, isGuest: !isOrgEmail(r.email),
      });
    }
  });
  return { valid, skipped };
}

/**
 * @param {Buffer} buffer nội dung file .xlsx
 * @param {{ dryRun?: boolean }} opts dryRun: chỉ kiểm tra, không tạo
 */
async function importUsers(buffer, { dryRun = false } = {}) {
  const rows = await readRows(buffer);
  const { valid, skipped } = await plan(rows);
  const publicRow = ({ password, ...v }) => ({ ...v, hasPassword: Boolean(password) });
  if (dryRun || !valid.length) {
    return { dryRun, total: rows.length, valid: valid.map(publicRow), skipped, created: [] };
  }

  // insertMany không chạy hook pre('save') nên băm mật khẩu trước
  const prepared = await Promise.all(valid.map(async (v) => {
    const password = v.password || randomPassword();
    return { v, password, doc: { name: v.name, email: v.email, role: v.role, password: await bcrypt.hash(password, 10) } };
  }));
  let failed = new Set();
  try {
    await User.insertMany(prepared.map((p) => p.doc), { ordered: false });
  } catch (err) {
    if (!err.writeErrors) throw err;
    failed = new Set(err.writeErrors.map((e) => e.index)); // email vừa bị tạo trùng cùng lúc
  }
  const created = [];
  prepared.forEach((p, i) => {
    if (failed.has(i)) skipped.push({ row: p.v.row, name: p.v.name, email: p.v.email, reason: 'Email đã có tài khoản' });
    else created.push({ ...publicRow(p.v), password: p.password });
  });
  skipped.sort((a, b) => a.row - b.row);
  return { dryRun: false, total: rows.length, valid: valid.map(publicRow), skipped, created };
}

// File mẫu: dòng tiêu đề, 3 dòng ví dụ và trang hướng dẫn
async function buildTemplate(orgDomain) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Online Classroom';
  const ws = wb.addWorksheet('Tài khoản', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [
    { header: 'Họ tên', key: 'name', width: 28 },
    { header: 'Email', key: 'email', width: 32 },
    { header: 'Vai trò', key: 'role', width: 14 },
    { header: 'Mật khẩu', key: 'password', width: 16 },
  ];
  ws.addRows([
    { name: 'Nguyễn Văn An', email: `an.nguyen@${orgDomain}`, role: 'Sinh viên' },
    { name: 'Trần Thị Bình', email: `binh.tran@${orgDomain}`, role: 'Sinh viên', password: 'doimatkhau1' },
    { name: 'Lê Minh Châu', email: `chau.le@${orgDomain}`, role: 'Giảng viên' },
  ]);
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A6B53' } };
  ws.dataValidations.add(`C2:C${MAX_ROWS + 1}`, {
    type: 'list', allowBlank: true, formulae: ['"Sinh viên,Giảng viên"'],
  });

  const guide = wb.addWorksheet('Hướng dẫn');
  guide.getColumn(1).width = 100;
  [
    'Cách điền file nhập tài khoản',
    '',
    `• Mỗi dòng ở trang "Tài khoản" là một người. Tối đa ${MAX_ROWS} dòng mỗi lần nhập.`,
    '• Họ tên và Email là bắt buộc. Email không được trùng với tài khoản đã có.',
    '• Vai trò: Sinh viên hoặc Giảng viên. Để trống thì là Sinh viên.',
    '• Mật khẩu: không bắt buộc, tối thiểu 6 ký tự. Để trống thì hệ thống tạo mật khẩu ngẫu nhiên.',
    `• Email có đuôi @${orgDomain} là người của trường, vào lớp không cần duyệt. Email khác là khách.`,
    '• Xóa 3 dòng ví dụ trước khi nhập.',
  ].forEach((t, i) => {
    guide.getCell(i + 1, 1).value = t;
    if (i === 0) guide.getCell(i + 1, 1).font = { bold: true, size: 14 };
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

module.exports = { importUsers, buildTemplate, MAX_ROWS };
