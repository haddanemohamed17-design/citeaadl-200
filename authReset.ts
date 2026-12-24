import { FirebaseOptions, getApps, initializeApp } from "firebase/app";
import { getAuth, sendPasswordResetEmail } from "firebase/auth";

function resolveFirebaseConfig(): FirebaseOptions {
  const cloudCfg =
    typeof window !== "undefined" && window.CloudSync?.isConfigured?.()
      ? window.CloudSync.getConfig()
      : undefined;

  const winCfg = typeof window !== "undefined" ? window.CFG : undefined;

  const config: FirebaseOptions = {
    apiKey:
      cloudCfg?.apiKey ||
      winCfg?.apiKey ||
      import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain:
      cloudCfg?.authDomain ||
      winCfg?.authDomain ||
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId:
      cloudCfg?.projectId ||
      winCfg?.projectId ||
      import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };

  if (!config.apiKey) {
    throw new Error(
      "مفتاح Firebase API غير مضبوط. تأكد من وجود config.js أو متغيرات VITE_FIREBASE_*."
    );
  }

  return config;
}

function getFirebaseAuth() {
  const existingApp = getApps()[0];
  const app = existingApp ?? initializeApp(resolveFirebaseConfig());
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
