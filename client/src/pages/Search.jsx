import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { downloadFile, errorMessage } from '../api/client';
import Avatar from '../components/Avatar';
import { FileText, LibraryBig, MessageSquare } from 'lucide-react';
import { Alert, Loading } from '../components/ui';
import { formatSize, ROLE_LABEL, timeAgo } from '../utils/format';

// Bỏ dấu từng ký tự (giữ nguyên độ dài chuỗi để vị trí khớp trùng với chuỗi gốc)
const fold = (s = '') => s.split('').map((ch) => (ch === 'đ' || ch === 'Đ' ? 'd' : ch.normalize('NFD')[0].toLowerCase())).join('');

// Tô đậm các đoạn khớp từ khóa, không phân biệt hoa thường / dấu ("lap trinh" khớp "Lập trình")
function Highlight({ text = '', query }) {
  const hay = fold(text);
  const needle = fold(query.trim());
  if (!needle) return text;
  const parts = [];
  let from = 0;
  let i = hay.indexOf(needle);
  while (i !== -1) {
    if (i > from) parts.push(text.slice(from, i));
    parts.push(<mark key={i} className="rounded bg-amber-100 px-0.5 text-inherit">{text.slice(i, i + needle.length)}</mark>);
    from = i + needle.length;
    i = hay.indexOf(needle, from);
  }
  parts.push(text.slice(from));
  return parts;
}

const TABS = [
  ['all', 'Tất cả'],
  ['people', 'Mọi người'],
  ['courses', 'Lớp học'],
  ['posts', 'Bài đăng'],
  ['messages', 'Tin nhắn'],
  ['files', 'Tệp'],
];

function Group({ title, count, onMore, children }) {
  if (!count) return null;
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-slate-700">{title} <span className="font-normal text-slate-400">({count})</span></h2>
        {onMore && <button type="button" className="text-xs link" onClick={onMore}>Xem tất cả</button>}
      </div>
      <ul className="divide-y divide-slate-100">{children}</ul>
    </section>
  );
}

