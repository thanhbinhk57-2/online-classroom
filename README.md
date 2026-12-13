# Online Classroom — Hệ thống Lớp học Trực tuyến (MERN Stack)

Tiểu luận cuối kỳ môn Lập trình Web. Giảng viên tạo khóa học, đăng tài liệu và giao bài tập; sinh viên ghi danh, học, nộp bài và theo dõi tiến độ; quản trị viên quản lý người dùng và danh mục khóa học.

Ngoài phần lớp học cơ bản, hệ thống có phần **cộng tác realtime kiểu Microsoft Teams**: kênh trong lớp, chat, gọi video, thông báo, lịch, họp trực tuyến, tìm kiếm và trạng thái hiện diện.

📄 **Báo cáo tiểu luận (PDF):** [docs/Bao_cao_Online_Classroom.pdf](docs/Bao_cao_Online_Classroom.pdf) — thiết kế CSDL (ERD), tài liệu API, hướng dẫn cài đặt và hình minh họa.

📄 **Báo cáo bổ sung — cộng tác kiểu Teams (PDF):** [docs/Bao_cao_bo_sung_Cong_tac_Teams.pdf](docs/Bao_cao_bo_sung_Cong_tac_Teams.pdf) — kiến trúc realtime, CSDL, chức năng, API, kiểm thử của phần cộng tác (giai đoạn 1, 2 và 3) thêm sau báo cáo chính (bản nguồn: [HTML](docs/Bao_cao_bo_sung_Cong_tac_Teams.html)).

| Tầng | Công nghệ |
|---|---|
| Frontend | React 18 (Functional Components + Hooks), Redux Toolkit, React Router, Axios, Tailwind CSS, Vite, Socket.IO client, lucide-react (icon), font Be Vietnam Pro |
| Backend | Node.js, Express.js (Routes / Controllers / Models, middleware xử lý lỗi tập trung), JWT, bcryptjs, Multer, Socket.IO, ExcelJS |
| Cơ sở dữ liệu | MongoDB (Atlas hoặc cục bộ) + Mongoose |
| Họp / gọi video | Jitsi Meet (IFrame API) nhúng trong trang |
| Kiểm thử | node:test + Supertest (test API) |

## Cấu trúc thư mục

```
online-classroom/
├── docs/                      # báo cáo tiểu luận, báo cáo bổ sung phần cộng tác (PDF + HTML nguồn), img/ hình minh họa
├── server/
│   ├── server.js              # điểm khởi chạy
│   ├── uploads/               # file tải lên (không commit)
│   ├── test/api.test.js       # test API (node:test + supertest)
│   └── src/
│       ├── app.js             # cấu hình Express, gắn routes
│       ├── seed.js            # tạo dữ liệu demo
│       ├── scripts/db-check.js # npm run db:check: kiểm tra kết nối (Atlas hay local, host, database)
│       ├── config/            # kết nối DB, đường dẫn
│       ├── models/            # 13 schema: User, Category, Course, Enrollment, JoinRequest, Assignment,
│       │                      # Submission, Channel, Post, Conversation, Message, Notification, Meeting
│       ├── controllers/       # xử lý nghiệp vụ (kể cả channel, chat, search)
│       ├── routes/            # định nghĩa endpoint
│       ├── middleware/        # protect, authorize, upload (multer, ảnh đại diện), error handler
│       ├── realtime/io.js     # Socket.IO: xác thực JWT, room theo người dùng / khóa học, online + trạng thái
│       ├── services/          # gửi thông báo (lưu DB + đẩy realtime), job nhắc hạn nộp, xuất bảng điểm Excel
│       └── utils/             # phân quyền khóa học, tính tiến độ, tìm kiếm không dấu, ...
└── client/
    └── src/
        ├── api/client.js      # axios + interceptor JWT
        ├── realtime/          # SocketProvider (kết nối, online, trạng thái), RealtimeBridge (thông báo, toast, cuộc gọi đến)
        ├── store/             # Redux Toolkit: auth, categories, courses, notifications
        ├── components/        # ui.jsx (component dùng chung), Navbar, CourseCard, Avatar, MentionTextarea, JitsiFrame,
        │                      # IncomingCall, course/* (kênh, tệp, mã lớp...), meeting/*, admin/*
        ├── hooks/             # useMyAssignments, useMeetingControls, useAuthBlobUrl, useDismiss
        ├── utils/             # format, presence (trạng thái), browserNotify (thông báo đẩy), meeting, tones (bảng màu icon)
        └── pages/             # Login, Register, Home, CourseList, MyCourses, CourseDetail, JoinClass, Assignments,
                               # GradeSubmissions, MyGrades, Chat, CallRoom, Calendar, MeetingRoom, Notifications,
                               # Search, Profile, NotFound, admin/*
```

## Cài đặt và chạy cục bộ

Yêu cầu: Node.js ≥ 18, Git, MongoDB (Atlas hoặc cục bộ).

