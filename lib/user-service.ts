import { db } from '@/firebase-config';
import {
  doc,
  writeBatch,
  collection,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
  type DocumentReference,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { deleteBeanImage } from './storage';

const MAX_BATCH_OPS = 450;

export const createUserDocument = async (user: User) => {
  const userDocRef = doc(db, 'users', user.uid);

  try {
    const existingSnap = await getDoc(userDocRef);
    const userData: Record<string, any> = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
    };

    if (!existingSnap.exists()) {
      userData.createdAt = serverTimestamp();
    }

    await setDoc(userDocRef, userData, { merge: true });
  } catch (error) {
    console.error('Error creating user document:', error);
  }
};

export const deleteUserData = async (userId: string) => {
  const refsToDelete: DocumentReference[] = [];
  const subcollections = ['beans', 'maintenance', 'roasters', 'lastShot'];

  for (const subcol of subcollections) {
    const colRef = collection(db, 'users', userId, subcol);
    const snapshot = await getDocs(colRef);
    for (const docSnap of snapshot.docs) {
      if (subcol === 'beans') {
        const beanData = docSnap.data();
        if (beanData?.imageUrl) {
          await deleteBeanImage(beanData.imageUrl);
        }
      }
      refsToDelete.push(docSnap.ref);
    }
  }

  // Delete the user document itself last
  refsToDelete.push(doc(db, 'users', userId));

  // Commit in chunks to respect Firestore's 500-operation writeBatch limit
  for (let i = 0; i < refsToDelete.length; i += MAX_BATCH_OPS) {
    const chunk = refsToDelete.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
  }
};
