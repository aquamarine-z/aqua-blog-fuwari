import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface AoeCriticalPathLessonProps extends Record<string, unknown> {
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
	irisGlow: "rgba(139, 124, 246, 0.08)",
	text: "#1F2328",
	textMuted: "#525866",
	textDim: "#8C93A0",
	cyan: "#0284C7",
	cyanSoft: "rgba(2, 132, 199, 0.07)",
	mint: "#059669",
	mintSoft: "rgba(5, 150, 105, 0.08)",
	rose: "#E11D48",
	roseSoft: "rgba(225, 29, 72, 0.08)",
	amber: "#D97706",
	amberSoft: "rgba(217, 119, 6, 0.08)",
} as const;

type PhaseMode = "intro" | "ve" | "vl" | "activity";
type ToneKind = "iris" | "mint" | "amber" | "rose" | "cyan";

interface AoeVertex {
	id: number;
	label: string;
	x: number;
	y: number;
}

interface AoeEdge {
	id: number;
	name: string;
	from: number;
	to: number;
	w: number;
	/** Optional quadratic curve control point to keep DAG planar & uncluttered */
	ctrl?: { x: number; y: number };
	labelPos: { x: number; y: number };
	eVal: number;
	lVal: number;
	critical: boolean;
}

const VERTICES: AoeVertex[] = [
	{ id: 1, label: "V1", x: 64, y: 164 },
	{ id: 2, label: "V2", x: 218, y: 66 },
	{ id: 3, label: "V3", x: 218, y: 262 },
	{ id: 4, label: "V4", x: 404, y: 164 },
	{ id: 5, label: "V5", x: 404, y: 54 },
	{ id: 6, label: "V6", x: 568, y: 164 },
];

const EDGES: AoeEdge[] = [
	{ id: 1, name: "a1", from: 1, to: 2, w: 3, labelPos: { x: 128, y: 100 }, eVal: 0, lVal: 1, critical: false },
	{ id: 2, name: "a2", from: 1, to: 3, w: 2, labelPos: { x: 128, y: 228 }, eVal: 0, lVal: 0, critical: true },
	{ id: 3, name: "a3", from: 2, to: 4, w: 2, labelPos: { x: 318, y: 102 }, eVal: 3, lVal: 4, critical: false },
	{ id: 4, name: "a4", from: 2, to: 5, w: 3, labelPos: { x: 312, y: 44 }, eVal: 3, lVal: 4, critical: false },
	{ id: 5, name: "a5", from: 3, to: 4, w: 4, labelPos: { x: 318, y: 226 }, eVal: 2, lVal: 2, critical: true },
	{
		id: 6,
		name: "a6",
		from: 3,
		to: 6,
		w: 3,
		ctrl: { x: 404, y: 318 },
		labelPos: { x: 400, y: 266 },
		eVal: 2,
		lVal: 5,
		critical: false,
	},
	{ id: 7, name: "a7", from: 4, to: 6, w: 2, labelPos: { x: 486, y: 146 }, eVal: 6, lVal: 6, critical: true },
	{ id: 8, name: "a8", from: 5, to: 6, w: 1, labelPos: { x: 498, y: 94 }, eVal: 6, lVal: 7, critical: false },
];

const TRUE_VE = [0, 3, 2, 6, 6, 8]; // V1..V6
const TRUE_VL = [0, 4, 2, 6, 7, 8]; // V1..V6

interface FlowPulse {
	edgeId: number;
	dir: "fwd" | "bwd";
	text: string;
	tone: ToneKind;
}

interface AoeSnapshot {
	/** Revealed ve(1..6), null = not yet computed */
	ve: Array<number | null>;
	/** Revealed vl(1..6), null = not yet computed */
	vl: Array<number | null>;
	/** Number of edges with e/l/d revealed (0..8) or explicit list */
	revealedEdges: number[];
	/** Active vertices highlighted */
	activeVertices: number[];
	/** Active edges highlighted */
	activeEdges: number[];
	/** Whether full critical path V1->V3->V4->V6 is locked in */
	highlightCriticalPath: boolean;
}

interface StepSpec {
	id: string;
	mode: PhaseMode;
	chapterTitle: string;
	badge: string;
	pauseSec: number;
	actionSec: number;
	tone: ToneKind;
	headline: string;
	reason: string;
	ruleFormula: string;
	statusActionText: string;
	before: AoeSnapshot;
	after: AoeSnapshot;
	pulses: FlowPulse[];
}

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

