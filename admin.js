import { useEffect, useState, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/AuthContext';
import { sendPremiumEmail } from '../lib/premiumEmail';
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  collectionGroup,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

/** Same key as lib/chatStorage.js – Firestore path safe email */
function emailKey(email) {
  if (!email || typeof email !== 'string') return null;
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function safeStr(v, fallback = '—') {
  if (v == null || v === '') return fallback;
  return String(v);
}

function formatDate(ts) {
  if (!ts) return '—';
  try {
    const d =
      typeof ts?.toDate === 'function'
        ? ts.toDate()
        : typeof ts === 'number'
          ? new Date(ts)
          : new Date(ts);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString();
  } catch {
    return '—';
  }
}

/** Date of a user's account / last activity (used by the calendar) */
function userDate(u) {
  const ts = u.created_at || u.createdAt || u.last_login_at || u.lastLoginAt;
  if (!ts) return null;
  try {
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

/** "IN" -> "India" */
function countryName(code) {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code;
  } catch {
    return code;
  }
}

/** "IN" -> flag emoji (shows as letters on Windows, that is fine) */
function flagEmoji(code) {
  if (!code || code.length !== 2) return '';
  return String.fromCodePoint(...code.toUpperCase().split('').map((c) => 127397 + c.charCodeAt(0)));
}

function deviceLabel(d) {
  if (d === 'mobile') return 'Mobile';
  if (d === 'pc') return 'PC';
  return '—';
}

/** City + country text, no emoji */
function locationLabel(u) {
  const city = String(u.last_city || '').trim();
  const code = String(u.last_country || '').toUpperCase();
  const country = /^[A-Z]{2}$/.test(code) ? countryName(code) : '';
  if (city && country) return `${city}, ${country}`;
  if (city) return city;
  if (country) return country;
  return '—';
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function AdminPage() {
  const router = useRouter();
  const { user, profile, loading, isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [tab, setTab] = useState('dashboard');
  const [stats, setStats] = useState({
    revenue: 0,
    active: 0,
    totalUsers: 0,
    chats: 0,
    blocked: 0,
  });
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null); // 1-31 of the month shown in the calendar
  const [calMonth, setCalMonth] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() };
  });
  const [selectedChat, setSelectedChat] = useState(null); // chat opened in the detail popup
  const [chatDraft, setChatDraft] = useState(null); // admin edit mode for the open chat
  const [activityUserId, setActivityUserId] = useState(null); // user opened in "User Activity"
  const [activityLog, setActivityLog] = useState([]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    // Wait for profile so isAdmin is accurate
    if (profile && !isAdmin) {
      router.replace('/');
    }
  }, [user, profile, isAdmin, loading, router]);

  const loadData = useCallback(async () => {
    if (!user || !isAdmin || !db) return;
    setLoadError('');
    let list = [];
    let allChats = [];
    const warnings = [];

    // Users – independent try so one failure does not kill the whole dashboard
    try {
      const snap = await getDocs(collection(db, 'users'));
      list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setUsers(list);
    } catch (err) {
      console.warn('admin users load', err);
      const msg = err?.code === 'permission-denied' || /permission|insufficient/i.test(err?.message || '')
        ? 'Users: Firestore rules block read on "users". Allow admin read in Firebase Console → Firestore → Rules.'
        : (err?.message || 'Failed to load users');
      warnings.push(msg);
      setUsers([]);
    }

    // Conversations: load per-user (no collectionGroup / no parent list needed)
    // Paths used by chatStorage: conversations_by_email/{emailKey}/items and users/{uid}/conversations
    const seen = new Set();
    let chatErrors = 0;

    async function pullCol(colRef, meta) {
      if (!colRef) return;
      try {
        let snap;
        try {
          snap = await getDocs(query(colRef, orderBy('updatedAt', 'desc'), limit(40)));
        } catch {
          snap = await getDocs(query(colRef, limit(40)));
        }
        snap.docs.forEach((d) => {
          const key = d.ref.path;
          if (seen.has(key)) return;
          seen.add(key);
          allChats.push({
            id: d.id,
            path: key,
            ...d.data(),
            ...meta,
          });
        });
      } catch (e) {
        chatErrors += 1;
        console.warn('chat col failed', meta, e?.message || e);
      }
    }

    // From each known user
    for (const u of list) {
      const key = emailKey(u.email);
      if (key) {
        await pullCol(collection(db, 'conversations_by_email', key, 'items'), {
          emailKey: key,
          userEmail: u.email || '',
        });
      }
      if (u.id) {
        await pullCol(collection(db, 'users', u.id, 'conversations'), {
          uid: u.id,
          userEmail: u.email || '',
        });
      }
    }

    // Also try collectionGroup as optional boost (works only if rules allow)
    if (allChats.length === 0) {
      try {
        const cg = await getDocs(
          query(collectionGroup(db, 'items'), limit(100))
        );
        cg.docs.forEach((d) => {
          const key = d.ref.path;
          if (seen.has(key)) return;
          // only conversation-like paths
          if (!key.includes('conversations_by_email') && !key.includes('/conversations/')) return;
          seen.add(key);
          allChats.push({ id: d.id, path: key, ...d.data() });
        });
      } catch (e) {
        console.warn('collectionGroup optional failed', e?.message || e);
      }
    }

    // Sort newest first
    allChats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    setConversations(allChats);

    if (list.length > 0 && allChats.length === 0 && chatErrors > 0) {
      warnings.push(
        'Chats: Firestore rules blocked conversation reads. Allow admin read on conversations_by_email/{email}/items and users/{uid}/conversations (see CHANGES_README).'
      );
    }

    const blocked = list.filter((u) => u.is_blocked || u.isBlocked).length;
    const premium = list.filter((u) => u.is_premium || u.isPremium).length;
    setStats({
      active: Math.max(0, list.length - blocked),
      totalUsers: list.length,
      blocked,
      chats: allChats.length,
      revenue: premium * 9.99,
    });

    if (warnings.length) setLoadError(warnings.join(' '));
  }, [user, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // LIVE: form submissions from main page show up in real time
  useEffect(() => {
    if (!user || !isAdmin || !db) return undefined;
    const qRef = query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(100));
    const unsub = onSnapshot(
      qRef,
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {}
    );
    return () => unsub();
  }, [user, isAdmin]);

  // LIVE: new signups / profile changes show up instantly + chats re-sync every 12s (no manual refresh)
  useEffect(() => {
    if (!user || !isAdmin || !db) return undefined;
    const unsub = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setUsers(list);
        const blocked = list.filter((u) => u.is_blocked || u.isBlocked).length;
        const premium = list.filter((u) => u.is_premium || u.isPremium).length;
        setStats((st) => ({
          ...st,
          totalUsers: list.length,
          blocked,
          active: Math.max(0, list.length - blocked),
          revenue: premium * 9.99,
        }));
      },
      () => {}
    );
    const t = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) loadData();
    }, 30000);
    return () => {
      unsub();
      clearInterval(t);
    };
  }, [user, isAdmin, loadData]);

  // Live activity timeline of the user opened in "User Activity"
  useEffect(() => {
    setActivityLog([]);
    if (!activityUserId || !db) return undefined;
    const unsub = onSnapshot(
      query(collection(db, 'users', activityUserId, 'activity'), orderBy('at', 'desc'), limit(200)),
      (snap) => setActivityLog(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {}
    );
    return () => unsub();
  }, [activityUserId]);

  useEffect(() => {
    setChatDraft(null);
  }, [selectedChat]);

  // Close the chat popup with Escape
  useEffect(() => {
    if (!selectedChat) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelectedChat(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedChat]);

  async function toggleMessageRead(msgId, currentRead) {
    if (!db || busy) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'messages', msgId), { read: !currentRead });
    } catch (e) {
      console.error(e);
      alert('Failed to update message status. Check Firestore rules.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteMessage(msgId) {
    if (!db || busy) return;
    if (!window.confirm('Delete this message permanently?')) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'messages', msgId));
    } catch (e) {
      console.error(e);
      alert('Delete failed. Check Firestore rules.');
    } finally {
      setBusy(false);
    }
  }

  async function adminDeleteChat(c) {
    if (!db || busy || !c?.path) return;
    if (!window.confirm(`Delete this chat permanently?\n\n${c.title || c.request || c.id}`)) return;
    setBusy(true);
    try {
      // The same chat can exist in both the email-based and uid-based collection – delete every copy.
      const copies = conversations.filter(
        (x) => x.path === c.path || (x.id === c.id && (x.userEmail || '') === (c.userEmail || ''))
      );
      const paths = Array.from(new Set([c.path, ...copies.map((x) => x.path)]));
      for (const pth of paths) await deleteDoc(doc(db, pth));
      setConversations((prev) => prev.filter((x) => !paths.includes(x.path)));
      setSelectedChat(null);
    } catch (e) {
      console.error(e);
      alert('Delete failed. Check Firestore rules (admin must be allowed to delete chats).');
    } finally {
      setBusy(false);
    }
  }

  async function adminSaveChat(c, draft) {
    if (!db || busy || !c?.path || !draft) return;
    setBusy(true);
    try {
      const msgs = draft.msgs
        .map((m) => ({ sender: m.sender === 'user' ? 'user' : 'ai', text: String(m.text || '') }))
        .filter((m) => m.text.trim());
      const firstUser = msgs.find((m) => m.sender === 'user');
      const lastAi = [...msgs].reverse().find((m) => m.sender === 'ai');
      const payload = {
        title: draft.title || '',
        messages: msgs,
        request: firstUser ? firstUser.text : '',
        response: lastAi ? lastAi.text : '',
        updatedAt: Date.now(),
      };
      await updateDoc(doc(db, c.path), payload);
      const updated = { ...c, ...payload };
      setConversations((prev) => prev.map((x) => (x.path === c.path ? updated : x)));
      setSelectedChat(updated);
      setChatDraft(null);
    } catch (e) {
      console.error(e);
      alert('Save failed. Check Firestore rules (admin must be allowed to write chats).');
    } finally {
      setBusy(false);
    }
  }

  async function toggleBlock(uid, current) {
    if (!db || busy) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', uid), { is_blocked: !current });
      setUsers((prev) =>
        prev.map((u) => (u.id === uid ? { ...u, is_blocked: !current } : u))
      );
      setStats((s) => ({
        ...s,
        blocked: s.blocked + (current ? -1 : 1),
        active: s.active + (current ? 1 : -1),
      }));
    } catch (e) {
      console.error(e);
      alert('Update failed. Check Firestore rules.');
    } finally {
      setBusy(false);
    }
  }

  async function togglePremium(uid, current) {
    if (!db || busy) return;
    setBusy(true);
    try {
      await updateDoc(
        doc(db, 'users', uid),
        current
          ? { is_premium: false }
          : { is_premium: true, premium_granted_at: serverTimestamp(), premium_source: 'admin' }
      );
      // Granting Premium -> tell the user (fire-and-forget)
      if (!current) sendPremiumEmail(user, uid);
      setUsers((prev) =>
        prev.map((u) => (u.id === uid ? { ...u, is_premium: !current } : u))
      );
      setStats((s) => ({
        ...s,
        revenue: (s.revenue / 9.99 + (current ? -1 : 1)) * 9.99,
      }));
    } catch (e) {
      console.error(e);
      alert('Update failed. Check Firestore rules.');
    } finally {
      setBusy(false);
    }
  }

  async function resetUsage(uid) {
    if (!db || busy) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', uid), {
        usage_count: 0,
        last_reset: serverTimestamp(),
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === uid ? { ...u, usage_count: 0 } : u))
      );
      alert('Daily usage reset to 0.');
    } catch (e) {
      console.error(e);
      alert('Reset failed. Check Firestore rules.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser(uid, email) {
    if (!db || busy) return;
    const ok = window.confirm(
      `Permanently delete this user?\n\n${email || uid}\n\nThis cannot be undone.`
    );
    if (!ok) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'users', uid));
      setUsers((prev) => prev.filter((u) => u.id !== uid));
      setStats((s) => ({
        ...s,
        totalUsers: Math.max(0, (s.totalUsers || 1) - 1),
        active: Math.max(0, (s.active || 1) - 1),
      }));
    } catch (e) {
      console.error(e);
      alert('Delete failed. Check Firestore rules (admin must be allowed to delete users/{uid}).');
    } finally {
      setBusy(false);
    }
  }

  async function setUserRole(uid, role) {
    if (!db || busy) return;
    if (role !== 'admin' && role !== 'user') return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', uid), { role });
      setUsers((prev) =>
        prev.map((u) => (u.id === uid ? { ...u, role } : u))
      );
    } catch (e) {
      console.error(e);
      alert('Role update failed. Check Firestore rules.');
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user || !profile || !isAdmin) {
    return (
      <div
        style={{
          background: '#000',
          color: '#fff',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        Loading admin...
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'users', label: 'User' },
    { id: 'messages', label: 'Messages' },
    { id: 'chats', label: 'Chats' },
    { id: 'payments', label: 'Payments' },
    { id: 'logs', label: 'User profile logs' },
  ];

  const cardBase = {
    flex: 1,
    minWidth: 140,
    background: '#141414',
    borderRadius: 50,
    padding: '32px 24px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  };

  // Country graph data (from users.last_country, saved by lib/geoDevice.js)
  const countryCounts = {};
  let countryUnknown = 0;
  users.forEach((u) => {
    const c = String(u.last_country || '').toUpperCase();
    if (/^[A-Z]{2}$/.test(c)) countryCounts[c] = (countryCounts[c] || 0) + 1;
    else countryUnknown += 1;
  });
  const countryList = Object.entries(countryCounts).sort((a, b) => b[1] - a[1]);
  const topCountries = countryList.slice(0, 6);
  const maxCountry = topCountries.length ? topCountries[0][1] : 1;

  return (
    <>
      <Head>
        <title>PromptAI – Admin</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <div className={`admin-root ${sidebarHidden ? "no-sidebar" : ""}`}>
        {sidebarHidden && (
          <button
            type="button"
            className="sidebar-open-btn"
            onClick={() => setSidebarHidden(false)}
            title="Open sidebar"
          >
            <img src="/assets/ailogo.png" alt="Open" />
          </button>
        )}
        {/* Sidebar */}
        <aside className={`admin-sidebar ${sidebarHidden ? 'hide' : ''}`}>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setSidebarHidden(true)}
            title="Close sidebar"
            aria-label="Close sidebar"
          >
            ×
          </button>
          <img
            src="/assets/ailogo.png"
            alt="Logo"
            className="sidebar-logo"
            onClick={() => setSidebarHidden((h) => !h)}
            style={{ cursor: 'pointer' }}
          />
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-link ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            className={`sidebar-link ${tab === 'activity' ? 'active' : ''}`}
            style={{ marginTop: 'auto' }}
            onClick={() => {
              setTab('activity');
              setActivityUserId(null);
            }}
          >
            User Activity
          </button>
        </aside>

        {/* Main */}
        <main className="admin-main">
          <h1 className="page-title">
            {tab === 'dashboard' && 'Dashboard'}
            {tab === 'users' && 'Users'}
            {tab === 'messages' && 'Messages'}
            {tab === 'chats' && 'Chats'}
            {tab === 'payments' && 'Payments'}
            {tab === 'logs' && 'User Profile Logs'}
            {tab === 'activity' && (activityUserId ? 'User Details' : 'User Activity')}
          </h1>

          {loadError && (
            <div className="error-banner">{loadError}</div>
          )}

          {tab === 'dashboard' && (
            <>
              <div className="stats-row">
                <div style={{ ...cardBase, backgroundImage: "url('/assets/bg.png')", backgroundSize: 'cover' }}>
                  <span className="stat-label">Active User</span>
                  <span className="stat-value">{stats.active}</span>
                  <span className="stat-sub">live from Firebase</span>
                </div>
                <div style={cardBase}>
                  <span className="stat-label">Total Chats</span>
                  <span className="stat-value">{stats.chats}</span>
                  <span className="stat-sub">conversations loaded</span>
                </div>
                <div style={cardBase}>
                  <span className="stat-label">Total User</span>
                  <span className="stat-value">{stats.totalUsers}</span>
                  <span className="stat-sub">registered accounts</span>
                </div>
                <div style={cardBase}>
                  <span className="stat-label">Blocked Users</span>
                  <span className="stat-value">{stats.blocked}</span>
                  <span className="stat-sub">currently blocked</span>
                </div>
              </div>

              <div className="bottom-row">
                <div className="revenue-card">
                  <span className="section-title">Visitors by Country</span>
                  <div className="revenue-amount">
                    {countryList.length} {countryList.length === 1 ? 'country' : 'countries'}
                  </div>
                  <p className="muted">
                    Based on where users last opened PromptAI from
                    {countryUnknown > 0 ? ` · ${countryUnknown} not tracked yet` : ''}
                  </p>
                  {topCountries.length === 0 ? (
                    <p className="muted" style={{ marginTop: 28 }}>
                      No country data yet. It fills in as users open the site.
                    </p>
                  ) : (
                    <>
                      <div className="bar-chart">
                        {topCountries.map(([code, count]) => (
                          <div key={code} className="bar-col" title={countryName(code) + ': ' + count}>
                            <span className="bar-count">{count}</span>
                            <div className="bar" style={{ height: Math.max(40, (count / maxCountry) * 120) }} />
                          </div>
                        ))}
                      </div>
                      <div className="country-labels">
                        {topCountries.map(([code]) => (
                          <span key={code} title={countryName(code)}>
                            {code}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {(() => {
                  const now = new Date();
                  const curY = now.getFullYear();
                  const curM = now.getMonth();
                  const year = calMonth.y;
                  const month = calMonth.m;
                  const isCurrent = year === curY && month === curM;
                  const daysInMonth = new Date(year, month + 1, 0).getDate();
                  const firstDow = new Date(year, month, 1).getDay();
                  const today = isCurrent ? now.getDate() : -1;

                  let minYear = curY - 1;
                  users.forEach((u) => {
                    const d = userDate(u);
                    if (d && d.getFullYear() < minYear) minYear = d.getFullYear();
                  });
                  const years = [];
                  for (let y = curY; y >= minYear; y--) years.push(y);

                  const counts = {};
                  users.forEach((u) => {
                    const d = userDate(u);
                    if (!d || d.getFullYear() !== year || d.getMonth() !== month) return;
                    counts[d.getDate()] = (counts[d.getDate()] || 0) + 1;
                  });
                  const dayUsers =
                    selectedDay != null
                      ? users.filter((u) => {
                          const d = userDate(u);
                          return d && d.getFullYear() === year && d.getMonth() === month && d.getDate() === selectedDay;
                        })
                      : [];

                  const goPrev = () => {
                    setSelectedDay(null);
                    setCalMonth((c) => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }));
                  };
                  const goNext = () => {
                    if (isCurrent) return;
                    setSelectedDay(null);
                    setCalMonth((c) => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }));
                  };
                  const pickMonth = (m) => {
                    setSelectedDay(null);
                    setCalMonth((c) => ({ y: c.y, m }));
                  };
                  const pickYear = (y) => {
                    setSelectedDay(null);
                    setCalMonth((c) => ({ y, m: y === curY && c.m > curM ? curM : c.m }));
                  };

                  const cells = [];
                  for (let i = 0; i < firstDow; i++) {
                    cells.push(<span key={'e' + i} className="cal-cell empty" />);
                  }
                  for (let d = 1; d <= daysInMonth; d++) {
                    const c = counts[d] || 0;
                    const active = selectedDay === d;
                    cells.push(
                      <button
                        type="button"
                        key={d}
                        className={`cal-cell ${d === today ? 'today' : ''} ${active ? 'selected' : ''}`}
                        onClick={() => setSelectedDay(active ? null : d)}
                        title={c ? c + ' user(s)' : 'No users'}
                      >
                        <span className="cal-num">{d}</span>
                        {c > 0 && <span className="cal-count">{c}</span>}
                      </button>
                    );
                  }

                  return (
                    <div className="calendar-card">
                      <div className="cal-nav">
                        <button type="button" className="cal-arrow" onClick={goPrev} aria-label="Previous month">
                          &#8249;
                        </button>
                        <div className="cal-title-wrap">
                          <select className="cal-select" value={month} onChange={(e) => pickMonth(Number(e.target.value))} aria-label="Month">
                            {MONTH_NAMES.map((n, i) => (
                              <option key={n} value={i} disabled={year === curY && i > curM}>
                                {n}
                              </option>
                            ))}
                          </select>
                          <select className="cal-select" value={year} onChange={(e) => pickYear(Number(e.target.value))} aria-label="Year">
                            {years.map((y) => (
                              <option key={y} value={y}>
                                {y}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button type="button" className="cal-arrow" onClick={goNext} disabled={isCurrent} aria-label="Next month">
                          &#8250;
                        </button>
                      </div>
                      {!isCurrent && (
                        <button
                          type="button"
                          className="cal-today"
                          onClick={() => {
                            setSelectedDay(null);
                            setCalMonth({ y: curY, m: curM });
                          }}
                        >
                          Back to this month
                        </button>
                      )}
                      <div className="cal-days">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                          <span key={d} className="cal-head">{d}</span>
                        ))}
                        {cells}
                      </div>
                      {selectedDay != null && (
                        <div className="cal-day-detail">
                          <strong>
                            {selectedDay} {MONTH_NAMES[month]} {year}
                          </strong>
                          <span> — {dayUsers.length} user(s)</span>
                          <ul className="cal-user-list">
                            {dayUsers.map((u) => (
                              <li key={u.id}>
                                {safeStr(
                                  [u.first_name || u.firstName, u.last_name || u.lastName].filter(Boolean).join(' ') || u.email,
                                  u.email || u.id
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </>
          )}

          {tab === 'messages' && (
            <div className="table-wrap">
              <p className="scroll-hint">Swipe to see more →</p>
              <table>
                <thead>
                  <tr>
                    <th>First Name</th>
                    <th>Last Name</th>
                    <th>Email</th>
                    <th>Industry</th>
                    <th>Company / Organization</th>
                    <th>Message</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {messages.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="empty">No submissions yet</td>
                    </tr>
                  ) : (
                    messages.map((m) => (
                      <tr key={m.id}>
                        <td>{safeStr(m.firstName || m.first_name)}</td>
                        <td>{safeStr(m.lastName || m.last_name)}</td>
                        <td>{safeStr(m.email)}</td>
                        <td>{safeStr(m.industry)}</td>
                        <td>{safeStr(m.company || m.organization)}</td>
                        <td>{safeStr(m.message)}</td>
                        <td>{formatDate(m.createdAt || m.ts)}</td>
                        <td>
                          <span className={`badge ${m.read ? 'muted' : 'ok'}`}>
                            {m.read ? 'Read' : 'New'}
                          </span>
                        </td>
                        <td className="actions">
                          <button
                            type="button"
                            disabled={busy}
                            className="btn btn-premium"
                            onClick={() => toggleMessageRead(m.id, !!m.read)}
                          >
                            {m.read ? 'Mark Unread' : 'Mark Read'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            className="btn btn-delete"
                            onClick={() => deleteMessage(m.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'users' && (
            <div className="table-wrap">
              <p className="scroll-hint">Swipe to see more →</p>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Premium</th>
                    <th>Status</th>
                    <th>Usage</th>
                    <th>Device</th>
                    <th>Location</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="empty">No users found</td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const blocked = !!(u.is_blocked || u.isBlocked);
                      const premium = !!(u.is_premium || u.isPremium);
                      const name =
                        [u.first_name || u.firstName, u.last_name || u.lastName]
                          .filter(Boolean)
                          .join(' ') || '—';
                      return (
                        <tr key={u.id}>
                          <td>{u.id.slice(0, 8)}</td>
                          <td>{name}</td>
                          <td>{safeStr(u.email)}</td>
                          <td>
                            <span className={`badge ${premium ? 'ok' : 'muted'}`}>
                              {premium ? 'PREMIUM' : 'Free'}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${blocked ? 'danger' : 'ok'}`}>
                              {blocked ? 'Blocked' : 'Active'}
                            </span>
                          </td>
                          <td>{u.usage_count ?? u.usageCount ?? 0}</td>
                          <td>{deviceLabel(u.last_device)}</td>
                          <td>{locationLabel(u)}</td>
                          <td className="actions">
                            <button
                              type="button"
                              disabled={busy}
                              className="btn btn-premium"
                              onClick={() => togglePremium(u.id, premium)}
                            >
                              {premium ? 'Remove Premium' : 'Make Premium'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              className="btn btn-block"
                              onClick={() => toggleBlock(u.id, blocked)}
                            >
                              {blocked ? 'Unblock' : 'Block'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              className="btn btn-delete"
                              onClick={() => deleteUser(u.id, u.email)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'chats' && (
            <div className="table-wrap">
              <p className="scroll-hint">Swipe to see more →</p>
              <p className="muted" style={{ margin: '4px 12px 10px' }}>Click any chat to see the full request and response.</p>
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Title / Request</th>
                    <th>Updated</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {conversations.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="empty">No chats found</td>
                    </tr>
                  ) : (
                    conversations.map((c) => (
                      <tr key={c.path || c.id} onClick={() => setSelectedChat(c)} style={{ cursor: 'pointer' }}>
                        <td>{safeStr(c.userEmail || c.email || c.uid)}</td>
                        <td>{safeStr(c.title || c.request || c.id)}</td>
                        <td>{formatDate(c.updatedAt)}</td>
                        <td className="actions" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={busy}
                            className="btn btn-delete"
                            onClick={() => adminDeleteChat(c)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'payments' && (
            <div className="table-wrap">
              <p className="scroll-hint">Swipe to see more →</p>
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Plan</th>
                    <th>Status</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {users.filter((u) => u.is_premium || u.isPremium).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="empty">No premium users yet</td>
                    </tr>
                  ) : (
                    users
                      .filter((u) => u.is_premium || u.isPremium)
                      .map((u) => (
                        <tr key={u.id}>
                          <td>{safeStr([u.first_name, u.last_name].filter(Boolean).join(' '))}</td>
                          <td>{safeStr(u.email)}</td>
                          <td>Premium</td>
                          <td><span className="badge ok">Active</span></td>
                          <td>{formatDate(u.premium_granted_at || u.updatedAt)}</td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'logs' && (
            <div className="table-wrap">
              <p className="scroll-hint">Swipe to see more →</p>
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Device</th>
                    <th>Location</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty">No profile logs</td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id}>
                        <td>{safeStr([u.first_name || u.firstName, u.last_name || u.lastName].filter(Boolean).join(' '))}</td>
                        <td>{safeStr(u.email)}</td>
                        <td>{safeStr(u.role, 'user')}</td>
                        <td>{deviceLabel(u.last_device)}</td>
                        <td>{locationLabel(u)}</td>
                        <td>{formatDate(u.created_at || u.createdAt)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'activity' && (
            <div className="table-wrap">
              {!activityUserId ? (
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>{safeStr([u.first_name || u.firstName, u.last_name || u.lastName].filter(Boolean).join(' '))}</td>
                        <td>{safeStr(u.email)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-premium"
                            onClick={() => setActivityUserId(u.id)}
                          >
                            View Activity
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ padding: 16 }}>
                  <button
                    type="button"
                    className="btn btn-block"
                    style={{ marginBottom: 12 }}
                    onClick={() => setActivityUserId(null)}
                  >
                    ← Back to Users
                  </button>
                  {activityLog.length === 0 ? (
                    <p className="muted">No activity recorded for this user.</p>
                  ) : (
                    activityLog.map((item) => (
                      <div key={item.id} style={{ padding: '8px 0', borderBottom: '1px solid #222' }}>
                        <strong>{safeStr(item.type || item.action || 'event')}</strong>{' '}
                        <span className="muted">· {formatDate(item.at || item.createdAt)}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {selectedChat && (
            <div
              className="modal-backdrop"
              onClick={() => setSelectedChat(null)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.75)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 999,
                padding: 16,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: '#141414',
                  color: '#fff',
                  borderRadius: 20,
                  padding: 24,
                  maxWidth: 680,
                  width: '100%',
                  maxHeight: '85vh',
                  overflowY: 'auto',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <h3 style={{ margin: 0 }}>{safeStr(selectedChat.title || selectedChat.request || selectedChat.id)}</h3>
                  <button type="button" className="btn btn-delete" onClick={() => setSelectedChat(null)}>
                    Close
                  </button>
                </div>

                {!chatDraft ? (
                  <>
                    <p className="muted" style={{ marginTop: 8 }}>
                      User: {safeStr(selectedChat.userEmail || selectedChat.uid)} · {formatDate(selectedChat.updatedAt)}
                    </p>
                    {Array.isArray(selectedChat.messages) && selectedChat.messages.length > 0 ? (
                      selectedChat.messages.map((m, idx) => (
                        <div key={idx} style={{ marginTop: 12, padding: 12, background: '#1e1e1e', borderRadius: 12 }}>
                          <strong>{m.sender === 'user' ? 'User' : 'AI'}:</strong>
                          <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{m.text}</p>
                        </div>
                      ))
                    ) : (
                      <>
                        <p><strong>Request:</strong> {safeStr(selectedChat.request)}</p>
                        <p><strong>Response:</strong> {safeStr(selectedChat.response)}</p>
                      </>
                    )}
                    <div className="actions" style={{ marginTop: 16 }}>
                      <button
                        type="button"
                        className="btn btn-premium"
                        onClick={() =>
                          setChatDraft({
                            title: selectedChat.title || '',
                            msgs: Array.isArray(selectedChat.messages)
                              ? selectedChat.messages.map((m) => ({ ...m }))
                              : [
                                  ...(selectedChat.request ? [{ sender: 'user', text: selectedChat.request }] : []),
                                  ...(selectedChat.response ? [{ sender: 'ai', text: selectedChat.response }] : []),
                                ],
                          })
                        }
                      >
                        Edit Chat
                      </button>
                      <button
                        type="button"
                        className="btn btn-delete"
                        onClick={() => adminDeleteChat(selectedChat)}
                      >
                        Delete Chat
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ marginTop: 12 }}>
                    <input
                      type="text"
                      value={chatDraft.title}
                      onChange={(e) => setChatDraft((d) => ({ ...d, title: e.target.value }))}
                      placeholder="Chat title"
                      style={{ width: '100%', padding: 8, marginBottom: 10, background: '#0b0b0b', color: '#fff', border: '1px solid #333', borderRadius: 8 }}
                    />
                    {chatDraft.msgs.map((m, idx) => (
                      <div key={idx} style={{ marginBottom: 10 }}>
                        <label style={{ display: 'block', fontSize: 12, opacity: 0.75 }}>{m.sender}</label>
                        <textarea
                          rows={3}
                          value={m.text}
                          onChange={(e) =>
                            setChatDraft((d) => ({
                              ...d,
                              msgs: d.msgs.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item)),
                            }))
                          }
                          style={{ width: '100%', padding: 8, background: '#0b0b0b', color: '#fff', border: '1px solid #333', borderRadius: 8 }}
                        />
                      </div>
                    ))}
                    <div className="actions">
                      <button
                        type="button"
                        disabled={busy}
                        className="btn btn-premium"
                        onClick={() => adminSaveChat(selectedChat, chatDraft)}
                      >
                        Save Changes
                      </button>
                      <button
                        type="button"
                        className="btn btn-block"
                        onClick={() => setChatDraft(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}