```bash
git clone https://github.com/thanhbinhk57-2/online-classroom.git
cd online-classroom

# Backend
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
# Mở .env, điền MONGO_URI và JWT_SECRET
npm run db:check            # kiểm tra kết nối: Atlas hay local, host, database, số document
npm run seed                # CHỈ với MongoDB local: XÓA dữ liệu cũ, tạo tài khoản demo + dữ liệu mẫu
npm start                   # API: http://localhost:5000  (npm run dev để tự reload)

# Frontend (terminal khác)
cd client
npm install
npm start                   # giao diện: http://localhost:5173
```

Khi chạy cục bộ, Vite chuyển tiếp `/api` và `/socket.io` sang `http://localhost:5000` nên không cần cấu hình gì thêm ở frontend.

Chưa có MongoDB thì có thể chạy bằng Docker (dữ liệu lưu trong volume, không mất khi tắt máy):

```bash
docker run -d --name oc-mongo -p 27017:27017 -v oc-mongo-data:/data/db mongo:7
```

**Nhóm dùng chung MongoDB Atlas:** mỗi thành viên nhận `MONGO_URI` (và `JWT_SECRET`) qua tin nhắn riêng, dán vào `server/.env`, chạy `npm run db:check` rồi `npm run dev`. Với database dùng chung, `npm run seed` bị chặn (trừ khi đặt `ALLOW_REMOTE_SEED=yes`), còn `npm test` chỉ chạy trên MongoDB local. Hướng dẫn đầy đủ, cách chuyển qua lại Atlas / local, giới hạn về file upload và xử lý sự cố: [docs/ATLAS.md](docs/ATLAS.md).

Dữ liệu tạo trước giai đoạn 2 vẫn dùng được: kênh **Chung** của lớp được tạo tự động lúc mở bảng tin lần đầu (bài đăng cũ chuyển vào đó), mã lớp được sinh lúc giảng viên mở lớp lần đầu.

### Kiểm thử

```bash
cd server
npm test                    # 32 test API; cần MongoDB local, dùng CSDL riêng online-classroom-test (đổi bằng MONGO_URI_TEST, chỉ nhận URI local)
```

### Tài khoản demo

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | admin@classroom.edu.vn | admin123 |
| Teacher | teacher@classroom.edu.vn | teacher123 |
| Student | student@classroom.edu.vn | student123 |
| Student (khách) | khang.do@gmail.com | student123 |

Ngoài ra có `ha@classroom.edu.vn` / `student123` (sinh viên) và `bao@classroom.edu.vn` (sinh viên đã bị khóa). Tài khoản khách `khang.do@gmail.com` đang có một yêu cầu chờ duyệt vào lớp MERN.

> `npm run seed` xóa toàn bộ dữ liệu cũ, kể cả file trong `server/uploads`. Với `MONGO_URI` không phải local (Atlas), lệnh bị chặn trước khi kết nối.

### Biến môi trường `server/.env`

| Biến | Ý nghĩa |
|---|---|
| `PORT` | Cổng API (mặc định 5000) |
| `MONGO_URI` | Chuỗi kết nối MongoDB / Atlas |
| `JWT_SECRET` | Khóa ký JWT |
| `JWT_EXPIRES_IN` | Thời hạn token, ví dụ `7d` |
| `CLIENT_URL` | Origin frontend cho CORS (nhiều origin cách nhau dấu phẩy) |
| `JITSI_DOMAIN` | Máy chủ Jitsi cho họp và gọi video (mặc định `meet.jit.si`) |
| `ORG_EMAIL_DOMAINS` | Đuôi email của trường, nhiều đuôi cách nhau dấu phẩy (mặc định `classroom.edu.vn`). Email có đuôi này vào lớp ngay; email khác là khách, phải chờ giảng viên duyệt |
| `TZ` | Múi giờ hiển thị trong nội dung thông báo, ví dụ `Asia/Ho_Chi_Minh` |
| `ALLOW_REMOTE_SEED` | Để trống. Chỉ đặt `yes` tạm thời trên dòng lệnh khi cả nhóm đồng ý cho `npm run seed` xóa và tạo lại dữ liệu trên Atlas (xem [docs/ATLAS.md](docs/ATLAS.md)) |

Frontend có thêm `client/.env` với `VITE_API_URL` — chỉ cần khi frontend và backend chạy ở 2 domain khác nhau.

## Tính năng

