import {
  signInAnonymously,
  signInWithPopup,
  GoogleAuthProvider,
} from 'firebase/auth';
import { auth } from '../firebase-config';
import { showToast } from '@/lib/toast';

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
