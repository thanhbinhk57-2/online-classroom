# Tiếp tục dự án Online Classroom trên máy khác

Ghi chú lúc 22:35 ngày 08/12/2026, cập nhật lúc 17:50 ngày 10/12/2026. Toàn bộ code đã ở trên GitHub: `main` và `dev` đã gộp hết đến PR #42. Trên máy cũ không còn thay đổi nào chưa push. **Mới nhất (10/12):** rà soát toàn bộ repo, chốt phạm vi đồ án, thêm `CLAUDE.md`, soạn thiết kế bảng trắng và quiz trực tiếp `docs/THIET-KE-WHITEBOARD-QUIZ.md` (xem mục 3).

**Bắt đầu nhanh trên máy mới:**
1. Tải `claude-backup-online-classroom.zip` từ Google Drive về rồi giải nén (thành thư mục `claude-backup`).
2. Clone repo và chạy dự án theo **mục 4**.
3. Mở lại đoạn chat với Claude theo **mục 2**, hoặc chỉ cần nói với Claude: "đọc claude-backup/TIEP-TUC.md rồi làm tiếp".
4. Xem việc còn lại ở **mục 5**.

> **Để file zip ở chế độ riêng tư trên Drive**, đừng bật "Bất kỳ ai có đường liên kết". Zip chứa toàn bộ lịch sử chat, email cá nhân và bản sao CSDL. Zip không chứa URI Atlas, mật khẩu Atlas hay `JWT_SECRET` thật.

> File này có trong repo để clone về là đọc được ngay. Lịch sử chat, ghi nhớ của Claude và bản sao CSDL **không** được đưa lên repo, vì repo đang public. Các mục đó nằm trong file `claude-backup-online-classroom.zip`, phải chuyển sang máy mới bằng cách khác (USB, Drive...). Không có file zip thì bỏ qua mục 1, mục 2 và cách B ở mục 4.

## 1. Trong thư mục backup này có gì

| Mục | Nội dung |
|---|---|
| `TIEP-TUC.md` | File này |
| `sessions/12e7e76b-….jsonl` | **Đoạn chat chính với Claude Code**, gồm giai đoạn 2 và 3, nhập tài khoản từ Excel, thiết kế lại giao diện, chuẩn bị dùng chung MongoDB Atlas, điều khiển lớp trong phòng họp, rà soát và chốt phạm vi đồ án, thiết kế whiteboard + quiz (đến 17:50 ngày 10/12) |
| `sessions/8c13e7db-….jsonl` | Phiên bị mất chiều 08/12: plan 8 tính năng, phía server |
| `memory/` | Ghi nhớ của Claude cho dự án này. Hiện có một quy tắc: commit đứng tên Viluoicode, không có dòng co-author Anthropic |
| `data/online-classroom.archive.gz` | Bản sao CSDL demo trên máy cũ (lệnh `mongodump`), tài khoản `@example.com` |
| `data/uploads/` | File đã tải lên trên máy cũ, để chép vào `server/uploads` |
| `tools/` | Các script chụp hình và kiểm thử (xem mục 6) |

## 2. Mở lại đoạn chat và ghi nhớ của Claude

