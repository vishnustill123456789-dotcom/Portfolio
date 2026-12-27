import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  History,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  Phone,
  RefreshCw,
  Search,
  Send,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getClientDeviceDetails, sendToGoogleSheet } from '../lib/sheetsSync';
import { OWNER } from '../data/portfolioData';

interface UserRow {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  location: string;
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
  phone: string;
  location: string;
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

interface AdminDashboardPageProps {
  theme: 'dark' | 'light';
  driveFolderUrl: string;
  onToggleTheme: () => void;
  onBackToPortfolio: () => void;
  onSignOut: () => void;
}

const TRACKER_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1GR3MgVL4LjAQlpLwr-KeWAFcgP2yhvVNAzzdjkP2c6Y/edit';

const APPS_SCRIPT_CODE = `// Bound to: tejs-portfolio-tracker (tej's portfolio live database)
var SHEET_ID = '1GR3MgVL4LjAQlpLwr-KeWAFcgP2yhvVNAzzdjkP2c6Y';
var ADMIN_EMAIL = 'tejvg24@gmail.com';

function getOrCreateTab(ss, name, headers, color) {
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    var hdr = sheet.getRange(1, 1, 1, headers.length);
    hdr.setFontWeight('bold').setBackground(color).setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  var data = JSON.parse(e.postData.contents || '{}');
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var time = data.timestampIst || new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  var ev = data.event || 'login';

  // 1) Upsert unique visitor in Users tab
  var usersSheet = getOrCreateTab(
    ss,
    'Users',
    ['Name', 'Email', 'Phone', 'Location', 'Login Count', 'Last Device', 'OS', 'Browser', 'Screen', 'Language', 'Timezone', 'Source', 'Last Seen (IST)', 'UID'],
    '#0f172a'
  );
  if (ev === 'login' || ev === 'profile_update') {
    var vals = usersSheet.getDataRange().getValues();
    var rowIdx = -1;
    for (var i = 1; i < vals.length; i++) {
      if (String(vals[i][1]).toLowerCase() === String(data.email || '').toLowerCase()) {
        rowIdx = i + 1;
        break;
      }
    }
    var userRow = [
      data.name || '-', data.email || '-', data.phone || '-', data.location || '-',
      data.loginCount || 1, data.device || '-', data.os || '-', data.browser || '-',
      data.screen || '-', data.language || '-', data.timezone || '-', data.source || '-',
      time, data.uid || '-'
    ];
    if (rowIdx > 0) {
      usersSheet.getRange(rowIdx, 1, 1, userRow.length).setValues([userRow]);
    } else {
      usersSheet.appendRow(userRow);
    }
  }

  // 2) Append full event log in Login History tab
  if (ev === 'login') {
    var logSheet = getOrCreateTab(
      ss,
      'Login History',
      ['Time (IST)', 'Name', 'Email', 'Phone', 'Location', 'Login #', 'Device', 'OS', 'Browser', 'Screen', 'Language', 'Timezone', 'Source', 'User Agent', 'UID'],
      '#0284c7'
    );
    logSheet.appendRow([
      time, data.name || '-', data.email || '-', data.phone || '-', data.location || '-',
      data.loginCount || 1, data.device || '-', data.os || '-', data.browser || '-',
      data.screen || '-', data.language || '-', data.timezone || '-', data.source || '-',
      data.userAgent || '-', data.uid || '-'
    ]);
    if (!data.skipEmail) {
      MailApp.sendEmail(
        ADMIN_EMAIL,
        "[tej's portfolio Login] " + (data.name || 'Visitor'),
        'New user logged in!\\n\\n' +
        'Name: ' + (data.name || '-') + '\\n' +
        'Email: ' + (data.email || '-') + '\\n' +
        'Phone: ' + (data.phone || '-') + '\\n' +
        'Location: ' + (data.location || '-') + '\\n' +
        'Login Count: ' + (data.loginCount || 1) + '\\n' +
        'Device: ' + (data.device || '-') + '\\n' +
        'Screen: ' + (data.screen || '-') + '\\n' +
        'Language: ' + (data.language || '-') + '\\n' +
        'Timezone: ' + (data.timezone || '-') + '\\n' +
        'Source: ' + (data.source || '-') + '\\n' +
        'Time (IST): ' + time
      );
    }
  }

  // 3) Append contact messages in Messages tab
  if (ev === 'message') {
    var msgSheet = getOrCreateTab(
      ss,
      'Messages',
      ['Time (IST)', 'Sender Name', 'Email', 'Subject', 'Message', 'Device', 'Source', 'UID'],
      '#059669'
    );
    msgSheet.appendRow([
      time, data.name || '-', data.email || '-', data.subject || '-',
      data.message || '-', data.device || '-', data.source || '-', data.uid || '-'
    ]);
    if (!data.skipEmail) {
      MailApp.sendEmail(
        ADMIN_EMAIL,
        "[tej's portfolio Message] " + (data.subject || 'New Inquiry'),
        'From: ' + (data.name || '-') + ' (' + (data.email || '-') + ')\\n' +
        'Time (IST): ' + time + '\\n\\n' + (data.message || '')
      );
    }
  }

  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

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

export function AdminDashboardPage({
  theme,
  driveFolderUrl,
  onToggleTheme,
  onBackToPortfolio,
  onSignOut,
}: AdminDashboardPageProps) {
  const [tab, setTab] = useState<'users' | 'logins' | 'messages' | 'sheets'>('users');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [logins, setLogins] = useState<LoginLogRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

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
            phone: String(data.phone ?? ''),
            location: String(data.location ?? ''),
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
          // Non-fatal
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
            phone: String(data.phone ?? ''),
            location: String(data.location ?? ''),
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
          // Non-fatal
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
          // Non-fatal
        }
      },
    );

    void getDoc(doc(db, 'adminConfig', 'integrations'))
      .then((snap) => {
        if (snap.exists()) {
          setWebhookUrl(String(snap.data().sheetsWebhookUrl ?? ''));
        }
      })
      .catch(() => {});

    return () => {
      unsubUsers();
      unsubLogins();
      unsubMsgs();
    };
  }, []);

  const safeCell = (val: string) => {
    const s = String(val ?? '');
    return /^\s*[=+\-@\t\r\n]/.test(s) ? `'${s}` : s;
  };

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    const exportedAt = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium',
    });

    const wsSummary = XLSX.utils.json_to_sheet([
      { Metric: 'Portfolio Name', Value: OWNER.brand },
      { Metric: 'Admin Email', Value: OWNER.email },
      { Metric: 'Exported At (IST)', Value: exportedAt },
      { Metric: 'Total Unique Users Logged In', Value: users.length },
      { Metric: 'Total Login Sessions', Value: logins.length },
      { Metric: 'Total Messages Received', Value: messages.length },
      {
        Metric: 'Users With Phone or Location',
        Value: users.filter((u) => u.phone || u.location).length,
      },
    ]);
    wsSummary['!cols'] = [{ wch: 32 }, { wch: 36 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

    const wsUsers = XLSX.utils.json_to_sheet(
      users.map((u, idx) => ({
        '#': idx + 1,
        Name: safeCell(u.displayName),
        Email: safeCell(u.email),
        Phone: safeCell(u.phone || '—'),
        Location: safeCell(u.location || '—'),
        'Total Logins': u.loginCount,
        Theme: safeCell(u.theme),
        'First Login (IST)': formatIST(u.firstLoginAt),
        'Last Seen (IST)': formatIST(u.lastSeenAt),
        UID: safeCell(u.uid),
      })),
    );
    wsUsers['!cols'] = [
      { wch: 5 },
      { wch: 22 },
      { wch: 28 },
      { wch: 16 },
      { wch: 24 },
      { wch: 12 },
      { wch: 9 },
      { wch: 22 },
      { wch: 22 },
      { wch: 28 },
    ];
    XLSX.utils.book_append_sheet(wb, wsUsers, 'Users');

    const wsLogins = XLSX.utils.json_to_sheet(
      logins.map((l, idx) => ({
        '#': idx + 1,
        Name: safeCell(l.displayName),
        Email: safeCell(l.email),
        Phone: safeCell(l.phone || '—'),
        Location: safeCell(l.location || '—'),
        Device: summarizeDevice(l.userAgent),
        'Login Time (IST)': formatIST(l.loggedInAt),
      })),
    );
    wsLogins['!cols'] = [
      { wch: 5 },
      { wch: 22 },
      { wch: 28 },
      { wch: 16 },
      { wch: 24 },
      { wch: 18 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, wsLogins, 'Login History');

    const wsMsgs = XLSX.utils.json_to_sheet(
      messages.map((m, idx) => ({
        '#': idx + 1,
        'Sender Name': safeCell(m.senderName),
        'Sender Email': safeCell(m.senderEmail),
        Subject: safeCell(m.subject),
        Message: safeCell(m.message),
        Status: safeCell(m.status),
        'Sent Time (IST)': formatIST(m.createdAt),
      })),
    );
    wsMsgs['!cols'] = [
      { wch: 5 },
      { wch: 22 },
      { wch: 28 },
      { wch: 26 },
      { wch: 52 },
      { wch: 10 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, wsMsgs, 'Messages');

    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `tejs-portfolio-admin-report-${dateStr}.xlsx`);
    setBanner(
      `Excel downloaded! (${users.length} users, ${logins.length} logins, ${messages.length} messages)`,
    );
    setTimeout(() => setBanner(null), 4500);
  };

  const saveWebhook = async () => {
    const trimmed = webhookUrl.trim();
    if (trimmed && !/^https:\/\/script\.google\.com\/.+/.test(trimmed)) {
      setBanner('Please enter a valid https://script.google.com/... Web App URL.');
      return;
    }
    setSavingWebhook(true);
    try {
      await setDoc(doc(db, 'adminConfig', 'integrations'), {
        sheetsWebhookUrl: trimmed,
        updatedAt: serverTimestamp(),
      });
      setBanner(
        trimmed
          ? 'Google Sheets & Gmail auto-sync webhook saved!'
          : 'Webhook URL cleared.',
      );
    } catch {
      setBanner('Could not save webhook URL. Please try again.');
    } finally {
      setSavingWebhook(false);
    }
  };

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // Clipboard blocked
    }
  };

  const [syncingAll, setSyncingAll] = useState(false);

  const testSheetConnection = async () => {
    const trimmed = webhookUrl.trim();
    if (!/^https:\/\/script\.google\.com\/.+/.test(trimmed)) {
      setBanner('Save a valid https://script.google.com/... Web App URL first.');
      return;
    }
    setSyncingAll(true);
    const info = getClientDeviceDetails();
    const res = await sendToGoogleSheet(
      {
        event: 'login',
        uid: 'test-connection',
        name: 'Connection Test',
        email: OWNER.email,
        phone: OWNER.phone,
        location: OWNER.address,
        loginCount: 1,
        device: info.deviceSummary,
        os: info.os,
        browser: info.browser,
        screen: info.screen,
        language: info.language,
        timezone: info.timezone,
        userAgent: info.ua,
        source: 'Admin Test Button',
        timestampIst: info.timestampIst,
      },
      trimmed,
    );
    setSyncingAll(false);
    setBanner(
      res.ok
        ? 'Test row sent! Check your Google Sheet (Users & Login History tabs) and inbox.'
        : 'Could not reach the Google Sheet URL — double-check deployment access is set to "Anyone".',
    );
  };

  const syncAllToGoogleSheet = async () => {
    const trimmed = webhookUrl.trim();
    if (!/^https:\/\/script\.google\.com\/.+/.test(trimmed)) {
      setBanner('Save a valid https://script.google.com/... Web App URL first.');
      return;
    }
    setSyncingAll(true);
    let sent = 0;
    for (const u of users) {
      await sendToGoogleSheet(
        {
          event: 'profile_update',
          uid: u.uid,
          name: u.displayName,
          email: u.email,
          phone: u.phone || '-',
          location: u.location || '-',
          loginCount: u.loginCount,
          source: 'Bulk Sync',
          timestampIst: formatIST(u.lastSeenAt),
        },
        trimmed,
      );
      sent++;
    }
    for (const l of logins.slice(0, 50)) {
      await sendToGoogleSheet(
        {
          event: 'login',
          uid: l.ownerId,
          name: l.displayName,
          email: l.email,
          phone: l.phone || '-',
          location: l.location || '-',
          device: summarizeDevice(l.userAgent),
          userAgent: l.userAgent,
          source: 'Bulk Sync',
          timestampIst: formatIST(l.loggedInAt),
        },
        trimmed,
      );
      sent++;
    }
    for (const m of messages.slice(0, 50)) {
      await sendToGoogleSheet(
        {
          event: 'message',
          uid: m.ownerId,
          name: m.senderName,
          email: m.senderEmail,
          subject: m.subject,
          message: m.message,
          source: 'Bulk Sync',
          timestampIst: formatIST(m.createdAt),
        },
        trimmed,
      );
      sent++;
    }
    setSyncingAll(false);
    setBanner(`Synced ${sent} records (${users.length} users, ${Math.min(50, logins.length)} logins, ${Math.min(50, messages.length)} messages) to your Google Sheet!`);
  };

  const needle = search.trim().toLowerCase();
  const filteredUsers = useMemo(
    () =>
      !needle
        ? users
        : users.filter(
            (u) =>
              u.displayName.toLowerCase().includes(needle) ||
              u.email.toLowerCase().includes(needle) ||
              u.phone.toLowerCase().includes(needle) ||
              u.location.toLowerCase().includes(needle),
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
              l.phone.toLowerCase().includes(needle) ||
              l.location.toLowerCase().includes(needle),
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

  return (
    <div className="min-h-screen w-full px-4 pb-16 pt-6 sm:px-8">
      <div className="mx-auto max-w-[1280px]">
        {/* Admin Header Bar */}
        <header className="glass-panel mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToPortfolio}
              className="cursor-interactive inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3.5 text-xs font-bold transition hover:border-sky-400"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Portfolio</span>
            </button>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-400">
                Admin Dashboard • {OWNER.email}
              </p>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                Users, Locations, Messages &amp; Excel Center
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadExcel}
              className="cursor-interactive inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 px-4 text-xs font-extrabold text-white shadow-lg transition hover:brightness-110"
            >
              <Download className="h-4 w-4" />
              <span>Download Excel (.xlsx)</span>
            </button>

            <a
              href={driveFolderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cursor-interactive inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3.5 text-xs font-bold text-sky-500 dark:text-sky-300"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Google Drive</span>
              <ExternalLink className="h-3 w-3" />
            </a>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="cursor-interactive flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" />
              )}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="cursor-interactive inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-bold text-rose-500"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {banner && (
          <div className="mb-5 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-600 dark:text-emerald-300">
            {banner}
          </div>
        )}

        {/* KPI Cards */}
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="glass-panel rounded-3xl p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-muted)]">
              <Users className="h-4 w-4 text-sky-400" />
              Total Unique Users
            </div>
            <p className="mt-2 text-4xl font-extrabold">{users.length}</p>
          </div>
          <div className="glass-panel rounded-3xl p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-muted)]">
              <History className="h-4 w-4 text-violet-400" />
              Total Login Sessions
            </div>
            <p className="mt-2 text-4xl font-extrabold">{logins.length}</p>
          </div>
          <div className="glass-panel rounded-3xl p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-muted)]">
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              Total Messages
            </div>
            <p className="mt-2 text-4xl font-extrabold">{messages.length}</p>
          </div>
          <div className="glass-panel rounded-3xl p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-muted)]">
              <MapPin className="h-4 w-4 text-rose-400" />
              With Phone / Location
            </div>
            <p className="mt-2 text-4xl font-extrabold">
              {users.filter((u) => u.phone || u.location).length}
            </p>
          </div>
        </div>

        {/* Navigation Tabs & Search */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['users', `Users (${users.length})`],
                ['logins', `Login History (${logins.length})`],
                ['messages', `Messages (${messages.length})`],
                ['sheets', 'Google Sheets & Mail Sync'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`cursor-interactive rounded-full px-4 py-2 text-xs font-bold transition ${
                  tab === id
                    ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-lg'
                    : 'glass-panel text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab !== 'sheets' && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, phone, location..."
                className="h-10 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] pl-9 pr-3 text-xs outline-none focus:border-sky-400"
              />
            </div>
          )}
        </div>

        {/* Tab Panels */}
        <div className="glass-panel overflow-hidden rounded-3xl">
          {tab === 'users' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead className="bg-black/20">
                  <tr className="border-b border-[var(--border-glass)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="px-4 py-3.5">#</th>
                    <th className="px-4 py-3.5">Name</th>
                    <th className="px-4 py-3.5">Email</th>
                    <th className="px-4 py-3.5">Phone</th>
                    <th className="px-4 py-3.5">Location</th>
                    <th className="px-4 py-3.5">Logins</th>
                    <th className="px-4 py-3.5">Last Seen (IST)</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u, i) => (
                    <tr key={u.uid} className="border-b border-[var(--border-glass)]/50">
                      <td className="px-4 py-3 font-mono text-[var(--text-muted)]">{i + 1}</td>
                      <td className="px-4 py-3 font-bold">{u.displayName}</td>
                      <td className="px-4 py-3 text-sky-500 dark:text-sky-300">{u.email}</td>
                      <td className="px-4 py-3">
                        {u.phone ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-emerald-400" />
                            {u.phone}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {u.location ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-rose-400" />
                            {u.location}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold">{u.loginCount}</td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">
                        {formatIST(u.lastSeenAt)}
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-[var(--text-muted)]">
                        No users found yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'logins' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead className="bg-black/20">
                  <tr className="border-b border-[var(--border-glass)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="px-4 py-3.5">#</th>
                    <th className="px-4 py-3.5">Name</th>
                    <th className="px-4 py-3.5">Email</th>
                    <th className="px-4 py-3.5">Phone</th>
                    <th className="px-4 py-3.5">Location</th>
                    <th className="px-4 py-3.5">Device</th>
                    <th className="px-4 py-3.5">Time (IST)</th>
                    <th className="px-4 py-3.5 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogins.map((l, i) => (
                    <tr key={l.id} className="border-b border-[var(--border-glass)]/50">
                      <td className="px-4 py-3 font-mono text-[var(--text-muted)]">{i + 1}</td>
                      <td className="px-4 py-3 font-bold">{l.displayName}</td>
                      <td className="px-4 py-3 text-sky-500 dark:text-sky-300">{l.email}</td>
                      <td className="px-4 py-3">{l.phone || '—'}</td>
                      <td className="px-4 py-3">{l.location || '—'}</td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">
                        {summarizeDevice(l.userAgent)}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">
                        {formatIST(l.loggedInAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteDoc(doc(db, 'loginLogs', l.id))}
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
                      <td colSpan={8} className="px-4 py-12 text-center text-[var(--text-muted)]">
                        No login history yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'messages' && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead className="bg-black/20">
                  <tr className="border-b border-[var(--border-glass)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="px-4 py-3.5">#</th>
                    <th className="px-4 py-3.5">Sender</th>
                    <th className="px-4 py-3.5">Subject</th>
                    <th className="px-4 py-3.5">Message</th>
                    <th className="px-4 py-3.5">Sent (IST)</th>
                    <th className="px-4 py-3.5 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMessages.map((m, i) => (
                    <tr
                      key={m.id}
                      className="border-b border-[var(--border-glass)]/50 align-top"
                    >
                      <td className="px-4 py-3 font-mono text-[var(--text-muted)]">{i + 1}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold">{m.senderName}</p>
                        <p className="text-[11px] text-sky-500 dark:text-sky-300">
                          {m.senderEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold">{m.subject}</td>
                      <td className="max-w-sm px-4 py-3 text-[var(--text-muted)]">
                        {m.message}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">
                        {formatIST(m.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteDoc(doc(db, 'contactMessages', m.id))}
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
                      <td colSpan={6} className="px-4 py-12 text-center text-[var(--text-muted)]">
                        No messages received yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'sheets' && (
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-extrabold">
                  Direct Google Sheets Live Sync + Gmail Log Reports
                </h3>
                <a
                  href={TRACKER_SHEET_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cursor-interactive inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-500 dark:text-emerald-300"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Open Live Google Sheet</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--text-muted)]">
                Every user login, profile update, and contact message automatically sends
                full details (Name, Email, Phone, Location, Login Count, Device, OS,
                Browser, Screen, Language, Timezone, Source &amp; IST Time) directly into
                your{' '}
                <a
                  href={driveFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-sky-400 underline"
                >
                  Google Drive Backups Folder
                </a>{' '}
                sheet — with 3 auto-formatted tabs: <strong>Users</strong>,{' '}
                <strong>Login History</strong>, and <strong>Messages</strong>.
              </p>

              <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-xs text-[var(--text-main)]">
                <li>
                  Click <strong>Open Live Google Sheet</strong> above → go to{' '}
                  <strong>Extensions → Apps Script</strong>.
                </li>
                <li>
                  Replace the editor code with the script below → click{' '}
                  <strong>Deploy → New deployment → Web app</strong> (Execute as:{' '}
                  <em>Me</em>, Who has access: <em>Anyone</em>).
                </li>
                <li>
                  Copy the Web App URL (<code>https://script.google.com/macros/s/.../exec</code>),
                  save it below, and click <strong>Test</strong> or{' '}
                  <strong>Sync All Existing</strong>! (Share the URL with me anytime so I
                  can also enable 24/7 server-side sync on Cloud Run &amp; GitHub Pages.)
                </li>
              </ol>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="h-11 flex-1 rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-4 text-xs outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => void saveWebhook()}
                  disabled={savingWebhook}
                  className="cursor-interactive h-11 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 px-5 text-xs font-extrabold text-white disabled:opacity-60"
                >
                  {savingWebhook ? 'Saving...' : 'Save URL'}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void testSheetConnection()}
                  disabled={syncingAll || !webhookUrl.trim()}
                  className="cursor-interactive inline-flex h-10 items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 text-xs font-bold text-sky-500 disabled:opacity-50 dark:text-sky-300"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{syncingAll ? 'Sending...' : 'Test Sheet Connection'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void syncAllToGoogleSheet()}
                  disabled={syncingAll || !webhookUrl.trim()}
                  className="cursor-interactive inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 text-xs font-bold text-emerald-600 disabled:opacity-50 dark:text-emerald-300"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
                  <span>Sync All Existing Records ({users.length} Users, {messages.length} Msgs)</span>
                </button>
              </div>

              <div className="relative mt-5">
                <button
                  type="button"
                  onClick={() => void copyScript()}
                  className="cursor-interactive absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-md"
                >
                  {copiedScript ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedScript ? 'Copied!' : 'Copy Code'}
                </button>
                <pre className="max-h-72 overflow-auto rounded-2xl bg-[#070b18] p-4 font-mono text-[11px] leading-relaxed text-sky-200">
                  {APPS_SCRIPT_CODE}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
