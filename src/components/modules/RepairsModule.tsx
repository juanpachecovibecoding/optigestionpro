import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle, Wrench } from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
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
  'Contado',
  'Efectivo',
  'Transferencia',
  'Tarjeta Débito',
  'Tarjeta Crédito',
  'QR / MercadoPago',
];

export const RepairsModule: React.FC = () => {
  const { repairs, addOrUpdateRepair } = useOptical();
  const { setFooterActions } = useIronShell();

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

  const clientInputRef = useRef<HTMLInputElement>(null);

  const saldo = Math.max(0, (Number(precio) || 0) - (Number(sena) || 0));

  const handleReset = useCallback(() => {
    setClienteNombre('');
    setTelefono('');
    setDetalles('');
    setObservaciones('');
    clientInputRef.current?.focus();
  }, []);

  const handleSaveRepair = useCallback(async () => {
    if (!clienteNombre.trim()) {
      clientInputRef.current?.focus();
      return;
    }

    const newRepair: RepairOrder = {
      id: `rep-${Date.now()}`,
      fecha,
      clienteNombre: clienteNombre.trim().toUpperCase(),
      telefono: telefono.trim() || 'Sin teléfono',
      tipo,
      condicionIngreso: condicionIngreso.trim(),
      detalles: detalles.trim() || `011 - COMPOSTURAS: ${tipo}`,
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
    handleReset();
  }, [
    clienteNombre,
    fecha,
    telefono,
    tipo,
    condicionIngreso,
    detalles,
    observaciones,
    precio,
    sena,
    formaPago,
    saldo,
    addOrUpdateRepair,
    handleReset,
  ]);

  useEffect(() => {
    setFooterActions({
      f2Label: 'F2 - Nueva Comp.',
      f2Active: true,
      f11Label: 'F11 - Guardar',
      statusHint: 'Rubro 011 - COMPOSTURAS · F11 guarda la reparación en taller',
      onF2Nuevo: handleReset,
      onF11Guardar: handleSaveRepair,
      onF12Cancelar: handleReset,
    });
  }, [setFooterActions, handleReset, handleSaveRepair]);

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
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-2 min-h-0">
      {/* Formulario estilo GroupBox IRON */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSaveRepair();
        }}
        className="lg:col-span-5 iron-groupbox p-3 flex flex-col justify-between gap-2.5 text-xs overflow-y-auto"
      >
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-400 font-bold text-[#003366] text-sm">
            <Wrench className="w-4 h-4" />
            <span>011 - COMPOSTURAS: Ingreso de Arreglo</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-bold mb-1">Tipo de Compostura *</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as RepairType)}
                className="w-full iron-input font-semibold"
              >
                {REPAIR_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Fecha Recepción *</label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full iron-input font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-bold mb-1">Razón Social / Cliente *</label>
              <input
                ref={clientInputRef}
                type="text"
                required
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                placeholder="APELLIDO Y NOMBRE"
                className="w-full iron-input uppercase font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Teléfono *</label>
              <input
                type="text"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="342-..."
                className="w-full iron-input font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">
              Condición de Ingreso (Estado del anteojo y riesgo aceptado) *
            </label>
            <textarea
              rows={2}
              required
              value={condicionIngreso}
              onChange={(e) => setCondicionIngreso(e.target.value)}
              className="w-full bg-white border border-[#6b7888] rounded-xs p-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-bold mb-1">Detalles Técnicos</label>
              <input
                type="text"
                value={detalles}
                onChange={(e) => setDetalles(e.target.value)}
                placeholder="Soldadura puente, tornillo..."
                className="w-full iron-input"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Observaciones</label>
              <input
                type="text"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Retira viernes 18hs"
                className="w-full iron-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-400">
            <div>
              <label className="block font-bold mb-1">Precio ($)</label>
              <input
                type="number"
                min={0}
                value={precio}
                onChange={(e) => setPrecio(Number(e.target.value))}
                className="w-full iron-input font-mono font-bold text-right"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Seña ($)</label>
              <input
                type="number"
                min={0}
                value={sena}
                onChange={(e) => setSena(Number(e.target.value))}
                className="w-full iron-input font-mono text-right"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Forma Pago</label>
              <select
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value as PaymentMethod)}
                className="w-full iron-input"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <div className="iron-sunken-box px-3 py-1.5 flex items-center justify-between font-mono">
            <span className="font-bold text-slate-700">SALDO PENDIENTE:</span>
            <span className="text-base font-extrabold text-[#003366]">
              {formatCurrency(saldo)}
            </span>
          </div>
          <button type="submit" className="w-full py-2 iron-btn-primary text-xs">
            Guardar Compostura (F11)
          </button>
        </div>
      </form>

      {/* Grilla Verde Derecha con las Composturas Activas */}
      <div className="lg:col-span-7 iron-grid-surface overflow-y-auto min-h-0 flex flex-col">
        <div className="bg-[#cfd5de] border-b border-slate-500 px-3 py-1.5 font-bold text-xs text-slate-900 shrink-0">
          Composturas Registradas en Taller ({repairs.length})
        </div>
        <div className="divide-y divide-[#c3dac3] flex-1 overflow-y-auto">
          {repairs.map((rep) => (
            <div
              key={rep.id}
              className="p-3 hover:bg-[#dcf2dc] text-xs space-y-1.5 transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-sm text-slate-900">
                    {rep.clienteNombre}
                  </span>
                  <span className="ml-2 px-2 py-0.5 bg-[#003366] text-white rounded-xs font-semibold text-[11px]">
                    {rep.tipo}
                  </span>
                  <div className="font-mono text-slate-600 mt-0.5">
                    Fecha: {rep.fecha} · Tel: {rep.telefono}
                  </div>
                </div>

                <select
                  value={rep.estado}
                  onChange={(e) =>
                    addOrUpdateRepair({ ...rep, estado: e.target.value as RepairStatus })
                  }
                  className="iron-input text-xs font-bold w-36"
                >
                  {REPAIR_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white/80 border border-[#b5cfb5] rounded-xs p-2 text-slate-800 space-y-0.5">
                <div>
                  <strong>Condición ingreso:</strong> {rep.condicionIngreso}
                </div>
                <div>
                  <strong>Detalle:</strong> {rep.detalles}
                  {rep.observaciones ? ` · Obs: ${rep.observaciones}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 font-mono pt-0.5">
                <span>
                  Total: <strong>{formatCurrency(rep.precio)}</strong> · Seña:{' '}
                  {formatCurrency(rep.facturacion.sena)} ({rep.facturacion.formaPago})
                </span>
                {rep.facturacion.saldo > 0 ? (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-amber-800">
                      Saldo: {formatCurrency(rep.facturacion.saldo)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMarkPaidAndDelivered(rep)}
                      className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white font-sans font-bold rounded-xs"
                    >
                      Saldar y Entregar
                    </button>
                  </div>
                ) : (
                  <span className="text-emerald-800 font-bold inline-flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Pagado ({rep.estado})
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
