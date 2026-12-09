# Dùng chung MongoDB Atlas cho cả nhóm

Tài liệu này dành cho 4 thành viên nhóm khi chuyển từ MongoDB local trên từng máy sang **một database Atlas dùng chung**.

## 1. Atlas là gì, vì sao dùng chung

- **MongoDB Atlas** là MongoDB chạy trên mạng do MongoDB quản lý. Nhóm dùng gói miễn phí **M0** (512 MB).
- Trước đây mỗi máy có một MongoDB riêng. Lớp học, tài khoản, bài đăng tạo trên máy A thì máy B không thấy.
- Khi cả nhóm trỏ `MONGO_URI` vào cùng một database Atlas, mọi máy thấy **cùng một dữ liệu**. Ai tạo lớp, giao bài, nhắn tin thì người khác chạy app trên máy mình cũng thấy, và bản deploy (nếu có) cũng dùng chung dữ liệu đó.
- Đổi lại, **một người xóa dữ liệu là cả nhóm mất**. Vì vậy repo có các chốt chặn ở mục 4.

## 2. Thành viên mới: 4 bước

1. **Nhận URI qua tin nhắn riêng.** Người quản lý cluster gửi riêng cho bạn chuỗi `MONGO_URI` và `JWT_SECRET`. Không dán các chuỗi này vào nhóm chat, issue, PR hay bất kỳ file nào được commit.
2. **Dán vào `server/.env`.** Chưa có file thì `copy .env.example .env` trong thư mục `server`. Sửa thành:
   ```env
   # MONGO_URI=mongodb://127.0.0.1:27017/online-classroom
   MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/online-classroom?retryWrites=true&w=majority
   JWT_SECRET=<chuỗi nhận trong tin nhắn riêng>
   ```
   Chú ý phần `/online-classroom` ngay trước dấu `?`. Thiếu phần này thì dữ liệu rơi vào database tên `test`, cả nhóm sẽ không thấy của nhau.
   `server/.env` đã nằm trong `.gitignore`, không bị commit.
3. **Kiểm tra kết nối:**
   ```bash
   cd server
   npm run db:check
   ```
   Kết quả đúng sẽ có `Loại: MongoDB Atlas`, `Database: online-classroom`, độ trễ ping và số document của từng collection. Script chỉ đọc, không sửa dữ liệu, và không in user/password.
4. **Chạy app như bình thường:**
   ```bash
   npm run dev          # trong server/, log có dòng "MongoDB đã kết nối (Atlas): ..."
   # terminal khác
   cd client && npm start
   ```

Nếu bước 3 báo lỗi, xem mục 6.

## 3. Chuyển qua lại Atlas và local

Trong `server/.env` chỉ để **một** dòng `MONGO_URI` có hiệu lực, dòng kia đặt `#` ở đầu:

```env
# Dùng Atlas chung
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/online-classroom?retryWrites=true&w=majority
# MONGO_URI=mongodb://127.0.0.1:27017/online-classroom

# Hoặc dùng local (thử nghiệm thoải mái, không ảnh hưởng ai)
# MONGO_URI=mongodb+srv://...
MONGO_URI=mongodb://127.0.0.1:27017/online-classroom
```

- Đổi xong thì khởi động lại server (`npm run dev` tự khởi động lại khi sửa code, nhưng **không** tự đọc lại `.env`).
- Chạy `npm run db:check` để chắc đang trỏ đúng chỗ.
- Dữ liệu hai bên độc lập: tài khoản tạo trên local không có trên Atlas và ngược lại.
- Muốn thử những thứ có thể làm hỏng dữ liệu (seed, xóa lớp hàng loạt, thử nhập Excel nhiều lần...) thì chuyển sang local trước.

## 4. Lệnh NGUY HIỂM

| Lệnh | Vì sao nguy hiểm | Chốt chặn trong repo |
|---|---|---|
| `npm run seed` | Xóa **toàn bộ** 13 collection (tài khoản, lớp, bài tập, bài nộp, tin nhắn...) rồi tạo lại dữ liệu mẫu. Xóa luôn file trong `server/uploads` của máy đang chạy. Trên Atlas, cả nhóm mất hết dữ liệu. | Nếu `MONGO_URI` không phải local, seed **dừng trước khi kết nối** và báo lỗi, chưa xóa gì. Chỉ chạy khi có `ALLOW_REMOTE_SEED=yes`; khi đó vẫn in host + tên database và đếm ngược 5 giây để kịp Ctrl+C. |
| `npm test` | Gọi `dropDatabase()` trước và sau khi chạy test, tức là xóa sạch database test. | Test **không đọc** `server/.env`, không bao giờ dùng `MONGO_URI` chính. Test chỉ dùng `MONGO_URI_TEST` (mặc định `mongodb://127.0.0.1:27017/online-classroom-test`) và dừng ngay nếu URI không phải local, trùng `MONGO_URI`, hoặc tên database không có chữ `test`. Muốn chạy test cần MongoDB local (Docker). |

### Khởi tạo dữ liệu mẫu trên Atlas (chỉ một lần, một người)

Database Atlas mới tạo thì trống. Nếu cả nhóm muốn bắt đầu bằng dữ liệu mẫu (tài khoản demo trong README), **một người** chạy, sau khi đã báo cả nhóm:

