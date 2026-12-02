import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export type ModuleId =
  | 'work-order'
  | 'books-orders'
  | 'repairs'
  | 'contactology'
  | 'inventory-accessories'
  | 'catalog-config'
  | 'statistics';

export interface IronFooterActions {
  onF1Buscar?: () => void;
  onF2Nuevo?: () => void;
  onF3Modificar?: () => void;
  onF4Eliminar?: () => void;
  onF11Guardar?: () => void;
  onF12Cancelar?: () => void;
  onVistaPrevia?: () => void;
  onImprimir?: () => void;
  onExcel?: () => void;
  f1Label?: string;
  f2Label?: string;
  f2Active?: boolean;
  f11Label?: string;
  vistaPreviaLabel?: string;
  statusHint?: string;
}

interface IronShellContextValue {
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
  booksInitialFilter: { tab?: 'orders' | 'book'; onlyPending?: boolean };
  navigateToBooks: (opts?: { tab?: 'orders' | 'book'; onlyPending?: boolean }) => void;
  inventoryInitialTab: 'frames' | 'accessories' | 'labels';
  navigateToInventory: (tab: 'frames' | 'accessories' | 'labels') => void;
  actions: IronFooterActions;
  setFooterActions: (next: IronFooterActions) => void;
  openDatabaseModal: () => void;
}

const IronShellContext = createContext<IronShellContextValue | undefined>(undefined);

export const IronShellProvider: React.FC<{
  children: React.ReactNode;
  onOpenDbModal: () => void;
}> = ({ children, onOpenDbModal }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('work-order');
  const [booksInitialFilter, setBooksInitialFilter] = useState<{
    tab?: 'orders' | 'book';
    onlyPending?: boolean;
  }>({ tab: 'orders', onlyPending: false });
  const [inventoryInitialTab, setInventoryInitialTab] = useState<
    'frames' | 'accessories' | 'labels'
  >('frames');
  const [actions, setActions] = useState<IronFooterActions>({});
  const actionsRef = useRef<IronFooterActions>({});

  const setFooterActions = useCallback((next: IronFooterActions) => {
    actionsRef.current = next;
    setActions(next);
  }, []);

  const navigateToBooks = useCallback(
    (opts?: { tab?: 'orders' | 'book'; onlyPending?: boolean }) => {
      setBooksInitialFilter(opts || { tab: 'orders', onlyPending: false });
      setActiveModule('books-orders');
    },
    []
  );

  const navigateToInventory = useCallback((tab: 'frames' | 'accessories' | 'labels') => {
    setInventoryInitialTab(tab);
    setActiveModule('inventory-accessories');
  }, []);

  // Atajos globales de teclado estilo sistema de escritorio IRON (F1, F2, F3, F4, F11/Ctrl+G, F12)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const act = actionsRef.current;
      if (e.key === 'F1') {
        if (act.onF1Buscar) {
          e.preventDefault();
          act.onF1Buscar();
        }
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (act.onF2Nuevo) {
          act.onF2Nuevo();
        } else {
          setActiveModule('work-order');
        }
      } else if (e.key === 'F3') {
        if (act.onF3Modificar) {
          e.preventDefault();
          act.onF3Modificar();
        }
      } else if (e.key === 'F4') {
        if (act.onF4Eliminar) {
          e.preventDefault();
          act.onF4Eliminar();
        }
      } else if (e.key === 'F11' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g')) {
        if (act.onF11Guardar) {
          e.preventDefault();
          act.onF11Guardar();
        }
      } else if (e.key === 'F12') {
        if (act.onF12Cancelar) {
          e.preventDefault();
          act.onF12Cancelar();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <IronShellContext.Provider
      value={{
        activeModule,
        setActiveModule,
        booksInitialFilter,
        navigateToBooks,
        inventoryInitialTab,
        navigateToInventory,
        actions,
        setFooterActions,
        openDatabaseModal: onOpenDbModal,
      }}
    >
      {children}
    </IronShellContext.Provider>
  );
};

export function useIronShell() {
  const ctx = useContext(IronShellContext);
  if (!ctx) {
    throw new Error('useIronShell debe usarse dentro de IronShellProvider');
  }
  return ctx;
}
