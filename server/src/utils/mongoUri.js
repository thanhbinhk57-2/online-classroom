// Đọc chuỗi kết nối MongoDB mà KHÔNG làm lộ user/password.
// Dùng chung cho db.js, script db:check, seed và test để nhận biết Atlas / local / máy chủ khác.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

const KIND_LABEL = {
  atlas: 'MongoDB Atlas (dùng chung, trên mạng)',
  remote: 'MongoDB trên máy chủ khác (không phải máy này)',
  local: 'MongoDB local (trên máy này)',
  unknown: 'Không rõ (MONGO_URI không hợp lệ)',
};

// Thông tin an toàn để in ra: loại, host, tên database; không bao giờ chứa user/password hay tham số sau dấu ?
function describeMongoUri(uri) {
  const m = String(uri || '').trim().match(/^(mongodb(?:\+srv)?):\/\/(.+)$/i);
  if (!m) {
    return {
      valid: false, kind: 'unknown', label: KIND_LABEL.unknown, local: false, srv: false, hosts: [], host: '', dbName: '', safe: '(không hợp lệ)',
    };
  }
  const scheme = m[1].toLowerCase();
  const srv = scheme === 'mongodb+srv';
  let rest = m[2];
  const q = rest.indexOf('?');
  if (q >= 0) rest = rest.slice(0, q);
  const slash = rest.indexOf('/');
  const authority = slash >= 0 ? rest.slice(0, slash) : rest;
  let dbName = slash >= 0 ? rest.slice(slash + 1) : '';
  try { dbName = decodeURIComponent(dbName); } catch { /* giữ nguyên */ }
  const at = authority.lastIndexOf('@');
  const hostPart = at >= 0 ? authority.slice(at + 1) : authority;
  const hosts = hostPart.split(',').filter(Boolean);
  const hostnames = hosts.map((h) => (h.startsWith('[') ? h.slice(0, h.indexOf(']') + 1) : h.split(':')[0]).toLowerCase());

  const local = !srv && hostnames.length > 0 && hostnames.every((h) => LOCAL_HOSTS.has(h));
  const atlas = !local && (srv || hostnames.some((h) => h.endsWith('.mongodb.net')));
  const kind = local ? 'local' : atlas ? 'atlas' : 'remote';
  return {
    valid: true,
    kind,
    label: KIND_LABEL[kind],
    local,
    srv,
    hosts,
    host: hostPart,
    dbName,
    hasCredentials: at >= 0,
    safe: `${scheme}://${at >= 0 ? '***:***@' : ''}${hostPart}/${dbName}`,
  };
}

const isLocalMongoUri = (uri) => describeMongoUri(uri).local;

// Che user/password nếu một thông báo lỗi lỡ chứa chuỗi kết nối
const redact = (text) => String(text || '').replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, '$1***:***@');

// Giải thích lỗi kết nối thường gặp bằng tiếng Việt
function explainMongoError(err, uri) {
  const info = describeMongoUri(uri);
  const msg = redact(err && (err.message || err));
  const all = `${msg} ${redact(err?.reason?.message || '')} ${err?.code || ''} ${err?.codeName || ''}`;

  if (!info.valid) {
    return 'MONGO_URI không hợp lệ: phải bắt đầu bằng mongodb:// hoặc mongodb+srv://';
  }
  // Mã 18 = AuthenticationFailed, 8000 = lỗi đăng nhập của Atlas
  if ([18, 8000].includes(err?.code) || /bad auth|authentication failed|auth failed|AuthenticationFailed/i.test(all)) {
    return 'Sai tên đăng nhập hoặc mật khẩu của database user. Kiểm tra trên Atlas: Database Access. '
      + 'Nếu mật khẩu có ký tự đặc biệt (@ : / ? # [ ] %) thì phải mã hóa URL, ví dụ @ thành %40.';
  }
  if (/querySrv|_mongodb\._tcp|ENOTFOUND|ESERVFAIL|EREFUSED|ETIMEOUT.*(srv|dns)/i.test(all)) {
    return 'Không tra được địa chỉ cluster qua DNS (bản ghi SRV). Kiểm tra: tên cluster trong URI có gõ đúng không, '
      + 'máy có Internet không. Một số mạng / DNS nhà mạng chặn bản ghi SRV: thử đổi DNS máy sang 8.8.8.8 hoặc 1.1.1.1, '
      + 'hoặc lấy chuỗi kết nối dạng mongodb:// (standard connection string) trên Atlas.';
  }
  if (info.local && /ECONNREFUSED/i.test(all)) {
    return 'MongoDB local chưa chạy. Bật Docker Desktop rồi chạy: docker start oc-mongo '
      + '(hoặc tạo mới theo README), hoặc đổi MONGO_URI sang Atlas.';
  }
  if (!info.local && /Server selection timed out|ReplicaSetNoPrimary|whitelist|not authorized to access|ECONNREFUSED|ETIMEDOUT|ECONNRESET|SSL|TLS/i.test(all)) {
    return 'Không kết nối được tới cluster. Thường do IP của máy bạn chưa có trong Atlas: Network Access '
      + '(bấm Add IP Address, chọn Add Current IP Address; nhóm dùng nhiều nơi thì có thể thêm 0.0.0.0/0). '
      + 'Cũng có thể mạng trường / công ty chặn cổng 27017: thử phát wifi từ điện thoại.';
  }
  return msg;
}

module.exports = {
  describeMongoUri, isLocalMongoUri, explainMongoError, redact,
};
