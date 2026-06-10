import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  signInWithPopup, 
  GoogleAuthProvider,
  onAuthStateChanged
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase.js';

// Default settings object for new profiles
export const DEFAULT_SETTINGS = {
  theme: 'dark',
  bubbleColor: '#2563eb', // Electric Blue
  fontSize: 'medium',
  showOnlineStatus: true,
  showCurrently: true,
  readReceipts: true,
  showFocusStatus: true,
  notificationsEnabled: true,
  groupNotifications: true,
  notificationSound: true
};

// Check if profile exists; if not, create it with default parameters
export async function ensureUserProfile(user, additionalInfo = {}) {
  const userRef = doc(db, 'users', user.uid);
  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      const profile = {
        displayName: user.displayName || additionalInfo.displayName || user.email.split('@')[0],
        email: user.email,
        photoURL: user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.uid}`,
        createdAt: serverTimestamp(),
        currentlyStatus: '',
        onlineStatus: true,
        lastSeen: serverTimestamp(),
        settings: DEFAULT_SETTINGS
      };
      await setDoc(userRef, profile);
      return profile;
    } else {
      // Set online status to true
      await updateDoc(userRef, {
        onlineStatus: true,
        lastSeen: serverTimestamp()
      });
      return userSnap.data();
    }
  } catch (error) {
    console.error("Error ensuring user profile:", error);
    throw error;
  }
}

// Check auth state
export function onAuthChanged(callback) {
  if (!auth) {
    console.warn("Auth object is not available for onAuthChanged");
    return () => {};
  }
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      try {
        const profile = await ensureUserProfile(user);
        callback(user, profile);
      } catch (err) {
        callback(user, null);
      }
    } else {
      callback(null, null);
    }
  });
}

// Sign Up with Email/Password
export async function signUpWithEmail(email, password, displayName) {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await ensureUserProfile(credential.user, { displayName });
    return credential.user;
  } catch (error) {
    throw parseAuthError(error);
  }
}

// Sign In with Email/Password
export async function signInWithEmail(email, password) {
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    await ensureUserProfile(credential.user);
    return credential.user;
  } catch (error) {
    throw parseAuthError(error);
  }
}

// Sign In with Google
export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  try {
    const credential = await signInWithPopup(auth, provider);
    await ensureUserProfile(credential.user);
    return credential.user;
  } catch (error) {
    throw parseAuthError(error);
  }
}

// Sign Out & Update presence
export async function logoutUser() {
  const user = auth.currentUser;
  if (user) {
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        onlineStatus: false,
        lastSeen: serverTimestamp()
      });
    } catch (err) {
      console.warn("Failed to set offline status during logout", err);
    }
  }
  return signOut(auth);
}

// Format friendly errors for screen output
function parseAuthError(error) {
  const code = error.code;
  switch (code) {
    case 'auth/invalid-email':
      return new Error('The email address structure is invalid.');
    case 'auth/user-disabled':
      return new Error('This user account has been disabled.');
    case 'auth/user-not-found':
      return new Error('No user account corresponds to this email.');
    case 'auth/wrong-password':
      return new Error('The password entered is incorrect.');
    case 'auth/email-already-in-use':
      return new Error('An account already exists under this email address.');
    case 'auth/weak-password':
      return new Error('Complexity criteria unfulfilled. Passwords must be at least 6 characters.');
    case 'auth/popup-closed-by-user':
      return new Error('Google sign-in popup was dismissed before completion.');
    default:
      return new Error(error.message || 'An unexpected authentication error occurred.');
  }
}
