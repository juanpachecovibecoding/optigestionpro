import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  Download,
  HardDrive,
  RefreshCw,
  Trash2,
  Upload,
  UploadCloud,
  Wifi,
  X,
} from 'lucide-react';
import { useOptical } from '../context/OpticalContext';
import { FirebaseConfigInput } from '../types/optical';

interface FirebaseConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FirebaseConfigModal: React.FC<FirebaseConfigModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    isSqliteConnected,
    sqliteStatus,
    refreshSqliteData,
    restoreJsonBackup,
    isFirebaseConnected,
    firebaseConfig,
    connectFirebase,
    seedFirestoreCatalog,
    resetLocalDemoData,
    isSyncing,
  } = useOptical();

  const [activeTab, setActiveTab] = useState<'sqlite' | 'firebase'>('sqlite');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const [jsonInput, setJsonInput] = useState<string>(() =>
    firebaseConfig ? JSON.stringify(firebaseConfig, null, 2) : ''
  );
  const [apiKey, setApiKey] = useState<string>(firebaseConfig?.apiKey || '');
  const [projectId, setProjectId] = useState<string>(firebaseConfig?.projectId || '');
  const [authDomain, setAuthDomain] = useState<string>(firebaseConfig?.authDomain || '');
  const [appId, setAppId] = useState<string>(firebaseConfig?.appId || '');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isOpen) return null;

  const handleCopyUrl = (url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await restoreJsonBackup(file);
    setFeedback({ ok: res.ok, text: res.message });
    e.target.value = '';
  };

  const handleParseJson = (raw: string) => {
    setJsonInput(raw);
    try {
      const cleaned = raw
        .replace(/const\s+firebaseConfig\s*=\s*/g, '')
        .replace(/;\s*$/, '')
        .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?\s*:/g, '"$2":')
        .replace(/'/g, '"');
      const parsed = JSON.parse(cleaned);
      if (parsed.apiKey) setApiKey(parsed.apiKey);
      if (parsed.projectId) setProjectId(parsed.projectId);
      if (parsed.authDomain) setAuthDomain(parsed.authDomain);
      if (parsed.appId) setAppId(parsed.appId);
    } catch {
      // Ignorar errores mientras escribe
    }
  };

  const handleSaveAndConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !projectId.trim()) {
      setFeedback({
        ok: false,
        text: 'Debes ingresar al menos apiKey y projectId de tu proyecto Firebase.',
      });
      return;
    }

    const cfg: FirebaseConfigInput = {
      apiKey: apiKey.trim(),
      projectId: projectId.trim(),
      authDomain: authDomain.trim() || `${projectId.trim()}.firebaseapp.com`,
      appId: appId.trim() || undefined,
    };

    const res = await connectFirebase(cfg);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleDisconnect = async () => {
    const res = await connectFirebase(null);
    setApiKey('');
    setProjectId('');
    setAuthDomain('');
    setAppId('');
    setJsonInput('');
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleSeedFirestore = async () => {
    const res = await seedFirestoreCatalog();
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-teal-400" />
            <div>
              <h3 className="text-sm font-semibold">
                Base de Datos Local SQLite, Red Wi-Fi del Local &amp; Respaldo
              </h3>
              <p className="text-xs text-slate-400">
                Persistencia física en disco para Mostrador y Taller sin depender de internet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3 gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('sqlite')}
            className={`px-4 py-2 rounded-t-md border-t border-x transition-colors flex items-center gap-1.5 ${
              activeTab === 'sqlite'
                ? 'bg-white border-slate-200 text-teal-800 -mb-px'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            SQLite en Disco &amp; Red Wi-Fi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('firebase')}
            className={`px-4 py-2 rounded-t-md border-t border-x transition-colors flex items-center gap-1.5 ${
              activeTab === 'firebase'
                ? 'bg-white border-slate-200 text-teal-800 -mb-px'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            Respaldo Opcional en Nube (Firebase)
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs text-slate-700">
          {feedback && (
            <div
              className={`p-3 rounded-md border flex items-center gap-2 ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {activeTab === 'sqlite' ? (
            <div className="space-y-4">
              {/* Estado SQLite */}
              <div
                className={`p-4 rounded-md border flex items-start justify-between gap-3 ${
                  isSqliteConnected
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-teal-700 shrink-0" />
                    {isSqliteConnected
                      ? `${sqliteStatus?.engine || 'SQLite'} Conectado en esta PC`
                      : 'Servidor SQLite no detectado (Usando memoria del navegador)'}
                  </div>
                  {isSqliteConnected && sqliteStatus ? (
                    <div className="font-mono text-[11px] space-y-0.5 text-slate-700">
                      <div>
                        Archivo físico: <strong>{sqliteStatus.dbPath}</strong>
                      </div>
                      <div>
                        Tamaño actual: <strong>{sqliteStatus.fileSizeKb} KB</strong> · Registros
                        totales: <strong>{sqliteStatus.totalRecords}</strong> · Pantallas en vivo:{' '}
                        <strong>{sqliteStatus.connectedDevices}</strong>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs">
                      Para activar la base en disco ejecuta el servidor local con{' '}
                      <code className="font-mono bg-white px-1 py-0.5 rounded">
                        Iniciar_OptiGestion.bat
                      </code>{' '}
                      o <code className="font-mono bg-white px-1 py-0.5 rounded">npm run dev</code>.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await refreshSqliteData();
                    setFeedback({
                      ok: true,
                      text: 'Estado y datos sincronizados con el disco local.',
                    });
                  }}
                  className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-md font-semibold text-slate-700 flex items-center gap-1.5 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refrescar
                </button>
              </div>

              {/* Conexión Red Local Wi-Fi (Mostrador + Taller + Consultorio) */}
              {isSqliteConnected && sqliteStatus && (
                <div className="p-4 rounded-md border border-slate-200 bg-slate-50 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
                    <Wifi className="w-4 h-4 text-teal-700" />
                    <span>
                      Conectar Taller, Gabinete u otra PC/Tablet por Wi-Fi (Sin Internet)
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Cualquier computadora o tablet conectada al mismo Wi-Fi o red cableada de la
                    óptica puede abrir cualquiera de estas direcciones y trabajará en vivo sobre la
                    misma base de datos:
                  </p>
                  {sqliteStatus.lanUrls.length > 0 ? (
                    <div className="space-y-1.5">
                      {sqliteStatus.lanUrls.map((url) => (
                        <div
                          key={url}
                          className="flex items-center justify-between bg-white border border-slate-200 rounded px-3 py-2 font-mono"
                        >
                          <span className="font-bold text-teal-800">{url}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(url)}
                            className="px-2.5 py-1 text-[11px] font-sans font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded flex items-center gap-1"
                          >
                            {copiedUrl === url ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copiar link
                              </>
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="font-mono text-slate-500">
                      Esta PC actualmente solo expone http://localhost:3000 (sin red Wi-Fi activa).
                    </div>
                  )}
                </div>
              )}

              {/* Copias de Seguridad en Disco / Pendrive */}
              <div className="p-4 rounded-md border border-slate-200 space-y-3">
                <div className="font-bold text-slate-900">
                  Copias de Seguridad Físicas (Pendrive / Disco Externo / Google Drive)
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {isSqliteConnected && (
                    <a
                      href="/api/backup/sqlite"
                      className="px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Descargar Base SQLite (.sqlite)
                    </a>
                  )}
                  {isSqliteConnected && (
                    <a
                      href="/api/backup/json"
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-md flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar Respaldo (.json)
                    </a>
                  )}
                  <label className="px-3.5 py-2 border border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold rounded-md flex items-center gap-1.5 cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Restaurar Respaldo (.json)</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleRestoreFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={async () => {
                    await resetLocalDemoData();
                    setFeedback({
                      ok: true,
                      text: 'Catálogo óptico de demostración restaurado correctamente.',
                    });
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-md font-medium transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Restaurar Datos Demo de Prueba
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-semibold"
                >
                  Listo
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Banner Respaldo Secundario Firebase */}
              <div
                className={`p-3.5 rounded-md border flex items-center justify-between gap-3 ${
                  isFirebaseConnected
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-slate-100 border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Cloud
                    className={`w-5 h-5 shrink-0 ${
                      isFirebaseConnected ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  />
                  <div>
                    <div className="font-semibold text-sm">
                      {isFirebaseConnected
                        ? `Espejo Activo en Cloud Firestore (${firebaseConfig?.projectId})`
                        : 'Respaldo en Nube Desactivado (Opcional)'}
                    </div>
                    <div className="text-xs opacity-80 mt-0.5">
                      {isSqliteConnected
                        ? 'SQLite sigue siendo tu base principal en el local; Firebase solo replica cambios en la nube si hay internet.'
                        : 'Conecta tu proyecto gratuito Firebase Plan Spark si quieres sincronizar en la nube.'}
                    </div>
                  </div>
                </div>

                {isFirebaseConnected && (
                  <button
                    type="button"
                    onClick={handleSeedFirestore}
                    disabled={isSyncing}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <UploadCloud className="w-4 h-4" />
                    {isSyncing ? 'Sincronizando...' : 'Subir Catálogo a Firestore'}
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveAndConnect} className="space-y-4">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Opción A: Pegar JSON o bloque `firebaseConfig` directamente
                  </label>
                  <textarea
                    rows={3}
                    value={jsonInput}
                    onChange={(e) => handleParseJson(e.target.value)}
                    placeholder={
                      '{\n  "apiKey": "AIzaSy...",\n  "authDomain": "mi-optica.firebaseapp.com",\n  "projectId": "mi-optica"\n}'
                    }
                    className="w-full font-mono text-xs border border-slate-300 rounded-md p-2.5 focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div>
                  <div className="font-semibold text-slate-800 mb-2">
                    Opción B: Completar credenciales individuales del proyecto
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">apiKey *</label>
                      <input
                        type="text"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="AIzaSy..."
                        className="w-full font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">projectId *</label>
                      <input
                        type="text"
                        value={projectId}
                        onChange={(e) => setProjectId(e.target.value)}
                        placeholder="mi-optica-db"
                        className="w-full font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">authDomain</label>
                      <input
                        type="text"
                        value={authDomain}
                        onChange={(e) => setAuthDomain(e.target.value)}
                        placeholder="mi-optica-db.firebaseapp.com"
                        className="w-full font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">appId</label>
                      <input
                        type="text"
                        value={appId}
                        onChange={(e) => setAppId(e.target.value)}
                        placeholder="1:123456789:web:abcdef"
                        className="w-full font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-teal-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
                  <div>
                    {isFirebaseConnected && (
                      <button
                        type="button"
                        onClick={handleDisconnect}
                        className="flex items-center gap-1.5 px-3 py-2 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-md font-medium transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Desvincular Firebase
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-md font-medium"
                    >
                      Cerrar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-semibold transition-colors"
                    >
                      Guardar Espejo Firestore
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
