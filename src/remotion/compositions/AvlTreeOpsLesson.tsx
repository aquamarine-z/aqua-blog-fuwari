import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface AvlTreeOpsLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

const IRIS = {
	bg: "#FFFFFF",
	bgCard: "#FAFAFC",
	border: "rgba(0, 0, 0, 0.08)",
	borderStrong: "rgba(139, 124, 246, 0.42)",
	iris: "#7C6AE6",
	irisBright: "#8B7CF6",
	irisSoft: "#9587F2",
	irisGlow: "#F5F3FF",
	text: "#1F2328",
	textMuted: "#525866",
	textDim: "#8C93A0",
	cyan: "#0284C7",
	cyanSoft: "#EFF8FF",
	mint: "#059669",
	mintSoft: "#ECFDF5",
	rose: "#E11D48",
	roseSoft: "#FFF1F2",
	amber: "#D97706",
	amberSoft: "#FFFBEB",
} as const;

type ToneKind = "iris" | "cyan" | "mint" | "rose" | "amber";
type PhaseKind = "intro" | "single" | "double" | "delete";

interface AvlNode {
	id: number;
	bf: number;
	x: number;
	y: number;
	state?: "normal" | "unbalanced" | "pivot" | "transfer" | "new" | "del";
	tag?: string;
}

interface TreeSnap {
	nodes: AvlNode[];
	edges: Array<[number, number]>;
	minUnbalancedId?: number;
	rotNote?: string;
}

interface InsertRouteSpec {
	key: number;
	waypoints: Array<{ x: number; y: number; cmpText: string; activeNodeId?: number }>;
}

interface RotationSpec {
	dir: "cw" | "ccw";
	oldRoot: number;
	newRoot: number;
	transferId?: number;
}

interface AvlStepSpec {
	id: string;
	phase: PhaseKind;
	chapterTitle: string;
	badge: string;
	pauseSec: number;
	actionSec: number;
	holdSec: number;
	tone: ToneKind;
	isRotation?: boolean;
	rotSpec?: RotationSpec;
	insertRoute?: InsertRouteSpec;
	headline: string;
	reason: string;
	formula: string;
	before: TreeSnap;
	after: TreeSnap;
	sideTitle: string;
	sideLines: string[];
	rotType: "INIT" | "LL" | "RR" | "RL" | "LR" | "DEL";
}

