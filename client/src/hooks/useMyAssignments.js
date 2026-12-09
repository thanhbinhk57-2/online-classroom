import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';

// Gom bài tập của mọi lớp người dùng đang học / đang dạy, dùng API sẵn có:
// GET /courses/mine rồi GET /courses/:id/assignments cho từng lớp.
//
// Trạng thái mỗi bài:
//  - sinh viên: todo (chưa nộp, còn hạn) | overdue (chưa nộp, quá hạn) | submitted (đã nộp, chờ chấm) | graded (đã có điểm)
//  - giảng viên: toGrade (có bài nộp chưa chấm) | upcoming (chưa đến hạn) | done (đã qua hạn, chấm xong)
export function assignmentState(a, isTeacher, now = Date.now()) {
  const past = new Date(a.dueDate).getTime() < now;
  if (isTeacher) {
    if ((a.submissionCount || 0) > (a.gradedCount || 0)) return 'toGrade';
    return past ? 'done' : 'upcoming';
  }
  const s = a.mySubmission;
  if (s) return s.score !== null && s.score !== undefined ? 'graded' : 'submitted';
  return past ? 'overdue' : 'todo';
}

export default function useMyAssignments(role) {
  const isTeacher = role === 'teacher';
  const enabled = role === 'teacher' || role === 'student';
  const [state, setState] = useState({ items: null, error: '', courses: [] });

  const load = useCallback(async () => {
    if (!enabled) return;
    setState((s) => ({ ...s, error: '' }));
    try {
      const { data: courses } = await api.get('/courses/mine');
      const lists = await Promise.all(courses.map((c) => api.get(`/courses/${c._id}/assignments`)
        .then(({ data }) => data.map((a) => ({ ...a, course: { _id: c._id, title: c.title } })))
        // Một lớp lỗi (vd vừa bị xóa khỏi lớp) không làm hỏng cả danh sách
        .catch(() => [])));
      const now = Date.now();
      const items = lists.flat()
        .map((a) => ({ ...a, state: assignmentState(a, isTeacher, now) }))
        .sort((x, y) => new Date(x.dueDate) - new Date(y.dueDate));
      setState({ items, error: '', courses });
    } catch (e) {
      setState((s) => ({ ...s, error: errorMessage(e) }));
    }
  }, [enabled, isTeacher]);

  useEffect(() => { load(); }, [load]);

  return { ...state, loading: enabled && state.items === null && !state.error, reload: load, isTeacher, enabled };
}
