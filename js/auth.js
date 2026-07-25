/* =============================================
   VulnScanner AI — Auth Module
   Handles login, register, session (localStorage)
   ============================================= */

const AUTH_KEY  = 'vulnscanner_users';
const SESS_KEY  = 'vulnscanner_session';

/* ---- Get all users ---- */
function getUsers() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY) || '[]'); }
  catch { return []; }
}

/* ---- Get current logged-in user ---- */
function getCurrentUser() {
  try { return JSON.parse(sessionStorage.getItem(SESS_KEY) || localStorage.getItem(SESS_KEY + '_remember') || 'null'); }
  catch { return null; }
}

/* ---- Register a new user ---- */
function registerUser({ firstName, lastName, email, password, avatar }) {
  const users = getUsers();
  const existing = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    return { success: false, message: 'Email sudah terdaftar. Gunakan email lain atau masuk.' };
  }
  const user = {
    id:        crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    firstName: firstName || '',
    lastName:  lastName  || '',
    email:     email.toLowerCase(),
    password:  btoa(password), // simple obfuscation (not real hashing)
    avatar:    avatar || null,
    createdAt: new Date().toISOString()
  };
  users.push(user);
  localStorage.setItem(AUTH_KEY, JSON.stringify(users));

  // Auto-login after register
  const sessionUser = { ...user };
  delete sessionUser.password;
  sessionStorage.setItem(SESS_KEY, JSON.stringify(sessionUser));

  return { success: true, user: sessionUser };
}

/* ---- Login ---- */
function loginUser(email, password, remember = false) {
  const users = getUsers();
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return { success: false, message: 'Email tidak ditemukan.' };

  const encoded = btoa(password);
  if (user.password !== encoded) return { success: false, message: 'Password salah.' };

  const sessionUser = { ...user };
  delete sessionUser.password;

  sessionStorage.setItem(SESS_KEY, JSON.stringify(sessionUser));
  if (remember) {
    localStorage.setItem(SESS_KEY + '_remember', JSON.stringify(sessionUser));
  }

  return { success: true, user: sessionUser };
}

/* ---- Logout ---- */
function logoutUser() {
  sessionStorage.removeItem(SESS_KEY);
  localStorage.removeItem(SESS_KEY + '_remember');
}

/* ---- Render Navbar Actions ---- */
function renderNavbarAuth() {
  const container = document.getElementById('navbarActions');
  if (!container) return;

  const user = getCurrentUser();
  if (user) {
    const initials = (user.firstName[0] || '?') + (user.lastName ? user.lastName[0] : '');
    container.innerHTML = `
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <div style="font-size:0.8rem;color:var(--text-secondary);font-family:var(--font-mono);">
          ${user.firstName} ${user.lastName}
        </div>
        <div style="
          width:34px;height:34px;border-radius:50%;
          background:linear-gradient(135deg,var(--accent-green),var(--accent-blue));
          display:flex;align-items:center;justify-content:center;
          font-size:0.8rem;font-weight:700;color:#000;cursor:pointer;
          font-family:var(--font-mono);
        " onclick="showUserMenu(this)" title="${user.email}">${initials.toUpperCase()}</div>
        <button class="btn btn-ghost btn-sm" onclick="handleLogout()">Keluar</button>
      </div>
    `;
  } else {
    container.innerHTML = `
      <a href="login.html" class="btn btn-ghost btn-sm">Masuk</a>
      <a href="login.html" class="btn btn-primary btn-sm">Daftar Gratis</a>
    `;
  }
}

/* ---- Handle Logout ---- */
function handleLogout() {
  logoutUser();
  window.location.href = 'index.html';
}

/* ---- Guard pages that require login ---- */
function requireAuth() {
  const user = getCurrentUser();
  if (!user) {
    sessionStorage.setItem('loginRedirect', window.location.href);
    window.location.href = 'login.html';
    return null;
  }
  return user;
}

// Auto-render navbar on load
window.addEventListener('DOMContentLoaded', renderNavbarAuth);
