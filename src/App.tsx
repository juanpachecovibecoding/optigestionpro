import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Check,
  Database,
  Eye,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Glasses,
  Pencil,
  PlusCircle,
  Power,
  Printer,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react';
import { FirebaseConfigModal } from './components/FirebaseConfigModal';
import { BooksAndOrdersModule } from './components/modules/BooksAndOrdersModule';
import { CatalogConfigModule } from './components/modules/CatalogConfigModule';
import { ContactologyModule } from './components/modules/ContactologyModule';
import { InventoryAndAccessoriesModule } from './components/modules/InventoryAndAccessoriesModule';
import { RepairsModule } from './components/modules/RepairsModule';
import { StatisticsOrderModule } from './components/modules/StatisticsOrderModule';
import { WorkOrderModule } from './components/modules/WorkOrderModule';
import { IronShellProvider, ModuleId, useIronShell } from './context/IronShellContext';
import { OpticalProvider, useOptical } from './context/OpticalContext';
import { SBODIO_EMISOR } from './data/seedData';

const MODULE_TITLES: Record<ModuleId, string> = {
  'work-order': 'CARGAR ORDEN DE TRABAJO / FACTURA VENTA',
  'books-orders': 'CLIENTES MOVIMIENTOS — LIBRO RECETARIO Y ÓRDENES DE TRABAJO',
  repairs: 'CARGAR COMPOSTURA / TALLER DE REPARACIONES',
  contactology: 'GABINETE DE CONTACTOLOGÍA — FICHAS CLÍNICAS',
  'inventory-accessories': 'PRODUCTOS Y SERVICIOS — ARMAZONES, ACCESORIOS Y ETIQUETAS',
  'catalog-config': 'DATOS MAESTROS — OBRAS SOCIALES Y CATÁLOGO DE CRISTALES',
  statistics: 'REPORTES Y ESTADÍSTICAS — SUGERENCIA PARA HACER PEDIDO',
};

const QUICK_WINDOWS: Array<{
  id: ModuleId;
  shortLabel: string;
  badge?: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'work-order', shortLabel: 'Orden Trabajo / Venta', badge: 'FV', icon: FilePlus2 },
  { id: 'books-orders', shortLabel: 'Clientes Movimientos / Libro', icon: BookOpen },
  { id: 'repairs', shortLabel: 'Composturas', icon: Wrench },
  { id: 'contactology', shortLabel: 'Contactología', icon: Eye },
  { id: 'inventory-accessories', shortLabel: 'Productos / Stock', icon: Glasses },
  { id: 'catalog-config', shortLabel: 'Obras Sociales / Cristales', icon: Building2 },
  { id: 'statistics', shortLabel: 'Estadísticas Pedido', icon: BarChart3 },
];

type OpenMenuKey = 'comprobantes' | 'datos' | 'reportes' | 'sistema' | null;

