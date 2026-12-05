import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface HeapSortLessonProps extends Record<string, unknown> {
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
	mintSoft: "rgba(5, 150, 105, 0.07)",
	rose: "#E11D48",
	roseSoft: "rgba(225, 29, 72, 0.07)",
	amber: "#D97706",
	amberSoft: "rgba(217, 119, 6, 0.08)",
} as const;

type PhaseMode = "intro" | "build" | "insert" | "extract" | "summary";
type ToneKind = "iris" | "mint" | "amber" | "rose" | "cyan";

type HeapFlowSpec =
	| { kind: "none" }
	| { kind: "swap"; a: number; b: number; label: string; tone: ToneKind }
	| { kind: "insert"; idx: number; val: number; label: string; tone: ToneKind }
	| { kind: "check-stop"; a: number; b: number; label: string; tone: ToneKind }
	| { kind: "extract"; topIdx: number; tailIdx: number; topVal: number; tailVal: number; label: string; tone: ToneKind }
	| { kind: "cascade-finish" };

interface HeapState {
	/** 1-indexed logic: arr[0] corresponds to A[1], arr[k-1] corresponds to A[k] */
	arr: number[];
	/** Active heap boundary [1..heapSize]. Elements > heapSize are locked & sorted */
	heapSize: number;
	/** Highlighted 1-based indices (primary focus / parent) */
	focusIdx?: number[];
	/** Highlighted 1-based indices (children / compared target) */
	compareIdx?: number[];
	/** Right panel action caption */
	rightNote: string;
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
	before: HeapState;
	after: HeapState;
	flow: HeapFlowSpec;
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

const TREE_COORDS: Record<number, { x: number; y: number }> = {
	1: { x: 380, y: 36 },
	2: { x: 204, y: 108 },
	3: { x: 556, y: 108 },
	4: { x: 116, y: 184 },
	5: { x: 292, y: 184 },
	6: { x: 468, y: 184 },
	7: { x: 644, y: 184 },
	8: { x: 68, y: 245 },
};

const CASCADE_FRAMES: Array<{ arr: number[]; heapSize: number; extracted: number }> = [
	{ arr: [65, 60, 53, 45, 17, 9, 78, 87], heapSize: 6, extracted: 65 },
	{ arr: [60, 45, 53, 9, 17, 65, 78, 87], heapSize: 5, extracted: 65 },
	{ arr: [53, 45, 17, 9, 60, 65, 78, 87], heapSize: 4, extracted: 60 },
	{ arr: [45, 9, 17, 53, 60, 65, 78, 87], heapSize: 3, extracted: 53 },
	{ arr: [17, 9, 45, 53, 60, 65, 78, 87], heapSize: 2, extracted: 45 },
	{ arr: [9, 17, 45, 53, 60, 65, 78, 87], heapSize: 1, extracted: 17 },
];

const RAW_STEPS: StepSpec[] = [
	// ============ 01 堆定义与下标映射 ============
	{
		id: "intro",
		mode: "intro",
		chapterTitle: "01 堆结构与数组映射",
		badge: "大根堆核心性质",
		pauseSec: 1.6,
		actionSec: 1.4,
		tone: "iris",
		headline: "顺序数组 A[1..7] 就是一棵完全二叉树：父大子小即为『大根堆』",
		reason: "按层序从 1 开始编号：节点 i 的左孩子在 2i，右孩子在 2i+1，父节点在 ⌊i/2⌋；最后一个非叶节点一定是 ⌊n/2⌋。",
		ruleFormula: "初始序列 A[1..7] = [ 53, 17, 78, 9, 45, 65, 87 ]  ⇒  第一个需调整非叶节点 i = ⌊7/2⌋ = 3",
		statusActionText: "映射二叉树下标",
		before: {
			arr: [53, 17, 78, 9, 45, 65, 87],
			heapSize: 7,
			focusIdx: [3, 2, 1],
			rightNote: "非叶节点为 1, 2, 3；叶节点 4..7 天然满足堆",
		},
		after: {
			arr: [53, 17, 78, 9, 45, 65, 87],
			heapSize: 7,
			focusIdx: [3, 2, 1],
			rightNote: "建堆顺序：i = 3 → 2 → 1（自底向上反复下坠）",
		},
		flow: { kind: "none" },
	},

	// ============ 02 自底向上建大根堆 ============
	{
		id: "build-i3",
		mode: "build",
		chapterTitle: "02 自底向上建大根堆",
		badge: "建堆 i = 3 · 首轮下坠",
		pauseSec: 1.6,
		actionSec: 0.95,
		tone: "amber",
		headline: "从 i = ⌊7/2⌋ = 3 开始：A[3]=78 对比左右孩子 65、87，选大者 87 上提",
		reason: "右孩子 A[7]=87 > 65 且 87 > 78，不满足大根堆；交换 A[3] 与 A[7]。换下去的 78 已到叶子，调整结束。",
		ruleFormula: "i=3: max(A[6]=65, A[7]=87) = A[7]=87 > A[3]=78  ⇒  swap(A[3], A[7])",
		statusActionText: "A[3] ↔ A[7] 交换中",
		before: {
			arr: [53, 17, 78, 9, 45, 65, 87],
			heapSize: 7,
			focusIdx: [3],
			compareIdx: [6, 7],
			rightNote: "比较 A[3]=78 与孩子 A[6]=65, A[7]=87",
		},
		after: {
			arr: [53, 17, 87, 9, 45, 65, 78],
			heapSize: 7,
			focusIdx: [7],
			compareIdx: [3],
			rightNote: "87 升至 A[3]，78 落到叶位 A[7] 无需再下坠",
		},
		flow: { kind: "swap", a: 3, b: 7, label: "87 ↑ / 78 ↓", tone: "amber" },
	},
	{
		id: "build-i2",
		mode: "build",
		chapterTitle: "02 自底向上建大根堆",
		badge: "建堆 i = 2 · 左子树调整",
		pauseSec: 1.5,
		actionSec: 0.95,
		tone: "amber",
		headline: "轮到 i = 2：A[2]=17 对比孩子 A[4]=9、A[5]=45，更大孩子 45 上提",
		reason: "45 > 9 且 45 > 17，把 45 换到 A[2]；原根 17 下落到叶节点 A[5]，左子树局部成为大根堆。",
		ruleFormula: "i=2: max(A[4]=9, A[5]=45) = A[5]=45 > A[2]=17  ⇒  swap(A[2], A[5])",
		statusActionText: "A[2] ↔ A[5] 交换中",
		before: {
			arr: [53, 17, 87, 9, 45, 65, 78],
			heapSize: 7,
			focusIdx: [2],
			compareIdx: [4, 5],
			rightNote: "比较 A[2]=17 与孩子 A[4]=9, A[5]=45",
		},
		after: {
			arr: [53, 45, 87, 9, 17, 65, 78],
			heapSize: 7,
			focusIdx: [5],
			compareIdx: [2],
			rightNote: "左子树 [45, 9, 17] 已成大根堆",
		},
		flow: { kind: "swap", a: 2, b: 5, label: "45 ↑ / 17 ↓", tone: "amber" },
	},
	{
		id: "build-i1-a",
		mode: "build",
		chapterTitle: "02 自底向上建大根堆",
		badge: "建堆 i = 1 · 第 1 层下坠",
		pauseSec: 1.6,
		actionSec: 0.95,
		tone: "iris",
		headline: "轮到根节点 i = 1：A[1]=53 对比 45 与 87，87 胜出登上堆顶",
		reason: "交换 A[1] 与 A[3] 后，87 登顶；但落到 A[3] 的 53 可能会破坏原本右子树的大根堆性质，必须继续往下检查！",
		ruleFormula: "i=1: max(A[2]=45, A[3]=87) = A[3]=87 > A[1]=53  ⇒  swap(A[1], A[3])",
		statusActionText: "A[1] ↔ A[3] 交换中",
		before: {
			arr: [53, 45, 87, 9, 17, 65, 78],
			heapSize: 7,
			focusIdx: [1],
			compareIdx: [2, 3],
			rightNote: "比较根 A[1]=53 与左右孩子 A[2]=45, A[3]=87",
		},
		after: {
			arr: [87, 45, 53, 9, 17, 65, 78],
			heapSize: 7,
			focusIdx: [3],
			compareIdx: [1],
			rightNote: "53 落到 A[3] 后仍小于孩子，继续下坠！",
		},
		flow: { kind: "swap", a: 1, b: 3, label: "87 ↑ / 53 ↓", tone: "iris" },
	},
	{
		id: "build-i1-b",
		mode: "build",
		chapterTitle: "02 自底向上建大根堆",
		badge: "建堆 i = 1 · 第 2 层续坠成堆",
		pauseSec: 1.6,
		actionSec: 0.95,
		tone: "mint",
		headline: "408 必考细节：小元素 53 继续下坠！比 A[6]=65、A[7]=78，交换 A[3] ↔ A[7]",
		reason: "53 小于右孩子 78，再次交换后 53 落到叶位 A[7]；至此所有子树满足父 ≥ 子，O(n) 建大根堆完成！",
		ruleFormula: "i=3: max(A[6]=65, A[7]=78) = 78 > 53  ⇒  swap(A[3], A[7])  |  建堆完毕",
		statusActionText: "A[3] ↔ A[7] 完成建堆",
		before: {
			arr: [87, 45, 53, 9, 17, 65, 78],
			heapSize: 7,
			focusIdx: [3],
			compareIdx: [6, 7],
			rightNote: "小元素下坠后破环下层堆序，继续对比 A[6], A[7]",
		},
		after: {
			arr: [87, 45, 78, 9, 17, 65, 53],
			heapSize: 7,
			focusIdx: [1],
			rightNote: "初始大根堆构建完成：[87, 45, 78, 9, 17, 65, 53]",
		},
		flow: { kind: "swap", a: 3, b: 7, label: "78 ↑ / 53 ↓", tone: "mint" },
	},

	// ============ 03 插入新元素（放末尾 + 向上调整 SiftUp） ============
	{
		id: "ins-append",
		mode: "insert",
		chapterTitle: "03 插入元素（尾插上浮）",
		badge: "插入① · 追加到堆尾 A[8]",
		pauseSec: 1.6,
		actionSec: 0.9,
		tone: "cyan",
		headline: "向大根堆插入新元素 60：先放到堆末尾 A[8]（即 A[4]=9 的左孩子）",
		reason: "为维持完全二叉树形状，堆插入一律先放到表尾 n+1 处（下标 8），再沿父指针 ⌊k/2⌋ 自底向上『上浮』调整。",
		ruleFormula: "len++ (= 8),  A[8] ← 60  |  父节点下标 = ⌊8/2⌋ = 4 (A[4]=9)",
		statusActionText: "60 放入末尾 A[8]",
		before: {
			arr: [87, 45, 78, 9, 17, 65, 53],
			heapSize: 7,
			focusIdx: [4],
			rightNote: "准备插入新元素 60 到末尾位置 A[8]",
		},
		after: {
			arr: [87, 45, 78, 9, 17, 65, 53, 60],
			heapSize: 8,
			focusIdx: [8],
			compareIdx: [4],
			rightNote: "新元素 60 已落入 A[8]，开始与父节点对比上浮",
		},
		flow: { kind: "insert", idx: 8, val: 60, label: "新元素 60 → A[8]", tone: "cyan" },
	},
	{
		id: "ins-up-1",
		mode: "insert",
		chapterTitle: "03 插入元素（尾插上浮）",
		badge: "插入② · 第 1 次上浮 (8 ↔ 4)",
		pauseSec: 1.5,
		actionSec: 0.9,
		tone: "cyan",
		headline: "上浮第 1 步：对比新值 A[8]=60 与父节点 A[4]=9，60 > 9 向上交换",
		reason: "插入只沿唯一父路径对比，不需要看兄弟节点；因为 60 > 9，交换 A[8] 与 A[4]。",
		ruleFormula: "A[8]=60 > 父 A[⌊8/2⌋]=A[4]=9  ⇒  swap(A[8], A[4])",
		statusActionText: "60 ↑ 上浮至 A[4]",
		before: {
			arr: [87, 45, 78, 9, 17, 65, 53, 60],
			heapSize: 8,
			focusIdx: [8],
			compareIdx: [4],
			rightNote: "对比 A[8]=60 与父 A[4]=9",
		},
		after: {
			arr: [87, 45, 78, 60, 17, 65, 53, 9],
			heapSize: 8,
			focusIdx: [4],
			compareIdx: [8],
			rightNote: "60 升至 A[4]，下一站对比父节点 A[2]=45",
		},
		flow: { kind: "swap", a: 8, b: 4, label: "上浮 60 ↑", tone: "cyan" },
	},
	{
		id: "ins-up-2",
		mode: "insert",
		chapterTitle: "03 插入元素（尾插上浮）",
		badge: "插入③ · 第 2 次上浮 (4 ↔ 2)",
		pauseSec: 1.5,
		actionSec: 0.9,
		tone: "cyan",
		headline: "上浮第 2 步：对比 A[4]=60 与父节点 A[⌊4/2⌋]=A[2]=45，60 > 45 继续交换",
		reason: "45 比 60 小，故 60 继续顺父路径攀升到 A[2]，45 下移至 A[4]。",
		ruleFormula: "A[4]=60 > 父 A[2]=45  ⇒  swap(A[4], A[2])",
		statusActionText: "60 ↑ 上浮至 A[2]",
		before: {
			arr: [87, 45, 78, 60, 17, 65, 53, 9],
			heapSize: 8,
			focusIdx: [4],
			compareIdx: [2],
			rightNote: "对比 A[4]=60 与父 A[2]=45",
		},
		after: {
			arr: [87, 60, 78, 45, 17, 65, 53, 9],
			heapSize: 8,
			focusIdx: [2],
			compareIdx: [4],
			rightNote: "60 已达 A[2]，只需再比一次根 A[1]=87",
		},
		flow: { kind: "swap", a: 4, b: 2, label: "上浮 60 ↑", tone: "cyan" },
	},
	{
		id: "ins-stop",
		mode: "insert",
		chapterTitle: "03 插入元素（尾插上浮）",
		badge: "插入④ · 遇到更大父节点停止",
		pauseSec: 1.5,
		actionSec: 0.85,
		tone: "mint",
		headline: "上浮终止条件：对比 A[2]=60 与根 A[1]=87，60 ≤ 87 立即停下！",
		reason: "父节点已经大于等于当前节点，说明堆序已恢复！单次插入最多比较树高 h−1 = O(log₂n) 次。",
		ruleFormula: "A[2]=60 ≤ 父 A[1]=87  ⇒  不交换，上浮结束！新堆 A[1..8] 就绪",
		statusActionText: "60 ≤ 87 上浮完成",
		before: {
			arr: [87, 60, 78, 45, 17, 65, 53, 9],
			heapSize: 8,
			focusIdx: [2],
			compareIdx: [1],
			rightNote: "检验 A[2]=60 vs 根 A[1]=87",
		},
		after: {
			arr: [87, 60, 78, 45, 17, 65, 53, 9],
			heapSize: 8,
			focusIdx: [2],
			compareIdx: [1],
			rightNote: "插入完成！8 个节点完全符合大根堆",
		},
		flow: { kind: "check-stop", a: 2, b: 1, label: "60 ≤ 87 停止", tone: "mint" },
	},

	// ============ 04 取出堆顶与堆排序全程 ============
	{
		id: "ext-r1-swap",
		mode: "extract",
		chapterTitle: "04 取出堆顶与排序归位",
		badge: "第1轮① · 取出堆顶 87，尾补顶",
		pauseSec: 1.6,
		actionSec: 1.0,
		tone: "rose",
		headline: "核心取出动作：把堆顶最大 A[1]=87 与堆尾 A[8]=9 互换，随后『堆规模 −1』",
		reason: "切忌直接删除根导致树结构散架！408 标准做法是拿末尾元素 9 替补到根，同时将 87 锁入末尾有序区 A[8]。",
		ruleFormula: "swap(A[1]=87, A[8]=9);  heapSize = 8 → 7  （A[8]=87 永久归位）",
		statusActionText: "取出 87 ↔ 9 补顶",
		before: {
			arr: [87, 60, 78, 45, 17, 65, 53, 9],
			heapSize: 8,
			focusIdx: [1],
			compareIdx: [8],
			rightNote: "取出最大值 A[1]=87，以末尾 A[8]=9 补顶",
		},
		after: {
			arr: [9, 60, 78, 45, 17, 65, 53, 87],
			heapSize: 7,
			focusIdx: [1],
			rightNote: "87 锁入有序区 A[8]；堆顶 9 需向下调整",
		},
		flow: { kind: "extract", topIdx: 1, tailIdx: 8, topVal: 87, tailVal: 9, label: "取出 87 / 9 补顶", tone: "rose" },
	},
	{
		id: "ext-r1-down1",
		mode: "extract",
		chapterTitle: "04 取出堆顶与排序归位",
		badge: "第1轮② · 替补根 9 下坠第 1 层",
		pauseSec: 1.5,
		actionSec: 0.95,
		tone: "amber",
		headline: "调整堆顶 A[1]=9：左右孩子 60 与 78 中，更大者 A[3]=78 换上堆顶",
		reason: "9 < 78，交换 A[1] 与 A[3]；注意比较与交换均只在当前堆区 [1..7] 内进行，绝不触碰已锁死的 A[8]=87。",
		ruleFormula: "i=1: max(A[2]=60, A[3]=78) = A[3]=78 > 9  ⇒  swap(A[1], A[3])",
		statusActionText: "A[1] ↔ A[3] 下坠中",
		before: {
			arr: [9, 60, 78, 45, 17, 65, 53, 87],
			heapSize: 7,
			focusIdx: [1],
			compareIdx: [2, 3],
			rightNote: "在 [1..7] 内对比 A[1]=9 与孩子 60, 78",
		},
		after: {
			arr: [78, 60, 9, 45, 17, 65, 53, 87],
			heapSize: 7,
			focusIdx: [3],
			compareIdx: [1],
			rightNote: "78 上顶，9 落至 A[3] 还需继续比孩子",
		},
		flow: { kind: "swap", a: 1, b: 3, label: "78 ↑ / 9 ↓", tone: "amber" },
	},
	{
		id: "ext-r1-down2",
		mode: "extract",
		chapterTitle: "04 取出堆顶与排序归位",
		badge: "第1轮③ · 9 继续下坠至叶 A[6]",
		pauseSec: 1.5,
		actionSec: 0.95,
		tone: "mint",
		headline: "A[3]=9 继续下坠：比 A[6]=65、A[7]=53，与较大孩子 A[6]=65 交换",
		reason: "9 落入叶位 A[6] 无孩子可比，第 1 轮取出与重建结束！次大值 78 已自然升至堆顶 A[1]。",
		ruleFormula: "i=3: max(A[6]=65, A[7]=53) = 65 > 9  ⇒  swap(A[3], A[6])  |  次大 78 登顶",
		statusActionText: "A[3] ↔ A[6] 恢复堆序",
		before: {
			arr: [78, 60, 9, 45, 17, 65, 53, 87],
			heapSize: 7,
			focusIdx: [3],
			compareIdx: [6, 7],
			rightNote: "对比 A[3]=9 与孩子 A[6]=65, A[7]=53",
		},
		after: {
			arr: [78, 60, 65, 45, 17, 9, 53, 87],
			heapSize: 7,
			focusIdx: [1],
			rightNote: "第 1 轮完成！次大值 78 已在堆顶准备出队",
		},
		flow: { kind: "swap", a: 3, b: 6, label: "65 ↑ / 9 ↓", tone: "mint" },
	},
	{
		id: "ext-r2-swap",
		mode: "extract",
		chapterTitle: "04 取出堆顶与排序归位",
		badge: "第2轮① · 取出 78 ↔ A[7]=53 补顶",
		pauseSec: 1.5,
		actionSec: 1.0,
		tone: "rose",
		headline: "第 2 轮取出：堆顶 A[1]=78 与当前堆尾 A[7]=53 互换，78 归入 A[7]",
		reason: "当前堆有效范围缩小为 [1..6]，末尾 A[7..8]=[78, 87] 已呈现升序排列。",
		ruleFormula: "swap(A[1]=78, A[7]=53);  heapSize = 7 → 6  （[78, 87] 锁定）",
		statusActionText: "取出 78 ↔ 53 补顶",
		before: {
			arr: [78, 60, 65, 45, 17, 9, 53, 87],
			heapSize: 7,
			focusIdx: [1],
			compareIdx: [7],
			rightNote: "取出 A[1]=78，以当前堆尾 A[7]=53 补顶",
		},
		after: {
			arr: [53, 60, 65, 45, 17, 9, 78, 87],
			heapSize: 6,
			focusIdx: [1],
			rightNote: "78 归入有序区 A[7]；堆尾仅剩下标 1..6",
		},
		flow: { kind: "extract", topIdx: 1, tailIdx: 7, topVal: 78, tailVal: 53, label: "取出 78 / 53 补顶", tone: "rose" },
	},
	{
		id: "ext-r2-down1",
		mode: "extract",
		chapterTitle: "04 取出堆顶与排序归位",
		badge: "第2轮② · 53 下坠遇 9 停下",
		pauseSec: 1.5,
		actionSec: 0.95,
		tone: "mint",
		headline: "调整 A[1]=53：与孩子 A[2]=60、A[3]=65 比较，swap(A[1], A[3]) 后稳定",
		reason: "53 来到 A[3] 后，唯一左孩子 A[6]=9 < 53（注意右孩子 7 已不在堆内！），满足父 ≥ 子，本轮提前停止！",
		ruleFormula: "i=1: max(60, 65)=65 > 53 ⇒ swap(1, 3);  i=3: A[3]=53 > A[6]=9 停止",
		statusActionText: "A[1] ↔ A[3] 恢复堆序",
		before: {
			arr: [53, 60, 65, 45, 17, 9, 78, 87],
			heapSize: 6,
			focusIdx: [1],
			compareIdx: [2, 3],
			rightNote: "注意 A[7]=78 已锁，A[3] 仅有左孩子 A[6]",
		},
		after: {
			arr: [65, 60, 53, 45, 17, 9, 78, 87],
			heapSize: 6,
			focusIdx: [1],
			rightNote: "第 2 轮完成！有序尾已累积 [78, 87]",
		},
		flow: { kind: "swap", a: 1, b: 3, label: "65 ↑ / 53 ↓", tone: "mint" },
	},
	{
		id: "ext-cascade",
		mode: "extract",
		chapterTitle: "04 取出堆顶与排序归位",
		badge: "后续轮次 · 堆缩至 1 全员有序",
		pauseSec: 1.6,
		actionSec: 3.0,
		tone: "iris",
		headline: "重复『顶尾交换 → 规模 −1 → 向下调整』，依次锁死 65, 60, 53, 45, 17",
		reason: "共进行 n−1 = 7 趟交换与调整后，堆大小收缩为 1，数组 A[1..8] 从后向前彻底变为全局升序！",
		ruleFormula: "输出落位顺序：87 → 78 → 65 → 60 → 53 → 45 → 17 → 9  ⇒  升序序列完成",
		statusActionText: "连续归位中",
		before: {
			arr: [65, 60, 53, 45, 17, 9, 78, 87],
			heapSize: 6,
			rightNote: "依次取出 65, 60, 53, 45, 17 写入有序区...",
		},
		after: {
			arr: [9, 17, 45, 53, 60, 65, 78, 87],
			heapSize: 1,
			rightNote: "堆收缩至 A[1]=9，全序列严格升序排列！",
		},
		flow: { kind: "cascade-finish" },
	},

	// ============ 05 408 高频考点总结 ============
	{
		id: "summary",
		mode: "summary",
		chapterTitle: "05 408 高频考点总结",
		badge: "复杂度 · 稳定性 · 比较次数",
		pauseSec: 1.4,
		actionSec: 2.0,
		tone: "mint",
		headline: "408 堆排序秒杀总结：建堆 O(n)，单次调整 O(log₂n)，总 O(n log₂n) 且不稳定",
		reason: "升序排列用『大根堆』，降序排列用『小根堆』；只选前 k 个最值（Top-K）时堆排比快排更省，建堆一次加 k−1 次调整即可。",
		ruleFormula: "时间 O(n log₂n)（最好/最坏/平均均同） |  辅助空间 O(1)  |  稳定性：不稳定",
		statusActionText: "知识闭环总结",
		before: {
			arr: [9, 17, 45, 53, 60, 65, 78, 87],
			heapSize: 1,
			rightNote: "已完成升序结果：[9, 17, 45, 53, 60, 65, 78, 87]",
		},
		after: {
			arr: [9, 17, 45, 53, 60, 65, 78, 87],
			heapSize: 1,
			rightNote: "考场口诀：升序建大堆，插尾上浮、删顶尾补再下坠",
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
		const startFrame = cursor;
		const actionStartFrame = cursor + pauseFrames;
		const actionEndFrame = actionStartFrame + actionFrames;
		const endFrame = actionEndFrame;
		steps.push({ ...spec, startFrame, actionStartFrame, actionEndFrame, endFrame });
		cursor = endFrame;
	}
	return { steps, totalFrames: cursor };
}

export default function HeapSortLesson({
	lessonTitle = "堆排序全解（建堆 · 插入 · 取出归位）",
}: HeapSortLessonProps) {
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

	const easedAction = interpolate(rawActionProgress, [0, 0.84], [0, 1], {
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

	// Determine active display state (special-case cascade-finish to step through remaining rounds)
	let viewState: HeapState;
	if (currentStep.flow.kind === "cascade-finish" && !isInPause) {
		const idx = Math.min(
			CASCADE_FRAMES.length - 1,
			Math.floor(rawActionProgress * (CASCADE_FRAMES.length - 0.001)),
		);
		const snap = CASCADE_FRAMES[idx];
		viewState = {
			arr: snap.arr,
			heapSize: snap.heapSize,
			focusIdx: snap.heapSize > 1 ? [1] : undefined,
			rightNote:
				snap.heapSize > 1
					? `取出顶元素归位至 A[${snap.heapSize + 1}]，堆区缩小到 1..${snap.heapSize}`
					: "堆收缩至 A[1]=9，全部 8 个元素升序锁定！",
		};
	} else {
		const showAfter = !isInPause && rawActionProgress >= 0.84;
		viewState = showAfter ? currentStep.after : currentStep.before;
	}

	const flow = currentStep.flow;
	const isSwapLike =
		!isInPause &&
		(flow.kind === "swap" || flow.kind === "extract") &&
		rawActionProgress < 0.88;
	const swapA = flow.kind === "swap" ? flow.a : flow.kind === "extract" ? flow.topIdx : -1;
	const swapB = flow.kind === "swap" ? flow.b : flow.kind === "extract" ? flow.tailIdx : -1;

	const treeEdges: Array<[number, number]> = [
		[1, 2],
		[1, 3],
		[2, 4],
		[2, 5],
		[3, 6],
		[3, 7],
		[4, 8],
	];

	const arrayStartX = 24;
	const arrayGap = 10;
	const cellW = 80;
	const arrayCellX = (oneBasedIdx: number) =>
		arrayStartX + (oneBasedIdx - 1) * (cellW + arrayGap) + cellW / 2;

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
							408 数据结构 · 第八章 排序 · 完全二叉树与 1 起始数组双视图同步演练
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

			{/* Main 365px Stage (1168px wide) */}
			<div
				style={{
					position: "relative",
					width: 1168,
					height: 365,
					borderTop: `1px solid ${IRIS.border}`,
					paddingTop: 10,
				}}
			>
				{/* === 左侧主舞台 (0..770): 完全二叉树 + 底部同步数组 A[1..n] === */}
				<div style={{ position: "absolute", left: 0, top: 8, width: 770, height: 356 }}>
					{/* 树形连线 SVG */}
					<svg
						width={770}
						height={272}
						viewBox="0 0 770 272"
						style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
					>
						{treeEdges.map(([pIdx, cIdx]) => {
							if (cIdx > viewState.arr.length) return null;
							const p = TREE_COORDS[pIdx];
							const c = TREE_COORDS[cIdx];
							const inHeap = cIdx <= viewState.heapSize;
							const isActiveEdge =
								((viewState.focusIdx?.includes(pIdx) && viewState.compareIdx?.includes(cIdx)) ||
									(viewState.focusIdx?.includes(cIdx) && viewState.compareIdx?.includes(pIdx))) &&
								inHeap;
							return (
								<line
									key={`${pIdx}-${cIdx}`}
									x1={p.x}
									y1={p.y + 18}
									x2={c.x}
									y2={c.y - 18}
									stroke={
										!inHeap
											? "rgba(0, 0, 0, 0.06)"
											: isActiveEdge
												? tone.fg
												: "rgba(0, 0, 0, 0.14)"
									}
									strokeWidth={isActiveEdge ? 2.4 : 1.5}
									strokeDasharray={inHeap ? undefined : "4 4"}
								/>
							);
						})}
					</svg>

					{/* 二叉树节点 (1..arr.length) */}
					{viewState.arr.map((val, zeroIdx) => {
						const idx = zeroIdx + 1;
						const coord = TREE_COORDS[idx];
						const isSorted = idx > viewState.heapSize;
						const isFocus = viewState.focusIdx?.includes(idx);
						const isCompare = viewState.compareIdx?.includes(idx);
						const hideForSwap = isSwapLike && (idx === swapA || idx === swapB);
						const hideForInsert =
							!isInPause &&
							flow.kind === "insert" &&
							idx === flow.idx &&
							rawActionProgress < 0.72;

						let borderCol: string = "rgba(0, 0, 0, 0.14)";
						let bgCol: string = IRIS.bgElevated;
						let textCol: string = IRIS.text;

						if (isSorted) {
							borderCol = "rgba(5, 150, 105, 0.25)";
							bgCol = IRIS.mintSoft;
							textCol = IRIS.mint;
						} else if (isFocus) {
							borderCol = tone.fg;
							bgCol = tone.bg;
							textCol = tone.fg;
						} else if (isCompare) {
							borderCol = IRIS.irisBright;
							bgCol = IRIS.irisGlow;
							textCol = IRIS.iris;
						}

						return (
							<div
								key={idx}
								style={{
									position: "absolute",
									left: coord.x,
									top: coord.y,
									transform: "translate(-50%, -50%)",
									width: 48,
									height: 48,
									borderRadius: "9999px",
									border: `${isFocus || isCompare ? 2.2 : 1.5}px solid ${borderCol}`,
									backgroundColor: bgCol,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									opacity: hideForSwap || hideForInsert ? 0.22 : isSorted ? 0.56 : 1,
								}}
							>
								<span
									style={{
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 19,
										fontWeight: 800,
										color: textCol,
									}}
								>
									{val}
								</span>
								{/* 1-based 下标角标 */}
								<span
									style={{
										position: "absolute",
										top: -7,
										right: -13,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 11,
										lineHeight: "12px",
										fontWeight: 700,
										color: isSorted ? IRIS.mint : isFocus ? tone.fg : IRIS.textDim,
										backgroundColor: IRIS.bg,
										borderRadius: 4,
										padding: "0 3px",
										zIndex: 3,
									}}
								>
									[{idx}]
								</span>
							</div>
						);
					})}

					{/* 树上飞行交换 / 插入 / 终止标注 */}
					{!isInPause &&
						(flow.kind === "swap" || flow.kind === "extract") &&
						(() => {
							const aIdx = flow.kind === "swap" ? flow.a : flow.topIdx;
							const bIdx = flow.kind === "swap" ? flow.b : flow.tailIdx;
							const pA = TREE_COORDS[aIdx];
							const pB = TREE_COORDS[bIdx];
							const valA = currentStep.before.arr[aIdx - 1];
							const valB = currentStep.before.arr[bIdx - 1];
							const t = easedAction;
							const op = interpolate(rawActionProgress, [0, 0.1, 0.84, 0.92], [0, 1, 1, 0], {
								extrapolateLeft: "clamp",
								extrapolateRight: "clamp",
							});
							const arcOffset = Math.sin(t * Math.PI) * 24;
							const ft = getTone(flow.tone);

							const x1 = interpolate(t, [0, 1], [pA.x, pB.x]) - arcOffset;
							const y1 = interpolate(t, [0, 1], [pA.y, pB.y]);
							const x2 = interpolate(t, [0, 1], [pB.x, pA.x]) + arcOffset;
							const y2 = interpolate(t, [0, 1], [pB.y, pA.y]);

							return (
								<>
									<div
										style={{
											position: "absolute",
											left: x1,
											top: y1,
											transform: "translate(-50%, -50%)",
											width: 44,
											height: 44,
											borderRadius: "9999px",
											border: `2px solid ${ft.fg}`,
											backgroundColor: IRIS.bg,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 18,
											fontWeight: 900,
											color: ft.fg,
											opacity: op,
											zIndex: 12,
										}}
									>
										{valA}
									</div>
									<div
										style={{
											position: "absolute",
											left: x2,
											top: y2,
											transform: "translate(-50%, -50%)",
											width: 44,
											height: 44,
											borderRadius: "9999px",
											border: `2px solid ${IRIS.irisBright}`,
											backgroundColor: IRIS.bg,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 18,
											fontWeight: 900,
											color: IRIS.iris,
											opacity: op,
											zIndex: 12,
										}}
									>
										{valB}
									</div>
									<div
										style={{
											position: "absolute",
											left: (pA.x + pB.x) / 2,
											top: (pA.y + pB.y) / 2,
											transform: "translate(-50%, -50%)",
											padding: "2px 9px",
											borderRadius: 999,
											backgroundColor: "rgba(255,255,255,0.96)",
											border: `1px solid ${ft.fg}`,
											fontSize: 12,
											fontWeight: 800,
											color: ft.fg,
											whiteSpace: "nowrap",
											zIndex: 13,
										}}
									>
										{flow.label}
									</div>
								</>
							);
						})()}

					{!isInPause &&
						flow.kind === "insert" &&
						(() => {
							const target = TREE_COORDS[flow.idx];
							const t = easedAction;
							const op = interpolate(rawActionProgress, [0, 0.15, 0.85, 1], [0, 1, 1, 0], {
								extrapolateLeft: "clamp",
								extrapolateRight: "clamp",
							});
							return (
								<div
									style={{
										position: "absolute",
										left: interpolate(t, [0, 1], [24, target.x]),
										top: interpolate(t, [0, 1], [202, target.y]),
										transform: "translate(-50%, -50%)",
										width: 46,
										height: 46,
										borderRadius: "9999px",
										border: `2px solid ${IRIS.cyan}`,
										backgroundColor: IRIS.cyanSoft,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 18,
										fontWeight: 900,
										color: IRIS.cyan,
										opacity: op,
										zIndex: 12,
									}}
								>
									{flow.val}
								</div>
							);
						})()}

					{flow.kind === "check-stop" &&
						(() => {
							const pA = TREE_COORDS[flow.a];
							const pB = TREE_COORDS[flow.b];
							return (
								<div
									style={{
										position: "absolute",
										left: (pA.x + pB.x) / 2,
										top: (pA.y + pB.y) / 2,
										transform: "translate(-50%, -50%)",
										padding: "2px 9px",
										borderRadius: 999,
										backgroundColor: IRIS.mintSoft,
										border: `1px solid ${IRIS.mint}`,
										fontSize: 12,
										fontWeight: 800,
										color: IRIS.mint,
										whiteSpace: "nowrap",
										zIndex: 11,
									}}
								>
									{flow.label}
								</div>
							);
						})()}

					{/* 底部 1-indexed 同步数组 A[1..8] */}
					<div
						style={{
							position: "absolute",
							left: 0,
							top: 282,
							width: 760,
							height: 70,
							borderTop: `1px solid ${IRIS.border}`,
							paddingTop: 8,
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 10,
								paddingLeft: arrayStartX,
							}}
						>
							{[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
								const exists = idx <= viewState.arr.length;
								const val = exists ? viewState.arr[idx - 1] : null;
								const isSorted = exists && idx > viewState.heapSize;
								const isFocus = exists && viewState.focusIdx?.includes(idx);
								const isCompare = exists && viewState.compareIdx?.includes(idx);
								const hideCellSwap = isSwapLike && (idx === swapA || idx === swapB);

								let borderCol: string = exists ? "rgba(0, 0, 0, 0.12)" : "rgba(0, 0, 0, 0.06)";
								let bgCol: string = IRIS.bgElevated;
								let numCol: string = exists ? IRIS.text : IRIS.textDim;

								if (isSorted) {
									borderCol = "rgba(5, 150, 105, 0.35)";
									bgCol = IRIS.mintSoft;
									numCol = IRIS.mint;
								} else if (isFocus) {
									borderCol = tone.fg;
									bgCol = tone.bg;
									numCol = tone.fg;
								} else if (isCompare) {
									borderCol = IRIS.irisBright;
									bgCol = IRIS.irisGlow;
									numCol = IRIS.iris;
								}

								return (
									<div
										key={idx}
										style={{
											position: "relative",
											width: cellW,
											height: 54,
											borderRadius: 7,
											border: `${isFocus || isCompare ? 1.8 : 1}px ${exists ? "solid" : "dashed"} ${borderCol}`,
											backgroundColor: bgCol,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
											gap: 1,
										}}
									>
										<span
											style={{
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												fontSize: 10.5,
												fontWeight: 700,
												color: isSorted ? IRIS.mint : IRIS.textDim,
											}}
										>
											{isSorted ? `A[${idx}]✓` : `A[${idx}]`}
										</span>
										<span
											style={{
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												fontSize: 18.5,
												fontWeight: 800,
												color: numCol,
												opacity: hideCellSwap ? 0.2 : 1,
											}}
										>
											{val !== null ? val : "空"}
										</span>
									</div>
								);
							})}
						</div>

						{/* 数组区间分界标识 */}
						{viewState.heapSize < viewState.arr.length && (
							<div
								style={{
									position: "absolute",
									left: arrayStartX + viewState.heapSize * (cellW + arrayGap) - arrayGap / 2 - 1,
									top: 5,
									height: 60,
									width: 2,
									backgroundColor: IRIS.mint,
								}}
							/>
						)}

						{/* 数组层水平交换弧线标签 */}
						{isSwapLike && (
							<div
								style={{
									position: "absolute",
									left: (arrayCellX(swapA) + arrayCellX(swapB)) / 2,
									top: -10,
									transform: "translate(-50%, 0)",
									padding: "1px 8px",
									borderRadius: 999,
									backgroundColor: IRIS.bg,
									border: `1px solid ${tone.fg}`,
									fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
									fontSize: 11.5,
									fontWeight: 800,
									color: tone.fg,
									whiteSpace: "nowrap",
								}}
							>
								A[{swapA}] ↔ A[{swapB}]
							</div>
						)}
					</div>
				</div>

				{/* === 右侧信息栏 (798..1168): 状态游标 + 已锁定有序序列 + 408 规则对照 === */}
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
								当前状态与堆边界
							</div>
							<div
								style={{
									marginTop: 8,
									display: "flex",
									alignItems: "center",
									gap: 12,
									fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
									fontSize: 13.5,
								}}
							>
								<span
									style={{
										padding: "3px 9px",
										borderRadius: 6,
										backgroundColor: IRIS.irisGlow,
										color: IRIS.iris,
										fontWeight: 800,
									}}
								>
									堆区 [1..{viewState.heapSize}]
								</span>
								{viewState.heapSize < viewState.arr.length ? (
									<span
										style={{
											padding: "3px 9px",
											borderRadius: 6,
											backgroundColor: IRIS.mintSoft,
											color: IRIS.mint,
											fontWeight: 800,
										}}
									>
										有序 [{viewState.heapSize + 1}..{viewState.arr.length}]
									</span>
								) : (
									<span style={{ color: IRIS.textDim, fontSize: 12.5 }}>
										有序尾尚未锁定
									</span>
								)}
							</div>
							<div
								style={{
									marginTop: 8,
									fontSize: 13.5,
									lineHeight: 1.5,
									color: tone.fg,
									fontWeight: 600,
								}}
							>
								{viewState.rightNote}
							</div>
						</div>

						<div style={{ borderTop: `1px solid ${IRIS.border}`, paddingTop: 12 }}>
							<div style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.mint }}>
								已归位有序后缀（从小到大尾段）
							</div>
							<div
								style={{
									marginTop: 8,
									minHeight: 36,
									display: "flex",
									alignItems: "center",
									flexWrap: "wrap",
									gap: 8,
									fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
									fontSize: 18,
									fontWeight: 900,
									color: IRIS.mint,
								}}
							>
								{viewState.heapSize >= viewState.arr.length ? (
									<span style={{ fontSize: 13, fontWeight: 500, color: IRIS.textDim }}>
										建堆/插入阶段暂未弹出堆顶...
									</span>
								) : (
									viewState.arr.slice(viewState.heapSize).map((v, i) => (
										<span
											key={i}
											style={{
												padding: "2px 8px",
												borderRadius: 6,
												backgroundColor: IRIS.mintSoft,
											}}
										>
											{v}
										</span>
									))
								)}
							</div>
						</div>
					</div>

					<div
						style={{
							fontSize: 12.5,
							lineHeight: 1.65,
							color: IRIS.textMuted,
							borderTop: `1px solid ${IRIS.border}`,
							paddingTop: 10,
						}}
					>
						<div>
							• <strong style={{ color: IRIS.text }}>建堆</strong>：从{" "}
							<span style={{ fontFamily: "'JetBrains Mono Variable', monospace" }}>
								⌊n/2⌋
							</span>{" "}
							逆序向下调整（下坠），耗时{" "}
							<strong style={{ color: IRIS.iris }}>O(n)</strong>
						</div>
						<div>
							• <strong style={{ color: IRIS.text }}>插入</strong>：放末尾{" "}
							<span style={{ fontFamily: "'JetBrains Mono Variable', monospace" }}>
								A[n+1]
							</span>{" "}
							后沿{" "}
							<span style={{ fontFamily: "'JetBrains Mono Variable', monospace" }}>
								⌊i/2⌋
							</span>{" "}
							上浮，耗时{" "}
							<strong style={{ color: IRIS.cyan }}>O(log₂n)</strong>
						</div>
						<div>
							• <strong style={{ color: IRIS.text }}>取出/排序</strong>：顶尾交换、规模减 1 再下坠；总{" "}
							<strong style={{ color: IRIS.mint }}>O(n log₂n)</strong> · 空间{" "}
							<strong style={{ color: IRIS.mint }}>O(1)</strong> · 不稳定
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
				<span>408 第八章口诀：升序建大堆；插入放末尾上浮，取出拿尾补顶再下坠</span>
				<span style={{ fontWeight: 600, color: IRIS.irisBright }}>
					Aqua Blog · 408 Heap Sort
				</span>
			</div>
		</AbsoluteFill>
	);
}
