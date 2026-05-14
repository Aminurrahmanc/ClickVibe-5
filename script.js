// ============================================
// ClickVibe - Earning App
// Firebase + Vanilla JS
// ============================================

// ============ CONSTANTS ============
const COINS_PER_BDT     = 100;
const MIN_WITHDRAW_BDT  = 500;
const TASK_WATCH_SECONDS = 30;
const STREAK_BONUSES    = [5, 10, 15, 25, 40, 60, 100];

const LEVELS = [
  { name: 'Bronze',   minCoins: 0,      icon: '🥉' },
  { name: 'Silver',   minCoins: 5000,   icon: '🥈' },
  { name: 'Gold',     minCoins: 20000,  icon: '🥇' },
  { name: 'Platinum', minCoins: 50000,  icon: '💎' },
  { name: 'Diamond',  minCoins: 100000, icon: '👑' },
];

const SPIN_SEGMENTS = [
  { label: '5',   value: 5,   color: '#7c3aed' },
  { label: '10',  value: 10,  color: '#8b5cf6' },
  { label: '20',  value: 20,  color: '#a78bfa' },
  { label: '50',  value: 50,  color: '#6d28d9' },
  { label: '2',   value: 2,   color: '#c4b5fd' },
  { label: '100', value: 100, color: '#5b21b6' },
  { label: '15',  value: 15,  color: '#7c3aed' },
  { label: '1',   value: 1,   color: '#ddd6fe' },
];

const ACHIEVEMENTS = [
  { id: 'first_task', name: 'First Task',      desc: 'Complete 1 task',    icon: '⭐', target: 1,     type: 'tasks'      },
  { id: 'task_10',    name: 'Task Hunter',     desc: 'Complete 10 tasks',  icon: '🎯', target: 10,    type: 'tasks'      },
  { id: 'task_50',    name: 'Task Master',     desc: 'Complete 50 tasks',  icon: '🏆', target: 50,    type: 'tasks'      },
  { id: 'refer_1',    name: 'Social Start',    desc: 'Refer 1 friend',     icon: '👥', target: 1,     type: 'referrals'  },
  { id: 'refer_5',    name: 'Influencer',      desc: 'Refer 5 friends',    icon: '📣', target: 5,     type: 'referrals'  },
  { id: 'streak_7',   name: 'Week Warrior',    desc: '7-day streak',       icon: '🔥', target: 7,     type: 'streak'     },
  { id: 'coins_1k',   name: 'Coin Collector',  desc: 'Earn 1000 coins',    icon: '💰', target: 1000,  type: 'totalCoins' },
  { id: 'coins_10k',  name: 'Rich Player',     desc: 'Earn 10000 coins',   icon: '💎', target: 10000, type: 'totalCoins' },
  { id: 'spin_win',   name: 'Lucky Spinner',   desc: 'Win 100+ on spin',   icon: '🎰', target: 100,   type: 'spinWin'    },
];

const CATEGORY_INFO = {
  ads:         { label: 'Ads',     icon: '🎬' },
  survey:      { label: 'Survey',  icon: '📊' },
  social:      { label: 'Social',  icon: '📱' },
  app_install: { label: 'App',     icon: '⬇️' },
};

// ============ STATE ============
let currentUser    = null;
let userData       = null;
let tasks          = [];
let announcements  = [];
let paymentMethods = [
  { id: 'bkash',  name: 'bKash',  icon: '📱' },
  { id: 'nagad',  name: 'Nagad',  icon: '💳' },
  { id: 'rocket', name: 'Rocket', icon: '🚀' },
];
// Promo codes — also merged with Firebase settings/promoCodes
let promoCodes = { 'WELCOME50': 50, 'BONUS100': 100, 'CLICKVIBE': 200 };

let currentTab      = 'home';
let watchingTaskId  = null;
let watchTimer      = 0;
let watchInterval   = null;
let isSpinning      = false;
let spinRotation    = 0;

// ============ FIREBASE CONFIG ============
// 🔴 Replace these values with your own Firebase project config
const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT.firebaseapp.com",
  databaseURL:       "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId:         "YOUR_PROJECT",
  storageBucket:     "YOUR_PROJECT.appspot.com",
  messagingSenderId: "000000000000",
  appId:             "1:000:web:000"
};

let auth, db;
let firebaseReady = false;

// ============ INIT ============
document.addEventListener('DOMContentLoaded', () => {
  initFirebase();
  setupEventListeners();
});

function initFirebase() {
  try {
    if (typeof firebase !== 'undefined') {
      firebase.initializeApp(firebaseConfig);
      auth = firebase.auth();
      db   = firebase.database();
      firebaseReady = true;

      auth.onAuthStateChanged(user => {
        currentUser = user;
        if (user) {
          loadUserData(user.uid);
          loadTasks();
          loadSettings();
          showApp();
        } else {
          showAuth();
        }
      });
    } else {
      checkDemoMode();
    }
  } catch (e) {
    console.warn('Firebase init error:', e);
    checkDemoMode();
  }
}

function checkDemoMode() {
  const saved = localStorage.getItem('clickvibe_user');
  if (saved) {
    try {
      userData = JSON.parse(saved);
      loadDemoTasks();
      showApp();
    } catch (_) {
      localStorage.removeItem('clickvibe_user');
      showAuth();
    }
  } else {
    showAuth();
  }
}

// ============ AUTH ============
function showAuth() {
  document.getElementById('loading-screen').style.display = 'none';
  document.getElementById('auth-screen').style.display   = 'flex';
  document.getElementById('app-screen').style.display    = 'none';
}

function showApp() {
  document.getElementById('loading-screen').style.display = 'none';
  document.getElementById('auth-screen').style.display   = 'none';
  document.getElementById('app-screen').style.display    = 'block';
  switchTab('home');
  renderAll();
}

function toggleAuthMode(mode) {
  const loginBtn     = document.getElementById('login-tab');
  const registerBtn  = document.getElementById('register-tab');
  const nameField    = document.getElementById('auth-name-field');
  const referralField= document.getElementById('auth-referral-field');
  const submitBtn    = document.getElementById('auth-submit-btn');

  if (mode === 'login') {
    loginBtn.classList.add('active');
    registerBtn.classList.remove('active');
    nameField.style.display     = 'none';
    referralField.style.display = 'none';
    submitBtn.innerHTML = 'Sign In <i class="fas fa-arrow-right"></i>';
  } else {
    loginBtn.classList.remove('active');
    registerBtn.classList.add('active');
    nameField.style.display     = 'flex';
    referralField.style.display = 'flex';
    submitBtn.innerHTML = 'Create Account <i class="fas fa-arrow-right"></i>';
  }
}

