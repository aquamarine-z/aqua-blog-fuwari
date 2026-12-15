import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import {
  arcPosition,
  easeInOut,
  FlyingNumber,
  MinimalCaption,
  smoothProgress,
} from '../../components/MotionPrimitives';
import { A3, B3, C3, COLORS3, FONT_SANS, getCell3, getCol3, STAGE3 } from '../constants3';
import { Matrix3View } from '../Matrix3View';
import { FlyingCol3, MinimalHeader3 } from '../Primitives3';

const WORK_Y = 720;

interface SingleColAnimProps {
  localFrame: number;
  duration: number;
  colIndex: 0 | 1 | 2;
  settledBefore: number;
  headerTitle: string;
}

const SingleColCombination3: React.FC<SingleColAnimProps> = ({
  localFrame,
  duration,
  colIndex,
  settledBefore,
  headerTitle,
}) => {
  const y = STAGE3.defaultY;
  const t = (frac: number) => Math.round(frac * duration);

  // Weights come from B's active column
  const weights: [number, number, number] = [B3[0][colIndex], B3[1][colIndex], B3[2][colIndex]];
  // Base columns come from A's 3 columns
  const aCols: [number, number, number][] = [0, 1, 2].map((c) => [A3[0][c], A3[1][c], A3[2][c]]);
  const scaledCols: [number, number, number][] = [0, 1, 2].map((i) => [
    weights[i] * aCols[i][0],
    weights[i] * aCols[i][1],
    weights[i] * aCols[i][2],
  ]);
  const resCol: [number, number, number] = [C3[0][colIndex], C3[1][colIndex], C3[2][colIndex]];

  // Staggered fly-down for the 3 column terms
  const fly0 = smoothProgress(localFrame, t(0.06), t(0.18));
  const fly1 = smoothProgress(localFrame, t(0.17), t(0.29));
  const fly2 = smoothProgress(localFrame, t(0.28), t(0.40));
  const flies = [fly0, fly1, fly2];

  const plus1In = smoothProgress(localFrame, t(0.15), t(0.21));
  const plus2In = smoothProgress(localFrame, t(0.26), t(0.32));

  const scaleAbsorb = easeInOut(localFrame, t(0.47), t(0.60));
  const mergeCols = easeInOut(localFrame, t(0.66), t(0.79));
  const flyToC = smoothProgress(localFrame, t(0.83), t(0.95));
  const docked = localFrame >= t(0.945);

  // Dead-centered coordinates for 3 vertical column terms
  const termLayout = [
    { wX: 550, mulX: 598, colX: 678, scaledX: 720 },
    { wX: 882, mulX: 930, colX: 1010, scaledX: 960 },
    { wX: 1214, mulX: 1262, colX: 1342, scaledX: 1200 },
  ];

  const plus1X = interpolate(scaleAbsorb, [0, 1], [780, 840]);
  const plus2X = interpolate(scaleAbsorb, [0, 1], [1112, 1080]);
  const plus1Op = plus1In * interpolate(mergeCols, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });
  const plus2Op = plus2In * interpolate(mergeCols, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });

  // Merged column gliding up into Matrix C
  const toCCol = getCol3(STAGE3.cX, y, colIndex);
  const resAppear = interpolate(mergeCols, [0.58, 1], [0, 1], { extrapolateLeft: 'clamp' });
  const resPos = arcPosition(960, WORK_Y, toCCol.x, toCCol.y, flyToC, -75);
  const resPop =
    1 +
    0.07 *
      Math.sin(
        interpolate(localFrame, [t(0.77), t(0.83)], [0, Math.PI], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      );
  const resBracketOp = 1 - smoothProgress(flyToC, 0.65, 0.96);

  // Matrix C values filled column-by-column
  const cValues: (number | string)[][] = ([0, 1, 2] as const).map((r) =>
    ([0, 1, 2] as const).map((c) => {
      const isFilled = c < settledBefore || (c === colIndex && docked);
      return isFilled ? C3[r][c] : '?';
    })
  );

  const cCellColors: (string | undefined)[][] = ([0, 1, 2] as const).map((r) =>
    ([0, 1, 2] as const).map((c) => {
      const isFilled = c < settledBefore || (c === colIndex && docked);
      return isFilled ? COLORS3.result : undefined;
    })
  );

  // Matrix B styling: active column weights colored Blue/Coral/Amber, other columns dimmed
  const bCellColors: (string | undefined)[][] = ([0, 1, 2] as const).map((r) =>
    ([0, 1, 2] as const).map((c) => (c === colIndex ? COLORS3.idx[r] : COLORS3.ink))
  );
  const bCellOpacities: number[][] = ([0, 1, 2] as const).map(() =>
    ([0, 1, 2] as const).map((c) => (c === colIndex ? 1 : 0.28))
  );

  const captionText =
    localFrame < t(0.45)
      ? `右矩阵第 ${colIndex + 1} 列的 ${weights[0]}、${weights[1]}、${weights[2]}，分别作为左矩阵三列的倍数权重`
      : localFrame < t(0.65)
      ? `三列各自整体缩放：${weights[0]}倍第1列 + ${weights[1]}倍第2列 + ${weights[2]}倍第3列`
      : `三列横向合并相加，一步得到结果第 ${colIndex + 1} 列`;

  const captionOp =
    smoothProgress(localFrame, 8, 22) * (1 - smoothProgress(localFrame, duration - 14, duration));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <MinimalHeader3 title={headerTitle} accentColor={COLORS3.idx[1]} activeStep={5} />

      {/* Matrix A: 3 color-coded columns */}
      <Matrix3View
        centerX={STAGE3.aX}
        centerY={y}
        values={A3}
        label="A（被组合的列）"
        cellColors={[
          [COLORS3.idx[0], COLORS3.idx[1], COLORS3.idx[2]],
          [COLORS3.idx[0], COLORS3.idx[1], COLORS3.idx[2]],
          [COLORS3.idx[0], COLORS3.idx[1], COLORS3.idx[2]],
        ]}
        colHighlights={{
          0: { color: COLORS3.idxTint[0], opacity: 1 },
          1: { color: COLORS3.idxTint[1], opacity: 1 },
          2: { color: COLORS3.idxTint[2], opacity: 1 },
        }}
      />

      <FlyingNumber value="×" x={STAGE3.mulX} y={y} color={COLORS3.inkMuted} fontSize={42} />

      {/* Matrix B: active column = weights */}
      <Matrix3View
        centerX={STAGE3.bX}
        centerY={y}
        values={B3}
        label="B（列权重）"
        cellColors={bCellColors}
        cellOpacities={bCellOpacities}
        colHighlights={{ [colIndex]: { color: COLORS3.neutralTint, opacity: 1 } }}
      />

      <FlyingNumber value="=" x={STAGE3.eqX} y={y} color={COLORS3.inkMuted} fontSize={42} />

      <Matrix3View
        centerX={STAGE3.cX}
        centerY={y}
        values={cValues}
        label="C（结果）"
        cellColors={cCellColors}
        colHighlights={docked ? { [colIndex]: { color: COLORS3.resultTint, opacity: 1 } } : undefined}
      />

      {/* Minimal workspace label */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 540,
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: 22,
          fontWeight: 500,
          color: COLORS3.inkMuted,
          letterSpacing: '0.06em',
          opacity: smoothProgress(localFrame, 8, 22) * (1 - smoothProgress(localFrame, t(0.91), t(0.97))),
        }}
      >
        结果的第 {colIndex + 1} 列
      </div>

      {/* 3 flying column terms: v_i × [A Col i] */}
      {([0, 1, 2] as const).map((i) => {
        const pFly = flies[i];
        const lay = termLayout[i];
        const fromW = getCell3(STAGE3.bX, y, i, colIndex);
        const fromCol = getCol3(STAGE3.aX, y, i);

        const wFlyPos = arcPosition(fromW.x, fromW.y, lay.wX, WORK_Y, pFly, -36);
        const wX = interpolate(scaleAbsorb, [0, 1], [wFlyPos.x, lay.scaledX]);
        const wOp = (pFly > 0.005 ? 1 : 0) * interpolate(scaleAbsorb, [0, 0.7, 1], [1, 0.2, 0]);

        const cFlyPos = arcPosition(fromCol.x, fromCol.y, lay.colX, WORK_Y, pFly, -32);
        const cBeforeMergeX = interpolate(scaleAbsorb, [0, 1], [cFlyPos.x, lay.scaledX]);
        const cX = interpolate(mergeCols, [0, 1], [cBeforeMergeX, 960]);
        const cOp =
          (pFly > 0.005 ? 1 : 0) * interpolate(mergeCols, [0.55, 1], [1, 0], { extrapolateLeft: 'clamp' });
        const bracketOp = smoothProgress(pFly, 0.2, 0.9);
        const mulOp =
          smoothProgress(pFly, 0.55, 0.95) *
          interpolate(scaleAbsorb, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });

        return (
          <React.Fragment key={i}>
            <FlyingNumber
              value={weights[i]}
              x={wX}
              y={wFlyPos.y}
              color={COLORS3.idx[i]}
              fontSize={44}
              fontWeight={700}
              opacity={wOp}
            />
            <FlyingNumber
              value="×"
              x={lay.mulX}
              y={WORK_Y}
              color={COLORS3.idx[i]}
              fontSize={32}
              opacity={mulOp * 0.75}
            />
            <FlyingCol3
              values={scaleAbsorb >= 0.65 ? scaledCols[i] : aCols[i]}
              x={cX}
              y={cFlyPos.y}
              color={COLORS3.idx[i]}
              bgColor={COLORS3.idxTint[i]}
              bgOpacity={bracketOp}
              bracketOpacity={bracketOp}
              opacity={cOp}
            />
          </React.Fragment>
        );
      })}

      {/* Plus symbols */}
      <FlyingNumber value="+" x={plus1X} y={WORK_Y} color={COLORS3.inkSoft} fontSize={38} opacity={plus1Op} />
      <FlyingNumber value="+" x={plus2X} y={WORK_Y} color={COLORS3.inkSoft} fontSize={38} opacity={plus2Op} />

      {/* Merged column flying into Matrix C */}
      <FlyingCol3
        values={resCol}
        x={resPos.x}
        y={resPos.y}
        color={COLORS3.result}
        bgColor={COLORS3.resultTint}
        bgOpacity={resBracketOp}
        bracketOpacity={resBracketOp}
        scale={resPop}
        opacity={resAppear * (docked ? 0 : 1)}
      />

      <MinimalCaption text={captionText} opacity={captionOp} />
    </div>
  );
};

export const Scene5Cols: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  // Col 1 hero: 410f, Col 2: 200f, Col 3: 200f (total 810f)
  const d0 = 410;
  const d1 = 200;
  const d2 = duration - d0 - d1;

  if (frame < d0) {
    return (
      <SingleColCombination3
        localFrame={frame}
        duration={d0}
        colIndex={0}
        settledBefore={0}
        headerTitle="视角二 · 按列线性组合（第 1 列详解）"
      />
    );
  }
  if (frame < d0 + d1) {
    return (
      <SingleColCombination3
        localFrame={frame - d0}
        duration={d1}
        colIndex={1}
        settledBefore={1}
        headerTitle="视角二 · 按列线性组合（补全第 2、3 列）"
      />
    );
  }
  return (
    <SingleColCombination3
      localFrame={frame - d0 - d1}
      duration={d2}
      colIndex={2}
      settledBefore={2}
      headerTitle="视角二 · 按列线性组合（补全第 2、3 列）"
    />
  );
};
