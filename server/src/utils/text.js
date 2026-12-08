// Thoát ký tự đặc biệt để dùng chuỗi người dùng nhập trong RegExp
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Mỗi chữ cái gốc ứng với mọi biến thể có dấu tiếng Việt
const VN_GROUPS = {
  a: 'aàáảãạăằắẳẵặâầấẩẫậ',
  d: 'dđ',
  e: 'eèéẻẽẹêềếểễệ',
  i: 'iìíỉĩị',
  o: 'oòóỏõọôồốổỗộơờớởỡợ',
  u: 'uùúủũụưừứửữự',
  y: 'yỳýỷỹỵ',
};

const stripDiacritics = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D');

/* RegExp tìm kiếm không phân biệt hoa thường và dấu: "lap trinh" khớp "Lập trình".
 * Người dùng gõ có dấu thì vẫn khớp chính xác dấu đó. */
function vnRegex(query) {
  const q = String(query).trim().normalize('NFC');
  let pattern = '';
  for (const ch of q) {
    const lower = ch.toLowerCase();
    const base = stripDiacritics(lower);
    // Ghi cả chữ hoa để không phụ thuộc vào việc engine regex (MongoDB/PCRE) gộp hoa-thường ký tự Unicode
    if (VN_GROUPS[lower]) pattern += `[${VN_GROUPS[lower]}${VN_GROUPS[lower].toUpperCase()}]`;
    else if (/\s/.test(ch)) pattern += '\\s+';
    else if (base !== lower) pattern += escapeRegex(lower);
    else pattern += escapeRegex(ch);
  }
  return new RegExp(pattern, 'i');
}

module.exports = { escapeRegex, stripDiacritics, vnRegex };
