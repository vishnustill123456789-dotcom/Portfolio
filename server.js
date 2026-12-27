import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile?.(path.join(__dirname, '.env'));
} catch (err) {
  if (err && err.code !== 'ENOENT') throw err;
}

const app = express();
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const CONTACT_RECIPIENT_EMAIL = 'tejvg34@gmail.com';

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// Security headers & lightweight caching for high concurrent load
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Real-time contact email delivery endpoint forwarding directly to tejvg34@gmail.com
app.post('/api/send-mail', async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim().slice(0, 80);
    const email = String(req.body?.email ?? '').trim().slice(0, 120);
    const subject = String(req.body?.subject ?? '').trim().slice(0, 120);
    const message = String(req.body?.message ?? '').trim().slice(0, 2000);

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ ok: false, error: 'All fields are required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Invalid email address.' });
    }

    const upstream = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(CONTACT_RECIPIENT_EMAIL)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: req.headers.origin || `https://${req.headers.host || 'localhost'}`,
          Referer:
            req.headers.referer || `https://${req.headers.host || 'localhost'}/`,
        },
        body: JSON.stringify({
          name,
          email,
          _replyto: email,
          _subject: `[tej's portfolio] ${subject}`,
          subject,
          message,
          _captcha: 'false',
          _template: 'table',
        }),
        signal: AbortSignal.timeout(9000),
      },
    );

    const payload = await upstream.json().catch(() => ({}));
    if (upstream.ok && (payload.success === 'true' || payload.success === true)) {
      return res.json({
        ok: true,
        message: `Email sent directly to ${CONTACT_RECIPIENT_EMAIL}!`,
      });
    }

    const msg = String(payload.message || '').toLowerCase();
    if (msg.includes('activation') || msg.includes('confirm')) {
      return res.json({
        ok: true,
        needsActivation: true,
        message: `Check ${CONTACT_RECIPIENT_EMAIL} once to confirm activation — future mails arrive instantly!`,
      });
    }

    return res.status(502).json({
      ok: false,
      error: payload.message || 'Mail relay unavailable.',
    });
  } catch {
    return res.status(502).json({ ok: false, error: 'Failed to deliver mail.' });
  }
});

const SHEETS_WEBHOOK_URL = (process.env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim();

async function forwardToGoogleSheet(payload) {
  if (!SHEETS_WEBHOOK_URL || !/^https:\/\/script\.google\.com\/.+/.test(SHEETS_WEBHOOK_URL)) {
    return { configured: false, ok: false };
  }
  try {
    const resp = await fetch(SHEETS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    return { configured: true, ok: resp.ok };
  } catch {
    return { configured: true, ok: false };
  }
}

// Direct server-side Google Sheets live log relay
app.post('/api/sheet-log', async (req, res) => {
  try {
    const event = String(req.body?.event ?? 'login').trim();
    if (!['login', 'profile_update', 'message'].includes(event)) {
      return res.status(400).json({ ok: false, error: 'Invalid event type.' });
    }
    const email = String(req.body?.email ?? '').trim().slice(0, 120);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Invalid email.' });
    }
    const cleanPayload = {
      event,
      uid: String(req.body?.uid ?? '').trim().slice(0, 128),
      name: String(req.body?.name ?? 'Visitor').trim().slice(0, 100),
      email,
      phone: String(req.body?.phone ?? '-').trim().slice(0, 20) || '-',
      location: String(req.body?.location ?? '-').trim().slice(0, 160) || '-',
      loginCount: Number.isFinite(Number(req.body?.loginCount))
        ? Math.max(1, Math.min(1000000, Math.round(Number(req.body.loginCount))))
        : 1,
      device: String(req.body?.device ?? '-').trim().slice(0, 120) || '-',
      os: String(req.body?.os ?? '-').trim().slice(0, 60) || '-',
      browser: String(req.body?.browser ?? '-').trim().slice(0, 60) || '-',
      screen: String(req.body?.screen ?? '-').trim().slice(0, 40) || '-',
      language: String(req.body?.language ?? '-').trim().slice(0, 30) || '-',
      timezone: String(req.body?.timezone ?? 'Asia/Kolkata').trim().slice(0, 60) || 'Asia/Kolkata',
      userAgent: String(req.body?.userAgent ?? '-').trim().slice(0, 300) || '-',
      source: String(req.body?.source ?? 'Cloud Run').trim().slice(0, 60) || 'Cloud Run',
      subject: String(req.body?.subject ?? '').trim().slice(0, 120),
      message: String(req.body?.message ?? '').trim().slice(0, 2000),
      timestampIst:
        String(req.body?.timestampIst ?? '').trim().slice(0, 80) ||
        new Date().toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'medium',
        }),
    };

    const result = await forwardToGoogleSheet(cleanPayload);
    if (!result.configured) {
      return res.status(200).json({ ok: false, configured: false });
    }
    return res.status(result.ok ? 200 : 502).json({
      ok: result.ok,
      configured: true,
    });
  } catch {
    return res.status(502).json({ ok: false });
  }
});

