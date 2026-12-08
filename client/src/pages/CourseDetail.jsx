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
import { useCourseRoom } from '../realtime/SocketProvider';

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

  const enroll = () => run(async () => {
    await api.post(`/courses/${id}/enroll`);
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
  if (canManage) tabs.push({ key: 'students', label: `Sinh viên (${data.studentCount ?? 0})` });

  return (
    <div>
      <section className="card mb-5 p-5">
        {editing ? (
          <CourseEditForm
            course={course}
            onCancel={() => setEditing(false)}
            onSaved={async () => {
              setEditing(false);
              await load();
            }}
          />
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <span className="badge">{course.category?.name || 'Chưa phân loại'}</span>
              <h1 className="mt-2 text-2xl font-bold">{course.title}</h1>
              <p className="text-sm text-slate-500">
                Giảng viên: {course.teacher?.name} · {course.isOpen ? 'Đang mở ghi danh' : 'Đã đóng ghi danh'}
              </p>
              <p className="mt-3 whitespace-pre-line text-slate-700">{course.description}</p>
              {canManage && <ClassCode courseId={id} code={course.code} onChange={(code) => setData((d) => ({ ...d, course: { ...d.course, code } }))} />}
              {enrolled && (
                <div className="mt-4 max-w-sm">
                  <ProgressBar value={progress} />
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {canManage && (
                <>
                  <button type="button" className="btn-outline" onClick={() => setEditing(true)} disabled={busy}>Sửa</button>
                  <button type="button" className="btn-outline" onClick={toggleOpen} disabled={busy}>
                    {course.isOpen ? 'Đóng ghi danh' : 'Mở ghi danh'}
                  </button>
                  <button type="button" className="btn-danger" onClick={remove} disabled={busy}>Xóa</button>
                </>
              )}
              {isStudent && enrolled && (
                <button type="button" className="btn-outline" onClick={unenroll} disabled={busy}>Hủy ghi danh</button>
              )}
              {isStudent && !enrolled && course.isOpen && (
                <button type="button" className="btn-primary" onClick={enroll} disabled={busy}>Ghi danh</button>
              )}
            </div>
          </div>
        )}
        <div className="mt-3">
          <Alert onClose={() => setActionError('')}>{actionError}</Alert>
        </div>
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
          {tab === 'students' && canManage && <StudentsTab courseId={id} courseTitle={course.title} />}
        </>
      ) : (
        <div className="card p-6 text-center text-sm text-slate-600">
          {isStudent
            ? `Ghi danh để xem ${course.materialCount} tài liệu và ${data.assignmentCount} bài tập của khóa học.`
            : `Khóa học có ${course.materialCount} tài liệu và ${data.assignmentCount} bài tập. Chỉ giảng viên phụ trách và sinh viên đã ghi danh mới xem được nội dung.`}
        </div>
      )}
    </div>
  );
}
