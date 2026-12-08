// Danh sách id gửi lên dạng mảng, chuỗi JSON hoặc chuỗi cách nhau dấu phẩy (multipart không có mảng)
const parseIds = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    /* không phải JSON */
  }
  return String(value).split(',').map((s) => s.trim()).filter(Boolean);
};

module.exports = { parseIds };
