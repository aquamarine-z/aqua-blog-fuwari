import React from 'react';
import { Easing, interpolate } from 'remotion';
import { COLORS, FONT_SANS, MATRIX_STAGE } from '../constants';

/**
 * Smooth ease-in-out helper clamped to [0, 1]
 */
export const smoothProgress = (frame: number, start: number, end: number): number => {
  if (end <= start) return frame >= end ? 1 : 0;
  return interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
};

export const easeInOut = (frame: number, start: number, end: number): number => {
  if (end <= start) return frame >= end ? 1 : 0;
  return interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
};

/**
 * Compute position along a quadratic bezier arc so moving numbers feel organic, not robotic
 */
export const arcPosition = (
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  t: number,
  arcOffsetY = -45
): { x: number; y: number } => {
  const midX = (fromX + toX) / 2;
  const midY = (fromY + toY) / 2 + arcOffsetY;
  const inv = 1 - t;
  return {
    x: inv * inv * fromX + 2 * inv * t * midX + t * t * toX,
    y: inv * inv * fromY + 2 * inv * t * midY + t * t * toY,
  };
};

export interface FlyingNumberProps {
  value: number | string;
  x: number;
  y: number;
  color?: string;
  opacity?: number;
  fontSize?: number;
  scale?: number;
  fontWeight?: number;
}

export const FlyingNumber: React.FC<FlyingNumberProps> = ({
  value,
  x,
  y,
  color = COLORS.ink,
  opacity = 1,
  fontSize = 48,
  scale = 1,
  fontWeight = 600,
}) => {
  if (opacity <= 0.005) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${scale})`,
        fontSize,
        fontWeight,
        fontFamily: FONT_SANS,
        fontVariantNumeric: 'tabular-nums',
        color,
        opacity,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
      }}
    >
      {value}
    </div>
  );
};

export interface FlyingRowProps {
  values: [number | string, number | string];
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
 * Represents a cohesive 1x2 horizontal row vector [ a   b ] moving smoothly across the canvas
 */
export const FlyingRow: React.FC<FlyingRowProps> = ({
  values,
  x,
  y,
  color = COLORS.ink,
  bgColor = 'transparent',
  bgOpacity = 0,
  bracketOpacity = 1,
  opacity = 1,
  scale = 1,
  fontSize = 48,
  colGap = MATRIX_STAGE.colGap,
}) => {
  if (opacity <= 0.005) return null;
  const width = colGap + 104;
  const height = 78;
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
      {/* Very soft tint behind row when highlighted */}
      {bgOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: 8,
            top: 4,
            width: width - 16,
            height: height - 8,
            borderRadius: 14,
            backgroundColor: bgColor,
            opacity: bgOpacity,
          }}
        />
      )}

      {/* Sleek thin brackets for the row vector */}
      {bracketOpacity > 0.01 && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            opacity: bracketOpacity,
            overflow: 'visible',
          }}
        >
          <path
            d={`M ${serif} 4 L 4 4 L 4 ${height - 4} L ${serif} ${height - 4}`}
            fill="none"
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.7}
          />
          <path
            d={`M ${width - serif} 4 L ${width - 4} 4 L ${width - 4} ${height - 4} L ${width - serif} ${height - 4}`}
            fill="none"
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.7}
          />
        </svg>
      )}

      {/* Left entry */}
      <div
        style={{
          position: 'absolute',
          left: width / 2 - colGap / 2,
          top: height / 2,
          transform: 'translate(-50%, -50%)',
          fontSize,
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          color,
          lineHeight: 1,
        }}
      >
        {values[0]}
      </div>

      {/* Right entry */}
      <div
        style={{
          position: 'absolute',
          left: width / 2 + colGap / 2,
          top: height / 2,
          transform: 'translate(-50%, -50%)',
          fontSize,
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
          color,
          lineHeight: 1,
        }}
      >
        {values[1]}
      </div>
    </div>
  );
};

export interface MinimalHeaderProps {
  title: string;
  accentColor?: string;
  activeStep: number; // 0..4
  opacity?: number;
}

export const MinimalHeader: React.FC<MinimalHeaderProps> = ({
  title,
  accentColor = COLORS.ink,
  activeStep,
  opacity = 1,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        left: 110,
        right: 110,
        top: 56,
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
            fontSize: 26,
            fontWeight: 600,
            color: COLORS.ink,
            letterSpacing: '0.03em',
          }}
        >
          {title}
        </span>
      </div>

      {/* Minimal progress dots */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {[0, 1, 2, 3, 4].map((idx) => (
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

export interface MinimalCaptionProps {
  text: string;
  opacity?: number;
}

export const MinimalCaption: React.FC<MinimalCaptionProps> = ({ text, opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 72,
        textAlign: 'center',
        fontFamily: FONT_SANS,
        fontSize: 30,
        fontWeight: 500,
        color: COLORS.inkSoft,
        letterSpacing: '0.02em',
        opacity,
      }}
    >
      {text}
    </div>
  );
};
