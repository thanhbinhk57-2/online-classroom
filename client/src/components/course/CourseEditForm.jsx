import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import api, { errorMessage } from '../../api/client';
import { fetchCategories } from '../../store/categorySlice';
import { Alert } from '../ui';

export default function CourseEditForm({ course, onCancel, onSaved }) {
  const dispatch = useDispatch();
  const categories = useSelector((s) => s.categories.items);
  const [form, setForm] = useState({
    title: course.title,
    description: course.description || '',
    category: course.category?._id || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.put(`/courses/${course._id}`, form);
      await onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <h2 className="font-semibold">Sửa thông tin khóa học</h2>
      <Alert>{error}</Alert>
      <input name="title" className="input" value={form.title} onChange={onChange} placeholder="Tên khóa học" required />
      <textarea name="description" className="input" rows={3} value={form.description} onChange={onChange} placeholder="Mô tả" />
      <select name="category" className="input" value={form.category} onChange={onChange}>
        <option value="">— Chưa phân loại —</option>
        {categories.map((c) => (
          <option key={c._id} value={c._id}>{c.name}</option>
        ))}
      </select>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}
