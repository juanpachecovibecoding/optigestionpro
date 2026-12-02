export type Sexo = 'M' | 'F' | 'X';

export interface Client {
  id: string;
  nombre: string;
  dni: string;
  telefono: string;
  direccion?: string;
  edad: number;
  sexo: Sexo;
  obraSocialId: string;
  planId: string;
  numeroAfiliado: string;
  createdAt: string;
}

export type FrameMaterial = 'Acetato' | 'Metal' | 'Titanio' | 'TR90' | 'Inyectado' | 'Madera';

export interface FrameMeasurements {
  calibreA: number;
  puenteDBL: number;
  alturaB: number;
  diagonalED: number;
}

export interface Frame {
  id: string;
  codigoBarras: string;
  marca: string;
  modelo: string;
  material: FrameMaterial;
  fotoBase64: string;
  medidas: FrameMeasurements;
  precio: number;
  stock: number;
}

export type LensType = 'Monofocal' | 'Bifocal' | 'Multifocal' | 'Ocupacional' | 'Lente de Contacto';

export type LensMaterial =
  | 'Orgánico CR-39'
  | 'Policarbonato'
  | 'Mineral'
  | 'Futurex'
  | 'Alto Índice'
  | 'Hidrogel Silicona';

export type RefractiveIndex = 1.49 | 1.56 | 1.59 | 1.60 | 1.67 | 1.74;

export type LensTreatment =
  | 'Antirreflex'
  | 'Filtro Azul (Blue Cut)'
  | 'Fotocromático'
  | 'Hidrofóbico'
  | 'Polarizado';

export interface LensCatalogItem {
  id: string;
  codigoRubro?: string;
  nombre: string;
  tipo: LensType;
  material: LensMaterial;
  indice: RefractiveIndex;
  rangoEsfericoMin: number;
  rangoEsfericoMax: number;
  rangoCilindricoMax: number;
  tratamientosCompatibles: LensTreatment[];
  precioBase: number;
}

export interface InsurancePlan {
  id: string;
  nombrePlan: string;
  porcentajeDescuentoCristales: number;
  porcentajeDescuentoArmazon: number;
  montoFijoCobertura: number;
}

export interface Insurance {
  id: string;
  nombre: string;
  planes: InsurancePlan[];
}

export interface EyePrescription {
  esferico: number;
  cilindrico: number;
  eje: number;
  adicion?: number;
}

export type PaymentMethod =
  | 'Efectivo'
  | 'Contado'
  | 'Transferencia'
  | 'Tarjeta Débito'
  | 'Tarjeta Crédito'
  | 'QR / MercadoPago';

export type WorkOrderStatus =
  | 'En Taller'
  | 'Pedido a Laboratorio'
  | 'Listo para Retirar'
  | 'Entregado';

export interface EstimatedThickness {
  odBordeMm: number;
  odCentroMm: number;
  oiBordeMm: number;
  oiCentroMm: number;
}

export interface IronRubroItem {
  clave: number;
  codigo: string;
  detalle: string;
  precioSugerido: number;
  ivaPorcentaje: number;
  categoria:
    | 'armazon'
    | 'cristal'
    | 'contacto'
    | 'tratamiento'
    | 'accesorio'
    | 'compostura'
    | 'modulo_convenio'
    | 'otro';
}

export interface IronInvoiceLine {
  id: string;
  codigo: string;
  detalle: string;
  cantidad: number;
  unitario: number;
  subtotal: number;
  ivaPorcentaje: number;
  importeFinal: number;
  kind: 'armazon' | 'cristal' | 'tratamiento' | 'accesorio' | 'modulo' | 'otro';
  refId?: string;
}

export interface WorkOrder {
  id: string;
  numeroOT: number;
  libro?: number;
  pagina?: number;
  puntoVenta?: string;
  tipoComprobante?: string;
  obsGeneral?: string;
  renglones?: IronInvoiceLine[];
  fechaCreacion: string;
  cliente: {
    clienteId: string;
    nombre: string;
    dni: string;
    telefono: string;
    direccion?: string;
    edad: number;
    sexo: Sexo;
  };
  graduacion: {
    od: EyePrescription;
    oi: EyePrescription;
    di: number;
    ap: number;
  };
  armazon: {
    frameId: string;
    marca: string;
    modelo?: string;
    material: FrameMaterial;
    codigoBarras: string;
    medidas: FrameMeasurements;
    precio: number;
  };
  productoCristal: {
    lensId: string;
    nombre: string;
    tipo: LensType;
    material: LensMaterial;
    indice: RefractiveIndex;
    tratamientosSeleccionados: LensTreatment[];
    esLenteContacto: boolean;
    precio: number;
  };
  grosorEstimado: EstimatedThickness;
  obraSocial: {
    obraSocialId: string;
    nombreOS: string;
    planId?: string;
    planNombre: string;
    numeroAfiliado: string;
    descuentoAplicado: number;
  };
  facturacion: {
    subtotal: number;
    descuentoOS: number;
    total: number;
    dejaSena: boolean;
    montoSena: number;
    formaPago: PaymentMethod;
    saldoPendiente: number;
  };
  entrega: {
    fechaRetiro: string;
    horaRetiro: string;
    estado: WorkOrderStatus;
  };
}

export type RepairType =
  | 'Soldadura'
  | 'Cambio de Patilla'
  | 'Tornillo / Tuerca'
  | 'Plaquetas'
  | 'Cambio de Tanza'
  | 'Ajuste / Calibrado'
  | 'Otro';

export type RepairStatus = 'Recibido' | 'En Reparación' | 'Listo' | 'Entregado';

export interface RepairOrder {
  id: string;
  fecha: string;
  clienteNombre: string;
  telefono: string;
  tipo: RepairType;
  condicionIngreso: string;
  detalles: string;
  observaciones: string;
  precio: number;
  facturacion: {
    sena: number;
    formaPago: PaymentMethod;
    saldo: number;
    pagado: boolean;
  };
  estado: RepairStatus;
}

export type ContactReplacementType = 'Mensual' | 'Quincenal' | 'Diario' | 'Anual';

export interface ContactologyRecord {
  id: string;
  clienteId: string;
  clienteNombre: string;
  dni?: string;
  telefono?: string;
  fecha: string;
  queratometriaOD: string;
  queratometriaOI: string;
  curvaBase: number;
  diametro: number;
  graduacionContactoOD: string;
  graduacionContactoOI: string;
  marcaLente: string;
  tipoReemplazo: ContactReplacementType;
  observacionesAdaptacion: string;
  fechaProximoControl: string;
}

export interface AccessoryItem {
  id: string;
  codigoRubro?: string;
  nombre: string;
  categoria: 'Estuches' | 'Líquidos y Limpieza' | 'Cordones y Cadenas' | 'Paños Microfibra' | 'Anteojos de Sol' | 'Otros';
  precio: number;
  stock: number;
  codigoBarras: string;
}

export interface AccessorySale {
  id: string;
  fecha: string;
  accessoryId: string;
  nombre: string;
  categoria: string;
  cantidad: number;
  precioUnitario: number;
  total: number;
  formaPago: PaymentMethod;
  clienteNombre?: string;
}

export interface FirebaseConfigInput {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}
