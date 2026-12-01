import React, { useState } from 'react';
import { CheckCircle, Plus, Wrench } from 'lucide-react';
import { useOptical } from '../../context/OpticalContext';
import {
  PaymentMethod,
  RepairOrder,
  RepairStatus,
  RepairType,
} from '../../types/optical';
import { formatCurrency } from '../../utils/optics';

const REPAIR_TYPES: RepairType[] = [
  'Soldadura',
  'Cambio de Patilla',
  'Tornillo / Tuerca',
  'Plaquetas',
  'Cambio de Tanza',
  'Ajuste / Calibrado',
  'Otro',
];

const REPAIR_STATUSES: RepairStatus[] = [
  'Recibido',
  'En Reparación',
  'Listo',
  'Entregado',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Transferencia',
  'Tarjeta Débito',
  'Tarjeta Crédito',
  'QR / MercadoPago',
];

export const RepairsModule: React.FC = () => {
  const { repairs, addOrUpdateRepair } = useOptical();

  const [fecha, setFecha] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [clienteNombre, setClienteNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [tipo, setTipo] = useState<RepairType>('Soldadura');
  const [condicionIngreso, setCondicionIngreso] = useState(
    'Armazón usado ingresado por el cliente. Se informa y acepta riesgo propio de manipulación/temperatura.'
  );
  const [detalles, setDetalles] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [precio, setPrecio] = useState<number>(18000);
  const [sena, setSena] = useState<number>(8000);
  const [formaPago, setFormaPago] = useState<PaymentMethod>('Efectivo');

  const saldo = Math.max(0, (Number(precio) || 0) - (Number(sena) || 0));

  const handleCreateRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteNombre.trim()) return;

    const newRepair: RepairOrder = {
      id: `rep-${Date.now()}`,
      fecha,
      clienteNombre: clienteNombre.trim(),
      telefono: telefono.trim() || 'Sin teléfono',
      tipo,
      condicionIngreso: condicionIngreso.trim(),
      detalles: detalles.trim() || tipo,
      observaciones: observaciones.trim(),
      precio: Number(precio) || 0,
      facturacion: {
        sena: Number(sena) || 0,
        formaPago,
        saldo,
        pagado: saldo === 0,
      },
      estado: 'Recibido',
    };

    await addOrUpdateRepair(newRepair);
    setClienteNombre('');
    setTelefono('');
    setDetalles('');
    setObservaciones('');
  };

  const handleMarkPaidAndDelivered = async (rep: RepairOrder) => {
    await addOrUpdateRepair({
      ...rep,
      facturacion: {
        ...rep.facturacion,
        sena: rep.precio,
        saldo: 0,
        pagado: true,
      },
      estado: 'Entregado',
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-xl font-bold text-slate-900">
          Taller de Composturas y Reparaciones Ópticas
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Registro de condición de ingreso (aceptación de riesgo), detalles técnicos, precio, seña y seguimiento de estado
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulario de Ingreso de Compostura */}
        <form
          onSubmit={handleCreateRepair}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Wrench className="w-4 h-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">Nueva Orden de Compostura</h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tipo de Compostura *</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as RepairType)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-2 bg-white"
              >
                {REPAIR_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fecha de Recepción *</label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full font-mono border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nombre del Cliente *</label>
              <input
                type="text"
                required
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                placeholder="Ej. Jorge Luis Santillán"
                className="w-full border border-slate-300 rounded-md px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Teléfono / WhatsApp *</label>
              <input
                type="text"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="11-5019-2837"
                className="w-full font-mono border border-slate-300 rounded-md px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Condición de Ingreso (Estado del anteojo y aceptación de riesgo) *
            </label>
            <textarea
              rows={2}
              required
              value={condicionIngreso}
              onChange={(e) => setCondicionIngreso(e.target.value)}
              className="w-full border border-slate-300 rounded-md p-2.5"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Detalles Técnicos</label>
              <input
                type="text"
                value={detalles}
                onChange={(e) => setDetalles(e.target.value)}
                placeholder="Ej. Soldadura puente + plaquetas"
                className="w-full border border-slate-300 rounded-md px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Observaciones</label>
              <input
                type="text"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Ej. Retira viernes 18hs"
                className="w-full border border-slate-300 rounded-md px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Precio ($)</label>
              <input
                type="number"
                min={0}
                value={precio}
                onChange={(e) => setPrecio(Number(e.target.value))}
                className="w-full font-mono font-bold border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Seña ($)</label>
              <input
                type="number"
                min={0}
                max={precio}
                value={sena}
                onChange={(e) => setSena(Number(e.target.value))}
                className="w-full font-mono border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Forma Pago</label>
              <select
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value as PaymentMethod)}
                className="w-full border border-slate-300 rounded-md px-2 py-2 bg-white"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-2.5 rounded-md font-mono">
            <span>SALDO A COBRAR AL RETIRAR:</span>
            <span className="text-base font-bold text-teal-400">{formatCurrency(saldo)}</span>
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            Registrar Compostura
          </button>
        </form>

        {/* Listado de Seguimiento de Composturas */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Composturas en Taller ({repairs.length})
            </h3>
          </div>

          <div className="divide-y divide-slate-200">
            {repairs.map((rep) => (
              <div key={rep.id} className="p-4 hover:bg-slate-50 transition-colors text-xs space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {rep.tipo} — {rep.clienteNombre}
                    </div>
                    <div className="font-mono text-slate-500">
                      Fecha: {rep.fecha} · Tel: {rep.telefono}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={rep.estado}
                      onChange={(e) =>
                        addOrUpdateRepair({ ...rep, estado: e.target.value as RepairStatus })
                      }
                      className="border border-slate-300 rounded px-2.5 py-1 font-medium bg-white"
                    >
                      {REPAIR_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1 text-slate-700">
                  <div>
                    <strong className="text-slate-900">Condición de ingreso:</strong>{' '}
                    {rep.condicionIngreso}
                  </div>
                  <div>
                    <strong className="text-slate-900">Detalles:</strong> {rep.detalles}
                    {rep.observaciones ? ` · Obs: ${rep.observaciones}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 font-mono">
                  <div className="text-slate-600">
                    Precio: <strong className="text-slate-900">{formatCurrency(rep.precio)}</strong>{' '}
                    · Seña ({rep.facturacion.formaPago}): {formatCurrency(rep.facturacion.sena)}
                  </div>
                  <div className="flex items-center gap-3">
                    {rep.facturacion.saldo > 0 ? (
                      <>
                        <span className="font-bold text-amber-700">
                          Saldo: {formatCurrency(rep.facturacion.saldo)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleMarkPaidAndDelivered(rep)}
                          className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white font-sans font-semibold rounded"
                        >
                          Saldar y Entregar
                        </button>
                      </>
                    ) : (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5" />
                        Pagado ({rep.estado})
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
