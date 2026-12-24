import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "./firebase";

export async function sendManagerPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error("يرجى إدخال البريد الإلكتروني أولاً.");
  }
  await sendPasswordResetEmail(auth, cleanEmail);
}
