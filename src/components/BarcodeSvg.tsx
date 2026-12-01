import React from 'react';
import { generateBarcodeBars } from '../utils/optics';

interface BarcodeSvgProps {
  code: string;
  height?: number;
  showText?: boolean;
  className?: string;
}

export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  code,
  height = 38,
  showText = true,
  className = '',
}) => {
  const bars = generateBarcodeBars(code);
  const totalUnits = bars.reduce((acc, w) => acc + w, 0);
  const unitWidth = 1.8;
  const svgWidth = totalUnits * unitWidth + 16;
  const svgHeight = showText ? height + 18 : height + 6;

  let currentX = 8;

  return (
    <svg
      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      className={`inline-block select-none ${className}`}
      role="img"
      aria-label={`Código de barras ${code}`}
    >
      <rect width={svgWidth} height={svgHeight} rx="3" fill="#ffffff" />
      {bars.map((widthUnits, idx) => {
        const isBar = idx % 2 === 0;
        const w = widthUnits * unitWidth;
        const x = currentX;
        currentX += w;
        if (!isBar) return null;
        return (
          <rect
            key={idx}
            x={x}
            y={4}
            width={w}
            height={height - 4}
            fill="#0f172a"
          />
        );
      })}
      {showText && (
        <text
          x={svgWidth / 2}
          y={height + 13}
          textAnchor="middle"
          fill="#0f172a"
          fontSize="10"
          fontWeight="600"
          fontFamily="'JetBrains Mono', monospace"
          letterSpacing="1.2"
        >
          {code}
        </text>
      )}
    </svg>
  );
};
