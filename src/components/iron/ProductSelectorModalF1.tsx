import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, Plus, Upload, X } from 'lucide-react';
import { IRON_RUBROS_CATALOG, SPECIAL_TREATMENTS_CATALOG } from '../../data/seedData';
import {
  AccessoryItem,
  BifocalDesign,
  EyePrescription,
  Frame,
  FrameMaterial,
  FrameMeasurements,
  FrameMountType,
  IronInvoiceLine,
  IronRubroItem,
  LensCatalogItem,
  LensMaterial,
  LensTreatment,
  LensType,
  SpecialTreatmentOption,
} from '../../types/optical';
import {
  compressImageToBase64,
  createFrameSvgDataUri,
  evaluateLensCompatibility,
  evaluateStockVsLaboratory,
  formatCurrency,
  formatDiopter,
} from '../../utils/optics';
import { BarcodeSvg } from '../BarcodeSvg';

export type SelectorInitialCategory =
  | 'rubros'
  | 'cristales'
  | 'armazones'
  | 'accesorios'
  | 'especiales';

interface ProductSelectorModalF1Props {
  isOpen: boolean;
  initialCategory: SelectorInitialCategory;
  onClose: () => void;
  od: EyePrescription;
  oi: EyePrescription;
  desiredLensType?: LensType;
  desiredBifocalDesign?: BifocalDesign;
  frames: Frame[];
  selectedFrameId: string;
  onSelectFrame: (frame: Frame) => void;
  onCreateNewFrame: (frame: Frame) => Promise<void>;
  nextFrameBarcode: () => string;
  lenses: LensCatalogItem[];
  selectedLensId: string;
  onSelectLens: (lens: LensCatalogItem) => void;
  onlyContactLenses: boolean;
  onToggleContactLenses: (val: boolean) => void;
  selectedTreatments: LensTreatment[];
  onToggleTreatment: (t: LensTreatment) => void;
  selectedSpecialTreatments: SpecialTreatmentOption[];
  onToggleSpecialTreatment: (opt: SpecialTreatmentOption) => void;
  accessories: AccessoryItem[];
  onAddExtraLine: (line: IronInvoiceLine) => void;
}

const ALL_TREATMENTS: LensTreatment[] = [
  'Antirreflex',
  'Filtro Blue Cut',
  'Fotocromático',
  'Fotocromático c/ Antirreflex',
  'Fotocromático Polarizado',
  'Fotocromático Polarizado c/ Antirreflex',
];

const LENS_MATERIALS_FILTER: Array<'ALL' | LensMaterial> = [
  'ALL',
  'Orgánico',
  'Policarbonato',
  'Trivex',
  'MR8',
  'Mineral',
];

const FRAME_MATERIALS: FrameMaterial[] = [
  'Metal',
  'Zilo',
  'Acetato',
  'Titanio',
  'TR90',
  'Inyectado',
  'Madera',
];

const FRAME_MOUNTS: FrameMountType[] = [
  'Aro Completo',
  'Ranurado',
  'Montado al Aire',
];