async function handleAuth(e) {
  e.preventDefault();
  const email    = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const name     = document.getElementById('auth-name').value.trim();
  const referral = document.getElementById('auth-referral').value.trim().toUpperCase();
  const isLogin  = document.getElementById('login-tab').classList.contains('active');

  const btn = document.getElementById('auth-submit-btn');
  btn.disabled  = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

  try {
    if (firebaseReady) {
      if (isLogin) {
        await auth.signInWithEmailAndPassword(email, password);
        showToast('Welcome back!', 'success');
      } else {
        if (!name) { showToast('Enter your full name', 'error'); resetAuthBtn(btn, isLogin); return; }
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        await createNewUser(cred.user.uid, email, name, referral);
        showToast('Account created! 🎉', 'success');
      }
    } else {
      startDemoMode(name || 'Demo User');
    }
  } catch (err) {
    showToast(err.message || 'Auth failed', 'error');
    resetAuthBtn(btn, isLogin);
  }
}

function resetAuthBtn(btn, isLogin) {
  btn.disabled  = false;
  btn.innerHTML = isLogin
    ? 'Sign In <i class="fas fa-arrow-right"></i>'
    : 'Create Account <i class="fas fa-arrow-right"></i>';
}

function startDemoMode(name = 'Demo User') {
  userData = createDefaultUser('demo_' + Date.now(), 'demo@clickvibe.app', name);
  userData.coins      = 250;
  userData.totalCoins = 250;
  saveUserLocal();
  loadDemoTasks();
  showToast('Demo mode activated! 🚀', 'info');
  showApp();
}

async function createNewUser(uid, email, name, referralCode) {
  const newUser = createDefaultUser(uid, email, name);
  newUser.referredBy = referralCode;

  if (firebaseReady) {
    await db.ref(`users/${uid}`).set(newUser);

    // Credit referrer if valid code
    if (referralCode) {
      const usersSnap = await db.ref('users').once('value');
      if (usersSnap.exists()) {
        const all = usersSnap.val();
        for (const [ruid, rdata] of Object.entries(all)) {
          if (rdata.referralCode === referralCode && ruid !== uid) {
            await db.ref(`users/${ruid}`).update({
              coins:          (rdata.coins         || 0) + 50,
              totalCoins:     (rdata.totalCoins     || 0) + 50,
              totalReferrals: (rdata.totalReferrals || 0) + 1,
            });
            break;
          }
        }
      }
    }
  }
  userData = newUser;
}

function createDefaultUser(uid, email, name) {
  return {
    uid,
    email,
    displayName:       name || 'User',
    coins:             0,
    totalCoins:        0,
    totalTasks:        0,
    totalReferrals:    0,
    streak:            0,
    lastCheckIn:       '',
    level:             0,
    referralCode:      generateReferralCode(),
    referredBy:        '',
    withdrawPin:       '',
    banned:            false,
    createdAt:         Date.now(),
    deviceFingerprint: getDeviceFingerprint(),
    lastSpinDate:      '',
    lastScratchDate:   '',
    completedTasks:    {},
    achievements:      {},
    depositHistory:    [],
    withdrawHistory:   [],
  };
}

function generateReferralCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'CV';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function getDeviceFingerprint() {
  const raw = [navigator.userAgent, navigator.language, screen.width, screen.height].join('|');
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) - hash) + raw.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

function getTodayStr() {
  return new Date().toISOString().split('T')[0];
}

async function hashPin(pin) {
  const data        = new TextEncoder().encode(pin);
  const hashBuffer  = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ============ DATA LOADING ============
function loadUserData(uid) {
  if (!firebaseReady) return;
  db.ref(`users/${uid}`).on('value', snap => {
    if (snap.exists()) {
      userData = snap.val();
      // Check if banned
      if (userData.banned) {
        showToast('Your account has been suspended.', 'error');
        handleLogout();
        return;
      }
      renderAll();
    }
  });
}

function loadTasks() {
  if (firebaseReady) {
    db.ref('tasks').on('value', snap => {
      if (snap.exists()) {
        tasks = Object.entries(snap.val())
          .map(([id, v]) => ({ ...v, id }))
          .filter(t => t.active);
      } else {
        loadDemoTasks();
      }
      if (currentTab === 'tasks') renderTasksPage();
    });
  } else {
    loadDemoTasks();
  }
}

function loadDemoTasks() {
  tasks = [
    { id: 't1', title: 'Watch Video Ad',    description: 'Watch a 30-second ad',    category: 'ads',         reward: 10, active: true },
    { id: 't2', title: 'Quick Survey',      description: 'Answer 5 questions',      category: 'survey',      reward: 25, active: true },
    { id: 't3', title: 'Follow Instagram',  description: 'Follow sponsor page',     category: 'social',      reward: 15, active: true },
    { id: 't4', title: 'Install App',       description: 'Download and open',       category: 'app_install', reward: 50, active: true },
    { id: 't5', title: 'Watch Review',      description: 'Product review video',    category: 'ads',         reward: 12, active: true },
    { id: 't6', title: 'Share Facebook',    description: 'Share on your feed',      category: 'social',      reward: 20, active: true },
    { id: 't7', title: 'Feedback Survey',   description: 'Give us feedback',        category: 'survey',      reward: 30, active: true },
    { id: 't8', title: 'Premium App',       description: 'Install & register',      category: 'app_install', reward: 75, active: true },
  ];
  announcements = ['🎉 Welcome to ClickVibe! Complete tasks to earn coins.'];
}

function loadSettings() {
  if (!firebaseReady) return;

  db.ref('settings/announcements').on('value', snap => {
    if (snap.exists()) announcements = Object.values(snap.val());
  });

  db.ref('settings/paymentMethods').on('value', snap => {
    if (snap.exists()) paymentMethods = Object.values(snap.val());
  });

  // BUG FIX: load Firebase promo codes and merge with defaults
  db.ref('settings/promoCodes').on('value', snap => {
    if (snap.exists()) {
      const fbPromos = snap.val();
      Object.values(fbPromos).forEach(p => {
        if (p.code && p.reward) promoCodes[p.code.toUpperCase()] = p.reward;
      });
    }
  });
}

// ============ SAVE ============
function saveUser() {
  if (firebaseReady && userData && userData.uid && !userData.uid.startsWith('demo_')) {
    db.ref(`users/${userData.uid}`).set(userData).catch(err => {
      console.warn('Save to Firebase failed, saving locally:', err);
      saveUserLocal();
    });
  } else {
    saveUserLocal();
  }
}

function saveUserLocal() {
  try {
    localStorage.setItem('clickvibe_user', JSON.stringify(userData));
  } catch (_) {}
}

// ============ LEVEL & ACHIEVEMENTS ============
function checkLevel() {
  let newLevel = 0;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if ((userData.totalCoins || 0) >= LEVELS[i].minCoins) { newLevel = i; break; }
  }
  userData.level = newLevel;
}

function checkAchievements() {
  if (!userData.achievements) userData.achievements = {};
  ACHIEVEMENTS.forEach(a => {
    if (userData.achievements[a.id]) return;
    let val = 0;
    if      (a.type === 'tasks')      val = userData.totalTasks      || 0;
    else if (a.type === 'referrals')  val = userData.totalReferrals  || 0;
    else if (a.type === 'streak')     val = userData.streak          || 0;
    else if (a.type === 'totalCoins') val = userData.totalCoins      || 0;
    if (val >= a.target) {
      userData.achievements[a.id] = true;
      showToast(`Achievement unlocked: ${a.name} ${a.icon}`, 'success');
    }
  });
}

