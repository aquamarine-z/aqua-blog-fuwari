import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import {
  arcPosition,
  easeInOut,
  FlyingNumber,
  MinimalCaption,
  smoothProgress,
} from '../../components/MotionPrimitives';
import { A3, B3, COLORS3, FONT_SANS, getCell3, STAGE3 } from '../constants3';
import { Matrix3View } from '../Matrix3View';
import { MinimalHeader3 } from '../Primitives3';

const WORK_Y = 700;

export const Scene2Elem3: React.FC = () => {
  const frame = useCurrentFrame();
  const y = STAGE3.defaultY;

  const headerIn = smoothProgress(frame, 0, 22);
  const hlOp = smoothProgress(frame, 10, 26) * (1 - smoothProgress(frame, 295, 320));

  // c11 = 2*1 + 1*2 + 3*1 = 2 + 2 + 3 = 7
  const flyDown = smoothProgress(frame, 25, 82);
  const mulOpIn = smoothProgress(frame, 62, 82);
  const mulMerge = easeInOut(frame, 110, 150);
  const sumMerge = easeInOut(frame, 175, 220);
  const flyUp = smoothProgress(frame, 238, 292);
  const c00Settled = frame >= 290;

  const fromA = [0, 1, 2].map((c) => getCell3(STAGE3.aX, y, 0, c as 0 | 1 | 2));
  const fromB = [0, 1, 2].map((r) => getCell3(STAGE3.bX, y, r as 0 | 1 | 2, 0));
  const toC00 = getCell3(STAGE3.cX, y, 0, 0);

  // 3 pairs centered at 960:
  // Pair 0: 540 × 620 -> product at 660
  // Pair 1: 920 × 1000 -> product at 960
  // Pair 2: 1300 × 1380 -> product at 1260
  const pairTargets = [
    { aX: 540, mulX: 580, bX: 620, prodX: 680 },
    { aX: 920, mulX: 960, bX: 1000, prodX: 960 },
    { aX: 1300, mulX: 1340, bX: 1380, prodX: 1240 },
  ];
  const products = [2, 2, 3];

  const rawOp = (flyDown > 0.005 ? 1 : 0) * interpolate(mulMerge, [0, 0.75, 1], [1, 0.2, 0]);
  const mulSymOp = mulOpIn * interpolate(mulMerge, [0, 0.5], [1, 0], { extrapolateRight: 'clamp' });
  const plusOp = mulOpIn * interpolate(sumMerge, [0, 0.5], [1, 0], { extrapolateRight: 'clamp' });

  const prodOp =
    interpolate(mulMerge, [0.55, 1], [0, 1], { extrapolateLeft: 'clamp' }) *
    interpolate(sumMerge, [0.5, 1], [1, 0], { extrapolateLeft: 'clamp' });

  const sumAppear = interpolate(sumMerge, [0.6, 1], [0, 1], { extrapolateLeft: 'clamp' });
  const sumPop =
    1 +
    0.12 *
      Math.sin(
        interpolate(frame, [215, 235], [0, Math.PI], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      );
  const sumPos = arcPosition(960, WORK_Y, toC00.x, toC00.y, flyUp, -70);
  const sumHideAtEnd = c00Settled ? 0 : 1;

  // Remaining 8 cells gently pulse at the end (frames 295..355)
  const pulse =
    frame >= 295
      ? 0.55 + 0.45 * Math.sin(((frame - 295) / 14) * Math.PI)
      : 1;

  const cValues: (number | string)[][] = [
    [c00Settled ? 7 : '?', '?', '?'],
    ['?', '?', '?'],
    ['?', '?', '?'],
  ];

  const cap1 = smoothProgress(frame, 12, 30) * (1 - smoothProgress(frame, 275, 295));
  const cap2 = smoothProgress(frame, 295, 315) * (1 - smoothProgress(frame, 352, 368));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <MinimalHeader3
        title="传统方式 · 一位一位算（共 9 个格子）"
        accentColor={COLORS3.inkSoft}
        activeStep={1}
        opacity={headerIn}
      />

      <Matrix3View
        centerX={STAGE3.aX}
        centerY={y}
        values={A3}
        label="A"
        rowHighlights={{ 0: { color: COLORS3.neutralTint, opacity: hlOp } }}
        cellOpacities={[
          [1, 1, 1],
          [0.32, 0.32, 0.32],
          [0.32, 0.32, 0.32],
        ]}
      />

      <FlyingNumber value="×" x={STAGE3.mulX} y={y} color={COLORS3.inkMuted} fontSize={42} />

      <Matrix3View
        centerX={STAGE3.bX}
        centerY={y}
        values={B3}
        label="B"
        colHighlights={{ 0: { color: COLORS3.neutralTint, opacity: hlOp } }}
        cellOpacities={[
          [1, 0.32, 0.32],
          [1, 0.32, 0.32],
          [1, 0.32, 0.32],
        ]}
      />

      <FlyingNumber value="=" x={STAGE3.eqX} y={y} color={COLORS3.inkMuted} fontSize={42} />

      <Matrix3View
        centerX={STAGE3.cX}
        centerY={y}
        values={cValues}
        label="C"
        cellOpacities={[
          [1, pulse, pulse],
          [pulse, pulse, pulse],
          [pulse, pulse, pulse],
        ]}
      />

      {/* Sub-label */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 575,
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: 22,
          fontWeight: 500,
          color: COLORS3.inkMuted,
          letterSpacing: '0.06em',
          opacity: hlOp,
        }}
      >
        仅计算第 1 行第 1 列
      </div>

      {/* 3 flying multiplication pairs */}
      {[0, 1, 2].map((i) => {
        const pt = pairTargets[i];
        const posA = arcPosition(fromA[i].x, fromA[i].y, pt.aX, WORK_Y, flyDown, -32);
        const posB = arcPosition(fromB[i].x, fromB[i].y, pt.bX, WORK_Y, flyDown, -32);
        const curAX = interpolate(mulMerge, [0, 1], [posA.x, pt.prodX]);
        const curBX = interpolate(mulMerge, [0, 1], [posB.x, pt.prodX]);
        const curProdX = interpolate(sumMerge, [0, 1], [pt.prodX, 960]);

        return (
          <React.Fragment key={i}>
            <FlyingNumber value={A3[0][i]} x={curAX} y={posA.y} color={COLORS3.ink} fontSize={44} opacity={rawOp} />
            <FlyingNumber value="×" x={pt.mulX} y={WORK_Y} color={COLORS3.inkMuted} fontSize={34} opacity={mulSymOp} />
            <FlyingNumber value={B3[i][0]} x={curBX} y={posB.y} color={COLORS3.ink} fontSize={44} opacity={rawOp} />
            <FlyingNumber value={products[i]} x={curProdX} y={WORK_Y} color={COLORS3.ink} fontSize={46} opacity={prodOp} />
          </React.Fragment>
        );
      })}

      {/* Plus signs */}
      <FlyingNumber value="+" x={770} y={WORK_Y} color={COLORS3.inkMuted} fontSize={38} opacity={plusOp} />
      <FlyingNumber value="+" x={1150} y={WORK_Y} color={COLORS3.inkMuted} fontSize={38} opacity={plusOp} />

      {/* Final merged 7 flying into C(0,0) */}
      <FlyingNumber
        value={7}
        x={sumPos.x}
        y={sumPos.y}
        color={COLORS3.ink}
        fontSize={48}
        scale={sumPop}
        opacity={sumAppear * sumHideAtEnd}
      />

      <MinimalCaption text="三阶矩阵有 9 个位置，逐位算需要拆散相乘 27 次" opacity={cap1} />
      <MinimalCaption text="剩下 8 个格子还要重复同样琐碎的步骤——不如换个整体视角" opacity={cap2} />
    </div>
  );
};