export const ProductSelectorModalF1: React.FC<ProductSelectorModalF1Props> = ({
  isOpen,
  initialCategory,
  onClose,
  od,
  oi,
  desiredLensType,
  desiredBifocalDesign,
  frames,
  selectedFrameId,
  onSelectFrame,
  onCreateNewFrame,
  nextFrameBarcode,
  lenses,
  selectedLensId,
  onSelectLens,
  onlyContactLenses,
  onToggleContactLenses,
  selectedTreatments,
  onToggleTreatment,
  selectedSpecialTreatments,
  onToggleSpecialTreatment,
  accessories,
  onAddExtraLine,
}) => {
  const [category, setCategory] = useState<SelectorInitialCategory>(initialCategory);
  const [searchDetail, setSearchDetail] = useState('');
  const [customPrice, setCustomPrice] = useState<string>('');
  const [materialFilter, setMaterialFilter] = useState<'ALL' | LensMaterial>('ALL');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  // Alta rápida de armazón
  const [creatingFrame, setCreatingFrame] = useState(false);
  const [newMarca, setNewMarca] = useState('');
  const [newModelo, setNewModelo] = useState('');
  const [newMaterial, setNewMaterial] = useState<FrameMaterial>('Zilo');
  const [newMount, setNewMount] = useState<FrameMountType>('Aro Completo');
  const [newClipOn, setNewClipOn] = useState<boolean>(false);
  const [newPrecio, setNewPrecio] = useState<number>(115000);
  const [newStock, setNewStock] = useState<number>(4);
  const [newMedidas, setNewMedidas] = useState<FrameMeasurements>({
    calibreA: 52,
    puenteDBL: 18,
    alturaB: 40,
    diagonalED: 55,
    largoMm: 140,
  });
  const [newPhoto, setNewPhoto] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setCategory(initialCategory);
      setSearchDetail('');
      setCustomPrice('');
      setMaterialFilter('ALL');
      setSelectedIndex(0);
      setCreatingFrame(false);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen, initialCategory]);

  const stockVsLab = useMemo(
    () => evaluateStockVsLaboratory(od, oi, desiredLensType),
    [od, oi, desiredLensType]
  );

  // Evaluación estricta de cristales según graduación OD / OI, material, tipo y tratamientos
  const evaluatedLenses = useMemo(() => {
    const q = searchDetail.trim().toLowerCase();
    return lenses
      .filter((l) => {
        if (materialFilter !== 'ALL' && l.material !== materialFilter) return false;
        if (!q) return true;
        return (
          l.nombre.toLowerCase().includes(q) ||
          (l.marcaComercial || '').toLowerCase().includes(q) ||
          l.material.toLowerCase().includes(q) ||
          (l.codigoRubro || '').toLowerCase().includes(q)
        );
      })
      .map((lens) => {
        const evalRes = evaluateLensCompatibility(
          lens,
          od,
          oi,
          selectedTreatments,
          onlyContactLenses,
          desiredLensType
        );
        if (
          desiredLensType === 'Bifocal' &&
          desiredBifocalDesign &&
          lens.disenoBifocal &&
          lens.disenoBifocal !== desiredBifocalDesign
        ) {
          evalRes.reasons.push(`Diseño ${lens.disenoBifocal} (buscando ${desiredBifocalDesign})`);
          evalRes.compatible = false;
        }
        return { lens, evaluation: evalRes };
      })
      .sort((a, b) => Number(b.evaluation.compatible) - Number(a.evaluation.compatible));
  }, [
    lenses,
    od,
    oi,
    selectedTreatments,
    onlyContactLenses,
    desiredLensType,
    desiredBifocalDesign,
    materialFilter,
    searchDetail,
  ]);

  const filteredRubros = useMemo(() => {
    const q = searchDetail.trim().toLowerCase();
    if (!q) return IRON_RUBROS_CATALOG;
    return IRON_RUBROS_CATALOG.filter(
      (r) => r.detalle.toLowerCase().includes(q) || r.codigo.toLowerCase().includes(q)
    );
  }, [searchDetail]);

  const filteredFrames = useMemo(() => {
    const q = searchDetail.trim().toLowerCase();
    if (!q) return frames;
    return frames.filter(
      (f) =>
        f.codigoBarras.toLowerCase().includes(q) ||
        f.marca.toLowerCase().includes(q) ||
        f.modelo.toLowerCase().includes(q) ||
        f.material.toLowerCase().includes(q) ||
        (f.tipoMontaje || '').toLowerCase().includes(q)
    );
  }, [frames, searchDetail]);

  const filteredAccessories = useMemo(() => {
    const q = searchDetail.trim().toLowerCase();
    if (!q) return accessories;
    return accessories.filter(
      (a) =>
        a.nombre.toLowerCase().includes(q) ||
        a.codigoBarras.toLowerCase().includes(q) ||
        a.categoria.toLowerCase().includes(q) ||
        (a.codigoRubro || '').toLowerCase().includes(q)
    );
  }, [accessories, searchDetail]);

  if (!isOpen) return null;

  const handleChooseRubro = (rubro: IronRubroItem) => {
    if (rubro.codigo === '001') {
      setCategory('armazones');
      setSearchDetail('');
      setSelectedIndex(0);
      return;
    }
    if (rubro.codigo === '002') {
      onToggleContactLenses(false);
      setCategory('cristales');
      setSearchDetail('');
      setSelectedIndex(0);
      return;
    }
    if (rubro.codigo === '003' || rubro.codigo === '004' || rubro.codigo === '009') {
      onToggleContactLenses(true);
      setCategory('cristales');
      setSearchDetail('');
      setSelectedIndex(0);
      return;
    }
    if (rubro.codigo === '006') {
      setCategory('especiales');
      setSearchDetail('');
      return;
    }
    if (
      rubro.codigo === '005' ||
      rubro.codigo === '007' ||
      rubro.codigo === '008' ||
      rubro.codigo === '010'
    ) {
      setCategory('accesorios');
      setSearchDetail(rubro.codigo);
      setSelectedIndex(0);
      return;
    }

    const unitPrice = Number(customPrice) > 0 ? Number(customPrice) : rubro.precioSugerido;
    onAddExtraLine({
      id: `line-${Date.now()}`,
      codigo: rubro.codigo,
      detalle: rubro.detalle,
      cantidad: 1,
      unitario: unitPrice,
      subtotal: unitPrice,
      ivaPorcentaje: 21,
      importeFinal: unitPrice,
      kind:
        rubro.categoria === 'modulo_convenio'
          ? 'modulo'
          : rubro.categoria === 'compostura'
          ? 'compostura'
          : 'otro',
    });
    onClose();
  };

  const handleConfirmCurrentSelection = () => {
    if (category === 'rubros') {
      const target = filteredRubros[selectedIndex];
      if (target) handleChooseRubro(target);
    } else if (category === 'cristales') {
      const target = evaluatedLenses[selectedIndex];
      if (target && target.evaluation.compatible) {
        onSelectLens(target.lens);
        onClose();
      }
    } else if (category === 'armazones') {
      const target = filteredFrames[selectedIndex];
      if (target) {
        onSelectFrame(target);
        onClose();
      }
    } else if (category === 'accesorios') {
      const target = filteredAccessories[selectedIndex];
      if (target) {
        const unitPrice = Number(customPrice) > 0 ? Number(customPrice) : target.precio;
        onAddExtraLine({
          id: `line-${Date.now()}`,
          codigo: target.codigoRubro || '008',
          detalle: target.nombre,
          cantidad: 1,
          unitario: unitPrice,
          subtotal: unitPrice,
          ivaPorcentaje: 21,
          importeFinal: unitPrice,
          kind: 'accesorio',
          refId: target.id,
        });
        onClose();
      }
    } else if (category === 'especiales') {
      onClose();
    }
  };

  const handleKeyDownModal = (e: React.KeyboardEvent) => {
    const maxLen =
      category === 'rubros'
        ? filteredRubros.length
        : category === 'cristales'
        ? evaluatedLenses.length
        : category === 'armazones'
        ? filteredFrames.length
        : filteredAccessories.length;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(Math.max(0, maxLen - 1), prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter' && !creatingFrame) {
      e.preventDefault();
      handleConfirmCurrentSelection();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const { base64 } = await compressImageToBase64(f);
      setNewPhoto(base64);
    } catch {
      // Ignorar
    }
  };

  const handleSaveQuickFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMarca.trim()) return;
    const code = nextFrameBarcode();
    const frm: Frame = {
      id: `frm-${Date.now()}`,
      codigoBarras: code,
      marca: newMarca.trim(),
      modelo: newModelo.trim() || 'Armazón Óptico',
      material: newMaterial,
      tipoMontaje: newMount,
      esClipOn: newClipOn,
      fotoBase64: newPhoto || createFrameSvgDataUri(newMarca.trim(), newMaterial, '#003366'),
      medidas: newMedidas,
      precio: Number(newPrecio) || 0,
      stock: Number(newStock) || 1,
    };
    await onCreateNewFrame(frm);
    onSelectFrame(frm);
    setCreatingFrame(false);
    onClose();
  };

  return (
    <div
      onKeyDown={handleKeyDownModal}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 select-none"
    >
      <div className="w-full max-w-5xl bg-[#e3e7ed] border-2 border-slate-600 shadow-2xl rounded-xs overflow-hidden flex flex-col max-h-[92vh]">
        {/* Barra título */}
        <div className="bg-gradient-to-r from-[#3a3f47] via-[#4f5661] to-[#2c3036] px-3 py-1.5 flex items-center justify-between border-b border-slate-700">
          <div className="flex items-center gap-2">
            <span className="bg-[#cfd6e0] text-slate-900 font-bold text-xs px-3 py-0.5 rounded-t-xs border-t border-x border-slate-400">
              Seleccionar Producto (F1)
            </span>
            <span
              className={`px-2 py-0.5 rounded-xs font-mono text-[11px] font-bold ${
                stockVsLab.isLaboratory
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              {stockVsLab.isLaboratory ? 'PEDIDO DE LABORATORIO' : 'APTO STOCK'}
            </span>
            <span className="text-xs text-slate-200 font-mono hidden md:inline">
              OD {formatDiopter(od.esferico)} ({formatDiopter(od.cilindrico)}) · OI{' '}
              {formatDiopter(oi.esferico)} ({formatDiopter(oi.cilindrico)})
            </span>
          </div>
          <button type="button" onClick={onClose} className="text-slate-300 hover:text-white p-0.5">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Buscador Detalle + Precio + Solapas */}
        <div className="p-3 space-y-2 border-b border-slate-400 bg-[#eaedf2]">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <label className="sm:col-span-1 text-right text-xs font-bold text-slate-800">
              Detalle:
            </label>
            <div className="sm:col-span-8">
              <input
                ref={inputRef}
                type="text"
                value={searchDetail}
                onChange={(e) => {
                  setSearchDetail(e.target.value);
                  setSelectedIndex(0);
                }}
                placeholder="Buscar marca comercial (Essilor, Zeiss, Novar), código (001..P07), material o código de barras..."
                className="w-full iron-input font-medium"
              />
            </div>
            <label className="sm:col-span-1 text-right text-xs font-bold text-slate-800">
              Precio:
            </label>
            <div className="sm:col-span-2">
              <input
                type="number"
                value={customPrice}
                onChange={(e) => setCustomPrice(e.target.value)}
                placeholder="Catálogo"
                className="w-full iron-input font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ['rubros', 'Rubros (001 - P07)'],
                  ['cristales', '002 - Cristales (Stock/Lab)'],
                  ['especiales', 'Tratamientos Especiales / Filtros'],
                  ['armazones', `001 - Armazones (${frames.length})`],
                  ['accesorios', '005/007/008 - Líquidos, Sol y Cirugía'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setCategory(id);
                    setSelectedIndex(0);
                  }}
                  className={`px-2.5 py-1 text-xs font-bold rounded-xs border ${
                    category === id
                      ? 'bg-[#003366] text-white border-[#002244]'
                      : 'iron-btn-classic'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {category === 'armazones' && (
              <button
                type="button"
                onClick={() => setCreatingFrame(!creatingFrame)}
                className="px-2.5 py-1 text-xs iron-btn-primary flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {creatingFrame ? 'Volver al listado' : 'Nuevo Armazón'}
              </button>
            )}
          </div>

          {category === 'cristales' && (
            <div className="pt-2 border-t border-slate-300 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="font-bold text-slate-700 mr-1">Material:</span>
                  {LENS_MATERIALS_FILTER.map((mat) => (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => setMaterialFilter(mat)}
                      className={`px-2 py-0.5 rounded-xs border text-[11px] font-bold ${
                        materialFilter === mat
                          ? 'bg-[#003366] text-white border-[#002244]'
                          : 'bg-white text-slate-700 border-slate-400'
                      }`}
                    >
                      {mat === 'ALL' ? 'Todos' : mat}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-1.5 font-bold text-[#003366] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyContactLenses}
                    onChange={(e) => onToggleContactLenses(e.target.checked)}
                  />
                  <span>Solo Lentes de Contacto (003/004)</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span className="font-bold text-slate-700 mr-1">Tratamientos:</span>
                {ALL_TREATMENTS.map((tr) => {
                  const active = selectedTreatments.includes(tr);
                  return (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => onToggleTreatment(tr)}
                      className={`px-2 py-0.5 rounded-xs border text-[11px] font-semibold flex items-center gap-1 ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-900'
                          : 'bg-white text-slate-700 border-slate-400 hover:bg-slate-100'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      {tr}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Cuerpo Central */}
        <div className="flex-1 overflow-y-auto bg-white border-b border-slate-400 min-h-[290px]">
          {creatingFrame && category === 'armazones' ? (
            <form onSubmit={handleSaveQuickFrame} className="p-4 space-y-3 text-xs select-text">
              <div className="flex items-center justify-between border-b border-slate-300 pb-2">
                <span className="font-bold text-sm text-[#003366]">
                  Alta Rápida de Armazón — Código Automático {nextFrameBarcode()}
                </span>
                <BarcodeSvg code={nextFrameBarcode()} height={26} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold mb-1">Marca Comercial *</label>
                  <input
                    type="text"
                    required
                    value={newMarca}
                    onChange={(e) => setNewMarca(e.target.value)}
                    placeholder="Ej. Ray-Ban / Vulk"
                    className="w-full iron-input"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Modelo / Color</label>
                  <input
                    type="text"
                    value={newModelo}
                    onChange={(e) => setNewModelo(e.target.value)}
                    className="w-full iron-input"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Material</label>
                  <select
                    value={newMaterial}
                    onChange={(e) => setNewMaterial(e.target.value as FrameMaterial)}
                    className="w-full iron-input"
                  >
                    {FRAME_MATERIALS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Tipo Montaje</label>
                  <select
                    value={newMount}
                    onChange={(e) => setNewMount(e.target.value as FrameMountType)}
                    className="w-full iron-input"
                  >
                    {FRAME_MOUNTS.map((mt) => (
                      <option key={mt} value={mt}>
                        {mt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-8 gap-2 items-end">
                <div>
                  <label className="block font-bold mb-1">Precio ($)</label>
                  <input
                    type="number"
                    value={newPrecio}
                    onChange={(e) => setNewPrecio(Number(e.target.value))}
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Stock</label>
                  <input
                    type="number"
                    value={newStock}
                    onChange={(e) => setNewStock(Number(e.target.value))}
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Calibre A</label>
                  <input
                    type="number"
                    value={newMedidas.calibreA}
                    onChange={(e) =>
                      setNewMedidas({ ...newMedidas, calibreA: Number(e.target.value) })
                    }
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Puente</label>
                  <input
                    type="number"
                    value={newMedidas.puenteDBL}
                    onChange={(e) =>
                      setNewMedidas({ ...newMedidas, puenteDBL: Number(e.target.value) })
                    }
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Altura B</label>
                  <input
                    type="number"
                    value={newMedidas.alturaB}
                    onChange={(e) =>
                      setNewMedidas({ ...newMedidas, alturaB: Number(e.target.value) })
                    }
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Diag. ED</label>
                  <input
                    type="number"
                    value={newMedidas.diagonalED}
                    onChange={(e) =>
                      setNewMedidas({ ...newMedidas, diagonalED: Number(e.target.value) })
                    }
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Largo (mm)</label>
                  <input
                    type="number"
                    value={newMedidas.largoMm || 140}
                    onChange={(e) =>
                      setNewMedidas({ ...newMedidas, largoMm: Number(e.target.value) })
                    }
                    className="w-full iron-input font-mono"
                  />
                </div>
                <label className="flex items-center gap-1.5 font-bold pb-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newClipOn}
                    onChange={(e) => setNewClipOn(e.target.checked)}
                  />
                  <span>Clip-On</span>
                </label>
              </div>
              <div className="flex items-center justify-between pt-2">
                <label className="px-3 py-1.5 iron-btn-classic cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{newPhoto ? 'Foto cargada ✓' : 'Subir Foto del Marco'}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <button type="submit" className="px-4 py-1.5 iron-btn-primary">
                  Guardar y Usar en la Orden
                </button>
              </div>
            </form>
          ) : category === 'rubros' ? (
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0 bg-[#dfe4ec] text-slate-800 border-b border-slate-400">
                <tr>
                  <th className="py-1.5 px-2.5 text-right w-16 border-r border-slate-300">Clave</th>
                  <th className="py-1.5 px-3 text-left border-r border-slate-300">Detalle</th>
                  <th className="py-1.5 px-3 text-left w-44">Precio Sugerido</th>
                </tr>
              </thead>
              <tbody>
                {filteredRubros.map((r, idx) => {
                  const isSel = idx === selectedIndex;
                  return (
                    <tr
                      key={r.codigo}
                      onClick={() => setSelectedIndex(idx)}
                      onDoubleClick={() => handleChooseRubro(r)}
                      className={`border-b border-slate-200 cursor-pointer ${
                        isSel
                          ? 'bg-[#4a515c] text-white font-semibold'
                          : 'hover:bg-slate-100 text-slate-900'
                      }`}
                    >
                      <td
                        className={`py-1.5 px-2.5 text-right font-mono border-r border-slate-300 ${
                          isSel ? 'bg-[#003366] text-white' : 'bg-slate-50 text-slate-700'
                        }`}
                      >
                        {r.clave}
                      </td>
                      <td className="py-1.5 px-3 border-r border-slate-200">{r.detalle}</td>
                      <td className="py-1.5 px-3 font-mono">
                        {formatCurrency(r.precioSugerido)} [21 %]
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : category === 'cristales' ? (
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0 bg-[#dfe4ec] text-slate-800 border-b border-slate-400">
                <tr>
                  <th className="py-1.5 px-2.5 text-left w-28 border-r border-slate-300">
                    Marca / Tipo
                  </th>
                  <th className="py-1.5 px-3 text-left border-r border-slate-300">
                    Cristal / Tratamientos Incluidos
                  </th>
                  <th className="py-1.5 px-2 text-center w-24 border-r border-slate-300">
                    Material / Ind.
                  </th>
                  <th className="py-1.5 px-2 text-center w-24 border-r border-slate-300">
                    Tallado
                  </th>
                  <th className="py-1.5 px-3 text-right w-28">Precio Par</th>
                </tr>
              </thead>
              <tbody>
                {evaluatedLenses.map(({ lens, evaluation }, idx) => {
                  const isSel = idx === selectedIndex;
                  const isCurrent = lens.id === selectedLensId;
                  if (!evaluation.compatible) {
                    return (
                      <tr
                        key={lens.id}
                        className="border-b border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
                      >
                        <td className="py-1.5 px-2.5 font-mono text-xs border-r border-slate-200">
                          {lens.marcaComercial || lens.tipo}
                        </td>
                        <td className="py-1.5 px-3 border-r border-slate-200">
                          <div className="flex items-center gap-1.5 line-through">
                            <Lock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            <span>{lens.nombre}</span>
                          </div>
                          <div className="text-[11px] text-rose-700 font-medium">
                            {evaluation.reasons.join(' · ')}
                          </div>
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-xs border-r border-slate-200">
                          {lens.material} ({lens.indice.toFixed(2)})
                        </td>
                        <td className="py-1.5 px-2 text-center text-xs border-r border-slate-200">
                          {lens.tallado || 'Convencional'}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono">
                          {formatCurrency(lens.precioBase)}
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={lens.id}
                      onClick={() => setSelectedIndex(idx)}
                      onDoubleClick={() => {
                        onSelectLens(lens);
                        onClose();
                      }}
                      className={`border-b border-slate-200 cursor-pointer ${
                        isSel
                          ? 'bg-[#2da42d] text-white font-semibold'
                          : isCurrent
                          ? 'bg-emerald-50 text-slate-900 font-semibold'
                          : 'hover:bg-emerald-50/60 text-slate-900'
                      }`}
                    >
                      <td className="py-1.5 px-2.5 text-xs border-r border-slate-200">
                        <div className="font-bold">{lens.marcaComercial || 'Estándar'}</div>
                        <div className={isSel ? 'text-emerald-100' : 'text-slate-500'}>
                          {lens.tipo}
                          {lens.disenoBifocal ? ` (${lens.disenoBifocal})` : ''}
                        </div>
                      </td>
                      <td className="py-1.5 px-3 border-r border-slate-200">
                        <div>
                          {lens.nombre} {isCurrent ? ' (ACTUAL)' : ''}
                        </div>
                        <div
                          className={`text-[11px] ${
                            isSel ? 'text-emerald-100' : 'text-slate-500'
                          }`}
                        >
                          Incluye:{' '}
                          {lens.tratamientosIncluidos?.length
                            ? lens.tratamientosIncluidos.join(' + ')
                            : 'Base sin tratamientos'}
                        </div>
                      </td>
                      <td className="py-1.5 px-2 text-center font-mono text-xs border-r border-slate-200">
                        <div>{lens.material}</div>
                        <div className="font-bold">n={lens.indice.toFixed(2)}</div>
                      </td>
                      <td className="py-1.5 px-2 text-center text-xs border-r border-slate-200">
                        <span
                          className={`px-1.5 py-0.5 rounded-xs font-bold ${
                            isSel
                              ? 'bg-white/20 text-white'
                              : lens.tallado === 'Digital'
                              ? 'bg-sky-100 text-sky-900'
                              : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {lens.tallado || 'Convencional'}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold">
                        {formatCurrency(lens.precioBase)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : category === 'especiales' ? (
            /* Tratamientos Especiales y Filtros de Colores con precios propios (Punto 14) */
            <div className="p-4 space-y-3">
              <div className="text-xs font-bold text-[#003366]">
                Seleccionar Tratamientos Especiales y Filtros Terapéuticos/Solares de Color:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {SPECIAL_TREATMENTS_CATALOG.map((opt) => {
                  const active = selectedSpecialTreatments.some((s) => s.id === opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onToggleSpecialTreatment(opt)}
                      className={`p-2.5 rounded-xs border text-left flex items-center justify-between transition-colors ${
                        active
                          ? 'bg-[#2da42d] text-white border-emerald-900 font-bold'
                          : 'bg-slate-50 hover:bg-emerald-50 text-slate-900 border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="font-bold">{opt.nombre}</div>
                        <div className={`text-[11px] ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                          {opt.categoria}
                        </div>
                      </div>
                      <div className="font-mono font-bold flex items-center gap-2">
                        <span>+{formatCurrency(opt.precio)}</span>
                        {active && <Check className="w-4 h-4" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : category === 'armazones' ? (
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0 bg-[#dfe4ec] text-slate-800 border-b border-slate-400">
                <tr>
                  <th className="py-1.5 px-2.5 text-left w-28 border-r border-slate-300">
                    Cód. Barras
                  </th>
                  <th className="py-1.5 px-3 text-left border-r border-slate-300">
                    001 - Armazón (Marca / Material / Montaje / Clip-On)
                  </th>
                  <th className="py-1.5 px-2.5 text-center w-44 border-r border-slate-300">
                    Medidas + Largo
                  </th>
                  <th className="py-1.5 px-2 text-center w-16 border-r border-slate-300">Stock</th>
                  <th className="py-1.5 px-3 text-right w-28">Precio</th>
                </tr>
              </thead>
              <tbody>
                {filteredFrames.map((frm, idx) => {
                  const isSel = idx === selectedIndex;
                  const isCurrent = frm.id === selectedFrameId;
                  return (
                    <tr
                      key={frm.id}
                      onClick={() => setSelectedIndex(idx)}
                      onDoubleClick={() => {
                        onSelectFrame(frm);
                        onClose();
                      }}
                      className={`border-b border-slate-200 cursor-pointer ${
                        isSel
                          ? 'bg-[#2da42d] text-white font-semibold'
                          : isCurrent
                          ? 'bg-emerald-50 text-slate-900 font-semibold'
                          : 'hover:bg-slate-100 text-slate-900'
                      }`}
                    >
                      <td className="py-1.5 px-2.5 font-mono border-r border-slate-200">
                        {frm.codigoBarras}
                      </td>
                      <td className="py-1.5 px-3 border-r border-slate-200 flex items-center gap-2.5">
                        <img
                          src={frm.fotoBase64}
                          alt={frm.marca}
                          className="w-11 h-7 object-cover rounded-xs border border-slate-300 bg-white shrink-0"
                        />
                        <div>
                          <div>
                            {frm.marca} — {frm.modelo}
                          </div>
                          <div className={`text-[11px] ${isSel ? 'text-emerald-100' : 'text-slate-600'}`}>
                            {frm.material} · {frm.tipoMontaje || 'Aro Completo'}
                            {frm.esClipOn ? ' · CON CLIP-ON' : ''}
                          </div>
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 text-center font-mono text-xs border-r border-slate-200">
                        {frm.medidas.calibreA}□{frm.medidas.puenteDBL} · B:{frm.medidas.alturaB} · L:
                        {frm.medidas.largoMm || 140}
                      </td>
                      <td className="py-1.5 px-2 text-center font-mono border-r border-slate-200">
                        {frm.stock}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold">
                        {formatCurrency(frm.precio)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0 bg-[#dfe4ec] text-slate-800 border-b border-slate-400">
                <tr>
                  <th className="py-1.5 px-2.5 text-left w-20 border-r border-slate-300">Rubro</th>
                  <th className="py-1.5 px-3 text-left border-r border-slate-300">
                    Detalle Producto (Líquidos, Sol, Material Cirugía, Varios)
                  </th>
                  <th className="py-1.5 px-2.5 text-center w-20 border-r border-slate-300">
                    Stock
                  </th>
                  <th className="py-1.5 px-3 text-right w-32">Precio</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccessories.map((acc, idx) => {
                  const isSel = idx === selectedIndex;
                  return (
                    <tr
                      key={acc.id}
                      onClick={() => setSelectedIndex(idx)}
                      onDoubleClick={handleConfirmCurrentSelection}
                      className={`border-b border-slate-200 cursor-pointer ${
                        isSel
                          ? 'bg-[#2da42d] text-white font-semibold'
                          : 'hover:bg-slate-100 text-slate-900'
                      }`}
                    >
                      <td className="py-1.5 px-2.5 font-mono border-r border-slate-200">
                        {acc.codigoRubro || '008'}
                      </td>
                      <td className="py-1.5 px-3 border-r border-slate-200">{acc.nombre}</td>
                      <td className="py-1.5 px-2.5 text-center font-mono border-r border-slate-200">
                        {acc.stock}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold">
                        {formatCurrency(acc.precio)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Barra Inferior */}
        <div className="bg-gradient-to-b from-[#3d4249] to-[#22252a] px-4 py-2 flex items-center justify-between">
          <button
            type="button"
            onClick={handleConfirmCurrentSelection}
            className="flex items-center gap-2 px-4 py-1.5 rounded-xs bg-emerald-700 hover:bg-emerald-600 border border-emerald-400 text-white font-bold text-xs shadow-xs"
          >
            <Check className="w-5 h-5 text-lime-300 stroke-[3]" />
            <span>Aceptar Selección (Enter / Doble Clic)</span>
          </button>

          {stockVsLab.isLaboratory && (
            <span className="text-[11px] text-amber-300 font-semibold hidden lg:inline">
              Lab: {stockVsLab.reasons[0]}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xs bg-rose-800 hover:bg-rose-700 border border-rose-400 text-white font-bold text-xs shadow-xs"
          >
            <X className="w-5 h-5 text-white stroke-[3]" />
            <span>Cerrar (Esc)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