const rowClass = 'flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get('q') || '';
  const tab = params.get('tab') || 'all';
  const [input, setInput] = useState(q);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { setInput(q); }, [q]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setData(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    api.get('/search', { params: { q } })
      .then(({ data: d }) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(errorMessage(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [q]);

  const submit = (e) => {
    e.preventDefault();
    if (input.trim()) setParams({ q: input.trim(), ...(tab !== 'all' ? { tab } : {}) });
  };
  const setTab = (t) => setParams({ q, ...(t !== 'all' ? { tab: t } : {}) });

  const chatWith = async (userId) => {
    try {
      const { data: conv } = await api.post('/chat/conversations', { userIds: [userId] });
      navigate(`/chat?c=${conv._id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const counts = data ? Object.fromEntries(TABS.slice(1).map(([k]) => [k, data[k].length])) : {};
  const total = data ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
  const show = (k) => tab === 'all' || tab === k;
  const more = (k) => (tab === 'all' ? () => setTab(k) : null);

  return (
    <div className="mx-auto max-w-3xl">
      <form onSubmit={submit} className="mb-4 flex gap-2">
        <input
          className="input"
          type="search"
          placeholder="Tìm lớp học, bài đăng, tin nhắn, tệp, mọi người..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
        />
        <button type="submit" className="btn-primary shrink-0" disabled={input.trim().length < 2}>Tìm</button>
      </form>

      <Alert onClose={() => setError('')}>{error}</Alert>

      {!q && <p className="py-10 text-center text-sm text-slate-500">Nhập từ khóa (ít nhất 2 ký tự). Gõ không dấu cũng được, ví dụ “lap trinh”.</p>}
      {q && q.trim().length < 2 && <p className="py-10 text-center text-sm text-slate-500">Nhập ít nhất 2 ký tự.</p>}
      {loading && <Loading text="Đang tìm..." />}

      {data && !loading && (
        <>
          <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200">
            {TABS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`shrink-0 border-b-2 px-3 py-2 text-sm ${tab === k ? 'border-brand-600 font-semibold text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                {label}
                <span className="ml-1 text-xs text-slate-400">{k === 'all' ? total : counts[k]}</span>
              </button>
            ))}
          </div>

          {!total && <p className="py-10 text-center text-sm text-slate-500">Không tìm thấy kết quả cho “{data.query}”.</p>}
          {total > 0 && tab !== 'all' && !counts[tab] && <p className="py-10 text-center text-sm text-slate-500">Không có kết quả trong mục này.</p>}

          <div className="space-y-4">
            {show('people') && (
              <Group title="Mọi người" count={counts.people} onMore={more('people')}>
                {data.people.map((u) => (
                  <li key={u._id} className="flex items-center gap-3 px-4 py-3">
                    <Avatar user={u} presence />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium"><Highlight text={u.name} query={q} /></p>
                      <p className="truncate text-xs text-slate-500"><Highlight text={u.email} query={q} /> · {ROLE_LABEL[u.role]}</p>
                    </div>
                    <button type="button" className="btn-outline shrink-0" onClick={() => chatWith(u._id)}><MessageSquare className="h-4 w-4" /> Nhắn tin</button>
                  </li>
                ))}
              </Group>
            )}

            {show('courses') && (
              <Group title="Lớp học" count={counts.courses} onMore={more('courses')}>
                {data.courses.map((c) => (
                  <li key={c._id}>
                    <Link to={`/courses/${c._id}`} className={rowClass}>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><LibraryBig className="h-[18px] w-[18px]" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium"><Highlight text={c.title} query={q} /></p>
                        <p className="line-clamp-2 text-xs text-slate-500"><Highlight text={c.description} query={q} /></p>
                        <p className="mt-0.5 text-xs text-slate-400">GV: {c.teacher || '—'}{c.member ? ' · Lớp của bạn' : ''}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </Group>
            )}

            {show('posts') && (
              <Group title="Bài đăng" count={counts.posts} onMore={more('posts')}>
                {data.posts.map((p) => (
                  <li key={p._id}>
                    <Link to={p.link} className={rowClass}>
                      <Avatar user={p.author} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-medium text-slate-700">{p.author?.name}</span> · {p.where} · {timeAgo(p.createdAt)}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-700">
                          {p.inComment && <span className="mr-1 text-xs text-slate-400">(bình luận)</span>}
                          <Highlight text={p.text} query={q} />
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </Group>
            )}

            {show('messages') && (
              <Group title="Tin nhắn" count={counts.messages} onMore={more('messages')}>
                {data.messages.map((m) => (
                  <li key={m._id}>
                    <Link to={m.link} className={rowClass}>
                      <Avatar user={m.sender} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-medium text-slate-700">{m.sender?.name}</span> · {m.where} · {timeAgo(m.createdAt)}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-700"><Highlight text={m.text} query={q} /></p>
                      </div>
                    </Link>
                  </li>
                ))}
              </Group>
            )}

            {show('files') && (
              <Group title="Tệp" count={counts.files} onMore={more('files')}>
                {data.files.map((f) => (
                  <li key={f._id} className="flex items-center gap-3 px-4 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><FileText className="h-[18px] w-[18px]" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium"><Highlight text={f.name} query={q} /></p>
                      <p className="truncate text-xs text-slate-500">{f.where} · {formatSize(f.size)} · {timeAgo(f.createdAt)}</p>
                    </div>
                    <Link to={f.link} className="btn-outline shrink-0">Mở</Link>
                    <button
                      type="button"
                      className="btn-outline shrink-0"
                      onClick={() => downloadFile(f.url, f.name).catch((e) => setError(errorMessage(e)))}
                      title="Tải xuống"
                    >
                      ⬇
                    </button>
                  </li>
                ))}
              </Group>
            )}
          </div>
        </>
      )}
    </div>
  );
}