```bash
cd server
npm run db:check                          # xác nhận đúng cluster, đúng database, đang trống
ALLOW_REMOTE_SEED=yes npm run seed        # Git Bash
# PowerShell: $env:ALLOW_REMOTE_SEED="yes"; npm run seed; Remove-Item Env:ALLOW_REMOTE_SEED
```

- **Không** ghi `ALLOW_REMOTE_SEED=yes` vào `server/.env`, để trống như `.env.example`.
- Không seed lại khi đã có dữ liệu thật của nhóm.

## 5. Giới hạn cần biết

- **File upload không nằm trên Atlas.** Tài liệu PDF, file đính kèm bài đăng, bài nộp, ảnh đại diện, file gửi trong chat được lưu trong thư mục `server/uploads` **của máy chạy server lúc tải lên**. Database chỉ lưu tên file. Hệ quả:
  - Bạn A tải file lên trên máy A thì bạn B (chạy server trên máy B) thấy bài đăng nhưng bấm tải file sẽ lỗi 404.
  - Bản deploy trên **Render gói free** không có ổ đĩa lâu dài: file tải lên **mất mỗi khi dịch vụ khởi động lại** (deploy mới, ngủ sau 15 phút không dùng rồi thức dậy...).
  - Muốn file dùng chung thật sự cần lưu lên dịch vụ lưu trữ (Cloudinary, S3, Google Cloud Storage...). Đây là hướng phát triển, chưa làm.
- **Gói M0:** 512 MB, chia sẻ tài nguyên, đủ cho đồ án. Không có sao lưu tự động. Muốn giữ một bản thì chạy `mongodump --uri "<MONGO_URI>"` trên máy mình, và **không** commit file dump.
- **Nhắc lịch họp / hạn nộp:** mỗi server đang chạy đều có job nhắc hạn nộp 15 phút một lần. Nhiều máy chạy cùng lúc không tạo thông báo trùng, vì thông báo có khóa chống trùng (`dedupeKey`).
- **Realtime (chat, thông báo tức thời) chỉ trong cùng một server.** Hai người chạy hai server khác nhau trên hai máy vẫn thấy dữ liệu của nhau sau khi tải lại trang, nhưng không nhận tin nhắn / thông báo tức thời của nhau. Muốn thử realtime nhiều người thì cùng vào một server: cùng một máy, hoặc máy chủ trong cùng wifi (`npx vite --host`), hoặc bản deploy.

## 6. Xử lý sự cố

`npm run db:check` và `npm run dev` in thông báo tiếng Việt cho các lỗi sau:

| Thông báo | Cách sửa |
|---|---|
| Sai tên đăng nhập hoặc mật khẩu | Kiểm tra user / password trong Atlas: **Database Access** (đây là user của database, không phải tài khoản đăng nhập trang Atlas). Mật khẩu có ký tự đặc biệt `@ : / ? # [ ] %` thì phải mã hóa URL, ví dụ `@` thành `%40`. Đơn giản nhất là đặt lại mật khẩu chỉ gồm chữ và số. |
| Không kết nối được tới cluster (thường do IP) | Atlas: **Network Access** → *Add IP Address* → *Add Current IP Address*. Nhóm hay đổi mạng (nhà, trường, 4G) thì thêm `0.0.0.0/0` (cho mọi IP, vẫn cần user/password). Mạng trường / công ty có thể chặn cổng 27017: thử phát wifi từ điện thoại. |
| MONGO_URI thiếu tên database | Thêm `/online-classroom` ngay trước dấu `?`. |
| Không tra được địa chỉ cluster qua DNS (SRV) | Kiểm tra tên cluster trong URI và kết nối Internet. Một số DNS nhà mạng chặn bản ghi SRV: đổi DNS máy sang `8.8.8.8` hoặc `1.1.1.1`, hoặc trên Atlas chọn *Connect* → *Drivers* rồi lấy chuỗi dạng `mongodb://` (standard connection string). |
| MongoDB local chưa chạy | Đang trỏ local mà chưa bật MongoDB: bật Docker Desktop rồi `docker start oc-mongo`. |
| Log ghi `MongoDB local` dù đã dán URI Atlas | `.env` còn dòng `MONGO_URI` local chưa comment, hoặc dán sai file (phải là `server/.env`), hoặc chưa lưu file. Chạy lại `npm run db:check` để xem. |
| Đăng nhập được trên máy này nhưng máy khác báo token không hợp lệ | `JWT_SECRET` khác nhau giữa các máy: đặt giống nhau cả nhóm. |

## 7. Khi đã deploy (Render...)

- Trên Render: **Environment** → sửa `MONGO_URI` thành URI Atlas và `JWT_SECRET` giống nhóm → lưu, dịch vụ tự deploy lại.
- Trong Atlas **Network Access** phải cho phép IP của Render. Render free không có IP cố định nên thường dùng `0.0.0.0/0`.
- Không đặt `ALLOW_REMOTE_SEED` trên Render.

## 8. Nếu URI bị lộ

Ví dụ lỡ dán vào nhóm chat hay commit lên repo (repo đang **public**):

1. Atlas → **Database Access** → đổi mật khẩu database user ngay (hoặc xóa user, tạo user mới).
2. Gửi URI mới cho cả nhóm qua tin nhắn riêng, cập nhật `server/.env` từng máy và trên Render.
3. Nếu đã commit: xóa khỏi file và commit lại vẫn chưa đủ, vì chuỗi cũ còn trong lịch sử git. Mật khẩu cũ phải coi như đã lộ, nên bước 1 là bắt buộc.
