import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { fetchMyCourses } from '../store/courseSlice';
import { fetchCategories } from '../store/categorySlice';
import CourseCard from '../components/CourseCard';
import { Alert, Empty, Loading } from '../components/ui';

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
      navigate(`/courses/${data._id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card mb-5 space-y-3 p-5">
      <h2 className="font-semibold">Tạo khóa học mới</h2>
      <Alert>{error}</Alert>
      <input name="title" className="input" placeholder="Tên khóa học" value={form.title} onChange={onChange} required />
      <textarea name="description" className="input" rows={3} placeholder="Mô tả" value={form.description} onChange={onChange} />
      <select name="category" className="input" value={form.category} onChange={onChange}>
        <option value="">— Chưa phân loại —</option>
        {categories.map((c) => (
          <option key={c._id} value={c._id}>{c.name}</option>
        ))}
      </select>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Đang tạo...' : 'Tạo khóa học'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

export default function MyCourses() {
  const dispatch = useDispatch();
  const role = useSelector((s) => s.auth.user.role);
  const { items, loading, error } = useSelector((s) => s.courses.mine);
  const [creating, setCreating] = useState(false);
  const isTeacher = role === 'teacher';

  useEffect(() => {
    dispatch(fetchMyCourses());
    if (isTeacher) dispatch(fetchCategories());
  }, [dispatch, isTeacher]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title">{isTeacher ? 'Lớp học của tôi' : 'Khóa học đang theo học'}</h1>
        {isTeacher && !creating && (
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>+ Tạo khóa học</button>
        )}
      </div>
      {creating && <CreateCourseForm onCancel={() => setCreating(false)} />}
      <Alert>{error}</Alert>
      {loading && !items.length ? (
        <Loading />
      ) : items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <CourseCard key={c._id} course={c} showProgress={!isTeacher} />
          ))}
        </div>
      ) : (
        <Empty>{isTeacher ? 'Bạn chưa tạo khóa học nào.' : 'Bạn chưa ghi danh khóa học nào. Vào mục "Khóa học" để ghi danh.'}</Empty>
      )}
    </div>
  );
}
