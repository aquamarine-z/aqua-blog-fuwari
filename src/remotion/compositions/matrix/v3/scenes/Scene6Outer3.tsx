import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import {
  arcPosition,
  easeInOut,
  FlyingNumber,
  MinimalCaption,
  smoothProgress,
} from '../../components/MotionPrimitives';
import {
  A3,
  B3,
  C3,
  COLORS3,
  FONT_SANS,
  getCol3,
  getRow3,
  OUTER_MATRICES,
  STAGE3,
} from '../constants3';
import { Matrix3View } from '../Matrix3View';
import { FlyingCol3, FlyingRow3, MinimalHeader3 } from '../Primitives3';

const WORK_Y = 710;

export const Scene6Outer3: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const y = STAGE3.defaultY;
  const t = (frac: number) => Math.round(frac * duration);

  // Staggered fly-down for the 3 (Col × Row) vector pairs
  const fly0 = smoothProgress(frame, t(0.08), t(0.20));
  const fly1 = smoothProgress(frame, t(0.18), t(0.30));
  const fly2 = smoothProgress(frame, t(0.28), t(0.40));
  const flies = [fly0, fly1, fly2];

  const plus1In = smoothProgress(frame, t(0.16), t(0.22));
  const plus2In = smoothProgress(frame, t(0.26), t(0.32));

  // Phase 2: Each (Col × Row) pair collapses/blooms into its 3x3 rank-1 matrix
  const expandToMat = easeInOut(frame, t(0.47), t(0.61));

  // Phase 3: The 3 rank-1 matrices slide horizontally into center (960) and sum into C
  const mergeMats = easeInOut(frame, t(0.68), t(0.81));

  // Phase 4: Merged 3x3 matrix glides smoothly up into Matrix C
  const flyToC = smoothProgress(frame, t(0.84), t(0.95));
  const docked = frame >= t(0.945);

  // Dead-centered layout for the 3 pairs:
  // Pair 0 center: 560  (Col 458, × 513, Row 616)
  // +1: 760
  // Pair 1 center: 960  (Col 858, × 913, Row 1016)
  // +2: 1160
  // Pair 2 center: 1360 (Col 1258, × 1313, Row 1416)
  const pairLayout = [
    { centerX: 560, colX: 458, mulX: 513, rowX: 616 },
    { centerX: 960, colX: 858, mulX: 913, rowX: 1016 },
    { centerX: 1360, colX: 1258, mulX: 1313, rowX: 1416 },
  ];

  const aCols: [number, number, number][] = [0, 1, 2].map((c) => [A3[0][c], A3[1][c], A3[2][c]]);

  const plus1Op = plus1In * interpolate(mergeMats, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });
  const plus2Op = plus2In * interpolate(mergeMats, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });

  // Merged C matrix flying up
  const mergedAppear = interpolate(mergeMats, [0.58, 1], [0, 1], { extrapolateLeft: 'clamp' });
  const mergedPos = arcPosition(960, WORK_Y, STAGE3.cX, y, flyToC, -70);
  const mergedScale = interpolate(flyToC, [0, 1], [0.78, 1]);
  const mergedPop =
    1 +
    0.05 *
      Math.sin(
        interpolate(frame, [t(0.79), t(0.84)], [0, Math.PI], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      );

  const cValues: (number | string)[][] = docked
    ? C3.map((r) => [...r])
    : [
        ['?', '?', '?'],
        ['?', '?', '?'],
        ['?', '?', '?'],
      ];

  const captionText =
    frame < t(0.45)
      ? '左矩阵拆成三列、右矩阵拆成三行，左右都是向量一一配对相乘'
      : frame < t(0.66)
      ? '每一对「列向量 × 行向量」都会展开成一个完整的三阶矩阵'
      : '将这三个矩阵对应位置直接相加，瞬间合并出最终结果矩阵 C';

  const captionOp =
    smoothProgress(frame, 10, 26) * (1 - smoothProgress(frame, duration - 14, duration));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <MinimalHeader3
        title="视角三 · 列 × 行（左右向量外积叠加）"
        accentColor={COLORS3.idx[2]}
        activeStep={7}
      />

      {/* Matrix A: 3 color-coded columns */}
      <Matrix3View
        centerX={STAGE3.aX}
        centerY={y}
        values={A3}
        label="A（拆成三列）"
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

      {/* Matrix B: 3 color-coded rows */}
      <Matrix3View
        centerX={STAGE3.bX}
        centerY={y}
        values={B3}
        label="B（拆成三行）"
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

      {/* Matrix C */}
      <Matrix3View
        centerX={STAGE3.cX}
        centerY={y}
        values={cValues}
        label="C（外积之和）"
        cellColors={
          docked
            ? [
                [COLORS3.result, COLORS3.result, COLORS3.result],
                [COLORS3.result, COLORS3.result, COLORS3.result],
                [COLORS3.result, COLORS3.result, COLORS3.result],
              ]
            : undefined
        }
      />

      {/* Minimal workspace label */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 535,
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: 22,
          fontWeight: 500,
          color: COLORS3.inkMuted,
          letterSpacing: '0.06em',
          opacity: smoothProgress(frame, 10, 26) * (1 - smoothProgress(frame, t(0.91), t(0.97))),
        }}
      >
        {frame < t(0.54) ? '列向量 × 行向量' : '三个外积矩阵直接叠加'}
      </div>

      {/* 3 pairs of (Col × Row) -> Rank-1 3x3 matrices -> Merge */}
      {([0, 1, 2] as const).map((i) => {
        const pFly = flies[i];
        const lay = pairLayout[i];
        const fromCol = getCol3(STAGE3.aX, y, i);
        const fromRow = getRow3(STAGE3.bX, y, i);

        // Vector fly down then collapse toward pair center during expandToMat
        const colFlyPos = arcPosition(fromCol.x, fromCol.y, lay.colX, WORK_Y, pFly, -34);
        const rowFlyPos = arcPosition(fromRow.x, fromRow.y, lay.rowX, WORK_Y, pFly, -34);

        const colX = interpolate(expandToMat, [0, 1], [colFlyPos.x, lay.centerX]);
        const rowX = interpolate(expandToMat, [0, 1], [rowFlyPos.x, lay.centerX]);
        const vecOp = (pFly > 0.005 ? 1 : 0) * interpolate(expandToMat, [0, 0.55, 1], [1, 0.2, 0]);
        const bracketOp = smoothProgress(pFly, 0.2, 0.9);
        const mulOp =
          smoothProgress(pFly, 0.55, 0.95) *
          interpolate(expandToMat, [0, 0.4], [1, 0], { extrapolateRight: 'clamp' });

        // Rank-1 3x3 matrix blooms from expandToMat, then slides horizontally to 960 during mergeMats
        const matAppear = interpolate(expandToMat, [0.45, 1], [0, 1], { extrapolateLeft: 'clamp' });
        const matScale = interpolate(expandToMat, [0.45, 1], [0.55, 0.78], {
          extrapolateLeft: 'clamp',
        });
        const matFadeOut = interpolate(mergeMats, [0.55, 1], [1, 0], { extrapolateLeft: 'clamp' });
        const matX = interpolate(mergeMats, [0, 1], [lay.centerX, 960]);

        const matColor = COLORS3.idx[i];
        const matColors: string[][] = [
          [matColor, matColor, matColor],
          [matColor, matColor, matColor],
          [matColor, matColor, matColor],
        ];

        return (
          <React.Fragment key={i}>
            <FlyingCol3
              values={aCols[i]}
              x={colX}
              y={colFlyPos.y}
              color={matColor}
              bgColor={COLORS3.idxTint[i]}
              bgOpacity={bracketOp}
              bracketOpacity={bracketOp}
              opacity={vecOp}
              fontSize={32}
              rowGap={54}
            />
            <FlyingNumber
              value="×"
              x={lay.mulX}
              y={WORK_Y}
              color={matColor}
              fontSize={30}
              opacity={mulOp * 0.75}
            />
            <FlyingRow3
              values={B3[i]}
              x={rowX}
              y={rowFlyPos.y}
              color={matColor}
              bgColor={COLORS3.idxTint[i]}
              bgOpacity={bracketOp}
              bracketOpacity={bracketOp}
              opacity={vecOp}
              fontSize={32}
              colGap={50}
            />

            {/* Expanded Rank-1 3x3 Matrix */}
            {matAppear * matFadeOut > 0.01 && (
              <Matrix3View
                centerX={matX}
                centerY={WORK_Y}
                values={OUTER_MATRICES[i]}
                scale={matScale}
                opacity={matAppear * matFadeOut}
                cellColors={matColors}
                rowHighlights={{
                  0: { color: COLORS3.idxTint[i], opacity: 0.45 },
                  1: { color: COLORS3.idxTint[i], opacity: 0.45 },
                  2: { color: COLORS3.idxTint[i], opacity: 0.45 },
                }}
              />
            )}
          </React.Fragment>
        );
      })}

      {/* Plus signs */}
      <FlyingNumber value="+" x={760} y={WORK_Y} color={COLORS3.inkSoft} fontSize={40} opacity={plus1Op} />
      <FlyingNumber value="+" x={1160} y={WORK_Y} color={COLORS3.inkSoft} fontSize={40} opacity={plus2Op} />

      {/* Merged final matrix flying smoothly up into Matrix C */}
      {mergedAppear > 0.01 && !docked && (
        <Matrix3View
          centerX={mergedPos.x}
          centerY={mergedPos.y}
          values={C3}
          scale={mergedScale * mergedPop}
          opacity={mergedAppear}
          cellColors={[
            [COLORS3.result, COLORS3.result, COLORS3.result],
            [COLORS3.result, COLORS3.result, COLORS3.result],
            [COLORS3.result, COLORS3.result, COLORS3.result],
          ]}
        />
      )}

      <MinimalCaption text={captionText} opacity={captionOp} />
    </div>
  );
};