1. Cài Claude Code, đăng nhập, rồi clone dự án (xem mục 4).
2. **Cách dễ nhất:** để dự án đúng đường dẫn cũ `D:\DNTU\NAM4\Hoc Bo Sung\online-classroom`. Khi đó thư mục của Claude có tên giống hệt máy cũ:
   `C:\Users\<tên-user>\.claude\projects\d--DNTU-NAM4-Hoc-Bo-Sung-online-classroom\`
   Nếu dùng đường dẫn khác: mở Claude Code trong thư mục dự án, gõ một câu rồi thoát để Claude tự tạo thư mục. Tên thư mục là đường dẫn dự án, trong đó `:`, `\` và dấu cách đổi thành `-`.
3. Copy `sessions/12e7e76b-….jsonl` vào thư mục đó. Copy cả thư mục `memory/` vào đó (thành `…\memory\MEMORY.md` và `…\memory\commit-author-viluoicode.md`).
4. Mở lại đoạn chat:
   - **Terminal:** chạy `claude --resume` trong thư mục dự án.
   - **VS Code:** mở mục *Past conversations* trong khung Claude Code.

> Không mở lại được thì cũng không sao. Chỉ cần nói với Claude: "đọc claude-backup/TIEP-TUC.md rồi làm tiếp".

## 3. Trạng thái dự án

- **Repo:** https://github.com/thanhbinhk57-2/online-classroom
- **Nhánh:** `main` (`45e13a7`) và `dev` (`c460c6f`) có cùng nội dung (cập nhật 17:50 ngày 10/12). Không có PR nào đang mở.
- **`CLAUDE.md`** ở gốc repo (PR #34): quy tắc bất biến cho agent và phạm vi LÕI / NÊN CÓ / ĐÓNG BĂNG. Claude Code tự đọc file này, nên mọi phiên mới đều phải theo.
- **Quy trình làm việc:**
  1. Tạo nhánh `feature/...` từ `dev`.
  2. Mở PR vào `dev`; người dùng tự merge trên GitHub.
  3. Mở PR từ `dev` vào `main` để gộp.
- **Commit:** đứng tên Viluoicode, không thêm dòng `Co-Authored-By` của Anthropic. Không sửa git config mà truyền tên qua từng lệnh commit:
  ```bash
  GIT_COMMITTER_NAME=Viluoicode GIT_COMMITTER_EMAIL=vilun1705@gmail.com git commit --author="Viluoicode <vilun1705@gmail.com>" -m "..."
  ```

### Các PR đã merge

| PR | Nội dung |
|---|---|
| #1 | Giai đoạn 1: bảng tin lớp, chat, thông báo, lịch, họp Jitsi |
| #2 | Giai đoạn 2: kênh trong lớp, chat nâng cao, gọi video trong chat, mã lớp, tab Tệp, tìm kiếm không dấu, hồ sơ và trạng thái, xuất Excel |
| #3, #4 | README, báo cáo bổ sung; gộp vào `main` |
| #6, #7 | **Giao diện mới:** thanh trái kiểu Teams, tông bảng phấn xanh/vàng, font Be Vietnam Pro, icon lucide-react, thanh tab dưới đáy trên điện thoại |
| #8, #9 | **Thêm sinh viên vào lớp** (tìm theo tên hoặc email, dán nhiều email), **link mời** `/join/<mã>`, xóa sinh viên khỏi lớp |
| #10, #11 | README và báo cáo bổ sung cho giai đoạn 3: chương 6, PDF 21 trang |
| #12, #13 | **Tài khoản do admin cấp, khách chờ duyệt** (xem bên dưới) |
| #14, #15 | Thêm `docs/TIEP-TUC.md` (ghi chú này) vào repo |
| #16, #17 | Báo cáo bổ sung: mục 6.4 về khách chờ duyệt, Hình 16–18, PDF 25 trang |
| #19, #20 | **Nhập tài khoản từ Excel** cho admin (xem bên dưới) |
| #21, #22 | **Thiết kế lại giao diện** "vở ô ly": Trang chủ tổng quan, trang Bài tập, trang Thông báo (xem bên dưới) |
| #24, #25 | Cập nhật `docs/TIEP-TUC.md` trong repo, thêm cách thử nhiều tài khoản |
| #26, #27 | **Dùng chung MongoDB Atlas an toàn** (xem bên dưới) |
| #28, #29 | Cập nhật `docs/TIEP-TUC.md` (mục Atlas) |
| #30, #31 | **Điều khiển lớp trong phòng họp:** giảng viên khóa mic, chặn chia sẻ màn hình của sinh viên (xem bên dưới) |
| #33 | Cập nhật `docs/TIEP-TUC.md` (điều khiển phòng họp, bắt đầu nhanh trên máy mới) |
| #34, #35 | Thêm `CLAUDE.md`: quy tắc cho agent và phạm vi đồ án |
| #36 | Gộp ngược `main` vào `dev` (không có code mới) |
| #37, #38 | Cập nhật `docs/TIEP-TUC.md`: rà soát repo, phạm vi đồ án (bản repo không có ghi chú nội bộ) |
| #41, #42 | Cập nhật `docs/TIEP-TUC.md`: tóm tắt thiết kế bảng trắng và quiz |
| #39, #40 | **Thiết kế bảng trắng realtime và quiz trực tiếp** `docs/THIET-KE-WHITEBOARD-QUIZ.md` (chưa có code, xem bên dưới) |

### Thiết kế bảng trắng và quiz trực tiếp (PR #39, chưa có code)

- File `docs/THIET-KE-WHITEBOARD-QUIZ.md`. **Chỉ làm khi giảng viên xác nhận còn bắt buộc.** Mỗi tính năng là bản tối thiểu, khoảng 2–3 ngày cho một người, không thêm thư viện.
- **Nguyên tắc chung:** ghi qua REST rồi phát qua Socket.IO (giống bảng tin); room riêng có kiểm quyền (giống `meetingPresence.js`); dữ liệu trong MongoDB, không dùng `uploads`, nên trên Atlas chung mọi máy thấy giống nhau.
- **Bảng trắng:**
  - model `Board` và `BoardStroke` (mỗi nét một document; tọa độ theo tỉ lệ 0–1; 2–2000 điểm mỗi nét, tối đa 5000 nét mỗi bảng);
  - API `/api/courses/:courseId/boards`, `/api/boards/:id`, `/api/boards/:id/strokes`;
  - socket: `board:enter` / `board:leave`; `board:drawing` (xem trước khi đang vẽ, volatile, không lưu); `board:stroke`, `board:stroke-removed`, `board:cleared`, `board:updated`;
  - giảng viên khóa bảng (chỉ giảng viên vẽ) và xóa cả bảng; mỗi người chỉ hoàn tác nét của mình; tải PNG.
- **Quiz:**
  - model `Quiz` (questions, status `draft` / `live` / `ended`, phase `lobby` / `question` / `reveal`, `questionEndsAt`) và `QuizAnswer` (unique `quiz + questionIndex + student`);
  - API `start`, `next`, `reveal`, `end`, `answers`, `results`;
  - **`correctIndex` không bao giờ gửi cho sinh viên trước bước reveal**; đồng hồ do server quyết định; không cần hẹn giờ ở server (trang giảng viên gọi `reveal` khi hết giờ);
  - điểm khi trả lời đúng = `round(points × (0,5 + 0,5 × thời gian còn / thời gian câu))`;
  - socket: `quiz:question` (không có đáp án), `quiz:answers` (chỉ giảng viên), `quiz:reveal`, `quiz:ended`, `quiz:started` (room lớp); thêm loại thông báo `quiz`.
- **Thứ tự làm:** model / API / test, rồi realtime, rồi giao diện, rồi seed / README / ảnh. Nhánh `feature/whiteboard` và `feature/live-quiz` tách từ `dev`.
- **Test đã liệt kê sẵn:** 6 test cho bảng trắng, 7 cho quiz; có kịch bản demo bằng 2 trình duyệt.

### Rà soát và phạm vi đồ án (10/12, mới nhất)

**Kết quả rà soát** (chỉ đọc, ở nhánh `dev`):
- **README khớp với code ở hầu hết các mục.** Các chỗ lệch:
  - README ghi "28 test", thực tế là **32**;
  - bảng CSDL dòng Meeting thiếu trường `controls`;
  - sơ đồ thư mục thiếu `JoinRequest`, `realtime/meetingPresence.js`, `client/src/hooks/`, `components/meeting/`;
  - 2 PDF chưa có PR #19, #21, #26, #30; hình chụp còn là giao diện cũ.
- **Đề tài ban đầu "whiteboard realtime + live quiz": KHÔNG có trong code**, cũng không có trong lịch sử git của cả 16 nhánh.
- **`server/.env.example`:** đủ 9 biến mà code đọc.
- **Client:** `npm start` và `npm run dev` đều chạy `vite`, khớp README.
- **Sửa / xóa bài đăng:** kiểm ở server (sửa: tác giả; xóa: tác giả, giảng viên phụ trách, admin). Lỗ nhỏ: người đã rời lớp vẫn sửa / xóa được bài cũ của mình.
- **Socket:** kiểm JWT và tài khoản chưa bị khóa khi kết nối; vào room có kiểm quyền. Hạn chế: kết nối đang mở không bị ngắt khi tài khoản bị khóa hoặc đổi mật khẩu.
- **Upload:** tối đa 20MB, danh sách đuôi được phép; chỉ kiểm đuôi, chưa kiểm MIME. Ảnh đại diện tối đa 2MB, kiểm cả MIME.
- **CI:** chưa có `.github/workflows`.
- **Kiểm tra:** `npm test` đạt 32/32 (phải bật Docker Desktop và `oc-mongo` trước); `npm run build` đạt (cảnh báo bundle 536 kB).

**Người dùng trả lời 5 câu hỏi (10/12):**
1. Còn 1–2 tuần; chấm bằng demo, báo cáo và vấn đáp.
2. Whiteboard + live quiz còn bắt buộc hay không: **chưa rõ, phải hỏi giảng viên**.
3. Nhóm chưa phân công: cần đề xuất chia theo module.
4. Demo: mỗi người chạy local, dùng chung MongoDB Atlas.
5. Báo cáo: cập nhật 2 PDF có sẵn.

**Phạm vi:** đã ghi trong `CLAUDE.md`.
- LÕI: whiteboard + quiz (chỉ khi giảng viên xác nhận); cập nhật 2 PDF; sửa README lệch; demo trên Atlas; mỗi người một module và tự commit.
- NÊN CÓ: CI, kiểm MIME, ngắt socket khi khóa tài khoản, chặn người đã rời lớp sửa bài, thử Jitsi thật, tách bundle.
- ĐÓNG BĂNG: thêm tính năng kiểu Teams, JaaS, Redis, S3, Web Push.

**Lịch khoảng 10 ngày:**
- Ngày 1: hỏi giảng viên, chia việc, cấu hình Atlas.
- Ngày 2–3: mỗi người đọc module của mình.
- Ngày 4–8: làm whiteboard / quiz (mỗi cái 2–3 ngày, dùng Socket.IO có sẵn) hoặc các việc NÊN CÓ; viết báo cáo song song.
- Ngày 9: ngừng sửa code, chạy test và build, tổng duyệt demo.
- Ngày 10: in PDF, tập vấn đáp.

### Điều khiển lớp trong phòng họp (PR #30)

- **Yêu cầu:** người tạo buổi họp (giảng viên) chặn được chia sẻ màn hình của sinh viên và tắt được mic sinh viên.
- **Giới hạn của meet.jit.si:** app không cấp được quyền chủ phòng (moderator) cho giảng viên. Người làm chủ phòng phải đăng nhập Google / GitHub trên trang Jitsi. Khung nhúng còn bị ngắt sau khoảng 5 phút, nên nhóm đang họp ở tab Jitsi riêng. Người dùng đã chọn hướng **"Bảng điều khiển trong app"**, không chọn JaaS / JWT.
- **Server:**
  - `Meeting.controls { micLocked, shareLocked }`;
  - `PATCH /api/meetings/:id/controls` và `POST /api/meetings/:id/moderate { action: mute | stopShare, userId? }`, chỉ giảng viên phụ trách / admin;
  - `server/src/realtime/meetingPresence.js`: room `meeting:<id>` và `meeting-hosts:<id>`; sự kiện `meeting:enter` / `meeting:leave` / `meeting:state`; danh sách người tham gia gửi cho giảng viên;
  - `server/src/utils/meetingStatus.js`: hàm tính trạng thái buổi họp dùng chung.
- **Client:**
  - `hooks/useMeetingControls.js`: khung Jitsi của sinh viên tự `toggleAudio` / `toggleShareScreen` qua IFrame API khi bị ra lệnh hoặc đang khóa; báo rời phòng khi `pagehide`;
  - `components/meeting/HostPanel.jsx`: bảng "Điều khiển lớp" gồm 2 công tắc, nút "Tắt mic tất cả sinh viên", danh sách người trong phòng với nút tắt mic / dừng chia sẻ từng người;
  - `JitsiFrame` thêm prop `onApi`; `MeetingRoom` dựng lại giao diện, sinh viên thấy nhãn đang khóa, và nút "Mở trong tab mới" bị ẩn với sinh viên khi đang khóa.
- **Giới hạn đã ghi trong README:** khóa chỉ áp dụng cho người họp ngay trong trang web. Người mở tab Jitsi riêng thì giảng viên phải làm chủ phòng trên Jitsi.
- **Đã kiểm tra:**
  - `npm test` đạt 32/32 (thêm 4 test);
  - `tools/meeting-socket-check.js` đạt 10/10 mục realtime;
  - `tools/meeting-ui-check.js` đạt 17/17 mục trên Chrome headless, dùng Jitsi giả trong trình duyệt; cả hai chạy với backend 5011 và Vite 5175;
  - build client đạt.
- **Chưa thử với Jitsi thật** (cần mạng, camera và hai máy / hai trình duyệt).
- **Cách thử tay:** mở 2 trình duyệt khác nhau ở `http://localhost:5173`, một tài khoản giảng viên và một tài khoản sinh viên trong cùng lớp. Giảng viên tạo buổi họp bắt đầu ngay, cả hai bấm vào họp, rồi giảng viên dùng bảng *Điều khiển lớp* bên phải.