const RAW_STEPS: AvlStepSpec[] = [
	// ================= 01 定义与 BF 规则 =================
	{
		id: "intro-def",
		phase: "intro",
		chapterTitle: "01 定义与 BF 规则",
		badge: "AVL 定义与从根插 20",
		pauseSec: 1.5,
		actionSec: 2.0,
		holdSec: 1.2,
		tone: "iris",
		insertRoute: {
			key: 20,
			waypoints: [
				{ x: 332, y: 34, cmpText: "比根: 20 < 30 ↙", activeNodeId: 30 },
				{ x: 245, y: 162, cmpText: "落 30 左子!" },
			],
		},
		headline: "平衡二叉树（AVL）：首先是 BST（左<根<右），新数 20 从根 30 比大小沉入左子，|BF| ≤ 1",
		reason: "定义平衡因子 BF(v) = 左子树高度 - 右子树高度 ∈ {-1, 0, +1}。先依次插入 30 与 20，30 的 BF=+1 满足平衡。",
		formula: "BF(v) = h(L) - h(R) ∈ {-1, 0, +1}　｜　失衡时只需调整距离改动处最近的「最小不平衡子树」",
		before: {
			nodes: [{ id: 30, bf: 0, x: 390, y: 66, state: "new", tag: "插30 (BF=0)" }],
			edges: [],
		},
		after: {
			nodes: [
				{ id: 30, bf: 1, x: 390, y: 66, state: "normal", tag: "BF=1-0=+1" },
				{ id: 20, bf: 0, x: 245, y: 162, state: "new", tag: "插20 (BF=0)" },
			],
			edges: [[30, 20]],
		},
		rotType: "INIT",
		sideTitle: "408 必须牢记的两大前提",
		sideLines: [
			"• 前提①：必须先按二叉排序树（BST）大小关系插入/删除",
			"• 前提②：沿父指针向上更新 BF，第 1 个 |BF|=2 的结点即为最小不平衡子树根",
		],
	},
	// ================= 02 插入与 LL / RR 单旋 =================
	{
		id: "ll-ins",
		phase: "single",
		chapterTitle: "02 插入 · LL/RR单旋",
		badge: "插入 10 · 从根下沉触发 LL",
		pauseSec: 1.3,
		actionSec: 2.2,
		holdSec: 1.1,
		tone: "rose",
		insertRoute: {
			key: 10,
			waypoints: [
				{ x: 332, y: 34, cmpText: "比根: 10 < 30 ↙", activeNodeId: 30 },
				{ x: 192, y: 124, cmpText: "比 20: 10 < 20 ↙", activeNodeId: 20 },
				{ x: 145, y: 258, cmpText: "落左叶(LL)!" },
			],
		},
		headline: "插入 10：从根 30 一路比对 10<30 → 10<20 下沉落左叶（LL），根 30 升至 BF=+2！",
		reason: "先把 10 实际插进 20 左下方并重算祖先平衡因子：30 左高 2、右高 0 → BF=+2，准备做右单旋。",
		formula: "10 < 20 < 30 ⇒ 落在 30 左子树的左子树（LL 型）⇒ BF(30) = +2",
		before: {
			nodes: [
				{ id: 30, bf: 1, x: 390, y: 66 },
				{ id: 20, bf: 0, x: 245, y: 162 },
			],
			edges: [[30, 20]],
		},
		after: {
			nodes: [
				{ id: 30, bf: 2, x: 390, y: 66, state: "unbalanced", tag: "BF=+2 失衡" },
				{ id: 20, bf: 1, x: 245, y: 162, state: "pivot", tag: "支点将右旋" },
				{ id: 10, bf: 0, x: 145, y: 258, state: "new", tag: "新插 10(LL)" },
			],
			edges: [[30, 20], [20, 10]],
			minUnbalancedId: 30,
		},
		rotType: "LL",
		sideTitle: "先落位判型再旋转",
		sideLines: [
			"• 确认失衡根 30 的高侧走向：左(L) → 左(L)",
			"• 接下来把左孩 20 顺时针向上拉，30 顺势右下沉！",
		],
	},
	{
		id: "ll-rot",
		phase: "single",
		chapterTitle: "02 插入 · LL/RR单旋",
		badge: "执行 LL 右单旋（慢放）",
		pauseSec: 1.4,
		actionSec: 2.8,
		holdSec: 1.2,
		tone: "cyan",
		isRotation: true,
		rotSpec: { dir: "cw", oldRoot: 30, newRoot: 20 },
		headline: "LL 右单旋：左孩 20 顺时针上提登根，原根 30 右坠成为 20 的右孩子！",
		reason: "沿着顺时针弧线旋转：父子边 30—20 始终连接，20 上升至根 (390,66)，30 向右下沉至 (535,162)，全部 BF 归 0。",
		formula: "LL 右单旋完成：20 为新根，左 10 右 30（BF 全为 0）",
		before: {
			nodes: [
				{ id: 30, bf: 2, x: 390, y: 66, state: "unbalanced", tag: "原根将右坠" },
				{ id: 20, bf: 1, x: 245, y: 162, state: "pivot", tag: "将右旋登根" },
				{ id: 10, bf: 0, x: 145, y: 258 },
			],
			edges: [[30, 20], [20, 10]],
			minUnbalancedId: 30,
			rotNote: "顺时针右旋：20 ↑ 顶替 30，30 ↘ 挂 20 右",
		},
		after: {
			nodes: [
				{ id: 20, bf: 0, x: 390, y: 66, state: "pivot", tag: "新根 BF=0" },
				{ id: 10, bf: 0, x: 245, y: 162 },
				{ id: 30, bf: 0, x: 535, y: 162 },
			],
			edges: [[20, 10], [20, 30]],
			rotNote: "LL 右单旋完成（BF 全为 0）",
		},
		rotType: "LL",
		sideTitle: "LL 单旋结构不变量",
		sideLines: [
			"• 旋转前后中序遍历始终为：10, 20, 30",
			"• 若 20 原有右子树 T₂，右旋后挂到原根 30 左侧",
		],
	},
	{
		id: "rr-ins-40",
		phase: "single",
		chapterTitle: "02 插入 · LL/RR单旋",
		badge: "插入 40 · 从根下沉（仍平衡）",
		pauseSec: 1.2,
		actionSec: 2.2,
		holdSec: 1.1,
		tone: "cyan",
		insertRoute: {
			key: 40,
			waypoints: [
				{ x: 332, y: 34, cmpText: "比根: 40 > 20 ↘", activeNodeId: 20 },
				{ x: 495, y: 112, cmpText: "比 30: 40 > 30 ↘", activeNodeId: 30 },
				{ x: 645, y: 252, cmpText: "落 30 右叶!" },
			],
		},
		headline: "先从根下沉插入 40：40>20 → 40>30 落 30 右侧，全树 |BF|≤1 仍保持平衡！",
		reason: "每次插入都要沿 BST 路径从根比对到底：40 插入后 30 的 BF=-1、20 的 BF=-1，均在 {-1, 0, +1} 内，无需旋转。",
		formula: "40 插入后：BF(20) = -1，BF(30) = -1（全树仍平衡，继续准备插 50）",
		before: {
			nodes: [
				{ id: 20, bf: 0, x: 390, y: 66 },
				{ id: 10, bf: 0, x: 245, y: 162 },
				{ id: 30, bf: 0, x: 535, y: 162 },
			],
			edges: [[20, 10], [20, 30]],
		},
		after: {
			nodes: [
				{ id: 20, bf: -1, x: 390, y: 66, tag: "BF=-1 平衡" },
				{ id: 10, bf: 0, x: 220, y: 160 },
				{ id: 30, bf: -1, x: 550, y: 160, tag: "BF=-1 平衡" },
				{ id: 40, bf: 0, x: 645, y: 252, state: "new", tag: "新插 40" },
			],
			edges: [[20, 10], [20, 30], [30, 40]],
		},
		rotType: "INIT",
		sideTitle: "40 插入后为何不旋转？",
		sideLines: [
			"• 只有出现 |BF| = 2 的祖先才触发旋转",
			"• 下面再插 50，就会让 30 与 20 同时出现 -2！",
		],
	},
	{
		id: "rr-ins",
		phase: "single",
		chapterTitle: "02 插入 · LL/RR单旋",
		badge: "插入 50 · 从根下沉锁最小失衡 30",
		pauseSec: 1.4,
		actionSec: 2.5,
		holdSec: 1.2,
		tone: "rose",
		insertRoute: {
			key: 50,
			waypoints: [
				{ x: 332, y: 34, cmpText: "比根: 50 > 20 ↘", activeNodeId: 20 },
				{ x: 545, y: 112, cmpText: "比 30: 50 > 30 ↘", activeNodeId: 30 },
				{ x: 645, y: 204, cmpText: "比 40: 50 > 40 ↘", activeNodeId: 40 },
				{ x: 715, y: 336, cmpText: "落右叶(RR)!" },
			],
		},
		headline: "紧接着从根下沉插入 50：50>20→50>30→50>40 落右叶，锁最近 |BF|=2 为「30」！",
		reason: "50 落到 40 右侧形成 30→40→50（RR）。从 50 向上回溯第 1 个遇到 |BF|=2 的是 30，因此 30 才是最小不平衡子树根！",
		formula: "50 插入后：BF(30) = -2（最近！先调 30，不要直接动根 20）",
		before: {
			nodes: [
				{ id: 20, bf: -1, x: 390, y: 66 },
				{ id: 10, bf: 0, x: 220, y: 160 },
				{ id: 30, bf: -1, x: 550, y: 160 },
				{ id: 40, bf: 0, x: 645, y: 252 },
			],
			edges: [[20, 10], [20, 30], [30, 40]],
		},
		after: {
			nodes: [
				{ id: 20, bf: -2, x: 390, y: 66, state: "normal", tag: "上层勿先旋" },
				{ id: 10, bf: 0, x: 220, y: 160 },
				{ id: 30, bf: -2, x: 550, y: 160, state: "unbalanced", tag: "最小失衡根" },
				{ id: 40, bf: -1, x: 645, y: 252, state: "pivot", tag: "支点将左旋" },
				{ id: 50, bf: 0, x: 715, y: 336, state: "new", tag: "新插 50(RR)" },
			],
			edges: [[20, 10], [20, 30], [30, 40], [40, 50]],
			minUnbalancedId: 30,
		},
		rotType: "RR",
		sideTitle: "为什么不直接旋总根 20？",
		sideLines: [
			"• 最小不平衡子树定义：距失衡点最近的 |BF|=2 节点",
			"• 把子树 30 调平降高后，总根 20 右高自动缩回，BF(20) 同步恢复！",
		],
	},
	{
		id: "rr-rot",
		phase: "single",
		chapterTitle: "02 插入 · LL/RR单旋",
		badge: "执行 RR 左单旋（慢放）",
		pauseSec: 1.4,
		actionSec: 2.8,
		holdSec: 1.2,
		tone: "mint",
		isRotation: true,
		rotSpec: { dir: "ccw", oldRoot: 30, newRoot: 40 },
		headline: "RR 左单旋 @30：40 逆时针上提取代 30，原 30 左下沉为 40 左孩，20 自动复原 -1！",
		reason: "缓慢观察局部旋转：根 20 与左孩 10 全程不动，仅右侧 30→40→50 逆时针左旋成 [40: 30, 50]。",
		formula: "RR 左单旋 @30 完成：40 接替 30，BF(20) 自动变回 -1！",
		before: {
			nodes: [
				{ id: 20, bf: -2, x: 390, y: 66, tag: "等待子树降高" },
				{ id: 10, bf: 0, x: 220, y: 160 },
				{ id: 30, bf: -2, x: 550, y: 160, state: "unbalanced", tag: "将左下沉" },
				{ id: 40, bf: -1, x: 645, y: 252, state: "pivot", tag: "将左旋上顶" },
				{ id: 50, bf: 0, x: 715, y: 336 },
			],
			edges: [[20, 10], [20, 30], [30, 40], [40, 50]],
			minUnbalancedId: 30,
			rotNote: "逆时针左旋 @30：40 ↑ 替 30，30 ↙ 挂 40 左",
		},
		after: {
			nodes: [
				{ id: 20, bf: -1, x: 390, y: 66, state: "normal", tag: "自动复原 BF=-1" },
				{ id: 10, bf: 0, x: 220, y: 160 },
				{ id: 40, bf: 0, x: 560, y: 160, state: "pivot", tag: "局部新根" },
				{ id: 30, bf: 0, x: 475, y: 256 },
				{ id: 50, bf: 0, x: 655, y: 256 },
			],
			edges: [[20, 10], [20, 40], [40, 30], [40, 50]],
			rotNote: "局部调平完毕，全树重新平衡！",
		},
		rotType: "RR",
		sideTitle: "单旋规律汇总",
		sideLines: [
			"• LL（左左）→ 向右单旋，左孩升位",
			"• RR（右右）→ 向左单旋，右孩升位",
		],
	},
	// ================= 03 插入与 RL / LR 慢速两步双旋 =================
	{
		id: "rl-ins",
		phase: "double",
		chapterTitle: "03 插入 · RL/LR双旋",
		badge: "插 35 · 从根下沉触发 RL 折线",
		pauseSec: 1.4,
		actionSec: 2.5,
		holdSec: 1.2,
		tone: "rose",
		insertRoute: {
			key: 35,
			waypoints: [
				{ x: 325, y: 30, cmpText: "比根: 35 > 20 ↘", activeNodeId: 20 },
				{ x: 550, y: 108, cmpText: "比 40: 35 < 40 ↙", activeNodeId: 40 },
				{ x: 465, y: 202, cmpText: "比 30: 35 > 30 ↘", activeNodeId: 30 },
				{ x: 525, y: 338, cmpText: "落 30 右(RL)!" },
			],
		},
		headline: "插入 35：从根比较 35>20 → 35<40 → 35>30 下沉落 30 右侧，触发 R→L 折线失衡！",
		reason: "因为 20(-2) 与右孩 40(+1) 符号相反（形成 20→40→30 折线），单靠一次左旋无法调平，必须分两步先右再左！",
		formula: "20 < 30 < 35 < 40 ⇒ 20(BF=-2) 与 40(BF=+1) 异号 ⇒ RL 先右后左双旋",
		before: {
			nodes: [
				{ id: 20, bf: -1, x: 380, y: 62 },
				{ id: 10, bf: 0, x: 205, y: 156 },
				{ id: 40, bf: 0, x: 555, y: 156 },
				{ id: 30, bf: 0, x: 465, y: 250 },
				{ id: 50, bf: 0, x: 650, y: 250 },
			],
			edges: [[20, 10], [20, 40], [40, 30], [40, 50]],
		},
		after: {
			nodes: [
				{ id: 20, bf: -2, x: 380, y: 62, state: "unbalanced", tag: "BF=-2(RL)" },
				{ id: 10, bf: 0, x: 205, y: 156 },
				{ id: 40, bf: 1, x: 555, y: 156, state: "normal", tag: "第1步右旋支点" },
				{ id: 30, bf: -1, x: 465, y: 250, state: "pivot", tag: "中值将登顶" },
				{ id: 50, bf: 0, x: 650, y: 250 },
				{ id: 35, bf: 0, x: 525, y: 338, state: "transfer", tag: "新插35(将过继)" },
			],
			edges: [[20, 10], [20, 40], [40, 30], [40, 50], [30, 35]],
			minUnbalancedId: 20,
		},
		rotType: "RL",
		sideTitle: "为什么 RL 要拆两步演示？",
		sideLines: [
			"• 第 1 步先把 40→30 右旋捋直成 30→40 右右长链（同时把 35 转挂 40 左）",
			"• 第 2 步再对 20 做一次标准左旋，30 顺理成章升上根！",
		],
	},
	{
		id: "rl-s1",
		phase: "double",
		chapterTitle: "03 插入 · RL/LR双旋",
		badge: "RL 第1步 · 对 40 右旋并过继 35（慢放）",
		pauseSec: 1.5,
		actionSec: 2.6,
		holdSec: 1.2,
		tone: "amber",
		isRotation: true,
		rotSpec: { dir: "cw", oldRoot: 40, newRoot: 30, transferId: 35 },
		headline: "RL 第 1 步：对右孩 40 执行右单旋 → 30 替上 40，原右孩 35 顺带过继给 40 当左孩！",
		reason: "重点看 35 的归属！因为 30 < 35 < 40，当 40 右下沉变成 30 的右孩子时，35 顺势脱离 30 并接在 40 左侧空位上！",
		formula: "第1步右旋 @40：30 升位、40 下沉、35 转挂 40 左 ⇒ 转化为 20→30→40 标准 RR 型",
		before: {
			nodes: [
				{ id: 20, bf: -2, x: 380, y: 62, state: "unbalanced" },
				{ id: 10, bf: 0, x: 205, y: 156 },
				{ id: 40, bf: 1, x: 555, y: 156, tag: "右下沉" },
				{ id: 30, bf: -1, x: 465, y: 250, state: "pivot", tag: "右旋上移" },
				{ id: 50, bf: 0, x: 650, y: 250 },
				{ id: 35, bf: 0, x: 525, y: 338, state: "transfer", tag: "将过继给40左" },
			],
			edges: [[20, 10], [20, 40], [40, 30], [40, 50], [30, 35]],
			minUnbalancedId: 20,
			rotNote: "阶段① 右旋 40：把 RL 折线先捋直成 RR",
		},
		after: {
			nodes: [
				{ id: 20, bf: -2, x: 360, y: 62, state: "unbalanced", tag: "准备第2步左旋" },
				{ id: 10, bf: 0, x: 195, y: 156 },
				{ id: 30, bf: -2, x: 520, y: 156, state: "pivot", tag: "已就位待登顶" },
				{ id: 40, bf: 0, x: 615, y: 250 },
				{ id: 35, bf: 0, x: 545, y: 338, state: "transfer", tag: "35已过继40左" },
				{ id: 50, bf: 0, x: 690, y: 338 },
			],
			edges: [[20, 10], [20, 30], [30, 40], [40, 35], [40, 50]],
			minUnbalancedId: 20,
			rotNote: "第 1 步完成：已形成 20→30→40 右右直线！",
		},
		rotType: "RL",
		sideTitle: "过继口诀（防止子树接错）",
		sideLines: [
			"• 原在 30 右边(>30)、旋转前又在 40 左边(<40)",
			"• 因此 40 下沉后左位空出，35 自然挂到 40 左侧！",
		],
	},
	{
		id: "rl-s2",
		phase: "double",
		chapterTitle: "03 插入 · RL/LR双旋",
		badge: "RL 第2步 · 对 20 左旋让 30 登顶（慢放）",
		pauseSec: 1.4,
		actionSec: 2.6,
		holdSec: 1.2,
		tone: "mint",
		isRotation: true,
		rotSpec: { dir: "ccw", oldRoot: 20, newRoot: 30 },
		headline: "RL 第 2 步：对根 20 执行左单旋 → 中值 30 登顶成总根，20 坠作 30 左子！",
		reason: "现在已经捋直成 20→30→40，左单旋让 30 登顶，40 整棵子树（含 35、50）顺势抬升一层，全树 BF 平衡！",
		formula: "第2步左旋 @20：30 登根（BF=0），左 20(1)[10,.]，右 40(0)[35,50]",
		before: {
			nodes: [
				{ id: 20, bf: -2, x: 360, y: 62, state: "unbalanced", tag: "将左下沉" },
				{ id: 10, bf: 0, x: 195, y: 156 },
				{ id: 30, bf: -2, x: 520, y: 156, state: "pivot", tag: "将左旋登顶" },
				{ id: 40, bf: 0, x: 615, y: 250 },
				{ id: 35, bf: 0, x: 545, y: 338, state: "transfer" },
				{ id: 50, bf: 0, x: 690, y: 338 },
			],
			edges: [[20, 10], [20, 30], [30, 40], [40, 35], [40, 50]],
			minUnbalancedId: 20,
			rotNote: "阶段② 对 20 做 RR 左单旋：30 ↑ 登根",
		},
		after: {
			nodes: [
				{ id: 30, bf: 0, x: 390, y: 66, state: "pivot", tag: "30 登顶 BF=0" },
				{ id: 20, bf: 1, x: 225, y: 162 },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 10, bf: 0, x: 145, y: 258 },
				{ id: 35, bf: 0, x: 480, y: 258, state: "transfer", tag: "35在40左" },
				{ id: 50, bf: 0, x: 635, y: 258 },
			],
			edges: [[30, 20], [30, 40], [20, 10], [40, 35], [40, 50]],
			rotNote: "RL 双旋完美完成！",
		},
		rotType: "RL",
		sideTitle: "双旋一步速算口诀",
		sideLines: [
			"• 20、40、30 三节点中值 30 必当根",
			"• 小值 20 挂左、大值 40 挂右，35 落入 40 左",
		],
	},
	{
		id: "lr-ins",
		phase: "double",
		chapterTitle: "03 插入 · RL/LR双旋",
		badge: "插 15 · 从根下沉触发 LR 折线",
		pauseSec: 1.3,
		actionSec: 2.5,
		holdSec: 1.1,
		tone: "rose",
		insertRoute: {
			key: 15,
			waypoints: [
				{ x: 332, y: 34, cmpText: "比根: 15 < 30 ↙", activeNodeId: 30 },
				{ x: 180, y: 120, cmpText: "比 20: 15 < 20 ↙", activeNodeId: 20 },
				{ x: 145, y: 212, cmpText: "比 10: 15 > 10 ↘", activeNodeId: 10 },
				{ x: 215, y: 342, cmpText: "落 10 右(LR)!" },
			],
		},
		headline: "插入 15：从根比较 15<30 → 15<20 → 15>10 沉落 10 右子，触发 20 局部 L→R 失衡！",
		reason: "先后比较 15<30、15<20、15>10 落在 10 右边；20(+2) 与 10(-1) 异号，触发 LR 先左后右双旋！",
		formula: "10 < 15 < 20 ⇒ 20(+2) 与 10(-1) 异号 ⇒ LR 双旋（先左旋 10，再右旋 20）",
		before: {
			nodes: [
				{ id: 30, bf: 0, x: 390, y: 66 },
				{ id: 20, bf: 1, x: 225, y: 162 },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 10, bf: 0, x: 145, y: 258 },
				{ id: 35, bf: 0, x: 480, y: 258 },
				{ id: 50, bf: 0, x: 635, y: 258 },
			],
			edges: [[30, 20], [30, 40], [20, 10], [40, 35], [40, 50]],
		},
		after: {
			nodes: [
				{ id: 30, bf: 1, x: 390, y: 66, tag: "未失衡 BF=+1" },
				{ id: 20, bf: 2, x: 225, y: 162, state: "unbalanced", tag: "BF=+2(LR)" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 10, bf: -1, x: 145, y: 258, tag: "第1步左旋支点" },
				{ id: 35, bf: 0, x: 480, y: 258 },
				{ id: 50, bf: 0, x: 635, y: 258 },
				{ id: 15, bf: 0, x: 215, y: 342, state: "pivot", tag: "新插 15(LR)" },
			],
			edges: [[30, 20], [30, 40], [20, 10], [10, 15], [40, 35], [40, 50]],
			minUnbalancedId: 20,
		},
		rotType: "LR",
		sideTitle: "总根 30 BF=+1，只需调 20",
		sideLines: [
			"• 从 15 往上第 1 个遇到 |BF|=2 的是 20",
			"• 下面慢速拆解：先左旋 10，再右旋 20",
		],
	},
	{
		id: "lr-s1",
		phase: "double",
		chapterTitle: "03 插入 · RL/LR双旋",
		badge: "LR 第1步 · 对 10 左旋（慢放）",
		pauseSec: 1.4,
		actionSec: 2.4,
		holdSec: 1.0,
		tone: "iris",
		isRotation: true,
		rotSpec: { dir: "ccw", oldRoot: 10, newRoot: 15 },
		headline: "LR 第 1 步：对左孩 10 执行左单旋 → 15 升中层取代 10，10 坠作 15 左孩！",
		reason: "把折线 20→10→15 捋直成 20→15→10 左左直线，接着第 2 步对 20 右单旋即可！",
		formula: "第1步左旋 @10：20→15→10 成直线（LL 型）",
		before: {
			nodes: [
				{ id: 30, bf: 1, x: 390, y: 66 },
				{ id: 20, bf: 2, x: 225, y: 162, state: "unbalanced" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 10, bf: -1, x: 145, y: 258, tag: "将左下沉" },
				{ id: 35, bf: 0, x: 480, y: 258 },
				{ id: 50, bf: 0, x: 635, y: 258 },
				{ id: 15, bf: 0, x: 215, y: 342, state: "pivot", tag: "左旋上移" },
			],
			edges: [[30, 20], [30, 40], [20, 10], [10, 15], [40, 35], [40, 50]],
			minUnbalancedId: 20,
			rotNote: "阶段① 对 10 左旋：15 ↑ 替 10，10 ↙ 挂 15 左",
		},
		after: {
			nodes: [
				{ id: 30, bf: 1, x: 390, y: 66 },
				{ id: 20, bf: 2, x: 225, y: 162, state: "unbalanced", tag: "准备右旋" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 15, bf: 1, x: 155, y: 258, state: "pivot", tag: "已捋直待登顶" },
				{ id: 10, bf: 0, x: 95, y: 342 },
				{ id: 35, bf: 0, x: 480, y: 258 },
				{ id: 50, bf: 0, x: 635, y: 258 },
			],
			edges: [[30, 20], [30, 40], [20, 15], [15, 10], [40, 35], [40, 50]],
			minUnbalancedId: 20,
			rotNote: "第 1 步完成：20→15→10 成直线！",
		},
		rotType: "LR",
		sideTitle: "第 1 步转化思想",
		sideLines: [
			"• 双旋永远拆成「异号折线捋直 + 同号单旋」",
			"• 第 2 步对 20 做一次标准 LL 右旋即可归位",
		],
	},
	{
		id: "lr-s2",
		phase: "double",
		chapterTitle: "03 插入 · RL/LR双旋",
		badge: "LR 第2步 · 对 20 右旋（慢放）",
		pauseSec: 1.4,
		actionSec: 2.5,
		holdSec: 1.1,
		tone: "mint",
		isRotation: true,
		rotSpec: { dir: "cw", oldRoot: 20, newRoot: 15 },
		headline: "LR 第 2 步：对 20 执行右单旋 → 15 登局部根，10 与 20 分列左右，全树 BF 全部恢复 0！",
		reason: "15 上升接替 20 成 30 的新左孩，原 20 右下沉成 15 右孩，全树完美平衡！",
		formula: "第2步右旋 @20：得 [30(0): 15(0)[10,20], 40(0)[35,50]]",
		before: {
			nodes: [
				{ id: 30, bf: 1, x: 390, y: 66 },
				{ id: 20, bf: 2, x: 225, y: 162, state: "unbalanced", tag: "将右下沉" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 15, bf: 1, x: 155, y: 258, state: "pivot", tag: "将右旋登顶" },
				{ id: 10, bf: 0, x: 95, y: 342 },
				{ id: 35, bf: 0, x: 480, y: 258 },
				{ id: 50, bf: 0, x: 635, y: 258 },
			],
			edges: [[30, 20], [30, 40], [20, 15], [15, 10], [40, 35], [40, 50]],
			minUnbalancedId: 20,
			rotNote: "阶段② 对 20 做 LL 右单旋：15 ↑ 替 20",
		},
		after: {
			nodes: [
				{ id: 30, bf: 0, x: 390, y: 66, tag: "全树 BF=0!" },
				{ id: 15, bf: 0, x: 225, y: 162, state: "pivot" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 10, bf: 0, x: 145, y: 262 },
				{ id: 20, bf: 0, x: 305, y: 262 },
				{ id: 35, bf: 0, x: 480, y: 262 },
				{ id: 50, bf: 0, x: 635, y: 262 },
			],
			edges: [[30, 15], [30, 40], [15, 10], [15, 20], [40, 35], [40, 50]],
			rotNote: "四种插入旋转全部演练完毕！",
		},
		rotType: "LR",
		sideTitle: "四种插入旋转已打通！",
		sideLines: [
			"• 以上已完成 LL / RR / RL(+35过继) / LR 全部插入场景",
			"• 第四部分切换 4 层 15 节点满 AVL 树：从满树逐个删至空树 ∅，涵盖全部 LL/RR/LR/RL 删除旋转与子树过继！",
		],
	},
];

