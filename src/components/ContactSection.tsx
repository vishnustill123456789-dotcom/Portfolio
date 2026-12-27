import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { Check, Mail, MapPin, Phone, Send, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getClientDeviceDetails, sendToGoogleSheet } from '../lib/sheetsSync';
import { OWNER } from '../data/portfolioData';

interface ContactMessageRecord {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  ownerId: string;
  createdAt?: { seconds: number } | null;
}

interface ContactSectionProps {
  userId: string;
  userName: string | null;
  userEmail: string | null;
  emailVerified: boolean;
}

export function ContactSection({
  userId,
  userName,
  userEmail,
  emailVerified,
}: ContactSectionProps) {
  const [name, setName] = useState(userName || '');
  const [email, setEmail] = useState(userEmail || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [btnState, setBtnState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState<string | null>(null);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [lastMailto, setLastMailto] = useState<string | null>(null);

  const isPortfolioAdmin =
    emailVerified && userEmail?.toLowerCase() === OWNER.email.toLowerCase();

  useEffect(() => {
    const q = isPortfolioAdmin
      ? query(collection(db, 'contactMessages'), orderBy('createdAt', 'desc'))
      : query(
          collection(db, 'contactMessages'),
          where('ownerId', '==', userId),
          orderBy('createdAt', 'desc'),
        );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: ContactMessageRecord[] = [];
        snap.forEach((d) => {
          const data = d.data();
          rows.push({
            id: d.id,
            senderName: String(data.senderName ?? ''),
            senderEmail: String(data.senderEmail ?? ''),
            subject: String(data.subject ?? ''),
            message: String(data.message ?? ''),
            ownerId: String(data.ownerId ?? ''),
            createdAt: data.createdAt ?? null,
          });
        });
        setMessages(rows);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'contactMessages');
        } catch {
          // Keep contact form usable even while index builds initially
        }
      },
    );
    return () => unsub();
  }, [userId, isPortfolioAdmin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (btnState !== 'idle') return;
    setErrorMsg(null);
    setDeliveryStatus(null);

    const cleanName = name.trim().slice(0, 80);
    const cleanEmail = email.trim().slice(0, 120);
    const cleanSubject = subject.trim().slice(0, 120);
    const cleanMessage = message.trim().slice(0, 2000);

    if (!cleanName || !cleanEmail || !cleanSubject || !cleanMessage) {
      setErrorMsg('Please fill out all fields before sending.');
      return;
    }

    setBtnState('sending');
    const mailtoUrl = `mailto:${OWNER.contactDeliveryEmail}?subject=${encodeURIComponent(
      `[tej's portfolio] ${cleanSubject}`,
    )}&body=${encodeURIComponent(
      `From: ${cleanName} (${cleanEmail})\n\n${cleanMessage}`,
    )}`;
    setLastMailto(mailtoUrl);

    try {
      // 1) Save message reliably in real-time Firestore
      await addDoc(collection(db, 'contactMessages'), {
        ownerId: userId,
        senderName: cleanName,
        senderEmail: cleanEmail,
        subject: cleanSubject,
        message: cleanMessage,
        status: 'sent',
        createdAt: serverTimestamp(),
      });

      const info = getClientDeviceDetails();
      void sendToGoogleSheet({
        event: 'message',
        uid: userId,
        name: cleanName,
        email: cleanEmail,
        subject: cleanSubject,
        message: cleanMessage,
        device: info.deviceSummary,
        os: info.os,
        browser: info.browser,
        screen: info.screen,
        language: info.language,
        timezone: info.timezone,
        userAgent: info.ua,
        source: info.source,
        timestampIst: info.timestampIst,
      });

      // 2) Deliver real-time email via backend relay (with direct FormSubmit fallback on static hosts like GitHub Pages)
      let mailMsg = `Delivered in real time to ${OWNER.contactDeliveryEmail}!`;
      try {
        let res = await fetch('/api/send-mail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            email: cleanEmail,
            subject: cleanSubject,
            message: cleanMessage,
          }),
        });
        if (!res.ok) {
          res = await fetch(
            `https://formsubmit.co/ajax/${encodeURIComponent(OWNER.contactDeliveryEmail)}`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
              },
              body: JSON.stringify({
                name: cleanName,
                email: cleanEmail,
                _replyto: cleanEmail,
                _subject: `[tej's portfolio] ${cleanSubject}`,
                subject: cleanSubject,
                message: cleanMessage,
                _captcha: 'false',
                _template: 'table',
              }),
            },
          );
        }
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          success?: boolean | string;
          message?: string;
        };
        if (res.ok && (data.ok || data.success === true || data.success === 'true')) {
          mailMsg =
            data.message || `Email delivered in real time to ${OWNER.contactDeliveryEmail}!`;
        } else {
          mailMsg = `Saved in real-time inbox — tap "Open Email App" to send directly to ${OWNER.contactDeliveryEmail}.`;
        }
      } catch {
        mailMsg = `Saved in real-time inbox — tap "Open Email App" to send directly to ${OWNER.contactDeliveryEmail}.`;
      }

      // 3) Play 3D message sent button flip + plane launch animation
      setTimeout(() => {
        setBtnState('sent');
        setDeliveryStatus(mailMsg);
        setSubject('');
        setMessage('');
      }, 320);

      setTimeout(() => {
        setBtnState('idle');
      }, 3600);
    } catch (err) {
      setBtnState('idle');
      setErrorMsg('Unable to send message right now. Please try again.');
      handleFirestoreError(err, OperationType.CREATE, 'contactMessages');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'contactMessages', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `contactMessages/${id}`);
    }
  };

  return (
    <section id="contact" className="relative py-24">
      <div className="mx-auto w-[min(1180px,calc(100%-36px))]">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="glass-panel mb-3 inline-flex rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--accent-1)]">
            Get In Touch
          </span>
          <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Let&apos;s Send a <span className="theme-gradient-text">Message</span>
          </h2>
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            Messages are delivered directly in real time to{' '}
            <strong>{OWNER.contactDeliveryEmail}</strong>. Click Send to watch the 3D
            launch animation!
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[0.88fr_1.12fr]">
          {/* Contact info cards */}
          <div className="flex flex-col gap-4">
            <a
              href={`mailto:${OWNER.contactDeliveryEmail}`}
              className="cursor-interactive glass-panel glass-panel-hover flex items-center gap-4 rounded-2xl p-5"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg">
                <Mail className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Direct Mail Inbox
                </p>
                <p className="truncate text-sm font-bold">{OWNER.contactDeliveryEmail}</p>
              </div>
            </a>

            <a
              href={`tel:${OWNER.phone}`}
              className="cursor-interactive glass-panel glass-panel-hover flex items-center gap-4 rounded-2xl p-5"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Phone Number
                </p>
                <p className="text-sm font-bold">{OWNER.phone}</p>
              </div>
            </a>

            <a
              href={OWNER.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cursor-interactive glass-panel glass-panel-hover flex items-center gap-4 rounded-2xl p-5"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-lg">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Address
                </p>
                <p className="text-sm font-bold">{OWNER.address}</p>
              </div>
            </a>

            {/* Real-time sent messages / owner inbox */}
            {messages.length > 0 && (
              <div className="glass-panel mt-2 rounded-2xl p-5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent-1)]">
                  {isPortfolioAdmin
                    ? `Received Messages (${messages.length})`
                    : `Your Sent Messages (${messages.length})`}
                </h3>
                <div className="mt-3 flex max-h-60 flex-col gap-2.5 overflow-y-auto pr-1">
                  {messages.slice(0, 6).map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold">{m.subject}</p>
                        {isPortfolioAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(m.id)}
                            aria-label="Delete message"
                            className="cursor-interactive text-[var(--text-muted)] transition hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {m.senderName} • {m.senderEmail}
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-[var(--text-main)]">
                        {m.message}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Contact Form with true 3D message sent animation button */}
          <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-7 sm:p-9">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Your Name
                </span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="h-12 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-4 text-sm outline-none transition focus:border-[var(--accent-1)]"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Your Verified Email
                </span>
                <input
                  type="email"
                  required
                  readOnly
                  maxLength={120}
                  value={userEmail || email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-12 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-4 text-sm opacity-85 outline-none"
                />
              </label>
            </div>

            <label className="mt-4 block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Subject
              </span>
              <input
                type="text"
                required
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Website inquiry / Weather App / Collaboration"
                className="h-12 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-4 text-sm outline-none transition focus:border-[var(--accent-1)]"
              />
            </label>

            <label className="mt-4 block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Message
              </span>
              <textarea
                required
                maxLength={2000}
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message for E Vishnu Teja Goud..."
                className="w-full resize-none rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] p-4 text-sm outline-none transition focus:border-[var(--accent-1)]"
              />
            </label>

            {errorMsg && (
              <p role="alert" className="mt-3 text-xs font-semibold text-rose-500">
                {errorMsg}
              </p>
            )}

            {/* 3D Animated Send Button Stage */}
            <div className="send-btn-stage relative mt-6">
              {btnState === 'sent' && (
                <div
                  className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
                  aria-hidden="true"
                >
                  {[
                    { tx: '-110px', ty: '-45px', c: '#38bdf8' },
                    { tx: '-70px', ty: '-60px', c: '#0ea5e9' },
                    { tx: '-25px', ty: '-72px', c: '#34d399' },
                    { tx: '35px', ty: '-68px', c: '#7dd3fc' },
                    { tx: '88px', ty: '-52px', c: '#38bdf8' },
                    { tx: '125px', ty: '-22px', c: '#facc15' },
                    { tx: '-95px', ty: '34px', c: '#34d399' },
                    { tx: '92px', ty: '38px', c: '#0ea5e9' },
                  ].map((dot, idx) => (
                    <span
                      key={idx}
                      className="spark-dot absolute h-2.5 w-2.5 rounded-full"
                      style={
                        {
                          background: dot.c,
                          boxShadow: `0 0 12px ${dot.c}`,
                          '--tx': dot.tx,
                          '--ty': dot.ty,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={btnState !== 'idle'}
                className={`cursor-interactive send-btn-3d h-14 w-full rounded-2xl text-sm font-extrabold text-white ${
                  btnState === 'sending' ? 'is-sending' : ''
                } ${btnState === 'sent' ? 'is-sent' : ''}`}
              >
                <span className="send-face absolute inset-0 flex items-center justify-center gap-2.5 overflow-hidden rounded-2xl bg-gradient-to-r from-[var(--accent-1)] via-indigo-500 to-[var(--accent-2)] shadow-[0_14px_34px_rgba(56,189,248,0.3)] transition hover:brightness-110">
                  <span className={btnState === 'sending' ? 'opacity-60' : ''}>
                    {btnState === 'sending' ? 'Sending Mail...' : 'Send Message'}
                  </span>
                  <span
                    className={`relative inline-flex items-center ${
                      btnState === 'sending' ? 'plane-flying' : ''
                    }`}
                  >
                    <Send className="h-4 w-4" />
                  </span>
                </span>

                <span className="send-face send-face-back absolute inset-0 flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 shadow-[0_16px_40px_rgba(16,185,129,0.45)]">
                  <Check className="h-5 w-5 stroke-[3]" />
                  <span>Message Sent!</span>
                </span>
              </button>
            </div>

            {lastMailto && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs">
                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                  {deliveryStatus || `Delivered to ${OWNER.contactDeliveryEmail}!`}
                </span>
                <a
                  href={lastMailto}
                  className="cursor-interactive inline-flex items-center gap-1 font-bold text-emerald-800 underline dark:text-emerald-200"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Open Email App
                </a>
              </div>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
