# Thiết kế: Bảng trắng realtime và Quiz trực tiếp

Bản nháp ngày 10/12/2026, chưa có code. Chỉ làm khi giảng viên xác nhận hai tính năng này còn bắt buộc (xem phần *Phạm vi* trong `CLAUDE.md`). Mỗi tính năng là bản tối thiểu, ước khoảng 2–3 ngày cho một người.

Thiết kế bám theo các mẫu đã có trong repo để dễ làm và dễ giải thích khi vấn đáp:

- **Ghi dữ liệu qua REST, phát realtime qua Socket.IO.** Giống bảng tin: `postController` lưu bài rồi gọi `emitToCourse`. Nhờ vậy, phân quyền dùng lại `protect`, `authorize`, `assertManage`, `assertCanView`, và test viết được bằng Supertest.
- **Vào room có kiểm quyền.** Giống `realtime/meetingPresence.js`: room riêng cho từng bảng hoặc từng quiz; server kiểm thành viên lớp trước khi cho vào.
- **Dữ liệu nằm trong MongoDB, không dùng `server/uploads`.** Khi cả nhóm dùng chung Atlas, bảng và kết quả quiz hiện giống nhau trên mọi máy. File upload thì không như vậy (xem `docs/ATLAS.md`).
- **Không thêm thư viện mới.** Bảng trắng dùng `<canvas>` của trình duyệt.

---

## 1. Bảng trắng realtime

### 1.1 Chức năng

- Mỗi lớp có nhiều bảng, nằm ở tab mới **Bảng trắng** trong trang lớp. Giảng viên tạo, đổi tên, xóa bảng.
- Thành viên lớp mở bảng và thấy nét vẽ của người khác ngay khi họ đang vẽ.
- **Công cụ:** bút, tẩy, 6 màu, 3 cỡ nét, hoàn tác nét của chính mình, tải ảnh PNG.
- **Giảng viên:** *Xóa cả bảng* và *Chỉ giảng viên vẽ* (khóa bảng). Khi khóa, sinh viên chỉ xem được.
- Ngoài phạm vi bản tối thiểu: chữ, hình khối, chèn ảnh, nhiều trang trong một bảng, con trỏ của người khác.

### 1.2 Dữ liệu

```js
// server/src/models/Board.js
{
  course:    { type: ObjectId, ref: 'Course', required: true, index: true },
  title:     { type: String, required: true, trim: true, maxlength: 120 },
  locked:    { type: Boolean, default: false },   // true: chỉ giảng viên phụ trách / admin được vẽ
  createdBy: { type: ObjectId, ref: 'User', required: true },
}, { timestamps: true }

// server/src/models/BoardStroke.js: mỗi nét vẽ một document
{
  board:  { type: ObjectId, ref: 'Board', required: true },
  author: { type: ObjectId, ref: 'User', required: true },
  tool:   { type: String, enum: ['pen', 'eraser'], default: 'pen' },
  color:  { type: String, match: /^#[0-9a-f]{6}$/i, default: '#1f2937' },
  size:   { type: Number, enum: [2, 5, 12], default: 5 },
  points: { type: [Number], required: true },     // [x1, y1, x2, y2, ...], mỗi số trong [0, 1]
}, { timestamps: true }
// index: { board: 1, _id: 1 }
```

**Lý do tách `BoardStroke` thành collection riêng:** một document MongoDB tối đa 16MB. Nhúng mọi nét vào `Board` thì bảng vẽ lâu sẽ chạm giới hạn. Tách riêng còn giúp thêm hoặc xóa một nét mà không phải ghi lại cả bảng.

**Tọa độ:** lưu theo tỉ lệ 0–1, làm tròn 4 chữ số thập phân. Bảng luôn có khung tỉ lệ 16:9, nên trên màn hình to hay nhỏ nét vẽ vẫn ở cùng vị trí.

**Giới hạn để tránh lạm dụng:**
- mỗi nét có 2–2000 điểm (4–4000 số);
- mỗi bảng tối đa 5000 nét;
- body JSON của server đang giới hạn 1MB, một nét 2000 điểm chỉ khoảng 30KB.

### 1.3 API

