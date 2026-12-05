import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface BTreeOpsLessonProps extends Record<string, unknown> {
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
	cyanSoft: "rgba(2, 132, 199, 0.08)",
	mint: "#059669",
	mintSoft: "rgba(5, 150, 105, 0.08)",
	rose: "#E11D48",
	roseSoft: "rgba(225, 29, 72, 0.08)",
	amber: "#D97706",
	amberSoft: "rgba(217, 119, 6, 0.08)",
} as const;

type PhaseMode = "intro" | "insert" | "delete" | "summary";
type ToneKind = "iris" | "mint" | "amber" | "rose" | "cyan";

interface BTreeNodeSpec {
	id: string;
	keys: number[];
	x: number;
	y: number;
	state?: "normal" | "active" | "overflow" | "underflow" | "rich" | "promoted";
	highlightKeyIdx?: number;
	label?: string;
}

interface OptionCallout {
	x: number;
	y: number;
	text: string;
	tone: ToneKind;
	chosen?: boolean;
}

interface BTreeState {
	nodes: BTreeNodeSpec[];
	edges: Array<[string, string]>;
	activeEdgeIdx?: number[];
	optionCallouts?: OptionCallout[];
	height: number;
	showNullLeaves?: boolean;
	statusChip: string;
	statusSub: string;
}

