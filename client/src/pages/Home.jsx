import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell, BellOff, CalendarDays, CalendarX2, ClipboardCheck, ClipboardList, FolderTree, KeyRound, LibraryBig,
  Plus, UserCog, Video,
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { fetchMyCourses, fetchOpenCourses } from '../store/courseSlice';
import { markNotificationRead } from '../store/notificationSlice';
import useMyAssignments from '../hooks/useMyAssignments';
import AssignmentRow from '../components/AssignmentRow';
import NotificationItem from '../components/NotificationItem';
import { CourseTile, courseTheme } from '../components/CourseCard';
import {
  Empty, ErrorState, Section, SkeletonRows,
} from '../components/ui';
import { formatTime, sameDay } from '../utils/format';
import { meetingStatus, STATUS_LABEL } from '../utils/meeting';

const greeting = (h = new Date().getHours()) => {
  if (h < 11) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

// Tên gọi tiếng Việt là chữ cuối của họ tên
const givenName = (name = '') => name.trim().split(/\s+/).pop();

// Lịch họp trực tuyến trong 14 ngày tới (cùng nguồn với trang Lịch)
function useUpcomingMeetings() {
  const [state, setState] = useState({ items: null, error: '' });
  const load = useCallback(() => {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date(from.getTime() + 14 * 86400000);
    setState((s) => ({ ...s, error: '' }));
    api.get('/calendar', { params: { from: from.toISOString(), to: to.toISOString() } })
      .then(({ data }) => setState({
        items: data.filter((e) => e.kind === 'meeting' && meetingStatus({ startAt: e.start, durationMin: e.durationMin }) !== 'ended'),
        error: '',
      }))
      .catch((e) => setState((s) => ({ ...s, error: errorMessage(e) })));
  }, []);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

// Ô ngày như tờ lịch xé: thứ ở trên, ngày ở dưới
function DateLeaf({ date }) {
  const d = new Date(date);
  const today = sameDay(d, new Date());
  return (
    <span className={`flex w-12 shrink-0 flex-col items-center rounded-xl border py-1 ${today ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-slate-700'}`}>
      <span className={`text-[0.7rem] font-medium ${today ? 'text-white/85' : 'text-slate-500'}`}>
        {today ? 'Hôm nay' : d.toLocaleDateString('vi-VN', { weekday: 'short' })}
      </span>
      <span className="text-lg font-bold leading-tight">{d.getDate()}</span>
    </span>
  );
}

function MeetingRow({ e }) {
  const navigate = useNavigate();
  const st = meetingStatus({ startAt: e.start, durationMin: e.durationMin });
  const label = STATUS_LABEL[st];
  return (
    <li className="flex items-start gap-3 px-4 py-3 sm:px-5">
      <DateLeaf date={e.start} />
      <div className="min-w-0 flex-1">
        <Link to={`/courses/${e.courseId}?tab=meetings`} className="line-clamp-2 font-medium leading-snug text-slate-900 hover:text-brand-700">{e.title}</Link>
        <p className="mt-0.5 text-xs text-slate-500">{formatTime(e.start)}, {e.durationMin} phút</p>
        <p className="truncate text-xs text-slate-500">{e.courseTitle}</p>
        {st === 'live' ? (
          <button type="button" className="btn-primary mt-2 min-h-0 px-3 py-1.5" onClick={() => navigate(`/meetings/${e._id}`)}>
            <Video className="h-4 w-4" /> Vào học ngay
          </button>
        ) : (
          <span className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${label.cls}`}>{label.text}</span>
        )}
      </div>
    </li>
  );
}

function ClassItem({ course, showProgress }) {
  const { color, soft } = courseTheme(course._id);
  return (
    <Link
      to={`/courses/${course._id}`}
      className="group flex items-center gap-3 rounded-xl border border-line p-3 transition-colors hover:border-transparent hover:bg-[var(--soft)]"
      style={{ '--soft': soft }}
    >
      <CourseTile course={course} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-slate-900">{course.title}</span>
        <span className="block truncate text-xs text-slate-500">{course.teacher?.name || 'Chưa có giảng viên'}</span>
        {showProgress && (
          <span className="mt-1.5 flex items-center gap-2" title={`Tiến độ ${course.progress || 0}%`}>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <span className="block h-full rounded-full" style={{ width: `${course.progress || 0}%`, backgroundColor: color }} />
            </span>
            <span className="text-xs font-medium text-slate-600">{course.progress || 0}%</span>
          </span>
        )}
      </span>
    </Link>
  );
}

export default function Home() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const role = user.role;
  const isAdmin = role === 'admin';
  const isTeacher = role === 'teacher';
  const courses = useSelector((s) => (isAdmin ? s.courses.open : s.courses.mine));
  const notifications = useSelector((s) => s.notifications);
  const assignments = useMyAssignments(role);
  const meetings = useUpcomingMeetings();

  const loadCourses = useCallback(() => {
    dispatch(isAdmin ? fetchOpenCourses({}) : fetchMyCourses());
  }, [dispatch, isAdmin]);
  useEffect(() => { loadCourses(); }, [loadCourses]);

  const todo = (assignments.items || []).filter((a) => (isTeacher ? ['toGrade', 'upcoming'] : ['overdue', 'todo']).includes(a.state));
  const dueToday = (assignments.items || []).filter((a) => a.state === 'todo' && sameDay(a.dueDate, new Date())).length;
  const toGrade = (assignments.items || []).filter((a) => a.state === 'toGrade').length;
  const meetingsToday = (meetings.items || []).filter((e) => sameDay(e.start, new Date())).length;

  // Một câu tóm tắt việc trong ngày, chỉ dựng từ dữ liệu đã tải được
  const summary = () => {
    if (assignments.loading || !meetings.items) return 'Đang xem hôm nay bạn có gì...';
    const parts = [];
    if (!isTeacher && !isAdmin && dueToday) parts.push(`${dueToday} bài tập đến hạn`);
    if (isTeacher && toGrade) parts.push(`${toGrade} bài tập có bài nộp chờ chấm`);
    if (meetingsToday) parts.push(`${meetingsToday} buổi học trực tuyến`);
    if (!parts.length) return 'Hôm nay bạn không có hạn nộp hay buổi học trực tuyến nào.';
    return `Hôm nay bạn có ${parts.join(' và ')}.`;
  };

  const openNotification = (n) => {
    if (!n.read) dispatch(markNotificationRead(n._id));
    if (n.link) navigate(n.link);
  };

  const today = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-1">
        <div className="min-w-0">
          <p className="text-sm capitalize text-slate-500">{today}</p>
          <h1 className="page-title mt-1">{greeting()}, {givenName(user.name)}</h1>
          <p className="mt-1.5 text-[1.0625rem] text-slate-600">{summary()}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {role === 'student' && (
            <Link to="/my-courses?join=1" className="btn-primary"><KeyRound className="h-4 w-4" /> Tham gia lớp bằng mã</Link>
          )}
          {isTeacher && (
            <Link to="/my-courses?create=1" className="btn-primary"><Plus className="h-4 w-4" /> Tạo lớp học</Link>
          )}
          {isAdmin && (
            <>
              <Link to="/admin/users" className="btn-primary"><UserCog className="h-4 w-4" /> Quản lý người dùng</Link>
              <Link to="/admin/categories" className="btn-outline"><FolderTree className="h-4 w-4" /> Danh mục</Link>
            </>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {assignments.enabled && (
          <Section
            className="lg:col-span-2"
            title={isTeacher ? 'Bài tập cần theo dõi' : 'Bài tập cần hoàn thành'}
            icon={ClipboardList}
            tone="amber"
            count={todo.length}
            to="/assignments"
          >
            {assignments.error ? (
              <ErrorState compact message={`Không tải được bài tập: ${assignments.error}`} onRetry={assignments.reload} />
            ) : assignments.loading ? (
              <SkeletonRows rows={3} label="Đang tải bài tập" />
            ) : todo.length ? (
              <div className="divide-y divide-line">
                {todo.slice(0, 5).map((a) => <AssignmentRow key={a._id} a={a} />)}
              </div>
            ) : (
              <p className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-slate-500">
                <ClipboardCheck className="h-7 w-7 text-green-600" />
                {isTeacher ? 'Không có bài nào đang mở hay chờ chấm.' : 'Bạn đã nộp hết bài tập. Bài mới sẽ hiện ở đây.'}
              </p>
            )}
          </Section>
        )}

        <Section
          className={assignments.enabled ? '' : 'lg:col-span-2'}
          title="Lịch học sắp tới"
          icon={CalendarDays}
          tone="violet"
          to="/calendar"
          linkLabel="Mở lịch"
        >
          {meetings.error ? (
            <ErrorState compact message={`Không tải được lịch: ${meetings.error}`} onRetry={meetings.reload} />
          ) : !meetings.items ? (
            <SkeletonRows rows={3} label="Đang tải lịch" />
          ) : meetings.items.length ? (
            <ul className="divide-y divide-line">
              {meetings.items.slice(0, 4).map((e) => <MeetingRow key={e._id} e={e} />)}
            </ul>
          ) : (
            <p className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-slate-500">
              <CalendarX2 className="h-7 w-7 text-slate-300" />
              Không có buổi học trực tuyến nào trong 14 ngày tới.
            </p>
          )}
        </Section>

        {isAdmin && (
          <Section title="Thông báo mới" icon={Bell} tone="rose" to="/notifications">
            <NotificationsPreview n={notifications} onOpen={openNotification} />
          </Section>
        )}

        <Section
          className="lg:col-span-2"
          title={isAdmin ? 'Lớp đang mở ghi danh' : isTeacher ? 'Lớp tôi dạy' : 'Lớp tôi đang học'}
          icon={LibraryBig}
          tone="teal"
          to={isAdmin ? '/courses' : '/my-courses'}
        >
          {courses.error ? (
            <ErrorState compact message={`Không tải được lớp học: ${courses.error}`} onRetry={loadCourses} />
          ) : courses.loading && !courses.items.length ? (
            <SkeletonRows rows={2} label="Đang tải lớp học" />
          ) : courses.items.length ? (
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
              {courses.items.slice(0, 6).map((c) => <ClassItem key={c._id} course={c} showProgress={role === 'student'} />)}
            </div>
          ) : (
            <div className="p-4 sm:p-5">
              <Empty
                icon={LibraryBig}
                action={role === 'student'
                  ? <Link to="/my-courses?join=1" className="btn-primary"><KeyRound className="h-4 w-4" /> Tham gia lớp bằng mã</Link>
                  : isTeacher ? <Link to="/my-courses?create=1" className="btn-primary"><Plus className="h-4 w-4" /> Tạo lớp học</Link> : null}
              >
                {isTeacher ? 'Bạn chưa có lớp nào. Tạo lớp rồi gửi mã cho sinh viên để vào lớp.'
                  : isAdmin ? 'Chưa có lớp nào đang mở ghi danh.'
                  : 'Bạn chưa vào lớp nào. Nhập mã giảng viên gửi để tham gia.'}
              </Empty>
            </div>
          )}
        </Section>

        {!isAdmin && (
          <Section title="Thông báo mới" icon={Bell} tone="rose" to="/notifications">
            <NotificationsPreview n={notifications} onOpen={openNotification} />
          </Section>
        )}
      </div>
    </div>
  );
}

function NotificationsPreview({ n, onOpen }) {
  if (!n.loaded) return <SkeletonRows rows={3} label="Đang tải thông báo" />;
  if (!n.items.length) {
    return (
      <p className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-slate-500">
        <BellOff className="h-7 w-7 text-slate-300" />
        Chưa có thông báo nào.
      </p>
    );
  }
  return (
    <div className="[&>button:last-child]:border-b-0">
      {n.items.slice(0, 5).map((item) => <NotificationItem key={item._id} n={item} onOpen={onOpen} />)}
    </div>
  );
}
