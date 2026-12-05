import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateEmail,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase';
import { createRegistrationRequest, getRegistrationStatus } from '../services/dataService';

const ADMIN_USERNAME = 'sellan';
const ADMIN_EMAIL = 'sellan@bondly.app';
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'sellan@123';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const authBusyRef = useRef(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      const savedDemo = localStorage.getItem('bondify_demo_session') === 'true';
      if (savedDemo) {
        setIsDemo(true);
        setUser({
          uid: 'demo-lender',
          email: ADMIN_EMAIL,
          displayName: 'Sellan',
        });
      }
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (authBusyRef.current) return;
      if (firebaseUser && firebaseUser.email?.toLowerCase() !== ADMIN_EMAIL) {
        try {
          const req = await getRegistrationStatus(firebaseUser.uid);
          if (!req || req.status !== 'allowed') {
            await signOut(auth);
            setUser(null);
            setLoading(false);
            return;
          }
        } catch {
          await signOut(auth);
          setUser(null);
          setLoading(false);
          return;
        }
      }
      setUser(firebaseUser);
      setIsDemo(false);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const isAdmin = Boolean(
    user && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  const login = async (identifier, password) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase is not configured. Add .env keys.');
    }

    const cleanId = identifier.trim().toLowerCase();

    // Dedicated Admin Login (username: sellan)
    if (cleanId === ADMIN_USERNAME || cleanId === ADMIN_EMAIL) {
      if (password !== ADMIN_PASSWORD) {
        throw Object.assign(new Error('Invalid Admin password.'), {
          code: 'auth/wrong-password',
        });
      }
      authBusyRef.current = true;
      try {
        try {
          const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
          setUser(cred.user);
          return cred;
        } catch (err) {
          // Bootstrap Admin Firebase Auth account on first login
          if (
            err?.code === 'auth/user-not-found' ||
            err?.code === 'auth/invalid-credential'
          ) {
            const cred = await createUserWithEmailAndPassword(
              auth,
              ADMIN_EMAIL,
              ADMIN_PASSWORD
            );
            await updateProfile(cred.user, { displayName: 'Sellan' });
            setUser(cred.user);
            return cred;
          }
          throw err;
        }
      } finally {
        authBusyRef.current = false;
      }
    }

    // Normal User Login with Admin Approval Gate
    authBusyRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, identifier.trim(), password);
      const req = await getRegistrationStatus(cred.user.uid);
      if (req?.status === 'rejected') {
        await signOut(auth);
        setUser(null);
        throw Object.assign(
          new Error('Your registration request was rejected by the Admin.'),
          { code: 'auth/rejected-approval' }
        );
      }
      if (!req || req.status !== 'allowed') {
        await signOut(auth);
        setUser(null);
        throw Object.assign(
          new Error('Your account is awaiting Admin approval.'),
          { code: 'auth/pending-approval' }
        );
      }
      setUser(cred.user);
      return cred;
    } finally {
      authBusyRef.current = false;
    }
  };

  const register = async (email, password, fullName = '') => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase is not configured. Add .env keys.');
    }
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail === ADMIN_EMAIL || cleanEmail === ADMIN_USERNAME) {
      throw new Error('This account is reserved for Admin.');
    }

    authBusyRef.current = true;
    try {
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      } catch (err) {
        if (err?.code === 'auth/email-already-in-use') {
          // If this account already exists in Firebase Auth (e.g. from earlier test), verify password & ensure request exists
          try {
            cred = await signInWithEmailAndPassword(auth, email.trim(), password);
            const existing = await getRegistrationStatus(cred.user.uid);
            if (existing?.status === 'allowed') {
              await signOut(auth);
              setUser(null);
              return { alreadyApproved: true };
            }
            if (existing?.status === 'rejected') {
              await signOut(auth);
              setUser(null);
              throw Object.assign(
                new Error('Your registration request was rejected by the Admin.'),
                { code: 'auth/rejected-approval' }
              );
            }
            if (!existing) {
              await createRegistrationRequest(cred.user.uid, {
                name: fullName.trim() || cred.user.displayName || email.split('@')[0],
                email: email.trim(),
              });
            }
            await signOut(auth);
            setUser(null);
            return { pending: true };
          } catch (signInErr) {
            if (signInErr?.code === 'auth/rejected-approval') throw signInErr;
            throw err; // Re-throw auth/email-already-in-use
          }
        }
        throw err;
      }

      if (fullName.trim()) {
        await updateProfile(cred.user, { displayName: fullName.trim() });
      }
      await cred.user.getIdToken(true);
      await createRegistrationRequest(cred.user.uid, {
        name: fullName.trim() || email.split('@')[0],
        email: email.trim(),
      });
      await signOut(auth);
      setUser(null);
      return { pending: true };
    } finally {
      authBusyRef.current = false;
    }
  };

  const resetPassword = async (email) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Password reset requires live Firebase Authentication.');
    }
    return sendPasswordResetEmail(auth, email);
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
    if (isDemo || !auth) {
      localStorage.removeItem('bondify_demo_session');
      setIsDemo(false);
      setUser(null);
      return;
    }
    await signOut(auth);
  };

  const changePassword = async (newPassword) => {
    if (isDemo || !auth?.currentUser) {
      throw new Error('Password updates require live Firebase Authentication.');
    }
    await updatePassword(auth.currentUser, newPassword);
  };

  const changeEmail = async (newEmail) => {
    if (isDemo || !auth?.currentUser) {
      throw new Error('Email updates require live Firebase Authentication.');
    }
    await updateEmail(auth.currentUser, newEmail);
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