**Xác thực & phân quyền**
- Đăng ký / đăng nhập bằng JWT, mật khẩu băm bcrypt.
- 3 vai trò Admin, Teacher, Student; phân quyền ở backend (`protect`, `authorize`) và frontend (`ProtectedRoute`).
- Tài khoản bị khóa không đăng nhập hay gọi API được (frontend tự đăng xuất).
- **Tài khoản do quản trị viên cấp** (giống tài khoản tổ chức của Teams): admin tạo tài khoản sinh viên / giảng viên ở trang *Người dùng*, đặt mật khẩu ban đầu và sao chép thông tin để gửi cho người dùng.
- **Nhập tài khoản từ Excel**: admin tải file mẫu, điền các cột Họ tên, Email, Vai trò, Mật khẩu (tối đa 200 dòng), bấm *Kiểm tra file* để xem trước dòng hợp lệ và dòng bị bỏ qua kèm lý do (trùng email, email đã có, thiếu họ tên…), rồi *Tạo tài khoản*. Mật khẩu để trống thì hệ thống tự tạo; tạo xong tải được danh sách mật khẩu ban đầu dạng CSV.
- Trang *Đăng ký* chỉ tạo **tài khoản khách** (sinh viên, email ngoài trường). Không tự đăng ký được tài khoản giảng viên hay email có đuôi của trường. Admin được tạo bằng script seed.

**Giảng viên**: CRUD khóa học của mình, mở/đóng ghi danh; **thêm sinh viên vào lớp** bằng tên hoặc email, gửi **link mời**, xóa sinh viên khỏi lớp; đăng tài liệu (file PDF/Office/ZIP…, link video, bài đọc); tạo/sửa/xóa bài tập; xem sinh viên ghi danh kèm tiến độ; xem bài nộp và chấm điểm kèm nhận xét.

**Sinh viên**: xem/tìm kiếm/lọc lớp đang mở, ghi danh / hủy ghi danh hoặc **vào lớp bằng mã lớp / link mời**; xem nội dung và tải tài liệu (chỉ khi đã ghi danh); đánh dấu đã học; nộp bài bằng text và/hoặc file (nộp lại được khi chưa chấm); xem điểm và nhận xét; theo dõi tiến độ.

> Tiến độ = (số tài liệu đã học + số bài tập đã nộp) / (tổng tài liệu + tổng bài tập)

**Quản trị viên**: cấp tài khoản sinh viên / giảng viên, xem toàn bộ người dùng (tài khoản khách có nhãn *Khách*), khóa / mở khóa tài khoản; CRUD danh mục (không xóa được danh mục đang có khóa học).

### Cộng tác realtime (kiểu Microsoft Teams)

Chạy qua **Socket.IO** dùng chung JWT với REST API. Mỗi người dùng ở room `user:<id>`; khi mở một khóa học, client xin vào room `course:<id>` (server kiểm tra quyền).

- **Kênh trong lớp**: mỗi lớp có kênh **Chung** và các kênh do giảng viên tạo (Bài tập, Thảo luận...). Giảng viên đổi tên / mô tả, xóa kênh (không xóa được kênh Chung).
- **Bảng tin kênh**: đăng bài kèm file, `@nhắc tên` thành viên lớp (gợi ý khi gõ `@`), bình luận, thả cảm xúc (👍 ❤️ 😂 😮 👏), giảng viên đăng *thông báo* và ghim bài. Bài mới / sửa / xóa hiện ngay trên máy mọi người không cần tải lại.
- **Mã lớp**: mỗi lớp có mã 6 ký tự (bỏ các ký tự dễ nhầm như O/0, I/1). Sinh viên nhập mã ở trang *Lớp học* để vào lớp, kể cả lớp không mở ghi danh công khai. Giảng viên sao chép hoặc tạo mã mới (mã cũ hết hiệu lực).
- **Thêm sinh viên và link mời** (như thêm thành viên nhóm trong Teams):
  - Giảng viên bấm *Thêm sinh viên* ở tab Sinh viên. Hộp thoại này cũng tự mở ngay sau khi tạo lớp.
  - Gõ tên (không cần dấu) hoặc email để tìm sinh viên chưa ở trong lớp, hoặc dán nhiều email một lúc. Thêm xong, hộp thoại báo kết quả từng người. Người được thêm nhận thông báo, và lớp tự hiện trong trang *Lớp học* của họ.
  - **Link mời** `/join/<mã lớp>` mở trang xem trước lớp kèm nút *Tham gia lớp*. Chưa đăng nhập thì đăng nhập hoặc đăng ký xong được đưa lại đúng link. Đổi mã lớp thì link cũ hết hiệu lực.
  - Giảng viên xóa được sinh viên khỏi lớp. Người bị xóa mất quyền xem lớp ngay và bị đưa ra khỏi room realtime của lớp.
- **Khách phải chờ duyệt** (như khách trong Teams):
  - Tài khoản có email của trường (`ORG_EMAIL_DOMAINS`) vào lớp ngay bằng mã, link mời hoặc nút *Ghi danh*.
  - Tài khoản khách làm các bước đó thì chỉ gửi được **yêu cầu tham gia**. Trang lớp và trang *Lớp học* hiện *Đang chờ duyệt*, khách tự hủy được yêu cầu.
  - Giảng viên thấy số yêu cầu trên tab *Sinh viên* và nhận thông báo. Bấm *Duyệt* thì khách vào lớp ngay, bấm *Từ chối* thì khách nhận thông báo không được duyệt. Giảng viên tự thêm khách bằng *Thêm sinh viên* thì không cần duyệt.
