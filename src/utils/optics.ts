import {
  EstimatedThickness,
  EyePrescription,
  FrameMeasurements,
  LensCatalogItem,
  LensTreatment,
  LensType,
  RefractiveIndex,
} from '../types/optical';

/**
 * Regla óptica de Stock vs Laboratorio:
 * - Esférico que supera ±6.00 D -> Laboratorio
 * - Cilíndrico que supera ±2.00 D -> Laboratorio
 * - Suma absoluta |Esf| + |Cil| que supera 6.00 D -> Laboratorio
 */
export interface StockVsLabEvaluation {
  isLaboratory: boolean;
  odIsLab: boolean;
  oiIsLab: boolean;
  reasons: string[];
}

function checkEyeLab(rx: EyePrescription, label: 'OD' | 'OI'): string[] {
  const esf = Math.abs(Number(rx.esferico) || 0);
  const cil = Math.abs(Number(rx.cilindrico) || 0);
  const sum = esf + cil;
  const reasons: string[] = [];

  if (esf > 6.0) {
    reasons.push(`${label}: Esférico (${formatDiopter(rx.esferico)}) supera ±6.00 D`);
  }
  if (cil > 2.0) {
    reasons.push(`${label}: Cilíndrico (${formatDiopter(rx.cilindrico)}) supera ±2.00 D`);
  }
  if (sum > 6.0 && esf <= 6.0 && cil <= 2.0) {
    reasons.push(
      `${label}: Suma |Esf|+|Cil| (${sum.toFixed(2)} D) supera 6.00 D`
    );
  }
  return reasons;
}

export function evaluateStockVsLaboratory(
  od: EyePrescription,
  oi: EyePrescription,
  lensType?: LensType
): StockVsLabEvaluation {
  const odReasons = checkEyeLab(od, 'OD');
  const oiReasons = checkEyeLab(oi, 'OI');
  const reasons = [...odReasons, ...oiReasons];

  if (lensType === 'Multifocal' || lensType === 'Ocupacional') {
    reasons.push(`Diseño ${lensType} requiere tallado en laboratorio`);
  }

  return {
    isLaboratory: reasons.length > 0,
    odIsLab: odReasons.length > 0,
    oiIsLab: oiReasons.length > 0,
    reasons,
  };
}

/**
 * Calcula el espesor estimado de centro, borde y protrusión frontal hacia adelante en mm.
 * En graduaciones positivas o curva base elevada, calcula cuánto sobresale la cara anterior
 * respecto del plano del aro (clave para armazones Clip-On).
 */
export function calculateEyeThickness(
  rx: EyePrescription,
  medidas: FrameMeasurements,
  di: number,
  indice: RefractiveIndex
): { centroMm: number; bordeMm: number; protrusionMm: number } {
  const esf = Number(rx.esferico) || 0;
  const cil = Number(rx.cilindrico) || 0;
  const meridian1 = esf;
  const meridian2 = esf + cil;
  const maxNegativePower = Math.min(meridian1, meridian2);
  const maxPositivePower = Math.max(meridian1, meridian2);

  const frameGCD = (Number(medidas.calibreA) || 52) + (Number(medidas.puenteDBL) || 18);
  const patientDI = Number(di) || 62;
  const decentration = Math.max(0, (frameGCD - patientDI) / 2);

  const effectiveDiameter =
    (Number(medidas.diagonalED) || Number(medidas.calibreA) || 52) + decentration * 2;
  const r = effectiveDiameter / 2;

  const n = Number(indice) || 1.56;
  const minCenterMinus = n >= 1.67 ? 1.1 : n >= 1.59 ? 1.3 : 1.8;
  const minEdgePlus = n >= 1.67 ? 1.0 : 1.2;

  if (Math.abs(esf) < 0.12 && Math.abs(cil) < 0.12) {
    return { centroMm: 2.0, bordeMm: 2.0, protrusionMm: 0.6 };
  }

  if (Math.abs(maxNegativePower) >= Math.abs(maxPositivePower) && maxNegativePower < 0) {
    const power = Math.abs(maxNegativePower);
    const sagitta = (r * r * power) / (2000 * (n - 1));
    const centroMm = minCenterMinus;
    const bordeMm = Math.min(14.5, Number((centroMm + sagitta).toFixed(1)));
    // Lente negativa es plana/cóncava por delante: sobresale poco hacia adelante, más hacia atrás
    const protrusionMm = Number(Math.max(0.5, 0.8 + sagitta * 0.12).toFixed(1));
    return {
      centroMm: Number(centroMm.toFixed(1)),
      bordeMm,
      protrusionMm,
    };
  } else {
    const power = Math.abs(maxPositivePower);
    const sagitta = (r * r * power) / (2000 * (n - 1));
    const bordeMm = minEdgePlus;
    const centroMm = Math.min(12.5, Number((bordeMm + sagitta).toFixed(1)));
    // Lente positiva abomba hacia adelante: riesgo directo de rozar Clip-On
    const protrusionMm = Number((0.9 + sagitta * 0.72).toFixed(1));
    return {
      centroMm,
      bordeMm: Number(bordeMm.toFixed(1)),
      protrusionMm,
    };
  }
}

