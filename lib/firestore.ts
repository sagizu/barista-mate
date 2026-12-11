
import { auth, db } from "@/firebase-config";
import { collection, addDoc, doc, updateDoc, deleteDoc, serverTimestamp, setDoc, getDoc, arrayUnion, query, where, getDocs, arrayRemove, deleteField, orderBy, limit, writeBatch } from "firebase/firestore";
import type { SavedBean, MaintenanceDates, GeneralSettings, DialInRecord } from "./types";
const getBeansCollection = () => {
    const user = auth.currentUser;
    if (!user) throw new Error("User not authenticated");
    return collection(db, "users", user.uid, "beans");
}

const getPrivateRoastersDocRef = () => {
    const user = auth.currentUser;
    if (!user) throw new Error("User not authenticated");
    return doc(db, "users", user.uid, "roasters", "private");
};

const handleError = (error: any, operation: string) => {
    console.error(`Firestore operation "${operation}" failed`, error);
    if (error.code === 'permission-denied') {
        console.error("Firestore security rules denied the request.");
    }
    throw error; // Re-throw the error so UI can handle it
}

// Add a new bean
export const addBean = async (beanData: Omit<SavedBean, 'id' | 'createdAt'>) => {
    try {
        const beansCollection = getBeansCollection();
        const sanitizedBeanData = {
            ...beanData,
            beanName: beanData.beanName?.trim(),
            roasterName: beanData.roasterName?.trim(),
        } as any;
        
        for (const key in sanitizedBeanData) {
            if (sanitizedBeanData[key] === null) {
                delete sanitizedBeanData[key];
            }
        }
        
        const isTestData = process.env.NODE_ENV === 'development' || 
                           process.env.NODE_ENV === 'test' || 
                           process.env.VITEST != null;
        
        return await addDoc(beansCollection, {
            ...sanitizedBeanData,
            isTestData,
            createdAt: serverTimestamp()
        });
    } catch (error) {
        handleError(error, 'addBean');
    }
};

// Update an existing bean
export const updateBean = async (id: string, updates: Partial<Omit<SavedBean, 'id'>>) => {
    try {
        const beansCollection = getBeansCollection();
        const sanitizedUpdates = { ...updates } as any;
        if (sanitizedUpdates.beanName) {
            sanitizedUpdates.beanName = sanitizedUpdates.beanName.trim();
        }
        if (sanitizedUpdates.roasterName) {
            sanitizedUpdates.roasterName = sanitizedUpdates.roasterName.trim();
        }
        
        for (const key in sanitizedUpdates) {
            if (sanitizedUpdates[key] === null) {
                sanitizedUpdates[key] = deleteField();
            }
        }
        const beanRef = doc(beansCollection, id);
        return await updateDoc(beanRef, sanitizedUpdates);
    } catch (error) {
        handleError(error, 'updateBean');
    }
};

// Delete a bean
export const deleteBean = async (id: string) => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("User not authenticated");
        const beansCollection = getBeansCollection();
        const beanRef = doc(beansCollection, id);
        
        // Fetch the bean to check if it has an image
        const beanDoc = await getDoc(beanRef);
        if (beanDoc.exists()) {
            const beanData = beanDoc.data() as SavedBean;
            if (beanData.imageUrl) {
                // We need to import deleteBeanImage, we can do it dynamically or statically
                const { deleteBeanImage } = await import('./storage');
                await deleteBeanImage(beanData.imageUrl);
            }
        }

        // Atomically clear activeBeanId (if active) and delete the bean document
        const userRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userRef);
        const batch = writeBatch(db);
        if (userDoc.exists() && userDoc.data()?.settings?.general?.activeBeanId === id) {
            batch.set(
                userRef,
                {
                    settings: {
                        general: {
                            activeBeanId: null,
                            activeBeanOpenedDate: "",
                        },
                    },
                },
                { merge: true }
            );
        }
        batch.delete(beanRef);
        await batch.commit();
    } catch (error) {
        handleError(error, 'deleteBean');
    }
};

// Update maintenance dates
export const updateMaintenanceDates = async (updates: Partial<MaintenanceDates>) => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("User not authenticated");
        const maintenanceRef = doc(db, 'users', user.uid, 'maintenance', 'log');
        return await setDoc(maintenanceRef, updates, { merge: true });
    } catch (error) {
        handleError(error, 'updateMaintenanceDates');
    }
};

