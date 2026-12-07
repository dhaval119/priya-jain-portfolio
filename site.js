// Runs on the public portfolio: saves contact messages, logs anonymous visit analytics and loads editable content.
import { app, db, STORE_IP } from "./firebase-init.js";
import { collection, addDoc, doc, setDoc, updateDoc, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12));
const get = (st, k) => { try { let v = st.getItem(k); if (!v) { v = uid(); st.setItem(k, v); } return v; } catch (e) { return uid(); } };
const clip = (v, n) => String(v == null ? "" : v).slice(0, n);

try { isSupported().then(ok => ok && getAnalytics(app)).catch(() => {}); } catch (e) {}

// ---------- visitor details ----------
const ua = navigator.userAgent;
const device = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? "tablet" : /Mobi|iPhone|Android/i.test(ua) ? "mobile" : "desktop";
const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Other";
const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "Other";
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|facebookexternalhit|preview|monitor|uptime/i;

async function geo() {
  try { const c = sessionStorage.getItem("pj_geo"); if (c) return JSON.parse(c); } catch (e) {}
  const tries = [
    ["https://ipwho.is/", j => j.success === false ? null : { ip: j.ip, country: j.country, cc: j.country_code, region: j.region, city: j.city, isp: (j.connection && j.connection.isp) || "", lat: j.latitude, lon: j.longitude }],
    ["https://ipapi.co/json/", j => j.error ? null : { ip: j.ip, country: j.country_name, cc: j.country_code, region: j.region, city: j.city, isp: j.org || "", lat: j.latitude, lon: j.longitude }]
  ];
  for (const [url, map] of tries) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      const g = map(await r.json());
      if (g && g.country) { try { sessionStorage.setItem("pj_geo", JSON.stringify(g)); } catch (e) {} return g; }
    } catch (e) {}
  }
  return { ip: "", country: "Unknown", cc: "", region: "", city: "", isp: "", lat: null, lon: null };
}

const skip = () => { try { return localStorage.getItem("pj_admin") === "1" || /[?&]notrack/.test(location.search); } catch (e) { return false; } } ;
const vid = get(localStorage, "pj_vid"), sid = get(sessionStorage, "pj_sid");
let geoInfo = null, visitRef = null, started = Date.now(), active = 0, lastTick = Date.now(), maxScroll = 0, lastSent = -1;

function base() {
  return { vid, sid, ts: serverTimestamp(), path: clip(location.pathname, 200) };
}

async function logVisit() {
  if (skip() || BOT.test(ua)) return;
  geoInfo = await geo();
  const ref = (document.referrer || "").slice(0, 300);
  let refHost = "direct";
  try { if (ref) { refHost = new URL(ref).hostname.replace(/^www\./, ""); if (refHost === location.hostname) refHost = "direct"; } } catch (e) {}
  const utm = new URLSearchParams(location.search).get("utm_source") || "";
  const rec = Object.assign(base(), {
    type: "visit", ref, refHost: clip(refHost, 120), utm: clip(utm, 60),
    country: clip(geoInfo.country, 80), cc: clip(geoInfo.cc, 4), region: clip(geoInfo.region, 80), city: clip(geoInfo.city, 80),
    ip: STORE_IP ? clip(geoInfo.ip, 60) : "", isp: clip(geoInfo.isp, 120), lat: typeof geoInfo.lat === "number" ? geoInfo.lat : 0, lon: typeof geoInfo.lon === "number" ? geoInfo.lon : 0,
    tz: clip(Intl.DateTimeFormat().resolvedOptions().timeZone, 60), device, browser, os,
    screen: screen.width + "x" + screen.height, lang: clip(navigator.language, 20), dur: 0, scroll: 0
  });
  const id = uid();
  visitRef = doc(db, "visits", id);
  try { await setDoc(visitRef, rec); } catch (e) { visitRef = null; console.warn("visit not logged", e.code || e); }
}

function tick() {
  const now = Date.now();
  if (document.visibilityState === "visible") active += Math.min(5, (now - lastTick) / 1000);
  lastTick = now;
}
function flush() {
  tick();
  if (!visitRef) return;
  const dur = Math.min(14400, Math.round(active)), scroll = Math.min(100, Math.round(maxScroll));
  if (dur === lastSent && !scroll) return;
  lastSent = dur;
  updateDoc(visitRef, { dur, scroll }).catch(() => {});
}
addEventListener("scroll", () => {
  const h = document.documentElement.scrollHeight - innerHeight;
  if (h > 0) maxScroll = Math.max(maxScroll, scrollY / h * 100);
}, { passive: true });
setInterval(() => { tick(); }, 1000);
setInterval(flush, 15000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
addEventListener("pagehide", flush);

const seen = new Set();
export async function track(name) {
  if (skip() || BOT.test(ua) || seen.has(name)) return;
  seen.add(name);
  try { await addDoc(collection(db, "visits"), Object.assign(base(), { type: "event", name: clip(name, 40), country: clip(geoInfo && geoInfo.country, 80), cc: clip(geoInfo && geoInfo.cc, 4) })); } catch (e) {}
}
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[href]");
  if (!a) return;
  const h = a.getAttribute("href");
  if (h.startsWith("mailto:")) track("click_email");
  else if (h.startsWith("tel:")) track("click_phone");
  else if (/linkedin\.com/.test(h)) track("click_linkedin");
});
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { track("view_" + en.target.id); io.unobserve(en.target); } }), { threshold: 0.3 });
  ["skills", "about", "projects", "contact"].forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });
}

// ---------- contact messages ----------
window.pjSaveMessage = async function (d) {
  if (!geoInfo) { try { geoInfo = await geo(); } catch (e) {} }
  const g = geoInfo || {};
  const data = {
    firstName: clip(d.firstName, 80).trim(), lastName: clip(d.lastName, 80).trim(), email: clip(d.email, 160).trim(),
    industry: clip(d.industry, 120).trim(), company: clip(d.company, 160).trim(), message: clip(d.message, 4000).trim(),
    source: clip(d.source || "contact-form", 30), sid, country: clip(g.country, 80), city: clip(g.city, 80), page: clip(location.pathname, 200),
    read: false, starred: false, createdAt: serverTimestamp()
  };
  await addDoc(collection(db, "messages"), data);
  track("form_submit_" + (data.source === "footer" ? "footer" : "contact"));
};

// ---------- editable content (projects, skills, certifications) ----------
(async () => {
  try {
    const snap = await getDoc(doc(db, "content", "site"));
    if (snap.exists() && window.pjApplyContent) window.pjApplyContent(snap.data());
  } catch (e) { /* the site keeps its built-in content */ }
})();

logVisit();