- **Tab Tệp**: gom file tài liệu và file đính kèm bài đăng của mọi kênh vào một danh sách, lọc theo nguồn và tìm theo tên file / người tải lên, bấm để mở kênh chứa bài đăng.
- **Tab Thành viên** (sinh viên đã vào lớp): xem giảng viên và các bạn cùng lớp kèm trạng thái online, tìm theo tên. Chỉ xem; thêm / xóa thành viên vẫn ở tab *Sinh viên* của giảng viên.
- **Chat**: chat 1-1 và nhóm với người học / dạy chung lớp (và quản trị viên). Trạng thái online, "đang nhập...", "đã xem", gửi ảnh / file, số tin chưa đọc, tải tin cũ theo trang. **Trả lời trích dẫn** (bấm vào trích dẫn để nhảy tới tin gốc), **sửa** và **thu hồi** tin của mình, **thả cảm xúc** (👍 ❤️ 😂 😮 😢), `@nhắc tên` trong nhóm. Phím tắt: Enter gửi, ↑ sửa tin cuối, Esc hủy.
- **Gọi video trong chat**: nút *Gọi video* trong cuộc trò chuyện 1-1 hoặc nhóm. Người nhận thấy hộp thoại cuộc gọi đến có chuông (30 giây) với nút Trả lời / Từ chối; trong khung chat có tin "đã bắt đầu cuộc gọi" kèm nút Tham gia.
- **Tìm kiếm**: ô tìm kiếm trên thanh điều hướng, tìm lớp học, bài đăng (cả bình luận), tin nhắn, tệp và mọi người trong phạm vi mình được xem. **Không phân biệt dấu**: gõ "lap trinh" vẫn ra "Lập trình".
- **Hồ sơ và trạng thái**: đổi ảnh đại diện, họ tên, mật khẩu. Trạng thái *Có mặt / Bận / Không làm phiền / Vắng mặt* hiện bằng chấm màu trên ảnh đại diện ở mọi nơi, kèm lời nhắn trạng thái. Khi *Không làm phiền*, không hiện toast, thông báo đẩy hay chuông cuộc gọi.
- **Thông báo (Hoạt động)**: chuông thông báo + toast khi có bài tập mới, được chấm điểm, bị nhắc tên, có bình luận, giảng viên đăng bài, có buổi họp mới, sinh viên vào lớp bằng mã, **sắp hết hạn nộp** (job chạy 15 phút/lần, báo trước 24 giờ cho SV chưa nộp, không gửi trùng). Bật **thông báo đẩy của trình duyệt** trong trang Hồ sơ để nhận thông báo cả khi đang ở tab khác; số chưa đọc hiện trên tiêu đề tab.
- **Trang chủ (tổng quan)**: lời chào kèm một câu tóm tắt việc trong ngày, bài tập cần hoàn thành (giảng viên: bài có bài nộp chờ chấm), lịch học trực tuyến 14 ngày tới (nút *Vào học ngay* khi buổi họp đang diễn ra), lớp đang học / đang dạy kèm tiến độ, và thông báo mới. Mọi số liệu lấy từ API sẵn có.
- **Bài tập**: gom bài tập của mọi lớp. Sinh viên lọc *Cần làm / Đã nộp / Tất cả*, chia nhóm Quá hạn, Sắp đến hạn, Đã nộp chờ chấm, Đã có điểm. Giảng viên lọc *Cần chấm / Chưa đến hạn / Đã qua hạn* và bấm vào bài để mở trang chấm. Lọc theo lớp.
- **Thông báo**: trang riêng chia theo ngày (Hôm nay, Hôm qua...), lọc *Tất cả / Chưa đọc* và theo loại (Bài tập, Bảng tin, Lịch họp, Thành viên), tải thông báo cũ hơn.
- **Lịch**: lịch tháng gộp hạn nộp và buổi họp của mọi lớp mình tham gia (đánh dấu đã nộp / quá hạn). Trên điện thoại mỗi ngày hiện chấm màu, bấm vào ngày để xem chi tiết.
- **Họp trực tuyến**: giảng viên lên lịch buổi họp; thành viên lớp vào phòng video **Jitsi Meet** nhúng trong trang (từ 15 phút trước giờ bắt đầu tới khi kết thúc; giảng viên vào lúc nào cũng được). Tên phòng ngẫu nhiên, chỉ API mới trả về cho người có quyền.
- **Điều khiển lớp trong phòng họp**: giảng viên phụ trách có bảng *Điều khiển lớp* bên cạnh khung video.
  - *Khóa mic sinh viên*: tắt mic mọi sinh viên và không cho tự bật lại.
  - *Chặn chia sẻ màn hình*: dừng chia sẻ đang chạy và không cho chia sẻ tiếp.
  - *Tắt mic tất cả sinh viên* (một lần, sinh viên bật lại được).
  - Danh sách người đang trong phòng, kèm trạng thái mic / chia sẻ màn hình và nút tắt mic hoặc dừng chia sẻ của từng người.
  - Trạng thái khóa lưu trong buổi họp, người vào sau cũng bị áp dụng. Sinh viên thấy nhãn "Giảng viên đang khóa mic"; khi đang khóa thì nút "Mở trong tab mới" bị ẩn với sinh viên.
  - Cách hoạt động: lệnh đi qua API (kiểm tra đúng giảng viên phụ trách) và Socket.IO; khung Jitsi của sinh viên tự tắt mic / dừng chia sẻ bằng Jitsi IFrame API. Vì vậy các khóa **chỉ áp dụng cho người họp ngay trong trang web**, không áp dụng cho người mở Jitsi ở tab riêng (xem lưu ý Jitsi bên dưới).
