import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'url';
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
} from './src/data/seedData';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD =
  process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

const DATA_DIR = path.resolve(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'optica.sqlite');
const db = new DatabaseSync(DB_PATH);

// Configurar WAL para lecturas/escrituras rápidas y seguras desde múltiples PCs en la red Wi-Fi local
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS records (
    collection TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (collection, id)
  );

  CREATE INDEX IF NOT EXISTS idx_records_collection ON records(collection);
`);

const VALID_COLLECTIONS = new Set([
  'sellers',
  'clients',
  'frames',
  'lens_catalog',
  'insurances',
  'work_orders',
  'repairs',
  'contactology_records',
  'accessories',
  'accessory_sales',
]);

const stmtCountAll = db.prepare('SELECT COUNT(*) as total FROM records');
const stmtSelectCollection = db.prepare(
  'SELECT data FROM records WHERE collection = ? ORDER BY updated_at DESC'
);
const stmtSelectOne = db.prepare(
  'SELECT data FROM records WHERE collection = ? AND id = ?'
);
const stmtUpsert = db.prepare(`
  INSERT INTO records (collection, id, data, updated_at)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(collection, id) DO UPDATE SET
    data = excluded.data,
    updated_at = excluded.updated_at
`);
const stmtDelete = db.prepare(
  'DELETE FROM records WHERE collection = ? AND id = ?'
);
const stmtCountByCollection = db.prepare(
  'SELECT collection, COUNT(*) as count FROM records GROUP BY collection'
);

function seedDatabase(clearExisting = false): number {
  const now = Date.now();
  let written = 0;

  db.exec('BEGIN IMMEDIATE');
  try {
    if (clearExisting) {
      db.exec('DELETE FROM records');
    }

    const seedSets: Array<[string, Array<{ id: string }>]> = [
      ['sellers', INITIAL_SELLERS],
      ['clients', INITIAL_CLIENTS],
      ['frames', INITIAL_FRAMES],
      ['lens_catalog', INITIAL_LENS_CATALOG],
      ['insurances', INITIAL_INSURANCES],
      ['work_orders', INITIAL_WORK_ORDERS],
      ['repairs', INITIAL_REPAIRS],
      ['contactology_records', INITIAL_CONTACTOLOGY],
      ['accessories', INITIAL_ACCESSORIES],
      ['accessory_sales', INITIAL_ACCESSORY_SALES],
    ];

    for (const [col, items] of seedSets) {
      items.forEach((item, idx) => {
        stmtUpsert.run(col, item.id, JSON.stringify(item), now - idx);
        written++;
      });
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return written;
}

// Si la base SQLite recién se crea, cargar el catálogo inicial automáticamente
const initialRow = stmtCountAll.get() as { total: number } | undefined;
if (!initialRow || initialRow.total === 0) {
  const seeded = seedDatabase(false);
  console.log(`[SQLite] Base de datos inicializada en ${DB_PATH} (${seeded} registros iniciales).`);
}

function getCollectionItems<T = unknown>(collection: string): T[] {
  const rows = stmtSelectCollection.all(collection) as Array<{ data: string }>;
  const result: T[] = [];
  for (const row of rows) {
    try {
      result.push(JSON.parse(row.data) as T);
    } catch {
      // Ignorar fila corrupta
    }
  }
  return result;
}

function getLanUrls(port: number): string[] {
  const nets = os.networkInterfaces();
  const urls: string[] = [];
  for (const name of Object.keys(nets)) {
    const netList = nets[name] || [];
    for (const net of netList) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

// Clientes conectados por SSE (Mostrador, Taller, Consultorio en tiempo real por Wi-Fi)
const sseClients = new Set<express.Response>();

function broadcastChange(reason: string): void {
  const payload = `data: ${JSON.stringify({ type: 'sync', reason, ts: Date.now() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // --- API DE ESTADO Y RED LAN ---
  app.get('/api/status', (_req, res) => {
    let fileSizeKb = 0;
    try {
      const stat = fs.statSync(DB_PATH);
      fileSizeKb = Math.max(1, Math.round(stat.size / 1024));
    } catch {
      fileSizeKb = 0;
    }

    const countsRows = stmtCountByCollection.all() as Array<{
      collection: string;
      count: number;
    }>;
    const counts: Record<string, number> = {};
    let totalRecords = 0;
    for (const r of countsRows) {
      counts[r.collection] = Number(r.count);
      totalRecords += Number(r.count);
    }

    res.json({
      ok: true,
      engine: 'SQLite 3 Nativo (Modo WAL)',
      dbPath: DB_PATH,
      fileSizeKb,
      hostname: os.hostname(),
      lanUrls: getLanUrls(PORT),
      connectedDevices: sseClients.size,
      totalRecords,
      counts,
    });
  });

  // --- STREAM EN VIVO PARA SINCRONIZAR MOSTRADOR + TALLER ---
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify({ type: 'connected', ts: Date.now() })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // --- CARGA INICIAL COMPLETA ---
  app.get('/api/bootstrap', (_req, res) => {
    const workOrders = getCollectionItems<{ numeroOT: number }>('work_orders').sort(
      (a, b) => (b.numeroOT || 0) - (a.numeroOT || 0)
    );

    res.json({
      ok: true,
      data: {
        sellers: getCollectionItems('sellers'),
        clients: getCollectionItems('clients'),
        frames: getCollectionItems('frames'),
        lens_catalog: getCollectionItems('lens_catalog'),
        insurances: getCollectionItems('insurances'),
        work_orders: workOrders,
        repairs: getCollectionItems('repairs'),
        contactology_records: getCollectionItems('contactology_records'),
        accessories: getCollectionItems('accessories'),
        accessory_sales: getCollectionItems('accessory_sales'),
      },
    });
  });

  // --- UPSERT GENÉRICO DE DOCUMENTO ---
  app.put('/api/collection/:collection/:id', (req, res) => {
    const { collection, id } = req.params;
    if (!VALID_COLLECTIONS.has(collection)) {
      res.status(400).json({ ok: false, error: 'Colección no válida' });
      return;
    }
    const item = { ...req.body, id };
    stmtUpsert.run(collection, id, JSON.stringify(item), Date.now());
    broadcastChange(`${collection}:upsert:${id}`);
    res.json({ ok: true });
  });

  // --- BORRADO DE DOCUMENTO ---
  app.delete('/api/collection/:collection/:id', (req, res) => {
    const { collection, id } = req.params;
    if (!VALID_COLLECTIONS.has(collection)) {
      res.status(400).json({ ok: false, error: 'Colección no válida' });
      return;
    }
    stmtDelete.run(collection, id);
    broadcastChange(`${collection}:delete:${id}`);
    res.json({ ok: true });
  });

  // --- TRANSACCIÓN ATÓMICA: CREAR ORDEN DE TRABAJO + CLIENTE + DESCONTAR STOCK ARMAZÓN ---
  app.post('/api/work-orders', (req, res) => {
    const { order, client } = req.body;
    if (!order?.id || !client?.id) {
      res.status(400).json({ ok: false, error: 'Datos de O.T. o cliente incompletos' });
      return;
    }

    const now = Date.now();
    db.exec('BEGIN IMMEDIATE');
    try {
      stmtUpsert.run('clients', client.id, JSON.stringify(client), now);

      if (order.armazon?.frameId) {
        const frameRow = stmtSelectOne.get('frames', order.armazon.frameId) as
          | { data: string }
          | undefined;
        if (frameRow) {
          const parsedFrame = JSON.parse(frameRow.data);
          if (typeof parsedFrame.stock === 'number' && parsedFrame.stock > 0) {
            parsedFrame.stock = Math.max(0, parsedFrame.stock - 1);
            stmtUpsert.run('frames', parsedFrame.id, JSON.stringify(parsedFrame), now);
          }
        }
      }

      stmtUpsert.run('work_orders', order.id, JSON.stringify(order), now);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Error al guardar la O.T. en SQLite',
      });
      return;
    }

    broadcastChange(`work_orders:create:${order.id}`);
    res.json({ ok: true });
  });

  // --- TRANSACCIÓN ATÓMICA: VENTA DE ACCESORIO + DESCONTAR STOCK ---
  app.post('/api/accessory-sales', (req, res) => {
    const { sale } = req.body;
    if (!sale?.id) {
      res.status(400).json({ ok: false, error: 'Datos de venta incompletos' });
      return;
    }

    const now = Date.now();
    db.exec('BEGIN IMMEDIATE');
    try {
      if (sale.accessoryId) {
        const accRow = stmtSelectOne.get('accessories', sale.accessoryId) as
          | { data: string }
          | undefined;
        if (accRow) {
          const parsedAcc = JSON.parse(accRow.data);
          const qty = Number(sale.cantidad) || 1;
          parsedAcc.stock = Math.max(0, (Number(parsedAcc.stock) || 0) - qty);
          stmtUpsert.run('accessories', parsedAcc.id, JSON.stringify(parsedAcc), now);
        }
      }
      stmtUpsert.run('accessory_sales', sale.id, JSON.stringify(sale), now);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Error al registrar venta en SQLite',
      });
      return;
    }

    broadcastChange(`accessory_sales:create:${sale.id}`);
    res.json({ ok: true });
  });

  // --- DESCARGAR COPIA DE SEGURIDAD FÍSICA (.sqlite) ---
  app.get('/api/backup/sqlite', (_req, res) => {
    const stamp = new Date().toISOString().split('T')[0];
    const tempBackupPath = path.join(DATA_DIR, `backup-temp-${Date.now()}.sqlite`);
    try {
      const escapedPath = tempBackupPath.replace(/'/g, "''");
      db.exec(`VACUUM INTO '${escapedPath}'`);
      res.download(tempBackupPath, `optigestion-respaldo-${stamp}.sqlite`, () => {
        fs.unlink(tempBackupPath, () => {});
      });
    } catch (err) {
      fs.unlink(tempBackupPath, () => {});
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'No se pudo generar el archivo SQLite',
      });
    }
  });

  // --- DESCARGAR COPIA DE SEGURIDAD (.json PORTABLE) ---
  app.get('/api/backup/json', (_req, res) => {
    const stamp = new Date().toISOString().split('T')[0];
    const payload = {
      app: 'OptiGestión Pro',
      version: 1,
      exportedAt: new Date().toISOString(),
      collections: {
        sellers: getCollectionItems('sellers'),
        clients: getCollectionItems('clients'),
        frames: getCollectionItems('frames'),
        lens_catalog: getCollectionItems('lens_catalog'),
        insurances: getCollectionItems('insurances'),
        work_orders: getCollectionItems('work_orders'),
        repairs: getCollectionItems('repairs'),
        contactology_records: getCollectionItems('contactology_records'),
        accessories: getCollectionItems('accessories'),
        accessory_sales: getCollectionItems('accessory_sales'),
      },
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="optigestion-backup-${stamp}.json"`
    );
    res.send(JSON.stringify(payload, null, 2));
  });

  // --- RESTAURAR COPIA DE SEGURIDAD (.json) ---
  app.post('/api/backup/restore', (req, res) => {
    const collections = req.body?.collections;
    if (!collections || typeof collections !== 'object') {
      res.status(400).json({ ok: false, error: 'Archivo de respaldo no válido' });
      return;
    }

    const now = Date.now();
    let restoredCount = 0;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('DELETE FROM records');
      for (const [col, items] of Object.entries(collections)) {
        if (!VALID_COLLECTIONS.has(col) || !Array.isArray(items)) continue;
        items.forEach((item: { id?: string }, idx: number) => {
          if (item && item.id) {
            stmtUpsert.run(col, item.id, JSON.stringify(item), now - idx);
            restoredCount++;
          }
        });
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Error al restaurar backup',
      });
      return;
    }

    broadcastChange('backup:restore');
    res.json({ ok: true, restoredCount });
  });

  // --- RESTAURAR CATÁLOGO DEMO EN SQLITE ---
  app.post('/api/reset-demo', (_req, res) => {
    const written = seedDatabase(true);
    broadcastChange('demo:reset');
    res.json({ ok: true, written });
  });

  // --- SERVIR FRONTEND (VITE EN DEV / DIST EN PRODUCCIÓN) ---
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const lan = getLanUrls(PORT);
    console.log('');
    console.log('==========================================================');
    console.log('  OptiGestión Pro — Servidor Local SQLite Activo');
    console.log(`  Base de datos en disco: ${DB_PATH}`);
    console.log(`  Esta PC (Mostrador):    http://localhost:${PORT}`);
    if (lan.length > 0) {
      lan.forEach((u) => {
        console.log(`  Red Wi-Fi (Taller/Lab): ${u}`);
      });
    }
    console.log('==========================================================');
    console.log('');
  });
}

startServer().catch((err) => {
  console.error('Error fatal al iniciar el servidor OptiGestión Pro:', err);
  process.exit(1);
});
