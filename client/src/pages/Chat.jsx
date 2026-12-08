import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import api, { downloadFile, errorMessage } from '../api/client';
import Avatar from '../components/Avatar';
import { Alert, Loading } from '../components/ui';
import useAuthBlobUrl from '../hooks/useAuthBlobUrl';
import { useSocket, useSocketEvent } from '../realtime/SocketProvider';
import {
  formatDate, formatSize, formatTime, ROLE_LABEL, sameDay, timeAgo,
} from '../utils/format';

const convTitle = (c, meId) => (c.type === 'group'
  ? c.name
  : c.members.find((m) => m._id !== meId)?.name || 'Cuộc trò chuyện');

/* ---------- Tạo cuộc trò chuyện mới ---------- */
function NewConversation({ onClose, onCreated, online }) {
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
          <button type="button" className="text-slate-400 hover:text-slate-600" onClick={onClose} aria-label="Đóng">✕</button>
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
              <Avatar user={c} size="sm" online={online.has(c._id)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{c.name}</span>
                <span className="block truncate text-xs text-slate-400">{c.email}</span>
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

function MessageBubble({ m, mine, showSender, onError }) {
  const download = () => downloadFile(m.fileUrl, m.fileName).catch((e) => onError(errorMessage(e)));
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[75%] ${mine ? 'items-end' : 'items-start'} flex flex-col`}>
        {showSender && !mine && <span className="mb-0.5 ml-1 text-xs text-slate-500">{m.sender?.name}</span>}
        <div className={`rounded-2xl px-3 py-2 text-sm ${mine ? 'rounded-br-sm bg-indigo-600 text-white' : 'rounded-bl-sm bg-white text-slate-800 shadow-sm ring-1 ring-slate-200'}`}>
          {m.fileUrl && m.isImage && (
            <button type="button" onClick={download} className="mb-1 block" title="Tải ảnh"><ChatImage message={m} /></button>
          )}
          {m.fileUrl && !m.isImage && (
            <button type="button" onClick={download} className={`mb-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-left ${mine ? 'bg-indigo-500 hover:bg-indigo-400' : 'bg-slate-100 hover:bg-slate-200'}`}>
              📎 <span className="max-w-[14rem] truncate">{m.fileName}</span>
              <span className={`text-xs ${mine ? 'text-indigo-100' : 'text-slate-400'}`}>{formatSize(m.fileSize)}</span>
            </button>
          )}
          {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
        </div>
        <span className="mx-1 mt-0.5 text-[10px] text-slate-400">{formatTime(m.createdAt)}</span>
      </div>
    </div>
  );
}

/* ---------- Khung chat ---------- */
function ConversationPane({ conv, me, online, onError }) {
  const { socket } = useSocket();
  const [messages, setMessages] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState({}); // userId -> name
  const listRef = useRef(null);
  const fileRef = useRef(null);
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

  useSocketEvent('chat:message', ({ conversationId, message }) => {
    if (conversationId !== conv._id) return;
    setMessages((prev) => (prev && !prev.some((x) => x._id === message._id) ? [...prev, message] : prev));
    setTyping((t) => { const n = { ...t }; delete n[message.sender?._id]; return n; });
    if (message.sender?._id !== me._id) markRead();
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
    const now = Date.now();
    if (now - typingSent.current > 2000) {
      typingSent.current = now;
      emitTyping(true);
    }
    clearTimeout(typingStop.current);
    typingStop.current = setTimeout(() => { typingSent.current = 0; emitTyping(false); }, 3000);
  };

  const send = async () => {
    if ((!text.trim() && !file) || sending) return;
    setSending(true);
    clearTimeout(typingStop.current);
    typingSent.current = 0;
    emitTyping(false);
    try {
      const body = new FormData();
      if (text.trim()) body.append('text', text);
      if (file) body.append('file', file);
      const { data } = await api.post(`/chat/conversations/${conv._id}/messages`, body);
      stickBottom.current = true;
      setMessages((prev) => (prev && !prev.some((x) => x._id === data._id) ? [...prev, data] : prev));
      setText('');
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setSending(false);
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

  const others = conv.members.filter((m) => m._id !== me._id);
  const title = convTitle(conv, me._id);
  const otherOnline = others.some((m) => online.has(m._id));

  // "Đã xem": tin cuối của mình mà người khác đã đọc
  const lastMine = messages && [...messages].reverse().find((m) => m.sender?._id === me._id);
  const seenBy = lastMine
    ? others.filter((m) => m.lastReadAt && new Date(m.lastReadAt) >= new Date(lastMine.createdAt))
    : [];
  const typingNames = Object.values(typing);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
        {conv.type === 'group'
          ? <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-lg">👥</span>
          : <Avatar user={others[0]} online={otherOnline} />}
        <div className="min-w-0">
          <p className="truncate font-semibold">{title}</p>
          <p className="truncate text-xs text-slate-500">
            {conv.type === 'group'
              ? `${conv.members.length} thành viên · ${conv.members.filter((m) => online.has(m._id)).length} đang online`
              : (otherOnline ? 'Đang online' : 'Offline')}
          </p>
        </div>
      </div>

      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-slate-50 px-4 py-3"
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
          <p className="py-10 text-center text-sm text-slate-500">Chưa có tin nhắn. Gửi lời chào nhé 👋</p>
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
              <MessageBubble
                m={m}
                mine={m.sender?._id === me._id}
                showSender={conv.type === 'group' && (newDay || prev?.sender?._id !== m.sender?._id)}
                onError={onError}
              />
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

      <div className="border-t border-slate-200 p-3">
        {file && (
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-600">
            📎 <span className="max-w-xs truncate">{file.name}</span>
            <span className="text-xs text-slate-400">{formatSize(file.size)}</span>
            <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => { setFile(null); fileRef.current.value = ''; }} aria-label="Bỏ file">✕</button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <label className="btn-outline cursor-pointer px-2.5" title="Đính kèm file / ảnh">
            📎
            <input ref={fileRef} type="file" className="hidden" onChange={(e) => setFile(e.target.files[0] || null)} />
          </label>
          <textarea
            className="input max-h-32 min-h-[38px] resize-none"
            rows={1}
            placeholder="Nhập tin nhắn..."
            title="Enter để gửi, Shift+Enter để xuống dòng"
            value={text}
            onChange={(e) => onInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          />
          <button type="button" className="btn-primary" onClick={send} disabled={sending || (!text.trim() && !file)}>Gửi</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Trang Chat ---------- */
export default function Chat() {
  const me = useSelector((s) => s.auth.user);
  const { online, connected } = useSocket();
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

  useSocketEvent('chat:read', ({ conversationId, userId, at }) => {
    setConvs((prev) => prev && prev.map((c) => (c._id !== conversationId ? c : {
      ...c,
      unread: userId === me._id ? 0 : c.unread,
      members: c.members.map((m) => (m._id === userId ? { ...m, lastReadAt: at } : m)),
    })));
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
      <div className="card flex h-[calc(100dvh-14rem)] min-h-[24rem] overflow-hidden md:h-[calc(100vh-9rem)] md:min-h-[28rem]">
        {/* Danh sách cuộc trò chuyện */}
        <aside className={`w-full shrink-0 flex-col border-r border-slate-200 md:flex md:w-80 ${active ? 'hidden' : 'flex'}`}>
          <div className="flex items-center gap-2 border-b border-slate-200 p-3">
            <input className="input" placeholder="Tìm cuộc trò chuyện..." value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="button" className="btn-primary shrink-0" onClick={() => setShowNew(true)} title="Cuộc trò chuyện mới">＋</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {!convs && <Loading />}
            {convs && !visible.length && (
              <p className="p-6 text-center text-sm text-slate-500">
                {convs.length ? 'Không tìm thấy.' : 'Chưa có cuộc trò chuyện. Bấm ＋ để bắt đầu.'}
              </p>
            )}
            {visible.map((c) => {
              const other = c.members.find((m) => m._id !== me._id);
              const isOnline = c.type === 'direct' && other && online.has(other._id);
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => select(c._id)}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50 ${c._id === activeId ? 'bg-indigo-50' : ''}`}
                >
                  {c.type === 'group'
                    ? <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200">👥</span>
                    : <Avatar user={other} online={isOnline} />}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${c.unread ? 'font-semibold' : ''}`}>{convTitle(c, me._id)}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">{c.lastMessage ? timeAgo(c.lastMessage.at) : ''}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-xs ${typingIn[c._id] ? 'italic text-indigo-600' : c.unread ? 'font-medium text-slate-700' : 'text-slate-500'}`}>
                        {typingIn[c._id] ? 'đang nhập...' : c.lastMessage
                          ? `${String(c.lastMessage.sender) === me._id ? 'Bạn: ' : ''}${c.lastMessage.text}`
                          : 'Chưa có tin nhắn'}
                      </span>
                      {c.unread > 0 && (
                        <span className="shrink-0 rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">{c.unread}</span>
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
            <>
              <button type="button" className="border-b border-slate-200 px-4 py-2 text-left text-sm link md:hidden" onClick={() => select(null)}>
                ← Danh sách
              </button>
              <div className="min-h-0 flex-1">
                <ConversationPane key={active._id} conv={active} me={me} online={online} onError={onError} />
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-slate-500">
              <span className="text-4xl">💬</span>
              <p className="text-sm">Chọn một cuộc trò chuyện hoặc bắt đầu cuộc trò chuyện mới.</p>
              <button type="button" className="btn-primary" onClick={() => setShowNew(true)}>Cuộc trò chuyện mới</button>
            </div>
          )}
        </section>
      </div>

      {showNew && (
        <NewConversation
          online={online}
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