- **Bảng điểm Excel**: giảng viên xuất bảng điểm cả lớp ra `.xlsx` (mỗi sinh viên một dòng, mỗi bài tập một cột, điểm trung bình thang 10 và tiến độ).
- **Giao diện "vở ô ly"**:
  - Điều hướng chính: Trang chủ, Lớp học, Lịch, Bài tập, Tin nhắn, Thông báo (sinh viên thêm *Điểm số*, admin thêm *Người dùng*, *Danh mục*). Mục *Lớp học* có hai chế độ *Lớp của tôi* và *Khám phá lớp*.
  - Màu chủ đạo xanh mực (`brand`), nền giấy sáng (`canvas`), viền `line`, điểm nhấn vàng bút dạ quang (`chalk`), xanh than (`board`) cho khung đăng nhập. Họa tiết ô ly mờ (class `notebook`) dùng ở logo và khung đăng nhập. Khai báo trong `client/tailwind.config.js` và `client/src/index.css`.
  - Bìa lớp: mỗi lớp có màu riêng (8 màu) và một trong 6 họa tiết (`cover-bubbles`, `cover-rings`, `cover-dots`, `cover-waves`, `cover-stripes`, `cover-grid`), chọn cố định theo id lớp bằng `courseTheme()` trong `CourseCard.jsx`. Dùng ở thẻ lớp, đầu trang lớp và trang mời; thanh tiến độ và tab trong lớp theo màu của lớp.
  - Mỗi mục điều hướng và tiêu đề khối ở Trang chủ có ô icon màu riêng (bảng màu trong `client/src/utils/tones.js`).
  - Font Be Vietnam Pro (dấu tiếng Việt rõ), cỡ chữ cơ bản 15px; icon lucide-react.
  - Component dùng chung trong `client/src/components/ui.jsx`: `PageHeader`, `Section`, `Tabs` (chuyển bằng phím mũi tên), `Segmented`, `Skeleton`/`SkeletonRows`/`SkeletonCards` (trạng thái tải), `Empty` (trạng thái trống có nút hành động), `ErrorState` (lỗi kèm nút *Thử lại*), `Alert`, `ProgressBar`.
  - Trợ năng: link *Bỏ qua, tới nội dung chính*, viền focus rõ khi dùng bàn phím, `aria-current` cho mục đang chọn, nhãn đọc số chưa đọc, màu ảnh đại diện / bìa lớp đủ tương phản với chữ trắng, tôn trọng *giảm chuyển động* của hệ điều hành.
- **Responsive**: máy tính có thanh bên đầy đủ nhãn; máy tính bảng thu thành thanh biểu tượng có nhãn nhỏ; điện thoại dùng thanh tab ở đáy (Trang chủ, Lớp học, Lịch, Bài tập, Tin nhắn) và chuông thông báo trên thanh trên, các mục phụ nằm trong menu tài khoản. Danh sách chat và khung chat tách thành 2 màn hình; tab lớp học cuộn ngang.

> **Lưu ý Jitsi:** máy chủ công khai `meet.jit.si` chỉ dành cho demo — cuộc họp nhúng có thể bị giới hạn thời lượng và người vào đầu tiên có thể phải đăng nhập để làm chủ phòng. Khi dùng thật, tự cài Jitsi hoặc dùng dịch vụ như 8x8 JaaS rồi đặt `JITSI_DOMAIN`. Trang họp có nút "Mở trong tab mới" làm phương án dự phòng.
>
> **Làm chủ phòng khi họp ở tab Jitsi riêng:** bảng *Điều khiển lớp* không quản lý được người mở Jitsi ở tab riêng. Khi đó giảng viên vào phòng trước và bấm đăng nhập (Google / GitHub) trên trang Jitsi để làm chủ phòng (moderator). Sau đó dùng công cụ có sẵn của Jitsi trong danh sách người tham gia: *Tắt tiếng mọi người*, tắt mic hoặc camera từng người, mời ra khỏi phòng. Muốn app tự cấp quyền chủ phòng cho giảng viên thì phải dùng Jitsi tự cài hoặc 8x8 JaaS có xác thực JWT.

