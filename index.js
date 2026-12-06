
const crypto = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getDatabase } = require('firebase-admin/database');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');

const REGION = 'asia-south1';
const ADMIN_UID = 'priya-portfolio-admin';
const ADMIN_USERNAME = defineSecret('ADMIN_USERNAME');
const ADMIN_PASSWORD = defineSecret('ADMIN_PASSWORD');

const app = initializeApp();
const db = () => getDatabase(app);

function safeText(value, max = 300) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);
}

function timingSafeEqualText(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));

  return a.length === b.length &&
    crypto.timingSafeEqual(a, b);
}

function getClientIp(request) {
  const req = request.rawRequest;
  const direct = safeText(req.ip, 100);

  if (direct && direct !== '::1' && direct !== '127.0.0.1') {
    return direct;
  }

  const forwarded = req.headers['x-forwarded-for'];

  if (typeof forwarded === 'string' && forwarded.trim()) {
    return safeText(forwarded.split(',')[0], 100);
  }

  return direct || 'unknown';
}

function isPrivateIp(ip) {
  if (
    !ip ||
    ip === 'unknown' ||
    ip === '::1' ||
    ip === '127.0.0.1'
  ) return true;

  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }

  const parts = ip.split('.').map(Number);

  if (
    parts.length === 4 &&
    parts.every(n =>
      Number.isInteger(n) && n >= 0 && n <= 255
    )
  ) {
    return parts[0] === 10 ||
      parts[0] === 127 ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
      (parts[0] === 192 && parts[1] === 168) ||
      (parts[0] === 169 && parts[1] === 254);
  }

  return ip.startsWith('fc') ||
    ip.startsWith('fd') ||
    ip.startsWith('fe80');
}

async function enforceRateLimit(ip, route, maximum, windowMs) {
  const hash = crypto
    .createHash('sha256')
    .update(`${route}:${ip}`)
    .digest('hex');

  const rateRef = db().ref(
    `_private/rateLimits/${route}/${hash}`
  );

  const now = Date.now();
  let blocked = false;

  const result = await rateRef.transaction(current => {
    blocked = false;

    if (
      current &&
      now - Number(current.windowStart || 0) < windowMs &&
      Number(current.count || 0) >= maximum
    ) {
      blocked = true;
      return;
    }

    if (
      !current ||
      now - Number(current.windowStart || 0) >= windowMs
    ) {
      return {
        windowStart: now,
        count: 1
      };
    }

    return {
      windowStart: current.windowStart,
      count: Number(current.count || 0) + 1
    };
  });

  if (blocked || !result.committed) {
    throw new HttpsError(
      'resource-exhausted',
      'Too many requests. Please try again later.'
    );
  }
}