// Update general settings
export const updateGeneralSettings = async (updates: Partial<GeneralSettings>) => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("User not authenticated");
        const userRef = doc(db, 'users', user.uid);
        return await setDoc(userRef, { settings: { general: updates } }, { merge: true });
    } catch (error) {
        handleError(error, 'updateGeneralSettings');
    }
};

// Update maintenance frequencies
export const updateMaintenanceFrequencies = async (frequencies: {[key: string]: number}) => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("User not authenticated");
        const userRef = doc(db, 'users', user.uid);
        return await setDoc(userRef, { preferences: { maintenanceFrequencies: frequencies } }, { merge: true });
    } catch (error) {
        handleError(error, 'updateMaintenanceFrequencies');
    }
};



// Save the last shot record and atomically append (or update) shot history
export const saveLastShot = async (
    record: Omit<DialInRecord, 'createdAt' | 'id'>,
    existingHistoryId?: string | null
): Promise<string | undefined> => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("User not authenticated");
        const cleanRecord = Object.fromEntries(
            Object.entries(record).filter(([, v]) => v !== undefined)
        );
        const payload = {
            ...cleanRecord,
            createdAt: serverTimestamp(),
        };
        const lastShotRef = doc(db, 'users', user.uid, 'lastShot', 'current');
        const historyCol = collection(db, 'users', user.uid, 'lastShot');
        const historyRef = existingHistoryId
            ? doc(db, 'users', user.uid, 'lastShot', existingHistoryId)
            : doc(historyCol);

        const batch = writeBatch(db);
        batch.set(lastShotRef, payload);
        batch.set(historyRef, payload);
        await batch.commit();
        return historyRef.id;
    } catch (error) {
        handleError(error, 'saveLastShot');
        return undefined;
    }
};

export const getRecentShots = async (beanId?: string | null): Promise<DialInRecord[]> => {
    try {
        const user = auth.currentUser;
        if (!user) return [];
        const historyCol = collection(db, 'users', user.uid, 'lastShot');
        const q = beanId
            ? query(historyCol, where('beanId', '==', beanId), orderBy('createdAt', 'desc'), limit(6))
            : query(historyCol, orderBy('createdAt', 'desc'), limit(6));
        const snapshot = await getDocs(q);
        return snapshot.docs
            .filter((d) => d.id !== 'current')
            .slice(0, 5)
            .map((d) => ({ id: d.id, ...(d.data() as DialInRecord) }));
    } catch (error: any) {
        if (error?.code === 'permission-denied') return [];
        return [];
    }
};

export const addPrivateRoaster = async (roasterName: string) => {
    try {
        const privateRoastersDocRef = getPrivateRoastersDocRef();
        return await setDoc(privateRoastersDocRef, {
            names: arrayUnion(roasterName)
        }, { merge: true });
    } catch (error) {
        handleError(error, 'addPrivateRoaster');
    }
};

export const getPrivateRoasters = async (): Promise<string[]> => {
    try {
        const privateRoastersDocRef = getPrivateRoastersDocRef();
        const docSnap = await getDoc(privateRoastersDocRef);
        if (docSnap.exists()) {
            return docSnap.data().names || [];
        }
        return [];
    } catch (error) {
        handleError(error, 'getPrivateRoasters');
        return []; // Return empty array on error
    }
};

const getBeansByRoaster = async (roasterName: string): Promise<SavedBean[]> => {
    try {
        const beansCollection = getBeansCollection();
        const q = query(beansCollection, where("roasterName", "==", roasterName));
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SavedBean));
    } catch (error) {
        handleError(error, 'getBeansByRoaster');
        return []; // Return empty array on error
    }
}

export const deletePrivateRoaster = async (roasterName: string) => {
    try {
        const beans = await getBeansByRoaster(roasterName);
        if (beans.length > 0) {
            throw new Error(`לא ניתן למחוק את בית הקלייה "${roasterName}" מאחר ויש לו פולים משויכים.`);
        }

        const privateRoastersDocRef = getPrivateRoastersDocRef();
        return await updateDoc(privateRoastersDocRef, {
            names: arrayRemove(roasterName)
        });
    } catch (error) {
        handleError(error, 'deletePrivateRoaster');
    }
};