type BTreeFlowSpec =
	| { kind: "none" }
	| { kind: "fly"; text: string; from: { x: number; y: number }; to: { x: number; y: number }; tone: ToneKind }
	| {
			kind: "route";
			waypoints: Array<{ x: number; y: number; text: string; tone: ToneKind }>;
	  }
	| {
			kind: "dual-fly";
			a: { text: string; from: { x: number; y: number }; to: { x: number; y: number }; tone: ToneKind };
			b: { text: string; from: { x: number; y: number }; to: { x: number; y: number }; tone: ToneKind };
	  };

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
	before: BTreeState;
	after: BTreeState;
	flow: BTreeFlowSpec;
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
	// ============ 01 5 阶 B 树定义与结构 ============
	{
		id: "def-intro",
		mode: "intro",
		chapterTitle: "01 5阶B树定义与结构",
		badge: "m = 5 阶 B 树约束",
		pauseSec: 1.6,
		actionSec: 2.0,
		holdSec: 2.2,
		tone: "iris",
		headline: "5 阶 B 树：根至少 1 键，其余节点关键字严格落在 [2, 4] 之间",
		reason: "下面我们自始至终只用同一棵 5 阶 B 树演练全部情况！n 个关键字节点有 n+1 棵子树，所有外部失败节点 F 全位于同一底层。",
		ruleFormula: "m=5 ⇒ 上限 m−1=4，非根下限 ⌈m/2⌉−1=2；树中当前 15 键对应 16 个失败节点 F",
		statusActionText: "标出底层失败节点 F",
		before: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "active", label: "满根 [20,40,60,80] (4/4)" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal", label: "2键" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal", label: "2键(下限)" },
				{ id: "l3", keys: [45, 50], x: 356, y: 196, state: "normal", label: "2键" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal", label: "2键" },
				{ id: "l5", keys: [85, 90, 95], x: 660, y: 196, state: "normal", label: "3键" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			height: 2,
			showNullLeaves: false,
			statusChip: "初始 5 阶 B 树：h = 2，共 15 个关键字",
			statusSub: "所有非根节点均满足 2 ≤ keys ≤ 4",
		},
		after: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "active", label: "根 (5 棵子树)" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 356, y: 196, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal" },
				{ id: "l5", keys: [85, 90, 95], x: 660, y: 196, state: "normal" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			height: 2,
			showNullLeaves: true,
			statusChip: "共有 n+1 = 15+1 = 16 个失败节点 F",
			statusSub: "所有空指针失败节点同处最底一层",
		},
		flow: { kind: "none" },
	},

	// ============ 02 同一棵树内完成插入：每次先从根逐层比大小找位置，再插入，再调分裂 ============
	{
		id: "ins-55",
		mode: "insert",
		chapterTitle: "02 查找定位与级联分裂",
		badge: "插入① · 查根比对再插 55",
		pauseSec: 1.4,
		actionSec: 1.9,
		holdSec: 0.9,
		tone: "cyan",
		headline: "情况 1（逐层找位 + 未满直插）：55 先从根比较 40 < 55 < 60，下行定位第 3 叶再插入",
		reason: "插入不能凭空飞入：先在根比出 40 < 55 < 60 沿第 3 指针下到 [45, 50]，再比 55 > 50 嵌入末尾得 [45, 50, 55]。",
		ruleFormula: "根比: 40<55<60 ↓  ⇒  叶比: 55>50  ⇒  嵌入 [45, 50, 55]（未满 3 ≤ 4）",
		statusActionText: "根比较 → 下行 → 嵌入 55",
		before: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "active" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 356, y: 196, state: "active", label: "目标第 3 叶" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal" },
				{ id: "l5", keys: [85, 90, 95], x: 660, y: 196, state: "normal" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			activeEdgeIdx: [2],
			height: 2,
			statusChip: "待插入：55（从根 [20,40,60,80] 开始对比）",
			statusSub: "先查到第 3 个终端节点再确认是否有空位",
		},
		after: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "normal" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 356, y: 196, state: "rich", highlightKeyIdx: 2, label: "3键富余" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal" },
				{ id: "l5", keys: [85, 90, 95], x: 660, y: 196, state: "normal" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			height: 2,
			statusChip: "55 定位并插入完成 → 第 3 叶转为 3 键富余态",
			statusSub: "未超出上限 4，无需调整",
		},
		flow: {
			kind: "route",
			waypoints: [
				{ x: 390, y: 18, text: "查根: 40<55<60 ↓", tone: "iris" },
				{ x: 392, y: 162, text: "55>50 插入!", tone: "cyan" },
			],
		},
	},
	{
		id: "ins-100",
		mode: "insert",
		chapterTitle: "02 查找定位与级联分裂",
		badge: "插入② · 查根右进插 100",
		pauseSec: 1.3,
		actionSec: 1.9,
		holdSec: 0.9,
		tone: "cyan",
		headline: "插入 100：从根对比 100 > 80 走最右指针，落入最右叶 [85, 90, 95, 100]",
		reason: "先在根节点与最大键 80 比较（100 > 80），沿最右分支进第 5 叶，再比 100 > 95 插入末尾（4/4 满）。",
		ruleFormula: "根比: 100>80 ↘  ⇒  叶比: 100>95  ⇒  [85, 90, 95, 100]（满 4 键）",
		statusActionText: "根比较 100>80 → 嵌入右叶",
		before: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "active" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 356, y: 196, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal" },
				{ id: "l5", keys: [85, 90, 95], x: 660, y: 196, state: "active", label: "目标第 5 叶" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			activeEdgeIdx: [4],
			height: 2,
			statusChip: "待插入：100（先在根比出 100 > 80）",
			statusSub: "沿最右指针下行至第 5 叶",
		},
		after: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "normal", label: "注意：根与第5叶均满 4/4！" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 356, y: 196, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal" },
				{ id: "l5", keys: [85, 90, 95, 100], x: 660, y: 196, state: "active", highlightKeyIdx: 3, label: "满 4/4 键" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			height: 2,
			statusChip: "最右叶与根节点同时达到 4/4 满员态！",
			statusSub: "下一步插入 92 将先定位插入叶，再触发级联分裂",
		},
		flow: {
			kind: "route",
			waypoints: [
				{ x: 448, y: 18, text: "查根: 100>80 ↘", tone: "iris" },
				{ x: 710, y: 162, text: "100>95 插入!", tone: "cyan" },
			],
		},
	},
	{
		id: "ins-92-find",
		mode: "insert",
		chapterTitle: "02 查找定位与级联分裂",
		badge: "插入③a · 先查根定位再插 92",
		pauseSec: 1.4,
		actionSec: 2.0,
		holdSec: 1.2,
		tone: "rose",
		headline: "插 92 第一步（先查找再落位）：根比 92 > 80 进最右叶，比 90 < 92 < 95 插入引发上溢！",
		reason: "必须先把 92 从根一路比较下来放入 [85, 90, 95, 100] 中间，形成 5 键 [85, 90, 92, 95, 100] 上溢态，然后才开始分裂调整！",
		ruleFormula: "根比: 92>80 ↘  ⇒  叶比: 90<92<95  ⇒  [85, 90, 92*, 95, 100]（5 键上溢！）",
		statusActionText: "根比较 92>80 → 落叶上溢",
		before: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "active" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 356, y: 196, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal" },
				{ id: "l5", keys: [85, 90, 95, 100], x: 660, y: 196, state: "active", label: "比较 90 < 92 < 95" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			activeEdgeIdx: [4],
			height: 2,
			statusChip: "待插入：92（从根逐层查找落入第 5 叶）",
			statusSub: "先插入后判断是否超限（4→5 即将上溢）",
		},
		after: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "normal", label: "父根也满 4/4！" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 356, y: 196, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal" },
				{
					id: "l5",
					keys: [85, 90, 92, 95, 100],
					x: 660,
					y: 196,
					state: "overflow",
					highlightKeyIdx: 2,
					label: "落入后上溢 5 键 (>4)！",
				},
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			height: 2,
			statusChip: "92 已按大小插进 90 与 95 之间 → 触发 5 键上溢",
			statusSub: "下一步取第 ⌈5/2⌉ = 3 位 92 向上分裂调整！",
		},
		flow: {
			kind: "route",
			waypoints: [
				{ x: 448, y: 18, text: "查根: 92>80 ↘", tone: "iris" },
				{ x: 660, y: 162, text: "90<92<95 上溢!", tone: "rose" },
			],
		},
	},
	{
		id: "ins-92-leaf",
		mode: "insert",
		chapterTitle: "02 查找定位与级联分裂",
		badge: "插入③b · 叶子上溢分裂（92 ↑）",
		pauseSec: 1.4,
		actionSec: 1.1,
		holdSec: 1.1,
		tone: "amber",
		headline: "情况 2（叶分裂调整）：[85, 90, 92*, 95, 100] 取中位 92 上移进父根！",
		reason: "第 3 位 92 升入父根 [20, 40, 60, 80]，原叶裂成 [85, 90] 与 [95, 100]；但父根接纳 92 后也满溢出成 5 键！",
		ruleFormula: "[85, 90, 92*, 95, 100] ⇒ 92 ↑ 挤入父根成 [20, 40, 60, 80, 92]（父根上溢！）",
		statusActionText: "叶分裂 · 92 上升挤父",
		before: {
			nodes: [
				{ id: "r", keys: [20, 40, 60, 80], x: 390, y: 58, state: "active", label: "根已满 4/4 即将接纳 92" },
				{ id: "l1", keys: [10, 15], x: 76, y: 196, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 222, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 356, y: 196, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 492, y: 196, state: "normal" },
				{
					id: "l5",
					keys: [85, 90, 92, 95, 100],
					x: 660,
					y: 196,
					state: "overflow",
					highlightKeyIdx: 2,
					label: "取中位 92 ↑",
				},
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
			],
			activeEdgeIdx: [4],
			height: 2,
			statusChip: "第 1 级调整：叶子分裂 92 上升",
			statusSub: "中位 92 进父根，左右各留 2 键",
		},
		after: {
			nodes: [
				{
					id: "r",
					keys: [20, 40, 60, 80, 92],
					x: 390,
					y: 58,
					state: "overflow",
					highlightKeyIdx: 2,
					label: "父根也上溢 5 键 (>4)！取中位 60",
				},
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
				["r", "l6"],
			],
			height: 2,
			statusChip: "连续上溢！父根变成 [20, 40, 60*, 80, 92]",
			statusSub: "必须继续取根第 3 位 60 向上分裂",
		},
		flow: { kind: "fly", text: "92 ↑", from: { x: 660, y: 196 }, to: { x: 472, y: 58 }, tone: "amber" },
	},
	{
		id: "ins-92-root",
		mode: "insert",
		chapterTitle: "02 查找定位与级联分裂",
		badge: "插入③c · 根也分裂！树高 2 → 3",
		pauseSec: 1.4,
		actionSec: 1.15,
		holdSec: 1.2,
		tone: "iris",
		headline: "情况 3（级联分裂长高）：满根 [20, 40, 60*, 80, 92] 裂变，60 登顶建第 3 层新根！",
		reason: "仅当『根节点』分裂时 B 树高度才会 +1：60 升为顶根，原根拆成左右两内部节点 [20, 40] 与 [80, 92] 各领 3 子树！",
		ruleFormula: "60 ↑ 成新根 [60]；内部层拆成 [20, 40] 与 [80, 92]（树高 h: 2 → 3）",
		statusActionText: "60 升顶 · 树高增为 3",
		before: {
			nodes: [
				{
					id: "r",
					keys: [20, 40, 60, 80, 92],
					x: 390,
					y: 120,
					state: "overflow",
					highlightKeyIdx: 2,
					label: "根上溢 5 键 → 中位 60 升顶",
				},
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l5"],
				["r", "l6"],
			],
			height: 2,
			statusChip: "第 2 级调整：根节点分裂",
			statusSub: "60 上升建新顶根，整棵树长高到 3 层",
		},
		after: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "promoted", highlightKeyIdx: 0, label: "第 3 层新根 [60]" },
				{ id: "m1", keys: [20, 40], x: 192, y: 132, state: "normal" },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [25, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "rich" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			height: 3,
			statusChip: "树已长高至 3 层（h = 3）",
			statusSub: "再用这棵 3 层树演示一次『3 层逐级查找再插入 18』！",
		},
		flow: { kind: "fly", text: "60 ↑ 升新根", from: { x: 390, y: 120 }, to: { x: 390, y: 40 }, tone: "iris" },
	},
	{
		id: "ins-18",
		mode: "insert",
		chapterTitle: "02 查找定位与级联分裂",
		badge: "插入④ · 3层树逐级查根定位 18",
		pauseSec: 1.5,
		actionSec: 2.5,
		holdSec: 1.2,
		tone: "mint",
		headline: "3 层全路径查找再插入 18：顶根 18 < 60 → 内层 18 < 20 → 落最左叶 [10, 15, 18]",
		reason: "清晰感受完整检索路线：第 1 层比 60 往左，第 2 层比 20 往左，到第 3 层最左叶比 18 > 15 落入末尾，形成 3 键富余叶！",
		ruleFormula: "顶根 18<60 ↙  ⇒  内层 18<20 ↙  ⇒  最左叶 18>15 插入 [10, 15, 18]（3 键）",
		statusActionText: "3层查找 → 嵌入 18",
		before: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "active" },
				{ id: "m1", keys: [20, 40], x: 192, y: 132, state: "active" },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "active", label: "目标第 1 叶" },
				{ id: "l2", keys: [25, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "rich" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			activeEdgeIdx: [0, 2],
			height: 3,
			statusChip: "待插入：18（从 3 层顶根逐层比较查找）",
			statusSub: "第 1 层 18<60 → 第 2 层 18<20 → 第 3 层 [10, 15]",
		},
		after: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [20, 40], x: 192, y: 132, state: "normal" },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15, 18], x: 66, y: 248, state: "rich", highlightKeyIdx: 2, label: "3键富余" },
				{ id: "l2", keys: [25, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "rich" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			height: 3,
			statusChip: "3 层 B 树构建完成（h = 3，共 19 键）",
			statusSub: "接下来所有删除情况全部在这同一棵 3 层树上完成！",
		},
		flow: {
			kind: "route",
			waypoints: [
				{ x: 368, y: 16, text: "顶根: 18<60 ↙", tone: "iris" },
				{ x: 170, y: 108, text: "内层: 18<20 ↙", tone: "cyan" },
				{ x: 96, y: 214, text: "18>15 插入!", tone: "mint" },
			],
		},
	},

	// ============ 03 同一棵树内完成全部删除：双侧均可借 → 直接删 → 非叶双替代 → 双侧合并与自然降高 (h: 3→2) ============
	{
		id: "del-25-underflow",
		mode: "delete",
		chapterTitle: "03 删除·双方案与降高",
		badge: "删除①a · 删 25 遇左右兄都够借",
		pauseSec: 1.6,
		actionSec: 1.0,
		holdSec: 1.2,
		tone: "rose",
		headline: "情况 1（下溢 · 左右均可借）：删 25 后 [30] 仅 1 键下溢，左右兄弟均有 3 键！",
		reason: "看 [30] 的相邻兄弟：左兄 [10,15,18]（3 键）和右兄 [45,50,55]（3 键）均高于下限 2，两种借法都合法！",
		ruleFormula: "方案 A（向红框左兄借）：父 20↓ 兄 18↑   |   方案 B（向右兄借）：父 40↓ 兄 45↑",
		statusActionText: "标出左借 / 右借双方案",
		before: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [20, 40], x: 192, y: 132, state: "normal" },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15, 18], x: 66, y: 248, state: "rich", highlightKeyIdx: 2 },
				{ id: "l2", keys: [25, 30], x: 192, y: 248, state: "active", highlightKeyIdx: 0, label: "删 25" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "rich", highlightKeyIdx: 0 },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			height: 3,
			statusChip: "准备删除叶子关键值 25",
			statusSub: "删后只剩 1 键将触发下溢",
		},
		after: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [20, 40], x: 192, y: 132, state: "active" },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15, 18], x: 66, y: 248, state: "rich", highlightKeyIdx: 2 },
				{ id: "l2", keys: [30], x: 192, y: 248, state: "underflow", label: "1 < 2 下溢！" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "rich", highlightKeyIdx: 0 },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			optionCallouts: [
				{ x: 96, y: 188, text: "方案A(左借): 20↓ 18↑ ✓", tone: "mint", chosen: true },
				{ x: 288, y: 188, text: "方案B(也可右借): 40↓ 45↑", tone: "cyan" },
			],
			height: 3,
			statusChip: "左右两兄均富余，两种借位方案皆正确！",
			statusSub: "左借得 [18,40]；若选右借则变成 [20,45] 与 [30,40]",
		},
		flow: { kind: "fly", text: "−25", from: { x: 174, y: 248 }, to: { x: 192, y: 318 }, tone: "rose" },
	},
	{
		id: "del-25-borrow",
		mode: "delete",
		chapterTitle: "03 删除·双方案与降高",
		badge: "删除①b · 执行左借（父20↓ 兄18↑）",
		pauseSec: 1.5,
		actionSec: 1.15,
		holdSec: 1.2,
		tone: "mint",
		headline: "按方案 A 左借：父分隔键 20 下移进 [20, 30]，左兄最大 18 上移补进 [18, 40]",
		reason: "注：若刚才选方案 B 右借（40↓ 进 [30,40]、45↑ 进 [20,45]）也完全等价正确；无论向左还是向右借，都必须『父下兄上』！",
		ruleFormula: "执行左借：20 ↓ 救活中叶 [20, 30]；左兄最大 18 ↑ 进父节点 [18, 40]",
		statusActionText: "父 20 ↓ · 左兄 18 ↑",
		before: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [20, 40], x: 192, y: 132, state: "active", highlightKeyIdx: 0 },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15, 18], x: 66, y: 248, state: "rich", highlightKeyIdx: 2 },
				{ id: "l2", keys: [30], x: 192, y: 248, state: "underflow" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "rich" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			activeEdgeIdx: [2, 3],
			optionCallouts: [
				{ x: 96, y: 188, text: "方案A(执行左借): 20↓ 18↑", tone: "mint", chosen: true },
				{ x: 288, y: 188, text: "亦可右借: 40↓ 45↑", tone: "cyan" },
			],
			height: 3,
			statusChip: "正在按方案 A 借位调整",
			statusSub: "保持 15 < 18 < 20 < 30 < 40 严格升序",
		},
		after: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [18, 40], x: 192, y: 132, state: "promoted", highlightKeyIdx: 0 },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal", label: "2键" },
				{ id: "l2", keys: [20, 30], x: 192, y: 248, state: "normal", highlightKeyIdx: 0, label: "2键恢复" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "rich", label: "3键富余" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			height: 3,
			statusChip: "借位完成（左借：20 下沉，18 升入父节点）",
			statusSub: "左子树 [10,15] | [20,30] | [45,50,55] 全部合法",
		},
		flow: {
			kind: "dual-fly",
			a: { text: "父 20 ↓", from: { x: 174, y: 132 }, to: { x: 192, y: 248 }, tone: "amber" },
			b: { text: "兄 18 ↑", from: { x: 96, y: 248 }, to: { x: 174, y: 132 }, tone: "mint" },
		},
	},
	{
		id: "del-55-direct",
		mode: "delete",
		chapterTitle: "03 删除·双方案与降高",
		badge: "删除② · 终端节点富余直接删 55",
		pauseSec: 1.4,
		actionSec: 0.9,
		tone: "mint",
		headline: "情况 2（终端富余直接删）：删去 [45, 50, 55] 的 55，剩 [45, 50]（仍 ≥ 2 键）",
		reason: "剩余关键字个数 2 不低于下限 ⌈5/2⌉−1 = 2，直接移除即可，无需向兄弟借或合并。",
		ruleFormula: "删 55：3 键 → 2 键 ≥ 下限 2  ⇒  直接结束",
		statusActionText: "直接移除 55",
		before: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [18, 40], x: 192, y: 132, state: "normal" },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50, 55], x: 316, y: 248, state: "active", highlightKeyIdx: 2, label: "删 55 (3→2)" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			height: 3,
			statusChip: "直接删除富余叶中的 55",
			statusSub: "删完后左侧三个叶节点均处于下限 2 键",
		},
		after: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [18, 40], x: 192, y: 132, state: "normal", label: "下限 2 键" },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "normal" },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 316, y: 248, state: "normal", label: "2键" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal" },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			height: 3,
			statusChip: "左半区已全面退守到 2 键临界态",
			statusSub: "接下来在右半区演示内部节点删除与级联降高！",
		},
		flow: { kind: "fly", text: "−55", from: { x: 352, y: 248 }, to: { x: 352, y: 316 }, tone: "mint" },
	},
	{
		id: "del-80-options",
		mode: "delete",
		chapterTitle: "03 删除·双方案与降高",
		badge: "删除③a · 删非叶 80（前驱/后继双方案）",
		pauseSec: 1.6,
		actionSec: 1.05,
		holdSec: 1.5,
		tone: "cyan",
		headline: "情况 3（非终端删除 · 前驱/后继均可）：删内部 80，既可找前驱 70 也可找后继 85 替代！",
		reason: "非叶节点不能直接删空：左子树最大（直接前驱 70）与右子树最小（直接后继 85）在 408 考试中两种写法全算对！",
		ruleFormula: "方案 A（直接前驱）：用 70 ↑ 替并删 70   |   方案 B（直接后继）：用 85 ↑ 替并删 85",
		statusActionText: "后继 85 ↑ 替代 80",
		before: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [18, 40], x: 192, y: 132, state: "normal" },
				{ id: "m2", keys: [80, 92], x: 580, y: 132, state: "active", highlightKeyIdx: 0, label: "删非叶 80" },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 316, y: 248, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "rich", highlightKeyIdx: 1 },
				{ id: "l5", keys: [85, 90], x: 580, y: 248, state: "rich", highlightKeyIdx: 0 },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			optionCallouts: [
				{ x: 454, y: 190, text: "也可找左前驱 70 ↑", tone: "iris" },
				{ x: 640, y: 190, text: "本次用右后继 85 ↑ ✓", tone: "cyan", chosen: true },
			],
			height: 3,
			statusChip: "两种合法替代方案同时标出（前驱 70 vs 后继 85）",
			statusSub: "执行后继 85 ↑ 顶替，把问题转化成『在叶子删 85』",
		},
		after: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [18, 40], x: 192, y: 132, state: "normal" },
				{ id: "m2", keys: [85, 92], x: 580, y: 132, state: "promoted", highlightKeyIdx: 0 },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 316, y: 248, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "normal", label: "2键不够借" },
				{ id: "l5", keys: [90], x: 580, y: 248, state: "underflow", label: "剩 1 键下溢！" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal", label: "2键不够借" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			optionCallouts: [
				{ x: 510, y: 192, text: "合并选项A: 拉85↓融左兄 ✓", tone: "iris", chosen: true },
				{ x: 666, y: 192, text: "合并选项B: 也可拉92↓融右兄", tone: "amber" },
			],
			height: 3,
			statusChip: "叶子 [90] 下溢且左右兄均只 2 键 → 左右合并均可！",
			statusSub: "可拉 85 融左兄 [65,70]，或拉 92 融右兄 [95,100]",
		},
		flow: { kind: "fly", text: "后继 85 ↑", from: { x: 562, y: 248 }, to: { x: 562, y: 132 }, tone: "cyan" },
	},
	{
		id: "del-merge-leaf",
		mode: "delete",
		chapterTitle: "03 删除·双方案与降高",
		badge: "删除③b · 拉父 85 ↓ 合并左兄",
		pauseSec: 1.6,
		actionSec: 1.15,
		holdSec: 1.2,
		tone: "iris",
		headline: "情况 4（兄弟不够借 → 合并）：拉下 85 融为 [65, 70, 85, 90]，却让父层 [92] 下溢！",
		reason: "选选项 A：85 ↓ 下来把 [65,70] 与 [90] 粘成 4 键；结果中间层节点从 [85, 92] 缩为只剩 [92]（1 键 < 下限 2，引发级联下溢！）。",
		ruleFormula: "85 ↓ 粘合 ⇒ [65, 70, 85, 90]；  但中间层剩 [92]（1 < 2 再次下溢！）",
		statusActionText: "85 ↓ 合并叶 · 父层下溢",
		before: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "normal" },
				{ id: "m1", keys: [18, 40], x: 192, y: 132, state: "normal" },
				{ id: "m2", keys: [85, 92], x: 580, y: 132, state: "active", highlightKeyIdx: 0 },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 316, y: 248, state: "normal" },
				{ id: "l4", keys: [65, 70], x: 454, y: 248, state: "active" },
				{ id: "l5", keys: [90], x: 580, y: 248, state: "underflow" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l5"],
				["m2", "l6"],
			],
			activeEdgeIdx: [5, 6],
			optionCallouts: [
				{ x: 510, y: 192, text: "合并选项A: 拉85↓融左兄 ✓", tone: "iris", chosen: true },
				{ x: 666, y: 192, text: "合并选项B: 也可拉92↓融右兄", tone: "amber" },
			],
			height: 3,
			statusChip: "执行合并选项 A（拉 85↓ 融入左兄）",
			statusSub: "注：若选合并选项 B（拉 92↓ 融右兄），右边变成 [90,92,95,100] 同样会让中间层下溢",
		},
		after: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "active", label: "单键顶根 60 准备下移" },
				{ id: "m1", keys: [18, 40], x: 192, y: 132, state: "normal", label: "左兄仅 2 键(不够借)" },
				{ id: "m2", keys: [92], x: 580, y: 132, state: "underflow", label: "中间层 1<2 下溢！" },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 316, y: 248, state: "normal" },
				{ id: "l4", keys: [65, 70, 85, 90], x: 515, y: 248, state: "promoted", highlightKeyIdx: 2, label: "合为 4 键" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l6"],
			],
			height: 3,
			statusChip: "中间层 [92] 下溢，且左兄 [18, 40] 不够借！",
			statusSub: "必须继续向上层发起第 2 次合并，顶根 60 将被抽空！",
		},
		flow: {
			kind: "dual-fly",
			a: { text: "父 85 ↓", from: { x: 562, y: 132 }, to: { x: 492, y: 248 }, tone: "iris" },
			b: { text: "90 合并 ←", from: { x: 580, y: 248 }, to: { x: 566, y: 214 }, tone: "iris" },
		},
	},
	{
		id: "del-root-shrink",
		mode: "delete",
		chapterTitle: "03 删除·双方案与降高",
		badge: "删除④ · 级联合并抽空顶根，树高 3 → 2",
		pauseSec: 1.6,
		actionSec: 1.25,
		holdSec: 1.5,
		tone: "rose",
		headline: "情况 5（自然级联降高）：顶根 60 ↓ 拉下合为 [18, 40, 60, 92]，原根销毁，树高 3 → 2！",
		reason: "在同一棵树上亲眼见证：中间层 [92] 与 [18, 40] 拉下根 60 融合后，原 3 层顶根变空释放，整棵树回落为 2 层 5 叉根！",
		ruleFormula: "[18, 40] + 顶根 60 ↓ + [92] = 新根 [18, 40, 60, 92]（统领 5 叶子，h: 3 → 2）",
		statusActionText: "顶根 60 ↓ 降为 2 层",
		before: {
			nodes: [
				{ id: "top", keys: [60], x: 390, y: 40, state: "active", highlightKeyIdx: 0, label: "顶根即将被抽空" },
				{ id: "m1", keys: [18, 40], x: 192, y: 132, state: "active" },
				{ id: "m2", keys: [92], x: 580, y: 132, state: "underflow" },
				{ id: "l1", keys: [10, 15], x: 66, y: 248, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 192, y: 248, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 316, y: 248, state: "normal" },
				{ id: "l4", keys: [65, 70, 85, 90], x: 515, y: 248, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 706, y: 248, state: "normal" },
			],
			edges: [
				["top", "m1"],
				["top", "m2"],
				["m1", "l1"],
				["m1", "l2"],
				["m1", "l3"],
				["m2", "l4"],
				["m2", "l6"],
			],
			activeEdgeIdx: [0, 1],
			height: 3,
			statusChip: "触发第 2 级合并：抽空唯一顶根 60",
			statusSub: "[18, 40] 2键 + 60 + [92] 1键 = 4键新根（≤4合法）",
		},
		after: {
			nodes: [
				{
					id: "r",
					keys: [18, 40, 60, 92],
					x: 390,
					y: 66,
					state: "promoted",
					highlightKeyIdx: 2,
					label: "合为 4 键新根（原 3 层顶根已消亡）",
				},
				{ id: "l1", keys: [10, 15], x: 80, y: 214, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 216, y: 214, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 352, y: 214, state: "normal" },
				{ id: "l4", keys: [65, 70, 85, 90], x: 518, y: 214, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 692, y: 214, state: "normal" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l6"],
			],
			height: 2,
			statusChip: "同一棵树自然从 3 层降回 2 层（h: 3 → 2）！",
			statusSub: "全部 5 叶子 [2, 2, 2, 4, 2] 严格合规，共 16 键",
		},
		flow: {
			kind: "dual-fly",
			a: { text: "顶根 60 ↓", from: { x: 390, y: 40 }, to: { x: 348, y: 132 }, tone: "rose" },
			b: { text: "[92] 合拢 ←", from: { x: 580, y: 132 }, to: { x: 472, y: 132 }, tone: "iris" },
		},
	},

	// ============ 04 408 必考公式与口诀总结 ============
	{
		id: "summary",
		mode: "summary",
		chapterTitle: "04 高频公式与总结",
		badge: "高度范围 · 失败节点 · 双方案铁律",
		pauseSec: 1.4,
		actionSec: 1.8,
		holdSec: 1.6,
		tone: "mint",
		headline: "408 考场 B 树全套速查：高度界限 + 借位/替代/合并双方案通则",
		reason: "① 树高 h 只在『根节点』分裂或消亡时增减；② 左/右兄都够借、前驱/后继替代、左/右兄弟都能合并时，408 考试任选一侧均得分！",
		ruleFormula: "最小高 ⌈log_m(n+1)⌉  ≤  h  ≤  ⌊log_{⌈m/2⌉}((n+1)/2)⌋ + 1  |  失败节点恒为 n+1",
		statusActionText: "全章要点汇总",
		before: {
			nodes: [
				{ id: "r", keys: [18, 40, 60, 92], x: 390, y: 66, state: "normal" },
				{ id: "l1", keys: [10, 15], x: 80, y: 196, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 216, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 352, y: 196, state: "normal" },
				{ id: "l4", keys: [65, 70, 85, 90], x: 518, y: 196, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 692, y: 196, state: "normal" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l6"],
			],
			height: 2,
			showNullLeaves: true,
			statusChip: "最终树态：16 键对应 17 个失败节点 F",
			statusSub: "全部操作在一棵树内闭环走完",
		},
		after: {
			nodes: [
				{ id: "r", keys: [18, 40, 60, 92], x: 390, y: 66, state: "promoted" },
				{ id: "l1", keys: [10, 15], x: 80, y: 196, state: "normal" },
				{ id: "l2", keys: [20, 30], x: 216, y: 196, state: "normal" },
				{ id: "l3", keys: [45, 50], x: 352, y: 196, state: "normal" },
				{ id: "l4", keys: [65, 70, 85, 90], x: 518, y: 196, state: "normal" },
				{ id: "l6", keys: [95, 100], x: 692, y: 196, state: "normal" },
			],
			edges: [
				["r", "l1"],
				["r", "l2"],
				["r", "l3"],
				["r", "l4"],
				["r", "l6"],
			],
			height: 2,
			showNullLeaves: true,
			statusChip: "已掌握 5 阶 B 树全部典型与级联情景！",
			statusSub: "插裂级联长高；删转前驱后继，借合左右皆通",
		},
		flow: { kind: "none" },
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
		const holdFrames = Math.round((spec.holdSec ?? 0.6) * fps);
		const startFrame = cursor;
		const actionStartFrame = cursor + pauseFrames;
		const actionEndFrame = actionStartFrame + actionFrames;
		const endFrame = actionEndFrame + holdFrames;
		steps.push({ ...spec, startFrame, actionStartFrame, actionEndFrame, endFrame });
		cursor = endFrame;
	}
	return { steps, totalFrames: cursor };
}

function getNodeColors(state?: BTreeNodeSpec["state"]) {
	switch (state) {
		case "overflow":
		case "underflow":
			return { border: IRIS.rose, bg: IRIS.roseSoft, keyText: IRIS.rose };
		case "promoted":
			return { border: IRIS.amber, bg: IRIS.amberSoft, keyText: IRIS.amber };
		case "rich":
			return { border: IRIS.mint, bg: IRIS.mintSoft, keyText: IRIS.mint };
		case "active":
			return { border: IRIS.irisBright, bg: IRIS.irisGlow, keyText: IRIS.iris };
		default:
			return { border: "rgba(0, 0, 0, 0.16)", bg: IRIS.bgElevated, keyText: IRIS.text };
	}
}

export default function BTreeOpsLesson({
	lessonTitle = "5 阶 B 树全解（定义 · 级联分裂 · 双方案删除与降高）",
}: BTreeOpsLessonProps) {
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
		: rawActionProgress < 0.92
			? currentStep.statusActionText
			: "本步完成";

	const showAfter =
		!isInPause &&
		rawActionProgress >=
			(currentStep.mode === "intro"
				? 0.2
				: currentStep.flow.kind === "route"
					? 0.82
					: 0.65);
	const viewState = showAfter ? currentStep.after : currentStep.before;

	const nodeMap = new Map(viewState.nodes.map((n) => [n.id, n]));
	const slotW = 36;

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
							408 数据结构 · 第七章 查找 · 单一 5 阶 B 树贯穿演练：h=2 → h=3 级联裂变 → 左右双方案删除 → h=3 → h=2 降高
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

			{/* Main 365px Stage */}
			<div
				style={{
					position: "relative",
					width: 1168,
					height: 365,
					borderTop: `1px solid ${IRIS.border}`,
					paddingTop: 10,
				}}
			>
				{/* === 左侧 B 树图形舞台 (0..780) === */}
				<div style={{ position: "absolute", left: 0, top: 8, width: 780, height: 356 }}>
					<svg
						width={780}
						height={356}
						viewBox="0 0 780 356"
						style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
					>
						{/* 树枝连线 */}
						{viewState.edges.map(([pId, cId], idx) => {
							const p = nodeMap.get(pId);
							const c = nodeMap.get(cId);
							if (!p || !c) return null;
							const isHi = viewState.activeEdgeIdx?.includes(idx);
							const pSibs = viewState.edges.filter(([pid]) => pid === pId).map(([, cid]) => cid);
							const slotIdx = pSibs.indexOf(cId);
							const pW = Math.max(48, p.keys.length * slotW);
							const px = p.x - pW / 2 + (slotIdx * pW) / Math.max(1, pSibs.length - 1 || 1);
							const startX = pSibs.length <= 1 ? p.x : px;
							return (
								<line
									key={`${pId}-${cId}`}
									x1={startX}
									y1={p.y + 19}
									x2={c.x}
									y2={c.y - 19}
									stroke={isHi ? tone.fg : "rgba(0, 0, 0, 0.16)"}
									strokeWidth={isHi ? 2.6 : 1.5}
								/>
							);
						})}

						{/* 外部失败节点 F 方框 */}
						{viewState.showNullLeaves &&
							viewState.nodes
								.filter((n) => !viewState.edges.some(([pid]) => pid === n.id))
								.map((leaf) => {
									const count = leaf.keys.length + 1;
									const w = Math.max(48, leaf.keys.length * slotW);
									const stepPx = Math.min(26, w / Math.max(1, count - 1));
									return Array.from({ length: count }).map((_, k) => {
										const sx = leaf.x - w / 2 + (k * w) / Math.max(1, count - 1);
										const nx = leaf.x - ((count - 1) * stepPx) / 2 + k * stepPx;
										const ny = 294;
										return (
											<g key={`${leaf.id}-null-${k}`}>
												<line
													x1={sx}
													y1={leaf.y + 19}
													x2={nx}
													y2={ny - 9}
													stroke="rgba(139, 124, 246, 0.28)"
													strokeWidth={1.1}
													strokeDasharray="3 3"
												/>
												<rect
													x={nx - 9}
													y={ny - 8}
													width={18}
													height={16}
													rx={3}
													fill={IRIS.bgSubtle}
													stroke="rgba(139, 124, 246, 0.45)"
													strokeWidth={1.1}
												/>
												<text
													x={nx}
													y={ny + 3.2}
													textAnchor="middle"
													fontSize={8.5}
													fontWeight={700}
													fill={IRIS.iris}
													fontFamily="'JetBrains Mono Variable', monospace"
												>
													F
												</text>
											</g>
										);
									});
								})}
					</svg>

					{/* B 树节点分段关键字盒 */}
					{viewState.nodes.map((node) => {
						const nc = getNodeColors(node.state);
						const w = Math.max(48, node.keys.length * slotW);
						return (
							<React.Fragment key={node.id}>
								<div
									style={{
										position: "absolute",
										left: node.x,
										top: node.y,
										transform: "translate(-50%, -50%)",
										width: w,
										height: 38,
										borderRadius: 8,
										border: `1.8px solid ${nc.border}`,
										backgroundColor: nc.bg,
										display: "flex",
										alignItems: "stretch",
										overflow: "hidden",
										zIndex: 5,
									}}
								>
									{node.keys.map((kVal, kIdx) => {
										const isKeyHi = node.highlightKeyIdx === kIdx;
										return (
											<div
												key={kIdx}
												style={{
													flex: 1,
													display: "flex",
													alignItems: "center",
													justifyContent: "center",
													borderLeft: kIdx > 0 ? `1px solid ${nc.border}` : undefined,
													backgroundColor: isKeyHi ? "rgba(255,255,255,0.88)" : undefined,
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: 15,
													fontWeight: isKeyHi ? 900 : 800,
													color: isKeyHi ? tone.fg : nc.keyText,
												}}
											>
												{kVal}
											</div>
										);
									})}
								</div>

								{node.label && (
									<div
										style={{
											position: "absolute",
											left: node.x,
											top: node.y + (node.y < 140 ? -29 : 29),
											transform: "translate(-50%, -50%)",
											padding: "1px 7px",
											borderRadius: 999,
											backgroundColor: "rgba(255,255,255,0.95)",
											border: `1px solid ${nc.border}`,
											fontSize: 10.5,
											fontWeight: 700,
											color: nc.keyText,
											whiteSpace: "nowrap",
											zIndex: 6,
										}}
									>
										{node.label}
									</div>
								)}
							</React.Fragment>
						);
					})}

					{/* 左右双方案同屏标注（左右借位 / 前驱后继 / 左右合并） */}
					{viewState.optionCallouts?.map((opt, idx) => {
						const ot = getTone(opt.tone);
						return (
							<div
								key={idx}
								style={{
									position: "absolute",
									left: opt.x,
									top: opt.y,
									transform: "translate(-50%, -50%)",
									padding: "2px 8px",
									borderRadius: 999,
									backgroundColor: opt.chosen ? ot.bg : "rgba(255,255,255,0.96)",
									border: `${opt.chosen ? 1.6 : 1.2}px ${opt.chosen ? "solid" : "dashed"} ${ot.fg}`,
									fontSize: 11,
									fontWeight: opt.chosen ? 800 : 700,
									color: ot.fg,
									whiteSpace: "nowrap",
									zIndex: 10,
								}}
							>
								{opt.text}
							</div>
						);
					})}

					{/* 流动关键值动效 */}
					{!isInPause &&
						(() => {
							const op = interpolate(rawActionProgress, [0, 0.14, 0.84, 0.96], [0, 1, 1, 0], {
								extrapolateLeft: "clamp",
								extrapolateRight: "clamp",
							});
							if (currentStep.flow.kind === "route") {
								const wps = currentStep.flow.waypoints;
								const n = wps.length;
								let px = wps[n - 1].x;
								let py = wps[n - 1].y;
								let curText = wps[n - 1].text;
								let curTone = wps[n - 1].tone;

								if (n === 2) {
									if (rawActionProgress < 0.34) {
										px = wps[0].x;
										py = wps[0].y;
										curText = wps[0].text;
										curTone = wps[0].tone;
									} else if (rawActionProgress < 0.72) {
										const tSeg = interpolate(rawActionProgress, [0.34, 0.72], [0, 1], {
											easing: Easing.bezier(0.22, 1, 0.36, 1),
										});
										px = interpolate(tSeg, [0, 1], [wps[0].x, wps[1].x]);
										py = interpolate(tSeg, [0, 1], [wps[0].y, wps[1].y]);
										curText = tSeg < 0.55 ? wps[0].text : wps[1].text;
										curTone = tSeg < 0.55 ? wps[0].tone : wps[1].tone;
									}
								} else if (n === 3) {
									if (rawActionProgress < 0.24) {
										px = wps[0].x;
										py = wps[0].y;
										curText = wps[0].text;
										curTone = wps[0].tone;
									} else if (rawActionProgress < 0.44) {
										const tSeg = interpolate(rawActionProgress, [0.24, 0.44], [0, 1], {
											easing: Easing.bezier(0.22, 1, 0.36, 1),
										});
										px = interpolate(tSeg, [0, 1], [wps[0].x, wps[1].x]);
										py = interpolate(tSeg, [0, 1], [wps[0].y, wps[1].y]);
										curText = wps[0].text;
										curTone = wps[0].tone;
									} else if (rawActionProgress < 0.64) {
										px = wps[1].x;
										py = wps[1].y;
										curText = wps[1].text;
										curTone = wps[1].tone;
									} else if (rawActionProgress < 0.84) {
										const tSeg = interpolate(rawActionProgress, [0.64, 0.84], [0, 1], {
											easing: Easing.bezier(0.22, 1, 0.36, 1),
										});
										px = interpolate(tSeg, [0, 1], [wps[1].x, wps[2].x]);
										py = interpolate(tSeg, [0, 1], [wps[1].y, wps[2].y]);
										curText = tSeg < 0.55 ? wps[1].text : wps[2].text;
										curTone = tSeg < 0.55 ? wps[1].tone : wps[2].tone;
									}
								}

								const rt = getTone(curTone);
								const rOp = interpolate(rawActionProgress, [0, 0.08, 0.9, 0.98], [0, 1, 1, 0], {
									extrapolateLeft: "clamp",
									extrapolateRight: "clamp",
								});
								return (
									<div
										style={{
											position: "absolute",
											left: px,
											top: py,
											transform: "translate(-50%, -50%)",
											padding: "2px 9px",
											borderRadius: 999,
											backgroundColor: IRIS.bg,
											border: `2px solid ${rt.fg}`,
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 12,
											fontWeight: 900,
											color: rt.fg,
											whiteSpace: "nowrap",
											opacity: rOp,
											zIndex: 14,
										}}
									>
										{curText}
									</div>
								);
							}
							if (currentStep.flow.kind === "fly") {
								const f = currentStep.flow;
								const ft = getTone(f.tone);
								return (
									<div
										style={{
											position: "absolute",
											left: interpolate(easedAction, [0, 1], [f.from.x, f.to.x]),
											top: interpolate(easedAction, [0, 1], [f.from.y, f.to.y]),
											transform: "translate(-50%, -50%)",
											padding: "2px 9px",
											borderRadius: 999,
											backgroundColor: IRIS.bg,
											border: `2px solid ${ft.fg}`,
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 12.5,
											fontWeight: 900,
											color: ft.fg,
											whiteSpace: "nowrap",
											opacity: op,
											zIndex: 14,
										}}
									>
										{f.text}
									</div>
								);
							}
							if (currentStep.flow.kind === "dual-fly") {
								const items = [currentStep.flow.a, currentStep.flow.b];
								return items.map((item, idx) => {
									const it = getTone(item.tone);
									return (
										<div
											key={idx}
											style={{
												position: "absolute",
												left: interpolate(easedAction, [0, 1], [item.from.x, item.to.x]),
												top: interpolate(easedAction, [0, 1], [item.from.y, item.to.y]),
												transform: "translate(-50%, -50%)",
												padding: "2px 9px",
												borderRadius: 999,
												backgroundColor: IRIS.bg,
												border: `2px solid ${it.fg}`,
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												fontSize: 12,
												fontWeight: 900,
												color: it.fg,
												whiteSpace: "nowrap",
												opacity: op,
												zIndex: 14,
											}}
										>
											{item.text}
										</div>
									);
								});
							}
							return null;
						})()}

					{/* 失败层说明提示条 */}
					{viewState.showNullLeaves && (
						<div
							style={{
								position: "absolute",
								left: 390,
								top: 332,
								transform: "translate(-50%, -50%)",
								fontSize: 12,
								fontWeight: 700,
								color: IRIS.iris,
								whiteSpace: "nowrap",
							}}
						>
							↑ 外部失败节点 F（所有空指针同处最底行，总数恒为 n+1）
						</div>
					)}
				</div>

				{/* === 右侧实时状态监控与 408 双方案对照面板 (798..1168) === */}
				<div
					style={{
						position: "absolute",
						top: 10,
						left: 798,
						width: 370,
						height: 344,
						borderLeft: `1px solid ${IRIS.border}`,
						paddingLeft: 24,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
						<div>
							<div style={{ fontSize: 14, fontWeight: 800, color: IRIS.text }}>
								5 阶 B 树（m = 5）约束监测
							</div>
							<div
								style={{
									marginTop: 8,
									display: "flex",
									alignItems: "center",
									gap: 8,
									fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
									fontSize: 12.5,
								}}
							>
								<span
									style={{
										padding: "3px 8px",
										borderRadius: 6,
										backgroundColor: IRIS.irisGlow,
										color: IRIS.iris,
										fontWeight: 800,
									}}
								>
									非根关键字 [2, 4]
								</span>
								<span
									style={{
										padding: "3px 8px",
										borderRadius: 6,
										backgroundColor: IRIS.mintSoft,
										color: IRIS.mint,
										fontWeight: 800,
									}}
								>
									当前树高 h = {viewState.height}
								</span>
							</div>
							<div
								style={{
									marginTop: 10,
									fontSize: 13.5,
									fontWeight: 700,
									color: tone.fg,
								}}
							>
								{viewState.statusChip}
							</div>
							<div
								style={{
									marginTop: 4,
									fontSize: 13,
									lineHeight: 1.5,
									color: IRIS.textMuted,
								}}
							>
								{viewState.statusSub}
							</div>
						</div>

						<div style={{ borderTop: `1px solid ${IRIS.border}`, paddingTop: 10 }}>
							<div style={{ fontSize: 13, fontWeight: 800, color: IRIS.text, marginBottom: 6 }}>
								408 双向可选操作对照
							</div>
							<div
								style={{
									display: "flex",
									flexDirection: "column",
									gap: 6,
									fontSize: 12.5,
									lineHeight: 1.5,
									color: IRIS.textMuted,
								}}
							>
								<div>
									• <strong style={{ color: IRIS.mint }}>借位（左 / 右兄弟富余）</strong>：两侧都够借时<strong>左右皆可</strong>，均走「父分隔键↓ + 兄弟端键↑」。
								</div>
								<div>
									• <strong style={{ color: IRIS.cyan }}>删非叶（前驱 / 后继）</strong>：左子树最大（<strong>直接前驱</strong>）或右子树最小（<strong>直接后继</strong>）皆可替代。
								</div>
								<div>
									• <strong style={{ color: IRIS.rose }}>合并（左 / 右兄弟下限）</strong>：左右兄弟均只剩 2 键时<strong>任选一侧合并</strong>（父分隔键必须下移）。
								</div>
							</div>
						</div>
					</div>

					<div
						style={{
							borderTop: `1px solid ${IRIS.border}`,
							paddingTop: 10,
							fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
							fontSize: 11.5,
							lineHeight: 1.6,
							color: IRIS.textDim,
						}}
					>
						<div>• 最小高度：h_min = ⌈log_m(n+1)⌉</div>
						<div>• 最大高度：h_max = ⌊log_⌈m/2⌉((n+1)/2)⌋ + 1</div>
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
				<span>408 第七章口诀：插满取中级联裂；删非叶替前驱/后继，借合遇双侧可选任走一侧皆得分</span>
				<span style={{ fontWeight: 600, color: IRIS.irisBright }}>
					Aqua Blog · 408 B-Tree
				</span>
			</div>
		</AbsoluteFill>
	);
}