| Method | Endpoint | Mô tả | Quyền |
|---|---|---|---|
| GET | `/api/courses/:courseId/boards` | Danh sách bảng của lớp | Thành viên lớp |
| POST | `/api/courses/:courseId/boards` | Tạo bảng `{ title }` | Chủ khóa, Admin |
| GET | `/api/boards/:id` | Bảng kèm toàn bộ nét (theo `_id` tăng dần) | Thành viên lớp |
| PATCH | `/api/boards/:id` | Đổi `{ title?, locked? }` | Chủ khóa, Admin |
| DELETE | `/api/boards/:id` | Xóa bảng và các nét của bảng | Chủ khóa, Admin |
| POST | `/api/boards/:id/strokes` | Thêm một nét `{ tool, color, size, points }`, trả nét có `_id` | Thành viên lớp; bảng khóa thì chỉ Chủ khóa, Admin |
| DELETE | `/api/boards/:id/strokes/:strokeId` | Hoàn tác (xóa một nét) | Tác giả nét, Chủ khóa, Admin |
| DELETE | `/api/boards/:id/strokes` | Xóa cả bảng | Chủ khóa, Admin |

Mọi quyền kiểm ở server:
- dùng `getCourseOr404`, `assertCanView`, `assertManage` trong `utils/access.js`;
- `authorize('teacher', 'admin')` ở route cho các thao tác quản lý;
- kiểm hình dạng `points` (mảng số chẵn phần tử, mỗi số trong [0, 1]) trước khi lưu.

### 1.4 Realtime

| Sự kiện | Chiều | Dữ liệu | Ghi chú |
|---|---|---|---|
| `board:enter` | client → server, có ack | `boardId` | Kiểm thành viên lớp rồi cho vào room `board:<id>`. Ack trả `{ ok, locked }` |
| `board:leave` | client → server | `boardId` | Cũng tự rời khi mất kết nối |
| `board:drawing` | client → server → người khác | `{ boardId, tempId, tool, color, size, points }` | **Xem trước khi đang vẽ**, không lưu. Client gửi mỗi 40ms phần điểm mới. Server chỉ chuyển tiếp nếu socket đã ở room đó và bảng không khóa (hoặc là giảng viên). Gửi kiểu `volatile` (mất gói cũng không sao) |
| `board:stroke` | server → room | nét đã lưu | Phát sau `POST /strokes`. Client thay nét xem trước `tempId` bằng nét thật |
| `board:stroke-removed` | server → room | `{ boardId, strokeId }` | Sau hoàn tác |
| `board:cleared` | server → room | `{ boardId }` | Sau xóa cả bảng |
| `board:updated` | server → room | `{ boardId, title, locked }` | Sau đổi tên hoặc khóa |
| `board:created`, `board:deleted` | server → room lớp `course:<id>` | bảng / `{ _id }` | Để tab *Bảng trắng* tự cập nhật |

**Code realtime:** đặt trong `server/src/realtime/boardRoom.js` theo mẫu `meetingPresence.js`, gồm hàm `register(io, socket)` và `boardRoom(id)`. `io.js` gọi `register` và xuất thêm `emitToBoard(id, event, payload)`.

**Khi kết nối lại:** client gọi lại `GET /api/boards/:id` để lấy đủ nét, phòng trường hợp bị lỡ sự kiện lúc mất mạng.

### 1.5 Giao diện

- **Tab trong trang lớp:** `client/src/components/course/BoardsTab.jsx` hiện danh sách bảng (tên, người tạo, cập nhật lúc). Giảng viên có nút *Tạo bảng*. Bấm vào bảng thì mở trang riêng.
- **Trang `/boards/:id`:** `client/src/pages/BoardRoom.jsx` gồm thanh công cụ ở trên và khung 16:9 ở giữa.
- **Hook `client/src/hooks/useBoard.js`:**
  - tải nét, vào / rời room, nhận sự kiện;
  - giữ danh sách nét và các nét đang xem trước;
  - vẽ lại canvas khi có thay đổi.
- **Vẽ:**
  - dùng Pointer Events nên chạy được với chuột, màn hình cảm ứng và bút;
  - khung có `touch-action: none` để vuốt không cuộn trang;
  - nét tẩy vẽ bằng `globalCompositeOperation = 'destination-out'`;
  - nền trắng đặt bằng CSS, không vẽ lên canvas, để tẩy không ra nền đen;
  - tải PNG: vẽ nền trắng lên một canvas tạm rồi `toBlob`.
