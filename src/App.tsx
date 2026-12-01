import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Database,
  Eye,
  FilePlus2,
  Glasses,
  Menu,
  Wrench,
  X,
} from 'lucide-react';
import { FirebaseConfigModal } from './components/FirebaseConfigModal';
import { BooksAndOrdersModule } from './components/modules/BooksAndOrdersModule';
import { CatalogConfigModule } from './components/modules/CatalogConfigModule';
import { ContactologyModule } from './components/modules/ContactologyModule';
import { InventoryAndAccessoriesModule } from './components/modules/InventoryAndAccessoriesModule';
import { RepairsModule } from './components/modules/RepairsModule';
import { StatisticsOrderModule } from './components/modules/StatisticsOrderModule';
import { WorkOrderModule } from './components/modules/WorkOrderModule';
import { OpticalProvider, useOptical } from './context/OpticalContext';

type ModuleId =
  | 'work-order'
  | 'books-orders'
  | 'repairs'
  | 'contactology'
  | 'inventory-accessories'
  | 'catalog-config'
  | 'statistics';

interface NavModuleItem {
  id: ModuleId;
  code: string;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}

const MODULES: NavModuleItem[] = [
  {
    id: 'work-order',
    code: '01',
    label: 'Carga de O.T.',
    subtitle: 'Receta, Grosor & Facturación',
    icon: FilePlus2,
  },
  {
    id: 'books-orders',
    code: '02',
    label: 'Consulta y Libros',
    subtitle: 'Ver Libros y Todas las O.T.',
    icon: BookOpen,
  },
  {
    id: 'repairs',
    code: '03',
    label: 'Composturas',
    subtitle: 'Taller de Reparaciones',
    icon: Wrench,
  },
  {
    id: 'contactology',
    code: '04',
    label: 'Contactología | Ficha',
    subtitle: 'Queratometría & Adaptación',
    icon: Eye,
  },
  {
    id: 'inventory-accessories',
    code: '05',
    label: 'Armazones y Accesorios',
    subtitle: 'Stock, Códigos SVG & POS',
    icon: Glasses,
  },
  {
    id: 'catalog-config',
    code: '06',
    label: 'O. Sociales y Cristales',
    subtitle: 'Planes, Rangos e Índices',
    icon: Building2,
  },
  {
    id: 'statistics',
    code: '07',
    label: 'Estadísticas (Pedido)',
    subtitle: '↓ Para hacer pedido a prov.',
    icon: BarChart3,
  },
];

const OpticalWorkspace: React.FC = () => {
  const {
    isFirebaseConnected,
    firebaseStatusMessage,
    nextOTNumber,
    workOrders,
    repairs,
  } = useOptical();

  const [activeModule, setActiveModule] = useState<ModuleId>('work-order');
  const [isFirebaseModalOpen, setIsFirebaseModalOpen] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  const currentModuleMeta =
    MODULES.find((m) => m.id === activeModule) || MODULES[0];

  const activeWorkshopOrders = workOrders.filter(
    (o) => o.entrega.estado !== 'Entregado'
  ).length;
  const activeRepairsCount = repairs.filter((r) => r.estado !== 'Entregado').length;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar Desktop + Mobile Drawer */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col justify-between border-r border-slate-800 transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-base font-bold tracking-tight text-white">
                OptiGestión Pro
              </div>
              <div className="text-[11px] text-slate-400">
                Sistema Clínico &amp; Comercial Óptico
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              const isActive = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(mod.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-md transition-colors flex items-start gap-3 ${
                    isActive
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isActive ? 'text-white' : 'text-teal-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">
                      {mod.code}. {mod.label}
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        isActive ? 'text-teal-100' : 'text-slate-400'
                      }`}
                    >
                      {mod.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Summary & Firebase Trigger */}
        <div className="p-3 border-t border-slate-800 space-y-2.5 text-xs">
          <div className="p-3 rounded-md bg-slate-800/70 space-y-1 font-mono text-[11px]">
            <div className="flex justify-between text-slate-300">
              <span>Próximo Folio O.T.:</span>
              <strong className="text-teal-400">#{nextOTNumber}</strong>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>O.T. en Taller/Lab:</span>
              <strong>{activeWorkshopOrders}</strong>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Composturas Activas:</span>
              <strong>{activeRepairsCount}</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsFirebaseModalOpen(true)}
            className="w-full px-3 py-2.5 rounded-md border border-slate-700 hover:border-teal-500 bg-slate-800/50 hover:bg-slate-800 text-left transition-colors flex items-center gap-2.5"
          >
            <Database
              className={`w-4 h-4 shrink-0 ${
                isFirebaseConnected ? 'text-teal-400' : 'text-slate-400'
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-white text-xs truncate">
                Configuración Firebase
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {isFirebaseConnected ? 'Firestore Conectado' : 'Modo Local (Plan Spark)'}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract for SaaS Dashboard */}
        <header className="no-print bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-1.5 border border-slate-200 rounded-md text-slate-600 hover:text-slate-900"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              <span>OptiGestión Pro</span>
              <span className="mx-2">/</span>
              <strong className="text-slate-900 font-semibold">
                {currentModuleMeta.code}. {currentModuleMeta.label}
              </strong>
              <span className="hidden md:inline text-slate-400 ml-2">
                · {firebaseStatusMessage}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeModule !== 'work-order' && (
              <button
                type="button"
                onClick={() => setActiveModule('work-order')}
                className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                + Nueva O.T. #{nextOTNumber}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsFirebaseModalOpen(true)}
              className="px-3.5 py-1.5 border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {isFirebaseConnected ? 'Firestore Conectado' : 'Conectar Firebase'}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeModule === 'work-order' && <WorkOrderModule />}
          {activeModule === 'books-orders' && <BooksAndOrdersModule />}
          {activeModule === 'repairs' && <RepairsModule />}
          {activeModule === 'contactology' && <ContactologyModule />}
          {activeModule === 'inventory-accessories' && (
            <InventoryAndAccessoriesModule />
          )}
          {activeModule === 'catalog-config' && <CatalogConfigModule />}
          {activeModule === 'statistics' && <StatisticsOrderModule />}
        </main>
      </div>

      {/* Modal de Configuración Firebase Spark */}
      <FirebaseConfigModal
        isOpen={isFirebaseModalOpen}
        onClose={() => setIsFirebaseModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <OpticalProvider>
      <OpticalWorkspace />
    </OpticalProvider>
  );
}
