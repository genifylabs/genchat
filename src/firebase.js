import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

let app;
let db;
let auth;
let storage;
let isFirebaseValid = false;
let firebaseInitError = null;

try {
  if (!firebaseConfig || !firebaseConfig.apiKey || firebaseConfig.apiKey === "" || firebaseConfig.apiKey.includes("YOUR_API_KEY")) {
    throw new Error("API key is empty or contains placeholders.");
  }
  app = initializeApp(firebaseConfig);
  db = getFirestore(app, firebaseConfig.firestoreDatabaseId); /* CRITICAL: The app will break without this line */
  auth = getAuth(app);
  storage = getStorage(app);
  isFirebaseValid = true;
} catch (error) {
  console.error("Firebase failed to initialize:", error);
  firebaseInitError = error instanceof Error ? error.message : String(error);
}

export { db, auth, storage, isFirebaseValid, firebaseInitError };

// Connectivity validation helper
import { doc, getDocFromServer } from 'firebase/firestore';

async function testConnection() {
  if (!isFirebaseValid) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

// Structured handles according to firebase skill specifications
export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

export function handleFirestoreError(error, operationType, path) {
  const currentUserUid = auth ? auth.currentUser?.uid : null;
  const currentUserEmail = auth ? auth.currentUser?.email : null;
  const currentUserVerified = auth ? auth.currentUser?.emailVerified : null;
  const currentUserAnon = auth ? auth.currentUser?.isAnonymous : null;
  const currentUserTenant = auth ? auth.currentUser?.tenantId : null;
  const currentUserProvider = auth ? auth.currentUser?.providerData?.map(provider => ({
    providerId: provider.providerId,
    email: provider.email,
  })) : [];

  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUserUid || null,
      email: currentUserEmail || null,
      emailVerified: currentUserVerified || null,
      isAnonymous: currentUserAnon || null,
      tenantId: currentUserTenant || null,
      providerInfo: currentUserProvider || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}