### Dùng chung MongoDB Atlas (PR #26)

- Nhóm 4 người chuyển sang dùng chung một cluster Atlas M0. Hướng dẫn đầy đủ: `docs/ATLAS.md`.
- `npm run db:check` (`server/src/scripts/db-check.js`): chỉ đọc, in loại DB (Atlas / local), host, tên database, ping, số document từng collection. Không in user/password.
- `server/src/utils/mongoUri.js`: nhận diện Atlas / local, che credentials, giải thích lỗi kết nối bằng tiếng Việt (sai mật khẩu, IP chưa whitelist, thiếu tên database, DNS SRV).
- **`npm run seed` bị chặn** trước khi kết nối nếu `MONGO_URI` không phải local, trừ khi `ALLOW_REMOTE_SEED=yes` (vẫn đếm ngược 5 giây).
- **`npm test` chỉ chạy với MongoDB local**, database có chữ `test`, không bao giờ dùng `MONGO_URI` chính.
- **Quy tắc:** không in, log, commit hay ghi vào file bất kỳ giá trị thật của `MONGO_URI`, mật khẩu, `JWT_SECRET`. Không chạy seed / test khi đang trỏ Atlas. Không sửa `server/.env` của người dùng nếu chưa được đồng ý.
- **Trạng thái lúc ghi chú:** `server/.env` trên máy cũ **vẫn trỏ MongoDB local**, URI Atlas chưa được dán vào, nên chưa kiểm tra trên Atlas thật. Khi `npm run db:check` báo database Atlas TRỐNG thì phải HỎI người dùng trước khi chạy `ALLOW_REMOTE_SEED=yes npm run seed`, chỉ chạy khi họ trả lời "đồng ý".