// ================= 04 从 15 节点 4 层满树删到空树全过程（涵盖 RR / LL / RL / LR + 过继 + 删总根） =================
interface SimNode {
	k: number;
	l: SimNode | null;
	r: SimNode | null;
}

function avlHeight(n: SimNode | null): number {
	return n ? Math.max(avlHeight(n.l), avlHeight(n.r)) + 1 : 0;
}

function avlBf(n: SimNode | null): number {
	return n ? avlHeight(n.l) - avlHeight(n.r) : 0;
}

function avlRotR(y: SimNode): SimNode {
	const x = y.l!;
	y.l = x.r;
	x.r = y;
	return x;
}

function avlRotL(x: SimNode): SimNode {
	const y = x.r!;
	x.r = y.l;
	y.l = x;
	return y;
}

function bstIns(n: SimNode | null, k: number): SimNode {
	if (!n) return { k, l: null, r: null };
	if (k < n.k) n.l = bstIns(n.l, k);
	else n.r = bstIns(n.r, k);
	return n;
}

function bstMin(n: SimNode): SimNode {
	let cur = n;
	while (cur.l) cur = cur.l;
	return cur;
}

function findNodeByKey(n: SimNode | null, k: number): SimNode | null {
	if (!n) return null;
	if (n.k === k) return n;
	return k < n.k ? findNodeByKey(n.l, k) : findNodeByKey(n.r, k);
}

