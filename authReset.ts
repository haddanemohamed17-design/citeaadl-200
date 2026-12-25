import { FirebaseOptions, getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, sendPasswordResetEmail } from "firebase/auth";

const RESET_APP_NAME = "citeaadl-reset-auth";

const FALLBACK_FIREBASE_CONFIG: FirebaseOptions = {
  apiKey: "AIzaSyB9uxi9w3s9OHS2KQI0lS87T_ONMnc4P_E",
  authDomain: "citeaadl-200.firebaseapp.com",
  projectId: "citeaadl-200",
  storageBucket: "citeaadl-200.firebasestorage.app",
  messagingSenderId: "699139206749",
  appId: "1:699139206749:web:a6cb5c47aab05fafcb67b4",
  measurementId: "G-KCYMJJD58H",
};

function getFirebaseAuth() {
  const hasResetApp = getApps().some((app) => app.name === RESET_APP_NAME);
  const app = hasResetApp
    ? getApp(RESET_APP_NAME)
    : initializeApp(FALLBACK_FIREBASE_CONFIG, RESET_APP_NAME);
  return getAuth(app);
}

function mapResetError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/invalid-api-key":
      return "مفتاح Firebase API غير صالح في إعدادات النشر.";
    case "auth/invalid-email":
      return "صيغة البريد الإلكتروني غير صحيحة.";
    case "auth/too-many-requests":
      return "تم تجاوز عدد المحاولات المسموح به. حاول لاحقاً.";
    case "auth/network-request-failed":
      return "تعذر الاتصال بالشبكة. تحقق من الإنترنت.";
    default:
      return err instanceof Error
        ? err.message
        : "تعذر إرسال رابط إعادة تعيين كلمة المرور.";
  }
}

export async function sendManagerPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error("يرجى إدخال البريد الإلكتروني أولاً.");
  }

  try {
    const auth = getFirebaseAuth();
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (err) {
    throw new Error(mapResetError(err));
  }
}
