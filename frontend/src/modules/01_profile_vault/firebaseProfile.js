import { initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver, browserSessionPersistence, GoogleAuthProvider, createUserWithEmailAndPassword, initializeAuth,
  signInWithEmailAndPassword, signInWithPopup, signOut
} from "firebase/auth";
import { doc, getDoc, getFirestore } from "firebase/firestore/lite";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};
let services;
function connect() {
  if (!Object.values(config).every(Boolean)) throw new Error("Complete the Firebase web configuration in frontend/.env.local.");
  if (!services) {
    const app = initializeApp(config);
    services = { auth: initializeAuth(app, { persistence: browserSessionPersistence }), db: getFirestore(app) };
  }
  return services;
}

async function thumbnail(source) {
  if (!source) return "";
  const image = new window.Image();
  image.src = source;
  await image.decode();
  const scale = Math.min(1, 400 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.78);
}

export async function firebaseRequest(path, method, data, current) {
  const { auth, db } = connect();
  if (path === "google") {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver);
    } catch (error) {
      if (error.code === "auth/popup-blocked") throw new Error("Allow pop-ups for this site and try Google sign-in again.");
      if (error.code === "auth/popup-closed-by-user") throw new Error("Google sign-in was canceled. You can try again.");
      throw error;
    }
  } else {
    await auth.authStateReady();
  }
  if (path === "logout") { await signOut(auth); return null; }
  if (path === "signup" || path === "login") {
    const authenticate = path === "signup" ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    await authenticate(auth, data.email.trim(), data.password);
  }
  const user = auth.currentUser;
  if (!user) return null;
  async function atlas(method, profile) {
    const response = await fetch("/api/student-profile", {
      method, headers: { Authorization: "Bearer " + await user.getIdToken(), "Content-Type": "application/json" },
      body: profile ? JSON.stringify(profile) : undefined
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || "Could not access your profile.");
    return result;
  }
  if (method === "PUT") {
    if (current?.uid !== user.uid) throw new Error("Your session changed. Reload before saving.");
    const name = data.name.trim();
    if (!name) throw new Error("Enter your full name.");
    const photo = data.photo === current.profile?.photo ? data.photo : await thumbnail(data.photo);
    const profile = { ...data, name, photo };
    return atlas("PUT", profile);
  }
  const saved = await atlas("GET");
  if (saved.profile) return saved;
  const snapshot = await getDoc(doc(db, "studentProfiles", user.uid));
  return { ...saved, profile: snapshot.data() ?? null };
}
