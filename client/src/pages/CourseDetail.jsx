import { useCallback, useEffect, useState } from 'react';
import ClassCode from '../components/course/ClassCode';
import { useSelector } from 'react-redux';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { Alert, Loading, ProgressBar, Tabs } from '../components/ui';
import CourseEditForm from '../components/course/CourseEditForm';
import MaterialsTab from '../components/course/MaterialsTab';
import AssignmentsTab from '../components/course/AssignmentsTab';
import StudentsTab from '../components/course/StudentsTab';
import ChannelsView from '../components/course/ChannelsView';
import FilesTab from '../components/course/FilesTab';
import MeetingsTab from '../components/course/MeetingsTab';
import { useCourseRoom, useSocketEvent } from '../realtime/SocketProvider';
import { CourseTile } from '../components/CourseCard';
import {
  Hourglass, Lock, LockOpen, Pencil, Trash2, UserRound,
} from 'lucide-react';

const BOARD_BTN = 'btn bg-white/10 text-white ring-1 ring-inset ring-white/15 hover:bg-white/20';

export default function CourseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const [data, setData] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'posts';
  const setTab = (t) => setParams({ tab: t }, { replace: true });
  const channelId = params.get('ch');
  const autoInvite = params.get('invite') === '1';
  const selectChannel = useCallback((ch) => setParams({ tab: 'posts', ch }, { replace: true }), [setParams]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadAssignments = useCallback(async () => {
    const { data: list } = await api.get(`/courses/${id}/assignments`);
    setAssignments(list);
  }, [id]);

  const load = useCallback(async () => {
    try {
      const { data: res } = await api.get(`/courses/${id}`);
      setData(res);
      setError('');
      if (res.canManage || res.enrolled) await loadAssignments();
      else setAssignments([]);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id, loadAssignments]);

  useEffect(() => {
    load();
  }, [load]);

  // Nhận bài đăng / buổi họp mới theo thời gian thực khi đang xem khóa học
  useCourseRoom(id, Boolean(data && (data.canManage || data.enrolled)));

  // Được giảng viên thêm vào / xóa khỏi lớp đang xem: tải lại để cập nhật quyền xem
  useSocketEvent('course:membership', ({ courseId }) => {
    if (String(courseId) === String(id)) load();
  });

  // Có khách xin vào / hủy yêu cầu: cập nhật số yêu cầu trên tab Sinh viên
  useSocketEvent('course:requests', ({ courseId }) => {
    if (String(courseId) !== String(id) || !data?.canManage) return;
    api.get(`/courses/${id}/requests`)
      .then(({ data: list }) => setData((d) => (d ? { ...d, requestCount: list.length } : d)))
      .catch(() => {});
  });

  const setStudentCount = useCallback((n) => setData((d) => (d && d.studentCount !== n ? { ...d, studentCount: n } : d)), []);
  const setRequestCount = useCallback((n) => setData((d) => (d && d.requestCount !== n ? { ...d, requestCount: n } : d)), []);

  const run = async (fn) => {
    setBusy(true);
    setActionError('');
    try {
      await fn();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;

  const { course, canManage, enrolled, progress } = data;
  const canView = canManage || enrolled;
  const isStudent = user.role === 'student';

  // Email trường thì vào ngay; tài khoản khách thì gửi yêu cầu chờ giảng viên duyệt
  const enroll = () => run(async () => {
    await api.post(`/courses/${id}/enroll`);
    await load();
  });
  const cancelRequest = () => run(async () => {
    await api.delete(`/courses/${id}/request`);
    await load();
  });
  const unenroll = () => {
    if (!window.confirm('Hủy ghi danh khóa học này? Tiến độ học sẽ bị xóa.')) return;
    run(async () => {
      await api.delete(`/courses/${id}/enroll`);
      await load();
    });
  };
  const toggleOpen = () => run(async () => {
    await api.put(`/courses/${id}`, { isOpen: !course.isOpen });
    await load();
  });
  const remove = () => {
    if (!window.confirm(`Xóa khóa học "${course.title}"? Toàn bộ tài liệu, bài tập, bài nộp sẽ bị xóa.`)) return;
    run(async () => {
      await api.delete(`/courses/${id}`);
      navigate(user.role === 'teacher' ? '/my-courses' : '/courses');
    });
  };

  const onMaterialProgress = ({ completedMaterials, progress: p }) =>
    setData((d) => ({ ...d, completedMaterials, progress: p }));

  const tabs = [
    { key: 'posts', label: 'Bài đăng' },
    { key: 'files', label: 'Tệp' },
    { key: 'materials', label: `Tài liệu (${course.materials.length})` },
    { key: 'assignments', label: `Bài tập (${assignments.length})` },
    { key: 'meetings', label: 'Lịch họp' },
  ];
  if (canManage) {
    tabs.push({
      key: 'students',
      label: (
        <>
          Sinh viên ({data.studentCount ?? 0})
          {data.requestCount > 0 && (
            <span className="ml-1.5 rounded-full bg-chalk px-1.5 py-px text-xs font-semibold text-board" title={`${data.requestCount} yêu cầu tham gia đang chờ duyệt`}>
              {data.requestCount}
            </span>
          )}
        </>
      ),
    });
  }

  return (
    <div>
      <section className="card mb-5 overflow-hidden">
        {editing ? (
          <div className="p-5">
            <CourseEditForm
              course={course}
              onCancel={() => setEditing(false)}
              onSaved={async () => {
                setEditing(false);
                await load();
              }}
            />
          </div>
        ) : (
          <>
            {/* Đầu trang lớp như mặt bảng đen, có gờ để phấn ở dưới */}
            <div className="bg-board px-5 pb-6 pt-5 text-white sm:px-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <CourseTile course={course} size="lg" />
                  <div className="min-w-0">
                    <p className="text-sm text-chalk">{course.category?.name || 'Chưa phân loại'}</p>
                    <h1 className="mt-0.5 text-2xl font-bold leading-tight tracking-tight sm:text-[1.75rem]">{course.title}</h1>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/70">
                      <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" />{course.teacher?.name}</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-1.5 w-1.5 rounded-full ${course.isOpen ? 'bg-green-400' : 'bg-white/40'}`} />
                        {course.isOpen ? 'Đang mở ghi danh' : 'Đã đóng ghi danh'}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {canManage && (
                    <>
                      <button type="button" className={BOARD_BTN} onClick={() => setEditing(true)} disabled={busy}>
                        <Pencil className="h-4 w-4" /> Sửa
                      </button>
                      <button type="button" className={BOARD_BTN} onClick={toggleOpen} disabled={busy}>
                        {course.isOpen ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
                        {course.isOpen ? 'Đóng ghi danh' : 'Mở ghi danh'}
                      </button>
                      <button type="button" className="btn bg-red-500/90 text-white hover:bg-red-500" onClick={remove} disabled={busy}>
                        <Trash2 className="h-4 w-4" /> Xóa
                      </button>
                    </>
                  )}
                  {isStudent && enrolled && (
                    <button type="button" className={BOARD_BTN} onClick={unenroll} disabled={busy}>Hủy ghi danh</button>
                  )}
                  {isStudent && !enrolled && data.pendingRequest && (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-chalk/15 px-3 py-2 text-sm font-medium text-chalk">
                        <Hourglass className="h-4 w-4" /> Đang chờ duyệt
                      </span>
                      <button type="button" className={BOARD_BTN} onClick={cancelRequest} disabled={busy}>Hủy yêu cầu</button>
                    </>
                  )}
                  {isStudent && !enrolled && !data.pendingRequest && course.isOpen && (
                    <button type="button" className="btn bg-chalk font-semibold text-board hover:bg-[#F6CF6E]" onClick={enroll} disabled={busy}>
                      {data.needsApproval ? 'Xin tham gia' : 'Ghi danh'}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="h-2 bg-board-light" />
            {(course.description || canManage || enrolled || actionError) && (
              <div className="grid gap-4 px-5 py-4 sm:px-6 md:grid-cols-[1fr_auto] md:items-start">
                <p className="whitespace-pre-line text-slate-700">{course.description || <span className="text-slate-400">Chưa có mô tả.</span>}</p>
                {(canManage || enrolled) && (
                  <div className="flex flex-col gap-3 md:w-72">
                    {canManage && <ClassCode courseId={id} code={course.code} onChange={(code) => setData((d) => ({ ...d, course: { ...d.course, code } }))} />}
                    {enrolled && <ProgressBar value={progress} />}
                  </div>
                )}
                {actionError && (
                  <div className="md:col-span-2">
                    <Alert onClose={() => setActionError('')}>{actionError}</Alert>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {canView ? (
        <>
          <Tabs tabs={tabs} active={tab} onChange={setTab} />
          {tab === 'posts' && <ChannelsView courseId={id} canManage={canManage} activeId={channelId} onSelect={selectChannel} />}
          {tab === 'files' && <FilesTab courseId={id} onOpenChannel={selectChannel} />}
          {tab === 'meetings' && <MeetingsTab courseId={id} canManage={canManage} />}
          {tab === 'materials' && (
            <MaterialsTab
              course={course}
              canManage={canManage}
              enrolled={enrolled}
              completed={data.completedMaterials}
              onChanged={load}
              onProgress={onMaterialProgress}
            />
          )}
          {tab === 'assignments' && (
            <AssignmentsTab
              courseId={id}
              assignments={assignments}
              canManage={canManage}
              onChanged={async () => {
                await loadAssignments();
                if (enrolled) {
                  const { data: res } = await api.get(`/courses/${id}`);
                  setData(res);
                }
              }}
            />
          )}
          {tab === 'students' && canManage && (
            <StudentsTab
              courseId={id}
              courseTitle={course.title}
              code={course.code}
              autoInvite={autoInvite}
              onCountChange={setStudentCount}
              onRequestCountChange={setRequestCount}
            />
          )}
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-600">
          {isStudent && data.pendingRequest
            ? 'Đã gửi yêu cầu tham gia. Khi giảng viên duyệt, bạn sẽ nhận thông báo và xem được bài đăng, tài liệu, bài tập của lớp.'
            : isStudent && data.needsApproval
            ? 'Bạn đang dùng tài khoản khách. Bấm "Xin tham gia" để gửi yêu cầu, giảng viên duyệt xong bạn sẽ xem được bài đăng, tài liệu, bài tập của lớp.'
            : isStudent
            ? `Ghi danh để xem ${course.materialCount} tài liệu và ${data.assignmentCount} bài tập của khóa học.`
            : `Khóa học có ${course.materialCount} tài liệu và ${data.assignmentCount} bài tập. Chỉ giảng viên phụ trách và sinh viên đã ghi danh mới xem được nội dung.`}
        </div>
      )}
    </div>
  );
}
