# Online Classroom — Quy tắc cho agent

## Stack
- client/: React 18, Vite, Redux Toolkit, React Router, Axios, Tailwind, Socket.IO client
- server/: Express, Mongoose, JWT + bcryptjs, Multer, Socket.IO, ExcelJS
- Test: node:test + Supertest trong server/test (cần MongoDB LOCAL)

## Quy tắc bất biến
- KHÔNG BAO GIỜ chạy seed, xóa collection, hay test trên MongoDB Atlas dùng chung. Chỉ dùng MongoDB local/Docker.
- KHÔNG commit .env, secret, file trong server/uploads/.
- Mỗi người một branch tách từ `dev`; chỉ merge vào `dev` qua PR có người review.
- Quyền theo vai trò (admin / teacher / student) phải được kiểm ở SERVER, không chỉ ẩn nút ở client.
- Mọi sự kiện Socket.IO phải kiểm user đã xác thực và có quyền vào room đó.
- Báo "xong" phải kèm output thật: `cd server && npm test` và `cd client && npm run build`.

## Phạm vi (chốt ngày 10/12/2026)
Bối cảnh: còn 1–2 tuần; chấm bằng demo + báo cáo + vấn đáp. Demo: mỗi người chạy local, dùng chung MongoDB Atlas.
Báo cáo: cập nhật 2 PDF có sẵn trong docs/. Đề tài whiteboard + live quiz: CHƯA RÕ còn bắt buộc không, đang hỏi giảng viên.

### LÕI
- Whiteboard realtime + live quiz, bản tối thiểu, CHỈ KHI giảng viên xác nhận còn bắt buộc.
  Chưa có câu trả lời thì chỉ làm thiết kế / khung, chưa đụng phần khác.
- Cập nhật 2 PDF: thêm PR #19 (nhập Excel), #21 (giao diện mới), #26 (Atlas), #30 (điều khiển phòng họp)
  và tính năng mới nếu có; chụp lại hình theo giao diện mới; số test thật.
- Sửa chỗ README lệch: số test, bảng Meeting thiếu `controls`, sơ đồ thư mục.
- Demo trên Atlas chung: mọi người `npm run db:check` được; dữ liệu demo; kịch bản demo.
  File upload chỉ nằm trên máy người tải lên (xem docs/ATLAS.md), nên demo dùng file trên máy người trình bày.
- Mỗi thành viên có module riêng, tự commit bằng tài khoản GitHub của mình, trả lời được vấn đáp về module đó.

### NÊN CÓ
- CI GitHub Actions: `npm test` (MongoDB service container) + `npm run build`.
- Upload: kiểm MIME / nội dung file, không chỉ đuôi.
- Socket: ngắt kết nối khi tài khoản bị khóa hoặc đổi mật khẩu.
- Người đã rời lớp không sửa / xóa được bài đăng cũ.
- Thử điều khiển phòng họp với Jitsi thật; tách bundle client.

### ĐÓNG BĂNG
- Thêm tính năng kiểu Teams (chat, kênh, gọi video), đổi giao diện tiếp.
  Ngoại lệ (10/12): một PR làm giao diện có màu sắc hơn, chỉ sửa phần dùng chung (màu và họa tiết bìa lớp,
  ô icon màu ở thanh bên và tiêu đề khối, `utils/tones.js`), không viết lại bố cục từng trang.
- Jitsi JWT / JaaS, Redis adapter, S3, Web Push, gửi email mời thật.
