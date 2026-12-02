import React, { useEffect, useState } from 'react';
import { Building2, Check, Layers, Plus, Trash2, UserCheck } from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
import { useOptical } from '../../context/OpticalContext';
import {
  BifocalDesign,
  Insurance,
  LensCarvingType,
  LensCatalogItem,
  LensMaterial,
  LensTreatment,
  LensType,
  RefractiveIndex,
  Seller,
} from '../../types/optical';
import { formatCurrency, formatDiopter } from '../../utils/optics';

const LENS_TYPES: LensType[] = [
  'Monofocal Lejos',
  'Monofocal Cerca',
  'Monofocal',
  'Bifocal',
  'Multifocal',
  'Ocupacional',
  'Lente de Contacto',
];

const LENS_MATERIALS: LensMaterial[] = [
  'Orgánico',
  'Policarbonato',
  'Trivex',
  'MR8',
  'Mineral',
  'Hidrogel Silicona',
];

const INDICES: RefractiveIndex[] = [1.49, 1.53, 1.56, 1.59, 1.60, 1.67, 1.74];

const ALL_TREATMENTS: LensTreatment[] = [
  'Antirreflex',
  'Filtro Blue Cut',
  'Fotocromático',
  'Fotocromático c/ Antirreflex',
  'Fotocromático Polarizado',
  'Fotocromático Polarizado c/ Antirreflex',
  'Hidrofóbico',
];

