import React, { useCallback, useEffect, useState } from 'react';
import { Calculator, Calendar, Eye, Plus, User } from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
import { useOptical } from '../../context/OpticalContext';
import { ContactologyRecord, ContactReplacementType } from '../../types/optical';
import { formatDiopter } from '../../utils/optics';

const REPLACEMENT_TYPES: ContactReplacementType[] = [
  'Mensual',
  'Quincenal',
  'Diario',
  'Anual',
];

/**
 * Convierte potencia aérea en armazón (distancia al vértice d en mm) a potencia en plano corneal:
 * Fc = Fe / (1 - (d/1000) * Fe), redondeada a pasos clínicos de 0.25 D
 */
function convertVertexPower(spectaclePower: number, vertexMm: number): number {
  const dMeters = (Number(vertexMm) || 12) / 1000;
  const f = Number(spectaclePower) || 0;
  if (Math.abs(f) < 3.75) {
    return Math.round(f * 4) / 4;
  }
  const fc = f / (1 - dMeters * f);
  return Math.round(fc * 4) / 4;
}

export const ContactologyModule: React.FC = () => {
  const { clients, contactologyRecords, addOrUpdateContactology } = useOptical();
  const { setFooterActions } = useIronShell();

  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [clienteNombre, setClienteNombre] = useState<string>('');
  const [telefono, setTelefono] = useState<string>('');
  const [fecha, setFecha] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [queratometriaOD, setQueratometriaOD] = useState<string>('');
  const [queratometriaOI, setQueratometriaOI] = useState<string>('');
  const [curvaBase, setCurvaBase] = useState<number>(8.6);
  const [diametro, setDiametro] = useState<number>(14.2);

  // Calculadora de Distancia al Vértice
  const [recetaAereaOD, setRecetaAereaOD] = useState<number>(-5.5);
  const [recetaAereaOI, setRecetaAereaOI] = useState<number>(-6.0);
  const [distanciaVerticeMm, setDistanciaVerticeMm] = useState<number>(12);

  const [graduacionContactoOD, setGraduacionContactoOD] = useState<string>('');
  const [graduacionContactoOI, setGraduacionContactoOI] = useState<string>('');
  const [marcaLente, setMarcaLente] = useState<string>('');
  const [tipoReemplazo, setTipoReemplazo] = useState<ContactReplacementType>('Mensual');
  const [observacionesAdaptacion, setObservacionesAdaptacion] = useState<string>('');
  const [fechaProximoControl, setFechaProximoControl] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });

  const handleSelectClient = (id: string) => {
    setSelectedClientId(id);
    if (!id) {
      setClienteNombre('');
      setTelefono('');
      return;
    }
    const found = clients.find((c) => c.id === id);
    if (found) {
      setClienteNombre(found.nombre);
      setTelefono(found.telefono);
    }
  };

  const handleApplyVertexConversion = () => {
    const odComp = convertVertexPower(recetaAereaOD, distanciaVerticeMm);
    const oiComp = convertVertexPower(recetaAereaOI, distanciaVerticeMm);
    setGraduacionContactoOD(`${formatDiopter(odComp)} Esf.`);
    setGraduacionContactoOI(`${formatDiopter(oiComp)} Esf.`);
  };

  const handleFillClinicalSample = () => {
    const first = clients[0];
    if (first) {
      setSelectedClientId(first.id);
      setClienteNombre(first.nombre);
      setTelefono(first.telefono);
    } else {
      setClienteNombre('Lucía Fernández');
      setTelefono('11-4829-1102');
    }
    setQueratometriaOD('43.25 / 44.00 @ 180°');
    setQueratometriaOI('43.50 / 44.25 @ 175°');
    setCurvaBase(8.6);
    setDiametro(14.2);
    setGraduacionContactoOD('-5.25 Esf.');
    setGraduacionContactoOI('-5.50 Esf.');
    setMarcaLente('Biofinity CooperVision');
    setObservacionesAdaptacion(
      'Buen centrado corneal, movimiento post-parpadeo de 0.5 mm, comodidad óptima.'
    );
  };

  const saveContactologyRecord = useCallback(async () => {
    if (!clienteNombre.trim()) return;

    const record: ContactologyRecord = {
      id: `cnt-${Date.now()}`,
      clienteId: selectedClientId || `cli-${Date.now()}`,
      clienteNombre: clienteNombre.trim().toUpperCase(),
      telefono: telefono.trim(),
      fecha,
      queratometriaOD: queratometriaOD.trim() || '-',
      queratometriaOI: queratometriaOI.trim() || '-',
      curvaBase: Number(curvaBase) || 8.6,
      diametro: Number(diametro) || 14.2,
      graduacionContactoOD: graduacionContactoOD.trim() || '-',
      graduacionContactoOI: graduacionContactoOI.trim() || '-',
      marcaLente: marcaLente.trim() || 'Lente de Contacto Blando',
      tipoReemplazo,
      observacionesAdaptacion: observacionesAdaptacion.trim() || 'Sin observaciones adicionales.',
      fechaProximoControl,
    };

    await addOrUpdateContactology(record);
    setClienteNombre('');
    setTelefono('');
    setSelectedClientId('');
    setQueratometriaOD('');
    setQueratometriaOI('');
    setGraduacionContactoOD('');
    setGraduacionContactoOI('');
    setMarcaLente('');
    setObservacionesAdaptacion('');
  }, [
    clienteNombre,
    selectedClientId,
    telefono,
    fecha,
    queratometriaOD,
    queratometriaOI,
    curvaBase,
    diametro,
    graduacionContactoOD,
    graduacionContactoOI,
    marcaLente,
    tipoReemplazo,
    observacionesAdaptacion,
    fechaProximoControl,
    addOrUpdateContactology,
  ]);

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveContactologyRecord();
  };

  useEffect(() => {
    setFooterActions({
      f2Label: 'F2 - Limpiar',
      f2Active: true,
      f11Label: 'F11 - Guardar',
      statusHint: 'Ficha Clínica de Contactología · F11 guarda la adaptación',
      onF2Nuevo: () => {
        setClienteNombre('');
        setTelefono('');
        setSelectedClientId('');
      },
      onF11Guardar: saveContactologyRecord,
    });
  }, [setFooterActions, saveContactologyRecord]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-xl font-bold text-slate-900">
          Gabinete de Contactología — Fichas Clínicas y Adaptación
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Queratometría corneal, Curva Base (CB), Diámetro (DIA), calculadora de conversión por distancia al vértice y seguimiento de recambio
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulario de Ficha de Contactología */}
        <form
          onSubmit={handleSaveRecord}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">Nueva Ficha de Contactología</h3>
            </div>
            <button
              type="button"
              onClick={handleFillClinicalSample}
              className="px-2.5 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded"
            >
              Cargar ejemplo
            </button>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Vincular Paciente Existente (o escribir abajo)
            </label>
            <select
              value={selectedClientId}
              onChange={(e) => handleSelectClient(e.target.value)}
              className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white"
            >
              <option value="">-- Nuevo Paciente --</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} (DNI {c.dni})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nombre Paciente *</label>
              <input
                type="text"
                required
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                placeholder="Ej. Carolina Méndez"
                className="w-full border border-slate-300 rounded-md px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Teléfono</label>
              <input
                type="text"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="11-4920-3310"
                className="w-full font-mono border border-slate-300 rounded-md px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Queratometría OD (K1 / K2)
              </label>
              <input
                type="text"
                value={queratometriaOD}
                onChange={(e) => setQueratometriaOD(e.target.value)}
                placeholder="Ej. 43.25 / 44.00 @ 180°"
                className="w-full font-mono border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Queratometría OI (K1 / K2)
              </label>
              <input
                type="text"
                value={queratometriaOI}
                onChange={(e) => setQueratometriaOI(e.target.value)}
                placeholder="Ej. 43.50 / 44.25 @ 175°"
                className="w-full font-mono border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Curva Base (CB mm)
              </label>
              <input
                type="number"
                step="0.1"
                value={curvaBase}
                onChange={(e) => setCurvaBase(parseFloat(e.target.value) || 8.6)}
                className="w-full font-mono font-bold border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Diámetro (DIA mm)
              </label>
              <input
                type="number"
                step="0.1"
                value={diametro}
                onChange={(e) => setDiametro(parseFloat(e.target.value) || 14.2)}
                className="w-full font-mono font-bold border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
          </div>

          {/* Calculadora de Conversión por Distancia al Vértice */}
          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-teal-700" />
                Conversión por Distancia al Vértice
              </span>
              <button
                type="button"
                onClick={handleApplyVertexConversion}
                className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded text-[11px]"
              >
                Calcular y pasar a L.C.
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono">
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Esf. Aéreo OD</label>
                <input
                  type="number"
                  step="0.25"
                  value={recetaAereaOD}
                  onChange={(e) => setRecetaAereaOD(parseFloat(e.target.value) || 0)}
                  className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Esf. Aéreo OI</label>
                <input
                  type="number"
                  step="0.25"
                  value={recetaAereaOI}
                  onChange={(e) => setRecetaAereaOI(parseFloat(e.target.value) || 0)}
                  className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Vértice (mm)</label>
                <input
                  type="number"
                  min={8}
                  max={18}
                  value={distanciaVerticeMm}
                  onChange={(e) => setDistanciaVerticeMm(parseFloat(e.target.value) || 12)}
                  className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Graduación L.C. Ojo Derecho (OD)
              </label>
              <input
                type="text"
                value={graduacionContactoOD}
                onChange={(e) => setGraduacionContactoOD(e.target.value)}
                placeholder="Ej. -5.25 Esf."
                className="w-full font-mono border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Graduación L.C. Ojo Izquierdo (OI)
              </label>
              <input
                type="text"
                value={graduacionContactoOI}
                onChange={(e) => setGraduacionContactoOI(e.target.value)}
                placeholder="Ej. -5.50 Esf."
                className="w-full font-mono border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Marca / Laboratorio L.C.
              </label>
              <input
                type="text"
                value={marcaLente}
                onChange={(e) => setMarcaLente(e.target.value)}
                placeholder="Ej. Acuvue Oasys / Biofinity"
                className="w-full border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Régimen de Reemplazo
              </label>
              <select
                value={tipoReemplazo}
                onChange={(e) => setTipoReemplazo(e.target.value as ContactReplacementType)}
                className="w-full border border-slate-300 rounded-md px-2.5 py-2 bg-white"
              >
                {REPLACEMENT_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Pruebas de Adaptación y Observaciones Biomicroscópicas
            </label>
            <textarea
              rows={2}
              value={observacionesAdaptacion}
              onChange={(e) => setObservacionesAdaptacion(e.target.value)}
              placeholder="Centrado corneal, movimiento post-parpadeo, confort..."
              className="w-full border border-slate-300 rounded-md p-2.5"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fecha Adaptación</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full font-mono border border-slate-300 rounded-md px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-teal-800 mb-1">
                Próximo Control / Reposición
              </label>
              <input
                type="date"
                value={fechaProximoControl}
                onChange={(e) => setFechaProximoControl(e.target.value)}
                className="w-full font-mono border border-teal-300 bg-teal-50/40 rounded-md px-2.5 py-2"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            Guardar Ficha de Contactología
          </button>
        </form>

        {/* Historial de Fichas de Contactología */}
        <div className="lg:col-span-7 space-y-3">
          {contactologyRecords.map((rec) => (
            <div
              key={rec.id}
              className="bg-white border border-slate-200 rounded-lg p-5 text-xs space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-teal-700" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">{rec.clienteNombre}</div>
                    <div className="text-slate-500 font-mono">
                      Fecha Ficha: {rec.fecha} · Tel: {rec.telefono || '-'}
                    </div>
                  </div>
                </div>
                <div className="font-mono text-right">
                  <span className="text-teal-800 font-semibold block">
                    {rec.marcaLente} ({rec.tipoReemplazo})
                  </span>
                  <span className="text-slate-500 flex items-center justify-end gap-1 mt-0.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Próx. Reposición: {rec.fechaProximoControl}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono bg-slate-50 p-3 rounded border border-slate-200">
                <div>
                  <span className="text-slate-500 block text-[11px]">Queratometría (OD / OI)</span>
                  <span className="font-semibold text-slate-900 block">OD: {rec.queratometriaOD}</span>
                  <span className="font-semibold text-slate-900 block">OI: {rec.queratometriaOI}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Parámetros Lente</span>
                  <span className="font-bold text-teal-800 block">
                    Curva Base: {rec.curvaBase} mm
                  </span>
                  <span className="font-bold text-teal-800 block">
                    Diámetro: {rec.diametro} mm
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Potencia en Contacto</span>
                  <span className="font-semibold text-slate-900 block">
                    OD: {rec.graduacionContactoOD}
                  </span>
                  <span className="font-semibold text-slate-900 block">
                    OI: {rec.graduacionContactoOI}
                  </span>
                </div>
              </div>

              <div className="text-slate-700">
                <strong className="text-slate-900">Evaluación de Adaptación:</strong>{' '}
                {rec.observacionesAdaptacion}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
