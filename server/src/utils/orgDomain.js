/* Đuôi email của trường (tổ chức), giống "thành viên tổ chức" trong Teams.
 * Tài khoản có đuôi này do quản trị viên cấp và vào lớp ngay bằng mã / link mời.
 * Email khác là khách: tự đăng ký được nhưng muốn vào lớp phải chờ giảng viên duyệt.
 * Cấu hình: ORG_EMAIL_DOMAINS=classroom.edu.vn,dntu.edu.vn (đọc mỗi lần gọi để test đổi được) */
const DEFAULT_DOMAINS = 'classroom.edu.vn';

const orgDomains = () => (process.env.ORG_EMAIL_DOMAINS || DEFAULT_DOMAINS)
  .split(',')
  .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
  .filter(Boolean);

const emailDomain = (email) => String(email || '').trim().toLowerCase().split('@')[1] || '';

const isOrgEmail = (email) => orgDomains().includes(emailDomain(email));

module.exports = { orgDomains, isOrgEmail };
