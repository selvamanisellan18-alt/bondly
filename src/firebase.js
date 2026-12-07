import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDgqFlCYl9oz4ANGUpif98DJUk7OUUh_Ik',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'sellan-bondify.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'sellan-bondify',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'sellan-bondify.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '350594226405',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:350594226405:web:7d77b8a8fe80814f1f1c0c',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

let app = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { app, auth, db };
