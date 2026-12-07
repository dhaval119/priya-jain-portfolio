import { app, db, ADMIN_EMAIL, ADMIN_USERNAME } from "./firebase-init.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, setPersistence, browserSessionPersistence, reauthenticateWithCredential, EmailAuthProvider, updatePassword } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { collection, query, orderBy, limit, onSnapshot, doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, writeBatch, where, serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const auth = getAuth(app);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const N = n => new Intl.NumberFormat("en-IN").format(n);
const DEF = __DEFAULTS__;

/* ---------- icons ---------- */
const P = {
  overview: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .6 3.2 2.3 3.5 5.2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  out: '<path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="m16 8 4 4-4 4M20 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4"/>',
  dl: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4 20h16"/>', reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 7 7v2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>', check: '<path d="m5 12 5 5 9-10"/>'
};
const ic = (n, f) => `<svg class="ico" viewBox="0 0 24 24" ${f ? 'style="fill:currentColor"' : ""} aria-hidden="true">${P[n]}</svg>`;

/* ---------- state ---------- */
const S = { visits: [], events: [], messages: [], range: "30", view: "overview", vq: "", vc: "", vd: "", vp: 1, mf: "all", mq: "", msel: null, content: null, usingDef: false, dirty: false, cTab: "projects", unsub: [], ready: { v: false, m: false } };
const T = x => (x && x.toDate ? x.toDate() : x instanceof Date ? x : new Date());
const ago = d => { const s = (Date.now() - d) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " h ago"; if (s < 604800) return Math.floor(s / 86400) + " d ago"; return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); };
const fdt = d => d.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const dur = s => !s ? "-" : s < 60 ? s + "s" : Math.floor(s / 60) + "m " + (s % 60) + "s";
const flag = (cc, c) => cc ? `<img class="fl" src="https://flagcdn.com/w20/${esc(cc.toLowerCase())}.png" alt="${esc(cc)}" loading="lazy" onerror="this.style.visibility='hidden'">` : `<span class="fl" style="display:grid;place-items:center;color:var(--mu)">?</span>`;

/* ---------- toast, confirm, drawer ---------- */
let toT;
const toast = (m, bad) => { const t = $("#to"); t.textContent = m; t.className = "toast on" + (bad ? " er" : ""); clearTimeout(toT); toT = setTimeout(() => t.classList.remove("on"), 3200); };
const confirmBox = (title, text, ok = "Confirm", danger) => new Promise(res => {
  $("#cft").textContent = title; $("#cfp").textContent = text; const y = $("#cfy"), n = $("#cfn"); y.textContent = ok; y.className = "btn " + (danger ? "d" : "p");
  $("#cf").classList.add("on"); $("#ovl").classList.add("on");
  const done = v => { $("#cf").classList.remove("on"); if (!$("#dr").classList.contains("on")) $("#ovl").classList.remove("on"); y.onclick = n.onclick = null; res(v); };
  y.onclick = () => done(true); n.onclick = () => done(false);
});
function openDrawer(title, html, foot = "") { $("#dt").textContent = title; $("#dbd").innerHTML = html; $("#dfo").innerHTML = foot; $("#dr").classList.add("on"); $("#dr").setAttribute("aria-hidden", "false"); $("#ovl").classList.add("on"); $("#dbd").scrollTop = 0; }
function closeDrawer() { $("#dr").classList.remove("on"); $("#dr").setAttribute("aria-hidden", "true"); $("#ovl").classList.remove("on"); }
$("#dc").innerHTML = ic("x"); $("#dc").onclick = closeDrawer; $("#ovl").onclick = () => { if (!$("#cf").classList.contains("on")) closeDrawer(); };
addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("#cf").classList.contains("on")) closeDrawer(); $("#sb").classList.remove("on"); } });

/* ---------- login ---------- */
const LK = "pj_lock";
const lockInfo = () => { try { return JSON.parse(localStorage.getItem(LK) || "{}"); } catch (e) { return {}; } };
$("#lt").innerHTML = ic("eye");
$("#lt").onclick = () => { const i = $("#lp"), s = i.type === "password"; i.type = s ? "text" : "password"; $("#lt").innerHTML = ic(s ? "eyeoff" : "eye"); };
$("#lf").addEventListener("submit", async e => {
  e.preventDefault(); const le = $("#le"), b = $("#lb"); le.textContent = "";
  const L = lockInfo();
  if (L.until && Date.now() < L.until) { le.textContent = "Too many attempts. Try again in " + Math.ceil((L.until - Date.now()) / 60000) + " min."; return; }
  const u = $("#lu").value.trim().toLowerCase(), p = $("#lp").value;
  b.disabled = true; b.textContent = "Signing in...";
  try {
    if (u !== ADMIN_USERNAME) throw { code: "auth/invalid-credential" };
    await setPersistence(auth, browserSessionPersistence);
    await signInWithEmailAndPassword(auth, ADMIN_EMAIL, p);
    localStorage.removeItem(LK);
  } catch (err) {
    const n = ((L.n || 0) + 1);
    const st = n >= 5 ? { n: 0, until: Date.now() + 5 * 60000 } : { n };
    localStorage.setItem(LK, JSON.stringify(st));
    const code = err && err.code || "";
    le.textContent = code === "auth/too-many-requests" ? "Too many attempts. Please wait a few minutes." : code === "auth/network-request-failed" ? "Network error. Check your connection." : n >= 5 ? "Too many attempts. Locked for 5 minutes." : "Invalid username or password.";
  }
  b.disabled = false; b.textContent = "Sign in";
});

