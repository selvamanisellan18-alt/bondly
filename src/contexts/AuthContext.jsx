import { createContext, useContext, useEffect, useState } from 'react';
import { firebaseApiKey, isFirebaseConfigured } from '../firebase';
import {
  getStoredSession,
  getValidIdToken,
  setStoredSession,
} from '../services/authSession';
import {
  createRegistrationRequest,
  getRegistrationStatus,
} from '../services/dataService';

const ADMIN_USERNAME = 'sellan';
const ADMIN_EMAIL = 'sellan@bondly.app';
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'sellan@123';

const AuthContext = createContext(null);

function mapIdentityError(errMsg = '') {
  if (errMsg.includes('EMAIL_EXISTS')) {
    return Object.assign(new Error('An account with this email already exists.'), {
      code: 'auth/email-already-in-use',
    });
  }
  if (
    errMsg.includes('INVALID_LOGIN_CREDENTIALS') ||
    errMsg.includes('INVALID_PASSWORD') ||
    errMsg.includes('EMAIL_NOT_FOUND')
  ) {
    return Object.assign(new Error('Invalid email/username or password.'), {
      code: 'auth/invalid-credential',
    });
  }
  if (errMsg.includes('WEAK_PASSWORD')) {
    return Object.assign(new Error('Password should be at least 6 characters.'), {
      code: 'auth/weak-password',
    });
  }
  if (errMsg.includes('INVALID_EMAIL')) {
    return Object.assign(new Error('Please enter a valid email address.'), {
      code: 'auth/invalid-email',
    });
  }
  if (errMsg.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
    return Object.assign(new Error('Too many attempts. Please wait a moment.'), {
      code: 'auth/too-many-requests',
    });
  }
  return new Error(errMsg || 'Authentication failed.');
}