export function calculateEstimatedThickness(
  od: EyePrescription,
  oi: EyePrescription,
  medidas: FrameMeasurements,
  di: number,
  indice: RefractiveIndex
): EstimatedThickness {
  const odCalc = calculateEyeThickness(od, medidas, di, indice);
  const oiCalc = calculateEyeThickness(oi, medidas, di, indice);

  return {
    odCentroMm: odCalc.centroMm,
    odBordeMm: odCalc.bordeMm,
    oiCentroMm: oiCalc.centroMm,
    oiBordeMm: oiCalc.bordeMm,
    odProtrusionMm: odCalc.protrusionMm,
    oiProtrusionMm: oiCalc.protrusionMm,
  };
}

export interface LensCompatibilityResult {
  compatible: boolean;
  reasons: string[];
}

function normalizeTreatmentTag(t: LensTreatment): string {
  if (t === 'Filtro Blue Cut' || t === 'Filtro Azul (Blue Cut)') return 'bluecut';
  if (t === 'Antirreflex') return 'ar';
  if (t === 'Fotocromático' || t === 'Fotocromático c/ Antirreflex') return 'foto';
  if (
    t === 'Fotocromático Polarizado' ||
    t === 'Fotocromático Polarizado c/ Antirreflex'
  ) {
    return 'fotopol';
  }
  return t.toLowerCase();
}

export function evaluateLensCompatibility(
  lens: LensCatalogItem,
  od: EyePrescription,
  oi: EyePrescription,
  selectedTreatments: LensTreatment[],
  onlyContactLenses: boolean,
  desiredLensType?: LensType
): LensCompatibilityResult {
  const reasons: string[] = [];

  const isLensContact = lens.tipo === 'Lente de Contacto';
  if (onlyContactLenses && !isLensContact) {
    reasons.push('Solo se muestran Lentes de Contacto');
  } else if (!onlyContactLenses && isLensContact) {
    reasons.push('Es Lente de Contacto (usar pestaña Contactología)');
  }

  if (desiredLensType && !onlyContactLenses) {
    const isDesiredMono =
      desiredLensType === 'Monofocal Lejos' ||
      desiredLensType === 'Monofocal Cerca' ||
      desiredLensType === 'Monofocal';
    const isCatalogMono =
      lens.tipo === 'Monofocal' ||
      lens.tipo === 'Monofocal Lejos' ||
      lens.tipo === 'Monofocal Cerca';

    if (isDesiredMono && !isCatalogMono) {
      reasons.push(`Es ${lens.tipo} (buscando ${desiredLensType})`);
    } else if (!isDesiredMono && lens.tipo !== desiredLensType) {
      reasons.push(`Es ${lens.tipo} (buscando ${desiredLensType})`);
    }
  }

  if (od.esferico < lens.rangoEsfericoMin || od.esferico > lens.rangoEsfericoMax) {
    reasons.push(
      `OD Esf (${formatDiopter(od.esferico)}) fuera de rango [${formatDiopter(
        lens.rangoEsfericoMin
      )} a ${formatDiopter(lens.rangoEsfericoMax)}]`
    );
  }

  if (oi.esferico < lens.rangoEsfericoMin || oi.esferico > lens.rangoEsfericoMax) {
    reasons.push(
      `OI Esf (${formatDiopter(oi.esferico)}) fuera de rango [${formatDiopter(
        lens.rangoEsfericoMin
      )} a ${formatDiopter(lens.rangoEsfericoMax)}]`
    );
  }

  const maxCylAllowed = Math.abs(lens.rangoCilindricoMax);
  if (Math.abs(od.cilindrico) > maxCylAllowed) {
    reasons.push(
      `OD Cil (${formatDiopter(od.cilindrico)}) supera máx. (±${maxCylAllowed.toFixed(2)} D)`
    );
  }
  if (Math.abs(oi.cilindrico) > maxCylAllowed) {
    reasons.push(
      `OI Cil (${formatDiopter(oi.cilindrico)}) supera máx. (±${maxCylAllowed.toFixed(2)} D)`
    );
  }

  const lensCompatSet = new Set(lens.tratamientosCompatibles.map(normalizeTreatmentTag));
  for (const treatment of selectedTreatments) {
    const norm = normalizeTreatmentTag(treatment);
    const hasExact = lens.tratamientosCompatibles.includes(treatment);
    const hasNorm = lensCompatSet.has(norm);
    // Si pide Fotocromático c/ Antirreflex, requiere foto y ar
    if (treatment === 'Fotocromático c/ Antirreflex') {
      if (!hasExact && !(lensCompatSet.has('foto') && lensCompatSet.has('ar'))) {
        reasons.push(`No admite "${treatment}"`);
      }
    } else if (treatment === 'Fotocromático Polarizado c/ Antirreflex') {
      if (!hasExact && !(lensCompatSet.has('fotopol') && lensCompatSet.has('ar'))) {
        reasons.push(`No admite "${treatment}"`);
      }
    } else if (!hasExact && !hasNorm) {
      reasons.push(`No admite tratamiento "${treatment}"`);
    }
  }

  return {
    compatible: reasons.length === 0,
    reasons,
  };
}