### Thiết kế lại giao diện (PR #21)

- **Chỉ đổi frontend**, backend giữ nguyên. Mọi trang mới chỉ dùng API sẵn có.
- **Điều hướng:** Trang chủ (`/home`, trang mặc định sau đăng nhập), Lớp học, Lịch, Bài tập (`/assignments`), Tin nhắn, Thông báo (`/notifications`). Sinh viên thêm *Điểm số*; admin thêm *Người dùng*, *Danh mục* và không có mục Bài tập.
  - Máy tính: thanh bên có chữ; máy tính bảng: thanh biểu tượng; điện thoại: thanh tab 5 mục ở đáy, chuông thông báo trên thanh trên, mục phụ trong menu tài khoản.
- **Màu và kiểu:** xanh mực `brand`, nền `canvas`, viền `line`, vàng `chalk`, xanh than `board` (khung đăng nhập). Bìa lớp kẻ ô ly là class `notebook` trong `index.css`. Chữ cơ bản 15px.
- **Trang Chủ:** câu tóm tắt việc trong ngày, bài tập cần làm (giảng viên: bài chờ chấm), lịch họp 14 ngày tới, lớp học, thông báo mới.
- **Bài tập:** hook `useMyAssignments` gọi `/courses/mine` rồi `/courses/:id/assignments` từng lớp. Trạng thái: `todo`, `overdue`, `submitted`, `graded` (sinh viên); `toGrade`, `upcoming`, `done` (giảng viên).
- **Tab Thành viên** (sinh viên, chỉ xem) trong trang lớp, dùng `/courses/:id/members`.
- **Component dùng chung** trong `client/src/components/ui.jsx`: `PageHeader`, `Section`, `Tabs`, `Segmented`, `Skeleton*`, `Empty`, `ErrorState`. File mới: `AssignmentRow`, `NotificationItem`, `ClassesSwitch`, `course/MembersList`, `hooks/useDismiss`, `hooks/useMyAssignments`, `pages/Home`, `pages/Assignments`, `pages/Notifications`.
- Đã chụp 19 trang × 3 cỡ màn hình bằng `tools/uirev.js`, không lỗi console.

