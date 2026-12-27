import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import {
  Download,
  FileSpreadsheet,
  History,
  MessageSquare,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { OWNER } from '../data/portfolioData';

interface UserRow {
  uid: string;
  displayName: string;
  email: string;
  theme: string;
  loginCount: number;
  firstLoginAt?: { seconds: number } | null;
  lastSeenAt?: { seconds: number } | null;
}

interface LoginLogRow {
  id: string;
  ownerId: string;
  displayName: string;
  email: string;
  userAgent: string;
  loggedInAt?: { seconds: number } | null;
}

interface MessageRow {
  id: string;
  ownerId: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  status: string;
  createdAt?: { seconds: number } | null;
}

function formatIST(ts?: { seconds: number } | null): string {
  if (!ts?.seconds) return '—';
  return new Date(ts.seconds * 1000).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function summarizeDevice(ua: string): string {
  if (!ua) return 'Unknown';
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Device';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
      ? 'Chrome'
      : /Safari/i.test(ua)
        ? 'Safari'
        : /Firefox/i.test(ua)
          ? 'Firefox'
          : 'Browser';
  return `${browser} • ${os}`;
}

export function AdminExcelPanel() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'users' | 'logins' | 'messages'>('users');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [logins, setLogins] = useState<LoginLogRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [exportedBanner, setExportedBanner] = useState<string | null>(null);

  useEffect(() => {
    const unsubUsers = onSnapshot(
      collection(db, 'userProfiles'),
      (snap) => {
        const list: UserRow[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            uid: d.id,
            displayName: String(data.displayName ?? 'Visitor'),
            email: String(data.email ?? ''),
            theme: String(data.theme ?? 'dark'),
            loginCount: Number(data.loginCount ?? 1),
            firstLoginAt: data.firstLoginAt ?? null,
            lastSeenAt: data.lastSeenAt ?? null,
          });
        });
        list.sort((a, b) => (b.lastSeenAt?.seconds ?? 0) - (a.lastSeenAt?.seconds ?? 0));
        setUsers(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'userProfiles');
        } catch {
          // Non-fatal UI fallback
        }
      },
    );

    const unsubLogins = onSnapshot(
      query(collection(db, 'loginLogs'), orderBy('loggedInAt', 'desc')),
      (snap) => {
        const list: LoginLogRow[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            ownerId: String(data.ownerId ?? ''),
            displayName: String(data.displayName ?? 'Visitor'),
            email: String(data.email ?? ''),
            userAgent: String(data.userAgent ?? ''),
            loggedInAt: data.loggedInAt ?? null,
          });
        });
        setLogins(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'loginLogs');
        } catch {
          // Non-fatal UI fallback
        }
      },
    );

    const unsubMsgs = onSnapshot(
      query(collection(db, 'contactMessages'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list: MessageRow[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            ownerId: String(data.ownerId ?? ''),
            senderName: String(data.senderName ?? ''),
            senderEmail: String(data.senderEmail ?? ''),
            subject: String(data.subject ?? ''),
            message: String(data.message ?? ''),
            status: String(data.status ?? 'sent'),
            createdAt: data.createdAt ?? null,
          });
        });
        setMessages(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'contactMessages');
        } catch {
          // Non-fatal UI fallback
        }
      },
    );

    return () => {
      unsubUsers();
      unsubLogins();
      unsubMsgs();
    };
  }, []);

  const needle = search.trim().toLowerCase();

  const filteredUsers = useMemo(
    () =>
      !needle
        ? users
        : users.filter(
            (u) =>
              u.displayName.toLowerCase().includes(needle) ||
              u.email.toLowerCase().includes(needle),
          ),
    [users, needle],
  );

  const filteredLogins = useMemo(
    () =>
      !needle
        ? logins
        : logins.filter(
            (l) =>
              l.displayName.toLowerCase().includes(needle) ||
              l.email.toLowerCase().includes(needle) ||
              l.userAgent.toLowerCase().includes(needle),
          ),
    [logins, needle],
  );

  const filteredMessages = useMemo(
    () =>
      !needle
        ? messages
        : messages.filter(
            (m) =>
              m.senderName.toLowerCase().includes(needle) ||
              m.senderEmail.toLowerCase().includes(needle) ||
              m.subject.toLowerCase().includes(needle) ||
              m.message.toLowerCase().includes(needle),
          ),
    [messages, needle],
  );

  const safeCell = (val: string) => {
    const s = String(val ?? '');
    return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  };

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    const exportedAt = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium',
    });

    // Sheet 1: Summary
    const summaryRows = [
      { Metric: 'Portfolio Name', Value: OWNER.brand },
      { Metric: 'Owner', Value: OWNER.fullName },
      { Metric: 'Exported At (IST)', Value: exportedAt },
      { Metric: 'Total Unique Users Logged In', Value: users.length },
      { Metric: 'Total Login Sessions Recorded', Value: logins.length },
      { Metric: 'Total Messages Received', Value: messages.length },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 32 }, { wch: 36 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

    // Sheet 2: Unique Logged-in Users
    const userRows = users.map((u, idx) => ({
      '#': idx + 1,
      Name: safeCell(u.displayName),
      Email: safeCell(u.email),
      'Total Logins': u.loginCount,
      Theme: safeCell(u.theme),
      'First Login (IST)': formatIST(u.firstLoginAt),
      'Last Seen (IST)': formatIST(u.lastSeenAt),
      UID: safeCell(u.uid),
    }));
    const wsUsers = XLSX.utils.json_to_sheet(userRows);
    wsUsers['!cols'] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 30 },
      { wch: 13 },
      { wch: 10 },
      { wch: 22 },
      { wch: 22 },
      { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(wb, wsUsers, 'Users');

    // Sheet 3: Full Login History
    const loginRows = logins.map((l, idx) => ({
      '#': idx + 1,
      Name: safeCell(l.displayName),
      Email: safeCell(l.email),
      'Login Time (IST)': formatIST(l.loggedInAt),
      Device: summarizeDevice(l.userAgent),
      'User Agent': safeCell(l.userAgent),
      'User UID': safeCell(l.ownerId),
    }));
    const wsLogins = XLSX.utils.json_to_sheet(loginRows);
    wsLogins['!cols'] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 30 },
      { wch: 22 },
      { wch: 20 },
      { wch: 44 },
      { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(wb, wsLogins, 'Login History');

    // Sheet 4: Messages Received
    const msgRows = messages.map((m, idx) => ({
      '#': idx + 1,
      'Sender Name': safeCell(m.senderName),
      'Sender Email': safeCell(m.senderEmail),
      Subject: safeCell(m.subject),
      Message: safeCell(m.message),
      Status: safeCell(m.status),
      'Sent Time (IST)': formatIST(m.createdAt),
    }));
    const wsMsgs = XLSX.utils.json_to_sheet(msgRows);
    wsMsgs['!cols'] = [
      { wch: 6 },
      { wch: 22 },
      { wch: 28 },
      { wch: 26 },
      { wch: 52 },
      { wch: 10 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, wsMsgs, 'Messages');

    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `tejs-portfolio-report-${dateStr}.xlsx`);
    setExportedBanner(`Downloaded Excel file with ${users.length} users, ${logins.length} logins & ${messages.length} messages!`);
    setTimeout(() => setExportedBanner(null), 4000);
  };

  const handleDeleteLog = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'loginLogs', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `loginLogs/${id}`);
    }
  };

  const handleDeleteMsg = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'contactMessages', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `contactMessages/${id}`);
    }
  };

  return (
    <>
      {/* Floating Admin Trigger Pill (only visible to verified tejvg24@gmail.com) */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-interactive fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-emerald-400/50 bg-gradient-to-r from-emerald-600 to-sky-600 px-4 py-3 text-xs font-extrabold text-white shadow-[0_14px_34px_rgba(16,185,129,0.42)] transition hover:-translate-y-0.5 hover:brightness-110"
      >
        <FileSpreadsheet className="h-4 w-4" />
        <span>Excel Data</span>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]">
          {users.length} Users • {messages.length} Msgs
        </span>
      </button>

      {/* Modal Dashboard */}
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-3 backdrop-blur-md sm:p-6"
          onClick={() => setOpen(false)}
        >
          <div
            className="glass-panel flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl p-5 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-glass)] pb-4">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-400">
                  Owner Only • Live Database
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Visitors &amp; Messages Excel Center
                </h2>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={downloadExcel}
                  className="cursor-interactive inline-flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 px-4 text-xs font-extrabold text-white shadow-[0_10px_24px_rgba(16,185,129,0.35)] transition hover:brightness-110"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Excel panel"
                  className="cursor-interactive flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {exportedBanner && (
              <div className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-500 dark:text-emerald-300">
                {exportedBanner}
              </div>
            )}

            {/* KPI Cards */}
            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] p-3.5 sm:p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-muted)]">
                  <Users className="h-4 w-4 text-sky-400" />
                  <span>Unique Users</span>
                </div>
                <p className="mt-1 text-2xl font-extrabold sm:text-3xl">{users.length}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] p-3.5 sm:p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-muted)]">
                  <History className="h-4 w-4 text-violet-400" />
                  <span>Total Logins</span>
                </div>
                <p className="mt-1 text-2xl font-extrabold sm:text-3xl">{logins.length}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] p-3.5 sm:p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--text-muted)]">
                  <MessageSquare className="h-4 w-4 text-emerald-400" />
                  <span>Messages</span>
                </div>
                <p className="mt-1 text-2xl font-extrabold sm:text-3xl">{messages.length}</p>
              </div>
            </div>

            {/* Tabs & search */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {(
                  [
                    ['users', `Users (${users.length})`],
                    ['logins', `Login History (${logins.length})`],
                    ['messages', `Messages (${messages.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`cursor-interactive rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      tab === id
                        ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white'
                        : 'border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] text-[var(--text-muted)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, message..."
                  className="h-9 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] pl-9 pr-3 text-xs outline-none focus:border-sky-400"
                />
              </div>
            </div>

            {/* Live Table Area */}
            <div className="mt-4 flex-1 overflow-auto rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)]">
              {tab === 'users' && (
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-black/20 backdrop-blur-md">
                    <tr className="border-b border-[var(--border-glass)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Logins</th>
                      <th className="px-4 py-3">First Login</th>
                      <th className="px-4 py-3">Last Seen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u, i) => (
                      <tr key={u.uid} className="border-b border-[var(--border-glass)]/60">
                        <td className="px-4 py-3 font-mono text-[var(--text-muted)]">{i + 1}</td>
                        <td className="px-4 py-3 font-bold">{u.displayName}</td>
                        <td className="px-4 py-3 text-sky-500 dark:text-sky-300">{u.email}</td>
                        <td className="px-4 py-3 font-bold">{u.loginCount}</td>
                        <td className="px-4 py-3 text-[var(--text-muted)]">{formatIST(u.firstLoginAt)}</td>
                        <td className="px-4 py-3 text-[var(--text-muted)]">{formatIST(u.lastSeenAt)}</td>
                      </tr>
                    ))}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">
                          No users matched yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}

              {tab === 'logins' && (
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-black/20 backdrop-blur-md">
                    <tr className="border-b border-[var(--border-glass)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Device</th>
                      <th className="px-4 py-3">Date &amp; Time (IST)</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogins.map((l, i) => (
                      <tr key={l.id} className="border-b border-[var(--border-glass)]/60">
                        <td className="px-4 py-3 font-mono text-[var(--text-muted)]">{i + 1}</td>
                        <td className="px-4 py-3 font-bold">{l.displayName}</td>
                        <td className="px-4 py-3 text-sky-500 dark:text-sky-300">{l.email}</td>
                        <td className="px-4 py-3 text-[var(--text-muted)]">{summarizeDevice(l.userAgent)}</td>
                        <td className="px-4 py-3 text-[var(--text-muted)]">{formatIST(l.loggedInAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteLog(l.id)}
                            aria-label="Delete login log"
                            className="cursor-interactive text-[var(--text-muted)] hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredLogins.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">
                          No login logs yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}

              {tab === 'messages' && (
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-black/20 backdrop-blur-md">
                    <tr className="border-b border-[var(--border-glass)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Sender</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Message</th>
                      <th className="px-4 py-3">Time (IST)</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMessages.map((m, i) => (
                      <tr key={m.id} className="border-b border-[var(--border-glass)]/60 align-top">
                        <td className="px-4 py-3 font-mono text-[var(--text-muted)]">{i + 1}</td>
                        <td className="px-4 py-3">
                          <p className="font-bold">{m.senderName}</p>
                          <p className="text-[11px] text-sky-500 dark:text-sky-300">{m.senderEmail}</p>
                        </td>
                        <td className="px-4 py-3 font-semibold">{m.subject}</td>
                        <td className="max-w-xs px-4 py-3 text-[var(--text-muted)]">{m.message}</td>
                        <td className="px-4 py-3 text-[var(--text-muted)]">{formatIST(m.createdAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteMsg(m.id)}
                            aria-label="Delete message"
                            className="cursor-interactive text-[var(--text-muted)] hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredMessages.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">
                          No messages received yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