- **Hoàn tác:** xóa nét cuối cùng **của chính mình** (gọi `DELETE /strokes/:strokeId`). Không hoàn tác nét của người khác.
- **Trạng thái:**
  - đang tải: khung xám;
  - bảng trống: chữ mờ "Bắt đầu vẽ";
  - bảng khóa (với sinh viên): nhãn "Chỉ giảng viên đang vẽ" và ẩn công cụ;
  - mất kết nối: nhãn "Đang kết nối lại".

### 1.6 Test (Supertest, thêm vào `server/test/api.test.js`)

1. Giảng viên tạo bảng; sinh viên không tạo được (403); người ngoài lớp không xem được (403).
2. Sinh viên thêm nét; nét sai hình dạng bị từ chối (400): số lẻ phần tử, số ngoài [0, 1], quá 4000 số.
3. Bảng khóa: sinh viên thêm nét bị 403, giảng viên vẫn thêm được.
4. Hoàn tác: tác giả xóa được nét của mình; sinh viên khác không xóa được nét đó (403); giảng viên xóa được.
5. Xóa cả bảng: chỉ giảng viên; xong thì `GET` trả 0 nét.
6. Xóa bảng thì các nét của bảng cũng bị xóa.

**Thử realtime:** dùng script kiểu `meeting-socket-check.js` (có trong backup của nhóm). Cần kiểm:
- người ngoài lớp không vào được room;
- `board:drawing` không tới người ngoài room;
- bảng khóa thì sinh viên gửi `board:drawing` bị bỏ qua.

---

## 2. Quiz trực tiếp

### 2.1 Chức năng

Giống Kahoot nhưng tối giản:

- **Soạn quiz:** giảng viên soạn ở tab mới **Quiz** của lớp. Mỗi câu một lựa chọn đúng, 2–4 đáp án, thời gian 10–120 giây, điểm tối đa (mặc định 1000).
- **Chạy quiz:** giảng viên bấm *Bắt đầu*, sinh viên trong lớp nhận thông báo và vào màn hình chơi. Mỗi câu đi qua các bước:
  1. Giảng viên bấm *Câu tiếp theo*, mọi người thấy câu hỏi và đồng hồ đếm ngược.
  2. Sinh viên chọn đáp án, mỗi câu chỉ được trả lời một lần.
  3. Giảng viên thấy số người đã chọn từng đáp án, cập nhật trực tiếp.
  4. Hết giờ hoặc giảng viên bấm *Hiện đáp án*: mọi người thấy đáp án đúng, biểu đồ số người chọn và top 5.
- **Kết thúc:** giảng viên bấm *Kết thúc*, mọi người thấy bảng xếp hạng cuối. Kết quả lưu lại; giảng viên xem bảng điểm từng sinh viên, sinh viên xem điểm và hạng của mình.
- **Điểm:** trả lời đúng được `round(điểm tối đa × (0,5 + 0,5 × thời gian còn lại / thời gian câu))`, tức trả lời nhanh thì nhiều điểm hơn. Sai hoặc không trả lời được 0.
- Ngoài phạm vi bản tối thiểu: nhiều đáp án đúng, câu tự luận, ảnh trong câu hỏi, xáo câu, xuất Excel (để NÊN CÓ), sửa quiz khi đang chạy.

### 2.2 Dữ liệu

```js
// server/src/models/Quiz.js
{
  course:    { type: ObjectId, ref: 'Course', required: true, index: true },
  title:     { type: String, required: true, trim: true, maxlength: 200 },
  createdBy: { type: ObjectId, ref: 'User', required: true },
  questions: [{
    text:         { type: String, required: true, maxlength: 500 },
    options:      { type: [String], validate: (v) => v.length >= 2 && v.length <= 4 },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    timeLimitSec: { type: Number, default: 20, min: 10, max: 120 },
    points:       { type: Number, default: 1000, min: 100, max: 2000 },
  }],                                    // 1–30 câu
  status:       { type: String, enum: ['draft', 'live', 'ended'], default: 'draft' },
  currentIndex: { type: Number, default: -1 },      // -1: đã bắt đầu, chưa ra câu nào
  phase:        { type: String, enum: ['lobby', 'question', 'reveal'], default: 'lobby' },
  questionEndsAt: { type: Date, default: null },
  startedAt: Date, endedAt: Date,
}, { timestamps: true }

// server/src/models/QuizAnswer.js
{
  quiz:          { type: ObjectId, ref: 'Quiz', required: true },
  questionIndex: { type: Number, required: true },
  student:       { type: ObjectId, ref: 'User', required: true },
  choice:        { type: Number, required: true, min: 0, max: 3 },
  correct:       { type: Boolean, required: true },
  score:         { type: Number, required: true },
}, { timestamps: true }
// unique: { quiz: 1, questionIndex: 1, student: 1 }: chặn trả lời hai lần ngay ở tầng CSDL
```

