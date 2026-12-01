import React, { useState } from 'react';
import { CheckCircle2, Cloud, Database, RefreshCw, Trash2, UploadCloud, X } from 'lucide-react';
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
    isFirebaseConnected,
    firebaseConfig,
    connectFirebase,
    seedFirestoreCatalog,
    resetLocalDemoData,
    isSyncing,
  } = useOptical();

  const [jsonInput, setJsonInput] = useState<string>(() =>
    firebaseConfig ? JSON.stringify(firebaseConfig, null, 2) : ''
  );
  const [apiKey, setApiKey] = useState<string>(firebaseConfig?.apiKey || '');
  const [projectId, setProjectId] = useState<string>(firebaseConfig?.projectId || '');
  const [authDomain, setAuthDomain] = useState<string>(firebaseConfig?.authDomain || '');
  const [appId, setAppId] = useState<string>(firebaseConfig?.appId || '');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!isOpen) return null;

  const handleParseJson = (raw: string) => {
    setJsonInput(raw);
    try {
      // Allow pasting raw JS snippet or valid JSON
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
      // Ignore parse errors while typing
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
                Configuración Firebase Cloud Firestore (Optimizado Plan Spark)
              </h3>
              <p className="text-xs text-slate-400">
                Conexión dinámica con fallback automático a persistencia local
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

        <div className="p-6 space-y-5 text-xs text-slate-700">
          {/* Status Banner */}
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
                    ? `Conectado a Cloud Firestore (${firebaseConfig?.projectId})`
                    : 'Modo Local Activo (localStorage con catálogo óptico precargado)'}
                </div>
                <div className="text-xs opacity-80 mt-0.5">
                  {isFirebaseConnected
                    ? 'Imágenes comprimidas en Base64 WebP (<25KB) sin requerir Firebase Storage.'
                    : 'La app funciona al 100% sin errores. Conecta tu proyecto Firebase cuando quieras sincronizar en la nube.'}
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
                {isSyncing ? 'Cargando...' : 'Cargar Catálogo Inicial en Firestore'}
              </button>
            )}
          </div>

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

          <form onSubmit={handleSaveAndConnect} className="space-y-4">
            <div>
              <label className="block font-semibold text-slate-800 mb-1">
                Opción A: Pegar JSON o bloque `firebaseConfig` directamente
              </label>
              <textarea
                rows={4}
                value={jsonInput}
                onChange={(e) => handleParseJson(e.target.value)}
                placeholder={'{\n  "apiKey": "AIzaSy...",\n  "authDomain": "mi-optica.firebaseapp.com",\n  "projectId": "mi-optica"\n}'}
                className="w-full font-mono text-xs border border-slate-300 rounded-md p-2.5 focus:outline-none focus:border-teal-600"
              />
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2">
                {isFirebaseConnected && (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="flex items-center gap-1.5 px-3 py-2 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-md font-medium transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Volver a Modo Local
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    resetLocalDemoData();
                    setFeedback({
                      ok: true,
                      text: 'Datos de ejemplo locales restaurados a su estado original.',
                    });
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-md font-medium transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Restaurar Datos Demo Locales
                </button>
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
                  Guardar y Conectar a Firestore
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
