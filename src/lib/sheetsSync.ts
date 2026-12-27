export interface FullSheetEvent {
  event: 'login' | 'profile_update' | 'message';
  uid?: string;
  name: string;
  email: string;
  phone?: string;
  location?: string;
  loginCount?: number;
  device?: string;
  os?: string;
  browser?: string;
  screen?: string;
  language?: string;
  timezone?: string;
  userAgent?: string;
  source?: string;
  subject?: string;
  message?: string;
  timestampIst?: string;
}

export function getClientDeviceDetails() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Windows NT/i.test(ua)
        ? 'Windows'
        : /Mac OS X/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Unknown OS';

  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /OPR\//i.test(ua)
      ? 'Opera'
      : /Chrome\//i.test(ua)
        ? 'Chrome'
        : /Firefox\//i.test(ua)
          ? 'Firefox'
          : /Safari\//i.test(ua)
            ? 'Safari'
            : 'Browser';

  const device = /Mobi|Android|iPhone/i.test(ua)
    ? 'Mobile'
    : /iPad|Tablet/i.test(ua)
      ? 'Tablet'
      : 'Desktop';

  const screen =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}x${window.screen.height}`
      : '-';

  const language = typeof navigator !== 'undefined' ? navigator.language || '-' : '-';
  const timezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  })();

  const source =
    typeof window !== 'undefined'
      ? window.location.hostname.includes('github.io')
        ? 'GitHub Pages'
        : window.location.hostname.includes('run.app') ||
            window.location.hostname.includes('cloud.run')
          ? 'Cloud Run'
          : window.location.hostname
      : 'Web';

  const timestampIst = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  return {
    ua: ua.slice(0, 300),
    device,
    os,
    browser,
    deviceSummary: `${device} • ${browser} (${os})`,
    screen,
    language,
    timezone,
    source,
    timestampIst,
  };
}

/**
 * Dispatches full structured event payload to Google Sheets via:
 * 1) Cloud Run backend proxy (`/api/sheet-log`) which uses `GOOGLE_SHEETS_WEBHOOK_URL`
 * 2) Direct browser POST to `overrideWebhookUrl` (for Admin Test/Sync-All)
 *    or build-time `VITE_GOOGLE_SHEETS_WEBHOOK_URL` (for static GitHub Pages)
 */
export async function sendToGoogleSheet(
  payload: FullSheetEvent,
  overrideWebhookUrl?: string,
): Promise<{ ok: boolean; via: string; error?: string }> {
  const enriched: FullSheetEvent = {
    ...payload,
    timestampIst:
      payload.timestampIst ||
      new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'medium',
      }),
  };

  // 1) Explicit webhook URL (e.g., Admin "Test" or "Sync All Existing" buttons)
  const directUrl = (
    overrideWebhookUrl ||
    import.meta.env.VITE_GOOGLE_SHEETS_WEBHOOK_URL ||
    ''
  ).trim();

  if (overrideWebhookUrl && /^https:\/\/script\.google\.com\/.+/.test(directUrl)) {
    try {
      await fetch(directUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(enriched),
      });
      return { ok: true, via: 'direct' };
    } catch (err) {
      return {
        ok: false,
        via: 'direct',
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  // 2) Server proxy (works cleanly on Cloud Run with zero CORS issues)
  try {
    const res = await fetch('/api/sheet-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enriched),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (data.ok) {
        return { ok: true, via: 'server' };
      }
    }
  } catch {
    // Fall through to static direct webhook if configured
  }

  // 3) Static host direct fallback (GitHub Pages when VITE_GOOGLE_SHEETS_WEBHOOK_URL is set)
  if (directUrl && /^https:\/\/script\.google\.com\/.+/.test(directUrl)) {
    try {
      await fetch(directUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(enriched),
      });
      return { ok: true, via: 'direct-env' };
    } catch (err) {
      return {
        ok: false,
        via: 'direct-env',
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  return { ok: false, via: 'unconfigured' };
}
