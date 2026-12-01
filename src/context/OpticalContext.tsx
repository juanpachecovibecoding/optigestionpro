import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_ACCESSORIES,
  INITIAL_ACCESSORY_SALES,
  INITIAL_CLIENTS,
  INITIAL_CONTACTOLOGY,
  INITIAL_FRAMES,
  INITIAL_INSURANCES,
  INITIAL_LENS_CATALOG,
  INITIAL_REPAIRS,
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
    console.warn('No se pudo guardar en localStorage:', e);
  }
}

interface OpticalContextValue {
  clients: Client[];
  frames: Frame[];
  lenses: LensCatalogItem[];
  insurances: Insurance[];
  workOrders: WorkOrder[];
  repairs: RepairOrder[];
  contactologyRecords: ContactologyRecord[];
  accessories: AccessoryItem[];
  accessorySales: AccessorySale[];
  isFirebaseConnected: boolean;
  firebaseConfig: FirebaseConfigInput | null;
  firebaseStatusMessage: string;
  isSyncing: boolean;
  nextOTNumber: number;
  nextFrameBarcode: () => string;
  nextAccessoryBarcode: () => string;
  // Actions
  connectFirebase: (config: FirebaseConfigInput | null) => Promise<{ ok: boolean; message: string }>;
  seedFirestoreCatalog: () => Promise<{ ok: boolean; message: string }>;
  refreshFromFirestore: () => Promise<void>;
  resetLocalDemoData: () => void;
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

  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseConfigInput | null>(() =>
    getSavedFirebaseConfig()
  );
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(false);
  const [firebaseStatusMessage, setFirebaseStatusMessage] = useState<string>(
    'Modo Local Activo (Persistencia en Navegador)'
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Persist local mirrors automatically
  useEffect(() => saveToLocal('clients', clients), [clients]);
  useEffect(() => saveToLocal('frames', frames), [frames]);
  useEffect(() => saveToLocal('lens_catalog', lenses), [lenses]);
  useEffect(() => saveToLocal('insurances', insurances), [insurances]);
  useEffect(() => saveToLocal('work_orders', workOrders), [workOrders]);
  useEffect(() => saveToLocal('repairs', repairs), [repairs]);
  useEffect(() => saveToLocal('contactology_records', contactologyRecords), [contactologyRecords]);
  useEffect(() => saveToLocal('accessories', accessories), [accessories]);
  useEffect(() => saveToLocal('accessory_sales', accessorySales), [accessorySales]);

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
    } catch (err) {
      console.warn('Aviso al sincronizar colecciones desde Firestore:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const saved = getSavedFirebaseConfig();
    if (saved) {
      const res = initDynamicFirebase(saved);
      if (res.connected) {
        setIsFirebaseConnected(true);
        setFirebaseStatusMessage(`Conectado a Firestore (${saved.projectId})`);
        refreshFromFirestore();
      }
    }
  }, []);

  const connectFirebase = async (
    config: FirebaseConfigInput | null
  ): Promise<{ ok: boolean; message: string }> => {
    if (!config) {
      saveFirebaseConfigToStorage(null);
      setFirebaseConfig(null);
      setIsFirebaseConnected(false);
      setFirebaseStatusMessage('Modo Local Activo (Persistencia en Navegador)');
      return { ok: true, message: 'Desconectado de Firebase. Usando almacenamiento local.' };
    }

    const res = initDynamicFirebase(config);
    if (!res.connected) {
      setIsFirebaseConnected(false);
      return { ok: false, message: res.error || 'No se pudo inicializar Firebase' };
    }

    saveFirebaseConfigToStorage(config);
    setFirebaseConfig(config);
    setIsFirebaseConnected(true);
    setFirebaseStatusMessage(`Conectado a Firestore (${config.projectId})`);
    await refreshFromFirestore();
    return {
      ok: true,
      message: `Conectado exitosamente al proyecto "${config.projectId}" en Cloud Firestore.`,
    };
  };

  const seedFirestoreCatalog = async (): Promise<{ ok: boolean; message: string }> => {
    setIsSyncing(true);
    try {
      const { totalWritten } = await seedInitialCatalogToFirestore();
      await refreshFromFirestore();
      return {
        ok: true,
        message: `Catálogo inicial cargado en Firestore con éxito (${totalWritten} documentos escritos en lote writeBatch).`,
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

  const resetLocalDemoData = () => {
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
    workOrders.reduce((max, o) => (o.numeroOT > max ? o.numeroOT : max), 1000) + 1;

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
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('frames', frame).catch(console.warn);
    }
  };

  const deleteFrame = async (id: string) => {
    setFrames((prev) => prev.filter((f) => f.id !== id));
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
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('lens_catalog', lens).catch(console.warn);
    }
  };

  const deleteLens = async (id: string) => {
    setLenses((prev) => prev.filter((l) => l.id !== id));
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
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('insurances', ins).catch(console.warn);
    }
  };

  const deleteInsurance = async (id: string) => {
    setInsurances((prev) => prev.filter((i) => i.id !== id));
    if (isFirebaseConnected) {
      await deleteDocumentFromFirestore('insurances', id).catch(console.warn);
    }
  };

  const createWorkOrder = async (order: WorkOrder, clientToSave: Client) => {
    await addOrUpdateClient(clientToSave);

    // Descontar 1 unidad de stock del armazón si corresponde a inventario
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
    if (isFirebaseConnected) {
      await upsertDocumentInFirestore('accessories', acc).catch(console.warn);
    }
  };

  const recordAccessorySale = async (sale: AccessorySale) => {
    // Descontar stock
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
        clients,
        frames,
        lenses,
        insurances,
        workOrders,
        repairs,
        contactologyRecords,
        accessories,
        accessorySales,
        isFirebaseConnected,
        firebaseConfig,
        firebaseStatusMessage,
        isSyncing,
        nextOTNumber,
        nextFrameBarcode,
        nextAccessoryBarcode,
        connectFirebase,
        seedFirestoreCatalog,
        refreshFromFirestore,
        resetLocalDemoData,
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