### Nhập tài khoản từ Excel (PR #19)

- Trang *Người dùng* → *Nhập từ Excel*: tải file mẫu, chọn file `.xlsx` (tối đa 2MB, 200 dòng), *Kiểm tra file* để xem dòng hợp lệ và dòng bỏ qua kèm lý do, rồi *Tạo N tài khoản*. Tạo xong tải danh sách mật khẩu ban đầu dạng CSV.
- API: `GET /api/users/import/template`, `POST /api/users/import?dryRun=1`. Mã chính: `server/src/services/userImport.js`, `client/src/components/admin/ImportUsers.jsx`.
- **Test:** 28/28 test API qua.

### Tài khoản do admin cấp, khách chờ duyệt (PR #12)

- **Đuôi email của trường:** đặt bằng biến `ORG_EMAIL_DOMAINS` trong `server/.env`, mặc định `classroom.edu.vn`, nhiều đuôi cách nhau dấu phẩy.
- **Admin cấp tài khoản** sinh viên / giảng viên ở trang *Người dùng* → *Cấp tài khoản*: mật khẩu được tạo sẵn, có nút sao chép thông tin để gửi.
- **Trang Đăng ký** chỉ tạo **tài khoản khách** (sinh viên, email ngoài trường). Không tự đăng ký được tài khoản giảng viên hay email có đuôi của trường.
- **Email của trường** vào lớp ngay bằng mã, link mời hoặc nút Ghi danh.
- **Khách** làm các bước đó thì chỉ gửi được yêu cầu tham gia:
  - Khách thấy *Đang chờ duyệt* và tự hủy được yêu cầu.
  - Giảng viên (và admin) thấy số yêu cầu trên tab *Sinh viên*, bấm Duyệt hoặc Từ chối. Khách nhận thông báo ngay.
  - Giảng viên tự thêm khách bằng *Thêm sinh viên* thì không cần duyệt.
- **Ai tạo được lớp:** giảng viên (lớp của mình) và admin. Tài khoản giảng viên chỉ do admin cấp.
- **Phần mã liên quan:**
  - `server/src/utils/orgDomain.js`, model `JoinRequest`;
  - hàm `requestToJoin` và các API `/requests` trong `courseController.js`;
  - `AdminUsers.jsx`, `JoinClass.jsx`, `StudentsTab.jsx`, `MyCourses.jsx`, `CourseDetail.jsx`, `Register.jsx`.
- **Test:** lúc đó 26/26 test API qua.

## 4. Chạy dự án trên máy mới

Cần cài Node.js 18 trở lên (máy cũ dùng v24), Git, Docker Desktop (để chạy MongoDB) và Chrome.

