import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  orderBy,
  query,
  serverTimestamp,
  onSnapshot,
  increment
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
const firebaseConfig = {
  apiKey: "AIzaSyBiWZSz674nfh3cu12dDPv47YVHI5o5fjg",
  authDomain: "st82-f333b.firebaseapp.com",
  projectId: "st82-f333b",
  storageBucket: "st82-f333b.firebasestorage.app",
  messagingSenderId: "136813956513",
  appId: "1:136813956513:web:fd5ea81e019274f0d08fe0"
};

const IMGBB_API_KEY = "0f011b149aaca94b0280a6fb49e6f501";

const PROFILE = {
  name: "Sỹ Trần",
  handle: "ST82 · @sykoi82",
  tagline: "Kể chuyện chưa từng kể. Một góc nhỏ để ghi lại những điều đời thường.",
  avatar: "./media/avatar.jpg",
  initials: "ST",
  bioParagraphs: [
    "Học Viên của Học Viện Quân Y, ngành bác sĩ đa khoa","Hiện tại tôi đang sống và học tập tại Hà Đông - Hà Nội. Từng là học sinh của THPT Lương Sơn,  bắt đầu học tại Học Viện Quân Y năm 2024",
    "Bạn có thể để lại một vài lời nhắn đến tôi qua phần lưu bút hoặc các phương thức khác như Zalo/email."
  ],
  interests: [
    { title: "Chụp ảnh", desc: "thỉnh thoảng chụp vài tấm ảnh phong cảnh giải ngán." },
    { title: "Du lịch", desc: "quan điểm của tôi là đi để thấy thế giới rộng lớn, còn bản thân mình nhỏ bé thế nào." },
    { title: "Khoa học – Kĩ thuật", desc: "tò mò và thích phá hoại." }
  ],
  facebook: "https://www.facebook.com/share/1a3GjaQYey/",
  email: "hiept6736@gmail.com",
  zaloQr: "./media/zalo-qr.png",
  bank: {
    name: "Vietcombank",
    account: "1031324778",
    qrUrl: "https://img.vietqr.io/image/VCB-1031324778-compact.jpg?addInfo=Moi%20Sy%20Uong%20Cafe"
  }
};

// ── FIREBASE INIT ──────────────────────────────────────────────
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const postsCol = collection(db, "posts");
const guestbookCol = collection(db, "guestbook");

// ── STATE ──────────────────────────────────────────────────────
let posts = [];
let postsLoaded = false;
let loadError = null;
let currentUser = null;

let view = "home"; // home | saved | post | guestbook | about | write | edit | login
let activeId = null;
let editId = null;
let editorTab = "write"; // write | preview

let searchQuery = "";
let activeTag = "";
let sortBy = "newest"; // newest | likes | oldest

let draft = loadDraft();
let autoSaveTimer = null;

// Comments per active post
let activeComments = [];
let commentsLoaded = false;
let commentsRuleBlocked = false;
let unsubComments = null;

// Guestbook entries
let guestbookEntries = [];
let guestbookLoaded = false;
let guestbookRuleBlocked = false;
let unsubGuestbook = null;

// Local visitor preferences
let likedPosts = loadJsonSet("st82_liked_posts");
let savedPosts = loadJsonSet("st82_saved_posts");
let viewedSession = new Set();

// Lightbox state
let lbxUrls = [];
let lbxIdx = 0;

// Active modal
let activeModal = null; // null | "zalo" | "donate"

// ── STORAGE HELPERS ────────────────────────────────────────────
function loadJsonSet(key) {
  try {
    const raw = localStorage.getItem(key);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}
function saveJsonSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {}
}
function loadDraft() {
  try {
    const raw = localStorage.getItem("blog_draft");
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        title: parsed.title || "",
        content: parsed.content || "",
        tags: parsed.tags || "",
        images: Array.isArray(parsed.images) ? parsed.images : [],
        pinned: Boolean(parsed.pinned),
        hidden: Boolean(parsed.hidden)
      };
    }
  } catch {}
  return { title: "", content: "", tags: "", images: [], pinned: false, hidden: false };
}
function getSavedVisitorName() {
  try { return localStorage.getItem("st82_visitor_name") || ""; } catch { return ""; }
}
function saveVisitorName(name) {
  try { localStorage.setItem("st82_visitor_name", name); } catch {}
}

// ── ICONS (Minimalist crisp SVGs) ──────────────────────────────
const ICO = {
  home: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6.5h-5V21H4a1 1 0 01-1-1v-9.5z"/></svg>`,
  bookmark: `<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/></svg>`,
  bookmarkFill: `<svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/></svg>`,
  book: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 10h8M8 14h5M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6z"/></svg>`,
  user: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path stroke-linecap="round" d="M5 20a7 7 0 0114 0"/></svg>`,
  heart: `<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>`,
  heartFill: `<svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`,
  comment: `<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>`,
  eye: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>`,
  eyeOff: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/></svg>`,
  share: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>`,
  sun: `<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path stroke-linecap="round" d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`,
  moon: `<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/></svg>`,
  search: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="M20 20l-3.5-3.5"/></svg>`,
  back: `<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>`,
  edit: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>`,
  trash: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>`,
  img: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>`,
  grid: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
  coffee: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8zM6 1v3M10 1v3M14 1v3"/></svg>`,
  qr: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14h1v1h-1zM14 20h3v1h-3zM19 19h2v2h-2z"/></svg>`,
  copy: `<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>`,
  pin: `<svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16 3l5 5-7 7-2 5-3-3-4 4-1-1 4-4-3-3 5-2 7-7z"/></svg>`
};

// ── UTILITY HELPERS ────────────────────────────────────────────
function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtDate(ts, withTime = false) {
  if (!ts) return "Vừa xong";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d.getTime())) return "";
  const dateStr = d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
  if (!withTime) return dateStr;
  const timeStr = d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  return `${dateStr} · ${timeStr}`;
}

function tagList(s) {
  return String(s || "")
    .split(",")
    .map(t => t.trim())
    .filter(Boolean);
}