function delBstOnly(n: SimNode | null, k: number): SimNode | null {
	if (!n) return null;
	if (k < n.k) n.l = delBstOnly(n.l, k);
	else if (k > n.k) n.r = delBstOnly(n.r, k);
	else {
		if (!n.l || !n.r) return n.l || n.r;
		const s = bstMin(n.r);
		n.k = s.k;
		n.r = delBstOnly(n.r, s.k);
	}
	return n;
}

function findDeepestUnbalanced(n: SimNode | null): SimNode | null {
	if (!n) return null;
	const left = findDeepestUnbalanced(n.l);
	if (left) return left;
	const right = findDeepestUnbalanced(n.r);
	if (right) return right;
	return Math.abs(avlBf(n)) >= 2 ? n : null;
}

function applyAtKey(n: SimNode | null, key: number, fn: (t: SimNode) => SimNode): SimNode | null {
	if (!n) return null;
	if (n.k === key) return fn(n);
	n.l = applyAtKey(n.l, key, fn);
	n.r = applyAtKey(n.r, key, fn);
	return n;
}

function countNodes(n: SimNode | null): number {
	return n ? 1 + countNodes(n.l) + countNodes(n.r) : 0;
}

function snapshotTree(
	root: SimNode | null,
	overrides: Record<number, { state?: AvlNode["state"]; tag?: string }> = {},
	minUnbalancedId?: number,
	rotNote?: string,
): TreeSnap {
	const nodes: AvlNode[] = [];
	const edges: Array<[number, number]> = [];
	const ys = [52, 134, 224, 322];
	const walk = (cur: SimNode | null, depth: number, x: number, span: number) => {
		if (!cur) return;
		const ov = overrides[cur.k];
		nodes.push({
			id: cur.k,
			bf: avlBf(cur),
			x: Math.round(x),
			y: ys[Math.min(depth, ys.length - 1)],
			...(ov?.state ? { state: ov.state } : {}),
			...(ov?.tag ? { tag: ov.tag } : {}),
		});
		if (cur.l) {
			edges.push([cur.k, cur.l.k]);
			walk(cur.l, depth + 1, x - span, span / 2);
		}
		if (cur.r) {
			edges.push([cur.k, cur.r.k]);
			walk(cur.r, depth + 1, x + span, span / 2);
		}
	};
	walk(root, 0, 391, 195);
	return { nodes, edges, ...(minUnbalancedId !== undefined ? { minUnbalancedId } : {}), ...(rotNote ? { rotNote } : {}) };
}

