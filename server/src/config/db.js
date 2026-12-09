const mongoose = require('mongoose');
const { describeMongoUri, explainMongoError } = require('../utils/mongoUri');

module.exports = async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    console.error('Thiếu MONGO_URI trong file .env');
    process.exit(1);
  }
  // Chỉ in loại, host và tên database; không bao giờ in user/password
  const info = describeMongoUri(uri);
  console.log(`Đang kết nối ${info.label}: ${info.host || '?'}/${info.dbName || '(chưa có tên database)'}`);
  if (info.valid && !info.dbName) {
    console.warn('Cảnh báo: MONGO_URI không có tên database nên MongoDB sẽ dùng database "test". '
      + 'Thêm /online-classroom ngay trước dấu ? trong MONGO_URI.');
  }
  try {
    await mongoose.connect(uri);
    console.log(`MongoDB đã kết nối (${info.kind === 'atlas' ? 'Atlas' : info.kind === 'local' ? 'local' : 'máy chủ khác'}): `
      + `${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (err) {
    console.error('Không kết nối được MongoDB:', explainMongoError(err, uri));
    process.exit(1);
  }
};