const IronDesktopFrame: React.FC<{
  isDbModalOpen: boolean;
  setIsDbModalOpen: (open: boolean) => void;
}> = ({ isDbModalOpen, setIsDbModalOpen }) => {
  const {
    isSqliteConnected,
    sqliteStatus,
    isFirebaseConnected,
    nextOTNumber,
    nextLibroNumber,
    nextPaginaNumber,
    workOrders,
    repairs,
    resetLocalDemoData,
  } = useOptical();

  const {
    activeModule,
    setActiveModule,
    navigateToBooks,
    navigateToInventory,
    actions,
  } = useIronShell();

  const [openMenu, setOpenMenu] = useState<OpenMenuKey>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeWorkshopCount = workOrders.filter(
    (o) => o.entrega.estado !== 'Entregado'
  ).length;
  const activeRepairsCount = repairs.filter((r) => r.estado !== 'Entregado').length;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#d6dbe2] text-slate-900 select-none">
      {/* 1. BARRA DE MENÚ SUPERIOR CLÁSICA ESTILO IRON */}
      <header
        ref={menuBarRef}
        className="no-print bg-[#2f343b] text-slate-100 border-b border-slate-950 px-2 h-8 flex items-center justify-between shrink-0 z-40"
      >
        <div className="flex items-center gap-0.5 text-[13px] font-medium relative">
          {/* MENÚ COMPROBANTES */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu(openMenu === 'comprobantes' ? null : 'comprobantes')
              }
              className={`px-3 py-1 rounded-xs transition-colors ${
                openMenu === 'comprobantes'
                  ? 'bg-slate-600 text-white'
                  : 'hover:bg-slate-700'
              }`}
            >
              <span className="underline decoration-slate-400 underline-offset-2">C</span>
              omprobantes
            </button>
            {openMenu === 'comprobantes' && (
              <div className="absolute left-0 top-full mt-0.5 w-72 bg-[#eef1f5] text-slate-900 border border-slate-500 shadow-lg py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('work-order');
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center justify-between text-[13px]"
                >
                  <span className="flex items-center gap-2.5 font-semibold">
                    <FilePlus2 className="w-4 h-4 text-sky-700 group-hover:text-white" />
                    Cargar Orden de Trabajo / Venta
                  </span>
                  <span className="font-mono text-xs opacity-75">F2</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('repairs');
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <Wrench className="w-4 h-4 text-amber-700" />
                  Cargar Compostura (Reparaciones)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateToInventory('accessories');
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <ShoppingBag className="w-4 h-4 text-emerald-700" />
                  Venta Rápida / Accesorios (008)
                </button>
              </div>
            )}
          </div>

          {/* MENÚ DATOS (Igual a Captura 3 de IRON) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'datos' ? null : 'datos')}
              className={`px-3 py-1 rounded-xs transition-colors ${
                openMenu === 'datos' ? 'bg-slate-600 text-white' : 'hover:bg-slate-700'
              }`}
            >
              <span className="underline decoration-slate-400 underline-offset-2">D</span>atos
            </button>
            {openMenu === 'datos' && (
              <div className="absolute left-0 top-full mt-0.5 w-72 bg-[#eef1f5] text-slate-900 border border-slate-500 shadow-lg py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    navigateToBooks({ tab: 'orders', onlyPending: false });
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px] font-semibold"
                >
                  <Eye className="w-4 h-4 text-sky-700" />
                  Clientes Movimientos (Libro {nextLibroNumber})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('contactology');
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <Users className="w-4 h-4 text-teal-700" />
                  Clientes / Fichas Contactología
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateToInventory('frames');
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <Glasses className="w-4 h-4 text-indigo-700" />
                  Productos / Servicios (Armazones)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('catalog-config');
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <Building2 className="w-4 h-4 text-slate-700" />
                  Obras Sociales y Cristales
                </button>
              </div>
            )}
          </div>

          {/* MENÚ REPORTES */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'reportes' ? null : 'reportes')}
              className={`px-3 py-1 rounded-xs transition-colors ${
                openMenu === 'reportes' ? 'bg-slate-600 text-white' : 'hover:bg-slate-700'
              }`}
            >
              <span className="underline decoration-slate-400 underline-offset-2">R</span>
              eportes
            </button>
            {openMenu === 'reportes' && (
              <div className="absolute left-0 top-full mt-0.5 w-72 bg-[#eef1f5] text-slate-900 border border-slate-500 shadow-lg py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('statistics');
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px] font-semibold"
                >
                  <BarChart3 className="w-4 h-4 text-teal-700" />
                  Estadísticas (Para Hacer Pedido)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateToBooks({ tab: 'book', onlyPending: false });
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <BookOpen className="w-4 h-4 text-sky-700" />
                  Ver Libro Recetario Oficial
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateToBooks({ tab: 'orders', onlyPending: true });
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <FileText className="w-4 h-4 text-amber-700" />
                  Órdenes con Saldo Pendiente
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateToInventory('labels');
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <Printer className="w-4 h-4 text-slate-700" />
                  Imprimir Etiquetas Código de Barras
                </button>
              </div>
            )}
          </div>

          {/* MENÚ SISTEMA */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'sistema' ? null : 'sistema')}
              className={`px-3 py-1 rounded-xs transition-colors ${
                openMenu === 'sistema' ? 'bg-slate-600 text-white' : 'hover:bg-slate-700'
              }`}
            >
              <span className="underline decoration-slate-400 underline-offset-2">S</span>
              istema
            </button>
            {openMenu === 'sistema' && (
              <div className="absolute left-0 top-full mt-0.5 w-72 bg-[#eef1f5] text-slate-900 border border-slate-500 shadow-lg py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setIsDbModalOpen(true);
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px] font-semibold"
                >
                  <Database className="w-4 h-4 text-teal-700" />
                  Base SQLite, Red Wi-Fi y Backups
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setOpenMenu(null);
                    await resetLocalDemoData();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#003366] hover:text-white flex items-center gap-2.5 text-[13px]"
                >
                  <Settings className="w-4 h-4 text-slate-700" />
                  Restaurar Datos Iniciales Sbodio
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="hidden md:flex items-center gap-3 text-xs font-mono text-slate-300">
          <span>
            Taller: <strong className="text-amber-300">{activeWorkshopCount} O.T.</strong> ·{' '}
            <strong className="text-amber-300">{activeRepairsCount} Comp.</strong>
          </span>
          <span className="text-slate-500">|</span>
          <button
            type="button"
            onClick={() => setIsDbModalOpen(true)}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded-xs bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px]"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isSqliteConnected
                  ? 'bg-emerald-400'
                  : isFirebaseConnected
                  ? 'bg-sky-400'
                  : 'bg-amber-400'
              }`}
            />
            <span>
              {isSqliteConnected
                ? `SQLite Activo (${sqliteStatus?.fileSizeKb || 1} KB)`
                : 'Base Local'}
            </span>
          </button>
        </div>
      </header>

      {/* 2. TIRA DE VENTANAS RÁPIDAS (Iconos estilo MDI debajo del menú, como "FV" y "Ojo" en IRON) */}
      <div className="no-print bg-[#eef1f6] border-b border-slate-400 px-2 py-1 flex items-center gap-1 overflow-x-auto shrink-0">
        {QUICK_WINDOWS.map((win) => {
          const Icon = win.icon;
          const isActive = activeModule === win.id;
          return (
            <button
              key={win.id}
              type="button"
              onClick={() => setActiveModule(win.id)}
              className={`px-2.5 py-1 rounded-xs border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-white border-[#003366] text-[#003366] shadow-2xs'
                  : 'bg-[#dde3ec] border-slate-400 text-slate-700 hover:bg-white'
              }`}
            >
              {win.badge ? (
                <span className="px-1 py-0.2 bg-[#003366] text-white font-mono text-[10px] font-bold rounded-xs">
                  {win.badge}
                </span>
              ) : (
                <Icon className="w-3.5 h-3.5 text-[#003366]" />
              )}
              <span>{win.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* 3. FRANJA AZUL MARINO DE TÍTULO EN MAYÚSCULAS (Idéntica a "CARGAR FACTURA VENTA") */}
      <div className="no-print iron-banner px-4 py-1 flex items-center justify-between shrink-0">
        <span className="text-[11px] font-mono text-sky-200 hidden sm:inline">
          CUIT: {SBODIO_EMISOR.cuit} · {SBODIO_EMISOR.razonSocial}
        </span>
        <h1 className="text-sm sm:text-[15px] font-bold tracking-wide text-center flex-1">
          {MODULE_TITLES[activeModule]}
        </h1>
        <span className="text-[11px] font-mono text-sky-200 hidden sm:inline">
          Libro {nextLibroNumber} · Próx. Pág. {nextPaginaNumber}
        </span>
      </div>

      {/* 4. ÁREA DE TRABAJO CENTRAL (100% contenida en el alto restante) */}
      <main className="flex-1 min-h-0 overflow-y-auto bg-[#d6dbe2] p-2 select-text">
        {activeModule === 'work-order' && <WorkOrderModule />}
        {activeModule === 'books-orders' && <BooksAndOrdersModule />}
        {activeModule === 'repairs' && <RepairsModule />}
        {activeModule === 'contactology' && <ContactologyModule />}
        {activeModule === 'inventory-accessories' && <InventoryAndAccessoriesModule />}
        {activeModule === 'catalog-config' && <CatalogConfigModule />}
        {activeModule === 'statistics' && <StatisticsOrderModule />}
      </main>

      {/* 5. BOTONERA INFERIOR OSCURA CON TECLAS DE FUNCIÓN F1-F12 (Ancla visual principal de IRON) */}
      <footer className="no-print shrink-0 z-30">
        <div className="iron-fbar px-2 py-1 flex items-center justify-between gap-1 overflow-x-auto">
          <div className="flex items-center gap-1">
            {/* F1 - Buscar */}
            <button
              type="button"
              disabled={!actions.onF1Buscar}
              onClick={() => actions.onF1Buscar?.()}
              className="px-2.5 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 disabled:opacity-35 flex flex-col items-center min-w-[74px] text-slate-100 transition-colors"
            >
              <Search className="w-5 h-5 text-amber-300" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                {actions.f1Label || 'F1 - Buscar'}
              </span>
            </button>

            {/* F2 - Nuevo (Resaltado naranja activo igual que en la Captura 1 de IRON) */}
            <button
              type="button"
              onClick={() => {
                if (actions.onF2Nuevo) {
                  actions.onF2Nuevo();
                } else {
                  setActiveModule('work-order');
                }
              }}
              className={`px-2.5 py-1 rounded-xs border flex flex-col items-center min-w-[76px] transition-colors ${
                actions.f2Active
                  ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 border-amber-200 text-slate-950 font-bold shadow-xs'
                  : 'border-transparent hover:border-slate-500 hover:bg-slate-700/70 text-slate-100'
              }`}
            >
              <PlusCircle
                className={`w-5 h-5 ${
                  actions.f2Active ? 'text-emerald-900' : 'text-emerald-400'
                }`}
              />
              <span className="text-[11px] mt-0.5 whitespace-nowrap">
                {actions.f2Label || 'F2 - Nuevo'}
              </span>
            </button>

            {/* F3 - Modificar */}
            <button
              type="button"
              disabled={!actions.onF3Modificar}
              onClick={() => actions.onF3Modificar?.()}
              className="px-2.5 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 disabled:opacity-35 flex flex-col items-center min-w-[78px] text-slate-100 transition-colors"
            >
              <Pencil className="w-5 h-5 text-sky-300" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                F3 - Modificar
              </span>
            </button>

            {/* F4 - Eliminar */}
            <button
              type="button"
              disabled={!actions.onF4Eliminar}
              onClick={() => actions.onF4Eliminar?.()}
              className="px-2.5 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 disabled:opacity-35 flex flex-col items-center min-w-[76px] text-slate-100 transition-colors"
            >
              <Trash2 className="w-5 h-5 text-rose-400" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                F4 - Eliminar
              </span>
            </button>

            <div className="h-9 w-px bg-slate-600 mx-1" />

            {/* F11 - Guardar (Tilde verde grande igual a Captura 2) */}
            <button
              type="button"
              disabled={!actions.onF11Guardar}
              onClick={() => actions.onF11Guardar?.()}
              className="px-3 py-1 rounded-xs border border-emerald-700/60 bg-emerald-950/50 hover:bg-emerald-800/80 disabled:opacity-35 disabled:bg-transparent disabled:border-transparent flex flex-col items-center min-w-[84px] text-white transition-colors"
            >
              <Check className="w-5 h-5 text-lime-400 stroke-[3]" />
              <span className="text-[11px] font-bold mt-0.5 whitespace-nowrap">
                {actions.f11Label || 'F11 - Guardar'}
              </span>
            </button>

            {/* F12 - Cancelar (Cruz roja grande igual a Captura 2) */}
            <button
              type="button"
              disabled={!actions.onF12Cancelar}
              onClick={() => actions.onF12Cancelar?.()}
              className="px-3 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 disabled:opacity-35 flex flex-col items-center min-w-[84px] text-slate-100 transition-colors"
            >
              <XCircle className="w-5 h-5 text-rose-500" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                F12 - Cancelar
              </span>
            </button>

            <div className="h-9 w-px bg-slate-600 mx-1" />

            {/* Vista Previa (Grosor del Cristal / Ficha) */}
            <button
              type="button"
              disabled={!actions.onVistaPrevia}
              onClick={() => actions.onVistaPrevia?.()}
              className="px-2.5 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 disabled:opacity-35 flex flex-col items-center min-w-[82px] text-slate-100 transition-colors"
            >
              <Eye className="w-5 h-5 text-cyan-400" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                {actions.vistaPreviaLabel || 'Vista Previa'}
              </span>
            </button>

            {/* Imprimir / Talón O.T. */}
            <button
              type="button"
              onClick={() => {
                if (actions.onImprimir) {
                  actions.onImprimir();
                } else {
                  window.print();
                }
              }}
              className="px-2.5 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 flex flex-col items-center min-w-[78px] text-slate-100 transition-colors"
            >
              <Printer className="w-5 h-5 text-sky-300" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                Imprimir O.T.
              </span>
            </button>

            {/* Listado / Libro Recetario */}
            <button
              type="button"
              onClick={() => navigateToBooks({ tab: 'orders', onlyPending: false })}
              className="px-2.5 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 flex flex-col items-center min-w-[72px] text-slate-100 transition-colors"
            >
              <BookOpen className="w-5 h-5 text-slate-200" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                Ver Libros
              </span>
            </button>

            {/* Excel */}
            <button
              type="button"
              disabled={!actions.onExcel}
              onClick={() => actions.onExcel?.()}
              className="px-2.5 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 disabled:opacity-35 flex flex-col items-center min-w-[68px] text-slate-100 transition-colors"
            >
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Excel</span>
            </button>

            {/* Config. SQLite / Wi-Fi */}
            <button
              type="button"
              onClick={() => setIsDbModalOpen(true)}
              className="px-2.5 py-1 rounded-xs border border-transparent hover:border-slate-500 hover:bg-slate-700/70 flex flex-col items-center min-w-[68px] text-slate-100 transition-colors"
            >
              <Settings className="w-5 h-5 text-slate-300" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Config.</span>
            </button>
          </div>

          {/* Botón derecho: Ir a Inicio / Cerrar subventana */}
          <button
            type="button"
            onClick={() => setActiveModule('work-order')}
            title="Volver a Carga de Orden de Trabajo"
            className="px-2.5 py-1 rounded-xs border border-transparent hover:border-rose-500/60 hover:bg-rose-950/50 flex flex-col items-center min-w-[58px] text-slate-100 transition-colors shrink-0"
          >
            <Power className="w-5 h-5 text-rose-400" />
            <span className="text-[11px] font-semibold mt-0.5">Inicio</span>
          </button>
        </div>

        {/* 6. BARRA DE ESTADO GRIS INFERIOR (Igual a "Usuario: adm | Versión: 2 | TA: [FACTURA VENTA]") */}
        <div className="bg-[#d8dde4] border-t border-slate-400 px-3 py-0.5 text-[11px] font-mono text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span>Usuario: adm</span>
            <span>|</span>
            <span>Óptica: {SBODIO_EMISOR.razonSocial}</span>
            <span>|</span>
            <span>TA: [{MODULE_TITLES[activeModule]}]</span>
          </div>
          <div className="flex items-center gap-3">
            {actions.statusHint && (
              <span className="text-[#003366] font-semibold font-sans">
                {actions.statusHint}
              </span>
            )}
            <span>Próx. O.T. #{nextOTNumber}</span>
          </div>
        </div>
      </footer>

      <FirebaseConfigModal
        isOpen={isDbModalOpen}
        onClose={() => setIsDbModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);

  return (
    <OpticalProvider>
      <IronShellProvider onOpenDbModal={() => setIsDbModalOpen(true)}>
        <IronDesktopFrame
          isDbModalOpen={isDbModalOpen}
          setIsDbModalOpen={setIsDbModalOpen}
        />
      </IronShellProvider>
    </OpticalProvider>
  );
}
