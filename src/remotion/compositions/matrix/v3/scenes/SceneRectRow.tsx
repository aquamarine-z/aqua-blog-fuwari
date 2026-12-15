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
  getRectRow,
  STAGE_RECT,
} from '../constants3';
import { MinimalHeader3 } from '../Primitives3';
import { FlyingRowN, MatrixMNView } from '../RectPrimitives';

const WORK_Y = 700;

export const SceneRectRow: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const y = STAGE_RECT.defaultY;
  const t = (frac: number) => Math.round(frac * duration);

  const passes = [
    { row: 0, start: t(0.06), end: t(0.47) },
    { row: 1, start: t(0.49), end: t(0.72) },
    { row: 2, start: t(0.74), end: t(0.96) },
  ];

  // Determine which row is currently active
  const activePass =
    passes.find((p) => frame >= p.start && frame <= p.end) ??
    (frame < passes[0].start ? null : null);

  // Completed rows in C
  const rowDocked = [
    frame >= passes[0].end - 4,
    frame >= passes[1].end - 4,
    frame >= passes[2].end - 4,
  ];

  const cValues: (number | string)[][] = [0, 1, 2].map((r) =>
    rowDocked[r] ? [...C_RECT[r]] : ['?', '?', '?', '?']
  );

  const cColors: (string | undefined)[][] = [0, 1, 2].map((r) =>
    rowDocked[r]
      ? [COLORS3.result, COLORS3.result, COLORS3.result, COLORS3.result]
      : [undefined, undefined, undefined, undefined]
  );

  // Compute active pass animation state
  let activeRowEl: React.ReactNode = null;
  const aRowHL: Record<number, { color: string; opacity: number }> = {};

  if (activePass) {
    const { row, start, end } = activePass;
    const dur = end - start;
    const lf = frame - start;
    const lt = (f: number) => Math.round(f * dur);

    const flyIn = smoothProgress(lf, 0, lt(0.24));
    const scaleOp = easeInOut(lf, lt(0.32), lt(0.48));
    const mergeOp = easeInOut(lf, lt(0.55), lt(0.73));
    const flyOut = smoothProgress(lf, lt(0.78), lt(0.96));

    const hlOp =
      smoothProgress(lf, 0, lt(0.10)) * (1 - smoothProgress(lf, lt(0.86), lt(0.98)));
    aRowHL[row] = { color: COLORS3.neutralTint, opacity: hlOp };

    const w0 = A_RECT[row][0];
    const w1 = A_RECT[row][1];
    const r0 = B_RECT[0];
    const r1 = B_RECT[1];
    const scaled0 = r0.map((v) => w0 * v);
    const scaled1 = r1.map((v) => w1 * v);
    const sumRow = C_RECT[row];

    // Starting positions from A and B
    const w0Src = getRectCell(STAGE_RECT.aX, y, 3, 2, row, 0);
    const w1Src = getRectCell(STAGE_RECT.aX, y, 3, 2, row, 1);
    const r0Src = getRectRow(STAGE_RECT.bX, y, 2, 0);
    const r1Src = getRectRow(STAGE_RECT.bX, y, 2, 1);

    // Workspace target X positions (centered at 960)
    // Term 0: w0=560, ×=608, row0=765
    // + at 960
    // Term 1: w1=1025, ×=1073, row1=1230
    const w0Pos = arcPosition(w0Src.x, w0Src.y, 560, WORK_Y, flyIn, -45);
    const w1Pos = arcPosition(w1Src.x, w1Src.y, 1025, WORK_Y, flyIn, -45);
    const r0Pos = arcPosition(r0Src.x, r0Src.y, 765, WORK_Y, flyIn, -40);
    const r1Pos = arcPosition(r1Src.x, r1Src.y, 1230, WORK_Y, flyIn, -40);

    // Merge slide towards center 960
    const r0X = interpolate(mergeOp, [0, 1], [r0Pos.x, 960]);
    const r1X = interpolate(mergeOp, [0, 1], [r1Pos.x, 960]);
    const termOp = flyIn * interpolate(mergeOp, [0.55, 0.92], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const mulOp = smoothProgress(lf, lt(0.18), lt(0.26)) * interpolate(scaleOp, [0, 0.55], [1, 0], { extrapolateRight: 'clamp' });
    const wOp = flyIn * interpolate(scaleOp, [0, 0.6], [1, 0], { extrapolateRight: 'clamp' });
    const plusOp = smoothProgress(lf, lt(0.18), lt(0.26)) * interpolate(mergeOp, [0, 0.45], [1, 0], { extrapolateRight: 'clamp' });

    const showScaled = scaleOp >= 0.5;
    const scalePop = 1 + 0.06 * Math.sin(scaleOp * Math.PI);

    // Merged result row gliding up into C
    const mergedOp =
      interpolate(mergeOp, [0.55, 0.95], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) *
      (1 - smoothProgress(lf, lt(0.93), lt(0.98)));
    const cRowDst = getRectRow(STAGE_RECT.cX, y, 3, row);
    const mergedPos = arcPosition(960, WORK_Y, cRowDst.x, cRowDst.y, flyOut, -65);
    const mergedColGap = interpolate(flyOut, [0, 1], [54, STAGE_RECT.colGap]);
    const mergedBracketOp = 1 - smoothProgress(flyOut, 0.72, 1);

    activeRowEl = (
      <>
        {/* Subtle section tag */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: WORK_Y - 82,
            textAlign: 'center',
            fontFamily: FONT_SANS,
            fontSize: 21,
            fontWeight: 600,
            color: COLORS3.inkMuted,
            letterSpacing: '0.04em',
            opacity: smoothProgress(lf, lt(0.05), lt(0.16)) * (1 - smoothProgress(lf, lt(0.84), lt(0.96))),
          }}
        >
          第 {row + 1} 行：左矩阵第 {row + 1} 行提供 2 个权重，组合右矩阵的 2 行
        </div>

        {/* Term 0 */}
        <FlyingNumber
          value={w0}
          x={interpolate(scaleOp, [0, 1], [w0Pos.x, 765])}
          y={w0Pos.y}
          color={COLORS3.idx[0]}
          fontSize={38}
          opacity={wOp}
        />
        <FlyingNumber value="×" x={608} y={WORK_Y} color={COLORS3.idx[0]} fontSize={32} opacity={mulOp} />
        <FlyingRowN
          values={showScaled ? scaled0 : r0}
          x={r0X}
          y={r0Pos.y}
          color={COLORS3.idx[0]}
          bgColor={COLORS3.idxTint[0]}
          bgOpacity={1}
          scale={scalePop}
          opacity={termOp}
        />

        {/* Plus */}
        <FlyingNumber value="+" x={960} y={WORK_Y} color={COLORS3.inkSoft} fontSize={36} opacity={plusOp} />

        {/* Term 1 */}
        <FlyingNumber
          value={w1}
          x={interpolate(scaleOp, [0, 1], [w1Pos.x, 1230])}
          y={w1Pos.y}
          color={COLORS3.idx[1]}
          fontSize={38}
          opacity={wOp}
        />
        <FlyingNumber value="×" x={1073} y={WORK_Y} color={COLORS3.idx[1]} fontSize={32} opacity={mulOp} />
        <FlyingRowN
          values={showScaled ? scaled1 : r1}
          x={r1X}
          y={r1Pos.y}
          color={COLORS3.idx[1]}
          bgColor={COLORS3.idxTint[1]}
          bgOpacity={1}
          scale={scalePop}
          opacity={termOp}
        />

        {/* Merged Row gliding to C */}
        <FlyingRowN
          values={sumRow}
          x={mergedPos.x}
          y={mergedPos.y}
          color={COLORS3.result}
          bgColor={COLORS3.resultTint}
          bgOpacity={1 - flyOut * 0.6}
          bracketOpacity={mergedBracketOp}
          colGap={mergedColGap}
          opacity={mergedOp}
        />
      </>
    );
  }

  const captionText =
    frame < t(0.47)
      ? '右矩阵 B 有 2 行，左矩阵 A 的每一行恰好提供 2 个权重，拼出结果的一整行'
      : '3 个行权重组合出 3 行、每行 4 个数，结果自然是一个 3×4 矩阵';

  const captionOp =
    smoothProgress(frame, 10, 26) * (1 - smoothProgress(frame, duration - 14, duration));

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <MinimalHeader3
        title="非方阵实例 · 按行组合（3×2 × 2×4 = 3×4）"
        accentColor={COLORS3.idx[0]}
        activeStep={4}
      />

      {/* Matrix A (3x2) */}
      <MatrixMNView
        centerX={STAGE_RECT.aX}
        centerY={y}
        values={A_RECT}
        label="A（3×2 · 行权重）"
        cellColors={[
          [COLORS3.idx[0], COLORS3.idx[1]],
          [COLORS3.idx[0], COLORS3.idx[1]],
          [COLORS3.idx[0], COLORS3.idx[1]],
        ]}
        rowHighlights={aRowHL}
      />

      <FlyingNumber value="×" x={STAGE_RECT.mulX} y={y} color={COLORS3.inkMuted} fontSize={40} />

      {/* Matrix B (2x4) — aligned label baseline with 3-row matrices */}
      <MatrixMNView
        centerX={STAGE_RECT.bX}
        centerY={y}
        values={B_RECT}
        label="B（2×4 · 2个行向量）"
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
        label="C（3×4）"
        cellColors={cColors}
        rowHighlights={{
          0: { color: COLORS3.resultTint, opacity: rowDocked[0] ? 0.85 : 0 },
          1: { color: COLORS3.resultTint, opacity: rowDocked[1] ? 0.85 : 0 },
          2: { color: COLORS3.resultTint, opacity: rowDocked[2] ? 0.85 : 0 },
        }}
      />

      {activeRowEl}

      <MinimalCaption text={captionText} opacity={captionOp} />
    </div>
  );
};
