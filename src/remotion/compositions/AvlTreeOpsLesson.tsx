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
		sideTitle: "7 节点满二叉树已建成！",
		sideLines: [
			"• 当前是一棵 7 节点的标准满 AVL 树：[30: 15[10,20], 40[35,50]]",
			"• 第四部分将按 10 → 15 → 20 → 40 → 35 → 30 → 50 逐个删至空树 ∅！",
		],
	},
	// ================= 04 从满树删到空树全过程（10→15→20→40→35→30→50→∅） =================
	{
		id: "del-1-leaf10",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "第1/7删 · 删叶 10（仍平衡）",
		pauseSec: 1.2,
		actionSec: 1.4,
		holdSec: 0.9,
		tone: "iris",
		headline: "从 7 节点满树开始删【1/7 删叶 10】：10 无孩子直接摘除，BF(15) 变为 -1 仍平衡！",
		reason: "按 BST 删叶子直接断开；向上检查祖先 BF：15 从 0 变为 -1，30 从 0 变为 2-2=0，全部满足 |BF|≤1，无需旋转。",
		formula: "删 10 后：[30(0): 15(-1)[.,20], 40(0)[35,50]]（余 6 节点，仍平衡）",
		before: {
			nodes: [
				{ id: 30, bf: 0, x: 390, y: 66 },
				{ id: 15, bf: 0, x: 225, y: 162 },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 10, bf: 0, x: 145, y: 262, state: "del", tag: "①待删叶10" },
				{ id: 20, bf: 0, x: 305, y: 262 },
				{ id: 35, bf: 0, x: 480, y: 262 },
				{ id: 50, bf: 0, x: 635, y: 262 },
			],
			edges: [[30, 15], [30, 40], [15, 10], [15, 20], [40, 35], [40, 50]],
		},
		after: {
			nodes: [
				{ id: 30, bf: 0, x: 390, y: 66, tag: "BF=0" },
				{ id: 15, bf: -1, x: 225, y: 162, tag: "BF=-1 仍平衡" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 20, bf: 0, x: 305, y: 262 },
				{ id: 35, bf: 0, x: 480, y: 262 },
				{ id: 50, bf: 0, x: 635, y: 262 },
			],
			edges: [[30, 15], [30, 40], [15, 20], [40, 35], [40, 50]],
		},
		rotType: "DEL",
		sideTitle: "删除节点三大分类",
		sideLines: [
			"• ① 删叶子：直接摘除并回溯更新 BF",
			"• ② 删单孩子结点：唯一孩子直接上顶替代",
			"• ③ 删双孩子结点：右最小后继（或左最大前驱）替身",
		],
	},
	{
		id: "del-2-single15",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "第2/7删 · 删单孩 15（20顶上）",
		pauseSec: 1.1,
		actionSec: 1.4,
		holdSec: 0.9,
		tone: "cyan",
		headline: "【2/7 删单孩分支 15】：15 仅剩右孩 20，直接让独子 20 上顶取代 15！",
		reason: "单子女结点删去后让唯一子树整棵上提一层：总根 30 左高由 2 降为 1，BF(30)=1-2=-1，仍满足平衡！",
		formula: "删 15 后：[30(-1): 20(0), 40(0)[35,50]]（余 5 节点，仍平衡）",
		before: {
			nodes: [
				{ id: 30, bf: 0, x: 390, y: 66 },
				{ id: 15, bf: -1, x: 225, y: 162, state: "del", tag: "②待删单孩15" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 20, bf: 0, x: 305, y: 262, state: "pivot", tag: "独子20将顶上" },
				{ id: 35, bf: 0, x: 480, y: 262 },
				{ id: 50, bf: 0, x: 635, y: 262 },
			],
			edges: [[30, 15], [30, 40], [15, 20], [40, 35], [40, 50]],
		},
		after: {
			nodes: [
				{ id: 30, bf: -1, x: 390, y: 66, tag: "BF=-1 仍平衡" },
				{ id: 20, bf: 0, x: 225, y: 162, state: "pivot", tag: "20已顶位" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 35, bf: 0, x: 480, y: 262 },
				{ id: 50, bf: 0, x: 635, y: 262 },
			],
			edges: [[30, 20], [30, 40], [40, 35], [40, 50]],
		},
		rotType: "DEL",
		sideTitle: "单孩子替代规律",
		sideLines: [
			"• 唯一子孩子一定严格大于（或小于）祖先，顺序零冲突",
			"• 左子树只剩 20 一个节点，接下来删 20 就会让根 30 失衡！",
		],
	},
	{
		id: "del-3-leaf20",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "第3/7删 · 删叶 20 致根失衡",
		pauseSec: 1.2,
		actionSec: 1.4,
		holdSec: 0.9,
		tone: "rose",
		headline: "【3/7 删叶 20】：根 30 失去左孩变为 BF=-2，高侧右孩 40 的 BF=0 → 触发 RR 左旋！",
		reason: "删除法则：根 30 为 BF=-2（右侧高），右孩 40 为 BF=0（同号或为 0 用单旋），因此对根 30 做 RR 左单旋并把 35 过继！",
		formula: "删 20 ⇒ BF(30) = 0 - 2 = -2，BF(40) = 0 ⇒ 触发 RR 左单旋 @30",
		before: {
			nodes: [
				{ id: 30, bf: -1, x: 390, y: 66 },
				{ id: 20, bf: 0, x: 225, y: 162, state: "del", tag: "③待删叶20" },
				{ id: 40, bf: 0, x: 555, y: 162 },
				{ id: 35, bf: 0, x: 480, y: 262 },
				{ id: 50, bf: 0, x: 635, y: 262 },
			],
			edges: [[30, 20], [30, 40], [40, 35], [40, 50]],
		},
		after: {
			nodes: [
				{ id: 30, bf: -2, x: 390, y: 66, state: "unbalanced", tag: "根BF=-2(RR)" },
				{ id: 40, bf: 0, x: 555, y: 162, state: "pivot", tag: "BF=0(单旋)" },
				{ id: 35, bf: 0, x: 480, y: 262, state: "transfer", tag: "将过继30右" },
				{ id: 50, bf: 0, x: 635, y: 262 },
			],
			edges: [[30, 40], [40, 35], [40, 50]],
			minUnbalancedId: 30,
		},
		rotType: "RR",
		sideTitle: "BF(hChild)=0 为何用单旋？",
		sideLines: [
			"• 因为 40 左右同高，单旋后 35 过继给 30，BF(40)=2-1=+1",
			"• 单旋一次直接降高恢复，无需双旋！",
		],
	},
	{
		id: "del-3-rr30",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "RR 左单旋 @30 · 35 过继给 30",
		pauseSec: 1.2,
		actionSec: 2.3,
		holdSec: 1.0,
		tone: "mint",
		isRotation: true,
		rotSpec: { dir: "ccw", oldRoot: 30, newRoot: 40, transferId: 35 },
		headline: "RR 左单旋 @30：40 逆时针登顶成总根，30 左下沉，35 顺势过继给 30 当右孩！",
		reason: "因为 30 < 35 < 40，40 升根后原左孩 35 自然改挂 30 右侧，全树重归 [40(+1): 30(-1)[.,35], 50(0)]！",
		formula: "RR 左旋 @30 完成 ⇒ [40(+1): 30(-1)[.,35], 50(0)]（余 4 节点，平衡）",
		before: {
			nodes: [
				{ id: 30, bf: -2, x: 390, y: 66, state: "unbalanced", tag: "将左下沉" },
				{ id: 40, bf: 0, x: 555, y: 162, state: "pivot", tag: "左旋登总根" },
				{ id: 35, bf: 0, x: 480, y: 262, state: "transfer", tag: "将过继30右" },
				{ id: 50, bf: 0, x: 635, y: 262 },
			],
			edges: [[30, 40], [40, 35], [40, 50]],
			minUnbalancedId: 30,
			rotNote: "RR 左旋 @30：40 ↑ 登根，35 → 过继 30 右",
		},
		after: {
			nodes: [
				{ id: 40, bf: 1, x: 390, y: 66, state: "pivot", tag: "新总根 BF=+1" },
				{ id: 30, bf: -1, x: 225, y: 162 },
				{ id: 50, bf: 0, x: 555, y: 162 },
				{ id: 35, bf: 0, x: 305, y: 262, state: "transfer", tag: "35过继30右" },
			],
			edges: [[40, 30], [40, 50], [30, 35]],
			rotNote: "局部复原，下面演示直接删除新总根 40！",
		},
		rotType: "RR",
		sideTitle: "过继再强化",
		sideLines: [
			"• 35 原在 40 左、旋转前 >30",
			"• 旋转后 40 左空出被 30 占去，35 正好接 30 右侧！",
		],
	},
	{
		id: "del-4-root40",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "第4/7删 · 删总根 40（触发 LR 双旋！）",
		pauseSec: 1.3,
		actionSec: 1.6,
		holdSec: 0.9,
		tone: "rose",
		headline: "【4/7 删双子女总根 40】：右最小后继 50 替根 → 新根 50 变 BF=+2 且左孩 30 为 BF=-1（异号 LR）！",
		reason: "双孩子总根 40 由右后继 50 顶替并删掉原 50，右侧变空令根 50 失衡为 +2，与左孩 30(-1) 异号 ⇒ 必须分两步做 LR 双旋！",
		formula: "删总根 40 ⇒ 后继 50 替根 ⇒ BF(50)=+2 且 BF(30)=-1 ⇒ LR 双旋 @50",
		before: {
			nodes: [
				{ id: 40, bf: 1, x: 390, y: 66, state: "del", tag: "④待删总根40" },
				{ id: 30, bf: -1, x: 225, y: 162 },
				{ id: 50, bf: 0, x: 555, y: 162, state: "pivot", tag: "后继50将替根" },
				{ id: 35, bf: 0, x: 305, y: 262 },
			],
			edges: [[40, 30], [40, 50], [30, 35]],
		},
		after: {
			nodes: [
				{ id: 50, bf: 2, x: 390, y: 66, state: "unbalanced", tag: "新根BF=+2(LR)" },
				{ id: 30, bf: -1, x: 225, y: 162, tag: "异号BF=-1(支点)" },
				{ id: 35, bf: 0, x: 305, y: 262, state: "pivot", tag: "将两旋登根" },
			],
			edges: [[50, 30], [30, 35]],
			minUnbalancedId: 50,
		},
		rotType: "LR",
		sideTitle: "删根触发双旋经典考题！",
		sideLines: [
			"• 删根找到后继替身，只是完成了 BST 结构替换",
			"• 替身后若发现左(+2)/左孩(-1)异号，必须做 LR 两步双旋！",
		],
	},
	{
		id: "del-4-lr1",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "根 LR 第1步 · 对 30 左旋捋直",
		pauseSec: 1.1,
		actionSec: 2.0,
		holdSec: 0.8,
		tone: "iris",
		isRotation: true,
		rotSpec: { dir: "ccw", oldRoot: 30, newRoot: 35 },
		headline: "LR 第 1 步：对左孩 30 执行左单旋 → 35 升起替 30，折线 50→30→35 捋直成 50→35→30！",
		reason: "先把异号折线逆时针左旋捋直，紧接着第 2 步对根 50 做顺时针右单旋让 35 登总根！",
		formula: "第1步左旋 @30 ⇒ 形成 50→35→30（LL 直线型）",
		before: {
			nodes: [
				{ id: 50, bf: 2, x: 390, y: 66, state: "unbalanced" },
				{ id: 30, bf: -1, x: 225, y: 162, tag: "将左下沉" },
				{ id: 35, bf: 0, x: 305, y: 262, state: "pivot", tag: "左旋上移" },
			],
			edges: [[50, 30], [30, 35]],
			minUnbalancedId: 50,
			rotNote: "阶段① 对 30 左旋：35 ↑ 捋直折线",
		},
		after: {
			nodes: [
				{ id: 50, bf: 2, x: 390, y: 66, state: "unbalanced", tag: "待第2步右旋" },
				{ id: 35, bf: 1, x: 225, y: 162, state: "pivot", tag: "已捋直待登顶" },
				{ id: 30, bf: 0, x: 145, y: 262 },
			],
			edges: [[50, 35], [35, 30]],
			minUnbalancedId: 50,
			rotNote: "已成 50→35→30 直线！",
		},
		rotType: "LR",
		sideTitle: "两步双旋清晰可见",
		sideLines: [
			"• 第 1 步：30—35 逆时针左旋上移",
			"• 第 2 步：对总根 50 顺时针右旋！",
		],
	},
	{
		id: "del-4-lr2",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "根 LR 第2步 · 35 顺时针登顶总根",
		pauseSec: 1.1,
		actionSec: 2.0,
		holdSec: 0.9,
		tone: "mint",
		isRotation: true,
		rotSpec: { dir: "cw", oldRoot: 50, newRoot: 35 },
		headline: "LR 第 2 步：对根 50 执行 LL 右单旋 → 中值 35 登顶总根，30 与 50 居左右（BF 全归 0）！",
		reason: "35 顺时针上提登根，50 顺势右下沉成 35 右孩，三节点完美缩回平衡二层满树 [35(0): 30, 50]！",
		formula: "第2步右旋 @50 完成 ⇒ [35(0): 30(0), 50(0)]（余 3 节点，完美对称）",
		before: {
			nodes: [
				{ id: 50, bf: 2, x: 390, y: 66, state: "unbalanced", tag: "将右下沉" },
				{ id: 35, bf: 1, x: 225, y: 162, state: "pivot", tag: "右旋登总根" },
				{ id: 30, bf: 0, x: 145, y: 262 },
			],
			edges: [[50, 35], [35, 30]],
			minUnbalancedId: 50,
			rotNote: "阶段② 对 50 右旋：35 ↑ 登顶总根",
		},
		after: {
			nodes: [
				{ id: 35, bf: 0, x: 390, y: 66, state: "pivot", tag: "35登顶 BF=0" },
				{ id: 30, bf: 0, x: 225, y: 162 },
				{ id: 50, bf: 0, x: 555, y: 162 },
			],
			edges: [[35, 30], [35, 50]],
			rotNote: "LR 双旋完毕！继续删最后 3 个节点直至空树",
		},
		rotType: "LR",
		sideTitle: "收尾：最后 3 节点删空路径",
		sideLines: [
			"• 第 5/7 删：再删总根 35（后继 50 替根）",
			"• 第 6/7 删：删叶子 30 → 仅剩根 50",
			"• 第 7/7 删：删单根 50 → 空树 ∅！",
		],
	},
	{
		id: "del-5-root35",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "第5/7删 · 删总根 35（后继 50 替根）",
		pauseSec: 1.0,
		actionSec: 1.4,
		holdSec: 0.8,
		tone: "cyan",
		headline: "【5/7 删总根 35】：右孩后继 50 顶替总根 35，左孩 30 保持不变，BF(50)=+1 仍平衡！",
		reason: "由于仅剩左右两叶 30、50，删去双子女根 35 后，50 直接提根替代，满足 |BF(50)|=1 ≤ 1，无需旋转。",
		formula: "删 35 ⇒ [50(+1): 30(0), .]（余 2 节点，仍平衡）",
		before: {
			nodes: [
				{ id: 35, bf: 0, x: 390, y: 66, state: "del", tag: "⑤待删总根35" },
				{ id: 30, bf: 0, x: 225, y: 162 },
				{ id: 50, bf: 0, x: 555, y: 162, state: "pivot", tag: "后继50将替根" },
			],
			edges: [[35, 30], [35, 50]],
		},
		after: {
			nodes: [
				{ id: 50, bf: 1, x: 390, y: 66, tag: "50替根 BF=+1" },
				{ id: 30, bf: 0, x: 225, y: 162 },
			],
			edges: [[50, 30]],
		},
		rotType: "DEL",
		sideTitle: "只剩最后 2 节点",
		sideLines: [
			"• 50 只有左子 30，再删 30 即退化为单节点树",
		],
	},
	{
		id: "del-6-leaf30",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "第6/7删 · 删叶 30（仅剩单根 50）",
		pauseSec: 0.9,
		actionSec: 1.2,
		holdSec: 0.7,
		tone: "iris",
		headline: "【6/7 删叶 30】：摘除最后一片左叶 30，全树仅剩单独根节点 50(BF=0)！",
		reason: "叶结点 30 直接删去，50 变为唯一结点，高度 h=1、BF(50)=0。",
		formula: "删 30 ⇒ [50(0)]（余 1 节点：N(1) = 1）",
		before: {
			nodes: [
				{ id: 50, bf: 1, x: 390, y: 66 },
				{ id: 30, bf: 0, x: 225, y: 162, state: "del", tag: "⑥待删叶30" },
			],
			edges: [[50, 30]],
		},
		after: {
			nodes: [{ id: 50, bf: 0, x: 390, y: 150, state: "pivot", tag: "仅剩单根 50" }],
			edges: [],
		},
		rotType: "DEL",
		sideTitle: "还差最后一步清零！",
		sideLines: [
			"• 删掉仅剩的根节点 50 后，树高 h 降为 0，变回空树 ∅！",
		],
	},
	{
		id: "del-7-empty",
		phase: "delete",
		chapterTitle: "04 从满树删到空树",
		badge: "第7/7删 · 删单根 50 → 空树 ∅ & N(h)公式",
		pauseSec: 1.0,
		actionSec: 1.4,
		holdSec: 1.6,
		tone: "mint",
		headline: "【7/7 删最后单根 50】：无子结点直接置空 → 7 节点满 AVL 树全部删空为 ∅！",
		reason: "单根 50 左右均空直接置 null 返回，从 7 节点满树一路经删叶、删单孩、删根+RR/LR 旋转，圆满删至空树 ∅！",
		formula: "删 50 ⇒ ∅ 空树（高度 h=0, N(0)=0）；全篇插入/旋转/删空逻辑闭环完毕！",
		before: {
			nodes: [{ id: 50, bf: 0, x: 390, y: 150, state: "del", tag: "⑦待删最后根50" }],
			edges: [],
		},
		after: {
			nodes: [],
			edges: [],
			rotNote: "∅ 空树：已从 7 节点满树全部删空！",
		},
		rotType: "DEL",
		sideTitle: "AVL 高频计算公式：最少节点递推",
		sideLines: [
			"• N(0)=0, N(1)=1, N(2)=2, N(3)=4, N(4)=7, N(5)=12, N(6)=20",
			"• 通项：N(h) = N(h-1) + N(h-2) + 1（高度为 h 的最小平衡树）",
			"• 例题：含 20 个结点的 AVL 最大高度 = 6（因 N(6)=20 恰好成立，N(7)=33）",
		],
	},
];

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

	for (const raw of RAW_STEPS) {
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
							408 数据结构 · 第七章 查找 · 定义/BF → 逐次插入 LL/RR/RL/LR → 从 7 节点满树删至空树 ∅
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

							return (
								<React.Fragment key={node.id}>
									<div
										style={{
											position: "absolute",
											left: node.x,
											top: node.y,
											transform: `translate(-50%, -50%) scale(${isUnbal || isPivot ? interpolate(stepSpring, [0, 1], [1, 1.05]) : 1})`,
											opacity: node.opacity,
											width: 44,
											height: 44,
											borderRadius: 999,
											border: `2px solid ${border}`,
											backgroundColor: bg,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 16,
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
											left: node.x + 28,
											top: node.y - 18,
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
												top: node.y + 30,
												transform: "translate(-50%, -50%)",
												opacity: node.opacity,
												padding: "1px 7px",
												borderRadius: 999,
												backgroundColor: "#FFFFFF",
												border: `1px solid ${border}`,
												fontSize: 10,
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
									已从 7 节点满二叉树经删叶、删单孩、删根+RR/LR 全部删空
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
