import React from 'react';
import { COLORS3, FONT_SANS, STAGE3 } from './constants3';

export interface Matrix3ViewProps {
  centerX: number;
  centerY: number;
  values: (number | string | null)[][];
  label?: string;
  opacity?: number;
  scale?: number;
  cellColors?: (string | undefined)[][];
  cellOpacities?: (number | undefined)[][];
  rowHighlights?: Partial<Record<0 | 1 | 2, { color: string; opacity: number }>>;
  colHighlights?: Partial<Record<0 | 1 | 2, { color: string; opacity: number }>>;
}

export const Matrix3View: React.FC<Matrix3ViewProps> = ({
  centerX,
  centerY,
  values,
  label,
  opacity = 1,
  scale = 1,
  cellColors,
  cellOpacities,
  rowHighlights,
  colHighlights,
}) => {
  const { width, height, colGap, rowGap } = STAGE3;
  const halfW = width / 2;
  const halfH = height / 2;
  const serif = 16;

  return (
    <div
      style={{
        position: 'absolute',
        left: centerX,
        top: centerY,
        width,
        height,
        transform: `translate(-50%, -50%) scale(${scale})`,
        opacity,
        pointerEvents: 'none',
        fontFamily: FONT_SANS,
      }}
    >
      {label && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: -48,
            transform: 'translateX(-50%)',
            fontSize: 22,
            fontWeight: 600,
            color: COLORS3.inkMuted,
            letterSpacing: '0.04em',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </div>
      )}

      {/* Soft Row Highlight Pills */}
      {([0, 1, 2] as const).map((r) => {
        const hl = rowHighlights?.[r];
        if (!hl || hl.opacity <= 0.01) return null;
        const y = halfH + (r - 1) * rowGap;
        return (
          <div
            key={`rh-${r}`}
            style={{
              position: 'absolute',
              left: 14,
              top: y - 28,
              width: width - 28,
              height: 56,
              borderRadius: 12,
              backgroundColor: hl.color,
              opacity: hl.opacity,
            }}
          />
        );
      })}

      {/* Soft Column Highlight Pills */}
      {([0, 1, 2] as const).map((c) => {
        const hl = colHighlights?.[c];
        if (!hl || hl.opacity <= 0.01) return null;
        const x = halfW + (c - 1) * colGap;
        return (
          <div
            key={`ch-${c}`}
            style={{
              position: 'absolute',
              left: x - 30,
              top: 12,
              width: 60,
              height: height - 24,
              borderRadius: 12,
              backgroundColor: hl.color,
              opacity: hl.opacity,
            }}
          />
        );
      })}

      {/* Crisp SVG Matrix Brackets */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}
      >
        <path
          d={`M ${serif} 4 L 4 4 L 4 ${height - 4} L ${serif} ${height - 4}`}
          fill="none"
          stroke={COLORS3.bracket}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={`M ${width - serif} 4 L ${width - 4} 4 L ${width - 4} ${height - 4} L ${width - serif} ${height - 4}`}
          fill="none"
          stroke={COLORS3.bracket}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* 3x3 Entries */}
      {([0, 1, 2] as const).map((r) =>
        ([0, 1, 2] as const).map((c) => {
          const val = values[r]?.[c];
          const cx = halfW + (c - 1) * colGap;
          const cy = halfH + (r - 1) * rowGap;
          const color = cellColors?.[r]?.[c] ?? (val === '?' ? COLORS3.inkMuted : COLORS3.ink);
          const cellOpacity = cellOpacities?.[r]?.[c] ?? 1;

          return (
            <div
              key={`c-${r}-${c}`}
              style={{
                position: 'absolute',
                left: cx,
                top: cy,
                transform: 'translate(-50%, -50%)',
                fontSize: 40,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                color,
                opacity: cellOpacity,
                lineHeight: 1,
                userSelect: 'none',
              }}
            >
              {val === null ? '' : val}
            </div>
          );
        })
      )}
    </div>
  );
};
