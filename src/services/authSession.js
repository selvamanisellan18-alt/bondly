import { firebaseApiKey } from '../firebase';

const SESSION_KEY = 'bondly_auth_session';
let memorySession = null;

export function getStoredSession() {
  if (memorySession) return memorySession;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    memorySession = raw ? JSON.parse(raw) : null;
    return memorySession;
  } catch {
    return memorySession;
  }
}

export function setStoredSession(session) {
  memorySession = session || null;
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Fallback to in-memory session when storage is restricted
  }
}

export async function getValidIdToken() {
  const session = getStoredSession();
  if (!session?.idToken) {
    throw new Error('User not authenticated');
  }

  // Refresh token if expiring within 60 seconds
  if (session.expiresAt && Date.now() < session.expiresAt - 60000) {
    return session.idToken;
  }

  if (!session.refreshToken) {
    return session.idToken;
  }

  const res = await fetch(`/api/securetoken/v1/token?key=${firebaseApiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: session.refreshToken,
    }).toString(),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id_token) {
    setStoredSession(null);
    throw new Error('Session expired. Please sign in again.');
  }

  const updated = {
    ...session,
    idToken: data.id_token,
    refreshToken: data.refresh_token || session.refreshToken,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
  };
  setStoredSession(updated);
  return updated.idToken;
}
