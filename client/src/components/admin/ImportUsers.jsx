import { useState } from 'react';
import {
  CircleCheck, Download, FileSpreadsheet, TriangleAlert, Upload,
} from 'lucide-react';
import api, { downloadFile, errorMessage } from '../../api/client';
import { ROLE_LABEL } from '../../utils/format';
import { Alert } from '../ui';

const GuestBadge = () => <span className="badge ml-2 bg-amber-50 text-amber-700">Khách</span>;

// Danh sách mật khẩu ban đầu: CSV có BOM để Excel đọc đúng tiếng Việt
function downloadCredentials(created) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Họ tên', 'Email', 'Vai trò', 'Mật khẩu ban đầu'],
    ...created.map((c) => [c.name, c.email, ROLE_LABEL[c.role], c.password]),
  ].map((r) => r.map(esc).join(','));
  const blob = new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = `tai-khoan-moi-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function SkippedTable({ rows }) {
  if (!rows.length) return null;
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-amber-800">
        <TriangleAlert className="h-4 w-4" /> {rows.length} dòng bị bỏ qua
      </p>
      <div className="thin-scroll max-h-56 overflow-auto rounded-lg border border-amber-200/70">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-amber-50 text-amber-900">
            <tr>
              <th className="w-16 px-3 py-2 font-medium">Dòng</th>
              <th className="px-3 py-2 font-medium">Người</th>
              <th className="hidden px-3 py-2 font-medium sm:table-cell">Lý do</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.row} className="border-t border-amber-100">
                <td className="px-3 py-2 text-slate-500">{s.row}</td>
                <td className="px-3 py-2">
                  {s.name || <span className="text-slate-400">(trống)</span>}
                  <span className="block break-all text-xs text-slate-500">{s.email}</span>
                  <span className="mt-0.5 block text-xs text-amber-800 sm:hidden">{s.reason}</span>
                </td>
                <td className="hidden px-3 py-2 text-slate-700 sm:table-cell">{s.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ValidTable({ rows }) {
  return (
    <div className="thin-scroll max-h-64 overflow-auto rounded-lg border border-slate-200">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-slate-50 text-slate-600">
          <tr>
            <th className="w-16 px-3 py-2 font-medium">Dòng</th>
            <th className="px-3 py-2 font-medium">Họ tên</th>
            <th className="hidden px-3 py-2 font-medium sm:table-cell">Email</th>
            <th className="px-3 py-2 font-medium">Vai trò</th>
            <th className="hidden px-3 py-2 font-medium sm:table-cell">Mật khẩu</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => (
            <tr key={v.row} className="border-t border-slate-100">
              <td className="px-3 py-2 text-slate-500">{v.row}</td>
              <td className="px-3 py-2">
                {v.name}
                <span className="block text-xs text-slate-500 sm:hidden">{v.email}{v.isGuest && <GuestBadge />}</span>
              </td>
              <td className="hidden px-3 py-2 sm:table-cell">{v.email}{v.isGuest && <GuestBadge />}</td>
              <td className="px-3 py-2">{ROLE_LABEL[v.role]}</td>
              <td className="hidden px-3 py-2 text-slate-500 sm:table-cell">{v.hasPassword ? 'Theo file' : 'Tự tạo'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Nhập nhiều tài khoản từ file Excel: chọn file -> kiểm tra (không tạo gì) -> tạo -> tải danh sách mật khẩu */
export default function ImportUsers({ onImported, onCancel }) {
  const [file, setFile] = useState(null);
  const [check, setCheck] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [downloaded, setDownloaded] = useState(false);

  const send = async (dryRun) => {
    const fd = new FormData();
    fd.append('file', file);
    const { data } = await api.post('/users/import', fd, { params: dryRun ? { dryRun: 1 } : {} });
    return data;
  };

  const runCheck = async (e) => {
    e.preventDefault();
    setBusy('check');
    setError('');
    setCheck(null);
    try {
      setCheck(await send(true));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy('');
    }
  };

  const runImport = async () => {
    setBusy('import');
    setError('');
    try {
      const data = await send(false);
      setResult(data);
      setDownloaded(false);
      onImported?.(data.created);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy('');
    }
  };

  const reset = () => {
    setFile(null);
    setCheck(null);
    setResult(null);
    setError('');
  };

  const closeIfSafe = () => {
    if (result?.created.length && !downloaded
      && !window.confirm('Bạn chưa tải danh sách mật khẩu. Đóng lại thì không xem được mật khẩu ban đầu nữa. Vẫn đóng?')) return;
    onCancel();
  };

  const template = async () => {
    setError('');
    try {
      await downloadFile('/api/users/import/template', 'mau-nhap-tai-khoan.xlsx');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <section className="card mb-5 space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-semibold">Nhập tài khoản từ Excel</h2>
          <p className="text-sm text-slate-500">
            File .xlsx có các cột Họ tên, Email, Vai trò (Sinh viên / Giảng viên) và Mật khẩu. Vai trò để trống là Sinh viên,
            mật khẩu để trống thì hệ thống tự tạo. Tối đa 200 dòng mỗi lần.
          </p>
        </div>
        <button type="button" className="btn-outline" onClick={template}>
          <Download className="h-4 w-4" /> Tải file mẫu
        </button>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>

      {result ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border border-green-200/70 bg-green-50 p-3 text-sm text-green-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2">
              <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Đã tạo {result.created.length} tài khoản.
                {result.created.length > 0 && ' Tải danh sách mật khẩu ban đầu để gửi cho từng người; danh sách này chỉ hiện một lần.'}
              </span>
            </p>
            {result.created.length > 0 && (
              <button
                type="button"
                className="btn-primary shrink-0"
                onClick={() => { downloadCredentials(result.created); setDownloaded(true); }}
              >
                <Download className="h-4 w-4" /> Tải danh sách mật khẩu (.csv)
              </button>
            )}
          </div>
          <SkippedTable rows={result.skipped} />
          <div className="flex gap-2">
            <button type="button" className="btn-outline" onClick={reset}>Nhập file khác</button>
            <button type="button" className="btn-ghost" onClick={closeIfSafe}>Đóng</button>
          </div>
        </div>
      ) : (
        <>
          <form onSubmit={runCheck} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="file"
              accept=".xlsx"
              className="text-sm sm:flex-1"
              aria-label="Chọn file Excel"
              onChange={(e) => { setFile(e.target.files[0] || null); setCheck(null); }}
            />
            <button type="submit" className="btn-primary" disabled={!file || busy === 'check'}>
              <FileSpreadsheet className="h-4 w-4" /> {busy === 'check' ? 'Đang kiểm tra...' : 'Kiểm tra file'}
            </button>
            <button type="button" className="btn-outline" onClick={onCancel}>Đóng</button>
          </form>

          {check && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                File có {check.total} dòng: <span className="font-medium text-slate-900">{check.valid.length} dòng hợp lệ</span>
                {check.skipped.length > 0 && <>, <span className="font-medium text-amber-800">{check.skipped.length} dòng sẽ bị bỏ qua</span></>}.
                Chưa có tài khoản nào được tạo.
              </p>
              {check.valid.length > 0 && <ValidTable rows={check.valid} />}
              <SkippedTable rows={check.skipped} />
              <button type="button" className="btn-primary" onClick={runImport} disabled={!check.valid.length || busy === 'import'}>
                <Upload className="h-4 w-4" />
                {busy === 'import' ? 'Đang tạo tài khoản...' : `Tạo ${check.valid.length} tài khoản`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
