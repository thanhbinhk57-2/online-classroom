import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import Avatar from './Avatar';
import { ROLE_LABEL } from '../utils/format';

/* Ô nhập có gợi ý @nhắc tên (dùng cho bảng tin và chat).
 * - submitOnEnter: Enter để gửi, Shift+Enter xuống dòng (chat). Mặc định Ctrl+Enter để gửi (bảng tin).
 * - dropUp: danh sách gợi ý mở lên trên (ô nhập nằm cuối màn hình). */
const MentionTextarea = forwardRef(function MentionTextarea({
  value, onChange, members, onMention, placeholder, rows = 3, onSubmit, submitOnEnter = false, dropUp = false,
  className = 'input', onKeyDown: extraKeyDown, ...rest
}, outerRef) {
  const ref = useRef(null);
  useImperativeHandle(outerRef, () => ref.current);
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
    if (extraKeyDown) {
      extraKeyDown(e);
      if (e.defaultPrevented) return;
    }
    if (!onSubmit || e.key !== 'Enter') return;
    if (submitOnEnter ? !e.shiftKey : (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="relative w-full">
      <textarea
        ref={ref}
        className={className}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); detect(e.target.value, e.target.selectionStart); }}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setQuery(null), 150)}
        {...rest}
      />
      {suggestions.length > 0 && (
        <ul className={`absolute left-0 z-20 w-64 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg ${dropUp ? 'bottom-full mb-1' : 'top-full mt-1'}`}>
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
});

export default MentionTextarea;

// Những người vẫn còn @Tên trong nội dung (người dùng có thể đã xóa tên sau khi chọn)
export const keptMentions = (text, mentioned) => [...new Set(
  mentioned.filter((m) => text.includes(`@${m.name}`)).map((m) => m._id),
)];

// Tô đậm các @Tên đã được nhắc
export function RichText({ text, mentions = [], className = 'text-slate-800' }) {
  const names = mentions.map((m) => m.name).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!names.length) return <p className={`whitespace-pre-line break-words ${className}`}>{text}</p>;
  const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = text.split(new RegExp(`(@(?:${esc.join('|')}))`, 'g'));
  return (
    <p className={`whitespace-pre-line break-words ${className}`}>
      {parts.map((part, i) => (part.startsWith('@') && names.includes(part.slice(1))
        // eslint-disable-next-line react/no-array-index-key
        ? <span key={i} className="rounded bg-indigo-50 px-0.5 font-medium text-indigo-700">{part}</span>
        : part))}
    </p>
  );
}
