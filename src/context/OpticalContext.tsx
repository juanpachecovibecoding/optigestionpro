import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
import {
  deleteDocumentFromFirestore,
  fetchCollectionFromFirestore,
  getSavedFirebaseConfig,
  initDynamicFirebase,
  saveFirebaseConfigToStorage,
  seedInitialCatalogToFirestore,
  upsertDocumentInFirestore,
} from '../services/firebaseService';
import {
  createWorkOrderInSqlite,
  deleteFromSqlite,
  fetchSqliteBootstrap,
  fetchSqliteStatus,
  recordAccessorySaleInSqlite,
  resetDemoDataInSqlite,
  restoreJsonBackupInSqlite,
  SqliteServerStatus,
  subscribeToSqliteEvents,
  upsertInSqlite,
} from '../services/sqliteApiService';
import {
  AccessoryItem,
  AccessorySale,
  Client,
  ContactologyRecord,
  FirebaseConfigInput,
  Frame,
  Insurance,
  LensCatalogItem,
  PaymentMethod,
  RepairOrder,
  Seller,
  WorkOrder,
  WorkOrderStatus,
} from '../types/optical';

const LS_PREFIX = 'optigestion_data_v1_';

function loadFromLocal<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveToLocal<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(data));
  } catch (e) {
    console.warn('No se pudo guardar espejo en localStorage:', e);
  }
}

interface OpticalContextValue {
  sellers: Seller[];
  clients: Client[];
  frames: Frame[];
  lenses: LensCatalogItem[];
  insurances: Insurance[];
  workOrders: WorkOrder[];
  repairs: RepairOrder[];
  contactologyRecords: ContactologyRecord[];
  accessories: AccessoryItem[];
  accessorySales: AccessorySale[];
  isSqliteConnected: boolean;
  sqliteStatus: SqliteServerStatus | null;
  isFirebaseConnected: boolean;
  firebaseConfig: FirebaseConfigInput | null;
  firebaseStatusMessage: string;
  isSyncing: boolean;
  nextOTNumber: number;
  nextLibroNumber: number;
  nextPaginaNumber: number;
  nextFrameBarcode: () => string;
  nextAccessoryBarcode: () => string;
  // Actions
  refreshSqliteData: () => Promise<void>;
  restoreJsonBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
  connectFirebase: (config: FirebaseConfigInput | null) => Promise<{ ok: boolean; message: string }>;
  seedFirestoreCatalog: () => Promise<{ ok: boolean; message: string }>;
  refreshFromFirestore: () => Promise<void>;
  resetLocalDemoData: () => Promise<void>;
  addOrUpdateSeller: (seller: Seller) => Promise<void>;
  deleteSeller: (id: string) => Promise<void>;
  addOrUpdateClient: (client: Client) => Promise<void>;
  addOrUpdateFrame: (frame: Frame) => Promise<void>;
  deleteFrame: (id: string) => Promise<void>;
  addOrUpdateLens: (lens: LensCatalogItem) => Promise<void>;
  deleteLens: (id: string) => Promise<void>;
  addOrUpdateInsurance: (ins: Insurance) => Promise<void>;
  deleteInsurance: (id: string) => Promise<void>;
  createWorkOrder: (order: WorkOrder, clientToSave: Client) => Promise<void>;
  updateWorkOrderStatus: (id: string, status: WorkOrderStatus) => Promise<void>;
  registerWorkOrderBalancePayment: (id: string, amount: number, method: PaymentMethod) => Promise<void>;
  addOrUpdateRepair: (repair: RepairOrder) => Promise<void>;
  addOrUpdateContactology: (record: ContactologyRecord) => Promise<void>;
  addOrUpdateAccessory: (acc: AccessoryItem) => Promise<void>;
  recordAccessorySale: (sale: AccessorySale) => Promise<void>;
}

const OpticalContext = createContext<OpticalContextValue | undefined>(undefined);