// ============ NAVIGATION ============
function setupEventListeners() {
  document.getElementById('login-tab')?.addEventListener('click',  () => toggleAuthMode('login'));
  document.getElementById('register-tab')?.addEventListener('click', () => toggleAuthMode('register'));
  document.getElementById('auth-form')?.addEventListener('submit',  handleAuth);
  document.getElementById('demo-btn')?.addEventListener('click',   () => startDemoMode());

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // BUG FIX: close modal only when clicking the dark overlay, not the content
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') hideModal();
  });
}

function switchTab(tab) {
  currentTab = tab;

  // Stop watching task when leaving tasks page
  if (tab !== 'tasks' && watchingTaskId) {
    clearInterval(watchInterval);
    watchingTaskId = null;
    watchTimer     = 0;
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  document.getElementById(`page-${tab}`)?.classList.add('active');
  document.querySelector(`.nav-item[data-tab="${tab}"]`)?.classList.add('active');

  renderPage(tab);
}

function renderAll() {
  if (!userData) return;
  renderPage(currentTab);
}

function renderPage(tab) {
  if (!userData) return;
  switch (tab) {
    case 'home':    renderHomePage();    break;
    case 'tasks':   renderTasksPage();   break;
    case 'refer':   renderReferPage();   break;
    case 'wallet':  renderWalletPage();  break;
    case 'profile': renderProfilePage(); break;
  }
}

// ============ HOME PAGE ============
function renderHomePage() {
  if (!userData) return;
  const level      = LEVELS[userData.level] || LEVELS[0];
  const nextLevel  = LEVELS[(userData.level || 0) + 1];
  const balanceBDT = ((userData.coins || 0) / COINS_PER_BDT).toFixed(2);
  const todayStr   = getTodayStr();
  const checkedIn  = userData.lastCheckIn === todayStr;

  const html = `
    <div class="page-header animate-slide-up">
      <div class="page-header-top">
        <div>
          <p class="page-subtitle">Hello, ${escapeHtml((userData.displayName || 'User').split(' ')[0])} ✨</p>
          <h1 class="page-title">Dashboard</h1>
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          <div class="header-badge streak glass">
            <i class="fas fa-fire"></i> ${userData.streak || 0} Days
          </div>
          <div class="header-avatar">${level.icon}</div>
        </div>
      </div>
    </div>

    ${announcements.length ? `
      <div class="announcement glass-strong animate-slide-up">
        <span class="announcement-icon">📢</span>
        <span class="announcement-text">${escapeHtml(announcements[0])}</span>
      </div>
    ` : ''}

    <div class="balance-card animate-slide-up delay-1">
      <div class="balance-header">
        <div>
          <div class="balance-label">Total Balance</div>
          <div class="balance-amount">${(userData.coins || 0).toLocaleString()}</div>
          <div class="balance-bdt">coins ≈ ৳${balanceBDT}</div>
          <div style="margin-top:8px;display:flex;align-items:center;gap:6px;">
            <span style="background:rgba(255,255,255,0.15);padding:3px 8px;border-radius:20px;font-size:10px;">
              ${level.icon} ${level.name}
            </span>
            ${nextLevel ? `<span style="font-size:9px;opacity:0.3;">${nextLevel.minCoins - (userData.totalCoins || 0)} to ${nextLevel.name}</span>` : ''}
          </div>
        </div>
        <div class="balance-icon animate-float">💰</div>
      </div>
      <div class="balance-stats">
        <div class="balance-stat">
          <div class="balance-stat-label">Tasks Done</div>
          <div class="balance-stat-value">${userData.totalTasks || 0}</div>
        </div>
        <div class="balance-stat">
          <div class="balance-stat-label">Referrals</div>
          <div class="balance-stat-value">${userData.totalReferrals || 0}</div>
        </div>
        <div class="balance-stat">
          <div class="balance-stat-label">Level</div>
          <div class="balance-stat-value">${level.name}</div>
        </div>
      </div>
    </div>

    <div class="card glass-strong animate-slide-up delay-2">
      <div class="card-header">
        <div class="card-title">
          <div class="card-icon"><i class="fas fa-calendar-check"></i></div>
          Daily Check-in
        </div>
        ${checkedIn
          ? '<span class="task-btn success"><i class="fas fa-circle-check"></i> Done!</span>'
          : '<button class="task-btn primary" onclick="handleCheckIn()">Claim</button>'
        }
      </div>
      <div class="streak-grid">
        ${STREAK_BONUSES.map((bonus, i) => {
          const streak  = userData.streak || 0;
          const isDone  = i < streak;
          const isToday = i === streak && !checkedIn;
          return `<div class="streak-day ${isDone ? 'done' : isToday ? 'today animate-pulse' : 'locked neu-inset'}">
            <span>D${i + 1}</span>
            <span>${bonus}</span>
          </div>`;
        }).join('')}
      </div>
    </div>

    <div class="section-header animate-slide-up delay-3">
      <h3 class="section-title">Quick Earn</h3>
    </div>
    <div class="quick-actions animate-slide-up delay-3">
      <button class="quick-action glass-strong" onclick="switchTab('tasks')">
        <div class="quick-action-icon"><i class="fas fa-bolt"></i></div>
        <span class="quick-action-label">Tasks</span>
      </button>
      <button class="quick-action glass-strong" onclick="showModal('spin')">
        <div class="quick-action-icon"><i class="fas fa-gift"></i></div>
        <span class="quick-action-label">Spin</span>
      </button>
      <button class="quick-action glass-strong" onclick="showModal('scratch')">
        <div class="quick-action-icon"><i class="fas fa-ticket"></i></div>
        <span class="quick-action-label">Scratch</span>
      </button>
      <button class="quick-action glass-strong" onclick="switchTab('refer')">
        <div class="quick-action-icon"><i class="fas fa-users"></i></div>
        <span class="quick-action-label">Refer</span>
      </button>
    </div>

    ${nextLevel ? `
      <div class="card glass-strong animate-slide-up">
        <div class="card-header">
          <div class="card-title">
            <div class="card-icon"><i class="fas fa-crown"></i></div>
            Level Progress
          </div>
          <span style="font-size:11px;font-weight:700;color:var(--accent);">${level.icon} ${level.name}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${Math.min(100, ((userData.totalCoins || 0) / nextLevel.minCoins) * 100)}%"></div>
        </div>
        <p style="font-size:10px;color:#9ca3af;margin-top:8px;">
          ${(userData.totalCoins || 0).toLocaleString()} / ${nextLevel.minCoins.toLocaleString()} coins to ${nextLevel.icon} ${nextLevel.name}
        </p>
      </div>
    ` : `
      <div class="card glass-strong animate-slide-up">
        <div class="card-title" style="justify-content:center;padding:8px 0;">
          <span style="font-size:20px;">👑</span>
          <span style="font-size:14px;font-weight:700;color:var(--accent);">Max Level Reached!</span>
        </div>
      </div>
    `}
  `;

  document.getElementById('page-home').innerHTML = html;
}

function handleCheckIn() {
  if (!userData) return;
  const today = getTodayStr();
  if (userData.lastCheckIn === today) { showToast('Already checked in today!', 'info'); return; }

  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  let streak = (userData.lastCheckIn === yesterday) ? (userData.streak || 0) : 0;
  if (streak >= 7) streak = 0;
  const bonus = STREAK_BONUSES[streak] || 5;
  streak += 1;

  userData.coins      = (userData.coins      || 0) + bonus;
  userData.totalCoins = (userData.totalCoins || 0) + bonus;
  userData.streak     = streak;
  userData.lastCheckIn= today;

  checkLevel();
  checkAchievements();
  saveUser();

  showToast(`+${bonus} coins! Day ${streak} streak 🔥`, 'success');
  renderHomePage();
}

// ============ TASKS PAGE ============
let taskFilter = 'all';

function renderTasksPage() {
  if (!userData) return;
  const filtered = taskFilter === 'all' ? tasks : tasks.filter(t => t.category === taskFilter);

  const html = `
    <div class="page-header animate-slide-up">
      <h1 class="page-title">Tasks</h1>
      <p class="page-subtitle">Complete tasks, earn coins 💰</p>
    </div>

    <div class="stats-grid animate-slide-up delay-1">
      <div class="stat-card glass-strong">
        <div class="stat-value green">${filtered.filter(t => !userData.completedTasks?.[t.id]).length}</div>
        <div class="stat-label">Available</div>
      </div>
      <div class="stat-card glass-strong">
        <div class="stat-value">${userData.totalTasks || 0}</div>
        <div class="stat-label">Completed</div>
      </div>
      <div class="stat-card glass-strong">
        <div class="stat-value" style="color:var(--accent)">${userData.coins || 0}</div>
        <div class="stat-label">Coins</div>
      </div>
    </div>

    <div class="filter-tabs no-scrollbar animate-slide-up delay-2">
      <button class="filter-tab glass ${taskFilter === 'all'         ? 'active' : ''}" onclick="setTaskFilter('all')">
        <i class="fas fa-bolt"></i> All
      </button>
      <button class="filter-tab glass ${taskFilter === 'ads'         ? 'active' : ''}" onclick="setTaskFilter('ads')">
        🎬 Ads
      </button>
      <button class="filter-tab glass ${taskFilter === 'survey'      ? 'active' : ''}" onclick="setTaskFilter('survey')">
        📊 Survey
      </button>
      <button class="filter-tab glass ${taskFilter === 'social'      ? 'active' : ''}" onclick="setTaskFilter('social')">
        📱 Social
      </button>
      <button class="filter-tab glass ${taskFilter === 'app_install' ? 'active' : ''}" onclick="setTaskFilter('app_install')">
        ⬇️ Apps
      </button>
    </div>

    <div class="animate-slide-up delay-3">
      ${filtered.length === 0
        ? `<div class="card glass-strong empty-state">
             <div class="empty-state-icon">📋</div>
             <div class="empty-state-text">No tasks available in this category</div>
           </div>`
        : filtered.map(task => renderTaskItem(task)).join('')
      }
    </div>
  `;

  document.getElementById('page-tasks').innerHTML = html;
}

function renderTaskItem(task) {
  const done       = !!(userData.completedTasks?.[task.id]);
  const isWatching = watchingTaskId === task.id;
  const canClaim   = isWatching && watchTimer === 0;
  const catInfo    = CATEGORY_INFO[task.category] || { label: task.category, icon: '📋' };

  let btnHtml;
  if (done) {
    btnHtml = `<span class="task-btn success"><i class="fas fa-circle-check"></i> Done</span>`;
  } else if (canClaim) {
    btnHtml = `<button class="task-btn" style="background:var(--earn);color:white;" onclick="claimTask('${task.id}', ${task.reward})">
                 <i class="fas fa-coins"></i> Claim!
               </button>`;
  } else if (isWatching) {
    btnHtml = `<span class="task-btn watching"><i class="fas fa-spinner fa-spin"></i> ${watchTimer}s</span>`;
  } else {
    btnHtml = `<button class="task-btn primary" onclick="startTask('${task.id}')">
                 Start <i class="fas fa-chevron-right"></i>
               </button>`;
  }

  return `
    <div class="task-item glass-strong" style="${done ? 'opacity:0.55;' : ''}">
      <div class="task-icon">${catInfo.icon}</div>
      <div class="task-content">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-desc">${escapeHtml(task.description)}</div>
        <div class="task-meta">
          <span class="task-tag neu-inset">${catInfo.label}</span>
          <span style="font-size:9px;color:#9ca3af;"><i class="fas fa-clock"></i> ${TASK_WATCH_SECONDS}s</span>
        </div>
        ${isWatching && watchTimer > 0 ? `
          <div class="task-timer">
            <div class="timer-bar">
              <div class="timer-fill" style="width:${((TASK_WATCH_SECONDS - watchTimer) / TASK_WATCH_SECONDS) * 100}%"></div>
            </div>
          </div>
        ` : ''}
      </div>
      <div class="task-right">
        <div class="task-reward">+${task.reward}</div>
        ${btnHtml}
      </div>
    </div>
  `;
}

function setTaskFilter(filter) {
  taskFilter = filter;
  renderTasksPage();
}

function startTask(taskId) {
  // BUG FIX: allow starting new task if previous one was left without claiming
  if (userData.completedTasks?.[taskId]) return;

  if (watchingTaskId && watchingTaskId !== taskId) {
    // Cancel previous watch silently
    clearInterval(watchInterval);
    watchingTaskId = null;
    watchTimer     = 0;
  }

  watchingTaskId = taskId;
  watchTimer     = TASK_WATCH_SECONDS;

  clearInterval(watchInterval);
  watchInterval = setInterval(() => {
    watchTimer--;
    renderTasksPage();
    if (watchTimer <= 0) clearInterval(watchInterval);
  }, 1000);

  renderTasksPage();
}

function claimTask(taskId, reward) {
  if (!userData || userData.completedTasks?.[taskId]) return;
  if (watchingTaskId !== taskId || watchTimer > 0) return; // BUG FIX: must finish watching

  if (!userData.completedTasks) userData.completedTasks = {};
  userData.completedTasks[taskId] = true;
  userData.coins      = (userData.coins      || 0) + reward;
  userData.totalCoins = (userData.totalCoins || 0) + reward;
  userData.totalTasks = (userData.totalTasks || 0) + 1;

  watchingTaskId = null;
  watchTimer     = 0;
  clearInterval(watchInterval);

  checkLevel();
  checkAchievements();
  saveUser();

  showToast(`+${reward} coins earned! 💰`, 'success');
  renderTasksPage();
}

// ============ REFER PAGE ============
function renderReferPage() {
  if (!userData) return;

  const tiers = [
    { level: 1, friends: '1–5',  bonus: '10%' },
    { level: 2, friends: '6–15', bonus: '15%' },
    { level: 3, friends: '16–50',bonus: '20%' },
    { level: 4, friends: '50+',  bonus: '25%' },
  ];

  const refs        = userData.totalReferrals || 0;
  const currentTier = refs <= 5 ? 1 : refs <= 15 ? 2 : refs <= 50 ? 3 : 4;

  const html = `
    <div class="page-header animate-slide-up">
      <h1 class="page-title">Invite &amp; Earn</h1>
      <p class="page-subtitle">Share with friends, earn together ✨</p>
    </div>

    <div class="referral-hero animate-slide-up delay-1">
      <div class="referral-icon">🎁</div>
      <div class="referral-title">Earn 50 Coins</div>
      <div class="referral-subtitle">For every friend who joins &amp; completes a task</div>
      <div class="referral-code-box">
        <div class="referral-code">${userData.referralCode}</div>
        <button class="copy-btn" id="copy-btn" onclick="copyReferralCode()">
          <i class="fas fa-copy"></i>
        </button>
      </div>
      <button class="share-btn" onclick="shareReferral()">
        <i class="fas fa-share-nodes"></i> Share Invite Link
      </button>
    </div>

    <div class="stats-grid animate-slide-up delay-2">
      <div class="stat-card glass-strong">
        <div class="stat-icon"><i class="fas fa-users"></i></div>
        <div class="stat-value">${refs}</div>
        <div class="stat-label">Friends</div>
      </div>
      <div class="stat-card glass-strong">
        <div class="stat-icon"><i class="fas fa-coins"></i></div>
        <div class="stat-value green">${refs * 50}</div>
        <div class="stat-label">Coins Earned</div>
      </div>
      <div class="stat-card glass-strong">
        <div class="stat-icon"><i class="fas fa-arrow-trend-up"></i></div>
        <div class="stat-value">${tiers[currentTier - 1].bonus}</div>
        <div class="stat-label">Commission</div>
      </div>
    </div>

    <div class="section-header animate-slide-up delay-3">
      <h3 class="section-title"><i class="fas fa-crown" style="color:var(--accent);margin-right:6px;"></i> Referral Tiers</h3>
    </div>
    <div class="animate-slide-up delay-3">
      ${tiers.map(t => `
        <div class="tier-item ${t.level === currentTier ? 'active' : 'glass-strong'}">
          <div class="tier-icon">L${t.level}</div>
          <div class="tier-content">
            <div class="tier-name">Level ${t.level} ${t.level === currentTier ? '<span style="font-size:9px;opacity:0.5;margin-left:6px;">← You</span>' : ''}</div>
            <div class="tier-desc">${t.friends} friends</div>
          </div>
          <div class="tier-bonus">${t.bonus}</div>
        </div>
      `).join('')}
    </div>

    <div class="card glass-strong animate-slide-up" style="margin-top:16px;">
      <h3 class="card-title" style="margin-bottom:16px;">How it Works</h3>
      ${[
        { step:'1', title:'Share Your Code', desc:'Send your unique referral code' },
        { step:'2', title:'Friend Signs Up',  desc:'They register using your code'  },
        { step:'3', title:'Both Earn!',       desc:'You both get bonus coins'        },
      ].map(s => `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
          <div style="width:36px;height:36px;border-radius:12px;background:linear-gradient(135deg,var(--accent),#9333ea);color:white;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;">${s.step}</div>
          <div>
            <div style="font-size:13px;font-weight:600;color:#374151;">${s.title}</div>
            <div style="font-size:10px;color:#9ca3af;">${s.desc}</div>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('page-refer').innerHTML = html;
}

function copyReferralCode() {
  if (!userData) return;
  navigator.clipboard?.writeText(userData.referralCode).catch(() => {});
  const btn = document.getElementById('copy-btn');
  if (!btn) return;
  btn.classList.add('copied');
  btn.innerHTML = '<i class="fas fa-check"></i>';
  showToast('Code copied! 📋', 'success');
  setTimeout(() => {
    btn.classList.remove('copied');
    btn.innerHTML = '<i class="fas fa-copy"></i>';
  }, 2000);
}

function shareReferral() {
  if (!userData) return;
  const text = `Join ClickVibe and earn money! Use my referral code: ${userData.referralCode}`;
  if (navigator.share) {
    navigator.share({ title: 'ClickVibe', text }).catch(() => {});
  } else {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast('Invite link copied!', 'success');
  }
}

// ============ WALLET PAGE ============
function renderWalletPage() {
  if (!userData) return;
  const balanceBDT = ((userData.coins || 0) / COINS_PER_BDT).toFixed(2);

  const allHistory = [
    ...(userData.depositHistory  || []).map(d => ({ ...d, kind: 'deposit'  })),
    ...(userData.withdrawHistory || []).map(w => ({ ...w, kind: 'withdraw' })),
  ].sort((a, b) => b.createdAt - a.createdAt).slice(0, 15);

  const html = `
    <div class="page-header animate-slide-up">
      <div class="page-header-top">
        <div>
          <h1 class="page-title">Wallet</h1>
          <p class="page-subtitle">Deposit, withdraw &amp; history</p>
        </div>
        <div class="header-badge glass" style="color:var(--earn);">
          <i class="fas fa-shield-halved"></i> ${userData.withdrawPin ? 'PIN Set' : 'No PIN'}
        </div>
      </div>
    </div>

    <div class="wallet-cards animate-slide-up delay-1">
      <div class="wallet-card-primary">
        <div class="wallet-label"><i class="fas fa-coins"></i> Coins</div>
        <div class="wallet-value">${(userData.coins || 0).toLocaleString()}</div>
        <div class="wallet-sub">≈ ৳${balanceBDT}</div>
      </div>
      <div class="wallet-card-secondary glass-strong">
        <div class="wallet-label" style="color:#9ca3af;"><i class="fas fa-wallet"></i> BDT Value</div>
        <div class="wallet-value" style="color:#1f2937;">৳${balanceBDT}</div>
        <div class="wallet-sub" style="color:#9ca3af;">${COINS_PER_BDT} coins = ৳1</div>
      </div>
    </div>

    <div class="wallet-actions animate-slide-up delay-2">
      <button class="wallet-btn primary neu-btn" onclick="showModal('deposit')">
        <i class="fas fa-arrow-down"></i> Deposit
      </button>
      <button class="wallet-btn secondary glass-strong neu-btn" onclick="showModal('withdraw')">
        <i class="fas fa-arrow-up" style="color:var(--accent);"></i> Withdraw
      </button>
    </div>

    <div class="quick-btns animate-slide-up">
      <button class="quick-btn glass-strong" onclick="showModal('setpin')">
        🔒 ${userData.withdrawPin ? 'Change' : 'Set'} PIN
      </button>
      <button class="quick-btn glass-strong" onclick="showModal('promo')">
        🎟️ Promo Code
      </button>
    </div>

    <div class="section-header animate-slide-up">
      <h3 class="section-title">Transaction History</h3>
    </div>
    ${allHistory.length === 0
      ? `<div class="card glass-strong empty-state">
           <div class="empty-state-icon">📭</div>
           <div class="empty-state-text">No transactions yet</div>
         </div>`
      : allHistory.map(h => `
        <div class="history-item glass-strong">
          <div class="history-icon ${h.kind}">
            <i class="fas fa-arrow-${h.kind === 'deposit' ? 'down' : 'up'}"></i>
          </div>
          <div class="history-content">
            <div class="history-title">${h.kind === 'deposit' ? 'Deposit' : 'Withdrawal'} — ${escapeHtml(h.method || '')}</div>
            <div class="history-date">${new Date(h.createdAt).toLocaleDateString()}</div>
          </div>
          <div class="history-right">
            <div class="history-amount ${h.kind}">৳${h.kind === 'deposit' ? h.amount : h.amountBDT}</div>
            <div class="history-status ${h.status || 'pending'}">
              <i class="fas fa-${h.status === 'approved' ? 'circle-check' : h.status === 'rejected' ? 'circle-xmark' : 'clock'}"></i>
              ${h.status || 'pending'}
            </div>
          </div>
        </div>
      `).join('')}
  `;

  document.getElementById('page-wallet').innerHTML = html;
}

// ============ PROFILE PAGE ============
function renderProfilePage() {
  if (!userData) return;
  const level     = LEVELS[userData.level || 0] || LEVELS[0];
  const nextLevel = LEVELS[(userData.level || 0) + 1];

  const html = `
    <div class="profile-header animate-slide-up">
      <div class="profile-avatar">
        <div class="profile-avatar-img">${level.icon}</div>
        <div class="profile-badge"><i class="fas fa-shield-halved"></i></div>
      </div>
      <div class="profile-info">
        <div class="profile-name">${escapeHtml(userData.displayName || 'User')}</div>
        <div class="profile-email">${escapeHtml(userData.email || '')}</div>
        <div class="profile-tags">
          <span class="profile-tag level glass"><i class="fas fa-star" style="font-size:7px;color:var(--accent);"></i> ${level.name}</span>
          <span class="profile-tag pro"><i class="fas fa-award" style="font-size:7px;"></i> Lv.${(userData.level || 0) + 1}</span>
        </div>
      </div>
    </div>

    <div class="card glass-strong animate-slide-up delay-1">
      <div class="card-header">
        <div class="card-title">
          <div class="card-icon"><i class="fas fa-users"></i></div>
          Referral Code
        </div>
      </div>
      <div style="display:flex;gap:8px;">
        <div style="flex:1;background:rgba(124,58,237,0.05);border:1px solid rgba(124,58,237,0.1);border-radius:16px;padding:12px 16px;font-family:monospace;font-size:15px;font-weight:700;letter-spacing:0.2em;color:var(--accent);text-align:center;">
          ${userData.referralCode}
        </div>
        <button style="width:48px;height:48px;border-radius:16px;border:none;background:rgba(124,58,237,0.08);color:var(--accent);font-size:14px;cursor:pointer;" onclick="copyReferralCode()">
          <i class="fas fa-copy"></i>
        </button>
      </div>
      <p style="font-size:10px;color:#9ca3af;text-align:center;margin-top:8px;">Share this code — earn 50 coins per referral!</p>
    </div>

    ${nextLevel ? `
      <div class="card glass-strong animate-slide-up delay-2">
        <div class="card-header">
          <div class="card-title">
            <div class="card-icon"><i class="fas fa-crown"></i></div>
            ${level.icon} ${level.name}
          </div>
          <span style="font-size:10px;color:#9ca3af;">Next: ${nextLevel.icon} ${nextLevel.name}</span>
        </div>
        <div class="progress-bar" style="height:10px;">
          <div class="progress-fill" style="width:${Math.min(100, ((userData.totalCoins || 0) / nextLevel.minCoins) * 100)}%"></div>
        </div>
        <p style="font-size:10px;color:#9ca3af;margin-top:8px;">
          ${(userData.totalCoins || 0).toLocaleString()} / ${nextLevel.minCoins.toLocaleString()} coins
        </p>
      </div>
    ` : ''}

    <div class="stats-grid animate-slide-up delay-3">
      <div class="stat-card glass-strong">
        <div class="stat-icon"><i class="fas fa-bolt"></i></div>
        <div class="stat-value">${userData.totalTasks || 0}</div>
        <div class="stat-label">Tasks</div>
      </div>
      <div class="stat-card glass-strong">
        <div class="stat-icon"><i class="fas fa-fire"></i></div>
        <div class="stat-value">${userData.streak || 0}d</div>
        <div class="stat-label">Streak</div>
      </div>
      <div class="stat-card glass-strong">
        <div class="stat-icon"><i class="fas fa-users"></i></div>
        <div class="stat-value">${userData.totalReferrals || 0}</div>
        <div class="stat-label">Referrals</div>
      </div>
    </div>

    <div class="section-header animate-slide-up">
      <h3 class="section-title"><i class="fas fa-trophy" style="color:var(--accent);margin-right:6px;"></i> Achievements</h3>
      <span style="font-size:10px;color:#9ca3af;">
        ${ACHIEVEMENTS.filter(a => userData.achievements?.[a.id]).length}/${ACHIEVEMENTS.length}
      </span>
    </div>
    <div class="achievements-grid animate-slide-up">
      ${ACHIEVEMENTS.map(a => `
        <div class="achievement-item glass ${userData.achievements?.[a.id] ? 'unlocked' : 'locked'}">
          <div class="achievement-icon">${a.icon}</div>
          <div class="achievement-name">${a.name}</div>
          <div class="achievement-desc">${a.desc}</div>
        </div>
      `).join('')}
    </div>

    <button class="logout-btn glass-strong" onclick="handleLogout()">
      <i class="fas fa-right-from-bracket"></i> Sign Out
    </button>

    <p class="version-text">ClickVibe v1.0.0</p>
  `;

  document.getElementById('page-profile').innerHTML = html;
}

function handleLogout() {
  clearInterval(watchInterval);
  if (firebaseReady && auth) auth.signOut();
  userData        = null;
  currentUser     = null;
  tasks           = [];
  announcements   = [];
  watchingTaskId  = null;
  taskFilter      = 'all';
  localStorage.removeItem('clickvibe_user');
  showToast('Signed out', 'info');
  showAuth();
}

// ============ MODALS ============
function showModal(type) {
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  let html = '';

  if (type === 'deposit') {
    html = `
      <h3 class="modal-title">💳 Deposit</h3>
      <p class="modal-subtitle">Add funds to your account</p>
      <input type="number" class="modal-input" id="dep-amount" placeholder="Amount (BDT)" min="1">
      <select class="modal-select" id="dep-method">
        <option value="">Select Payment Method</option>
        ${paymentMethods.map(m => `<option value="${escapeHtml(m.name)}">${m.icon} ${escapeHtml(m.name)}</option>`).join('')}
      </select>
      <input type="text" class="modal-input" id="dep-txn" placeholder="Transaction ID">
      <input type="tel" class="modal-input" id="dep-phone" placeholder="Phone Number">
      <button class="modal-btn" onclick="submitDeposit()">Submit Deposit</button>
    `;
  } else if (type === 'withdraw') {
    const balanceBDT = ((userData.coins || 0) / COINS_PER_BDT).toFixed(2);
    html = `
      <h3 class="modal-title">💸 Withdraw</h3>
      <p class="modal-subtitle">Min ৳${MIN_WITHDRAW_BDT} · Your balance: ৳${balanceBDT}</p>
      <input type="number" class="modal-input" id="wd-amount" placeholder="Amount BDT (min ${MIN_WITHDRAW_BDT})" min="${MIN_WITHDRAW_BDT}">
      <select class="modal-select" id="wd-method">
        <option value="">Select Payment Method</option>
        ${paymentMethods.map(m => `<option value="${escapeHtml(m.name)}">${m.icon} ${escapeHtml(m.name)}</option>`).join('')}
      </select>
      <input type="tel" class="modal-input" id="wd-phone" placeholder="Phone Number">
      <input type="password" class="modal-input" id="wd-pin" maxlength="4" placeholder="4-digit Withdrawal PIN" style="letter-spacing:0.5em;">
      <button class="modal-btn" onclick="submitWithdraw()">Withdraw</button>
    `;
  } else if (type === 'setpin') {
    html = `
      <h3 class="modal-title">🔒 ${userData.withdrawPin ? 'Change' : 'Set'} Withdrawal PIN</h3>
      <p class="modal-subtitle">Create a 4-digit PIN for withdrawals</p>
      <input type="password" class="modal-input" id="new-pin" maxlength="4" placeholder="New 4-digit PIN" style="letter-spacing:0.5em;">
      <input type="password" class="modal-input" id="confirm-pin" maxlength="4" placeholder="Confirm PIN" style="letter-spacing:0.5em;">
      <button class="modal-btn" onclick="submitSetPin()">Save PIN</button>
    `;
  } else if (type === 'promo') {
    html = `
      <h3 class="modal-title">🎟️ Redeem Promo Code</h3>
      <p class="modal-subtitle">Enter a valid promo code to earn bonus coins</p>
      <input type="text" class="modal-input" id="promo-input" placeholder="Enter code (e.g. WELCOME50)" style="letter-spacing:0.1em;text-transform:uppercase;">
      <button class="modal-btn" onclick="submitPromo()">Redeem</button>
    `;
  } else if (type === 'spin') {
    const spunToday = userData.lastSpinDate === getTodayStr();
    html = `
      <h3 class="modal-title">🎡 Lucky Spin</h3>
      <p class="modal-subtitle">${spunToday ? 'Come back tomorrow for another spin!' : 'Spin the wheel to win coins!'}</p>
      <div class="spin-canvas-container">
        <canvas id="spin-canvas" width="260" height="260" class="spin-canvas"></canvas>
        <div id="spin-result"></div>
        <button class="spin-btn" id="spin-btn" onclick="doSpin()" ${spunToday ? 'disabled' : ''}>
          ${spunToday ? 'Already Spun Today ✓' : '🎰 SPIN NOW'}
        </button>
      </div>
    `;
  } else if (type === 'scratch') {
    const scratchedToday = userData.lastScratchDate === getTodayStr();
    const prize = [5, 10, 15, 20, 25, 30, 50][Math.floor(Math.random() * 7)];
    html = `
      <h3 class="modal-title">🎫 Scratch Card</h3>
      <p class="modal-subtitle">${scratchedToday ? 'Come back tomorrow!' : 'Scratch to reveal your prize!'}</p>
      <div class="scratch-container" data-prize="${prize}">
        <div class="scratch-prize">
          <i class="fas fa-coins scratch-prize-icon"></i>
          <div class="scratch-prize-amount">${prize} coins</div>
          <div class="scratch-prize-label">Congratulations!</div>
        </div>
        ${!scratchedToday ? `<canvas id="scratch-canvas" width="280" height="140" class="scratch-canvas"></canvas>` : ''}
      </div>
      <div id="scratch-result"></div>
    `;
  }

  content.innerHTML = html;
  overlay.classList.add('show');

  // Init canvas after DOM update
  setTimeout(() => {
    if (type === 'spin')    initSpinWheel();
    if (type === 'scratch') initScratchCard();
  }, 120);
}

function hideModal() {
  document.getElementById('modal-overlay').classList.remove('show');
}

// ============ DEPOSIT ============
function submitDeposit() {
  const amount = parseFloat(document.getElementById('dep-amount').value);
  const method = document.getElementById('dep-method').value;
  const txnId  = document.getElementById('dep-txn').value.trim();
  const phone  = document.getElementById('dep-phone').value.trim();

  if (!amount || amount <= 0) { showToast('Enter a valid amount', 'error'); return; }
  if (!method)                { showToast('Select payment method', 'error'); return; }
  if (!txnId)                 { showToast('Enter Transaction ID', 'error'); return; }
  if (!phone)                 { showToast('Enter phone number', 'error'); return; }

  const record = {
    id:        'dep_' + Date.now(),
    amount,
    method,
    txnId,
    phone,
    status:    'pending',
    createdAt: Date.now(),
  };

  if (!userData.depositHistory) userData.depositHistory = [];
  userData.depositHistory.push(record);

  saveUser();

  if (firebaseReady) {
    db.ref('pendingDeposits').push({ ...record, uid: userData.uid, email: userData.email });
  }

  hideModal();
  showToast('Deposit submitted! Awaiting approval. ✅', 'success');
  renderWalletPage();
}

// ============ WITHDRAW ============
async function submitWithdraw() {
  const amount = parseFloat(document.getElementById('wd-amount').value);
  const method = document.getElementById('wd-method').value;
  const phone  = document.getElementById('wd-phone').value.trim();
  const pin    = document.getElementById('wd-pin').value;

  if (!amount || amount < MIN_WITHDRAW_BDT) { showToast(`Minimum withdrawal is ৳${MIN_WITHDRAW_BDT}`, 'error'); return; }

  const coinsNeeded = amount * COINS_PER_BDT;
  if (coinsNeeded > (userData.coins || 0)) { showToast('Insufficient coins', 'error'); return; }

  if (!userData.withdrawPin) {
    showToast('Please set a withdrawal PIN first', 'error');
    hideModal();
    setTimeout(() => showModal('setpin'), 350);
    return;
  }

  if (!method) { showToast('Select payment method', 'error'); return; }
  if (!phone)  { showToast('Enter phone number', 'error'); return; }
  if (!pin)    { showToast('Enter your PIN', 'error'); return; }

  const hashedInput = await hashPin(pin);
  if (hashedInput !== userData.withdrawPin) { showToast('Incorrect PIN', 'error'); return; }

  const record = {
    id:             'wd_' + Date.now(),
    amountBDT:      amount,
    coinsDeducted:  coinsNeeded,
    method,
    phone,
    status:         'pending',
    createdAt:      Date.now(),
  };

  userData.coins = (userData.coins || 0) - coinsNeeded;
  if (!userData.withdrawHistory) userData.withdrawHistory = [];
  userData.withdrawHistory.push(record);

  saveUser();

  if (firebaseReady) {
    db.ref('pendingWithdrawals').push({ ...record, uid: userData.uid, email: userData.email });
  }

  hideModal();
  showToast('Withdrawal submitted! ✅', 'success');
  renderWalletPage();
}

// ============ SET PIN ============
async function submitSetPin() {
  const newPin     = document.getElementById('new-pin').value;
  const confirmPin = document.getElementById('confirm-pin').value;

  if (!/^\d{4}$/.test(newPin))   { showToast('PIN must be exactly 4 digits', 'error'); return; }
  if (newPin !== confirmPin)      { showToast('PINs do not match', 'error'); return; }

  userData.withdrawPin = await hashPin(newPin);
  saveUser();

  hideModal();
  showToast('PIN set successfully! 🔒', 'success');
  renderWalletPage();
}

// ============ PROMO ============
function submitPromo() {
  // BUG FIX: use correct element id 'promo-input'
  const input = document.getElementById('promo-input');
  if (!input) return;
  const code = input.value.trim().toUpperCase();

  if (!code) { showToast('Enter a promo code', 'error'); return; }

  if (promoCodes[code]) {
    const reward = promoCodes[code];
    userData.coins      = (userData.coins      || 0) + reward;
    userData.totalCoins = (userData.totalCoins || 0) + reward;
    // BUG FIX: remove used code so it can't be reused in same session
    delete promoCodes[code];
    checkLevel();
    checkAchievements();
    saveUser();
    hideModal();
    showToast(`+${reward} coins redeemed! 🎉`, 'success');
    renderAll();
  } else {
    showToast('Invalid or already used promo code', 'error');
  }
}

// ============ SPIN WHEEL ============
function initSpinWheel() {
  const canvas = document.getElementById('spin-canvas');
  if (!canvas) return;
  drawWheel(canvas, spinRotation);
}

function drawWheel(canvas, rotation) {
  const ctx      = canvas.getContext('2d');
  const size     = canvas.width;
  const cx       = size / 2;
  const cy       = size / 2;
  const r        = size / 2 - 8;
  const segments = SPIN_SEGMENTS;
  const arc      = (2 * Math.PI) / segments.length;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.translate(-cx, -cy);

  segments.forEach((seg, i) => {
    const startAngle = i * arc;
    const endAngle   = startAngle + arc;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle   = seg.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth   = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(startAngle + arc / 2);
    ctx.fillStyle = '#fff';
    ctx.font      = 'bold 15px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(seg.label, r * 0.65, 5);
    ctx.restore();
  });

  ctx.restore();

  // Center circle
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, 2 * Math.PI);
  ctx.fillStyle    = '#fff';
  ctx.shadowColor  = 'rgba(124,58,237,0.15)';
  ctx.shadowBlur   = 10;
  ctx.fill();
  ctx.shadowBlur   = 0;
  ctx.fillStyle    = '#7c3aed';
  ctx.font         = 'bold 11px Inter';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPIN', cx, cy);

  // Pointer arrow at top
  ctx.beginPath();
  ctx.moveTo(cx - 10, 6);
  ctx.lineTo(cx + 10, 6);
  ctx.lineTo(cx, 24);
  ctx.closePath();
  ctx.fillStyle = '#7c3aed';
  ctx.fill();
}