```bash
git clone https://github.com/thanhbinhk57-2/online-classroom.git
cd online-classroom

# MongoDB bằng Docker
docker run -d --name oc-mongo -p 27017:27017 -v oc-mongo-data:/data/db mongo:7

# Backend
cd server
npm install
copy .env.example .env      # rồi đổi JWT_SECRET thành một chuỗi ngẫu nhiên dài
npm run dev                 # API: http://localhost:5000

# Frontend (mở terminal khác)
cd client
npm install
npm start                   # giao diện: http://localhost:5173
```

### Dữ liệu: chọn một trong hai cách

**Cách A: dữ liệu mẫu mới** (khuyên dùng, khớp README).

```bash
cd server
npm run seed     # XÓA toàn bộ dữ liệu cũ và file trong server/uploads, rồi tạo dữ liệu mẫu
```

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | admin@classroom.edu.vn | admin123 |
| Giảng viên | teacher@classroom.edu.vn | teacher123 |
| Sinh viên | student@classroom.edu.vn, ha@classroom.edu.vn | student123 |
| Khách (đang chờ duyệt vào lớp MERN) | khang.do@gmail.com | student123 |

`bao@classroom.edu.vn` là tài khoản đã bị khóa.

**Cách B: dùng lại dữ liệu của máy cũ.** Chạy trong Git Bash, từ thư mục `claude-backup`:

```bash
docker exec -i oc-mongo mongorestore --archive --gzip --drop < data/online-classroom.archive.gz
cp -r data/uploads/. <thư-mục-dự-án>/server/uploads/
```

- Tài khoản trong bản sao là `@example.com`: `teacher@example.com` / `teacher123`, `student@example.com` / `student123`, `ha@example.com` / `student123`.
- Mật khẩu của `admin@example.com` đã bị đổi lúc thử trên máy cũ, nên `admin123` không còn đúng.
- Muốn các tài khoản này là người của trường (vào lớp không cần duyệt), thêm dòng `ORG_EMAIL_DOMAINS=example.com` vào `server/.env`.

### Kiểm thử và thử nhiều người cùng lúc

- `cd server && npm test`: mong đợi **32/32** test qua. Test dùng CSDL riêng `online-classroom-test`.
- **Thử nhiều người không cần deploy.** Mọi tài khoản dùng chung một backend và một CSDL trên máy bạn, nên lớp, bài đăng, tin nhắn tự đồng bộ giữa các cửa sổ.
  - **Mỗi tài khoản một trình duyệt hoặc một cửa sổ ẩn danh**, ví dụ Chrome thường cho giảng viên, cửa sổ ẩn danh cho sinh viên, Edge cho khách. Token đăng nhập lưu trong `localStorage` của trình duyệt, nên 2 tab trong cùng một trình duyệt luôn là **cùng một người**: đăng nhập tài khoản thứ hai ở tab mới thì tab cũ cũng thành tài khoản đó.
  - **Mọi cửa sổ mở cùng một địa chỉ** `http://localhost:5173`. Cổng khác (ví dụ 5175 của các script thử) là server khác, CSDL khác, nên không thấy lớp của nhau.
  - **Tài khoản phải đang mở** (không bị khóa ở trang *Người dùng*). Email ngoài đuôi `ORG_EMAIL_DOMAINS` là khách: nhập mã lớp xong chỉ ở trạng thái *Đang chờ duyệt* cho tới khi giảng viên bấm Duyệt ở tab *Sinh viên*.
  - Các bước: giảng viên mở lớp, xem **mã lớp** ở đầu trang lớp (hoặc *Sao chép link mời*) → sinh viên ở cửa sổ khác vào *Lớp học* → *Tham gia bằng mã* → nhập mã. Email của trường vào ngay; khách chờ duyệt.
- **GitHub Pages (github.io) không chạy được dự án này**: Pages chỉ phục vụ file tĩnh, không chạy được Node/Express, MongoDB hay Socket.IO. Chỉ cần deploy khi người ở máy khác ngoài mạng của bạn cần vào; khi đó đưa backend lên Render / Railway / VPS, CSDL lên MongoDB Atlas, frontend lên Vercel / Netlify (hoặc chính backend phục vụ `client/dist`).
- Thử với điện thoại cùng wifi: chạy `npx vite --host` trong `client`, rồi mở `http://<IP máy>:5173`.
- Link mời lấy theo tên miền đang mở. Chỉ cần deploy khi người ở ngoài mạng của bạn cần vào.

## 5. Việc còn lại

