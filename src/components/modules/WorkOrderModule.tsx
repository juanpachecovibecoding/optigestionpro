import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Check,
  Eye,
  Plus,
  ScanEye,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
import { useOptical } from '../../context/OpticalContext';
import { IRON_RUBROS_CATALOG, SBODIO_EMISOR } from '../../data/seedData';
import {
  AccessorySale,
  BifocalDesign,
  Client,
  EyePrescription,
  Frame,
  FrameMaterial,
  FrameMeasurements,
  FrameMountType,
  IronInvoiceLine,
  LensCatalogItem,
  LensTreatment,
  LensType,
  PaymentMethod,
  RefractiveIndex,
  RepairOrder,
  Sexo,
  SpecialTreatmentOption,
  WorkOrder,
} from '../../types/optical';
import {
  calculateEstimatedThickness,
  evaluateLensCompatibility,
  evaluateStockVsLaboratory,
  formatCurrency,
  formatDiopter,
} from '../../utils/optics';
import {
  ProductSelectorModalF1,
  SelectorInitialCategory,
} from '../iron/ProductSelectorModalF1';
import { SensorMeasurementResult, SuperSensorModal } from '../iron/SuperSensorModal';
import { LensThicknessPreviewSvg } from '../LensThicknessPreviewSvg';
import { WorkOrderReceiptModal } from '../WorkOrderReceiptModal';
import { ContactologyModule } from './ContactologyModule';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Transferencia',
  'Transferencia QR',
  'Débito',
  'Crédito',
  'Cheque',
];

const LENS_TYPE_OPTIONS: Array<{ value: LensType; label: string }> = [
  { value: 'Monofocal Lejos', label: 'Monofocal Lejos' },
  { value: 'Monofocal Cerca', label: 'Monofocal Cerca' },
  { value: 'Bifocal', label: 'Bifocal' },
  { value: 'Multifocal', label: 'Multifocal' },
  { value: 'Ocupacional', label: 'Ocupacional' },
];

const BIFOCAL_DESIGNS: BifocalDesign[] = ['Flat-Top', 'Krip-Tok', 'Invisible / Digital'];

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

type MainChargeTab = 'quick-sale' | 'prescription' | 'contactology';