export const submitFeedback = async (message: string) => {
    try {
        const user = auth.currentUser;
        const userContext = user ? user.email : "anonymous";
        const feedbackCollection = collection(db, "feedback");
        return await addDoc(feedbackCollection, {
            message: message.trim(),
            timestamp: serverTimestamp(),
            userContext,
        });
    } catch (error) {
        handleError(error, "submitFeedback");
    }
};

const GLOBAL_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let globalRoastersCache: { data: { id: string; name: string }[]; fetchedAt: number } | null = null;
const globalBeansCache = new Map<
  string,
  { data: { id: string; roasterName: string; beanName: string; roastLevel?: number; flavorTags?: string[] }[]; fetchedAt: number }
>();

export const getGlobalRoasters = async (): Promise<{id: string, name: string}[]> => {
    if (globalRoastersCache && Date.now() - globalRoastersCache.fetchedAt < GLOBAL_CACHE_TTL_MS) {
        return globalRoastersCache.data;
    }
    try {
        const globalRoastersRef = collection(db, "global_roasters");
        const querySnapshot = await getDocs(globalRoastersRef);
        const data = querySnapshot.docs.map(doc => ({
            id: doc.id,
            name: String(doc.data().name || '').trim()
        })).filter(r => Boolean(r.name));
        globalRoastersCache = { data, fetchedAt: Date.now() };
        return data;
    } catch (error: any) {
        if (error.code === 'permission-denied') return [];
        handleError(error, 'getGlobalRoasters');
        return [];
    }
};

export const getGlobalBeans = async (roasterName: string): Promise<{id: string, roasterName: string, beanName: string, roastLevel?: number, flavorTags?: string[]}[]> => {
    const cacheKey = roasterName.trim().toLowerCase();
    const cached = globalBeansCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < GLOBAL_CACHE_TTL_MS) {
        return cached.data;
    }
    try {
        const globalBeansRef = collection(db, "global_beans");
        const q = query(globalBeansRef, where("roasterName", "==", roasterName.trim()));
        const querySnapshot = await getDocs(q);
        const data = querySnapshot.docs.map(doc => {
            const rawRoast = doc.data().roastLevel;
            const parsedRoast = rawRoast !== undefined && rawRoast !== null ? Number(rawRoast) : undefined;
            return {
                id: doc.id,
                roasterName: String(doc.data().roasterName || '').trim(),
                beanName: String(doc.data().beanName || '').trim(),
                roastLevel: !Number.isNaN(parsedRoast) ? parsedRoast : undefined,
                flavorTags: doc.data().flavorTags,
            };
        });
        globalBeansCache.set(cacheKey, { data, fetchedAt: Date.now() });
        return data;
    } catch (error: any) {
        if (error.code === 'permission-denied') return [];
        handleError(error, 'getGlobalBeans');
        return [];
    }
};

export const submitForVerification = async (type: 'roaster' | 'bean', data: any) => {
    // Invalidate client global caches when submitting a new catalog entry
    if (type === 'roaster') {
        globalRoastersCache = null;
    } else if (data?.roasterName) {
        globalBeansCache.delete(String(data.roasterName).trim().toLowerCase());
    }
    try {
        const user = auth.currentUser;
        if (!user) return; // Silent return if disconnected
        if (data?.isTestData) return;

        // Immediately promote to global_roasters / global_beans via the server sync endpoint (registered users only)
        if (typeof fetch === 'function' && !user.isAnonymous && typeof user.getIdToken === 'function') {
            try {
                const idToken = await user.getIdToken();
                const res = await fetch('/api/catalog/sync', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${idToken}`,
                    },
                    body: JSON.stringify({ type, data }),
                });
                if (res.ok) {
                    return;
                }
            } catch {
                // Fall back to pending_verification queue below if offline
            }
        }
        
        const pendingRef = collection(db, "pending_verification");
        await addDoc(pendingRef, {
            type,
            ...data,
            submittedBy: user.uid,
            submittedAt: serverTimestamp(),
            status: 'pending'
        });
    } catch (error: any) {
        // We gracefully ignore permission errors if validation rules are strict or logging out
        if (error?.code !== 'permission-denied') {
            console.error("Error submitting for verification:", error);
        }
    }
};
