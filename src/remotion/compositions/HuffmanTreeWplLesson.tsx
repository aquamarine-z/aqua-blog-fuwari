import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface HuffmanTreeWplLessonProps extends Record<string, unknown> {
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
type PhaseKind = "intro" | "build" | "wpl" | "code";

interface HNodeMeta {
	id: string;
	weight: number;
	label?: string;
	isLeaf: boolean;
	depth?: number;
	code?: string;
}

interface HEdge {
	from: string;
	to: string;
	bit: "0" | "1";
}

type PosMap = Record<string, { x: number; y: number }>;

const NODE_META: Record<string, HNodeMeta> = {
	N4: { id: "N4", weight: 34, isLeaf: false },
	N2: { id: "N2", weight: 15, isLeaf: false },
	N3: { id: "N3", weight: 19, isLeaf: false },
	C: { id: "C", weight: 7, label: "C", isLeaf: true, depth: 2, code: "00" },
	N1: { id: "N1", weight: 8, isLeaf: false },
	D: { id: "D", weight: 8, label: "D", isLeaf: true, depth: 2, code: "10" },
	E: { id: "E", weight: 11, label: "E", isLeaf: true, depth: 2, code: "11" },
	A: { id: "A", weight: 3, label: "A", isLeaf: true, depth: 3, code: "010" },
	B: { id: "B", weight: 5, label: "B", isLeaf: true, depth: 3, code: "011" },
};

const ALL_EDGES: HEdge[] = [
	{ from: "N1", to: "A", bit: "0" },
	{ from: "N1", to: "B", bit: "1" },
	{ from: "N2", to: "C", bit: "0" },
	{ from: "N2", to: "N1", bit: "1" },
	{ from: "N3", to: "D", bit: "0" },
	{ from: "N3", to: "E", bit: "1" },
	{ from: "N4", to: "N2", bit: "0" },
	{ from: "N4", to: "N3", bit: "1" },
];

// Progressive step-by-step layouts (never pre-place final depths at start!)
const POS_FLAT_5: PosMap = {
	A: { x: 135, y: 196 },
	B: { x: 265, y: 196 },
	C: { x: 395, y: 196 },
	D: { x: 525, y: 196 },
	E: { x: 655, y: 196 },
};

const POS_AFTER_M1: PosMap = {
	N1: { x: 315, y: 184 },
	A: { x: 260, y: 282 },
	B: { x: 370, y: 282 },
	C: { x: 135, y: 184 },
	D: { x: 495, y: 184 },
	E: { x: 645, y: 184 },
};

const POS_AFTER_M2: PosMap = {
	N2: { x: 225, y: 148 },
	C: { x: 145, y: 242 },
	N1: { x: 305, y: 242 },
	A: { x: 255, y: 334 },
	B: { x: 355, y: 334 },
	D: { x: 485, y: 148 },
	E: { x: 645, y: 148 },
};

const POS_AFTER_M3: PosMap = {
	N2: { x: 225, y: 148 },
	C: { x: 145, y: 242 },
	N1: { x: 305, y: 242 },
	A: { x: 255, y: 334 },
	B: { x: 355, y: 334 },
	N3: { x: 565, y: 148 },
	D: { x: 485, y: 242 },
	E: { x: 645, y: 242 },
};

const POS_FINAL: PosMap = {
	N4: { x: 395, y: 58 },
	N2: { x: 225, y: 148 },
	N3: { x: 565, y: 148 },
	C: { x: 145, y: 242 },
	N1: { x: 305, y: 242 },
	D: { x: 485, y: 242 },
	E: { x: 645, y: 242 },
	A: { x: 255, y: 334 },
	B: { x: 355, y: 334 },
};

interface HuffmanStepSpec {
	id: string;
	phase: PhaseKind;
	chapterTitle: string;
	badge: string;
	pauseSec: number;
	actionSec: number;
	holdSec: number;
	tone: ToneKind;
	headline: string;
	reason: string;
	formula: string;
	posBefore: PosMap;
	posAfter: PosMap;
	visibleBefore: string[];
	visibleAfter: string[];
	pickedIds: string[];
	newNodeId?: string;
	candidatesBefore: string[];
	candidatesAfter: string[];
	wplMode: "none" | "leaf" | "internal" | "both";
	showBits: boolean;
	sideNoteTitle: string;
	sideNoteBody: string;
}

const RAW_STEPS: HuffmanStepSpec[] = [
	{
		id: "intro",
		phase: "intro",
		chapterTitle: "01 初始权值森林",
		badge: "n=5 棵单结点孤立树",
		pauseSec: 1.5,
		actionSec: 1.5,
		holdSec: 1.0,
		tone: "iris",
		headline: "构造哈夫曼树：起初 5 个带权叶子平铺在同一森林，每次摘出最小两棵合并",
		reason: "给定 A(3), B(5), C(7), D(8), E(11) 五棵单节点树，共合并 n-1=4 次，最终得 2n-1=9 个节点（无度为 1 节点）。",
		formula: "规则：逐轮摘出权值最小两棵树合并生成父节点，把新节点权值放回森林重排",
		posBefore: POS_FLAT_5,
		posAfter: POS_FLAT_5,
		visibleBefore: ["A", "B", "C", "D", "E"],
		visibleAfter: ["A", "B", "C", "D", "E"],
		pickedIds: [],
		candidatesBefore: ["A(3)", "B(5)", "C(7)", "D(8)", "E(11)"],
		candidatesAfter: ["A(3)", "B(5)", "C(7)", "D(8)", "E(11)"],
		wplMode: "none",
		showBits: false,
		sideNoteTitle: "408 正则二叉树定理",
		sideNoteBody: "n 个叶子对应 n-1 个度为 2 的分支节点、0 个度为 1 节点，总节点数 = 2n - 1 = 9。",
	},
	{
		id: "build-1",
		phase: "build",
		chapterTitle: "02 逐次合并建树",
		badge: "第1次合并 · 摘出 3 与 5 → 8",
		pauseSec: 1.5,
		actionSec: 1.7,
		holdSec: 0.9,
		tone: "cyan",
		headline: "第 1 步合并：从平铺森林摘出最小两项 A(3) 和 B(5)，挂到新父节点 N1(8) 下方",
		reason: "当前 [3, 5, 7, 8, 11] 最小是 3 和 5；合出 8 后，把它作为新树根放回森林 [C(7), N1(8), D(8), E(11)]。",
		formula: "合并：3 + 5 = 8  ⇒  候选森林变为 4 棵树：[C(7), N1(8), D(8), E(11)]",
		posBefore: POS_FLAT_5,
		posAfter: POS_AFTER_M1,
		visibleBefore: ["A", "B", "C", "D", "E"],
		visibleAfter: ["A", "B", "C", "D", "E", "N1"],
		pickedIds: ["A", "B"],
		newNodeId: "N1",
		candidatesBefore: ["A(3)", "B(5)", "C(7)", "D(8)", "E(11)"],
		candidatesAfter: ["C(7)", "N1(8)", "D(8)", "E(11)"],
		wplMode: "none",
		showBits: false,
		sideNoteTitle: "非叶节点累计 1/4：N1 = 8",
		sideNoteBody: "注意 3 和 5 是在被摘中合并后才下沉一层，其它节点 C、D、E 仍处于各自子树根位置。",
	},
	{
		id: "build-2",
		phase: "build",
		chapterTitle: "02 逐次合并建树",
		badge: "第2次合并 · 摘出 7 与 8 → 15",
		pauseSec: 1.5,
		actionSec: 1.7,
		holdSec: 0.9,
		tone: "cyan",
		headline: "第 2 步合并：重排森林摘出 C(7) 与子树根 N1(8)，下沉挂入新分支 N2(15)",
		reason: "在 [7, 8, 8, 11] 中挑出 C(7) 与 N1(8) 组成 15，整棵 N1 子树跟着往下一层；森林余下 [N2(15), D(8), E(11)]。",
		formula: "合并：7 + 8 = 15  ⇒  候选森林更新为 3 棵树：[D(8), E(11), N2(15)]",
		posBefore: POS_AFTER_M1,
		posAfter: POS_AFTER_M2,
		visibleBefore: ["A", "B", "C", "D", "E", "N1"],
		visibleAfter: ["A", "B", "C", "D", "E", "N1", "N2"],
		pickedIds: ["C", "N1"],
		newNodeId: "N2",
		candidatesBefore: ["C(7)", "N1(8)", "D(8)", "E(11)"],
		candidatesAfter: ["D(8)", "E(11)", "N2(15)"],
		wplMode: "none",
		showBits: false,
		sideNoteTitle: "注意同权合并说明",
		sideNoteBody: "若出现权值相同的候选（如此处两个 8），任选其一结合均可，所得树形可能不同但最优 WPL 唯一不变。",
	},
	{
		id: "build-3",
		phase: "build",
		chapterTitle: "02 逐次合并建树",
		badge: "第3次合并 · 摘出 8 与 11 → 19",
		pauseSec: 1.5,
		actionSec: 1.7,
		holdSec: 0.9,
		tone: "amber",
		headline: "第 3 步合并：不可直接把 D(8) 挂到 15！摘出右侧最小两树 D(8) 与 E(11) → 19",
		reason: "8 < 11 < 15，因此 15 必须留在左侧排队等待，把右侧 D(8) 与 E(11) 下拉合成另一棵独立子树 N3(19)！",
		formula: "合并：8 + 11 = 19  ⇒  候选森林只剩两棵子树：[N2(15), N3(19)]",
		posBefore: POS_AFTER_M2,
		posAfter: POS_AFTER_M3,
		visibleBefore: ["A", "B", "C", "D", "E", "N1", "N2"],
		visibleAfter: ["A", "B", "C", "D", "E", "N1", "N2", "N3"],
		pickedIds: ["D", "E"],
		newNodeId: "N3",
		candidatesBefore: ["D(8)", "E(11)", "N2(15)"],
		candidatesAfter: ["N2(15)", "N3(19)"],
		wplMode: "none",
		showBits: false,
		sideNoteTitle: "高频易错坑：新点放回重排",
		sideNoteBody: "因为 15 > 11，所以 15 不能继续向上直接加 8，必须让 D(8) 和 E(11) 另起右侧子树 19。",
	},
	{
		id: "build-4",
		phase: "build",
		chapterTitle: "02 逐次合并建树",
		badge: "第4次合并 · 两棵子树合顶 34",
		pauseSec: 1.4,
		actionSec: 1.6,
		holdSec: 1.0,
		tone: "mint",
		headline: "第 4 步合并：将最后两棵独立子树 15 与 19 连入总根 34（建树完毕）",
		reason: "n=5 共完成 4 次合并，生成总权重根 34 (= 3+5+7+8+11)。接下来对照计算带权路径长度 WPL。",
		formula: "合并：15 + 19 = 34  ⇒  根权值 34 必等于所有叶权值总和",
		posBefore: POS_AFTER_M3,
		posAfter: POS_FINAL,
		visibleBefore: ["A", "B", "C", "D", "E", "N1", "N2", "N3"],
		visibleAfter: ["A", "B", "C", "D", "E", "N1", "N2", "N3", "N4"],
		pickedIds: ["N2", "N3"],
		newNodeId: "N4",
		candidatesBefore: ["N2(15)", "N3(19)"],
		candidatesAfter: ["Root(34)"],
		wplMode: "none",
		showBits: false,
		sideNoteTitle: "建树完成校验（总节点 9）",
		sideNoteBody: "根 34 = 叶之和 3+5+7+8+11；接下来看 WPL 的两种考场计算方法！",
	},
	{
		id: "wpl-leaf",
		phase: "wpl",
		chapterTitle: "03 WPL 两种算法",
		badge: "算法 1 · 叶子定义法 ∑wᵢ·lᵢ",
		pauseSec: 1.5,
		actionSec: 2.0,
		holdSec: 1.2,
		tone: "iris",
		headline: "算法 1（定义直接算）：每个叶节点「权值 × 到根边数（层深-1）」再求和",
		reason: "A(3) 与 B(5) 深度为 3 条边，C(7)、D(8)、E(11) 深度为 2 条边。注意根到叶的路径长度按「边数」计！",
		formula: "WPL = 3×3 + 5×3 + 7×2 + 8×2 + 11×2 = 9 + 15 + 14 + 16 + 22 = 76",
		posBefore: POS_FINAL,
		posAfter: POS_FINAL,
		visibleBefore: ["A", "B", "C", "D", "E", "N1", "N2", "N3", "N4"],
		visibleAfter: ["A", "B", "C", "D", "E", "N1", "N2", "N3", "N4"],
		pickedIds: ["A", "B", "C", "D", "E"],
		candidatesBefore: ["Root(34)"],
		candidatesAfter: ["WPL = 76"],
		wplMode: "leaf",
		showBits: false,
		sideNoteTitle: "避坑：路径长度是边数不是点数",
		sideNoteBody: "根节点在第 1 层时路径长为 0；第 k 层叶子边数 lᵢ = k - 1。",
	},
	{
		id: "wpl-internal",
		phase: "wpl",
		chapterTitle: "03 WPL 两种算法",
		badge: "算法 2 · 非叶求和秒杀法",
		pauseSec: 1.5,
		actionSec: 2.0,
		holdSec: 1.2,
		tone: "mint",
		headline: "算法 2（408 秒杀技）：WPL 恒等于「所有非叶节点（每次合并产生的新权值）之和」",
		reason: "为什么相等？因为叶子 A(3) 往下 3 层，正好在合并 8、15、34 时各被加了 1 次（共 3 次）！所以只加非叶节点 8+15+19+34 = 76。",
		formula: "WPL = N1(8) + N2(15) + N3(19) + N4(34) = 76（选择题不用画完树也能直接心算！）",
		posBefore: POS_FINAL,
		posAfter: POS_FINAL,
		visibleBefore: ["A", "B", "C", "D", "E", "N1", "N2", "N3", "N4"],
		visibleAfter: ["A", "B", "C", "D", "E", "N1", "N2", "N3", "N4"],
		pickedIds: ["N1", "N2", "N3", "N4"],
		candidatesBefore: ["WPL = 76"],
		candidatesAfter: ["非叶之和 = 76"],
		wplMode: "internal",
		showBits: false,
		sideNoteTitle: "双算法互相验算最稳妥",
		sideNoteBody: "大题建议用非叶节点累加先出数，再用叶子 wᵢ·lᵢ 复核，保证 100% 拿满分。",
	},
	{
		id: "huffman-code",
		phase: "code",
		chapterTitle: "04 编码与考场总结",
		badge: "左 0 右 1 · 前缀编码校验",
		pauseSec: 1.4,
		actionSec: 2.0,
		holdSec: 1.6,
		tone: "iris",
		headline: "左枝标 0、右枝标 1 得最优前缀编码：字符全在叶子，互不为前缀绝无二义性",
		reason: "因为所有符号都处于终端叶节点，任意两片叶子不可能构成祖孙包含关系，因此译码时无需分隔符也能唯一切分。",
		formula: "编码表：C→00 | D→10 | E→11 | A→010 | B→011　｜　总码长 WPL = 76 bit",
		posBefore: POS_FINAL,
		posAfter: POS_FINAL,
		visibleBefore: ["A", "B", "C", "D", "E", "N1", "N2", "N3", "N4"],
		visibleAfter: ["A", "B", "C", "D", "E", "N1", "N2", "N3", "N4"],
		pickedIds: [],
		candidatesBefore: ["非叶之和 = 76"],
		candidatesAfter: ["前缀编码完成"],
		wplMode: "both",
		showBits: true,
		sideNoteTitle: "408 哈夫曼三大必考结论",
		sideNoteBody: "① 左右子树对调仅改编码具体串，不改 WPL；② k 叉哈夫曼树节点不足时补权 0 虚叶子；③ 非定长最优编码就是前缀码。",
	},
];

interface BuiltStep extends HuffmanStepSpec {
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

export default function HuffmanTreeWplLesson({
	lessonTitle = "哈夫曼树构造、编码与 WPL 两种求法",
}: HuffmanTreeWplLessonProps) {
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
	const showAfter = !isInPause && rawAction >= 0.48;
	const visibleIds = showAfter ? step.visibleAfter : step.visibleBefore;
	const activeCandidates = showAfter ? step.candidatesAfter : step.candidatesBefore;

	// Live interpolated positions for every visible node
	const livePos: PosMap = {};
	for (const id of visibleIds) {
		const bp = step.posBefore[id] ?? step.posAfter[id];
		const ap = step.posAfter[id] ?? step.posBefore[id];
		livePos[id] = {
			x: isInPause ? bp.x : interpolate(smoothT, [0, 1], [bp.x, ap.x]),
			y: isInPause ? bp.y : interpolate(smoothT, [0, 1], [bp.y, ap.y]),
		};
	}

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
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					opacity: headerOpacity,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div style={{ width: 4, height: 30, borderRadius: 99, backgroundColor: IRIS.irisBright }} />
					<div>
						<div style={{ fontSize: 22, fontWeight: 900, letterSpacing: -0.3, color: IRIS.text }}>
							{lessonTitle}
						</div>
						<div style={{ fontSize: 12.5, color: IRIS.textDim, marginTop: 1 }}>
							408 数据结构 · 第五章 树与二叉树 · 叶子权值 A(3), B(5), C(7), D(8), E(11)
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
						{isInPause ? "先找最小两项 · 思考中" : "● 摘取合并执行"}
					</span>
				</div>
				<div style={{ fontSize: 12.5, color: IRIS.textMuted, lineHeight: 1.4 }}>{step.reason}</div>
				<div style={{ fontSize: 12, fontWeight: 700, color: tone.fg, fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace" }}>
					{step.formula}
				</div>
			</div>

			{/* Main Body */}
			<div style={{ height: 468, display: "grid", gridTemplateColumns: "810px 362px", gap: 20 }}>
				{/* Left: Huffman Tree Canvas + Candidate Queue Strip */}
				<div
					style={{
						borderRadius: 14,
						border: `1px solid ${IRIS.border}`,
						backgroundColor: IRIS.bgCard,
						padding: "12px 14px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					{/* Candidate Forest Queue Strip */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							padding: "6px 10px",
							borderRadius: 10,
							backgroundColor: "#FFFFFF",
							border: `1px solid ${IRIS.border}`,
						}}
					>
						<span style={{ fontSize: 12, fontWeight: 800, color: IRIS.text }}>当前候选森林：</span>
						<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
							{activeCandidates.map((item, idx) => {
								const isPickedCandidate = !showAfter && step.phase === "build" && idx < 2;
								return (
									<span
										key={`${item}-${idx}`}
										style={{
											padding: "2px 9px",
											borderRadius: 999,
											backgroundColor: isPickedCandidate ? tone.bg : IRIS.bgCard,
											border: `1.2px solid ${isPickedCandidate ? tone.fg : IRIS.border}`,
											color: isPickedCandidate ? tone.fg : IRIS.text,
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 11.5,
											fontWeight: 800,
										}}
									>
										{isPickedCandidate ? `★ ${item}` : item}
									</span>
								);
							})}
						</div>
					</div>

					{/* Tree Canvas */}
					<div
						style={{
							position: "relative",
							width: 782,
							height: 392,
							borderRadius: 12,
							backgroundColor: "#FFFFFF",
							border: `1px solid ${IRIS.border}`,
							overflow: "hidden",
						}}
					>
						<svg
							width={782}
							height={392}
							viewBox="0 0 782 392"
							style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1 }}
						>
							{ALL_EDGES.map((edge) => {
								const p = livePos[edge.from];
								const c = livePos[edge.to];
								if (!p || !c) return null;

								const isNewEdge = step.newNodeId === edge.from && showAfter;
								const isWplLeafEdge = step.wplMode === "leaf" || step.wplMode === "both";
								const mx = (p.x + c.x) / 2;
								const my = (p.y + c.y) / 2;

								return (
									<g key={`${edge.from}-${edge.to}`}>
										<line
											x1={p.x}
											y1={p.y}
											x2={c.x}
											y2={c.y}
											stroke={isNewEdge ? tone.fg : isWplLeafEdge ? IRIS.irisBright : "rgba(0,0,0,0.22)"}
											strokeWidth={isNewEdge ? 2.4 : 1.8}
											opacity={
												isNewEdge
													? interpolate(smoothT, [0.45, 0.9], [0.2, 1], {
															extrapolateLeft: "clamp",
															extrapolateRight: "clamp",
														})
													: 1
											}
										/>
										{step.showBits && (
											<g transform={`translate(${mx + (edge.bit === "0" ? -12 : 12)}, ${my - 2})`}>
												<circle r={10} fill="#FFFFFF" stroke={edge.bit === "0" ? IRIS.cyan : IRIS.iris} strokeWidth={1.4} />
												<text
													x={0}
													y={4}
													textAnchor="middle"
													fontSize={11}
													fontWeight={800}
													fontFamily="JetBrains Mono Variable, monospace"
													fill={edge.bit === "0" ? IRIS.cyan : IRIS.iris}
												>
													{edge.bit}
												</text>
											</g>
										)}
									</g>
								);
							})}
						</svg>

						{/* Nodes (100% opaque backgrounds so lines never bleed through numbers) */}
						{visibleIds.map((id) => {
							const node = NODE_META[id];
							const pos = livePos[id];
							if (!node || !pos) return null;

							const isPicked = step.pickedIds.includes(node.id);
							const isNew = step.newNodeId === node.id && showAfter;
							const isLeafWpl = node.isLeaf && (step.wplMode === "leaf" || step.wplMode === "both");
							const isInternalWpl = !node.isLeaf && (step.wplMode === "internal" || step.wplMode === "both");

							let borderColor: string = node.isLeaf ? IRIS.borderStrong : "rgba(0,0,0,0.24)";
							let bgColor: string = node.isLeaf ? "#FFFFFF" : IRIS.bgCard;
							let textColor: string = IRIS.text;

							if (isNew) {
								borderColor = tone.fg;
								bgColor = tone.bg;
								textColor = tone.fg;
							} else if (isPicked && step.phase === "build") {
								borderColor = tone.fg;
								bgColor = tone.bg;
								textColor = tone.fg;
							} else if (isLeafWpl && step.wplMode === "leaf") {
								borderColor = IRIS.iris;
								bgColor = IRIS.irisGlow;
								textColor = IRIS.iris;
							} else if (isInternalWpl && step.wplMode === "internal") {
								borderColor = IRIS.mint;
								bgColor = IRIS.mintSoft;
								textColor = IRIS.mint;
							} else if (step.wplMode === "both" && node.isLeaf) {
								borderColor = IRIS.cyan;
								bgColor = IRIS.cyanSoft;
								textColor = IRIS.cyan;
							}

							const popScale = isNew
								? interpolate(rawAction, [0.48, 0.74, 1], [0.7, 1.12, 1], {
										extrapolateLeft: "clamp",
										extrapolateRight: "clamp",
									})
								: isPicked
									? interpolate(stepSpring, [0, 1], [1, 1.06])
									: 1;

							return (
								<React.Fragment key={node.id}>
									<div
										style={{
											position: "absolute",
											left: pos.x,
											top: pos.y,
											transform: `translate(-50%, -50%) scale(${popScale})`,
											width: node.isLeaf ? 50 : 46,
											height: 42,
											borderRadius: node.isLeaf ? 10 : 999,
											border: `2px solid ${borderColor}`,
											backgroundColor: bgColor,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
											boxShadow: isNew ? "0 4px 14px rgba(124,106,230,0.16)" : "0 2px 6px rgba(0,0,0,0.04)",
											zIndex: 5,
										}}
									>
										{node.label && (
											<span style={{ fontSize: 9.5, fontWeight: 800, color: IRIS.textDim, lineHeight: 1 }}>
												{node.label}
											</span>
										)}
										<span
											style={{
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												fontSize: 16,
												fontWeight: 900,
												color: textColor,
												lineHeight: 1.1,
											}}
										>
											{node.weight}
										</span>
									</div>

									{step.phase === "build" && isPicked && !showAfter && (
										<div
											style={{
												position: "absolute",
												left: pos.x,
												top: pos.y - 31,
												transform: "translate(-50%, -50%)",
												padding: "1px 7px",
												borderRadius: 999,
												backgroundColor: "#FFFFFF",
												border: `1.2px solid ${tone.fg}`,
												fontSize: 10,
												fontWeight: 900,
												color: tone.fg,
												whiteSpace: "nowrap",
												zIndex: 7,
											}}
										>
											{step.pickedIds.indexOf(node.id) === 0 ? "第1小摘出" : "第2小摘出"}
										</div>
									)}

									{node.isLeaf && (step.wplMode === "leaf" || step.showBits) && (
										<div
											style={{
												position: "absolute",
												left: pos.x,
												top: pos.y + 32,
												transform: "translate(-50%, -50%)",
												padding: "1px 7px",
												borderRadius: 999,
												backgroundColor: "#FFFFFF",
												border: `1px solid ${step.showBits ? IRIS.cyan : IRIS.iris}`,
												fontSize: 10.5,
												fontWeight: 800,
												color: step.showBits ? IRIS.cyan : IRIS.iris,
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												whiteSpace: "nowrap",
												zIndex: 6,
											}}
										>
											{step.showBits
												? `${node.label}: ${node.code}`
												: `${node.weight}×${node.depth}=${node.weight * (node.depth ?? 0)}`}
										</div>
									)}

									{!node.isLeaf && step.wplMode === "internal" && (
										<div
											style={{
												position: "absolute",
												left: pos.x + 36,
												top: pos.y - 16,
												transform: "translate(-50%, -50%)",
												padding: "1px 7px",
												borderRadius: 999,
												backgroundColor: IRIS.mintSoft,
												border: `1px solid ${IRIS.mint}`,
												fontSize: 10.5,
												fontWeight: 900,
												color: IRIS.mint,
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												whiteSpace: "nowrap",
												zIndex: 6,
											}}
										>
											+{node.weight}
										</div>
									)}
								</React.Fragment>
							);
						})}
					</div>
				</div>

				{/* Right Column: Construction Algorithm + Dual WPL Calculator + Code Card */}
				<div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 9 }}>
					{/* Construction Logic 4-Step Loop */}
					<div
						style={{
							borderRadius: 12,
							border: `1px solid ${IRIS.border}`,
							backgroundColor: IRIS.bgCard,
							padding: "9px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 4,
						}}
					>
						<div style={{ fontSize: 13, fontWeight: 900, color: IRIS.text }}>
							哈夫曼树构建 4 步核心逻辑（贪心循环）
						</div>
						{[
							{ idx: 1, active: step.phase === "intro", txt: "① 建林：n 个权值各自视为单根二叉树放入森林" },
							{ idx: 2, active: step.phase === "build" && isInPause, txt: "② 选双最小：挑森林中根权值最小两树作左右孩子" },
							{ idx: 3, active: step.phase === "build" && !isInPause, txt: "③ 合新放回：新根=左+右，删两旧树并放回排序" },
							{ idx: 4, active: step.phase === "wpl" || step.phase === "code", txt: "④ 判终：重复 n-1 轮直至仅剩 1 棵总树（2n-1点）" },
						].map((row) => (
							<div
								key={row.idx}
								style={{
									padding: "3px 7px",
									borderRadius: 6,
									backgroundColor: row.active ? tone.bg : "#FFFFFF",
									border: `1px solid ${row.active ? tone.fg : "rgba(0,0,0,0.05)"}`,
									fontSize: 11,
									fontWeight: row.active ? 800 : 600,
									color: row.active ? tone.fg : IRIS.textMuted,
								}}
							>
								{row.txt}
							</div>
						))}
					</div>

					<div
						style={{
							borderRadius: 12,
							border: `1px solid ${IRIS.border}`,
							backgroundColor: IRIS.bgCard,
							padding: "9px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 6,
						}}
					>
						<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
							<span style={{ fontSize: 13, fontWeight: 900, color: IRIS.text }}>WPL 两种算法对照面板</span>
							<span
								style={{
									padding: "1px 8px",
									borderRadius: 999,
									backgroundColor: IRIS.mintSoft,
									color: IRIS.mint,
									fontSize: 11,
									fontWeight: 800,
									fontFamily: "'JetBrains Mono Variable', monospace",
								}}
							>
								WPL = 76
							</span>
						</div>

						<div
							style={{
								borderRadius: 9,
								border: `1.5px solid ${step.wplMode === "leaf" ? IRIS.iris : IRIS.border}`,
								backgroundColor: step.wplMode === "leaf" ? IRIS.irisGlow : "#FFFFFF",
								padding: "6px 9px",
							}}
						>
							<div style={{ fontSize: 11.5, fontWeight: 800, color: IRIS.iris, marginBottom: 2 }}>
								方法一：∑ (叶权值 × 路径边数 lᵢ)
							</div>
							<div style={{ fontFamily: "'JetBrains Mono Variable', monospace", fontSize: 10.8, color: IRIS.text, lineHeight: 1.4 }}>
								3×3 + 5×3 + 7×2 + 8×2 + 11×2 = <strong style={{ color: IRIS.iris }}>76</strong>
							</div>
						</div>

						<div
							style={{
								borderRadius: 9,
								border: `1.5px solid ${step.wplMode === "internal" ? IRIS.mint : IRIS.border}`,
								backgroundColor: step.wplMode === "internal" ? IRIS.mintSoft : "#FFFFFF",
								padding: "6px 9px",
							}}
						>
							<div style={{ fontSize: 11.5, fontWeight: 800, color: IRIS.mint, marginBottom: 2 }}>
								方法二：∑ 所有非叶分支节点权值（秒杀）
							</div>
							<div style={{ fontFamily: "'JetBrains Mono Variable', monospace", fontSize: 10.8, color: IRIS.text, lineHeight: 1.4 }}>
								N1(8) + N2(15) + N3(19) + N4(34) = <strong style={{ color: IRIS.mint }}>76</strong>
							</div>
						</div>
					</div>

					<div
						style={{
							borderRadius: 12,
							border: `1px solid ${IRIS.border}`,
							backgroundColor: IRIS.bgCard,
							padding: "9px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 5,
						}}
					>
						<div style={{ fontSize: 12.8, fontWeight: 900, color: IRIS.text }}>左 0 右 1 哈夫曼编码（前缀码）</div>
						<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
							{["C", "D", "E", "A", "B"].map((id) => {
								const n = NODE_META[id];
								return (
									<div
										key={id}
										style={{
											display: "flex",
											justifyContent: "space-between",
											alignItems: "center",
											padding: "3px 8px",
											borderRadius: 7,
											backgroundColor: "#FFFFFF",
											border: `1px solid ${step.showBits ? IRIS.cyan : IRIS.border}`,
											fontFamily: "'JetBrains Mono Variable', monospace",
											fontSize: 11.2,
										}}
									>
										<span style={{ fontWeight: 800, color: IRIS.text }}>
											{n.label}({n.weight})
										</span>
										<span style={{ fontWeight: 800, color: step.showBits ? IRIS.cyan : IRIS.textDim }}>
											{step.showBits ? n.code : `${n.depth}位`}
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
					borderTop: "1px solid rgba(0, 0, 0, 0.06)",
					fontSize: 12,
					color: IRIS.textDim,
				}}
			>
				<span>408 第五章口诀：最小两棵合一放回排，WPL = 非叶权之和 = ∑(叶权×边数)，总节点 = 2n - 1</span>
				<span style={{ color: IRIS.irisSoft, fontWeight: 600 }}>Aqua Blog · 408 Huffman & WPL</span>
			</div>
		</AbsoluteFill>
	);
}