/* ---------- session ---------- */
let idleT; const IDLE = 30 * 60000;
const resetIdle = () => { clearTimeout(idleT); idleT = setTimeout(() => { signOut(auth); toast("Signed out after 30 minutes of inactivity."); }, IDLE); };
["pointerdown", "keydown", "scroll"].forEach(ev => addEventListener(ev, () => { if (!$("#app").classList.contains("hide")) resetIdle(); }, { passive: true }));
onAuthStateChanged(auth, u => {
  if (u && u.email === ADMIN_EMAIL) {
    try { if (localStorage.getItem("pj_admin_opt") !== "0") localStorage.setItem("pj_admin", "1"); } catch (e) {}
    $("#login").classList.add("hide"); $("#app").classList.remove("hide"); resetIdle(); start();
  } else {
    if (u) signOut(auth);
    stop(); clearTimeout(idleT); $("#app").classList.add("hide"); $("#login").classList.remove("hide"); $("#lp").value = "";
  }
});
$("#lo").innerHTML = ic("out"); $("#lo").onclick = () => signOut(auth);
$("#mn").innerHTML = ic("menu"); $("#mn").onclick = () => $("#sb").classList.toggle("on");

/* ---------- data ---------- */
function start() {
  stop();
  const vq = query(collection(db, "visits"), orderBy("ts", "desc"), limit(6000));
  S.unsub.push(onSnapshot(vq, snap => {
    const all = []; snap.forEach(d => { const x = d.data(); x.id = d.id; x._t = T(x.ts); all.push(x); });
    S.visits = all.filter(x => x.type !== "event"); S.events = all.filter(x => x.type === "event"); S.ready.v = true; $("#lv").textContent = "Live"; render();
  }, err => { console.error(err); toast("Could not load analytics: " + (err.code || err.message), true); }));
  const mq = query(collection(db, "messages"), orderBy("createdAt", "desc"), limit(1500));
  S.unsub.push(onSnapshot(mq, snap => {
    const all = []; snap.forEach(d => { const x = d.data(); x.id = d.id; x._t = T(x.createdAt); all.push(x); });
    S.messages = all; S.ready.m = true; render();
  }, err => { console.error(err); toast("Could not load messages: " + (err.code || err.message), true); }));
  loadContent();
  nav();
}
function stop() { S.unsub.forEach(f => f()); S.unsub = []; S.ready = { v: false, m: false }; }
async function loadContent() {
  try { const s = await getDoc(doc(db, "content", "site")); if (s.exists()) { const d = s.data(); S.content = { projects: d.projects || [], certs: d.certs || [], skills: d.skills || [] }; S.usingDef = false; } else { S.content = JSON.parse(JSON.stringify(DEF)); S.usingDef = true; } }
  catch (e) { S.content = JSON.parse(JSON.stringify(DEF)); S.usingDef = true; }
  S.dirty = false; if (S.view === "content") render();
}

/* ---------- navigation ---------- */
const VIEWS = [["overview", "Overview", "overview"], ["visitors", "Visitors", "users"], ["messages", "Messages", "mail"], ["content", "Content", "edit"], ["settings", "Settings", "settings"]];
function nav() {
  const un = S.messages.filter(m => !m.read).length;
  $("#nv").innerHTML = VIEWS.map(v => `<button data-v="${v[0]}" class="${S.view === v[0] ? "on" : ""}">${ic(v[2])}<span>${v[1]}</span>${v[0] === "messages" && un ? `<span class="bd">${un}</span>` : ""}</button>`).join("");
  $$("#nv button").forEach(b => b.onclick = () => { S.view = b.dataset.v; S.msel = null; $("#sb").classList.remove("on"); render(); });
  $("#ttl").textContent = VIEWS.find(v => v[0] === S.view)[1];
  $("#rg").style.display = S.view === "overview" || S.view === "visitors" ? "" : "none";
}
$("#rg").onchange = e => { S.range = e.target.value; S.vp = 1; render(); };

/* ---------- aggregation ---------- */
const sod = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
function bounds() {
  const now = new Date();
  if (S.range === "all") return { from: new Date(0), to: now, pf: null, pt: null };
  const from = S.range === "1" ? sod(now) : new Date(now - (+S.range) * 864e5), span = now - from;
  return { from, to: now, pf: new Date(from - span), pt: from };
}
const within = (a, f, t) => a.filter(x => x._t >= f && x._t < t);
function metrics(V, M) {
  const d = V.filter(v => v.dur > 0);
  return { visits: V.length, uv: new Set(V.map(v => v.vid)).size, countries: new Set(V.filter(v => v.cc || v.country).map(v => v.cc || v.country)).size, avg: d.length ? Math.round(d.reduce((a, v) => a + v.dur, 0) / d.length) : 0, msgs: M.length };
}
const delta = (c, p) => p == null ? "" : p === 0 ? (c ? '<span class="up">New</span>' : "") : (() => { const x = Math.round((c - p) / p * 100); return `<span class="${x >= 0 ? "up" : "dn"}">${x >= 0 ? "▲" : "▼"} ${Math.abs(x)}%</span> vs previous`; })();
function group(arr, key, label) {
  const m = new Map();
  arr.forEach(v => { const k = key(v); if (!k) return; const e = m.get(k) || { k, n: 0, u: new Set(), extra: v }; e.n++; e.u.add(v.vid); m.set(k, e); });
  return [...m.values()].sort((a, b) => b.n - a.n);
}

