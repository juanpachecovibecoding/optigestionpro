import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle,
  DollarSign,
  Download,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { useOptical } from '../../context/OpticalContext';
import { PaymentMethod, WorkOrder, WorkOrderStatus } from '../../types/optical';
import { formatCurrency, formatDiopter } from '../../utils/optics';
import { WorkOrderReceiptModal } from '../WorkOrderReceiptModal';

const WORK_ORDER_STATUSES: WorkOrderStatus[] = [
  'En Taller',
  'Pedido a Laboratorio',
  'Listo para Retirar',
  'Entregado',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Transferencia',
  'Tarjeta Débito',
  'Tarjeta Crédito',
  'QR / MercadoPago',
];

export const BooksAndOrdersModule: React.FC = () => {
  const {
    workOrders,
    updateWorkOrderStatus,
    registerWorkOrderBalancePayment,
  } = useOptical();

  const [activeTab, setActiveTab] = useState<'orders' | 'book'>('orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [onlyPendingBalance, setOnlyPendingBalance] = useState<boolean>(false);

  // Modal para ver comprobante completo de la O.T.
  const [selectedOrderForReceipt, setSelectedOrderForReceipt] = useState<WorkOrder | null>(null);

  // Modal para cobrar saldo pendiente al retirar
  const [paymentModalOrder, setPaymentModalOrder] = useState<WorkOrder | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Efectivo');

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workOrders.filter((o) => {
      if (statusFilter !== 'ALL' && o.entrega.estado !== statusFilter) return false;
      if (onlyPendingBalance && o.facturacion.saldoPendiente <= 0) return false;
      if (!q) return true;
      return (
        String(o.numeroOT).includes(q) ||
        o.cliente.nombre.toLowerCase().includes(q) ||
        o.cliente.dni.toLowerCase().includes(q) ||
        o.armazon.codigoBarras.toLowerCase().includes(q)
      );
    });
  }, [workOrders, searchQuery, statusFilter, onlyPendingBalance]);

  // Orden cronológico foliado para el Libro Recetario Oficial
  const chronologicalOrders = useMemo(() => {
    return [...filteredOrders].sort((a, b) => a.numeroOT - b.numeroOT);
  }, [filteredOrders]);

  const handleOpenPayModal = (order: WorkOrder) => {
    setPaymentModalOrder(order);
    setPayAmount(order.facturacion.saldoPendiente);
    setPayMethod(order.facturacion.formaPago);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalOrder || payAmount <= 0) return;
    await registerWorkOrderBalancePayment(paymentModalOrder.id, payAmount, payMethod);
    // Si salda el total, ofrecer o marcar como Entregado si estaba Listo
    if (
      payAmount >= paymentModalOrder.facturacion.saldoPendiente &&
      paymentModalOrder.entrega.estado === 'Listo para Retirar'
    ) {
      await updateWorkOrderStatus(paymentModalOrder.id, 'Entregado');
    }
    setPaymentModalOrder(null);
  };

  const handleExportBookCsv = () => {
    const headers = [
      'Folio_OT',
      'Fecha',
      'Paciente',
      'DNI',
      'OD_Esf',
      'OD_Cil',
      'OD_Eje',
      'OD_Add',
      'OI_Esf',
      'OI_Cil',
      'OI_Eje',
      'OI_Add',
      'DI_mm',
      'AP_mm',
      'Cristal',
      'Indice',
      'Tratamientos',
      'Armazon',
      'Obra_Social',
      'Total',
      'Saldo_Pendiente',
    ];
    const rows = chronologicalOrders.map((o) => [
      o.numeroOT,
      new Date(o.fechaCreacion).toLocaleDateString('es-AR'),
      `"${o.cliente.nombre}"`,
      o.cliente.dni,
      formatDiopter(o.graduacion.od.esferico),
      formatDiopter(o.graduacion.od.cilindrico),
      o.graduacion.od.eje,
      o.graduacion.od.adicion || 0,
      formatDiopter(o.graduacion.oi.esferico),
      formatDiopter(o.graduacion.oi.cilindrico),
      o.graduacion.oi.eje,
      o.graduacion.oi.adicion || 0,
      o.graduacion.di,
      o.graduacion.ap,
      `"${o.productoCristal.nombre}"`,
      o.productoCristal.indice,
      `"${o.productoCristal.tratamientosSeleccionados.join(' + ')}"`,
      `"${o.armazon.marca} (${o.armazon.codigoBarras})"`,
      `"${o.obraSocial.nombreOS}"`,
      o.facturacion.total,
      o.facturacion.saldoPendiente,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Libro_Recetario_Optica_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalPendingBalance = useMemo(
    () => workOrders.reduce((acc, o) => acc + o.facturacion.saldoPendiente, 0),
    [workOrders]
  );

  return (
    <div className="space-y-5">
      {/* Encabezado y Selector de Pestaña */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Consulta de Órdenes de Trabajo y Libro Recetario Foliado
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Seguimiento de taller, cobro de saldos al retirar y registro oficial cronológico de recetas ópticas
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'orders'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Todas las O.T. ({workOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('book')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'book'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Ver Libros (Libro Recetario Oficial)
          </button>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por Cliente, DNI, Nº Folio O.T. o Código de Armazón..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-300 rounded-md px-3 py-2 bg-white"
          >
            <option value="ALL">Todos los estados de taller</option>
            {WORK_ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                Estado: {st}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-md cursor-pointer hover:bg-slate-50 select-none">
            <input
              type="checkbox"
              checked={onlyPendingBalance}
              onChange={(e) => setOnlyPendingBalance(e.target.checked)}
              className="rounded border-slate-300 text-teal-700"
            />
            <span className="font-medium text-slate-700">
              Con saldo pendiente ({formatCurrency(totalPendingBalance)})
            </span>
          </label>

          {activeTab === 'book' && (
            <>
              <button
                type="button"
                onClick={handleExportBookCsv}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar Libro CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir Libro
              </button>
            </>
          )}
        </div>
      </div>

      {/* PESTAÑA 1: TODAS LAS O.T. */}
      {activeTab === 'orders' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Nº O.T.</th>
                  <th className="py-3 px-4">Paciente &amp; DNI</th>
                  <th className="py-3 px-4">Cristal / Armazón</th>
                  <th className="py-3 px-4">Retiro Comprometido</th>
                  <th className="py-3 px-4">Estado Taller</th>
                  <th className="py-3 px-4 text-right">Total / Seña</th>
                  <th className="py-3 px-4 text-right">Saldo Pendiente</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      No se encontraron Órdenes de Trabajo con los filtros actuales.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        #{order.numeroOT}
                        <span className="block text-[11px] font-normal text-slate-500">
                          {new Date(order.fechaCreacion).toLocaleDateString('es-AR')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{order.cliente.nombre}</div>
                        <div className="text-slate-500 font-mono text-[11px]">
                          DNI {order.cliente.dni} · {order.obraSocial.nombreOS}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">
                          {order.productoCristal.nombre} (n={order.productoCristal.indice})
                        </div>
                        <div className="text-slate-500 text-[11px]">
                          Armazón: {order.armazon.marca} ({order.armazon.codigoBarras})
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <div className="font-semibold text-slate-800">
                          {order.entrega.fechaRetiro}
                        </div>
                        <div className="text-slate-500 text-[11px]">
                          {order.entrega.horaRetiro} hs
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={order.entrega.estado}
                          onChange={(e) =>
                            updateWorkOrderStatus(order.id, e.target.value as WorkOrderStatus)
                          }
                          className="border border-slate-300 rounded px-2 py-1 text-xs font-medium bg-white focus:outline-none focus:border-teal-600"
                        >
                          {WORK_ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900">
                          {formatCurrency(order.facturacion.total)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Seña: {formatCurrency(order.facturacion.montoSena)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {order.facturacion.saldoPendiente > 0 ? (
                          <span className="font-bold text-amber-700">
                            {formatCurrency(order.facturacion.saldoPendiente)}
                          </span>
                        ) : (
                          <span className="font-semibold text-emerald-700 flex items-center justify-end gap-1">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Pagado
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {order.facturacion.saldoPendiente > 0 && (
                            <button
                              type="button"
                              onClick={() => handleOpenPayModal(order)}
                              className="px-2.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              Cobrar Saldo
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedOrderForReceipt(order)}
                            className="px-2.5 py-1.5 border border-slate-300 hover:bg-slate-100 text-slate-700 font-medium rounded transition-colors whitespace-nowrap shrink-0"
                          >
                            Ver Toda la O.T.
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* PESTAÑA 2: VER LIBROS (LIBRO RECETARIO OFICIAL FOLIADO) */
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-semibold">
              LIBRO RECETARIO OFICIAL DE ÓPTICA — ASIENTO FOLIADO Y CRONOLÓGICO
            </div>
            <div className="font-mono text-slate-300">
              Total de Recetas Asentadas: {chronologicalOrders.length}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 font-semibold">
                  <th className="py-2.5 px-3">Folio / O.T.</th>
                  <th className="py-2.5 px-3">Fecha</th>
                  <th className="py-2.5 px-3">Paciente &amp; DNI</th>
                  <th className="py-2.5 px-3">OD (Esf / Cil / Eje / Add)</th>
                  <th className="py-2.5 px-3">OI (Esf / Cil / Eje / Add)</th>
                  <th className="py-2.5 px-3">DI / AP</th>
                  <th className="py-2.5 px-3">Tipo de Cristal &amp; Tratamientos</th>
                  <th className="py-2.5 px-3">Obra Social</th>
                  <th className="py-2.5 px-3 text-right no-print">Ficha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {chronologicalOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      Folio #{o.numeroOT}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {new Date(o.fechaCreacion).toLocaleDateString('es-AR')}
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      <div className="font-semibold text-slate-900">{o.cliente.nombre}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        DNI {o.cliente.dni} ({o.cliente.edad}a · {o.cliente.sexo})
                      </div>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      Esf {formatDiopter(o.graduacion.od.esferico)} · Cil{' '}
                      {formatDiopter(o.graduacion.od.cilindrico)} × {o.graduacion.od.eje}°
                      {o.graduacion.od.adicion ? ` · Add +${o.graduacion.od.adicion}` : ''}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      Esf {formatDiopter(o.graduacion.oi.esferico)} · Cil{' '}
                      {formatDiopter(o.graduacion.oi.cilindrico)} × {o.graduacion.oi.eje}°
                      {o.graduacion.oi.adicion ? ` · Add +${o.graduacion.oi.adicion}` : ''}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {o.graduacion.di} / {o.graduacion.ap} mm
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      <div className="font-medium text-slate-900">
                        {o.productoCristal.nombre} (n={o.productoCristal.indice})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {o.productoCristal.tratamientosSeleccionados.join(' · ') || 'Estándar'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      <div className="font-medium text-slate-800">{o.obraSocial.nombreOS}</div>
                      {o.obraSocial.numeroAfiliado && (
                        <div className="text-[11px] font-mono text-slate-500">
                          #{o.obraSocial.numeroAfiliado}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-sans no-print">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderForReceipt(o)}
                        className="px-2.5 py-1 border border-slate-300 rounded hover:bg-slate-100 text-slate-700"
                      >
                        Abrir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal para registrar pago de saldo pendiente */}
      {paymentModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 shadow-xl space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2.5">
              Registrar Cobro de Saldo — O.T. #{paymentModalOrder.numeroOT}
            </h3>
            <div className="bg-slate-50 p-3 rounded border border-slate-200 space-y-1 font-mono">
              <div className="flex justify-between">
                <span>Paciente:</span>
                <strong>{paymentModalOrder.cliente.nombre}</strong>
              </div>
              <div className="flex justify-between">
                <span>Total O.T.:</span>
                <span>{formatCurrency(paymentModalOrder.facturacion.total)}</span>
              </div>
              <div className="flex justify-between">
                <span>Seña abonada:</span>
                <span>{formatCurrency(paymentModalOrder.facturacion.montoSena)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-teal-800 pt-1 border-t border-slate-200">
                <span>Saldo actual:</span>
                <span>{formatCurrency(paymentModalOrder.facturacion.saldoPendiente)}</span>
              </div>
            </div>

            <form onSubmit={handleConfirmPayment} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Monto que abona ahora ($)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={paymentModalOrder.facturacion.saldoPendiente}
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full font-mono font-bold border border-slate-300 rounded px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Medio de Pago</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full border border-slate-300 rounded px-3 py-2 bg-white"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPaymentModalOrder(null)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-700 text-white font-semibold rounded-md"
                >
                  Confirmar Cobro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <WorkOrderReceiptModal
        order={selectedOrderForReceipt}
        onClose={() => setSelectedOrderForReceipt(null)}
      />
    </div>
  );
};
