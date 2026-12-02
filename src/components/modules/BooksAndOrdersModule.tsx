import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle, DollarSign, Eye, Search } from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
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
  'Transferencia QR',
  'Débito',
  'Crédito',
  'Cheque',
];

export const BooksAndOrdersModule: React.FC = () => {
  const {
    workOrders,
    updateWorkOrderStatus,
    registerWorkOrderBalancePayment,
  } = useOptical();

  const { booksInitialFilter, setActiveModule, setFooterActions } = useIronShell();

  const [activeTab, setActiveTab] = useState<'orders' | 'book'>(
    booksInitialFilter.tab || 'orders'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [onlyPendingBalance, setOnlyPendingBalance] = useState<boolean>(
    Boolean(booksInitialFilter.onlyPending)
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string>(workOrders[0]?.id || '');

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (booksInitialFilter.tab) setActiveTab(booksInitialFilter.tab);
    setOnlyPendingBalance(Boolean(booksInitialFilter.onlyPending));
  }, [booksInitialFilter]);

  // Modal para ver comprobante completo de la O.T.
  const [selectedOrderForReceipt, setSelectedOrderForReceipt] = useState<WorkOrder | null>(
    null
  );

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
        String(o.libro || 160).includes(q) ||
        String(o.pagina || '').includes(q) ||
        o.cliente.nombre.toLowerCase().includes(q) ||
        o.cliente.dni.toLowerCase().includes(q) ||
        o.obraSocial.nombreOS.toLowerCase().includes(q) ||
        o.armazon.codigoBarras.toLowerCase().includes(q)
      );
    });
  }, [workOrders, searchQuery, statusFilter, onlyPendingBalance]);

  const activeSelectedOrder = useMemo(
    () =>
      filteredOrders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || null,
    [filteredOrders, selectedOrderId]
  );

  const handleExportBookCsv = useCallback(() => {
    const headers = [
      'Razon_Social',
      'Nro_Doc',
      'Fecha',
      'Libro',
      'Pagina',
      'Observacion_OS',
      'OD_Esf',
      'OD_Cil',
      'OD_Eje',
      'OI_Esf',
      'OI_Cil',
      'OI_Eje',
      'DI_AP',
      'Cristal',
      'Armazon',
      'Total',
      'Saldo_Pendiente',
      'ID_OT',
    ];
    const rows = filteredOrders.map((o) => [
      `"${o.cliente.nombre}"`,
      o.cliente.dni,
      new Date(o.fechaCreacion).toLocaleDateString('es-AR'),
      o.libro || 160,
      o.pagina || '-',
      `"${o.obraSocial.nombreOS}"`,
      formatDiopter(o.graduacion.od.esferico),
      formatDiopter(o.graduacion.od.cilindrico),
      o.graduacion.od.eje,
      formatDiopter(o.graduacion.oi.esferico),
      formatDiopter(o.graduacion.oi.cilindrico),
      o.graduacion.oi.eje,
      `"${o.graduacion.di}/${o.graduacion.ap}"`,
      `"${o.productoCristal.nombre}"`,
      `"${o.armazon.marca} (${o.armazon.codigoBarras})"`,
      o.facturacion.total,
      o.facturacion.saldoPendiente,
      o.numeroOT,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Clientes_Movimientos_Libro_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [filteredOrders]);

  const handleOpenPayModal = useCallback((order: WorkOrder) => {
    setPaymentModalOrder(order);
    setPayAmount(order.facturacion.saldoPendiente);
    setPayMethod(order.facturacion.formaPago);
  }, []);

  useEffect(() => {
    setFooterActions({
      f1Label: 'F1 - Buscar',
      f2Label: 'F2 - Nueva O.T.',
      f2Active: false,
      vistaPreviaLabel: 'Abrir O.T.',
      statusHint:
        'Doble clic o F3 sobre una fila para abrir toda la O.T. · Botón Excel exporta planilla',
      onF1Buscar: () => searchInputRef.current?.focus(),
      onF2Nuevo: () => setActiveModule('work-order'),
      onF3Modificar: () => {
        if (activeSelectedOrder) setSelectedOrderForReceipt(activeSelectedOrder);
      },
      onVistaPrevia: () => {
        if (activeSelectedOrder) setSelectedOrderForReceipt(activeSelectedOrder);
      },
      onExcel: handleExportBookCsv,
    });
  }, [setFooterActions, setActiveModule, activeSelectedOrder, handleExportBookCsv]);

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalOrder || payAmount <= 0) return;
    await registerWorkOrderBalancePayment(paymentModalOrder.id, payAmount, payMethod);
    if (
      payAmount >= paymentModalOrder.facturacion.saldoPendiente &&
      paymentModalOrder.entrega.estado === 'Listo para Retirar'
    ) {
      await updateWorkOrderStatus(paymentModalOrder.id, 'Entregado');
    }
    setPaymentModalOrder(null);
  };

  const totalPendingBalance = useMemo(
    () => workOrders.reduce((acc, o) => acc + o.facturacion.saldoPendiente, 0),
    [workOrders]
  );

  return (
    <div className="h-full flex flex-col gap-1.5 min-h-0">
      {/* Barra superior estilo Captura 4 ("Cantidad de Registros: ...") + Filtros */}
      <div className="iron-groupbox px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-extrabold text-[13px] text-[#002b7f]">
            Cantidad de Registros: {filteredOrders.length}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`px-3 py-1 rounded-xs border font-bold ${
                activeTab === 'orders'
                  ? 'bg-[#003366] text-white border-[#002244]'
                  : 'iron-btn-classic'
              }`}
            >
              Clientes Movimientos (Vista IRON)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('book')}
              className={`px-3 py-1 rounded-xs border font-bold ${
                activeTab === 'book'
                  ? 'bg-[#003366] text-white border-[#002244]'
                  : 'iron-btn-classic'
              }`}
            >
              Libro Recetario Detallado (OD / OI)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
          <div className="relative min-w-[230px] max-w-sm flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="F1 Buscar Apellido, DNI, Libro, Página u Obra Social..."
              className="w-full iron-input pl-8"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="iron-input font-semibold"
          >
            <option value="ALL">Todos los estados</option>
            {WORK_ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-400 rounded-xs cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={onlyPendingBalance}
              onChange={(e) => setOnlyPendingBalance(e.target.checked)}
            />
            <span>Con Saldo ({formatCurrency(totalPendingBalance)})</span>
          </label>
        </div>
      </div>

      {/* Grilla Verde Pantalla Completa idéntica a Captura 4 */}
      <div className="flex-1 iron-grid-surface overflow-auto min-h-0">
        {activeTab === 'orders' ? (
          <table className="w-full border-collapse text-[13px]">
            <thead className="sticky top-0 z-10 bg-[#cfd5de] text-slate-900 border-b border-slate-500 text-xs font-bold">
              <tr>
                <th className="py-1.5 px-3 text-left border-r border-slate-400">
                  Razón Social
                </th>
                <th className="py-1.5 px-2.5 text-left w-28 border-r border-slate-400">
                  Nro.Doc.
                </th>
                <th className="py-1.5 px-2.5 text-center w-28 border-r border-slate-400">
                  Fecha
                </th>
                <th className="py-1.5 px-2 text-center w-16 border-r border-slate-400">Libro</th>
                <th className="py-1.5 px-2 text-center w-16 border-r border-slate-400">
                  Página
                </th>
                <th className="py-1.5 px-3 text-left border-r border-slate-400">
                  Observación (O. Social / Cristal)
                </th>
                <th className="py-1.5 px-2.5 text-left w-40 border-r border-slate-400">
                  Estado Taller
                </th>
                <th className="py-1.5 px-2.5 text-right w-32 border-r border-slate-400">
                  Saldo
                </th>
                <th className="py-1.5 px-2.5 text-right w-24 border-r border-slate-400">ID O.T.</th>
                <th className="py-1.5 px-2.5 text-center w-36">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-600">
                    No se encontraron movimientos para el filtro ingresado.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const isSel = activeSelectedOrder?.id === order.id;
                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      onDoubleClick={() => setSelectedOrderForReceipt(order)}
                      className={`border-b border-[#c3dac3] cursor-pointer ${
                        isSel
                          ? 'bg-[#5a6069] text-white font-bold'
                          : 'hover:bg-[#dcf2dc] text-slate-900'
                      }`}
                    >
                      <td className="py-1.5 px-3 uppercase border-r border-[#c3dac3]">
                        {order.cliente.nombre}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono border-r border-[#c3dac3]">
                        {order.cliente.dni}
                      </td>
                      <td className="py-1.5 px-2.5 text-center font-mono border-r border-[#c3dac3]">
                        {new Date(order.fechaCreacion).toLocaleDateString('es-AR')}
                      </td>
                      <td className="py-1.5 px-2 text-center font-mono border-r border-[#c3dac3]">
                        {order.libro || 160}
                      </td>
                      <td className="py-1.5 px-2 text-center font-mono border-r border-[#c3dac3]">
                        {order.pagina || '-'}
                      </td>
                      <td className="py-1.5 px-3 border-r border-[#c3dac3]">
                        <span className="font-bold">{order.obraSocial.nombreOS}</span>
                        {order.vendedor && (
                          <span className={`ml-1.5 text-[11px] font-mono ${isSel ? 'text-amber-200' : 'text-[#003366]'}`}>
                            [Vend #{order.vendedor.numero}]
                          </span>
                        )}
                        <span className={`ml-2 text-xs ${isSel ? 'text-slate-200' : 'text-slate-600'}`}>
                          · {order.productoCristal.nombre}
                        </span>
                        {order.productoCristal.esLaboratorio && (
                          <span className="ml-1.5 px-1 py-0.2 bg-amber-300 text-amber-950 rounded-xs text-[10px] font-bold">
                            LAB
                          </span>
                        )}
                        {order.entrega.avisar && (
                          <span className="ml-1 px-1 py-0.2 bg-sky-200 text-sky-950 rounded-xs text-[10px] font-bold">
                            AVISAR
                          </span>
                        )}
                      </td>
                      <td
                        className="py-1 px-2 border-r border-[#c3dac3]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={order.entrega.estado}
                          onChange={(e) =>
                            updateWorkOrderStatus(order.id, e.target.value as WorkOrderStatus)
                          }
                          className="w-full bg-white text-slate-900 border border-slate-400 rounded-xs px-1.5 py-0.5 text-xs font-semibold"
                        >
                          {WORK_ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono border-r border-[#c3dac3]">
                        {order.facturacion.saldoPendiente > 0 ? (
                          <span className={isSel ? 'text-amber-300' : 'text-amber-800 font-bold'}>
                            {formatCurrency(order.facturacion.saldoPendiente)}
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isSel ? 'text-lime-300' : 'text-emerald-800 font-semibold'
                            }`}
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Pagado
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono border-r border-[#c3dac3]">
                        {order.numeroOT}
                      </td>
                      <td
                        className="py-1 px-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-center gap-1">
                          {order.facturacion.saldoPendiente > 0 && (
                            <button
                              type="button"
                              onClick={() => handleOpenPayModal(order)}
                              className="px-2 py-0.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xs text-[11px] font-bold inline-flex items-center gap-0.5"
                            >
                              <DollarSign className="w-3 h-3" />
                              Cobrar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedOrderForReceipt(order)}
                            className="px-2 py-0.5 iron-btn-classic text-[11px] inline-flex items-center gap-1 text-slate-900"
                          >
                            <Eye className="w-3 h-3" />
                            O.T.
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          /* Vista Libro Recetario Oficial con detalle completo de Dioptrías */
          <table className="w-full border-collapse text-[13px]">
            <thead className="sticky top-0 z-10 bg-[#cfd5de] text-slate-900 border-b border-slate-500 text-xs font-bold">
              <tr>
                <th className="py-1.5 px-2.5 text-center border-r border-slate-400">
                  Libro / Pág.
                </th>
                <th className="py-1.5 px-2.5 text-center border-r border-slate-400">Fecha</th>
                <th className="py-1.5 px-3 text-left border-r border-slate-400">
                  Paciente &amp; DNI
                </th>
                <th className="py-1.5 px-2.5 text-left border-r border-slate-400">
                  OD (Esf / Cil / Eje / Add)
                </th>
                <th className="py-1.5 px-2.5 text-left border-r border-slate-400">
                  OI (Esf / Cil / Eje / Add)
                </th>
                <th className="py-1.5 px-2 text-center border-r border-slate-400">DI / AP</th>
                <th className="py-1.5 px-3 text-left border-r border-slate-400">
                  Cristal / Armazón
                </th>
                <th className="py-1.5 px-2.5 text-left border-r border-slate-400">Obra Social</th>
                <th className="py-1.5 px-2 text-center no-print">Ficha</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((o) => (
                <tr
                  key={o.id}
                  onDoubleClick={() => setSelectedOrderForReceipt(o)}
                  className="border-b border-[#c3dac3] hover:bg-[#dcf2dc] text-slate-900 cursor-pointer"
                >
                  <td className="py-1.5 px-2.5 text-center font-mono font-bold border-r border-[#c3dac3]">
                    L.{o.libro || 160} · P.{o.pagina || '-'}
                  </td>
                  <td className="py-1.5 px-2.5 text-center font-mono border-r border-[#c3dac3]">
                    {new Date(o.fechaCreacion).toLocaleDateString('es-AR')}
                  </td>
                  <td className="py-1.5 px-3 border-r border-[#c3dac3]">
                    <div className="font-bold uppercase">{o.cliente.nombre}</div>
                    <div className="text-xs font-mono text-slate-600">DNI {o.cliente.dni}</div>
                  </td>
                  <td className="py-1.5 px-2.5 font-mono text-xs border-r border-[#c3dac3]">
                    {formatDiopter(o.graduacion.od.esferico)} /{' '}
                    {formatDiopter(o.graduacion.od.cilindrico)} × {o.graduacion.od.eje}°
                    {o.graduacion.od.adicion ? ` Add +${o.graduacion.od.adicion}` : ''}
                  </td>
                  <td className="py-1.5 px-2.5 font-mono text-xs border-r border-[#c3dac3]">
                    {formatDiopter(o.graduacion.oi.esferico)} /{' '}
                    {formatDiopter(o.graduacion.oi.cilindrico)} × {o.graduacion.oi.eje}°
                    {o.graduacion.oi.adicion ? ` Add +${o.graduacion.oi.adicion}` : ''}
                  </td>
                  <td className="py-1.5 px-2 text-center font-mono text-xs border-r border-[#c3dac3]">
                    {o.graduacion.di}/{o.graduacion.ap}
                  </td>
                  <td className="py-1.5 px-3 text-xs border-r border-[#c3dac3]">
                    <div className="font-semibold">{o.productoCristal.nombre}</div>
                    <div className="text-slate-600">{o.armazon.marca}</div>
                  </td>
                  <td className="py-1.5 px-2.5 text-xs font-bold border-r border-[#c3dac3]">
                    {o.obraSocial.nombreOS}
                  </td>
                  <td className="py-1.5 px-2 text-center no-print">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderForReceipt(o)}
                      className="px-2.5 py-0.5 iron-btn-classic text-xs"
                    >
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Cobro de Saldo al Retirar */}
      {paymentModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-[#e3e7ed] border-2 border-slate-600 rounded-xs max-w-md w-full shadow-2xl overflow-hidden text-xs">
            <div className="iron-banner px-4 py-2 font-bold">
              COBRAR SALDO PENDIENTE — O.T. #{paymentModalOrder.numeroOT}
            </div>
            <div className="p-4 space-y-3">
              <div className="iron-sunken-box p-3 space-y-1 font-mono">
                <div className="flex justify-between">
                  <span>Cliente:</span>
                  <strong>{paymentModalOrder.cliente.nombre}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Total Neto:</span>
                  <span>{formatCurrency(paymentModalOrder.facturacion.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Seña previa:</span>
                  <span>{formatCurrency(paymentModalOrder.facturacion.montoSena)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#003366] pt-1 border-t border-slate-300">
                  <span>Saldo a cobrar:</span>
                  <span>{formatCurrency(paymentModalOrder.facturacion.saldoPendiente)}</span>
                </div>
              </div>

              <form onSubmit={handleConfirmPayment} className="space-y-3">
                <div>
                  <label className="block font-bold mb-1">Importe que abona ahora ($)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={paymentModalOrder.facturacion.saldoPendiente}
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="w-full iron-input font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Forma de Pago</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full iron-input"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-400">
                  <button
                    type="button"
                    onClick={() => setPaymentModalOrder(null)}
                    className="px-4 py-1.5 iron-btn-classic"
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="px-4 py-1.5 iron-btn-primary">
                    Registrar Cobro
                  </button>
                </div>
              </form>
            </div>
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