function buildFullDeletionSteps(): AvlStepSpec[] {
	const steps: AvlStepSpec[] = [];
	let root: SimNode | null = null;
	for (const k of [40, 20, 60, 10, 30, 50, 70, 5, 15, 25, 35, 45, 55, 65, 75]) {
		root = bstIns(root, k);
	}
	const delOrder = [5, 10, 15, 75, 65, 70, 40, 50, 45, 20, 25, 60, 30, 55, 35];

	delOrder.forEach((delKey, idx) => {
		const stepNum = idx + 1;
		const wasRoot = root?.k === delKey;
		const target = findNodeByKey(root, delKey)!;
		const childCount = (target.l ? 1 : 0) + (target.r ? 1 : 0);
		const succKey = childCount === 2 ? bstMin(target.r!).k : undefined;
		const singleChildKey = childCount === 1 ? (target.l || target.r)!.k : undefined;

		const beforeOv: Record<number, { state?: AvlNode["state"]; tag?: string }> = {
			[delKey]: { state: "del", tag: `${stepNum}/15 删${wasRoot ? "根" : childCount === 0 ? "叶" : "枝"}${delKey}` },
		};
		if (succKey !== undefined) {
			beforeOv[succKey] = { state: "pivot", tag: `后继${succKey}替根` };
		} else if (singleChildKey !== undefined) {
			beforeOv[singleChildKey] = { state: "pivot", tag: `独子${singleChildKey}顶上` };
		}
		const beforeSnap = snapshotTree(root, beforeOv);

		root = delBstOnly(root, delKey);
		const rem = countNodes(root);
		const unbal = findDeepestUnbalanced(root);

		const midOv: Record<number, { state?: AvlNode["state"]; tag?: string }> = {};
		if (succKey !== undefined && rem > 0) {
			midOv[succKey] = { state: unbal?.k === succKey ? "unbalanced" : "pivot", tag: `${succKey}已替位` };
		}
		if (unbal) {
			midOv[unbal.k] = { state: "unbalanced", tag: `BF=${avlBf(unbal) > 0 ? `+${avlBf(unbal)}` : avlBf(unbal)} 失衡` };
		} else if (rem === 1 && root) {
			midOv[root.k] = { state: "pivot", tag: `仅剩单根 ${root.k}` };
		}
		const afterDelSnap = snapshotTree(
			root,
			midOv,
			unbal?.k,
			rem === 0 ? "∅ 空树：15 节点 4 层满树已全部删空！" : undefined,
		);

		const isLastEmpty = rem === 0;
		const descKind =
			childCount === 0
				? `直接摘除叶子 ${delKey}`
				: childCount === 1
					? `单孩节点 ${delKey} 由独子 ${singleChildKey} 顶替`
					: `双子女${wasRoot ? "总根" : "分支"} ${delKey} 由后继 ${succKey} 替位`;

		steps.push({
			id: `del-${stepNum}-${delKey}`,
			phase: "delete",
			chapterTitle: "04 满树删到空树",
			badge: isLastEmpty
				? `15/15 删单根 ${delKey} → 空树 ∅`
				: `${stepNum}/15 删${wasRoot ? "总根" : ""} ${delKey}${unbal ? ` · 触发失衡@${unbal.k}` : `（余${rem}）`}`,
			pauseSec: stepNum === 1 ? 1.1 : unbal || childCount === 2 ? 0.9 : 0.65,
			actionSec: unbal ? 1.2 : 0.95,
			holdSec: isLastEmpty ? 1.5 : unbal ? 0.55 : 0.38,
			tone: unbal ? "rose" : isLastEmpty ? "mint" : childCount === 2 ? "cyan" : "iris",
			headline: isLastEmpty
				? `【15/15 删最后单根 ${delKey}】：置空结束，15 节点 4 层满 AVL 树全流程删至 ∅！`
				: stepNum === 1
					? `第 4 节从 15 节点满树删到空树【1/15 删叶 ${delKey}】：直接摘除，余 ${rem} 节点仍平衡！`
					: unbal
						? `【${stepNum}/15】${descKind} → 节点 ${unbal.k} 失衡（BF=${avlBf(unbal) > 0 ? `+${avlBf(unbal)}` : avlBf(unbal)}），锁定最小不平衡子树！`
						: `【${stepNum}/15】${descKind}，沿路径回溯更新 BF，全树仍保持平衡（余 ${rem} 节点）！`,
			reason: unbal
				? `按 AVL 删除规律检查 ${unbal.k} 较高侧孩子符号：同号/为0做单旋，异号做两步双旋；若有中间子树则顺带过继！`
				: isLastEmpty
					? "从 15 节点满二叉树出发，依次历经删叶、删单孩、删根替身以及 RR / LL / RL / LR 全部 4 种旋转，最终清零为空树 ∅。"
					: "局部子树高度或双侧高度差仍满足 |BF|≤1，无需旋转，继续删除下一节点。",
			formula: isLastEmpty
				? "删 35 ⇒ ∅ 空树（N(0)=0）；15 节点删空与 LL/RR/LR/RL 全流程闭环完毕！"
				: unbal
					? `锁定 @${unbal.k}（BF=${avlBf(unbal) > 0 ? `+${avlBf(unbal)}` : avlBf(unbal)}）准备旋转再平衡`
					: `删除 ${delKey} 后全树均满足 |BF|≤1（当前节点数 = ${rem}）`,
			before: beforeSnap,
			after: afterDelSnap,
			rotType: "DEL",
			sideTitle: isLastEmpty ? "AVL 高频计算公式：最少节点递推" : "删除三大分类 & 回溯法则",
			sideLines: isLastEmpty
				? [
						"• N(0)=0, N(1)=1, N(2)=2, N(3)=4, N(4)=7, N(5)=12, N(6)=20",
						"• 通项：N(h) = N(h-1) + N(h-2) + 1（高度 h 的最小平衡树）",
						"• 本节从 15 节点满树演示了 RR、LL、RL、LR 全 4 种删除旋转！",
					]
				: [
						"• ① 删叶：直删 ② 删单孩：独子上顶 ③ 删双孩：后继/前驱替身",
						"• 较高侧孩子 BF 与失衡根同号或为 0 → 单旋；异号 → 双旋",
					],
		});

		let curUnbal = unbal;
		while (curUnbal) {
			const b = avlBf(curUnbal);
			const uk = curUnbal.k;
			if (b > 1 && avlBf(curUnbal.l) >= 0) {
				const nk = curUnbal.l!.k;
				const tr = curUnbal.l!.r?.k;
				const rBefore = snapshotTree(
					root,
					{
						[uk]: { state: "unbalanced", tag: "将右下沉" },
						[nk]: { state: "pivot", tag: "右旋上顶" },
						...(tr !== undefined ? { [tr]: { state: "transfer", tag: `将过继${uk}左` } } : {}),
					},
					uk,
					`LL 右单旋 @${uk}：${nk} ↑ 上顶${tr !== undefined ? `，${tr} → 过继 ${uk} 左` : ""}`,
				);
				root = applyAtKey(root, uk, avlRotR);
				const rAfter = snapshotTree(
					root,
					{
						[nk]: { state: "pivot", tag: `新根${nk}` },
						...(tr !== undefined ? { [tr]: { state: "transfer", tag: `过继${uk}左` } } : {}),
					},
					undefined,
					`LL 右旋完成${tr !== undefined ? `（${tr}已挂${uk}左）` : ""}！`,
				);
				steps.push({
					id: `del-${stepNum}-ll-${uk}`,
					phase: "delete",
					chapterTitle: "04 满树删到空树",
					badge: `LL 右单旋 @${uk}${tr !== undefined ? ` · ${tr}过继` : ""}`,
					pauseSec: 0.9,
					actionSec: 2.0,
					holdSec: 0.65,
					tone: "cyan",
					isRotation: true,
					rotSpec: { dir: "cw", oldRoot: uk, newRoot: nk, ...(tr !== undefined ? { transferId: tr } : {}) },
					headline: `删除后 LL 右单旋 @${uk}：左孩 ${nk} 顺时针上顶，${uk} 右下沉${tr !== undefined ? `，${tr} 过继给 ${uk} 左` : ""}！`,
					reason: `BF(${uk})=+2 且左孩 ${nk} 的 BF≥0（同号单旋），因此顺时针右旋使 ${uk} 局部复原。`,
					formula: `LL 右旋 @${uk} ⇒ ${nk} 登位，全局重新平衡！`,
					before: rBefore,
					after: rAfter,
					rotType: "LL",
					sideTitle: "LL 单旋 + 子树过继",
					sideLines: [
						`• ${nk} 上提取代 ${uk}，原 ${uk} 下沉为 ${nk} 右孩`,
						tr !== undefined ? `• 因 ${nk} < ${tr} < ${uk}，${tr} 顺势过继到 ${uk} 左侧空位` : "• 沿指针回溯检查祖先 BF",
					],
				});
			} else if (b < -1 && avlBf(curUnbal.r) <= 0) {
				const nk = curUnbal.r!.k;
				const tr = curUnbal.r!.l?.k;
				const rBefore = snapshotTree(
					root,
					{
						[uk]: { state: "unbalanced", tag: "将左下沉" },
						[nk]: { state: "pivot", tag: "左旋上顶" },
						...(tr !== undefined ? { [tr]: { state: "transfer", tag: `将过继${uk}右` } } : {}),
					},
					uk,
					`RR 左单旋 @${uk}：${nk} ↑ 上顶${tr !== undefined ? `，${tr} → 过继 ${uk} 右` : ""}`,
				);
				root = applyAtKey(root, uk, avlRotL);
				const rAfter = snapshotTree(
					root,
					{
						[nk]: { state: "pivot", tag: `新根${nk}` },
						...(tr !== undefined ? { [tr]: { state: "transfer", tag: `过继${uk}右` } } : {}),
					},
					undefined,
					`RR 左旋完成${tr !== undefined ? `（${tr}已挂${uk}右）` : ""}！`,
				);
				steps.push({
					id: `del-${stepNum}-rr-${uk}`,
					phase: "delete",
					chapterTitle: "04 满树删到空树",
					badge: `RR 左单旋 @${uk}${tr !== undefined ? ` · ${tr}过继` : ""}`,
					pauseSec: 0.9,
					actionSec: 2.0,
					holdSec: 0.65,
					tone: "mint",
					isRotation: true,
					rotSpec: { dir: "ccw", oldRoot: uk, newRoot: nk, ...(tr !== undefined ? { transferId: tr } : {}) },
					headline: `删除后 RR 左单旋 @${uk}：右孩 ${nk} 逆时针上顶，${uk} 左下沉${tr !== undefined ? `，${tr} 过继给 ${uk} 右` : ""}！`,
					reason: `BF(${uk})=-2 且右孩 ${nk} 的 BF≤0（同号/为0单旋），因此逆时针左旋使局部重归平衡。`,
					formula: `RR 左旋 @${uk} ⇒ ${nk} 登位，${tr !== undefined ? `${tr} 改挂 ${uk} 右侧` : "局部复原"}！`,
					before: rBefore,
					after: rAfter,
					rotType: "RR",
					sideTitle: "RR 单旋 + 子树过继",
					sideLines: [
						`• ${nk} 上提取代 ${uk}，原 ${uk} 下沉为 ${nk} 左孩`,
						tr !== undefined ? `• 因 ${uk} < ${tr} < ${nk}，${tr} 顺势过继到 ${uk} 右侧空位` : "• 沿指针回溯检查祖先 BF",
					],
				});
			} else if (b > 1 && avlBf(curUnbal.l) < 0) {
				const lk = curUnbal.l!.k;
				const mk = curUnbal.l!.r!.k;
				const tr1 = curUnbal.l!.r!.l?.k;
				const b1 = snapshotTree(
					root,
					{
						[uk]: { state: "unbalanced", tag: `BF=+2(LR)` },
						[lk]: { tag: "第1步左旋" },
						[mk]: { state: "pivot", tag: "左孙将两旋登顶" },
					},
					uk,
					`LR 阶段① 对 ${lk} 左旋：${mk} ↑ 捋直折线`,
				);
				root = applyAtKey(root, uk, (node) => {
					node.l = avlRotL(node.l!);
					return node;
				});
				const mNode = findNodeByKey(root, mk);
				const tr2 = mNode?.r?.k !== uk ? mNode?.r?.k : undefined;
				const a1 = snapshotTree(
					root,
					{
						[uk]: { state: "unbalanced", tag: "待第2步右旋" },
						[mk]: { state: "pivot", tag: "已捋直待登顶" },
					},
					uk,
					`第 1 步完成：${uk}→${mk}→${lk} 成 LL 直线！`,
				);
				steps.push({
					id: `del-${stepNum}-lr1-${uk}`,
					phase: "delete",
					chapterTitle: "04 满树删到空树",
					badge: `删除 LR 第1步 · @${lk} 左旋`,
					pauseSec: 0.85,
					actionSec: 1.85,
					holdSec: 0.55,
					tone: "iris",
					isRotation: true,
					rotSpec: { dir: "ccw", oldRoot: lk, newRoot: mk, ...(tr1 !== undefined ? { transferId: tr1 } : {}) },
					headline: `删除后 LR 第 1 步：${uk}(+2) 与 ${lk}(-1) 异号 → 先对 ${lk} 左旋让 ${mk} 上提捋直！`,
					reason: `把 L→R 折线先捋直为 L→L 直线，紧接着第 2 步对 ${uk} 右单旋即可彻底调平。`,
					formula: `LR 第1步左旋 @${lk} ⇒ ${uk}→${mk}→${lk} 捋直`,
					before: b1,
					after: a1,
					rotType: "LR",
					sideTitle: "异号双旋先捋直",
					sideLines: ["• 第 1 步：左孩逆时针左旋上提中值", "• 第 2 步：对失衡祖先顺时针右旋登顶"],
				});
				root = applyAtKey(root, uk, avlRotR);
				const a2 = snapshotTree(
					root,
					{ [mk]: { state: "pivot", tag: `${mk}登顶平衡` } },
					undefined,
					`LR 双旋全部完成：${mk} 登顶！`,
				);
				steps.push({
					id: `del-${stepNum}-lr2-${uk}`,
					phase: "delete",
					chapterTitle: "04 满树删到空树",
					badge: `删除 LR 第2步 · @${uk} 右旋`,
					pauseSec: 0.8,
					actionSec: 1.85,
					holdSec: 0.65,
					tone: "mint",
					isRotation: true,
					rotSpec: { dir: "cw", oldRoot: uk, newRoot: mk, ...(tr2 !== undefined ? { transferId: tr2 } : {}) },
					headline: `删除后 LR 第 2 步：对 ${uk} 右单旋 → ${mk} 登顶，${lk} 与 ${uk} 分居左右，全部恢复平衡！`,
					reason: `${mk} 顺时针升位，原失衡根 ${uk} 右下沉，局部子树的 BF 全部归零恢复平衡！`,
					formula: `LR 第2步右旋 @${uk} 完成 ⇒ ${mk} 登顶！`,
					before: a1,
					after: a2,
					rotType: "LR",
					sideTitle: "LR 双旋已完成",
					sideLines: [`• 中值 ${mk} 升位，左右分布完美对称`],
				});
			} else if (b < -1 && avlBf(curUnbal.r) > 0) {
				const rk = curUnbal.r!.k;
				const mk = curUnbal.r!.l!.k;
				const tr1 = curUnbal.r!.l!.r?.k;
				const b1 = snapshotTree(
					root,
					{
						[uk]: { state: "unbalanced", tag: "BF=-2(RL)" },
						[rk]: { tag: "第1步右旋" },
						[mk]: { state: "pivot", tag: "右孙将两旋登顶" },
					},
					uk,
					`RL 阶段① 对 ${rk} 右旋：${mk} ↑ 捋直折线`,
				);
				root = applyAtKey(root, uk, (node) => {
					node.r = avlRotR(node.r!);
					return node;
				});
				const mNode = findNodeByKey(root, mk);
				const tr2 = mNode?.l?.k !== uk ? mNode?.l?.k : undefined;
				const a1 = snapshotTree(
					root,
					{
						[uk]: { state: "unbalanced", tag: "待第2步左旋" },
						[mk]: { state: "pivot", tag: "已捋直待登顶" },
					},
					uk,
					`第 1 步完成：${uk}→${mk}→${rk} 成 RR 直线！`,
				);
				steps.push({
					id: `del-${stepNum}-rl1-${uk}`,
					phase: "delete",
					chapterTitle: "04 满树删到空树",
					badge: `删除 RL 第1步 · @${rk} 右旋`,
					pauseSec: 0.85,
					actionSec: 1.85,
					holdSec: 0.55,
					tone: "amber",
					isRotation: true,
					rotSpec: { dir: "cw", oldRoot: rk, newRoot: mk, ...(tr1 !== undefined ? { transferId: tr1 } : {}) },
					headline: `删除后 RL 第 1 步：${uk}(-2) 与 ${rk}(+1) 异号 → 先对 ${rk} 右旋让 ${mk} 上提捋直！`,
					reason: `因 ${uk} 与右孩 ${rk} 异号构成 R→L 折线，第 1 步先对 ${rk} 顺时针右旋成 ${uk}→${mk}→${rk} 直线。`,
					formula: `RL 第1步右旋 @${rk} ⇒ 转化为 RR 直线型`,
					before: b1,
					after: a1,
					rotType: "RL",
					sideTitle: "删除 RL 两步双旋",
					sideLines: ["• 第 1 步：右孩顺时针右旋捋直折线", "• 第 2 步：对失衡祖先逆时针左旋登顶"],
				});
				root = applyAtKey(root, uk, avlRotL);
				const a2 = snapshotTree(
					root,
					{ [mk]: { state: "pivot", tag: `${mk}登顶平衡` } },
					undefined,
					`RL 双旋全部完成：${mk} 登顶！`,
				);
				steps.push({
					id: `del-${stepNum}-rl2-${uk}`,
					phase: "delete",
					chapterTitle: "04 满树删到空树",
					badge: `删除 RL 第2步 · @${uk} 左旋`,
					pauseSec: 0.8,
					actionSec: 1.85,
					holdSec: 0.65,
					tone: "mint",
					isRotation: true,
					rotSpec: { dir: "ccw", oldRoot: uk, newRoot: mk, ...(tr2 !== undefined ? { transferId: tr2 } : {}) },
					headline: `删除后 RL 第 2 步：对 ${uk} 左单旋 → ${mk} 登顶，${uk} 与 ${rk} 分居左右，全部恢复平衡！`,
					reason: `${mk} 逆时针升位接管局部子树，原 ${uk} 左下沉，局部重新恢复 AVL 平衡。`,
					formula: `RL 第2步左旋 @${uk} 完成 ⇒ ${mk} 登顶！`,
					before: a1,
					after: a2,
					rotType: "RL",
					sideTitle: "RL 双旋已完成",
					sideLines: [`• 中值 ${mk} 升位，左 ${uk} 右 ${rk} 恢复平衡`],
				});
			}
			curUnbal = findDeepestUnbalanced(root);
		}
	});

	return steps;
}

