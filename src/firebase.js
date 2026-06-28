import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, deleteUser } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, deleteDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "dummy",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "dummy",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "dummy",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "dummy"
};

let app, auth, db;
const provider = new GoogleAuthProvider();

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (error) {
  console.log("Firebase initialization warning (Normal if no env vars):", error);
}

const ensureUserProfile = async (user, displayName) => {
  const userRef = doc(db, "users", user.uid);
  const userSnap = await getDoc(userRef);
  let role = "user";
  if (!userSnap.exists()) {
    await setDoc(userRef, {
      name: displayName || user.email.split('@')[0],
      email: user.email,
      photoURL: user.photoURL || null,
      role: "user",
      points: 0,
      badges: [],
      totalReports: 0,
      totalVerifications: 0,
      createdAt: new Date()
    });
  } else {
    role = userSnap.data().role || "user";
  }
  return role;
};

const isMock = firebaseConfig.apiKey === "dummy";

export const signInWithGoogle = async () => {
  if (isMock) {
    console.log("Mock Sign In");
    return { user: { uid: "mock-user", displayName: "Mock Admin", email: "admin@example.com" }, role: "admin" };
  }
  try {
    const result = await signInWithPopup(auth, provider);
    const role = await ensureUserProfile(result.user, result.user.displayName);
    return { user: result.user, role };
  } catch (error) {
    console.error("Error signing in with Google", error);
    throw error;
  }
};

export const signUpWithEmail = async (email, password, name) => {
  if (isMock) {
    console.log("Mock Sign Up");
    return { user: { uid: "mock-user", displayName: name, email }, role: "user" };
  }
  const result = await createUserWithEmailAndPassword(auth, email, password);
  const role = await ensureUserProfile(result.user, name);
  return { user: result.user, role };
};

export const loginWithEmail = async (email, password) => {
  if (isMock) {
    console.log("Mock Email Login");
    return { user: { uid: "mock-user", displayName: "Mock User", email }, role: email.includes('admin') ? 'admin' : 'user' };
  }
  const result = await signInWithEmailAndPassword(auth, email, password);
  const userRef = doc(db, "users", result.user.uid);
  const userSnap = await getDoc(userRef);
  const role = userSnap.exists() ? userSnap.data().role : "user";
  return { user: result.user, role };
};

export const logout = async () => {
  if (auth) {
    await signOut(auth);
  }
};

export const deleteUserAccount = async () => {
  if (!auth?.currentUser) throw new Error("No user logged in");
  
  const uid = auth.currentUser.uid;
  // Try deleting Firestore profile document
  try {
    await deleteDoc(doc(db, "users", uid));
  } catch (error) {
    console.error("Error deleting user document:", error);
  }
  
  // Delete Firebase Auth user
  await deleteUser(auth.currentUser);
};

export { auth, db };
