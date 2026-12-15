import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { FlyingNumber, MinimalCaption, smoothProgress } from '../../components/MotionPrimitives';
import { A3, B3, COLORS3, FONT_SANS, STAGE3 } from '../constants3';
import { Matrix3View } from '../Matrix3View';

export const Scene1Intro3: React.FC = () => {
  const frame = useCurrentFrame();

  const titleIn = smoothProgress(frame, 8, 38);
  const subtitleIn = smoothProgress(frame, 28, 60);
  const titleOut = smoothProgress(frame, 180, 218);
  const titleOpacity = titleIn * (1 - titleOut);
  const titleY = interpolate(titleIn, [0, 1], [24, 0]) - titleOut * 40;

  const stageIn = smoothProgress(frame, 206, 266);
  const stageY = interpolate(stageIn, [0, 1], [STAGE3.defaultY + 46, STAGE3.defaultY]);

  const captionOpacity = smoothProgress(frame, 255, 285) * (1 - smoothProgress(frame, 320, 338));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {titleOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `translateY(${titleY}px)`,
            opacity: titleOpacity,
            fontFamily: FONT_SANS,
          }}
        >
          <div
            style={{
              fontSize: 74,
              fontWeight: 700,
              color: COLORS3.ink,
              letterSpacing: '0.06em',
              marginBottom: 30,
            }}
          >
            三阶矩阵乘法的实质
          </div>

          <div
            style={{
              fontSize: 32,
              fontWeight: 500,
              color: COLORS3.inkSoft,
              letterSpacing: '0.04em',
              opacity: subtitleIn,
              display: 'flex',
              alignItems: 'center',
              gap: 22,
            }}
          >
            <span style={{ color: COLORS3.idx[0], fontWeight: 600 }}>按行组合</span>
            <span style={{ color: COLORS3.inkMuted }}>·</span>
            <span style={{ color: COLORS3.idx[1], fontWeight: 600 }}>按列组合</span>
            <span style={{ color: COLORS3.inkMuted }}>·</span>
            <span style={{ color: COLORS3.idx[2], fontWeight: 600 }}>列 × 行（外积叠加）</span>
          </div>
        </div>
      )}

      {stageIn > 0.01 && (
        <>
          <Matrix3View
            centerX={STAGE3.aX}
            centerY={stageY}
            values={A3}
            label="A"
            opacity={stageIn}
          />
          <FlyingNumber
            value="×"
            x={STAGE3.mulX}
            y={stageY}
            color={COLORS3.inkMuted}
            fontSize={42}
            opacity={stageIn}
          />
          <Matrix3View
            centerX={STAGE3.bX}
            centerY={stageY}
            values={B3}
            label="B"
            opacity={stageIn}
          />
          <FlyingNumber
            value="="
            x={STAGE3.eqX}
            y={stageY}
            color={COLORS3.inkMuted}
            fontSize={42}
            opacity={stageIn}
          />
          <Matrix3View
            centerX={STAGE3.cX}
            centerY={stageY}
            values={[
              ['?', '?', '?'],
              ['?', '?', '?'],
              ['?', '?', '?'],
            ]}
            label="C"
            opacity={stageIn}
          />
        </>
      )}

      <MinimalCaption text="先对比一下传统的逐元素算法" opacity={captionOpacity} />
    </div>
  );
};