const ALL_STEPS: AvlStepSpec[] = [...RAW_STEPS, ...buildFullDeletionSteps()];

interface BuiltStep extends AvlStepSpec {
	startFrame: number;
	actionStartFrame: number;
	actionEndFrame: number;
	endFrame: number;
}

export function buildTimeline(fps: number): {
	steps: BuiltStep[];
	totalFrames: number;
	chapters: Array<{ label: string; frame: number }>;
} {
	const steps: BuiltStep[] = [];
	const chapters: Array<{ label: string; frame: number }> = [];
	let cursor = 0;
	let lastPhase = "";

	for (const raw of ALL_STEPS) {
		if (raw.phase !== lastPhase) {
			chapters.push({ label: raw.chapterTitle, frame: cursor });
			lastPhase = raw.phase;
		}
		const pauseFrames = Math.round(raw.pauseSec * fps);
		const actionFrames = Math.round(raw.actionSec * fps);
		const holdFrames = Math.round(raw.holdSec * fps);
		const startFrame = cursor;
		const actionStartFrame = startFrame + pauseFrames;
		const actionEndFrame = actionStartFrame + actionFrames;
		const endFrame = actionEndFrame + holdFrames;
		steps.push({ ...raw, startFrame, actionStartFrame, actionEndFrame, endFrame });
		cursor = endFrame;
	}
	return { steps, totalFrames: cursor, chapters };
}

function getTone(tone: ToneKind) {
	switch (tone) {
		case "cyan":
			return { fg: IRIS.cyan, bg: IRIS.cyanSoft };
		case "mint":
			return { fg: IRIS.mint, bg: IRIS.mintSoft };
		case "rose":
			return { fg: IRIS.rose, bg: IRIS.roseSoft };
		case "amber":
			return { fg: IRIS.amber, bg: IRIS.amberSoft };
		default:
			return { fg: IRIS.iris, bg: IRIS.irisGlow };
	}
}

function edgeKey(u: number, v: number) {
	return `${u}->${v}`;
}

