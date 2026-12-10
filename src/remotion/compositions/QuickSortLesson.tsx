import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const THEME = {
  bg: '#FFFFFF',
  cardBg: '#F8FAFC',
  surfaceSubtle: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',

  // Aqua Blog 408 学术浅色语义色板（与参考动画严格一致）
  brand: {
    main: '#6366F1', // 蓝紫（主色 / pivot 枢轴）
    light: '#EEF2FF',
    border: '#A5B4FC',
    dark: '#4338CA',
  },
  amber: {
    main: '#D97706', // 琥珀橙（low 左指针）
    light: '#FFFBEB',
    border: '#FCD34D',
    dark: '#B45309',
  },
  sky: {
    main: '#0284C7', // 天蓝（high 右指针）
    light: '#F0F9FF',
    border: '#7DD3FC',
    dark: '#0369A1',
  },
  emerald: {
    main: '#059669', // 翠绿（枢轴归位 / 已排序）
    light: '#ECFDF5',
    border: '#6EE7B7',
    dark: '#047857',
  },
  rose: {
    main: '#E11D48', // 玫红（填坑搬运 / 408 考点）
    light: '#FFF1F2',
    border: '#FDA4AF',
    dark: '#BE123C',
  },
  neutral: {
    main: '#64748B',
    light: '#F8FAFC',
    border: '#CBD5E1',
    dark: '#334155',
  },

  fontSans:
    "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  fontMono:
    "'Noto Sans Mono CJK SC', 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, monospace",
} as const;

type SemanticColor = {
  main: string;
  light: string;
  border: string;
  dark: string;
};

const FPS = 30;
const WIDTH = 1280;
const HEIGHT = 720;
const TOTAL_FRAMES = 1800; // 60.0s @ 30fps

const INITIAL_ARRAY = [49, 38, 65, 97, 76, 13, 27] as const;

const PARTITION_CODE: { line: number; text: string }[] = [
  { line: 1, text: 'int Partition(int A[], int low, int high) {' },
  { line: 2, text: '  int pivot = A[low];          // 枢轴暂存，low成坑' },
  { line: 3, text: '  while (low < high) {' },
  { line: 4, text: '    while (low < high && A[high] >= pivot)' },
  { line: 5, text: '      --high;                  // 右指针左移找小' },
  { line: 6, text: '    A[low] = A[high];          // 小元素填入左坑' },
  { line: 7, text: '    while (low < high && A[low] <= pivot)' },
  { line: 8, text: '      ++low;                   // 左指针右移找大' },
  { line: 9, text: '    A[high] = A[low];          // 大元素填入右坑' },
  { line: 10, text: '  }' },
  { line: 11, text: '  A[low] = pivot;              // 枢轴最终归位' },
  { line: 12, text: '  return low;' },
  { line: 13, text: '}' },
];

type TreeNodeId = 'root' | 'L' | 'R' | 'LL' | 'LR' | 'RL' | 'RR';

interface QsStep {
  id: string;
  startFrame: number;
  endFrame: number;
  chapterIdx: number;
  stageBadge: string;
  headline: string;
  statusText: string;
  explanation: string;
  formulaText: string;
  color: SemanticColor;
  // Code highlight
  activeLines: number[];
  codeInlineNote: string;
  // Array visual state
  array: (number | null)[]; // null represents the current pit (坑位)
  subRange: [number, number] | null;
  pivot: number | null;
  low: number | null;
  high: number | null;
  pitIdx: number | null;
  fixedIndices: number[];
  // Optional animated transfer arc
  transfer?: { fromIdx: number; toIdx: number; value: number; kind: 'fill' | 'pivot' };
  compareBadge?: { idx: number; text: string; pass: boolean; ptr: 'low' | 'high' };
  // Counters
  comparisons: number;
  moves: number;
  // Recursion tree state
  activeTreeNode: TreeNodeId | null;
  doneTreeNodes: TreeNodeId[];
}

interface ChapterDef {
  id: string;
  indexLabel: string;
  title: string;
  startFrame: number;
  endFrame: number;
}

const CHAPTERS: ChapterDef[] = [
  { id: 'overview', indexLabel: '01 思路与代码', title: '01 算法思想与挖坑法代码', startFrame: 0, endFrame: 119 },
  { id: 'pass1', indexLabel: '02 第一趟 Partition', title: '02 第一趟划分 [0..6]（逐位比较）', startFrame: 120, endFrame: 929 },
  { id: 'subpass', indexLabel: '03 左右子区间递归', title: '03 左右子区间逐位划分', startFrame: 930, endFrame: 1619 },
  { id: 'summary', indexLabel: '04 递归树与考点', title: '04 递归树与 408 考点总结', startFrame: 1620, endFrame: 1799 },
];