export const OpticalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sellers, setSellers] = useState<Seller[]>(() =>
    loadFromLocal('sellers', INITIAL_SELLERS)
  );
  const [clients, setClients] = useState<Client[]>(() => loadFromLocal('clients', INITIAL_CLIENTS));
  const [frames, setFrames] = useState<Frame[]>(() => loadFromLocal('frames', INITIAL_FRAMES));
  const [lenses, setLenses] = useState<LensCatalogItem[]>(() =>
    loadFromLocal('lens_catalog', INITIAL_LENS_CATALOG)
  );
  const [insurances, setInsurances] = useState<Insurance[]>(() =>
    loadFromLocal('insurances', INITIAL_INSURANCES)
  );
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(() =>
    loadFromLocal('work_orders', INITIAL_WORK_ORDERS)
  );
  const [repairs, setRepairs] = useState<RepairOrder[]>(() =>
    loadFromLocal('repairs', INITIAL_REPAIRS)
  );
  const [contactologyRecords, setContactologyRecords] = useState<ContactologyRecord[]>(() =>
    loadFromLocal('contactology_records', INITIAL_CONTACTOLOGY)
  );
  const [accessories, setAccessories] = useState<AccessoryItem[]>(() =>
    loadFromLocal('accessories', INITIAL_ACCESSORIES)
  );
  const [accessorySales, setAccessorySales] = useState<AccessorySale[]>(() =>
    loadFromLocal('accessory_sales', INITIAL_ACCESSORY_SALES)
  );

  const [isSqliteConnected, setIsSqliteConnected] = useState<boolean>(false);
  const [sqliteStatus, setSqliteStatus] = useState<SqliteServerStatus | null>(null);
  const isSqliteRef = useRef<boolean>(false);

  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseConfigInput | null>(() =>
    getSavedFirebaseConfig()
  );
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(false);
  const [firebaseStatusMessage, setFirebaseStatusMessage] = useState<string>(
    'Verificando base de datos SQLite local...'
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Espejo secundario en navegador para caso sin servidor
  useEffect(() => saveToLocal('sellers', sellers), [sellers]);
  useEffect(() => saveToLocal('clients', clients), [clients]);
  useEffect(() => saveToLocal('frames', frames), [frames]);
  useEffect(() => saveToLocal('lens_catalog', lenses), [lenses]);
  useEffect(() => saveToLocal('insurances', insurances), [insurances]);
  useEffect(() => saveToLocal('work_orders', workOrders), [workOrders]);
  useEffect(() => saveToLocal('repairs', repairs), [repairs]);
  useEffect(() => saveToLocal('contactology_records', contactologyRecords), [contactologyRecords]);
  useEffect(() => saveToLocal('accessories', accessories), [accessories]);
  useEffect(() => saveToLocal('accessory_sales', accessorySales), [accessorySales]);

  const refreshSqliteData = useCallback(async () => {
    const [status, bootstrap] = await Promise.all([
      fetchSqliteStatus(),
      fetchSqliteBootstrap(),
    ]);

    if (status && bootstrap) {
      isSqliteRef.current = true;
      setIsSqliteConnected(true);
      setSqliteStatus(status);
      if (Array.isArray(bootstrap.sellers) && bootstrap.sellers.length > 0) {
        setSellers(bootstrap.sellers);
      }
      setClients(bootstrap.clients);
      setFrames(bootstrap.frames);
      setLenses(bootstrap.lens_catalog);
      setInsurances(bootstrap.insurances);
      setWorkOrders(
        bootstrap.work_orders.sort((a, b) => (b.numeroOT || 0) - (a.numeroOT || 0))
      );
      setRepairs(bootstrap.repairs);
      setContactologyRecords(bootstrap.contactology_records);
      setAccessories(bootstrap.accessories);
      setAccessorySales(bootstrap.accessory_sales);

      const savedFb = getSavedFirebaseConfig();
      if (savedFb?.projectId) {
        setFirebaseStatusMessage(
          `SQLite en Disco (${status.fileSizeKb} KB) + Respaldo Firestore (${savedFb.projectId})`
        );
      } else {
        setFirebaseStatusMessage(
          `SQLite en Disco Activo · Red Local Wi-Fi Lista (${status.totalRecords} reg.)`
        );
      }
    } else {
      isSqliteRef.current = false;
      setIsSqliteConnected(false);
      setSqliteStatus(null);
      setFirebaseStatusMessage('Modo Navegador Local (Servidor SQLite no detectado)');
    }
  }, []);

  const refreshFromFirestore = async () => {
    setIsSyncing(true);
    try {
      const [
        fsClients,
        fsFrames,
        fsLenses,
        fsInsurances,
        fsOrders,
        fsRepairs,
        fsContact,
        fsAccessories,
        fsAccSales,
      ] = await Promise.all([
        fetchCollectionFromFirestore<Client>('clients'),
        fetchCollectionFromFirestore<Frame>('frames'),
        fetchCollectionFromFirestore<LensCatalogItem>('lens_catalog'),
        fetchCollectionFromFirestore<Insurance>('insurances'),
        fetchCollectionFromFirestore<WorkOrder>('work_orders'),
        fetchCollectionFromFirestore<RepairOrder>('repairs'),
        fetchCollectionFromFirestore<ContactologyRecord>('contactology_records'),
        fetchCollectionFromFirestore<AccessoryItem>('accessories'),
        fetchCollectionFromFirestore<AccessorySale>('accessory_sales'),
      ]);

      if (!isSqliteRef.current) {
        if (fsClients.length > 0) setClients(fsClients);
        if (fsFrames.length > 0) setFrames(fsFrames);
        if (fsLenses.length > 0) setLenses(fsLenses);
        if (fsInsurances.length > 0) setInsurances(fsInsurances);
        if (fsOrders.length > 0) {
          setWorkOrders(fsOrders.sort((a, b) => b.numeroOT - a.numeroOT));
        }
        if (fsRepairs.length > 0) setRepairs(fsRepairs);
        if (fsContact.length > 0) setContactologyRecords(fsContact);
        if (fsAccessories.length > 0) setAccessories(fsAccessories);
        if (fsAccSales.length > 0) setAccessorySales(fsAccSales);
      }
    } catch (err) {
      console.warn('Aviso al sincronizar colecciones desde Firestore:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let unsubscribeSse = () => {};

    const init = async () => {
      await refreshSqliteData();
      if (isSqliteRef.current) {
        unsubscribeSse = subscribeToSqliteEvents(() => {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            refreshSqliteData();
          }, 180);
        });
      }

      const saved = getSavedFirebaseConfig();
      if (saved) {
        const res = initDynamicFirebase(saved);
        if (res.connected) {
          setIsFirebaseConnected(true);
          if (!isSqliteRef.current) {
            setFirebaseStatusMessage(`Conectado a Firestore (${saved.projectId})`);
            await refreshFromFirestore();
          }
        }
      }
    };

    init();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      unsubscribeSse();
    };
  }, [refreshSqliteData]);

  const restoreJsonBackup = async (file: File): Promise<{ ok: boolean; message: string }> => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (isSqliteRef.current) {
        const res = await restoreJsonBackupInSqlite(parsed);
        if (!res.ok) {
          return { ok: false, message: res.error || 'No se pudo restaurar el respaldo en SQLite.' };
        }
        await refreshSqliteData();
        return {
          ok: true,
          message: `Respaldo restaurado en SQLite correctamente (${res.restoredCount || 0} registros).`,
        };
      }

      const cols = parsed?.collections;
      if (!cols) {
        return { ok: false, message: 'El archivo JSON no tiene el formato de respaldo esperado.' };
      }
      if (Array.isArray(cols.sellers)) setSellers(cols.sellers);
      if (Array.isArray(cols.clients)) setClients(cols.clients);
      if (Array.isArray(cols.frames)) setFrames(cols.frames);
      if (Array.isArray(cols.lens_catalog)) setLenses(cols.lens_catalog);
      if (Array.isArray(cols.insurances)) setInsurances(cols.insurances);
      if (Array.isArray(cols.work_orders)) setWorkOrders(cols.work_orders);
      if (Array.isArray(cols.repairs)) setRepairs(cols.repairs);
      if (Array.isArray(cols.contactology_records)) {
        setContactologyRecords(cols.contactology_records);
      }
      if (Array.isArray(cols.accessories)) setAccessories(cols.accessories);
      if (Array.isArray(cols.accessory_sales)) setAccessorySales(cols.accessory_sales);
      return { ok: true, message: 'Respaldo restaurado en almacenamiento local.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Archivo JSON inválido.',
      };
    }
  };

  const connectFirebase = async (
    config: FirebaseConfigInput | null
  ): Promise<{ ok: boolean; message: string }> => {
    if (!config) {
      saveFirebaseConfigToStorage(null);
      setFirebaseConfig(null);
      setIsFirebaseConnected(false);
      await refreshSqliteData();
      return {
        ok: true,
        message: isSqliteRef.current
          ? 'Respaldo en nube desvinculado. Trabajando 100% sobre SQLite en disco.'
          : 'Desconectado de Firebase. Usando almacenamiento local.',
      };
    }

    const res = initDynamicFirebase(config);
    if (!res.connected) {
      setIsFirebaseConnected(false);
      return { ok: false, message: res.error || 'No se pudo inicializar Firebase' };
    }

    saveFirebaseConfigToStorage(config);
    setFirebaseConfig(config);
    setIsFirebaseConnected(true);
    if (isSqliteRef.current) {
      await refreshSqliteData();
    } else {
      setFirebaseStatusMessage(`Conectado a Firestore (${config.projectId})`);
      await refreshFromFirestore();
    }
    return {
      ok: true,
      message: `Respaldo secundario conectado a "${config.projectId}" en Cloud Firestore.`,
    };
  };

  const seedFirestoreCatalog = async (): Promise<{ ok: boolean; message: string }> => {
    setIsSyncing(true);
    try {
      const { totalWritten } = await seedInitialCatalogToFirestore();
      await refreshFromFirestore();
      return {
        ok: true,
        message: `Catálogo sincronizado en Firestore con éxito (${totalWritten} documentos).`,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Error al escribir lote en Firestore.',
      };
    } finally {
      setIsSyncing(false);
    }
  };

  const resetLocalDemoData = async () => {
    if (isSqliteRef.current) {
      await resetDemoDataInSqlite();
      await refreshSqliteData();
      return;
    }
    setSellers(INITIAL_SELLERS);
    setClients(INITIAL_CLIENTS);
    setFrames(INITIAL_FRAMES);
    setLenses(INITIAL_LENS_CATALOG);
    setInsurances(INITIAL_INSURANCES);
    setWorkOrders(INITIAL_WORK_ORDERS);
    setRepairs(INITIAL_REPAIRS);
    setContactologyRecords(INITIAL_CONTACTOLOGY);
    setAccessories(INITIAL_ACCESSORIES);
    setAccessorySales(INITIAL_ACCESSORY_SALES);
  };

  const nextOTNumber =
    workOrders.reduce((max, o) => (o.numeroOT > max ? o.numeroOT : max), 134500) + 1;

  const nextLibroNumber = workOrders.reduce(
    (max, o) => ((o.libro || 160) > max ? o.libro || 160 : max),
    160
  );

  const nextPaginaNumber =
    workOrders.reduce(
      (max, o) => ((o.pagina || 140) > max ? o.pagina || 140 : max),
      144
    ) + 1;

  const nextFrameBarcode = (): string => {
    const maxNum = frames.reduce((max, f) => {
      const match = f.codigoBarras.match(/(\d+)$/);
      const n = match ? parseInt(match[1], 10) : 100;
      return n > max ? n : max;
    }, 100);
    return `ARM-${String(maxNum + 1).padStart(6, '0')}`;
  };

  const nextAccessoryBarcode = (): string => {
    const maxNum = accessories.reduce((max, a) => {
      const match = a.codigoBarras.match(/(\d+)$/);
      const n = match ? parseInt(match[1], 10) : 200;
      return n > max ? n : max;
    }, 200);
    return `ACC-${String(maxNum + 1).padStart(6, '0')}`;
  };

  const addOrUpdateSeller = async (seller: Seller) => {
    setSellers((prev) => {
      const idx = prev.findIndex((s) => s.id === seller.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = seller;
        return updated;
      }
      return [...prev, seller];
    });
    if (isSqliteRef.current) {
      await upsertInSqlite('sellers', seller).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('sellers', seller).catch(console.warn);
    }
  };

  const deleteSeller = async (id: string) => {
    setSellers((prev) => prev.filter((s) => s.id !== id));
    if (isSqliteRef.current) {
      await deleteFromSqlite('sellers', id).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await deleteDocumentFromFirestore('sellers', id).catch(console.warn);
    }
  };

  const addOrUpdateClient = async (client: Client) => {
    setClients((prev) => {
      const idx = prev.findIndex((c) => c.id === client.id || c.dni === client.dni);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = client;
        return updated;
      }
      return [client, ...prev];
    });
    if (isSqliteRef.current) {
      await upsertInSqlite('clients', client).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('clients', client).catch(console.warn);
    }
  };

  const addOrUpdateFrame = async (frame: Frame) => {
    setFrames((prev) => {
      const idx = prev.findIndex((f) => f.id === frame.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = frame;
        return updated;
      }
      return [frame, ...prev];
    });
    if (isSqliteRef.current) {
      await upsertInSqlite('frames', frame).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('frames', frame).catch(console.warn);
    }
  };

  const deleteFrame = async (id: string) => {
    setFrames((prev) => prev.filter((f) => f.id !== id));
    if (isSqliteRef.current) {
      await deleteFromSqlite('frames', id).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await deleteDocumentFromFirestore('frames', id).catch(console.warn);
    }
  };

  const addOrUpdateLens = async (lens: LensCatalogItem) => {
    setLenses((prev) => {
      const idx = prev.findIndex((l) => l.id === lens.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = lens;
        return updated;
      }
      return [...prev, lens];
    });
    if (isSqliteRef.current) {
      await upsertInSqlite('lens_catalog', lens).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('lens_catalog', lens).catch(console.warn);
    }
  };

  const deleteLens = async (id: string) => {
    setLenses((prev) => prev.filter((l) => l.id !== id));
    if (isSqliteRef.current) {
      await deleteFromSqlite('lens_catalog', id).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await deleteDocumentFromFirestore('lens_catalog', id).catch(console.warn);
    }
  };

  const addOrUpdateInsurance = async (ins: Insurance) => {
    setInsurances((prev) => {
      const idx = prev.findIndex((i) => i.id === ins.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = ins;
        return updated;
      }
      return [...prev, ins];
    });
    if (isSqliteRef.current) {
      await upsertInSqlite('insurances', ins).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('insurances', ins).catch(console.warn);
    }
  };

  const deleteInsurance = async (id: string) => {
    setInsurances((prev) => prev.filter((i) => i.id !== id));
    if (isSqliteRef.current) {
      await deleteFromSqlite('insurances', id).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await deleteDocumentFromFirestore('insurances', id).catch(console.warn);
    }
  };

  const createWorkOrder = async (order: WorkOrder, clientToSave: Client) => {
    if (isSqliteRef.current) {
      await createWorkOrderInSqlite(order, clientToSave);
      await refreshSqliteData();
      if (isFirebaseConnected) {
        await upsertDocumentInFirestore('clients', clientToSave).catch(console.warn);
        await upsertDocumentInFirestore('work_orders', order).catch(console.warn);
      }
      return;
    }

    await addOrUpdateClient(clientToSave);
    if (order.armazon.frameId) {
      const foundFrame = frames.find((f) => f.id === order.armazon.frameId);
      if (foundFrame && foundFrame.stock > 0) {
        const updatedFrame = { ...foundFrame, stock: Math.max(0, foundFrame.stock - 1) };
        await addOrUpdateFrame(updatedFrame);
      }
    }

    setWorkOrders((prev) => [order, ...prev]);
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('work_orders', order).catch(console.warn);
    }
  };

  const updateWorkOrderStatus = async (id: string, status: WorkOrderStatus) => {
    let targetOrder: WorkOrder | null = null;
    setWorkOrders((prev) =>
      prev.map((o) => {
        if (o.id === id) {
          targetOrder = { ...o, entrega: { ...o.entrega, estado: status } };
          return targetOrder;
        }
        return o;
      })
    );
    if (targetOrder && isSqliteRef.current) {
      await upsertInSqlite('work_orders', targetOrder).catch(console.warn);
    }
    if (targetOrder && isFirebaseConnected) {
      await upsertDocumentInFirestore('work_orders', targetOrder).catch(console.warn);
    }
  };

  const registerWorkOrderBalancePayment = async (
    id: string,
    amount: number,
    method: PaymentMethod
  ) => {
    let targetOrder: WorkOrder | null = null;
    setWorkOrders((prev) =>
      prev.map((o) => {
        if (o.id === id) {
          const newSena = o.facturacion.montoSena + amount;
          const newSaldo = Math.max(0, o.facturacion.total - newSena);
          targetOrder = {
            ...o,
            facturacion: {
              ...o.facturacion,
              dejaSena: true,
              montoSena: newSena,
              formaPago: method,
              saldoPendiente: newSaldo,
            },
          };
          return targetOrder;
        }
        return o;
      })
    );
    if (targetOrder && isSqliteRef.current) {
      await upsertInSqlite('work_orders', targetOrder).catch(console.warn);
    }
    if (targetOrder && isFirebaseConnected) {
      await upsertDocumentInFirestore('work_orders', targetOrder).catch(console.warn);
    }
  };

  const addOrUpdateRepair = async (repair: RepairOrder) => {
    setRepairs((prev) => {
      const idx = prev.findIndex((r) => r.id === repair.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = repair;
        return updated;
      }
      return [repair, ...prev];
    });
    if (isSqliteRef.current) {
      await upsertInSqlite('repairs', repair).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('repairs', repair).catch(console.warn);
    }
  };

  const addOrUpdateContactology = async (record: ContactologyRecord) => {
    setContactologyRecords((prev) => {
      const idx = prev.findIndex((c) => c.id === record.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = record;
        return updated;
      }
      return [record, ...prev];
    });
    if (isSqliteRef.current) {
      await upsertInSqlite('contactology_records', record).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('contactology_records', record).catch(console.warn);
    }
  };

  const addOrUpdateAccessory = async (acc: AccessoryItem) => {
    setAccessories((prev) => {
      const idx = prev.findIndex((a) => a.id === acc.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = acc;
        return updated;
      }
      return [acc, ...prev];
    });
    if (isSqliteRef.current) {
      await upsertInSqlite('accessories', acc).catch(console.warn);
    }
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('accessories', acc).catch(console.warn);
    }
  };

  const recordAccessorySale = async (sale: AccessorySale) => {
    if (isSqliteRef.current) {
      await recordAccessorySaleInSqlite(sale);
      await refreshSqliteData();
      if (isFirebaseConnected) {
        await upsertDocumentInFirestore('accessory_sales', sale).catch(console.warn);
      }
      return;
    }

    const target = accessories.find((a) => a.id === sale.accessoryId);
    if (target) {
      const updatedAcc = {
        ...target,
        stock: Math.max(0, target.stock - sale.cantidad),
      };
      await addOrUpdateAccessory(updatedAcc);
    }
    setAccessorySales((prev) => [sale, ...prev]);
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('accessory_sales', sale).catch(console.warn);
    }
  };

  return (
    <OpticalContext.Provider
      value={{
        sellers,
        clients,
        frames,
        lenses,
        insurances,
        workOrders,
        repairs,
        contactologyRecords,
        accessories,
        accessorySales,
        isSqliteConnected,
        sqliteStatus,
        isFirebaseConnected,
        firebaseConfig,
        firebaseStatusMessage,
        isSyncing,
        nextOTNumber,
        nextLibroNumber,
        nextPaginaNumber,
        nextFrameBarcode,
        nextAccessoryBarcode,
        refreshSqliteData,
        restoreJsonBackup,
        connectFirebase,
        seedFirestoreCatalog,
        refreshFromFirestore,
        resetLocalDemoData,
        addOrUpdateSeller,
        deleteSeller,
        addOrUpdateClient,
        addOrUpdateFrame,
        deleteFrame,
        addOrUpdateLens,
        deleteLens,
        addOrUpdateInsurance,
        deleteInsurance,
        createWorkOrder,
        updateWorkOrderStatus,
        registerWorkOrderBalancePayment,
        addOrUpdateRepair,
        addOrUpdateContactology,
        addOrUpdateAccessory,
        recordAccessorySale,
      }}
    >
      {children}
    </OpticalContext.Provider>
  );
};

export function useOptical() {
  const ctx = useContext(OpticalContext);
  if (!ctx) {
    throw new Error('useOptical debe usarse dentro de un OpticalProvider');
  }
  return ctx;
}
