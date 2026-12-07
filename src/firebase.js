export const firebaseApiKey =
  import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDgqFlCYl9oz4ANGUpif98DJUk7OUUh_Ik';

export const firebaseProjectId =
  import.meta.env.VITE_FIREBASE_PROJECT_ID || 'sellan-bondify';

export const isFirebaseConfigured = Boolean(firebaseApiKey && firebaseProjectId);