export const CatalogConfigModule: React.FC = () => {
  const {
    sellers,
    insurances,
    lenses,
    addOrUpdateSeller,
    deleteSeller,
    addOrUpdateInsurance,
    deleteInsurance,
    addOrUpdateLens,
    deleteLens,
  } = useOptical();

  const { setFooterActions } = useIronShell();
  const [activeTab, setActiveTab] = useState<'lenses' | 'insurances' | 'sellers'>('lenses');

  useEffect(() => {
    setFooterActions({
      f2Label: 'F2 - Catálogos',
      f2Active: false,
      statusHint: 'Configuración de Cristales, Obras Sociales y Vendedores (Nro + Nombre)',
    });
  }, [setFooterActions]);

  // Formulario Nuevo Cristal
  const [marcaComercial, setMarcaComercial] = useState('');
  const [lensNombre, setLensNombre] = useState('');
  const [lensTipo, setLensTipo] = useState<LensType>('Monofocal');
  const [disenoBifocal, setDisenoBifocal] = useState<BifocalDesign>('Flat-Top');
  const [tallado, setTallado] = useState<LensCarvingType>('Digital');
  const [lensMaterial, setLensMaterial] = useState<LensMaterial>('MR8');
  const [lensIndice, setLensIndice] = useState<RefractiveIndex>(1.60);
  const [esfMin, setEsfMin] = useState<number>(-10.0);
  const [esfMax, setEsfMax] = useState<number>(6.0);
  const [cilMax, setCilMax] = useState<number>(-4.0);
  const [compatTreatments, setCompatTreatments] = useState<LensTreatment[]>([
    'Antirreflex',
    'Filtro Blue Cut',
  ]);
  const [includedTreatments, setIncludedTreatments] = useState<LensTreatment[]>([
    'Antirreflex',
  ]);
  const [precioBase, setPrecioBase] = useState<number>(125000);

  // Formulario Obra Social / Plan
  const [selectedOsId, setSelectedOsId] = useState<string>(insurances[0]?.id || 'NEW');
  const [osNombre, setOsNombre] = useState('');
  const [planNombre, setPlanNombre] = useState('');
  const [descCristales, setDescCristales] = useState<number>(50);
  const [descArmazon, setDescArmazon] = useState<number>(30);
  const [montoFijo, setMontoFijo] = useState<number>(25000);

  // Formulario Vendedor
  const [sellerNumero, setSellerNumero] = useState<string>(() =>
    String(sellers.length + 1).padStart(2, '0')
  );
  const [sellerNombre, setSellerNombre] = useState<string>('');

  const toggleCompatTreatment = (t: LensTreatment) => {
    setCompatTreatments((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
  };

  const toggleIncludedTreatment = (t: LensTreatment) => {
    setIncludedTreatments((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
    if (!compatTreatments.includes(t)) {
      setCompatTreatments((prev) => [...prev, t]);
    }
  };

  const handleSaveLens = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lensNombre.trim()) return;
    const newLens: LensCatalogItem = {
      id: `lens-${Date.now()}`,
      codigoRubro: lensTipo === 'Lente de Contacto' ? '003' : '002',
      marcaComercial: marcaComercial.trim() || 'Estándar',
      nombre: lensNombre.trim(),
      tipo: lensTipo,
      disenoBifocal: lensTipo === 'Bifocal' ? disenoBifocal : undefined,
      tallado,
      material: lensMaterial,
      indice: lensIndice,
      rangoEsfericoMin: Number(esfMin),
      rangoEsfericoMax: Number(esfMax),
      rangoCilindricoMax: -Math.abs(Number(cilMax)),
      tratamientosCompatibles: compatTreatments,
      tratamientosIncluidos: includedTreatments,
      precioBase: Number(precioBase) || 0,
    };
    await addOrUpdateLens(newLens);
    setLensNombre('');
    setMarcaComercial('');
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
        nombre: osNombre.trim().toUpperCase(),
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

  const handleSaveSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellerNombre.trim() || !sellerNumero.trim()) return;
    const s: Seller = {
      id: `sel-${Date.now()}`,
      numero: sellerNumero.trim().padStart(2, '0'),
      nombre: sellerNombre.trim(),
      activo: true,
    };
    await addOrUpdateSeller(s);
    setSellerNombre('');
    setSellerNumero(String(sellers.length + 2).padStart(2, '0'));
  };

  return (
    <div className="space-y-4">
      <div className="iron-groupbox p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#003366]">
            Datos Maestros: Cristales por Marca, Obras Sociales y Vendedores
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Configuración de materiales (Orgánico, Policarbonato, Trivex, MR8, Mineral), tallado,
            planes y legajos de vendedores
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('lenses')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xs border ${
              activeTab === 'lenses' ? 'iron-btn-primary' : 'iron-btn-classic'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Cristales por Marca ({lenses.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('insurances')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xs border ${
              activeTab === 'insurances' ? 'iron-btn-primary' : 'iron-btn-classic'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Obras Sociales ({insurances.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sellers')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xs border ${
              activeTab === 'sellers' ? 'iron-btn-primary' : 'iron-btn-classic'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Vendedores ({sellers.length})
          </button>
        </div>
      </div>

      {activeTab === 'lenses' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleSaveLens}
            className="lg:col-span-4 iron-groupbox p-4 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-[#003366] pb-2 border-b border-slate-400">
              + Nuevo Cristal Comercial (Con Tratamientos Asociados)
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold mb-1">Marca Comercial *</label>
                <input
                  type="text"
                  required
                  value={marcaComercial}
                  onChange={(e) => setMarcaComercial(e.target.value)}
                  placeholder="Ej. Essilor / Zeiss / Novar"
                  className="w-full iron-input"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Tallado</label>
                <select
                  value={tallado}
                  onChange={(e) => setTallado(e.target.value as LensCarvingType)}
                  className="w-full iron-input font-semibold"
                >
                  <option value="Digital">Digital</option>
                  <option value="Convencional">Convencional</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1">Nombre del Producto *</label>
              <input
                type="text"
                required
                value={lensNombre}
                onChange={(e) => setLensNombre(e.target.value)}
                placeholder="Ej. Zeiss MR8 1.60 Duravision Blue Cut"
                className="w-full iron-input"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold mb-1">Tipo</label>
                <select
                  value={lensTipo}
                  onChange={(e) => setLensTipo(e.target.value as LensType)}
                  className="w-full iron-input"
                >
                  {LENS_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Material</label>
                <select
                  value={lensMaterial}
                  onChange={(e) => setLensMaterial(e.target.value as LensMaterial)}
                  className="w-full iron-input"
                >
                  {LENS_MATERIALS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Índice (n)</label>
                <select
                  value={lensIndice}
                  onChange={(e) => setLensIndice(parseFloat(e.target.value) as RefractiveIndex)}
                  className="w-full iron-input font-mono"
                >
                  {INDICES.map((idx) => (
                    <option key={idx} value={idx}>
                      {idx.toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {lensTipo === 'Bifocal' && (
              <div>
                <label className="block font-bold mb-1">Diseño de Película Bifocal</label>
                <select
                  value={disenoBifocal}
                  onChange={(e) => setDisenoBifocal(e.target.value as BifocalDesign)}
                  className="w-full iron-input"
                >
                  <option value="Flat-Top">Flat-Top</option>
                  <option value="Krip-Tok">Krip-Tok</option>
                  <option value="Invisible / Digital">Invisible / Digital</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 font-mono">
              <div>
                <label className="block font-sans font-bold mb-1">Esf. Mín</label>
                <input
                  type="number"
                  step="0.25"
                  value={esfMin}
                  onChange={(e) => setEsfMin(parseFloat(e.target.value))}
                  className="w-full iron-input"
                />
              </div>
              <div>
                <label className="block font-sans font-bold mb-1">Esf. Máx</label>
                <input
                  type="number"
                  step="0.25"
                  value={esfMax}
                  onChange={(e) => setEsfMax(parseFloat(e.target.value))}
                  className="w-full iron-input"
                />
              </div>
              <div>
                <label className="block font-sans font-bold mb-1">Cil. Máx</label>
                <input
                  type="number"
                  step="0.25"
                  value={cilMax}
                  onChange={(e) => setCilMax(parseFloat(e.target.value))}
                  className="w-full iron-input"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1">
                Tratamientos que ya trae incluidos al elegirlo:
              </label>
              <div className="flex flex-wrap gap-1">
                {ALL_TREATMENTS.map((tr) => {
                  const active = includedTreatments.includes(tr);
                  return (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => toggleIncludedTreatment(tr)}
                      className={`px-2 py-0.5 rounded-xs border text-[11px] font-semibold flex items-center gap-1 ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-900'
                          : 'bg-white text-slate-700 border-slate-400'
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
              <label className="block font-bold mb-1">
                Todos los Tratamientos Compatibles:
              </label>
              <div className="flex flex-wrap gap-1">
                {ALL_TREATMENTS.map((tr) => {
                  const active = compatTreatments.includes(tr);
                  return (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => toggleCompatTreatment(tr)}
                      className={`px-2 py-0.5 rounded-xs border text-[11px] font-semibold flex items-center gap-1 ${
                        active
                          ? 'bg-[#003366] text-white border-[#002244]'
                          : 'bg-white text-slate-700 border-slate-400'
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
              <label className="block font-bold mb-1">Precio Base del Par ($)</label>
              <input
                type="number"
                value={precioBase}
                onChange={(e) => setPrecioBase(Number(e.target.value))}
                className="w-full iron-input font-mono font-bold"
              />
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 py-2 iron-btn-primary"
            >
              <Plus className="w-4 h-4" />
              Guardar Cristal Comercial
            </button>
          </form>

          <div className="lg:col-span-8 iron-grid-surface overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#cfd5de] border-b border-slate-500 text-slate-900 font-bold">
                  <th className="py-2 px-3">Marca &amp; Producto</th>
                  <th className="py-2 px-2">Material / n</th>
                  <th className="py-2 px-2">Tallado</th>
                  <th className="py-2 px-2">Rangos</th>
                  <th className="py-2 px-3">Tratamientos Incluidos</th>
                  <th className="py-2 px-3 text-right">Precio Par</th>
                  <th className="py-2 px-2 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c3dac3]">
                {lenses.map((l) => (
                  <tr key={l.id} className="hover:bg-[#dcf2dc]">
                    <td className="py-2 px-3">
                      <div className="font-bold text-slate-900">
                        [{l.marcaComercial || 'Estándar'}] {l.nombre}
                      </div>
                      <div className="text-slate-600 text-[11px]">
                        {l.tipo}
                        {l.disenoBifocal ? ` · ${l.disenoBifocal}` : ''}
                      </div>
                    </td>
                    <td className="py-2 px-2 font-mono font-bold">
                      {l.material} ({l.indice.toFixed(2)})
                    </td>
                    <td className="py-2 px-2 font-semibold">{l.tallado || 'Convencional'}</td>
                    <td className="py-2 px-2 font-mono text-[11px]">
                      Esf {formatDiopter(l.rangoEsfericoMin)}..{formatDiopter(l.rangoEsfericoMax)} ·
                      Cil ±{Math.abs(l.rangoCilindricoMax).toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-[11px]">
                      {l.tratamientosIncluidos?.length
                        ? l.tratamientosIncluidos.join(' · ')
                        : 'Base'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold">
                      {formatCurrency(l.precioBase)}
                    </td>
                    <td className="py-2 px-2 text-right">
                      <button
                        type="button"
                        onClick={() => deleteLens(l.id)}
                        className="text-slate-500 hover:text-rose-700 p-1"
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
      ) : activeTab === 'insurances' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleSaveInsurancePlan}
            className="lg:col-span-4 iron-groupbox p-4 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-[#003366] pb-2 border-b border-slate-400">
              Configurar Obra Social / Plan
            </h3>

            <div>
              <label className="block font-bold mb-1">Obra Social Destino</label>
              <select
                value={selectedOsId}
                onChange={(e) => setSelectedOsId(e.target.value)}
                className="w-full iron-input"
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
                <label className="block font-bold mb-1">Nombre Obra Social *</label>
                <input
                  type="text"
                  required
                  value={osNombre}
                  onChange={(e) => setOsNombre(e.target.value)}
                  placeholder="Ej. IAPOS / SANCOR / JERÁRQUICOS"
                  className="w-full iron-input uppercase"
                />
              </div>
            )}

            <div>
              <label className="block font-bold mb-1">Nombre del Plan *</label>
              <input
                type="text"
                required
                value={planNombre}
                onChange={(e) => setPlanNombre(e.target.value)}
                placeholder="Ej. Plan 3000 / Convenio Óptico"
                className="w-full iron-input"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold mb-1">% Crist.</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={descCristales}
                  onChange={(e) => setDescCristales(Number(e.target.value))}
                  className="w-full iron-input font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">% Arm.</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={descArmazon}
                  onChange={(e) => setDescArmazon(Number(e.target.value))}
                  className="w-full iron-input font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Bono ($)</label>
                <input
                  type="number"
                  min={0}
                  value={montoFijo}
                  onChange={(e) => setMontoFijo(Number(e.target.value))}
                  className="w-full iron-input font-mono"
                />
              </div>
            </div>

            <button type="submit" className="w-full py-2 iron-btn-primary">
              Guardar Plan de Obra Social
            </button>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3">
            {insurances.map((ins) => (
              <div key={ins.id} className="iron-groupbox p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-slate-400 pb-1.5">
                  <h4 className="font-bold text-sm text-[#003366]">{ins.nombre}</h4>
                  <button
                    type="button"
                    onClick={() => deleteInsurance(ins.id)}
                    className="text-slate-500 hover:text-rose-700 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  {ins.planes.map((p) => (
                    <div
                      key={p.id}
                      className="p-2 bg-white border border-slate-400 rounded-xs flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{p.nombrePlan}</div>
                        <div className="text-[11px] font-mono text-slate-600">
                          Cristales: {p.porcentajeDescuentoCristales}% · Armazón:{' '}
                          {p.porcentajeDescuentoArmazon}%
                        </div>
                      </div>
                      {p.montoFijoCobertura > 0 && (
                        <div className="font-mono font-bold text-emerald-800">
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
      ) : (
        /* PESTAÑA 3: VENDEDORES (Número + Nombre - Punto 1) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleSaveSeller}
            className="lg:col-span-4 iron-groupbox p-4 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-[#003366] pb-2 border-b border-slate-400">
              + Alta de Vendedor (Número y Nombre)
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold mb-1">Nro Vendedor *</label>
                <input
                  type="text"
                  required
                  value={sellerNumero}
                  onChange={(e) => setSellerNumero(e.target.value)}
                  placeholder="04"
                  className="w-full iron-input font-mono font-bold text-center"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-bold mb-1">Nombre y Apellido *</label>
                <input
                  type="text"
                  required
                  value={sellerNombre}
                  onChange={(e) => setSellerNombre(e.target.value)}
                  placeholder="Ej. Ana María Sbodio"
                  className="w-full iron-input"
                />
              </div>
            </div>
            <button type="submit" className="w-full py-2 iron-btn-primary">
              Guardar Vendedor
            </button>
          </form>

          <div className="lg:col-span-8 iron-grid-surface overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#cfd5de] border-b border-slate-500 font-bold">
                  <th className="py-2 px-3 w-28">Nro Vendedor</th>
                  <th className="py-2 px-3">Nombre</th>
                  <th className="py-2 px-3 text-center w-32">Estado</th>
                  <th className="py-2 px-3 text-right w-20" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c3dac3]">
                {sellers.map((s) => (
                  <tr key={s.id} className="hover:bg-[#dcf2dc]">
                    <td className="py-2 px-3 font-mono font-bold text-[#003366]">
                      #{s.numero}
                    </td>
                    <td className="py-2 px-3 font-bold text-slate-900">{s.nombre}</td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => addOrUpdateSeller({ ...s, activo: !s.activo })}
                        className={`px-2.5 py-0.5 rounded-xs text-[11px] font-bold border ${
                          s.activo
                            ? 'bg-emerald-700 text-white border-emerald-900'
                            : 'bg-slate-200 text-slate-600 border-slate-400'
                        }`}
                      >
                        {s.activo ? 'Activo' : 'Inactivo'}
                      </button>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteSeller(s.id)}
                        className="text-slate-500 hover:text-rose-700 p-1"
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
      )}
    </div>
  );
};
