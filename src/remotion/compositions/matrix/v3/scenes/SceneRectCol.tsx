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
  getRectCell,
  getRectCol,
  STAGE_RECT,
} from '../constants3';
import { FlyingCol3, MinimalHeader3 } from '../Primitives3';
import { MatrixMNView } from '../RectPrimitives';

const WORK_Y = 710;

export const SceneRectCol: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const y = STAGE_RECT.defaultY;
  const t = (frac: number) => Math.round(frac * duration);

  const passes = [
    { col: 0, start: t(0.05), end: t(0.38) },
    { col: 1, start: t(0.40), end: t(0.58) },
    { col: 2, start: t(0.60), end: t(0.77) },
    { col: 3, start: t(0.79), end: t(0.96) },
  ];

  const activePass = passes.find((p) => frame >= p.start && frame <= p.end) ?? null;

  const colDocked = [0, 1, 2, 3].map((c) => frame >= passes[c].end - 4);

  const cValues: (number | string)[][] = [0, 1, 2].map((r) =>
    [0, 1, 2, 3].map((c) => (colDocked[c] ? C_RECT[r][c] : '?'))
  );

  const cColors: (string | undefined)[][] = [0, 1, 2].map(() =>
    [0, 1, 2, 3].map((c) => (colDocked[c] ? COLORS3.result : undefined))
  );

  const aCol0: [number, number, number] = [A_RECT[0][0], A_RECT[1][0], A_RECT[2][0]];
  const aCol1: [number, number, number] = [A_RECT[0][1], A_RECT[1][1], A_RECT[2][1]];

  let activeColEl: React.ReactNode = null;
  const bColHL: Record<number, { color: string; opacity: number }> = {};

  if (activePass) {
    const { col, start, end } = activePass;
    const dur = end - start;
    const lf = frame - start;
    const lt = (f: number) => Math.round(f * dur);

    const flyIn = smoothProgress(lf, 0, lt(0.24));
    const scaleOp = easeInOut(lf, lt(0.32), lt(0.48));
    const mergeOp = easeInOut(lf, lt(0.55), lt(0.73));
    const flyOut = smoothProgress(lf, lt(0.78), lt(0.96));

    const hlOp =
      smoothProgress(lf, 0, lt(0.10)) * (1 - smoothProgress(lf, lt(0.86), lt(0.98)));
    bColHL[col] = { color: COLORS3.neutralTint, opacity: hlOp };

    const w0 = B_RECT[0][col];
    const w1 = B_RECT[1][col];
    const scaled0: [number, number, number] = [w0 * aCol0[0], w0 * aCol0[1], w0 * aCol0[2]];
    const scaled1: [number, number, number] = [w1 * aCol1[0], w1 * aCol1[1], w1 * aCol1[2]];
    const sumCol: [number, number, number] = [C_RECT[0][col], C_RECT[1][col], C_RECT[2][col]];

    const w0Src = getRectCell(STAGE_RECT.bX, y, 2, 4, 0, col);
    const w1Src = getRectCell(STAGE_RECT.bX, y, 2, 4, 1, col);
    const c0Src = getRectCol(STAGE_RECT.aX, y, 2, 0);
    const c1Src = getRectCol(STAGE_RECT.aX, y, 2, 1);

    // Workspace target X positions centered around 960:
    // Term 0: w0=715, ×=762, col0=846
    // + at 960
    // Term 1: w1=1036, ×=1083, col1=1167
    const w0Pos = arcPosition(w0Src.x, w0Src.y, 715, WORK_Y, flyIn, -45);
    const w1Pos = arcPosition(w1Src.x, w1Src.y, 1036, WORK_Y, flyIn, -45);
    const c0Pos = arcPosition(c0Src.x, c0Src.y, 846, WORK_Y, flyIn, -40);
    const c1Pos = arcPosition(c1Src.x, c1Src.y, 1167, WORK_Y, flyIn, -40);

    const c0X = interpolate(mergeOp, [0, 1], [c0Pos.x, 960]);
    const c1X = interpolate(mergeOp, [0, 1], [c1Pos.x, 960]);
    const termOp =
      flyIn *
      interpolate(mergeOp, [0.55, 0.92], [1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
    const mulOp =
      smoothProgress(lf, lt(0.18), lt(0.26)) *
      interpolate(scaleOp, [0, 0.55], [1, 0], { extrapolateRight: 'clamp' });
    const wOp = flyIn * interpolate(scaleOp, [0, 0.6], [1, 0], { extrapolateRight: 'clamp' });
    const plusOp =
      smoothProgress(lf, lt(0.18), lt(0.26)) *
      interpolate(mergeOp, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });

    const showScaled = scaleOp >= 0.5;
    const scalePop = 1 + 0.06 * Math.sin(scaleOp * Math.PI);

    const mergedOp =
      interpolate(mergeOp, [0.55, 0.95], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }) *
      (1 - smoothProgress(lf, lt(0.93), lt(0.98)));
    const cColDst = getRectCol(STAGE_RECT.cX, y, 4, col);
    const mergedPos = arcPosition(960, WORK_Y, cColDst.x, cColDst.y, flyOut, -65);
    const mergedRowGap = interpolate(flyOut, [0, 1], [58, STAGE_RECT.rowGap]);
    const mergedBracketOp = 1 - smoothProgress(flyOut, 0.72, 1);

    activeColEl = (
      <>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: WORK_Y - 142,
            textAlign: 'center',
            fontFamily: FONT_SANS,
            fontSize: 21,
            fontWeight: 600,
            color: COLORS3.inkMuted,
            letterSpacing: '0.04em',
            opacity:
              smoothProgress(lf, lt(0.05), lt(0.16)) *
              (1 - smoothProgress(lf, lt(0.84), lt(0.96))),
          }}
        >
          第 {col + 1} 列：右矩阵第 {col + 1} 列提供 2 个权重，组合左矩阵的 2 列
        </div>

        {/* Term 0 */}
        <FlyingNumber
          value={w0}
          x={interpolate(scaleOp, [0, 1], [w0Pos.x, 846])}
          y={w0Pos.y}
          color={COLORS3.idx[0]}
          fontSize={38}
          opacity={wOp}
        />
        <FlyingNumber value="×" x={762} y={WORK_Y} color={COLORS3.idx[0]} fontSize={32} opacity={mulOp} />
        <FlyingCol3
          values={showScaled ? scaled0 : aCol0}
          x={c0X}
          y={c0Pos.y}
          color={COLORS3.idx[0]}
          bgColor={COLORS3.idxTint[0]}
          bgOpacity={1}
          rowGap={58}
          fontSize={36}
          scale={scalePop}
          opacity={termOp}
        />

        {/* Plus */}
        <FlyingNumber value="+" x={960} y={WORK_Y} color={COLORS3.inkSoft} fontSize={36} opacity={plusOp} />

        {/* Term 1 */}
        <FlyingNumber
          value={w1}
          x={interpolate(scaleOp, [0, 1], [w1Pos.x, 1167])}
          y={w1Pos.y}
          color={COLORS3.idx[1]}
          fontSize={38}
          opacity={wOp}
        />
        <FlyingNumber value="×" x={1083} y={WORK_Y} color={COLORS3.idx[1]} fontSize={32} opacity={mulOp} />
        <FlyingCol3
          values={showScaled ? scaled1 : aCol1}
          x={c1X}
          y={c1Pos.y}
          color={COLORS3.idx[1]}
          bgColor={COLORS3.idxTint[1]}
          bgOpacity={1}
          rowGap={58}
          fontSize={36}
          scale={scalePop}
          opacity={termOp}
        />

        {/* Merged Column gliding to C */}
        <FlyingCol3
          values={sumCol}
          x={mergedPos.x}
          y={mergedPos.y}
          color={COLORS3.result}
          bgColor={COLORS3.resultTint}
          bgOpacity={1 - flyOut * 0.6}
          bracketOpacity={mergedBracketOp}
          rowGap={mergedRowGap}
          fontSize={36}
          opacity={mergedOp}
        />
      </>
    );
  }

  const captionText =
    frame < t(0.40)
      ? '左矩阵 A 有 2 列，右矩阵 B 的每一列恰好提供 2 个权重，拼出结果的一整列'
      : '4 列权重依次组合左矩阵的 2 列，刚好得到 3×4 矩阵的全部四列';

  const captionOp =
    smoothProgress(frame, 10, 26) * (1 - smoothProgress(frame, duration - 14, duration));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <MinimalHeader3
        title="非方阵实例 · 按列组合（3×2 × 2×4 = 3×4）"
        accentColor={COLORS3.idx[1]}
        activeStep={6}
      />

      {/* Matrix A (3x2) */}
      <MatrixMNView
        centerX={STAGE_RECT.aX}
        centerY={y}
        values={A_RECT}
        label="A（3×2 · 2个列向量）"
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

      {/* Matrix B (2x4) */}
      <MatrixMNView
        centerX={STAGE_RECT.bX}
        centerY={y}
        values={B_RECT}
        label="B（2×4 · 列权重）"
        labelTop={-83}
        cellColors={[
          [COLORS3.idx[0], COLORS3.idx[0], COLORS3.idx[0], COLORS3.idx[0]],
          [COLORS3.idx[1], COLORS3.idx[1], COLORS3.idx[1], COLORS3.idx[1]],
        ]}
        colHighlights={bColHL}
      />

      <FlyingNumber value="=" x={STAGE_RECT.eqX} y={y} color={COLORS3.inkMuted} fontSize={40} />

      {/* Matrix C (3x4) */}
      <MatrixMNView
        centerX={STAGE_RECT.cX}
        centerY={y}
        values={cValues}
        label="C（3×4）"
        cellColors={cColors}
        colHighlights={{
          0: { color: COLORS3.resultTint, opacity: colDocked[0] ? 0.85 : 0 },
          1: { color: COLORS3.resultTint, opacity: colDocked[1] ? 0.85 : 0 },
          2: { color: COLORS3.resultTint, opacity: colDocked[2] ? 0.85 : 0 },
          3: { color: COLORS3.resultTint, opacity: colDocked[3] ? 0.85 : 0 },
        }}
      />

      {activeColEl}

      <MinimalCaption text={captionText} opacity={captionOp} />
    </div>
  );
};