async function identityPost(endpoint, body) {
  let res;
  try {
    res = await fetch(`/api/identity/v1/accounts:${endpoint}?key=${firebaseApiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw Object.assign(
      new Error('Network error. Please check your internet connection and try again.'),
      { code: 'auth/network-request-failed' }
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw mapIdentityError(data?.error?.message || `Auth error (${res.status})`);
  }
  return data;
}

function toSession(data, fallbackDisplayName = '') {
  return {
    uid: data.localId,
    email: data.email,
    displayName: data.displayName || fallbackDisplayName,
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restore = async () => {
      const saved = getStoredSession();
      if (!saved) {
        setLoading(false);
        return;
      }

      try {
        await getValidIdToken();
        if (saved.email?.toLowerCase() !== ADMIN_EMAIL) {
          const req = await getRegistrationStatus(saved.uid);
          if (!req || req.status !== 'allowed') {
            setStoredSession(null);
            setUser(null);
            setLoading(false);
            return;
          }
        }
        setUser(getStoredSession());
      } catch {
        setStoredSession(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restore();
  }, []);

  const isAdmin = Boolean(user && user.email?.toLowerCase() === ADMIN_EMAIL);

  const login = async (identifier, password) => {
    const cleanId = identifier.trim().toLowerCase();

    // Dedicated Admin Login (username: sellan)
    if (cleanId === ADMIN_USERNAME || cleanId === ADMIN_EMAIL) {
      if (password !== ADMIN_PASSWORD) {
        throw Object.assign(new Error('Invalid Admin password.'), {
          code: 'auth/wrong-password',
        });
      }

      try {
        const data = await identityPost('signInWithPassword', {
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD,
          returnSecureToken: true,
        });
        const session = toSession(data, 'Sellan');
        setStoredSession(session);
        setUser(session);
        return session;
      } catch (err) {
        if (err?.code === 'auth/invalid-credential') {
          const created = await identityPost('signUp', {
            email: ADMIN_EMAIL,
            password: ADMIN_PASSWORD,
            returnSecureToken: true,
          });
          await identityPost('update', {
            idToken: created.idToken,
            displayName: 'Sellan',
            returnSecureToken: false,
          }).catch(() => {});
          const session = toSession(created, 'Sellan');
          setStoredSession(session);
          setUser(session);
          return session;
        }
        throw err;
      }
    }

    // Normal User Login with Admin Approval Gate
    const data = await identityPost('signInWithPassword', {
      email: identifier.trim(),
      password,
      returnSecureToken: true,
    });
    const session = toSession(data);
    setStoredSession(session);

    try {
      const req = await getRegistrationStatus(session.uid);
      if (req?.status === 'rejected') {
        setStoredSession(null);
        setUser(null);
        throw Object.assign(
          new Error('Your registration request was rejected by the Admin.'),
          { code: 'auth/rejected-approval' }
        );
      }
      if (!req || req.status !== 'allowed') {
        setStoredSession(null);
        setUser(null);
        throw Object.assign(
          new Error('Your account is awaiting Admin approval.'),
          { code: 'auth/pending-approval' }
        );
      }
      setUser(session);
      return session;
    } catch (err) {
      setStoredSession(null);
      setUser(null);
      throw err;
    }
  };

  const register = async (email, password, fullName = '') => {
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail === ADMIN_EMAIL || cleanEmail === ADMIN_USERNAME) {
      throw new Error('This account is reserved for Admin.');
    }

    let session;
    try {
      const data = await identityPost('signUp', {
        email: email.trim(),
        password,
        returnSecureToken: true,
      });
      if (fullName.trim()) {
        await identityPost('update', {
          idToken: data.idToken,
          displayName: fullName.trim(),
          returnSecureToken: false,
        }).catch(() => {});
      }
      session = toSession(data, fullName.trim());
    } catch (err) {
      if (err?.code === 'auth/email-already-in-use') {
        const signInData = await identityPost('signInWithPassword', {
          email: email.trim(),
          password,
          returnSecureToken: true,
        }).catch(() => {
          throw err;
        });
        session = toSession(signInData, fullName.trim());
      } else {
        throw err;
      }
    }

    setStoredSession(session);
    try {
      const existing = await getRegistrationStatus(session.uid);
      if (existing?.status === 'allowed') {
        return { alreadyApproved: true };
      }
      if (existing?.status === 'rejected') {
        throw Object.assign(
          new Error('Your registration request was rejected by the Admin.'),
          { code: 'auth/rejected-approval' }
        );
      }
      if (!existing) {
        await createRegistrationRequest(session.uid, {
          name: fullName.trim() || session.displayName || email.split('@')[0],
          email: email.trim(),
        });
      }
      return { pending: true };
    } finally {
      setStoredSession(null);
      setUser(null);
    }
  };

  const resetPassword = async (email) => {
    await identityPost('sendOobCode', {
      requestType: 'PASSWORD_RESET',
      email: email.trim(),
    });
  };

  const enterDemoMode = () => {
    localStorage.setItem('bondify_demo_session', 'true');
    setIsDemo(true);
    setUser({
      uid: 'demo-lender',
      email: ADMIN_EMAIL,
      displayName: 'Sellan',
    });
  };

  const logout = async () => {
    localStorage.removeItem('bondify_demo_session');
    setStoredSession(null);
    setIsDemo(false);
    setUser(null);
  };

  const changePassword = async (newPassword) => {
    const idToken = await getValidIdToken();
    const data = await identityPost('update', {
      idToken,
      password: newPassword,
      returnSecureToken: true,
    });
    const current = getStoredSession();
    if (current && data.idToken) {
      const updated = {
        ...current,
        idToken: data.idToken,
        refreshToken: data.refreshToken || current.refreshToken,
        expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000,
      };
      setStoredSession(updated);
      setUser(updated);
    }
  };

  const changeEmail = async (newEmail) => {
    const idToken = await getValidIdToken();
    const data = await identityPost('update', {
      idToken,
      email: newEmail.trim(),
      returnSecureToken: true,
    });
    const current = getStoredSession();
    if (current && data.idToken) {
      const updated = {
        ...current,
        email: data.email || newEmail.trim(),
        idToken: data.idToken,
        refreshToken: data.refreshToken || current.refreshToken,
        expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000,
      };
      setStoredSession(updated);
      setUser(updated);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        isDemo,
        loading,
        isFirebaseConfigured,
        login,
        register,
        resetPassword,
        enterDemoMode,
        logout,
        changePassword,
        changeEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