**Quy tắc quan trọng nhất:** `correctIndex` **không bao giờ được gửi cho sinh viên trước bước hiện đáp án**. Viết hàm `serializeForStudent(quiz)` trong controller để bỏ `correctIndex` của mọi câu và chỉ trả câu đang chạy. Có test riêng cho quy tắc này (mục 2.6).

**Đồng hồ do server quyết định:**
- `questionEndsAt` được tính ở server;
- câu trả lời đến sau `questionEndsAt + 1 giây` bị từ chối;
- client chỉ hiển thị đếm ngược. Mỗi sự kiện gửi kèm `serverNow` để client bù lệch giờ giữa máy mình và server.

**Không cần hẹn giờ ở server.** Khi hết giờ, trang của giảng viên tự gọi `POST /reveal`, và giảng viên cũng bấm tay được. Server khởi động lại thì không mất trạng thái, vì mọi thứ nằm trong MongoDB.

### 2.3 API

| Method | Endpoint | Mô tả | Quyền |
|---|---|---|---|
| GET | `/api/courses/:courseId/quizzes` | Danh sách quiz. Sinh viên chỉ thấy quiz `live` / `ended` | Thành viên lớp |
| POST | `/api/courses/:courseId/quizzes` | Tạo quiz `{ title, questions }` | Chủ khóa, Admin |
| GET | `/api/quizzes/:id` | Giảng viên: đầy đủ. Sinh viên: trạng thái hiện tại (không có đáp án đúng nếu chưa hiện) và câu trả lời của mình | Thành viên lớp |
| PUT | `/api/quizzes/:id` | Sửa `{ title, questions }`, **chỉ khi còn `draft`** | Chủ khóa, Admin |
| DELETE | `/api/quizzes/:id` | Xóa quiz và câu trả lời | Chủ khóa, Admin |
| POST | `/api/quizzes/:id/start` | `draft` → `live`, `phase = lobby`; báo cho cả lớp | Chủ khóa, Admin |
| POST | `/api/quizzes/:id/next` | Sang câu tiếp: `currentIndex + 1`, `phase = question`, đặt `questionEndsAt` | Chủ khóa, Admin |
| POST | `/api/quizzes/:id/reveal` | `phase = reveal`, trả đáp án đúng, số người chọn, top 5 | Chủ khóa, Admin |
| POST | `/api/quizzes/:id/end` | `live` → `ended`, trả bảng xếp hạng cuối | Chủ khóa, Admin |
| POST | `/api/quizzes/:id/answers` | Trả lời `{ questionIndex, choice }`; trả `{ accepted: true }`, không cho biết đúng sai trước khi hiện đáp án | Sinh viên đã ghi danh |
| GET | `/api/quizzes/:id/results` | Giảng viên: bảng điểm từng sinh viên. Sinh viên: điểm, hạng của mình và top 5 | Thành viên lớp; sinh viên chỉ khi `ended` |

`POST /answers` kiểm theo thứ tự, và mọi bước đều ở server:
1. Là sinh viên đã ghi danh.
2. Quiz đang `live` và `phase = question`.
3. `questionIndex` đúng câu đang chạy.
4. Chưa hết giờ.
5. `choice` nằm trong số đáp án.
6. Chưa trả lời câu này; trùng thì index unique báo lỗi và trả 409.

### 2.4 Realtime

