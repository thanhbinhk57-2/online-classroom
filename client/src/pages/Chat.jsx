import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { downloadFile, errorMessage } from '../api/client';
import Avatar from '../components/Avatar';
import MentionTextarea, { keptMentions, RichText } from '../components/MentionTextarea';
import { Alert, Loading } from '../components/ui';
import useAuthBlobUrl from '../hooks/useAuthBlobUrl';
import { useSocket, useSocketEvent } from '../realtime/SocketProvider';
import {
  formatDate, formatSize, formatTime, ROLE_LABEL, sameDay, timeAgo,
} from '../utils/format';
import { presenceOf } from '../utils/presence';
import {
  ArrowLeft, MessagesSquare, Paperclip, Pencil, Reply, Search, SendHorizontal, SmilePlus, SquarePen, Trash2, Users, Video, X,
} from 'lucide-react';

// Phải khớp Message.REACTIONS phía server
const REACTIONS = [['like', '👍'], ['love', '❤️'], ['haha', '😂'], ['wow', '😮'], ['sad', '😢']];

const convTitle = (c, meId) => (c.type === 'group'
  ? c.name
  : c.members.find((m) => m._id !== meId)?.name || 'Cuộc trò chuyện');

const scrollToMessage = (id) => {
  const el = document.getElementById(`msg-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1200);
};

/* ---------- Tạo cuộc trò chuyện mới ---------- */
function NewConversation({ onClose, onCreated }) {
  const [contacts, setContacts] = useState(null);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/chat/contacts').then(({ data }) => setContacts(data)).catch((e) => setError(errorMessage(e)));
  }, []);

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const filtered = (contacts || []).filter((c) => `${c.name} ${c.email}`.toLowerCase().includes(q.toLowerCase()));
  const isGroup = selected.length > 1;

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/chat/conversations', { userIds: selected, ...(isGroup ? { name } : {}) });
      onCreated(data);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
      <div className="card flex max-h-[85vh] w-full max-w-md flex-col p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Cuộc trò chuyện mới</h2>
          <button type="button" className="text-slate-400 hover:text-slate-600" onClick={onClose} aria-label="Đóng"><X className="h-5 w-5" /></button>
        </div>
        <Alert>{error}</Alert>
        <input className="input mb-2" placeholder="Tìm theo tên hoặc email..." value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <p className="mb-2 text-xs text-slate-500">Chọn 1 người để chat riêng, nhiều người để tạo nhóm. Chỉ hiện người học / dạy chung lớp.</p>
        <div className="min-h-[8rem] flex-1 overflow-y-auto rounded-lg border border-slate-100">
          {!contacts && !error && <Loading />}
          {contacts && !filtered.length && <p className="p-4 text-center text-sm text-slate-500">Không có ai phù hợp.</p>}
          {filtered.map((c) => (
            <label key={c._id} className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
              <input type="checkbox" checked={selected.includes(c._id)} onChange={() => toggle(c._id)} />
              <Avatar user={c} size="sm" presence />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{c.name}</span>
                <span className="block truncate text-xs text-slate-400">{c.statusMessage || c.email}</span>
              </span>
              <span className="text-xs text-slate-400">{ROLE_LABEL[c.role]}</span>
            </label>
          ))}
        </div>
        {isGroup && (
          <input className="input mt-3" placeholder="Tên nhóm, ví dụ: Nhóm 3 - Đồ án MERN" value={name} onChange={(e) => setName(e.target.value)} />
        )}
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Hủy</button>
          <button type="button" className="btn-primary" disabled={busy || !selected.length || (isGroup && !name.trim())} onClick={create}>
            {isGroup ? `Tạo nhóm (${selected.length + 1})` : 'Bắt đầu chat'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Một tin nhắn ---------- */
function ChatImage({ message }) {
  const src = useAuthBlobUrl(message.fileUrl);
  if (!src) return <div className="h-40 w-56 animate-pulse rounded-lg bg-slate-200" />;
  return <img src={src} alt={message.fileName} className="max-h-64 max-w-full rounded-lg object-contain" />;
}

// Tin hệ thống "đã bắt đầu cuộc gọi" kèm nút tham gia
function CallNotice({ m, convId }) {
  const navigate = useNavigate();
  return (
    <div className="my-2 flex justify-center">
      <div className="flex w-full max-w-sm items-center gap-3 rounded-xl bg-white px-3 py-2.5 text-sm ring-1 ring-slate-200">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600"><Video className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block text-slate-700">{m.text}</span>
          <span className="text-xs text-slate-400">{formatTime(m.createdAt)}</span>
        </span>
        <button type="button" className="btn-primary shrink-0 px-3 py-1.5" onClick={() => navigate(`/calls/${convId}`)}>Tham gia</button>
      </div>
    </div>
  );
}

function Reactions({ m, meId, mine, onReact }) {
  const groups = REACTIONS
    .map(([type, emoji]) => ({ type, emoji, users: m.reactions.filter((r) => r.type === type) }))
    .filter((g) => g.users.length);
  if (!groups.length) return null;
  return (
    <div className={`-mt-1.5 flex flex-wrap gap-1 ${mine ? 'justify-end pr-2' : 'pl-2'}`}>
      {groups.map((g) => {
        const reacted = g.users.some((r) => r.user?._id === meId);
        return (
          <button
            key={g.type}
            type="button"
            onClick={() => onReact(g.type)}
            title={g.users.map((r) => r.user?.name).join(', ')}
            className={`relative z-[1] rounded-full px-1.5 py-0.5 text-xs shadow-sm ring-1 ${reacted ? 'bg-brand-50 ring-brand-300' : 'bg-white ring-slate-200 hover:bg-slate-50'}`}
          >
            {g.emoji} {g.users.length > 1 && <span className="text-slate-600">{g.users.length}</span>}
          </button>
        );
      })}
    </div>
  );
}

function MessageBubble({
  m, mine, meId, showSender, onError, onReply, onEdit, onRecall, onReact,
}) {
  const [picker, setPicker] = useState(false);
  const [confirmRecall, setConfirmRecall] = useState(false);
  const download = () => downloadFile(m.fileUrl, m.fileName).catch((e) => onError(errorMessage(e)));
  const deleted = Boolean(m.deletedAt);

  const actionBtn = 'rounded px-1.5 py-1 text-xs text-slate-600 hover:bg-slate-100';

  return (
    <div id={`msg-${m._id}`} className={`group flex rounded-lg transition-colors ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[85%] flex-col sm:max-w-[75%] ${mine ? 'items-end' : 'items-start'}`}>
        {showSender && !mine && <span className="mb-0.5 ml-1 text-xs text-slate-500">{m.sender?.name}</span>}
        <div className={`relative flex items-center gap-1 ${mine ? 'flex-row-reverse' : ''}`}>
          <div
            className={`rounded-2xl px-3 py-2 text-sm ${deleted
              ? 'bg-transparent italic text-slate-400 ring-1 ring-slate-200'
              : mine ? 'rounded-br-sm bg-brand-600 text-white' : 'rounded-bl-sm bg-white text-slate-800 shadow-sm ring-1 ring-slate-200'}`}
          >
            {deleted ? (
              <span>Tin nhắn đã được thu hồi</span>
            ) : (
              <>
                {m.replyTo && (
                  <button
                    type="button"
                    onClick={() => scrollToMessage(m.replyTo._id)}
                    className={`mb-1.5 block w-full rounded-md border-l-4 px-2 py-1 text-left text-xs ${mine ? 'border-brand-200 bg-brand-500/60 text-brand-50' : 'border-brand-400 bg-slate-100 text-slate-600'}`}
                  >
                    <span className="block font-semibold">{m.replyTo.sender?.name || 'Tin nhắn'}</span>
                    <span className={`line-clamp-2 ${m.replyTo.deleted ? 'italic' : ''}`}>{m.replyTo.text}</span>
                  </button>
                )}
                {m.fileUrl && m.isImage && (
                  <button type="button" onClick={download} className="mb-1 block" title="Tải ảnh"><ChatImage message={m} /></button>
                )}
                {m.fileUrl && !m.isImage && (
                  <button type="button" onClick={download} className={`mb-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-left ${mine ? 'bg-brand-500 hover:bg-brand-400' : 'bg-slate-100 hover:bg-slate-200'}`}>
                    <Paperclip className="h-4 w-4 shrink-0" /> <span className="max-w-[14rem] truncate">{m.fileName}</span>
                    <span className={`text-xs ${mine ? 'text-brand-100' : 'text-slate-400'}`}>{formatSize(m.fileSize)}</span>
                  </button>
                )}
                {m.text && <RichText text={m.text} mentions={m.mentions} className={mine ? 'text-white' : 'text-slate-800'} />}
              </>
            )}
          </div>

          {/* Thanh thao tác: hiện khi rê chuột / chạm vào tin */}
          {!deleted && (
            <div className={`flex shrink-0 items-center rounded-md bg-white shadow-sm ring-1 ring-slate-200 ${picker || confirmRecall ? 'flex' : 'invisible group-hover:visible group-focus-within:visible'}`}>
              {confirmRecall ? (
                <>
                  <span className="px-1.5 text-xs text-slate-600">Thu hồi tin này?</span>
                  <button type="button" className={`${actionBtn} font-medium text-red-600`} onClick={() => { setConfirmRecall(false); onRecall(m); }}>Thu hồi</button>
                  <button type="button" className={actionBtn} onClick={() => setConfirmRecall(false)}>Hủy</button>
                </>
              ) : picker ? (
                <>
                  {REACTIONS.map(([type, emoji]) => (
                    <button key={type} type="button" className="rounded px-1 py-0.5 text-base hover:scale-125 hover:bg-slate-100" onClick={() => { setPicker(false); onReact(m, type); }} aria-label={type}>
                      {emoji}
                    </button>
                  ))}
                  <button type="button" className={actionBtn} onClick={() => setPicker(false)} aria-label="Đóng"><X className="h-3.5 w-3.5" /></button>
                </>
              ) : (
                <>
                  <button type="button" className={actionBtn} onClick={() => setPicker(true)} title="Bày tỏ cảm xúc" aria-label="Bày tỏ cảm xúc"><SmilePlus className="h-4 w-4" /></button>
                  <button type="button" className={actionBtn} onClick={() => onReply(m)} title="Trả lời" aria-label="Trả lời"><Reply className="h-4 w-4" /></button>
                  {mine && m.kind === 'text' && <button type="button" className={actionBtn} onClick={() => onEdit(m)} title="Sửa" aria-label="Sửa"><Pencil className="h-4 w-4" /></button>}
                  {mine && <button type="button" className={`${actionBtn} hover:text-red-600`} onClick={() => setConfirmRecall(true)} title="Thu hồi" aria-label="Thu hồi"><Trash2 className="h-4 w-4" /></button>}
                </>
              )}
            </div>
          )}
        </div>
        {!deleted && <Reactions m={m} meId={meId} mine={mine} onReact={(type) => onReact(m, type)} />}
        <span className="mx-1 mt-0.5 text-[10px] text-slate-400">
          {formatTime(m.createdAt)}{m.editedAt && !deleted ? ' · đã sửa' : ''}
        </span>
      </div>
    </div>
  );
}

/* ---------- Khung chat ---------- */
function ConversationPane({ conv, me, onError, onBack }) {
  const { socket, online, statuses } = useSocket();
  const navigate = useNavigate();
  const [messages, setMessages] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [mentioned, setMentioned] = useState([]);
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [sending, setSending] = useState(false);
  const [calling, setCalling] = useState(false);
  const [typing, setTyping] = useState({}); // userId -> name
  const listRef = useRef(null);
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const stickBottom = useRef(true);
  const prevHeight = useRef(null);
  const typingSent = useRef(0);
  const typingStop = useRef(null);
  const typingTimers = useRef({});

  const markRead = useCallback(() => {
    if (document.visibilityState === 'visible') api.post(`/chat/conversations/${conv._id}/read`).catch(() => {});
  }, [conv._id]);

  useEffect(() => {
    let cancelled = false;
    setMessages(null);
    setTyping({});
    stickBottom.current = true;
    api.get(`/chat/conversations/${conv._id}/messages`).then(({ data }) => {
      if (cancelled) return;
      setMessages(data.messages);
      setHasMore(data.hasMore);
      markRead();
    }).catch((e) => onError(errorMessage(e)));
    return () => { cancelled = true; };
  }, [conv._id, markRead, onError]);

  useEffect(() => {
    const onVisible = () => markRead();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [markRead]);

  // Giữ vị trí cuộn: xuống cuối khi có tin mới, giữ nguyên khi tải tin cũ
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || !messages) return;
    if (prevHeight.current !== null) {
      el.scrollTop = el.scrollHeight - prevHeight.current;
      prevHeight.current = null;
    } else if (stickBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, typing]);

  const upsert = (msg) => setMessages((prev) => {
    if (!prev) return prev;
    const i = prev.findIndex((x) => x._id === msg._id);
    if (i === -1) return [...prev, msg];
    const next = [...prev];
    next[i] = msg;
    return next;
  });

  useSocketEvent('chat:message', ({ conversationId, message }) => {
    if (conversationId !== conv._id) return;
    upsert(message);
    setTyping((t) => { const n = { ...t }; delete n[message.sender?._id]; return n; });
    if (message.sender?._id !== me._id) markRead();
  });

  // Sửa / thu hồi / thả cảm xúc: thay tin trong danh sách, và cập nhật các trích dẫn tới tin đó
  useSocketEvent('chat:message:updated', ({ conversationId, message }) => {
    if (conversationId !== conv._id) return;
    setMessages((prev) => prev && prev.map((x) => {
      if (x._id === message._id) return message;
      if (x.replyTo?._id === message._id) {
        return {
          ...x,
          replyTo: {
            ...x.replyTo,
            deleted: Boolean(message.deletedAt),
            text: message.deletedAt ? 'Tin nhắn đã được thu hồi' : (message.text || x.replyTo.text),
          },
        };
      }
      return x;
    }));
    if (message.deletedAt && editing?._id === message._id) cancelCompose();
  });

  useSocketEvent('chat:typing', ({ conversationId, userId, name, typing: on }) => {
    if (conversationId !== conv._id) return;
    clearTimeout(typingTimers.current[userId]);
    setTyping((t) => { const n = { ...t }; if (on) n[userId] = name; else delete n[userId]; return n; });
    if (on) {
      typingTimers.current[userId] = setTimeout(
        () => setTyping((t) => { const n = { ...t }; delete n[userId]; return n; }),
        5000,
      );
    }
  });

  useEffect(() => () => Object.values(typingTimers.current).forEach(clearTimeout), []);

  const emitTyping = (on) => socket?.emit('chat:typing', { conversationId: conv._id, typing: on });

  const onInput = (value) => {
    setText(value);
    if (editing) return;
    const now = Date.now();
    if (now - typingSent.current > 2000) {
      typingSent.current = now;
      emitTyping(true);
    }
    clearTimeout(typingStop.current);
    typingStop.current = setTimeout(() => { typingSent.current = 0; emitTyping(false); }, 3000);
  };

  function cancelCompose() {
    setEditing(null);
    setReplyTo(null);
    setText('');
    setMentioned([]);
  }

  const startReply = (m) => {
    setEditing(null);
    setReplyTo(m);
    inputRef.current?.focus();
  };

  const startEdit = (m) => {
    setReplyTo(null);
    setFile(null);
    setEditing(m);
    setText(m.text);
    setMentioned(m.mentions || []);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const send = async () => {
    if (sending) return;
    if (editing ? !text.trim() && !editing.fileUrl : !text.trim() && !file) return;
    setSending(true);
    clearTimeout(typingStop.current);
    typingSent.current = 0;
    if (!editing) emitTyping(false);
    try {
      if (editing) {
        const { data } = await api.put(`/chat/messages/${editing._id}`, { text });
        upsert(data);
      } else {
        const body = new FormData();
        if (text.trim()) body.append('text', text);
        if (file) body.append('file', file);
        if (replyTo) body.append('replyTo', replyTo._id);
        const ids = keptMentions(text, mentioned);
        if (ids.length) body.append('mentions', JSON.stringify(ids));
        const { data } = await api.post(`/chat/conversations/${conv._id}/messages`, body);
        stickBottom.current = true;
        upsert(data);
        setFile(null);
        if (fileRef.current) fileRef.current.value = '';
      }
      cancelCompose();
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const recall = async (m) => {
    try {
      upsert((await api.delete(`/chat/messages/${m._id}`)).data);
      if (editing?._id === m._id) cancelCompose();
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  const react = async (m, type) => {
    try {
      upsert((await api.post(`/chat/messages/${m._id}/reactions`, { type })).data);
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  const startCall = async () => {
    setCalling(true);
    try {
      await api.post(`/chat/conversations/${conv._id}/call`);
      navigate(`/calls/${conv._id}`);
    } catch (e) {
      onError(errorMessage(e));
      setCalling(false);
    }
  };

  const loadOlder = async () => {
    try {
      const { data } = await api.get(`/chat/conversations/${conv._id}/messages`, { params: { before: messages[0].createdAt } });
      prevHeight.current = listRef.current.scrollHeight;
      setMessages((prev) => [...data.messages, ...prev]);
      setHasMore(data.hasMore);
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  // Phím tắt kiểu Teams: Esc hủy trả lời / sửa; ↑ khi ô trống để sửa tin cuối của mình
  const onComposerKey = (e) => {
    if (e.key === 'Escape' && (editing || replyTo)) {
      e.preventDefault();
      cancelCompose();
    } else if (e.key === 'ArrowUp' && !text && !editing && messages) {
      const last = [...messages].reverse().find((m) => m.sender?._id === me._id && m.kind === 'text' && !m.deletedAt);
      if (last) { e.preventDefault(); startEdit(last); }
    }
  };

  const others = conv.members.filter((m) => m._id !== me._id);
  const title = convTitle(conv, me._id);
  const other = conv.type === 'direct' ? others[0] : null;
  const otherPresence = other ? presenceOf(other._id, online, statuses) : null;

  // "Đã xem": tin cuối của mình mà người khác đã đọc
  const lastMine = messages && [...messages].reverse().find((m) => m.sender?._id === me._id && m.kind !== 'call');
  const seenBy = lastMine
    ? others.filter((m) => m.lastReadAt && new Date(m.lastReadAt) >= new Date(lastMine.createdAt))
    : [];
  const typingNames = Object.values(typing);
  const canSend = editing ? Boolean(text.trim() || editing.fileUrl) : Boolean(text.trim() || file);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5 sm:px-4">
        <button type="button" className="-ml-1 rounded p-1 text-slate-500 hover:bg-slate-100 md:hidden" onClick={onBack} aria-label="Về danh sách"><ArrowLeft className="h-5 w-5" /></button>
        {conv.type === 'group'
          ? <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Users className="h-[18px] w-[18px]" /></span>
          : <Avatar user={other} presence />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{title}</p>
          <p className="truncate text-xs text-slate-500">
            {conv.type === 'group'
              ? `${conv.members.length} thành viên · ${conv.members.filter((m) => online.has(m._id)).length} đang online`
              : `${otherPresence.label}${other?.statusMessage ? ` · ${other.statusMessage}` : ''}`}
          </p>
        </div>
        <button type="button" className="btn-outline shrink-0" onClick={startCall} disabled={calling} title="Gọi video">
          <Video className="h-4 w-4" /> <span className="hidden sm:inline">{calling ? 'Đang gọi...' : 'Gọi video'}</span>
        </button>
      </div>

      <div
        ref={listRef}
        className="thin-scroll min-h-0 flex-1 space-y-2 overflow-y-auto bg-canvas px-3 py-3 sm:px-5"
        onScroll={(e) => {
          const el = e.currentTarget;
          stickBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {!messages && <Loading />}
        {hasMore && (
          <div className="text-center">
            <button type="button" className="text-xs link" onClick={loadOlder}>Tải tin nhắn cũ hơn</button>
          </div>
        )}
        {messages && !messages.length && (
          <p className="py-10 text-center text-sm text-slate-500">Chưa có tin nhắn nào. Gửi lời chào để bắt đầu.</p>
        )}
        {messages && messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
          return (
            <div key={m._id}>
              {newDay && (
                <div className="my-3 text-center text-[11px] text-slate-400">
                  <span className="rounded-full bg-white px-2 py-0.5 ring-1 ring-slate-200">{formatDate(m.createdAt)}</span>
                </div>
              )}
              {m.kind === 'call' ? (
                <CallNotice m={m} convId={conv._id} />
              ) : (
                <MessageBubble
                  m={m}
                  mine={m.sender?._id === me._id}
                  meId={me._id}
                  showSender={conv.type === 'group' && (newDay || prev?.sender?._id !== m.sender?._id || prev?.kind === 'call')}
                  onError={onError}
                  onReply={startReply}
                  onEdit={startEdit}
                  onRecall={recall}
                  onReact={react}
                />
              )}
              {lastMine && m._id === lastMine._id && seenBy.length > 0 && (
                <p className="mr-1 text-right text-[10px] text-slate-400">
                  {conv.type === 'group' ? `Đã xem bởi ${seenBy.map((s) => s.name).join(', ')}` : 'Đã xem'}
                </p>
              )}
            </div>
          );
        })}
        {typingNames.length > 0 && (
          <p className="text-xs italic text-slate-500">
            {typingNames.join(', ')} đang nhập<span className="animate-pulse">...</span>
          </p>
        )}
      </div>

      <div className="border-t border-slate-200 p-2 sm:p-3">
        {(replyTo || editing) && (
          <div className="mb-2 flex items-start gap-2 rounded-md border-l-4 border-brand-400 bg-brand-50 px-3 py-1.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-brand-700">
                {editing ? 'Đang sửa tin nhắn' : `Trả lời ${replyTo.sender?._id === me._id ? 'chính bạn' : replyTo.sender?.name}`}
              </p>
              {replyTo && <p className="truncate text-xs text-slate-600">{replyTo.text || `📎 ${replyTo.fileName}`}</p>}
              {editing && <p className="text-[11px] text-slate-500">Enter để lưu · Esc để hủy</p>}
            </div>
            <button type="button" className="text-slate-400 hover:text-slate-600" onClick={cancelCompose} aria-label="Hủy"><X className="h-4 w-4" /></button>
          </div>
        )}
        {file && !editing && (
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-600">
            <Paperclip className="h-4 w-4 shrink-0" /> <span className="max-w-xs truncate">{file.name}</span>
            <span className="text-xs text-slate-400">{formatSize(file.size)}</span>
            <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => { setFile(null); fileRef.current.value = ''; }} aria-label="Bỏ file"><X className="h-4 w-4" /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          {!editing && (
            <label className="icon-btn h-[38px] w-[38px] shrink-0 cursor-pointer" title="Đính kèm file / ảnh" aria-label="Đính kèm file / ảnh">
              <Paperclip className="h-5 w-5" />
              <input ref={fileRef} type="file" className="hidden" onChange={(e) => setFile(e.target.files[0] || null)} />
            </label>
          )}
          <MentionTextarea
            ref={inputRef}
            className="input max-h-32 min-h-[38px] resize-none"
            rows={1}
            placeholder={conv.type === 'group' ? 'Nhắn tin, gõ @ để nhắc tên' : 'Nhập tin nhắn...'}
            title="Enter để gửi, Shift+Enter để xuống dòng"
            value={text}
            onChange={onInput}
            members={conv.type === 'group' ? others : []}
            onMention={(m) => setMentioned((prev) => (prev.some((x) => x._id === m._id) ? prev : [...prev, m]))}
            onSubmit={send}
            submitOnEnter
            dropUp
            onKeyDown={onComposerKey}
          />
          <button type="button" className="btn-primary h-[38px] shrink-0" onClick={send} disabled={sending || !canSend} aria-label={editing ? 'Lưu' : 'Gửi'}>
            {editing ? 'Lưu' : <><SendHorizontal className="h-4 w-4" /><span className="hidden sm:inline">Gửi</span></>}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Trang Chat ---------- */
export default function Chat() {
  const me = useSelector((s) => s.auth.user);
  const { connected } = useSocket();
  const [params, setParams] = useSearchParams();
  const activeId = params.get('c');
  const [convs, setConvs] = useState(null);
  const [error, setError] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [q, setQ] = useState('');
  const [typingIn, setTypingIn] = useState({}); // conversationId -> true

  const load = useCallback(() => {
    api.get('/chat/conversations').then(({ data }) => setConvs(data)).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(() => { load(); }, [load, connected]);

  const select = (id) => setParams(id ? { c: id } : {});

  useSocketEvent('chat:conversation', (c) => setConvs((prev) => prev && (prev.some((x) => x._id === c._id) ? prev : [c, ...prev])));

  useSocketEvent('chat:message', ({ conversationId, message, lastMessage }) => {
    setConvs((prev) => {
      if (!prev) return prev;
      const c = prev.find((x) => x._id === conversationId);
      if (!c) { load(); return prev; }
      const mine = message.sender?._id === me._id;
      const updated = {
        ...c,
        lastMessage,
        updatedAt: lastMessage.at,
        unread: mine || conversationId === activeId ? 0 : c.unread + 1,
      };
      return [updated, ...prev.filter((x) => x._id !== conversationId)];
    });
    setTypingIn((t) => ({ ...t, [conversationId]: false }));
  });

  // Sửa / thu hồi tin cuối: cập nhật dòng xem trước
  useSocketEvent('chat:message:updated', ({ conversationId, lastMessage }) => {
    if (!lastMessage) return;
    setConvs((prev) => prev && prev.map((c) => (c._id === conversationId ? { ...c, lastMessage } : c)));
  });

  useSocketEvent('chat:read', ({ conversationId, userId, at }) => {
    setConvs((prev) => prev && prev.map((c) => (c._id !== conversationId ? c : {
      ...c,
      unread: userId === me._id ? 0 : c.unread,
      members: c.members.map((m) => (m._id === userId ? { ...m, lastReadAt: at } : m)),
    })));
  });

  // Ai đó đổi tên / ảnh đại diện / lời nhắn trạng thái
  useSocketEvent('user:updated', (u) => {
    setConvs((prev) => prev && prev.map((c) => (c.members.some((m) => m._id === u._id)
      ? { ...c, members: c.members.map((m) => (m._id === u._id ? { ...m, ...u } : m)) }
      : c)));
  });

  useSocketEvent('chat:typing', ({ conversationId, typing }) => {
    setTypingIn((t) => ({ ...t, [conversationId]: typing }));
  });

  const active = convs?.find((c) => c._id === activeId);
  const onError = useCallback((msg) => setError(msg), []);

  const visible = useMemo(() => (convs || []).filter((c) => convTitle(c, me._id).toLowerCase().includes(q.toLowerCase())), [convs, q, me._id]);

  return (
    <div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <div className="card flex h-[calc(100dvh-10.75rem)] min-h-[24rem] overflow-hidden md:h-[calc(100dvh-7.5rem)] md:min-h-[28rem]">
        {/* Danh sách cuộc trò chuyện */}
        <aside className={`w-full shrink-0 flex-col border-r border-slate-200 md:flex md:w-80 ${active ? 'hidden' : 'flex'}`}>
          <div className="space-y-3 border-b border-slate-200 p-3">
            <div className="flex items-center justify-between">
              <h1 className="pl-1 text-lg font-bold tracking-tight text-slate-900">Tin nhắn</h1>
              <button type="button" className="icon-btn text-brand-700" onClick={() => setShowNew(true)} title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới">
                <SquarePen className="h-5 w-5" />
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="input h-9 bg-slate-50 py-1.5 pl-9" placeholder="Lọc cuộc trò chuyện" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {!convs && <Loading />}
            {convs && !visible.length && (
              <p className="p-6 text-center text-sm text-slate-500">
                {convs.length ? 'Không tìm thấy.' : 'Chưa có cuộc trò chuyện. Bấm nút bút ở trên để bắt đầu.'}
              </p>
            )}
            {visible.map((c) => {
              const other = c.members.find((m) => m._id !== me._id);
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => select(c._id)}
                  className={`relative flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${c._id === activeId ? 'bg-brand-50 before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-brand-600' : 'hover:bg-slate-50'}`}
                >
                  {c.type === 'group'
                    ? <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Users className="h-[18px] w-[18px]" /></span>
                    : <Avatar user={other} presence />}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${c.unread ? 'font-semibold' : ''}`}>{convTitle(c, me._id)}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">{c.lastMessage ? timeAgo(c.lastMessage.at) : ''}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-xs ${typingIn[c._id] ? 'italic text-brand-600' : c.unread ? 'font-medium text-slate-700' : 'text-slate-500'}`}>
                        {typingIn[c._id] ? 'đang nhập...' : c.lastMessage
                          ? `${String(c.lastMessage.sender) === me._id ? 'Bạn: ' : ''}${c.lastMessage.text}`
                          : 'Chưa có tin nhắn'}
                      </span>
                      {c.unread > 0 && (
                        <span className="shrink-0 rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white">{c.unread}</span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Khung chat */}
        <section className={`min-w-0 flex-1 flex-col ${active ? 'flex' : 'hidden md:flex'}`}>
          {active ? (
            <ConversationPane key={active._id} conv={active} me={me} onError={onError} onBack={() => select(null)} />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-slate-500">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><MessagesSquare className="h-7 w-7" /></span>
              <p className="text-sm">Chọn một cuộc trò chuyện hoặc bắt đầu cuộc trò chuyện mới.</p>
              <button type="button" className="btn-primary" onClick={() => setShowNew(true)}>Cuộc trò chuyện mới</button>
            </div>
          )}
        </section>
      </div>

      {showNew && (
        <NewConversation
          onClose={() => setShowNew(false)}
          onCreated={(c) => {
            setConvs((prev) => (prev ? [c, ...prev.filter((x) => x._id !== c._id)] : [c]));
            setShowNew(false);
            select(c._id);
          }}
        />
      )}
    </div>
  );
}