function stripMarkers(text) {
  return String(text || "")
    .replace(/@@(?:IMG|GRID):[^@]+@@/g, " ")
    .replace(/[#>*_`]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text) {
  const clean = stripMarkers(text);
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function readingTime(text) {
  const words = wordCount(text);
  const mins = Math.max(1, Math.round(words / 210));
  return `${mins} phút đọc`;
}

function getVisiblePosts() {
  return currentUser ? posts : posts.filter(p => !p.hidden);
}

function getAllTags() {
  const counts = new Map();
  for (const p of getVisiblePosts()) {
    for (const t of tagList(p.tags)) {
      counts.set(t, (counts.get(t) || 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function getPostTimestamp(p) {
  if (!p?.createdAt) return 0;
  return p.createdAt.toDate ? p.createdAt.toDate().getTime() : new Date(p.createdAt).getTime();
}

function getFilteredPosts() {
  const visible = getVisiblePosts();
  let list = view === "saved"
    ? visible.filter(p => savedPosts.has(p.id))
    : [...visible];

  if (activeTag) {
    list = list.filter(p => tagList(p.tags).includes(activeTag));
  }
  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    list = list.filter(p =>
      (p.title || "").toLowerCase().includes(q) ||
      (p.content || "").toLowerCase().includes(q) ||
      (p.tags || "").toLowerCase().includes(q)
    );
  }

  list.sort((a, b) => {
    if (view === "home") {
      const pa = a.pinned ? 1 : 0;
      const pb = b.pinned ? 1 : 0;
      if (pa !== pb) return pb - pa;
    }
    if (sortBy === "likes") return (b.likes || 0) - (a.likes || 0) || getPostTimestamp(b) - getPostTimestamp(a);
    if (sortBy === "oldest") return getPostTimestamp(a) - getPostTimestamp(b);
    return getPostTimestamp(b) - getPostTimestamp(a);
  });
  return list;
}

function isDark() {
  return document.documentElement.classList.contains("dark");
}
function toggleTheme() {
  const nextDark = !isDark();
  document.documentElement.classList.toggle("dark", nextDark);
  try { localStorage.setItem("theme", nextDark ? "dark" : "light"); } catch {}
  render();
}

function toast(msg, type = "default") {
  const wrap = document.getElementById("toast-container");
  if (!wrap) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "all .2s ease";
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

async function copyText(text, okMsg = "Đã sao chép") {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg, "success");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    toast(okMsg, "success");
  }
}

function getPostUrl(id) {
  const url = new URL(window.location.href);
  url.search = `?post=${encodeURIComponent(id)}`;
  url.hash = "";
  return url.toString();
}

// ── ROUTING ────────────────────────────────────────────────────
function parseInitialRoute() {
  const params = new URLSearchParams(window.location.search);
  const postId = params.get("post");
  const hash = (window.location.hash || "").replace(/^#/, "");
  if (postId) {
    view = "post";
    activeId = postId;
  } else if (["guestbook", "about", "saved", "login"].includes(hash)) {
    view = hash;
  } else {
    view = "home";
  }
}

function setView(nextView, id = null, replace = false) {
  view = nextView;
  if (id !== undefined && id !== null) activeId = id;
  else if (nextView !== "post") activeId = null;

  const url = new URL(window.location.href);
  if (view === "post" && activeId) {
    url.search = `?post=${encodeURIComponent(activeId)}`;
    url.hash = "";
  } else if (["guestbook", "about", "saved", "login"].includes(view)) {
    url.search = "";
    url.hash = view;
  } else {
    url.search = "";
    url.hash = "";
  }

  const state = { view, id: activeId };
  if (replace) history.replaceState(state, "", url.toString());
  else history.pushState(state, "", url.toString());

  if (view === "post" && activeId) {
    subscribeComments(activeId);
    trackView(activeId);
  } else {
    unsubscribeComments();
  }

  if (view === "guestbook") {
    subscribeGuestbook();
  }

  updateProgressBar(0);
  window.scrollTo({ top: 0, behavior: "instant" });
  render();
}

window.addEventListener("popstate", () => {
  parseInitialRoute();
  if (view === "post" && activeId) subscribeComments(activeId);
  else unsubscribeComments();
  if (view === "guestbook") subscribeGuestbook();
  render();
});

// ── READING PROGRESS BAR ───────────────────────────────────────
function updateProgressBar(pct) {
  const bar = document.getElementById("read-progress");
  if (bar) bar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
}
window.addEventListener("scroll", () => {
  if (view !== "post") return updateProgressBar(0);
  const el = document.documentElement;
  const max = el.scrollHeight - el.clientHeight;
  if (max <= 0) return updateProgressBar(0);
  updateProgressBar((el.scrollTop / max) * 100);
}, { passive: true });

// ── AUTH & FIRESTORE SUBSCRIPTIONS ─────────────────────────────
onAuthStateChanged(auth, user => {
  currentUser = user;
  if (view === "login" && user) {
    setView("home");
    return;
  }
  render();
});

onSnapshot(
  query(postsCol, orderBy("createdAt", "desc")),
  snap => {
    posts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    postsLoaded = true;
    loadError = null;
    if (view === "post" && activeId) subscribeComments(activeId);
    render();
  },
  err => {
    postsLoaded = true;
    loadError = err?.code || "error";
    render();
  }
);

function unsubscribeComments() {
  if (unsubComments) {
    unsubComments();
    unsubComments = null;
  }
}

function subscribeComments(postId) {
  unsubscribeComments();
  activeComments = [];
  commentsLoaded = false;
  commentsRuleBlocked = false;
  const cCol = collection(db, "posts", postId, "comments");
  unsubComments = onSnapshot(
    query(cCol, orderBy("createdAt", "desc")),
    snap => {
      activeComments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      commentsLoaded = true;
      commentsRuleBlocked = false;
      updateCommentsContainer();
    },
    err => {
      commentsLoaded = true;
      if (err?.code === "permission-denied") commentsRuleBlocked = true;
      updateCommentsContainer();
    }
  );
}

function subscribeGuestbook() {
  if (unsubGuestbook) return;
  guestbookLoaded = false;
  guestbookRuleBlocked = false;
  unsubGuestbook = onSnapshot(
    query(guestbookCol, orderBy("createdAt", "desc")),
    snap => {
      guestbookEntries = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      guestbookLoaded = true;
      guestbookRuleBlocked = false;
      if (view === "guestbook") updateGuestbookContainer();
    },
    err => {
      guestbookLoaded = true;
      if (err?.code === "permission-denied") guestbookRuleBlocked = true;
      if (view === "guestbook") updateGuestbookContainer();
    }
  );
}

// ── INTERACTIONS: LIKE, BOOKMARK, VIEW, COMMENT, GUESTBOOK ─────
async function toggleLike(postId, e) {
  if (e) e.stopPropagation();
  const already = likedPosts.has(postId);
  const delta = already ? -1 : 1;

  // Optimistic local UI update
  if (already) likedPosts.delete(postId);
  else likedPosts.add(postId);
  saveJsonSet("st82_liked_posts", likedPosts);

  const p = posts.find(x => x.id === postId);
  if (p) p.likes = Math.max(0, (p.likes || 0) + delta);

  if (view === "post") render();
  else updateFeedResults();

  try {
    await updateDoc(doc(db, "posts", postId), { likes: increment(delta) });
  } catch (err) {
    // Keep local like state gracefully if rules block unauthenticated update
    if (err?.code === "permission-denied") {
      toast("Đã lưu tim trên thiết bị (cần mở quyền Firestore để đồng bộ).", "default");
    }
  }
}

function toggleSave(postId, e) {
  if (e) e.stopPropagation();
  if (savedPosts.has(postId)) {
    savedPosts.delete(postId);
    toast("Đã bỏ lưu bài viết");
  } else {
    savedPosts.add(postId);
    toast("Đã lưu bài để đọc sau", "success");
  }
  saveJsonSet("st82_saved_posts", savedPosts);
  if (view === "post") render();
  else render();
}

async function trackView(postId) {
  if (viewedSession.has(postId)) return;
  viewedSession.add(postId);
  try {
    await updateDoc(doc(db, "posts", postId), { views: increment(1) });
  } catch {
    // Silently ignore if Firestore rules disallow public view updates
  }
}

async function submitComment(postId) {
  const nameEl = document.getElementById("cm-name");
  const textEl = document.getElementById("cm-text");
  const btn = document.getElementById("cm-submit");
  const name = (nameEl?.value || "").trim() || (currentUser ? PROFILE.name : "Ẩn danh");
  const content = (textEl?.value || "").trim();
  if (!content) {
    toast("Bạn chưa nhập nội dung bình luận.", "error");
    textEl?.focus();
    return;
  }
  saveVisitorName(name);
  if (btn) { btn.disabled = true; btn.textContent = "Đang gửi…"; }
  try {
    await addDoc(collection(db, "posts", postId, "comments"), {
      name: name.slice(0, 50),
      content: content.slice(0, 1200),
      isAuthor: Boolean(currentUser),
      createdAt: serverTimestamp()
    });
    if (textEl) textEl.value = "";
    toast("Cảm ơn bạn đã bình luận!", "success");
  } catch (err) {
    if (err?.code === "permission-denied") {
      commentsRuleBlocked = true;
      updateCommentsContainer();
      toast("Firestore Rules chưa cho phép gửi bình luận công khai.", "error");
    } else {
      toast("Không gửi được bình luận: " + err.message, "error");
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Gửi bình luận"; }
  }
}

async function deleteComment(postId, commentId) {
  if (!confirm("Xoá bình luận này?")) return;
  try {
    await deleteDoc(doc(db, "posts", postId, "comments", commentId));
    toast("Đã xoá bình luận");
  } catch (err) {
    toast("Lỗi xoá: " + err.message, "error");
  }
}

async function submitGuestbook() {
  const nameEl = document.getElementById("gb-name");
  const textEl = document.getElementById("gb-text");
  const btn = document.getElementById("gb-submit");
  const name = (nameEl?.value || "").trim() || (currentUser ? PROFILE.name : "Khách ghé thăm");
  const message = (textEl?.value || "").trim();
  if (!message) {
    toast("Bạn chưa viết lời nhắn nào.", "error");
    textEl?.focus();
    return;
  }
  saveVisitorName(name);
  if (btn) { btn.disabled = true; btn.textContent = "Đang gửi…"; }
  try {
    await addDoc(guestbookCol, {
      name: name.slice(0, 50),
      message: message.slice(0, 600),
      isAuthor: Boolean(currentUser),
      createdAt: serverTimestamp()
    });
    if (textEl) textEl.value = "";
    toast("Đã ghi vào sổ lưu bút!", "success");
  } catch (err) {
    if (err?.code === "permission-denied") {
      guestbookRuleBlocked = true;
      updateGuestbookContainer();
      toast("Firestore Rules chưa cho phép ghi vào sổ lưu bút.", "error");
    } else {
      toast("Lỗi: " + err.message, "error");
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Gửi lưu bút"; }
  }
}

async function deleteGuestbookEntry(id) {
  if (!confirm("Xoá lời nhắn này?")) return;
  try {
    await deleteDoc(doc(db, "guestbook", id));
    toast("Đã xoá lưu bút");
  } catch (err) {
    toast("Lỗi: " + err.message, "error");
  }
}

// ── POST CRUD (ADMIN) ──────────────────────────────────────────
async function savePost() {
  const ts = serverTimestamp();
  const payload = {
    title: draft.title.trim(),
    content: draft.content.trim(),
    tags: draft.tags.trim(),
    images: draft.images || [],
    pinned: Boolean(draft.pinned),
    hidden: Boolean(draft.hidden),
    updatedAt: ts
  };
  if (editId) {
    await updateDoc(doc(db, "posts", editId), payload);
    toast("Đã lưu thay đổi bài viết", "success");
  } else {
    await addDoc(postsCol, { ...payload, likes: 0, views: 0, createdAt: ts });
    toast(payload.hidden ? "Đã lưu bài viết ở chế độ ẩn" : "Đã đăng bài viết mới!", "success");
  }
  try { localStorage.removeItem("blog_draft"); } catch {}
  draft = { title: "", content: "", tags: "", images: [], pinned: false, hidden: false };
  editId = null;
  editorTab = "write";
  setView("home");
}

async function toggleHidePost(id, e) {
  if (e) e.stopPropagation();
  if (!currentUser) return;
  const p = posts.find(x => x.id === id);
  if (!p) return;
  const nextHidden = !p.hidden;
  try {
    await updateDoc(doc(db, "posts", id), { hidden: nextHidden, updatedAt: serverTimestamp() });
    toast(nextHidden ? "Đã ẩn bài viết (chỉ mình bạn thấy)" : "Đã hiện lại bài viết công khai", "success");
  } catch (err) {
    toast("Lỗi cập nhật trạng thái ẩn: " + err.message, "error");
  }
}

async function deletePost(id) {
  if (!confirm("Xoá bài viết này? Hành động không thể hoàn tác.")) return;
  try {
    await deleteDoc(doc(db, "posts", id));
    toast("Đã xoá bài viết");
    if (view === "post") setView("home");
    else render();
  } catch (err) {
    toast("Lỗi xoá bài: " + err.message, "error");
  }
}

// ── IMGBB UPLOAD ───────────────────────────────────────────────
function uploadImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const bar = document.getElementById("prog-fill");
        const wrap = document.getElementById("prog-bar");
        if (wrap) wrap.style.display = "block";
        if (bar) bar.style.width = "45%";

        const fd = new FormData();
        fd.append("key", IMGBB_API_KEY);
        fd.append("image", reader.result.split(",")[1]);

        const res = await fetch("https://api.imgbb.com/1/upload", { method: "POST", body: fd });
        const data = await res.json();

        if (bar) bar.style.width = "100%";
        setTimeout(() => {
          if (wrap) wrap.style.display = "none";
          if (bar) bar.style.width = "0%";
        }, 380);

        if (data.success) resolve(data.data.url);
        else reject(new Error(data.error?.message || "Upload ImgBB thất bại"));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handleImages(files) {
  const st = document.getElementById("upload-status");
  const valid = Array.from(files).filter(f => f.type.startsWith("image/"));
  if (!valid.length) return;
  if (st) st.textContent = `Đang tải ${valid.length} ảnh…`;
  try {
    for (const f of valid) {
      const url = await uploadImage(f);
      draft.images = [...(draft.images || []), url];
      insertAtCursor(`\n@@IMG:${url}@@\n`);
      renderPreviews();
    }
    scheduleDraftSave();
    toast(`Đã chèn ${valid.length} ảnh`, "success");
    if (st) { st.textContent = "✓ Đã chèn"; setTimeout(() => { if (st) st.textContent = ""; }, 2000); }
  } catch (err) {
    toast("Lỗi tải ảnh: " + err.message, "error");
    if (st) st.textContent = "Lỗi: " + err.message;
  }
}

async function handleGridImages(files) {
  const st = document.getElementById("upload-status");
  const valid = Array.from(files).filter(f => f.type.startsWith("image/"));
  if (valid.length < 2) { toast("Lưới ảnh cần ít nhất 2 ảnh.", "error"); return; }
  if (valid.length > 5) { toast("Tối đa 5 ảnh cho mỗi lưới.", "error"); return; }
  if (st) st.textContent = `Đang tải ${valid.length} ảnh…`;
  try {
    const urls = [];
    for (const f of valid) {
      const url = await uploadImage(f);
      urls.push(url);
      draft.images = [...(draft.images || []), url];
      if (st) st.textContent = `Đã tải ${urls.length}/${valid.length}…`;
    }
    insertAtCursor(`\n@@GRID:${urls.join("||")}@@\n`);
    renderPreviews();
    scheduleDraftSave();
    toast(`Đã chèn lưới ${urls.length} ảnh`, "success");
    if (st) { st.textContent = "✓ Đã chèn lưới"; setTimeout(() => { if (st) st.textContent = ""; }, 2000); }
  } catch (err) {
    toast("Lỗi tải lưới ảnh: " + err.message, "error");
    if (st) st.textContent = "Lỗi: " + err.message;
  }
}

function insertAtCursor(snippet) {
  const ta = document.getElementById("inp-content");
  if (!ta) { draft.content += snippet; return; }
  const pos = ta.selectionStart ?? ta.value.length;
  ta.value = ta.value.slice(0, pos) + snippet + ta.value.slice(pos);
  draft.content = ta.value;
  ta.focus();
  ta.selectionStart = ta.selectionEnd = pos + snippet.length;
  updateEditorWordStats();
}

function wrapSelection(before, after, placeholder) {
  const ta = document.getElementById("inp-content");
  if (!ta) return;
  const start = ta.selectionStart ?? 0;
  const end = ta.selectionEnd ?? 0;
  const selected = ta.value.slice(start, end) || placeholder;
  const next = before + selected + after;
  ta.value = ta.value.slice(0, start) + next + ta.value.slice(end);
  draft.content = ta.value;
  ta.focus();
  ta.selectionStart = start + before.length;
  ta.selectionEnd = start + before.length + selected.length;
  scheduleDraftSave();
  updateEditorWordStats();
}

function renderPreviews() {
  const g = document.getElementById("img-preview-grid");
  if (!g) return;
  const imgs = draft.images || [];
  g.innerHTML = imgs.map((u, i) => `
    <div class="img-preview-item">
      <img src="${esc(u)}" alt="preview"/>
      <button type="button" class="rm-img" data-i="${i}" title="Xoá ảnh">✕</button>
    </div>
  `).join("");
  g.querySelectorAll(".rm-img").forEach(btn => {
    btn.addEventListener("click", ev => {
      ev.stopPropagation();
      const idx = Number(btn.dataset.i);
      const url = draft.images[idx];
      draft.images.splice(idx, 1);
      const ta = document.getElementById("inp-content");
      if (ta && url) {
        ta.value = ta.value.replace(`\n@@IMG:${url}@@\n`, "").replace(`@@IMG:${url}@@`, "");
        ta.value = ta.value.replace(/@@GRID:([^@]+)@@/g, (_, listStr) => {
          const rem = listStr.split("||").filter(u => u && u !== url);
          if (rem.length >= 2) return `@@GRID:${rem.join("||")}@@`;
          if (rem.length === 1) return `\n@@IMG:${rem[0]}@@\n`;
          return "";
        });
        draft.content = ta.value;
      }
      scheduleDraftSave();
      renderPreviews();
    });
  });
}

function scheduleDraftSave() {
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    try { localStorage.setItem("blog_draft", JSON.stringify(draft)); } catch {}
    const s = document.getElementById("save-status");
    if (s) s.textContent = "✓ Đã lưu nháp";
  }, 600);
}

function updateEditorWordStats() {
  const el = document.getElementById("wf-stats");
  if (!el) return;
  const w = wordCount(draft.content);
  el.textContent = `${w} từ · ${readingTime(draft.content)}`;
}

// ── SAFE CONTENT RENDERER (MARKDOWN-LITE + IMG/GRID) ───────────
function renderInlineFormatting(escapedLine) {
  return escapedLine
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

function renderTextBlock(rawText) {
  const lines = rawText.split("\n");
  let html = "";
  let paraBuf = [];
  const flushPara = () => {
    if (!paraBuf.length) return;
    const joined = paraBuf.join("\n").trim();
    if (joined) html += `<p>${renderInlineFormatting(esc(joined))}</p>`;
    paraBuf = [];
  };

  for (const line of lines) {
    const t = line.trim();
    if (!t) { flushPara(); continue; }
    if (/^---+$/.test(t)) { flushPara(); html += `<hr/>`; continue; }
    if (t.startsWith("### ")) { flushPara(); html += `<h3>${renderInlineFormatting(esc(t.slice(4)))}</h3>`; continue; }
    if (t.startsWith("## ")) { flushPara(); html += `<h2>${renderInlineFormatting(esc(t.slice(3)))}</h2>`; continue; }
    if (t.startsWith("> ")) { flushPara(); html += `<blockquote>${renderInlineFormatting(esc(t.slice(2)))}</blockquote>`; continue; }
    paraBuf.push(line);
  }
  flushPara();
  return html;
}

function renderImgGrid(urls) {
  const n = urls.length;
  const max = Math.min(n, 5);
  const extra = n > 5 ? n - 5 : 0;
  const cls = `img-grid-${max}`;
  const encoded = esc(JSON.stringify(urls));
  const cells = urls.slice(0, max).map((u, i) => {
    const isMore = extra > 0 && i === max - 1;
    return `<div class="gi ${isMore ? "gi-more" : ""}" data-idx="${i}" ${isMore ? `data-more="+${extra}"` : ""}>
      <img src="${esc(u)}" loading="lazy" alt="Ảnh minh họa"/>
    </div>`;
  }).join("");
  return `<div class="img-grid ${cls}" data-urls="${encoded}">${cells}</div>`;
}

function renderContent(text) {
  const parts = String(text || "").split(/(@@(?:IMG|GRID):[^@]+@@)/g);
  const out = [];
  let singleImgBuf = [];
  const flushImgs = () => {
    if (!singleImgBuf.length) return;
    if (singleImgBuf.length === 1) {
      const u = singleImgBuf[0];
      out.push(`<img src="${esc(u)}" class="post-img" data-single-src="${esc(u)}" loading="lazy" alt="Ảnh bài viết"/>`);
    } else {
      out.push(renderImgGrid(singleImgBuf));
    }
    singleImgBuf = [];
  };

  for (const part of parts) {
    const mImg = part.match(/^@@IMG:(.+)@@$/);
    const mGrid = part.match(/^@@GRID:(.+)@@$/);
    if (mImg) {
      singleImgBuf.push(mImg[1].trim());
    } else if (mGrid) {
      flushImgs();
      const urls = mGrid[1].split("||").map(x => x.trim()).filter(Boolean);
      if (urls.length) out.push(renderImgGrid(urls));
    } else {
      if (part.trim()) {
        flushImgs();
        out.push(renderTextBlock(part));
      }
    }
  }
  flushImgs();
  return out.join("");
}

// ── LIGHTBOX ───────────────────────────────────────────────────
function openLightbox(urls, idx = 0) {
  lbxUrls = urls.filter(Boolean);
  if (!lbxUrls.length) return;
  lbxIdx = Math.max(0, Math.min(idx, lbxUrls.length - 1));
  showLightbox();
}
function showLightbox() {
  document.getElementById("lbx-el")?.remove();
  const el = document.createElement("div");
  el.id = "lbx-el";
  el.className = "lbx";
  const multi = lbxUrls.length > 1;
  el.innerHTML = `
    <button type="button" class="lbx-x" id="lbx-close" aria-label="Đóng">✕</button>
    ${multi ? `<button type="button" class="lbx-nav lbx-prev" id="lbx-prev" aria-label="Ảnh trước">‹</button>` : ""}
    <img class="lbx-img" src="${esc(lbxUrls[lbxIdx])}" alt="Xem ảnh lớn"/>
    ${multi ? `<button type="button" class="lbx-nav lbx-next" id="lbx-next" aria-label="Ảnh sau">›</button>` : ""}
    ${multi ? `<div class="lbx-ctr">${lbxIdx + 1} / ${lbxUrls.length}</div>` : ""}
  `;
  document.body.appendChild(el);
  el.addEventListener("click", e => { if (e.target === el) closeLightbox(); });
  document.getElementById("lbx-close")?.addEventListener("click", closeLightbox);
  document.getElementById("lbx-prev")?.addEventListener("click", () => navLightbox(-1));
  document.getElementById("lbx-next")?.addEventListener("click", () => navLightbox(1));
}
function closeLightbox() { document.getElementById("lbx-el")?.remove(); }
function navLightbox(step) {
  if (!lbxUrls.length) return;
  lbxIdx = (lbxIdx + step + lbxUrls.length) % lbxUrls.length;
  showLightbox();
}

// ── MODALS (ZALO QR & VIETQR CAFE) ─────────────────────────────
function openModal(type) {
  activeModal = type;
  renderModal();
}
function closeModal() {
  activeModal = null;
  document.getElementById("modal-root")?.remove();
}
function renderModal() {
  document.getElementById("modal-root")?.remove();
  if (!activeModal) return;

  const isZalo = activeModal === "zalo";
  const el = document.createElement("div");
  el.id = "modal-root";
  el.className = "modal-backdrop";
  el.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true">
      <button type="button" class="modal-close" id="modal-close-btn" aria-label="Đóng">✕</button>
      ${isZalo ? `
        <h3 class="modal-title">Kết nối qua Zalo</h3>
        <p class="modal-sub">Mở Zalo và quét mã để nhắn tin với ${esc(PROFILE.name)}</p>
        <div class="qr-frame">
          <img src="${esc(PROFILE.zaloQr)}" alt="Zalo QR"/>
        </div>
        <div class="sb-row" style="justify-content:center;">
          <a href="${esc(PROFILE.facebook)}" target="_blank" rel="noopener noreferrer" class="btn btn-g btn-sm">Facebook</a>
          <a href="mailto:${esc(PROFILE.email)}" class="btn btn-g btn-sm">Gửi Email</a>
        </div>
      ` : `
        <h3 class="modal-title">Mời Sỹ ly cafe</h3>
        <p class="modal-sub">Cảm ơn bạn đã ủng hộ góc viết nhỏ này</p>
        <div class="qr-frame">
          <img src="${esc(PROFILE.bank.qrUrl)}" alt="VietQR chuyển khoản"/>
        </div>
        <div class="bank-box">
          <div>
            <div class="bank-name">${esc(PROFILE.bank.name)}</div>
            <div class="bank-num">${esc(PROFILE.bank.account)}</div>
          </div>
          <button type="button" class="btn btn-p btn-sm" id="copy-bank-btn">
            ${ICO.copy} Sao chép
          </button>
        </div>
      `}
    </div>
  `;
  document.body.appendChild(el);
  el.addEventListener("click", e => { if (e.target === el) closeModal(); });
  document.getElementById("modal-close-btn")?.addEventListener("click", closeModal);
  document.getElementById("copy-bank-btn")?.addEventListener("click", () => {
    copyText(PROFILE.bank.account, "Đã sao chép STK Vietcombank");
  });
}

// ── LOGIN ACTION ───────────────────────────────────────────────
async function doLogin() {
  const email = document.getElementById("inp-email")?.value.trim();
  const pw = document.getElementById("inp-pw")?.value;
  const errEl = document.getElementById("login-error");
  const btn = document.getElementById("login-btn");
  if (!email || !pw) {
    if (errEl) { errEl.textContent = "Vui lòng nhập đầy đủ email và mật khẩu."; errEl.style.display = "block"; }
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = "Đang đăng nhập…"; }
  try {
    await signInWithEmailAndPassword(auth, email, pw);
    toast("Đăng nhập thành công!", "success");
    setView("home");
  } catch (err) {
    const map = {
      "auth/invalid-credential": "Email hoặc mật khẩu không đúng.",
      "auth/user-not-found": "Tài khoản không tồn tại.",
      "auth/wrong-password": "Mật khẩu không đúng.",
      "auth/invalid-email": "Email không hợp lệ.",
      "auth/too-many-requests": "Thử lại sau ít phút."
    };
    if (errEl) {
      errEl.textContent = map[err.code] || "Đăng nhập thất bại.";
      errEl.style.display = "block";
    }
    if (btn) { btn.disabled = false; btn.textContent = "Đăng nhập"; }
  }
}

// ── TEMPLATES ──────────────────────────────────────────────────
function renderSidebar() {
  const visible = getVisiblePosts();
  const tags = getAllTags();
  const totalLikes = visible.reduce((acc, p) => acc + (p.likes || 0), 0);
  const dark = isDark();

  return `
  <aside class="sidebar desk-only">
    <div class="sidebar-inner">
      <div class="profile-card">
        <div class="avatar-row">
          <div class="avatar" id="sb-avatar-home" title="Về trang chủ">
            <img src="${esc(PROFILE.avatar)}" alt="${esc(PROFILE.name)}" />
          </div>
          <div class="profile-meta">
            <div class="profile-name">${esc(PROFILE.name)}</div>
            <div class="profile-handle">${esc(PROFILE.handle)}</div>
          </div>
        </div>
        <p class="profile-bio">${esc(PROFILE.tagline)}</p>
      </div>

      <div class="stat-strip">
        <div class="stat-item">
          <span class="stat-n">${visible.length}</span>
          <span class="stat-l">Bài viết</span>
        </div>
        <div class="stat-item">
          <span class="stat-n">${totalLikes}</span>
          <span class="stat-l">Lượt thích</span>
        </div>
        <div class="stat-item">
          <span class="stat-n">${tags.length}</span>
          <span class="stat-l">Chủ đề</span>
        </div>
      </div>

      <nav class="sb-nav" aria-label="Điều hướng chính">
        <button type="button" class="sb-nav-btn ${view === "home" || view === "post" ? "active" : ""}" data-nav="home">
          <span class="nav-left">${ICO.home} Trang chủ</span>
          <span class="nav-count">${visible.length}</span>
        </button>
        <button type="button" class="sb-nav-btn ${view === "saved" ? "active" : ""}" data-nav="saved">
          <span class="nav-left">${ICO.bookmark} Đã lưu</span>
          <span class="nav-count">${savedPosts.size}</span>
        </button>
        <button type="button" class="sb-nav-btn ${view === "guestbook" ? "active" : ""}" data-nav="guestbook">
          <span class="nav-left">${ICO.book} Lưu bút</span>
        </button>
        <button type="button" class="sb-nav-btn ${view === "about" ? "active" : ""}" data-nav="about">
          <span class="nav-left">${ICO.user} Giới thiệu</span>
        </button>
      </nav>

      ${tags.length ? `
      <div>
        <div class="sb-section-label">Chủ đề</div>
        <div class="tag-cloud">
          ${tags.slice(0, 12).map(([tag, cnt]) => `
            <button type="button" class="tag-btn ${activeTag === tag ? "active" : ""}" data-tag="${esc(tag)}">
              ${esc(tag)} <span style="opacity:.55">${cnt}</span>
            </button>
          `).join("")}
        </div>
      </div>` : ""}

      <div>
        <div class="sb-section-label">Kết nối</div>
        <div class="sb-connect">
          <a href="${esc(PROFILE.facebook)}" target="_blank" rel="noopener noreferrer" class="connect-chip">Facebook</a>
          <button type="button" class="connect-chip" id="open-zalo-d">${ICO.qr} Zalo</button>
          <a href="mailto:${esc(PROFILE.email)}" class="connect-chip">Email</a>
          <button type="button" class="connect-chip cafe" id="open-donate-d">${ICO.coffee} Mời cafe</button>
        </div>
      </div>

      <hr class="sb-divider"/>

      <div class="sb-footer-actions">
        <div class="sb-row">
          <button type="button" id="theme-toggle-d" class="btn btn-g" style="flex:1">
            ${dark ? ICO.sun : ICO.moon} ${dark ? "Nền sáng" : "Nền tối"}
          </button>
        </div>
        ${currentUser ? `
          <button type="button" id="go-write-d" class="btn btn-p btn-full">${ICO.edit} Viết bài mới</button>
          <button type="button" id="go-logout-d" class="btn btn-ghost btn-sm btn-full">Đăng xuất</button>
          <div class="user-email">${esc(currentUser.email)}</div>
        ` : `
          <button type="button" id="go-login-d" class="btn btn-ghost btn-sm btn-full">Quản trị viên</button>
        `}
      </div>
    </div>
  </aside>`;
}

function renderMobileHeader() {
  const dark = isDark();
  const isWrite = view === "write" || view === "edit";
  return `
  <header class="mob-hdr mob-only">
    <div class="mob-hdr-top">
      <button type="button" id="go-home-m" class="brand-mark">
        <img src="${esc(PROFILE.avatar)}" alt="${esc(PROFILE.name)}"/>
        <span>ST82<em>.</em></span>
      </button>
      <div class="mob-hdr-actions">
        <button type="button" id="open-donate-m" class="icon-btn" title="Mời cafe">${ICO.coffee}</button>
        <button type="button" id="theme-toggle-m" class="icon-btn" title="Đổi giao diện">${dark ? ICO.sun : ICO.moon}</button>
        ${currentUser
          ? `<button type="button" id="go-write-m" class="btn btn-p btn-sm">+ Viết</button>`
          : `<button type="button" id="go-login-m" class="btn btn-g btn-sm">Đăng nhập</button>`}
      </div>
    </div>
    ${!isWrite ? `
    <div class="mob-nav-strip">
      <button type="button" class="mob-nav-tab ${view === "home" || view === "post" ? "active" : ""}" data-nav="home">Trang chủ</button>
      <button type="button" class="mob-nav-tab ${view === "saved" ? "active" : ""}" data-nav="saved">Đã lưu (${savedPosts.size})</button>
      <button type="button" class="mob-nav-tab ${view === "guestbook" ? "active" : ""}" data-nav="guestbook">Lưu bút</button>
      <button type="button" class="mob-nav-tab ${view === "about" ? "active" : ""}" data-nav="about">Giới thiệu</button>
      <button type="button" class="mob-nav-tab" id="open-zalo-m">Zalo QR</button>
    </div>` : ""}
  </header>`;
}

function renderFeedListMarkup() {
  if (!postsLoaded) {
    return `
      <div class="skel-list">
        ${[1, 2, 3, 4].map(() => `
          <div class="skel-item">
            <div class="skel" style="height:12px;width:130px;margin-bottom:10px"></div>
            <div class="skel" style="height:20px;width:68%;margin-bottom:9px"></div>
            <div class="skel" style="height:14px;width:96%;margin-bottom:6px"></div>
            <div class="skel" style="height:14px;width:72%"></div>
          </div>`).join("")}
      </div>`;
  }

  if (loadError && !posts.length) {
    return `
      <div class="empty">
        <div class="empty-title">Chưa thể kết nối dữ liệu</div>
        <div class="empty-desc">${loadError === "permission-denied"
          ? "Firestore Rules đang chặn quyền đọc bài viết. Kiểm tra cấu hình Firebase Console."
          : "Vui lòng kiểm tra kết nối mạng và tải lại trang."}</div>
      </div>`;
  }

  const list = getFilteredPosts();
  if (!list.length) {
    if (view === "saved") {
      return `
        <div class="empty">
          <div class="empty-title">Chưa có bài viết đã lưu</div>
          <div class="empty-desc">Nhấn biểu tượng lưu bài ở bất kỳ câu chuyện nào để đọc lại sau.</div>
          <button type="button" class="btn btn-g btn-sm" data-nav="home">Khám phá bài viết</button>
        </div>`;
    }
    if (searchQuery || activeTag) {
      return `
        <div class="empty">
          <div class="empty-title">Không tìm thấy bài viết phù hợp</div>
          <div class="empty-desc">Thử từ khoá khác hoặc xoá bộ lọc hiện tại.</div>
          <button type="button" id="clear-filters-btn" class="btn btn-g btn-sm">Xoá bộ lọc</button>
        </div>`;
    }
    return `
      <div class="empty">
        <div class="empty-title">Chưa có câu chuyện nào</div>
        <div class="empty-desc">Những dòng đầu tiên sẽ sớm xuất hiện tại đây.</div>
      </div>`;
  }

  return `
    ${(activeTag || searchQuery) ? `
      <div class="active-filter-bar" style="margin-bottom:16px">
        <span>
          Đang lọc:
          ${activeTag ? `<strong>#${esc(activeTag)}</strong>` : ""}
          ${searchQuery ? ` “<strong>${esc(searchQuery)}</strong>”` : ""}
          · ${list.length} kết quả
        </span>
        <button type="button" id="clear-filters-inline">Xoá lọc</button>
      </div>` : ""}

    <div class="post-list">
      ${list.map(p => {
        const thumb = (p.images || []).find(Boolean);
        const liked = likedPosts.has(p.id);
        const saved = savedPosts.has(p.id);
        const excerpt = stripMarkers(p.content).slice(0, 190);
        const tags = tagList(p.tags).slice(0, 3);
        return `
        <article class="post-card ${p.hidden ? "is-hidden" : ""}" data-post-id="${esc(p.id)}">
          <div class="pc-row">
            <div class="pc-body">
              <div class="pc-meta-top">
                ${p.hidden ? `<span class="hidden-badge">${ICO.eyeOff} Đã ẩn</span>` : ""}
                ${p.pinned ? `<span class="pin-badge">${ICO.pin} Ghim</span>` : ""}
                <span>${esc(fmtDate(p.createdAt))}</span>
                <span class="pc-meta-dot">·</span>
                <span>${readingTime(p.content)}</span>
              </div>
              <h2 class="pc-title">${esc(p.title || "Không tiêu đề")}</h2>
              <p class="pc-excerpt">${esc(excerpt)}</p>
              <div class="pc-footer">
                <div class="pc-tags">
                  ${tags.map(t => `<span class="tag">${esc(t)}</span>`).join("")}
                </div>
                <div class="pc-stats">
                  ${currentUser ? `
                    <button type="button" class="pc-stat-btn" data-hide-id="${esc(p.id)}" title="${p.hidden ? "Hiện lại bài viết" : "Ẩn bài viết"}">
                      ${p.hidden ? ICO.eye : ICO.eyeOff}
                    </button>` : ""}
                  <button type="button" class="pc-stat-btn ${liked ? "liked" : ""}" data-like-id="${esc(p.id)}" title="Thích bài viết">
                    ${liked ? ICO.heartFill : ICO.heart} ${p.likes || 0}
                  </button>
                  <button type="button" class="pc-stat-btn ${saved ? "saved" : ""}" data-save-id="${esc(p.id)}" title="Lưu bài đọc sau">
                    ${saved ? ICO.bookmarkFill : ICO.bookmark}
                  </button>
                  ${p.views ? `<span style="display:inline-flex;align-items:center;gap:4px">${ICO.eye} ${p.views}</span>` : ""}
                </div>
              </div>
            </div>
            ${thumb ? `
              <div class="pc-thumb">
                <img src="${esc(thumb)}" loading="lazy" alt="${esc(p.title)}"/>
              </div>` : ""}
          </div>
        </article>`;
      }).join("")}
    </div>
    <div class="list-end">${list.length} / ${getVisiblePosts().length} bài viết</div>`;
}

function renderHomeView() {
  const isSaved = view === "saved";
  return `
    <div class="feed-header">
      <div class="feed-top-row">
        <div>
          <h1 class="feed-heading">${isSaved ? "Bài viết đã lưu" : "Bài đăng"}</h1>
          <p class="feed-sub">${isSaved
            ? "Những bài đăng đã đánh dấu để đọc lại."
            : "mấy bài linh tinh do tôi viết."}</p>
        </div>
        <div class="sort-group" role="tablist" aria-label="Sắp xếp bài viết">
          <button type="button" class="sort-btn ${sortBy === "newest" ? "active" : ""}" data-sort="newest">Mới nhất</button>
          <button type="button" class="sort-btn ${sortBy === "likes" ? "active" : ""}" data-sort="likes">Yêu thích</button>
          <button type="button" class="sort-btn ${sortBy === "oldest" ? "active" : ""}" data-sort="oldest">Cũ nhất</button>
        </div>
      </div>

      <div class="feed-controls">
        <div class="search-wrap">
          <span class="search-ico">${ICO.search}</span>
          <input id="search-input" class="search-inp" type="text"
            placeholder="Tìm bài viết, chủ đề… (nhấn /)"
            value="${esc(searchQuery)}" />
          ${searchQuery ? `<button type="button" id="search-clear-btn" class="search-clear" title="Xoá">✕</button>` : ""}
        </div>
      </div>
    </div>

    <div id="feed-results">${renderFeedListMarkup()}</div>
    ${renderFooter()}
  `;
}

function renderCommentsMarkup(postId) {
  if (!commentsLoaded) {
    return `<div style="padding:18px 0;font-size:.84rem;color:var(--fg3)">Đang tải bình luận…</div>`;
  }
  if (commentsRuleBlocked) {
    return `
      <div class="rules-notice">
        <strong>Chưa mở quyền bình luận trên Firestore.</strong><br/>
        Để khách ghé thăm có thể bình luận, bạn cần cập nhật Firestore Rules cho phép tạo mới ở <code>posts/{postId}/comments</code>.
      </div>`;
  }
  if (!activeComments.length) {
    return `<div style="padding:20px 0;font-size:.85rem;color:var(--fg3)">Chưa có bình luận nào. Hãy là người đầu tiên để lại lời nhắn!</div>`;
  }
  return `
    <div class="comment-list">
      ${activeComments.map(c => {
        const init = (c.name || "?").trim().charAt(0).toUpperCase();
        return `
        <div class="comment-item">
          <div class="comment-av ${c.isAuthor ? "author" : ""}">${esc(init)}</div>
          <div class="comment-content">
            <div class="comment-head">
              <span class="comment-author">${esc(c.name || "Ẩn danh")}</span>
              ${c.isAuthor ? `<span class="author-badge">Tác giả</span>` : ""}
              <span class="comment-time">${esc(fmtDate(c.createdAt, true))}</span>
              ${currentUser ? `<button type="button" class="comment-del" data-del-cm="${esc(c.id)}" data-post-id="${esc(postId)}">Xoá</button>` : ""}
            </div>
            <div class="comment-body">${esc(c.content)}</div>
          </div>
        </div>`;
      }).join("")}
    </div>`;
}

function renderPostView() {
  const visible = getVisiblePosts();
  const p = visible.find(x => x.id === activeId);
  if (!postsLoaded) {
    return `<div class="skel-item" style="border:none">
      <div class="skel" style="height:14px;width:140px;margin-bottom:16px"></div>
      <div class="skel" style="height:36px;width:80%;margin-bottom:24px"></div>
      <div class="skel" style="height:16px;width:100%;margin-bottom:10px"></div>
      <div class="skel" style="height:16px;width:92%;margin-bottom:10px"></div>
      <div class="skel" style="height:16px;width:75%"></div>
    </div>`;
  }
  if (!p) {
    return `
      <div class="empty">
        <div class="empty-title">Không tìm thấy bài viết này</div>
        <div class="empty-desc">Bài viết có thể đang được ẩn, đã bị xoá hoặc đường dẫn không đúng.</div>
        <button type="button" class="btn btn-g btn-sm" data-nav="home">Về trang chủ</button>
      </div>`;
  }

  const idx = visible.findIndex(x => x.id === p.id);
  const prevPost = idx > 0 ? visible[idx - 1] : null;
  const nextPost = idx >= 0 && idx < visible.length - 1 ? visible[idx + 1] : null;
  const liked = likedPosts.has(p.id);
  const saved = savedPosts.has(p.id);
  const tags = tagList(p.tags);

  return `
  <article class="post-view">
    <div class="pv-topbar">
      <button type="button" id="go-back" class="back-btn">${ICO.back} Quay lại</button>
      <button type="button" id="share-top-btn" class="btn btn-g btn-sm" data-share-id="${esc(p.id)}">
        ${ICO.share} Chia sẻ
      </button>
    </div>

    <div class="pv-meta">
      ${p.hidden ? `<span class="hidden-badge">${ICO.eyeOff} Đã ẩn (chỉ mình bạn thấy)</span>` : ""}
      ${p.pinned ? `<span class="pin-badge">${ICO.pin} Đã ghim</span>` : ""}
      <span>${esc(fmtDate(p.createdAt, true))}</span>
      <span class="pc-meta-dot">·</span>
      <span>${readingTime(p.content)}</span>
      <span class="pc-meta-dot">·</span>
      <span style="display:inline-flex;align-items:center;gap:4px">${ICO.eye} ${p.views || 0} lượt xem</span>
    </div>

    <h1 class="pv-title">${esc(p.title)}</h1>

    ${tags.length ? `
      <div class="pv-tags">
        ${tags.map(t => `<button type="button" class="tag-btn" data-tag="${esc(t)}">#${esc(t)}</button>`).join("")}
      </div>` : ""}

    <hr class="pv-rule"/>

    <div class="pv-body" id="pv-body">${renderContent(p.content)}</div>

    <div class="pv-engage-bar">
      <div class="engage-group">
        <button type="button" class="engage-btn ${liked ? "liked" : ""}" id="pv-like-btn" data-like-id="${esc(p.id)}">
          ${liked ? ICO.heartFill : ICO.heart}
          <span>${liked ? "Đã thích" : "Thích"} · ${p.likes || 0}</span>
        </button>
        <button type="button" class="engage-btn ${saved ? "saved" : ""}" id="pv-save-btn" data-save-id="${esc(p.id)}">
          ${saved ? ICO.bookmarkFill : ICO.bookmark}
          <span>${saved ? "Đã lưu" : "Lưu bài"}</span>
        </button>
      </div>
      <div class="engage-group">
        <button type="button" class="engage-btn" data-share-id="${esc(p.id)}">
          ${ICO.copy} <span>Chép link</span>
        </button>
        <button type="button" class="engage-btn" id="pv-cafe-btn">
          ${ICO.coffee} <span>Mời cafe</span>
        </button>
      </div>
    </div>

    ${currentUser ? `
      <div class="pv-admin-bar">
        <button type="button" id="go-edit" data-id="${esc(p.id)}" class="btn btn-g btn-sm">${ICO.edit} Chỉnh sửa</button>
        <button type="button" id="go-hide" data-id="${esc(p.id)}" class="btn btn-g btn-sm">
          ${p.hidden ? `${ICO.eye} Hiện bài viết` : `${ICO.eyeOff} Ẩn bài viết`}
        </button>
        <button type="button" id="go-delete" data-id="${esc(p.id)}" class="btn btn-danger btn-sm">${ICO.trash} Xoá bài</button>
      </div>` : ""}

    ${(prevPost || nextPost) ? `
      <div class="pv-nav-posts">
        ${nextPost ? `
          <button type="button" class="nav-post-card" data-post-id="${esc(nextPost.id)}">
            <span class="nav-post-dir">← Bài cũ hơn</span>
            <span class="nav-post-title">${esc(nextPost.title)}</span>
          </button>` : `<div></div>`}
        ${prevPost ? `
          <button type="button" class="nav-post-card next" data-post-id="${esc(prevPost.id)}">
            <span class="nav-post-dir">Bài mới hơn →</span>
            <span class="nav-post-title">${esc(prevPost.title)}</span>
          </button>` : `<div></div>`}
      </div>` : ""}

    <section class="comments-section" id="comments">
      <div class="section-heading-row">
        <h2 class="section-heading">Bình luận</h2>
        <span class="section-count" id="cm-count">${activeComments.length} lời nhắn</span>
      </div>

      <div class="comment-form">
        <input id="cm-name" class="comment-name-inp" type="text" maxlength="50"
          placeholder="Tên của bạn (để trống = ${currentUser ? esc(PROFILE.name) : "Ẩn danh"})"
          value="${esc(getSavedVisitorName() || (currentUser ? PROFILE.name : ""))}"/>
        <textarea id="cm-text" class="comment-text-inp" maxlength="1200"
          placeholder="Chia sẻ suy nghĩ của bạn về bài viết này…"></textarea>
        <div class="comment-form-foot">
          <span class="comment-hint">Không cần đăng nhập</span>
          <button type="button" id="cm-submit" class="btn btn-p btn-sm" data-post-id="${esc(p.id)}">Gửi bình luận</button>
        </div>
      </div>

      <div id="comments-container">${renderCommentsMarkup(p.id)}</div>
    </section>

    ${renderFooter()}
  </article>`;
}

function renderGuestbookMarkup() {
  if (!guestbookLoaded) {
    return `<div style="padding:20px 0;font-size:.84rem;color:var(--fg3)">Đang tải lưu bút…</div>`;
  }
  if (guestbookRuleBlocked) {
    return `
      <div class="rules-notice">
        <strong>Chưa mở quyền sổ lưu bút trên Firestore.</strong><br/>
        Thêm quyền đọc/tạo mới cho collection <code>guestbook</code> trong Firestore Rules để mọi người có thể để lại lời nhắn.
      </div>`;
  }
  if (!guestbookEntries.length) {
    return `<div class="empty"><div class="empty-title">Chưa có lời nhắn nào</div><div class="empty-desc">Viết dòng đầu tiên vào sổ lưu bút của Sỹ nhé.</div></div>`;
  }
  return `
    <div class="comment-list">
      ${guestbookEntries.map(item => `
        <div class="comment-item">
          <div class="comment-av ${item.isAuthor ? "author" : ""}">${esc((item.name || "?").trim().charAt(0).toUpperCase())}</div>
          <div class="comment-content">
            <div class="comment-head">
              <span class="comment-author">${esc(item.name || "Khách ghé thăm")}</span>
              ${item.isAuthor ? `<span class="author-badge">Chủ nhà</span>` : ""}
              <span class="comment-time">${esc(fmtDate(item.createdAt, true))}</span>
              ${currentUser ? `<button type="button" class="comment-del" data-del-gb="${esc(item.id)}">Xoá</button>` : ""}
            </div>
            <div class="comment-body">${esc(item.message)}</div>
          </div>
        </div>
      `).join("")}
    </div>`;
}

function renderGuestbookView() {
  return `
  <div class="about-view">
    <div class="feed-header">
      <div>
        <h1 class="feed-heading">Sổ lưu bút</h1>
        <p class="feed-sub">Hãy để lại cho tôi những gì bạn suy nghĩ, một vài góp ý hoặc những câu chuyện vui buồn mà bạn muốn nói với tôi.</p>
      </div>
    </div>

    <div class="comment-form">
      <input id="gb-name" class="comment-name-inp" type="text" maxlength="50"
        placeholder="Tên hoặc biệt danh của bạn"
        value="${esc(getSavedVisitorName() || (currentUser ? PROFILE.name : ""))}"/>
      <textarea id="gb-text" class="comment-text-inp" maxlength="600"
        placeholder="Chào Sỹ, hôm nay của bạn thế nào…"></textarea>
      <div class="comment-form-foot">
        <span class="comment-hint">Tối đa 600 ký tự · Hiển thị ngay</span>
        <button type="button" id="gb-submit" class="btn btn-p btn-sm">Gửi lưu bút</button>
      </div>
    </div>

    <div id="guestbook-container">${renderGuestbookMarkup()}</div>
    ${renderFooter()}
  </div>`;
}

function renderAboutView() {
  return `
  <div class="about-view">
    <div class="about-hero">
      <img src="${esc(PROFILE.avatar)}" alt="${esc(PROFILE.name)}" class="about-avatar"/>
      <div>
        <h1 class="about-name">${esc(PROFILE.name)}</h1>
        <p class="about-tag">${esc(PROFILE.handle)} · một tí chuyện mỏng</p>
      </div>
    </div>

    <div class="about-prose">
      ${PROFILE.bioParagraphs.map(line => `<p>${esc(line)}</p>`).join("")}
    </div>

    <div class="sb-section-label">Sở thích</div>
    <div class="interest-grid">
      ${PROFILE.interests.map(i => `
        <div class="interest-card">
          <div class="interest-title">${esc(i.title)}</div>
          <div class="interest-desc">${esc(i.desc)}</div>
        </div>
      `).join("")}
    </div>

    <div class="sb-section-label">Kết nối & Ủng hộ</div>
    <div class="about-actions">
      <a href="${esc(PROFILE.facebook)}" target="_blank" rel="noopener noreferrer" class="btn btn-g">Facebook</a>
      <button type="button" class="btn btn-g" id="about-zalo-btn">${ICO.qr} Zalo QR</button>
      <a href="mailto:${esc(PROFILE.email)}" class="btn btn-g">Email</a>
      <button type="button" class="btn btn-p" id="about-donate-btn">${ICO.coffee} Mời cafe (VietQR)</button>
    </div>

    ${renderFooter()}
  </div>`;
}

function renderWriteView() {
  const isPreview = editorTab === "preview";
  return `
    <div class="wr-topbar">
      <span class="wr-label">${editId ? "Chỉnh sửa bài viết" : "Bài viết mới"}</span>
      <div class="wr-meta-right">
        <span id="save-status"></span>
        <div class="wr-tabs">
          <button type="button" class="wr-tab ${!isPreview ? "active" : ""}" data-ed-tab="write">Viết</button>
          <button type="button" class="wr-tab ${isPreview ? "active" : ""}" data-ed-tab="preview">Xem trước</button>
        </div>
      </div>
    </div>

    <textarea id="inp-title" class="wr-title" rows="1" placeholder="Tiêu đề bài viết…">${esc(draft.title)}</textarea>

    <div class="wr-tags-row">
      <input id="inp-tags" class="wr-tags" type="text"
        placeholder="Chủ đề (cách nhau dấu phẩy): đời thường, du lịch, kỷ niệm…"
        value="${esc(draft.tags)}"/>
      <label class="pin-toggle">
        <input type="checkbox" id="inp-pin" ${draft.pinned ? "checked" : ""}/>
        <span>Ghim đầu trang</span>
      </label>
      <label class="pin-toggle">
        <input type="checkbox" id="inp-hide" ${draft.hidden ? "checked" : ""}/>
        <span>Ẩn bài viết</span>
      </label>
    </div>

    ${!isPreview ? `
      <div class="editor-toolbar">
        <div class="tb-row">
          <button type="button" class="tb-btn" data-fmt="bold" title="In đậm"><strong>B</strong></button>
          <button type="button" class="tb-btn" data-fmt="italic" title="In nghiêng"><em>I</em></button>
          <button type="button" class="tb-btn" data-fmt="h2" title="Tiêu đề mục">H2</button>
          <button type="button" class="tb-btn" data-fmt="quote" title="Trích dẫn">“”</button>
          <button type="button" class="tb-btn" data-fmt="hr" title="Đường kẻ ngang">—</button>
          <div class="tb-sep"></div>
          <label class="tb-btn" style="cursor:pointer">
            ${ICO.img} Ảnh đơn
            <input id="img-file-input" type="file" accept="image/*" multiple style="display:none"/>
          </label>
          <label class="tb-btn" style="cursor:pointer">
            ${ICO.grid} Lưới (2–5)
            <input id="img-grid-input" type="file" accept="image/*" multiple style="display:none"/>
          </label>
          <span id="upload-status" style="font-size:.73rem;color:var(--fg3);margin-left:auto"></span>
        </div>
        <div class="tb-body">
          <div class="progress-bar" id="prog-bar" style="display:none">
            <div class="progress-fill" id="prog-fill" style="width:0%"></div>
          </div>
          <div class="img-preview-grid" id="img-preview-grid"></div>
          ${!(draft.images || []).length
            ? `<div style="font-size:.74rem;color:var(--fg3)">Ảnh sẽ tải lên ImgBB và chèn ngay tại vị trí con trỏ. Hỗ trợ Markdown nhẹ (<code>**đậm**</code>, <code>*nghiêng*</code>, <code>&gt; trích dẫn</code>).</div>`
            : ""}
        </div>
      </div>
      <textarea id="inp-content" class="wr-content"
        placeholder="Bắt đầu kể câu chuyện của bạn…">${esc(draft.content)}</textarea>
    ` : `
      <div class="wr-preview-pane pv-body">
        ${draft.content.trim() ? renderContent(draft.content) : `<p style="color:var(--fg3)">Chưa có nội dung để xem trước.</p>`}
      </div>
    `}

    <div class="write-footer">
      <span id="wf-stats" class="wf-stats">${wordCount(draft.content)} từ · ${readingTime(draft.content)}</span>
      <div class="wf-btns">
        <button type="button" id="cancel-write" class="btn btn-g">Huỷ</button>
        <button type="button" id="publish-btn" class="btn btn-p">${editId ? "Lưu thay đổi" : "Đăng bài"}</button>
      </div>
    </div>
  `;
}

function renderLoginView() {
  return `
  <div class="login-page">
    <div class="login-card">
      <div class="login-head">
        <img src="${esc(PROFILE.avatar)}" alt="${esc(PROFILE.name)}" class="login-av"/>
        <h1 class="login-h">Đăng nhập quản trị</h1>
        <p class="login-sub">Chỉ dành cho chủ trang ${esc(PROFILE.name)}</p>
      </div>
      <div class="login-box">
        <div id="login-error" class="login-err" style="display:none"></div>
        <div class="form-group">
          <label class="form-label" for="inp-email">Email</label>
          <input id="inp-email" class="form-input" type="email" autocomplete="email" placeholder="admin@example.com"/>
        </div>
        <div class="form-group">
          <label class="form-label" for="inp-pw">Mật khẩu</label>
          <input id="inp-pw" class="form-input" type="password" autocomplete="current-password" placeholder="••••••••"/>
        </div>
        <button type="button" id="login-btn" class="btn btn-p btn-full" style="margin-top:6px">Đăng nhập</button>
        <button type="button" id="back-from-login" class="btn btn-g btn-full" style="margin-top:8px">← Quay lại trang chủ</button>
      </div>
    </div>
  </div>`;
}

function renderFooter() {
  return `
  <footer class="site-footer">
    <span>© 2026 ${esc(PROFILE.name)} · ST82</span>
    <div class="site-footer-links">
      <button type="button" data-nav="guestbook">Lưu bút</button>
      <button type="button" data-nav="about">Giới thiệu</button>
    </div>
  </footer>`;
}

// ── PARTIAL DOM UPDATES (Preserve input focus!) ────────────────
function updateFeedResults() {
  const el = document.getElementById("feed-results");
  if (!el) return;
  el.innerHTML = renderFeedListMarkup();
  bindFeedItems(el);
}
function updateCommentsContainer() {
  const el = document.getElementById("comments-container");
  const cnt = document.getElementById("cm-count");
  if (cnt) cnt.textContent = `${activeComments.length} lời nhắn`;
  if (!el || !activeId) return;
  el.innerHTML = renderCommentsMarkup(activeId);
  bindCommentDeleteButtons();
}
function updateGuestbookContainer() {
  const el = document.getElementById("guestbook-container");
  if (!el) return;
  el.innerHTML = renderGuestbookMarkup();
  el.querySelectorAll("[data-del-gb]").forEach(btn => {
    btn.addEventListener("click", () => deleteGuestbookEntry(btn.dataset.delGb));
  });
}

// ── MAIN RENDER ────────────────────────────────────────────────
function render() {
  const root = document.getElementById("app");
  if (!root) return;

  if (view === "login") {
    root.innerHTML = renderLoginView();
    bind();
    return;
  }

  const isWrite = view === "write" || view === "edit";
  let content = "";
  if (view === "write" || view === "edit") content = renderWriteView();
  else if (view === "post") content = renderPostView();
  else if (view === "guestbook") content = renderGuestbookView();
  else if (view === "about") content = renderAboutView();
  else content = renderHomeView();

  root.innerHTML = `
    ${renderMobileHeader()}
    <div class="page">
      <div class="${isWrite ? "" : "page-grid"}">
        ${!isWrite ? renderSidebar() : ""}
        <main class="${isWrite ? "write-col" : "main-col"}">${content}</main>
      </div>
    </div>
  `;

  bind();
  if (activeModal) renderModal();
}

// ── EVENT BINDING ──────────────────────────────────────────────
function bindFeedItems(scope = document) {
  scope.querySelectorAll(".post-card").forEach(card => {
    card.addEventListener("click", () => setView("post", card.dataset.postId));
  });
  scope.querySelectorAll("[data-like-id]").forEach(btn => {
    btn.addEventListener("click", e => toggleLike(btn.dataset.likeId, e));
  });
  scope.querySelectorAll("[data-hide-id]").forEach(btn => {
    btn.addEventListener("click", e => toggleHidePost(btn.dataset.hideId, e));
  });
  scope.querySelectorAll("[data-save-id]").forEach(btn => {
    btn.addEventListener("click", e => toggleSave(btn.dataset.saveId, e));
  });
  scope.querySelectorAll("#clear-filters-btn, #clear-filters-inline").forEach(btn => {
    btn.addEventListener("click", () => {
      searchQuery = "";
      activeTag = "";
      render();
    });
  });
}

function bindCommentDeleteButtons() {
  document.querySelectorAll("[data-del-cm]").forEach(btn => {
    btn.addEventListener("click", () => deleteComment(btn.dataset.postId, btn.dataset.delCm));
  });
}

function bind() {
  const on = (id, ev, fn) => document.getElementById(id)?.addEventListener(ev, fn);

  // Navigation
  document.querySelectorAll("[data-nav]").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.nav;
      if (target === "home") { searchQuery = ""; activeTag = ""; }
      setView(target);
    });
  });
  on("sb-avatar-home", "click", () => { searchQuery = ""; activeTag = ""; setView("home"); });
  on("go-home-m", "click", () => { searchQuery = ""; activeTag = ""; setView("home"); });
  on("go-back", "click", () => setView("home"));

  // Theme
  on("theme-toggle-d", "click", toggleTheme);
  on("theme-toggle-m", "click", toggleTheme);

  // Modals
  on("open-zalo-d", "click", () => openModal("zalo"));
  on("open-zalo-m", "click", () => openModal("zalo"));
  on("about-zalo-btn", "click", () => openModal("zalo"));
  on("open-donate-d", "click", () => openModal("donate"));
  on("open-donate-m", "click", () => openModal("donate"));
  on("pv-cafe-btn", "click", () => openModal("donate"));
  on("about-donate-btn", "click", () => openModal("donate"));

  // Auth
  on("go-login-d", "click", () => setView("login"));
  on("go-login-m", "click", () => setView("login"));
  on("back-from-login", "click", () => setView("home"));
  on("go-logout-d", "click", async () => { await signOut(auth); toast("Đã đăng xuất"); setView("home"); });
  on("login-btn", "click", doLogin);
  on("inp-pw", "keydown", e => { if (e.key === "Enter") doLogin(); });

  // Write / Edit entry
  const startNewPost = () => {
    draft = loadDraft();
    editId = null;
    editorTab = "write";
    setView("write");
  };
  on("go-write-d", "click", startNewPost);
  on("go-write-m", "click", startNewPost);

  // Tags
  document.querySelectorAll("[data-tag]").forEach(btn => {
    btn.addEventListener("click", () => {
      const t = btn.dataset.tag;
      activeTag = activeTag === t ? "" : t;
      if (view !== "home" && view !== "saved") setView("home");
      else render();
    });
  });

  // Sort
  document.querySelectorAll("[data-sort]").forEach(btn => {
    btn.addEventListener("click", () => {
      sortBy = btn.dataset.sort;
      document.querySelectorAll("[data-sort]").forEach(b => b.classList.toggle("active", b === btn));
      updateFeedResults();
    });
  });

  // Live search (no full page re-render!)
  const searchEl = document.getElementById("search-input");
  if (searchEl) {
    searchEl.addEventListener("input", e => {
      searchQuery = e.target.value;
      updateFeedResults();
    });
  }
  on("search-clear-btn", "click", () => {
    searchQuery = "";
    render();
    document.getElementById("search-input")?.focus();
  });

  // Feed cards & actions
  bindFeedItems();

  // Post view actions
  on("pv-like-btn", "click", e => toggleLike(e.currentTarget.dataset.likeId, e));
  on("pv-save-btn", "click", e => toggleSave(e.currentTarget.dataset.saveId, e));
  document.querySelectorAll("[data-share-id]").forEach(btn => {
    btn.addEventListener("click", () => copyText(getPostUrl(btn.dataset.shareId), "Đã sao chép đường dẫn bài viết"));
  });
  document.querySelectorAll(".nav-post-card").forEach(card => {
    card.addEventListener("click", () => setView("post", card.dataset.postId));
  });
  on("go-edit", "click", e => {
    const p = posts.find(x => x.id === e.currentTarget.dataset.id);
    if (!p) return;
    draft = {
      title: p.title || "",
      content: p.content || "",
      tags: p.tags || "",
      images: Array.isArray(p.images) ? [...p.images] : [],
      pinned: Boolean(p.pinned),
      hidden: Boolean(p.hidden)
    };
    editId = p.id;
    editorTab = "write";
    setView("edit");
  });
  on("go-hide", "click", e => toggleHidePost(e.currentTarget.dataset.id, e));
  on("go-delete", "click", e => deletePost(e.currentTarget.dataset.id));

  // Image lightbox click handlers inside post body
  const pvBody = document.getElementById("pv-body");
  if (pvBody) {
    pvBody.querySelectorAll(".post-img").forEach(img => {
      img.addEventListener("click", () => openLightbox([img.dataset.singleSrc || img.src], 0));
    });
    pvBody.querySelectorAll(".img-grid").forEach(grid => {
      let urls = [];
      try { urls = JSON.parse(grid.dataset.urls || "[]"); } catch {}
      grid.querySelectorAll(".gi").forEach(cell => {
        cell.addEventListener("click", () => openLightbox(urls, Number(cell.dataset.idx || 0)));
      });
    });
  }

  // Comments
  on("cm-submit", "click", e => submitComment(e.currentTarget.dataset.postId));
  bindCommentDeleteButtons();

  // Guestbook
  on("gb-submit", "click", submitGuestbook);
  document.querySelectorAll("[data-del-gb]").forEach(btn => {
    btn.addEventListener("click", () => deleteGuestbookEntry(btn.dataset.delGb));
  });

  // Editor bindings
  if (view === "write" || view === "edit") {
    renderPreviews();
    document.querySelectorAll("[data-ed-tab]").forEach(tab => {
      tab.addEventListener("click", () => {
        editorTab = tab.dataset.edTab;
        render();
      });
    });
    document.querySelectorAll("[data-fmt]").forEach(btn => {
      btn.addEventListener("click", () => {
        const type = btn.dataset.fmt;
        if (type === "bold") wrapSelection("**", "**", "chữ đậm");
        else if (type === "italic") wrapSelection("*", "*", "chữ nghiêng");
        else if (type === "h2") insertAtCursor("\n## Tiêu đề mục\n");
        else if (type === "quote") insertAtCursor("\n> Câu trích dẫn đáng nhớ…\n");
        else if (type === "hr") insertAtCursor("\n---\n");
      });
    });
    on("img-file-input", "change", e => {
      if (e.target.files?.length) handleImages(e.target.files);
      e.target.value = "";
    });
    on("img-grid-input", "change", e => {
      if (e.target.files?.length) handleGridImages(e.target.files);
      e.target.value = "";
    });
    const titleEl = document.getElementById("inp-title");
    if (titleEl) {
      const resize = () => { titleEl.style.height = "auto"; titleEl.style.height = titleEl.scrollHeight + "px"; };
      resize();
      titleEl.addEventListener("input", () => {
        resize();
        draft.title = titleEl.value;
        scheduleDraftSave();
      });
    }
    const tagsEl = document.getElementById("inp-tags");
    if (tagsEl) {
      tagsEl.addEventListener("input", () => { draft.tags = tagsEl.value; scheduleDraftSave(); });
    }
    const pinEl = document.getElementById("inp-pin");
    if (pinEl) {
      pinEl.addEventListener("change", () => { draft.pinned = pinEl.checked; scheduleDraftSave(); });
    }
    const hideEl = document.getElementById("inp-hide");
    if (hideEl) {
      hideEl.addEventListener("change", () => { draft.hidden = hideEl.checked; scheduleDraftSave(); });
    }
    const contentEl = document.getElementById("inp-content");
    if (contentEl) {
      contentEl.addEventListener("input", () => {
        draft.content = contentEl.value;
        scheduleDraftSave();
        updateEditorWordStats();
      });
    }
    on("cancel-write", "click", () => { editId = null; editorTab = "write"; setView("home"); });
    on("publish-btn", "click", async () => {
      if (!draft.title.trim() || !draft.content.trim()) {
        toast("Vui lòng nhập đầy đủ tiêu đề và nội dung.", "error");
        return;
      }
      const btn = document.getElementById("publish-btn");
      if (btn) { btn.disabled = true; btn.textContent = "Đang lưu…"; }
      try {
        await savePost();
      } catch (err) {
        toast("Lỗi đăng bài: " + err.message, "error");
        if (btn) { btn.disabled = false; btn.textContent = editId ? "Lưu thay đổi" : "Đăng bài"; }
      }
    });
  }
}

// ── GLOBAL KEYBOARD SHORTCUTS ──────────────────────────────────
document.addEventListener("keydown", e => {
  if (document.getElementById("lbx-el")) {
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") navLightbox(-1);
    if (e.key === "ArrowRight") navLightbox(1);
    return;
  }
  if (e.key === "Escape" && activeModal) {
    closeModal();
    return;
  }
  const tag = (document.activeElement?.tagName || "").toLowerCase();
  if (e.key === "/" && tag !== "input" && tag !== "textarea" && (view === "home" || view === "saved")) {
    e.preventDefault();
    document.getElementById("search-input")?.focus();
  }
});

// ── BOOT ───────────────────────────────────────────────────────
parseInitialRoute();
if (view === "guestbook") subscribeGuestbook();
render();
