import {
  AccessoryItem,
  AccessorySale,
  Client,
  ContactologyRecord,
  Frame,
  Insurance,
  LensCatalogItem,
  RepairOrder,
  Seller,
  WorkOrder,
} from '../types/optical';

export interface SqliteServerStatus {
  ok: boolean;
  engine: string;
  dbPath: string;
  fileSizeKb: number;
  hostname: string;
  lanUrls: string[];
  connectedDevices: number;
  totalRecords: number;
  counts: Record<string, number>;
}

export interface BootstrapCollections {
  sellers: Seller[];
  clients: Client[];
  frames: Frame[];
  lens_catalog: LensCatalogItem[];
  insurances: Insurance[];
  work_orders: WorkOrder[];
  repairs: RepairOrder[];
  contactology_records: ContactologyRecord[];
  accessories: AccessoryItem[];
  accessory_sales: AccessorySale[];
}

export async function fetchSqliteStatus(): Promise<SqliteServerStatus | null> {
  try {
    const res = await fetch('/api/status', { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.ok ? (json as SqliteServerStatus) : null;
  } catch {
    return null;
  }
}

export async function fetchSqliteBootstrap(): Promise<BootstrapCollections | null> {
  try {
    const res = await fetch('/api/bootstrap', { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.ok ? (json.data as BootstrapCollections) : null;
  } catch {
    return null;
  }
}

export async function upsertInSqlite<T extends { id: string }>(
  collection: string,
  item: T
): Promise<void> {
  const res = await fetch(
    `/api/collection/${encodeURIComponent(collection)}/${encodeURIComponent(item.id)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    }
  );
  if (!res.ok) {
    throw new Error(`Error al guardar en SQLite (${collection})`);
  }
}

export async function deleteFromSqlite(collection: string, id: string): Promise<void> {
  const res = await fetch(
    `/api/collection/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) {
    throw new Error(`Error al eliminar de SQLite (${collection})`);
  }
}

export async function createWorkOrderInSqlite(
  order: WorkOrder,
  client: Client
): Promise<void> {
  const res = await fetch('/api/work-orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ order, client }),
  });
  if (!res.ok) {
    throw new Error('Error al registrar la Orden de Trabajo en SQLite');
  }
}

export async function recordAccessorySaleInSqlite(sale: AccessorySale): Promise<void> {
  const res = await fetch('/api/accessory-sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sale }),
  });
  if (!res.ok) {
    throw new Error('Error al registrar venta de accesorio en SQLite');
  }
}

export async function restoreJsonBackupInSqlite(
  backupPayload: unknown
): Promise<{ ok: boolean; restoredCount?: number; error?: string }> {
  try {
    const res = await fetch('/api/backup/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(backupPayload),
    });
    const json = await res.json();
    return json;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error de red al restaurar backup',
    };
  }
}

export async function resetDemoDataInSqlite(): Promise<{ ok: boolean; written?: number }> {
  const res = await fetch('/api/reset-demo', { method: 'POST' });
  return res.json();
}

export function subscribeToSqliteEvents(onSyncNeeded: () => void): () => void {
  if (typeof EventSource === 'undefined') {
    return () => {};
  }
  const es = new EventSource('/api/events');
  es.onmessage = (ev) => {
    try {
      const parsed = JSON.parse(ev.data);
      if (parsed?.type === 'sync') {
        onSyncNeeded();
      }
    } catch {
      // Ignorar mensajes no JSON
    }
  };
  return () => {
    es.close();
  };
}
