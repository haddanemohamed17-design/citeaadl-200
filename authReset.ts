import { FirebaseOptions, getApps, initializeApp } from "firebase/app";
import { getAuth, sendPasswordResetEmail } from "firebase/auth";

const FALLBACK_FIREBASE_CONFIG: FirebaseOptions = {
  apiKey: "AIzaSyB9uxi9w3s9OHS2KQI0lS87T_ONMnc4P_E",
  authDomain: "citeaadl-200.firebaseapp.com",
  projectId: "citeaadl-200",
  storageBucket: "citeaadl-200.firebasestorage.app",
  messagingSenderId: "699139206749",
  appId: "1:699139206749:web:a6cb5c47aab05fafcb67b4",
  measurementId: "G-KCYMJJD58H",
};

function isValidFirebaseApiKey(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("AIzaSy");
}

export function resolveFirebaseConfig(): FirebaseOptions {
  const win = typeof window !== "undefined" ? (window as any) : undefined;

  const cloudCfg =
    win && win.CloudSync && typeof win.CloudSync.getConfig === "function"
      ? win.CloudSync.getConfig()
      : undefined;

  const winCfg =
    win && win.__FIREBASE_CONFIG__ && typeof win.__FIREBASE_CONFIG__ === "object"
      ? win.__FIREBASE_CONFIG__
      : undefined;

  const merged: FirebaseOptions = {
    ...FALLBACK_FIREBASE_CONFIG,
    ...(winCfg || {}),
    ...(cloudCfg || {}),
  };

  return {
    ...merged,
    apiKey: isValidFirebaseApiKey(merged.apiKey)
      ? merged.apiKey
      : FALLBACK_FIREBASE_CONFIG.apiKey,
    authDomain:
      typeof merged.authDomain === "string" && merged.authDomain.trim()
        ? merged.authDomain
        : FALLBACK_FIREBASE_CONFIG.authDomain,
    projectId:
      typeof merged.projectId === "string" && merged.projectId.trim()
        ? merged.projectId
        : FALLBACK_FIREBASE_CONFIG.projectId,
  };
}

export function getResetAuth() {
  const config = resolveFirebaseConfig();
  const appName = "auth-reset-app";
  const existing = getApps().find((a) => a.name === appName);
  const app = existing ?? initializeApp(config, appName);
  return getAuth(app);
}

export async function sendPasswordReset(email: string, lang = "en") {
  const auth = getResetAuth();
  auth.languageCode = lang;
  await sendPasswordResetEmail(auth, email.trim(), {
    url: `${window.location.origin}/`,
    handleCodeInApp: false,
  });
}
