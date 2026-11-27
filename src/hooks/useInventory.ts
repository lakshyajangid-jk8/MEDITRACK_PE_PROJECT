import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutAccount,
} from '../firebase';
import {
  createSampleFamilyMembers,
  createSampleMedicines,
  DEFAULT_PREFERENCES,
} from '../data/sampleMedicines';
import type { FamilyMember, Medicine, UserPreferences } from '../types';
import { CATEGORY_IMAGES } from '../utils/medicineRules';

const STORAGE_KEYS = {
  medicines: 'meditrack_demo_medicines_v1',
  family: 'meditrack_demo_family_v1',
  prefs: 'meditrack_demo_prefs_v1',
};

function sanitizeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function clampString(val: string, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function loadDemoMedicines(): Medicine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.medicines);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const initial = createSampleMedicines('demo-user');
  try {
    localStorage.setItem(STORAGE_KEYS.medicines, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function loadDemoFamily(): FamilyMember[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.family);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  const initial = createSampleFamilyMembers('demo-user');
  try {
    localStorage.setItem(STORAGE_KEYS.family, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function loadDemoPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.prefs);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          defaultLowStockThreshold:
            typeof parsed.defaultLowStockThreshold === 'number'
              ? parsed.defaultLowStockThreshold
              : DEFAULT_PREFERENCES.defaultLowStockThreshold,
          reminderDays: Array.isArray(parsed.reminderDays)
            ? parsed.reminderDays
            : DEFAULT_PREFERENCES.reminderDays,
          storageLocations: Array.isArray(parsed.storageLocations)
            ? parsed.storageLocations
            : DEFAULT_PREFERENCES.storageLocations,
        };
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_PREFERENCES;
}

export type MedicineInput = Omit<Medicine, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;

export function useInventory() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [medicines, setMedicines] = useState<Medicine[]>(() => loadDemoMedicines());
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(() => loadDemoFamily());
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadDemoPrefs());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setMedicines(loadDemoMedicines());
        setFamilyMembers(loadDemoFamily());
        setPreferences(loadDemoPrefs());
        return;
      }

      setLoadingData(true);
      const userDocPath = `users/${nextUser.uid}`;
      try {
        const userRef = doc(db, 'users', nextUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: nextUser.uid,
            email: clampString(nextUser.email || '', 256),
            displayName: clampString(nextUser.displayName || 'MediTrack User', 120),
            defaultLowStockThreshold: DEFAULT_PREFERENCES.defaultLowStockThreshold,
            reminderDays: DEFAULT_PREFERENCES.reminderDays,
            storageLocations: DEFAULT_PREFERENCES.storageLocations,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        // Seed initial family & sample medicines on first login if empty
        const famCol = collection(db, 'users', nextUser.uid, 'familyMembers');
        const famSnap = await getDocs(famCol);
        if (famSnap.empty) {
          const batch = writeBatch(db);
          const seedFam = createSampleFamilyMembers(nextUser.uid);
          for (const member of seedFam) {
            batch.set(doc(db, 'users', nextUser.uid, 'familyMembers', member.id), {
              ...member,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          const medCol = collection(db, 'users', nextUser.uid, 'medicines');
          const medSnap = await getDocs(medCol);
          if (medSnap.empty) {
            const seedMeds = createSampleMedicines(nextUser.uid);
            for (const med of seedMeds) {
              batch.set(doc(db, 'users', nextUser.uid, 'medicines', med.id), {
                ...med,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userDocPath);
      } finally {
        setLoadingData(false);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;
    const userPath = `users/${uid}`;
    const medsPath = `users/${uid}/medicines`;
    const familyPath = `users/${uid}/familyMembers`;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPreferences({
            defaultLowStockThreshold:
              typeof data.defaultLowStockThreshold === 'number'
                ? data.defaultLowStockThreshold
                : DEFAULT_PREFERENCES.defaultLowStockThreshold,
            reminderDays: Array.isArray(data.reminderDays)
              ? data.reminderDays
              : DEFAULT_PREFERENCES.reminderDays,
            storageLocations: Array.isArray(data.storageLocations)
              ? data.storageLocations
              : DEFAULT_PREFERENCES.storageLocations,
          });
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, userPath)
    );

    const medsQuery = query(
      collection(db, 'users', uid, 'medicines'),
      orderBy('createdAt', 'desc')
    );
    const unsubMeds = onSnapshot(
      medsQuery,
      (snap) => {
        const list: Medicine[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId ?? uid),
            name: String(data.name ?? ''),
            category: data.category ?? 'Tablets',
            batchNumber: String(data.batchNumber ?? ''),
            mfgDate: String(data.mfgDate ?? ''),
            expiryDate: String(data.expiryDate ?? ''),
            quantity: Number(data.quantity ?? 0),
            unit: String(data.unit ?? 'units'),
            lowStockThreshold: Number(data.lowStockThreshold ?? 5),
            storageLocation: String(data.storageLocation ?? 'Kitchen Upper Cabinet'),
            familyMemberId: String(data.familyMemberId ?? 'fam-household'),
            familyMemberName: String(data.familyMemberName ?? 'Shared Household'),
            notes: String(data.notes ?? ''),
            imageUrl: String(data.imageUrl ?? ''),
            acknowledgedAlert: Boolean(data.acknowledgedAlert),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
        setMedicines(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, medsPath)
    );

    const unsubFamily = onSnapshot(
      collection(db, 'users', uid, 'familyMembers'),
      (snap) => {
        const list: FamilyMember[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId ?? uid),
            name: String(data.name ?? ''),
            relation: String(data.relation ?? 'Member'),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
        setFamilyMembers(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, familyPath)
    );

    return () => {
      unsubProfile();
      unsubMeds();
      unsubFamily();
    };
  }, [authReady, user]);

  // Persist demo state to localStorage when not authenticated
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.medicines, JSON.stringify(medicines));
    } catch {
      // ignore quota errors
    }
  }, [medicines, user]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.family, JSON.stringify(familyMembers));
    } catch {
      // ignore
    }
  }, [familyMembers, user]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences, user]);

  const addMedicine = useCallback(
    async (input: MedicineInput): Promise<Medicine> => {
      const id = sanitizeId('med');
      const now = new Date().toISOString();
      const safeImage =
        input.imageUrl && input.imageUrl.length <= 31500
          ? input.imageUrl
          : CATEGORY_IMAGES[input.category];

      const record: Medicine = {
        id,
        userId: user?.uid ?? 'demo-user',
        name: clampString(input.name, 160),
        category: input.category,
        batchNumber: clampString(input.batchNumber, 64),
        mfgDate: clampString(input.mfgDate, 20),
        expiryDate: clampString(input.expiryDate, 20),
        quantity: Math.max(0, Math.min(100000, Math.round(Number(input.quantity) || 0))),
        unit: clampString(input.unit || 'units', 32),
        lowStockThreshold: Math.max(
          0,
          Math.min(10000, Math.round(Number(input.lowStockThreshold) || 0))
        ),
        storageLocation: clampString(input.storageLocation || 'Kitchen Upper Cabinet', 100),
        familyMemberId: clampString(input.familyMemberId || 'fam-household', 128),
        familyMemberName: clampString(input.familyMemberName || 'Shared Household', 80),
        notes: clampString(input.notes, 500),
        imageUrl: clampString(safeImage, 31500),
        acknowledgedAlert: Boolean(input.acknowledgedAlert),
        createdAt: now,
        updatedAt: now,
      };

      if (!user) {
        setMedicines((prev) => [record, ...prev]);
        return record;
      }

      const path = `users/${user.uid}/medicines/${id}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'medicines', id), {
          ...record,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      return record;
    },
    [user]
  );

  const updateMedicine = useCallback(
    async (id: string, input: MedicineInput): Promise<void> => {
      const now = new Date().toISOString();
      const safeImage =
        input.imageUrl && input.imageUrl.length <= 31500
          ? input.imageUrl
          : CATEGORY_IMAGES[input.category];

      const payload = {
        name: clampString(input.name, 160),
        category: input.category,
        batchNumber: clampString(input.batchNumber, 64),
        mfgDate: clampString(input.mfgDate, 20),
        expiryDate: clampString(input.expiryDate, 20),
        quantity: Math.max(0, Math.min(100000, Math.round(Number(input.quantity) || 0))),
        unit: clampString(input.unit || 'units', 32),
        lowStockThreshold: Math.max(
          0,
          Math.min(10000, Math.round(Number(input.lowStockThreshold) || 0))
        ),
        storageLocation: clampString(input.storageLocation || 'Kitchen Upper Cabinet', 100),
        familyMemberId: clampString(input.familyMemberId || 'fam-household', 128),
        familyMemberName: clampString(input.familyMemberName || 'Shared Household', 80),
        notes: clampString(input.notes, 500),
        imageUrl: clampString(safeImage, 31500),
        acknowledgedAlert: Boolean(input.acknowledgedAlert),
      };

      if (!user) {
        setMedicines((prev) =>
          prev.map((m) => (m.id === id ? { ...m, ...payload, updatedAt: now } : m))
        );
        return;
      }

      const path = `users/${user.uid}/medicines/${id}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'medicines', id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const adjustQuantity = useCallback(
    async (id: string, delta: number): Promise<void> => {
      const target = medicines.find((m) => m.id === id);
      if (!target) return;
      const nextQty = Math.max(0, Math.min(100000, Math.round(target.quantity + delta)));
      const now = new Date().toISOString();

      if (!user) {
        setMedicines((prev) =>
          prev.map((m) => (m.id === id ? { ...m, quantity: nextQty, updatedAt: now } : m))
        );
        return;
      }

      const path = `users/${user.uid}/medicines/${id}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'medicines', id), {
          quantity: nextQty,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [medicines, user]
  );

  const acknowledgeAlert = useCallback(
    async (id: string, acknowledged: boolean): Promise<void> => {
      const now = new Date().toISOString();
      if (!user) {
        setMedicines((prev) =>
          prev.map((m) =>
            m.id === id ? { ...m, acknowledgedAlert: acknowledged, updatedAt: now } : m
          )
        );
        return;
      }

      const path = `users/${user.uid}/medicines/${id}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'medicines', id), {
          acknowledgedAlert: acknowledged,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const deleteMedicine = useCallback(
    async (id: string): Promise<void> => {
      if (!user) {
        setMedicines((prev) => prev.filter((m) => m.id !== id));
        return;
      }

      const path = `users/${user.uid}/medicines/${id}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'medicines', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user]
  );

  const addFamilyMember = useCallback(
    async (name: string, relation: string): Promise<void> => {
      const id = sanitizeId('fam');
      const now = new Date().toISOString();
      const member: FamilyMember = {
        id,
        userId: user?.uid ?? 'demo-user',
        name: clampString(name, 80),
        relation: clampString(relation || 'Family', 40),
        createdAt: now,
        updatedAt: now,
      };

      if (!user) {
        setFamilyMembers((prev) => [...prev, member]);
        return;
      }

      const path = `users/${user.uid}/familyMembers/${id}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'familyMembers', id), {
          ...member,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user]
  );

  const deleteFamilyMember = useCallback(
    async (id: string): Promise<void> => {
      if (!user) {
        setFamilyMembers((prev) => prev.filter((f) => f.id !== id));
        return;
      }

      const path = `users/${user.uid}/familyMembers/${id}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'familyMembers', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user]
  );

  const updateAlertPreferences = useCallback(
    async (defaultLowStockThreshold: number, reminderDays: number[]): Promise<void> => {
      const safeThreshold = Math.max(0, Math.min(1000, Math.round(defaultLowStockThreshold)));
      const safeDays = reminderDays.slice(0, 5).map((d) => Math.round(d));

      if (!user) {
        setPreferences((prev) => ({
          ...prev,
          defaultLowStockThreshold: safeThreshold,
          reminderDays: safeDays,
        }));
        return;
      }

      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          defaultLowStockThreshold: safeThreshold,
          reminderDays: safeDays,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const updateStorageLocations = useCallback(
    async (locations: string[]): Promise<void> => {
      const safeLocations = locations
        .map((l) => clampString(l, 100))
        .filter(Boolean)
        .slice(0, 20);

      if (!user) {
        setPreferences((prev) => ({
          ...prev,
          storageLocations: safeLocations,
        }));
        return;
      }

      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          storageLocations: safeLocations,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const resetSampleData = useCallback(async (): Promise<void> => {
    const uid = user?.uid ?? 'demo-user';
    const sampleMeds = createSampleMedicines(uid);
    const sampleFam = createSampleFamilyMembers(uid);

    if (!user) {
      setMedicines(sampleMeds);
      setFamilyMembers(sampleFam);
      setPreferences(DEFAULT_PREFERENCES);
      return;
    }

    const path = `users/${uid}/medicines`;
    try {
      const batch = writeBatch(db);
      const existingMeds = await getDocs(collection(db, 'users', uid, 'medicines'));
      existingMeds.forEach((d) => batch.delete(d.ref));
      const existingFam = await getDocs(collection(db, 'users', uid, 'familyMembers'));
      existingFam.forEach((d) => batch.delete(d.ref));

      for (const fam of sampleFam) {
        batch.set(doc(db, 'users', uid, 'familyMembers', fam.id), {
          ...fam,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const med of sampleMeds) {
        batch.set(doc(db, 'users', uid, 'medicines', med.id), {
          ...med,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, [user]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      await signOutAccount();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign out.';
      setAuthError(msg);
    }
  }, []);

  return {
    user,
    authReady,
    loadingData,
    authError,
    medicines,
    familyMembers,
    preferences,
    addMedicine,
    updateMedicine,
    adjustQuantity,
    acknowledgeAlert,
    deleteMedicine,
    addFamilyMember,
    deleteFamilyMember,
    updateAlertPreferences,
    updateStorageLocations,
    resetSampleData,
    handleSignIn,
    handleSignOut,
  };
}
