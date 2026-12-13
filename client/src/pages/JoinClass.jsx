import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CircleAlert, Hourglass, LogIn, Send, UserRound, UsersRound,
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useSocketEvent } from '../realtime/SocketProvider';
import { courseColor, courseInitials, courseTheme } from '../components/CourseCard';
import { Alert, Loading } from '../components/ui';

// Trang mở từ link mời /join/:code: xem trước lớp rồi bấm tham gia (giống link mời nhóm của Teams)
export default function JoinClass() {
  const { code } = useParams();
  const navigate = useNavigate();
  const role = useSelector((s) => s.auth.user.role);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [joinError, setJoinError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get(`/courses/join/${encodeURIComponent(code)}`)
    .then(({ data }) => setInfo(data))
    .catch((err) => setError(errorMessage(err))), [code]);

  useEffect(() => { load(); }, [load]);

  // Giảng viên duyệt / từ chối khi đang mở trang: cập nhật ngay
  useSocketEvent('course:membership', ({ courseId }) => {
    if (info && String(courseId) === String(info.courseId)) load();
  });

  const join = async () => {
    setBusy(true);
    setJoinError('');
    try {
      const { data } = await api.post('/courses/join', { code });
      if (data.status === 'pending') {
        setInfo((i) => ({ ...i, pending: true }));
        setBusy(false);
      } else {
        navigate(`/courses/${data.courseId}`, { replace: true });
      }
    } catch (err) {
      setJoinError(errorMessage(err));
      setBusy(false);
    }
  };

  const cancelRequest = async () => {
    setBusy(true);
    setJoinError('');
    try {
      await api.delete(`/courses/${info.courseId}/request`);
      setInfo((i) => ({ ...i, pending: false }));
    } catch (err) {
      setJoinError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="card mx-auto mt-8 max-w-md p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
          <CircleAlert className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-lg font-bold text-slate-900">Không mở được link mời</h1>
        <p className="mt-1 text-sm text-slate-500">{error}. Hãy xin giảng viên link mới hoặc nhập mã lớp.</p>
        <Link to="/my-courses" className="btn-primary mt-5">Nhập mã lớp</Link>
      </div>
    );
  }
  if (!info) return <Loading />;

  const isMember = info.enrolled || info.canManage;

  return (
    <div className="mx-auto mt-4 max-w-md sm:mt-10">
      <div className="card overflow-hidden">
        <div className={`${courseTheme(info.courseId).pattern} px-6 pb-6 pt-7 text-center text-white`} style={{ backgroundColor: courseColor(info.courseId) }}>
          <div className="flex justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-xl font-bold shadow-sm" style={{ color: courseColor(info.courseId) }} aria-hidden="true">
              {courseInitials(info.title)}
            </span>
          </div>
          <p className="mt-4 text-sm font-medium text-white/85">{isMember ? 'Lớp học của bạn' : 'Bạn được mời tham gia lớp'}</p>
          <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">{info.title}</h1>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-white/85">
            <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" /> {info.teacher?.name}</span>
            <span className="inline-flex items-center gap-1.5"><UsersRound className="h-3.5 w-3.5" /> {info.memberCount} sinh viên</span>
          </p>
        </div>
        <div className="space-y-4 p-6">
          {info.description && <p className="line-clamp-4 text-center text-sm text-slate-600">{info.description}</p>}
          <Alert>{joinError}</Alert>
          {isMember ? (
            <>
              <p className="text-center text-sm text-slate-500">
                {info.canManage ? 'Bạn đang quản lý lớp này.' : 'Bạn đã ở trong lớp này.'}
              </p>
              <Link to={`/courses/${info.courseId}`} className="btn-primary w-full py-2.5">Vào lớp</Link>
            </>
          ) : role === 'student' && info.pending ? (
            <>
              <div className="flex gap-3 rounded-lg bg-chalk-soft p-3 text-sm text-slate-700">
                <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p>Đã gửi yêu cầu. Khi {info.teacher?.name || 'giảng viên'} duyệt, bạn sẽ nhận thông báo và vào được lớp.</p>
              </div>
              <button type="button" className="btn-outline w-full" onClick={cancelRequest} disabled={busy}>Hủy yêu cầu</button>
            </>
          ) : role === 'student' && info.needsApproval ? (
            <>
              <p className="text-center text-sm text-slate-500">Bạn đang dùng tài khoản khách nên giảng viên cần duyệt trước khi bạn vào lớp.</p>
              <button type="button" className="btn-primary w-full py-2.5" onClick={join} disabled={busy}>
                <Send className="h-4 w-4" /> {busy ? 'Đang gửi...' : 'Gửi yêu cầu tham gia'}
              </button>
            </>
          ) : role === 'student' ? (
            <button type="button" className="btn-primary w-full py-2.5" onClick={join} disabled={busy}>
              <LogIn className="h-4 w-4" /> {busy ? 'Đang tham gia...' : 'Tham gia lớp'}
            </button>
          ) : (
            <p className="rounded-lg bg-slate-50 p-3 text-center text-sm text-slate-600">
              Chỉ tài khoản sinh viên mới tham gia lớp bằng link mời. Bạn đang đăng nhập bằng tài khoản {role === 'teacher' ? 'giảng viên' : 'quản trị'}.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