## Cơ sở dữ liệu

| Collection | Trường chính |
|---|---|
| User | name, email (unique), password (bcrypt, `select:false`), role ∈ {admin, teacher, student}, isActive, avatar, status ∈ {available, busy, dnd, away}, statusMessage |
| Category | name (unique), description |
| Course | title, description, category → Category, teacher → User, isOpen, code (mã lớp, unique), materials[] {title, type ∈ {pdf, video, text}, url, content, file, fileName, fileSize} |
| Enrollment | student → User, course → Course, completedMaterials[]; unique(student, course) |
| JoinRequest | course → Course, student → User (khách xin vào lớp, chờ duyệt); unique(course, student) |
| Assignment | course → Course, title, description, dueDate, maxScore |
| Submission | assignment → Assignment, student → User, text, file, fileName, score, feedback, submittedAt, gradedAt; unique(assignment, student) |
| Channel | course → Course, name, description, isGeneral (kênh Chung, mỗi lớp 1 kênh), createdBy → User |
| Post | course → Course, channel → Channel, author → User, content, isAnnouncement, pinned, mentions[] → User, file, fileName, reactions[] {user, type}, comments[] {author, content} |
| Conversation | type ∈ {direct, group}, name, directKey (unique — mỗi cặp chỉ 1 chat 1-1), members[] {user, lastReadAt}, lastMessage, callRoom (`select:false`), callStartedAt |
| Message | conversation → Conversation, sender → User, kind ∈ {text, call}, text, file, fileName, replyTo → Message, mentions[] → User, reactions[] {user, type}, editedAt, deletedAt |
| Notification | user → User, type, actor → User, title, body, link, read, dedupeKey (unique — chống gửi trùng) |
| Meeting | course → Course, title, description, startAt, durationMin, createdBy → User, roomName (`select:false`), controls {micLocked, shareLocked} (khóa mic / chặn chia sẻ màn hình của sinh viên) |

Tài liệu được nhúng trong Course vì luôn truy xuất cùng khóa học. Tài liệu loại `pdf` là "tệp tải lên" nói chung (PDF, Office, ZIP...).

## Tài liệu API

Base URL `http://localhost:5000`. Các API (trừ Public) cần header `Authorization: Bearer <token>`. Lỗi trả về `{ "message": "..." }` với mã 400/401/403/404/409/500.

| Method | Endpoint | Mô tả | Quyền |
|---|---|---|---|
| GET | `/api/auth/config` | Đuôi email của trường (`orgDomains`) | Public |
| POST | `/api/auth/register` | Đăng ký tài khoản khách (student, email ngoài trường) | Public |
| POST | `/api/auth/login` | Đăng nhập, trả JWT | Public |
| GET | `/api/auth/me` | Người dùng hiện tại | Đăng nhập |
| GET | `/api/users?role=` | Danh sách người dùng | Admin |
| POST | `/api/users` | Cấp tài khoản (`{ name, email, role: student \| teacher, password }`) | Admin |
| POST | `/api/users/import?dryRun=1` | Nhập tài khoản từ file Excel (multipart `file` .xlsx, tối đa 200 dòng). `dryRun=1` chỉ kiểm tra; trả về `valid`, `skipped` (kèm lý do) và `created` (kèm mật khẩu ban đầu) | Admin |
| GET | `/api/users/import/template` | Tải file Excel mẫu | Admin |
| PATCH | `/api/users/:id/status` | Khóa / mở khóa (`{ isActive }`) | Admin |
| GET | `/api/categories` | Danh sách danh mục | Public |
| POST / PUT / DELETE | `/api/categories[/:id]` | CRUD danh mục | Admin |
| GET | `/api/courses?search=&category=` | Lớp đang mở | Đăng nhập |
| GET | `/api/courses/mine` | Khóa của tôi (student kèm % tiến độ) | Teacher, Student |
| GET | `/api/courses/:id` | Chi tiết khóa học | Đăng nhập |
| POST | `/api/courses` | Tạo khóa học | Teacher, Admin |
| PUT / DELETE | `/api/courses/:id` | Sửa / xóa (kèm dữ liệu liên quan) | Chủ khóa, Admin |
| POST | `/api/courses/:id/materials` | Đăng tài liệu (multipart: `title`, `type`, `file` \| `url` \| `content`) | Chủ khóa, Admin |
| DELETE | `/api/courses/:id/materials/:mid` | Xóa tài liệu | Chủ khóa, Admin |
| GET | `/api/courses/:id/materials/:mid/download` | Tải file tài liệu | Chủ khóa, Admin, SV đã ghi danh |
| POST | `/api/courses/:id/materials/:mid/complete` | Đánh dấu / bỏ đánh dấu đã học | Student |
| GET | `/api/courses/:id/students` | Sinh viên ghi danh (kèm tiến độ) | Chủ khóa, Admin |
| POST / DELETE | `/api/courses/:id/enroll` | Ghi danh (khách: gửi yêu cầu, trả 202) / hủy ghi danh | Student |
| GET | `/api/courses/:courseId/assignments` | Bài tập (student kèm bài nộp của mình) | Chủ khóa, SV đã ghi danh |
| POST | `/api/courses/:courseId/assignments` | Tạo bài tập | Chủ khóa, Admin |
| PUT / DELETE | `/api/assignments/:id` | Sửa / xóa bài tập (kèm bài nộp) | Chủ khóa, Admin |
| POST | `/api/assignments/:id/submissions` | Nộp bài (multipart: `text`, `file`) | Student |
| GET | `/api/assignments/:id/submissions` | Danh sách bài nộp | Chủ khóa, Admin |
| PUT | `/api/submissions/:id/grade` | Chấm điểm (`{ score, feedback }`) | Chủ khóa, Admin |
| GET | `/api/submissions/mine` | Điểm số của tôi | Student |
| GET | `/api/submissions/:id/file` | Tải file bài nộp | SV nộp bài, Chủ khóa, Admin |