const QS_STEPS: QsStep[] = [
  // ================= Chapter 1: Overview (0..119) =================
  {
    id: 'overview',
    startFrame: 0,
    endFrame: 119,
    chapterIdx: 0,
    stageBadge: '408 快速排序核心思想',
    headline: '选枢轴 pivot 挖坑，双指针逐位比较移动并交替填坑',
    statusText: '● 先看代码 · 建立直觉',
    explanation:
      '对 [49, 38, 65, 97, 76, 13, 27] 执行王道 408 挖坑法：high 逐位左移找 < pivot 填左坑，low 逐位右移找 > pivot 填右坑，相遇即归位。',
    formulaText: '划分不变式：A[low..pos-1] < pivot <= A[pos+1..high]   |   分治递归：QuickSort(low, pos-1) & QuickSort(pos+1, high)',
    color: THEME.brand,
    activeLines: [1, 2],
    codeInlineNote: '初始调用 Partition(A, 0, 6)',
    array: [49, 38, 65, 97, 76, 13, 27],
    subRange: [0, 6],
    pivot: null,
    low: 0,
    high: 6,
    pitIdx: null,
    fixedIndices: [],
    comparisons: 0,
    moves: 0,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },

  // ================= Chapter 2: Pass 1 Partition(0, 6) (120..929) =================
  {
    id: 'p1-init',
    startFrame: 120,
    endFrame: 174,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 枢轴挖坑',
    headline: '暂存 pivot = A[0] = 49，下标 0 成为初始空坑',
    statusText: '● 挖出首个坑位',
    explanation: '将区间首元素 A[0]=49 提取到临时变量 pivot，原位置 A[0] 腾空等待右侧更小元素填入。',
    formulaText: '区间 [0..6]  |  pivot = 49  |  low = 0 (坑)  |  high = 6',
    color: THEME.brand,
    activeLines: [2],
    codeInlineNote: 'pivot = 49, 坑位 = 0',
    array: [null, 38, 65, 97, 76, 13, 27],
    subRange: [0, 6],
    pivot: 49,
    low: 0,
    high: 6,
    pitIdx: 0,
    fixedIndices: [],
    comparisons: 0,
    moves: 1,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-h6-stop',
    startFrame: 175,
    endFrame: 219,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 右指针检查 [6]',
    headline: 'high=6：比较 A[6]=27 >= 49？不成立！停止左移',
    statusText: '● high=6 命中 27 < 49',
    explanation: '检查 A[6]=27 是否 >= 49：条件为假，内层 while 立刻停止，准备将 27 搬入左坑 A[0]。',
    formulaText: 'A[6] = 27 < 49  →  跳出 while(--high)  |  low = 0, high = 6',
    color: THEME.sky,
    activeLines: [4],
    codeInlineNote: 'A[6]=27 < 49，停止',
    array: [null, 38, 65, 97, 76, 13, 27],
    subRange: [0, 6],
    pivot: 49,
    low: 0,
    high: 6,
    pitIdx: 0,
    fixedIndices: [],
    compareBadge: { idx: 6, text: '27 < 49 停!', pass: false, ptr: 'high' },
    comparisons: 1,
    moves: 1,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-fill-l1',
    startFrame: 220,
    endFrame: 274,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 填左坑',
    headline: '执行 A[0] = A[6]：27 飞入左坑 A[0]，下标 6 变为新坑位',
    statusText: '● 搬运 27 → A[0]',
    explanation: '把比枢轴小的 27 填入左坑 A[0]，原位置 A[6] 腾出成为新的右坑。',
    formulaText: 'A[0] ← A[6] (=27)  |  新坑位 = 6  |  low = 0, high = 6',
    color: THEME.rose,
    activeLines: [6],
    codeInlineNote: 'A[0] = 27，坑移至 6',
    array: [27, 38, 65, 97, 76, 13, null],
    subRange: [0, 6],
    pivot: 49,
    low: 0,
    high: 6,
    pitIdx: 6,
    fixedIndices: [],
    transfer: { fromIdx: 6, toIdx: 0, value: 27, kind: 'fill' },
    comparisons: 1,
    moves: 2,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  // low steps 1-by-1: 0 -> 1 -> 2
  {
    id: 'p1-l0-pass',
    startFrame: 275,
    endFrame: 314,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 左指针检查 [0]',
    headline: 'low=0：比较 A[0]=27 <= 49 成立，准备执行 ++low',
    statusText: '● low=0 跳过 27',
    explanation: '进入左指针 while：A[0]=27 小于等于枢轴 49，满足继续右移条件，执行 ++low 移向下一位。',
    formulaText: 'A[0] = 27 <= 49 (True)  →  执行 ++low  |  low: 0 → 1',
    color: THEME.amber,
    activeLines: [7, 8],
    codeInlineNote: 'A[0]=27≤49，++low',
    array: [27, 38, 65, 97, 76, 13, null],
    subRange: [0, 6],
    pivot: 49,
    low: 0,
    high: 6,
    pitIdx: 6,
    fixedIndices: [],
    compareBadge: { idx: 0, text: '27 ≤ 49 → ++low', pass: true, ptr: 'low' },
    comparisons: 2,
    moves: 2,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-l1-pass',
    startFrame: 315,
    endFrame: 359,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 左指针移至 [1]',
    headline: 'low 移至 1：比较 A[1]=38 <= 49 成立，继续 ++low',
    statusText: '● low: 0 → 1（跳过 38）',
    explanation: 'low 向前移动 1 位到下标 1，检查 A[1]=38 仍小于等于 49，再次执行 ++low 移向下标 2。',
    formulaText: 'A[1] = 38 <= 49 (True)  →  执行 ++low  |  low: 1 → 2',
    color: THEME.amber,
    activeLines: [7, 8],
    codeInlineNote: 'A[1]=38≤49，++low',
    array: [27, 38, 65, 97, 76, 13, null],
    subRange: [0, 6],
    pivot: 49,
    low: 1,
    high: 6,
    pitIdx: 6,
    fixedIndices: [],
    compareBadge: { idx: 1, text: '38 ≤ 49 → ++low', pass: true, ptr: 'low' },
    comparisons: 3,
    moves: 2,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-l2-stop',
    startFrame: 360,
    endFrame: 404,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 左指针移至 [2]',
    headline: 'low 移至 2：比较 A[2]=65 <= 49 不成立！停在下标 2',
    statusText: '● low: 1 → 2（命中 65）',
    explanation: 'low 向前移动 1 位到下标 2，发现 A[2]=65 大于枢轴 49，跳出循环，准备填入右坑 A[6]。',
    formulaText: 'A[2] = 65 > 49 (False)  →  停止 ++low  |  low = 2, high = 6',
    color: THEME.amber,
    activeLines: [7],
    codeInlineNote: 'A[2]=65 > 49，停止',
    array: [27, 38, 65, 97, 76, 13, null],
    subRange: [0, 6],
    pivot: 49,
    low: 2,
    high: 6,
    pitIdx: 6,
    fixedIndices: [],
    compareBadge: { idx: 2, text: '65 > 49 停!', pass: false, ptr: 'low' },
    comparisons: 4,
    moves: 2,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-fill-r1',
    startFrame: 405,
    endFrame: 459,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 填右坑',
    headline: '执行 A[6] = A[2]：65 飞入右坑 A[6]，下标 2 变为新坑位',
    statusText: '● 搬运 65 → A[6]',
    explanation: '将大于枢轴的 65 搬到右侧坑位 A[6]，下标 2 成为新的左坑，第一轮交替完成。',
    formulaText: 'A[6] ← A[2] (=65)  |  新坑位 = 2  |  low = 2, high = 6',
    color: THEME.rose,
    activeLines: [9],
    codeInlineNote: 'A[6] = 65，坑移至 2',
    array: [27, 38, null, 97, 76, 13, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 2,
    high: 6,
    pitIdx: 2,
    fixedIndices: [],
    transfer: { fromIdx: 2, toIdx: 6, value: 65, kind: 'fill' },
    comparisons: 4,
    moves: 3,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  // high steps 1-by-1: 6 -> 5
  {
    id: 'p1-h6-pass',
    startFrame: 460,
    endFrame: 499,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 右指针检查 [6]',
    headline: 'high=6：比较 A[6]=65 >= 49 成立，执行 --high',
    statusText: '● high=6 跳过 65',
    explanation: '进入第二轮 while：检查 A[6]=65 大于等于 49，条件成立，high 准备左移 1 位。',
    formulaText: 'A[6] = 65 >= 49 (True)  →  执行 --high  |  high: 6 → 5',
    color: THEME.sky,
    activeLines: [4, 5],
    codeInlineNote: 'A[6]=65≥49，--high',
    array: [27, 38, null, 97, 76, 13, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 2,
    high: 6,
    pitIdx: 2,
    fixedIndices: [],
    compareBadge: { idx: 6, text: '65 ≥ 49 → --high', pass: true, ptr: 'high' },
    comparisons: 5,
    moves: 3,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-h5-stop',
    startFrame: 500,
    endFrame: 544,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 右指针移至 [5]',
    headline: 'high 移至 5：比较 A[5]=13 >= 49 不成立！停在下标 5',
    statusText: '● high: 6 → 5（命中 13）',
    explanation: 'high 左移 1 位到下标 5，发现 A[5]=13 小于 49，立即跳出循环，准备填入左坑 A[2]。',
    formulaText: 'A[5] = 13 < 49 (False)  →  停止 --high  |  low = 2, high = 5',
    color: THEME.sky,
    activeLines: [4],
    codeInlineNote: 'A[5]=13 < 49，停止',
    array: [27, 38, null, 97, 76, 13, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 2,
    high: 5,
    pitIdx: 2,
    fixedIndices: [],
    compareBadge: { idx: 5, text: '13 < 49 停!', pass: false, ptr: 'high' },
    comparisons: 6,
    moves: 3,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-fill-l2',
    startFrame: 545,
    endFrame: 599,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 填左坑',
    headline: '执行 A[2] = A[5]：13 飞入左坑 A[2]，下标 5 变为新坑位',
    statusText: '● 搬运 13 → A[2]',
    explanation: '将 13 填入左坑 A[2]，左侧 [27, 38, 13] 均已小于 49，坑位再次转到右侧 A[5]。',
    formulaText: 'A[2] ← A[5] (=13)  |  新坑位 = 5  |  low = 2, high = 5',
    color: THEME.rose,
    activeLines: [6],
    codeInlineNote: 'A[2] = 13，坑移至 5',
    array: [27, 38, 13, 97, 76, null, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 2,
    high: 5,
    pitIdx: 5,
    fixedIndices: [],
    transfer: { fromIdx: 5, toIdx: 2, value: 13, kind: 'fill' },
    comparisons: 6,
    moves: 4,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  // low steps 1-by-1: 2 -> 3
  {
    id: 'p1-l2-pass',
    startFrame: 600,
    endFrame: 639,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 左指针检查 [2]',
    headline: 'low=2：比较 A[2]=13 <= 49 成立，执行 ++low',
    statusText: '● low=2 跳过 13',
    explanation: '检查刚填入的 A[2]=13 小于等于 49，条件成立，low 准备向右移动 1 位到下标 3。',
    formulaText: 'A[2] = 13 <= 49 (True)  →  执行 ++low  |  low: 2 → 3',
    color: THEME.amber,
    activeLines: [7, 8],
    codeInlineNote: 'A[2]=13≤49，++low',
    array: [27, 38, 13, 97, 76, null, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 2,
    high: 5,
    pitIdx: 5,
    fixedIndices: [],
    compareBadge: { idx: 2, text: '13 ≤ 49 → ++low', pass: true, ptr: 'low' },
    comparisons: 7,
    moves: 4,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-l3-stop',
    startFrame: 640,
    endFrame: 684,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 左指针移至 [3]',
    headline: 'low 移至 3：比较 A[3]=97 <= 49 不成立！停在下标 3',
    statusText: '● low: 2 → 3（命中 97）',
    explanation: 'low 右移 1 位到下标 3，检查 A[3]=97 大于 49，跳出循环，准备将 97 填入右坑 A[5]。',
    formulaText: 'A[3] = 97 > 49 (False)  →  停止 ++low  |  low = 3, high = 5',
    color: THEME.amber,
    activeLines: [7],
    codeInlineNote: 'A[3]=97 > 49，停止',
    array: [27, 38, 13, 97, 76, null, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 3,
    high: 5,
    pitIdx: 5,
    fixedIndices: [],
    compareBadge: { idx: 3, text: '97 > 49 停!', pass: false, ptr: 'low' },
    comparisons: 8,
    moves: 4,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-fill-r2',
    startFrame: 685,
    endFrame: 739,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 填右坑',
    headline: '执行 A[5] = A[3]：97 飞入右坑 A[5]，下标 3 变为新坑位',
    statusText: '● 搬运 97 → A[5]',
    explanation: '将 97 填入右侧坑位 A[5]，下标 3 腾出成为新的左坑。',
    formulaText: 'A[5] ← A[3] (=97)  |  新坑位 = 3  |  low = 3, high = 5',
    color: THEME.rose,
    activeLines: [9],
    codeInlineNote: 'A[5] = 97，坑移至 3',
    array: [27, 38, 13, null, 76, 97, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 3,
    high: 5,
    pitIdx: 3,
    fixedIndices: [],
    transfer: { fromIdx: 3, toIdx: 5, value: 97, kind: 'fill' },
    comparisons: 8,
    moves: 5,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  // high steps 1-by-1: 5 -> 4 -> 3 (meet!)
  {
    id: 'p1-h5-pass',
    startFrame: 740,
    endFrame: 779,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 右指针检查 [5]',
    headline: 'high=5：比较 A[5]=97 >= 49 成立，执行 --high',
    statusText: '● high=5 跳过 97',
    explanation: '第三轮 while：检查 A[5]=97 大于等于 49，条件成立，high 准备左移 1 位到下标 4。',
    formulaText: 'A[5] = 97 >= 49 (True)  →  执行 --high  |  high: 5 → 4',
    color: THEME.sky,
    activeLines: [4, 5],
    codeInlineNote: 'A[5]=97≥49，--high',
    array: [27, 38, 13, null, 76, 97, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 3,
    high: 5,
    pitIdx: 3,
    fixedIndices: [],
    compareBadge: { idx: 5, text: '97 ≥ 49 → --high', pass: true, ptr: 'high' },
    comparisons: 9,
    moves: 5,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-h4-pass',
    startFrame: 780,
    endFrame: 824,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 右指针移至 [4]',
    headline: 'high 移至 4：比较 A[4]=76 >= 49 成立，继续 --high',
    statusText: '● high: 5 → 4（跳过 76）',
    explanation: 'high 左移 1 位到下标 4，A[4]=76 依然大于等于 49，再次执行 --high 移向下标 3。',
    formulaText: 'A[4] = 76 >= 49 (True)  →  执行 --high  |  high: 4 → 3',
    color: THEME.sky,
    activeLines: [4, 5],
    codeInlineNote: 'A[4]=76≥49，--high',
    array: [27, 38, 13, null, 76, 97, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 3,
    high: 4,
    pitIdx: 3,
    fixedIndices: [],
    compareBadge: { idx: 4, text: '76 ≥ 49 → --high', pass: true, ptr: 'high' },
    comparisons: 10,
    moves: 5,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-meet',
    startFrame: 825,
    endFrame: 869,
    chapterIdx: 1,
    stageBadge: '第 1 趟 · 双指针相遇',
    headline: 'high 移至 3：low == high == 3，跳出外层 while 循环',
    statusText: '● 双指针相遇于 3',
    explanation: 'high 左移 1 位到达下标 3 与 low 重合，low < high 不再成立，本趟扫描正式结束！',
    formulaText: 'high: 4 → 3  |  low == high == 3  →  结束 while(low < high)',
    color: THEME.emerald,
    activeLines: [10],
    codeInlineNote: 'low == high == 3，结束循环',
    array: [27, 38, 13, null, 76, 97, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 3,
    high: 3,
    pitIdx: 3,
    fixedIndices: [],
    comparisons: 10,
    moves: 5,
    activeTreeNode: 'root',
    doneTreeNodes: [],
  },
  {
    id: 'p1-done',
    startFrame: 870,
    endFrame: 929,
    chapterIdx: 1,
    stageBadge: '第 1 趟完成 · 枢轴归位',
    headline: 'A[3] = pivot = 49 最终归位！分裂为 [0..2] 与 [4..6]',
    statusText: '★ 49 已永久归位!',
    explanation: '把暂存的 49 填回相遇坑位 A[3] 并返回 3：左侧 [27, 38, 13] 全 < 49，右侧 [76, 97, 65] 全 >= 49。',
    formulaText: 'A[3] ← 49，return 3  |  递归左子区间 [0..2] 与右子区间 [4..6]',
    color: THEME.emerald,
    activeLines: [11, 12],
    codeInlineNote: 'A[3] = 49，return 3 ★',
    array: [27, 38, 13, 49, 76, 97, 65],
    subRange: [0, 6],
    pivot: 49,
    low: 3,
    high: 3,
    pitIdx: null,
    fixedIndices: [3],
    transfer: { fromIdx: 3, toIdx: 3, value: 49, kind: 'pivot' },
    comparisons: 10,
    moves: 6,
    activeTreeNode: 'root',
    doneTreeNodes: ['root'],
  },

  // ================= Chapter 3: Subarray Recursion (930..1619) =================
  // Pass 2: Left [0..2], pivot = 27
  {
    id: 'p2-init',
    startFrame: 930,
    endFrame: 974,
    chapterIdx: 2,
    stageBadge: '左子区间 · 枢轴挖坑 [0..2]',
    headline: '递归左侧 [27, 38, 13]：提取 pivot = A[0] = 27，下标 0 成坑',
    statusText: '● 左递归开始',
    explanation: '进入 Partition(A, 0, 2)：取出 A[0]=27 到 pivot，low=0 成坑，high=2 准备检查。',
    formulaText: '左区间 [0..2]  |  pivot = 27  |  low = 0 (坑), high = 2',
    color: THEME.brand,
    activeLines: [2],
    codeInlineNote: 'pivot = 27，坑位 = 0',
    array: [null, 38, 13, 49, 76, 97, 65],
    subRange: [0, 2],
    pivot: 27,
    low: 0,
    high: 2,
    pitIdx: 0,
    fixedIndices: [3],
    comparisons: 10,
    moves: 7,
    activeTreeNode: 'L',
    doneTreeNodes: ['root'],
  },
  {
    id: 'p2-h2-stop',
    startFrame: 975,
    endFrame: 1014,
    chapterIdx: 2,
    stageBadge: '左子区间 · 右指针检查 [2]',
    headline: 'high=2：比较 A[2]=13 < 27 停下，准备填入左坑 A[0]',
    statusText: '● high=2 命中 13',
    explanation: '检查 A[2]=13 小于枢轴 27，不满足 >= 27，立即停止并搬入 A[0]。',
    formulaText: 'A[2] = 13 < 27 (False)  →  停止 --high  |  low = 0, high = 2',
    color: THEME.sky,
    activeLines: [4],
    codeInlineNote: 'A[2]=13 < 27，停止',
    array: [null, 38, 13, 49, 76, 97, 65],
    subRange: [0, 2],
    pivot: 27,
    low: 0,
    high: 2,
    pitIdx: 0,
    fixedIndices: [3],
    compareBadge: { idx: 2, text: '13 < 27 停!', pass: false, ptr: 'high' },
    comparisons: 11,
    moves: 7,
    activeTreeNode: 'L',
    doneTreeNodes: ['root'],
  },
  {
    id: 'p2-fill-l1',
    startFrame: 1015,
    endFrame: 1064,
    chapterIdx: 2,
    stageBadge: '左子区间 · 填左坑',
    headline: '执行 A[0] = A[2]：13 飞入左坑 A[0]，下标 2 变为新坑',
    statusText: '● 搬运 13 → A[0]',
    explanation: '将 13 搬入 A[0]，下标 2 成为新坑位，轮到左指针 low 从 0 开始逐位右移。',
    formulaText: 'A[0] ← A[2] (=13)  |  新坑位 = 2  |  low = 0, high = 2',
    color: THEME.rose,
    activeLines: [6],
    codeInlineNote: 'A[0] = 13，坑移至 2',
    array: [13, 38, null, 49, 76, 97, 65],
    subRange: [0, 2],
    pivot: 27,
    low: 0,
    high: 2,
    pitIdx: 2,
    fixedIndices: [3],
    transfer: { fromIdx: 2, toIdx: 0, value: 13, kind: 'fill' },
    comparisons: 11,
    moves: 8,
    activeTreeNode: 'L',
    doneTreeNodes: ['root'],
  },
  {
    id: 'p2-l0-pass',
    startFrame: 1065,
    endFrame: 1099,
    chapterIdx: 2,
    stageBadge: '左子区间 · 左指针检查 [0]',
    headline: 'low=0：比较 A[0]=13 <= 27 成立，执行 ++low',
    statusText: '● low=0 跳过 13',
    explanation: 'A[0]=13 小于等于 27，执行 ++low 右移 1 位到下标 1。',
    formulaText: 'A[0] = 13 <= 27 (True)  →  ++low  |  low: 0 → 1',
    color: THEME.amber,
    activeLines: [7, 8],
    codeInlineNote: 'A[0]=13≤27，++low',
    array: [13, 38, null, 49, 76, 97, 65],
    subRange: [0, 2],
    pivot: 27,
    low: 0,
    high: 2,
    pitIdx: 2,
    fixedIndices: [3],
    compareBadge: { idx: 0, text: '13 ≤ 27 → ++low', pass: true, ptr: 'low' },
    comparisons: 12,
    moves: 8,
    activeTreeNode: 'L',
    doneTreeNodes: ['root'],
  },
  {
    id: 'p2-l1-stop',
    startFrame: 1100,
    endFrame: 1139,
    chapterIdx: 2,
    stageBadge: '左子区间 · 左指针移至 [1]',
    headline: 'low 移至 1：比较 A[1]=38 > 27 停下，准备填入右坑 A[2]',
    statusText: '● low: 0 → 1（命中 38）',
    explanation: 'low 右移 1 位至下标 1，A[1]=38 大于 27 跳出循环，准备填入 A[2]。',
    formulaText: 'A[1] = 38 > 27 (False)  →  停止 ++low  |  low = 1, high = 2',
    color: THEME.amber,
    activeLines: [7],
    codeInlineNote: 'A[1]=38 > 27，停止',
    array: [13, 38, null, 49, 76, 97, 65],
    subRange: [0, 2],
    pivot: 27,
    low: 1,
    high: 2,
    pitIdx: 2,
    fixedIndices: [3],
    compareBadge: { idx: 1, text: '38 > 27 停!', pass: false, ptr: 'low' },
    comparisons: 13,
    moves: 8,
    activeTreeNode: 'L',
    doneTreeNodes: ['root'],
  },
  {
    id: 'p2-fill-r1',
    startFrame: 1140,
    endFrame: 1184,
    chapterIdx: 2,
    stageBadge: '左子区间 · 填右坑',
    headline: '执行 A[2] = A[1]：38 飞入右坑 A[2]，下标 1 变为新坑',
    statusText: '● 搬运 38 → A[2]',
    explanation: '将 38 搬入 A[2]，下标 1 成坑，随后 high 从 2 检查 A[2]=38>=27 并左移至 1 相遇。',
    formulaText: 'A[2] ← A[1] (=38)  |  新坑位 = 1  |  low = 1, high = 2',
    color: THEME.rose,
    activeLines: [9],
    codeInlineNote: 'A[2] = 38，坑移至 1',
    array: [13, null, 38, 49, 76, 97, 65],
    subRange: [0, 2],
    pivot: 27,
    low: 1,
    high: 2,
    pitIdx: 1,
    fixedIndices: [3],
    transfer: { fromIdx: 1, toIdx: 2, value: 38, kind: 'fill' },
    comparisons: 13,
    moves: 9,
    activeTreeNode: 'L',
    doneTreeNodes: ['root'],
  },
  {
    id: 'p2-h2-meet',
    startFrame: 1185,
    endFrame: 1224,
    chapterIdx: 2,
    stageBadge: '左子区间 · 右指针移至 [1]',
    headline: 'A[2]=38 >= 27 执行 --high，high 移至 1 与 low 相遇',
    statusText: '● high: 2 → 1（相遇）',
    explanation: '检查 A[2]=38>=27 执行 --high，high 左移 1 位到达 1 与 low 重合，循环结束。',
    formulaText: 'A[2]=38>=27 (--high)  |  low == high == 1  →  准备归位 27',
    color: THEME.sky,
    activeLines: [4, 5, 10],
    codeInlineNote: 'low == high == 1',
    array: [13, null, 38, 49, 76, 97, 65],
    subRange: [0, 2],
    pivot: 27,
    low: 1,
    high: 1,
    pitIdx: 1,
    fixedIndices: [3],
    compareBadge: { idx: 2, text: '38 ≥ 27 → --high', pass: true, ptr: 'high' },
    comparisons: 14,
    moves: 9,
    activeTreeNode: 'L',
    doneTreeNodes: ['root'],
  },
  {
    id: 'p2-left-done',
    startFrame: 1225,
    endFrame: 1274,
    chapterIdx: 2,
    stageBadge: '左子区间有序 · 归位',
    headline: 'A[1] = 27 归位！叶子 [0] 与 [2] 长度为 1 自动有序',
    statusText: '★ 左侧 [13, 27, 38] 完成',
    explanation: '27 归位到下标 1 后，左右叶子 [0..0] 和 [2..2] 均只有 1 个元素，满足终止条件！',
    formulaText: 'A[1] ← 27，return 1  |  [13, 27, 38, 49] 全部就位!',
    color: THEME.emerald,
    activeLines: [11, 12],
    codeInlineNote: '左侧 [0..2] 全部有序 ★',
    array: [13, 27, 38, 49, 76, 97, 65],
    subRange: [0, 2],
    pivot: 27,
    low: 1,
    high: 1,
    pitIdx: null,
    fixedIndices: [0, 1, 2, 3],
    transfer: { fromIdx: 1, toIdx: 1, value: 27, kind: 'pivot' },
    comparisons: 14,
    moves: 10,
    activeTreeNode: 'L',
    doneTreeNodes: ['root', 'L', 'LL', 'LR'],
  },

  // Pass 3: Right [4..6], pivot = 76
  {
    id: 'p3-init',
    startFrame: 1275,
    endFrame: 1319,
    chapterIdx: 2,
    stageBadge: '右子区间 · 枢轴挖坑 [4..6]',
    headline: '递归右侧 [76, 97, 65]：提取 pivot = A[4] = 76，下标 4 成坑',
    statusText: '● 右递归开始',
    explanation: '进入 Partition(A, 4, 6)：取出 A[4]=76 到 pivot，low=4 成坑，high=6 准备检查。',
    formulaText: '右区间 [4..6]  |  pivot = 76  |  low = 4 (坑), high = 6',
    color: THEME.brand,
    activeLines: [2],
    codeInlineNote: 'pivot = 76，坑位 = 4',
    array: [13, 27, 38, 49, null, 97, 65],
    subRange: [4, 6],
    pivot: 76,
    low: 4,
    high: 6,
    pitIdx: 4,
    fixedIndices: [0, 1, 2, 3],
    comparisons: 14,
    moves: 11,
    activeTreeNode: 'R',
    doneTreeNodes: ['root', 'L', 'LL', 'LR'],
  },
  {
    id: 'p3-h6-stop',
    startFrame: 1320,
    endFrame: 1359,
    chapterIdx: 2,
    stageBadge: '右子区间 · 右指针检查 [6]',
    headline: 'high=6：比较 A[6]=65 < 76 停下，准备填入左坑 A[4]',
    statusText: '● high=6 命中 65',
    explanation: '检查 A[6]=65 小于枢轴 76，不满足 >= 76，立即停止并准备搬入 A[4]。',
    formulaText: 'A[6] = 65 < 76 (False)  →  停止 --high  |  low = 4, high = 6',
    color: THEME.sky,
    activeLines: [4],
    codeInlineNote: 'A[6]=65 < 76，停止',
    array: [13, 27, 38, 49, null, 97, 65],
    subRange: [4, 6],
    pivot: 76,
    low: 4,
    high: 6,
    pitIdx: 4,
    fixedIndices: [0, 1, 2, 3],
    compareBadge: { idx: 6, text: '65 < 76 停!', pass: false, ptr: 'high' },
    comparisons: 15,
    moves: 11,
    activeTreeNode: 'R',
    doneTreeNodes: ['root', 'L', 'LL', 'LR'],
  },
  {
    id: 'p3-fill-l1',
    startFrame: 1360,
    endFrame: 1409,
    chapterIdx: 2,
    stageBadge: '右子区间 · 填左坑',
    headline: '执行 A[4] = A[6]：65 飞入左坑 A[4]，下标 6 变为新坑',
    statusText: '● 搬运 65 → A[4]',
    explanation: '将 65 搬入 A[4]，下标 6 成为新坑位，轮到左指针 low 从 4 开始逐位右移。',
    formulaText: 'A[4] ← A[6] (=65)  |  新坑位 = 6  |  low = 4, high = 6',
    color: THEME.rose,
    activeLines: [6],
    codeInlineNote: 'A[4] = 65，坑移至 6',
    array: [13, 27, 38, 49, 65, 97, null],
    subRange: [4, 6],
    pivot: 76,
    low: 4,
    high: 6,
    pitIdx: 6,
    fixedIndices: [0, 1, 2, 3],
    transfer: { fromIdx: 6, toIdx: 4, value: 65, kind: 'fill' },
    comparisons: 15,
    moves: 12,
    activeTreeNode: 'R',
    doneTreeNodes: ['root', 'L', 'LL', 'LR'],
  },
  {
    id: 'p3-l4-pass',
    startFrame: 1410,
    endFrame: 1444,
    chapterIdx: 2,
    stageBadge: '右子区间 · 左指针检查 [4]',
    headline: 'low=4：比较 A[4]=65 <= 76 成立，执行 ++low',
    statusText: '● low=4 跳过 65',
    explanation: 'A[4]=65 小于等于 76，执行 ++low 向右移动 1 位到下标 5。',
    formulaText: 'A[4] = 65 <= 76 (True)  →  ++low  |  low: 4 → 5',
    color: THEME.amber,
    activeLines: [7, 8],
    codeInlineNote: 'A[4]=65≤76，++low',
    array: [13, 27, 38, 49, 65, 97, null],
    subRange: [4, 6],
    pivot: 76,
    low: 4,
    high: 6,
    pitIdx: 6,
    fixedIndices: [0, 1, 2, 3],
    compareBadge: { idx: 4, text: '65 ≤ 76 → ++low', pass: true, ptr: 'low' },
    comparisons: 16,
    moves: 12,
    activeTreeNode: 'R',
    doneTreeNodes: ['root', 'L', 'LL', 'LR'],
  },
  {
    id: 'p3-l5-stop',
    startFrame: 1445,
    endFrame: 1484,
    chapterIdx: 2,
    stageBadge: '右子区间 · 左指针移至 [5]',
    headline: 'low 移至 5：比较 A[5]=97 > 76 停下，准备填入右坑 A[6]',
    statusText: '● low: 4 → 5（命中 97）',
    explanation: 'low 右移 1 位至下标 5，A[5]=97 大于 76 跳出循环，准备填入 A[6]。',
    formulaText: 'A[5] = 97 > 76 (False)  →  停止 ++low  |  low = 5, high = 6',
    color: THEME.amber,
    activeLines: [7],
    codeInlineNote: 'A[5]=97 > 76，停止',
    array: [13, 27, 38, 49, 65, 97, null],
    subRange: [4, 6],
    pivot: 76,
    low: 5,
    high: 6,
    pitIdx: 6,
    fixedIndices: [0, 1, 2, 3],
    compareBadge: { idx: 5, text: '97 > 76 停!', pass: false, ptr: 'low' },
    comparisons: 17,
    moves: 12,
    activeTreeNode: 'R',
    doneTreeNodes: ['root', 'L', 'LL', 'LR'],
  },
  {
    id: 'p3-fill-r1',
    startFrame: 1485,
    endFrame: 1529,
    chapterIdx: 2,
    stageBadge: '右子区间 · 填右坑',
    headline: '执行 A[6] = A[5]：97 飞入右坑 A[6]，下标 5 变为新坑',
    statusText: '● 搬运 97 → A[6]',
    explanation: '将 97 搬入 A[6]，下标 5 成坑，随后 high 从 6 检查 A[6]=97>=76 并左移至 5 相遇。',
    formulaText: 'A[6] ← A[5] (=97)  |  新坑位 = 5  |  low = 5, high = 6',
    color: THEME.rose,
    activeLines: [9],
    codeInlineNote: 'A[6] = 97，坑移至 5',
    array: [13, 27, 38, 49, 65, null, 97],
    subRange: [4, 6],
    pivot: 76,
    low: 5,
    high: 6,
    pitIdx: 5,
    fixedIndices: [0, 1, 2, 3],
    transfer: { fromIdx: 5, toIdx: 6, value: 97, kind: 'fill' },
    comparisons: 17,
    moves: 13,
    activeTreeNode: 'R',
    doneTreeNodes: ['root', 'L', 'LL', 'LR'],
  },
  {
    id: 'p3-h6-meet',
    startFrame: 1530,
    endFrame: 1564,
    chapterIdx: 2,
    stageBadge: '右子区间 · 右指针移至 [5]',
    headline: 'A[6]=97 >= 76 执行 --high，high 移至 5 与 low 相遇',
    statusText: '● high: 6 → 5（相遇）',
    explanation: '检查 A[6]=97>=76 执行 --high，high 左移 1 位到达 5 与 low 重合，循环结束。',
    formulaText: 'A[6]=97>=76 (--high)  |  low == high == 5  →  准备归位 76',
    color: THEME.sky,
    activeLines: [4, 5, 10],
    codeInlineNote: 'low == high == 5',
    array: [13, 27, 38, 49, 65, null, 97],
    subRange: [4, 6],
    pivot: 76,
    low: 5,
    high: 5,
    pitIdx: 5,
    fixedIndices: [0, 1, 2, 3],
    compareBadge: { idx: 6, text: '97 ≥ 76 → --high', pass: true, ptr: 'high' },
    comparisons: 18,
    moves: 13,
    activeTreeNode: 'R',
    doneTreeNodes: ['root', 'L', 'LL', 'LR'],
  },
  {
    id: 'p3-right-done',
    startFrame: 1565,
    endFrame: 1619,
    chapterIdx: 2,
    stageBadge: '右子区间有序 · 全部完成',
    headline: 'A[5] = 76 归位！叶子 [4] 与 [6] 就位，全序列排序完成',
    statusText: '★ 全序列有序!',
    explanation: '76 归位到 A[5]，叶子 [4](65) 与 [6](97) 直接有序，整棵递归树全部回溯结束！',
    formulaText: 'A[5] ← 76，return 5  |  最终有序序列：[13, 27, 38, 49, 65, 76, 97]',
    color: THEME.emerald,
    activeLines: [11, 12],
    codeInlineNote: '全部 7 个元素排序完成 ★',
    array: [13, 27, 38, 49, 65, 76, 97],
    subRange: [4, 6],
    pivot: 76,
    low: 5,
    high: 5,
    pitIdx: null,
    fixedIndices: [0, 1, 2, 3, 4, 5, 6],
    transfer: { fromIdx: 5, toIdx: 5, value: 76, kind: 'pivot' },
    comparisons: 18,
    moves: 14,
    activeTreeNode: 'R',
    doneTreeNodes: ['root', 'L', 'R', 'LL', 'LR', 'RL', 'RR'],
  },

  // ================= Chapter 4: Summary & 408 Exam Traps (1620..1799) =================
  {
    id: 'summary',
    startFrame: 1620,
    endFrame: 1799,
    chapterIdx: 3,
    stageBadge: '408 考点总结 + 考场避坑',
    headline: '快排平均性能最优 O(n log₂n)，但初始有序会退化为 O(n²) 且不稳定！',
    statusText: '★ 408 真题高频考点',
    explanation:
      '考场避坑：① 空间复杂度等于递归树高度，最好 O(log₂n)、最坏 O(n)（不是 O(1)）；② 每趟划分至少确定 1 个元素最终位置；③ 枢轴选首元素时，基本有序反而最慢！',
    formulaText: '时间：平均/最好 O(n log₂n) · 最坏 O(n²)  |  空间：O(log₂n) ~ O(n)  |  稳定性：不稳定 ★',
    color: THEME.rose,
    activeLines: [11, 12],
    codeInlineNote: '每趟必定 1 个枢轴最终位置',
    array: [13, 27, 38, 49, 65, 76, 97],
    subRange: null,
    pivot: null,
    low: null,
    high: null,
    pitIdx: null,
    fixedIndices: [0, 1, 2, 3, 4, 5, 6],
    comparisons: 18,
    moves: 14,
    activeTreeNode: null,
    doneTreeNodes: ['root', 'L', 'R', 'LL', 'LR', 'RL', 'RR'],
  },
];

const TREE_NODES: {
  id: TreeNodeId;
  x: number;
  y: number;
  w: number;
  label: string;
  parent?: TreeNodeId;
}[] = [
  { id: 'root', x: 341, y: 20, w: 150, label: '[0..6] pivot=49' },
  { id: 'L', x: 178, y: 63, w: 136, label: '[0..2] pivot=27', parent: 'root' },
  { id: 'R', x: 504, y: 63, w: 136, label: '[4..6] pivot=76', parent: 'root' },
  { id: 'LL', x: 96, y: 106, w: 94, label: '[0] 13', parent: 'L' },
  { id: 'LR', x: 260, y: 106, w: 94, label: '[2] 38', parent: 'L' },
  { id: 'RL', x: 422, y: 106, w: 94, label: '[4] 65', parent: 'R' },
  { id: 'RR', x: 586, y: 106, w: 94, label: '[6] 97', parent: 'R' },
];

// Uniform horizontal array cell layout (no bar chart)
const CELL_START_X = 49;
const CELL_W = 68;
const CELL_H = 58;
const CELL_GAP = 18;
const CELL_STEP_X = CELL_W + CELL_GAP; // 86
const CELL_Y = 114;

const cellX = (idx: number) => CELL_START_X + idx * CELL_STEP_X;
const cellCenterX = (idx: number) => cellX(idx) + CELL_W / 2;
const cellCenterY = CELL_Y + CELL_H / 2;

// Pivot slot center coordinates
const PIVOT_SLOT_X = 16;
const PIVOT_SLOT_Y = 10;
const PIVOT_SLOT_W = 140;
const PIVOT_SLOT_H = 34;
const PIVOT_CENTER_X = PIVOT_SLOT_X + PIVOT_SLOT_W / 2;
const PIVOT_CENTER_Y = PIVOT_SLOT_Y + PIVOT_SLOT_H / 2;

export interface QuickSortLessonProps extends Record<string, unknown> {
  lessonTitle?: string;
}

export const QuickSortLesson: React.FC<QuickSortLessonProps> = (_props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const stepIndex = Math.max(
    0,
    QS_STEPS.findIndex((s) => frame >= s.startFrame && frame <= s.endFrame)
  );
  const step: QsStep = QS_STEPS[stepIndex] ?? QS_STEPS[QS_STEPS.length - 1];
  const prevStep: QsStep | null = stepIndex > 0 ? QS_STEPS[stepIndex - 1] : null;

  const chapter = CHAPTERS[step.chapterIdx];
  const localFrame = frame - step.startFrame;
  const isSummary = step.id === 'summary';
  const fixedSet = new Set(step.fixedIndices);
  const doneTreeSet = new Set(step.doneTreeNodes);

  // Smooth number flight animation (0 -> 1 over ~26 frames)
  const rawFlight = interpolate(localFrame, [2, 30], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const flightT =
    rawFlight < 0.5
      ? 4 * rawFlight * rawFlight * rawFlight
      : 1 - Math.pow(-2 * rawFlight + 2, 3) / 2;

  const hasFillFlight = Boolean(step.transfer && step.transfer.kind === 'fill');
  const hasPivotFlight = Boolean(step.transfer && step.transfer.kind === 'pivot');
  const hasExtractFlight = step.id === 'p1-init' || step.id === 'p2-init' || step.id === 'p3-init';
  const isFlightActive =
    (hasFillFlight || hasPivotFlight || hasExtractFlight) && rawFlight < 0.98;

  // Smooth pointer gliding between previous step and current step
  const ptrT = spring({
    frame: localFrame,
    fps,
    config: { damping: 18, stiffness: 150 },
  });
  const interpPointerX = (curr: number | null, prev: number | null): number | null => {
    if (curr === null) return null;
    if (prev === null || prev === curr) return cellCenterX(curr);
    return cellCenterX(prev) + (cellCenterX(curr) - cellCenterX(prev)) * ptrT;
  };
  const lowX = interpPointerX(step.low, prevStep?.low ?? null);
  const highX = interpPointerX(step.high, prevStep?.high ?? null);
  const pointersMerged =
    step.low !== null && step.high !== null && step.low === step.high && ptrT > 0.85;

  const pulse = Math.sin((frame / fps) * Math.PI * 4) * 0.5 + 0.5;

  const nodeMap = Object.fromEntries(TREE_NODES.map((n) => [n.id, n])) as Record<
    TreeNodeId,
    (typeof TREE_NODES)[number]
  >;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.bg,
        fontFamily: THEME.fontSans,
        color: THEME.textPrimary,
        padding: '16px 24px 12px 24px',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      {/* 1. TOP BAR */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          height: 50,
          marginBottom: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 5,
              height: 38,
              borderRadius: 3,
              background: THEME.brand.main,
            }}
          />
          <div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: -0.3,
                lineHeight: 1.2,
              }}
            >
              408 快速排序全解（Partition 挖坑法 · 代码高亮 · 递归树精讲）
            </div>
            <div
              style={{
                fontSize: 12,
                color: THEME.textSecondary,
                marginTop: 2,
                fontWeight: 500,
              }}
            >
              初始数组 [49, 38, 65, 97, 76, 13, 27] · 每趟确定 1 个枢轴最终位置 · 分治递归排序
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              background: THEME.brand.light,
              color: THEME.brand.dark,
              border: `1px solid ${THEME.brand.border}`,
              padding: '4px 12px',
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            {chapter.title}
          </div>
          <div
            style={{
              fontFamily: THEME.fontMono,
              fontSize: 12,
              color: THEME.textMuted,
              fontWeight: 600,
              minWidth: 74,
              textAlign: 'right',
            }}
          >
            {frame}/{TOTAL_FRAMES}f
          </div>
        </div>
      </div>

      {/* 2. DYNAMIC EXPLANATION & FORMULA CARD */}
      <div
        style={{
          background: THEME.cardBg,
          border: `1.5px solid ${isSummary ? THEME.rose.border : THEME.border}`,
          borderRadius: 12,
          padding: '9px 16px',
          marginBottom: 12,
          minHeight: 98,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                background: step.color.light,
                color: step.color.dark,
                border: `1px solid ${step.color.border}`,
                fontSize: 12,
                fontWeight: 800,
                padding: '2px 10px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
              }}
            >
              {step.stageBadge}
            </span>
            <span style={{ fontSize: 14.8, fontWeight: 800, color: THEME.textPrimary }}>
              {step.headline}
            </span>
          </div>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: step.color.dark,
              whiteSpace: 'nowrap',
            }}
          >
            {step.statusText}
          </span>
        </div>

        <div style={{ fontSize: 12.6, color: THEME.textSecondary, lineHeight: 1.42, marginTop: 3 }}>
          {step.explanation}
        </div>

        <div
          style={{
            marginTop: 5,
            background: step.color.light,
            border: `1px solid ${step.color.border}`,
            borderRadius: 7,
            padding: '4px 10px',
            fontFamily: THEME.fontMono,
            fontSize: 12.2,
            fontWeight: 700,
            color: step.color.dark,
          }}
        >
          {step.formulaText}
        </div>
      </div>

      {/* 3. DUAL-VIEW CORE AREA */}
      <div style={{ flex: 1, display: 'flex', gap: 14, minHeight: 0 }}>
        {/* LEFT COLUMN (710px) */}
        <div
          style={{
            width: 710,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          {/* LEFT-TOP: Horizontal Array Cells + Flying Number Animation + Sliding Pointers */}
          <div
            style={{
              height: 286,
              background: '#FFFFFF',
              border: `1.5px solid ${THEME.border}`,
              borderRadius: 12,
              padding: '10px 14px 8px 14px',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 4,
              }}
            >
              <span style={{ fontSize: 13.5, fontWeight: 800, color: THEME.textPrimary }}>
                数组元素与双指针挖坑动画
              </span>
              <span style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                蓝紫=枢轴 · 橙=low · 蓝=high · 玫红=移动填坑 · 绿=已归位
              </span>
            </div>

            <svg width={682} height={240} viewBox="0 0 682 240">
              <defs>
                <marker
                  id="qs-arrow-rose"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={THEME.rose.main} />
                </marker>
                <marker
                  id="qs-arrow-emerald"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={THEME.emerald.main} />
                </marker>
                <marker
                  id="qs-arrow-brand"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={THEME.brand.main} />
                </marker>
              </defs>

              {/* Top Row: Pivot Temporary Slot + Current Subarray Range */}
              <g>
                <rect
                  x={PIVOT_SLOT_X}
                  y={PIVOT_SLOT_Y}
                  width={PIVOT_SLOT_W}
                  height={PIVOT_SLOT_H}
                  rx={9}
                  fill={
                    isSummary
                      ? THEME.emerald.light
                      : step.pivot !== null
                      ? THEME.brand.light
                      : THEME.cardBg
                  }
                  stroke={
                    isSummary
                      ? THEME.emerald.main
                      : step.pivot !== null
                      ? THEME.brand.main
                      : THEME.border
                  }
                  strokeWidth={1.8}
                />
                <text
                  x={PIVOT_CENTER_X}
                  y={PIVOT_CENTER_Y + 4}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={800}
                  fontFamily={THEME.fontMono}
                  fill={
                    isSummary
                      ? THEME.emerald.dark
                      : step.pivot !== null
                      ? THEME.brand.dark
                      : THEME.textMuted
                  }
                >
                  {hasExtractFlight && isFlightActive
                    ? 'pivot = ...'
                    : step.pivot !== null
                    ? `pivot = ${step.pivot}`
                    : isSummary
                    ? '全部归位 ✓'
                    : 'pivot = (待选)'}
                </text>

                {step.subRange && (
                  <g>
                    <rect
                      x={518}
                      y={10}
                      width={148}
                      height={32}
                      rx={9}
                      fill={THEME.surfaceSubtle}
                      stroke={THEME.border}
                    />
                    <text
                      x={592}
                      y={30}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={700}
                      fontFamily={THEME.fontMono}
                      fill={THEME.textSecondary}
                    >
                      当前区间 [{step.subRange[0]}..{step.subRange[1]}]
                    </text>
                  </g>
                )}
              </g>

              {/* Active Subarray Subtle Highlight Container */}
              {step.subRange && (
                <rect
                  x={cellX(step.subRange[0]) - 10}
                  y={CELL_Y - 12}
                  width={
                    (step.subRange[1] - step.subRange[0] + 1) * CELL_STEP_X -
                    CELL_GAP +
                    20
                  }
                  height={CELL_H + 38}
                  rx={12}
                  fill={THEME.brand.light}
                  stroke={THEME.brand.border}
                  strokeWidth={1.2}
                  strokeDasharray="4 3"
                  opacity={0.55}
                />
              )}

              {/* Array Label A[] */}
              <text
                x={20}
                y={cellCenterY + 5}
                textAnchor="middle"
                fontSize={13}
                fontWeight={800}
                fontFamily={THEME.fontMono}
                fill={THEME.textMuted}
              >
                A
              </text>

              {/* 7 Uniform Array Cells */}
              {step.array.map((val, idx) => {
                const bx = cellX(idx);
                const cx = cellCenterX(idx);
                const isFixed = fixedSet.has(idx);
                const inRange =
                  !step.subRange ||
                  (idx >= step.subRange[0] && idx <= step.subRange[1]);

                // During flight, keep the destination cell looking like a pit until the flying tile lands!
                const waitingForLanding =
                  isFlightActive &&
                  ((hasFillFlight && step.transfer?.toIdx === idx) ||
                    (hasPivotFlight && step.transfer?.toIdx === idx));

                const isPit = val === null || waitingForLanding;
                const justLanded =
                  !isFlightActive &&
                  ((hasFillFlight && step.transfer?.toIdx === idx) ||
                    (hasPivotFlight && step.transfer?.toIdx === idx));

                let fill: string = '#FFFFFF';
                let stroke: string = THEME.borderStrong;
                let textFill: string = THEME.textPrimary;

                if (isFixed && !waitingForLanding) {
                  fill = THEME.emerald.light;
                  stroke = THEME.emerald.main;
                  textFill = THEME.emerald.dark;
                } else if (justLanded && hasFillFlight) {
                  fill = THEME.rose.light;
                  stroke = THEME.rose.main;
                  textFill = THEME.rose.dark;
                } else if (step.low === idx && step.high === idx) {
                  fill = THEME.brand.light;
                  stroke = THEME.brand.main;
                  textFill = THEME.brand.dark;
                } else if (step.low === idx) {
                  fill = THEME.amber.light;
                  stroke = THEME.amber.main;
                  textFill = THEME.amber.dark;
                } else if (step.high === idx) {
                  fill = THEME.sky.light;
                  stroke = THEME.sky.main;
                  textFill = THEME.sky.dark;
                } else if (!inRange) {
                  fill = THEME.surfaceSubtle;
                  stroke = THEME.border;
                  textFill = THEME.textMuted;
                }

                // Subtle pop when a number lands
                const landScale =
                  justLanded && localFrame >= 28
                    ? 1 + Math.max(0, 0.08 * (1 - (localFrame - 28) / 10))
                    : 1;

                return (
                  <g
                    key={idx}
                    opacity={inRange || isFixed ? 1 : 0.48}
                    transform={
                      landScale !== 1
                        ? `translate(${cx}, ${cellCenterY}) scale(${landScale}) translate(${-cx}, ${-cellCenterY})`
                        : undefined
                    }
                  >
                    {isPit ? (
                      <g>
                        <rect
                          x={bx}
                          y={CELL_Y}
                          width={CELL_W}
                          height={CELL_H}
                          rx={11}
                          fill={THEME.rose.light}
                          stroke={THEME.rose.main}
                          strokeWidth={2.2}
                          strokeDasharray="6 4"
                        />
                        <text
                          x={cx}
                          y={cellCenterY + 6}
                          textAnchor="middle"
                          fontSize={16}
                          fontWeight={800}
                          fill={THEME.rose.dark}
                        >
                          坑
                        </text>
                      </g>
                    ) : (
                      <g>
                        <rect
                          x={bx}
                          y={CELL_Y}
                          width={CELL_W}
                          height={CELL_H}
                          rx={11}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isFixed || justLanded ? 2.5 : 2}
                        />
                        <text
                          x={cx}
                          y={cellCenterY + 7}
                          textAnchor="middle"
                          fontSize={20}
                          fontWeight={800}
                          fontFamily={THEME.fontMono}
                          fill={textFill}
                        >
                          {val}
                        </text>
                        {isFixed && (
                          <text
                            x={bx + CELL_W - 10}
                            y={CELL_Y + 14}
                            textAnchor="middle"
                            fontSize={10.5}
                            fontWeight={800}
                            fill={THEME.emerald.dark}
                          >
                            ★
                          </text>
                        )}
                      </g>
                    )}

                    {/* Index label [0]..[6] */}
                    <text
                      x={cx}
                      y={CELL_Y + CELL_H + 17}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={700}
                      fontFamily={THEME.fontMono}
                      fill={THEME.textMuted}
                    >
                      [{idx}]
                    </text>
                  </g>
                );
              })}

              {/* ANIMATION 1: Extracting pivot from A[0] into pivot slot */}
              {hasExtractFlight && (() => {
                const x1 = cellCenterX(step.subRange ? step.subRange[0] : 0);
                const y1 = cellCenterY;
                const x2 = PIVOT_CENTER_X;
                const y2 = PIVOT_CENTER_Y;
                const ctrlX = (x1 + x2) / 2 - 20;
                const ctrlY = 58;
                const t = flightT;
                const fx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ctrlX + t * t * x2;
                const fy = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * ctrlY + t * t * y2;

                return (
                  <g>
                    <path
                      d={`M ${x1} ${CELL_Y - 4} Q ${ctrlX} ${ctrlY} ${x2} ${PIVOT_SLOT_Y + PIVOT_SLOT_H + 4}`}
                      fill="none"
                      stroke={THEME.brand.main}
                      strokeWidth={2.2}
                      strokeDasharray="5 3"
                      markerEnd="url(#qs-arrow-brand)"
                      opacity={0.75}
                    />
                    {isFlightActive && (
                      <g transform={`translate(${fx}, ${fy})`}>
                        <rect
                          x={-28}
                          y={-21}
                          width={56}
                          height={42}
                          rx={10}
                          fill={THEME.brand.main}
                          stroke="#FFFFFF"
                          strokeWidth={2.2}
                        />
                        <text
                          x={0}
                          y={7}
                          textAnchor="middle"
                          fontSize={19}
                          fontWeight={800}
                          fontFamily={THEME.fontMono}
                          fill="#FFFFFF"
                        >
                          {step.pivot}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })()}

              {/* ANIMATION 2: Flying Number Tile for Pit-Filling (A[low]=A[high] / A[high]=A[low]) */}
              {hasFillFlight && step.transfer && (() => {
                const x1 = cellCenterX(step.transfer.fromIdx);
                const x2 = cellCenterX(step.transfer.toIdx);
                const y1 = cellCenterY;
                const y2 = cellCenterY;
                const midX = (x1 + x2) / 2;
                const arcPeakY = 38;
                const t = flightT;
                const fx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * midX + t * t * x2;
                const fy = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * arcPeakY + t * t * y2;
                const liftScale = 1 + Math.sin(t * Math.PI) * 0.12;

                return (
                  <g>
                    {/* Trajectory Arc Guide */}
                    <path
                      d={`M ${x1} ${CELL_Y - 4} Q ${midX} ${arcPeakY + 12} ${x2} ${CELL_Y - 4}`}
                      fill="none"
                      stroke={THEME.rose.main}
                      strokeWidth={2.4}
                      strokeDasharray="6 4"
                      markerEnd="url(#qs-arrow-rose)"
                      opacity={0.85}
                    />
                    {/* Direction Badge at Peak */}
                    <rect
                      x={midX - 46}
                      y={arcPeakY + 12}
                      width={92}
                      height={19}
                      rx={999}
                      fill={THEME.rose.light}
                      stroke={THEME.rose.border}
                    />
                    <text
                      x={midX}
                      y={arcPeakY + 25}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={800}
                      fontFamily={THEME.fontMono}
                      fill={THEME.rose.dark}
                    >
                      A[{step.transfer.fromIdx}] → A[{step.transfer.toIdx}]
                    </text>

                    {/* Physically Moving Number Tile */}
                    {isFlightActive && (
                      <g transform={`translate(${fx}, ${fy}) scale(${liftScale})`}>
                        <rect
                          x={-29}
                          y={-22}
                          width={58}
                          height={44}
                          rx={10}
                          fill={THEME.rose.main}
                          stroke="#FFFFFF"
                          strokeWidth={2.4}
                        />
                        <text
                          x={0}
                          y={7}
                          textAnchor="middle"
                          fontSize={19}
                          fontWeight={800}
                          fontFamily={THEME.fontMono}
                          fill="#FFFFFF"
                        >
                          {step.transfer.value}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })()}

              {/* ANIMATION 3: Pivot Returning to Final Position (A[low] = pivot) */}
              {hasPivotFlight && step.transfer && (() => {
                const x1 = PIVOT_CENTER_X;
                const y1 = PIVOT_CENTER_Y;
                const x2 = cellCenterX(step.transfer.toIdx);
                const y2 = cellCenterY;
                const ctrlX = (x1 + x2) / 2 + 24;
                const ctrlY = 26;
                const t = flightT;
                const fx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ctrlX + t * t * x2;
                const fy = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * ctrlY + t * t * y2;

                return (
                  <g>
                    <path
                      d={`M ${PIVOT_SLOT_X + PIVOT_SLOT_W + 4} ${PIVOT_CENTER_Y} Q ${ctrlX} ${ctrlY} ${x2} ${CELL_Y - 5}`}
                      fill="none"
                      stroke={THEME.emerald.main}
                      strokeWidth={2.5}
                      strokeDasharray="6 3"
                      markerEnd="url(#qs-arrow-emerald)"
                    />
                    <rect
                      x={(PIVOT_SLOT_X + PIVOT_SLOT_W + x2) / 2 - 34}
                      y={30}
                      width={68}
                      height={19}
                      rx={999}
                      fill={THEME.emerald.light}
                      stroke={THEME.emerald.border}
                    />
                    <text
                      x={(PIVOT_SLOT_X + PIVOT_SLOT_W + x2) / 2}
                      y={43}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={800}
                      fill={THEME.emerald.dark}
                    >
                      枢轴归位
                    </text>

                    {isFlightActive && (
                      <g transform={`translate(${fx}, ${fy})`}>
                        <rect
                          x={-29}
                          y={-22}
                          width={58}
                          height={44}
                          rx={10}
                          fill={THEME.emerald.main}
                          stroke="#FFFFFF"
                          strokeWidth={2.4}
                        />
                        <text
                          x={0}
                          y={7}
                          textAnchor="middle"
                          fontSize={19}
                          fontWeight={800}
                          fontFamily={THEME.fontMono}
                          fill="#FFFFFF"
                        >
                          {step.transfer.value}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })()}

              {/* LIVE STEP-BY-STEP COMPARISON BADGE ABOVE INSPECTED CELL */}
              {step.compareBadge && (() => {
                const cb = step.compareBadge;
                const cx = cellCenterX(cb.idx);
                const pillW = Math.max(88, cb.text.length * 8.2 + 18);
                const clampedX = Math.max(pillW / 2 + 8, Math.min(682 - pillW / 2 - 8, cx));
                const badgeFill = cb.pass
                  ? (cb.ptr === 'low' ? THEME.amber.light : THEME.sky.light)
                  : THEME.rose.light;
                const badgeStroke = cb.pass
                  ? (cb.ptr === 'low' ? THEME.amber.main : THEME.sky.main)
                  : THEME.rose.main;
                const badgeText = cb.pass
                  ? (cb.ptr === 'low' ? THEME.amber.dark : THEME.sky.dark)
                  : THEME.rose.dark;
                const pop = spring({
                  frame: localFrame,
                  fps,
                  config: { damping: 16, stiffness: 190 },
                });
                return (
                  <g transform={`translate(${clampedX}, ${CELL_Y - 30}) scale(${0.86 + 0.14 * pop})`} opacity={pop}>
                    <rect
                      x={-pillW / 2}
                      y={-12}
                      width={pillW}
                      height={23}
                      rx={999}
                      fill={badgeFill}
                      stroke={badgeStroke}
                      strokeWidth={1.6}
                    />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      fontSize={10.8}
                      fontWeight={800}
                      fontFamily={THEME.fontMono}
                      fill={badgeText}
                    >
                      {cb.text}
                    </text>
                    <polygon
                      points={`${cx - clampedX - 5},11 ${cx - clampedX + 5},11 ${cx - clampedX},17`}
                      fill={badgeStroke}
                    />
                  </g>
                );
              })()}

              {/* Smoothly Sliding Bottom Pointers: low (Amber) & high (Sky) */}
              {pointersMerged && lowX !== null ? (
                <g transform={`translate(${lowX}, 206)`}>
                  <polygon points="0,-6 -5,0 5,0" fill={THEME.emerald.main} />
                  <rect
                    x={-48}
                    y={1}
                    width={96}
                    height={24}
                    rx={999}
                    fill={THEME.emerald.light}
                    stroke={THEME.emerald.main}
                    strokeWidth={1.8}
                  />
                  <text
                    x={0}
                    y={17}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={800}
                    fontFamily={THEME.fontMono}
                    fill={THEME.emerald.dark}
                  >
                    low=high={step.low}
                  </text>
                </g>
              ) : (
                <g>
                  {lowX !== null && (
                    <g transform={`translate(${lowX}, 206)`}>
                      <polygon points="0,-6 -5,0 5,0" fill={THEME.amber.main} />
                      <rect
                        x={-30}
                        y={1}
                        width={60}
                        height={24}
                        rx={999}
                        fill={THEME.amber.light}
                        stroke={THEME.amber.main}
                        strokeWidth={1.8}
                      />
                      <text
                        x={0}
                        y={17}
                        textAnchor="middle"
                        fontSize={11.5}
                        fontWeight={800}
                        fontFamily={THEME.fontMono}
                        fill={THEME.amber.dark}
                      >
                        low={step.low}
                      </text>
                    </g>
                  )}
                  {highX !== null && (
                    <g transform={`translate(${highX}, 206)`}>
                      <polygon points="0,-6 -5,0 5,0" fill={THEME.sky.main} />
                      <rect
                        x={-32}
                        y={1}
                        width={64}
                        height={24}
                        rx={999}
                        fill={THEME.sky.light}
                        stroke={THEME.sky.main}
                        strokeWidth={1.8}
                      />
                      <text
                        x={0}
                        y={17}
                        textAnchor="middle"
                        fontSize={11.5}
                        fontWeight={800}
                        fontFamily={THEME.fontMono}
                        fill={THEME.sky.dark}
                      >
                        high={step.high}
                      </text>
                    </g>
                  )}
                </g>
              )}
            </svg>
          </div>

          {/* LEFT-BOTTOM: Live Divide & Conquer Recursion Tree */}
          <div
            style={{
              flex: 1,
              background: '#FFFFFF',
              border: `1.5px solid ${THEME.border}`,
              borderRadius: 12,
              padding: '8px 14px',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 2,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 800, color: THEME.textPrimary }}>
                分治递归树（树高 = 递归栈空间复杂度）
              </span>
              <span style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                当前树高 3 层 · 平衡划分 O(log₂n)
              </span>
            </div>

            <svg width={682} height={128} viewBox="0 0 682 128">
              {TREE_NODES.map((n) => {
                if (!n.parent) return null;
                const p = nodeMap[n.parent];
                const isDoneEdge = doneTreeSet.has(n.id) || step.activeTreeNode === n.id;
                return (
                  <line
                    key={`${n.parent}-${n.id}`}
                    x1={p.x}
                    y1={p.y + 13}
                    x2={n.x}
                    y2={n.y - 13}
                    stroke={isDoneEdge ? THEME.emerald.main : THEME.borderStrong}
                    strokeWidth={isDoneEdge ? 2 : 1.5}
                  />
                );
              })}

              {TREE_NODES.map((n) => {
                const isAct = step.activeTreeNode === n.id;
                const isDone = doneTreeSet.has(n.id);
                const fill = isAct
                  ? THEME.brand.light
                  : isDone
                  ? THEME.emerald.light
                  : THEME.cardBg;
                const stroke = isAct
                  ? THEME.brand.main
                  : isDone
                  ? THEME.emerald.main
                  : THEME.borderStrong;
                const textColor = isAct
                  ? THEME.brand.dark
                  : isDone
                  ? THEME.emerald.dark
                  : THEME.textMuted;

                return (
                  <g key={n.id}>
                    {isAct && (
                      <rect
                        x={n.x - n.w / 2 - 3}
                        y={n.y - 16}
                        width={n.w + 6}
                        height={32}
                        rx={10}
                        fill={THEME.brand.main}
                        opacity={0.14 + pulse * 0.12}
                      />
                    )}
                    <rect
                      x={n.x - n.w / 2}
                      y={n.y - 13}
                      width={n.w}
                      height={26}
                      rx={8}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isAct ? 2.2 : 1.5}
                    />
                    <text
                      x={n.x}
                      y={n.y + 4}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontWeight={isAct || isDone ? 800 : 600}
                      fontFamily={THEME.fontMono}
                      fill={textColor}
                    >
                      {n.label}
                      {isDone && !isAct ? ' ✓' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* RIGHT COLUMN (508px): Highlighted Code + 408 Metrics & Complexity Table */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            minWidth: 0,
          }}
        >
          {/* RIGHT-TOP: Live Highlighted Partition Code */}
          <div
            style={{
              height: 286,
              background: '#FFFFFF',
              border: `1.5px solid ${step.color.border}`,
              borderRadius: 12,
              padding: '10px 12px 8px 12px',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 6,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 800, color: THEME.textPrimary }}>
                Partition 核心代码（当前执行行高亮）
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  fontFamily: THEME.fontMono,
                  color: step.color.dark,
                  background: step.color.light,
                  border: `1px solid ${step.color.border}`,
                  padding: '1px 8px',
                  borderRadius: 999,
                }}
              >
                {step.codeInlineNote}
              </span>
            </div>

            <div
              style={{
                flex: 1,
                background: THEME.cardBg,
                border: `1px solid ${THEME.border}`,
                borderRadius: 8,
                padding: '3px 0',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
              }}
            >
              {PARTITION_CODE.map((item) => {
                const isActive = step.activeLines.includes(item.line);
                return (
                  <div
                    key={item.line}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '1px 8px 1px 6px',
                      background: isActive ? step.color.light : 'transparent',
                      borderLeft: `3.5px solid ${
                        isActive ? step.color.main : 'transparent'
                      }`,
                      fontFamily: THEME.fontMono,
                      fontSize: 11.1,
                      lineHeight: 1.32,
                    }}
                  >
                    <span
                      style={{
                        width: 14,
                        fontSize: 10,
                        fontWeight: 800,
                        color: isActive ? step.color.main : 'transparent',
                        flexShrink: 0,
                      }}
                    >
                      ▶
                    </span>
                    <span
                      style={{
                        width: 20,
                        fontSize: 10.5,
                        color: isActive ? step.color.dark : THEME.textMuted,
                        fontWeight: isActive ? 800 : 500,
                        flexShrink: 0,
                        userSelect: 'none',
                      }}
                    >
                      {String(item.line).padStart(2, '0')}
                    </span>
                    <span
                      style={{
                        whiteSpace: 'pre',
                        color: isActive ? step.color.dark : THEME.textPrimary,
                        fontWeight: isActive ? 800 : 500,
                      }}
                    >
                      {item.text}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT-BOTTOM: Live Counters + 408 Complexity Table */}
          <div
            style={{
              flex: 1,
              background: '#FFFFFF',
              border: `1.5px solid ${isSummary ? THEME.rose.border : THEME.border}`,
              borderRadius: 12,
              padding: '9px 12px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 800, color: THEME.textPrimary }}>
                实时统计与 408 必背复杂度
              </span>
              <span style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                408 排序核心指标
              </span>
            </div>

            <div style={{ display: 'flex', gap: 8, margin: '4px 0' }}>
              <div
                style={{
                  flex: 1,
                  background: THEME.cardBg,
                  border: `1px solid ${THEME.border}`,
                  borderRadius: 7,
                  padding: '4px 8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                  比较次数
                </span>
                <span
                  style={{
                    fontFamily: THEME.fontMono,
                    fontSize: 14,
                    fontWeight: 800,
                    color: THEME.sky.dark,
                  }}
                >
                  {step.comparisons}
                </span>
              </div>
              <div
                style={{
                  flex: 1,
                  background: THEME.cardBg,
                  border: `1px solid ${THEME.border}`,
                  borderRadius: 7,
                  padding: '4px 8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                  填坑搬运
                </span>
                <span
                  style={{
                    fontFamily: THEME.fontMono,
                    fontSize: 14,
                    fontWeight: 800,
                    color: THEME.rose.dark,
                  }}
                >
                  {step.moves}
                </span>
              </div>
              <div
                style={{
                  flex: 1,
                  background: THEME.cardBg,
                  border: `1px solid ${THEME.border}`,
                  borderRadius: 7,
                  padding: '4px 8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                  已归位
                </span>
                <span
                  style={{
                    fontFamily: THEME.fontMono,
                    fontSize: 14,
                    fontWeight: 800,
                    color: THEME.emerald.dark,
                  }}
                >
                  {step.fixedIndices.length}/7
                </span>
              </div>
            </div>

            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: 11.4,
              }}
            >
              <thead>
                <tr style={{ background: THEME.surfaceSubtle }}>
                  {['最好 / 平均时间', '最坏时间', '空间复杂度', '稳定性'].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: '5px 4px',
                        textAlign: 'center',
                        color: THEME.textSecondary,
                        fontWeight: 700,
                        borderBottom: `1.5px solid ${THEME.border}`,
                        fontSize: 10.8,
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr style={{ background: isSummary ? THEME.rose.light : '#FFFFFF' }}>
                  <td
                    style={{
                      padding: '7px 4px',
                      textAlign: 'center',
                      fontFamily: THEME.fontMono,
                      fontWeight: 800,
                      color: THEME.emerald.dark,
                    }}
                  >
                    O(n log₂n)
                  </td>
                  <td
                    style={{
                      padding: '7px 4px',
                      textAlign: 'center',
                      fontFamily: THEME.fontMono,
                      fontWeight: 800,
                      color: THEME.rose.dark,
                    }}
                  >
                    O(n²) 有序最慢
                  </td>
                  <td
                    style={{
                      padding: '7px 4px',
                      textAlign: 'center',
                      fontFamily: THEME.fontMono,
                      fontWeight: 800,
                      color: THEME.brand.dark,
                    }}
                  >
                    O(log₂n)~O(n)
                  </td>
                  <td
                    style={{
                      padding: '7px 4px',
                      textAlign: 'center',
                      fontWeight: 800,
                      color: THEME.rose.dark,
                    }}
                  >
                    不稳定 ★
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. BOTTOM FOOTER */}
      <div
        style={{
          marginTop: 10,
          paddingTop: 7,
          borderTop: `1px solid ${THEME.border}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 11.8,
        }}
      >
        <div style={{ color: THEME.textSecondary }}>
          <span style={{ fontWeight: 800, color: THEME.brand.dark }}>
            408 快速排序口诀：
          </span>
          快排挖坑双指针，先右找小填左坑；再左找大填右坑，相遇归位定枢轴
        </div>
        <div
          style={{
            fontFamily: THEME.fontMono,
            fontSize: 11,
            color: THEME.textMuted,
            fontWeight: 600,
          }}
        >
          Remotion · 408 Quicksort
        </div>
      </div>
    </AbsoluteFill>
  );
};

export default QuickSortLesson;
