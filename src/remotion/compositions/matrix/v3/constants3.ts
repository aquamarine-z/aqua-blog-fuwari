export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const SCENES_3 = {
  intro: { from: 0, duration: 340 },         // 0.000s   (audio 10.70s)
  elementwise: { from: 340, duration: 370 }, // 11.333s  (audio 11.65s)
  row1: { from: 710, duration: 510 },        // 23.667s  (audio 16.16s)
  rows23: { from: 1220, duration: 530 },     // 40.667s  (audio 17.01s)
  rectRow: { from: 1750, duration: 670 },    // 58.333s  (audio 21.45s)
  cols: { from: 2420, duration: 810 },       // 80.667s  (audio 25.85s)
  rectCol: { from: 3230, duration: 580 },    // 107.667s (audio 18.29s)
  outer: { from: 3810, duration: 760 },      // 127.000s (audio 24.12s)
  rectOuter: { from: 4570, duration: 610 },  // 152.333s (audio 19.32s)
  summary: { from: 5180, duration: 580 },    // 172.667s (audio 18.35s)
} as const;

export const TOTAL_FRAMES_3 =
  SCENES_3.intro.duration +
  SCENES_3.elementwise.duration +
  SCENES_3.row1.duration +
  SCENES_3.rows23.duration +
  SCENES_3.rectRow.duration +
  SCENES_3.cols.duration +
  SCENES_3.rectCol.duration +
  SCENES_3.outer.duration +
  SCENES_3.rectOuter.duration +
  SCENES_3.summary.duration;

// 3x3 Square Matrices
export const A3: [number, number, number][] = [
  [2, 1, 3],
  [1, 2, 0],
  [0, 1, 2],
];

export const B3: [number, number, number][] = [
  [1, 3, 2],
  [2, 0, 1],
  [1, 1, 2],
];

export const C3: [number, number, number][] = [
  [7, 9, 11],
  [5, 3, 4],
  [4, 2, 5],
];

// Rank-1 outer product matrices for 3x3: M_k = col_k(A3) * row_k(B3)
export const OUTER_MATRICES: [number, number, number][][] = [
  [
    [2, 6, 4],
    [1, 3, 2],
    [0, 0, 0],
  ],
  [
    [2, 0, 1],
    [4, 0, 2],
    [2, 0, 1],
  ],
  [
    [3, 3, 6],
    [0, 0, 0],
    [2, 2, 4],
  ],
];

// Non-square Matrices: (3x2) * (2x4) = (3x4)
export const A_RECT: number[][] = [
  [2, 1],
  [1, 3],
  [0, 2],
];

export const B_RECT: number[][] = [
  [1, 2, 0, 3],
  [2, 1, 3, 1],
];

export const C_RECT: number[][] = [
  [4, 5, 3, 7],
  [7, 5, 9, 6],
  [4, 2, 6, 2],
];

// Rank-1 outer product matrices for (3x2)*(2x4): M_k = col_k(A_RECT) * row_k(B_RECT)
export const RECT_OUTER_MATRICES: number[][][] = [
  [
    [2, 4, 0, 6],
    [1, 2, 0, 3],
    [0, 0, 0, 0],
  ],
  [
    [2, 1, 3, 1],
    [6, 3, 9, 3],
    [4, 2, 6, 2],
  ],
];

export const COLORS3 = {
  bg: '#F8FAFC',
  ink: '#0F172A',
  inkSoft: '#475569',
  inkMuted: '#94A3B8',
  bracket: '#334155',
  idx: ['#2563EB', '#E11D48', '#D97706'] as const,
  idxTint: [
    'rgba(37, 99, 235, 0.10)',
    'rgba(225, 29, 72, 0.10)',
    'rgba(217, 119, 6, 0.11)',
  ] as const,
  result: '#0F766E',
  resultTint: 'rgba(15, 118, 110, 0.10)',
  neutralTint: 'rgba(15, 23, 42, 0.055)',
};

export const FONT_SANS = "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";

export const STAGE3 = {
  aX: 520,
  mulX: 740,
  bX: 960,
  eqX: 1180,
  cX: 1400,
  defaultY: 300,
  colGap: 76,
  rowGap: 74,
  width: 266,
  height: 248,
};

// Centered stage coordinates for (3x2) * (2x4) = (3x4)
export const STAGE_RECT = {
  aX: 528,
  mulX: 676,
  bX: 892,
  eqX: 1108,
  cX: 1324,
  defaultY: 295,
  colGap: 68,
  rowGap: 70,
};

export const getCell3 = (
  matrixCenterX: number,
  matrixCenterY: number,
  row: 0 | 1 | 2,
  col: 0 | 1 | 2
): { x: number; y: number } => ({
  x: matrixCenterX + (col - 1) * STAGE3.colGap,
  y: matrixCenterY + (row - 1) * STAGE3.rowGap,
});

export const getRow3 = (
  matrixCenterX: number,
  matrixCenterY: number,
  row: 0 | 1 | 2
): { x: number; y: number } => ({
  x: matrixCenterX,
  y: matrixCenterY + (row - 1) * STAGE3.rowGap,
});

export const getCol3 = (
  matrixCenterX: number,
  matrixCenterY: number,
  col: 0 | 1 | 2
): { x: number; y: number } => ({
  x: matrixCenterX + (col - 1) * STAGE3.colGap,
  y: matrixCenterY,
});

export const getRectCell = (
  matrixCenterX: number,
  matrixCenterY: number,
  rows: number,
  cols: number,
  row: number,
  col: number
): { x: number; y: number } => ({
  x: matrixCenterX + (col - (cols - 1) / 2) * STAGE_RECT.colGap,
  y: matrixCenterY + (row - (rows - 1) / 2) * STAGE_RECT.rowGap,
});

export const getRectRow = (
  matrixCenterX: number,
  matrixCenterY: number,
  rows: number,
  row: number
): { x: number; y: number } => ({
  x: matrixCenterX,
  y: matrixCenterY + (row - (rows - 1) / 2) * STAGE_RECT.rowGap,
});

export const getRectCol = (
  matrixCenterX: number,
  matrixCenterY: number,
  cols: number,
  col: number
): { x: number; y: number } => ({
  x: matrixCenterX + (col - (cols - 1) / 2) * STAGE_RECT.colGap,
  y: matrixCenterY,
});
