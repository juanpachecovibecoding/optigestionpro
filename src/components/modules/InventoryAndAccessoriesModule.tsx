import React, { useEffect, useState } from 'react';
import {
  Glasses,
  Plus,
  Printer,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
import { useOptical } from '../../context/OpticalContext';
import {
  AccessoryItem,
  AccessorySale,
  Frame,
  FrameMaterial,
  FrameMountType,
  PaymentMethod,
} from '../../types/optical';
import {
  compressImageToBase64,
  createFrameSvgDataUri,
  formatCurrency,
} from '../../utils/optics';
import { BarcodeSvg } from '../BarcodeSvg';

const FRAME_MATERIALS: FrameMaterial[] = [
  'Metal',
  'Zilo',
  'Acetato',
  'Titanio',
  'TR90',
  'Inyectado',
  'Madera',
];

const FRAME_MOUNTS: FrameMountType[] = ['Aro Completo', 'Ranurado', 'Montado al Aire'];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Transferencia',
  'Transferencia QR',
  'Débito',
  'Crédito',
  'Cheque',
];

export const InventoryAndAccessoriesModule: React.FC = () => {
  const {
    frames,
    accessories,
    accessorySales,
    nextFrameBarcode,
    nextAccessoryBarcode,
    addOrUpdateFrame,
    deleteFrame,
    addOrUpdateAccessory,
    recordAccessorySale,
  } = useOptical();

  const { inventoryInitialTab, setFooterActions } = useIronShell();
  const [activeTab, setActiveTab] = useState<'frames' | 'accessories' | 'labels'>(
    inventoryInitialTab || 'frames'
  );

  useEffect(() => {
    setActiveTab(inventoryInitialTab);
  }, [inventoryInitialTab]);

  useEffect(() => {
    setFooterActions({
      f2Label: activeTab === 'accessories' ? 'F2 - Venta Ráp.' : 'F2 - Armazones',
      f2Active: true,
      statusHint: 'Rubros 001 (Armazones), 007 (Sol), 008 (Líquidos) y Etiquetas SVG',
      onImprimir: () => window.print(),
    });
  }, [setFooterActions, activeTab]);

  // Formulario Nuevo Armazón
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [material, setMaterial] = useState<FrameMaterial>('Zilo');
  const [tipoMontaje, setTipoMontaje] = useState<FrameMountType>('Aro Completo');
  const [esClipOn, setEsClipOn] = useState<boolean>(false);
  const [precio, setPrecio] = useState<number>(125000);
  const [stock, setStock] = useState<number>(4);
  const [calibreA, setCalibreA] = useState<number>(52);
  const [puenteDBL, setPuenteDBL] = useState<number>(18);
  const [alturaB, setAlturaB] = useState<number>(40);
  const [diagonalED, setDiagonalED] = useState<number>(55);
  const [largoMm, setLargoMm] = useState<number>(140);
  const [fotoBase64, setFotoBase64] = useState<string>('');
  const [compressedSizeKb, setCompressedSizeKb] = useState<number>(0);

  // Punto de Venta Rápida de Accesorios
  const [selectedAccId, setSelectedAccId] = useState<string>(accessories[0]?.id || '');
  const [saleQty, setSaleQty] = useState<number>(1);
  const [saleMethod, setSaleMethod] = useState<PaymentMethod>('Efectivo');
  const [saleClient, setSaleClient] = useState<string>('Venta Mostrador');

  // Nuevo Accesorio
  const [newAccNombre, setNewAccNombre] = useState('');
  const [newAccCat, setNewAccCat] = useState<AccessoryItem['categoria']>('Líquidos y Limpieza');
  const [newAccPrecio, setNewAccPrecio] = useState<number>(12000);
  const [newAccStock, setNewAccStock] = useState<number>(15);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { base64, sizeKb } = await compressImageToBase64(file);
      setFotoBase64(base64);
      setCompressedSizeKb(sizeKb);
    } catch (err) {
      console.warn('Error al comprimir imagen:', err);
    }
  };

  const handleSaveFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!marca.trim()) return;
    const code = nextFrameBarcode();
    const newFrame: Frame = {
      id: `frm-${Date.now()}`,
      codigoBarras: code,
      marca: marca.trim(),
      modelo: modelo.trim() || 'Línea Óptica',
      material,
      tipoMontaje,
      esClipOn,
      fotoBase64:
        fotoBase64 || createFrameSvgDataUri(marca.trim(), material, '#003366'),
      medidas: {
        calibreA: Number(calibreA) || 52,
        puenteDBL: Number(puenteDBL) || 18,
        alturaB: Number(alturaB) || 40,
        diagonalED: Number(diagonalED) || 55,
        largoMm: Number(largoMm) || 140,
      },
      precio: Number(precio) || 0,
      stock: Number(stock) || 1,
    };

    await addOrUpdateFrame(newFrame);
    setMarca('');
    setModelo('');
    setFotoBase64('');
    setCompressedSizeKb(0);
  };

  const handleQuickSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = accessories.find((a) => a.id === selectedAccId);
    if (!target || saleQty <= 0) return;

    const sale: AccessorySale = {
      id: `asale-${Date.now()}`,
      fecha: new Date().toISOString().split('T')[0],
      accessoryId: target.id,
      nombre: target.nombre,
      categoria: target.categoria,
      cantidad: Number(saleQty) || 1,
      precioUnitario: target.precio,
      total: target.precio * (Number(saleQty) || 1),
      formaPago: saleMethod,
      clienteNombre: saleClient.trim() || 'Venta Mostrador',
    };

    await recordAccessorySale(sale);
    setSaleQty(1);
  };

  const handleSaveNewAccessory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccNombre.trim()) return;
    const acc: AccessoryItem = {
      id: `acc-${Date.now()}`,
      nombre: newAccNombre.trim(),
      categoria: newAccCat,
      precio: Number(newAccPrecio) || 0,
      stock: Number(newAccStock) || 0,
      codigoBarras: nextAccessoryBarcode(),
    };
    await addOrUpdateAccessory(acc);
    setNewAccNombre('');
  };

  return (
    <div className="space-y-6">
      {/* Encabezado y selector de vista */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Stock de Armazones, Etiquetas de Código de Barras y Accesorios
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Generador Code-128 SVG, compresor de fotos WebP para Firebase Spark y punto de venta rápida de mostrador
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('frames')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'frames'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Glasses className="w-3.5 h-3.5" />
            Stock Armazones ({frames.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('accessories')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'accessories'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Accesorios y Venta Rápida
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('labels')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'labels'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir Etiquetas Código de Barras
          </button>
        </div>
      </div>

      {/* PESTAÑA 1: STOCK DE ARMAZONES */}
      {activeTab === 'frames' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Formulario Alta Armazón */}
          <form
            onSubmit={handleSaveFrame}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Ingresar Nuevo Armazón</h3>
                <span className="text-slate-500 font-mono">
                  Próximo código: {nextFrameBarcode()}
                </span>
              </div>
              <BarcodeSvg code={nextFrameBarcode()} height={26} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Marca *</label>
                <input
                  type="text"
                  required
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  placeholder="Ej. Ray-Ban"
                  className="w-full border border-slate-300 rounded px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Modelo / Color</label>
                <input
                  type="text"
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  placeholder="Ej. RB5154 Havana"
                  className="w-full border border-slate-300 rounded px-2.5 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Material</label>
                <select
                  value={material}
                  onChange={(e) => setMaterial(e.target.value as FrameMaterial)}
                  className="w-full border border-slate-300 rounded px-2 py-2 bg-white"
                >
                  {FRAME_MATERIALS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipo Montaje</label>
                <select
                  value={tipoMontaje}
                  onChange={(e) => setTipoMontaje(e.target.value as FrameMountType)}
                  className="w-full border border-slate-300 rounded px-2 py-2 bg-white"
                >
                  {FRAME_MOUNTS.map((mt) => (
                    <option key={mt} value={mt}>
                      {mt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Precio ($)</label>
                <input
                  type="number"
                  value={precio}
                  onChange={(e) => setPrecio(Number(e.target.value))}
                  className="w-full font-mono border border-slate-300 rounded px-2.5 py-2"
                />
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-semibold text-slate-700 mb-1">Stock</label>
                  <input
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(Number(e.target.value))}
                    className="w-full font-mono border border-slate-300 rounded px-2.5 py-2"
                  />
                </div>
                <label className="flex items-center gap-1.5 pb-2 font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={esClipOn}
                    onChange={(e) => setEsClipOn(e.target.checked)}
                  />
                  <span>Clip-On</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Medidas Geométricas + Largo Patilla (mm)
              </label>
              <div className="grid grid-cols-5 gap-1.5 font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 block">Calibre</span>
                  <input
                    type="number"
                    value={calibreA}
                    onChange={(e) => setCalibreA(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-1.5 py-1.5"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Puente</span>
                  <input
                    type="number"
                    value={puenteDBL}
                    onChange={(e) => setPuenteDBL(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-1.5 py-1.5"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Altura</span>
                  <input
                    type="number"
                    value={alturaB}
                    onChange={(e) => setAlturaB(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-1.5 py-1.5"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Diag.</span>
                  <input
                    type="number"
                    value={diagonalED}
                    onChange={(e) => setDiagonalED(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-1.5 py-1.5"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Largo</span>
                  <input
                    type="number"
                    value={largoMm}
                    onChange={(e) => setLargoMm(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded px-1.5 py-1.5"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Fotografía (Compresor Canvas 320x240 WebP o URL)
              </label>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded cursor-pointer font-medium shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={fotoBase64}
                  onChange={(e) => setFotoBase64(e.target.value)}
                  placeholder="Pegar URL o subir archivo..."
                  className="w-full font-mono border border-slate-300 rounded px-2.5 py-2"
                />
              </div>
              {compressedSizeKb > 0 && (
                <div className="text-[11px] font-mono text-teal-700 mt-1">
                  ✓ Comprimida a WebP ({compressedSizeKb} KB &lt; 25 KB Plan Spark)
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md transition-colors"
            >
              <Plus className="w-4 h-4" />
              Guardar Armazón en Catálogo
            </button>
          </form>

          {/* Grilla de Armazones */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {frames.map((frm) => (
              <div
                key={frm.id}
                className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={frm.fotoBase64}
                    alt={frm.marca}
                    referrerPolicy="no-referrer"
                    className="w-24 h-16 object-cover rounded border border-slate-200 bg-slate-50 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm text-slate-900 truncate">
                        {frm.marca} · {frm.modelo}
                      </h4>
                      <button
                        type="button"
                        onClick={() => deleteFrame(frm.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Eliminar armazón"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-slate-600">
                      Material: <strong>{frm.material}</strong> ·{' '}
                      <strong>{frm.tipoMontaje || 'Aro Completo'}</strong>
                      {frm.esClipOn ? ' · Clip-On' : ''}
                    </div>
                    <div className="font-mono text-slate-500 text-[11px] mt-0.5">
                      Medidas: {frm.medidas.calibreA}□{frm.medidas.puenteDBL} · B:
                      {frm.medidas.alturaB} · ED:{frm.medidas.diagonalED} · L:
                      {frm.medidas.largoMm || 140} mm
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-mono font-bold text-slate-900">
                      {formatCurrency(frm.precio)}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-slate-500">Stock:</span>
                      <input
                        type="number"
                        min={0}
                        value={frm.stock}
                        onChange={(e) =>
                          addOrUpdateFrame({ ...frm, stock: Number(e.target.value) || 0 })
                        }
                        className="w-14 font-mono font-bold border border-slate-300 rounded px-1.5 py-0.5 text-center"
                      />
                    </div>
                  </div>
                  <BarcodeSvg code={frm.codigoBarras} height={28} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PESTAÑA 2: ACCESORIOS Y PUNTO DE VENTA RÁPIDA */}
      {activeTab === 'accessories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Punto de Venta Rápida */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleQuickSale}
              className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs"
            >
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <ShoppingBag className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Punto de Venta Rápida de Accesorios
                </h3>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Seleccionar Accesorio / Líquido
                </label>
                <select
                  value={selectedAccId}
                  onChange={(e) => setSelectedAccId(e.target.value)}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  {accessories.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre} — {formatCurrency(a.precio)} (Stock: {a.stock})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cantidad</label>
                  <input
                    type="number"
                    min={1}
                    value={saleQty}
                    onChange={(e) => setSaleQty(Number(e.target.value) || 1)}
                    className="w-full font-mono font-bold border border-slate-300 rounded-md px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Medio de Pago</label>
                  <select
                    value={saleMethod}
                    onChange={(e) => setSaleMethod(e.target.value as PaymentMethod)}
                    className="w-full border border-slate-300 rounded-md px-2.5 py-2 bg-white"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Cliente (Opcional)
                </label>
                <input
                  type="text"
                  value={saleClient}
                  onChange={(e) => setSaleClient(e.target.value)}
                  className="w-full border border-slate-300 rounded-md px-3 py-2"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold rounded-md transition-colors"
              >
                Registrar Venta y Descontar Stock
              </button>
            </form>

            {/* Alta de Nuevo Accesorio */}
            <form
              onSubmit={handleSaveNewAccessory}
              className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs"
            >
              <h4 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
                + Agregar Nuevo Accesorio al Inventario
              </h4>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nombre *</label>
                <input
                  type="text"
                  required
                  value={newAccNombre}
                  onChange={(e) => setNewAccNombre(e.target.value)}
                  placeholder="Ej. Líquido Multipropósito 360ml"
                  className="w-full border border-slate-300 rounded px-3 py-1.5"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Categoría</label>
                  <select
                    value={newAccCat}
                    onChange={(e) =>
                      setNewAccCat(e.target.value as AccessoryItem['categoria'])
                    }
                    className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
                  >
                    <option value="Líquidos y Limpieza">Líquidos y Limpieza</option>
                    <option value="Anteojos de Sol">Anteojos de Sol</option>
                    <option value="Material de Cirugía">Material de Cirugía</option>
                    <option value="Estuches">Estuches</option>
                    <option value="Cordones y Cadenas">Cordones y Cadenas</option>
                    <option value="Paños Microfibra">Paños Microfibra</option>
                    <option value="Otros">Otros</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Precio ($)</label>
                  <input
                    type="number"
                    value={newAccPrecio}
                    onChange={(e) => setNewAccPrecio(Number(e.target.value))}
                    className="w-full font-mono border border-slate-300 rounded px-2 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stock</label>
                  <input
                    type="number"
                    value={newAccStock}
                    onChange={(e) => setNewAccStock(Number(e.target.value))}
                    className="w-full font-mono border border-slate-300 rounded px-2 py-1.5"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-md"
              >
                Crear Accesorio
              </button>
            </form>
          </div>

          {/* Tabla de Accesorios y Ventas Recientes */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Catálogo de Accesorios y Stock Actual
                </h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4">Código</th>
                    <th className="py-2.5 px-4">Accesorio</th>
                    <th className="py-2.5 px-4">Categoría</th>
                    <th className="py-2.5 px-4 text-right">Precio</th>
                    <th className="py-2.5 px-4 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {accessories.map((acc) => (
                    <tr key={acc.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-slate-600">
                        {acc.codigoBarras}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">
                        {acc.nombre}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{acc.categoria}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold">
                        {formatCurrency(acc.precio)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold">
                        <span className={acc.stock <= 5 ? 'text-rose-600' : 'text-slate-900'}>
                          {acc.stock} u.
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Últimas Ventas Rápidas de Accesorios ({accessorySales.length})
                </h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4">Fecha</th>
                    <th className="py-2.5 px-4">Producto</th>
                    <th className="py-2.5 px-4">Cliente / Pago</th>
                    <th className="py-2.5 px-4 text-right">Cant.</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {accessorySales.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 px-4 font-mono text-slate-600">{s.fecha}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{s.nombre}</td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {s.clienteNombre} · {s.formaPago}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono">{s.cantidad}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-teal-800">
                        {formatCurrency(s.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: PLANCHA DE ETIQUETAS DE CÓDIGO DE BARRAS PARA IMPRIMIR */}
      {activeTab === 'labels' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Plancha Imprimible de Etiquetas de Código de Barras (Code-128 SVG)
              </h3>
              <p className="text-xs text-slate-500">
                Lista para imprimir en papel autoadhesivo para exhibidor de armazones y accesorios
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-md"
            >
              <Printer className="w-4 h-4" />
              Imprimir Etiquetas
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {frames.map((frm) => (
              <div
                key={frm.id}
                className="border border-slate-300 rounded p-3 text-center flex flex-col items-center justify-center bg-white"
              >
                <div className="text-xs font-bold text-slate-900 truncate max-w-full">
                  {frm.marca} {frm.modelo}
                </div>
                <div className="text-[10px] font-mono text-slate-500 mb-1">
                  {frm.material} · {frm.medidas.calibreA}□{frm.medidas.puenteDBL} ·{' '}
                  {formatCurrency(frm.precio)}
                </div>
                <BarcodeSvg code={frm.codigoBarras} height={32} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