const RAW_STEPS: StepSpec[] = [
	// ============ 01 概念与计算公式总览 ============
	{
		id: "intro",
		mode: "intro",
		chapterTitle: "01 网结构与四大公式",
		badge: "408 AOE 关键路径法",
		pauseSec: 1.6,
		actionSec: 1.4,
		tone: "iris",
		headline: "AOE 网：顶点代表『事件(瞬间)』，有向边代表『活动(耗时)』",
		reason: "408 必考四大指标全靠两趟拓扑扫描：① 顺推取 max 算事件最早 ve；② 逆推取 min 算事件最迟 vl；③ 推导活动 e 与 l；④ 余量 d=l−e=0 即为关键活动。",
		ruleFormula: "ve(j)=max{ve(i)+w}  |  vl(i)=min{vl(j)−w}  |  e=ve(尾)  |  l=vl(头)−w",
		statusActionText: "展开拓扑与边权",
		before: {
			ve: [null, null, null, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [1, 6],
			activeEdges: [],
			highlightCriticalPath: false,
		},
		after: {
			ve: [null, null, null, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [1, 6],
			activeEdges: [1, 2, 3, 4, 5, 6, 7, 8],
			highlightCriticalPath: false,
		},
		pulses: [],
	},

	// ============ 02 顺推算事件最早发生时间 ve（严格一次算 1 个顶点） ============
	{
		id: "ve-1",
		mode: "ve",
		chapterTitle: "02 顺推算 ve（取 max）",
		badge: "顺推① · 源点 V1",
		pauseSec: 1.3,
		actionSec: 0.75,
		tone: "iris",
		headline: "从源点出发：入度为 0 的事件 V1 最早发生时间固定置 0",
		reason: "整个工程从源点 V1 零时刻启动，没有前驱活动，因此 ve(1) = 0。",
		ruleFormula: "ve(1) = 0  （所有顺推计算的起点）",
		statusActionText: "置源点 ve(1) = 0",
		before: {
			ve: [null, null, null, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [1],
			activeEdges: [],
			highlightCriticalPath: false,
		},
		after: {
			ve: [0, null, null, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [1],
			activeEdges: [],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "ve-2",
		mode: "ve",
		chapterTitle: "02 顺推算 ve（取 max）",
		badge: "顺推② · 单个顶点 V2",
		pauseSec: 1.4,
		actionSec: 0.85,
		tone: "iris",
		headline: "顺推算 V2：仅有一条入边 a1(V1→V2, 3)，得 ve(2) = 0 + 3 = 3",
		reason: "V2 只有前置事件 V1 通过活动 a1(耗时 3) 到达，所以必须等到第 3 天 V2 才能发生。",
		ruleFormula: "ve(2) = ve(1) + w(a1) = 0 + 3 = 3",
		statusActionText: "计算 ve(2) = 3",
		before: {
			ve: [0, null, null, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [2],
			activeEdges: [1],
			highlightCriticalPath: false,
		},
		after: {
			ve: [0, 3, null, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [2],
			activeEdges: [1],
			highlightCriticalPath: false,
		},
		pulses: [{ edgeId: 1, dir: "fwd", text: "0+3=3", tone: "iris" }],
	},
	{
		id: "ve-3",
		mode: "ve",
		chapterTitle: "02 顺推算 ve（取 max）",
		badge: "顺推③ · 单个顶点 V3",
		pauseSec: 1.4,
		actionSec: 0.85,
		tone: "iris",
		headline: "顺推算 V3：仅有一条入边 a2(V1→V3, 2)，得 ve(3) = 0 + 2 = 2",
		reason: "V3 仅依赖 V1 完成活动 a2(耗时 2)，因此在第 2 天事件 V3 即可触发。",
		ruleFormula: "ve(3) = ve(1) + w(a2) = 0 + 2 = 2",
		statusActionText: "计算 ve(3) = 2",
		before: {
			ve: [0, 3, null, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [3],
			activeEdges: [2],
			highlightCriticalPath: false,
		},
		after: {
			ve: [0, 3, 2, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [3],
			activeEdges: [2],
			highlightCriticalPath: false,
		},
		pulses: [{ edgeId: 2, dir: "fwd", text: "0+2=2", tone: "iris" }],
	},
	{
		id: "ve-4",
		mode: "ve",
		chapterTitle: "02 顺推算 ve（取 max）",
		badge: "顺推④ · 单个汇合点 V4",
		pauseSec: 1.6,
		actionSec: 1.0,
		tone: "iris",
		headline: "汇聚点 V4：V2→V4(3+2=5) 与 V3→V4(2+4=6) 必须取更大值 6！",
		reason: "为什么顺推取 max？V4 要等所有入边活动都做完——a3 第 5 天完，但 a5 第 6 天才完，只能取 6。",
		ruleFormula: "ve(4) = max{ ve(2)+2, ve(3)+4 } = max{ 5, 6 } = 6",
		statusActionText: "V4 取 max(5, 6) = 6",
		before: {
			ve: [0, 3, 2, null, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [4],
			activeEdges: [3, 5],
			highlightCriticalPath: false,
		},
		after: {
			ve: [0, 3, 2, 6, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [4],
			activeEdges: [3, 5],
			highlightCriticalPath: false,
		},
		pulses: [
			{ edgeId: 3, dir: "fwd", text: "3+2=5", tone: "cyan" },
			{ edgeId: 5, dir: "fwd", text: "2+4=6 ★", tone: "iris" },
		],
	},
	{
		id: "ve-5",
		mode: "ve",
		chapterTitle: "02 顺推算 ve（取 max）",
		badge: "顺推⑤ · 单个顶点 V5",
		pauseSec: 1.4,
		actionSec: 0.85,
		tone: "iris",
		headline: "顺推算 V5：由唯一前驱 V2 经过 a4(耗时 3) 推进，得 ve(5) = 3 + 3 = 6",
		reason: "V2 最早在第 3 天发生，加上活动 a4 工期 3，事件 V5 最早在第 6 天发生。",
		ruleFormula: "ve(5) = ve(2) + w(a4) = 3 + 3 = 6",
		statusActionText: "计算 ve(5) = 6",
		before: {
			ve: [0, 3, 2, 6, null, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [5],
			activeEdges: [4],
			highlightCriticalPath: false,
		},
		after: {
			ve: [0, 3, 2, 6, 6, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [5],
			activeEdges: [4],
			highlightCriticalPath: false,
		},
		pulses: [{ edgeId: 4, dir: "fwd", text: "3+3=6", tone: "iris" }],
	},
	{
		id: "ve-6",
		mode: "ve",
		chapterTitle: "02 顺推算 ve（取 max）",
		badge: "顺推⑥ · 汇点 V6 定总工期",
		pauseSec: 1.6,
		actionSec: 1.05,
		tone: "iris",
		headline: "汇点 V6 三条入边比 max(2+3, 6+2, 6+1) = 8，工程总工期 = 8！",
		reason: "三条入边分别于第 5、8、7 天抵达终点 V6，取最大值 8 为整个工程的最短总工期。",
		ruleFormula: "ve(6) = max{ 2+3=5, 6+2=8, 6+1=7 } = 8  （工程最短总工期）",
		statusActionText: "V6 取 max = 8",
		before: {
			ve: [0, 3, 2, 6, 6, null],
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [6],
			activeEdges: [6, 7, 8],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [6],
			activeEdges: [6, 7, 8],
			highlightCriticalPath: false,
		},
		pulses: [
			{ edgeId: 6, dir: "fwd", text: "2+3=5", tone: "cyan" },
			{ edgeId: 7, dir: "fwd", text: "6+2=8 ★", tone: "iris" },
			{ edgeId: 8, dir: "fwd", text: "6+1=7", tone: "cyan" },
		],
	},

	// ============ 03 逆推算事件最迟发生时间 vl（严格一次算 1 个顶点） ============
	{
		id: "vl-6",
		mode: "vl",
		chapterTitle: "03 逆推算 vl（取 min）",
		badge: "逆推① · 汇点 V6",
		pauseSec: 1.3,
		actionSec: 0.75,
		tone: "amber",
		headline: "逆推起点：为保证不超总工期 8，汇点最迟发生时间置为 vl(6) = ve(6) = 8",
		reason: "从最后事件 V6 开始倒推，汇点的最迟完成时刻就等于它的最早完成时刻 8。",
		ruleFormula: "vl(6) = ve(6) = 8  （所有逆推计算的基准）",
		statusActionText: "置汇点 vl(6) = 8",
		before: {
			ve: TRUE_VE,
			vl: [null, null, null, null, null, null],
			revealedEdges: [],
			activeVertices: [6],
			activeEdges: [],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: [null, null, null, null, null, 8],
			revealedEdges: [],
			activeVertices: [6],
			activeEdges: [],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "vl-5",
		mode: "vl",
		chapterTitle: "03 逆推算 vl（取 min）",
		badge: "逆推② · 单个顶点 V5",
		pauseSec: 1.4,
		actionSec: 0.85,
		tone: "amber",
		headline: "逆推算 V5：仅有出边 a8(V5→V6, 1)，反向减去 1 得 vl(5) = 8 − 1 = 7",
		reason: "只要 V5 在第 7 天前发生，再花 1 天做完 a8 就能正好赶上第 8 天终点，所以 vl(5) = 7。",
		ruleFormula: "vl(5) = vl(6) − w(a8) = 8 − 1 = 7",
		statusActionText: "计算 vl(5) = 7",
		before: {
			ve: TRUE_VE,
			vl: [null, null, null, null, null, 8],
			revealedEdges: [],
			activeVertices: [5],
			activeEdges: [8],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: [null, null, null, null, 7, 8],
			revealedEdges: [],
			activeVertices: [5],
			activeEdges: [8],
			highlightCriticalPath: false,
		},
		pulses: [{ edgeId: 8, dir: "bwd", text: "8−1=7", tone: "amber" }],
	},
	{
		id: "vl-4",
		mode: "vl",
		chapterTitle: "03 逆推算 vl（取 min）",
		badge: "逆推③ · 单个顶点 V4",
		pauseSec: 1.4,
		actionSec: 0.85,
		tone: "amber",
		headline: "逆推算 V4：仅有出边 a7(V4→V6, 2)，反向减去 2 得 vl(4) = 8 − 2 = 6",
		reason: "V4 之后必须花 2 天做 a7 才能到 V6(8)，故 V4 最迟第 6 天必须发生。",
		ruleFormula: "vl(4) = vl(6) − w(a7) = 8 − 2 = 6",
		statusActionText: "计算 vl(4) = 6",
		before: {
			ve: TRUE_VE,
			vl: [null, null, null, null, 7, 8],
			revealedEdges: [],
			activeVertices: [4],
			activeEdges: [7],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: [null, null, null, 6, 7, 8],
			revealedEdges: [],
			activeVertices: [4],
			activeEdges: [7],
			highlightCriticalPath: false,
		},
		pulses: [{ edgeId: 7, dir: "bwd", text: "8−2=6", tone: "amber" }],
	},
	{
		id: "vl-3",
		mode: "vl",
		chapterTitle: "03 逆推算 vl（取 min）",
		badge: "逆推④ · 单个分支点 V3",
		pauseSec: 1.6,
		actionSec: 1.0,
		tone: "amber",
		headline: "分支点 V3：出边 a5(6−4=2) 与 a6(8−3=5)，逆推必须取更小值 2！",
		reason: "为什么逆推取 min？若拖到第 5 天再出发，走耗时 4 的 a5 就会在第 9 天超期！所以取 min(2, 5) = 2。",
		ruleFormula: "vl(3) = min{ vl(4)−4, vl(6)−3 } = min{ 2, 5 } = 2",
		statusActionText: "V3 取 min(2, 5) = 2",
		before: {
			ve: TRUE_VE,
			vl: [null, null, null, 6, 7, 8],
			revealedEdges: [],
			activeVertices: [3],
			activeEdges: [5, 6],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: [null, null, 2, 6, 7, 8],
			revealedEdges: [],
			activeVertices: [3],
			activeEdges: [5, 6],
			highlightCriticalPath: false,
		},
		pulses: [
			{ edgeId: 5, dir: "bwd", text: "6−4=2 ★", tone: "amber" },
			{ edgeId: 6, dir: "bwd", text: "8−3=5", tone: "cyan" },
		],
	},
	{
		id: "vl-2",
		mode: "vl",
		chapterTitle: "03 逆推算 vl（取 min）",
		badge: "逆推⑤ · 单个顶点 V2",
		pauseSec: 1.4,
		actionSec: 0.9,
		tone: "amber",
		headline: "逆推算 V2：两条出边 a3(6−2=4) 与 a4(7−3=4)，取 min{ 4, 4 } = 4",
		reason: "走 a3 要求第 4 天前出发，走 a4 也要求第 4 天前出发，因此 V2 最迟第 4 天发生（比 ve(2)=3 可推迟 1 天）。",
		ruleFormula: "vl(2) = min{ vl(4)−2, vl(5)−3 } = min{ 4, 4 } = 4",
		statusActionText: "V2 取 min(4, 4) = 4",
		before: {
			ve: TRUE_VE,
			vl: [null, null, 2, 6, 7, 8],
			revealedEdges: [],
			activeVertices: [2],
			activeEdges: [3, 4],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: [null, 4, 2, 6, 7, 8],
			revealedEdges: [],
			activeVertices: [2],
			activeEdges: [3, 4],
			highlightCriticalPath: false,
		},
		pulses: [
			{ edgeId: 3, dir: "bwd", text: "6−2=4", tone: "amber" },
			{ edgeId: 4, dir: "bwd", text: "7−3=4", tone: "amber" },
		],
	},
	{
		id: "vl-1",
		mode: "vl",
		chapterTitle: "03 逆推算 vl（取 min）",
		badge: "逆推⑥ · 源点 V1 自检归 0",
		pauseSec: 1.5,
		actionSec: 0.95,
		tone: "mint",
		headline: "回到源点 V1 验算：vl(1) = min{ vl(2)−3, vl(3)−2 } = min{ 1, 0 } = 0！",
		reason: "考场黄金检验：逆推回到源点算出的 vl(1) 必须严格等于 0，说明前面 ve / vl 全程无计算差错。",
		ruleFormula: "vl(1) = min{ 4−3=1, 2−2=0 } = 0  （自检通过！）",
		statusActionText: "vl(1) = 0 验算完成",
		before: {
			ve: TRUE_VE,
			vl: [null, 4, 2, 6, 7, 8],
			revealedEdges: [],
			activeVertices: [1],
			activeEdges: [1, 2],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [],
			activeVertices: [1],
			activeEdges: [1, 2],
			highlightCriticalPath: false,
		},
		pulses: [
			{ edgeId: 1, dir: "bwd", text: "4−3=1", tone: "cyan" },
			{ edgeId: 2, dir: "bwd", text: "2−2=0 ★", tone: "mint" },
		],
	},

	// ============ 04 逐条计算活动 e / l / d 与关键路径 ============
	{
		id: "act-1",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "算活动 ① · a1(V1→V2, w=3)",
		pauseSec: 1.2,
		actionSec: 0.7,
		tone: "cyan",
		headline: "算活动 a1：最早看起点 ve(1)=0，最迟看终点 vl(2)−3=4−3=1",
		reason: "e(a1)=ve(1)=0，l(a1)=vl(2)−3=1，时间余量 d = 1−0 = 1 > 0（非关键，可推迟 1 天）。",
		ruleFormula: "a1: e=ve(1)=0,  l=vl(2)−3=1  ⇒  d = 1−0 = 1",
		statusActionText: "算 a1 余量 d=1",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [],
			activeVertices: [1, 2],
			activeEdges: [1],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1],
			activeVertices: [1, 2],
			activeEdges: [1],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "act-2",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "算活动 ② · a2(V1→V3, w=2)",
		pauseSec: 1.2,
		actionSec: 0.7,
		tone: "rose",
		headline: "算活动 a2：e = ve(1) = 0，l = vl(3)−2 = 2−2 = 0 ⇒ d = 0（★ 关键活动）",
		reason: "最早和最迟开始时间完全重合（余量 d=0），a2 一天也不能拖延，标为第 1 条关键活动！",
		ruleFormula: "a2: e=ve(1)=0,  l=vl(3)−2=0  ⇒  d = 0  ★ 关键活动",
		statusActionText: "命中关键活动 a2",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1],
			activeVertices: [1, 3],
			activeEdges: [2],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2],
			activeVertices: [1, 3],
			activeEdges: [2],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "act-3",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "算活动 ③ · a3(V2→V4, w=2)",
		pauseSec: 1.2,
		actionSec: 0.7,
		tone: "cyan",
		headline: "算活动 a3：e = ve(2) = 3，l = vl(4)−2 = 6−2 = 4 ⇒ 余量 d = 1",
		reason: "V2 第 3 天可用，V4 第 6 天前交工即可，2 天工期可从第 3 或第 4 天开始，有 1 天余量。",
		ruleFormula: "a3: e=ve(2)=3,  l=vl(4)−2=4  ⇒  d = 4−3 = 1",
		statusActionText: "算 a3 余量 d=1",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2],
			activeVertices: [2, 4],
			activeEdges: [3],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3],
			activeVertices: [2, 4],
			activeEdges: [3],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "act-4",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "算活动 ④ · a4(V2→V5, w=3)",
		pauseSec: 1.2,
		actionSec: 0.7,
		tone: "cyan",
		headline: "算活动 a4：e = ve(2) = 3，l = vl(5)−3 = 7−3 = 4 ⇒ 余量 d = 1",
		reason: "终点 V5 最迟第 7 天发生，减去 a4 工期 3 得 l=4；对比 e=3 仍有 1 天机动，非关键。",
		ruleFormula: "a4: e=ve(2)=3,  l=vl(5)−3=4  ⇒  d = 4−3 = 1",
		statusActionText: "算 a4 余量 d=1",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3],
			activeVertices: [2, 5],
			activeEdges: [4],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4],
			activeVertices: [2, 5],
			activeEdges: [4],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "act-5",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "算活动 ⑤ · a5(V3→V4, w=4)",
		pauseSec: 1.2,
		actionSec: 0.7,
		tone: "rose",
		headline: "算活动 a5：e = ve(3) = 2，l = vl(4)−4 = 6−4 = 2 ⇒ d = 0（★ 关键活动）",
		reason: "第 2 天必须启动、工期 4、第 6 天卡点交接给 V4，零缓冲余量，命中第 2 条关键活动！",
		ruleFormula: "a5: e=ve(3)=2,  l=vl(4)−4=2  ⇒  d = 0  ★ 关键活动",
		statusActionText: "命中关键活动 a5",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4],
			activeVertices: [3, 4],
			activeEdges: [5],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5],
			activeVertices: [3, 4],
			activeEdges: [5],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "act-6",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "算活动 ⑥ · a6(V3→V6, w=3)",
		pauseSec: 1.2,
		actionSec: 0.7,
		tone: "cyan",
		headline: "算活动 a6：e = ve(3) = 2，l = vl(6)−3 = 8−3 = 5 ⇒ 余量 d = 3（易错点！）",
		reason: "注意！虽然 V3 与 V6 的 ve=vl 相等，但 a6 余量 d = 5−2 = 3 ≠ 0，证明端点 ve=vl 不代表边必关键！",
		ruleFormula: "a6: e=ve(3)=2,  l=vl(6)−3=5  ⇒  d = 5−2 = 3（非关键）",
		statusActionText: "算 a6 余量 d=3",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5],
			activeVertices: [3, 6],
			activeEdges: [6],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5, 6],
			activeVertices: [3, 6],
			activeEdges: [6],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "act-7",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "算活动 ⑦ · a7(V4→V6, w=2)",
		pauseSec: 1.2,
		actionSec: 0.7,
		tone: "rose",
		headline: "算活动 a7：e = ve(4) = 6，l = vl(6)−2 = 8−2 = 6 ⇒ d = 0（★ 关键活动）",
		reason: "V4 第 6 天就绪，V6 第 8 天完工，中间 2 天毫无空余，a7 锁定为第 3 条关键活动！",
		ruleFormula: "a7: e=ve(4)=6,  l=vl(6)−2=6  ⇒  d = 0  ★ 关键活动",
		statusActionText: "命中关键活动 a7",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5, 6],
			activeVertices: [4, 6],
			activeEdges: [7],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5, 6, 7],
			activeVertices: [4, 6],
			activeEdges: [7],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "act-8",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "算活动 ⑧ · a8(V5→V6, w=1)",
		pauseSec: 1.2,
		actionSec: 0.7,
		tone: "cyan",
		headline: "算活动 a8：e = ve(5) = 6，l = vl(6)−1 = 8−1 = 7 ⇒ 余量 d = 1",
		reason: "a8 仅耗时 1 天，V5 第 6 天完成而最晚第 7 天才需开工，可延 1 天，8 条活动全部清算完毕。",
		ruleFormula: "a8: e=ve(5)=6,  l=vl(6)−1=7  ⇒  d = 7−6 = 1",
		statusActionText: "算 a8 余量 d=1",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5, 6, 7],
			activeVertices: [5, 6],
			activeEdges: [8],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5, 6, 7, 8],
			activeVertices: [5, 6],
			activeEdges: [8],
			highlightCriticalPath: false,
		},
		pulses: [],
	},
	{
		id: "critical-summary",
		mode: "activity",
		chapterTitle: "04 算 e / l 与关键路径",
		badge: "关键路径确定 + 408 提速陷阱",
		pauseSec: 1.5,
		actionSec: 1.5,
		tone: "rose",
		headline: "串联 d = 0 活动得关键路径 V1 → V3 → V4 → V6（长度 = 2+4+2 = 8）",
		reason: "408 必考提速判错：① 缩短非关键活动（如 a1/a6）工期不变；② 缩短关键活动可加速，但若把 a5 砍到 ≤2，另一路 V1→V2→V4→V6（长 7）也会变成并行关键路径！",
		ruleFormula: "关键路径 V1→V3→V4→V6 (总工期 8)  |  记住：d = 0 才叫关键活动，仅端点 ve=vl 不够！",
		statusActionText: "锁定关键路径",
		before: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5, 6, 7, 8],
			activeVertices: [1, 3, 4, 6],
			activeEdges: [2, 5, 7],
			highlightCriticalPath: false,
		},
		after: {
			ve: TRUE_VE,
			vl: TRUE_VL,
			revealedEdges: [1, 2, 3, 4, 5, 6, 7, 8],
			activeVertices: [1, 3, 4, 6],
			activeEdges: [2, 5, 7],
			highlightCriticalPath: true,
		},
		pulses: [],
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
		const startFrame = cursor;
		const actionStartFrame = cursor + pauseFrames;
		const actionEndFrame = actionStartFrame + actionFrames;
		const endFrame = actionEndFrame;
		steps.push({ ...spec, startFrame, actionStartFrame, actionEndFrame, endFrame });
		cursor = endFrame;
	}
	return { steps, totalFrames: cursor };
}

