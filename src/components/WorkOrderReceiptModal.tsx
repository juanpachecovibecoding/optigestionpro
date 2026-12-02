import React from 'react';
import { Printer, X } from 'lucide-react';
import { WorkOrder } from '../types/optical';
import { formatCurrency, formatDiopter } from '../utils/optics';
import { BarcodeSvg } from './BarcodeSvg';

interface WorkOrderReceiptModalProps {
  order: WorkOrder | null;
  onClose: () => void;
}

export const WorkOrderReceiptModal: React.FC<WorkOrderReceiptModalProps> = ({
  order,
  onClose,
}) => {
  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full shadow-xl overflow-hidden my-8">
        {/* Top Control Bar (hidden on print) */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div>
            <h3 className="text-sm font-semibold">
              Comprobante de Orden de Trabajo — Folio Nº {order.numeroOT}
            </h3>
            <p className="text-xs text-slate-400">
              Doble talón: Comprobante para el Paciente + Orden Técnica de Taller con Código de Barras
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-teal-600 hover:bg-teal-500 text-white rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              Imprimir Comprobante
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-md"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Area */}
        <div className="p-6 space-y-6 text-slate-900 text-xs">
          {/* TALÓN 1: PACIENTE */}
          <div className="border border-slate-300 rounded-md p-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 mb-4">
              <div>
                <div className="text-base font-bold tracking-tight text-slate-900">
                  ÓPTICA SBODIO — ORDEN DE TRABAJO &amp; COMPROBANTE
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Talón para el Cliente · Presentar este comprobante al retirar su anteojo
                </div>
              </div>
              <div className="text-right font-mono">
                <div className="text-sm font-bold text-slate-900">O.T. Nº {order.numeroOT}</div>
                <div className="text-slate-600 font-semibold">
                  Libro {order.libro || 160} · Pág. {order.pagina || '-'}
                </div>
                <div className="text-slate-500">
                  Fecha: {new Date(order.fechaCreacion).toLocaleDateString('es-AR')}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <span className="text-slate-500 block">Paciente:</span>
                <span className="font-semibold text-sm">{order.cliente.nombre}</span>
                <span className="text-slate-600 block font-mono">
                  DNI: {order.cliente.dni} · Tel: {order.cliente.telefono}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Obra Social / Cobertura:</span>
                <span className="font-semibold">
                  {order.obraSocial.nombreOS || 'Particular'}
                </span>
                {order.obraSocial.planNombre && (
                  <span className="text-slate-600 block">
                    {order.obraSocial.planNombre} (Afil: {order.obraSocial.numeroAfiliado || '-'})
                  </span>
                )}
              </div>
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                <span className="text-slate-500 block">Compromiso de Entrega:</span>
                <span className="font-bold text-sm text-teal-800 font-mono">
                  {order.entrega.fechaRetiro} a las {order.entrega.horaRetiro} hs
                </span>
                <span className="text-slate-500 block mt-0.5">
                  Estado: {order.entrega.estado}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-200 font-mono">
              <div>
                <span className="text-slate-500 block">Subtotal:</span>
                <span className="font-semibold">{formatCurrency(order.facturacion.subtotal)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Desc. O.S.:</span>
                <span className="font-semibold text-teal-700">
                  -{formatCurrency(order.facturacion.descuentoOS)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Total Neto:</span>
                <span className="font-bold">{formatCurrency(order.facturacion.total)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">
                  Seña ({order.facturacion.formaPago}):
                </span>
                <span className="font-semibold">
                  {formatCurrency(order.facturacion.montoSena)}
                </span>
              </div>
              <div className="bg-slate-900 text-white px-3 py-1.5 rounded">
                <span className="text-slate-300 block text-[10px]">SALDO AL RETIRAR:</span>
                <span className="font-bold text-sm">
                  {formatCurrency(order.facturacion.saldoPendiente)}
                </span>
              </div>
            </div>
          </div>

          {/* Línea de corte */}
          <div className="flex items-center gap-3 text-slate-400 select-none">
            <div className="flex-1 border-t border-dashed border-slate-300" />
            <span className="text-[11px] font-mono">✂ TALÓN PARA TALLER / LABORATORIO ÓPTICO</span>
            <div className="flex-1 border-t border-dashed border-slate-300" />
          </div>

          {/* TALÓN 2: TALLER Y LIBRO RECETARIO */}
          <div className="border border-slate-300 rounded-md p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3 mb-4">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  FICHA TÉCNICA DE TALLER — O.T. FOLIO #{order.numeroOT}
                </div>
                <div className="text-slate-600 mt-0.5">
                  Paciente: <strong>{order.cliente.nombre}</strong> ({order.cliente.edad} años ·{' '}
                  {order.cliente.sexo}) · Retira: <strong>{order.entrega.fechaRetiro}</strong>{' '}
                  {order.entrega.horaRetiro} hs
                </div>
              </div>
              <BarcodeSvg code={`OT-${order.numeroOT}`} height={34} />
            </div>

            {/* Tabla de Graduación y Centros */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-4">
              <div className="md:col-span-7">
                <table className="w-full border-collapse border border-slate-300 font-mono text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">Ojo</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-right">Esférico</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-right">Cilíndrico</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-right">Eje</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-right">Adición</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-right">Espesor Est.</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-bold">OD</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {formatDiopter(order.graduacion.od.esferico)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {formatDiopter(order.graduacion.od.cilindrico)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {order.graduacion.od.eje}°
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {order.graduacion.od.adicion
                          ? `+${order.graduacion.od.adicion.toFixed(2)}`
                          : '-'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        C:{order.grosorEstimado.odCentroMm} / B:{order.grosorEstimado.odBordeMm}mm
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-bold">OI</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {formatDiopter(order.graduacion.oi.esferico)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {formatDiopter(order.graduacion.oi.cilindrico)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {order.graduacion.oi.eje}°
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        {order.graduacion.oi.adicion
                          ? `+${order.graduacion.oi.adicion.toFixed(2)}`
                          : '-'}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                        C:{order.grosorEstimado.oiCentroMm} / B:{order.grosorEstimado.oiBordeMm}mm
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="md:col-span-5 border border-slate-300 rounded p-3 bg-slate-50 space-y-1.5">
                <div className="flex justify-between font-mono">
                  <span className="text-slate-500">Centrado Pupilar:</span>
                  <span className="font-bold">
                    DI: {order.graduacion.di} mm · AP: {order.graduacion.ap} mm
                  </span>
                </div>
                <div className="flex justify-between font-mono">
                  <span className="text-slate-500">Armazón:</span>
                  <span className="font-semibold">
                    {order.armazon.marca} ({order.armazon.material})
                  </span>
                </div>
                <div className="flex justify-between font-mono">
                  <span className="text-slate-500">Cód. Armazón:</span>
                  <span>{order.armazon.codigoBarras}</span>
                </div>
                <div className="flex justify-between font-mono">
                  <span className="text-slate-500">Medidas Box:</span>
                  <span>
                    A:{order.armazon.medidas.calibreA} · DBL:{order.armazon.medidas.puenteDBL} · B:
                    {order.armazon.medidas.alturaB} · ED:{order.armazon.medidas.diagonalED}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-slate-500">Cristal / Producto a Biselar: </span>
                <strong className="text-slate-900">
                  {order.productoCristal.nombre} (Índice n={order.productoCristal.indice.toFixed(2)}{' '}
                  · {order.productoCristal.material})
                </strong>
                <div className="text-slate-600 mt-0.5">
                  Tratamientos:{' '}
                  {order.productoCristal.tratamientosSeleccionados.length > 0
                    ? order.productoCristal.tratamientosSeleccionados.join(' · ')
                    : 'Sin tratamientos adicionales'}
                </div>
              </div>
              <BarcodeSvg code={order.armazon.codigoBarras || 'ARM-PROPIO'} height={28} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
