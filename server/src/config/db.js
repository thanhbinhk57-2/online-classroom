const mongoose = require('mongoose');

module.exports = async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    console.error('Thiếu MONGO_URI trong file .env');
    process.exit(1);
  }
  try {
    await mongoose.connect(uri);
    console.log(`MongoDB đã kết nối: ${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (err) {
    console.error('Không kết nối được MongoDB:', err.message);
    process.exit(1);
  }
};
