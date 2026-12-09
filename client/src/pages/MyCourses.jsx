import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { fetchMyCourses } from '../store/courseSlice';
import { useSocketEvent } from '../realtime/SocketProvider';
import { fetchCategories } from '../store/categorySlice';
import CourseCard from '../components/CourseCard';
import ClassesSwitch from '../components/ClassesSwitch';
import {
  Hourglass, KeyRound, LibraryBig, Plus,
} from 'lucide-react';
import {
  Alert, Empty, ErrorState, PageHeader, SkeletonCards,
} from '../components/ui';
import { formatDate } from '../utils/format';

function CreateCourseForm({ onCancel }) {
  const categories = useSelector((s) => s.categories.items);
  const [form, setForm] = useState({ title: '', description: '', category: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/courses', form);
      // Giống Teams: tạo lớp xong mở ngay hộp thoại thêm thành viên
      navigate(`/courses/${data._id}?tab=students&invite=1`);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card animate-page-in mb-5 space-y-4 p-5 sm:p-6">
      <div>
        <h2 className="section-title">Tạo lớp học mới</h2>
        <p className="mt-1 text-sm text-slate-500">Tạo xong, bạn có thể thêm sinh viên hoặc gửi mã lớp cho họ.</p>
      </div>
      <Alert>{error}</Alert>
      <div>
        <label htmlFor="new-course-title" className="label">Tên lớp</label>
        <input id="new-course-title" name="title" className="input" placeholder="Ví dụ: Lập trình Web K15" value={form.title} onChange={onChange} required autoFocus />
      </div>
      <div>
        <label htmlFor="new-course-desc" className="label">Mô tả <span className="font-normal text-slate-400">(không bắt buộc)</span></label>
        <textarea id="new-course-desc" name="description" className="input" rows={3} placeholder="Lớp học về nội dung gì, dành cho ai" value={form.description} onChange={onChange} />
      </div>
      <div>
      <label htmlFor="new-course-cat" className="label">Danh mục</label>
      <select id="new-course-cat" name="category" className="input" value={form.category} onChange={onChange}>
        <option value="">— Chưa phân loại —</option>
        {categories.map((c) => (
          <option key={c._id} value={c._id}>{c.name}</option>
        ))}
      </select>
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Đang tạo...' : 'Tạo lớp học'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

// Sinh viên nhập mã lớp giảng viên gửi để tham gia ngay (kể cả lớp không hiện trong danh sách công khai)
function JoinByCode({ onCancel, onPending }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSent('');
    try {
      // Dán cả link mời cũng được: lấy phần mã sau /join/
      const fromLink = code.match(/\/join\/([A-Z0-9]+)/i);
      const { data } = await api.post('/courses/join', { code: fromLink ? fromLink[1] : code });
      if (data.status === 'pending') {
        // Tài khoản khách: chờ giảng viên duyệt
        setSent(`Đã gửi yêu cầu tham gia lớp ${data.title}. Bạn sẽ nhận thông báo khi giảng viên duyệt.`);
        setCode('');
        setBusy(false);
        onPending?.();
      } else {
        navigate(`/courses/${data.courseId}`);
      }
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card animate-page-in mb-5 space-y-3 p-5 sm:p-6">
      <h2 className="section-title"><label htmlFor="join-code">Tham gia lớp bằng mã</label></h2>
      <p className="text-sm text-slate-500">Nhập mã 6 ký tự hoặc dán link mời giảng viên đã gửi cho bạn.</p>
      <Alert>{error}</Alert>
      <Alert type="success">{sent}</Alert>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="join-code"
          className={`input sm:max-w-xs ${code.length <= 12 ? 'font-mono text-lg uppercase tracking-[0.3em] placeholder:font-sans placeholder:text-sm placeholder:normal-case placeholder:tracking-normal' : ''}`}
          placeholder="Ví dụ: AB12CD"
          value={code}
          maxLength={120}
          onChange={(e) => setCode(e.target.value.length <= 12 ? e.target.value.toUpperCase() : e.target.value)}
          autoFocus
          required
        />
        <button type="submit" className="btn-primary" disabled={busy || code.trim().length < 4}>{busy ? 'Đang tham gia...' : 'Tham gia'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

// Các lớp tài khoản khách đã xin vào, đang chờ giảng viên duyệt
function PendingRequests({ items, onCancelled }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  if (!items.length) return null;

  const cancel = async (r) => {
    setBusyId(r.courseId);
    setError('');
    try {
      await api.delete(`/courses/${r.courseId}/request`);
      onCancelled();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mb-5">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
        <Hourglass className="h-4 w-4 text-amber-600" /> Đang chờ giảng viên duyệt
      </h2>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <ul className="card divide-y divide-line">
        {items.map((r) => (
          <li key={r.courseId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-900">{r.title}</p>
              <p className="text-slate-500">{r.teacher ? `${r.teacher}, ` : ''}gửi ngày {formatDate(r.requestedAt)}</p>
            </div>
            <button type="button" className="btn-ghost px-2.5 py-1 text-slate-600" onClick={() => cancel(r)} disabled={busyId === r.courseId}>
              {busyId === r.courseId ? 'Đang hủy...' : 'Hủy yêu cầu'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function MyCourses() {
  const dispatch = useDispatch();
  const role = useSelector((s) => s.auth.user.role);
  const { items, loading, error } = useSelector((s) => s.courses.mine);
  // ?create=1 / ?join=1 (từ nút trên Trang chủ) mở sẵn biểu mẫu
  const [params, setParams] = useSearchParams();
  const [creating, setCreatingState] = useState(params.get('create') === '1');
  const [joining, setJoiningState] = useState(params.get('join') === '1');
  const clearParams = () => { if (params.toString()) setParams({}, { replace: true }); };
  const setCreating = (v) => { setCreatingState(v); if (!v) clearParams(); };
  const setJoining = (v) => { setJoiningState(v); if (!v) clearParams(); };
  const isTeacher = role === 'teacher';
  const [requests, setRequests] = useState([]);

  const loadRequests = useCallback(() => {
    if (role !== 'student') return;
    api.get('/courses/mine/requests').then(({ data }) => setRequests(data)).catch(() => {});
  }, [role]);
  useEffect(() => { loadRequests(); }, [loadRequests]);

  // Được thêm vào / xóa khỏi lớp, được duyệt / từ chối: danh sách tự cập nhật
  useSocketEvent('course:membership', () => {
    dispatch(fetchMyCourses());
    loadRequests();
  });

  useEffect(() => {
    dispatch(fetchMyCourses());
    if (isTeacher) dispatch(fetchCategories());
  }, [dispatch, isTeacher]);

  return (
    <div>
      <PageHeader
        title="Lớp học"
        subtitle={isTeacher ? 'Các lớp bạn phụ trách giảng dạy.' : 'Các lớp bạn đã tham gia và tiến độ học của bạn.'}
      >
        {isTeacher && !creating && (
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Tạo lớp học</button>
        )}
        {!isTeacher && !joining && (
          <button type="button" className="btn-primary" onClick={() => setJoining(true)}><KeyRound className="h-4 w-4" /> Tham gia bằng mã</button>
        )}
      </PageHeader>
      <div className="mb-5"><ClassesSwitch value="mine" /></div>
      {creating && <CreateCourseForm onCancel={() => setCreating(false)} />}
      {joining && <JoinByCode onCancel={() => setJoining(false)} onPending={loadRequests} />}
      <PendingRequests items={requests} onCancelled={loadRequests} />
      {error ? (
        <ErrorState message={`Không tải được lớp học: ${error}`} onRetry={() => dispatch(fetchMyCourses())} />
      ) : loading && !items.length ? (
        <SkeletonCards />
      ) : items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <CourseCard key={c._id} course={c} showProgress={!isTeacher} />
          ))}
        </div>
      ) : (
        <Empty
          icon={LibraryBig}
          title={isTeacher ? 'Bạn chưa có lớp nào' : 'Bạn chưa vào lớp nào'}
          action={isTeacher
            ? !creating && <button type="button" className="btn-primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Tạo lớp học</button>
            : !joining && <button type="button" className="btn-primary" onClick={() => setJoining(true)}><KeyRound className="h-4 w-4" /> Tham gia bằng mã</button>}
        >
          {isTeacher
            ? 'Tạo lớp đầu tiên rồi gửi mã lớp cho sinh viên.'
            : 'Nhập mã giảng viên gửi, hoặc chọn "Khám phá lớp" để tìm lớp đang mở ghi danh.'}
        </Empty>
      )}
    </div>
  );
}
