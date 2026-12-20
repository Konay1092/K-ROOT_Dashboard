const key = 'nway_token';

// The browser uses exp only for scheduling. Nest still verifies the signed token.
function expiresAt(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts.every(Boolean)) return 0;
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const {exp} = JSON.parse(atob(payload));
    return Number.isSafeInteger(exp) ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export function currentToken() {
  const token = localStorage.getItem(key);
  if (!token || expiresAt(token) <= Date.now()) return null;
  return token;
}

const expiryNotice = 'k-root:session-expired';

export function expireSession() {
  if (localStorage.getItem(key)) sessionStorage.setItem(expiryNotice, '1');
  logout();
}

export function takeExpiryNotice() {
  const pending = sessionStorage.getItem(expiryNotice);
  sessionStorage.removeItem(expiryNotice);
  return !!pending;
}

export function logout() {
  localStorage.removeItem(key);
  location.replace('/admin/login');
}

export function watchSession() {
  let timer;
  function check() {
    clearTimeout(timer);
    const remaining = expiresAt(localStorage.getItem(key)) - Date.now();
    if (remaining <= 0) return expireSession();
    timer = setTimeout(check, Math.min(remaining, 2147483647));
  }
  function sync(event) {
    if (event.key === key || event.key === null) check();
  }
  check();
  window.addEventListener('storage', sync);
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', check);
  document.addEventListener('visibilitychange', check);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('storage', sync);
    window.removeEventListener('focus', check);
    window.removeEventListener('pageshow', check);
    document.removeEventListener('visibilitychange', check);
  };
}
