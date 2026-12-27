import { useState } from 'react';
import { KeyRound, LocateFixed, MapPin, Phone, Save, User, X } from 'lucide-react';

interface ProfileModalProps {
  displayName: string;
  email: string;
  phone: string;
  location: string;
  onSave: (vals: { displayName: string; phone: string; location: string }) => Promise<void>;
  onClose: () => void;
}

export function ProfileModal({
  displayName: initialName,
  email,
  phone: initialPhone,
  location: initialLocation,
  onSave,
  onClose,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [location, setLocation] = useState(initialLocation);
  const [locLoading, setLocLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setMsg('Location detection is not supported on this browser.');
      return;
    }
    setLocLoading(true);
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
          );
          if (res.ok) {
            const data = (await res.json()) as {
              address?: {
                village?: string;
                town?: string;
                city?: string;
                state?: string;
                postcode?: string;
              };
            };
            const a = data.address;
            const city = a?.village || a?.town || a?.city || '';
            setLocation([city, a?.state, a?.postcode].filter(Boolean).join(', ') || `${lat}, ${lng}`);
          } else {
            setLocation(`${lat}, ${lng}`);
          }
        } catch {
          setLocation(`${lat}, ${lng}`);
        } finally {
          setLocLoading(false);
        }
      },
      () => {
        setMsg('Permission denied — please enter your city/village manually.');
        setLocLoading(false);
      },
      { timeout: 8000 },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await onSave({
        displayName: displayName.trim().slice(0, 100) || initialName,
        phone: phone.trim().slice(0, 20),
        location: location.trim().slice(0, 160),
      });
      setMsg('Profile updated in the cloud!');
      setTimeout(onClose, 900);
    } catch {
      setMsg('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="glass-panel w-full max-w-md rounded-3xl p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
              My Profile
            </p>
            <h3 className="mt-1 text-xl font-extrabold">Update Your Details</h3>
            <p className="text-[11px] text-[var(--text-muted)]">{email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="cursor-interactive flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <User className="h-3.5 w-3.5 text-sky-400" />
              Display Name
            </span>
            <input
              type="text"
              required
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3.5 text-sm outline-none focus:border-sky-400"
            />
          </label>

          <label className="block">
            <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <Phone className="h-3.5 w-3.5 text-emerald-400" />
              Phone Number
            </span>
            <input
              type="tel"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
              className="h-11 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3.5 text-sm outline-none focus:border-sky-400"
            />
          </label>

          <label className="block">
            <span className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-rose-400" />
                Location
              </span>
              <button
                type="button"
                onClick={detectLocation}
                disabled={locLoading}
                className="cursor-interactive inline-flex items-center gap-1 text-[10px] font-bold text-sky-400 hover:underline"
              >
                <LocateFixed className="h-3 w-3" />
                {locLoading ? 'Detecting...' : 'Use GPS'}
              </button>
            </span>
            <input
              type="text"
              maxLength={160}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City / Village, State"
              className="h-11 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3.5 text-sm outline-none focus:border-sky-400"
            />
          </label>
        </div>

        {msg && (
          <p className="mt-3 text-xs font-semibold text-emerald-500 dark:text-emerald-300">
            {msg}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between gap-3">
          <a
            href="https://myaccount.google.com/security"
            target="_blank"
            rel="noopener noreferrer"
            className="cursor-interactive inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)] hover:text-sky-400 hover:underline"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Change Password
          </a>

          <button
            type="submit"
            disabled={saving}
            className="cursor-interactive inline-flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-5 text-xs font-extrabold text-white disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Details'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