| Sự kiện | Chiều | Dữ liệu | Ghi chú |
|---|---|---|---|
| `quiz:enter` | client → server, có ack | `quizId` | Kiểm thành viên lớp, vào room `quiz:<id>`. Giảng viên vào thêm `quiz-hosts:<id>`. Ack trả trạng thái hiện tại (đã lọc theo vai trò) |
| `quiz:leave` | client → server | `quizId` | Cũng tự rời khi mất kết nối |
| `quiz:started` | server → room lớp `course:<id>` | `{ quizId, title }` | Hiện thanh "Quiz đang diễn ra, vào ngay" trong trang lớp. Thêm thông báo loại `quiz` (xem 2.5) |
| `quiz:question` | server → `quiz:<id>` | `{ index, total, text, options, timeLimitSec, endsAt, serverNow }` | **Không có `correctIndex`** |
| `quiz:answers` | server → `quiz-hosts:<id>` | `{ index, counts: [n0, n1, ...], answered, total }` | Chỉ giảng viên nhận. Phát sau mỗi câu trả lời |
| `quiz:reveal` | server → `quiz:<id>` | `{ index, correctIndex, counts, top: [{ name, score }] }` | Mỗi sinh viên tự xem đúng / sai và điểm của mình bằng `GET /api/quizzes/:id` |
| `quiz:ended` | server → `quiz:<id>` | `{ top, total }` | |
| `quiz:participants` | server → `quiz-hosts:<id>` | `{ count, names }` | Giảng viên thấy ai đang trong phòng chờ |

**Code realtime:** đặt trong `server/src/realtime/quizRoom.js`, theo cùng mẫu với `boardRoom.js`.

**Ai được nhận đáp án:** `quiz:question` và `quiz:reveal` chỉ gửi vào room đã kiểm quyền. Dù vậy, vẫn coi mọi dữ liệu gửi xuống client là sinh viên đọc được, nên đáp án chỉ xuất hiện ở `quiz:reveal`.

### 2.5 Giao diện

- **Tab trong trang lớp:** `client/src/components/course/QuizzesTab.jsx`.
  - Giảng viên: danh sách quiz kèm trạng thái *Nháp / Đang diễn ra / Đã kết thúc*, nút *Tạo quiz*, *Sửa*, *Bắt đầu*, *Xem kết quả*.
  - Sinh viên: quiz đang diễn ra (nút *Vào chơi*) và quiz đã kết thúc (điểm của mình).
- **Soạn quiz:** `client/src/components/quiz/QuizEditor.jsx`. Thêm, xóa, sắp xếp câu; mỗi câu có 2–4 ô đáp án, nút chọn đáp án đúng, thời gian, điểm. Kiểm dữ liệu trước khi lưu; server vẫn kiểm lại.
- **Trang `/quizzes/:id`:** `client/src/pages/QuizRoom.jsx`, hiển thị theo vai trò.
  - **Giảng viên:** câu hỏi, đồng hồ, biểu đồ số người chọn cập nhật trực tiếp, `x / y người đã trả lời`, nút *Hiện đáp án*, *Câu tiếp theo*, *Kết thúc*. Hợp với chiếu lên màn hình lớp.
  - **Sinh viên:** câu hỏi và 2–4 nút đáp án lớn (dễ bấm trên điện thoại). Đã chọn thì khóa nút và hiện "Đã gửi". Khi hiện đáp án, thấy mình đúng hay sai, điểm câu này và tổng điểm.
  - **Phòng chờ:** "Chờ giảng viên ra câu hỏi", hiện số người đang chờ.
  - **Kết thúc:** bảng xếp hạng top 5 và hạng của mình.
- **Hook `client/src/hooks/useQuiz.js`:** vào / rời room, nhận sự kiện, tính đồng hồ theo `endsAt` và độ lệch `serverNow`.
- **Thông báo:**
  - thêm `'quiz'` vào `TYPES` trong `server/src/models/Notification.js`;
  - thêm vào nhóm phù hợp trong `NOTIFICATION_TYPES` (`client/src/components/NotificationItem.jsx`);
  - thêm icon trong `ICONS`.
- **Trợ năng:**
  - đáp án là `<button>` có thứ tự A, B, C, D, chọn được bằng bàn phím;
  - không phân biệt đáp án chỉ bằng màu, mà có thêm chữ cái và biểu tượng;
  - đồng hồ có `aria-live="polite"`, đọc mỗi 10 giây.

### 2.6 Test (Supertest)

