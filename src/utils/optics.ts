import {
  EstimatedThickness,
  EyePrescription,
  FrameMeasurements,
  LensCatalogItem,
  LensTreatment,
  RefractiveIndex,
} from '../types/optical';

/**
 * Calcula el espesor estimado de centro y borde de un cristal oftálmico en mm
 * usando la aproximación de sagita óptica:
 *   s ≈ (r^2 * |F|) / (2000 * (n - 1))
 * donde:
 *   r = radio efectivo en mm = (diagonalED / 2) + descentramiento
 *   descentramiento = max(0, ((calibreA + puenteDBL) - di) / 2)
 *   F = potencia máxima en el meridiano más fuerte
 *   n = índice de refracción
 */
export function calculateEyeThickness(
  rx: EyePrescription,
  medidas: FrameMeasurements,
  di: number,
  indice: RefractiveIndex
): { centroMm: number; bordeMm: number } {
  // Potencia equivalente en el meridiano de mayor espesor
  const esf = Number(rx.esferico) || 0;
  const cil = Number(rx.cilindrico) || 0;
  const meridian1 = esf;
  const meridian2 = esf + cil;
  // Para lentes negativas importa el meridiano más negativo; para positivas el más positivo
  const maxNegativePower = Math.min(meridian1, meridian2);
  const maxPositivePower = Math.max(meridian1, meridian2);

  const frameGCD = (Number(medidas.calibreA) || 52) + (Number(medidas.puenteDBL) || 18);
  const patientDI = Number(di) || 62;
  const decentration = Math.max(0, (frameGCD - patientDI) / 2);

  const effectiveDiameter = (Number(medidas.diagonalED) || Number(medidas.calibreA) || 52) + decentration * 2;
  const r = effectiveDiameter / 2; // radio efectivo en mm

  const n = Number(indice) || 1.56;

  // Espesor mínimo constructivo según índice
  const minCenterMinus = n >= 1.67 ? 1.1 : n >= 1.59 ? 1.3 : 1.8;
  const minEdgePlus = n >= 1.67 ? 1.0 : 1.2;

  if (Math.abs(esf) < 0.12 && Math.abs(cil) < 0.12) {
    return { centroMm: 2.0, bordeMm: 2.0 };
  }

  // Si predomina potencia negativa (miopía) -> centro delgado, borde más grueso
  if ( Math.abs(maxNegativePower) >= Math.abs(maxPositivePower) && maxNegativePower < 0 ) {
    const power = Math.abs(maxNegativePower);
    const sagitta = (r * r * power) / (2000 * (n - 1));
    const centroMm = minCenterMinus;
    const bordeMm = Math.min(14.5, Number((centroMm + sagitta).toFixed(1)));
    return {
      centroMm: Number(centroMm.toFixed(1)),
      bordeMm,
    };
  } else {
    // Hipermetropía / positiva -> borde delgado, centro convexo más grueso
    const power = Math.abs(maxPositivePower);
    const sagitta = (r * r * power) / (2000 * (n - 1));
    const bordeMm = minEdgePlus;
    const centroMm = Math.min(12.5, Number((bordeMm + sagitta).toFixed(1)));
    return {
      centroMm,
      bordeMm: Number(bordeMm.toFixed(1)),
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
  };
}

/**
 * Evalúa si un cristal o lente del catálogo es estrictamente compatible con:
 * 1) Graduación OD y OI (rangoEsfericoMin <= esf <= rangoEsfericoMax y abs(cil) <= abs(rangoCilindricoMax))
 * 2) Tratamientos seleccionados
 * 3) Modo lente de contacto vs cristal oftálmico
 */
export interface LensCompatibilityResult {
  compatible: boolean;
  reasons: string[];
}

export function evaluateLensCompatibility(
  lens: LensCatalogItem,
  od: EyePrescription,
  oi: EyePrescription,
  selectedTreatments: LensTreatment[],
  onlyContactLenses: boolean
): LensCompatibilityResult {
  const reasons: string[] = [];

  const isLensContact = lens.tipo === 'Lente de Contacto';
  if (onlyContactLenses && !isLensContact) {
    reasons.push('Solo se muestran Lentes de Contacto');
  } else if (!onlyContactLenses && isLensContact) {
    reasons.push('Es Lente de Contacto (activar filtro L.C.)');
  }

  // Verificar Esférico OD
  if (od.esferico < lens.rangoEsfericoMin || od.esferico > lens.rangoEsfericoMax) {
    reasons.push(
      `OD Esf (${formatDiopter(od.esferico)}) fuera de rango [${formatDiopter(lens.rangoEsfericoMin)} a ${formatDiopter(lens.rangoEsfericoMax)}]`
    );
  }

  // Verificar Esférico OI
  if (oi.esferico < lens.rangoEsfericoMin || oi.esferico > lens.rangoEsfericoMax) {
    reasons.push(
      `OI Esf (${formatDiopter(oi.esferico)}) fuera de rango [${formatDiopter(lens.rangoEsfericoMin)} a ${formatDiopter(lens.rangoEsfericoMax)}]`
    );
  }

  // Verificar Cilíndrico OD y OI
  const maxCylAllowed = Math.abs(lens.rangoCilindricoMax);
  if (Math.abs(od.cilindrico) > maxCylAllowed) {
    reasons.push(
      `OD Cil (${formatDiopter(od.cilindrico)}) supera máx. cilíndrico (±${maxCylAllowed.toFixed(2)} D)`
    );
  }
  if (Math.abs(oi.cilindrico) > maxCylAllowed) {
    reasons.push(
      `OI Cil (${formatDiopter(oi.cilindrico)}) supera máx. cilíndrico (±${maxCylAllowed.toFixed(2)} D)`
    );
  }

  // Verificar Tratamientos seleccionados
  for (const treatment of selectedTreatments) {
    if (!lens.tratamientosCompatibles.includes(treatment)) {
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

/**
 * Compresor de imagen en el cliente usando <canvas> para respetar el Plan Spark de Firebase
 * Redimensiona a máximo 320x240px en formato image/webp con calidad 0.7 (< 25 KB)
 */
export async function compressImageToBase64(file: File): Promise<{ base64: string; sizeKb: number }> {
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

        // Fondo blanco limpio por si es PNG transparente
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let base64 = canvas.toDataURL('image/webp', 0.7);
        // Fallback si el navegador no soporta image/webp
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

/**
 * Generador determinístico de patrones de barras (estilo Code-128) para renderizar en SVG puro
 */
export function generateBarcodeBars(code: string): number[] {
  const clean = (code || 'ARM-000001').toUpperCase();
  // Guard pattern start
  const bars: number[] = [2, 1, 1, 2, 1, 2];
  for (let i = 0; i < clean.length; i++) {
    const charCode = clean.charCodeAt(i);
    const b1 = (charCode % 3) + 1;
    const s1 = ((charCode >> 2) % 2) + 1;
    const b2 = ((charCode >> 3) % 3) + 1;
    const s2 = ((charCode >> 5) % 2) + 1;
    bars.push(b1, s1, b2, s2);
  }
  // Guard pattern end
  bars.push(2, 1, 2, 1, 1, 2);
  return bars;
}

/**
 * Genera una miniatura SVG en Base64 para armazones de ejemplo o sin foto subida
 */
export function createFrameSvgDataUri(
  marca: string,
  material: string,
  accentColor: string = '#0f766e'
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="320" height="200">
    <rect width="320" height="200" fill="#f8fafc"/>
    <circle cx="160" cy="100" r="85" fill="${accentColor}" fill-opacity="0.06"/>
    <!-- Patillas en perspectiva -->
    <path d="M 38 86 L 78 66" stroke="${accentColor}" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
    <path d="M 282 86 L 242 66" stroke="${accentColor}" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
    <!-- Aro Izquierdo -->
    <rect x="44" y="70" width="96" height="62" rx="22" fill="#e0f2fe" fill-opacity="0.45" stroke="${accentColor}" stroke-width="6"/>
    <!-- Aro Derecho -->
    <rect x="180" y="70" width="96" height="62" rx="22" fill="#e0f2fe" fill-opacity="0.45" stroke="${accentColor}" stroke-width="6"/>
    <!-- Puente DBL -->
    <path d="M 140 88 Q 160 76 180 88" fill="none" stroke="${accentColor}" stroke-width="5" stroke-linecap="round"/>
    <!-- Reflejos ópticos -->
    <line x1="65" y1="115" x2="95" y2="82" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    <line x1="201" y1="115" x2="231" y2="82" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    <text x="160" y="168" font-family="sans-serif" font-size="13" font-weight="700" fill="#334155" text-anchor="middle">${marca} · ${material}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
