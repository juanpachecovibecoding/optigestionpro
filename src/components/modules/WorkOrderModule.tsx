import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  Calendar,
  Check,
  Clock,
  Eye,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useOptical } from '../../context/OpticalContext';
import {
  Client,
  EyePrescription,
  Frame,
  FrameMaterial,
  FrameMeasurements,
  LensTreatment,
  PaymentMethod,
  RefractiveIndex,
  Sexo,
  WorkOrder,
} from '../../types/optical';
import {
  calculateEstimatedThickness,
  compressImageToBase64,
  createFrameSvgDataUri,
  evaluateLensCompatibility,
  formatCurrency,
  formatDiopter,
} from '../../utils/optics';
import { BarcodeSvg } from '../BarcodeSvg';
import { LensThicknessPreviewSvg } from '../LensThicknessPreviewSvg';
import { WorkOrderReceiptModal } from '../WorkOrderReceiptModal';

const ALL_TREATMENTS: LensTreatment[] = [
  'Antirreflex',
  'Filtro Azul (Blue Cut)',
  'Fotocromático',
  'Hidrofóbico',
  'Polarizado',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Transferencia',
  'Tarjeta Débito',
  'Tarjeta Crédito',
  'QR / MercadoPago',
];

const FRAME_MATERIALS: FrameMaterial[] = [
  'Acetato',
  'Metal',
  'Titanio',
  'TR90',
  'Inyectado',
  'Madera',
];

