require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.error('Thiếu JWT_SECRET trong file .env');
  process.exit(1);
}

connectDB().then(() => {
  app.listen(PORT, () => console.log(`API chạy tại http://localhost:${PORT}`));
});