**Cộng tác realtime**

| Method | Endpoint | Mô tả | Quyền |
|---|---|---|---|
| GET | `/api/courses/:id/members` | Thành viên lớp (cho @nhắc tên, tab Thành viên) | Chủ khóa, Admin, SV đã ghi danh |
| GET / POST | `/api/courses/:courseId/channels` | Danh sách kênh / tạo kênh (`{ name, description }`) | Thành viên lớp / Chủ khóa, Admin |
| PUT / DELETE | `/api/channels/:id` | Sửa / xóa kênh (kèm bài đăng; không xóa được kênh Chung) | Chủ khóa, Admin |
| POST | `/api/courses/join` | Vào lớp bằng mã (`{ code }`); trả `status`: `joined` (201), `pending` (202, khách chờ duyệt), `enrolled` (200) | Student |
| POST | `/api/courses/:id/code` | Tạo mã lớp mới | Chủ khóa, Admin |
| GET | `/api/courses/join/:code` | Xem trước lớp từ link mời (không trả về mã lớp) | Đăng nhập |
| GET | `/api/courses/:id/candidates?q=` | Tìm sinh viên chưa ở trong lớp để thêm (≥ 2 ký tự, không phân biệt dấu) | Chủ khóa, Admin |
| POST | `/api/courses/:id/members` | Thêm sinh viên (`{ userIds, emails }`, tối đa 100); trả về `added` và `skipped` kèm lý do | Chủ khóa, Admin |
| DELETE | `/api/courses/:id/members/:userId` | Xóa sinh viên khỏi lớp | Chủ khóa, Admin |
| GET | `/api/courses/:id/requests` | Yêu cầu tham gia đang chờ duyệt | Chủ khóa, Admin |
| POST / DELETE | `/api/courses/:id/requests/:userId` | Duyệt / từ chối yêu cầu | Chủ khóa, Admin |
| DELETE | `/api/courses/:id/request` | Sinh viên tự hủy yêu cầu của mình | Student |
| GET | `/api/courses/mine/requests` | Các lớp đang chờ duyệt | Student |
| GET | `/api/courses/:id/files` | Tab Tệp: file tài liệu + file đính kèm bài đăng | Thành viên lớp |
| GET | `/api/courses/:id/grades/export` | Tải bảng điểm Excel (.xlsx) | Chủ khóa, Admin |
| GET | `/api/courses/:courseId/posts?channel=&before=` | Bài ghim + bài mới nhất của một kênh (phân trang) | Thành viên lớp |
| POST | `/api/courses/:courseId/posts` | Đăng bài (multipart: `content`, `channel`, `mentions`, `isAnnouncement`, `file`) | Thành viên lớp |
| PUT / DELETE | `/api/posts/:id` | Sửa (tác giả) / xóa (tác giả, chủ khóa, admin) | |
| PATCH | `/api/posts/:id/pin` | Ghim / bỏ ghim | Chủ khóa, Admin |
| POST | `/api/posts/:id/reactions` | Thả / đổi / bỏ cảm xúc (`{ type }`) | Thành viên lớp |
| POST / DELETE | `/api/posts/:id/comments[/:cid]` | Bình luận / xóa bình luận | Thành viên lớp |
| GET | `/api/posts/:id/file` | Tải file đính kèm | Thành viên lớp |
| GET | `/api/chat/contacts` | Danh bạ (người học / dạy chung lớp) | Đăng nhập |
| GET / POST | `/api/chat/conversations` | Danh sách (kèm số chưa đọc) / tạo chat (`{ userIds, name? }`) | Đăng nhập |
| GET / POST | `/api/chat/conversations/:id/messages` | Tin nhắn (`?before=`) / gửi (multipart: `text`, `file`, `replyTo`, `mentions`) | Thành viên cuộc trò chuyện |
| POST | `/api/chat/conversations/:id/read` | Đánh dấu đã xem | Thành viên cuộc trò chuyện |
| PUT / DELETE | `/api/chat/messages/:id` | Sửa (`{ text }`) / thu hồi tin nhắn | Người gửi |
| POST | `/api/chat/messages/:id/reactions` | Thả / đổi / bỏ cảm xúc (`{ type }`) | Thành viên cuộc trò chuyện |
| GET / POST | `/api/chat/conversations/:id/call` | Lấy phòng gọi video / bắt đầu cuộc gọi (đổ chuông cho người khác) | Thành viên cuộc trò chuyện |
| GET | `/api/chat/unread` | Tổng tin chưa đọc | Đăng nhập |
| GET | `/api/chat/messages/:id/file` | Tải file trong chat | Thành viên cuộc trò chuyện |
| GET | `/api/search?q=` | Tìm lớp, bài đăng, tin nhắn, tệp, mọi người (không phân biệt dấu, ≥ 2 ký tự) | Đăng nhập |
| PUT | `/api/auth/me` | Sửa họ tên, lời nhắn trạng thái | Đăng nhập |
| PUT | `/api/auth/me/status` | Đặt trạng thái (`{ status }`) | Đăng nhập |
| PUT | `/api/auth/me/password` | Đổi mật khẩu (`{ currentPassword, newPassword }`), trả token mới | Đăng nhập |
| POST / DELETE | `/api/auth/me/avatar` | Tải lên (multipart: `avatar`, ≤ 2MB) / xóa ảnh đại diện | Đăng nhập |
| GET | `/api/avatars/:file` | Ảnh đại diện | Public |
| GET | `/api/notifications?before=` | Thông báo + số chưa đọc | Đăng nhập |
| PATCH / POST | `/api/notifications/:id/read`, `/api/notifications/read-all` | Đánh dấu đã đọc | Chủ thông báo |
| GET / POST | `/api/courses/:courseId/meetings` | Danh sách / tạo buổi họp | Thành viên lớp / Chủ khóa, Admin |
| DELETE | `/api/meetings/:id` | Xóa buổi họp | Chủ khóa, Admin |
| GET | `/api/meetings/:id/join` | Lấy phòng Jitsi để vào họp (kèm `controls` đang khóa gì) | Thành viên lớp (đúng giờ) |
| PATCH | `/api/meetings/:id/controls` | Khóa mic / chặn chia sẻ màn hình của sinh viên (`{ micLocked?, shareLocked? }`) | Chủ khóa, Admin |
| POST | `/api/meetings/:id/moderate` | Tắt mic / dừng chia sẻ (`{ action: 'mute' | 'stopShare', userId? }`, không có `userId` = mọi sinh viên) | Chủ khóa, Admin |
| GET | `/api/calendar?from=&to=` | Hạn nộp + buổi họp trong khoảng (≤ 100 ngày) | Đăng nhập |