async function lookupGeo(ip) {
  const empty = {
    country: 'Unknown',
    countryCode: '',
    region: '',
    city: ''
  };

  if (isPrivateIp(ip)) return empty;

  try {
    const url =
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,country_code,region,city`;

    const response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(4500)
    });

    if (!response.ok) return empty;

    const body = await response.json();

    if (!body?.success) return empty;

    return {
      country: safeText(body.country, 100) || 'Unknown',
      countryCode: safeText(body.country_code, 5),
      region: safeText(body.region, 100),
      city: safeText(body.city, 100)
    };

  } catch (error) {
    console.warn(
      'IP geolocation lookup failed:',
      error.message
    );

    return empty;
  }
}

function normalizeSessionId(value) {
  const id = safeText(value, 80);

  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(id)) {
    throw new HttpsError(
      'invalid-argument',
      'Invalid analytics session.'
    );
  }

  return id;
}

function incrementCounter(path) {
  return db().ref(path).transaction(
    value => (Number(value) || 0) + 1
  );
}

// ==========================================
// ADMIN LOGIN
// ==========================================

exports.adminLogin = onCall({
  region: REGION,
  maxInstances: 3,
  secrets: [ADMIN_USERNAME, ADMIN_PASSWORD]
}, async request => {

  const ip = getClientIp(request);

  await enforceRateLimit(
    ip,
    'adminLogin',
    5,
    15 * 60 * 1000
  );

  const username = safeText(
    request.data?.username,
    80
  );

  const password = String(
    request.data?.password ?? ''
  ).slice(0, 200);

  const validUsername = timingSafeEqualText(
    username,
    ADMIN_USERNAME.value()
  );

  const validPassword = timingSafeEqualText(
    password,
    ADMIN_PASSWORD.value()
  );

  if (!validUsername || !validPassword) {
    throw new HttpsError(
      'unauthenticated',
      'Username or password is incorrect.'
    );
  }

  const customToken = await getAuth(app).createCustomToken(
    ADMIN_UID,
    { admin: true }
  );

  return { customToken };
});

// ==========================================
// VISITOR ANALYTICS
// ==========================================

exports.recordAnalytics = onCall({
  region: REGION,
  maxInstances: 10
}, async request => {

  const ip = getClientIp(request);

  await enforceRateLimit(
    ip,
    'analytics',
    100,
    10 * 60 * 1000
  );

  const data = request.data || {};

  const sessionId = normalizeSessionId(
    data.sessionId
  );

  const type = safeText(data.type, 30);

  const allowed = new Set([
    'session_start',
    'page_view',
    'section_time'
  ]);

  if (!allowed.has(type)) {
    throw new HttpsError(
      'invalid-argument',
      'Invalid analytics event.'
    );
  }

  const now = Date.now();

  const pagePath = safeText(data.pagePath, 160) || '/';
  const pageTitle = safeText(data.pageTitle, 120);
  const referrer = safeText(data.referrer, 500);
  const userAgent = safeText(data.userAgent, 500);
  const screenSize = safeText(data.screenSize, 40);

  const sessionRef = db().ref(
    `analytics/sessions/${sessionId}`
  );

  if (type === 'session_start') {

    const existing = await sessionRef.get();

    if (!existing.exists()) {

      const geo = await lookupGeo(ip);

      const sessionData = {
        sessionId,
        firstSeen: now,
        lastSeen: now,
        ipAddress: ip,
        country: geo.country,
        countryCode: geo.countryCode,
        region: geo.region,
        city: geo.city,
        pagePath,
        pageTitle,
        referrer,
        userAgent,
        screenSize,
        totalTimeSec: 0,
        sections: {}
      };

      let created = false;

      const tx = await sessionRef.transaction(
        current => {
          if (current) {
            created = false;
            return current;
          }

          created = true;
          return sessionData;
        },
        undefined,
        false
      );

      if (created && tx.committed) {
        await incrementCounter(
          'analytics/summary/totalSessions'
        );
      }
    }
  }

  const currentSession = await sessionRef.get();

  if (!currentSession.exists()) {
    throw new HttpsError(
      'failed-precondition',
      'Session has not started. Reload the portfolio and try again.'
    );
  }

  await sessionRef.child('lastSeen').set(now);

  if (type === 'page_view') {
    await incrementCounter(
      'analytics/summary/totalPageViews'
    );
  }

  let sectionId = '';
  let sectionLabel = '';
  let durationSec = 0;

  if (type === 'section_time') {

    sectionId = safeText(
      data.sectionId,
      80
    ).toLowerCase();

    sectionLabel = safeText(
      data.sectionLabel,
      100
    );

    durationSec = Math.max(
      0,
      Math.min(60, Math.floor(Number(data.durationSec) || 0))
    );

    if (
      !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(sectionId) ||
      durationSec < 1
    ) {
      throw new HttpsError(
        'invalid-argument',
        'Invalid section timing data.'
      );
    }

    await sessionRef
      .child('totalTimeSec')
      .transaction(
        value => (Number(value) || 0) + durationSec
      );

    await sessionRef
      .child(`sections/${sectionId}`)
      .transaction(current => ({
        label: sectionLabel || current?.label || sectionId,
        seconds: (Number(current?.seconds) || 0) + durationSec
      }));
  }

  const eventRef = db()
    .ref('analytics/events')
    .push();

  await eventRef.set({
    type,
    sessionId,
    timestamp: now,
    pagePath,
    pageTitle,
    sectionId: sectionId || null,
    sectionLabel: sectionLabel || null,
    durationSec: durationSec || 0
  });

  return { ok: true };
});

// ==========================================
// CONTACT FORM SUBMISSION
// ==========================================

exports.submitContact = onCall({
  region: REGION,
  maxInstances: 5
}, async request => {

  const ip = getClientIp(request);

  await enforceRateLimit(
    ip,
    'contact',
    4,
    10 * 60 * 1000
  );

  const d = request.data || {};

  const firstName = safeText(d.firstName, 80);
  const lastName = safeText(d.lastName, 80);
  const email = safeText(d.email, 254).toLowerCase();
  const industry = safeText(d.industry, 100);
  const company = safeText(d.company, 160);
  const message = safeText(d.message, 4000);

  if (
    !firstName ||
    !lastName ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new HttpsError(
      'invalid-argument',
      'Please enter your name and a valid email address.'
    );
  }

  const geo = await lookupGeo(ip);

  const recordRef = db()
    .ref('contactSubmissions')
    .push();

  await recordRef.set({
    id: recordRef.key,
    createdAt: Date.now(),
    firstName,
    lastName,
    email,
    industry,
    company,
    message,
    ipAddress: ip,
    country: geo.country,
    countryCode: geo.countryCode,
    region: geo.region,
    city: geo.city
  });

  try {
    await incrementCounter(
      'analytics/summary/contactCount'
    );
  } catch (error) {
    console.error(
      'Contact counter update failed:',
      error
    );
  }

  return { ok: true };
});

// ==========================================
// NEWSLETTER SUBMISSION
// ==========================================

exports.submitNewsletter = onCall({
  region: REGION,
  maxInstances: 5
}, async request => {

  const ip = getClientIp(request);

  await enforceRateLimit(
    ip,
    'newsletter',
    3,
    10 * 60 * 1000
  );

  const email = safeText(
    request.data?.email,
    254
  ).toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError(
      'invalid-argument',
      'Please enter a valid email address.'
    );
  }

  const geo = await lookupGeo(ip);

  const recordRef = db()
    .ref('newsletterSubscribers')
    .push();

  await recordRef.set({
    id: recordRef.key,
    createdAt: Date.now(),
    email,
    ipAddress: ip,
    country: geo.country,
    countryCode: geo.countryCode,
    region: geo.region,
    city: geo.city
  });

  try {
    await incrementCounter(
      'analytics/summary/newsletterCount'
    );
  } catch (error) {
    console.error(
      'Newsletter counter update failed:',
      error
    );
  }

  return { ok: true };
});
