import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { FlyingNumber, smoothProgress } from '../../components/MotionPrimitives';
import { A3, B3, C3, COLORS3, FONT_SANS, STAGE3 } from '../constants3';
import { Matrix3View } from '../Matrix3View';
import { MinimalHeader3 } from '../Primitives3';

export const Scene6Summary3: React.FC = () => {
  const frame = useCurrentFrame();
  const y = STAGE3.defaultY;

  const p1In = smoothProgress(frame, 35, 80);
  const p2In = smoothProgress(frame, 145, 190);
  const p3In = smoothProgress(frame, 255, 300);
  const bottomIn = smoothProgress(frame, 370, 420);

  // Sequential highlights matching the 3 perspectives
  const hlRow = smoothProgress(frame, 30, 50) * (1 - smoothProgress(frame, 135, 155));
  const hlCol = smoothProgress(frame, 140, 160) * (1 - smoothProgress(frame, 245, 265));
  const hlOuter = smoothProgress(frame, 250, 270) * (1 - smoothProgress(frame, 360, 385));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <MinimalHeader3 title="本质统一 · 三种整体视角" accentColor={COLORS3.result} activeStep={9} />

      <Matrix3View
        centerX={STAGE3.aX}
        centerY={y}
        values={A3}
        label="A"
        rowHighlights={{
          0: { color: COLORS3.neutralTint, opacity: hlRow },
        }}
        colHighlights={{
          0: { color: COLORS3.idxTint[0], opacity: Math.max(hlCol, hlOuter) },
          1: { color: COLORS3.idxTint[1], opacity: Math.max(hlCol, hlOuter) },
          2: { color: COLORS3.idxTint[2], opacity: Math.max(hlCol, hlOuter) },
        }}
      />

      <FlyingNumber value="×" x={STAGE3.mulX} y={y} color={COLORS3.inkMuted} fontSize={42} />

      <Matrix3View
        centerX={STAGE3.bX}
        centerY={y}
        values={B3}
        label="B"
        rowHighlights={{
          0: { color: COLORS3.idxTint[0], opacity: Math.max(hlRow, hlOuter) },
          1: { color: COLORS3.idxTint[1], opacity: Math.max(hlRow, hlOuter) },
          2: { color: COLORS3.idxTint[2], opacity: Math.max(hlRow, hlOuter) },
        }}
        colHighlights={{
          0: { color: COLORS3.neutralTint, opacity: hlCol },
        }}
      />

      <FlyingNumber value="=" x={STAGE3.eqX} y={y} color={COLORS3.inkMuted} fontSize={42} />

      <Matrix3View
        centerX={STAGE3.cX}
        centerY={y}
        values={C3}
        label="C"
        cellColors={[
          [COLORS3.result, COLORS3.result, COLORS3.result],
          [COLORS3.result, COLORS3.result, COLORS3.result],
          [COLORS3.result, COLORS3.result, COLORS3.result],
        ]}
        rowHighlights={{ 0: { color: COLORS3.resultTint, opacity: hlRow } }}
        colHighlights={{ 0: { color: COLORS3.resultTint, opacity: hlCol } }}
      />

      {/* Minimalist Three-Column Symmetry (NO cards, just clean typography & two thin hairlines) */}
      <div
        style={{
          position: 'absolute',
          left: 110,
          right: 110,
          top: 535,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          gap: 44,
          fontFamily: FONT_SANS,
        }}
      >
        {/* 1. Row Perspective */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            opacity: p1In,
            transform: `translateY(${interpolate(p1In, [0, 1], [16, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 700, color: COLORS3.idx[0] }}>按行视角</div>
          <div style={{ fontSize: 24, fontWeight: 600, color: COLORS3.ink, whiteSpace: 'nowrap' }}>
            C 每行 ＝ B 各行的线性组合
          </div>
          <div style={{ fontSize: 20, color: COLORS3.inkSoft, whiteSpace: 'nowrap' }}>
            左行控右行（权重在 A 的行）
          </div>
        </div>

        <div
          style={{
            width: 1.5,
            height: 112,
            backgroundColor: '#CBD5E1',
            opacity: Math.min(p1In, p2In),
            alignSelf: 'center',
          }}
        />

        {/* 2. Column Perspective */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            opacity: p2In,
            transform: `translateY(${interpolate(p2In, [0, 1], [16, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 700, color: COLORS3.idx[1] }}>按列视角</div>
          <div style={{ fontSize: 24, fontWeight: 600, color: COLORS3.ink, whiteSpace: 'nowrap' }}>
            C 每列 ＝ A 各列的线性组合
          </div>
          <div style={{ fontSize: 20, color: COLORS3.inkSoft, whiteSpace: 'nowrap' }}>
            右列控左列（权重在 B 的列）
          </div>
        </div>

        <div
          style={{
            width: 1.5,
            height: 112,
            backgroundColor: '#CBD5E1',
            opacity: Math.min(p2In, p3In),
            alignSelf: 'center',
          }}
        />

        {/* 3. Outer Product Perspective */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            opacity: p3In,
            transform: `translateY(${interpolate(p3In, [0, 1], [16, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 700, color: COLORS3.idx[2] }}>列 × 行视角</div>
          <div style={{ fontSize: 24, fontWeight: 600, color: COLORS3.ink, whiteSpace: 'nowrap' }}>
            C ＝ A 各列 × B 各行之和
          </div>
          <div style={{ fontSize: 20, color: COLORS3.inkSoft, whiteSpace: 'nowrap' }}>
            三个外积矩阵直接叠加
          </div>
        </div>
      </div>

      {/* Bottom Takeaway */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 100,
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: 36,
          fontWeight: 700,
          color: COLORS3.ink,
          letterSpacing: '0.04em',
          opacity: bottomIn,
          transform: `translateY(${interpolate(bottomIn, [0, 1], [16, 0])}px)`,
        }}
      >
        无论方阵还是非方阵，三种结构视角完全通用
      </div>
    </div>
  );
};