**Ưu tiên tiếp theo (từ 10/12):**
- [ ] **Hỏi giảng viên** whiteboard + live quiz còn bắt buộc không. Câu trả lời quyết định có làm hai tính năng này hay không.
- [ ] **Chốt cách chia module** với nhóm. Mỗi người tự commit và mở PR bằng tài khoản GitHub của mình.
- [ ] Nếu giảng viên nói **bắt buộc**: thiết kế rồi làm bản tối thiểu cho whiteboard (khung vẽ theo lớp, nét vẽ qua room `course:<id>`, lưu ảnh chụp bảng) và live quiz (giảng viên mở câu hỏi, sinh viên trả lời, bảng xếp hạng trực tiếp), có kiểm quyền và test. Thiết kế đã có sẵn ở `docs/THIET-KE-WHITEBOARD-QUIZ.md` (PR #39); làm theo 4 bước trong đó.
- [ ] **Sửa README lệch** (số test, bảng Meeting, sơ đồ thư mục).
- [ ] **CI GitHub Actions** chạy `npm test` và `npm run build` (NÊN CÓ).

**Việc trước đó:**
- [x] **Báo cáo bổ sung đã có phần PR #12** (09/12):
  - mục 6.4 kèm Hình 16–18;
  - bảng API, bảng socket, bảng CSDL, phần bảo mật, kiểm thử 26/26, hạn chế, kết luận;
  - Hình 13 chụp lại vì dòng cuối trang đăng nhập đã đổi;
  - PDF in lại, 25 trang.
- [x] **Điều khiển phòng họp** đã merge (PR #30, #31).
- [ ] **Thử điều khiển phòng họp với Jitsi thật** bằng 2 trình duyệt (giảng viên + sinh viên); xem cách thử ở mục 3.
- [ ] **Dán URI Atlas vào `server/.env`** (comment dòng local), chạy `npm run db:check`; gửi `MONGO_URI` + `JWT_SECRET` cho 3 bạn qua tin nhắn riêng; thêm IP vào Atlas Network Access; cập nhật Render nếu đã deploy.
- [ ] **Báo cáo bổ sung chưa có** phần nhập tài khoản từ Excel (PR #19), giao diện mới (PR #21), dùng chung Atlas (PR #26) và điều khiển phòng họp (PR #30). Hình trong `docs/img` vẫn là giao diện cũ (tông bảng phấn xanh lá), cần chụp lại rồi in lại PDF.
- [x] **`docs/TIEP-TUC.md` trong repo** đã đồng bộ lúc 17:55 ngày 10/12 (gồm mục thiết kế whiteboard + quiz, nhánh và PR đến #42). Một số ghi chú nội bộ của nhóm chỉ nằm trong bản backup, không có trong repo.
- [ ] **Trang bìa báo cáo bổ sung:** thêm họ tên, MSSV, giảng viên vào khối `<section class="cover">`.
- [ ] **Thử tay** với 2 hoặc 3 trình duyệt:
  - gọi video trong chat (chuông, nút Trả lời, vào phòng Jitsi);
  - thông báo đẩy;
  - khách xin vào lớp và giảng viên duyệt.
- [ ] **Hướng phát triển** (mục 11 của báo cáo bổ sung): Web Push qua Service Worker, Redis adapter, lưu file lên S3, gửi email mời thật.

## 6. Công cụ trong thư mục `tools/`

Các script chỉ cần Node 24 và Chrome. Chúng điều khiển Chrome headless qua DevTools, dùng WebSocket có sẵn trong Node.

| Script | Công dụng |
|---|---|
| `shots.js`, `shots2.js` | Chụp hình cho báo cáo vào `docs/img`. Lệnh: `node tools/shots2.js <thư-mục-client> <docs/img> <thư-mục-profile-tạm>` |
| `review.js` | Chụp nhanh nhiều trang để tự xem lại giao diện. Lệnh: `node tools/review.js <thư-mục-ảnh> [lọc]`. Đổi cổng frontend bằng biến môi trường `WEB` |
| `rseed.js`, `mkflow.js`, `flowpages.txt` | Chạy thử luồng khách chờ duyệt trên CSDL riêng `online-classroom-review`, với backend cổng 5011 và frontend cổng 5175 |
| `vite.review.config.js` | Cấu hình Vite tạm: cổng 5175, chuyển `/api` sang backend 5011. Chép vào `client/` khi cần, chạy `npx vite --config vite.review.config.js`, xong thì xóa (đừng commit). Backend thử: `PORT=5011 MONGO_URI=mongodb://127.0.0.1:27017/online-classroom-review node server.js` trong `server/` |
| `rep.js` | Thay chuỗi trong file: `node rep.js <file> <patch>`, patch gồm các khối `<<<<`, `====`, `>>>>`. Dùng vì máy không có Python |
| `pdfpages.js` | Chụp từng trang PDF để kiểm tra ngắt trang |
| `smoke.js` | Giả lập 2 người dùng qua Socket.IO để kiểm tra realtime |
| `uiseed.js` | Tạo dữ liệu thử phong phú (4 lớp, bài tập quá hạn / sắp hạn / đã chấm, buổi họp đang diễn ra, thông báo) trong CSDL `online-classroom-review`. Tài khoản `student@classroom.edu.vn` / `student123`, `teacher@classroom.edu.vn` / `teacher123`, `admin@classroom.edu.vn` / `admin123`. In ra ID lớp `c1` |
| `uirev.js` | Chụp 19 trang với 3 vai trò, in lỗi console. Lệnh: `C1=<id lớp> node tools/uirev.js <thư-mục-ảnh> [lọc] [desktop|mobile|tablet|both|all]` |
| `kbd.js` | Bấm Tab trên Trang chủ và chụp để kiểm tra viền focus |
| `meeting-socket-check.js` | Kiểm tra realtime của phòng họp (10 mục): vào / rời phòng, danh sách người tham gia, lệnh tắt mic, khóa, phân quyền. Cần backend tạm cổng 5011 với `MONGO_URI=mongodb://127.0.0.1:27017/oc-meeting-review-test ORG_EMAIL_DOMAINS=test.vn`. Script tự tạo rồi xóa CSDL thử |
| `meeting-ui-check.js` | Thử giao diện phòng họp trên Chrome headless (17 mục), thay Jitsi bằng bản giả trong trình duyệt. Cần thêm Vite tạm cổng 5175 (`vite.review.config.js`). Lệnh: `node tools/meeting-ui-check.js <thư-mục-ảnh>` |
| `mm.ps1` | Ghép vài ảnh điện thoại cạnh nhau: `powershell -File mm.ps1 -dir <thư-mục> -out <file.jpg> -names "a,b,c"` |

**Trước khi chạy trên máy mới:**
- Sửa các ID và mã lớp ở đầu file (`COURSE`, `DIRECT`, `COURSE2`, `CODE2`). Seed lại thì ID khác.
- Script đang đăng nhập bằng tài khoản `@example.com`. Dùng dữ liệu mẫu mới (cách A) thì đổi sang `@classroom.edu.vn`.

**In báo cáo ra PDF:**

```bash
"C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu --no-pdf-header-footer ^
  --print-to-pdf="docs\Bao_cao_bo_sung_Cong_tac_Teams.pdf" "file:///<đường-dẫn-tuyệt-đối>/docs/Bao_cao_bo_sung_Cong_tac_Teams.html"
```

## 7. Ghi chú kỹ thuật cần nhớ

- **Thiết kế whiteboard + quiz** nằm ở `docs/THIET-KE-WHITEBOARD-QUIZ.md`. Làm thì bám đúng file đó; đổi thiết kế thì sửa file đó trong cùng PR.
- **Trước khi chạy `npm test`:** bật Docker Desktop và `docker start oc-mongo`. Nếu chưa bật, test báo `ECONNREFUSED 127.0.0.1:27017`.
- **`npm run seed`** xóa sạch CSDL và file trong `server/uploads`. Muốn thử mà không mất dữ liệu thì dùng CSDL riêng, như `tools/rseed.js`.
- **Đuôi dòng:** file trong repo lẫn lộn CRLF và LF. Script thay chuỗi phải chuẩn hóa về LF trước, nếu không sẽ thay hụt mà không báo lỗi. `rep.js` đã tự làm việc này.
- **Vite:** sửa `tailwind.config.js` mà giao diện báo lỗi class lạ (ví dụ `bg-brand-600`) thì tắt và chạy lại `npm start`.
- **Cuộc gọi:** server chỉ đổ chuông lại khi cuộc gọi trước đã quá 2 phút (`CALL_DEDUPE_MS` trong `chatController.js`).
- **Sự kiện socket về lớp:**
  - `course:membership`: được thêm vào hoặc xóa khỏi lớp, được duyệt hoặc bị từ chối;
  - `course:requests`: có khách xin vào hoặc hủy yêu cầu, gửi cho giảng viên.
- **Không làm phiền:** khi đặt trạng thái này, không có toast, thông báo đẩy hay chuông cuộc gọi, nhưng thông báo vẫn được lưu.
- **Ảnh đại diện:** `/api/avatars/:file` là route công khai duy nhất phục vụ file, và chỉ trả file tên `avatar-*`.
- **Đổi nhánh git** lúc server đang chạy `npm run dev`: server tự khởi động lại và từ chối kết nối vài giây.
- **Điều khiển phòng họp chỉ có tác dụng trong khung Jitsi nhúng trong trang.** Trên `meet.jit.si`, app không cấp được quyền chủ phòng; khung nhúng bị ngắt sau khoảng 5 phút. Người họp ở tab Jitsi riêng thì giảng viên phải đăng nhập làm chủ phòng trên Jitsi. Muốn bỏ hết giới hạn này thì dùng Jitsi tự cài hoặc 8x8 JaaS có JWT (người dùng chưa chọn hướng này).
- **Trạng thái khóa phòng họp** lưu trong `Meeting.controls`; danh sách người đang trong phòng chỉ nằm trong bộ nhớ server (khởi động lại thì client tự vào lại khi kết nối lại).