function quadPoint(
	p0: { x: number; y: number },
	c: { x: number; y: number },
	p2: { x: number; y: number },
	t: number,
) {
	const inv = 1 - t;
	return {
		x: inv * inv * p0.x + 2 * inv * t * c.x + t * t * p2.x,
		y: inv * inv * p0.y + 2 * inv * t * c.y + t * t * p2.y,
	};
}

function shortenLine(p1: { x: number; y: number }, p2: { x: number; y: number }, r: number) {
	const dx = p2.x - p1.x;
	const dy = p2.y - p1.y;
	const len = Math.hypot(dx, dy) || 1;
	const ux = dx / len;
	const uy = dy / len;
	return {
		start: { x: p1.x + ux * r, y: p1.y + uy * r },
		end: { x: p2.x - ux * (r + 3), y: p2.y - uy * (r + 3) },
	};
}

export default function AoeCriticalPathLesson({
	lessonTitle = "AOE 网关键路径全解（ve · vl · e · l 计算精讲）",
}: AoeCriticalPathLessonProps) {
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
		? "先看公式 · 思考中"
		: rawActionProgress < 0.92
			? currentStep.statusActionText
			: "本步推导完成";

	const showAfter = !isInPause && rawActionProgress >= 0.6;
	const viewState = showAfter ? currentStep.after : currentStep.before;

	const vertexById = (id: number) => VERTICES[id - 1];

	return (
		<AbsoluteFill
			style={{
				backgroundColor: IRIS.bg,
				color: IRIS.text,
				userSelect: "none",
				WebkitUserSelect: "none",
				fontFamily: "'Roboto', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
				padding: "24px 56px 20px",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
			}}
		>
			{/* HeaderBar */}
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
							408 数据结构 · 第六章 图 · 拓扑顺推 max 算 ve、逆推 min 算 vl 与活动余量判定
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

			{/* ExplanationZone */}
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
						fontSize: 13.5,
						fontWeight: 700,
						color: tone.fg,
					}}
				>
					{currentStep.ruleFormula}
				</div>
			</div>

			{/* Main 365px Open Stage */}
			<div
				style={{
					position: "relative",
					width: 1168,
					height: 365,
					borderTop: `1px solid ${IRIS.border}`,
					paddingTop: 10,
				}}
			>
				{/* === 左侧 DAG 有向图 (0..635) === */}
				<div style={{ position: "absolute", left: 0, top: 8, width: 635, height: 356 }}>
					<svg
						width={635}
						height={356}
						viewBox="0 0 635 356"
						style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
					>
						<defs>
							{(
								[
									["arrow-dim", "rgba(0, 0, 0, 0.25)"],
									["arrow-iris", IRIS.iris],
									["arrow-amber", IRIS.amber],
									["arrow-cyan", IRIS.cyan],
									["arrow-mint", IRIS.mint],
									["arrow-rose", IRIS.rose],
								] as const
							).map(([markerId, color]) => (
								<marker
									key={markerId}
									id={markerId}
									markerWidth={8}
									markerHeight={8}
									refX={6.8}
									refY={4}
									orient="auto"
								>
									<polygon points="0,1 8,4 0,7" fill={color} />
								</marker>
							))}
						</defs>

						{EDGES.map((edge) => {
							const p1 = vertexById(edge.from);
							const p2 = vertexById(edge.to);
							const isCriticalShown = viewState.highlightCriticalPath && edge.critical;
							const isActive = viewState.activeEdges.includes(edge.id);

							let strokeCol = "rgba(0, 0, 0, 0.16)";
							let marker = "url(#arrow-dim)";
							let sw = 1.8;

							if (isCriticalShown) {
								strokeCol = IRIS.rose;
								marker = "url(#arrow-rose)";
								sw = 3.2;
							} else if (isActive) {
								strokeCol = tone.fg;
								marker = `url(#arrow-${currentStep.tone})`;
								sw = 2.6;
							}

							if (edge.ctrl) {
								const s = shortenLine(p1, edge.ctrl, 24);
								const e = shortenLine(edge.ctrl, p2, 25);
								return (
									<path
										key={edge.id}
										d={`M ${s.start.x} ${s.start.y} Q ${edge.ctrl.x} ${edge.ctrl.y} ${e.end.x} ${e.end.y}`}
										fill="none"
										stroke={strokeCol}
										strokeWidth={sw}
										markerEnd={marker}
									/>
								);
							}

							const seg = shortenLine(p1, p2, 25);
							return (
								<line
									key={edge.id}
									x1={seg.start.x}
									y1={seg.start.y}
									x2={seg.end.x}
									y2={seg.end.y}
									stroke={strokeCol}
									strokeWidth={sw}
									markerEnd={marker}
								/>
							);
						})}
					</svg>

					{/* 边名 + 工期常驻胶囊 */}
					{EDGES.map((edge) => {
						const isCriticalShown = viewState.highlightCriticalPath && edge.critical;
						const isActive = viewState.activeEdges.includes(edge.id);
						return (
							<div
								key={edge.id}
								style={{
									position: "absolute",
									left: edge.labelPos.x,
									top: edge.labelPos.y,
									transform: "translate(-50%, -50%)",
									padding: "1px 7px",
									borderRadius: 999,
									backgroundColor: isCriticalShown
										? IRIS.roseSoft
										: isActive
											? tone.bg
											: "rgba(255,255,255,0.95)",
									border: `1px solid ${
										isCriticalShown ? IRIS.rose : isActive ? tone.fg : "rgba(0,0,0,0.09)"
									}`,
									fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
									fontSize: 11.5,
									fontWeight: isCriticalShown || isActive ? 800 : 600,
									color: isCriticalShown ? IRIS.rose : isActive ? tone.fg : IRIS.textMuted,
									whiteSpace: "nowrap",
									zIndex: 4,
								}}
							>
								{edge.name}:{edge.w}
							</div>
						);
					})}

					{/* 流动数值脉冲（顺推 ve=max / 逆推 vl=min），停在各条弧中段避免汇聚时在圆心重叠 */}
					{!isInPause &&
						currentStep.pulses.map((pulse, idx) => {
							const edge = EDGES[pulse.edgeId - 1];
							const pStart = vertexById(pulse.dir === "fwd" ? edge.from : edge.to);
							const pEnd = vertexById(pulse.dir === "fwd" ? edge.to : edge.from);
							const tSpan = interpolate(easedAction, [0, 1], [0.22, 0.72]);
							const pt = edge.ctrl
								? quadPoint(pStart, edge.ctrl, pEnd, tSpan)
								: {
										x: interpolate(tSpan, [0, 1], [pStart.x, pEnd.x]),
										y: interpolate(tSpan, [0, 1], [pStart.y, pEnd.y]),
									};
							const op = interpolate(rawActionProgress, [0, 0.14, 0.84, 0.96], [0, 1, 1, 0], {
								extrapolateLeft: "clamp",
								extrapolateRight: "clamp",
							});
							const ptTone = getTone(pulse.tone);
							return (
								<div
									key={idx}
									style={{
										position: "absolute",
										left: pt.x,
										top: pt.y,
										transform: "translate(-50%, -50%)",
										padding: "2px 8px",
										borderRadius: 999,
										backgroundColor: IRIS.bg,
										border: `1.5px solid ${ptTone.fg}`,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 11.5,
										fontWeight: 900,
										color: ptTone.fg,
										whiteSpace: "nowrap",
										opacity: op,
										zIndex: 12,
									}}
								>
									{pulse.text}
								</div>
							);
						})}

					{/* 顶点圆 V1..V6 与贴身 ve / vl 标签 */}
					{VERTICES.map((v) => {
						const veVal = viewState.ve[v.id - 1];
						const vlVal = viewState.vl[v.id - 1];
						const isActive = viewState.activeVertices.includes(v.id);
						const onCrit =
							viewState.highlightCriticalPath && [1, 3, 4, 6].includes(v.id);

						return (
							<React.Fragment key={v.id}>
								<div
									style={{
										position: "absolute",
										left: v.x,
										top: v.y,
										transform: "translate(-50%, -50%)",
										width: 44,
										height: 44,
										borderRadius: "9999px",
										border: `${onCrit || isActive ? 2.2 : 1.6}px solid ${
											onCrit ? IRIS.rose : isActive ? tone.fg : "rgba(0,0,0,0.16)"
										}`,
										backgroundColor: onCrit
											? IRIS.roseSoft
											: isActive
												? tone.bg
												: IRIS.bgElevated,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 15,
										fontWeight: 800,
										color: onCrit ? IRIS.rose : isActive ? tone.fg : IRIS.text,
										zIndex: 6,
									}}
								>
									{v.label}
								</div>

								{/* 顶点紧邻 ve / vl 实时读数 */}
								<div
									style={{
										position: "absolute",
										left: v.x,
										top: v.y + (v.id === 5 || v.id === 2 ? -33 : 33),
										transform: "translate(-50%, -50%)",
										display: "flex",
										alignItems: "center",
										gap: 4,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 10.5,
										fontWeight: 800,
										whiteSpace: "nowrap",
										backgroundColor: "rgba(255,255,255,0.92)",
										padding: "0 4px",
										borderRadius: 4,
										zIndex: 7,
									}}
								>
									<span style={{ color: veVal !== null ? IRIS.iris : IRIS.textDim }}>
										ve={veVal ?? "?"}
									</span>
									<span style={{ color: IRIS.border }}>/</span>
									<span style={{ color: vlVal !== null ? IRIS.amber : IRIS.textDim }}>
										vl={vlVal ?? "?"}
									</span>
								</div>
							</React.Fragment>
						);
					})}
				</div>

				{/* === 右侧统计对照区 (660..1168): 事件表 ve/vl + 活动明细表 e/l/d === */}
				<div
					style={{
						position: "absolute",
						top: 10,
						left: 658,
						width: 510,
						height: 344,
						borderLeft: `1px solid ${IRIS.border}`,
						paddingLeft: 24,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					{/* 1. 事件表 V1..V6 */}
					<div>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								marginBottom: 6,
							}}
						>
							<span style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.text }}>
								事件（顶点）最早 / 最迟发生时间
							</span>
							<span style={{ fontSize: 11.5, color: IRIS.textDim }}>
								顺推取 max · 逆推取 min
							</span>
						</div>

						<div
							style={{
								display: "grid",
								gridTemplateColumns: "64px repeat(6, minmax(0, 1fr))",
								borderTop: `1px solid ${IRIS.border}`,
								borderBottom: `1px solid ${IRIS.border}`,
								fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
								fontSize: 12,
							}}
						>
							<div style={{ padding: "4px 6px", fontWeight: 700, color: IRIS.textDim }}>事件</div>
							{VERTICES.map((v) => (
								<div
									key={v.id}
									style={{
										padding: "4px 0",
										textAlign: "center",
										fontWeight: 800,
										color: viewState.activeVertices.includes(v.id) ? tone.fg : IRIS.text,
										backgroundColor: viewState.activeVertices.includes(v.id) ? tone.bg : undefined,
									}}
								>
									{v.label}
								</div>
							))}

							<div style={{ padding: "4px 6px", fontWeight: 700, color: IRIS.iris, borderTop: `1px solid ${IRIS.border}` }}>
								ve
							</div>
							{viewState.ve.map((val, idx) => (
								<div
									key={idx}
									style={{
										padding: "4px 0",
										textAlign: "center",
										fontWeight: 800,
										color: val !== null ? IRIS.iris : IRIS.textDim,
										borderTop: `1px solid ${IRIS.border}`,
									}}
								>
									{val ?? "·"}
								</div>
							))}

							<div style={{ padding: "4px 6px", fontWeight: 700, color: IRIS.amber, borderTop: `1px solid ${IRIS.border}` }}>
								vl
							</div>
							{viewState.vl.map((val, idx) => (
								<div
									key={idx}
									style={{
										padding: "4px 0",
										textAlign: "center",
										fontWeight: 800,
										color: val !== null ? IRIS.amber : IRIS.textDim,
										borderTop: `1px solid ${IRIS.border}`,
									}}
								>
									{val ?? "·"}
								</div>
							))}
						</div>
					</div>

					{/* 2. 活动表 a1..a8 */}
					<div>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								marginBottom: 4,
							}}
						>
							<span style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.text }}>
								活动（有向边）关键余量表
							</span>
							<span style={{ fontSize: 11.5, color: IRIS.textDim }}>
								e = ve(尾) · l = vl(头)−w · d = l−e
							</span>
						</div>

						<div
							style={{
								fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
								fontSize: 11.5,
								borderTop: `1px solid ${IRIS.border}`,
							}}
						>
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "92px 46px 56px 76px 58px 1fr",
									padding: "4px 6px",
									color: IRIS.textDim,
									fontWeight: 700,
									borderBottom: `1px solid ${IRIS.border}`,
								}}
							>
								<span>活动(弧)</span>
								<span>w</span>
								<span>e</span>
								<span>l</span>
								<span>d=l−e</span>
								<span>判定</span>
							</div>

							{EDGES.map((edge) => {
								const shown = viewState.revealedEdges.includes(edge.id);
								const d = edge.lVal - edge.eVal;
								const isCritRow = shown && edge.critical;
								return (
									<div
										key={edge.id}
										style={{
											display: "grid",
											gridTemplateColumns: "92px 46px 56px 76px 58px 1fr",
											padding: "3.5px 6px",
											alignItems: "center",
											borderBottom: `1px solid ${IRIS.border}`,
											backgroundColor: isCritRow ? IRIS.roseSoft : undefined,
											color: isCritRow ? IRIS.rose : IRIS.text,
											fontWeight: isCritRow ? 800 : 600,
										}}
									>
										<span>
											{edge.name}(V{edge.from}→V{edge.to})
										</span>
										<span>{edge.w}</span>
										<span style={{ color: shown ? IRIS.cyan : IRIS.textDim }}>
											{shown ? edge.eVal : "·"}
										</span>
										<span style={{ color: shown ? IRIS.amber : IRIS.textDim }}>
											{shown ? edge.lVal : "·"}
										</span>
										<span>{shown ? d : "·"}</span>
										<span>
											{!shown ? (
												<span style={{ color: IRIS.textDim }}>待算</span>
											) : edge.critical ? (
												<span style={{ color: IRIS.rose, fontWeight: 900 }}>★ 关键</span>
											) : (
												<span style={{ color: IRIS.textMuted }}>可延 {d}</span>
											)}
										</span>
									</div>
								);
							})}
						</div>
					</div>
				</div>
			</div>

			{/* Footer */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					paddingTop: 8,
					borderTop: `1px solid ${IRIS.border}`,
					fontSize: 12.5,
					color: IRIS.textDim,
				}}
			>
				<span>408 第六章口诀：顺推取大定 ve，逆推取小定 vl；e 看弧尾 l 减权，d=0 连出关键路</span>
				<span style={{ fontWeight: 600, color: IRIS.irisBright }}>
					Aqua Blog · 408 AOE Network
				</span>
			</div>
		</AbsoluteFill>
	);
}
