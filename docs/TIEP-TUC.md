# Tiếp tục dự án Online Classroom trên máy khác

Ghi chú lúc 22:35 ngày 08/12/2026. Toàn bộ code đã được push lên GitHub, và `main` đã gộp hết từ `dev`. Trên máy cũ không còn thay đổi nào chưa push.

> File này có trong repo để clone về là đọc được ngay. Lịch sử chat, ghi nhớ của Claude và bản sao CSDL **không** được đưa lên repo, vì repo đang public. Các mục đó nằm trong file `claude-backup-online-classroom.zip`, phải chuyển sang máy mới bằng cách khác (USB, Drive...). Không có file zip thì bỏ qua mục 1, mục 2 và cách B ở mục 4.

## 1. Trong thư mục backup này có gì

| Mục | Nội dung |
|---|---|
| `TIEP-TUC.md` | File này |
| `sessions/12e7e76b-….jsonl` | **Đoạn chat chính với Claude Code**, gồm giai đoạn 2 và 3, đến hết hôm nay |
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
- **Nhánh:** `main` (`2e76232`) và `dev` (`9e7a084`) có cùng nội dung.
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

### Tính năng mới nhất (PR #12): tài khoản do admin cấp, khách chờ duyệt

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
- **Test:** 26/26 test API qua (sau khi thêm nhập Excel: 28/28).

### Nhập tài khoản từ Excel (09/12)

- Ở trang *Người dùng* → *Nhập từ Excel*: tải file mẫu, chọn file `.xlsx`, bấm *Kiểm tra file* để xem trước (chưa tạo gì), rồi *Tạo N tài khoản*.
- Cột nhận diện theo tiêu đề, không phân biệt dấu: Họ tên, Email, Vai trò, Mật khẩu. Tối đa 200 dòng mỗi lần. Mật khẩu để trống thì hệ thống tự tạo.
- Dòng lỗi bị bỏ qua kèm lý do: thiếu họ tên, email sai, trùng email trong file, email đã có tài khoản, vai trò lạ, mật khẩu dưới 6 ký tự.
- Tạo xong, bấm *Tải danh sách mật khẩu (.csv)*. Danh sách chỉ hiện một lần.
- **Phần mã liên quan:** `server/src/services/userImport.js`, route `/api/users/import` trong `userRoutes.js`, `client/src/components/admin/ImportUsers.jsx`.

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

- `cd server && npm test`: mong đợi **28/28** test qua. Test dùng CSDL riêng `online-classroom-test`.
- Thử nhiều người không cần deploy: mỗi trình duyệt (hoặc cửa sổ ẩn danh) là một người, ví dụ Chrome thường, Chrome ẩn danh và Edge. Các tab trong cùng một trình duyệt dùng chung một tài khoản.
- Thử với điện thoại cùng wifi: chạy `npx vite --host` trong `client`, rồi mở `http://<IP máy>:5173`.
- Link mời lấy theo tên miền đang mở. Chỉ cần deploy khi người ở ngoài mạng của bạn cần vào.

## 5. Việc còn lại

- [x] **Báo cáo bổ sung đã có phần PR #12** (09/12):
  - mục 6.4 kèm Hình 16–18;
  - bảng API, bảng socket, bảng CSDL, phần bảo mật, kiểm thử 26/26, hạn chế, kết luận;
  - Hình 13 chụp lại vì dòng cuối trang đăng nhập đã đổi;
  - PDF in lại, 25 trang.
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
| `rep.js` | Thay chuỗi trong file: `node rep.js <file> <patch>`, patch gồm các khối `<<<<`, `====`, `>>>>`. Dùng vì máy không có Python |
| `pdfpages.js` | Chụp từng trang PDF để kiểm tra ngắt trang |
| `smoke.js` | Giả lập 2 người dùng qua Socket.IO để kiểm tra realtime |

**Trước khi chạy trên máy mới:**
- Sửa các ID và mã lớp ở đầu file (`COURSE`, `DIRECT`, `COURSE2`, `CODE2`). Seed lại thì ID khác.
- Script đang đăng nhập bằng tài khoản `@example.com`. Dùng dữ liệu mẫu mới (cách A) thì đổi sang `@classroom.edu.vn`.

**In báo cáo ra PDF:**

```bash
"C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu --no-pdf-header-footer ^
  --print-to-pdf="docs\Bao_cao_bo_sung_Cong_tac_Teams.pdf" "file:///<đường-dẫn-tuyệt-đối>/docs/Bao_cao_bo_sung_Cong_tac_Teams.html"
```

## 7. Ghi chú kỹ thuật cần nhớ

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
