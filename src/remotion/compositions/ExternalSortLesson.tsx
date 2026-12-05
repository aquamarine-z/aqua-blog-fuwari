import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface ExternalSortLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

const IRIS = {
	bg: "#FFFFFF",
	bgElevated: "#FFFFFF",
	bgSubtle: "rgba(139, 124, 246, 0.05)",
	border: "rgba(0, 0, 0, 0.08)",
	iris: "#7C6AE6",
	irisBright: "#8B7CF6",
	irisSoft: "#9587F2",
	irisGlow: "rgba(139, 124, 246, 0.07)",
	text: "#1F2328",
	textMuted: "#525866",
	textDim: "#8C93A0",
	cyan: "#0284C7",
	cyanSoft: "rgba(2, 132, 199, 0.06)",
	mint: "#059669",
	mintSoft: "rgba(5, 150, 105, 0.06)",
	rose: "#E11D48",
	roseSoft: "rgba(225, 29, 72, 0.06)",
	amber: "#D97706",
	amberSoft: "rgba(217, 119, 6, 0.07)",
} as const;

type PhaseMode = "intro" | "rs" | "loser" | "merge";
type ToneKind = "iris" | "mint" | "amber" | "rose" | "cyan";

interface WaItem {
	val: number;
	frozen: boolean;
}

type RsFlowSpec =
	| { kind: "wa-to-run"; slotIdx: number; val: number; run: 1 | 2 | 3 }
	| { kind: "fi-to-wa"; slotIdx: number; fiIdx: number; val: number; frozen: boolean };

interface RsState {
	inputCursor: number; // 已读到输入流下标 (0..12)
	minimax: number | null;
	wa: Array<WaItem | null>;
	run1: number[];
	run2: number[];
	run3: number[];
	highlightWaSlot?: number;
}

type TreeNodeKey = "leaf0" | "leaf1" | "leaf2" | "leaf3" | "ls2" | "ls3" | "ls1" | "ls0";
type EdgeKey = "leaf0->ls2" | "leaf1->ls2" | "leaf2->ls3" | "leaf3->ls3" | "ls2->ls1" | "ls3->ls1" | "ls1->ls0";

type LoserFlowSpec =
	| { kind: "out"; seg: number; val: number }
	| { kind: "refill"; seg: number; val: number }
	| { kind: "climb"; from: TreeNodeKey; to: TreeNodeKey; label: string; tone: ToneKind };

interface LoserState {
	/** ls[0]=胜者段号, ls[1], ls[2], ls[3]=败者段号 (-1 表示待定) */
	ls: [number, number, number, number];
	/** 4 路归并段当前队首值 (null 表示刚刚输出正在等待下方补入) */
	b: [number | null, number | null, number | null, number | null];
	/** 高亮的败者树节点下标: 0, 1, 2, 3 */
	activeLsIdx?: number;
	/** 高亮的叶子路 s (0..3) */
	activeLeafIdx?: number;
	/** 当前已归并出的有序序列 */
	merged: number[];
	/** 各路其余待读队列（展示在叶子正下方） */
	nextQueues: [number[], number[], number[], number[]];
	/** 写在连接线上的胜者上升数值标注 */
	edgeLabels?: Partial<Record<EdgeKey, { text: string; tone?: ToneKind }>>;
}

interface StepSpec {
	id: string;
	mode: PhaseMode;
	chapterTitle: string;
	badge: string;
	pauseSec: number;
	actionSec: number;
	holdSec?: number;
	tone: ToneKind;
	headline: string;
	reason: string;
	ruleFormula: string;
	statusActionText: string;
	rsBefore?: RsState;
	rsAfter?: RsState;
	rsFlow?: RsFlowSpec;
	loserBefore?: LoserState;
	loserAfter?: LoserState;
	loserFlow?: LoserFlowSpec;
	mergeSubStep?: "buffer" | "dummy" | "tree";
}

const RS_INPUT = [51, 49, 39, 46, 61, 38, 29, 14, 25, 42, 18, 55] as const;

const fmtInf = (v: number | null) => (v === null ? "待补" : v >= 999 ? "+∞" : String(v));

function getTone(tone: ToneKind) {
	switch (tone) {
		case "mint":
			return { fg: IRIS.mint, bg: IRIS.mintSoft };
		case "amber":
			return { fg: IRIS.amber, bg: IRIS.amberSoft };
		case "rose":
			return { fg: IRIS.rose, bg: IRIS.roseSoft };
		case "cyan":
			return { fg: IRIS.cyan, bg: IRIS.cyanSoft };
		default:
			return { fg: IRIS.iris, bg: IRIS.irisGlow };
	}
}

const INITIAL_QUEUES: [number[], number[], number[], number[]] = [
	[15, 24, 31],
	[20, 28, 999],
	[18, 25, 35],
	[22, 30, 40],
];

