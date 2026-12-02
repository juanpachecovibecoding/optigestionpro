import React, { useState } from 'react';
import {
  EstimatedThickness,
  EyePrescription,
  FrameMeasurements,
  RefractiveIndex,
} from '../types/optical';
import { calculateEstimatedThickness, formatDiopter } from '../utils/optics';

interface LensThicknessPreviewSvgProps {
  od: EyePrescription;
  oi: EyePrescription;
  di: number;
  ap: number;
  medidas: FrameMeasurements;
  selectedIndex: RefractiveIndex;
  onSelectIndexPreview?: (idx: RefractiveIndex) => void;
}

const ALL_INDICES: RefractiveIndex[] = [1.49, 1.56, 1.59, 1.60, 1.67, 1.74];

export const LensThicknessPreviewSvg: React.FC<LensThicknessPreviewSvgProps> = ({
  od,
  oi,
  di,
  ap,
  medidas,
  selectedIndex,
  onSelectIndexPreview,
}) => {
  const [activeEye, setActiveEye] = useState<'OD' | 'OI'>('OD');

  const currentThickness: EstimatedThickness = calculateEstimatedThickness(
    od,
    oi,
    medidas,
    di,
    selectedIndex
  );
  const standard149Thickness: EstimatedThickness = calculateEstimatedThickness(
    od,
    oi,
    medidas,
    di,
    1.49
  );

  const chosenCentro = activeEye === 'OD' ? currentThickness.odCentroMm : currentThickness.oiCentroMm;
  const chosenBorde = activeEye === 'OD' ? currentThickness.odBordeMm : currentThickness.oiBordeMm;

  const stdCentro =
    activeEye === 'OD' ? standard149Thickness.odCentroMm : standard149Thickness.oiCentroMm;
  const stdBorde =
    activeEye === 'OD' ? standard149Thickness.odBordeMm : standard149Thickness.oiBordeMm;

  const maxChosen = Math.max(chosenCentro, chosenBorde);
  const maxStd = Math.max(stdCentro, stdBorde);
  const savingPercent =
    maxStd > 0 && selectedIndex > 1.49
      ? Math.max(0, Math.round(((maxStd - maxChosen) / maxStd) * 100))
      : 0;

  const frameGCD = (Number(medidas.calibreA) || 52) + (Number(medidas.puenteDBL) || 18);
  const decentrationPerEye = Math.max(0, (frameGCD - (Number(di) || 62)) / 2).toFixed(1);

  // Escalado visual en píxeles para la sección transversal SVG (1 mm = 8.5 px)
  const scale = 8.5;
  const stdEdgePx = Math.min(115, Math.max(12, stdBorde * scale));
  const stdCenterPx = Math.min(100, Math.max(10, stdCentro * scale));

  const chosenEdgePx = Math.min(115, Math.max(10, chosenBorde * scale));
  const chosenCenterPx = Math.min(100, Math.max(9, chosenCentro * scale));

  // Coordenadas para dibujar el perfil del cristal verticalmente (altura 140px)
  const topY = 26;
  const midY = 90;
  const botY = 154;

  const buildLensPath = (centerX: number, edgeW: number, centerW: number): string => {
    const leftTop = centerX - edgeW / 2;
    const rightTop = centerX + edgeW / 2;
    const leftMid = centerX - centerW / 2;
    const rightMid = centerX + centerW / 2;
    const leftBot = centerX - edgeW / 2;
    const rightBot = centerX + edgeW / 2;

    return `
      M ${leftTop} ${topY}
      L ${rightTop} ${topY}
      Q ${rightMid} ${midY} ${rightBot} ${botY}
      L ${leftBot} ${botY}
      Q ${leftMid} ${midY} ${leftTop} ${topY}
      Z
    `;
  };

  const activeRx = activeEye === 'OD' ? od : oi;

  return (
    <div className="border border-slate-200 bg-white rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-200">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">
            Simulador Óptico de Espesor Sagital (Índice vs. Marco)
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Cálculo geométrico según Calibre {medidas.calibreA}mm + Puente {medidas.puenteDBL}mm vs. DI{' '}
            {di}mm (Descentramiento: {decentrationPerEye} mm/ojo)
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setActiveEye('OD')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeEye === 'OD'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Ojo Derecho (OD: {formatDiopter(od.esferico)})
          </button>
          <button
            type="button"
            onClick={() => setActiveEye('OI')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeEye === 'OI'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Ojo Izquierdo (OI: {formatDiopter(oi.esferico)})
          </button>
        </div>
      </div>

      {/* Selector rápido de índice para comparar en vivo */}
      {onSelectIndexPreview && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 bg-slate-50 p-2 rounded border border-slate-200">
          <span className="text-xs font-medium text-slate-600">
            Comparar Índice de Refracción (n):
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {ALL_INDICES.map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectIndexPreview(idx)}
                className={`px-2.5 py-1 text-xs font-mono font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                  selectedIndex === idx
                    ? 'bg-teal-700 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-teal-600'
                }`}
              >
                n={idx.toFixed(2)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Gráfico SVG comparativo */}
        <div className="lg:col-span-8 bg-slate-900 rounded-lg p-3 text-white">
          <svg
            viewBox="0 0 560 198"
            className="w-full h-48 select-none"
            role="img"
            aria-label="Comparativa de espesor de cristal"
          >
            {/* Cuadrícula milimetrada de fondo */}
            <defs>
              <pattern id="mmGrid" width="17" height="17" patternUnits="userSpaceOnUse">
                <path
                  d="M 17 0 L 0 0 0 17"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="560" height="198" fill="url(#mmGrid)" rx="6" />

            {/* PANEL 1: Silueta frontal del armazón y descentramiento pupilar */}
            <g transform="translate(16, 22)">
              <text x="85" y="0" fill="#94a3b8" fontSize="10" fontWeight="600" textAnchor="middle">
                CENTRADO EN ARMAZÓN ({medidas.calibreA}□{medidas.puenteDBL})
              </text>
              {/* Aro Derecho (OD) */}
              <rect
                x="12"
                y="18"
                width="64"
                height="46"
                rx="14"
                fill="#0f172a"
                stroke={activeEye === 'OD' ? '#14b8a6' : '#475569'}
                strokeWidth={activeEye === 'OD' ? '2.5' : '1.5'}
              />
              {/* Aro Izquierdo (OI) */}
              <rect
                x="94"
                y="18"
                width="64"
                height="46"
                rx="14"
                fill="#0f172a"
                stroke={activeEye === 'OI' ? '#14b8a6' : '#475569'}
                strokeWidth={activeEye === 'OI' ? '2.5' : '1.5'}
              />
              {/* Puente DBL */}
              <path
                d="M 76 34 Q 85 26 94 34"
                fill="none"
                stroke="#64748b"
                strokeWidth="2.5"
              />
              {/* Centros ópticos pupilares (según DI y AP) */}
              <circle cx="46" cy="40" r="3.5" fill="#14b8a6" />
              <line x1="46" y1="22" x2="46" y2="60" stroke="#14b8a6" strokeDasharray="2,2" strokeWidth="1" />
              <circle cx="124" cy="40" r="3.5" fill="#14b8a6" />
              <line x1="124" y1="22" x2="124" y2="60" stroke="#14b8a6" strokeDasharray="2,2" strokeWidth="1" />

              {/* Cota DI y AP */}
              <line x1="46" y1="78" x2="124" y2="78" stroke="#38bdf8" strokeWidth="1.2" />
              <text x="85" y="92" fill="#38bdf8" fontSize="10" fontFamily="monospace" textAnchor="middle">
                DI: {di} mm · AP: {ap} mm
              </text>
              <text x="85" y="114" fill="#cbd5e1" fontSize="10" textAnchor="middle">
                {activeEye}: Esf {formatDiopter(activeRx.esferico)} / Cil {formatDiopter(activeRx.cilindrico)}
              </text>
              <text x="85" y="130" fill="#94a3b8" fontSize="9.5" fontFamily="monospace" textAnchor="middle">
                Altura B: {medidas.alturaB}mm · Diag ED: {medidas.diagonalED}mm
              </text>
            </g>

            {/* Línea divisoria vertical */}
            <line x1="205" y1="14" x2="205" y2="184" stroke="#334155" strokeDasharray="3,3" />

            {/* PANEL 2: Perfil Estándar CR-39 1.49 */}
            <g>
              <text x="292" y="16" fill="#94a3b8" fontSize="10" fontWeight="600" textAnchor="middle">
                ESTÁNDAR (n=1.49)
              </text>
              {/* Bisel del marco (4mm referencia) */}
              <rect
                x={292 - 8}
                y={topY - 4}
                width="16"
                height="4"
                fill="#475569"
              />
              <rect
                x={292 - 8}
                y={botY}
                width="16"
                height="4"
                fill="#475569"
              />
              <path
                d={buildLensPath(292, stdEdgePx, stdCenterPx)}
                fill="#64748b"
                fillOpacity="0.45"
                stroke="#94a3b8"
                strokeWidth="2"
              />
              <text
                x="292"
                y="172"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="monospace"
                textAnchor="middle"
              >
                Borde: {stdBorde} mm
              </text>
              <text
                x="292"
                y="186"
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="monospace"
                textAnchor="middle"
              >
                Centro: {stdCentro} mm
              </text>
            </g>

            {/* Separador entre perfiles */}
            <line x1="380" y1="22" x2="380" y2="184" stroke="#1e293b" strokeDasharray="2,3" />

            {/* PANEL 3: Perfil Índice Seleccionado */}
            <g>
              <text x="468" y="16" fill="#2dd4bf" fontSize="10.5" fontWeight="700" textAnchor="middle">
                ELEGIDO (n={selectedIndex.toFixed(2)})
              </text>
              {/* Bisel del marco */}
              <rect
                x={468 - 8}
                y={topY - 4}
                width="16"
                height="4"
                fill="#14b8a6"
              />
              <rect
                x={468 - 8}
                y={botY}
                width="16"
                height="4"
                fill="#14b8a6"
              />
              <path
                d={buildLensPath(468, chosenEdgePx, chosenCenterPx)}
                fill="#14b8a6"
                fillOpacity="0.38"
                stroke="#2dd4bf"
                strokeWidth="2.2"
              />
              <text
                x="468"
                y="172"
                fill="#5eead4"
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
                textAnchor="middle"
              >
                Borde: {chosenBorde} mm
              </text>
              <text
                x="468"
                y="186"
                fill="#2dd4bf"
                fontSize="9.5"
                fontFamily="monospace"
                textAnchor="middle"
              >
                Centro: {chosenCentro} mm
              </text>
            </g>
          </svg>
        </div>

        {/* Tabla resumen de espesores OD y OI */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="border border-slate-200 rounded-md p-3 bg-slate-50">
            <div className="text-xs font-medium text-slate-500 mb-2">
              Espesor Estimado en Marco ({medidas.calibreA}□{medidas.puenteDBL})
            </div>
            <div className="grid grid-cols-3 text-xs font-mono border-b border-slate-200 pb-1.5 text-slate-500">
              <span>Ojo</span>
              <span className="text-right">Centro</span>
              <span className="text-right">Borde</span>
            </div>
            <div className="grid grid-cols-3 text-sm font-mono py-1.5 border-b border-slate-200/70">
              <span className="font-semibold text-slate-800">OD</span>
              <span className="text-right tabular-nums">{currentThickness.odCentroMm} mm</span>
              <span className="text-right font-semibold text-teal-700 tabular-nums">
                {currentThickness.odBordeMm} mm
              </span>
            </div>
            <div className="grid grid-cols-3 text-sm font-mono pt-1.5">
              <span className="font-semibold text-slate-800">OI</span>
              <span className="text-right tabular-nums">{currentThickness.oiCentroMm} mm</span>
              <span className="text-right font-semibold text-teal-700 tabular-nums">
                {currentThickness.oiBordeMm} mm
              </span>
            </div>
          </div>

          <div className="border border-teal-200 bg-teal-50/70 rounded-md p-3">
            <div className="text-xs font-semibold text-teal-900">
              {savingPercent > 0
                ? `Reducción estética del ${savingPercent}% frente a CR-39 1.49`
                : 'Espesor base de referencia (Índice 1.49)'}
            </div>
            <p className="text-xs text-teal-800 mt-1 leading-relaxed">
              {maxChosen > 5.0
                ? 'Recomendación clínica: Sugerir índice 1.67 o 1.74 o un armazón de menor calibre A para reducir perfil de borde.'
                : 'Excelente resultado estético: el borde del cristal queda contenido de forma armónica en el aro del armazón.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
