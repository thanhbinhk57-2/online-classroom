import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import api, { downloadFile, errorMessage } from '../../api/client';
import { useSocket, useSocketEvent } from '../../realtime/SocketProvider';
import useAuthBlobUrl from '../../hooks/useAuthBlobUrl';
import { formatDateTime, formatSize, ROLE_LABEL, timeAgo } from '../../utils/format';
import Avatar from '../Avatar';
import { Alert, Empty, Loading } from '../ui';

const REACTIONS = [
  ['like', '👍'], ['love', '❤️'], ['haha', '😂'], ['wow', '😮'], ['clap', '👏'],
];
const IMAGE_RE = /\.(png|jpe?g)$/i;

/* Ô nhập có gợi ý @nhắc tên thành viên lớp */
function MentionTextarea({ value, onChange, members, onMention, placeholder, rows = 3, onSubmit }) {
  const ref = useRef(null);
  const [query, setQuery] = useState(null);
  const [active, setActive] = useState(0);

  const suggestions = useMemo(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    return members.filter((m) => m.name.toLowerCase().includes(q)).slice(0, 6);
  }, [query, members]);

  const detect = (text, caret) => {
    const m = /(^|\s)@([^\s@]*)$/.exec(text.slice(0, caret));
    setQuery(m ? m[2] : null);
    setActive(0);
  };

  const pick = (member) => {
    const el = ref.current;
    const caret = el.selectionStart;
    const before = value.slice(0, caret).replace(/@([^\s@]*)$/, `@${member.name} `);
    const next = before + value.slice(caret);
    onChange(next);
    onMention(member);
    setQuery(null);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(before.length, before.length);
    });
  };

  const onKeyDown = (e) => {
    if (suggestions.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % suggestions.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + suggestions.length) % suggestions.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(suggestions[active]); return; }
      if (e.key === 'Escape') { setQuery(null); return; }
    }
    if (onSubmit && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onSubmit(); }
  };

  return (
    <div className="relative">
      <textarea
        ref={ref}
        className="input"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); detect(e.target.value, e.target.selectionStart); }}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setQuery(null), 150)}
      />
      {suggestions.length > 0 && (
        <ul className="absolute left-0 top-full z-20 mt-1 w-64 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          {suggestions.map((m, i) => (
            <li key={m._id}>
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); pick(m); }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${i === active ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
              >
                <Avatar user={m} size="sm" />
                <span className="flex-1 truncate">{m.name}</span>
                <span className="text-xs text-slate-400">{ROLE_LABEL[m.role]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Tô đậm các @Tên đã được nhắc
function RichText({ text, mentions = [] }) {
  const names = mentions.map((m) => m.name).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!names.length) return <p className="whitespace-pre-line break-words text-slate-800">{text}</p>;
  const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = text.split(new RegExp(`(@(?:${esc.join('|')}))`, 'g'));
  return (
    <p className="whitespace-pre-line break-words text-slate-800">
      {parts.map((part, i) => (part.startsWith('@') && names.includes(part.slice(1))
        // eslint-disable-next-line react/no-array-index-key
        ? <span key={i} className="rounded bg-indigo-50 px-0.5 font-medium text-indigo-700">{part}</span>
        : part))}
    </p>
  );
}

function Attachment({ post }) {
  const isImage = IMAGE_RE.test(post.fileName || '');
  const src = useAuthBlobUrl(isImage ? post.fileUrl : null);
  const [err, setErr] = useState('');
  const download = async () => {
    try {
      await downloadFile(post.fileUrl, post.fileName);
    } catch (e) {
      setErr(errorMessage(e));
    }
  };
  return (
    <div className="mt-3">
      {isImage && src && (
        <button type="button" onClick={download} className="block">
          <img src={src} alt={post.fileName} className="max-h-80 rounded-lg border border-slate-200 object-contain" />
        </button>
      )}
      <button type="button" onClick={download} className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm hover:bg-slate-100">
        📎 <span className="max-w-xs truncate">{post.fileName}</span>
        <span className="text-xs text-slate-400">{formatSize(post.fileSize)}</span>
      </button>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}

function PostCard({ post, me, canManage, onError }) {
  const [comment, setComment] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.content);
  const [busy, setBusy] = useState(false);

  const isAuthor = post.author?._id === me._id;
  const counts = REACTIONS.map(([type, emoji]) => ({
    type, emoji, users: post.reactions.filter((r) => r.type === type).map((r) => r.user?.name),
  })).filter((r) => r.users.length);
  const mine = post.reactions.find((r) => (r.user?._id || r.user) === me._id)?.type;
  const comments = showAll ? post.comments : post.comments.slice(-3);

  // Kết quả trả về cũng đến qua socket (post:updated) nên không cần tự cập nhật state
  const act = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const sendComment = () => {
    if (!comment.trim()) return;
    act(async () => {
      await api.post(`/posts/${post._id}/comments`, { content: comment });
      setComment('');
    });
  };

  return (
    <article className={`card p-4 ${post.isAnnouncement ? 'border-l-4 border-l-amber-400' : ''}`}>
      <header className="flex items-start gap-3">
        <Avatar user={post.author} />
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-semibold">{post.author?.name || 'Người dùng đã xóa'}</span>
            {post.author?.role === 'teacher' && <span className="badge ml-2">Giảng viên</span>}
            {post.isAnnouncement && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">📢 Thông báo</span>}
            {post.pinned && <span className="ml-2 text-xs text-slate-500">📌 Đã ghim</span>}
          </p>
          <p className="text-xs text-slate-400" title={formatDateTime(post.createdAt)}>
            {timeAgo(post.createdAt)}
          </p>
        </div>
        <div className="flex shrink-0 gap-1 text-xs">
          {canManage && (
            <button type="button" className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100" disabled={busy}
              onClick={() => act(() => api.patch(`/posts/${post._id}/pin`))}>
              {post.pinned ? 'Bỏ ghim' : 'Ghim'}
            </button>
          )}
          {isAuthor && !editing && (
            <button type="button" className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100" onClick={() => { setDraft(post.content); setEditing(true); }}>Sửa</button>
          )}
          {(isAuthor || canManage) && (
            <button type="button" className="rounded px-2 py-1 text-red-600 hover:bg-red-50" disabled={busy}
              onClick={() => window.confirm('Xóa bài đăng này?') && act(() => api.delete(`/posts/${post._id}`))}>
              Xóa
            </button>
          )}
        </div>
      </header>

      <div className="mt-3">
        {editing ? (
          <div className="space-y-2">
            <textarea className="input" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
            <div className="flex gap-2">
              <button type="button" className="btn-primary" disabled={busy || !draft.trim()}
                onClick={() => act(async () => { await api.put(`/posts/${post._id}`, { content: draft }); setEditing(false); })}>
                Lưu
              </button>
              <button type="button" className="btn-outline" onClick={() => setEditing(false)}>Hủy</button>
            </div>
          </div>
        ) : (
          <RichText text={post.content} mentions={post.mentions} />
        )}
        {post.fileUrl && <Attachment post={post} />}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
        {REACTIONS.map(([type, emoji]) => {
          const c = counts.find((x) => x.type === type);
          return (
            <button
              key={type}
              type="button"
              disabled={busy}
              title={c ? c.users.join(', ') : ''}
              onClick={() => act(() => api.post(`/posts/${post._id}/reactions`, { type }))}
              className={`rounded-full border px-2 py-0.5 text-sm transition ${mine === type ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'} ${c ? '' : 'opacity-60 hover:opacity-100'}`}
            >
              {emoji}{c && <span className="ml-1 text-xs text-slate-600">{c.users.length}</span>}
            </button>
          );
        })}
        <span className="ml-auto text-xs text-slate-400">{post.comments.length} bình luận</span>
      </div>

      {post.comments.length > 3 && !showAll && (
        <button type="button" className="mt-2 text-xs link" onClick={() => setShowAll(true)}>
          Xem tất cả {post.comments.length} bình luận
        </button>
      )}
      <ul className="mt-2 space-y-2">
        {comments.map((c) => (
          <li key={c._id} className="flex gap-2">
            <Avatar user={c.author} size="sm" />
            <div className="min-w-0 flex-1 rounded-lg bg-slate-50 px-3 py-2">
              <p className="text-xs">
                <span className="font-semibold">{c.author?.name}</span>
                <span className="ml-2 text-slate-400">{timeAgo(c.createdAt)}</span>
                {(c.author?._id === me._id || canManage) && (
                  <button type="button" className="ml-2 text-slate-400 hover:text-red-600"
                    onClick={() => act(() => api.delete(`/posts/${post._id}/comments/${c._id}`))}>
                    Xóa
                  </button>
                )}
              </p>
              <p className="whitespace-pre-line break-words text-sm text-slate-700">{c.content}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <input
          className="input"
          placeholder="Viết bình luận..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendComment(); } }}
        />
        <button type="button" className="btn-outline" disabled={busy || !comment.trim()} onClick={sendComment}>Gửi</button>
      </div>
    </article>
  );
}

function Composer({ courseId, canManage, members, onError }) {
  const [content, setContent] = useState('');
  const [mentioned, setMentioned] = useState([]);
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const submit = async () => {
    if (!content.trim() || busy) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append('content', content);
      // Chỉ giữ những người vẫn còn @Tên trong nội dung
      const ids = mentioned.filter((m) => content.includes(`@${m.name}`)).map((m) => m._id);
      body.append('mentions', JSON.stringify([...new Set(ids)]));
      if (isAnnouncement) body.append('isAnnouncement', 'true');
      if (file) body.append('file', file);
      await api.post(`/courses/${courseId}/posts`, body);
      setContent('');
      setMentioned([]);
      setIsAnnouncement(false);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card mb-4 p-4">
      <MentionTextarea
        value={content}
        onChange={setContent}
        members={members}
        onMention={(m) => setMentioned((prev) => [...prev, m])}
        onSubmit={submit}
        placeholder="Chia sẻ với lớp... Gõ @ để nhắc tên một thành viên (Ctrl+Enter để đăng)"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="btn-outline cursor-pointer">
          📎 Đính kèm
          <input ref={fileRef} type="file" className="hidden" onChange={(e) => setFile(e.target.files[0] || null)} />
        </label>
        {file && (
          <span className="flex items-center gap-1 text-sm text-slate-600">
            <span className="max-w-[12rem] truncate">{file.name}</span>
            <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => { setFile(null); fileRef.current.value = ''; }} aria-label="Bỏ file">✕</button>
          </span>
        )}
        {canManage && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={isAnnouncement} onChange={(e) => setIsAnnouncement(e.target.checked)} />
            Đăng dạng thông báo
          </label>
        )}
        <button type="button" className="btn-primary ml-auto" disabled={busy || !content.trim()} onClick={submit}>
          {busy ? 'Đang đăng...' : 'Đăng'}
        </button>
      </div>
    </div>
  );
}

export default function PostsTab({ courseId, canManage }) {
  const me = useSelector((s) => s.auth.user);
  const { connected } = useSocket();
  const [pinned, setPinned] = useState([]);
  const [posts, setPosts] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    try {
      const [{ data }, { data: mem }] = await Promise.all([
        api.get(`/courses/${courseId}/posts`),
        api.get(`/courses/${courseId}/members`),
      ]);
      setPinned(data.pinned);
      setPosts(data.posts);
      setHasMore(data.hasMore);
      setMembers(mem.filter((m) => m._id !== me._id));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [courseId, me._id]);

  // Tải lại khi (tái) kết nối socket để không sót bài đăng
  useEffect(() => { load(); }, [load, connected]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const { data } = await api.get(`/courses/${courseId}/posts`, { params: { before: posts[posts.length - 1].createdAt } });
      setPosts((prev) => [...prev, ...data.posts.filter((p) => !prev.some((x) => x._id === p._id))]);
      setHasMore(data.hasMore);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoadingMore(false);
    }
  };

  const upsert = (post) => {
    const without = (list) => list.filter((p) => p._id !== post._id);
    if (post.pinned) {
      setPosts((prev) => prev && without(prev));
      setPinned((prev) => [post, ...without(prev)]);
    } else {
      setPinned((prev) => without(prev));
      setPosts((prev) => {
        if (!prev) return prev;
        const idx = prev.findIndex((p) => p._id === post._id);
        if (idx >= 0) return prev.map((p) => (p._id === post._id ? post : p));
        return [post, ...prev].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      });
    }
  };

  useSocketEvent('post:created', (p) => p.course === courseId && upsert(p));
  useSocketEvent('post:updated', (p) => p.course === courseId && upsert(p));
  useSocketEvent('post:deleted', ({ _id }) => {
    setPinned((prev) => prev.filter((p) => p._id !== _id));
    setPosts((prev) => prev && prev.filter((p) => p._id !== _id));
  });

  if (!posts) return error ? <Alert>{error}</Alert> : <Loading />;

  return (
    <div className="mx-auto max-w-3xl">
      <Alert onClose={() => setError('')}>{error}</Alert>
      <Composer courseId={courseId} canManage={canManage} members={members} onError={setError} />
      <div className="space-y-4">
        {pinned.map((p) => <PostCard key={p._id} post={p} me={me} canManage={canManage} onError={setError} />)}
        {posts.map((p) => <PostCard key={p._id} post={p} me={me} canManage={canManage} onError={setError} />)}
        {!pinned.length && !posts.length && <Empty>Chưa có bài đăng nào. Hãy là người đầu tiên chia sẻ với lớp!</Empty>}
        {hasMore && (
          <button type="button" className="btn-outline w-full" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Đang tải...' : 'Xem bài cũ hơn'}
          </button>
        )}
      </div>
    </div>
  );
}
