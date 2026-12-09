/* Kiểm tra kết nối MongoDB theo MONGO_URI trong server/.env, chỉ ĐỌC, không sửa dữ liệu.
 * Chạy: npm run db:check
 * In ra: loại DB (Atlas / local), host, tên database, độ trễ ping, số document mỗi collection.
 * Không bao giờ in user/password.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { describeMongoUri, explainMongoError } = require('../utils/mongoUri');

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('Thiếu MONGO_URI trong server/.env. Xem docs/ATLAS.md để lấy chuỗi kết nối.');
    process.exit(1);
  }
  const info = describeMongoUri(uri);
  console.log('Kiểm tra kết nối MongoDB');
  console.log(`  Loại     : ${info.label}`);
  console.log(`  Host     : ${info.host || '(không đọc được)'}`);
  console.log(`  Database : ${info.dbName || '(THIẾU)'}`);

  if (!info.valid) {
    console.error('\nMONGO_URI không hợp lệ: phải bắt đầu bằng mongodb:// hoặc mongodb+srv://');
    process.exit(1);
  }
  if (!info.dbName) {
    console.error('\nMONGO_URI thiếu tên database. Nếu chạy tiếp, dữ liệu sẽ rơi vào database "test".'
      + '\nSửa thành dạng: mongodb+srv://<user>:<password>@<cluster>.mongodb.net/online-classroom?retryWrites=true&w=majority'
      + '\n(chú ý phần /online-classroom ngay trước dấu ?)');
    process.exit(1);
  }

  console.log('');
  await connectDB(uri); // lỗi thì connectDB đã in giải thích và thoát

  const { db } = mongoose.connection;
  const t0 = process.hrtime.bigint();
  await db.command({ ping: 1 });
  const pingMs = Number(process.hrtime.bigint() - t0) / 1e6;

  const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((n) => !n.startsWith('system.'))
    .sort();
  const counts = await Promise.all(collections.map(async (name) => [name, await db.collection(name).estimatedDocumentCount()]));

  console.log(`\nĐộ trễ ping: ${pingMs.toFixed(0)} ms`);
  if (!counts.length) {
    console.log('\nDatabase đang TRỐNG (chưa có collection nào).');
    console.log('Muốn có dữ liệu mẫu: xem mục "Khởi tạo dữ liệu mẫu" trong docs/ATLAS.md (chỉ một người làm, một lần).');
  } else {
    console.log('\nSố document theo collection:');
    const width = Math.max(...counts.map(([n]) => n.length));
    counts.forEach(([name, n]) => console.log(`  ${name.padEnd(width)}  ${n}`));
    const total = counts.reduce((s, [, n]) => s + n, 0);
    console.log(`  ${'TỔNG'.padEnd(width)}  ${total}`);
    if (total === 0) console.log('\nCác collection đều rỗng: database coi như đang trống.');
  }
}

main()
  .catch((err) => {
    console.error('\nLỗi khi kiểm tra:', explainMongoError(err, process.env.MONGO_URI));
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
