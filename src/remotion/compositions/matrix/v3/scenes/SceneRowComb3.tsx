import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import {
  arcPosition,
  easeInOut,
  FlyingNumber,
  MinimalCaption,
  smoothProgress,
} from '../../components/MotionPrimitives';
import { A3, B3, C3, COLORS3, FONT_SANS, getCell3, getRow3, STAGE3 } from '../constants3';
import { Matrix3View } from '../Matrix3View';
import { FlyingRow3, MinimalHeader3 } from '../Primitives3';

const WORK_Y = 700;

interface SingleRowAnimProps {
  localFrame: number;
  duration: number;
  rowIndex: 0 | 1 | 2;
  /** Number of rows already settled before this step starts */
  settledBefore: number;
  headerStep: number;
  headerTitle: string;
}

export const SingleRowCombination3: React.FC<SingleRowAnimProps> = ({
  localFrame,
  duration,
  rowIndex,
  settledBefore,
  headerStep,
  headerTitle,
}) => {
  const y = STAGE3.defaultY;
  const t = (frac: number) => Math.round(frac * duration);

  const weights = A3[rowIndex];
  const scaledRows: [number, number, number][] = [0, 1, 2].map((i) => [
    weights[i] * B3[i][0],
    weights[i] * B3[i][1],
    weights[i] * B3[i][2],
  ]);
  const resRow = C3[rowIndex];

  // Staggered fly-down for the 3 terms
  const fly0 = smoothProgress(localFrame, t(0.06), t(0.18));
  const fly1 = smoothProgress(localFrame, t(0.17), t(0.29));
  const fly2 = smoothProgress(localFrame, t(0.28), t(0.40));
  const flies = [fly0, fly1, fly2];

  const plus1In = smoothProgress(localFrame, t(0.15), t(0.21));
  const plus2In = smoothProgress(localFrame, t(0.26), t(0.32));

  // Scale absorb into rows
  const scaleAbsorb = easeInOut(localFrame, t(0.47), t(0.60));
  // Horizontal merge of all 3 rows into center (960)
  const mergeRows = easeInOut(localFrame, t(0.66), t(0.79));
  // Fly merged row up into Matrix C
  const flyToC = smoothProgress(localFrame, t(0.83), t(0.95));
  const docked = localFrame >= t(0.945);

  // Dead-centered coordinates for 3 terms
  const termLayout = [
    { wX: 438, mulX: 485, rowX: 615, scaledX: 660 },
    { wX: 828, mulX: 875, rowX: 1005, scaledX: 960 },
    { wX: 1218, mulX: 1265, rowX: 1395, scaledX: 1260 },
  ];

  const plus1X = interpolate(scaleAbsorb, [0, 1], [768, 810]);
  const plus2X = interpolate(scaleAbsorb, [0, 1], [1158, 1110]);
  const plus1Op = plus1In * interpolate(mergeRows, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });
  const plus2Op = plus2In * interpolate(mergeRows, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });

  // Merged row motion
  const toCRow = getRow3(STAGE3.cX, y, rowIndex);
  const resAppear = interpolate(mergeRows, [0.58, 1], [0, 1], { extrapolateLeft: 'clamp' });
  const resPos = arcPosition(960, WORK_Y, toCRow.x, toCRow.y, flyToC, -75);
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

  // Matrix C values
  const cValues: (number | string)[][] = ([0, 1, 2] as const).map((r) => {
    const isFilled = r < settledBefore || (r === rowIndex && docked);
    return isFilled ? [...C3[r]] : ['?', '?', '?'];
  });

  const cCellColors: (string | undefined)[][] = ([0, 1, 2] as const).map((r) => {
    const isFilled = r < settledBefore || (r === rowIndex && docked);
    return isFilled ? [COLORS3.result, COLORS3.result, COLORS3.result] : [undefined, undefined, undefined];
  });

  // Matrix A styling
  const aCellColors: (string | undefined)[][] = ([0, 1, 2] as const).map((r) =>
    r === rowIndex ? [COLORS3.idx[0], COLORS3.idx[1], COLORS3.idx[2]] : [COLORS3.ink, COLORS3.ink, COLORS3.ink]
  );
  const aCellOpacities: number[][] = ([0, 1, 2] as const).map((r) =>
    r === rowIndex ? [1, 1, 1] : [0.28, 0.28, 0.28]
  );

  const captionText =
    localFrame < t(0.45)
      ? `左矩阵第 ${rowIndex + 1} 行的 ${weights[0]}、${weights[1]}、${weights[2]}，分别作为右矩阵三行的倍数权重`
      : localFrame < t(0.65)
      ? `三行各自整体缩放：${weights[0]}倍第1行 + ${weights[1]}倍第2行 + ${weights[2]}倍第3行`
      : `三行直接横向相加，一步得到结果第 ${rowIndex + 1} 行 [ ${resRow[0]}  ${resRow[1]}  ${resRow[2]} ]`;

  const captionOp =
    smoothProgress(localFrame, 8, 22) * (1 - smoothProgress(localFrame, duration - 14, duration));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <MinimalHeader3 title={headerTitle} accentColor={COLORS3.idx[0]} activeStep={headerStep} />

      <Matrix3View
        centerX={STAGE3.aX}
        centerY={y}
        values={A3}
        label="A（行权重）"
        cellColors={aCellColors}
        cellOpacities={aCellOpacities}
        rowHighlights={{ [rowIndex]: { color: COLORS3.neutralTint, opacity: 1 } }}
      />

      <FlyingNumber value="×" x={STAGE3.mulX} y={y} color={COLORS3.inkMuted} fontSize={42} />

      <Matrix3View
        centerX={STAGE3.bX}
        centerY={y}
        values={B3}
        label="B（被组合的行）"
        cellColors={[
          [COLORS3.idx[0], COLORS3.idx[0], COLORS3.idx[0]],
          [COLORS3.idx[1], COLORS3.idx[1], COLORS3.idx[1]],
          [COLORS3.idx[2], COLORS3.idx[2], COLORS3.idx[2]],
        ]}
        rowHighlights={{
          0: { color: COLORS3.idxTint[0], opacity: 1 },
          1: { color: COLORS3.idxTint[1], opacity: 1 },
          2: { color: COLORS3.idxTint[2], opacity: 1 },
        }}
      />

      <FlyingNumber value="=" x={STAGE3.eqX} y={y} color={COLORS3.inkMuted} fontSize={42} />

      <Matrix3View
        centerX={STAGE3.cX}
        centerY={y}
        values={cValues}
        label="C（结果）"
        cellColors={cCellColors}
        rowHighlights={docked ? { [rowIndex]: { color: COLORS3.resultTint, opacity: 1 } } : undefined}
      />

      {/* Minimal workspace label */}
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
          opacity: smoothProgress(localFrame, 8, 22) * (1 - smoothProgress(localFrame, t(0.91), t(0.97))),
        }}
      >
        结果的第 {rowIndex + 1} 行
      </div>

      {/* 3 flying terms: w_i × [B Row i] */}
      {([0, 1, 2] as const).map((i) => {
        const pFly = flies[i];
        const lay = termLayout[i];
        const fromW = getCell3(STAGE3.aX, y, rowIndex, i);
        const fromR = getRow3(STAGE3.bX, y, i);

        const wFlyPos = arcPosition(fromW.x, fromW.y, lay.wX, WORK_Y, pFly, -36);
        const wX = interpolate(scaleAbsorb, [0, 1], [wFlyPos.x, lay.scaledX]);
        const wOp = (pFly > 0.005 ? 1 : 0) * interpolate(scaleAbsorb, [0, 0.7, 1], [1, 0.2, 0]);

        const rFlyPos = arcPosition(fromR.x, fromR.y, lay.rowX, WORK_Y, pFly, -32);
        const rBeforeMergeX = interpolate(scaleAbsorb, [0, 1], [rFlyPos.x, lay.scaledX]);
        const rX = interpolate(mergeRows, [0, 1], [rBeforeMergeX, 960]);
        const rOp =
          (pFly > 0.005 ? 1 : 0) * interpolate(mergeRows, [0.55, 1], [1, 0], { extrapolateLeft: 'clamp' });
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
            <FlyingRow3
              values={scaleAbsorb >= 0.65 ? scaledRows[i] : B3[i]}
              x={rX}
              y={rFlyPos.y}
              color={COLORS3.idx[i]}
              bgColor={COLORS3.idxTint[i]}
              bgOpacity={bracketOp}
              bracketOpacity={bracketOp}
              opacity={rOp}
            />
          </React.Fragment>
        );
      })}

      {/* Plus symbols */}
      <FlyingNumber value="+" x={plus1X} y={WORK_Y} color={COLORS3.inkSoft} fontSize={38} opacity={plus1Op} />
      <FlyingNumber value="+" x={plus2X} y={WORK_Y} color={COLORS3.inkSoft} fontSize={38} opacity={plus2Op} />

      {/* Merged row flying into Matrix C */}
      <FlyingRow3
        values={resRow}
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

export const Scene3Row1: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  return (
    <SingleRowCombination3
      localFrame={frame}
      duration={duration}
      rowIndex={0}
      settledBefore={0}
      headerStep={2}
      headerTitle="视角一 · 按行线性组合（第 1 行详解）"
    />
  );
};

export const Scene4Rows23: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const half = Math.floor(duration / 2);
  if (frame < half) {
    return (
      <SingleRowCombination3
        localFrame={frame}
        duration={half}
        rowIndex={1}
        settledBefore={1}
        headerStep={3}
        headerTitle="视角一 · 按行线性组合（补全第 2、3 行）"
      />
    );
  }
  return (
    <SingleRowCombination3
      localFrame={frame - half}
      duration={duration - half}
      rowIndex={2}
      settledBefore={2}
      headerStep={3}
      headerTitle="视角一 · 按行线性组合（补全第 2、3 行）"
    />
  );
};