export default function AvlTreeOpsLesson({
	lessonTitle = "平衡二叉树 (AVL) 全解（定义 · 旋转 · 删叶与删根）",
}: AvlTreeOpsLessonProps) {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	const { steps, totalFrames } = React.useMemo(() => buildTimeline(fps), [fps]);

	let stepIdx = steps.length - 1;
	for (let k = 0; k < steps.length; k++) {
		if (frame < steps[k].endFrame) {
			stepIdx = k;
			break;
		}
	}

	const step = steps[stepIdx];
	const isInPause = frame < step.actionStartFrame;
	const rawAction = interpolate(frame, [step.actionStartFrame, step.actionEndFrame], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const smoothT = interpolate(rawAction, [0, 1], [0, 1], {
		easing: Easing.bezier(0.22, 1, 0.36, 1),
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const stepSpring = spring({
		frame: Math.max(0, frame - step.startFrame),
		fps,
		config: { damping: 18, stiffness: 150, mass: 0.7 },
	});

	const tone = getTone(step.tone);

	const hasRoute = Boolean(step.insertRoute);
	const routeArrived = hasRoute && !isInPause && rawAction >= 0.78;

	// Compute live descending key coordinates when step.insertRoute is present
	let sinkNode: { x: number; y: number; cmpText: string; activeNodeId?: number; opacity: number } | undefined;
	if (step.insertRoute) {
		const wps = step.insertRoute.waypoints;
		if (isInPause) {
			sinkNode = {
				x: wps[0].x,
				y: wps[0].y,
				cmpText: `待插入 ${step.insertRoute.key}`,
				activeNodeId: wps[0].activeNodeId,
				opacity: 0.96,
			};
		} else if (!routeArrived) {
			const segs = Math.max(1, wps.length - 1);
			const totalT = interpolate(rawAction, [0, 0.78], [0, segs], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
			});
			const segIdx = Math.min(segs - 1, Math.floor(totalT));
			const localT = interpolate(totalT - segIdx, [0, 1], [0, 1], {
				easing: Easing.bezier(0.22, 1, 0.36, 1),
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
			});
			const a = wps[segIdx];
			const b = wps[segIdx + 1];
			sinkNode = {
				x: interpolate(localT, [0, 1], [a.x, b.x]),
				y: interpolate(localT, [0, 1], [a.y, b.y]),
				cmpText: localT < 0.72 ? a.cmpText : b.cmpText,
				activeNodeId: localT < 0.72 ? a.activeNodeId : b.activeNodeId,
				opacity: 1,
			};
		}
	}

	// Smoothly rotate along a circular clockwise / counter-clockwise arc with S-curve easing
	const moveT = isInPause
		? 0
		: hasRoute
			? routeArrived
				? 1
				: 0
			: step.isRotation
				? interpolate(rawAction, [0.06, 0.94], [0, 1], {
						easing: Easing.inOut(Easing.cubic),
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					})
				: smoothT;

	const fromMap = new Map(step.before.nodes.map((n) => [n.id, n]));
	const toMap = new Map(step.after.nodes.map((n) => [n.id, n]));
	const rotArcSin = step.isRotation ? Math.sin(Math.PI * moveT) : 0;
	const rotDirSign = step.rotSpec?.dir === "cw" ? 1 : -1;

	const liveNodes: Array<AvlNode & { opacity: number }> = [];
	for (const tn of step.after.nodes) {
		const fn = fromMap.get(tn.id);
		if (!fn) {
			if (hasRoute) {
				if (routeArrived) {
					liveNodes.push({
						...tn,
						opacity: interpolate(rawAction, [0.78, 0.94], [0.85, 1], {
							extrapolateLeft: "clamp",
							extrapolateRight: "clamp",
						}),
					});
				}
			} else if (!isInPause && rawAction > 0.08) {
				liveNodes.push({
					...tn,
					opacity: interpolate(rawAction, [0.08, 0.4], [0, 1], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					}),
				});
			}
		} else {
			const settled = hasRoute ? routeArrived : moveT >= 0.78;
			let arcX = 0;
			let arcY = 0;
			if (step.isRotation && step.rotSpec && rotArcSin > 0.001) {
				if (tn.id === step.rotSpec.newRoot) {
					// Rising child sweeps overhead along clockwise / counter-clockwise circular arc
					arcX = -34 * rotDirSign * rotArcSin;
					arcY = -44 * rotArcSin;
				} else if (tn.id === step.rotSpec.oldRoot) {
					// Sinking parent swings outward down-right (CW) or down-left (CCW)
					arcX = 36 * rotDirSign * rotArcSin;
					arcY = 30 * rotArcSin;
				} else if (step.rotSpec.transferId === tn.id) {
					// Re-attached middle subtree clears smoothly below the rotating bar
					arcY = 10 * rotArcSin;
				}
			}
			liveNodes.push({
				id: tn.id,
				bf: settled ? tn.bf : fn.bf,
				x: interpolate(moveT, [0, 1], [fn.x, tn.x]) + arcX,
				y: interpolate(moveT, [0, 1], [fn.y, tn.y]) + arcY,
				state: settled ? tn.state : fn.state,
				tag: settled ? tn.tag : fn.tag,
				opacity: 1,
			});
		}
	}
	for (const fn of step.before.nodes) {
		if (!toMap.has(fn.id)) {
			const op = isInPause
				? 1
				: interpolate(rawAction, [0, 0.38], [1, 0], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					});
			if (op > 0.02) {
				liveNodes.push({ ...fn, opacity: op });
			}
		}
	}

	const nodeMap = new Map(liveNodes.map((n) => [n.id, n]));

	// Strict node-to-node edge rendering (every edge always connects real circle centers, never empty air):
	// - Unchanged edges stay solid at opacity=1.
	// - During rotations (`step.isRotation`), the spine edge (oldRoot <-> newRoot) pivots continuously at opacity=1.
	// - Re-wired / transferred edges smoothly unplug from the old circle center and plug onto the new circle center.
	const beforeKeys = new Set(step.before.edges.map(([u, v]) => edgeKey(u, v)));
	const afterKeys = new Set(step.after.edges.map(([u, v]) => edgeKey(u, v)));

	interface RenderEdge {
		key: string;
		x1: number;
		y1: number;
		x2: number;
		y2: number;
		opacity: number;
		stroke: string;
		strokeWidth: number;
		dashArray?: string;
	}
	const renderEdges: RenderEdge[] = [];

	const pushSimpleEdge = (
		u: number,
		v: number,
		opacity: number,
		stroke: string,
		strokeWidth: number,
		dashArray?: string,
	) => {
		const a = nodeMap.get(u);
		const b = nodeMap.get(v);
		if (!a || !b) return;
		renderEdges.push({
			key: `e-${u}-${v}-${dashArray ? "d" : "s"}`,
			x1: a.x,
			y1: a.y,
			x2: b.x,
			y2: b.y,
			opacity,
			stroke,
			strokeWidth,
			dashArray,
		});
	};

	if (step.isRotation) {
		const handledAfter = new Set<string>();
		const transferId = step.rotSpec?.transferId;

		for (const [u, v] of step.before.edges) {
			const k = edgeKey(u, v);
			const rev = edgeKey(v, u);
			if (afterKeys.has(k)) {
				handledAfter.add(k);
				const isUnbal = (moveT < 0.78 ? step.before.minUnbalancedId : step.after.minUnbalancedId) === u;
				pushSimpleEdge(u, v, 1, isUnbal ? IRIS.rose : "rgba(0,0,0,0.22)", isUnbal ? 2.4 : 1.7);
			} else if (afterKeys.has(rev)) {
				// Reversed spine edge pivots physically as one continuous solid line between oldRoot & newRoot
				handledAfter.add(rev);
				const rotating = !isInPause && moveT > 0.03;
				pushSimpleEdge(
					u,
					v,
					1,
					rotating ? tone.fg : step.before.minUnbalancedId === u ? IRIS.rose : "rgba(0,0,0,0.22)",
					rotating || step.before.minUnbalancedId === u ? 2.6 : 1.7,
				);
			} else {
				// Re-wired / transfer edge unplugs strictly from real node u -> v
				const op = isInPause
					? 1
					: interpolate(moveT, [0.22, 0.54], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
				if (op > 0.02) {
					const isTrans = transferId !== undefined && (u === transferId || v === transferId);
					const dash = !isInPause && moveT > 0.14 ? "6 4" : undefined;
					pushSimpleEdge(
						u,
						v,
						op,
						isTrans ? IRIS.amber : !isInPause ? tone.fg : "rgba(0,0,0,0.22)",
						!isInPause ? 2.2 : 1.7,
						dash,
					);
				}
			}
		}

		if (!isInPause) {
			for (const [u, v] of step.after.edges) {
				const k = edgeKey(u, v);
				if (handledAfter.has(k)) continue;
				// Re-wired / transfer edge attaches strictly onto real node u -> v
				const op = interpolate(moveT, [0.42, 0.74], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
				if (op > 0.02) {
					const isTrans = transferId !== undefined && (u === transferId || v === transferId);
					const dash = moveT < 0.78 ? "6 4" : undefined;
					pushSimpleEdge(u, v, op, isTrans ? IRIS.amber : tone.fg, 2.4, dash);
				}
			}
		}
	} else {
		for (const [u, v] of step.before.edges) {
			const k = edgeKey(u, v);
			if (afterKeys.has(k)) {
				const isUnbal = (moveT < 0.78 ? step.before.minUnbalancedId : step.after.minUnbalancedId) === u;
				pushSimpleEdge(u, v, 1, isUnbal ? IRIS.rose : "rgba(0,0,0,0.22)", isUnbal ? 2.4 : 1.7);
			} else {
				const op = isInPause ? 1 : rawAction < 0.45 ? 1 : 0;
				if (op > 0.02) {
					const isUnbal = step.before.minUnbalancedId === u;
					pushSimpleEdge(u, v, op, isUnbal ? IRIS.rose : "rgba(0,0,0,0.22)", isUnbal ? 2.4 : 1.7);
				}
			}
		}
		if (!isInPause) {
			for (const [u, v] of step.after.edges) {
				const k = edgeKey(u, v);
				if (!beforeKeys.has(k)) {
					const op = hasRoute
						? rawAction >= 0.78
							? interpolate(rawAction, [0.78, 0.96], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
							: 0
						: interpolate(rawAction, [0.35, 0.65], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
					if (op > 0.02) {
						pushSimpleEdge(u, v, op, tone.fg, 2.4);
					}
				}
			}
		}
	}

	// Curved circular directional arrow cue for active rotations
	const rotCue = (() => {
		if (!step.isRotation || !step.rotSpec || isInPause) return null;
		const oldR = nodeMap.get(step.rotSpec.oldRoot);
		const newR = nodeMap.get(step.rotSpec.newRoot);
		if (!oldR || !newR) return null;
		const cueOp = Math.sin(Math.PI * rawAction) * 0.85;
		if (cueOp <= 0.05) return null;
		const cx = (oldR.x + newR.x) / 2;
		const cy = (oldR.y + newR.y) / 2;
		const isCW = step.rotSpec.dir === "cw";
		const r = 34;
		// CW right rotation: upper arc sweeping left-to-right (sweep=1); CCW left rotation: right-to-left (sweep=0)
		const d = isCW
			? `M ${cx - r} ${cy - 8} A ${r} ${r} 0 0 1 ${cx + r} ${cy - 8}`
			: `M ${cx + r} ${cy - 8} A ${r} ${r} 0 0 0 ${cx - r} ${cy - 8}`;
		return {
			d,
			cx,
			cy,
			label: isCW ? "↻ 顺时针右旋" : "↺ 逆时针左旋",
			opacity: cueOp,
		};
	})();

	const rotBanner = moveT < 0.7 ? step.before.rotNote : step.after.rotNote;
	const headerOpacity = interpolate(frame, [0, 0.35 * fps], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	return (
		<AbsoluteFill
			style={{
				backgroundColor: IRIS.bg,
				color: IRIS.text,
				userSelect: "none",
				WebkitUserSelect: "none",
				fontFamily: "'Roboto', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
				padding: "20px 44px 16px",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
			}}
		>
			{/* Header */}
			<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", opacity: headerOpacity }}>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div style={{ width: 4, height: 30, borderRadius: 99, backgroundColor: IRIS.irisBright }} />
					<div>
						<div style={{ fontSize: 22, fontWeight: 900, letterSpacing: -0.3, color: IRIS.text }}>
							{lessonTitle}
						</div>
						<div style={{ fontSize: 12.5, color: IRIS.textDim, marginTop: 1 }}>
							408 数据结构 · 第七章 查找 · 定义/BF → 逐次插入 LL/RR/RL/LR → 从 15 节点 4 层满树删至空树 ∅
						</div>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<span
						style={{
							padding: "3px 10px",
							borderRadius: 999,
							backgroundColor: IRIS.irisGlow,
							border: `1px solid ${IRIS.borderStrong}`,
							fontSize: 12,
							fontWeight: 800,
							color: IRIS.iris,
						}}
					>
						{step.chapterTitle}
					</span>
					<span style={{ fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", fontSize: 12, color: IRIS.textDim }}>
						{Math.min(frame, totalFrames)}/{totalFrames}f
					</span>
				</div>
			</div>

			{/* Explanation Banner */}
			<div
				style={{
					borderRadius: 12,
					border: `1px solid ${IRIS.border}`,
					borderLeft: `4px solid ${tone.fg}`,
					backgroundColor: IRIS.bgCard,
					padding: "10px 16px",
					display: "flex",
					flexDirection: "column",
					gap: 4,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
					<div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
						<span
							style={{
								padding: "2px 9px",
								borderRadius: 999,
								backgroundColor: tone.bg,
								color: tone.fg,
								fontSize: 11.5,
								fontWeight: 800,
								whiteSpace: "nowrap",
							}}
						>
							{step.badge}
						</span>
						<span
							style={{
								fontSize: 15.5,
								fontWeight: 800,
								color: IRIS.text,
								whiteSpace: "nowrap",
								overflow: "hidden",
								textOverflow: "ellipsis",
							}}
						>
							{step.headline}
						</span>
					</div>
					<span style={{ fontSize: 11.5, fontWeight: 700, color: isInPause ? IRIS.iris : tone.fg, whiteSpace: "nowrap" }}>
						{isInPause ? "先查 BF 因子 · 思考中" : step.isRotation ? "● 慢速平滑旋转中" : "● 插入/替换更新 BF"}
					</span>
				</div>
				<div style={{ fontSize: 12.5, color: IRIS.textMuted, lineHeight: 1.4 }}>{step.reason}</div>
				<div style={{ fontSize: 12, fontWeight: 700, color: tone.fg, fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace" }}>
					{step.formula}
				</div>
			</div>

			{/* Main Content */}
			<div style={{ height: 466, display: "grid", gridTemplateColumns: "810px 362px", gap: 20 }}>
				{/* Left: Interactive AVL Tree Canvas */}
				<div
					style={{
						height: 466,
						boxSizing: "border-box",
						borderRadius: 14,
						border: `1px solid ${IRIS.border}`,
						backgroundColor: IRIS.bgCard,
						padding: "12px 14px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
						<span style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.text }}>
							AVL 动态旋转画布（节点右上角小圆标示实时 BF = 左高 - 右高）
						</span>
						{rotBanner && (
							<span
								style={{
									padding: "2px 10px",
									borderRadius: 999,
									backgroundColor: tone.bg,
									color: tone.fg,
									fontSize: 11,
									fontWeight: 800,
								}}
							>
								{rotBanner}
							</span>
						)}
					</div>

					<div
						style={{
							position: "relative",
							width: 782,
							height: 400,
							borderRadius: 12,
							backgroundColor: "#FFFFFF",
							border: `1px solid ${IRIS.border}`,
							overflow: "hidden",
						}}
					>
						<svg
							width={782}
							height={400}
							viewBox="0 0 782 400"
							style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1 }}
						>
							<defs>
								<marker id="rot-arrow-cue" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
									<path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill={tone.fg} />
								</marker>
							</defs>
							{renderEdges.map((edge) => (
								<line
									key={edge.key}
									x1={edge.x1}
									y1={edge.y1}
									x2={edge.x2}
									y2={edge.y2}
									stroke={edge.stroke}
									strokeWidth={edge.strokeWidth}
									strokeDasharray={edge.dashArray}
									strokeLinecap="round"
									opacity={edge.opacity}
								/>
							))}
							{rotCue && (
								<g opacity={rotCue.opacity}>
									<path
										d={rotCue.d}
										fill="none"
										stroke={tone.fg}
										strokeWidth={2.2}
										strokeDasharray="5 3"
										markerEnd="url(#rot-arrow-cue)"
									/>
								</g>
							)}
						</svg>
						{rotCue && (
							<div
								style={{
									position: "absolute",
									left: rotCue.cx,
									top: Math.max(22, rotCue.cy - 48),
									transform: "translate(-50%, -50%)",
									opacity: rotCue.opacity,
									padding: "1px 8px",
									borderRadius: 999,
									backgroundColor: "rgba(255,255,255,0.92)",
									border: `1px solid ${tone.fg}`,
									fontSize: 10.5,
									fontWeight: 800,
									color: tone.fg,
									whiteSpace: "nowrap",
									pointerEvents: "none",
									zIndex: 12,
								}}
							>
								{rotCue.label}
							</div>
						)}

						{liveNodes.map((node) => {
							const isUnbal = Math.abs(node.bf) >= 2 || node.state === "unbalanced";
							const isPivot = node.state === "pivot";
							const isTransfer = node.state === "transfer";
							const isDel = node.state === "del";
							const isNew = node.state === "new";
							const isSinkCompare = sinkNode?.activeNodeId === node.id;

							let border: string = "rgba(0,0,0,0.22)";
							let bg: string = "#FFFFFF";
							let fg: string = IRIS.text;

							if (isSinkCompare) {
								border = IRIS.cyan;
								bg = IRIS.cyanSoft;
								fg = IRIS.cyan;
							} else if (isUnbal || isDel) {
								border = IRIS.rose;
								bg = IRIS.roseSoft;
								fg = IRIS.rose;
							} else if (isPivot) {
								border = IRIS.iris;
								bg = IRIS.irisGlow;
								fg = IRIS.iris;
							} else if (isTransfer) {
								border = IRIS.amber;
								bg = IRIS.amberSoft;
								fg = IRIS.amber;
							} else if (isNew) {
								border = IRIS.cyan;
								bg = IRIS.cyanSoft;
								fg = IRIS.cyan;
							}

							const bfColor = Math.abs(node.bf) >= 2 ? IRIS.rose : Math.abs(node.bf) === 1 ? IRIS.amber : IRIS.mint;

							const isCompact = step.before.nodes.length > 7 || step.after.nodes.length > 7;
							const nodeDia = isCompact ? 38 : 44;
							const bfOffX = isCompact ? 23 : 28;
							const bfOffY = isCompact ? -16 : -18;
							const tagOffY = isCompact ? 26 : 30;
							return (
								<React.Fragment key={node.id}>
									<div
										style={{
											position: "absolute",
											left: node.x,
											top: node.y,
											transform: `translate(-50%, -50%) scale(${isUnbal || isPivot ? interpolate(stepSpring, [0, 1], [1, 1.05]) : 1})`,
											opacity: node.opacity,
											width: nodeDia,
											height: nodeDia,
											borderRadius: 999,
											border: `2px solid ${border}`,
											backgroundColor: bg,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: isCompact ? 14 : 16,
											fontWeight: 900,
											color: fg,
											boxShadow: isPivot || isUnbal ? "0 3px 10px rgba(0,0,0,0.08)" : "0 1px 4px rgba(0,0,0,0.04)",
											zIndex: 5,
										}}
									>
										{node.id}
									</div>

									<div
										style={{
											position: "absolute",
											left: node.x + bfOffX,
											top: node.y + bfOffY,
											transform: "translate(-50%, -50%)",
											opacity: node.opacity,
											padding: "0px 6px",
											borderRadius: 999,
											backgroundColor: "#FFFFFF",
											border: `1.2px solid ${bfColor}`,
											fontSize: 10,
											fontWeight: 900,
											color: bfColor,
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											zIndex: 7,
										}}
									>
										{node.bf > 0 ? `+${node.bf}` : node.bf}
									</div>

									{node.tag && (
										<div
											style={{
												position: "absolute",
												left: node.x,
												top: node.y + tagOffY,
												transform: "translate(-50%, -50%)",
												opacity: node.opacity,
												padding: "1px 7px",
												borderRadius: 999,
												backgroundColor: "#FFFFFF",
												border: `1px solid ${border}`,
												fontSize: isCompact ? 9.5 : 10,
												fontWeight: 800,
												color: fg,
												whiteSpace: "nowrap",
												zIndex: 8,
											}}
										>
											{node.tag}
										</div>
									)}
								</React.Fragment>
							);
						})}

						{/* Descending newly-inserted key sinking from root to target slot as a bare standalone digit (circle forms on arrival) */}
						{sinkNode && step.insertRoute && (
							<div
								style={{
									position: "absolute",
									left: sinkNode.x,
									top: sinkNode.y,
									transform: "translate(-50%, -50%)",
									opacity: sinkNode.opacity,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									zIndex: 14,
									pointerEvents: "none",
								}}
							>
								<span
									style={{
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 22,
										fontWeight: 900,
										lineHeight: 1,
										color: IRIS.cyan,
										textShadow: "0 2px 6px rgba(255, 255, 255, 0.98), 0 0 10px rgba(255, 255, 255, 0.92)",
									}}
								>
									{step.insertRoute.key}
								</span>
								<div
									style={{
										marginTop: 4,
										padding: "1px 8px",
										borderRadius: 999,
										backgroundColor: "rgba(255, 255, 255, 0.94)",
										border: `1.2px solid ${IRIS.cyan}`,
										fontSize: 10.5,
										fontWeight: 800,
										color: IRIS.cyan,
										whiteSpace: "nowrap",
										boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
									}}
								>
									{sinkNode.cmpText}
								</div>
							</div>
						)}

						{/* Empty tree indicator when all 7 nodes have been deleted */}
						{liveNodes.length === 0 && !sinkNode && (
							<div
								style={{
									position: "absolute",
									left: "50%",
									top: "50%",
									transform: "translate(-50%, -50%)",
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									gap: 8,
									padding: "18px 28px",
									borderRadius: 16,
									border: `2px dashed ${IRIS.mint}`,
									backgroundColor: IRIS.mintSoft,
									zIndex: 6,
								}}
							>
								<span
									style={{
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 34,
										fontWeight: 900,
										color: IRIS.mint,
										lineHeight: 1,
									}}
								>
									∅
								</span>
								<div style={{ fontSize: 14, fontWeight: 900, color: IRIS.text }}>空 AVL 树（节点数 = 0）</div>
								<div style={{ fontSize: 12, color: IRIS.textMuted }}>
									已从 15 节点 4 层满二叉树经 RR / LL / RL / LR 全 4 种旋转删空
								</div>
							</div>
						)}
					</div>
				</div>

				{/* Right Column */}
				<div style={{ height: 466, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
					<div
						style={{
							borderRadius: 14,
							border: `1px solid ${IRIS.border}`,
							backgroundColor: IRIS.bgCard,
							padding: "12px 14px",
							display: "flex",
							flexDirection: "column",
							gap: 7,
						}}
					>
						<div style={{ fontSize: 14, fontWeight: 900, color: IRIS.text }}>AVL 四大失衡旋转速查表</div>

						{[
							{ type: "LL" as const, name: "LL 型（右单旋）", desc: "A=+2, 左孩=+1/0 → 左孩右旋上顶", color: IRIS.cyan },
							{ type: "RR" as const, name: "RR 型（左单旋）", desc: "A=-2, 右孩=-1/0 → 右孩左旋上顶", color: IRIS.mint },
							{ type: "LR" as const, name: "LR 型（先左后右）", desc: "A=+2, 左孩=-1 → 左孙两连旋登顶", color: IRIS.iris },
							{ type: "RL" as const, name: "RL 型（先右后左）", desc: "A=-2, 右孩=+1 → 右孙两连旋登顶", color: IRIS.amber },
						].map((item) => {
							const active = step.rotType === item.type;
							return (
								<div
									key={item.type}
									style={{
										borderRadius: 9,
										border: `1.5px solid ${active ? item.color : IRIS.border}`,
										backgroundColor: active ? "#FFFFFF" : "rgba(255,255,255,0.65)",
										padding: "6px 10px",
									}}
								>
									<div style={{ fontSize: 12, fontWeight: 900, color: active ? item.color : IRIS.text }}>
										{item.name}
									</div>
									<div style={{ fontSize: 11, color: IRIS.textMuted, marginTop: 1 }}>{item.desc}</div>
								</div>
							);
						})}
					</div>

					<div
						style={{
							borderRadius: 14,
							border: `1px solid ${IRIS.border}`,
							borderLeft: `3.5px solid ${tone.fg}`,
							backgroundColor: IRIS.bgCard,
							padding: "11px 14px",
							display: "flex",
							flexDirection: "column",
							gap: 5,
						}}
					>
						<div style={{ fontSize: 12.5, fontWeight: 900, color: tone.fg }}>{step.sideTitle}</div>
						{step.sideLines.map((line, i) => (
							<div key={i} style={{ fontSize: 11.4, color: IRIS.textMuted, lineHeight: 1.42 }}>
								{line}
							</div>
						))}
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
					borderTop: "1px solid rgba(0, 0, 0, 0.06)",
					fontSize: 12,
					color: IRIS.textDim,
				}}
			>
				<span>408 第七章口诀：永远旋最小不平衡子树；双旋拆为先捋直再单旋；N(h)=N(h-1)+N(h-2)+1</span>
				<span style={{ color: IRIS.irisSoft, fontWeight: 600 }}>Aqua Blog · 408 AVL Tree</span>
			</div>
		</AbsoluteFill>
	);
}