Sự kiện Socket.IO (server → client): `presence:list`, `presence:statuses`, `presence:update`, `user:updated`, `channel:created`, `channel:updated`, `channel:deleted`, `post:created`, `post:updated`, `post:deleted`, `meeting:created`, `meeting:deleted`, `meeting:controls`, `meeting:moderate`, `meeting:participants` (chỉ giảng viên trong phòng), `chat:conversation`, `chat:message`, `chat:message:updated`, `chat:read`, `chat:typing`, `chat:call`, `notification:new`, `course:membership` (được thêm vào / bị xóa khỏi lớp, được duyệt / từ chối), `course:requests` (có khách xin vào hoặc hủy yêu cầu). Client → server: `course:join`, `course:leave`, `chat:typing`, `meeting:enter`, `meeting:leave`, `meeting:state` (trạng thái mic / chia sẻ lấy từ Jitsi).

File upload **không** được phục vụ tĩnh: mọi lượt tải đều đi qua API để kiểm tra quyền. Giới hạn 20MB/file. Ngoại lệ duy nhất là ảnh đại diện: `/api/avatars/:file` chỉ phục vụ file có tên `avatar-*`, nên các file khác trong `uploads` không bị lộ.

## Triển khai (gợi ý)

Cách đơn giản nhất là 1 dịch vụ Node (Render, Railway...) phục vụ cả API lẫn giao diện:

- Build command: `cd client && npm install --include=dev && npm run build && cd ../server && npm install`
  (`--include=dev` cần thiết vì Vite là devDependency, mà khi `NODE_ENV=production` thì `npm install` bỏ qua devDependencies)
- Start command: `cd server && npm start`
- Biến môi trường: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`

Khi `NODE_ENV=production`, server tự phục vụ `client/dist`. Host cần hỗ trợ WebSocket cho Socket.IO (Render, Railway đều hỗ trợ). Server chạy 1 tiến trình; muốn chạy nhiều tiến trình cần thêm Redis adapter cho Socket.IO. Lưu ý: file trong `server/uploads` sẽ mất khi dịch vụ khởi động lại nếu host không có ổ đĩa lưu trữ lâu dài (persistent disk).
