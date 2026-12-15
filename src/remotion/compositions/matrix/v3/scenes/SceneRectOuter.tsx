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
  A_RECT,
  B_RECT,
  C_RECT,
  COLORS3,
  FONT_SANS,
  getRectCol,
  getRectRow,
  RECT_OUTER_MATRICES,
  STAGE_RECT,
} from '../constants3';
import { FlyingCol3, MinimalHeader3 } from '../Primitives3';
import { FlyingRowN, MatrixMNView } from '../RectPrimitives';

const WORK_Y = 710;

export const SceneRectOuter: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const y = STAGE_RECT.defaultY;
  const t = (frac: number) => Math.round(frac * duration);

  // Phase 1: Two (3x1 Col × 1x4 Row) pairs detach and glide into workspace
  const fly0 = smoothProgress(frame, t(0.08), t(0.22));
  const fly1 = smoothProgress(frame, t(0.20), t(0.34));
  const flies = [fly0, fly1];
  const plusIn = smoothProgress(frame, t(0.18), t(0.26));

  // Phase 2: Expand each (3x1 × 1x4) pair into a full 3x4 rank-1 matrix
  const expandToMat = easeInOut(frame, t(0.42), t(0.56));

  // Phase 3: The two 3x4 matrices slide horizontally to center 960 and merge into C
  const mergeMats = easeInOut(frame, t(0.64), t(0.79));

  // Phase 4: Merged 3x4 matrix glides smoothly up into Matrix C
  const flyToC = smoothProgress(frame, t(0.83), t(0.95));
  const docked = frame >= t(0.945);

  const aCols: [number, number, number][] = [0, 1].map((c) => [
    A_RECT[0][c],
    A_RECT[1][c],
    A_RECT[2][c],
  ]);

  // Generous 2-pair layout centered around 960
  const pairLayout = [
    { centerX: 690, colX: 540, mulX: 604, rowX: 752 },
    { centerX: 1230, colX: 1080, mulX: 1144, rowX: 1292 },
  ];

  const plusOp =
    plusIn * interpolate(mergeMats, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });

  const mergedAppear = interpolate(mergeMats, [0.58, 1], [0, 1], { extrapolateLeft: 'clamp' });
  const mergedPos = arcPosition(960, WORK_Y, STAGE_RECT.cX, y, flyToC, -70);
  const mergedScale = interpolate(flyToC, [0, 1], [0.86, 1]);
  const mergedPop =
    1 +
    0.05 *
      Math.sin(
        interpolate(frame, [t(0.78), t(0.83)], [0, Math.PI], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      );

  const cValues: (number | string)[][] = docked
    ? C_RECT.map((r) => [...r])
    : [
        ['?', '?', '?', '?'],
        ['?', '?', '?', '?'],
        ['?', '?', '?', '?'],
      ];

  const captionText =
    frame < t(0.42)
      ? '3×2 矩阵拆成 2 列、2×4 矩阵拆成 2 行，左右都是向量一一配对'
      : frame < t(0.64)
      ? '每一对「3×1 列向量 × 1×4 行向量」都直接展开成一个 3×4 矩阵'
      : '将这两个 3×4 外积矩阵对应相加，瞬间合并出最终结果矩阵 C';

  const captionOp =
    smoothProgress(frame, 10, 26) * (1 - smoothProgress(frame, duration - 14, duration));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <MinimalHeader3
        title="非方阵实例 · 列 × 行（3×2 × 2×4 = 3×4）"
        accentColor={COLORS3.idx[2]}
        activeStep={8}
      />

      {/* Matrix A (3x2 split into 2 columns) */}
      <MatrixMNView
        centerX={STAGE_RECT.aX}
        centerY={y}
        values={A_RECT}
        label="A（3×2 · 拆成两列）"
        cellColors={[
          [COLORS3.idx[0], COLORS3.idx[1]],
          [COLORS3.idx[0], COLORS3.idx[1]],
          [COLORS3.idx[0], COLORS3.idx[1]],
        ]}
        colHighlights={{
          0: { color: COLORS3.idxTint[0], opacity: 1 },
          1: { color: COLORS3.idxTint[1], opacity: 1 },
        }}
      />

      <FlyingNumber value="×" x={STAGE_RECT.mulX} y={y} color={COLORS3.inkMuted} fontSize={40} />

      {/* Matrix B (2x4 split into 2 rows) */}
      <MatrixMNView
        centerX={STAGE_RECT.bX}
        centerY={y}
        values={B_RECT}
        label="B（2×4 · 拆成两行）"
        labelTop={-83}
        cellColors={[
          [COLORS3.idx[0], COLORS3.idx[0], COLORS3.idx[0], COLORS3.idx[0]],
          [COLORS3.idx[1], COLORS3.idx[1], COLORS3.idx[1], COLORS3.idx[1]],
        ]}
        rowHighlights={{
          0: { color: COLORS3.idxTint[0], opacity: 1 },
          1: { color: COLORS3.idxTint[1], opacity: 1 },
        }}
      />

      <FlyingNumber value="=" x={STAGE_RECT.eqX} y={y} color={COLORS3.inkMuted} fontSize={40} />

      {/* Matrix C (3x4) */}
      <MatrixMNView
        centerX={STAGE_RECT.cX}
        centerY={y}
        values={cValues}
        label="C（3×4 · 外积之和）"
        cellColors={
          docked
            ? [
                [COLORS3.result, COLORS3.result, COLORS3.result, COLORS3.result],
                [COLORS3.result, COLORS3.result, COLORS3.result, COLORS3.result],
                [COLORS3.result, COLORS3.result, COLORS3.result, COLORS3.result],
              ]
            : undefined
        }
        rowHighlights={
          docked
            ? {
                0: { color: COLORS3.resultTint, opacity: 0.75 },
                1: { color: COLORS3.resultTint, opacity: 0.75 },
                2: { color: COLORS3.resultTint, opacity: 0.75 },
              }
            : undefined
        }
      />

      {/* Phase header hint */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: WORK_Y - 148,
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontSize: 21,
          fontWeight: 600,
          color: COLORS3.inkMuted,
          letterSpacing: '0.04em',
          opacity:
            smoothProgress(frame, t(0.10), t(0.20)) *
            (1 - smoothProgress(frame, t(0.76), t(0.84))),
        }}
      >
        {expandToMat < 0.5 ? '(3×1 列向量) × (1×4 行向量)' : '两个 3×4 外积矩阵直接叠加'}
      </div>

      {/* Phase 1: 2 (Col × Row) vector pairs */}
      {([0, 1] as const).map((k) => {
        const fly = flies[k];
        const layout = pairLayout[k];
        const colSrc = getRectCol(STAGE_RECT.aX, y, 2, k);
        const rowSrc = getRectRow(STAGE_RECT.bX, y, 2, k);

        const colPos = arcPosition(colSrc.x, colSrc.y, layout.colX, WORK_Y, fly, -45);
        const rowPos = arcPosition(rowSrc.x, rowSrc.y, layout.rowX, WORK_Y, fly, -45);

        const colX = interpolate(expandToMat, [0, 0.7], [colPos.x, layout.centerX], {
          extrapolateRight: 'clamp',
        });
        const rowX = interpolate(expandToMat, [0, 0.7], [rowPos.x, layout.centerX], {
          extrapolateRight: 'clamp',
        });
        const pairOp =
          fly * interpolate(expandToMat, [0.15, 0.65], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        const mulOp =
          smoothProgress(fly, 0.55, 0.95) *
          interpolate(expandToMat, [0, 0.4], [1, 0], { extrapolateRight: 'clamp' });

        return (
          <React.Fragment key={`rect-pair-${k}`}>
            <FlyingCol3
              values={aCols[k]}
              x={colX}
              y={colPos.y}
              color={COLORS3.idx[k]}
              bgColor={COLORS3.idxTint[k]}
              bgOpacity={1}
              rowGap={56}
              fontSize={36}
              opacity={pairOp}
            />
            <FlyingNumber
              value="×"
              x={layout.mulX}
              y={WORK_Y}
              color={COLORS3.idx[k]}
              fontSize={32}
              opacity={mulOp}
            />
            <FlyingRowN
              values={B_RECT[k]}
              x={rowX}
              y={rowPos.y}
              color={COLORS3.idx[k]}
              bgColor={COLORS3.idxTint[k]}
              bgOpacity={1}
              colGap={52}
              fontSize={34}
              opacity={pairOp}
            />
          </React.Fragment>
        );
      })}

      {/* Plus between the two pairs / two 3x4 matrices */}
      <FlyingNumber value="+" x={960} y={WORK_Y} color={COLORS3.inkSoft} fontSize={38} opacity={plusOp} />

      {/* Phase 2 & 3: Two expanded 3x4 rank-1 matrices sliding together */}
      {([0, 1] as const).map((k) => {
        const layout = pairLayout[k];
        const matAppear = interpolate(expandToMat, [0.35, 0.95], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const matOp =
          matAppear *
          interpolate(mergeMats, [0.55, 0.92], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
        const matX = interpolate(mergeMats, [0, 1], [layout.centerX, 960]);
        const matScale = interpolate(expandToMat, [0.35, 1], [0.68, 0.86], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

        const matColors = [0, 1, 2].map(() => [
          COLORS3.idx[k],
          COLORS3.idx[k],
          COLORS3.idx[k],
          COLORS3.idx[k],
        ]);

        return (
          <MatrixMNView
            key={`rect-outer-mat-${k}`}
            centerX={matX}
            centerY={WORK_Y}
            values={RECT_OUTER_MATRICES[k]}
            scale={matScale}
            opacity={matOp}
            cellColors={matColors}
            rowHighlights={{
              0: { color: COLORS3.idxTint[k], opacity: 0.75 },
              1: { color: COLORS3.idxTint[k], opacity: 0.75 },
              2: { color: COLORS3.idxTint[k], opacity: 0.75 },
            }}
          />
        );
      })}

      {/* Phase 4: Merged 3x4 result matrix gliding smoothly up into Matrix C */}
      {!docked && mergedAppear > 0.005 && (
        <MatrixMNView
          centerX={mergedPos.x}
          centerY={mergedPos.y}
          values={C_RECT}
          scale={mergedScale * mergedPop}
          opacity={mergedAppear}
          cellColors={[
            [COLORS3.result, COLORS3.result, COLORS3.result, COLORS3.result],
            [COLORS3.result, COLORS3.result, COLORS3.result, COLORS3.result],
            [COLORS3.result, COLORS3.result, COLORS3.result, COLORS3.result],
          ]}
          rowHighlights={{
            0: { color: COLORS3.resultTint, opacity: 0.85 },
            1: { color: COLORS3.resultTint, opacity: 0.85 },
            2: { color: COLORS3.resultTint, opacity: 0.85 },
          }}
        />
      )}

      <MinimalCaption text={captionText} opacity={captionOp} />
    </div>
  );
};
