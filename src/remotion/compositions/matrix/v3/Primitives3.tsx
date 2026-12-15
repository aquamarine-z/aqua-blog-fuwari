import React from 'react';
import { COLORS3, FONT_SANS } from './constants3';

export interface FlyingRow3Props {
  values: [number | string, number | string, number | string];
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
 * Cohesive 1x3 horizontal row vector [ a   b   c ] flying across canvas
 */
export const FlyingRow3: React.FC<FlyingRow3Props> = ({
  values,
  x,
  y,
  color = COLORS3.ink,
  bgColor = 'transparent',
  bgOpacity = 0,
  bracketOpacity = 1,
  opacity = 1,
  scale = 1,
  fontSize = 38,
  colGap = 62,
}) => {
  if (opacity <= 0.005) return null;
  const width = colGap * 2 + 86;
  const height = 66;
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

      {([0, 1, 2] as const).map((i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: width / 2 + (i - 1) * colGap,
            top: height / 2,
            transform: 'translate(-50%, -50%)',
            fontSize,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            color,
            lineHeight: 1,
          }}
        >
          {values[i]}
        </div>
      ))}
    </div>
  );
};

export interface FlyingCol3Props {
  values: [number | string, number | string, number | string];
  x: number;
  y: number;
  color?: string;
  bgColor?: string;
  bgOpacity?: number;
  bracketOpacity?: number;
  opacity?: number;
  scale?: number;
  fontSize?: number;
  rowGap?: number;
}

/**
 * Cohesive 3x1 vertical column vector [ a, b, c ]^T flying across canvas
 */
export const FlyingCol3: React.FC<FlyingCol3Props> = ({
  values,
  x,
  y,
  color = COLORS3.ink,
  bgColor = 'transparent',
  bgOpacity = 0,
  bracketOpacity = 1,
  opacity = 1,
  scale = 1,
  fontSize = 38,
  rowGap = 62,
}) => {
  if (opacity <= 0.005) return null;
  const width = 84;
  const height = rowGap * 2 + 78;
  const serif = 12;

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
            left: 10,
            top: 8,
            width: width - 20,
            height: height - 16,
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

      {([0, 1, 2] as const).map((i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: width / 2,
            top: height / 2 + (i - 1) * rowGap,
            transform: 'translate(-50%, -50%)',
            fontSize,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            color,
            lineHeight: 1,
          }}
        >
          {values[i]}
        </div>
      ))}
    </div>
  );
};

export interface MinimalHeader3Props {
  title: string;
  accentColor?: string;
  activeStep: number; // 0..6
  opacity?: number;
}

export const MinimalHeader3: React.FC<MinimalHeader3Props> = ({
  title,
  accentColor = COLORS3.ink,
  activeStep,
  opacity = 1,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        left: 110,
        right: 110,
        top: 52,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        opacity,
        fontFamily: FONT_SANS,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: 99,
            backgroundColor: accentColor,
          }}
        />
        <span
          style={{
            fontSize: 25,
            fontWeight: 600,
            color: COLORS3.ink,
            letterSpacing: '0.03em',
          }}
        >
          {title}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((idx) => (
          <div
            key={idx}
            style={{
              width: idx === activeStep ? 24 : 7,
              height: 7,
              borderRadius: 99,
              backgroundColor: idx === activeStep ? accentColor : '#CBD5E1',
            }}
          />
        ))}
      </div>
    </div>
  );
};
