import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocs,
  getFirestore,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  INITIAL_ACCESSORIES,
  INITIAL_ACCESSORY_SALES,
  INITIAL_CLIENTS,
  INITIAL_CONTACTOLOGY,
  INITIAL_FRAMES,
  INITIAL_INSURANCES,
  INITIAL_LENS_CATALOG,
  INITIAL_REPAIRS,
  INITIAL_SELLERS,
  INITIAL_WORK_ORDERS,
} from '../data/seedData';
import { FirebaseConfigInput } from '../types/optical';

const FIREBASE_CONFIG_STORAGE_KEY = 'optigestion_firebase_config_v1';

let firebaseApp: FirebaseApp | null = null;
let firestoreDb: Firestore | null = null;

export function getSavedFirebaseConfig(): FirebaseConfigInput | null {
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.apiKey && parsed.projectId) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveFirebaseConfigToStorage(config: FirebaseConfigInput | null): void {
  if (!config) {
    localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
    firebaseApp = null;
    firestoreDb = null;
    return;
  }
  localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function initDynamicFirebase(config?: FirebaseConfigInput | null): {
  connected: boolean;
  db: Firestore | null;
  error?: string;
} {
  const targetConfig = config ?? getSavedFirebaseConfig();
  if (!targetConfig || !targetConfig.apiKey || !targetConfig.projectId) {
    firestoreDb = null;
    return { connected: false, db: null };
  }

  try {
    const existingApps = getApps();
    const appName = `optigestion-${targetConfig.projectId}`;
    const existing = existingApps.find((a) => a.name === appName);
    firebaseApp = existing || initializeApp(targetConfig, appName);
    firestoreDb = getFirestore(firebaseApp);
    return { connected: true, db: firestoreDb };
  } catch (err: unknown) {
    firestoreDb = null;
    return {
      connected: false,
      db: null,
      error: err instanceof Error ? err.message : 'Error al inicializar Firebase',
    };
  }
}

export function getActiveFirestore(): Firestore | null {
  return firestoreDb;
}

/**
 * Carga una colección completa desde Firestore (una sola lectura al iniciar o refrescar para cuidar la cuota del Plan Spark)
 */
export async function fetchCollectionFromFirestore<T>(collectionName: string): Promise<T[]> {
  if (!firestoreDb) return [];
  const snap = await getDocs(collection(firestoreDb, collectionName));
  const items: T[] = [];
  snap.forEach((docSnap) => {
    items.push({ ...(docSnap.data() as T), id: docSnap.id });
  });
  return items;
}

/**
 * Guarda o actualiza un documento en Firestore
 */
export async function upsertDocumentInFirestore<T extends { id: string }>(
  collectionName: string,
  item: T
): Promise<void> {
  if (!firestoreDb) return;
  const docRef = doc(firestoreDb, collectionName, item.id);
  await setDoc(docRef, item, { merge: true });
}

/**
 * Elimina un documento en Firestore
 */
export async function deleteDocumentFromFirestore(
  collectionName: string,
  docId: string
): Promise<void> {
  if (!firestoreDb) return;
  const docRef = doc(firestoreDb, collectionName, docId);
  await deleteDoc(docRef);
}

/**
 * Poblar colecciones iniciales en Firestore con un solo clic usando writeBatch (Plan Spark friendly)
 */
export async function seedInitialCatalogToFirestore(): Promise<{
  totalWritten: number;
}> {
  if (!firestoreDb) {
    throw new Error('Firebase no está conectado. Guarda una configuración válida primero.');
  }

  const batch = writeBatch(firestoreDb);
  let count = 0;

  for (const item of INITIAL_SELLERS) {
    batch.set(doc(firestoreDb, 'sellers', item.id), item);
    count++;
  }
  for (const item of INITIAL_CLIENTS) {
    batch.set(doc(firestoreDb, 'clients', item.id), item);
    count++;
  }
  for (const item of INITIAL_FRAMES) {
    batch.set(doc(firestoreDb, 'frames', item.id), item);
    count++;
  }
  for (const item of INITIAL_LENS_CATALOG) {
    batch.set(doc(firestoreDb, 'lens_catalog', item.id), item);
    count++;
  }
  for (const item of INITIAL_INSURANCES) {
    batch.set(doc(firestoreDb, 'insurances', item.id), item);
    count++;
  }
  for (const item of INITIAL_WORK_ORDERS) {
    batch.set(doc(firestoreDb, 'work_orders', item.id), item);
    count++;
  }
  for (const item of INITIAL_REPAIRS) {
    batch.set(doc(firestoreDb, 'repairs', item.id), item);
    count++;
  }
  for (const item of INITIAL_CONTACTOLOGY) {
    batch.set(doc(firestoreDb, 'contactology_records', item.id), item);
    count++;
  }
  for (const item of INITIAL_ACCESSORIES) {
    batch.set(doc(firestoreDb, 'accessories', item.id), item);
    count++;
  }
  for (const item of INITIAL_ACCESSORY_SALES) {
    batch.set(doc(firestoreDb, 'accessory_sales', item.id), item);
    count++;
  }

  await batch.commit();
  return { totalWritten: count };
}