/* ---------- charts (plain SVG, no libraries) ---------- */
function niceMax(max) { const raw = Math.max(max, 1) / 4, p = Math.pow(10, Math.floor(Math.log10(raw))); return ([1, 2, 2.5, 5, 10].map(m => m * p).find(v => v >= raw) || 10 * p) * 4; }
function lineChart(el, labels, series) {
  const W = 760, H = 260, m = { l: 40, r: 14, t: 14, b: 28 }, n = labels.length, nice = niceMax(Math.max(...series.flatMap(s => s.data), 1));
  const x = i => m.l + (W - m.l - m.r) * (n < 2 ? .5 : i / (n - 1)), y = v => H - m.b - (H - m.t - m.b) * v / nice;
  let g = ""; for (let k = 0; k <= 4; k++) { const v = nice * k / 4; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,.07)"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" fill="#9b97b9" font-size="11">${N(Math.round(v * 10) / 10)}</text>`; }
  const step = Math.max(1, Math.round(n / 6)); labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}" fill="#9b97b9" font-size="11">${esc(l)}</text>`; });
  series.forEach((s, si) => {
    const pts = s.data.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`);
    if (si === 0 && n > 1) g += `<path d="M${pts.join(" L")} L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)}Z" fill="${s.color}" opacity=".13"/>`;
    g += `<path d="M${pts.join(" L")}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  el.innerHTML = `<div class="lg">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join("")}</div><div class="chart"><svg viewBox="0 0 ${W} ${H}">${g}<line id="hl" y1="${m.t}" y2="${H - m.b}" stroke="rgba(255,255,255,.3)" style="display:none"/><g id="hd"></g><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent" id="hr"/></svg><div class="tt" id="tt"></div></div>`;
  const svg = $("svg", el), r = $("#hr", el), hl = $("#hl", el), hd = $("#hd", el), tt = $("#tt", el);
  r.addEventListener("pointermove", e => {
    const b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * W, i = Math.max(0, Math.min(n - 1, Math.round((px - m.l) / (W - m.l - m.r) * (n - 1))));
    hl.style.display = ""; hl.setAttribute("x1", x(i)); hl.setAttribute("x2", x(i));
    hd.innerHTML = series.map(s => `<circle cx="${x(i)}" cy="${y(s.data[i])}" r="4" fill="${s.color}" stroke="#151030" stroke-width="2"/>`).join("");
    tt.innerHTML = `<b>${esc(labels[i])}</b><br>` + series.map(s => `<span style="color:${s.color}">●</span> ${s.name}: <b>${N(s.data[i])}</b>`).join("<br>");
    tt.style.left = (x(i) / W * b.width) + "px"; tt.style.top = (y(Math.max(...series.map(s => s.data[i]))) / H * b.height) + "px"; tt.style.opacity = 1;
  });
  r.addEventListener("pointerleave", () => { hl.style.display = "none"; hd.innerHTML = ""; tt.style.opacity = 0; });
}
function bars(items, empty = "No data yet") {
  if (!items.length) return `<div class="emp">${empty}</div>`;
  const max = Math.max(...items.map(i => i.n));
  return `<div class="bl">${items.map(i => `<div class="r"><div class="n">${i.icon || ""}<span title="${esc(i.label)}">${esc(i.label)}</span></div><div class="v">${N(i.n)}${i.pct != null ? ` · ${i.pct}%` : ""}</div><div class="b"><i style="width:${Math.max(2, i.n / max * 100)}%"></i></div></div>`).join("")}</div>`;
}
const COLS = ["#7c5cff", "#b79cff", "#4ade80", "#fbbf24", "#f87171", "#60a5fa"];
function donut(items) {
  const tot = items.reduce((a, i) => a + i.n, 0); if (!tot) return '<div class="emp">No data yet</div>';
  const C = 2 * Math.PI * 40; let off = 0;
  const segs = items.map((it, i) => { const l = C * it.n / tot, s = `<circle cx="60" cy="60" r="40" fill="none" stroke="${COLS[i % 6]}" stroke-width="16" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`; off += l; return s; }).join("");
  return `<div class="dn2"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="40" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="16"/>${segs}<text x="60" y="65" text-anchor="middle" fill="#ecebf7" font-size="16" font-weight="600">${N(tot)}</text></svg><div class="lgd">${items.map((it, i) => `<div><i style="background:${COLS[i % 6]}"></i>${esc(it.label)}<span>${Math.round(it.n / tot * 100)}%</span></div>`).join("")}</div></div>`;
}
function heat(V) {
  const g = Array.from({ length: 7 }, () => Array(24).fill(0)); V.forEach(v => { g[(v._t.getDay() + 6) % 7][v._t.getHours()]++; });
  const max = Math.max(1, ...g.flat()), D = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  let h = '<div class="hm"><div class="l"></div>' + Array.from({ length: 24 }, (_, i) => `<div class="h">${i % 3 === 0 ? i : ""}</div>`).join("");
  g.forEach((r, d) => { h += `<div class="l">${D[d]}</div>` + r.map((n, hr) => `<div title="${D[d]} ${hr}:00 · ${n} visits" style="background:${n ? `rgba(124,92,255,${.18 + .82 * n / max})` : ""}"></div>`).join(""); });
  return h + "</div>";
}
function buckets(V, from, to) {
  const hourly = S.range === "1", weekly = !hourly && (to - from) / 864e5 > 120, step = hourly ? 36e5 : weekly ? 7 * 864e5 : 864e5;
  let first = from; if (S.range === "all") first = V.length ? V[V.length - 1]._t : new Date(to - 29 * 864e5);
  const start = hourly ? sod(to) : sod(first), arr = []; for (let t = start.getTime(); t <= to.getTime(); t += step) arr.push({ t, v: 0, u: new Set() });
  V.forEach(x => { const i = Math.min(arr.length - 1, Math.max(0, Math.floor((x._t - start) / step))); arr[i].v++; arr[i].u.add(x.vid); });
  return { labels: arr.map(b => hourly ? new Date(b.t).toLocaleTimeString([], { hour: "numeric" }) : new Date(b.t).toLocaleDateString([], { day: "numeric", month: "short" })), v: arr.map(b => b.v), u: arr.map(b => b.u.size) };
}

/* ---------- views ---------- */
function render() { if (!$("#app") || $("#app").classList.contains("hide")) return; nav(); const c = $("#ct"); ({ overview, visitors, messages, content, settings }[S.view])(c); }

function overview(c) {
  if (!S.ready.v) { c.innerHTML = '<div class="emp">Loading analytics...</div>'; return; }
  const B = bounds(), V = within(S.visits, B.from, B.to), M = within(S.messages, B.from, B.to), cur = metrics(V, M);
  const prev = B.pf ? metrics(within(S.visits, B.pf, B.pt), within(S.messages, B.pf, B.pt)) : null, unread = S.messages.filter(m => !m.read).length;
  const conv = cur.uv ? (cur.msgs / cur.uv * 100).toFixed(1) : "0.0";
  const live = S.visits.filter(v => Date.now() - v._t < 30 * 60000), K = (t, v, e, cls = "") => `<div class="cd kp ${cls}"><small>${t}</small><b>${v}</b><em>${e}</em></div>`;
  const ctry = group(V, v => v.country || "Unknown"), ctn = ctry.map(x => ({ label: x.k, n: x.n, icon: flag(x.extra.cc), pct: Math.round(x.n / (V.length || 1) * 100) }));
  const city = group(V.filter(v => v.city), v => v.city + ", " + (v.cc || v.country)).slice(0, 8).map(x => ({ label: x.k, n: x.n, icon: flag(x.extra.cc) }));
  const src = group(V, v => v.refHost === "direct" || !v.refHost ? "Direct / none" : v.utm ? v.refHost + " (" + v.utm + ")" : v.refHost).slice(0, 8).map(x => ({ label: x.k, n: x.n }));
  const dev = group(V, v => v.device || "unknown").map(x => ({ label: x.k[0].toUpperCase() + x.k.slice(1), n: x.n })), br = group(V, v => v.browser || "Other").slice(0, 6).map(x => ({ label: x.k, n: x.n })), os = group(V, v => v.os || "Other").slice(0, 6).map(x => ({ label: x.k, n: x.n }));
  const E = within(S.events, B.from, B.to), ev = group(E, e => e.name), EL = { click_email: "Email clicks", click_phone: "Phone clicks", click_linkedin: "LinkedIn clicks", form_submit_contact: "Contact form sent", form_submit_footer: "Footer form sent", view_skills: "Viewed Skills", view_about: "Viewed About", view_projects: "Viewed Projects", view_contact: "Viewed Contact" };
  const evi = ev.map(x => ({ label: EL[x.k] || x.k, n: x.n }));
  const recent = V.slice(0, 7), rm = S.messages.slice(0, 5), bk = buckets(V, B.from, B.to);
  c.innerHTML = `<div class="gr g6">
  ${K("Page views", N(cur.visits), prev ? delta(cur.visits, prev.visits) : "All time")}${K("Unique visitors", N(cur.uv), prev ? delta(cur.uv, prev.uv) : "All time")}${K("Countries", N(cur.countries), prev ? delta(cur.countries, prev.countries) : "All time")}
  ${K("Avg. time on site", dur(cur.avg), prev ? delta(cur.avg, prev.avg) : "All time")}${K("Messages", N(cur.msgs), unread ? `<span class="up">${unread} unread</span>` : "All read", "rd")}${K("Conversion", conv + "%", "messages per visitor")}</div>
  <div class="gr g2" style="margin-top:16px"><div class="cd"><h3>Traffic<span>${live.length} active in the last 30 min</span></h3><div id="tc"></div></div><div class="cd"><h3>Top countries<span>${ctry.length} total</span></h3>${bars(ctn.slice(0, 8))}</div></div>
  <div class="gr g3" style="margin-top:16px"><div class="cd"><h3>Traffic sources</h3>${bars(src)}</div><div class="cd"><h3>Top cities</h3>${bars(city)}</div><div class="cd"><h3>Engagement</h3>${bars(evi, "No interactions in this period")}</div></div>
  <div class="gr g3" style="margin-top:16px"><div class="cd"><h3>Devices</h3>${donut(dev)}</div><div class="cd"><h3>Browsers</h3>${bars(br)}</div><div class="cd"><h3>Operating systems</h3>${bars(os)}</div></div>
  <div class="gr g21" style="margin-top:16px"><div class="cd"><h3>Busiest times<span>day and hour (your local time)</span></h3>${heat(V)}</div>
  <div class="cd"><h3>Latest visitors<span><a href="#" id="gv">View all</a></span></h3><div class="li">${recent.length ? recent.map(v => `<div data-vid="${v.id}" style="cursor:pointer">${flag(v.cc)}<span><b>${esc(v.city ? v.city + ", " : "")}${esc(v.country || "Unknown")}</b><br><small>${esc(v.device || "")} · ${esc(v.browser || "")} · ${esc(v.refHost || "direct")}</small></span><span class="m">${ago(v._t)}</span></div>`).join("") : '<div class="emp">No visits yet</div>'}</div></div></div>
  <div class="cd" style="margin-top:16px"><h3>Latest messages<span><a href="#" id="gm">Open inbox</a></span></h3><div class="li">${rm.length ? rm.map(m => `<div data-mid="${m.id}" style="cursor:pointer"><span class="tag ${m.read ? "mu" : "new"}">${m.read ? "Read" : "New"}</span><span><b>${esc(m.firstName)} ${esc(m.lastName || "")}</b> <small>${esc(m.email)}</small><br><small>${esc((m.message || "").slice(0, 110))}</small></span><span class="m">${ago(m._t)}</span></div>`).join("") : '<div class="emp">No messages yet</div>'}</div></div>`;
  function K(t, v, e, cls) { return `<div class="cd kp ${cls || ""}"><small>${t}</small><b>${v}</b><em>${e}</em></div>`; }
  lineChart($("#tc"), bk.labels, [{ name: "Page views", color: "#7c5cff", data: bk.v }, { name: "Unique visitors", color: "#4ade80", data: bk.u }]);
  $("#gv").onclick = e => { e.preventDefault(); S.view = "visitors"; render(); }; $("#gm").onclick = e => { e.preventDefault(); S.view = "messages"; render(); };
  $$("[data-vid]", c).forEach(r => r.onclick = () => visitDrawer(r.dataset.vid)); $$("[data-mid]", c).forEach(r => r.onclick = () => { S.view = "messages"; S.msel = r.dataset.mid; render(); });
}

const PS = 20;
function visitors(c) {
  if (!S.ready.v) { c.innerHTML = '<div class="emp">Loading...</div>'; return; }
  const B = bounds(); let V = within(S.visits, B.from, B.to);
  const cs = [...new Map(V.map(v => [v.country || "Unknown", v.cc])).keys()].sort(), q = S.vq.toLowerCase();
  if (S.vc) V = V.filter(v => (v.country || "Unknown") === S.vc); if (S.vd) V = V.filter(v => v.device === S.vd);
  if (q) V = V.filter(v => [v.country, v.city, v.region, v.ip, v.browser, v.os, v.refHost, v.isp].join(" ").toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(V.length / PS)); S.vp = Math.min(S.vp, pages); const rows = V.slice((S.vp - 1) * PS, S.vp * PS);
  c.innerHTML = `<div class="tb"><input type="search" id="vq" placeholder="Search country, city, IP, browser, source..." value="${esc(S.vq)}"><select id="vc"><option value="">All countries</option>${cs.map(x => `<option ${S.vc === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select><select id="vd"><option value="">All devices</option>${["desktop", "mobile", "tablet"].map(x => `<option value="${x}" ${S.vd === x ? "selected" : ""}>${x[0].toUpperCase() + x.slice(1)}</option>`).join("")}</select><span style="margin-left:auto;color:var(--mu)">${N(V.length)} visits</span><button class="btn" id="vx">${ic("dl")}Export CSV</button></div>
  <div class="tw"><table><thead><tr><th>Time</th><th>Location</th><th>IP address</th><th>Device</th><th>Browser / OS</th><th>Source</th><th>Time on site</th><th>Scroll</th></tr></thead><tbody>${rows.length ? rows.map(v => `<tr data-id="${v.id}"><td>${fdt(v._t)}</td><td><div class="c">${flag(v.cc)}${esc(v.city ? v.city + ", " : "")}${esc(v.country || "Unknown")}</div></td><td>${esc(v.ip || "-")}</td><td>${esc(v.device || "-")}</td><td>${esc(v.browser || "-")} / ${esc(v.os || "-")}</td><td>${esc(v.refHost || "direct")}</td><td>${dur(v.dur)}</td><td>${v.scroll ? v.scroll + "%" : "-"}</td></tr>`).join("") : '<tr><td colspan="8"><div class="emp">No visits match your filters</div></td></tr>'}</tbody></table></div>
  <div class="pg"><span>Page ${S.vp} of ${pages}</span><button class="btn sm" id="pp" ${S.vp <= 1 ? "disabled" : ""}>Previous</button><button class="btn sm" id="pn" ${S.vp >= pages ? "disabled" : ""}>Next</button></div>`;
  $("#vq").oninput = e => { S.vq = e.target.value; S.vp = 1; const p = e.target.selectionStart; render(); const i = $("#vq"); i.focus(); i.setSelectionRange(p, p); };
  $("#vc").onchange = e => { S.vc = e.target.value; S.vp = 1; render(); }; $("#vd").onchange = e => { S.vd = e.target.value; S.vp = 1; render(); };
  $("#pp").onclick = () => { S.vp--; render(); }; $("#pn").onclick = () => { S.vp++; render(); };
  $$("tbody tr[data-id]", c).forEach(r => r.onclick = () => visitDrawer(r.dataset.id));
  $("#vx").onclick = () => csv("visitors", ["Time", "Country", "Region", "City", "IP", "ISP", "Device", "Browser", "OS", "Screen", "Language", "Timezone", "Source", "Seconds on site", "Scroll %", "Visitor ID"], V.map(v => [v._t.toISOString(), v.country, v.region, v.city, v.ip, v.isp, v.device, v.browser, v.os, v.screen, v.lang, v.tz, v.refHost, v.dur, v.scroll, v.vid]));
}
function visitDrawer(id) {
  const v = S.visits.find(x => x.id === id); if (!v) return;
  const same = [...S.visits.filter(x => x.sid === v.sid), ...S.events.filter(x => x.sid === v.sid)].sort((a, b) => a._t - b._t), prior = S.visits.filter(x => x.vid === v.vid).length;
  const EL = { click_email: "Clicked email", click_phone: "Clicked phone", click_linkedin: "Clicked LinkedIn", form_submit_contact: "Sent the contact form", form_submit_footer: "Sent the footer form", view_skills: "Viewed Skills", view_about: "Viewed About", view_projects: "Viewed Projects", view_contact: "Viewed Contact" };
  const kv = [["Visited", fdt(v._t)], ["Country", `<span class="c" style="display:inline-flex;gap:8px;align-items:center">${flag(v.cc)}${esc(v.country || "Unknown")}</span>`], ["Region / City", esc([v.region, v.city].filter(Boolean).join(" / ") || "-")], ["IP address", esc(v.ip || "-")], ["Network (ISP)", esc(v.isp || "-")], ["Coordinates", v.lat || v.lon ? `${v.lat}, ${v.lon} · <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${v.lat},${v.lon}">Open map</a>` : "-"], ["Time zone", esc(v.tz || "-")], ["Device", esc(v.device || "-")], ["Browser / OS", esc((v.browser || "-") + " / " + (v.os || "-"))], ["Screen", esc(v.screen || "-")], ["Language", esc(v.lang || "-")], ["Came from", esc(v.ref || "Direct visit")], ["Campaign", esc(v.utm || "-")], ["Time on site", dur(v.dur)], ["Scrolled", v.scroll ? v.scroll + "%" : "-"], ["Visits by this visitor", N(prior)], ["Visitor ID", `<small>${esc(v.vid)}</small>`]];
  openDrawer("Visit details", `<dl class="kv">${kv.map(k => `<dt>${k[0]}</dt><dd>${k[1]}</dd>`).join("")}</dl><h4 style="margin-top:26px;font-size:13px">Session activity</h4><div class="tl">${same.map(x => `<div>${x.type === "event" ? esc(EL[x.name] || x.name) : "Opened the portfolio"}<small>${x._t.toLocaleTimeString()}</small></div>`).join("")}</div>`);
}

function messages(c) {
  if (!S.ready.m) { c.innerHTML = '<div class="emp">Loading messages...</div>'; return; }
  let L = S.messages; const q = S.mq.toLowerCase();
  if (S.mf === "unread") L = L.filter(m => !m.read); else if (S.mf === "starred") L = L.filter(m => m.starred); else if (S.mf === "replied") L = L.filter(m => m.status === "replied"); else if (S.mf === "archived") L = L.filter(m => m.status === "archived"); else L = L.filter(m => m.status !== "archived");
  if (q) L = L.filter(m => [m.firstName, m.lastName, m.email, m.company, m.industry, m.message].join(" ").toLowerCase().includes(q));
  if (!S.msel || !S.messages.find(m => m.id === S.msel)) S.msel = L[0] ? L[0].id : null;
  const sel = S.messages.find(m => m.id === S.msel);
  c.innerHTML = `<div class="tb"><input type="search" id="mq" placeholder="Search messages..." value="${esc(S.mq)}"><select id="mf">${[["all", "Inbox"], ["unread", "Unread"], ["starred", "Starred"], ["replied", "Replied"], ["archived", "Archived"]].map(o => `<option value="${o[0]}" ${S.mf === o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select><span style="margin-left:auto;color:var(--mu)">${N(L.length)} messages</span><button class="btn" id="mx">${ic("dl")}Export CSV</button></div>
  <div class="ms"><div class="ml">${L.length ? L.map(m => `<div class="mi ${m.read ? "" : "u"} ${m.id === S.msel ? "on" : ""}" data-id="${m.id}"><i class="d"></i><b>${esc(m.firstName)} ${esc(m.lastName || "")} ${m.starred ? '<span style="color:var(--wn)">★</span>' : ""}</b><time>${ago(m._t)}</time><p>${esc((m.message || "").replace(/\s+/g, " "))}</p></div>`).join("") : '<div class="emp">No messages here</div>'}</div>
  <div class="md">${sel ? `<h3>${esc(sel.firstName)} ${esc(sel.lastName || "")}</h3><div class="sub">${esc(sel.email)} · ${fdt(sel._t)}</div>
  <div class="ac"><a class="btn p" href="mailto:${esc(sel.email)}?subject=${encodeURIComponent("Re: your message")}" id="rp">${ic("reply")}Reply</a><button class="btn" id="cp">${ic("copy")}Copy email</button><button class="btn" id="tr">${sel.read ? "Mark as unread" : "Mark as read"}</button><button class="btn" id="st">${ic("star", sel.starred)}${sel.starred ? "Unstar" : "Star"}</button><select id="ss" style="width:auto"><option value="new" ${!sel.status || sel.status === "new" ? "selected" : ""}>Status: New</option><option value="replied" ${sel.status === "replied" ? "selected" : ""}>Status: Replied</option><option value="archived" ${sel.status === "archived" ? "selected" : ""}>Status: Archived</option></select><button class="btn d" id="dl">${ic("trash")}Delete</button></div>
  <div class="body">${esc(sel.message)}</div><dl class="kv"><dt>Email</dt><dd>${esc(sel.email)}</dd><dt>Company</dt><dd>${esc(sel.company || "-")}</dd><dt>Industry</dt><dd>${esc(sel.industry || "-")}</dd><dt>Sent from</dt><dd>${esc([sel.city, sel.country].filter(Boolean).join(", ") || "-")}</dd><dt>Form</dt><dd>${sel.source === "footer" ? "Footer quick contact" : "Contact form"}</dd></dl>` : '<div class="emp">Select a message to read it</div>'}</div></div>`;
  $("#mq").oninput = e => { S.mq = e.target.value; const p = e.target.selectionStart; render(); const i = $("#mq"); i.focus(); i.setSelectionRange(p, p); }; $("#mf").onchange = e => { S.mf = e.target.value; S.msel = null; render(); };
  $$(".mi", c).forEach(r => r.onclick = () => { S.msel = r.dataset.id; const m = S.messages.find(x => x.id === r.dataset.id); if (m && !m.read) upd(m.id, { read: true }); render(); });
  $("#mx").onclick = () => csv("messages", ["Received", "First name", "Last name", "Email", "Company", "Industry", "Message", "Country", "City", "Status", "Read", "Starred"], S.messages.map(m => [m._t.toISOString(), m.firstName, m.lastName, m.email, m.company, m.industry, m.message, m.country, m.city, m.status || "new", m.read, m.starred]));
  if (sel) {
    if (!sel.read && S.view === "messages") upd(sel.id, { read: true });
    $("#cp").onclick = async () => { try { await navigator.clipboard.writeText(sel.email); toast("Email copied"); } catch (e) { toast("Could not copy", true); } };
    $("#tr").onclick = () => upd(sel.id, { read: !sel.read }); $("#st").onclick = () => upd(sel.id, { starred: !sel.starred }); $("#ss").onchange = e => upd(sel.id, { status: e.target.value });
    $("#rp").onclick = () => { if (sel.status !== "replied") upd(sel.id, { status: "replied" }); };
    $("#dl").onclick = async () => { if (await confirmBox("Delete this message?", "This permanently removes it from the database. This cannot be undone.", "Delete", true)) { try { await deleteDoc(doc(db, "messages", sel.id)); S.msel = null; toast("Message deleted"); } catch (e) { toast("Delete failed: " + (e.code || e.message), true); } } };
  }
}
async function upd(id, data) { try { await updateDoc(doc(db, "messages", id), data); } catch (e) { toast("Update failed: " + (e.code || e.message), true); } }
function csv(name, head, rows) {
  const q = v => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const blob = new Blob(["\ufeff" + [head, ...rows].map(r => r.map(q).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `priya-${name}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- content manager ---------- */
const VIS = [["dash", "Dashboard"], ["line", "Line chart"], ["sheet", "Spreadsheet"], ["sql", "SQL query"]];
function content(c) {
  if (!S.content) { c.innerHTML = '<div class="emp">Loading content...</div>'; return; }
  const t = S.cTab, L = S.content[t] || [];
  const row = (it, i) => {
    const title = t === "projects" ? it.title : t === "certs" ? it.title : it.title, sub = t === "projects" ? (it.tags || []).join(", ") : t === "certs" ? (it.year + " · " + it.issuer) : (it.text || "").slice(0, 90);
    return `<div class="ci"><div><b>${esc(title)}</b><small>${esc(sub)}</small></div><div class="x"><button class="btn sm" data-a="up" data-i="${i}" ${i === 0 ? "disabled" : ""} title="Move up">${ic("up")}</button><button class="btn sm" data-a="dn" data-i="${i}" ${i === L.length - 1 ? "disabled" : ""} title="Move down">${ic("down")}</button><button class="btn sm" data-a="ed" data-i="${i}">${ic("edit")}Edit</button><button class="btn sm d" data-a="rm" data-i="${i}" title="Delete">${ic("trash")}</button></div></div>`;
  };
  c.innerHTML = `${S.dirty ? `<div class="pub"><span>You have unpublished changes. The live website only updates after you publish.</span><button class="btn" id="dc2">Discard</button><button class="btn p" id="pb">Publish to website</button></div>` : S.usingDef ? `<div class="pub" style="background:rgba(124,92,255,.1);border-color:rgba(124,92,255,.35)"><span>The website currently shows its built-in content. Edit anything below and publish to override it.</span></div>` : ""}
  <div class="tabs">${[["projects", "Projects"], ["certs", "Certifications"], ["skills", "Skills & Services"]].map(x => `<button data-t="${x[0]}" class="${t === x[0] ? "on" : ""}">${x[1]} (${(S.content[x[0]] || []).length})</button>`).join("")}</div>
  <div class="tb"><button class="btn p" id="ad">${ic("plus")}Add ${t === "projects" ? "project" : t === "certs" ? "certification" : "skill card"}</button><span style="color:var(--mu)">Use the arrows to change the order on the website.</span></div>
  ${L.length ? L.map(row).join("") : '<div class="emp">Nothing here yet. Add your first item.</div>'}`;
  $$(".tabs button", c).forEach(b => b.onclick = () => { S.cTab = b.dataset.t; render(); }); $("#ad").onclick = () => editItem(-1);
  $$("[data-a]", c).forEach(b => b.onclick = async () => {
    const i = +b.dataset.i, a = b.dataset.a;
    if (a === "ed") return editItem(i);
    if (a === "rm") { if (!(await confirmBox("Delete this item?", "It is removed from your draft. Publish to update the website.", "Delete", true))) return; L.splice(i, 1); }
    if (a === "up") [L[i - 1], L[i]] = [L[i], L[i - 1]]; if (a === "dn") [L[i + 1], L[i]] = [L[i], L[i + 1]];
    S.dirty = true; render();
  });
  if (S.dirty) { $("#pb").onclick = publish; $("#dc2").onclick = async () => { if (await confirmBox("Discard changes?", "Your unpublished edits will be lost.", "Discard", true)) loadContent(); }; }
}
async function publish() {
  const b = $("#pb"); b.disabled = true; b.textContent = "Publishing...";
  try { await setDoc(doc(db, "content", "site"), { projects: S.content.projects, certs: S.content.certs, skills: S.content.skills, updatedAt: serverTimestamp() }); S.dirty = false; S.usingDef = false; toast("Published. The website now shows your changes."); }
  catch (e) { toast("Publish failed: " + (e.code || e.message), true); }
  render();
}
function editItem(i) {
  const t = S.cTab, L = S.content[t], it = i >= 0 ? JSON.parse(JSON.stringify(L[i])) : t === "projects" ? { title: "", description: "", tags: [], visual: "dash", steps: [{ title: "", text: "" }], outcome: "", skills: [] } : t === "certs" ? { year: "", title: "", issuer: "" } : { title: "", text: "" };
  const inp = (id, label, val, extra = "") => `<div class="fg"><label for="${id}">${label}</label><input id="${id}" value="${esc(val)}" ${extra}></div>`;
  let h = "";
  if (t === "projects") h = inp("f_title", "Project title *", it.title, "maxlength=120") + `<div class="fg"><label for="f_desc">Short description *</label><textarea id="f_desc" maxlength="600">${esc(it.description)}</textarea></div>` + inp("f_tags", "Tags (comma separated)", (it.tags || []).join(", ")) +
    `<div class="fg"><label for="f_vis">Visual shown next to the project</label><select id="f_vis">${VIS.map(v => `<option value="${v[0]}" ${it.visual === v[0] ? "selected" : ""}>${v[1]}</option>`).join("")}</select><div class="hint">An animated illustration that matches the type of project.</div></div>` +
    `<div class="fg"><label>What I did (steps)</label><div id="steps">${(it.steps || []).map(s => stepRow(s)).join("")}</div><button class="btn sm" id="as" type="button">${ic("plus")}Add step</button></div>` +
    `<div class="fg"><label for="f_out">Outcome</label><textarea id="f_out" maxlength="500">${esc(it.outcome)}</textarea></div>` + inp("f_sk", "Skills applied (comma separated)", (it.skills || []).join(", "));
  else if (t === "certs") h = `<div class="fr">${inp("f_year", "Year / date *", it.year, "maxlength=30")}${inp("f_issuer", "Issued by *", it.issuer, "maxlength=120")}</div>` + inp("f_title", "Certification title *", it.title, "maxlength=140");
  else h = inp("f_title", "Title *", it.title, "maxlength=80") + `<div class="fg"><label for="f_text">Description *</label><textarea id="f_text" maxlength="300">${esc(it.text)}</textarea></div>`;
  openDrawer((i >= 0 ? "Edit " : "Add ") + (t === "projects" ? "project" : t === "certs" ? "certification" : "skill card"), `<form id="ef" novalidate>${h}</form>`, `<button class="btn" id="ec" type="button">Cancel</button><button class="btn p" id="es" type="button">${i >= 0 ? "Save changes" : "Add to list"}</button>`);
  const addStep = () => { $("#steps").insertAdjacentHTML("beforeend", stepRow({ title: "", text: "" })); };
  if (t === "projects") { $("#as").onclick = addStep; $("#steps").onclick = e => { const b = e.target.closest(".rs"); if (b) b.parentElement.remove(); }; }
  $("#ec").onclick = closeDrawer;
  $("#es").onclick = () => {
    const g = id => $("#" + id).value.trim(), csvl = v => v.split(",").map(x => x.trim()).filter(Boolean);
    let o, bad = "";
    if (t === "projects") { o = { title: g("f_title"), description: g("f_desc"), tags: csvl(g("f_tags")), visual: g("f_vis"), steps: $$("#steps .srow").map(r => ({ title: $$("input", r)[0].value.trim(), text: $$("input", r)[1].value.trim() })).filter(s => s.title || s.text), outcome: g("f_out"), skills: csvl(g("f_sk")) }; if (!o.title || !o.description) bad = "Title and description are required."; }
    else if (t === "certs") { o = { year: g("f_year"), title: g("f_title"), issuer: g("f_issuer") }; if (!o.year || !o.title || !o.issuer) bad = "Year, title and issuer are required."; }
    else { o = { title: g("f_title"), text: g("f_text") }; if (!o.title || !o.text) bad = "Title and description are required."; }
    if (bad) return toast(bad, true);
    if (i >= 0) L[i] = o; else L.push(o); S.dirty = true; closeDrawer(); render(); toast("Saved to draft. Click Publish to update the website.");
  };
}
const stepRow = s => `<div class="srow"><input placeholder="Step title" value="${esc(s.title)}" maxlength="80"><input placeholder="What you did" value="${esc(s.text)}" maxlength="240"><button type="button" class="btn sm d rs" title="Remove step">${ic("x")}</button></div>`;

/* ---------- settings ---------- */
function settings(c) {
  const tr = localStorage.getItem("pj_admin_opt") !== "0";
  c.innerHTML = `<div class="gr g21"><div class="cd"><div class="sec"><h4>Account</h4><p>Signed in as <b style="color:var(--tx)">${esc(ADMIN_USERNAME)}</b>. Sessions end when you close the browser tab, or after 30 minutes without activity.</p></div>
  <div class="sec"><h4>Change password</h4><p>Use at least 12 characters. You will be asked for your current password.</p><form id="pf"><div class="fg"><label for="p0">Current password</label><input id="p0" type="password" autocomplete="current-password"></div><div class="fg"><label for="p1">New password</label><input id="p1" type="password" autocomplete="new-password"></div><div class="fg"><label for="p2">Confirm new password</label><input id="p2" type="password" autocomplete="new-password"></div><button class="btn p" id="pc" type="submit">Update password</button></form></div></div>
  <div class="cd"><div class="sec"><h4>Analytics</h4><p>Your own visits are excluded from the statistics on this browser, so numbers reflect real visitors.</p><label style="display:flex;gap:10px;align-items:center;color:var(--tx);font-size:13px"><input type="checkbox" id="ex" style="width:auto" ${tr ? "checked" : ""}>Exclude my visits on this browser</label></div>
  <div class="sec"><h4>Export data</h4><p>Download a full backup of your visits and messages.</p><button class="btn" id="ej">${ic("dl")}Download JSON backup</button></div>
  <div class="sec"><h4>Clean up old visit logs</h4><p>Permanently delete visit records older than the number of days you choose. Messages are never touched.</p><div class="tb" style="margin:0"><select id="pd" style="width:auto"><option value="90">Older than 90 days</option><option value="180">Older than 180 days</option><option value="365">Older than 1 year</option></select><button class="btn d" id="pg2">${ic("trash")}Delete old logs</button></div></div>
  <div class="sec"><h4>Website content</h4><p>Remove all edits and show the built-in content on the website again.</p><button class="btn d" id="rc">Reset website content</button></div></div></div>`;
  $("#ex").onchange = e => { localStorage.setItem("pj_admin_opt", e.target.checked ? "1" : "0"); if (e.target.checked) localStorage.setItem("pj_admin", "1"); else localStorage.removeItem("pj_admin"); toast("Saved"); };
  $("#pf").onsubmit = async e => {
    e.preventDefault(); const a = $("#p0").value, b = $("#p1").value, d = $("#p2").value;
    if (b.length < 12) return toast("New password must be at least 12 characters.", true); if (b !== d) return toast("Passwords do not match.", true); if (b === a) return toast("Choose a different password.", true);
    const btn = $("#pc"); btn.disabled = true;
    try { await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(ADMIN_EMAIL, a)); await updatePassword(auth.currentUser, b); e.target.reset(); toast("Password updated."); }
    catch (er) { toast(er.code === "auth/invalid-credential" || er.code === "auth/wrong-password" ? "Current password is incorrect." : "Could not update password: " + (er.code || er.message), true); }
    btn.disabled = false;
  };
  $("#ej").onclick = () => { const j = JSON.stringify({ exportedAt: new Date().toISOString(), messages: S.messages.map(({ _t, ...m }) => ({ ...m, createdAt: _t.toISOString() })), visits: S.visits.map(({ _t, ...v }) => ({ ...v, ts: _t.toISOString() })), events: S.events.map(({ _t, ...v }) => ({ ...v, ts: _t.toISOString() })) }, null, 2), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([j], { type: "application/json" })); a.download = "priya-backup-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); };
  $("#pg2").onclick = async () => {
    const days = +$("#pd").value; if (!(await confirmBox("Delete old visit logs?", `All visit records older than ${days} days will be permanently deleted.`, "Delete", true))) return;
    const cut = Timestamp.fromDate(new Date(Date.now() - days * 864e5)); let n = 0;
    try { for (;;) { const s = await getDocs(query(collection(db, "visits"), where("ts", "<", cut), limit(400))); if (s.empty) break; const b = writeBatch(db); s.forEach(d => b.delete(d.ref)); await b.commit(); n += s.size; } toast(`Deleted ${N(n)} old records.`); } catch (e) { toast("Cleanup failed: " + (e.code || e.message), true); }
  };
  $("#rc").onclick = async () => { if (!(await confirmBox("Reset website content?", "The website will go back to its built-in projects, skills and certifications.", "Reset", true))) return; try { await deleteDoc(doc(db, "content", "site")); await loadContent(); toast("Website content reset."); } catch (e) { toast("Reset failed: " + (e.code || e.message), true); } };
}
setInterval(() => { if (!$("#app").classList.contains("hide") && S.view === "overview" && S.ready.v) { const l = S.visits.filter(v => Date.now() - v._t < 30 * 60000).length; $("#lv").textContent = l ? `${l} active now` : "Live"; } }, 20000);
