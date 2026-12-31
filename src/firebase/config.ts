import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId); /* CRITICAL: The app will break without this line */
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Connection test on boot
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline or connection pending');
    }
  }
}

// User sign-in with Google Popup
export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    await syncUserProfile(user);
    return user;
  } catch (err) {
    console.error('Google Sign-In failed:', err);
    throw err;
  }
}

export async function signOutUser() {
  await signOut(auth);
}

// Synchronize user profile into Firestore /users/{userId}
export async function syncUserProfile(user: User) {
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDocFromServer(userRef).catch(() => null);
    if (!snap || !snap.exists()) {
      const callsign = user.displayName
        ? user.displayName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'Hacker_01'
        : 'Agent_' + user.uid.slice(0, 6);

      await setDoc(userRef, {
        uid: user.uid,
        displayName: user.displayName || 'Cyber Operator',
        email: user.email || '',
        photoURL: user.photoURL || '',
        callsign,
        gamesPlayed: 0,
        successfulInfiltrations: 0,
        highestScore: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

// Save Game Session
export async function saveGameSession(userId: string, session: {
  status: 'in_progress' | 'won' | 'lockdown' | 'crashed';
  currentPhase: number;
  alertLevel: number;
  score: number;
  timeElapsedSeconds: number;
  lastTerminalLog: string;
}) {
  const sessionId = 'run_' + Date.now();
  const sessionRef = doc(db, 'users', userId, 'sessions', sessionId);
  try {
    await setDoc(sessionRef, {
      userId,
      ...session,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}/sessions/${sessionId}`);
  }
}

// Save to Global Leaderboard
export async function submitLeaderboardScore(entry: {
  userId: string;
  callsign: string;
  score: number;
  phasesCleared: number;
  alertLevel: number;
  timeTakenSeconds: number;
}) {
  const entryId = 'lb_' + Date.now() + '_' + entry.userId.slice(0, 5);
  const entryRef = doc(db, 'leaderboard', entryId);
  try {
    await setDoc(entryRef, {
      ...entry,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${entryId}`);
  }
}

// Fetch top global scores
export async function fetchLeaderboard(maxItems = 10) {
  try {
    const q = query(collection(db, 'leaderboard'), orderBy('score', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({
      id: d.id,
      ...d.data(),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
    return [];
  }
}
