import {
  signInAnonymously,
  signInWithPopup,
  linkWithPopup,
  GoogleAuthProvider,
  type User,
} from 'firebase/auth';
import { auth } from '../firebase-config';
import { showToast } from '@/lib/toast';
import { createUserDocument } from '@/lib/user-service';
import { trackEvent } from '@/lib/analytics';

export const signInWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (err: any) {
    console.error("Google sign-in error:", err);
    if (err?.code === 'auth/popup-closed-by-user') {
      return;
    }
    if (err?.code === 'auth/account-exists-with-different-credential') {
      showToast("חשבון כבר קיים עם אמצעי אימות אחר.", "error");
      return;
    }
    showToast("התחברות עם Google נכשלה. נסה שוב.", "error");
  }
};

export const signInAsGuest = async () => {
  try {
    await signInAnonymously(auth);
  } catch (err) {
    console.error("Anonymous sign-in error:", err);
    showToast("התחברות כאורח נכשלה. נסה שוב.", "error");
  }
};

export type UpgradeGuestResult =
  | { ok: true; user: User }
  | { ok: false; cancelled?: boolean; errorMessage?: string };

export const upgradeGuestToGoogle = async (): Promise<UpgradeGuestResult> => {
  if (!auth.currentUser || !auth.currentUser.isAnonymous) {
    return { ok: false };
  }
  try {
    const provider = new GoogleAuthProvider();
    const result = await linkWithPopup(auth.currentUser, provider);
    await createUserDocument(result.user);
    trackEvent('guest_upgraded_google');
    showToast("החשבון שודרג ל-Google! כל הנתונים שלך נשמרו.", "success");
    return { ok: true, user: result.user };
  } catch (err: any) {
    console.error("Error linking guest account:", err);
    if (err?.code === 'auth/popup-closed-by-user') {
      return { ok: false, cancelled: true };
    }
    const errorMessage =
      err?.code === 'auth/credential-already-in-use'
        ? "חשבון Google זה כבר משויך למשתמש קיים."
        : "שגיאה בחיבור לחשבון Google. אנא נסה שוב.";
    showToast(errorMessage, "error");
    return { ok: false, errorMessage };
  }
};