export function formatDiopter(value: number): string {
  const num = Number(value) || 0;
  if (num > 0) return `+${num.toFixed(2)}`;
  return num.toFixed(2);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export async function compressImageToBase64(
  file: File
): Promise<{ base64: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no válido'));
      img.onload = () => {
        const MAX_WIDTH = 320;
        const MAX_HEIGHT = 240;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el contexto Canvas 2D'));
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let base64 = canvas.toDataURL('image/webp', 0.7);
        if (!base64.startsWith('data:image/webp')) {
          base64 = canvas.toDataURL('image/jpeg', 0.68);
        }

        const sizeKb = Math.round((base64.length * 3) / 4 / 1024);
        resolve({ base64, sizeKb });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function generateBarcodeBars(code: string): number[] {
  const clean = (code || 'ARM-000001').toUpperCase();
  const bars: number[] = [2, 1, 1, 2, 1, 2];
  for (let i = 0; i < clean.length; i++) {
    const charCode = clean.charCodeAt(i);
    const b1 = (charCode % 3) + 1;
    const s1 = ((charCode >> 2) % 2) + 1;
    const b2 = ((charCode >> 3) % 3) + 1;
    const s2 = ((charCode >> 5) % 2) + 1;
    bars.push(b1, s1, b2, s2);
  }
  bars.push(2, 1, 2, 1, 1, 2);
  return bars;
}

export function createFrameSvgDataUri(
  marca: string,
  material: string,
  accentColor: string = '#003366'
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="320" height="200">
    <rect width="320" height="200" fill="#f8fafc"/>
    <circle cx="160" cy="100" r="85" fill="${accentColor}" fill-opacity="0.06"/>
    <path d="M 38 86 L 78 66" stroke="${accentColor}" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
    <path d="M 282 86 L 242 66" stroke="${accentColor}" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
    <rect x="44" y="70" width="96" height="62" rx="22" fill="#e0f2fe" fill-opacity="0.45" stroke="${accentColor}" stroke-width="6"/>
    <rect x="180" y="70" width="96" height="62" rx="22" fill="#e0f2fe" fill-opacity="0.45" stroke="${accentColor}" stroke-width="6"/>
    <path d="M 140 88 Q 160 76 180 88" fill="none" stroke="${accentColor}" stroke-width="5" stroke-linecap="round"/>
    <line x1="65" y1="115" x2="95" y2="82" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    <line x1="201" y1="115" x2="231" y2="82" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    <text x="160" y="168" font-family="sans-serif" font-size="13" font-weight="700" fill="#334155" text-anchor="middle">${marca} · ${material}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
