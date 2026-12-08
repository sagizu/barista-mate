'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
  } from "@/components/ui/alert-dialog";
  
import { updateProfile, GoogleAuthProvider, linkWithPopup, reauthenticateWithPopup } from 'firebase/auth';
import { doc, writeBatch } from 'firebase/firestore';
import { auth, db } from '../firebase-config';
import { deleteUserData, createUserDocument } from '@/lib/user-service';
import type { SavedBean } from '@/lib/types';
import { CoffeePassport } from './coffee-passport';

interface UserSettingsDialogProps {
  children: React.ReactNode;
  userBeans?: SavedBean[];
}

const UserSettingsDialog = ({ children, userBeans = [] }: UserSettingsDialogProps) => {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLinking, setIsLinking] = useState(false);

  const handleUpgradeGuestToGoogle = async () => {
    if (!auth.currentUser || !auth.currentUser.isAnonymous) return;
    setError('');
    setIsLinking(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await linkWithPopup(auth.currentUser, provider);
      await createUserDocument(result.user);
      setDisplayName(result.user.displayName || '');
      setOpen(false);
    } catch (err: any) {
      console.error('Error linking guest account:', err);
      if (err?.code === 'auth/credential-already-in-use') {
        setError('חשבון Google זה כבר משויך למשתמש קיים.');
      } else {
        setError('שגיאה בחיבור לחשבון Google. אנא נסה שוב.');
      }
    } finally {
      setIsLinking(false);
    }
  };

  const handleSave = async () => {
    if (!user || user.isAnonymous) return;
    setError('');
    setIsSaving(true);
    try {
        if (auth.currentUser) {
            await updateProfile(auth.currentUser, { displayName });
        }
        const userDocRef = doc(db, 'users', user.uid);
        const batch = writeBatch(db);
        batch.update(userDocRef, { displayName });
        await batch.commit();
        setOpen(false);
    } catch (err) {
      setError('שגיאה בעדכון השם.');
      console.error(err);
    } finally {
        setIsSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || user.isAnonymous) return;
    setIsDeleting(true);
    setError('');
    try {
        // Re-authenticate before deleting data if the last sign-in is older than 5 minutes
        const lastSignInTime = user.metadata?.lastSignInTime;
        if (lastSignInTime && auth.currentUser && typeof reauthenticateWithPopup === 'function') {
          const elapsedMs = Date.now() - Date.parse(lastSignInTime);
          if (!Number.isNaN(elapsedMs) && elapsedMs > 5 * 60 * 1000) {
            const provider = new GoogleAuthProvider();
            await reauthenticateWithPopup(auth.currentUser, provider);
          }
        }

        // Delete all data in firestore
        await deleteUserData(user.uid);

        // Delete user from auth
        await user.delete();
    } catch (error: any) {
        if (error?.code === 'auth/requires-recent-login') {
          setError("לצורך אבטחה, יש להתנתק ולהתחבר מחדש לפני מחיקת החשבון.");
        } else {
          setError("שגיאה במחיקת החשבון. אנא נסה שוב.");
        }
        console.error("Error deleting account:", error);
        setIsDeleting(false);
    }
  };


  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
        <DialogContent className="bg-[#1F1712] border-[#3E2C22] text-[#EAE0D5]">
        <DialogHeader>
          <DialogTitle>הגדרות חשבון</DialogTitle>
        </DialogHeader>
        {user?.isAnonymous ? (
          <div className="flex flex-col gap-4 py-2">
            <DialogDescription className="text-[#EAE0D5]/90">
              אתה מחובר כאורח. כדי לשמור את הנתונים שלך, עליך להירשם.
            </DialogDescription>
            {error && <p className="text-sm text-red-500 text-center">{error}</p>}
            <Button
              type="button"
              onClick={handleUpgradeGuestToGoogle}
              disabled={isLinking}
              className="w-full bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90"
            >
              {isLinking ? 'מתחבר...' : 'שדרג לחשבון Google ושמור נתונים'}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-6 py-2">
            <CoffeePassport userBeans={userBeans} userName={user?.displayName} />
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right text-[#EAE0D5]">
                שם
              </Label>
              <Input
                id="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="col-span-3"
              />
            </div>
            {error && <p className="text-sm text-red-500 text-center col-span-4">{error}</p>}

            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="w-full mt-4">מחיקת חשבון</Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-[#1F1712] border-[#3E2C22] text-[#EAE0D5]">
                    <AlertDialogHeader>
                    <AlertDialogTitle>האם אתה בטוח?</AlertDialogTitle>
                    <AlertDialogDescription>
                        פעולה זו תמחק את חשבונך ואת כל הנתונים המשויכים אליו לצמיתות. לא ניתן יהיה לשחזר את הנתונים.
                    </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                    <AlertDialogCancel>ביטול</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteAccount} disabled={isDeleting}>
                        {isDeleting ? 'מוחק...' : 'מחק חשבון'}
                    </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            </div>
          </div>
        )}
        <DialogFooter>
            {!user?.isAnonymous && <Button onClick={handleSave} disabled={isSaving}>{isSaving ? 'שומר...' : 'שמור שינויים'}</Button>}
            <Button variant="outline" onClick={() => setOpen(false)}>סגור</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default UserSettingsDialog;
