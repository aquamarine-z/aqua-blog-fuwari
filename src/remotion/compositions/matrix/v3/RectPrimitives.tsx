import React from 'react';
import { COLORS3, FONT_SANS, STAGE_RECT } from './constants3';

export interface MatrixMNViewProps {
  centerX: number;
  centerY: number;
  values: (number | string | null)[][];
  label?: string;
  labelTop?: number;
  opacity?: number;
  scale?: number;
  colGap?: number;
  rowGap?: number;
  fontSize?: number;
  cellColors?: (string | undefined)[][];
  cellOpacities?: (number | undefined)[][];
  rowHighlights?: Record<number, { color: string; opacity: number }>;
  colHighlights?: Record<number, { color: string; opacity: number }>;
}

/**
 * General m x n minimalist matrix view with thin SVG brackets and translucent highlight pills.
 */
export const MatrixMNView: React.FC<MatrixMNViewProps> = ({
  centerX,
  centerY,
  values,
  label,
  labelTop,
  opacity = 1,
  scale = 1,
  colGap = STAGE_RECT.colGap,
  rowGap = STAGE_RECT.rowGap,
  fontSize = 38,
  cellColors,
  cellOpacities,
  rowHighlights,
  colHighlights,
}) => {
  if (opacity <= 0.005) return null;
  const rows = values.length;
  const cols = values[0]?.length ?? 0;
  const width = (cols - 1) * colGap + 108;
  const height = (rows - 1) * rowGap + 96;
  const halfW = width / 2;
  const halfH = height / 2;
  const serif = 15;
  const resolvedLabelTop = labelTop ?? -48;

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
            top: resolvedLabelTop,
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
      {Array.from({ length: rows }, (_, r) => {
        const hl = rowHighlights?.[r];
        if (!hl || hl.opacity <= 0.01) return null;
        const y = halfH + (r - (rows - 1) / 2) * rowGap;
        return (
          <div
            key={`rh-${r}`}
            style={{
              position: 'absolute',
              left: 14,
              top: y - 26,
              width: width - 28,
              height: 52,
              borderRadius: 12,
              backgroundColor: hl.color,
              opacity: hl.opacity,
            }}
          />
        );
      })}

      {/* Soft Column Highlight Pills */}
      {Array.from({ length: cols }, (_, c) => {
        const hl = colHighlights?.[c];
        if (!hl || hl.opacity <= 0.01) return null;
        const x = halfW + (c - (cols - 1) / 2) * colGap;
        return (
          <div
            key={`ch-${c}`}
            style={{
              position: 'absolute',
              left: x - 27,
              top: 12,
              width: 54,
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

      {/* Matrix Entries */}
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const val = values[r]?.[c];
          const cx = halfW + (c - (cols - 1) / 2) * colGap;
          const cy = halfH + (r - (rows - 1) / 2) * rowGap;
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
                fontSize,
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

export interface FlyingRowNProps {
  values: (number | string)[];
  x: number;
  y: number;
  color?: string;
  bgColor?: string;
  bgOpacity?: number;
  bracketOpacity?: number;
  opacity?: number;
  scale?: number;
  fontSize?: number;
  colGap?: number;
}

/**
 * Cohesive 1 x N horizontal row vector flying across canvas
 */
export const FlyingRowN: React.FC<FlyingRowNProps> = ({
  values,
  x,
  y,
  color = COLORS3.ink,
  bgColor = 'transparent',
  bgOpacity = 0,
  bracketOpacity = 1,
  opacity = 1,
  scale = 1,
  fontSize = 36,
  colGap = 54,
}) => {
  if (opacity <= 0.005) return null;
  const n = values.length;
  const width = (n - 1) * colGap + 80;
  const height = 62;
  const serif = 11;

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height,
        transform: `translate(-50%, -50%) scale(${scale})`,
        opacity,
        pointerEvents: 'none',
        fontFamily: FONT_SANS,
      }}
    >
      {bgOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: 8,
            top: 4,
            width: width - 16,
            height: height - 8,
            borderRadius: 12,
            backgroundColor: bgColor,
            opacity: bgOpacity,
          }}
        />
      )}

      {bracketOpacity > 0.01 && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: 'absolute', left: 0, top: 0, opacity: bracketOpacity, overflow: 'visible' }}
        >
          <path
            d={`M ${serif} 4 L 4 4 L 4 ${height - 4} L ${serif} ${height - 4}`}
            fill="none"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.75}
          />
          <path
            d={`M ${width - serif} 4 L ${width - 4} 4 L ${width - 4} ${height - 4} L ${width - serif} ${height - 4}`}
            fill="none"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.75}
          />
        </svg>
      )}

      {values.map((v, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: width / 2 + (i - (n - 1) / 2) * colGap,
            top: height / 2,
            transform: 'translate(-50%, -50%)',
            fontSize,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            color,
            lineHeight: 1,
          }}
        >
          {v}
        </div>
      ))}
    </div>
  );
};
