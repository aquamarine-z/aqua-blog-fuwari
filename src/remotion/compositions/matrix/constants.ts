export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

// Scene timeline (frames at 30fps)
export const SCENES = {
  intro: { from: 0, duration: 270 },          // 9.0s (audio 8.15s)
  elementwise: { from: 270, duration: 390 },  // 13.0s (audio 12.10s)
  row1: { from: 660, duration: 530 },         // 17.67s (audio 16.61s)
  row2: { from: 1190, duration: 370 },        // 12.33s (audio 11.36s)
  summary: { from: 1560, duration: 400 },     // 13.33s (audio 12.20s)
} as const;

export const TOTAL_FRAMES =
  SCENES.intro.duration +
  SCENES.elementwise.duration +
  SCENES.row1.duration +
  SCENES.row2.duration +
  SCENES.summary.duration;

// Matrices
export const MATRIX_A: [number, number][] = [
  [2, 3],
  [4, 1],
];

export const MATRIX_B: [number, number][] = [
  [1, 4],
  [2, 3],
];

export const MATRIX_C: [number, number][] = [
  [8, 17],
  [6, 19],
];

// Minimalist Color Palette (Zero clutter, zero heavy cards)
export const COLORS = {
  bg: '#F8FAFC',
  ink: '#0F172A',
  inkSoft: '#475569',
  inkMuted: '#94A3B8',
  bracket: '#334155',
  row1: '#2563EB',         // Cobalt Blue
  row1Tint: 'rgba(37, 99, 235, 0.10)',
  row2: '#E11D48',         // Coral Rose
  row2Tint: 'rgba(225, 29, 72, 0.10)',
  result: '#0F766E',       // Deep Teal
  resultTint: 'rgba(15, 118, 110, 0.10)',
  neutralTint: 'rgba(15, 23, 42, 0.05)',
};

export const FONT_SANS = "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
export const FONT_MONO = "'Noto Sans CJK SC', sans-serif";

// Unified Matrix Stage Coordinates
export const MATRIX_STAGE = {
  aX: 560,
  mulX: 760,
  bX: 960,
  eqX: 1160,
  cX: 1360,
  defaultY: 315,
  colGap: 96,
  rowGap: 92,
  width: 216,
  height: 204,
};

export const getCellPos = (
  matrixCenterX: number,
  matrixCenterY: number,
  row: 0 | 1,
  col: 0 | 1
): { x: number; y: number } => ({
  x: matrixCenterX + (col === 0 ? -MATRIX_STAGE.colGap / 2 : MATRIX_STAGE.colGap / 2),
  y: matrixCenterY + (row === 0 ? -MATRIX_STAGE.rowGap / 2 : MATRIX_STAGE.rowGap / 2),
});

export const getRowPos = (
  matrixCenterX: number,
  matrixCenterY: number,
  row: 0 | 1
): { x: number; y: number } => ({
  x: matrixCenterX,
  y: matrixCenterY + (row === 0 ? -MATRIX_STAGE.rowGap / 2 : MATRIX_STAGE.rowGap / 2),
});
