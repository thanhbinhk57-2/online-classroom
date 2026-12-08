import { useEffect, useMemo, useState } from 'react';
import api, { downloadFile, errorMessage } from '../../api/client';
import { formatDateTime, formatSize, timeAgo } from '../../utils/format';
import {
  FileArchive, FileImage, FileSpreadsheet, FileText, FolderOpen, Paperclip, Presentation,
} from 'lucide-react';
import { Alert, Empty, Loading } from '../ui';

const ICONS = [
  [/\.pdf$/i, FileText, 'bg-red-50 text-red-600'],
  [/\.(docx?|txt|md)$/i, FileText, 'bg-blue-50 text-blue-600'],
  [/\.(xlsx?|csv)$/i, FileSpreadsheet, 'bg-green-50 text-green-700'],
  [/\.(pptx?)$/i, Presentation, 'bg-orange-50 text-orange-600'],
  [/\.(png|jpe?g|gif|webp)$/i, FileImage, 'bg-violet-50 text-violet-600'],
  [/\.(zip|rar|7z)$/i, FileArchive, 'bg-amber-50 text-amber-700'],
];
function FileIcon({ name = '' }) {
  const [, Icon, cls] = ICONS.find(([rx]) => rx.test(name)) || [null, Paperclip, 'bg-slate-100 text-slate-500'];
  return <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cls}`}><Icon className="h-[18px] w-[18px]" /></span>;
}

const SOURCES = [
  ['all', 'Tất cả'],
  ['material', 'Tài liệu'],
  ['post', 'Bài đăng trong kênh'],
];

/* Tab Tệp: mọi file của lớp ở một chỗ (file tài liệu + file đính kèm bài đăng ở mọi kênh) */
export default function FilesTab({ courseId, onOpenChannel }) {
  const [files, setFiles] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [source, setSource] = useState('all');
  const [sort, setSort] = useState('new');

  useEffect(() => {
    api.get(`/courses/${courseId}/files`).then(({ data }) => setFiles(data)).catch((e) => setError(errorMessage(e)));
  }, [courseId]);

  const visible = useMemo(() => {
    if (!files) return [];
    const needle = q.trim().toLowerCase();
    const list = files.filter((f) => (source === 'all' || f.source === source)
      && (!needle || `${f.name} ${f.title || ''} ${f.uploadedBy?.name || ''}`.toLowerCase().includes(needle)));
    const by = {
      new: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      name: (a, b) => a.name.localeCompare(b.name, 'vi'),
      size: (a, b) => (b.size || 0) - (a.size || 0),
    }[sort];
    return [...list].sort(by);
  }, [files, q, source, sort]);

  const download = (f) => downloadFile(f.url, f.name).catch((e) => setError(errorMessage(e)));

  if (!files) return error ? <Alert>{error}</Alert> : <Loading />;

  return (
    <div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <input className="input sm:max-w-xs" placeholder="Tìm theo tên file, người tải lên..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input sm:w-auto" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Nguồn">
          {SOURCES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <select className="input sm:w-auto" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sắp xếp">
          <option value="new">Mới nhất</option>
          <option value="name">Tên A → Z</option>
          <option value="size">Dung lượng lớn nhất</option>
        </select>
      </div>

      {!files.length ? (
        <Empty icon={FolderOpen}>Lớp chưa có file nào. File tài liệu và file đính kèm bài đăng sẽ hiện ở đây.</Empty>
      ) : !visible.length ? (
        <Empty>Không có file phù hợp.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">Tên</th>
                <th className="hidden px-4 py-3 sm:table-cell">Vị trí</th>
                <th className="hidden px-4 py-3 md:table-cell">Người tải lên</th>
                <th className="hidden px-4 py-3 sm:table-cell">Ngày</th>
                <th className="px-4 py-3 text-right">Dung lượng</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((f) => (
                <tr key={`${f.source}-${f._id}`} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="max-w-xs px-4 py-2.5">
                    <button type="button" className="flex min-w-0 items-center gap-2 text-left" onClick={() => download(f)} title="Tải xuống">
                      <FileIcon name={f.name} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-brand-700 hover:underline">{f.name}</span>
                        {f.title && f.title !== f.name && <span className="block truncate text-xs text-slate-400">{f.title}</span>}
                      </span>
                    </button>
                  </td>
                  <td className="hidden px-4 py-2.5 sm:table-cell">
                    {f.source === 'post' && f.channelId ? (
                      <button type="button" className="link" onClick={() => onOpenChannel(f.channelId)}># {f.location}</button>
                    ) : (
                      <span className="text-slate-600">{f.location}</span>
                    )}
                  </td>
                  <td className="hidden px-4 py-2.5 text-slate-600 md:table-cell">{f.uploadedBy?.name || '—'}</td>
                  <td className="hidden px-4 py-2.5 text-slate-500 sm:table-cell" title={formatDateTime(f.createdAt)}>{timeAgo(f.createdAt)}</td>
                  <td className="px-4 py-2.5 text-right text-slate-500">{formatSize(f.size) || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-xs text-slate-400">{visible.length} / {files.length} file</p>
    </div>
  );
}
