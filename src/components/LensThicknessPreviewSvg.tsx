import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Rotate3d } from 'lucide-react';
import {
  BifocalDesign,
  EyePrescription,
  FrameMaterial,
  FrameMeasurements,
  FrameMountType,
  LensType,
  RefractiveIndex,
} from '../types/optical';
import { calculateEstimatedThickness } from '../utils/optics';

interface LensThicknessPreviewSvgProps {
  od: EyePrescription;
  oi: EyePrescription;
  di: number;
  diOD?: number;
  diOI?: number;
  ap: number;
  alturaPeliculaMm?: number;
  medidas: FrameMeasurements;
  selectedIndex: RefractiveIndex;
  lensType?: LensType;
  bifocalDesign?: BifocalDesign;
  frameMountType?: FrameMountType;
  frameMaterial?: FrameMaterial;
  esClipOn?: boolean;
  onAddFlatBaseObservation?: (msg: string) => void;
  onSelectIndexPreview?: (idx: RefractiveIndex) => void;
}

const ALL_INDICES: RefractiveIndex[] = [1.49, 1.53, 1.56, 1.59, 1.60, 1.67, 1.74];

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function projectPoint(
  p: Vec3,
  yawDeg: number,
  pitchDeg: number,
  cx: number,
  cy: number,
  scale: number
): { x: number; y: number; depth: number } {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;

  // Rotar alrededor de Y (yaw)
  const x1 = p.x * Math.cos(yaw) - p.z * Math.sin(yaw);
  const z1 = p.x * Math.sin(yaw) + p.z * Math.cos(yaw);

  // Rotar alrededor de X (pitch)
  const y2 = p.y * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = p.y * Math.sin(pitch) + z1 * Math.cos(pitch);

  const perspective = 480 / (480 + z2);
  return {
    x: cx + x1 * scale * perspective,
    y: cy + y2 * scale * perspective,
    depth: z2,
  };
}

function toPath(pts: Array<{ x: number; y: number }>, close = true): string {
  if (pts.length === 0) return '';
  const cmds = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
  return close ? `${cmds.join(' ')} Z` : cmds.join(' ');
}