export const WorkOrderModule: React.FC = () => {
  const {
    clients,
    frames,
    lenses,
    insurances,
    nextOTNumber,
    nextFrameBarcode,
    addOrUpdateFrame,
    createWorkOrder,
  } = useOptical();

  // 1. Datos Personales
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [nombre, setNombre] = useState('');
  const [dni, setDni] = useState('');
  const [telefono, setTelefono] = useState('');
  const [edad, setEdad] = useState<number>(35);
  const [sexo, setSexo] = useState<Sexo>('F');

  // 2. Graduación y Medidas Pupila
  const [od, setOd] = useState<EyePrescription>({
    esferico: -2.25,
    cilindrico: -0.75,
    eje: 180,
    adicion: 0,
  });
  const [oi, setOi] = useState<EyePrescription>({
    esferico: -2.5,
    cilindrico: -1.0,
    eje: 170,
    adicion: 0,
  });
  const [di, setDi] = useState<number>(62);
  const [ap, setAp] = useState<number>(21);

  // 3. Armazón y Medidas Box
  const [frameQuery, setFrameQuery] = useState('');
  const [selectedFrameId, setSelectedFrameId] = useState<string>(frames[0]?.id || '');
  const [medidas, setMedidas] = useState<FrameMeasurements>(
    frames[0]?.medidas || { calibreA: 51, puenteDBL: 21, alturaB: 39, diagonalED: 54 }
  );

  // Modal rápido "+ Nuevo Armazón"
  const [showNewFrameModal, setShowNewFrameModal] = useState(false);
  const [newFrameMarca, setNewFrameMarca] = useState('');
  const [newFrameModelo, setNewFrameModelo] = useState('');
  const [newFrameMaterial, setNewFrameMaterial] = useState<FrameMaterial>('Acetato');
  const [newFramePrecio, setNewFramePrecio] = useState<number>(115000);
  const [newFrameStock, setNewFrameStock] = useState<number>(5);
  const [newFrameMedidas, setNewFrameMedidas] = useState<FrameMeasurements>({
    calibreA: 52,
    puenteDBL: 18,
    alturaB: 40,
    diagonalED: 55,
  });
  const [newFramePhotoBase64, setNewFramePhotoBase64] = useState<string>('');
  const [newFramePhotoSizeKb, setNewFramePhotoSizeKb] = useState<number>(0);

  // 4. Producto (Cristales / Lentes de Contacto) y Tratamientos
  const [onlyContactLenses, setOnlyContactLenses] = useState<boolean>(false);
  const [selectedTreatments, setSelectedTreatments] = useState<LensTreatment[]>([
    'Antirreflex',
    'Filtro Azul (Blue Cut)',
  ]);
  const [selectedLensId, setSelectedLensId] = useState<string>('lens-mid-156-blue');
  const [showBlockedLenses, setShowBlockedLenses] = useState<boolean>(true);

  // 6. Obra Social
  const [obraSocialId, setObraSocialId] = useState<string>('os-osde');
  const [planId, setPlanId] = useState<string>('plan-osde-310');
  const [numeroAfiliado, setNumeroAfiliado] = useState<string>('');

  // 7. Facturación y Entrega
  const [dejaSena, setDejaSena] = useState<boolean>(true);
  const [montoSena, setMontoSena] = useState<number>(80000);
  const [formaPago, setFormaPago] = useState<PaymentMethod>('Transferencia');
  const [fechaRetiro, setFechaRetiro] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return d.toISOString().split('T')[0];
  });
  const [horaRetiro, setHoraRetiro] = useState<string>('17:30');

  // Comprobante generado y avisos
  const [createdOrderForPrint, setCreatedOrderForPrint] = useState<WorkOrder | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Autocompletado de clientes existentes
  const matchingClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return [];
    return clients.filter(
      (c) => c.nombre.toLowerCase().includes(q) || c.dni.toLowerCase().includes(q)
    );
  }, [clients, clientSearch]);

  const handleSelectExistingClient = (client: Client) => {
    setSelectedClientId(client.id);
    setNombre(client.nombre);
    setDni(client.dni);
    setTelefono(client.telefono);
    setEdad(client.edad);
    setSexo(client.sexo);
    if (client.obraSocialId) {
      setObraSocialId(client.obraSocialId);
      setPlanId(client.planId || '');
      setNumeroAfiliado(client.numeroAfiliado || '');
    }
    setClientSearch('');
  };

  // Armazón seleccionado
  const selectedFrame = useMemo(
    () => frames.find((f) => f.id === selectedFrameId) || null,
    [frames, selectedFrameId]
  );

  const filteredFrames = useMemo(() => {
    const q = frameQuery.trim().toLowerCase();
    if (!q) return frames;
    return frames.filter(
      (f) =>
        f.codigoBarras.toLowerCase().includes(q) ||
        f.marca.toLowerCase().includes(q) ||
        f.modelo.toLowerCase().includes(q) ||
        f.material.toLowerCase().includes(q)
    );
  }, [frames, frameQuery]);

  const handleSelectFrame = (frame: Frame) => {
    setSelectedFrameId(frame.id);
    setMedidas({ ...frame.medidas });
  };

  // Evaluación estricta de compatibilidad de cada cristal del catálogo
  const evaluatedLenses = useMemo(() => {
    return lenses.map((lens) => ({
      lens,
      evaluation: evaluateLensCompatibility(
        lens,
        od,
        oi,
        selectedTreatments,
        onlyContactLenses
      ),
    }));
  }, [lenses, od, oi, selectedTreatments, onlyContactLenses]);

  const compatibleLenses = useMemo(
    () => evaluatedLenses.filter((item) => item.evaluation.compatible).map((item) => item.lens),
    [evaluatedLenses]
  );

  const incompatibleLenses = useMemo(
    () => evaluatedLenses.filter((item) => !item.evaluation.compatible),
    [evaluatedLenses]
  );

  // Si el cristal seleccionado queda fuera de rango al cambiar la graduación, auto-seleccionar el primero compatible
  const activeLens = useMemo(() => {
    const current = compatibleLenses.find((l) => l.id === selectedLensId);
    if (current) return current;
    return compatibleLenses[0] || null;
  }, [compatibleLenses, selectedLensId]);

  const toggleTreatment = (t: LensTreatment) => {
    setSelectedTreatments((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
  };

  // Cuando el usuario hace clic en un botón de índice en el simulador SVG, buscar un cristal compatible de ese índice
  const handleSelectIndexFromSimulator = (targetIndex: RefractiveIndex) => {
    const match = compatibleLenses.find((l) => l.indice === targetIndex);
    if (match) {
      setSelectedLensId(match.id);
    }
  };

  // Cálculo de Obra Social y Facturación en vivo
  const selectedInsurance = useMemo(
    () => insurances.find((i) => i.id === obraSocialId) || null,
    [insurances, obraSocialId]
  );

  const selectedPlan = useMemo(
    () => selectedInsurance?.planes.find((p) => p.id === planId) || null,
    [selectedInsurance, planId]
  );

  const framePrice = onlyContactLenses ? 0 : selectedFrame?.precio || 0;
  const treatmentExtra = selectedTreatments.length * 8500;
  const lensPrice = activeLens ? activeLens.precioBase + treatmentExtra : 0;
  const subtotal = framePrice + lensPrice;

  const descuentoOS = useMemo(() => {
    if (!selectedPlan) return 0;
    const descCristal = (lensPrice * selectedPlan.porcentajeDescuentoCristales) / 100;
    const descArmazon = (framePrice * selectedPlan.porcentajeDescuentoArmazon) / 100;
    const totalPorcentual = descCristal + descArmazon;
    if (selectedPlan.montoFijoCobertura > 0) {
      return Math.min(subtotal, Math.round(totalPorcentual + selectedPlan.montoFijoCobertura));
    }
    return Math.min(subtotal, Math.round(totalPorcentual));
  }, [selectedPlan, lensPrice, framePrice, subtotal]);

  const totalNeto = Math.max(0, subtotal - descuentoOS);
  const effectiveSena = dejaSena ? Math.min(totalNeto, Math.max(0, Number(montoSena) || 0)) : 0;
  const saldoPendiente = Math.max(0, totalNeto - effectiveSena);

  // Compresión de foto para "+ Nuevo Armazón"
  const handleNewFrameImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { base64, sizeKb } = await compressImageToBase64(file);
      setNewFramePhotoBase64(base64);
      setNewFramePhotoSizeKb(sizeKb);
    } catch (err) {
      console.warn('Error al comprimir imagen:', err);
    }
  };

  const handleSaveNewFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFrameMarca.trim()) return;
    const generatedCode = nextFrameBarcode();
    const newFrame: Frame = {
      id: `frm-${Date.now()}`,
      codigoBarras: generatedCode,
      marca: newFrameMarca.trim(),
      modelo: newFrameModelo.trim() || 'Colección Óptica',
      material: newFrameMaterial,
      fotoBase64:
        newFramePhotoBase64 ||
        createFrameSvgDataUri(newFrameMarca.trim(), newFrameMaterial, '#0f766e'),
      medidas: { ...newFrameMedidas },
      precio: Number(newFramePrecio) || 95000,
      stock: Number(newFrameStock) || 1,
    };
    await addOrUpdateFrame(newFrame);
    handleSelectFrame(newFrame);
    setShowNewFrameModal(false);
    setNewFrameMarca('');
    setNewFrameModelo('');
    setNewFramePhotoBase64('');
  };

  const handleCreateWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!nombre.trim() || !dni.trim()) {
      setFormError('Por favor completa el Nombre y DNI del paciente en la sección 1.');
      return;
    }
    if (!activeLens) {
      setFormError(
        'No hay un cristal compatible seleccionado. Ajusta los tratamientos o verifica el rango óptico.'
      );
      return;
    }
    if (!fechaRetiro || !horaRetiro) {
      setFormError('Por favor indica el Día y Hora de retiro en la sección 7.');
      return;
    }

    const clientId = selectedClientId || `cli-${Date.now()}`;
    const clientRecord: Client = {
      id: clientId,
      nombre: nombre.trim(),
      dni: dni.trim(),
      telefono: telefono.trim() || 'Sin teléfono',
      edad: Number(edad) || 35,
      sexo,
      obraSocialId: obraSocialId || '',
      planId: planId || '',
      numeroAfiliado: numeroAfiliado.trim(),
      createdAt: new Date().toISOString(),
    };

    const grosorEstimado = calculateEstimatedThickness(
      od,
      oi,
      medidas,
      di,
      activeLens.indice
    );

    const newOrder: WorkOrder = {
      id: `ot-${nextOTNumber}`,
      numeroOT: nextOTNumber,
      fechaCreacion: new Date().toISOString(),
      cliente: {
        clienteId: clientRecord.id,
        nombre: clientRecord.nombre,
        dni: clientRecord.dni,
        telefono: clientRecord.telefono,
        edad: clientRecord.edad,
        sexo: clientRecord.sexo,
      },
      graduacion: {
        od: { ...od },
        oi: { ...oi },
        di: Number(di) || 62,
        ap: Number(ap) || 21,
      },
      armazon:
        onlyContactLenses || !selectedFrame
          ? {
              frameId: '',
              marca: onlyContactLenses ? 'No Aplica (Lentes de Contacto)' : 'Armazón Propio Paciente',
              material: 'Acetato',
              codigoBarras: 'ARM-PROPIO',
              medidas: { ...medidas },
              precio: 0,
            }
          : {
              frameId: selectedFrame.id,
              marca: `${selectedFrame.marca} ${selectedFrame.modelo}`,
              material: selectedFrame.material,
              codigoBarras: selectedFrame.codigoBarras,
              medidas: { ...medidas },
              precio: selectedFrame.precio,
            },
      productoCristal: {
        lensId: activeLens.id,
        nombre: activeLens.nombre,
        tipo: activeLens.tipo,
        material: activeLens.material,
        indice: activeLens.indice,
        tratamientosSeleccionados: [...selectedTreatments],
        esLenteContacto: activeLens.tipo === 'Lente de Contacto',
        precio: lensPrice,
      },
      grosorEstimado,
      obraSocial: {
        obraSocialId: selectedInsurance?.id || '',
        nombreOS: selectedInsurance?.nombre || 'Particular (Sin Obra Social)',
        planId: selectedPlan?.id || '',
        planNombre: selectedPlan?.nombrePlan || '',
        numeroAfiliado: numeroAfiliado.trim(),
        descuentoAplicado: descuentoOS,
      },
      facturacion: {
        subtotal,
        descuentoOS,
        total: totalNeto,
        dejaSena,
        montoSena: effectiveSena,
        formaPago,
        saldoPendiente,
      },
      entrega: {
        fechaRetiro,
        horaRetiro,
        estado: 'En Taller',
      },
    };

    await createWorkOrder(newOrder, clientRecord);
    setCreatedOrderForPrint(newOrder);
  };

  return (
    <div className="space-y-6">
      {/* Encabezado de O.T. */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg p-5">
        <div>
          <div className="text-xs font-mono text-teal-700 font-semibold">
            LIBRO RECETARIO · PRÓXIMO FOLIO OFICIAL #{nextOTNumber}
          </div>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Carga Guiada de Orden de Trabajo (O.T.)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Validación dióptrica en tiempo real, cálculo sagital de espesor y liquidación automática de Obra Social
          </p>
        </div>

        {/* Buscador rápido de paciente */}
        <div className="relative w-full sm:w-80">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              placeholder="Autocompletar paciente por DNI o Nombre..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-teal-600 bg-slate-50"
            />
          </div>
          {matchingClients.length > 0 && (
            <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100">
              {matchingClients.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectExistingClient(c)}
                  className="w-full text-left px-3 py-2 hover:bg-teal-50 text-xs flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{c.nombre}</div>
                    <div className="text-slate-500 font-mono">
                      DNI {c.dni} · {c.edad} años
                    </div>
                  </div>
                  <span className="text-teal-700 font-medium">Cargar Ficha</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {formError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-900 text-xs font-medium flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleCreateWorkOrder} className="space-y-6">
        {/* SECCIÓN 1: DATOS PERSONALES */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              01. Datos Personales del Paciente
            </h3>
            {selectedClientId && (
              <span className="text-xs text-teal-700 font-medium flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5" />
                Paciente registrado vinculado
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Nombre y Apellido *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Martina Gómez Alcorta"
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">DNI *</label>
              <input
                type="text"
                required
                value={dni}
                onChange={(e) => {
                  const val = e.target.value;
                  setDni(val);
                  const exact = clients.find((c) => c.dni === val.trim());
                  if (exact) handleSelectExistingClient(exact);
                }}
                placeholder="Ej. 36482910"
                className="w-full font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Teléfono / WhatsApp</label>
              <input
                type="text"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="11-5489-3210"
                className="w-full font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Edad</label>
                <input
                  type="number"
                  min={1}
                  max={115}
                  value={edad}
                  onChange={(e) => setEdad(Number(e.target.value))}
                  className="w-full font-mono border border-slate-300 rounded-md px-2.5 py-2 focus:outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Sexo</label>
                <select
                  value={sexo}
                  onChange={(e) => setSexo(e.target.value as Sexo)}
                  className="w-full border border-slate-300 rounded-md px-2 py-2 bg-white focus:outline-none focus:border-teal-600"
                >
                  <option value="F">F</option>
                  <option value="M">M</option>
                  <option value="X">X</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 2: GRADUACIÓN Y MEDIDAS (DI / AP y Medidas Armazón) */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                02. Receta Óptica (Graduación OD / OI) y Centrado Pupilar (DI / AP)
              </h3>
              <p className="text-xs text-slate-500">
                Pasos calibrados de 0.25 D. Al modificar valores se recalcula el filtro de cristales y el espesor sagital.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOd({ esferico: -2.0, cilindrico: -0.5, eje: 180, adicion: 0 });
                  setOi({ esferico: -2.25, cilindrico: -0.75, eje: 170, adicion: 0 });
                }}
                className="px-2.5 py-1 border border-slate-200 rounded hover:bg-slate-50 text-slate-600"
              >
                Ejemplo Miopía Leve
              </button>
              <button
                type="button"
                onClick={() => {
                  setOd({ esferico: -7.5, cilindrico: -2.75, eje: 175, adicion: 0 });
                  setOi({ esferico: -8.25, cilindrico: -3.25, eje: 10, adicion: 0 });
                }}
                className="px-2.5 py-1 border border-slate-200 rounded hover:bg-slate-50 text-slate-600"
              >
                Ejemplo Miopía Alta (Filtra Alto Índice)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Tabla OD y OI */}
            <div className="lg:col-span-8 space-y-3">
              {/* OJO DERECHO (OD) */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-center p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
                <div className="col-span-2 sm:col-span-1">
                  <span className="font-bold text-slate-900 block">Ojo Derecho (OD)</span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {formatDiopter(od.esferico)} / {formatDiopter(od.cilindrico)} x {od.eje}°
                  </span>
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Esférico (D)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="-25"
                    max="20"
                    value={od.esferico}
                    onChange={(e) => setOd({ ...od, esferico: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono font-semibold border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Cilíndrico (D)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="-10"
                    max="10"
                    value={od.cilindrico}
                    onChange={(e) => setOd({ ...od, cilindrico: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono font-semibold border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Eje (0° - 180°)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="180"
                    value={od.eje}
                    onChange={(e) =>
                      setOd({
                        ...od,
                        eje: Math.min(180, Math.max(0, parseInt(e.target.value, 10) || 0)),
                      })
                    }
                    className="w-full font-mono border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Adición (+D)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    max="4"
                    value={od.adicion || 0}
                    onChange={(e) => setOd({ ...od, adicion: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
              </div>

              {/* OJO IZQUIERDO (OI) */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-center p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
                <div className="col-span-2 sm:col-span-1">
                  <span className="font-bold text-slate-900 block">Ojo Izquierdo (OI)</span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {formatDiopter(oi.esferico)} / {formatDiopter(oi.cilindrico)} x {oi.eje}°
                  </span>
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Esférico (D)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="-25"
                    max="20"
                    value={oi.esferico}
                    onChange={(e) => setOi({ ...oi, esferico: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono font-semibold border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Cilíndrico (D)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="-10"
                    max="10"
                    value={oi.cilindrico}
                    onChange={(e) => setOi({ ...oi, cilindrico: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono font-semibold border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Eje (0° - 180°)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="180"
                    value={oi.eje}
                    onChange={(e) =>
                      setOi({
                        ...oi,
                        eje: Math.min(180, Math.max(0, parseInt(e.target.value, 10) || 0)),
                      })
                    }
                    className="w-full font-mono border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">Adición (+D)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    max="4"
                    value={oi.adicion || 0}
                    onChange={(e) => setOi({ ...oi, adicion: parseFloat(e.target.value) || 0 })}
                    className="w-full font-mono border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
              </div>
            </div>

            {/* DI / AP y Medidas Box del Armazón */}
            <div className="lg:col-span-4 border border-slate-200 rounded-md p-3.5 bg-slate-50/60 flex flex-col justify-between text-xs space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    DI (Dist. Interpupilar mm)
                  </label>
                  <input
                    type="number"
                    min={45}
                    max={80}
                    value={di}
                    onChange={(e) => setDi(Number(e.target.value) || 62)}
                    className="w-full font-mono font-bold text-teal-800 border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    AP (Altura Pupilar mm)
                  </label>
                  <input
                    type="number"
                    min={12}
                    max={38}
                    value={ap}
                    onChange={(e) => setAp(Number(e.target.value) || 21)}
                    className="w-full font-mono font-bold text-teal-800 border border-slate-300 bg-white rounded px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-2.5">
                <div className="font-semibold text-slate-700 mb-2">
                  Medidas Geométricas del Armazón (Sistema Boxing mm)
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500">Calibre A</label>
                    <input
                      type="number"
                      value={medidas.calibreA}
                      onChange={(e) =>
                        setMedidas({ ...medidas, calibreA: Number(e.target.value) || 52 })
                      }
                      className="w-full font-mono border border-slate-300 bg-white rounded px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">Puente DBL</label>
                    <input
                      type="number"
                      value={medidas.puenteDBL}
                      onChange={(e) =>
                        setMedidas({ ...medidas, puenteDBL: Number(e.target.value) || 18 })
                      }
                      className="w-full font-mono border border-slate-300 bg-white rounded px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">Altura B</label>
                    <input
                      type="number"
                      value={medidas.alturaB}
                      onChange={(e) =>
                        setMedidas({ ...medidas, alturaB: Number(e.target.value) || 38 })
                      }
                      className="w-full font-mono border border-slate-300 bg-white rounded px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">Diag. ED</label>
                    <input
                      type="number"
                      value={medidas.diagonalED}
                      onChange={(e) =>
                        setMedidas({ ...medidas, diagonalED: Number(e.target.value) || 55 })
                      }
                      className="w-full font-mono border border-slate-300 bg-white rounded px-2 py-1"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 3: ARMAZÓN (Con lector de Código de Barras y Alta Rápida) */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                03. Selección de Armazón (Buscador por Código de Barras / Marca / Material)
              </h3>
              <p className="text-xs text-slate-500">
                Al elegir un armazón del inventario se autocompletan sus medidas (A, DBL, B, ED) y su precio.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewFrameModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              + Nuevo Armazón (Genera Código Automático)
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Buscador y grilla de armazones */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative">
                <Barcode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={frameQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFrameQuery(val);
                    const exactBarcode = frames.find(
                      (f) => f.codigoBarras.toLowerCase() === val.trim().toLowerCase()
                    );
                    if (exactBarcode) handleSelectFrame(exactBarcode);
                  }}
                  placeholder="Escanear Código de Barras (ej. ARM-000101) o buscar por Marca / Material..."
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {filteredFrames.map((frm) => {
                  const isSelected = frm.id === selectedFrameId && !onlyContactLenses;
                  return (
                    <button
                      key={frm.id}
                      type="button"
                      onClick={() => {
                        setOnlyContactLenses(false);
                        handleSelectFrame(frm);
                      }}
                      className={`text-left p-2.5 rounded-md border transition-colors flex items-center gap-3 ${
                        isSelected
                          ? 'border-teal-600 bg-teal-50/50'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <img
                        src={frm.fotoBase64}
                        alt={`${frm.marca} ${frm.modelo}`}
                        referrerPolicy="no-referrer"
                        className="w-16 h-11 object-cover rounded border border-slate-200 bg-slate-50 shrink-0"
                      />
                      <div className="min-w-0 flex-1 text-xs">
                        <div className="font-semibold text-slate-900 truncate">
                          {frm.marca} · {frm.modelo}
                        </div>
                        <div className="text-slate-500 font-mono text-[11px]">
                          {frm.codigoBarras} · {frm.material}
                        </div>
                        <div className="flex items-center justify-between mt-0.5 font-mono">
                          <span className="font-bold text-slate-800">
                            {formatCurrency(frm.precio)}
                          </span>
                          <span className="text-[11px] text-slate-500">Stock: {frm.stock}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tarjeta de detalle del Armazón Seleccionado */}
            <div className="lg:col-span-5 border border-slate-200 rounded-lg p-4 bg-slate-50">
              {selectedFrame && !onlyContactLenses ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <img
                      src={selectedFrame.fotoBase64}
                      alt={selectedFrame.marca}
                      referrerPolicy="no-referrer"
                      className="w-28 h-20 object-cover rounded-md border border-slate-200 bg-white shrink-0"
                    />
                    <div className="text-xs space-y-1 flex-1">
                      <div className="font-bold text-sm text-slate-900">
                        {selectedFrame.marca} — {selectedFrame.modelo}
                      </div>
                      <div className="text-slate-600">
                        Material: <strong>{selectedFrame.material}</strong> · Stock disponible:{' '}
                        <strong className="font-mono">{selectedFrame.stock} u.</strong>
                      </div>
                      <div className="font-mono text-slate-500">
                        Medidas: {selectedFrame.medidas.calibreA}□{selectedFrame.medidas.puenteDBL}{' '}
                        · Alt B:{selectedFrame.medidas.alturaB}mm · ED:
                        {selectedFrame.medidas.diagonalED}mm
                      </div>
                      <div className="text-sm font-mono font-bold text-teal-800 pt-0.5">
                        {formatCurrency(selectedFrame.precio)}
                      </div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 font-mono">
                      Etiqueta Código de Barras SVG:
                    </span>
                    <BarcodeSvg code={selectedFrame.codigoBarras} height={30} />
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 py-6 text-center">
                  Modo Lentes de Contacto activo o sin armazón seleccionado.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* SECCIÓN 4: PRODUCTO (CRISTALES) CON FILTRO INTELIGENTE ESTRICTAMENTE VALIDADO */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  04. Producto (Cristales y Lentes) — Filtro Óptico Estrictamente Validado
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Regla activa: El sistema solo permite elegir productos cuyo rango esférico y cilíndrico soporte ambos ojos y admita los tratamientos seleccionados.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyContactLenses(false)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  !onlyContactLenses
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Cristales Oftálmicos
              </button>
              <button
                type="button"
                onClick={() => {
                  setOnlyContactLenses(true);
                  setSelectedTreatments(['Hidrofóbico']);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  onlyContactLenses
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Lentes de Contacto
              </button>
            </div>
          </div>

          {/* Selector de Tratamientos */}
          <div className="mb-4">
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Tratamientos Requeridos por el Paciente (+$8.500 c/u):
            </span>
            <div className="flex flex-wrap gap-2">
              {ALL_TREATMENTS.map((treatment) => {
                const active = selectedTreatments.includes(treatment);
                return (
                  <button
                    key={treatment}
                    type="button"
                    onClick={() => toggleTreatment(treatment)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    {treatment}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lista de Cristales HABILITADOS por la Receta */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-teal-800">
                Productos Compatibles Habilitados ({compatibleLenses.length} de {lenses.length})
              </span>
              <span className="font-mono text-slate-500">
                Receta actual: OD {formatDiopter(od.esferico)} ({formatDiopter(od.cilindrico)}) · OI{' '}
                {formatDiopter(oi.esferico)} ({formatDiopter(oi.cilindrico)})
              </span>
            </div>

            {compatibleLenses.length === 0 ? (
              <div className="p-4 border border-amber-300 bg-amber-50 rounded-md text-xs text-amber-900">
                Ningún cristal del catálogo estándar cubre simultáneamente esta graduación y combinación de tratamientos. Quita algún tratamiento incompatible o revisa los motivos de bloqueo abajo.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {compatibleLenses.map((lens) => {
                  const isChosen = activeLens?.id === lens.id;
                  return (
                    <button
                      key={lens.id}
                      type="button"
                      onClick={() => setSelectedLensId(lens.id)}
                      className={`text-left p-3.5 rounded-lg border transition-colors flex flex-col justify-between ${
                        isChosen
                          ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">{lens.nombre}</span>
                          <span className="font-mono text-xs font-bold text-teal-800 shrink-0">
                            n={lens.indice.toFixed(2)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {lens.tipo} · {lens.material}
                        </div>
                        <div className="text-[11px] font-mono text-slate-600 mt-1">
                          Rango Esf: [{formatDiopter(lens.rangoEsfericoMin)} a{' '}
                          {formatDiopter(lens.rangoEsfericoMax)}] · Cil máx:{' '}
                          {formatDiopter(lens.rangoCilindricoMax)}
                        </div>
                      </div>
                      <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-slate-900">
                          {formatCurrency(lens.precioBase)}
                        </span>
                        <span className="text-[11px] font-semibold text-teal-700">
                          {isChosen ? '✓ Seleccionado' : 'Elegir cristal'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Cristales Bloqueados por Rango Óptico o Tratamiento */}
            {incompatibleLenses.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowBlockedLenses(!showBlockedLenses)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                  {showBlockedLenses ? 'Ocultar' : 'Ver'} productos bloqueados por validación óptica (
                  {incompatibleLenses.length})
                </button>

                {showBlockedLenses && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-2.5">
                    {incompatibleLenses.map(({ lens, evaluation }) => (
                      <div
                        key={lens.id}
                        className="p-3 rounded-md border border-slate-200 bg-slate-100/70 opacity-75 cursor-not-allowed text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 text-slate-700">
                          <span className="font-semibold line-through">{lens.nombre}</span>
                          <span className="font-mono text-[11px]">n={lens.indice.toFixed(2)}</span>
                        </div>
                        <div className="mt-1.5 space-y-0.5">
                          {evaluation.reasons.map((reason, idx) => (
                            <div
                              key={idx}
                              className="text-[11px] text-rose-700 font-medium flex items-center gap-1"
                            >
                              <span>•</span>
                              <span>{reason}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* SECCIÓN 5: PREVISUALIZACIÓN (Índice - Grosor en ese marco) */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <Eye className="w-4 h-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">
              05. Previsualización Interactiva: Índice vs. Grosor en ese Marco
            </h3>
          </div>
          <LensThicknessPreviewSvg
            od={od}
            oi={oi}
            di={di}
            ap={ap}
            medidas={medidas}
            selectedIndex={activeLens?.indice || 1.56}
            onSelectIndexPreview={handleSelectIndexFromSimulator}
          />
        </section>

        {/* SECCIÓN 6 Y 7: OBRA SOCIAL + FACTURACIÓN Y CUÁNDO RETIRA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* SECCIÓN 6: OBRA SOCIAL */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                06. Obra Social y Cobertura Automática
              </h3>
              <p className="text-xs text-slate-500">
                Selecciona la Obra Social y el Plan para descontar automáticamente del subtotal.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Obra Social / Prepaga</label>
                <select
                  value={obraSocialId}
                  onChange={(e) => {
                    const newOsId = e.target.value;
                    setObraSocialId(newOsId);
                    const found = insurances.find((i) => i.id === newOsId);
                    setPlanId(found?.planes[0]?.id || '');
                  }}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white focus:outline-none focus:border-teal-600"
                >
                  <option value="">Particular (Sin Obra Social)</option>
                  {insurances.map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {selectedInsurance && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Plan de Cobertura</label>
                    <select
                      value={planId}
                      onChange={(e) => setPlanId(e.target.value)}
                      className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white focus:outline-none focus:border-teal-600"
                    >
                      {selectedInsurance.planes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombrePlan} ({p.porcentajeDescuentoCristales}% Crist. /{' '}
                          {p.porcentajeDescuentoArmazon}% Arm.)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Número de Credencial / Afiliado
                    </label>
                    <input
                      type="text"
                      value={numeroAfiliado}
                      onChange={(e) => setNumeroAfiliado(e.target.value)}
                      placeholder="Ej. 61-4920183-01"
                      className="w-full font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-teal-600"
                    />
                  </div>
                </>
              )}

              {selectedPlan && (
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-md space-y-1">
                  <div className="font-semibold text-teal-900">
                    Beneficio aplicado: {selectedInsurance?.nombre} — {selectedPlan.nombrePlan}
                  </div>
                  <div className="text-teal-800 font-mono text-[11px]">
                    • {selectedPlan.porcentajeDescuentoCristales}% s/ Cristales ·{' '}
                    {selectedPlan.porcentajeDescuentoArmazon}% s/ Armazón
                    {selectedPlan.montoFijoCobertura > 0
                      ? ` + Bono fijo ${formatCurrency(selectedPlan.montoFijoCobertura)}`
                      : ''}
                  </div>
                  <div className="text-sm font-mono font-bold text-teal-900 pt-1">
                    Bonificación O.S.: -{formatCurrency(descuentoOS)}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* SECCIÓN 7: FACTURACIÓN Y CUÁNDO RETIRA */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4">
            <div className="pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                07. Facturación, Seña y Compromiso de Entrega (Cuándo Retira)
              </h3>
              <p className="text-xs text-slate-500">
                Liquida el saldo pendiente de cobro y genera el comprobante foliado con código de barras.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Subtotal (Armazón + Cristal)</span>
                <span className="text-base font-bold text-slate-900 mt-0.5 block tabular-nums">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <div className="p-3 rounded-md bg-teal-50/70 border border-teal-200">
                <span className="text-teal-800 block">Descuento Obra Social</span>
                <span className="text-base font-bold text-teal-800 mt-0.5 block tabular-nums">
                  -{formatCurrency(descuentoOS)}
                </span>
              </div>
              <div className="p-3 rounded-md bg-slate-100 border border-slate-300">
                <span className="text-slate-700 font-semibold block">Total Neto a Pagar</span>
                <span className="text-base font-bold text-slate-900 mt-0.5 block tabular-nums">
                  {formatCurrency(totalNeto)}
                </span>
              </div>
            </div>

            {/* Seña y Forma de pago */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
              <div>
                <label className="flex items-center gap-2 font-semibold text-slate-800 mb-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dejaSena}
                    onChange={(e) => setDejaSena(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>¿Deja Seña al encargar?</span>
                </label>
                <input
                  type="number"
                  disabled={!dejaSena}
                  min={0}
                  max={totalNeto}
                  value={dejaSena ? montoSena : 0}
                  onChange={(e) => setMontoSena(Number(e.target.value))}
                  className="w-full font-mono font-bold border border-slate-300 rounded-md px-3 py-2 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Forma de Pago</label>
                <select
                  value={formaPago}
                  onChange={(e) => setFormaPago(e.target.value as PaymentMethod)}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-slate-900 text-white p-3 rounded-md font-mono">
                <span className="text-[11px] text-slate-300 block">SALDO PENDIENTE AL RETIRAR</span>
                <span className="text-xl font-bold text-teal-400 tabular-nums">
                  {formatCurrency(saldoPendiente)}
                </span>
              </div>
            </div>

            {/* Cuándo Retira: Día y Hora obligatorios */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 text-xs">
              <div>
                <label className="flex items-center gap-1.5 font-semibold text-slate-800 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-teal-700" />
                  <span>Cuándo Retira — Día de Entrega *</span>
                </label>
                <input
                  type="date"
                  required
                  value={fechaRetiro}
                  onChange={(e) => setFechaRetiro(e.target.value)}
                  className="w-full font-mono border border-slate-300 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 font-semibold text-slate-800 mb-1">
                  <Clock className="w-3.5 h-3.5 text-teal-700" />
                  <span>Cuándo Retira — Hora Estimada *</span>
                </label>
                <input
                  type="time"
                  required
                  value={horaRetiro}
                  onChange={(e) => setHoraRetiro(e.target.value)}
                  className="w-full font-mono border border-slate-300 rounded-md px-3 py-2"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-3 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-md shadow-xs transition-colors"
              >
                Guardar O.T. #{nextOTNumber} y Generar Comprobante Imprimible
              </button>
            </div>
          </section>
        </div>
      </form>

      {/* Modal Rápido: + Nuevo Armazón con Compresor WebP Canvas */}
      {showNewFrameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Alta Rápida de Armazón (Compresión WebP &lt; 25 KB)
                </h4>
                <p className="text-slate-500">
                  Código automático asignado: <strong className="font-mono">{nextFrameBarcode()}</strong>
                </p>
              </div>
              <BarcodeSvg code={nextFrameBarcode()} height={26} />
            </div>

            <form onSubmit={handleSaveNewFrame} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Marca *</label>
                  <input
                    type="text"
                    required
                    value={newFrameMarca}
                    onChange={(e) => setNewFrameMarca(e.target.value)}
                    placeholder="Ej. Ray-Ban"
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Modelo / Color</label>
                  <input
                    type="text"
                    value={newFrameModelo}
                    onChange={(e) => setNewFrameModelo(e.target.value)}
                    placeholder="Ej. Aviator Gold"
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Material</label>
                  <select
                    value={newFrameMaterial}
                    onChange={(e) => setNewFrameMaterial(e.target.value as FrameMaterial)}
                    className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
                  >
                    {FRAME_MATERIALS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Precio ($)</label>
                  <input
                    type="number"
                    value={newFramePrecio}
                    onChange={(e) => setNewFramePrecio(Number(e.target.value))}
                    className="w-full font-mono border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stock Inicial</label>
                  <input
                    type="number"
                    value={newFrameStock}
                    onChange={(e) => setNewFrameStock(Number(e.target.value))}
                    className="w-full font-mono border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-slate-600 mb-1">Calibre A</label>
                  <input
                    type="number"
                    value={newFrameMedidas.calibreA}
                    onChange={(e) =>
                      setNewFrameMedidas({ ...newFrameMedidas, calibreA: Number(e.target.value) })
                    }
                    className="w-full font-mono border border-slate-300 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Puente DBL</label>
                  <input
                    type="number"
                    value={newFrameMedidas.puenteDBL}
                    onChange={(e) =>
                      setNewFrameMedidas({ ...newFrameMedidas, puenteDBL: Number(e.target.value) })
                    }
                    className="w-full font-mono border border-slate-300 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Altura B</label>
                  <input
                    type="number"
                    value={newFrameMedidas.alturaB}
                    onChange={(e) =>
                      setNewFrameMedidas({ ...newFrameMedidas, alturaB: Number(e.target.value) })
                    }
                    className="w-full font-mono border border-slate-300 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Diag. ED</label>
                  <input
                    type="number"
                    value={newFrameMedidas.diagonalED}
                    onChange={(e) =>
                      setNewFrameMedidas({ ...newFrameMedidas, diagonalED: Number(e.target.value) })
                    }
                    className="w-full font-mono border border-slate-300 rounded px-2 py-1"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Foto del Armazón (Subir archivo para comprimir a 320x240 WebP o pegar URL)
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded cursor-pointer font-medium shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Subir Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNewFrameImageUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={newFramePhotoBase64}
                    onChange={(e) => setNewFramePhotoBase64(e.target.value)}
                    placeholder="O pegar URL / data:image/webp;base64..."
                    className="w-full font-mono border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
                {newFramePhotoSizeKb > 0 && (
                  <p className="text-[11px] text-teal-700 font-mono mt-1">
                    ✓ Imagen comprimida con Canvas a 320x240px WebP ({newFramePhotoSizeKb} KB — apta para Firestore Spark)
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewFrameModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-700 text-white font-semibold rounded-md"
                >
                  Guardar y Seleccionar Armazón
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Comprobante Imprimible de la O.T. */}
      <WorkOrderReceiptModal
        order={createdOrderForPrint}
        onClose={() => setCreatedOrderForPrint(null)}
      />
    </div>
  );
};
