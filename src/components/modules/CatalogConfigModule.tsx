import React, { useEffect, useState } from 'react';
import { Building2, Check, Layers, Plus, Trash2 } from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
import { useOptical } from '../../context/OpticalContext';
import {
  Insurance,
  LensCatalogItem,
  LensMaterial,
  LensTreatment,
  LensType,
  RefractiveIndex,
} from '../../types/optical';
import { formatCurrency, formatDiopter } from '../../utils/optics';

const LENS_TYPES: LensType[] = [
  'Monofocal',
  'Bifocal',
  'Multifocal',
  'Ocupacional',
  'Lente de Contacto',
];

const LENS_MATERIALS: LensMaterial[] = [
  'Orgánico CR-39',
  'Policarbonato',
  'Mineral',
  'Futurex',
  'Alto Índice',
  'Hidrogel Silicona',
];

const INDICES: RefractiveIndex[] = [1.49, 1.56, 1.59, 1.60, 1.67, 1.74];

const ALL_TREATMENTS: LensTreatment[] = [
  'Antirreflex',
  'Filtro Azul (Blue Cut)',
  'Fotocromático',
  'Hidrofóbico',
  'Polarizado',
];

export const CatalogConfigModule: React.FC = () => {
  const {
    insurances,
    lenses,
    addOrUpdateInsurance,
    deleteInsurance,
    addOrUpdateLens,
    deleteLens,
  } = useOptical();

  const { setFooterActions } = useIronShell();
  const [activeTab, setActiveTab] = useState<'lenses' | 'insurances'>('lenses');

  useEffect(() => {
    setFooterActions({
      f2Label: 'F2 - Catálogos',
      f2Active: false,
      statusHint: 'Configuración de Obras Sociales (IAPOS, SANCOR, UTEDYC, PAMI) y Rangos Dióptricos',
    });
  }, [setFooterActions]);

  // Formulario Nuevo Cristal
  const [lensNombre, setLensNombre] = useState('');
  const [lensTipo, setLensTipo] = useState<LensType>('Monofocal');
  const [lensMaterial, setLensMaterial] = useState<LensMaterial>('Alto Índice');
  const [lensIndice, setLensIndice] = useState<RefractiveIndex>(1.60);
  const [esfMin, setEsfMin] = useState<number>(-10.0);
  const [esfMax, setEsfMax] = useState<number>(6.0);
  const [cilMax, setCilMax] = useState<number>(-4.0);
  const [compatTreatments, setCompatTreatments] = useState<LensTreatment[]>([
    'Antirreflex',
    'Filtro Azul (Blue Cut)',
    'Hidrofóbico',
  ]);
  const [precioBase, setPrecioBase] = useState<number>(125000);

  // Formulario Nueva Obra Social / Plan
  const [selectedOsId, setSelectedOsId] = useState<string>(insurances[0]?.id || 'NEW');
  const [osNombre, setOsNombre] = useState('');
  const [planNombre, setPlanNombre] = useState('');
  const [descCristales, setDescCristales] = useState<number>(50);
  const [descArmazon, setDescArmazon] = useState<number>(30);
  const [montoFijo, setMontoFijo] = useState<number>(25000);

  const toggleCompatTreatment = (t: LensTreatment) => {
    setCompatTreatments((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
  };

  const handleSaveLens = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lensNombre.trim()) return;
    const newLens: LensCatalogItem = {
      id: `lens-${Date.now()}`,
      nombre: lensNombre.trim(),
      tipo: lensTipo,
      material: lensMaterial,
      indice: lensIndice,
      rangoEsfericoMin: Number(esfMin),
      rangoEsfericoMax: Number(esfMax),
      rangoCilindricoMax: -Math.abs(Number(cilMax)),
      tratamientosCompatibles: compatTreatments,
      precioBase: Number(precioBase) || 0,
    };
    await addOrUpdateLens(newLens);
    setLensNombre('');
  };

  const handleSaveInsurancePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planNombre.trim()) return;

    const newPlan = {
      id: `plan-${Date.now()}`,
      nombrePlan: planNombre.trim(),
      porcentajeDescuentoCristales: Number(descCristales) || 0,
      porcentajeDescuentoArmazon: Number(descArmazon) || 0,
      montoFijoCobertura: Number(montoFijo) || 0,
    };

    if (selectedOsId === 'NEW') {
      if (!osNombre.trim()) return;
      const newIns: Insurance = {
        id: `os-${Date.now()}`,
        nombre: osNombre.trim(),
        planes: [newPlan],
      };
      await addOrUpdateInsurance(newIns);
      setSelectedOsId(newIns.id);
      setOsNombre('');
    } else {
      const target = insurances.find((i) => i.id === selectedOsId);
      if (!target) return;
      const updated: Insurance = {
        ...target,
        planes: [...target.planes, newPlan],
      };
      await addOrUpdateInsurance(updated);
    }
    setPlanNombre('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            ABM de Obras Sociales y Catálogo Técnico de Cristales
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configuración de rangos dióptricos (Esférico/Cilíndrico), índices de refracción y convenios de cobertura
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('lenses')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'lenses'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Catálogo de Cristales y Rangos ({lenses.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('insurances')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'insurances'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Obras Sociales y Planes ({insurances.length})
          </button>
        </div>
      </div>

      {activeTab === 'lenses' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Formulario Alta Cristal */}
          <form
            onSubmit={handleSaveLens}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 pb-2.5 border-b border-slate-200">
              + Nuevo Cristal / Lente con Rango Óptico
            </h3>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nombre Comercial del Producto *
              </label>
              <input
                type="text"
                required
                value={lensNombre}
                onChange={(e) => setLensNombre(e.target.value)}
                placeholder="Ej. Monofocal Digital 1.60 Crizal"
                className="w-full border border-slate-300 rounded px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipo</label>
                <select
                  value={lensTipo}
                  onChange={(e) => setLensTipo(e.target.value as LensType)}
                  className="w-full border border-slate-300 rounded px-2 py-2 bg-white"
                >
                  {LENS_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Material</label>
                <select
                  value={lensMaterial}
                  onChange={(e) => setLensMaterial(e.target.value as LensMaterial)}
                  className="w-full border border-slate-300 rounded px-2 py-2 bg-white"
                >
                  {LENS_MATERIALS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Índice (n)</label>
                <select
                  value={lensIndice}
                  onChange={(e) =>
                    setLensIndice(parseFloat(e.target.value) as RefractiveIndex)
                  }
                  className="w-full font-mono border border-slate-300 rounded px-2 py-2 bg-white"
                >
                  {INDICES.map((idx) => (
                    <option key={idx} value={idx}>
                      {idx.toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono">
              <div>
                <label className="block font-sans font-semibold text-slate-700 mb-1">
                  Esf. Mín (D)
                </label>
                <input
                  type="number"
                  step="0.25"
                  value={esfMin}
                  onChange={(e) => setEsfMin(parseFloat(e.target.value))}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-sans font-semibold text-slate-700 mb-1">
                  Esf. Máx (+D)
                </label>
                <input
                  type="number"
                  step="0.25"
                  value={esfMax}
                  onChange={(e) => setEsfMax(parseFloat(e.target.value))}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-sans font-semibold text-slate-700 mb-1">
                  Cil. Máx (-D)
                </label>
                <input
                  type="number"
                  step="0.25"
                  value={cilMax}
                  onChange={(e) => setCilMax(parseFloat(e.target.value))}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Tratamientos Compatibles Habilitados
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_TREATMENTS.map((tr) => {
                  const active = compatTreatments.includes(tr);
                  return (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => toggleCompatTreatment(tr)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium flex items-center gap-1 ${
                        active
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      {tr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Precio Base del Par ($)
              </label>
              <input
                type="number"
                value={precioBase}
                onChange={(e) => setPrecioBase(Number(e.target.value))}
                className="w-full font-mono font-bold border border-slate-300 rounded px-3 py-2"
              />
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md"
            >
              <Plus className="w-4 h-4" />
              Guardar Cristal en Catálogo
            </button>
          </form>

          {/* Tabla de Cristales */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4">Producto &amp; Material</th>
                  <th className="py-3 px-4">Índice</th>
                  <th className="py-3 px-4">Rango Esférico</th>
                  <th className="py-3 px-4">Tope Cil.</th>
                  <th className="py-3 px-4">Tratamientos Compatibles</th>
                  <th className="py-3 px-4 text-right">Precio Par</th>
                  <th className="py-3 px-4 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {lenses.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{l.nombre}</div>
                      <div className="text-slate-500 text-[11px]">
                        {l.tipo} · {l.material}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-teal-800">
                      n={l.indice.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {formatDiopter(l.rangoEsfericoMin)} a {formatDiopter(l.rangoEsfericoMax)}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      ±{Math.abs(l.rangoCilindricoMax).toFixed(2)} D
                    </td>
                    <td className="py-3 px-4 text-slate-600 text-[11px]">
                      {l.tratamientosCompatibles.join(' · ')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(l.precioBase)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => deleteLens(l.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* PESTAÑA 2: OBRAS SOCIALES Y PLANES */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveInsurancePlan}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 pb-2.5 border-b border-slate-200">
              Configurar Obra Social / Nuevo Plan
            </h3>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Obra Social Destino
              </label>
              <select
                value={selectedOsId}
                onChange={(e) => setSelectedOsId(e.target.value)}
                className="w-full border border-slate-300 rounded px-3 py-2 bg-white"
              >
                <option value="NEW">+ Crear Nueva Obra Social</option>
                {insurances.map((ins) => (
                  <option key={ins.id} value={ins.id}>
                    Agregar plan a: {ins.nombre}
                  </option>
                ))}
              </select>
            </div>

            {selectedOsId === 'NEW' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nombre de la Obra Social / Prepaga *
                </label>
                <input
                  type="text"
                  required
                  value={osNombre}
                  onChange={(e) => setOsNombre(e.target.value)}
                  placeholder="Ej. Sancor Salud"
                  className="w-full border border-slate-300 rounded px-3 py-2"
                />
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nombre del Plan *
              </label>
              <input
                type="text"
                required
                value={planNombre}
                onChange={(e) => setPlanNombre(e.target.value)}
                placeholder="Ej. Plan 3000 / Platino"
                className="w-full border border-slate-300 rounded px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">% Desc. Crist.</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={descCristales}
                  onChange={(e) => setDescCristales(Number(e.target.value))}
                  className="w-full font-mono border border-slate-300 rounded px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">% Desc. Arm.</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={descArmazon}
                  onChange={(e) => setDescArmazon(Number(e.target.value))}
                  className="w-full font-mono border border-slate-300 rounded px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bono Fijo ($)</label>
                <input
                  type="number"
                  min={0}
                  value={montoFijo}
                  onChange={(e) => setMontoFijo(Number(e.target.value))}
                  className="w-full font-mono border border-slate-300 rounded px-2.5 py-2"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md"
            >
              Guardar Plan de Obra Social
            </button>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {insurances.map((ins) => (
              <div
                key={ins.id}
                className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h4 className="font-bold text-sm text-slate-900">{ins.nombre}</h4>
                  <button
                    type="button"
                    onClick={() => deleteInsurance(ins.id)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  {ins.planes.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded bg-slate-50 border border-slate-200 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{p.nombrePlan}</div>
                        <div className="text-[11px] font-mono text-slate-600">
                          Cristales: {p.porcentajeDescuentoCristales}% · Armazón:{' '}
                          {p.porcentajeDescuentoArmazon}%
                        </div>
                      </div>
                      {p.montoFijoCobertura > 0 && (
                        <div className="font-mono font-bold text-teal-800">
                          +{formatCurrency(p.montoFijoCobertura)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