function doSpin() {
  if (isSpinning || userData.lastSpinDate === getTodayStr()) return;
  isSpinning = true;

  const canvas = document.getElementById('spin-canvas');
  const btn    = document.getElementById('spin-btn');
  if (!canvas || !btn) return;
  btn.disabled  = true;
  btn.textContent = '🎰 Spinning...';

  const winIdx      = Math.floor(Math.random() * SPIN_SEGMENTS.length);
  const segAngle    = 360 / SPIN_SEGMENTS.length;
  const targetAngle = 360 - (winIdx * segAngle + segAngle / 2);
  const totalRot    = 1800 + targetAngle;
  const start       = performance.now();
  const duration    = 4000;
  const startRot    = spinRotation;

  function animate(now) {
    const elapsed  = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const ease     = 1 - Math.pow(1 - progress, 4); // ease out quart
    spinRotation   = (startRot + totalRot * ease) % 360;
    drawWheel(canvas, spinRotation);

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      isSpinning = false;
      const won  = SPIN_SEGMENTS[winIdx].value;

      userData.coins        = (userData.coins        || 0) + won;
      userData.totalCoins   = (userData.totalCoins   || 0) + won;
      userData.lastSpinDate = getTodayStr();
      if (won >= 100) userData.achievements = { ...(userData.achievements || {}), spin_win: true };

      checkLevel();
      checkAchievements();
      saveUser();

      document.getElementById('spin-result').innerHTML = `
        <div class="win-message">
          <i class="fas fa-coins"></i>
          <span>You won ${won} coins! 🎉</span>
        </div>
      `;
      btn.textContent = 'Already Spun Today ✓';
      showToast(`Spin: +${won} coins! 🎡`, 'success');
    }
  }

  requestAnimationFrame(animate);
}