1. Giảng viên tạo quiz; dữ liệu sai bị 400 (1 đáp án, 5 đáp án, `correctIndex` ngoài phạm vi, 0 câu); sinh viên không tạo được (403).
2. **Sinh viên không thấy `correctIndex`** ở `GET /api/quizzes/:id` và ở danh sách, trong mọi trạng thái trước khi hiện đáp án.
3. Không sửa được quiz khi đã `live` (400).
4. Chuỗi đầy đủ: `start` → `next` → 2 sinh viên trả lời (một đúng, một sai) → `reveal` trả đúng `counts` và `top` → `end`.
5. Trả lời hai lần cùng câu bị 409. Trả lời sai `questionIndex`, sau khi hết giờ (sửa `questionEndsAt` về quá khứ trong test), hoặc khi đang `reveal` đều bị 400.
6. Người ngoài lớp không trả lời được (403); giảng viên lớp khác không điều khiển được quiz (403).
7. Điểm: trả lời đúng ngay khi ra câu được gần điểm tối đa, sai được 0; tổng điểm trong `results` khớp.

**Thử realtime:**
- sinh viên không nhận `quiz:answers`;
- `quiz:question` không có `correctIndex`;
- người ngoài lớp không vào được room.

---

## 3. File cần thêm / sửa

| Phần | Bảng trắng | Quiz trực tiếp |
|---|---|---|
| Model | `models/Board.js`, `models/BoardStroke.js` | `models/Quiz.js`, `models/QuizAnswer.js` |
| Controller | `controllers/boardController.js` | `controllers/quizController.js` |
| Route | `routes/boardRoutes.js`; thêm 2 dòng `/:courseId/boards` vào `routes/courseRoutes.js`; gắn `/api/boards` trong `app.js` | `routes/quizRoutes.js`; thêm 2 dòng `/:courseId/quizzes` vào `courseRoutes.js`; gắn `/api/quizzes` trong `app.js` |
| Realtime | `realtime/boardRoom.js`; `io.js` gọi `register` và xuất `emitToBoard` | `realtime/quizRoom.js`; `io.js` gọi `register` và xuất `emitToQuiz`, `emitToQuizHosts` |
| Client | `components/course/BoardsTab.jsx`, `pages/BoardRoom.jsx`, `hooks/useBoard.js` | `components/course/QuizzesTab.jsx`, `components/quiz/QuizEditor.jsx`, `pages/QuizRoom.jsx`, `hooks/useQuiz.js` |
| Nối vào app | Tab `boards` trong `pages/CourseDetail.jsx`, route `/boards/:id` trong `App.jsx` | Tab `quizzes`, route `/quizzes/:id`, thông báo loại `quiz` |
| Dữ liệu mẫu | `seed.js`: 1 bảng có vài nét (seed chỉ chạy với MongoDB local) | `seed.js`: 1 quiz nháp 3 câu, 1 quiz đã kết thúc có kết quả |
| Tài liệu | README: tính năng, bảng CSDL, bảng API, sự kiện socket | như trên |

Khi xóa lớp (`courseController.deleteCourse`), nhớ xóa luôn bảng, nét, quiz và câu trả lời của lớp đó.

## 4. Thứ tự làm đề xuất

Mỗi tính năng một nhánh tách từ `dev` (`feature/whiteboard`, `feature/live-quiz`), mở PR vào `dev` khi xong từng bước:

1. Model, controller, route và test API. Chưa cần giao diện; `npm test` phải đạt.
2. Realtime (room, sự kiện), thử bằng script socket.
3. Giao diện tab và trang riêng.
4. Seed, README, ảnh chụp cho báo cáo.

Báo xong phải kèm output thật của `cd server && npm test` và `cd client && npm run build` (quy tắc trong `CLAUDE.md`).

## 5. Kịch bản demo (2 trình duyệt)

**Bảng trắng:**
1. Giảng viên tạo bảng "Sơ đồ MERN" và vẽ.
2. Sinh viên ở trình duyệt khác thấy nét hiện ra ngay, rồi vẽ thêm.
3. Giảng viên bật *Chỉ giảng viên vẽ*: công cụ của sinh viên biến mất.
4. Hoàn tác một nét, tải ảnh PNG.

**Quiz trực tiếp:**
1. Giảng viên mở quiz 3 câu và bấm *Bắt đầu*; sinh viên nhận thông báo và vào phòng chờ.
2. Ra câu 1: hai sinh viên trả lời, màn hình giảng viên thấy biểu đồ tăng dần.
3. Hiện đáp án và top 5.
4. Hết 3 câu, bảng xếp hạng cuối. Giảng viên mở *Xem kết quả*.

Lưu ý khi demo trên Atlas chung: mọi máy thấy cùng bảng và cùng quiz, vì dữ liệu nằm trong MongoDB chứ không ở `server/uploads`.
