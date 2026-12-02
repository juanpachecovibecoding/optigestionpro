import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
import { useOptical } from '../../context/OpticalContext';
import { SBODIO_EMISOR } from '../../data/seedData';
import {
  Client,
  EyePrescription,
  Frame,
  FrameMeasurements,
  IronInvoiceLine,
  LensCatalogItem,
  LensTreatment,
  PaymentMethod,
  RefractiveIndex,
  Sexo,
  WorkOrder,
} from '../../types/optical';
import {
  calculateEstimatedThickness,
  evaluateLensCompatibility,
  formatCurrency,
  formatDiopter,
} from '../../utils/optics';
import {
  ProductSelectorModalF1,
  SelectorInitialCategory,
} from '../iron/ProductSelectorModalF1';
import { LensThicknessPreviewSvg } from '../LensThicknessPreviewSvg';
import { WorkOrderReceiptModal } from '../WorkOrderReceiptModal';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Contado',
  'Efectivo',
  'Transferencia',
  'Tarjeta Débito',
  'Tarjeta Crédito',
  'QR / MercadoPago',
];

export const WorkOrderModule: React.FC = () => {
  const {
    clients,
    frames,
    lenses,
    insurances,
    accessories,
    nextOTNumber,
    nextLibroNumber,
    nextPaginaNumber,
    nextFrameBarcode,
    addOrUpdateFrame,
    createWorkOrder,
  } = useOptical();

  const { setFooterActions } = useIronShell();

  // 1. Cabecera Cliente + Obra Social + Libro/Página
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [nombre, setNombre] = useState<string>('');
  const [dni, setDni] = useState<string>('');
  const [telefono, setTelefono] = useState<string>('');
  const [direccion, setDireccion] = useState<string>('');
  const [edad, setEdad] = useState<number>(52);
  const [sexo, setSexo] = useState<Sexo>('F');

  const [obraSocialId, setObraSocialId] = useState<string>('os-iapos');
  const [planId, setPlanId] = useState<string>('plan-iapos-titular');
  const [numeroAfiliado, setNumeroAfiliado] = useState<string>('');
  const [libro, setLibro] = useState<number>(nextLibroNumber);
  const [pagina, setPagina] = useState<number>(nextPaginaNumber);
  const [puntoVenta, setPuntoVenta] = useState<string>(SBODIO_EMISOR.puntoVenta);
  const [obsGeneral, setObsGeneral] = useState<string>('');

  // Sincronizar próximo libro/página cuando avanza una orden
  useEffect(() => {
    setLibro(nextLibroNumber);
    setPagina(nextPaginaNumber);
  }, [nextLibroNumber, nextPaginaNumber]);

  // 2. Receta Óptica Compacta (OD / OI + DI / AP + Medidas Marco + Retiro)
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

  const [selectedFrameId, setSelectedFrameId] = useState<string>(frames[0]?.id || '');
  const [includeFrame, setIncludeFrame] = useState<boolean>(true);
  const [medidas, setMedidas] = useState<FrameMeasurements>(
    frames[0]?.medidas || { calibreA: 51, puenteDBL: 21, alturaB: 39, diagonalED: 54 }
  );

  // 3. Cristal, Tratamientos y Líneas Extra en la Grilla Verde
  const [onlyContactLenses, setOnlyContactLenses] = useState<boolean>(false);
  const [selectedTreatments, setSelectedTreatments] = useState<LensTreatment[]>([
    'Antirreflex',
    'Filtro Azul (Blue Cut)',
  ]);
  const [selectedLensId, setSelectedLensId] = useState<string>('lens-mid-156-blue');
  const [extraLines, setExtraLines] = useState<IronInvoiceLine[]>([]);
  const [selectedRowKey, setSelectedRowKey] = useState<string>('row-cristal');

  // 4. Facturación, Seña y Cuándo Retira
  const [dejaSena, setDejaSena] = useState<boolean>(true);
  const [montoSena, setMontoSena] = useState<number>(35000);
  const [formaPago, setFormaPago] = useState<PaymentMethod>('Contado');
  const [fechaRetiro, setFechaRetiro] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return d.toISOString().split('T')[0];
  });
  const [horaRetiro, setHoraRetiro] = useState<string>('17:30');

  // Modales auxiliares estilo IRON
  const [selectorOpen, setSelectorOpen] = useState<boolean>(false);
  const [selectorCategory, setSelectorCategory] =
    useState<SelectorInitialCategory>('rubros');
  const [clientModalOpen, setClientModalOpen] = useState<boolean>(false);
  const [clientSearchQuery, setClientSearchQuery] = useState<string>('');
  const [thicknessModalOpen, setThicknessModalOpen] = useState<boolean>(false);
  const [createdOrderForPrint, setCreatedOrderForPrint] = useState<WorkOrder | null>(null);
  const [formFeedback, setFormFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(
    null
  );

  const selectedFrame = useMemo(
    () => frames.find((f) => f.id === selectedFrameId) || null,
    [frames, selectedFrameId]
  );

  // Validación óptica en vivo del catálogo de cristales
  const compatibleLenses = useMemo(() => {
    return lenses.filter(
      (lens) =>
        evaluateLensCompatibility(lens, od, oi, selectedTreatments, onlyContactLenses)
          .compatible
    );
  }, [lenses, od, oi, selectedTreatments, onlyContactLenses]);

  const activeLens: LensCatalogItem | null = useMemo(() => {
    const current = compatibleLenses.find((l) => l.id === selectedLensId);
    if (current) return current;
    return compatibleLenses[0] || null;
  }, [compatibleLenses, selectedLensId]);

  const thickness = useMemo(
    () =>
      calculateEstimatedThickness(
        od,
        oi,
        medidas,
        di,
        activeLens?.indice || 1.56
      ),
    [od, oi, medidas, di, activeLens]
  );

  const selectedInsurance = useMemo(
    () => insurances.find((i) => i.id === obraSocialId) || null,
    [insurances, obraSocialId]
  );

  const selectedPlan = useMemo(
    () => selectedInsurance?.planes.find((p) => p.id === planId) || null,
    [selectedInsurance, planId]
  );

  // Construcción automática de los renglones de la grilla verde estilo IRON
  const gridLines: IronInvoiceLine[] = useMemo(() => {
    const rows: IronInvoiceLine[] = [];

    if (includeFrame && !onlyContactLenses && selectedFrame) {
      rows.push({
        id: 'row-armazon',
        codigo: '001',
        detalle: `ARMAZON ${selectedFrame.marca} ${selectedFrame.modelo} (${selectedFrame.material} · ${selectedFrame.codigoBarras})`,
        cantidad: 1,
        unitario: selectedFrame.precio,
        subtotal: selectedFrame.precio,
        ivaPorcentaje: 21,
        importeFinal: selectedFrame.precio,
        kind: 'armazon',
        refId: selectedFrame.id,
      });
    }

    if (activeLens) {
      rows.push({
        id: 'row-cristal',
        codigo: activeLens.codigoRubro || (onlyContactLenses ? '003' : '002'),
        detalle: `${activeLens.nombre} [n=${activeLens.indice.toFixed(2)} · OD ${formatDiopter(
          od.esferico
        )}/${formatDiopter(od.cilindrico)} · OI ${formatDiopter(oi.esferico)}/${formatDiopter(
          oi.cilindrico
        )}]`,
        cantidad: 1,
        unitario: activeLens.precioBase,
        subtotal: activeLens.precioBase,
        ivaPorcentaje: 21,
        importeFinal: activeLens.precioBase,
        kind: 'cristal',
        refId: activeLens.id,
      });
    }

    selectedTreatments.forEach((tr) => {
      rows.push({
        id: `row-trat-${tr}`,
        codigo: '006',
        detalle: `TRATAMIENTO CRISTAL: ${tr.toUpperCase()}`,
        cantidad: 1,
        unitario: 8500,
        subtotal: 8500,
        ivaPorcentaje: 21,
        importeFinal: 8500,
        kind: 'tratamiento',
        refId: tr,
      });
    });

    extraLines.forEach((line) => rows.push(line));
    return rows;
  }, [
    includeFrame,
    onlyContactLenses,
    selectedFrame,
    activeLens,
    od,
    oi,
    selectedTreatments,
    extraLines,
  ]);

  const framePrice =
    includeFrame && !onlyContactLenses && selectedFrame ? selectedFrame.precio : 0;
  const treatmentExtra = selectedTreatments.length * 8500;
  const lensPrice = activeLens ? activeLens.precioBase + treatmentExtra : 0;
  const extrasTotal = extraLines.reduce((acc, l) => acc + l.importeFinal, 0);
  const subtotal = framePrice + lensPrice + extrasTotal;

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
  const effectiveSena = dejaSena
    ? Math.min(totalNeto, Math.max(0, Number(montoSena) || 0))
    : 0;
  const saldoPendiente = Math.max(0, totalNeto - effectiveSena);

  const openSelector = useCallback((cat: SelectorInitialCategory) => {
    setSelectorCategory(cat);
    setSelectorOpen(true);
  }, []);

  const handleResetForm = useCallback(() => {
    setSelectedClientId('');
    setNombre('');
    setDni('');
    setTelefono('');
    setDireccion('');
    setNumeroAfiliado('');
    setObsGeneral('');
    setExtraLines([]);
    setIncludeFrame(true);
    setOnlyContactLenses(false);
    setFormFeedback(null);
  }, []);

  const handleDeleteSelectedLine = useCallback(() => {
    if (selectedRowKey === 'row-armazon') {
      setIncludeFrame(false);
      return;
    }
    if (selectedRowKey.startsWith('row-trat-')) {
      const trName = selectedRowKey.replace('row-trat-', '') as LensTreatment;
      setSelectedTreatments((prev) => prev.filter((t) => t !== trName));
      return;
    }
    if (selectedRowKey.startsWith('line-')) {
      setExtraLines((prev) => prev.filter((l) => l.id !== selectedRowKey));
    }
  }, [selectedRowKey]);

  const handleSaveOrder = useCallback(async () => {
    setFormFeedback(null);
    const finalName = nombre.trim() || '0 CONSUMIDOR FINAL';
    const finalDni = dni.trim() || '0';

    if (!activeLens && extraLines.length === 0) {
      setFormFeedback({
        type: 'error',
        text: 'No hay productos válidos en la grilla. Revisa el rango de graduación o pulsa + F1.',
      });
      return;
    }

    const clientId = selectedClientId || `cli-${Date.now()}`;
    const clientObj: Client = {
      id: clientId,
      nombre: finalName.toUpperCase(),
      dni: finalDni,
      telefono: telefono.trim() || '-',
      direccion: direccion.trim(),
      edad: Number(edad) || 40,
      sexo,
      obraSocialId,
      planId,
      numeroAfiliado: numeroAfiliado.trim(),
      createdAt: new Date().toISOString(),
    };

    const fallbackLens: LensCatalogItem = activeLens || lenses[0];

    const newOrder: WorkOrder = {
      id: `ot-${Date.now()}`,
      numeroOT: nextOTNumber,
      libro: Number(libro) || 160,
      pagina: Number(pagina) || nextPaginaNumber,
      puntoVenta,
      tipoComprobante: 'Orden de Trabajo / Factura B',
      obsGeneral: obsGeneral.trim(),
      renglones: gridLines,
      fechaCreacion: new Date().toISOString(),
      cliente: {
        clienteId: clientId,
        nombre: finalName.toUpperCase(),
        dni: finalDni,
        telefono: telefono.trim() || '-',
        direccion: direccion.trim(),
        edad: Number(edad) || 40,
        sexo,
      },
      graduacion: {
        od: { ...od },
        oi: { ...oi },
        di: Number(di) || 62,
        ap: Number(ap) || 21,
      },
      armazon:
        includeFrame && !onlyContactLenses && selectedFrame
          ? {
              frameId: selectedFrame.id,
              marca: selectedFrame.marca,
              modelo: selectedFrame.modelo,
              material: selectedFrame.material,
              codigoBarras: selectedFrame.codigoBarras,
              medidas: { ...medidas },
              precio: selectedFrame.precio,
            }
          : {
              frameId: '',
              marca: onlyContactLenses ? 'Lente de Contacto' : 'Armazón Propio Cliente',
              modelo: '',
              material: 'Acetato',
              codigoBarras: 'SIN-CARGO',
              medidas: { ...medidas },
              precio: 0,
            },
      productoCristal: {
        lensId: fallbackLens.id,
        nombre: fallbackLens.nombre,
        tipo: fallbackLens.tipo,
        material: fallbackLens.material,
        indice: fallbackLens.indice,
        tratamientosSeleccionados: [...selectedTreatments],
        esLenteContacto: onlyContactLenses,
        precio: lensPrice,
      },
      grosorEstimado: thickness,
      obraSocial: {
        obraSocialId,
        nombreOS: selectedInsurance?.nombre || 'CONSUMIDOR FINAL',
        planId,
        planNombre: selectedPlan?.nombrePlan || 'Particular',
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

    await createWorkOrder(newOrder, clientObj);
    setCreatedOrderForPrint(newOrder);
    handleResetForm();
    setFormFeedback({
      type: 'ok',
      text: `Orden de Trabajo #${newOrder.numeroOT} guardada en Libro ${newOrder.libro} / Pág. ${newOrder.pagina}.`,
    });
  }, [
    nombre,
    dni,
    telefono,
    direccion,
    edad,
    sexo,
    obraSocialId,
    planId,
    numeroAfiliado,
    libro,
    pagina,
    nextPaginaNumber,
    puntoVenta,
    obsGeneral,
    gridLines,
    selectedClientId,
    activeLens,
    extraLines,
    lenses,
    nextOTNumber,
    od,
    oi,
    di,
    ap,
    includeFrame,
    onlyContactLenses,
    selectedFrame,
    medidas,
    selectedTreatments,
    lensPrice,
    thickness,
    selectedInsurance,
    selectedPlan,
    descuentoOS,
    subtotal,
    totalNeto,
    dejaSena,
    effectiveSena,
    formaPago,
    saldoPendiente,
    fechaRetiro,
    horaRetiro,
    createWorkOrder,
    handleResetForm,
  ]);

  // Conectar la botonera inferior F1-F12 de IRON a esta pantalla
  useEffect(() => {
    setFooterActions({
      f1Label: 'F1 - Producto',
      f2Label: 'F2 - Nueva O.T.',
      f2Active: true,
      f11Label: 'F11 - Guardar',
      vistaPreviaLabel: 'Grosor Cristal',
      statusHint: `F1: Seleccionar Producto · F11: Guardar O.T. #${nextOTNumber}`,
      onF1Buscar: () => openSelector('rubros'),
      onF2Nuevo: handleResetForm,
      onF3Modificar: () => openSelector('cristales'),
      onF4Eliminar: handleDeleteSelectedLine,
      onF11Guardar: handleSaveOrder,
      onF12Cancelar: handleResetForm,
      onVistaPrevia: () => setThicknessModalOpen(true),
    });
  }, [
    setFooterActions,
    openSelector,
    handleResetForm,
    handleDeleteSelectedLine,
    handleSaveOrder,
    nextOTNumber,
  ]);

  const handleSelectClient = (c: Client) => {
    setSelectedClientId(c.id);
    setNombre(c.nombre);
    setDni(c.dni);
    setTelefono(c.telefono);
    setDireccion(c.direccion || '');
    setEdad(c.edad);
    setSexo(c.sexo);
    if (c.obraSocialId) {
      setObraSocialId(c.obraSocialId);
      setPlanId(c.planId);
      setNumeroAfiliado(c.numeroAfiliado);
    }
    setClientModalOpen(false);
  };

  const handleSelectFrame = (frm: Frame) => {
    setIncludeFrame(true);
    setSelectedFrameId(frm.id);
    setMedidas({ ...frm.medidas });
  };

  const handleSelectIndexFromSimulator = (targetIndex: RefractiveIndex) => {
    const match = compatibleLenses.find((l) => l.indice === targetIndex);
    if (match) {
      setSelectedLensId(match.id);
    }
  };

  const toggleTreatment = (t: LensTreatment) => {
    setSelectedTreatments((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
  };

  // Avanzar con tecla Enter entre inputs como en aplicaciones Windows clásicas
  const handleEnterAdvance = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter') return;
    const target = e.target as HTMLElement;
    if (target.tagName === 'BUTTON' || target.tagName === 'TEXTAREA') return;
    e.preventDefault();
    const form = e.currentTarget;
    const focusables = Array.from(
      form.querySelectorAll<HTMLElement>(
        'input:not([disabled]):not([type="hidden"]):not([type="file"]), select:not([disabled])'
      )
    );
    const idx = focusables.indexOf(target);
    if (idx >= 0 && idx < focusables.length - 1) {
      focusables[idx + 1].focus();
    }
  };

  const filteredModalClients = useMemo(() => {
    const q = clientSearchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        c.dni.toLowerCase().includes(q) ||
        c.numeroAfiliado.toLowerCase().includes(q)
    );
  }, [clients, clientSearchQuery]);

  return (
    <div className="h-full flex flex-col gap-1.5 min-h-0">
      {formFeedback && (
        <div
          className={`px-3 py-1 rounded-xs border text-xs font-semibold flex items-center justify-between shrink-0 ${
            formFeedback.type === 'ok'
              ? 'bg-emerald-100 border-emerald-500 text-emerald-950'
              : 'bg-rose-100 border-rose-500 text-rose-950'
          }`}
        >
          <span>{formFeedback.text}</span>
          <button type="button" onClick={() => setFormFeedback(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form
        onKeyDown={handleEnterAdvance}
        onSubmit={(e) => {
          e.preventDefault();
          handleSaveOrder();
        }}
        className="flex-1 flex flex-col gap-1.5 min-h-0"
      >
        {/* GROUPBOX 1: CLIENTE + OBRA SOCIAL + LIBRO/PÁGINA (Estilo exacto Captura 1 y 2) */}
        <section className="iron-groupbox px-2.5 py-2 shrink-0">
          <div className="flex flex-col lg:flex-row gap-2 items-stretch">
            {/* Botonera izquierda [Buscar] [Nuevo] igual a IRON */}
            <div className="flex lg:flex-col gap-1 shrink-0 lg:w-20 justify-center">
              <button
                type="button"
                onClick={() => setClientModalOpen(true)}
                className="iron-btn-primary text-xs py-1 px-2 flex items-center justify-center gap-1"
              >
                <Search className="w-3.5 h-3.5" />
                Buscar
              </button>
              <button
                type="button"
                onClick={handleResetForm}
                className="iron-btn-classic text-xs py-1 px-2 text-center"
              >
                Nuevo
              </button>
            </div>

            {/* Campos de Cliente y Obra Social */}
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-12 gap-x-2 gap-y-1.5 items-center text-xs">
              <div className="col-span-2 sm:col-span-4 flex items-center gap-1.5">
                <label className="font-bold text-slate-800 whitespace-nowrap w-20 text-right">
                  Razón Soc.:
                </label>
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="0 CONSUMIDOR FINAL / APELLIDO Y NOMBRE"
                  className="flex-1 iron-input font-semibold uppercase"
                />
              </div>

              <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                <label className="font-bold text-slate-800 whitespace-nowrap">Nro.Doc:</label>
                <input
                  type="text"
                  value={dni}
                  onChange={(e) => setDni(e.target.value)}
                  placeholder="DNI"
                  className="w-full iron-input font-mono"
                />
              </div>

              <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                <label className="font-bold text-slate-800 whitespace-nowrap">Teléf:</label>
                <input
                  type="text"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="342-..."
                  className="w-full iron-input font-mono"
                />
              </div>

              <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                <label className="font-bold text-slate-800 whitespace-nowrap">Edad/Sx:</label>
                <input
                  type="number"
                  min={1}
                  max={110}
                  value={edad}
                  onChange={(e) => setEdad(Number(e.target.value))}
                  className="w-14 iron-input font-mono text-center"
                />
                <select
                  value={sexo}
                  onChange={(e) => setSexo(e.target.value as Sexo)}
                  className="flex-1 iron-input px-1"
                >
                  <option value="F">F</option>
                  <option value="M">M</option>
                  <option value="X">X</option>
                </select>
              </div>

              <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                <label className="font-bold text-[#003366] whitespace-nowrap">Lib/Pág:</label>
                <input
                  type="number"
                  value={libro}
                  onChange={(e) => setLibro(Number(e.target.value))}
                  title="Número de Libro Recetario"
                  className="w-14 iron-input font-mono font-bold text-center"
                />
                <input
                  type="number"
                  value={pagina}
                  onChange={(e) => setPagina(Number(e.target.value))}
                  title="Número de Página"
                  className="w-14 iron-input font-mono font-bold text-center"
                />
              </div>

              {/* Fila 2: Obra Social, Plan, Nro Afiliado, Pto Venta, Observación */}
              <div className="col-span-2 sm:col-span-4 flex items-center gap-1.5">
                <label className="font-bold text-slate-800 whitespace-nowrap w-20 text-right">
                  Obra Social:
                </label>
                <select
                  value={obraSocialId}
                  onChange={(e) => {
                    const nextOs = e.target.value;
                    setObraSocialId(nextOs);
                    const found = insurances.find((i) => i.id === nextOs);
                    setPlanId(found?.planes[0]?.id || '');
                  }}
                  className="flex-1 iron-input font-semibold"
                >
                  <option value="">0 CONSUMIDOR FINAL (PARTICULAR)</option>
                  {insurances.map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-1 sm:col-span-3 flex items-center gap-1">
                <label className="font-bold text-slate-800 whitespace-nowrap">Plan:</label>
                <select
                  value={planId}
                  disabled={!selectedInsurance}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full iron-input"
                >
                  {!selectedInsurance ? (
                    <option value="">Sin descuento O.S.</option>
                  ) : (
                    selectedInsurance.planes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombrePlan} ({p.porcentajeDescuentoCristales}% Cr.)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                <label className="font-bold text-slate-800 whitespace-nowrap">Afiliado:</label>
                <input
                  type="text"
                  value={numeroAfiliado}
                  onChange={(e) => setNumeroAfiliado(e.target.value)}
                  placeholder="Credencial"
                  className="w-full iron-input font-mono"
                />
              </div>

              <div className="col-span-2 sm:col-span-3 flex items-center gap-1">
                <label className="font-bold text-slate-800 whitespace-nowrap">Obs:</label>
                <input
                  type="text"
                  value={obsGeneral}
                  onChange={(e) => setObsGeneral(e.target.value)}
                  placeholder="Observación taller / receta..."
                  className="w-full iron-input"
                />
              </div>
            </div>
          </div>
        </section>

        {/* GROUPBOX 2: RECETA ÓPTICA COMPACTA + MEDIDAS MARCO + CUÁNDO RETIRA */}
        <section className="iron-groupbox px-2.5 py-2 shrink-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-center text-xs">
            {/* Matriz OD / OI */}
            <div className="lg:col-span-5 space-y-1">
              <div className="grid grid-cols-9 gap-1 items-center font-bold text-[11px] text-slate-700">
                <span className="col-span-1 text-[#003366]">RECETA</span>
                <span className="col-span-2 text-center">Esférico</span>
                <span className="col-span-2 text-center">Cilíndrico</span>
                <span className="col-span-2 text-center">Eje (0-180°)</span>
                <span className="col-span-2 text-center">Adición</span>
              </div>

              {/* Ojo Derecho */}
              <div className="grid grid-cols-9 gap-1 items-center">
                <span className="col-span-1 font-mono font-bold text-slate-900 bg-slate-200 px-1.5 py-1 rounded-xs text-center">
                  OD
                </span>
                <input
                  type="number"
                  step="0.25"
                  value={od.esferico}
                  onChange={(e) => setOd({ ...od, esferico: parseFloat(e.target.value) || 0 })}
                  className="col-span-2 iron-input font-mono font-bold text-center"
                />
                <input
                  type="number"
                  step="0.25"
                  value={od.cilindrico}
                  onChange={(e) => setOd({ ...od, cilindrico: parseFloat(e.target.value) || 0 })}
                  className="col-span-2 iron-input font-mono font-bold text-center"
                />
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={od.eje}
                  onChange={(e) => setOd({ ...od, eje: parseInt(e.target.value, 10) || 0 })}
                  className="col-span-2 iron-input font-mono text-center"
                />
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  value={od.adicion || 0}
                  onChange={(e) => setOd({ ...od, adicion: parseFloat(e.target.value) || 0 })}
                  className="col-span-2 iron-input font-mono text-center"
                />
              </div>

              {/* Ojo Izquierdo */}
              <div className="grid grid-cols-9 gap-1 items-center">
                <span className="col-span-1 font-mono font-bold text-slate-900 bg-slate-200 px-1.5 py-1 rounded-xs text-center">
                  OI
                </span>
                <input
                  type="number"
                  step="0.25"
                  value={oi.esferico}
                  onChange={(e) => setOi({ ...oi, esferico: parseFloat(e.target.value) || 0 })}
                  className="col-span-2 iron-input font-mono font-bold text-center"
                />
                <input
                  type="number"
                  step="0.25"
                  value={oi.cilindrico}
                  onChange={(e) => setOi({ ...oi, cilindrico: parseFloat(e.target.value) || 0 })}
                  className="col-span-2 iron-input font-mono font-bold text-center"
                />
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={oi.eje}
                  onChange={(e) => setOi({ ...oi, eje: parseInt(e.target.value, 10) || 0 })}
                  className="col-span-2 iron-input font-mono text-center"
                />
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  value={oi.adicion || 0}
                  onChange={(e) => setOi({ ...oi, adicion: parseFloat(e.target.value) || 0 })}
                  className="col-span-2 iron-input font-mono text-center"
                />
              </div>
            </div>

            {/* DI / AP + Medidas Armazón + Botón Previsualización de Grosor */}
            <div className="lg:col-span-4 space-y-1.5 border-t lg:border-t-0 lg:border-x border-slate-300 pt-1.5 lg:pt-0 lg:px-2.5">
              <div className="grid grid-cols-6 gap-1 text-center">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700">DI (mm)</label>
                  <input
                    type="number"
                    value={di}
                    onChange={(e) => setDi(Number(e.target.value) || 62)}
                    className="w-full iron-input font-mono font-bold text-center px-1"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700">AP (mm)</label>
                  <input
                    type="number"
                    value={ap}
                    onChange={(e) => setAp(Number(e.target.value) || 21)}
                    className="w-full iron-input font-mono font-bold text-center px-1"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700">Calibre</label>
                  <input
                    type="number"
                    value={medidas.calibreA}
                    onChange={(e) => setMedidas({ ...medidas, calibreA: Number(e.target.value) })}
                    className="w-full iron-input font-mono text-center px-1"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700">Puente</label>
                  <input
                    type="number"
                    value={medidas.puenteDBL}
                    onChange={(e) => setMedidas({ ...medidas, puenteDBL: Number(e.target.value) })}
                    className="w-full iron-input font-mono text-center px-1"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700">Altura</label>
                  <input
                    type="number"
                    value={medidas.alturaB}
                    onChange={(e) => setMedidas({ ...medidas, alturaB: Number(e.target.value) })}
                    className="w-full iron-input font-mono text-center px-1"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700">Diag.</label>
                  <input
                    type="number"
                    value={medidas.diagonalED}
                    onChange={(e) => setMedidas({ ...medidas, diagonalED: Number(e.target.value) })}
                    className="w-full iron-input font-mono text-center px-1"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setThicknessModalOpen(true)}
                  className="flex-1 iron-btn-classic py-1 px-2 text-xs flex items-center justify-center gap-1.5 text-[#003366]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>
                    Ver Grosor (n={activeLens?.indice.toFixed(2) || '1.56'} · Borde OD{' '}
                    {thickness.odBordeMm}mm)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOd({ esferico: -7.5, cilindrico: -2.75, eje: 175, adicion: 0 });
                    setOi({ esferico: -8.25, cilindrico: -3.25, eje: 10, adicion: 0 });
                  }}
                  title="Probar bloqueo automático con receta alta"
                  className="px-2 py-1 iron-btn-classic text-[11px]"
                >
                  Ej. Alta
                </button>
              </div>
            </div>

            {/* Cuándo Retira (Día y Hora) + Estado de Cristales Compatibles */}
            <div className="lg:col-span-3 space-y-1.5">
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                    Retira Día *:
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaRetiro}
                    onChange={(e) => setFechaRetiro(e.target.value)}
                    className="w-full iron-input font-mono text-xs px-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-0.5">
                    Hora *:
                  </label>
                  <input
                    type="time"
                    required
                    value={horaRetiro}
                    onChange={(e) => setHoraRetiro(e.target.value)}
                    className="w-full iron-input font-mono text-xs px-1.5"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => openSelector('cristales')}
                className={`w-full py-1 px-2 rounded-xs border text-xs font-bold flex items-center justify-between ${
                  compatibleLenses.length > 0
                    ? 'bg-emerald-50 border-emerald-600 text-emerald-950 hover:bg-emerald-100'
                    : 'bg-amber-100 border-amber-600 text-amber-950'
                }`}
              >
                <span>
                  Cristales aptos p/ receta: {compatibleLenses.length}/{lenses.length}
                </span>
                <span className="underline">Cambiar (F3)</span>
              </button>
            </div>
          </div>
        </section>

        {/* GRILLA CENTRAL VERDE CLARO ESTILO IRON + BOTONERA VERTICAL [+ F1] [Del] */}
        <section className="flex-1 min-h-[120px] flex gap-1 overflow-hidden">
          {/* Botonera vertical izquierda idéntica a Capturas 1 y 2 */}
          <div className="w-11 shrink-0 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => openSelector('rubros')}
              title="Agregar o Cambiar Producto / Armazón / Cristal (F1)"
              className="py-2 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] hover:from-[#3b8cf0] hover:to-[#1964c2] border border-[#0d3b75] text-white rounded-xs flex flex-col items-center justify-center shadow-2xs"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span className="text-[11px] font-bold font-mono">F1</span>
            </button>

            <button
              type="button"
              onClick={() => setThicknessModalOpen(true)}
              title="Previsualización de Grosor en ese Marco"
              className="py-2 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] hover:from-[#3b8cf0] hover:to-[#1964c2] border border-[#0d3b75] text-white rounded-xs flex flex-col items-center justify-center shadow-2xs"
            >
              <Eye className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDeleteSelectedLine}
              title="Quitar renglón seleccionado (Del / F4)"
              className="py-2 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] hover:from-rose-600 hover:to-rose-800 border border-[#0d3b75] text-white rounded-xs flex flex-col items-center justify-center shadow-2xs"
            >
              <Trash2 className="w-4 h-4" />
              <span className="text-[10px] font-bold">Del</span>
            </button>
          </div>

          {/* Planilla Verde Claro estilo IRON */}
          <div className="flex-1 iron-grid-surface overflow-y-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0 z-10 bg-[#c8ced6] text-slate-900 border-b border-slate-500 text-xs font-bold">
                <tr>
                  <th className="py-1.5 px-2.5 text-left w-16 border-r border-slate-400">
                    Código
                  </th>
                  <th className="py-1.5 px-3 text-left border-r border-slate-400">
                    Detalle (Doble clic en 001 o 002 para cambiar Armazón o Cristal)
                  </th>
                  <th className="py-1.5 px-2 text-right w-16 border-r border-slate-400">
                    Cantidad
                  </th>
                  <th className="py-1.5 px-2.5 text-right w-28 border-r border-slate-400">
                    Unitario c/IVA
                  </th>
                  <th className="py-1.5 px-2.5 text-right w-28 border-r border-slate-400 bg-[#b8deb8]">
                    Subtotal
                  </th>
                  <th className="py-1.5 px-2 text-center w-20 border-r border-slate-400">
                    Tipo Iva
                  </th>
                  <th className="py-1.5 px-3 text-right w-32 bg-[#e8cfa6]">Importe Final</th>
                </tr>
              </thead>
              <tbody>
                {gridLines.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-600">
                      Presiona <strong>+ F1</strong> para seleccionar Armazón, Cristales o
                      Productos.
                    </td>
                  </tr>
                ) : (
                  gridLines.map((line) => {
                    const isSelected = selectedRowKey === line.id;
                    return (
                      <tr
                        key={line.id}
                        onClick={() => setSelectedRowKey(line.id)}
                        onDoubleClick={() => {
                          if (line.kind === 'armazon') openSelector('armazones');
                          else if (line.kind === 'cristal' || line.kind === 'tratamiento')
                            openSelector('cristales');
                          else openSelector('rubros');
                        }}
                        className={`border-b border-[#c5dcc5] cursor-pointer ${
                          isSelected
                            ? 'bg-[#2da42d] text-white font-semibold'
                            : 'hover:bg-[#dcf2dc] text-slate-900'
                        }`}
                      >
                        <td className="py-1.5 px-2.5 font-mono border-r border-[#bed6be]">
                          {line.codigo}
                        </td>
                        <td className="py-1.5 px-3 border-r border-[#bed6be]">{line.detalle}</td>
                        <td className="py-1.5 px-2 text-right font-mono border-r border-[#bed6be]">
                          {line.cantidad}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono border-r border-[#bed6be]">
                          {formatCurrency(line.unitario)}
                        </td>
                        <td
                          className={`py-1.5 px-2.5 text-right font-mono border-r border-[#bed6be] ${
                            isSelected ? 'bg-[#248f24] text-white' : 'bg-[#aee8ae] text-slate-950'
                          }`}
                        >
                          {formatCurrency(line.subtotal)}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono border-r border-[#bed6be]">
                          {line.ivaPorcentaje} %
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono font-bold">
                          {formatCurrency(line.importeFinal)}
                        </td>
                      </tr>
                    );
                  })
                )}

                {!includeFrame && !onlyContactLenses && (
                  <tr className="bg-amber-50/80 border-b border-amber-200 text-xs text-amber-950">
                    <td className="py-1 px-2.5 font-mono">001</td>
                    <td colSpan={6} className="py-1 px-3 flex items-center justify-between">
                      <span>Armazón propio del paciente (sin cargo de marco).</span>
                      <button
                        type="button"
                        onClick={() => openSelector('armazones')}
                        className="underline font-bold text-[#003366]"
                      >
                        + Agregar Armazón del Stock
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* PIE DE TOTALES HUNDIDOS + SEÑA Y SALDO (Idéntico al pie de Captura 2) */}
        <section className="iron-groupbox px-3 py-1.5 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
            <div>
              <label className="block text-[11px] font-bold text-slate-700">Subtotal Bruto</label>
              <div className="iron-sunken-box px-2.5 py-1 text-right font-mono text-[15px] font-bold text-slate-900">
                {formatCurrency(subtotal)}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-emerald-900">
                Dto. Obra Social ({selectedInsurance?.nombre || 'Part.'})
              </label>
              <div className="iron-sunken-box px-2.5 py-1 text-right font-mono text-[15px] font-bold text-emerald-800">
                -{formatCurrency(descuentoOS)}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-900">Total Orden</label>
              <div className="iron-sunken-box px-2.5 py-1 text-right font-mono text-[15px] font-extrabold text-slate-950">
                {formatCurrency(totalNeto)}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700">Forma Pago</label>
              <select
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value as PaymentMethod)}
                className="w-full iron-input font-semibold"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dejaSena}
                    onChange={(e) => setDejaSena(e.target.checked)}
                  />
                  <span>Seña ($)</span>
                </label>
                {dejaSena && totalNeto > 0 && (
                  <span className="space-x-1 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => setMontoSena(Math.round(totalNeto * 0.5))}
                      className="underline text-[#003366]"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => setMontoSena(totalNeto)}
                      className="underline text-[#003366]"
                    >
                      Total
                    </button>
                  </span>
                )}
              </div>
              <input
                type="number"
                disabled={!dejaSena}
                min={0}
                value={dejaSena ? montoSena : 0}
                onChange={(e) => setMontoSena(Math.max(0, Number(e.target.value)))}
                className="w-full iron-input font-mono font-bold text-right"
              />
            </div>

            <div>
              <label className="block text-[11px] font-extrabold text-[#003366]">
                SALDO AL RETIRAR
              </label>
              <div
                className={`iron-sunken-box px-2.5 py-1 text-right font-mono text-base font-extrabold ${
                  saldoPendiente > 0
                    ? 'bg-amber-50 text-amber-900 border-amber-600'
                    : 'bg-emerald-50 text-emerald-900 border-emerald-600'
                }`}
              >
                {formatCurrency(saldoPendiente)}
              </div>
            </div>
          </div>

          {dejaSena && montoSena > totalNeto && (
            <div className="text-[11px] text-amber-800 font-semibold mt-1 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                La seña ingresada supera el total neto ({formatCurrency(totalNeto)}); se tomará
                como cancelación total.
              </span>
            </div>
          )}
        </section>
      </form>

      {/* MODAL +F1: SELECCIONAR PRODUCTO ESTILO IRON */}
      <ProductSelectorModalF1
        isOpen={selectorOpen}
        initialCategory={selectorCategory}
        onClose={() => setSelectorOpen(false)}
        od={od}
        oi={oi}
        frames={frames}
        selectedFrameId={selectedFrameId}
        onSelectFrame={handleSelectFrame}
        onCreateNewFrame={addOrUpdateFrame}
        nextFrameBarcode={nextFrameBarcode}
        lenses={lenses}
        selectedLensId={activeLens?.id || selectedLensId}
        onSelectLens={(lens) => setSelectedLensId(lens.id)}
        onlyContactLenses={onlyContactLenses}
        onToggleContactLenses={setOnlyContactLenses}
        selectedTreatments={selectedTreatments}
        onToggleTreatment={toggleTreatment}
        accessories={accessories}
        onAddExtraLine={(line) => setExtraLines((prev) => [...prev, line])}
      />

      {/* MODAL BUSCAR PACIENTE EXISTENTE */}
      {clientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-2xl bg-[#e3e7ed] border-2 border-slate-600 shadow-2xl rounded-xs overflow-hidden">
            <div className="iron-banner px-4 py-2 flex items-center justify-between">
              <span className="font-bold text-xs">SELECCIONAR CLIENTE / PACIENTE</span>
              <button type="button" onClick={() => setClientModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 space-y-2">
              <input
                type="text"
                autoFocus
                value={clientSearchQuery}
                onChange={(e) => setClientSearchQuery(e.target.value)}
                placeholder="Buscar por Apellido, DNI o Número de Afiliado..."
                className="w-full iron-input"
              />
              <div className="max-h-64 overflow-y-auto bg-white border border-slate-400">
                <table className="w-full border-collapse text-xs">
                  <thead className="bg-[#dfe4ec] border-b border-slate-400 font-bold">
                    <tr>
                      <th className="py-1.5 px-3 text-left">Razón Social</th>
                      <th className="py-1.5 px-2 text-left">DNI</th>
                      <th className="py-1.5 px-2 text-left">Teléfono</th>
                      <th className="py-1.5 px-2 text-left">Afiliado</th>
                      <th className="py-1.5 px-2 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredModalClients.map((c) => (
                      <tr
                        key={c.id}
                        onDoubleClick={() => handleSelectClient(c)}
                        className="border-b border-slate-200 hover:bg-emerald-50 cursor-pointer"
                      >
                        <td className="py-1.5 px-3 font-bold">{c.nombre}</td>
                        <td className="py-1.5 px-2 font-mono">{c.dni}</td>
                        <td className="py-1.5 px-2 font-mono">{c.telefono}</td>
                        <td className="py-1.5 px-2 font-mono">{c.numeroAfiliado || '-'}</td>
                        <td className="py-1.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleSelectClient(c)}
                            className="px-2 py-0.5 iron-btn-primary text-[11px] inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Elegir
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE PREVISUALIZACIÓN DE GROSOR EN ESE MARCO (Vista Previa) */}
      {thicknessModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-4xl bg-[#e3e7ed] border-2 border-slate-600 shadow-2xl rounded-xs overflow-hidden">
            <div className="iron-banner px-4 py-2 flex items-center justify-between">
              <span className="font-bold text-xs">
                VISTA PREVIA ÓPTICA — ÍNDICE Y GROSOR ESTIMADO EN ESE MARCO
              </span>
              <button type="button" onClick={() => setThicknessModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <LensThicknessPreviewSvg
                od={od}
                oi={oi}
                di={di}
                ap={ap}
                medidas={medidas}
                selectedIndex={activeLens?.indice || 1.56}
                onSelectIndexPreview={handleSelectIndexFromSimulator}
              />
              <div className="flex justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setThicknessModalOpen(false)}
                  className="px-5 py-1.5 iron-btn-primary text-xs"
                >
                  Cerrar Vista Previa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL COMPROBANTE IMPRIMIBLE DE LA O.T. */}
      <WorkOrderReceiptModal
        order={createdOrderForPrint}
        onClose={() => setCreatedOrderForPrint(null)}
      />
    </div>
  );
};