// ============ SCRATCH CARD ============
let scratchCount  = 0;
let isScratching  = false;
let scratchDone   = false;

function initScratchCard() {
  const canvas = document.getElementById('scratch-canvas');
  if (!canvas) return;

  const ctx      = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#7c3aed');
  gradient.addColorStop(1, '#a78bfa');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle    = 'rgba(255,255,255,0.6)';
  ctx.font         = 'bold 14px Inter';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✨ Scratch here! ✨', canvas.width / 2, canvas.height / 2);

  scratchCount = 0;
  scratchDone  = false;

  // BUG FIX: use pointer events for both touch and mouse
  canvas.addEventListener('pointerdown',  () => { isScratching = true; });
  canvas.addEventListener('pointerup',    () => { isScratching = false; });
  canvas.addEventListener('pointerleave', () => { isScratching = false; });
  canvas.addEventListener('pointermove',  handleScratch);
}

function handleScratch(e) {
  if (!isScratching || scratchDone || userData.lastScratchDate === getTodayStr()) return;

  const canvas = document.getElementById('scratch-canvas');
  if (!canvas) return;
  const ctx  = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  const x    = (e.clientX - rect.left) * (canvas.width  / rect.width);
  const y    = (e.clientY - rect.top)  * (canvas.height / rect.height);

  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, 2 * Math.PI);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  scratchCount++;

  if (scratchCount > 35) {
    scratchDone = true;
    const container = document.querySelector('.scratch-container');
    if (!container) return;
    const prize = parseInt(container.dataset.prize);

    userData.coins           = (userData.coins           || 0) + prize;
    userData.totalCoins      = (userData.totalCoins      || 0) + prize;
    userData.lastScratchDate = getTodayStr();

    checkLevel();
    checkAchievements();
    saveUser();

    canvas.style.display = 'none';
    const result = document.getElementById('scratch-result');
    if (result) {
      result.innerHTML = `
        <div class="win-message">
          <i class="fas fa-coins"></i>
          <span>Won ${prize} coins! 🎫</span>
        </div>
      `;
    }
    showToast(`Scratch: +${prize} coins! 🎫`, 'success');
  }
}

// ============ TOAST ============
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icon = type === 'success' ? 'circle-check' : type === 'error' ? 'circle-xmark' : 'circle-info';
  toast.innerHTML = `
    <i class="fas fa-${icon}"></i>
    <span>${message}</span>
    <button onclick="this.parentElement.remove()" aria-label="Close"><i class="fas fa-xmark"></i></button>
  `;

  container.appendChild(toast);
  setTimeout(() => { if (toast.parentElement) toast.remove(); }, 3000);
}

// ============ UTILITY ============
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