export const WorkOrderModule: React.FC = () => {
  const {
    sellers,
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
    addOrUpdateRepair,
    recordAccessorySale,
  } = useOptical();

  const { setFooterActions } = useIronShell();

  // Punto 7: 3 Pestañas principales al ingresar
  const [mainTab, setMainTab] = useState<MainChargeTab>('prescription');

  // Punto 1 y 5: Vendedor + Datos de Factura
  const [selectedSellerId, setSelectedSellerId] = useState<string>(sellers[0]?.id || 'sel-01');
  const [numeroFactura, setNumeroFactura] = useState<string>(
    `${SBODIO_EMISOR.puntoVenta}-${String(nextOTNumber).padStart(8, '0')}`
  );
  const [fechaFactura, setFechaFactura] = useState<string>(
    () => new Date().toISOString().split('T')[0]
  );
  const [entrego, setEntrego] = useState<string>(sellers[0]?.nombre || '');
  const [facturo, setFacturo] = useState<string>(sellers[0]?.nombre || '');
  const [numeroFicha, setNumeroFicha] = useState<string>('');

  // Datos Cliente + Dr + Obra Social + Libro/Página
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [nombre, setNombre] = useState<string>('');
  const [dni, setDni] = useState<string>('');
  const [telefono, setTelefono] = useState<string>('');
  const [direccion, setDireccion] = useState<string>('');
  const [edad, setEdad] = useState<number>(52);
  const [sexo, setSexo] = useState<Sexo>('F');
  const [doctorNombre, setDoctorNombre] = useState<string>(''); // Punto 3

  const [obraSocialId, setObraSocialId] = useState<string>('os-iapos');
  const [planId, setPlanId] = useState<string>('plan-iapos-titular');
  const [numeroAfiliado, setNumeroAfiliado] = useState<string>('');
  const [libro, setLibro] = useState<number>(nextLibroNumber);
  const [pagina, setPagina] = useState<number>(nextPaginaNumber);

  // Punto 12: Apartado de Observaciones destacado en otro color
  const [observacionesEspeciales, setObservacionesEspeciales] = useState<string>('');

  useEffect(() => {
    setLibro(nextLibroNumber);
    setPagina(nextPaginaNumber);
    setNumeroFactura(`${SBODIO_EMISOR.puntoVenta}-${String(nextOTNumber).padStart(8, '0')}`);
  }, [nextLibroNumber, nextPaginaNumber, nextOTNumber]);

  const activeSeller = useMemo(
    () => sellers.find((s) => s.id === selectedSellerId) || sellers[0],
    [sellers, selectedSellerId]
  );

  // Punto 2 y 6: Graduaciones (Lejos / Intermedio / Cerca) + DI OD / DI OI + AP + Altura Película
  const [rxTab, setRxTab] = useState<'lejos' | 'intermedio' | 'cerca'>('lejos');
  const [odLejos, setOdLejos] = useState<EyePrescription>({
    esferico: -2.25,
    cilindrico: -0.75,
    eje: 180,
    adicion: 0,
  });
  const [oiLejos, setOiLejos] = useState<EyePrescription>({
    esferico: -2.5,
    cilindrico: -1.0,
    eje: 170,
    adicion: 0,
  });
  const [odIntermedio, setOdIntermedio] = useState<EyePrescription>({
    esferico: -1.25,
    cilindrico: -0.75,
    eje: 180,
    adicion: 0,
  });
  const [oiIntermedio, setOiIntermedio] = useState<EyePrescription>({
    esferico: -1.5,
    cilindrico: -1.0,
    eje: 170,
    adicion: 0,
  });
  const [odCerca, setOdCerca] = useState<EyePrescription>({
    esferico: -0.25,
    cilindrico: -0.75,
    eje: 180,
    adicion: 0,
  });
  const [oiCerca, setOiCerca] = useState<EyePrescription>({
    esferico: -0.5,
    cilindrico: -1.0,
    eje: 170,
    adicion: 0,
  });

  const [diOD, setDiOD] = useState<number>(31);
  const [diOI, setDiOI] = useState<number>(31);
  const [ap, setAp] = useState<number>(21);
  const [alturaPeliculaMm, setAlturaPeliculaMm] = useState<number>(16);

  const diTotal = Number((diOD + diOI).toFixed(1));

  // Punto 2, 7 y 8: Tipo de lente y diseño bifocal
  const [desiredLensType, setDesiredLensType] = useState<LensType>('Monofocal Lejos');
  const [bifocalDesign, setBifocalDesign] = useState<BifocalDesign>('Flat-Top');

  // Graduación activa según apartado seleccionado
  const activeOd =
    rxTab === 'lejos' ? odLejos : rxTab === 'intermedio' ? odIntermedio : odCerca;
  const activeOi =
    rxTab === 'lejos' ? oiLejos : rxTab === 'intermedio' ? oiIntermedio : oiCerca;

  // Para compatibilidad de cristal evaluamos la graduación principal (Cerca si es Monofocal Cerca, sino Lejos)
  const rxForLensCheckOd = desiredLensType === 'Monofocal Cerca' ? odCerca : odLejos;
  const rxForLensCheckOi = desiredLensType === 'Monofocal Cerca' ? oiCerca : oiLejos;

  // Punto 4 y 10: Armazón + Material + Montaje + Clip-On + Largo
  const [selectedFrameId, setSelectedFrameId] = useState<string>(frames[0]?.id || '');
  const [includeFrame, setIncludeFrame] = useState<boolean>(true);
  const [frameMaterial, setFrameMaterial] = useState<FrameMaterial>(
    frames[0]?.material || 'Acetato'
  );
  const [frameMountType, setFrameMountType] = useState<FrameMountType>(
    frames[0]?.tipoMontaje || 'Aro Completo'
  );
  const [esClipOn, setEsClipOn] = useState<boolean>(Boolean(frames[0]?.esClipOn));
  const [medidas, setMedidas] = useState<FrameMeasurements>(
    frames[0]?.medidas || {
      calibreA: 51,
      puenteDBL: 21,
      alturaB: 39,
      diagonalED: 54,
      largoMm: 145,
    }
  );

  // Cristales, Tratamientos y Tratamientos Especiales
  const [onlyContactLenses, setOnlyContactLenses] = useState<boolean>(false);
  const [selectedTreatments, setSelectedTreatments] = useState<LensTreatment[]>([
    'Antirreflex',
    'Filtro Blue Cut',
  ]);
  const [selectedSpecialTreatments, setSelectedSpecialTreatments] = useState<
    SpecialTreatmentOption[]
  >([]);
  const [selectedLensId, setSelectedLensId] = useState<string>('lens-org-156-blue');
  const [extraLines, setExtraLines] = useState<IronInvoiceLine[]>([]);
  const [selectedRowKey, setSelectedRowKey] = useState<string>('row-cristal');

  // Pestaña 1: Venta Rápida / Renglones / Reparaciones
  const [quickLines, setQuickLines] = useState<IronInvoiceLine[]>([
    {
      id: 'ql-init-1',
      codigo: '008',
      detalle: '008 - LIQUIDOS · Líquido Limpiador Cristales 60ml',
      cantidad: 1,
      unitario: 5000,
      subtotal: 5000,
      ivaPorcentaje: 21,
      importeFinal: 5000,
      kind: 'accesorio',
      refId: 'acc-2',
    },
  ]);
  const [quickSelectedLineId, setQuickSelectedLineId] = useState<string>('ql-init-1');

  // Facturación y Cuándo Retira (+ AVISAR)
  const [dejaSena, setDejaSena] = useState<boolean>(true);
  const [montoSena, setMontoSena] = useState<number>(35000);
  const [formaPago, setFormaPago] = useState<PaymentMethod>('Efectivo');
  const [fechaRetiro, setFechaRetiro] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return d.toISOString().split('T')[0];
  });
  const [horaRetiro, setHoraRetiro] = useState<string>('17:30');
  const [avisarRetiro, setAvisarRetiro] = useState<boolean>(false);

  // Modales auxiliares
  const [selectorOpen, setSelectorOpen] = useState<boolean>(false);
  const [selectorCategory, setSelectorCategory] =
    useState<SelectorInitialCategory>('rubros');
  const [sensorOpen, setSensorOpen] = useState<boolean>(false);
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

  // Regla Stock vs Laboratorio (Punto 8)
  const stockVsLab = useMemo(
    () => evaluateStockVsLaboratory(rxForLensCheckOd, rxForLensCheckOi, desiredLensType),
    [rxForLensCheckOd, rxForLensCheckOi, desiredLensType]
  );

  const compatibleLenses = useMemo(() => {
    return lenses.filter((lens) => {
      const res = evaluateLensCompatibility(
        lens,
        rxForLensCheckOd,
        rxForLensCheckOi,
        selectedTreatments,
        onlyContactLenses,
        desiredLensType
      );
      if (
        desiredLensType === 'Bifocal' &&
        lens.disenoBifocal &&
        lens.disenoBifocal !== bifocalDesign
      ) {
        return false;
      }
      return res.compatible;
    });
  }, [
    lenses,
    rxForLensCheckOd,
    rxForLensCheckOi,
    selectedTreatments,
    onlyContactLenses,
    desiredLensType,
    bifocalDesign,
  ]);

  const activeLens: LensCatalogItem | null = useMemo(() => {
    const current = compatibleLenses.find((l) => l.id === selectedLensId);
    if (current) return current;
    return compatibleLenses[0] || null;
  }, [compatibleLenses, selectedLensId]);

  const thickness = useMemo(
    () =>
      calculateEstimatedThickness(
        rxForLensCheckOd,
        rxForLensCheckOi,
        medidas,
        diTotal,
        activeLens?.indice || 1.56
      ),
    [rxForLensCheckOd, rxForLensCheckOi, medidas, diTotal, activeLens]
  );

  const selectedInsurance = useMemo(
    () => insurances.find((i) => i.id === obraSocialId) || null,
    [insurances, obraSocialId]
  );

  const selectedPlan = useMemo(
    () => selectedInsurance?.planes.find((p) => p.id === planId) || null,
    [selectedInsurance, planId]
  );

  // Renglones de la Grilla Verde de Anteojos Recetados
  const gridLines: IronInvoiceLine[] = useMemo(() => {
    const rows: IronInvoiceLine[] = [];

    if (includeFrame && !onlyContactLenses && selectedFrame) {
      rows.push({
        id: 'row-armazon',
        codigo: '001',
        detalle: `ARMAZON ${selectedFrame.marca} ${selectedFrame.modelo} (${frameMaterial} · ${frameMountType}${
          esClipOn ? ' · CLIP-ON' : ''
        })`,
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
        codigo: activeLens.codigoRubro || '002',
        detalle: `${activeLens.nombre} [${desiredLensType}${
          desiredLensType === 'Bifocal' ? ` ${bifocalDesign}` : ''
        } · ${activeLens.material} ${activeLens.indice.toFixed(2)} · ${
          stockVsLab.isLaboratory ? 'LABORATORIO' : 'STOCK'
        }]`,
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
      const includedInProduct = activeLens?.tratamientosIncluidos?.includes(tr);
      const unitPrice = includedInProduct ? 0 : 8500;
      rows.push({
        id: `row-trat-${tr}`,
        codigo: '006',
        detalle: `TRATAMIENTO: ${tr.toUpperCase()}${includedInProduct ? ' (INCLUIDO EN PRODUCTO)' : ''}`,
        cantidad: 1,
        unitario: unitPrice,
        subtotal: unitPrice,
        ivaPorcentaje: 21,
        importeFinal: unitPrice,
        kind: 'tratamiento',
        refId: tr,
      });
    });

    selectedSpecialTreatments.forEach((sp) => {
      rows.push({
        id: `row-esp-${sp.id}`,
        codigo: '006',
        detalle: `${sp.categoria.toUpperCase()}: ${sp.nombre}`,
        cantidad: 1,
        unitario: sp.precio,
        subtotal: sp.precio,
        ivaPorcentaje: 21,
        importeFinal: sp.precio,
        kind: 'tratamiento',
        refId: sp.id,
      });
    });

    extraLines.forEach((line) => rows.push(line));
    return rows;
  }, [
    includeFrame,
    onlyContactLenses,
    selectedFrame,
    frameMaterial,
    frameMountType,
    esClipOn,
    activeLens,
    desiredLensType,
    bifocalDesign,
    stockVsLab.isLaboratory,
    selectedTreatments,
    selectedSpecialTreatments,
    extraLines,
  ]);

  // Totales según pestaña activa (Venta Rápida vs Recetados Aéreos)
  const framePrice =
    mainTab === 'quick-sale'
      ? quickLines
          .filter((l) => l.kind === 'armazon')
          .reduce((a, b) => a + b.importeFinal, 0)
      : includeFrame && !onlyContactLenses && selectedFrame
      ? selectedFrame.precio
      : 0;

  const lensPrice =
    mainTab === 'quick-sale'
      ? quickLines
          .filter((l) => l.kind !== 'armazon')
          .reduce((a, b) => a + b.importeFinal, 0)
      : gridLines
          .filter((l) => l.kind !== 'armazon')
          .reduce((a, b) => a + b.importeFinal, 0);

  const subtotal = framePrice + lensPrice;

  const descuentoOS = useMemo(() => {
    if (!selectedPlan || subtotal === 0) return 0;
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
    setDoctorNombre('');
    setNumeroAfiliado('');
    setNumeroFicha('');
    setObservacionesEspeciales('');
    setExtraLines([]);
    setSelectedSpecialTreatments([]);
    setIncludeFrame(true);
    setOnlyContactLenses(false);
    setAvisarRetiro(false);
    setFormFeedback(null);
  }, []);

  const handleDeleteSelectedLine = useCallback(() => {
    if (mainTab === 'quick-sale') {
      setQuickLines((prev) => prev.filter((l) => l.id !== quickSelectedLineId));
      return;
    }
    if (selectedRowKey === 'row-armazon') {
      setIncludeFrame(false);
      return;
    }
    if (selectedRowKey.startsWith('row-trat-')) {
      const trName = selectedRowKey.replace('row-trat-', '') as LensTreatment;
      setSelectedTreatments((prev) => prev.filter((t) => t !== trName));
      return;
    }
    if (selectedRowKey.startsWith('row-esp-')) {
      const spId = selectedRowKey.replace('row-esp-', '');
      setSelectedSpecialTreatments((prev) => prev.filter((s) => s.id !== spId));
      return;
    }
    if (selectedRowKey.startsWith('line-')) {
      setExtraLines((prev) => prev.filter((l) => l.id !== selectedRowKey));
    }
  }, [mainTab, quickSelectedLineId, selectedRowKey]);

  const handleSelectLensAndAutoTreatments = (lens: LensCatalogItem) => {
    setSelectedLensId(lens.id);
    if (lens.tratamientosIncluidos && lens.tratamientosIncluidos.length > 0) {
      setSelectedTreatments([...lens.tratamientosIncluidos]);
    }
    if (lens.disenoBifocal) {
      setBifocalDesign(lens.disenoBifocal);
    }
  };

  // Guardar Venta Rápida o Reparación (Pestaña 1)
  const handleSaveQuickSale = useCallback(async () => {
    if (quickLines.length === 0) {
      setFormFeedback({
        type: 'error',
        text: 'Agrega al menos un producto o reparación en la grilla (+ F1).',
      });
      return;
    }

    const sellerInfo = activeSeller
      ? { sellerId: activeSeller.id, numero: activeSeller.numero, nombre: activeSeller.nombre }
      : undefined;
    const clientNameFinal = nombre.trim().toUpperCase() || '0 CONSUMIDOR FINAL';

    for (const line of quickLines) {
      if (line.codigo === '011' || line.kind === 'compostura') {
        const rep: RepairOrder = {
          id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fecha: fechaFactura,
          clienteNombre: clientNameFinal,
          telefono: telefono.trim() || '-',
          vendedor: sellerInfo,
          numeroFactura,
          tipo: 'Otro',
          condicionIngreso:
            observacionesEspeciales.trim() || 'Ingresado por Venta Rápida de Mostrador.',
          detalles: line.detalle,
          observaciones: `${selectedInsurance?.nombre || 'PARTICULAR'} · Ficha ${numeroFicha || '-'}`,
          precio: line.importeFinal,
          facturacion: {
            sena: dejaSena ? Math.min(line.importeFinal, effectiveSena) : line.importeFinal,
            formaPago,
            saldo: Math.max(0, line.importeFinal - (dejaSena ? effectiveSena : line.importeFinal)),
            pagado: !dejaSena || effectiveSena >= line.importeFinal,
          },
          estado: 'Recibido',
        };
        await addOrUpdateRepair(rep);
      } else {
        const sale: AccessorySale = {
          id: `asale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fecha: fechaFactura,
          accessoryId: line.refId || '',
          codigoRubro: line.codigo,
          nombre: line.detalle,
          categoria: line.codigo === '008' ? 'Líquidos y Limpieza' : 'Venta Mostrador',
          cantidad: line.cantidad,
          precioUnitario: line.unitario,
          total: line.importeFinal,
          formaPago,
          clienteNombre: clientNameFinal,
          obraSocialNombre: selectedInsurance?.nombre || 'PARTICULAR',
          vendedor: sellerInfo,
          factura: {
            numeroFactura,
            fechaFactura,
            entrego: entrego || activeSeller?.nombre || '',
            facturo: facturo || activeSeller?.nombre || '',
            numeroFicha,
          },
        };
        await recordAccessorySale(sale);
      }
    }

    setFormFeedback({
      type: 'ok',
      text: `Venta Rápida Factura ${numeroFactura} guardada (${formatCurrency(
        totalNeto
      )}) · Vendedor #${activeSeller?.numero || '01'} ${activeSeller?.nombre || ''}.`,
    });
    setQuickLines([]);
  }, [
    quickLines,
    activeSeller,
    nombre,
    fechaFactura,
    telefono,
    numeroFactura,
    observacionesEspeciales,
    selectedInsurance,
    numeroFicha,
    dejaSena,
    effectiveSena,
    formaPago,
    entrego,
    facturo,
    totalNeto,
    addOrUpdateRepair,
    recordAccessorySale,
  ]);

  // Guardar Orden de Trabajo Completa (Pestaña 2)
  const handleSaveOrder = useCallback(async () => {
    if (mainTab === 'quick-sale') {
      await handleSaveQuickSale();
      return;
    }
    setFormFeedback(null);
    const finalName = nombre.trim() || '0 CONSUMIDOR FINAL';
    const finalDni = dni.trim() || '0';

    if (!activeLens && extraLines.length === 0) {
      setFormFeedback({
        type: 'error',
        text: 'No hay cristales compatibles cargados. Revisa graduación o pulsa + F1.',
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
      puntoVenta: SBODIO_EMISOR.puntoVenta,
      tipoComprobante: 'Orden de Trabajo / Factura B',
      vendedor: activeSeller
        ? { sellerId: activeSeller.id, numero: activeSeller.numero, nombre: activeSeller.nombre }
        : undefined,
      doctorNombre: doctorNombre.trim(),
      factura: {
        numeroFactura: numeroFactura.trim(),
        fechaFactura,
        entrego: entrego.trim() || activeSeller?.nombre || '',
        facturo: facturo.trim() || activeSeller?.nombre || '',
        numeroFicha: numeroFicha.trim(),
      },
      observacionesEspeciales: observacionesEspeciales.trim(),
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
        od: { ...rxForLensCheckOd },
        oi: { ...rxForLensCheckOi },
        lejos: { od: { ...odLejos }, oi: { ...oiLejos } },
        intermedio: { od: { ...odIntermedio }, oi: { ...oiIntermedio } },
        cerca: { od: { ...odCerca }, oi: { ...oiCerca } },
        di: diTotal,
        diOD,
        diOI,
        ap: Number(ap) || 21,
        alturaPeliculaMm: desiredLensType === 'Bifocal' ? alturaPeliculaMm : undefined,
      },
      armazon:
        includeFrame && !onlyContactLenses && selectedFrame
          ? {
              frameId: selectedFrame.id,
              marca: selectedFrame.marca,
              modelo: selectedFrame.modelo,
              material: frameMaterial,
              tipoMontaje: frameMountType,
              esClipOn,
              codigoBarras: selectedFrame.codigoBarras,
              medidas: { ...medidas },
              precio: selectedFrame.precio,
            }
          : {
              frameId: '',
              marca: onlyContactLenses ? 'Lente de Contacto' : 'Armazón Propio Cliente',
              modelo: '',
              material: frameMaterial,
              tipoMontaje: frameMountType,
              esClipOn,
              codigoBarras: 'SIN-CARGO',
              medidas: { ...medidas },
              precio: 0,
            },
      productoCristal: {
        lensId: fallbackLens.id,
        marcaComercial: fallbackLens.marcaComercial,
        nombre: fallbackLens.nombre,
        tipo: desiredLensType,
        disenoBifocal: desiredLensType === 'Bifocal' ? bifocalDesign : undefined,
        tallado: fallbackLens.tallado,
        material: fallbackLens.material,
        indice: fallbackLens.indice,
        tratamientosSeleccionados: [...selectedTreatments],
        tratamientosEspeciales: selectedSpecialTreatments.map((s) => ({
          id: s.id,
          nombre: s.nombre,
          precio: s.precio,
        })),
        esLenteContacto: onlyContactLenses,
        esLaboratorio: stockVsLab.isLaboratory,
        motivoLaboratorio: stockVsLab.reasons.join(' · '),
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
        fechaRetiro: avisarRetiro ? 'AVISAR' : fechaRetiro,
        horaRetiro: avisarRetiro ? 'WhatsApp' : horaRetiro,
        avisar: avisarRetiro,
        estado: stockVsLab.isLaboratory ? 'Pedido a Laboratorio' : 'En Taller',
      },
    };

    await createWorkOrder(newOrder, clientObj);
    setCreatedOrderForPrint(newOrder);
    handleResetForm();
    setFormFeedback({
      type: 'ok',
      text: `O.T. #${newOrder.numeroOT} guardada (Libro ${newOrder.libro}/Pág.${newOrder.pagina}) · Vendedor #${
        activeSeller?.numero || '01'
      }.`,
    });
  }, [
    mainTab,
    handleSaveQuickSale,
    nombre,
    dni,
    activeLens,
    extraLines,
    selectedClientId,
    telefono,
    direccion,
    edad,
    sexo,
    obraSocialId,
    planId,
    numeroAfiliado,
    lenses,
    nextOTNumber,
    libro,
    pagina,
    nextPaginaNumber,
    activeSeller,
    doctorNombre,
    numeroFactura,
    fechaFactura,
    entrego,
    facturo,
    numeroFicha,
    observacionesEspeciales,
    gridLines,
    rxForLensCheckOd,
    rxForLensCheckOi,
    odLejos,
    oiLejos,
    odIntermedio,
    oiIntermedio,
    odCerca,
    oiCerca,
    diTotal,
    diOD,
    diOI,
    ap,
    desiredLensType,
    alturaPeliculaMm,
    includeFrame,
    onlyContactLenses,
    selectedFrame,
    frameMaterial,
    frameMountType,
    esClipOn,
    medidas,
    bifocalDesign,
    selectedTreatments,
    selectedSpecialTreatments,
    stockVsLab,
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
    avisarRetiro,
    fechaRetiro,
    horaRetiro,
    saldoPendiente,
    createWorkOrder,
    handleResetForm,
  ]);

  // Vincular botonera F1-F12 cuando está en Venta Rápida o Recetados
  useEffect(() => {
    if (mainTab === 'contactology') return;
    setFooterActions({
      f1Label: 'F1 - Producto',
      f2Label: mainTab === 'quick-sale' ? 'F2 - Limpiar Venta' : 'F2 - Nueva O.T.',
      f2Active: true,
      f11Label: 'F11 - Guardar',
      vistaPreviaLabel: 'Vista 3D / Campos',
      statusHint: `Vendedor #${activeSeller?.numero || '01'} ${activeSeller?.nombre || ''} · ${
        stockVsLab.isLaboratory ? 'LABORATORIO' : 'STOCK'
      }`,
      onF1Buscar: () => openSelector('rubros'),
      onF2Nuevo: handleResetForm,
      onF3Modificar: () => openSelector('cristales'),
      onF4Eliminar: handleDeleteSelectedLine,
      onF11Guardar: handleSaveOrder,
      onF12Cancelar: handleResetForm,
      onVistaPrevia: () => setThicknessModalOpen(true),
    });
  }, [
    mainTab,
    setFooterActions,
    activeSeller,
    stockVsLab.isLaboratory,
    openSelector,
    handleResetForm,
    handleDeleteSelectedLine,
    handleSaveOrder,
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
    setFrameMaterial(frm.material);
    setFrameMountType(frm.tipoMontaje || 'Aro Completo');
    setEsClipOn(Boolean(frm.esClipOn));
    setMedidas({ ...frm.medidas, largoMm: frm.medidas.largoMm || 140 });
  };

  const handleApplySensor = (res: SensorMeasurementResult) => {
    setDiOD(res.diOD);
    setDiOI(res.diOI);
    setAp(res.ap);
    setAlturaPeliculaMm(res.alturaPeliculaMm);
    setMedidas(res.medidas);
  };

  const toggleTreatment = (t: LensTreatment) => {
    setSelectedTreatments((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
    );
  };

  const toggleSpecialTreatment = (opt: SpecialTreatmentOption) => {
    setSelectedSpecialTreatments((prev) =>
      prev.some((s) => s.id === opt.id)
        ? prev.filter((s) => s.id !== opt.id)
        : [...prev, opt]
    );
  };

  const handleAddFlatBaseObs = (msg: string) => {
    setObservacionesEspeciales((prev) =>
      prev.includes(msg) ? prev : prev ? `${prev}\n${msg}` : msg
    );
  };

  const handleSetActiveRx = (
    eye: 'od' | 'oi',
    field: keyof EyePrescription,
    val: number
  ) => {
    const updater = (prev: EyePrescription) => ({ ...prev, [field]: val });
    if (rxTab === 'lejos') {
      if (eye === 'od') setOdLejos(updater);
      else setOiLejos(updater);
    } else if (rxTab === 'intermedio') {
      if (eye === 'od') setOdIntermedio(updater);
      else setOiIntermedio(updater);
    } else {
      if (eye === 'od') setOdCerca(updater);
      else setOiCerca(updater);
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
      {/* PESTAÑAS SUPERIORES AL INGRESAR (Punto 7): Venta Rápida | Anteojos Recetados Aéreos | Contactología */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#dfe4ec] border border-slate-400 px-2 py-1 rounded-xs shrink-0 text-xs">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setMainTab('quick-sale')}
            className={`px-3 py-1 rounded-xs border font-bold ${
              mainTab === 'quick-sale'
                ? 'bg-[#003366] text-white border-[#002244]'
                : 'iron-btn-classic'
            }`}
          >
            1. Venta Rápida / Renglones / Reparaciones
          </button>
          <button
            type="button"
            onClick={() => setMainTab('prescription')}
            className={`px-3 py-1 rounded-xs border font-bold ${
              mainTab === 'prescription'
                ? 'bg-[#003366] text-white border-[#002244]'
                : 'iron-btn-classic'
            }`}
          >
            2. Anteojos Recetados Aéreos (O.T.)
          </button>
          <button
            type="button"
            onClick={() => setMainTab('contactology')}
            className={`px-3 py-1 rounded-xs border font-bold ${
              mainTab === 'contactology'
                ? 'bg-[#003366] text-white border-[#002244]'
                : 'iron-btn-classic'
            }`}
          >
            3. Contactología | Ficha
          </button>
        </div>

        {/* Selector de Vendedor (Nro + Nombre) siempre visible (Punto 1) */}
        {mainTab !== 'contactology' && (
          <div className="flex items-center gap-2">
            <label className="font-bold text-[#003366]">Vendedor:</label>
            <select
              value={selectedSellerId}
              onChange={(e) => {
                const sid = e.target.value;
                setSelectedSellerId(sid);
                const s = sellers.find((it) => it.id === sid);
                if (s) {
                  setEntrego(s.nombre);
                  setFacturo(s.nombre);
                }
              }}
              className="iron-input font-bold text-xs w-48"
            >
              {sellers
                .filter((s) => s.activo)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    #{s.numero} — {s.nombre}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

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

      {mainTab === 'contactology' ? (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <ContactologyModule />
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveOrder();
          }}
          className="flex-1 flex flex-col gap-1.5 min-h-0"
        >
          {/* GROUPBOX 1: CLIENTE + DR + OBRA SOCIAL + DATOS FACTURA (Puntos 1, 3, 5) */}
          <section className="iron-groupbox px-2.5 py-1.5 shrink-0">
            <div className="flex flex-col lg:flex-row gap-2 items-stretch">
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

              <div className="flex-1 grid grid-cols-2 sm:grid-cols-12 gap-x-2 gap-y-1 items-center text-xs">
                {/* Fila 1: Cliente, DNI, Tel, Edad/Sexo, Dr/Dra, Libro/Pág */}
                <div className="col-span-2 sm:col-span-3 flex items-center gap-1">
                  <label className="font-bold text-slate-800 whitespace-nowrap">Cliente:</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="0 CONSUMIDOR FINAL"
                    className="w-full iron-input font-semibold uppercase"
                  />
                </div>
                <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                  <label className="font-bold text-slate-800">DNI:</label>
                  <input
                    type="text"
                    value={dni}
                    onChange={(e) => setDni(e.target.value)}
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                  <label className="font-bold text-slate-800">Tel:</label>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div className="col-span-1 sm:col-span-3 flex items-center gap-1">
                  <label className="font-bold text-slate-800 whitespace-nowrap">Dr./Dra.:</label>
                  <input
                    type="text"
                    value={doctorNombre}
                    onChange={(e) => setDoctorNombre(e.target.value)}
                    placeholder="Nombre y Apellido Dr."
                    className="w-full iron-input"
                  />
                </div>
                <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                  <label className="font-bold text-[#003366] whitespace-nowrap">Lib/Pág:</label>
                  <input
                    type="number"
                    value={libro}
                    onChange={(e) => setLibro(Number(e.target.value))}
                    className="w-12 iron-input font-mono font-bold text-center px-1"
                  />
                  <input
                    type="number"
                    value={pagina}
                    onChange={(e) => setPagina(Number(e.target.value))}
                    className="w-12 iron-input font-mono font-bold text-center px-1"
                  />
                </div>

                {/* Fila 2: Obra Social, Plan, Afiliado, Edad/Sexo */}
                <div className="col-span-2 sm:col-span-3 flex items-center gap-1">
                  <label className="font-bold text-slate-800 whitespace-nowrap">O. Social:</label>
                  <select
                    value={obraSocialId}
                    onChange={(e) => {
                      const nextOs = e.target.value;
                      setObraSocialId(nextOs);
                      const found = insurances.find((i) => i.id === nextOs);
                      setPlanId(found?.planes[0]?.id || '');
                    }}
                    className="w-full iron-input font-semibold"
                  >
                    <option value="">0 PARTICULAR</option>
                    {insurances.map((ins) => (
                      <option key={ins.id} value={ins.id}>
                        {ins.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-1 sm:col-span-3 flex items-center gap-1">
                  <label className="font-bold text-slate-800">Plan:</label>
                  <select
                    value={planId}
                    disabled={!selectedInsurance}
                    onChange={(e) => setPlanId(e.target.value)}
                    className="w-full iron-input"
                  >
                    {!selectedInsurance ? (
                      <option value="">Sin O.S.</option>
                    ) : (
                      selectedInsurance.planes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombrePlan} ({p.porcentajeDescuentoCristales}%)
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="col-span-1 sm:col-span-2 flex items-center gap-1">
                  <label className="font-bold text-slate-800">Afil.:</label>
                  <input
                    type="text"
                    value={numeroAfiliado}
                    onChange={(e) => setNumeroAfiliado(e.target.value)}
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div className="col-span-2 sm:col-span-4 flex items-center gap-1">
                  <label className="font-bold text-slate-800">Edad:</label>
                  <input
                    type="number"
                    value={edad}
                    onChange={(e) => setEdad(Number(e.target.value))}
                    className="w-12 iron-input font-mono text-center px-1"
                  />
                  <select
                    value={sexo}
                    onChange={(e) => setSexo(e.target.value as Sexo)}
                    className="w-12 iron-input px-1"
                  >
                    <option value="F">F</option>
                    <option value="M">M</option>
                    <option value="X">X</option>
                  </select>
                  <label className="font-bold text-slate-800 ml-1">Ficha:</label>
                  <input
                    type="text"
                    value={numeroFicha}
                    onChange={(e) => setNumeroFicha(e.target.value)}
                    placeholder="Nro Ficha"
                    className="flex-1 iron-input font-mono"
                  />
                </div>

                {/* Fila 3 (Punto 5): Datos de Factura (Nro Fact, Fecha, Entregó, Facturó) */}
                <div className="col-span-2 sm:col-span-3 flex items-center gap-1">
                  <label className="font-bold text-slate-800 whitespace-nowrap">Nro Fact.:</label>
                  <input
                    type="text"
                    value={numeroFactura}
                    onChange={(e) => setNumeroFactura(e.target.value)}
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div className="col-span-1 sm:col-span-3 flex items-center gap-1">
                  <label className="font-bold text-slate-800 whitespace-nowrap">Fecha Fact:</label>
                  <input
                    type="date"
                    value={fechaFactura}
                    onChange={(e) => setFechaFactura(e.target.value)}
                    className="w-full iron-input font-mono"
                  />
                </div>
                <div className="col-span-1 sm:col-span-3 flex items-center gap-1">
                  <label className="font-bold text-slate-800 whitespace-nowrap">Entregó:</label>
                  <input
                    type="text"
                    value={entrego}
                    onChange={(e) => setEntrego(e.target.value)}
                    className="w-full iron-input"
                  />
                </div>
                <div className="col-span-2 sm:col-span-3 flex items-center gap-1">
                  <label className="font-bold text-slate-800 whitespace-nowrap">Facturó:</label>
                  <input
                    type="text"
                    value={facturo}
                    onChange={(e) => setFacturo(e.target.value)}
                    className="w-full iron-input"
                  />
                </div>
              </div>
            </div>
          </section>

          {mainTab === 'quick-sale' ? (
            /* PESTAÑA 1: VENTA RÁPIDA CON RENGLONES (Categorías genéricas + precio editable) */
            <section className="flex-1 min-h-0 flex flex-col gap-1.5">
              <div className="iron-groupbox px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 shrink-0 text-xs">
                <span className="font-bold text-[#003366] mr-1">Agregar rápido:</span>
                {['011', '008', '003', '007', '001', '002', '005'].map((cod) => {
                  const rub = IRON_RUBROS_CATALOG.find((r) => r.codigo === cod);
                  if (!rub) return null;
                  return (
                    <button
                      key={cod}
                      type="button"
                      onClick={() => {
                        const newLine: IronInvoiceLine = {
                          id: `ql-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                          codigo: rub.codigo,
                          detalle: rub.detalle,
                          cantidad: 1,
                          unitario: rub.precioSugerido,
                          subtotal: rub.precioSugerido,
                          ivaPorcentaje: 21,
                          importeFinal: rub.precioSugerido,
                          kind:
                            rub.categoria === 'armazon'
                              ? 'armazon'
                              : rub.categoria === 'compostura'
                              ? 'compostura'
                              : 'accesorio',
                        };
                        setQuickLines((prev) => [...prev, newLine]);
                      }}
                      className="px-2.5 py-1 iron-btn-classic text-xs font-bold"
                    >
                      + {rub.detalle}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => openSelector('accesorios')}
                  className="px-2.5 py-1 iron-btn-primary text-xs"
                >
                  + Elegir de Inventario (F1)
                </button>
              </div>

              <div className="flex-1 min-h-0 flex gap-1">
                <div className="w-11 shrink-0 flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => openSelector('rubros')}
                    className="py-2 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] text-white rounded-xs flex flex-col items-center"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span className="text-[11px] font-bold font-mono">F1</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelectedLine}
                    className="py-2 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] hover:from-rose-600 hover:to-rose-800 text-white rounded-xs flex flex-col items-center"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="text-[10px] font-bold">Del</span>
                  </button>
                </div>

                <div className="flex-1 iron-grid-surface overflow-y-auto">
                  <table className="w-full border-collapse text-[13px]">
                    <thead className="sticky top-0 bg-[#c8ced6] border-b border-slate-500 text-xs font-bold">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left w-16 border-r border-slate-400">
                          Cód.
                        </th>
                        <th className="py-1.5 px-3 text-left border-r border-slate-400">
                          Detalle (Editable)
                        </th>
                        <th className="py-1.5 px-2 text-right w-20 border-r border-slate-400">
                          Cant.
                        </th>
                        <th className="py-1.5 px-2.5 text-right w-32 border-r border-slate-400">
                          Precio Unit. ($)
                        </th>
                        <th className="py-1.5 px-3 text-right w-32 bg-[#e8cfa6]">
                          Importe Final
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {quickLines.map((line) => {
                        const isSel = quickSelectedLineId === line.id;
                        return (
                          <tr
                            key={line.id}
                            onClick={() => setQuickSelectedLineId(line.id)}
                            className={`border-b border-[#c5dcc5] ${
                              isSel ? 'bg-[#2da42d] text-white' : 'hover:bg-[#dcf2dc]'
                            }`}
                          >
                            <td className="py-1 px-2.5 font-mono border-r border-[#bed6be]">
                              {line.codigo}
                            </td>
                            <td className="py-1 px-2 border-r border-[#bed6be]">
                              <input
                                type="text"
                                value={line.detalle}
                                onChange={(e) =>
                                  setQuickLines((prev) =>
                                    prev.map((it) =>
                                      it.id === line.id ? { ...it, detalle: e.target.value } : it
                                    )
                                  )
                                }
                                className="w-full bg-white text-slate-900 border border-slate-400 rounded-xs px-2 py-0.5 text-xs"
                              />
                            </td>
                            <td className="py-1 px-2 border-r border-[#bed6be]">
                              <input
                                type="number"
                                min={1}
                                value={line.cantidad}
                                onChange={(e) => {
                                  const qty = Math.max(1, Number(e.target.value) || 1);
                                  setQuickLines((prev) =>
                                    prev.map((it) =>
                                      it.id === line.id
                                        ? {
                                            ...it,
                                            cantidad: qty,
                                            subtotal: qty * it.unitario,
                                            importeFinal: qty * it.unitario,
                                          }
                                        : it
                                    )
                                  );
                                }}
                                className="w-full bg-white text-slate-900 font-mono text-right border border-slate-400 rounded-xs px-1.5 py-0.5 text-xs"
                              />
                            </td>
                            <td className="py-1 px-2 border-r border-[#bed6be]">
                              <input
                                type="number"
                                min={0}
                                value={line.unitario}
                                onChange={(e) => {
                                  const unit = Math.max(0, Number(e.target.value) || 0);
                                  setQuickLines((prev) =>
                                    prev.map((it) =>
                                      it.id === line.id
                                        ? {
                                            ...it,
                                            unitario: unit,
                                            subtotal: it.cantidad * unit,
                                            importeFinal: it.cantidad * unit,
                                          }
                                        : it
                                    )
                                  );
                                }}
                                className="w-full bg-white text-slate-900 font-mono font-bold text-right border border-slate-400 rounded-xs px-1.5 py-0.5 text-xs"
                              />
                            </td>
                            <td className="py-1 px-3 text-right font-mono font-bold">
                              {formatCurrency(line.importeFinal)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          ) : (
            /* PESTAÑA 2: ANTEOJOS RECETADOS AÉREOS (O.T.) */
            <>
              {/* GROUPBOX 2: GRADUACIÓN (LEJOS/INTERMEDIO/CERCA) + TIPO LENTE + DI OD/OI + SÚPER SENSOR + MARCO */}
              <section className="iron-groupbox px-2.5 py-1.5 shrink-0">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-start text-xs">
                  {/* Bloque Izquierdo: 3 Apartados Lejos/Intermedio/Cerca + Matriz OD/OI */}
                  <div className="lg:col-span-5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        {(
                          [
                            ['lejos', 'Lejos'],
                            ['intermedio', 'Intermedio'],
                            ['cerca', 'Cerca'],
                          ] as const
                        ).map(([tId, tLabel]) => (
                          <button
                            key={tId}
                            type="button"
                            onClick={() => setRxTab(tId)}
                            className={`px-2 py-0.5 rounded-xs border text-[11px] font-bold ${
                              rxTab === tId
                                ? 'bg-[#003366] text-white border-[#002244]'
                                : 'bg-white text-slate-700 border-slate-400'
                            }`}
                          >
                            {tLabel}
                          </button>
                        ))}
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-xs font-mono text-[11px] font-extrabold border ${
                          stockVsLab.isLaboratory
                            ? 'bg-amber-200 border-amber-600 text-amber-950'
                            : 'bg-emerald-200 border-emerald-700 text-emerald-950'
                        }`}
                        title={
                          stockVsLab.isLaboratory
                            ? stockVsLab.reasons.join(' · ')
                            : 'Dentro de rango estándar de stock'
                        }
                      >
                        {stockVsLab.isLaboratory ? 'LABORATORIO' : 'STOCK'}
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 items-center font-bold text-[10px] text-slate-700">
                      <span className="col-span-1 text-[#003366]">OJO</span>
                      <span className="col-span-2 text-center">Esférico</span>
                      <span className="col-span-2 text-center">Cilíndrico</span>
                      <span className="col-span-2 text-center">Eje (0-180°)</span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 items-center">
                      <span className="col-span-1 font-mono font-bold bg-slate-200 px-1 py-1 rounded-xs text-center">
                        OD
                      </span>
                      <input
                        type="number"
                        step="0.25"
                        value={activeOd.esferico}
                        onChange={(e) =>
                          handleSetActiveRx('od', 'esferico', parseFloat(e.target.value) || 0)
                        }
                        className="col-span-2 iron-input font-mono font-bold text-center"
                      />
                      <input
                        type="number"
                        step="0.25"
                        value={activeOd.cilindrico}
                        onChange={(e) =>
                          handleSetActiveRx('od', 'cilindrico', parseFloat(e.target.value) || 0)
                        }
                        className="col-span-2 iron-input font-mono font-bold text-center"
                      />
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={activeOd.eje}
                        onChange={(e) =>
                          handleSetActiveRx('od', 'eje', parseInt(e.target.value, 10) || 0)
                        }
                        className="col-span-2 iron-input font-mono text-center"
                      />
                    </div>

                    <div className="grid grid-cols-7 gap-1 items-center">
                      <span className="col-span-1 font-mono font-bold bg-slate-200 px-1 py-1 rounded-xs text-center">
                        OI
                      </span>
                      <input
                        type="number"
                        step="0.25"
                        value={activeOi.esferico}
                        onChange={(e) =>
                          handleSetActiveRx('oi', 'esferico', parseFloat(e.target.value) || 0)
                        }
                        className="col-span-2 iron-input font-mono font-bold text-center"
                      />
                      <input
                        type="number"
                        step="0.25"
                        value={activeOi.cilindrico}
                        onChange={(e) =>
                          handleSetActiveRx('oi', 'cilindrico', parseFloat(e.target.value) || 0)
                        }
                        className="col-span-2 iron-input font-mono font-bold text-center"
                      />
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={activeOi.eje}
                        onChange={(e) =>
                          handleSetActiveRx('oi', 'eje', parseInt(e.target.value, 10) || 0)
                        }
                        className="col-span-2 iron-input font-mono text-center"
                      />
                    </div>
                  </div>

                  {/* Bloque Central: Apartado Tipo Lente + DI OD/OI + AP + Altura Película + Súper Sensor + Medidas + Largo */}
                  <div className="lg:col-span-4 space-y-1 border-t lg:border-t-0 lg:border-x border-slate-300 pt-1 lg:pt-0 lg:px-2">
                    <div className="grid grid-cols-2 gap-1">
                      <select
                        value={desiredLensType}
                        onChange={(e) => setDesiredLensType(e.target.value as LensType)}
                        className="iron-input font-bold text-xs"
                      >
                        {LENS_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {desiredLensType === 'Bifocal' ? (
                        <select
                          value={bifocalDesign}
                          onChange={(e) => setBifocalDesign(e.target.value as BifocalDesign)}
                          className="iron-input font-bold text-xs bg-amber-50"
                        >
                          {BIFOCAL_DESIGNS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSensorOpen(true)}
                          className="iron-btn-primary text-xs px-2 flex items-center justify-center gap-1"
                        >
                          <ScanEye className="w-3.5 h-3.5 text-cyan-300" />
                          <span>Súper Sensor</span>
                        </button>
                      )}
                    </div>

                    {/* DI OD / DI OI / AP / Alt. Película (Punto 2) */}
                    <div className="grid grid-cols-4 gap-1 text-center">
                      <div>
                        <label className="block text-[10px] font-bold">DI OD</label>
                        <input
                          type="number"
                          step="0.5"
                          value={diOD}
                          onChange={(e) => setDiOD(parseFloat(e.target.value) || 31)}
                          className="w-full iron-input font-mono font-bold text-center px-1"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold">DI OI</label>
                        <input
                          type="number"
                          step="0.5"
                          value={diOI}
                          onChange={(e) => setDiOI(parseFloat(e.target.value) || 31)}
                          className="w-full iron-input font-mono font-bold text-center px-1"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold">Alt. Pup.</label>
                        <input
                          type="number"
                          step="0.5"
                          value={ap}
                          onChange={(e) => setAp(parseFloat(e.target.value) || 21)}
                          className="w-full iron-input font-mono font-bold text-center px-1"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold">
                          {desiredLensType === 'Bifocal' ? 'Alt. Pelíc.' : 'Sensor'}
                        </label>
                        {desiredLensType === 'Bifocal' ? (
                          <input
                            type="number"
                            step="0.5"
                            value={alturaPeliculaMm}
                            onChange={(e) =>
                              setAlturaPeliculaMm(parseFloat(e.target.value) || 16)
                            }
                            className="w-full iron-input font-mono font-bold text-center px-1 bg-amber-50"
                          />
                        ) : (
                          <div className="iron-sunken-box h-[30px] flex items-center justify-center font-mono text-xs font-bold">
                            DI {diTotal}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Medidas Armazón incluyendo LARGO (Punto 4) */}
                    <div className="grid grid-cols-5 gap-1 text-center">
                      <div>
                        <label className="block text-[10px] font-bold">Calibre</label>
                        <input
                          type="number"
                          value={medidas.calibreA}
                          onChange={(e) =>
                            setMedidas({ ...medidas, calibreA: Number(e.target.value) })
                          }
                          className="w-full iron-input font-mono text-center px-1"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold">Puente</label>
                        <input
                          type="number"
                          value={medidas.puenteDBL}
                          onChange={(e) =>
                            setMedidas({ ...medidas, puenteDBL: Number(e.target.value) })
                          }
                          className="w-full iron-input font-mono text-center px-1"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold">Altura</label>
                        <input
                          type="number"
                          value={medidas.alturaB}
                          onChange={(e) =>
                            setMedidas({ ...medidas, alturaB: Number(e.target.value) })
                          }
                          className="w-full iron-input font-mono text-center px-1"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold">Diag.</label>
                        <input
                          type="number"
                          value={medidas.diagonalED}
                          onChange={(e) =>
                            setMedidas({ ...medidas, diagonalED: Number(e.target.value) })
                          }
                          className="w-full iron-input font-mono text-center px-1"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#003366]">
                          Largo
                        </label>
                        <input
                          type="number"
                          value={medidas.largoMm || 140}
                          onChange={(e) =>
                            setMedidas({ ...medidas, largoMm: Number(e.target.value) })
                          }
                          className="w-full iron-input font-mono font-bold text-center px-1"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bloque Derecho: Armazón (Material, Montaje, Clip-On) + Cuándo Retira (+ AVISAR) + Botón 3D */}
                  <div className="lg:col-span-3 space-y-1">
                    <div className="grid grid-cols-2 gap-1">
                      <select
                        value={frameMaterial}
                        onChange={(e) => setFrameMaterial(e.target.value as FrameMaterial)}
                        className="iron-input font-semibold text-xs"
                        title="Material del Armazón"
                      >
                        {FRAME_MATERIALS.map((m) => (
                          <option key={m} value={m}>
                            Mat: {m}
                          </option>
                        ))}
                      </select>
                      <select
                        value={frameMountType}
                        onChange={(e) => setFrameMountType(e.target.value as FrameMountType)}
                        className="iron-input font-semibold text-xs"
                        title="Tipo de montaje del Armazón"
                      >
                        {FRAME_MOUNTS.map((mt) => (
                          <option key={mt} value={mt}>
                            {mt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between gap-1.5">
                      <label className="flex items-center gap-1 font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={esClipOn}
                          onChange={(e) => setEsClipOn(e.target.checked)}
                        />
                        <span>Armazón Clip-On</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setThicknessModalOpen(true)}
                        className="px-2.5 py-1 iron-btn-primary text-xs flex items-center gap-1"
                      >
                        <Box className="w-3.5 h-3.5 text-cyan-300" />
                        <span>Vista 3D / Campos</span>
                      </button>
                    </div>

                    {/* Cuándo retira + AVISAR (Punto 13) */}
                    <div className="grid grid-cols-12 gap-1 items-center pt-0.5">
                      <input
                        type="date"
                        disabled={avisarRetiro}
                        value={fechaRetiro}
                        onChange={(e) => setFechaRetiro(e.target.value)}
                        className="col-span-5 iron-input font-mono text-[11px] px-1"
                      />
                      <input
                        type="time"
                        disabled={avisarRetiro}
                        value={horaRetiro}
                        onChange={(e) => setHoraRetiro(e.target.value)}
                        className="col-span-3 iron-input font-mono text-[11px] px-1"
                      />
                      <label
                        className={`col-span-4 h-[30px] px-1.5 rounded-xs border flex items-center justify-center gap-1 font-bold cursor-pointer ${
                          avisarRetiro
                            ? 'bg-amber-300 border-amber-700 text-amber-950'
                            : 'bg-white border-slate-400 text-slate-800'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={avisarRetiro}
                          onChange={(e) => setAvisarRetiro(e.target.checked)}
                        />
                        <span>AVISAR</span>
                      </label>
                    </div>
                  </div>
                </div>
              </section>

              {/* GRILLA VERDE + BOTONERA IZQUIERDA + APARTADO OBSERVACIONES DESTACADO (Punto 12) */}
              <section className="flex-1 min-h-[105px] flex gap-1 overflow-hidden">
                <div className="w-11 shrink-0 flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => openSelector('rubros')}
                    title="Agregar / Cambiar Producto (F1)"
                    className="py-1.5 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] text-white rounded-xs flex flex-col items-center"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span className="text-[10px] font-bold font-mono">F1</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openSelector('especiales')}
                    title="Tratamientos Especiales y Filtros de Color"
                    className="py-1.5 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] text-white rounded-xs flex flex-col items-center"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-bold">Esp.</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setThicknessModalOpen(true)}
                    title="Vista 3D de Grosor y Campos Visuales"
                    className="py-1.5 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] text-white rounded-xs flex flex-col items-center"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-bold">3D</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelectedLine}
                    title="Quitar renglón (Del)"
                    className="py-1.5 bg-gradient-to-b from-[#2a7de1] to-[#1455a6] hover:from-rose-600 hover:to-rose-800 text-white rounded-xs flex flex-col items-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 flex flex-col gap-1 min-w-0">
                  <div className="flex-1 iron-grid-surface overflow-y-auto">
                    <table className="w-full border-collapse text-[13px]">
                      <thead className="sticky top-0 z-10 bg-[#c8ced6] text-slate-900 border-b border-slate-500 text-xs font-bold">
                        <tr>
                          <th className="py-1 px-2 text-left w-14 border-r border-slate-400">
                            Cód.
                          </th>
                          <th className="py-1 px-2.5 text-left border-r border-slate-400">
                            Detalle (Doble clic para cambiar Armazón, Cristal o Tratamientos)
                          </th>
                          <th className="py-1 px-2 text-right w-14 border-r border-slate-400">
                            Cant.
                          </th>
                          <th className="py-1 px-2 text-right w-24 border-r border-slate-400">
                            Unitario
                          </th>
                          <th className="py-1 px-2 text-right w-24 border-r border-slate-400 bg-[#b8deb8]">
                            Subtotal
                          </th>
                          <th className="py-1 px-2.5 text-right w-28 bg-[#e8cfa6]">
                            Importe Final
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {gridLines.map((line) => {
                          const isSelected = selectedRowKey === line.id;
                          return (
                            <tr
                              key={line.id}
                              onClick={() => setSelectedRowKey(line.id)}
                              onDoubleClick={() => {
                                if (line.kind === 'armazon') openSelector('armazones');
                                else if (line.kind === 'cristal') openSelector('cristales');
                                else if (line.kind === 'tratamiento') openSelector('especiales');
                                else openSelector('rubros');
                              }}
                              className={`border-b border-[#c5dcc5] cursor-pointer ${
                                isSelected
                                  ? 'bg-[#2da42d] text-white font-semibold'
                                  : 'hover:bg-[#dcf2dc] text-slate-900'
                              }`}
                            >
                              <td className="py-1 px-2 font-mono border-r border-[#bed6be]">
                                {line.codigo}
                              </td>
                              <td className="py-1 px-2.5 border-r border-[#bed6be]">
                                {line.detalle}
                              </td>
                              <td className="py-1 px-2 text-right font-mono border-r border-[#bed6be]">
                                {line.cantidad}
                              </td>
                              <td className="py-1 px-2 text-right font-mono border-r border-[#bed6be]">
                                {formatCurrency(line.unitario)}
                              </td>
                              <td
                                className={`py-1 px-2 text-right font-mono border-r border-[#bed6be] ${
                                  isSelected
                                    ? 'bg-[#248f24] text-white'
                                    : 'bg-[#aee8ae] text-slate-950'
                                }`}
                              >
                                {formatCurrency(line.subtotal)}
                              </td>
                              <td className="py-1 px-2.5 text-right font-mono font-bold">
                                {formatCurrency(line.importeFinal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Punto 12: Apartado de Observaciones destacado con otro color */}
                  <div className="bg-[#fff7d6] border border-[#d97706] rounded-xs px-2.5 py-1 flex items-center gap-2 shrink-0 text-xs">
                    <span className="font-extrabold text-[#92400e] whitespace-nowrap">
                      OBSERVACIONES IMPORTANTES:
                    </span>
                    <input
                      type="text"
                      value={observacionesEspeciales}
                      onChange={(e) => setObservacionesEspeciales(e.target.value)}
                      placeholder="Aclaraciones técnicas, base más plana para Clip-On, avisar por WhatsApp..."
                      className="flex-1 bg-white/90 border border-[#f59e0b] rounded-xs px-2 py-0.5 text-slate-950 font-medium focus:outline-none"
                    />
                  </div>
                </div>
              </section>
            </>
          )}

          {/* PIE DE FACTURACIÓN: OBRA SOCIAL, SEÑA, SALDO Y FORMAS DE PAGO EXACTAS (Punto 15) */}
          <section className="iron-groupbox px-3 py-1.5 shrink-0">
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
              <div>
                <label className="block text-[11px] font-bold text-slate-700">Subtotal Bruto</label>
                <div className="iron-sunken-box px-2 py-1 text-right font-mono text-[14px] font-bold text-slate-900">
                  {formatCurrency(subtotal)}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-emerald-900">
                  Dto. O.S. ({selectedInsurance?.nombre || 'Part.'})
                </label>
                <div className="iron-sunken-box px-2 py-1 text-right font-mono text-[14px] font-bold text-emerald-800">
                  -{formatCurrency(descuentoOS)}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-900">Total Neto</label>
                <div className="iron-sunken-box px-2 py-1 text-right font-mono text-[14px] font-extrabold text-slate-950">
                  {formatCurrency(totalNeto)}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700">Forma de Pago</label>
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
                  SALDO PENDIENTE
                </label>
                <div
                  className={`iron-sunken-box px-2 py-1 text-right font-mono text-[15px] font-extrabold ${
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
              <div className="text-[11px] text-amber-800 font-semibold mt-0.5 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>La seña supera el total; cubre el 100% sin saldo pendiente.</span>
              </div>
            )}
          </section>
        </form>
      )}

      {/* MODAL +F1 PRODUCTOS */}
      <ProductSelectorModalF1
        isOpen={selectorOpen}
        initialCategory={selectorCategory}
        onClose={() => setSelectorOpen(false)}
        od={rxForLensCheckOd}
        oi={rxForLensCheckOi}
        desiredLensType={desiredLensType}
        desiredBifocalDesign={bifocalDesign}
        frames={frames}
        selectedFrameId={selectedFrameId}
        onSelectFrame={handleSelectFrame}
        onCreateNewFrame={addOrUpdateFrame}
        nextFrameBarcode={nextFrameBarcode}
        lenses={lenses}
        selectedLensId={activeLens?.id || selectedLensId}
        onSelectLens={handleSelectLensAndAutoTreatments}
        onlyContactLenses={onlyContactLenses}
        onToggleContactLenses={setOnlyContactLenses}
        selectedTreatments={selectedTreatments}
        onToggleTreatment={toggleTreatment}
        selectedSpecialTreatments={selectedSpecialTreatments}
        onToggleSpecialTreatment={toggleSpecialTreatment}
        accessories={accessories}
        onAddExtraLine={(line) => {
          if (mainTab === 'quick-sale') {
            setQuickLines((prev) => [...prev, line]);
          } else {
            setExtraLines((prev) => [...prev, line]);
          }
        }}
      />

      {/* MODAL SÚPER SENSOR */}
      <SuperSensorModal
        isOpen={sensorOpen}
        onClose={() => setSensorOpen(false)}
        initialDiOD={diOD}
        initialDiOI={diOI}
        initialAp={ap}
        initialAlturaPelicula={alturaPeliculaMm}
        initialMedidas={medidas}
        onApplyMeasurement={handleApplySensor}
      />

      {/* MODAL BUSCAR PACIENTE */}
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

      {/* MODAL VISTA 3D DEL CRISTAL, PROTRUSIÓN CLIP-ON Y CAMPOS VISUALES */}
      {thicknessModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-4xl bg-[#e3e7ed] border-2 border-slate-600 shadow-2xl rounded-xs overflow-hidden">
            <div className="iron-banner px-4 py-2 flex items-center justify-between">
              <span className="font-bold text-xs">
                VISTA 3D — ARMAZÓN, GROSOR POR ZONA, PROTRUSIÓN Y CAMPOS VISUALES
              </span>
              <button type="button" onClick={() => setThicknessModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <LensThicknessPreviewSvg
                od={rxForLensCheckOd}
                oi={rxForLensCheckOi}
                di={diTotal}
                diOD={diOD}
                diOI={diOI}
                ap={ap}
                alturaPeliculaMm={alturaPeliculaMm}
                medidas={medidas}
                selectedIndex={activeLens?.indice || 1.56}
                lensType={desiredLensType}
                bifocalDesign={bifocalDesign}
                frameMountType={frameMountType}
                frameMaterial={frameMaterial}
                esClipOn={esClipOn}
                onAddFlatBaseObservation={(msg) => {
                  handleAddFlatBaseObs(msg);
                  setThicknessModalOpen(false);
                }}
                onSelectIndexPreview={(idx: RefractiveIndex) => {
                  const m = compatibleLenses.find((l) => l.indice === idx);
                  if (m) handleSelectLensAndAutoTreatments(m);
                }}
              />
              <div className="flex justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setThicknessModalOpen(false)}
                  className="px-5 py-1.5 iron-btn-primary text-xs"
                >
                  Cerrar Vista 3D
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <WorkOrderReceiptModal
        order={createdOrderForPrint}
        onClose={() => setCreatedOrderForPrint(null)}
      />
    </div>
  );
};
