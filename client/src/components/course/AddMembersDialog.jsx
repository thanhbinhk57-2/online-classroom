import { useEffect, useRef, useState } from 'react';
import {
  Check, CircleAlert, Link2, Loader2, Mail, UserPlus, X,
} from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import Avatar from '../Avatar';
import { Alert } from '../ui';

const EMAIL_RE = /[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+/g;

export const inviteLink = (code) => `${window.location.origin}/join/${code}`;

// Nút sao chép link mời, đổi chữ khi đã sao chép
export function CopyInviteLink({ code, className = 'btn-outline' }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(code));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Sao chép link mời:', inviteLink(code));
    }
  };
  return (
    <button type="button" className={className} onClick={copy}>
      {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
      {copied ? 'Đã sao chép link' : 'Sao chép link mời'}
    </button>
  );
}

/* Hộp thoại "Thêm thành viên" kiểu Teams: gõ tên / email để tìm sinh viên,
 * hoặc dán nhiều email một lúc. Thêm xong hiện kết quả từng người. */
export default function AddMembersDialog({
  courseId, courseTitle, code, onClose, onAdded,
}) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState([]); // { key, user? , email? }
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState(null);
  const inputRef = useRef(null);

  // Đóng bằng Esc
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Tìm sinh viên chưa ở trong lớp (debounce)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || q.includes(',')) {
      setResults([]);
      return undefined;
    }
    setSearching(true);
    const t = setTimeout(() => {
      api.get(`/courses/${courseId}/candidates`, { params: { q } })
        .then(({ data }) => {
          const taken = new Set(picked.map((p) => p.key));
          setResults(data.filter((u) => !taken.has(u._id)));
          setActive(0);
        })
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(t);
  }, [query, courseId, picked]);

  const addUser = (u) => {
    setPicked((p) => (p.some((x) => x.key === u._id) ? p : [...p, { key: u._id, user: u }]));
    setQuery('');
    setResults([]);
    inputRef.current?.focus();
  };

  // Tách mọi email trong chuỗi (dán danh sách cách nhau bởi dấu phẩy, chấm phẩy, xuống dòng)
  const addEmails = (text) => {
    const emails = (text.match(EMAIL_RE) || []).map((e) => e.toLowerCase());
    if (!emails.length) return false;
    setPicked((p) => {
      const have = new Set(p.map((x) => x.key));
      return [...p, ...emails.filter((e) => !have.has(e)).map((email) => ({ key: email, email }))];
    });
    setQuery('');
    setResults([]);
    return true;
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' && results.length) {
      e.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (e.key === 'ArrowUp' && results.length) {
      e.preventDefault();
      setActive((a) => (a - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' || e.key === ',') {
      if (e.key === 'Enter' && results[active]) {
        e.preventDefault();
        addUser(results[active]);
      } else if (addEmails(query)) {
        e.preventDefault();
      }
    } else if (e.key === 'Backspace' && !query && picked.length) {
      setPicked((p) => p.slice(0, -1));
    }
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    // Email còn đang gõ dở trong ô cũng được tính
    const typed = (query.match(EMAIL_RE) || []).map((e) => e.toLowerCase());
    try {
      const { data } = await api.post(`/courses/${courseId}/members`, {
        userIds: picked.filter((p) => p.user).map((p) => p.user._id),
        emails: [...new Set([...picked.filter((p) => p.email).map((p) => p.email), ...typed])],
      });
      setQuery('');
      setOutcome(data);
      setPicked([]);
      if (data.added.length) onAdded?.(data.added);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="add-members-title">
      <div className="popover animate-pop flex max-h-[90dvh] w-full max-w-lg flex-col rounded-b-none sm:rounded-b-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id="add-members-title" className="text-lg font-bold tracking-tight text-slate-900">Thêm sinh viên vào lớp</h2>
            <p className="truncate text-sm text-slate-500">{courseTitle}</p>
          </div>
          <button type="button" className="icon-btn -mr-2 -mt-1" onClick={onClose} aria-label="Đóng"><X className="h-5 w-5" /></button>
        </div>

        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {outcome ? (
            <div className="space-y-3">
              {outcome.added.length > 0 && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-green-800">
                    <Check className="h-4 w-4" /> Đã thêm {outcome.added.length} sinh viên
                  </p>
                  <p className="mt-1 text-sm text-green-800/80">{outcome.added.map((u) => u.name).join(', ')}</p>
                </div>
              )}
              {outcome.skipped.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                    <CircleAlert className="h-4 w-4" /> Không thêm được {outcome.skipped.length} người
                  </p>
                  <ul className="mt-1.5 space-y-1 text-sm text-amber-900/80">
                    {outcome.skipped.map((s) => (
                      <li key={s.email}>
                        <span className="font-medium">{s.name || s.email}</span>: {s.reason}
                      </li>
                    ))}
                  </ul>
                  {outcome.skipped.some((s) => s.reason === 'Chưa có tài khoản') && (
                    <p className="mt-2 text-xs text-amber-900/70">
                      Gửi link mời cho người chưa có tài khoản: họ đăng ký xong sẽ vào thẳng lớp.
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              <Alert onClose={() => setError('')}>{error}</Alert>
              <label htmlFor="member-search" className="label">Tên hoặc email sinh viên</label>
              <div className="relative">
                <div
                  className="flex min-h-[44px] cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100"
                  onClick={() => inputRef.current?.focus()}
                  role="presentation"
                >
                  {picked.map((p) => (
                    <span key={p.key} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-brand-50 py-0.5 pl-1 pr-1.5 text-sm text-brand-800 ring-1 ring-brand-100">
                      {p.user
                        ? <Avatar user={p.user} size="xs" />
                        : <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-brand-600"><Mail className="h-3 w-3" /></span>}
                      <span className="truncate">{p.user ? p.user.name : p.email}</span>
                      <button
                        type="button"
                        className="rounded-full p-0.5 text-brand-500 hover:bg-brand-100 hover:text-brand-800"
                        onClick={(e) => { e.stopPropagation(); setPicked((all) => all.filter((x) => x.key !== p.key)); }}
                        aria-label={`Bỏ ${p.user ? p.user.name : p.email}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    id="member-search"
                    ref={inputRef}
                    className="min-w-[10rem] flex-1 border-0 bg-transparent px-1 py-1 text-sm outline-none placeholder:text-slate-400"
                    placeholder={picked.length ? 'Thêm người khác...' : 'Gõ tên, email, hoặc dán danh sách email'}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={onKeyDown}
                    onPaste={(e) => {
                      const text = e.clipboardData.getData('text');
                      if ((text.match(EMAIL_RE) || []).length > 1) {
                        e.preventDefault();
                        addEmails(text);
                      }
                    }}
                    onBlur={() => { if (query.trim()) addEmails(query); }}
                    autoFocus
                    autoComplete="off"
                    role="combobox"
                    aria-expanded={results.length > 0}
                    aria-controls="member-results"
                  />
                  {searching && <Loader2 className="mr-1 h-4 w-4 animate-spin text-slate-400" />}
                </div>
                {results.length > 0 && (
                  <ul id="member-results" className="popover absolute inset-x-0 top-full z-10 mt-1 overflow-hidden py-1" role="listbox">
                    {results.map((u, i) => (
                      <li key={u._id} role="option" aria-selected={i === active}>
                        <button
                          type="button"
                          className={`flex w-full items-center gap-3 px-3 py-2 text-left ${i === active ? 'bg-brand-50' : 'hover:bg-slate-50'}`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => addUser(u)}
                          onMouseEnter={() => setActive(i)}
                        >
                          <Avatar user={u} size="sm" presence />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-slate-800">{u.name}</span>
                            <span className="block truncate text-xs text-slate-500">{u.email}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {query.trim().length >= 2 && !searching && !results.length && !query.includes('@') && (
                  <p className="mt-1.5 text-xs text-slate-500">Không tìm thấy sinh viên nào chưa ở trong lớp. Thử nhập email đầy đủ.</p>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Nhấn Enter để chọn. Người được thêm sẽ thấy lớp ngay và nhận thông báo.
              </p>
            </>
          )}

          {code && (
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-800">Hoặc gửi link mời</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Sinh viên mở link, đăng nhập (hoặc đăng ký) là vào lớp. Mã lớp: <span className="font-semibold tracking-wider text-slate-700">{code}</span>
              </p>
              <p className="mt-2 truncate rounded-lg bg-white px-3 py-2 text-sm text-slate-600 ring-1 ring-slate-200">{inviteLink(code)}</p>
              <CopyInviteLink code={code} className="btn-outline mt-2" />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
          {outcome ? (
            <>
              <button type="button" className="btn-outline" onClick={() => setOutcome(null)}>Thêm người khác</button>
              <button type="button" className="btn-primary" onClick={onClose}>Xong</button>
            </>
          ) : (
            <>
              <button type="button" className="btn-outline" onClick={onClose}>Hủy</button>
              <button type="button" className="btn-primary" onClick={submit} disabled={busy || (!picked.length && !(query.match(EMAIL_RE) || []).length)}>
                <UserPlus className="h-4 w-4" />
                {busy ? 'Đang thêm...' : `Thêm${picked.length ? ` ${picked.length} người` : ''}`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
