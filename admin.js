import { app, db } from "./firebase-init.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { collection, doc, getDoc, setDoc, getDocs, updateDoc, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const auth = getAuth(app);
const loginView = document.getElementById("loginView");
const dashView = document.getElementById("dashView");
const loginForm = document.getElementById("loginForm");
const loginMsg = document.getElementById("loginMsg");
const contentJson = document.getElementById("contentJson");
const contentMsg = document.getElementById("contentMsg");
const messagesList = document.getElementById("messagesList");
const visitsList = document.getElementById("visitsList");

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginMsg.textContent = "Signing in...";
  try {
    await signInWithEmailAndPassword(auth, email.value.trim(), password.value);
    loginMsg.textContent = "";
  } catch (err) {
    loginMsg.textContent = err.message || "Login failed";
  }
});

document.getElementById("logoutBtn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (user) {
    try { localStorage.setItem("pj_admin", "1"); } catch (e) {}
    loginView.classList.add("hide");
    dashView.classList.remove("hide");
    await loadDashboard();
  } else {
    try { localStorage.removeItem("pj_admin"); } catch (e) {}
    dashView.classList.add("hide");
    loginView.classList.remove("hide");
  }
});

async function loadDashboard() {
  const cSnap = await getDoc(doc(db, "content", "site"));
  contentJson.value = JSON.stringify(cSnap.exists() ? cSnap.data() : {}, null, 2);

  const mSnap = await getDocs(query(collection(db, "messages"), orderBy("createdAt", "desc"), limit(30)));
  messagesList.innerHTML = mSnap.empty
    ? `<p class="muted">No messages yet.</p>`
    : mSnap.docs.map(d => {
        const m = d.data();
        return `<div class="card">
          <strong>${escapeHtml(m.firstName || "")} ${escapeHtml(m.lastName || "")}</strong>
          <span class="muted">(${escapeHtml(m.email || "")} • ${escapeHtml(m.source || "")})</span>
          <p>${escapeHtml(m.message || "")}</p>
          <button type="button" data-mid="${d.id}" data-read="${!m.read}">${m.read ? "Mark Unread" : "Mark Read"}</button>
        </div>`;
      }).join("");

  const vSnap = await getDocs(query(collection(db, "visits"), orderBy("ts", "desc"), limit(30)));
  visitsList.innerHTML = vSnap.empty
    ? `<p class="muted">No visits yet.</p>`
    : vSnap.docs.map(d => {
        const v = d.data();
        return `<div class="card muted">
          <strong>${escapeHtml(v.type || "visit")}</strong>
          ${v.name ? `• event: <strong>${escapeHtml(v.name)}</strong>` : ""}
          • path: ${escapeHtml(v.path || "/")}
          • ${escapeHtml(v.country || "Unknown")} (${escapeHtml(v.device || "")}, ${escapeHtml(v.browser || "")})
          • dur: ${v.dur || 0}s, scroll: ${v.scroll || 0}%
        </div>`;
      }).join("");
}

document.getElementById("saveContentBtn").addEventListener("click", async () => {
  contentMsg.textContent = "Saving...";
  try {
    const parsed = JSON.parse(contentJson.value || "{}");
    await setDoc(doc(db, "content", "site"), parsed, { merge: true });
    contentMsg.textContent = "Saved!";
  } catch (err) {
    contentMsg.textContent = "Invalid JSON or error: " + (err.message || err);
  }
});

messagesList.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-mid]");
  if (!btn) return;
  await updateDoc(doc(db, "messages", btn.dataset.mid), { read: btn.dataset.read === "true" });
  await loadDashboard();
});

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