// Real-time login notification report sent directly to tejvg24@gmail.com (+ Google Sheets forward)
app.post('/api/login-report', async (req, res) => {
  try {
    const name = String(req.body?.name ?? 'Visitor').trim().slice(0, 100);
    const email = String(req.body?.email ?? '').trim().slice(0, 120);
    const phone = String(req.body?.phone ?? '-').trim().slice(0, 20) || '-';
    const location = String(req.body?.location ?? '-').trim().slice(0, 160) || '-';
    const device = String(req.body?.device ?? '-').trim().slice(0, 160) || '-';
    const loginTime = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium',
    });

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Invalid email.' });
    }

    const upstream = await fetch('https://formsubmit.co/ajax/tejvg24%40gmail.com', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: req.headers.origin || `https://${req.headers.host || 'localhost'}`,
        Referer: req.headers.referer || `https://${req.headers.host || 'localhost'}/`,
      },
      body: JSON.stringify({
        _subject: `[tej's portfolio Login Report] ${name}`,
        Name: name,
        Email: email,
        Phone: phone,
        Location: location,
        Device: device,
        'Login Time (IST)': loginTime,
        _captcha: 'false',
        _template: 'table',
      }),
      signal: AbortSignal.timeout(8000),
    });
    const ok = upstream.ok;
    return res.status(ok ? 200 : 502).json({ ok });
  } catch {
    return res.status(502).json({ ok: false });
  }
});

// Live weather endpoint (uses Open-Meteo for zero-key universal reliability on Cloud Run & local)
app.get('/api/weather', async (req, res) => {
  try {
    const rawLat = Number(req.query.lat ?? 16.1188649);
    const rawLng = Number(req.query.lng ?? 77.5721196);
    if (
      !Number.isFinite(rawLat) ||
      !Number.isFinite(rawLng) ||
      rawLat < -90 ||
      rawLat > 90 ||
      rawLng < -180 ||
      rawLng > 180
    ) {
      return res.status(400).json({ error: 'Invalid coordinates' });
    }
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${rawLat.toFixed(4)}&longitude=${rawLng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=5`;
    const upstream = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!upstream.ok) {
      return res.status(502).json({ error: 'Weather provider unavailable' });
    }
    const data = await upstream.json();
    res.setHeader('Cache-Control', 'public, max-age=180');
    return res.json(data);
  } catch {
    return res.status(502).json({ error: 'Failed to fetch live weather' });
  }
});

// Optional geocoding search via Open-Meteo geocoding for the interactive Weather App demo
app.get('/api/city-search', async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim().slice(0, 60);
    if (q.length < 2) {
      return res.json({ results: [] });
    }
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en&format=json`;
    const upstream = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!upstream.ok) {
      return res.status(502).json({ error: 'Geocoding unavailable' });
    }
    const data = await upstream.json();
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.json({ results: data.results ?? [] });
  } catch {
    return res.status(502).json({ error: 'Failed to search city' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(
  '/assets',
  express.static(path.join(distDir, 'assets'), {
    maxAge: '1y',
    immutable: true,
  }),
);
app.use(
  '/images',
  express.static(path.join(distDir, 'images'), {
    maxAge: '7d',
  }),
);
app.use(express.static(distDir, { maxAge: '1h' }));

// Express 5 catch-all SPA fallback
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`tej's portfolio server listening at http://localhost:${PORT}`);
});
