import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createCategory, deleteCategory, fetchCategories, updateCategory } from '../../store/categorySlice';
import { Alert, Empty, Loading } from '../../components/ui';

export default function AdminCategories() {
  const dispatch = useDispatch();
  const { items, loaded } = useSelector((s) => s.categories);
  const [form, setForm] = useState({ name: '', description: '' });
  const [editing, setEditing] = useState(null); // { _id, name, description }
  const [error, setError] = useState('');

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  // Chạy thunk; trả về true nếu thành công, ngược lại hiển thị lỗi
  const run = async (action) => {
    setError('');
    const result = await dispatch(action);
    if (result.error) {
      setError(result.payload || 'Đã có lỗi xảy ra');
      return false;
    }
    return true;
  };

  const add = async (e) => {
    e.preventDefault();
    if (await run(createCategory(form))) setForm({ name: '', description: '' });
  };

  const save = async (e) => {
    e.preventDefault();
    if (await run(updateCategory({ id: editing._id, name: editing.name, description: editing.description }))) setEditing(null);
  };

  const remove = async (c) => {
    if (!window.confirm(`Xóa danh mục "${c.name}"?`)) return;
    await run(deleteCategory(c._id));
  };

  return (
    <div>
      <h1 className="page-title mb-4">Danh mục khóa học</h1>
      <form onSubmit={add} className="card mb-5 flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label">Tên danh mục</label>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </div>
        <div className="flex-1">
          <label className="label">Mô tả</label>
          <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <button type="submit" className="btn-primary">Thêm</button>
      </form>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {!loaded ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty>Chưa có danh mục.</Empty>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {items.map((c) => (
            <li key={c._id} className="px-4 py-3">
              {editing?._id === c._id ? (
                <form onSubmit={save} className="flex flex-col gap-2 sm:flex-row">
                  <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
                  <input className="input" value={editing.description} placeholder="Mô tả" onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                  <div className="flex gap-2">
                    <button type="submit" className="btn-primary">Lưu</button>
                    <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Hủy</button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    {c.description && <p className="text-xs text-slate-500">{c.description}</p>}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="btn-outline" onClick={() => setEditing({ _id: c._id, name: c.name, description: c.description || '' })}>Sửa</button>
                    <button type="button" className="btn-danger" onClick={() => remove(c)}>Xóa</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