export const LensThicknessPreviewSvg: React.FC<LensThicknessPreviewSvgProps> = ({
  od,
  oi,
  di,
  diOD,
  diOI,
  ap,
  alturaPeliculaMm = 16,
  medidas,
  selectedIndex,
  lensType = 'Monofocal Lejos',
  bifocalDesign = 'Flat-Top',
  frameMountType = 'Aro Completo',
  esClipOn = false,
  onAddFlatBaseObservation,
  onSelectIndexPreview,
}) => {
  const [yaw, setYaw] = useState<number>(-26);
  const [pitch, setPitch] = useState<number>(14);
  const [activePreset, setActivePreset] = useState<'3d' | 'front' | 'profile' | 'top'>('3d');
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; baseYaw: number; basePitch: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    baseYaw: -26,
    basePitch: 14,
  });

  const thickness = useMemo(
    () => calculateEstimatedThickness(od, oi, medidas, di, selectedIndex),
    [od, oi, medidas, di, selectedIndex]
  );

  // Detección de riesgo de roce con Clip-On (protrusión frontal alta en positivas)
  const maxProtrusion = Math.max(
    thickness.odProtrusionMm || 0.8,
    thickness.oiProtrusionMm || 0.8
  );
  const clipOnCollisionRisk = esClipOn && maxProtrusion >= 2.1;

  const setPreset = (preset: '3d' | 'front' | 'profile' | 'top') => {
    setActivePreset(preset);
    if (preset === '3d') {
      setYaw(-26);
      setPitch(14);
    } else if (preset === 'front') {
      setYaw(0);
      setPitch(0);
    } else if (preset === 'profile') {
      setYaw(-78);
      setPitch(4);
    } else {
      setYaw(-6);
      setPitch(72);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      baseYaw: yaw,
      basePitch: pitch,
    };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setYaw(Math.max(-88, Math.min(88, dragRef.current.baseYaw + dx * 0.45)));
    setPitch(Math.max(-82, Math.min(82, dragRef.current.basePitch + dy * 0.45)));
  };

  const handlePointerUp = () => {
    dragRef.current.dragging = false;
  };

  // Construcción geométrica 3D en tiempo real SIN números sobre el visor (regla punto 11)
  const scene = useMemo(() => {
    const cx = 290;
    const cy = 148;
    const scale = 2.45;

    const halfA = Math.max(20, Math.min(31, (Number(medidas.calibreA) || 52) * 0.48));
    const halfB = Math.max(14, Math.min(25, (Number(medidas.alturaB) || 38) * 0.48));
    const halfDBL = Math.max(6, Math.min(13, (Number(medidas.puenteDBL) || 18) * 0.5));
    const templeLen = Math.max(45, Math.min(85, (Number(medidas.largoMm) || 140) * 0.48));

    const odCenterX = -(halfDBL + halfA);
    const oiCenterX = halfDBL + halfA;

    // Descentramiento horizontal proporcional por DI de cada ojo
    const frameHalfPD = halfDBL + halfA;
    const decOD = Math.max(-5, Math.min(7, frameHalfPD - (Number(diOD || di / 2) || 31)));
    const decOI = Math.max(-5, Math.min(7, frameHalfPD - (Number(diOI || di / 2) || 31)));

    const buildEyeGeometry = (
      centerX: number,
      rx: EyePrescription,
      centerMm: number,
      bordeMm: number,
      protrusionMm: number,
      decentrationX: number,
      isRightEye: boolean
    ) => {
      const steps = 28;
      const frontRing: Vec3[] = [];
      const backRing: Vec3[] = [];
      const rimRing: Vec3[] = [];

      const powerSum = (Number(rx.esferico) || 0) + (Number(rx.cilindrico) || 0) * 0.5;
      const isPlus = powerSum > 0.25;
      const zFrontApex = -Math.min(18, Math.max(1.5, protrusionMm * 3.6));
      const zEdgeBase = 1.6;
      const edgeThicknessScale = Math.min(22, Math.max(2.5, bordeMm * 2.1));
      const centerBackDepth = Math.min(16, Math.max(2.0, centerMm * 2.2));

      for (let i = 0; i < steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);

        // Silueta anatómica del aro (ligeramente más angosta abajo)
        const taper = sin > 0 ? 0.94 : 1.0;
        const lx = centerX + cos * halfA * taper;
        const ly = sin * halfB;

        // Distancia normalizada desde centro óptico (para mostrar espesor variable por zona)
        const optCx = centerX + (isRightEye ? decentrationX : -decentrationX);
        const distNorm = Math.min(
          1.35,
          Math.hypot((lx - optCx) / halfA, ly / halfB)
        );

        let zFront: number;
        let zBack: number;

        if (isPlus) {
          // Lente positiva: abombada hacia adelante en el centro, borde fino
          zFront = zFrontApex * Math.max(0.15, 1 - distNorm * 0.72);
          zBack = zFront + Math.max(2.2, edgeThicknessScale * 0.8 + (1 - distNorm) * centerBackDepth * 0.35);
        } else {
          // Lente negativa: cara frontal más plana, borde temporal/nasal más grueso hacia atrás
          zFront = -1.2 - (1 - distNorm) * 0.6;
          zBack = zFront + Math.max(2.2, centerBackDepth * 0.7 + distNorm * distNorm * edgeThicknessScale);
        }

        frontRing.push({ x: lx, y: ly, z: zFront });
        backRing.push({ x: lx, y: ly, z: zBack });
        rimRing.push({ x: lx, y: ly, z: zEdgeBase });
      }

      const projFront = frontRing.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale));
      const projBack = backRing.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale));
      const projRim = rimRing.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale));

      // Caras laterales (espesor de borde visible al rotar en 3D)
      const sideQuads: Array<{ d: string; depth: number }> = [];
      for (let i = 0; i < steps; i++) {
        const next = (i + 1) % steps;
        const avgDepth =
          (projFront[i].depth +
            projFront[next].depth +
            projBack[i].depth +
            projBack[next].depth) /
          4;
        sideQuads.push({
          d: toPath([projFront[i], projFront[next], projBack[next], projBack[i]], true),
          depth: avgDepth,
        });
      }

      // Centro óptico pupilar proyectado (sin números)
      const apRatio = Math.max(-0.45, Math.min(0.45, 0.25 - (Number(ap) || 21) / 60));
      const pupilPoint = projectPoint(
        {
          x: centerX + (isRightEye ? decentrationX : -decentrationX),
          y: halfB * apRatio,
          z: zFrontApex * 0.6,
        },
        yaw,
        pitch,
        cx,
        cy,
        scale
      );

      // Líneas punteadas de Campos Visuales según tipo de lente (Punto 9)
      const fieldOverlays: Array<{ d: string; color: string; dashed: string; label?: string }> = [];
      const nasalDir = isRightEye ? 1 : -1;

      if (lensType === 'Bifocal') {
        const pelRatio = Math.max(0.05, Math.min(0.55, 0.65 - (Number(alturaPeliculaMm) || 16) / 36));
        const segTopY = halfB * pelRatio;
        const segBotY = halfB * 0.82;
        const segCx = centerX + nasalDir * (halfA * 0.16);
        const segW = halfA * 0.44;

        if (bifocalDesign === 'Flat-Top') {
          const pts: Vec3[] = [];
          pts.push({ x: segCx - segW, y: segTopY, z: -2.2 });
          pts.push({ x: segCx + segW, y: segTopY, z: -2.2 });
          for (let a = 0; a <= 12; a++) {
            const ang = (a / 12) * Math.PI;
            pts.push({
              x: segCx + Math.cos(ang) * segW,
              y: segTopY + Math.sin(ang) * (segBotY - segTopY),
              z: -2.2,
            });
          }
          fieldOverlays.push({
            d: toPath(pts.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale)), true),
            color: '#fbbf24',
            dashed: '4,3',
          });
        } else if (bifocalDesign === 'Krip-Tok') {
          const pts: Vec3[] = [];
          const rSeg = segW * 0.85;
          const cySeg = (segTopY + segBotY) / 2;
          for (let a = 0; a < 20; a++) {
            const ang = (a / 20) * Math.PI * 2;
            pts.push({
              x: segCx + Math.cos(ang) * rSeg,
              y: cySeg + Math.sin(ang) * rSeg * 0.82,
              z: -2.2,
            });
          }
          fieldOverlays.push({
            d: toPath(pts.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale)), true),
            color: '#fbbf24',
            dashed: '4,3',
          });
        } else {
          // Invisible / Digital: línea punteada en otro color (magenta/cyan)
          const pts: Vec3[] = [];
          for (let i = -8; i <= 8; i++) {
            const t = i / 8;
            pts.push({
              x: segCx + t * segW * 1.15,
              y: segTopY + (1 - t * t) * 4,
              z: -2.2,
            });
          }
          fieldOverlays.push({
            d: toPath(pts.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale)), false),
            color: '#f472b6',
            dashed: '3,3',
          });
        }
      } else if (lensType === 'Multifocal') {
        // Corredor progresivo izquierdo y derecho con líneas punteadas suaves
        const leftCorridor: Vec3[] = [
          { x: centerX - halfA * 0.65, y: -halfB * 0.22, z: -2.2 },
          { x: centerX - halfA * 0.16, y: halfB * 0.05, z: -2.2 },
          { x: centerX + nasalDir * 2 - halfA * 0.32, y: halfB * 0.78, z: -2.2 },
        ];
        const rightCorridor: Vec3[] = [
          { x: centerX + halfA * 0.65, y: -halfB * 0.22, z: -2.2 },
          { x: centerX + halfA * 0.16, y: halfB * 0.05, z: -2.2 },
          { x: centerX + nasalDir * 2 + halfA * 0.32, y: halfB * 0.78, z: -2.2 },
        ];
        fieldOverlays.push({
          d: toPath(leftCorridor.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale)), false),
          color: '#38bdf8',
          dashed: '4,3',
        });
        fieldOverlays.push({
          d: toPath(rightCorridor.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale)), false),
          color: '#38bdf8',
          dashed: '4,3',
        });
      } else if (lensType === 'Ocupacional') {
        // Campo amplio intermedio + cerca
        const occPts: Vec3[] = [
          { x: centerX - halfA * 0.72, y: -halfB * 0.45, z: -2.2 },
          { x: centerX + halfA * 0.72, y: -halfB * 0.45, z: -2.2 },
          { x: centerX + halfA * 0.55, y: halfB * 0.72, z: -2.2 },
          { x: centerX - halfA * 0.55, y: halfB * 0.72, z: -2.2 },
        ];
        fieldOverlays.push({
          d: toPath(occPts.map((p) => projectPoint(p, yaw, pitch, cx, cy, scale)), true),
          color: '#a78bfa',
          dashed: '5,3',
        });
      }

      // Perfil de Clip-On delante del cristal (plano fijo en z = -7.5)
      const clipRing = frontRing.map((p) =>
        projectPoint({ x: p.x, y: p.y, z: -7.6 }, yaw, pitch, cx, cy, scale)
      );

      // Línea punteada inferior para Ranurado (nylon)
      const upperHalfRim = projRim.slice(Math.floor(steps * 0.5), steps).concat([projRim[0]]);
      const lowerHalfRim = projRim.slice(0, Math.floor(steps * 0.5) + 1);

      return {
        frontPath: toPath(projFront, true),
        backPath: toPath(projBack, true),
        rimPath: toPath(projRim, true),
        upperRimPath: toPath(upperHalfRim, false),
        lowerRimPath: toPath(lowerHalfRim, false),
        clipPath: toPath(clipRing, true),
        sideQuads,
        pupilPoint,
        fieldOverlays,
        avgDepth: projFront.reduce((a, b) => a + b.depth, 0) / projFront.length,
      };
    };

    const eyeOD = buildEyeGeometry(
      odCenterX,
      od,
      thickness.odCentroMm,
      thickness.odBordeMm,
      thickness.odProtrusionMm || 1.0,
      decOD,
      true
    );
    const eyeOI = buildEyeGeometry(
      oiCenterX,
      oi,
      thickness.oiCentroMm,
      thickness.oiBordeMm,
      thickness.oiProtrusionMm || 1.0,
      decOI,
      false
    );

    // Puente DBL + Patillas (Largo)
    const bridgePts = [
      { x: -halfDBL, y: -4, z: 1.5 },
      { x: 0, y: -9, z: 1.5 },
      { x: halfDBL, y: -4, z: 1.5 },
    ].map((p) => projectPoint(p, yaw, pitch, cx, cy, scale));

    const clipBridgePts = [
      { x: -halfDBL, y: -5, z: -7.6 },
      { x: 0, y: -10, z: -7.6 },
      { x: halfDBL, y: -5, z: -7.6 },
    ].map((p) => projectPoint(p, yaw, pitch, cx, cy, scale));

    const rightTemple = [
      { x: odCenterX - halfA, y: -6, z: 2 },
      { x: odCenterX - halfA - 2, y: -6, z: templeLen * 0.72 },
      { x: odCenterX - halfA - 2, y: 12, z: templeLen },
    ].map((p) => projectPoint(p, yaw, pitch, cx, cy, scale));

    const leftTemple = [
      { x: oiCenterX + halfA, y: -6, z: 2 },
      { x: oiCenterX + halfA + 2, y: -6, z: templeLen * 0.72 },
      { x: oiCenterX + halfA + 2, y: 12, z: templeLen },
    ].map((p) => projectPoint(p, yaw, pitch, cx, cy, scale));

    const eyesSorted = [eyeOD, eyeOI].sort((a, b) => b.avgDepth - a.avgDepth);

    return {
      eyesSorted,
      bridgePath: toPath(bridgePts, false),
      clipBridgePath: toPath(clipBridgePts, false),
      rightTemplePath: toPath(rightTemple, false),
      leftTemplePath: toPath(leftTemple, false),
    };
  }, [
    od,
    oi,
    di,
    diOD,
    diOI,
    ap,
    alturaPeliculaMm,
    medidas,
    thickness,
    yaw,
    pitch,
    lensType,
    bifocalDesign,
  ]);

  const rimColor =
    frameMountType === 'Montado al Aire'
      ? '#cbd5e1'
      : frameMountType === 'Ranurado'
      ? '#64748b'
      : '#e2e8f0';

  return (
    <div className="border border-slate-400 bg-white rounded-xs p-3 space-y-2.5">
      {/* Controles superiores (sin datos numéricos en el dibujo) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-300">
        <div className="flex items-center gap-2">
          <Rotate3d className="w-4 h-4 text-[#003366]" />
          <span className="text-xs font-bold text-slate-900">
            Vista 3D Interactiva del Armazón, Protrusión y Campos Visuales (Arrastrá para rotar)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 text-xs">
          {(
            [
              ['3d', 'Vista 3D'],
              ['front', 'Frente (Campos)'],
              ['profile', 'Perfil (Protrusión / Clip-On)'],
              ['top', 'Vista Superior'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreset(id)}
              className={`px-2.5 py-1 rounded-xs border font-semibold ${
                activePreset === id
                  ? 'bg-[#003366] text-white border-[#002244]'
                  : 'iron-btn-classic'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Selector rápido de Índice para comparar en 3D cómo adelgaza */}
      {onSelectIndexPreview && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100 px-2.5 py-1.5 rounded-xs border border-slate-300 text-xs">
          <span className="font-bold text-slate-700">Comparar Índice en el 3D:</span>
          <div className="flex flex-wrap items-center gap-1">
            {ALL_INDICES.map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectIndexPreview(idx)}
                className={`px-2 py-0.5 font-mono font-bold rounded-xs border ${
                  selectedIndex === idx
                    ? 'bg-[#003366] text-white border-[#002244]'
                    : 'bg-white text-slate-800 border-slate-400 hover:bg-slate-200'
                }`}
              >
                {idx.toFixed(2)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lienzo 3D puro (sin números encima del cristal ni del armazón) */}
      <div className="bg-slate-950 rounded-xs border border-slate-700 overflow-hidden relative">
        <svg
          viewBox="0 0 580 296"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-72 cursor-grab active:cursor-grabbing select-none touch-none"
          role="img"
          aria-label="Visor 3D de armazón y cristales"
        >
          <defs>
            <pattern id="grid3d" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="0.8" />
            </pattern>
          </defs>
          <rect width="580" height="296" fill="url(#grid3d)" />

          {/* Patillas traseras (Largo del armazón) */}
          <path
            d={scene.rightTemplePath}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={scene.leftTemplePath}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Cristales y su espesor 3D por zona */}
          {scene.eyesSorted.map((eye, idx) => (
            <g key={idx}>
              {/* Cara posterior */}
              <path
                d={eye.backPath}
                fill="#0284c7"
                fillOpacity="0.16"
                stroke="#38bdf8"
                strokeOpacity="0.45"
                strokeWidth="1"
              />

              {/* Paredes laterales que muestran espesor real y protrusión */}
              {eye.sideQuads.map((q, qi) => (
                <path
                  key={qi}
                  d={q.d}
                  fill="#0ea5e9"
                  fillOpacity="0.24"
                  stroke="#38bdf8"
                  strokeOpacity="0.22"
                  strokeWidth="0.6"
                />
              ))}

              {/* Cara anterior del cristal */}
              <path
                d={eye.frontPath}
                fill="#e0f2fe"
                fillOpacity="0.2"
                stroke="#7dd3fc"
                strokeWidth="1.5"
              />

              {/* Marco literal según tipo de montaje */}
              {frameMountType === 'Aro Completo' && (
                <path
                  d={eye.rimPath}
                  fill="none"
                  stroke={rimColor}
                  strokeWidth="4.2"
                  strokeLinejoin="round"
                />
              )}

              {frameMountType === 'Ranurado' && (
                <>
                  <path
                    d={eye.upperRimPath}
                    fill="none"
                    stroke={rimColor}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <path
                    d={eye.lowerRimPath}
                    fill="none"
                    stroke="#cbd5e1"
                    strokeWidth="1.4"
                    strokeDasharray="3,2"
                  />
                </>
              )}

              {frameMountType === 'Montado al Aire' && (
                <circle
                  cx={eye.pupilPoint.x}
                  cy={eye.pupilPoint.y}
                  r="2.2"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="2,2"
                />
              )}

              {/* Marcación pupilar */}
              <circle cx={eye.pupilPoint.x} cy={eye.pupilPoint.y} r="3" fill="#2dd4bf" />

              {/* Líneas punteadas aproximadas de campos visuales */}
              {eye.fieldOverlays.map((ov, oiIdx) => (
                <path
                  key={oiIdx}
                  d={ov.d}
                  fill="none"
                  stroke={ov.color}
                  strokeWidth="2"
                  strokeDasharray={ov.dashed}
                />
              ))}

              {/* Plano delantero del Clip-On si el armazón es Clip-On */}
              {esClipOn && (
                <path
                  d={eye.clipPath}
                  fill="none"
                  stroke={clipOnCollisionRisk ? '#fb7185' : '#f59e0b'}
                  strokeWidth="2.2"
                  strokeDasharray="6,3"
                />
              )}
            </g>
          ))}

          {/* Puente DBL */}
          <path
            d={scene.bridgePath}
            fill="none"
            stroke={rimColor}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {esClipOn && (
            <path
              d={scene.clipBridgePath}
              fill="none"
              stroke={clipOnCollisionRisk ? '#fb7185' : '#f59e0b'}
              strokeWidth="2.2"
              strokeDasharray="5,3"
            />
          )}
        </svg>

        {/* Leyenda puramente visual (sin números) */}
        <div className="bg-slate-900 border-t border-slate-800 px-3 py-1.5 flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-2 inline-block bg-sky-400/50 border border-sky-300" />
            Volumen / Protrusión del cristal
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full inline-block bg-teal-400" />
            Centro Pupilar
          </span>
          {lensType === 'Bifocal' && (
            <span className="flex items-center gap-1.5">
              <span
                className={`w-4 border-t-2 border-dashed inline-block ${
                  bifocalDesign === 'Invisible / Digital'
                    ? 'border-pink-400'
                    : 'border-amber-400'
                }`}
              />
              Película Bifocal ({bifocalDesign})
            </span>
          )}
          {(lensType === 'Multifocal' || lensType === 'Ocupacional') && (
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-sky-400 inline-block" />
              Campo Visual Aprox. ({lensType})
            </span>
          )}
          {esClipOn && (
            <span className="flex items-center gap-1.5">
              <span
                className={`w-4 border-t-2 border-dashed inline-block ${
                  clipOnCollisionRisk ? 'border-rose-400' : 'border-amber-400'
                }`}
              />
              Plano Frontal Clip-On
            </span>
          )}
        </div>
      </div>

      {/* Alerta de Protrusión para Armazón Clip-On (Punto 11) */}
      {clipOnCollisionRisk && (
        <div className="p-2.5 rounded-xs border border-rose-500 bg-rose-50 text-rose-950 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>
              <strong>Atención Armazón Clip-On:</strong> Con esta graduación el cristal sobresale
              hacia adelante y puede rozar el Clip-On. Conviene solicitar base más plana o índice
              mayor.
            </span>
          </div>
          {onAddFlatBaseObservation && (
            <button
              type="button"
              onClick={() =>
                onAddFlatBaseObservation(
                  'ATENCIÓN CLIP-ON: Solicitar base más plana en laboratorio / verificar distancia al clip-on.'
                )
              }
              className="px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xs text-[11px]"
            >
              + Asentar en Observaciones
            </button>
          )}
        </div>
      )}
    </div>
  );
};