const RAW_STEPS: StepSpec[] = [
	// ============ 01 宏观两阶段 ============
	{
		id: "intro",
		mode: "intro",
		chapterTitle: "01 外部排序两阶段总览",
		badge: "408 核心架构",
		pauseSec: 2.5,
		actionSec: 2.2,
		tone: "iris",
		headline: "内存装不下大文件时，外部排序分『建初始段』与『k 路归并』两步走",
		reason: "目标：尽量减少昂贵的磁盘读写次数（I/O 次数）。① 用置换-选择排序突破内存限制构造更长的初始归并段；② 用败者树 + 虚段配平实现高效 k 路平衡归并。",
		ruleFormula: "总磁盘 I/O 次数 = 2 × (初始段生成读/写块 + 各趟归并总块数)   [核心减趟数]",
		statusActionText: "架构流程展开",
	},

	// ============ 02 初始化归并段（置换-选择：输出与读入严格拆成两步，一次只动一个数） ============
	{
		id: "rs-init",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "装满工作区 WA",
		pauseSec: 2.2,
		actionSec: 0.9,
		tone: "iris",
		headline: "设内存工作区容量 w = 3：先读入前 3 个数 [51, 49, 39] 装满 WA",
		reason: "如果直接内排分块每段只能长 3；置换-选择每次先选最小数移出到归并段，再从输入流读一个数补入空槽位，平均段长可翻倍至 2w。",
		ruleFormula: "初始态：WA = [ 51, 49, 39 ]，当前输出门槛 MINIMAX = -∞",
		statusActionText: "读入初始 3 数",
		rsBefore: { inputCursor: 0, minimax: null, wa: [null, null, null], run1: [], run2: [], run3: [] },
		rsAfter: {
			inputCursor: 3,
			minimax: null,
			wa: [
				{ val: 51, frozen: false },
				{ val: 49, frozen: false },
				{ val: 39, frozen: false },
			],
			run1: [],
			run2: [],
			run3: [],
		},
	},
	{
		id: "rs-1-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "第1步 · 移出最小 39 到 R1",
		pauseSec: 2.0,
		actionSec: 0.85,
		tone: "mint",
		headline: "先看工作区 WA：在未冻结槽中挑最小数 39，移入归并段 R1 末尾",
		reason: "39 是当前活动最小数，先将其输出到 R1 并刷新门槛 MINIMAX = 39，槽位腾空等待新元素填入。",
		ruleFormula: "选最小 39 → 移入 R1 = [39]，MINIMAX 设为 39，WA 腾出空槽位",
		statusActionText: "39 移入 R1",
		rsBefore: {
			inputCursor: 3,
			minimax: null,
			highlightWaSlot: 2,
			wa: [
				{ val: 51, frozen: false },
				{ val: 49, frozen: false },
				{ val: 39, frozen: false },
			],
			run1: [],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 3,
			minimax: 39,
			highlightWaSlot: 2,
			wa: [{ val: 51, frozen: false }, { val: 49, frozen: false }, null],
			run1: [39],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 2, val: 39, run: 1 },
	},
	{
		id: "rs-1-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "第2步 · 读入 46 填入空槽",
		pauseSec: 2.0,
		actionSec: 0.85,
		tone: "iris",
		headline: "再读入下个元素 46 填入空槽：46 ≥ MINIMAX(39)，保持【活动】！",
		reason: "因为 46 不小于刚刚输出的 39，能顺理成章接在 R1 后输出，所以保留在活动候选中。",
		ruleFormula: "读入 46 ≥ 39 ⇒ 直接补入空槽且【未冻结】",
		statusActionText: "46 补入工作区",
		rsBefore: {
			inputCursor: 3,
			minimax: 39,
			highlightWaSlot: 2,
			wa: [{ val: 51, frozen: false }, { val: 49, frozen: false }, null],
			run1: [39],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 4,
			minimax: 39,
			highlightWaSlot: 2,
			wa: [
				{ val: 51, frozen: false },
				{ val: 49, frozen: false },
				{ val: 46, frozen: false },
			],
			run1: [39],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 2, fiIdx: 3, val: 46, frozen: false },
	},
	{
		id: "rs-2-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "移出最小 46 到 R1",
		pauseSec: 1.9,
		actionSec: 0.85,
		tone: "mint",
		headline: "从 [51, 49, 46] 中选出最小 46 移入 R1，门槛升至 46",
		reason: "46 归入 R1 后，MINIMAX 更新为 46，原槽位再次留空等待读取。",
		ruleFormula: "出最小 46 → R1 = [39, 46]，MINIMAX = 46",
		statusActionText: "46 移入 R1",
		rsBefore: {
			inputCursor: 4,
			minimax: 39,
			highlightWaSlot: 2,
			wa: [
				{ val: 51, frozen: false },
				{ val: 49, frozen: false },
				{ val: 46, frozen: false },
			],
			run1: [39],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 4,
			minimax: 46,
			highlightWaSlot: 2,
			wa: [{ val: 51, frozen: false }, { val: 49, frozen: false }, null],
			run1: [39, 46],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 2, val: 46, run: 1 },
	},
	{
		id: "rs-2-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "读入 61 ≥ 46（活动）",
		pauseSec: 1.9,
		actionSec: 0.85,
		tone: "iris",
		headline: "从输入流读取 61 填入空槽：61 ≥ 46，继续标记为活动候选",
		reason: "61 大于等于门槛 46，可以留在本轮继续参与 R1 的最小值选举。",
		ruleFormula: "读 61 ≥ 46 ⇒ 填入 WA[2]（✓ 活动候选）",
		statusActionText: "61 补入工作区",
		rsBefore: {
			inputCursor: 4,
			minimax: 46,
			highlightWaSlot: 2,
			wa: [{ val: 51, frozen: false }, { val: 49, frozen: false }, null],
			run1: [39, 46],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 5,
			minimax: 46,
			highlightWaSlot: 2,
			wa: [
				{ val: 51, frozen: false },
				{ val: 49, frozen: false },
				{ val: 61, frozen: false },
			],
			run1: [39, 46],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 2, fiIdx: 4, val: 61, frozen: false },
	},
	{
		id: "rs-3-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "移出最小 49 到 R1",
		pauseSec: 1.9,
		actionSec: 0.85,
		tone: "mint",
		headline: "从 [51, 49, 61] 中选出最小 49 移入 R1，MINIMAX 升为 49",
		reason: "49 移出后 R1 已有 3 个元素，中间槽位 WA[1] 腾空。",
		ruleFormula: "出最小 49 → R1 = [39, 46, 49]，MINIMAX = 49",
		statusActionText: "49 移入 R1",
		rsBefore: {
			inputCursor: 5,
			minimax: 46,
			highlightWaSlot: 1,
			wa: [
				{ val: 51, frozen: false },
				{ val: 49, frozen: false },
				{ val: 61, frozen: false },
			],
			run1: [39, 46],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 5,
			minimax: 49,
			highlightWaSlot: 1,
			wa: [{ val: 51, frozen: false }, null, { val: 61, frozen: false }],
			run1: [39, 46, 49],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 1, val: 49, run: 1 },
	},
	{
		id: "rs-3-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "关键冻结 · 38 < 49",
		pauseSec: 2.3,
		actionSec: 0.9,
		tone: "cyan",
		headline: "读入 38 填入空槽：38 < MINIMAX(49)，必须【❄ 冻结】留给下一段！",
		reason: "R1 已经输出到 49，若允许 38 参与 R1 就会破坏升序！因此把它冻结标记在槽内，本段选数时直接跳过它。",
		ruleFormula: "读 38 < 49 ⇒ 冻结 38*（留待下一段，不参与本轮挑选）",
		statusActionText: "38 补入并冻结",
		rsBefore: {
			inputCursor: 5,
			minimax: 49,
			highlightWaSlot: 1,
			wa: [{ val: 51, frozen: false }, null, { val: 61, frozen: false }],
			run1: [39, 46, 49],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 6,
			minimax: 49,
			highlightWaSlot: 1,
			wa: [
				{ val: 51, frozen: false },
				{ val: 38, frozen: true },
				{ val: 61, frozen: false },
			],
			run1: [39, 46, 49],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 1, fiIdx: 5, val: 38, frozen: true },
	},
	{
		id: "rs-4-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "跳过冻结 38* · 移出 51",
		pauseSec: 2.0,
		actionSec: 0.85,
		tone: "mint",
		headline: "只看活动候选 [51, 61]（跳过冻结 38*），选最小 51 移入 R1！",
		reason: "R1 长度达到 4，已经超过内存容量 w=3！MINIMAX 刷新为 51，WA[0] 腾空。",
		ruleFormula: "跳过 38*，出 51 → R1 = [39, 46, 49, 51]（已超内存 3！）",
		statusActionText: "51 移入 R1",
		rsBefore: {
			inputCursor: 6,
			minimax: 49,
			highlightWaSlot: 0,
			wa: [
				{ val: 51, frozen: false },
				{ val: 38, frozen: true },
				{ val: 61, frozen: false },
			],
			run1: [39, 46, 49],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 6,
			minimax: 51,
			highlightWaSlot: 0,
			wa: [null, { val: 38, frozen: true }, { val: 61, frozen: false }],
			run1: [39, 46, 49, 51],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 0, val: 51, run: 1 },
	},
	{
		id: "rs-4-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "读入 29 < 51 → 冻结",
		pauseSec: 2.0,
		actionSec: 0.85,
		tone: "cyan",
		headline: "读入 29 填入 WA[0]：29 < MINIMAX(51)，同样【❄ 冻结】！",
		reason: "此时工作区已有两个冻结槽位（29*、38*），只剩一个活动元素 61。",
		ruleFormula: "读 29 < 51 ⇒ 冻结 29*（已冻结 2 个槽位）",
		statusActionText: "29 补入并冻结",
		rsBefore: {
			inputCursor: 6,
			minimax: 51,
			highlightWaSlot: 0,
			wa: [null, { val: 38, frozen: true }, { val: 61, frozen: false }],
			run1: [39, 46, 49, 51],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 7,
			minimax: 51,
			highlightWaSlot: 0,
			wa: [
				{ val: 29, frozen: true },
				{ val: 38, frozen: true },
				{ val: 61, frozen: false },
			],
			run1: [39, 46, 49, 51],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 0, fiIdx: 6, val: 29, frozen: true },
	},
	{
		id: "rs-5-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "移出最后活动 61 到 R1",
		pauseSec: 2.0,
		actionSec: 0.85,
		tone: "mint",
		headline: "将最后 1 个活动元素 61 移入 R1，R1 长度达到 5！",
		reason: "输出 61 后，当前门槛 MINIMAX 升为 61，WA[2] 腾出空槽等待读入 14。",
		ruleFormula: "出 61 → R1 = [39, 46, 49, 51, 61] (长 5)，MINIMAX = 61",
		statusActionText: "61 移入 R1",
		rsBefore: {
			inputCursor: 7,
			minimax: 51,
			highlightWaSlot: 2,
			wa: [
				{ val: 29, frozen: true },
				{ val: 38, frozen: true },
				{ val: 61, frozen: false },
			],
			run1: [39, 46, 49, 51],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 7,
			minimax: 61,
			highlightWaSlot: 2,
			wa: [{ val: 29, frozen: true }, { val: 38, frozen: true }, null],
			run1: [39, 46, 49, 51, 61],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 2, val: 61, run: 1 },
	},
	{
		id: "rs-5-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "读 14 < 61 → 满冻结！",
		pauseSec: 2.1,
		actionSec: 0.85,
		tone: "amber",
		headline: "读入 14 填入 WA[2]：14 < 61 也冻结 → WA 全满冻结，R1 正式封段！",
		reason: "工作区 3 个槽位 [29*, 38*, 14*] 全部被冻结，再无活动候选，说明第一段 R1 已经结束。",
		ruleFormula: "读 14 < 61 ⇒ WA 全冻结 [29*, 38*, 14*] → 结束 R1",
		statusActionText: "14 冻结触发封段",
		rsBefore: {
			inputCursor: 7,
			minimax: 61,
			highlightWaSlot: 2,
			wa: [{ val: 29, frozen: true }, { val: 38, frozen: true }, null],
			run1: [39, 46, 49, 51, 61],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 8,
			minimax: 61,
			highlightWaSlot: 2,
			wa: [
				{ val: 29, frozen: true },
				{ val: 38, frozen: true },
				{ val: 14, frozen: true },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 2, fiIdx: 7, val: 14, frozen: true },
	},
	{
		id: "rs-unfreeze-1",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "集体解封 · 开启 R2",
		pauseSec: 2.1,
		actionSec: 0.85,
		tone: "iris",
		headline: "将 WA 内冻结元素 [29, 38, 14] 统一解封为活动，并把 MINIMAX 重置为 -∞！",
		reason: "输入流还有 [25, 42, 18, 55] 未读，解封这 3 个槽位后开启第二段 R2 的边出边读！",
		ruleFormula: "解封 WA = [ 29, 38, 14 ]，MINIMAX 归零 -> -∞，开启 R2",
		statusActionText: "解封槽位重启",
		rsBefore: {
			inputCursor: 8,
			minimax: 61,
			wa: [
				{ val: 29, frozen: true },
				{ val: 38, frozen: true },
				{ val: 14, frozen: true },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 8,
			minimax: null,
			wa: [
				{ val: 29, frozen: false },
				{ val: 38, frozen: false },
				{ val: 14, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [],
			run3: [],
		},
	},
	{
		id: "rs-6-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "R2 出最小 14",
		pauseSec: 1.8,
		actionSec: 0.8,
		tone: "mint",
		headline: "第二段 R2 先挑出当前最小 14 移入 R2，WA[2] 腾空，MINIMAX = 14",
		reason: "严格遵循「先移出一个到归并段，再读入一个进空槽」的单步节奏。",
		ruleFormula: "出最小 14 → R2 = [14]，MINIMAX = 14",
		statusActionText: "14 移入 R2",
		rsBefore: {
			inputCursor: 8,
			minimax: null,
			highlightWaSlot: 2,
			wa: [
				{ val: 29, frozen: false },
				{ val: 38, frozen: false },
				{ val: 14, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [],
			run3: [],
		},
		rsAfter: {
			inputCursor: 8,
			minimax: 14,
			highlightWaSlot: 2,
			wa: [{ val: 29, frozen: false }, { val: 38, frozen: false }, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 2, val: 14, run: 2 },
	},
	{
		id: "rs-6-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "读入 25 ≥ 14（活动）",
		pauseSec: 1.8,
		actionSec: 0.8,
		tone: "iris",
		headline: "读入 25 填入 WA[2]：25 ≥ MINIMAX(14)，保持活动继续参与 R2！",
		reason: "新值 25 ≥ 14，直接进入 R2 候选。",
		ruleFormula: "读 25 ≥ 14 ⇒ WA[2] = 25（✓ 活动候选）",
		statusActionText: "25 补入 WA",
		rsBefore: {
			inputCursor: 8,
			minimax: 14,
			highlightWaSlot: 2,
			wa: [{ val: 29, frozen: false }, { val: 38, frozen: false }, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14],
			run3: [],
		},
		rsAfter: {
			inputCursor: 9,
			minimax: 14,
			highlightWaSlot: 2,
			wa: [
				{ val: 29, frozen: false },
				{ val: 38, frozen: false },
				{ val: 25, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [14],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 2, fiIdx: 8, val: 25, frozen: false },
	},
	{
		id: "rs-7-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "R2 出最小 25",
		pauseSec: 1.8,
		actionSec: 0.8,
		tone: "mint",
		headline: "从 [29, 38, 25] 选最小 25 移入 R2，WA[2] 腾空，MINIMAX = 25",
		reason: "R2 增至 [14, 25]。",
		ruleFormula: "出最小 25 → R2 = [14, 25]，MINIMAX = 25",
		statusActionText: "25 移入 R2",
		rsBefore: {
			inputCursor: 9,
			minimax: 14,
			highlightWaSlot: 2,
			wa: [
				{ val: 29, frozen: false },
				{ val: 38, frozen: false },
				{ val: 25, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [14],
			run3: [],
		},
		rsAfter: {
			inputCursor: 9,
			minimax: 25,
			highlightWaSlot: 2,
			wa: [{ val: 29, frozen: false }, { val: 38, frozen: false }, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 2, val: 25, run: 2 },
	},
	{
		id: "rs-7-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "读入 42 ≥ 25（活动）",
		pauseSec: 1.8,
		actionSec: 0.8,
		tone: "iris",
		headline: "读入 42 填入 WA[2]：42 ≥ MINIMAX(25)，继续保持活动！",
		reason: "新值 42 ≥ 25，继续留作 R2 活动候选。",
		ruleFormula: "读 42 ≥ 25 ⇒ WA[2] = 42（✓ 活动候选）",
		statusActionText: "42 补入 WA",
		rsBefore: {
			inputCursor: 9,
			minimax: 25,
			highlightWaSlot: 2,
			wa: [{ val: 29, frozen: false }, { val: 38, frozen: false }, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25],
			run3: [],
		},
		rsAfter: {
			inputCursor: 10,
			minimax: 25,
			highlightWaSlot: 2,
			wa: [
				{ val: 29, frozen: false },
				{ val: 38, frozen: false },
				{ val: 42, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 2, fiIdx: 9, val: 42, frozen: false },
	},
	{
		id: "rs-8-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "R2 出最小 29",
		pauseSec: 1.8,
		actionSec: 0.8,
		tone: "mint",
		headline: "从 [29, 38, 42] 选最小 29 移入 R2，WA[0] 腾空，MINIMAX = 29",
		reason: "R2 更新为 [14, 25, 29]，准备从输入流读取 18。",
		ruleFormula: "出最小 29 → R2 = [14, 25, 29]，MINIMAX = 29",
		statusActionText: "29 移入 R2",
		rsBefore: {
			inputCursor: 10,
			minimax: 25,
			highlightWaSlot: 0,
			wa: [
				{ val: 29, frozen: false },
				{ val: 38, frozen: false },
				{ val: 42, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25],
			run3: [],
		},
		rsAfter: {
			inputCursor: 10,
			minimax: 29,
			highlightWaSlot: 0,
			wa: [null, { val: 38, frozen: false }, { val: 42, frozen: false }],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 0, val: 29, run: 2 },
	},
	{
		id: "rs-8-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "读入 18 < 29 → 冻结",
		pauseSec: 2.0,
		actionSec: 0.85,
		tone: "cyan",
		headline: "读入 18 填入 WA[0]：18 < MINIMAX(29)，再次【❄ 冻结】留给 R3！",
		reason: "18 不能破坏 R2 升序，冻结在 WA[0] 中。",
		ruleFormula: "读 18 < 29 ⇒ 冻结 18*（留给下一段 R3）",
		statusActionText: "18 补入并冻结",
		rsBefore: {
			inputCursor: 10,
			minimax: 29,
			highlightWaSlot: 0,
			wa: [null, { val: 38, frozen: false }, { val: 42, frozen: false }],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29],
			run3: [],
		},
		rsAfter: {
			inputCursor: 11,
			minimax: 29,
			highlightWaSlot: 0,
			wa: [
				{ val: 18, frozen: true },
				{ val: 38, frozen: false },
				{ val: 42, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 0, fiIdx: 10, val: 18, frozen: true },
	},
	{
		id: "rs-9-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "跳过 18* · R2 出 38",
		pauseSec: 1.8,
		actionSec: 0.8,
		tone: "mint",
		headline: "跳过冻结 18*，从 [38, 42] 选最小 38 移入 R2，MINIMAX = 38",
		reason: "R2 增长到 [14, 25, 29, 38]，WA[1] 腾空读取最后一个数 55。",
		ruleFormula: "出最小 38 → R2 = [14, 25, 29, 38]",
		statusActionText: "38 移入 R2",
		rsBefore: {
			inputCursor: 11,
			minimax: 29,
			highlightWaSlot: 1,
			wa: [
				{ val: 18, frozen: true },
				{ val: 38, frozen: false },
				{ val: 42, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29],
			run3: [],
		},
		rsAfter: {
			inputCursor: 11,
			minimax: 38,
			highlightWaSlot: 1,
			wa: [{ val: 18, frozen: true }, null, { val: 42, frozen: false }],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 1, val: 38, run: 2 },
	},
	{
		id: "rs-9-in",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "读末位 55 ≥ 38（活动）",
		pauseSec: 1.9,
		actionSec: 0.8,
		tone: "iris",
		headline: "读入最后一个元素 55 填入 WA[1]：55 ≥ 38 保持活动！输入流已读尽",
		reason: "输入文件 FI 12 个元素已全部读完，工作区里还有 [42, 55] 是活动元素、18* 是冻结元素。",
		ruleFormula: "读 55 ≥ 38 ⇒ WA = [18*, 55, 42]（FI 已空，开始排净活动元素）",
		statusActionText: "55 补入 WA",
		rsBefore: {
			inputCursor: 11,
			minimax: 38,
			highlightWaSlot: 1,
			wa: [{ val: 18, frozen: true }, null, { val: 42, frozen: false }],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38],
			run3: [],
		},
		rsAfter: {
			inputCursor: 12,
			minimax: 38,
			highlightWaSlot: 1,
			wa: [
				{ val: 18, frozen: true },
				{ val: 55, frozen: false },
				{ val: 42, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38],
			run3: [],
		},
		rsFlow: { kind: "fi-to-wa", slotIdx: 1, fiIdx: 11, val: 55, frozen: false },
	},
	{
		id: "rs-10-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "排净活动 · 移出 42",
		pauseSec: 1.8,
		actionSec: 0.8,
		tone: "mint",
		headline: "从剩余活动元素 [55, 42] 中先将较小者 42 移入 R2",
		reason: "因输入流已无新数据，仅依序排出余下的活动元素。",
		ruleFormula: "出最小 42 → R2 = [14, 25, 29, 38, 42]",
		statusActionText: "42 移入 R2",
		rsBefore: {
			inputCursor: 12,
			minimax: 38,
			highlightWaSlot: 2,
			wa: [
				{ val: 18, frozen: true },
				{ val: 55, frozen: false },
				{ val: 42, frozen: false },
			],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38],
			run3: [],
		},
		rsAfter: {
			inputCursor: 12,
			minimax: 42,
			highlightWaSlot: 2,
			wa: [{ val: 18, frozen: true }, { val: 55, frozen: false }, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38, 42],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 2, val: 42, run: 2 },
	},
	{
		id: "rs-11-out",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "排净活动 · 移出 55 (R2长6)",
		pauseSec: 1.9,
		actionSec: 0.8,
		tone: "mint",
		headline: "将最后活动元素 55 移入 R2 → R2 长度达到 6 (= 2w)！",
		reason: "此时工作区内没有活动元素，只剩一个冻结元素 18*，R2 结束。",
		ruleFormula: "出 55 → R2 = [14, 25, 29, 38, 42, 55] (长 6)，仅余冻结 18*",
		statusActionText: "55 移入 R2",
		rsBefore: {
			inputCursor: 12,
			minimax: 42,
			highlightWaSlot: 1,
			wa: [{ val: 18, frozen: true }, { val: 55, frozen: false }, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38, 42],
			run3: [],
		},
		rsAfter: {
			inputCursor: 12,
			minimax: 55,
			highlightWaSlot: 1,
			wa: [{ val: 18, frozen: true }, null, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38, 42, 55],
			run3: [],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 1, val: 55, run: 2 },
	},
	{
		id: "rs-12-finish",
		mode: "rs",
		chapterTitle: "02 初始化归并段（置换-选择）",
		badge: "解封 18* → 生成 R3=[18]",
		pauseSec: 2.1,
		actionSec: 0.9,
		tone: "cyan",
		headline: "解封最后的冻结元素 18 并移入 R3 → 三个不等长初始归并段构造完毕！",
		reason: "仅靠 3 个槽位，就压出了 R1(长5)、R2(长6)、R3(长1)，显著优于常规 3 个一组分 4 段，有效降低后续归并总路数。",
		ruleFormula: "R1=[39,46,49,51,61] (5)  |  R2=[14,25,29,38,42,55] (6)  |  R3=[18] (1)",
		statusActionText: "18 解封入 R3 完成",
		rsBefore: {
			inputCursor: 12,
			minimax: 55,
			highlightWaSlot: 0,
			wa: [{ val: 18, frozen: false }, null, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38, 42, 55],
			run3: [],
		},
		rsAfter: {
			inputCursor: 12,
			minimax: null,
			wa: [null, null, null],
			run1: [39, 46, 49, 51, 61],
			run2: [14, 25, 29, 38, 42, 55],
			run3: [18],
		},
		rsFlow: { kind: "wa-to-run", slotIdx: 0, val: 18, run: 3 },
	},

	// ============ 03 败者树 K路归并（每一步只动 1 次：出队、补入、向上攀爬逐层停顿对比） ============
	{
		id: "ls-init-1a",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "建树1a · 左半区对比留败者",
		pauseSec: 2.3,
		actionSec: 0.95,
		tone: "iris",
		headline: "左半区 段0(10) vs 段1(9)：记住『败者段号留父节点，胜者段号往上传』",
		reason: "10 > 9，所以段0 败了，将败者段号 0 标记留在 ls[2]；胜者段1(9) 沿着左侧树枝向上移动一层。",
		ruleFormula: "段0(10) vs 段1(9) ⇒ 败者 段0 留 ls[2]=0，胜者 段1(9) 升至 ls[2]",
		statusActionText: "左支比完 · 段1(9) ↑",
		loserBefore: {
			ls: [-1, -1, -1, -1],
			b: [10, 9, 12, 16],
			activeLsIdx: 2,
			activeLeafIdx: 0,
			merged: [],
			nextQueues: INITIAL_QUEUES,
		},
		loserAfter: {
			ls: [-1, -1, 0, -1],
			b: [10, 9, 12, 16],
			activeLsIdx: 2,
			merged: [],
			nextQueues: INITIAL_QUEUES,
			edgeLabels: { "leaf1->ls2": { text: "胜 9(段1) ↑", tone: "mint" } },
		},
		loserFlow: { kind: "climb", from: "leaf1", to: "ls2", label: "胜 9(段1) ↑", tone: "mint" },
	},
	{
		id: "ls-init-1b",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "建树1b · 右半区对比留败者",
		pauseSec: 2.2,
		actionSec: 0.95,
		tone: "iris",
		headline: "再看右半区 段2(12) vs 段3(16)：败者『段3』留 ls[3]，胜者段2(12) 上升",
		reason: "16 > 12，故段3 败下阵来留在父节点 ls[3]=3，而胜者段2(12) 沿着右侧树枝往上晋级决赛。",
		ruleFormula: "段2(12) vs 段3(16) ⇒ 败者 段3 留 ls[3]=3，胜者 段2(12) 升至 ls[3]",
		statusActionText: "右支比完 · 段2(12) ↑",
		loserBefore: {
			ls: [-1, -1, 0, -1],
			b: [10, 9, 12, 16],
			activeLsIdx: 3,
			activeLeafIdx: 2,
			merged: [],
			nextQueues: INITIAL_QUEUES,
			edgeLabels: { "leaf1->ls2": { text: "胜 9(段1) ↑", tone: "mint" } },
		},
		loserAfter: {
			ls: [-1, -1, 0, 3],
			b: [10, 9, 12, 16],
			activeLsIdx: 3,
			merged: [],
			nextQueues: INITIAL_QUEUES,
			edgeLabels: {
				"leaf1->ls2": { text: "胜 9(段1) ↑", tone: "mint" },
				"leaf2->ls3": { text: "胜 12(段2) ↑", tone: "iris" },
			},
		},
		loserFlow: { kind: "climb", from: "leaf2", to: "ls3", label: "胜 12(段2) ↑", tone: "iris" },
	},
	{
		id: "ls-init-2a",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "建树2a · 决赛层对比 ls[1]",
		pauseSec: 2.3,
		actionSec: 0.95,
		tone: "amber",
		headline: "决赛层对决：胜者 段1(9) vs 段2(12) → 败者『段2』留 ls[1]",
		reason: "每往上一层先停顿对比：12 > 9，于是败者段2 被标记留在 ls[1]=2，胜者段1(9) 继续往上争冠！",
		ruleFormula: "段1(9) vs 段2(12) ⇒ 败者 段2 留 ls[1]=2，胜者 段1(9) 升至 ls[1]",
		statusActionText: "ls[1] 记败者 段2",
		loserBefore: {
			ls: [-1, -1, 0, 3],
			b: [10, 9, 12, 16],
			activeLsIdx: 1,
			merged: [],
			nextQueues: INITIAL_QUEUES,
			edgeLabels: {
				"leaf1->ls2": { text: "胜 9(段1) ↑", tone: "mint" },
				"leaf2->ls3": { text: "胜 12(段2) ↑", tone: "iris" },
			},
		},
		loserAfter: {
			ls: [-1, 2, 0, 3],
			b: [10, 9, 12, 16],
			activeLsIdx: 1,
			merged: [],
			nextQueues: INITIAL_QUEUES,
			edgeLabels: {
				"ls2->ls1": { text: "胜 9(段1) ↑", tone: "mint" },
				"ls3->ls1": { text: "12(段2) 败", tone: "amber" },
			},
		},
		loserFlow: { kind: "climb", from: "ls2", to: "ls1", label: "胜 9(段1) ↑", tone: "mint" },
	},
	{
		id: "ls-init-2b",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "建树2b · 冠军段号写进 ls[0]",
		pauseSec: 2.2,
		actionSec: 0.9,
		tone: "mint",
		headline: "冠军 段1(9) 往最顶层再移动一格：写入 ls[0] = 段1(9)！",
		reason: "内节点 ls[1..3] 只存失败者段号（2, 0, 3），唯有顶端 ls[0] 记录当前 4 路全局最小冠军段号 1。",
		ruleFormula: "ls[0] = 段1（对应队首 b[1] = 9），初始败者树建树完成！",
		statusActionText: "段1(9) 登顶 ls[0]",
		loserBefore: {
			ls: [-1, 2, 0, 3],
			b: [10, 9, 12, 16],
			activeLsIdx: 1,
			merged: [],
			nextQueues: INITIAL_QUEUES,
			edgeLabels: {
				"ls2->ls1": { text: "胜 9(段1) ↑", tone: "mint" },
			},
		},
		loserAfter: {
			ls: [1, 2, 0, 3],
			b: [10, 9, 12, 16],
			activeLsIdx: 0,
			merged: [],
			nextQueues: INITIAL_QUEUES,
			edgeLabels: {
				"ls2->ls1": { text: "9(段1) ↑", tone: "mint" },
				"ls1->ls0": { text: "冠军 9(段1) ↑", tone: "mint" },
			},
		},
		loserFlow: { kind: "climb", from: "ls1", to: "ls0", label: "冠军 9(段1) ↑", tone: "mint" },
	},
	{
		id: "ls-r1-out",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第1轮① · 冠军 9 飞入输出流",
		pauseSec: 2.1,
		actionSec: 0.85,
		tone: "mint",
		headline: "步骤一：先将冠军 段1(9) 送入右侧归并输出流，叶子 b[1] 腾空等待补充",
		reason: "先看清楚输出动作：9 离开段1 队首写入结果流，此时下方段1 队列的 20 准备替补上去。",
		ruleFormula: "输出 b[ls[0]] = b[1] = 9 → b[1] 变为待补状态",
		statusActionText: "输出 9 到右栏",
		loserBefore: {
			ls: [1, 2, 0, 3],
			b: [10, 9, 12, 16],
			activeLsIdx: 0,
			activeLeafIdx: 1,
			merged: [],
			nextQueues: INITIAL_QUEUES,
		},
		loserAfter: {
			ls: [1, 2, 0, 3],
			b: [10, null, 12, 16],
			activeLeafIdx: 1,
			merged: [9],
			nextQueues: INITIAL_QUEUES,
		},
		loserFlow: { kind: "out", seg: 1, val: 9 },
	},
	{
		id: "ls-r1-in",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第1轮② · 下方队列 20 ↑ 进叶子",
		pauseSec: 2.1,
		actionSec: 0.85,
		tone: "iris",
		headline: "步骤二：从段1 下方的待读队列取出队首 20，上浮填进空叶子 b[1]",
		reason: "数据从下方待读区补入叶子槽 b[1]，随后它只沿自己的父节点往上比，完全不碰右半区 ls[3]！",
		ruleFormula: "b[1] ← 队列首元素 20（接下来从 leaf1 开始往上调整）",
		statusActionText: "队列 20 ↑ 进 b[1]",
		loserBefore: {
			ls: [1, 2, 0, 3],
			b: [10, null, 12, 16],
			activeLeafIdx: 1,
			merged: [9],
			nextQueues: INITIAL_QUEUES,
		},
		loserAfter: {
			ls: [1, 2, 0, 3],
			b: [10, 20, 12, 16],
			activeLeafIdx: 1,
			merged: [9],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
		},
		loserFlow: { kind: "refill", seg: 1, val: 20 },
	},
	{
		id: "ls-r1-cmp1",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第1轮③ · 上移至 ls[2] 对比",
		pauseSec: 2.4,
		actionSec: 0.95,
		tone: "amber",
		headline: "上移 1 层到达父节点 ls[2]=段0(10)：停顿对比 20 > 10，段1 败了！",
		reason: "新值段1(20) 输给了存在 ls[2] 的旧败者段0(10)：于是把新败者『段1』写进 ls[2]，同时把『段0(10)』换作新胜者！",
		ruleFormula: "s=段1(20) vs ls[2]=段0(10)：20>10 ⇒ ls[2]改标段1，胜者换为 段0(10)",
		statusActionText: "段1留 ls[2] · 换段0胜",
		loserBefore: {
			ls: [1, 2, 0, 3],
			b: [10, 20, 12, 16],
			activeLsIdx: 2,
			activeLeafIdx: 1,
			merged: [9],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
		},
		loserAfter: {
			ls: [1, 2, 1, 3],
			b: [10, 20, 12, 16],
			activeLsIdx: 2,
			merged: [9],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"leaf1->ls2": { text: "20(段1)败留", tone: "amber" },
				"ls2->ls1": { text: "换胜 10(段0) ↑", tone: "mint" },
			},
		},
		loserFlow: { kind: "climb", from: "leaf1", to: "ls2", label: "20(段1)对比 ↑", tone: "amber" },
	},
	{
		id: "ls-r1-cmp2",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第1轮④ · 再上移至 ls[1] 对比",
		pauseSec: 2.4,
		actionSec: 0.95,
		tone: "mint",
		headline: "继续上移 1 层到达 ls[1]=段2(12)：停顿对比 段0(10) < 12，段0 获胜！",
		reason: "刚才在 ls[2] 胜出的段0(10) 爬升到 ls[1]，比过原本存着的段2(12)！所以 ls[1] 继续保留败者段2，段0(10) 赢得决赛。",
		ruleFormula: "s=段0(10) vs ls[1]=段2(12)：10<12 ⇒ ls[1]仍为段2，胜者仍是 段0(10)",
		statusActionText: "段0(10) ↑ 胜过 ls[1]",
		loserBefore: {
			ls: [1, 2, 1, 3],
			b: [10, 20, 12, 16],
			activeLsIdx: 1,
			merged: [9],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"ls2->ls1": { text: "胜 10(段0) ↑", tone: "mint" },
			},
		},
		loserAfter: {
			ls: [1, 2, 1, 3],
			b: [10, 20, 12, 16],
			activeLsIdx: 1,
			merged: [9],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"ls2->ls1": { text: "10(段0) ↑", tone: "mint" },
				"ls1->ls0": { text: "胜 10(段0) ↑", tone: "mint" },
			},
		},
		loserFlow: { kind: "climb", from: "ls2", to: "ls1", label: "胜 10(段0) ↑", tone: "mint" },
	},
	{
		id: "ls-r1-win",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第1轮⑤ · 新冠军 段0(10) 登顶",
		pauseSec: 2.1,
		actionSec: 0.9,
		tone: "mint",
		headline: "最终写回顶层 ls[0] = 段0(10)！全程仅比了 log₂4 = 2 次",
		reason: "无需看右半区 ls[3]=段3(16)，单线向上停顿 2 次即完成全树重构，下个确定输出 10。",
		ruleFormula: "ls[0] ← 胜者 段0（值 10），准备进入下一轮输出 10",
		statusActionText: "段0(10) 写回 ls[0]",
		loserBefore: {
			ls: [1, 2, 1, 3],
			b: [10, 20, 12, 16],
			activeLsIdx: 1,
			merged: [9],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"ls1->ls0": { text: "胜 10(段0) ↑", tone: "mint" },
			},
		},
		loserAfter: {
			ls: [0, 2, 1, 3],
			b: [10, 20, 12, 16],
			activeLsIdx: 0,
			merged: [9],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"ls1->ls0": { text: "冠军 10(段0)", tone: "mint" },
			},
		},
		loserFlow: { kind: "climb", from: "ls1", to: "ls0", label: "冠军 10(段0) ↑", tone: "mint" },
	},
	{
		id: "ls-r2-out",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第2轮① · 冠军 10 飞入输出流",
		pauseSec: 2.1,
		actionSec: 0.85,
		tone: "mint",
		headline: "第 2 轮步骤一：输出冠军 段0(10) 到右栏，叶子 b[0] 腾空",
		reason: "将当前最小 10 送入有序输出流 [9, 10]，下方段0 的 15 准备替补进叶。",
		ruleFormula: "输出 b[ls[0]] = b[0] = 10 → b[0] 腾空待补",
		statusActionText: "输出 10 到右栏",
		loserBefore: {
			ls: [0, 2, 1, 3],
			b: [10, 20, 12, 16],
			activeLsIdx: 0,
			activeLeafIdx: 0,
			merged: [9],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
		},
		loserAfter: {
			ls: [0, 2, 1, 3],
			b: [null, 20, 12, 16],
			activeLeafIdx: 0,
			merged: [9, 10],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
		},
		loserFlow: { kind: "out", seg: 0, val: 10 },
	},
	{
		id: "ls-r2-in",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第2轮② · 下方队列 15 ↑ 进叶子",
		pauseSec: 2.1,
		actionSec: 0.85,
		tone: "iris",
		headline: "步骤二：从段0 下方队列取 15 上浮补入 b[0]，准备沿左路径调整",
		reason: "下方待读队列中的 15 补进 b[0]，若某段队空则补哨兵 +∞。",
		ruleFormula: "b[0] ← 队列首元素 15（接下来对比 parent = ls[2]）",
		statusActionText: "队列 15 ↑ 进 b[0]",
		loserBefore: {
			ls: [0, 2, 1, 3],
			b: [null, 20, 12, 16],
			activeLeafIdx: 0,
			merged: [9, 10],
			nextQueues: [
				[15, 24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
		},
		loserAfter: {
			ls: [0, 2, 1, 3],
			b: [15, 20, 12, 16],
			activeLeafIdx: 0,
			merged: [9, 10],
			nextQueues: [
				[24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
		},
		loserFlow: { kind: "refill", seg: 0, val: 15 },
	},
	{
		id: "ls-r2-cmp1",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第2轮③ · 上移至 ls[2] 对比",
		pauseSec: 2.4,
		actionSec: 0.95,
		tone: "iris",
		headline: "上移 1 层到 ls[2]=段1(20)：停顿对比 15 < 20，段0(15) 赢过 ls[2]！",
		reason: "15 比 ls[2] 存着的败者段1(20) 小，因此 ls[2] 仍留『段1』不变，段0(15) 作为胜者继续往上走一格！",
		ruleFormula: "s=段0(15) vs ls[2]=段1(20)：15<20 ⇒ ls[2]不变，段0(15) ↑",
		statusActionText: "段0(15) ↑ 胜过 ls[2]",
		loserBefore: {
			ls: [0, 2, 1, 3],
			b: [15, 20, 12, 16],
			activeLsIdx: 2,
			activeLeafIdx: 0,
			merged: [9, 10],
			nextQueues: [
				[24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
		},
		loserAfter: {
			ls: [0, 2, 1, 3],
			b: [15, 20, 12, 16],
			activeLsIdx: 2,
			merged: [9, 10],
			nextQueues: [
				[24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"leaf0->ls2": { text: "胜 15(段0) ↑", tone: "iris" },
				"ls2->ls1": { text: "15(段0) ↑", tone: "iris" },
			},
		},
		loserFlow: { kind: "climb", from: "leaf0", to: "ls2", label: "胜 15(段0) ↑", tone: "iris" },
	},
	{
		id: "ls-r2-cmp2",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第2轮④ · 再上移至 ls[1] 对比",
		pauseSec: 2.4,
		actionSec: 0.95,
		tone: "amber",
		headline: "上移到达 ls[1]=段2(12)：停顿对比 15 > 12，段0 败了留守 ls[1]！",
		reason: "段0(15) 赢过 ls[2] 却败给了 ls[1] 存的段2(12)：于是把新败者『段0』留在 ls[1]=0，换下『段2(12)』作为最终胜者！",
		ruleFormula: "s=段0(15) vs ls[1]=段2(12)：15>12 ⇒ ls[1]改标段0，换段2(12) ↑",
		statusActionText: "段0留 ls[1] · 换段2胜",
		loserBefore: {
			ls: [0, 2, 1, 3],
			b: [15, 20, 12, 16],
			activeLsIdx: 1,
			merged: [9, 10],
			nextQueues: [
				[24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"ls2->ls1": { text: "15(段0) ↑", tone: "iris" },
			},
		},
		loserAfter: {
			ls: [0, 0, 1, 3],
			b: [15, 20, 12, 16],
			activeLsIdx: 1,
			merged: [9, 10],
			nextQueues: [
				[24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"ls2->ls1": { text: "15(段0)败留", tone: "amber" },
				"ls1->ls0": { text: "换胜 12(段2) ↑", tone: "mint" },
			},
		},
		loserFlow: { kind: "climb", from: "ls2", to: "ls1", label: "15(段0)比 ls[1]", tone: "amber" },
	},
	{
		id: "ls-r2-win",
		mode: "loser",
		chapterTitle: "03 败者树 k 路归并（k=4）",
		badge: "第2轮⑤ · 新冠军 段2(12) 登顶",
		pauseSec: 2.3,
		actionSec: 0.9,
		tone: "mint",
		headline: "最终把胜者 段2(12) 写入 ls[0] = 2！下轮即输出 12（队空填 +∞ 收尾）",
		reason: "归并持续循环「输出冠军 → 队列补进叶 → 每上移 1 层停顿对比 1 次」；当某个段读空后填入哨兵 +∞，直到 b[ls[0]] == +∞ 即完成全部归并！",
		ruleFormula: "ls[0] = 段2(值12)；若某段读空填入 +∞，当 b[ls[0]] == +∞ 时归并结束",
		statusActionText: "段2(12) 写回 ls[0]",
		loserBefore: {
			ls: [0, 0, 1, 3],
			b: [15, 20, 12, 16],
			activeLsIdx: 1,
			merged: [9, 10],
			nextQueues: [
				[24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"ls1->ls0": { text: "换胜 12(段2) ↑", tone: "mint" },
			},
		},
		loserAfter: {
			ls: [2, 0, 1, 3],
			b: [15, 20, 12, 16],
			activeLsIdx: 0,
			merged: [9, 10],
			nextQueues: [
				[24, 31],
				[28, 999],
				[18, 25, 35],
				[22, 30, 40],
			],
			edgeLabels: {
				"ls1->ls0": { text: "冠军 12(段2)", tone: "mint" },
			},
		},
		loserFlow: { kind: "climb", from: "ls1", to: "ls0", label: "冠军 12(段2) ↑", tone: "mint" },
	},

	// ============ 04 外部多路归并全操作 & 虚段最佳树 ============
	{
		id: "ext-buffer",
		mode: "merge",
		chapterTitle: "04 外部归并操作与最佳树",
		badge: "内存缓冲区流转操作",
		pauseSec: 2.4,
		actionSec: 1.8,
		tone: "cyan",
		mergeSubStep: "buffer",
		headline: "外部归并怎么实际读写磁盘？需开 k 个输入缓冲区 + 1 个输出缓冲区",
		reason: "① 每个输入缓冲区对应磁盘 1 个归并段，耗空时向磁盘批读 1 块；② 败者树每次选出最小放入输出缓冲区；③ 输出缓冲区满 1 块后整块刷写回磁盘！",
		ruleFormula: "内存固定配比：k 个 InputBuffer + 败者树 ls[0..k-1] + 1 个 OutputBuffer",
		statusActionText: "展示缓冲区读写流",
	},
	{
		id: "ext-dummy",
		mode: "merge",
		chapterTitle: "04 外部归并操作与最佳树",
		badge: "408 必考 · 补虚段 0",
		pauseSec: 2.7,
		actionSec: 1.8,
		tone: "amber",
		mergeSubStep: "dummy",
		headline: "归并段数不够配平 k 路树怎么办？必须先补『虚段(长度 0)』消除非满节点！",
		reason: "例：k=3 路归并，有 4 个初始段长 [2, 3, 5, 8]。因 (4-1) mod (3-1) = 1 ≠ 0，必须补足 u = (3-1) - 1 = 1 个长度为 0 的虚段，才能构造带权路径最小的最佳归并树！",
		ruleFormula: "判虚段公式：若 (N₀-1)%(k-1) ≠ 0，需补虚段数 u = (k-1) - (N₀-1)%(k-1) = 1",
		statusActionText: "公式计算并补入虚段 0",
	},
	{
		id: "ext-tree",
		mode: "merge",
		chapterTitle: "04 外部归并操作与最佳树",
		badge: "最佳 k 路归并树 + I/O 速算",
		pauseSec: 2.5,
		actionSec: 2.4,
		tone: "mint",
		mergeSubStep: "tree",
		headline: "贪心构造哈夫曼式 k 叉树：最小 3 段 [0, 2, 3] 先合并为 5，再合 [5, 5, 8] -> 18",
		reason: "虚段 0 放在最底层不产生实际磁盘读写！总带权路径长度 WPL = 5 + 18 = 23 块；因此归并阶段总磁盘读+写次数 = 2 × WPL = 46 块（达到理论最小）！",
		ruleFormula: "WPL = (0+2+3)×2 + (5+8)×1 = 23 块   =>   归并总 I/O = 2 × WPL = 46 次读写",
		statusActionText: "完成 3 路最佳树归并",
	},
];

interface BuiltStep extends StepSpec {
	startFrame: number;
	actionStartFrame: number;
	actionEndFrame: number;
	endFrame: number;
}

function buildTimeline(fps: number): {
	steps: BuiltStep[];
	totalFrames: number;
} {
	const steps: BuiltStep[] = [];
	let cursor = 0;
	for (const spec of RAW_STEPS) {
		const pauseFrames = Math.round(spec.pauseSec * fps);
		const actionFrames = Math.round(spec.actionSec * fps);
		const holdFrames = Math.round((spec.holdSec ?? (spec.mode === "loser" ? 1.5 : 0)) * fps);
		const startFrame = cursor;
		const actionStartFrame = cursor + pauseFrames;
		const actionEndFrame = actionStartFrame + actionFrames;
		const endFrame = actionEndFrame + holdFrames;
		steps.push({ ...spec, startFrame, actionStartFrame, actionEndFrame, endFrame });
		cursor = endFrame;
	}
	return { steps, totalFrames: cursor };
}

export default function ExternalSortLesson({
	lessonTitle = "外部排序全解（置换-选择 · 败者树 · 最佳归并）",
}: ExternalSortLessonProps) {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	const { steps, totalFrames } = React.useMemo(() => buildTimeline(fps), [fps]);

	let stepIndex = steps.length - 1;
	for (let i = 0; i < steps.length; i++) {
		if (frame < steps[i].endFrame) {
			stepIndex = i;
			break;
		}
	}

	const currentStep = steps[stepIndex];
	const isInPause = frame < currentStep.actionStartFrame;

	const stepSpring = spring({
		frame: Math.max(0, frame - currentStep.startFrame),
		fps,
		config: { damping: 18, stiffness: 150, mass: 0.7 },
	});

	const rawActionProgress = interpolate(
		frame,
		[currentStep.actionStartFrame, currentStep.actionEndFrame],
		[0, 1],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		},
	);

	const easedAction = interpolate(rawActionProgress, [0, 0.86], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: Easing.bezier(0.22, 1, 0.36, 1),
	});

	const tone = getTone(currentStep.tone);
	const statusText = isInPause
		? "先看规则 · 思考中"
		: frame < currentStep.actionEndFrame
			? currentStep.statusActionText
			: "本步完成 · 请对照";

	// 停顿看 Before，动作过半切换到 After
	const showAfter = !isInPause && rawActionProgress >= 0.52;
	const rsState = showAfter ? currentStep.rsAfter : currentStep.rsBefore;
	const lsState = showAfter ? currentStep.loserAfter : currentStep.loserBefore;

	return (
		<AbsoluteFill
			style={{
				backgroundColor: IRIS.bg,
				color: IRIS.text,
				userSelect: "none",
				WebkitUserSelect: "none",
				fontFamily:
					"'Roboto', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
				padding: "24px 56px 20px",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
			}}
		>
			{/* HeaderBar（无框开放设计，贴合 Fuwari 博客极简标题条） */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div
						style={{
							width: 4,
							height: 28,
							borderRadius: 999,
							backgroundColor: IRIS.irisBright,
						}}
					/>
					<div>
						<div
							style={{
								fontSize: 25,
								fontWeight: 800,
								letterSpacing: -0.4,
								color: IRIS.text,
							}}
						>
							{lessonTitle}
						</div>
						<div style={{ fontSize: 13.5, color: IRIS.textMuted }}>
							408 数据结构 · 第八章 排序 · 磁盘外存 I/O 优化核心三大件
						</div>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<span style={{ fontSize: 13.5, fontWeight: 700, color: IRIS.iris }}>
						{currentStep.chapterTitle}
					</span>
					<span style={{ color: IRIS.border }}>·</span>
					<span
						style={{
							fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
							fontSize: 13,
							color: IRIS.textDim,
						}}
					>
						{Math.round(frame)}/{totalFrames}f
					</span>
				</div>
			</div>

			{/* ExplanationZone（开放式左竖线，无白卡嵌套） */}
			<div
				style={{
					opacity: interpolate(stepSpring, [0, 1], [0.45, 1], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					}),
					translate: `0px ${interpolate(stepSpring, [0, 1], [6, 0], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					})}px`,
					borderLeft: `3.5px solid ${isInPause ? IRIS.irisBright : tone.fg}`,
					padding: "2px 0 2px 18px",
					display: "flex",
					flexDirection: "column",
					gap: 6,
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 12,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
						<span
							style={{
								padding: "2px 10px",
								borderRadius: 999,
								backgroundColor: tone.bg,
								color: tone.fg,
								fontSize: 12.5,
								fontWeight: 700,
							}}
						>
							{currentStep.badge}
						</span>
						<span
							style={{
								fontSize: 19.5,
								fontWeight: 800,
								color: IRIS.text,
								letterSpacing: -0.2,
							}}
						>
							{currentStep.headline}
						</span>
					</div>

					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 6,
							fontSize: 13,
							fontWeight: 700,
							color: isInPause ? IRIS.iris : IRIS.mint,
							whiteSpace: "nowrap",
						}}
					>
						<span
							style={{
								width: 7,
								height: 7,
								borderRadius: 999,
								backgroundColor: isInPause ? IRIS.iris : IRIS.mint,
							}}
						/>
						{statusText}
					</div>
				</div>

				<div style={{ fontSize: 15, lineHeight: 1.48, color: IRIS.textMuted }}>
					{currentStep.reason}
				</div>

				<div
					style={{
						fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
						fontSize: 14,
						fontWeight: 700,
						color: IRIS.iris,
					}}
				>
					{currentStep.ruleFormula}
				</div>
			</div>

			{/* 主舞台区域（按模式切换开放式可视化） */}
			<div style={{ position: "relative", width: 1168, height: 356 }}>
				{/* RS 单步纯数字飞行过渡（要么只从 WA -> Run，要么只从 FI -> WA） */}
				{currentStep.mode === "rs" && !isInPause && currentStep.rsFlow && (() => {
					const rf = currentStep.rsFlow;
					const waX = 202 + rf.slotIdx * 162 + 70;
					const waY = 160;
					const t = interpolate(rawActionProgress, [0, 0.72], [0, 1], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
						easing: Easing.bezier(0.22, 1, 0.36, 1),
					});
					const op = interpolate(rawActionProgress, [0, 0.1, 0.54, 0.74], [0, 1, 1, 0], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					});
					if (op <= 0.01) return null;

					if (rf.kind === "wa-to-run") {
						const bef = currentStep.rsBefore;
						const baseLeft = rf.run === 1 ? 14 : rf.run === 2 ? 460 : 968;
						const runLen =
							rf.run === 1
								? bef?.run1.length ?? 0
								: rf.run === 2
									? bef?.run2.length ?? 0
									: bef?.run3.length ?? 0;
						const destX = baseLeft + runLen * 36 + 16;
						const destY = 312;
						return (
							<div
								style={{
									position: "absolute",
									left: interpolate(t, [0, 1], [waX, destX]),
									top: interpolate(t, [0, 1], [waY, destY]),
									transform: "translate(-50%, -50%)",
									opacity: op,
									fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
									fontSize: 25,
									fontWeight: 900,
									color: rf.run === 1 ? IRIS.mint : rf.run === 2 ? IRIS.iris : IRIS.cyan,
									textShadow: "0 2px 8px rgba(255,255,255,0.98)",
									pointerEvents: "none",
									zIndex: 9,
								}}
							>
								{rf.val}
							</div>
						);
					}

					const fiX = 166 + rf.fiIdx * 82 + 34;
					const fiY = 30;
					return (
						<div
							style={{
								position: "absolute",
								left: interpolate(t, [0, 1], [fiX, waX]),
								top: interpolate(t, [0, 1], [fiY, waY]),
								transform: "translate(-50%, -50%)",
								opacity: op,
								fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
								fontSize: 25,
								fontWeight: 900,
								color: rf.frozen ? IRIS.cyan : IRIS.iris,
								textShadow: "0 2px 8px rgba(255,255,255,0.98)",
								pointerEvents: "none",
								zIndex: 9,
							}}
						>
							{rf.val}
						</div>
					);
				})()}

				{/* === 模式 1：两阶段总览 === */}
				{currentStep.mode === "intro" && (
					<div
						style={{
							width: 1168,
							height: 356,
							display: "grid",
							gridTemplateColumns: "1fr 40px 1fr",
							alignItems: "center",
							gap: 12,
							opacity: Math.max(0.35, isInPause ? 0.5 : easedAction),
						}}
					>
						<div style={{ borderLeft: `3px solid ${IRIS.iris}`, padding: "12px 20px" }}>
							<div style={{ fontSize: 13, fontWeight: 800, color: IRIS.iris }}>
								STAGE 1 · 初始化归并段（生成 r 个有序子段）
							</div>
							<div style={{ fontSize: 22, fontWeight: 900, color: IRIS.text, marginTop: 6 }}>
								置换-选择排序（WA 容量 w）
							</div>
							<div style={{ fontSize: 14.5, color: IRIS.textMuted, marginTop: 10, lineHeight: 1.6 }}>
								• 选 WA 最小活动元素输出 → 记录 MINIMAX 门槛
								<br />• 读入新元素若 &lt; MINIMAX 则【冻结】归下一段
								<br />• 平均产出长度为 <strong style={{ color: IRIS.iris }}>2w</strong>（减少后续归并段数 r）
							</div>
						</div>

						<div style={{ fontSize: 28, fontWeight: 900, color: IRIS.irisBright, textAlign: "center" }}>
							→
						</div>

						<div style={{ borderLeft: `3px solid ${IRIS.mint}`, padding: "12px 20px" }}>
							<div style={{ fontSize: 13, fontWeight: 800, color: IRIS.mint }}>
								STAGE 2 · 多路平衡归并（合成为完整有序文件）
							</div>
							<div style={{ fontSize: 22, fontWeight: 900, color: IRIS.text, marginTop: 6 }}>
								k 路败者树 + 最佳归并树
							</div>
							<div style={{ fontSize: 14.5, color: IRIS.textMuted, marginTop: 10, lineHeight: 1.6 }}>
								• 败者树每次重构只比较 <strong style={{ color: IRIS.mint }}>⌈log₂k⌉</strong> 次（不看兄弟子树）
								<br />• 需配平 k 个输入缓冲区 + 1 个输出缓冲区
								<br />• 若段数不满则先补【虚段 0】，使总读写 I/O 最小
							</div>
						</div>
					</div>
				)}

				{/* === 模式 2：置换-选择排序 === */}
				{currentStep.mode === "rs" && rsState && (
					<div
						style={{
							width: 1168,
							height: 356,
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
							paddingTop: 6,
						}}
					>
						{/* 顶部：磁盘输入流 FI（12个乱序元素） */}
						<div style={{ display: "flex", alignItems: "center", gap: 16 }}>
							<div style={{ width: 150, flexShrink: 0 }}>
								<div style={{ fontSize: 14, fontWeight: 800, color: IRIS.text }}>
									磁盘输入流 FI
								</div>
								<div style={{ fontSize: 11.5, color: IRIS.textDim }}>
									已读 {rsState.inputCursor} / {RS_INPUT.length}
								</div>
							</div>
							<div style={{ display: "flex", alignItems: "center", gap: 14 }}>
								{RS_INPUT.map((val, idx) => {
									const readDone = idx < rsState.inputCursor;
									const isNext = idx === rsState.inputCursor;
									return (
										<div
											key={idx}
											style={{
												width: 68,
												height: 44,
												borderBottom: `1.5px solid ${
													isNext ? IRIS.irisBright : "rgba(0, 0, 0, 0.10)"
												}`,
												backgroundColor: isNext ? IRIS.irisGlow : "transparent",
												borderRadius: isNext ? 6 : 0,
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
												opacity: readDone ? 0.25 : 1,
											}}
										>
											<span
												style={{
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: 21,
													fontWeight: 900,
													color: isNext ? IRIS.iris : IRIS.text,
												}}
											>
												{val}
											</span>
										</div>
									);
								})}
							</div>
						</div>

						{/* 中部：内存工作区 WA (w = 3) + MINIMAX 门槛 */}
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 32,
								borderTop: `1px solid ${IRIS.border}`,
								borderBottom: `1px solid ${IRIS.border}`,
								padding: "16px 0",
							}}
						>
							<div style={{ width: 170 }}>
								<div style={{ fontSize: 14, fontWeight: 800, color: IRIS.iris }}>
									内存工作区 WA (w=3)
								</div>
								<div style={{ fontSize: 12, color: IRIS.textMuted, marginTop: 3 }}>
									当前门槛 MINIMAX ={" "}
									<strong style={{ color: IRIS.rose }}>
										{rsState.minimax === null ? "-∞" : rsState.minimax}
									</strong>
								</div>
							</div>

							<div style={{ display: "flex", alignItems: "center", gap: 22 }}>
								{[0, 1, 2].map((slotIdx) => {
									const item = rsState.wa[slotIdx];
									const isHi = rsState.highlightWaSlot === slotIdx;
									return (
										<div
											key={slotIdx}
											style={{
												width: 140,
												height: 74,
												borderRadius: 6,
												borderBottom: `1.5px solid ${
													!item
														? isHi
															? IRIS.irisBright
															: IRIS.border
														: item.frozen
															? IRIS.cyan
															: isHi
																? tone.fg
																: "rgba(0, 0, 0, 0.12)"
												}`,
												backgroundColor: !item
													? isHi
														? IRIS.irisGlow
														: "transparent"
													: item.frozen
														? IRIS.cyanSoft
														: isHi
															? tone.bg
															: "transparent",
												display: "flex",
												flexDirection: "column",
												alignItems: "center",
												justifyContent: "center",
												gap: 2,
											}}
										>
											{item ? (
												<>
													<span
														style={{
															fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
															fontSize: 27,
															fontWeight: 900,
															color: item.frozen ? IRIS.cyan : IRIS.text,
														}}
													>
														{item.val}
													</span>
													<span
														style={{
															fontSize: 11,
															fontWeight: 800,
															color: item.frozen ? IRIS.cyan : IRIS.mint,
														}}
													>
														{item.frozen ? "❄ 已冻结 (归下段)" : "✓ 活动候选"}
													</span>
												</>
											) : (
												<span style={{ fontSize: 13, fontWeight: 700, color: isHi ? IRIS.iris : IRIS.textDim }}>
													空槽位
												</span>
											)}
										</div>
									);
								})}
							</div>

							<div style={{ flex: 1, fontSize: 13.5, color: IRIS.textMuted, lineHeight: 1.55 }}>
								步骤节奏：① 挑最小 <strong style={{ color: IRIS.mint }}>✓ 活动候选</strong> 移出并立门槛；
								<br />② 从 FI 读 1 数补入空槽（<strong>&lt; MINIMAX</strong> 则 <strong style={{ color: IRIS.cyan }}>❄ 冻结</strong>）。
							</div>
						</div>

						{/* 底部：生成的 3 个不等长初始归并段 R1 / R2 / R3 */}
						<div style={{ display: "grid", gridTemplateColumns: "1.15fr 1.35fr 0.5fr", gap: 22 }}>
							<div style={{ borderLeft: `3px solid ${IRIS.mint}`, paddingLeft: 12 }}>
								<div style={{ fontSize: 13, fontWeight: 800, color: IRIS.mint }}>
									初始归并段 R1（长 5 &gt; 内存 3）
								</div>
								<div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 6, height: 32 }}>
									{rsState.run1.length === 0 ? (
										<span style={{ fontSize: 13, color: IRIS.textDim }}>等待输出…</span>
									) : (
										rsState.run1.map((v, i) => (
											<span
												key={i}
												style={{
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: 22,
													fontWeight: 900,
													color: IRIS.text,
												}}
											>
												{v}
											</span>
										))
									)}
								</div>
							</div>

							<div style={{ borderLeft: `3px solid ${IRIS.irisBright}`, paddingLeft: 12 }}>
								<div style={{ fontSize: 13, fontWeight: 800, color: IRIS.iris }}>
									初始归并段 R2（长 6 = 2w 均值）
								</div>
								<div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 6, height: 32 }}>
									{rsState.run2.length === 0 ? (
										<span style={{ fontSize: 13, color: IRIS.textDim }}>等待全冻结解封…</span>
									) : (
										rsState.run2.map((v, i) => (
											<span
												key={i}
												style={{
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: 22,
													fontWeight: 900,
													color: IRIS.iris,
												}}
											>
												{v}
											</span>
										))
									)}
								</div>
							</div>

							<div style={{ borderLeft: `3px solid ${IRIS.cyan}`, paddingLeft: 12 }}>
								<div style={{ fontSize: 13, fontWeight: 800, color: IRIS.cyan }}>
									初始归并段 R3
								</div>
								<div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 6, height: 32 }}>
									{rsState.run3.length === 0 ? (
										<span style={{ fontSize: 13, color: IRIS.textDim }}>待 18* 解封…</span>
									) : (
										rsState.run3.map((v, i) => (
											<span
												key={i}
												style={{
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: 22,
													fontWeight: 900,
													color: IRIS.cyan,
												}}
											>
												{v}
											</span>
										))
									)}
								</div>
							</div>
						</div>
					</div>
				)}

				{/* === 模式 3：败者树 4 路归并（充分利用纵向空间 + 连线上标明上升胜者 + 单步停顿） === */}
				{currentStep.mode === "loser" && lsState && (() => {
					const NODE_COORDS: Record<TreeNodeKey, { x: number; y: number }> = {
						ls0: { x: 375, y: 20 },
						ls1: { x: 375, y: 94 },
						ls2: { x: 195, y: 178 },
						ls3: { x: 555, y: 178 },
						leaf0: { x: 105, y: 266 },
						leaf1: { x: 285, y: 266 },
						leaf2: { x: 465, y: 266 },
						leaf3: { x: 645, y: 266 },
					};
					const EDGE_MIDS: Record<EdgeKey, { x: number; y: number }> = {
						"ls1->ls0": { x: 375, y: 57 },
						"ls2->ls1": { x: 285, y: 136 },
						"ls3->ls1": { x: 465, y: 136 },
						"leaf0->ls2": { x: 150, y: 221 },
						"leaf1->ls2": { x: 240, y: 221 },
						"leaf2->ls3": { x: 510, y: 221 },
						"leaf3->ls3": { x: 600, y: 221 },
					};
					const leafCenters = [105, 285, 465, 645];
					const flow = currentStep.loserFlow;
					const segColors = [IRIS.iris, IRIS.mint, IRIS.cyan, IRIS.amber];

					const climbPair = flow?.kind === "climb" ? `${flow.from}->${flow.to}` : "";
					const hiL01 = climbPair === "ls1->ls0";
					const hiL12 = climbPair === "ls2->ls1";
					const hiL13 = climbPair === "ls3->ls1";
					const hi0 = climbPair === "leaf0->ls2" || lsState.activeLeafIdx === 0;
					const hi1 = climbPair === "leaf1->ls2" || lsState.activeLeafIdx === 1;
					const hi2 = climbPair === "leaf2->ls3" || lsState.activeLeafIdx === 2;
					const hi3 = climbPair === "leaf3->ls3" || lsState.activeLeafIdx === 3;

					return (
					<div style={{ position: "relative", width: 1168, height: 356 }}>
						{/* 左/主区 败者树 SVG 拓扑连线 (0..760) */}
						<svg
							width={760}
							height={356}
							viewBox="0 0 760 356"
							style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}
						>
							<line
								x1={375}
								y1={37}
								x2={375}
								y2={77}
								stroke={hiL01 ? IRIS.mint : "rgba(139, 124, 246, 0.45)"}
								strokeWidth={hiL01 ? 2.5 : 1.8}
							/>
							<line
								x1={375}
								y1={111}
								x2={195}
								y2={161}
								stroke={hiL12 ? IRIS.amber : "rgba(0, 0, 0, 0.11)"}
								strokeWidth={hiL12 ? 2.4 : 1.5}
							/>
							<line
								x1={375}
								y1={111}
								x2={555}
								y2={161}
								stroke={hiL13 ? IRIS.amber : "rgba(0, 0, 0, 0.11)"}
								strokeWidth={hiL13 ? 2.4 : 1.5}
							/>
							<line x1={195} y1={195} x2={105} y2={244} stroke={hi0 ? IRIS.amber : "rgba(0, 0, 0, 0.11)"} strokeWidth={hi0 ? 2.2 : 1.5} />
							<line x1={195} y1={195} x2={285} y2={244} stroke={hi1 ? IRIS.amber : "rgba(0, 0, 0, 0.11)"} strokeWidth={hi1 ? 2.2 : 1.5} />
							<line x1={555} y1={195} x2={465} y2={244} stroke={hi2 ? IRIS.amber : "rgba(0, 0, 0, 0.11)"} strokeWidth={hi2 ? 2.2 : 1.5} />
							<line x1={555} y1={195} x2={645} y2={244} stroke={hi3 ? IRIS.amber : "rgba(0, 0, 0, 0.11)"} strokeWidth={hi3 ? 2.2 : 1.5} />
						</svg>

						{/* 连线上的静态/结果胜者标注（直接写在树枝线上方便看） */}
						{lsState.edgeLabels &&
							(Object.entries(lsState.edgeLabels) as Array<[EdgeKey, { text: string; tone?: ToneKind }]>).map(
								([edgeKey, info]) => {
									const pt = EDGE_MIDS[edgeKey];
									const ct = getTone(info.tone ?? "mint");
									return (
										<div
											key={edgeKey}
											style={{
												position: "absolute",
												left: pt.x,
												top: pt.y,
												transform: "translate(-50%, -50%)",
												padding: "1px 7px",
												borderRadius: 999,
												backgroundColor: "#FFFFFF",
												border: `1px solid ${ct.fg}`,
												color: ct.fg,
												fontSize: 11,
												fontWeight: 800,
												whiteSpace: "nowrap",
												pointerEvents: "none",
												zIndex: 5,
											}}
										>
											{info.text}
										</div>
									);
								},
							)}

						{/* 渲染 ls[0..3] 树节点（标明所存败者段号与键值） */}
						{[
							{ idx: 0, x: 375, y: 20, tag: "ls[0] 冠军" },
							{ idx: 1, x: 375, y: 94, tag: "ls[1] 败者" },
							{ idx: 2, x: 195, y: 178, tag: "ls[2] 败者" },
							{ idx: 3, x: 555, y: 178, tag: "ls[3] 败者" },
						].map((node) => {
							const lsSeg = lsState.ls[node.idx];
							const isWin = node.idx === 0;
							const isHi = lsState.activeLsIdx === node.idx;
							const segHead = lsSeg >= 0 ? lsState.b[lsSeg] : null;
							const valPreview = lsSeg >= 0 ? (segHead !== null ? fmtInf(segHead) : "已出") : "?";
							return (
								<div
									key={node.idx}
									style={{
										position: "absolute",
										left: node.x,
										top: node.y,
										transform: "translate(-50%, -50%)",
										width: 174,
										height: 34,
										borderRadius: 8,
										backgroundColor: isWin
											? IRIS.mintSoft
											: isHi
												? IRIS.amberSoft
												: IRIS.bgElevated,
										border: `1px solid ${
											isWin
												? "rgba(5, 150, 105, 0.45)"
												: isHi
													? "rgba(217, 119, 6, 0.55)"
													: "rgba(0, 0, 0, 0.10)"
										}`,
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "0 11px",
									}}
								>
									<span
										style={{
											fontSize: 11,
											fontWeight: 700,
											color: isWin ? IRIS.mint : isHi ? IRIS.amber : IRIS.textDim,
										}}
									>
										{node.tag}
									</span>
									<span
										style={{
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 14.5,
											fontWeight: 800,
											color: isWin ? IRIS.mint : lsSeg >= 0 ? IRIS.text : IRIS.textDim,
										}}
									>
										{lsSeg >= 0 ? `段${lsSeg}(${valPreview})` : "待定"}
									</span>
								</div>
							);
						})}

						{/* 4 个叶子队首 b[0..3] + 正下方完整待归并段队列 */}
						{[0, 1, 2, 3].map((leafIdx) => {
							const cx = leafCenters[leafIdx];
							const isLeafHi = lsState.activeLeafIdx === leafIdx;
							const isChampLeaf = lsState.ls[0] === leafIdx && lsState.b[leafIdx] !== null;
							const rest = lsState.nextQueues[leafIdx];
							const headVal = lsState.b[leafIdx];

							return (
								<React.Fragment key={leafIdx}>
									<div
										style={{
											position: "absolute",
											left: cx,
											top: 266,
											transform: "translate(-50%, -50%)",
											width: 126,
											height: 44,
											borderBottom: `1.5px solid ${
												isLeafHi
													? IRIS.amber
													: isChampLeaf
														? IRIS.mint
														: "rgba(0, 0, 0, 0.12)"
											}`,
											backgroundColor: isLeafHi
												? IRIS.amberSoft
												: isChampLeaf
													? IRIS.mintSoft
													: "transparent",
											borderRadius: isLeafHi || isChampLeaf ? 6 : 0,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
										}}
									>
										<div style={{ fontSize: 11, fontWeight: 700, color: segColors[leafIdx] }}>
											段 {leafIdx} · b[{leafIdx}]
										</div>
										<div
											style={{
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												fontSize: headVal === null ? 14 : 22,
												fontWeight: headVal === null ? 700 : 900,
												color:
													headVal === null
														? IRIS.textDim
														: isLeafHi
															? IRIS.amber
															: isChampLeaf
																? IRIS.mint
																: IRIS.text,
												lineHeight: 1.15,
											}}
										>
											{fmtInf(headVal)}
										</div>
									</div>

									{/* 下方各段完整剩余数据队列（贴合底部充分利用空间） */}
									<div
										style={{
											position: "absolute",
											left: cx,
											top: 294,
											transform: "translateX(-50%)",
											width: 146,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											gap: 4,
										}}
									>
										<span
											style={{
												fontSize: 12,
												fontWeight: 800,
												color: flow?.kind === "refill" && flow.seg === leafIdx && !isInPause ? IRIS.iris : IRIS.textDim,
												lineHeight: 1,
											}}
										>
											↑ 队内待读
										</span>
										{rest.length === 0 ? (
											<span style={{ fontSize: 12, color: IRIS.textDim }}>已耗尽</span>
										) : (
											<div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 2 }}>
												{rest.map((qVal, qi) => (
													<span
														key={qi}
														style={{
															fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
															fontSize: qi === 0 ? 16.5 : 14,
															fontWeight: qi === 0 ? 800 : 600,
															color: qi === 0 ? IRIS.text : IRIS.textDim,
														}}
													>
														{fmtInf(qVal)}
													</span>
												))}
											</div>
										)}
									</div>
								</React.Fragment>
							);
						})}

						{/* 单步原子流动动画覆盖层：一次仅执行一个清晰位移 */}
						{!isInPause && flow && (() => {
							const t = interpolate(rawActionProgress, [0, 0.78], [0, 1], {
								extrapolateLeft: "clamp",
								extrapolateRight: "clamp",
								easing: Easing.bezier(0.22, 1, 0.36, 1),
							});
							const op = interpolate(rawActionProgress, [0, 0.1, 0.65, 0.85], [0, 1, 1, 0], {
								extrapolateLeft: "clamp",
								extrapolateRight: "clamp",
							});
							if (op <= 0.01) return null;

							if (flow.kind === "out") {
								const x1 = NODE_COORDS.ls0.x;
								const y1 = NODE_COORDS.ls0.y;
								const x2 = 840 + (currentStep.loserBefore?.merged.length ?? 0) * 44;
								const y2 = 54;
								const arc = -28 * Math.sin(t * Math.PI);
								return (
									<div
										style={{
											position: "absolute",
											left: interpolate(t, [0, 1], [x1, x2]),
											top: interpolate(t, [0, 1], [y1, y2]) + arc,
											transform: "translate(-50%, -50%)",
											opacity: op,
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 23,
											fontWeight: 900,
											color: IRIS.mint,
											textShadow: "0 2px 8px rgba(255,255,255,0.98)",
											pointerEvents: "none",
											zIndex: 9,
										}}
									>
										{flow.val}
									</div>
								);
							}

							if (flow.kind === "refill") {
								const cx = leafCenters[flow.seg];
								return (
									<div
										style={{
											position: "absolute",
											left: cx,
											top: interpolate(t, [0, 1], [322, 266]),
											transform: "translate(-50%, -50%)",
											opacity: op,
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 22,
											fontWeight: 900,
											color: IRIS.iris,
											textShadow: "0 2px 8px rgba(255,255,255,0.98)",
											pointerEvents: "none",
											zIndex: 9,
										}}
									>
										↑ {flow.val}
									</div>
								);
							}

							const p1 = NODE_COORDS[flow.from];
							const p2 = NODE_COORDS[flow.to];
							const ct = getTone(flow.tone);
							return (
								<div
									style={{
										position: "absolute",
										left: interpolate(t, [0, 1], [p1.x, p2.x]),
										top: interpolate(t, [0, 1], [p1.y - 22, p2.y + 22]),
										transform: "translate(-50%, -50%)",
										opacity: op,
										padding: "1px 8px",
										borderRadius: 999,
										backgroundColor: "rgba(255, 255, 255, 0.96)",
										fontSize: 12,
										fontWeight: 800,
										color: ct.fg,
										whiteSpace: "nowrap",
										pointerEvents: "none",
										zIndex: 10,
									}}
								>
									{flow.label}
								</div>
							);
						})()}

						{/* 右侧归并输出列 (800..1168) */}
						<div
							style={{
								position: "absolute",
								top: 10,
								left: 798,
								width: 370,
								height: 320,
								borderLeft: `1px solid ${IRIS.border}`,
								paddingLeft: 24,
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
							}}
						>
							<div>
								<div style={{ fontSize: 14, fontWeight: 800, color: IRIS.mint }}>
									4 路归并输出流（逐步有序）
								</div>
								<div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 14 }}>
									{lsState.merged.length === 0 ? (
										<span style={{ fontSize: 13.5, color: IRIS.textDim }}>
											等待败者树选出首轮最小…
										</span>
									) : (
										lsState.merged.map((v, i) => (
											<span
												key={i}
												style={{
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: 24,
													fontWeight: 900,
													color: IRIS.text,
													borderBottom: `2px solid ${IRIS.mint}`,
													paddingBottom: 2,
												}}
											>
												{v}
											</span>
										))
									)}
								</div>
							</div>

							<div style={{ fontSize: 13, color: IRIS.textMuted, lineHeight: 1.55 }}>
								• <strong>段号标记原理：</strong>节点内只存输掉比赛的<strong>段号(0~3)</strong>，比数值可直接查 <code>b[ls[p]]</code>。
								<br />• <strong style={{ color: IRIS.iris }}>单步数据流：</strong>冠军先出队 → 下方队列再上浮进叶 → 每上移 1 层先停顿对比再继续。
							</div>
						</div>
					</div>
					);
				})()}

				{/* === 模式 4：外部多路归并全操作 & 虚段最佳树 === */}
				{currentStep.mode === "merge" && (
					<div
						style={{
							width: 1168,
							height: 356,
							display: "flex",
							flexDirection: "column",
							justifyContent: "center",
							opacity: Math.max(0.35, isInPause ? 0.5 : easedAction),
						}}
					>
						{currentStep.mergeSubStep === "buffer" && (
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "1fr 44px 1fr 44px 1fr",
									alignItems: "center",
									gap: 8,
								}}
							>
								<div style={{ borderLeft: `3px solid ${IRIS.cyan}`, paddingLeft: 14 }}>
									<div style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.cyan }}>
										① 磁盘段 → k 个输入缓冲区
									</div>
									<div style={{ fontSize: 14, color: IRIS.textMuted, marginTop: 8, lineHeight: 1.6 }}>
										In[0] ← R0（空时向磁盘读 1 块）
										<br />In[1] ← R1
										<br />...
										<br />In[k-1] ← Rk-1
									</div>
								</div>
								<div style={{ textAlign: "center", fontSize: 24, fontWeight: 900, color: IRIS.iris }}>→</div>
								<div style={{ borderLeft: `3px solid ${IRIS.iris}`, paddingLeft: 14 }}>
									<div style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.iris }}>
										② 内存败者树实时择优
									</div>
									<div style={{ fontSize: 14, color: IRIS.textMuted, marginTop: 8, lineHeight: 1.6 }}>
										每次取 ls[0] 对应最小元素
										<br />移入输出缓冲区，再从该路 In[i]
										<br />取下个数重构败者树
									</div>
								</div>
								<div style={{ textAlign: "center", fontSize: 24, fontWeight: 900, color: IRIS.mint }}>→</div>
								<div style={{ borderLeft: `3px solid ${IRIS.mint}`, paddingLeft: 14 }}>
									<div style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.mint }}>
										③ 1 个输出缓冲区 → 写回磁盘
									</div>
									<div style={{ fontSize: 14, color: IRIS.textMuted, marginTop: 8, lineHeight: 1.6 }}>
										OutputBuffer 攒满 1 个磁盘块
										<br />才一次性写出（并行/减少随机 I/O）
										<br />最终合成 1 个有序大段
									</div>
								</div>
							</div>
						)}

						{currentStep.mergeSubStep === "dummy" && (
							<div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
								<div style={{ display: "flex", alignItems: "center", gap: 24 }}>
									<span style={{ fontSize: 14.5, fontWeight: 800, color: IRIS.text, width: 210 }}>
										原 4 个初始归并段长度：
									</span>
									<span style={{ fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", fontSize: 24, fontWeight: 900, color: IRIS.textMuted }}>
										[ 2, 3, 5, 8 ]　（k = 3 路）
									</span>
								</div>
								<div style={{ display: "flex", alignItems: "center", gap: 24 }}>
									<span style={{ fontSize: 14.5, fontWeight: 800, color: IRIS.amber, width: 210 }}>
										判断是否满 k 叉树：
									</span>
									<span style={{ fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", fontSize: 20, fontWeight: 800, color: IRIS.amber }}>
										(4 - 1) mod (3 - 1) = 3 mod 2 = 1 ≠ 0　=&gt;　需补 2 - 1 = 1 个虚段！
									</span>
								</div>
								<div style={{ display: "flex", alignItems: "center", gap: 24, borderTop: `1px solid ${IRIS.border}`, paddingTop: 16 }}>
									<span style={{ fontSize: 14.5, fontWeight: 800, color: IRIS.iris, width: 210 }}>
										补完虚段后待归并段：
									</span>
									<span style={{ fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", fontSize: 25, fontWeight: 900, color: IRIS.iris }}>
										[ <span style={{ color: IRIS.rose }}>0</span>, 2, 3, 5, 8 ]
									</span>
								</div>
							</div>
						)}

						{currentStep.mergeSubStep === "tree" && (
							<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 36, alignItems: "center" }}>
								<div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
									<div style={{ borderLeft: `3px solid ${IRIS.iris}`, paddingLeft: 14 }}>
										<div style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.iris }}>
											第 1 趟（挑最小 3 段，包含虚段 0）
										</div>
										<div style={{ fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", fontSize: 21, fontWeight: 900, color: IRIS.text, marginTop: 4 }}>
											(<span style={{ color: IRIS.rose }}>0</span> + 2 + 3) = 5　[剩余 5, 5, 8]
										</div>
									</div>
									<div style={{ borderLeft: `3px solid ${IRIS.mint}`, paddingLeft: 14 }}>
										<div style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.mint }}>
											第 2 趟（最后 3 段合为一整块）
										</div>
										<div style={{ fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", fontSize: 21, fontWeight: 900, color: IRIS.text, marginTop: 4 }}>
											(5 + 5 + 8) = 18　[完成！]
										</div>
									</div>
								</div>

								<div style={{ borderLeft: `3px solid ${IRIS.amber}`, paddingLeft: 18 }}>
									<div style={{ fontSize: 14, fontWeight: 800, color: IRIS.amber }}>
										408 考场 I/O 读写总数速算结论
									</div>
									<div style={{ fontSize: 15.5, color: IRIS.text, marginTop: 8, lineHeight: 1.7 }}>
										• 最佳归并树 WPL = 5 + 18 = <strong style={{ color: IRIS.iris }}>23 块</strong>
										<br />• 归并阶段总读+写磁盘次数 = 2 × WPL = <strong style={{ color: IRIS.mint }}>46 次</strong>
										<br />• 虚段 0 让最重的大段 [5, 8] 只需参与 1 趟归并！
									</div>
								</div>
							</div>
						)}
					</div>
				)}
			</div>

			{/* Footer */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					paddingTop: 10,
					borderTop: "1px solid rgba(0, 0, 0, 0.06)",
					fontSize: 12.5,
					color: IRIS.textDim,
				}}
			>
				<span>
					408 第八章口诀：置换选最小立门槛，败者留节点胜者升；虚段补在最底层，少趟减 I/O
				</span>
				<span style={{ color: IRIS.irisSoft, fontWeight: 600 }}>
					Aqua Blog · 408 External Sorting
				</span>
			</div>
		</AbsoluteFill>
	);
}
