import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface UnionFindLessonProps extends Record<string, unknown> {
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
type PhaseKind = "init" | "union" | "compress" | "summary";

interface NodePos {
	x: number;
	y: number;
}

interface UfState {
	parents: number[]; // length 8
	positions: NodePos[];
	highlightNodes?: number[];
	activePath?: number[]; // bottom -> root trace
}

interface UfStepSpec {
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
	changedCols: number[];
	rootCols: number[];
	before: UfState;
	after: UfState;
	noteTitle: string;
	noteBody: string;
}

const INIT_POS: NodePos[] = [
	{ x: 70, y: 120 },
	{ x: 162, y: 120 },
	{ x: 254, y: 120 },
	{ x: 346, y: 120 },
	{ x: 438, y: 120 },
	{ x: 530, y: 120 },
	{ x: 622, y: 120 },
	{ x: 714, y: 120 },
];

const AFTER_U1_POS: NodePos[] = [
	{ x: 105, y: 90 }, // 0 root
	{ x: 105, y: 190 }, // 1 -> 0
	{ x: 254, y: 120 },
	{ x: 346, y: 120 },
	{ x: 438, y: 120 },
	{ x: 530, y: 120 },
	{ x: 622, y: 120 },
	{ x: 714, y: 120 },
];

const AFTER_U2_POS: NodePos[] = [
	{ x: 105, y: 90 },
	{ x: 105, y: 190 },
	{ x: 295, y: 90 }, // 2 root
	{ x: 295, y: 190 }, // 3 -> 2
	{ x: 438, y: 120 },
	{ x: 530, y: 120 },
	{ x: 622, y: 120 },
	{ x: 714, y: 120 },
];

const AFTER_U3_POS: NodePos[] = [
	{ x: 175, y: 68 }, // 0 root (-4)
	{ x: 112, y: 158 }, // 1 -> 0
	{ x: 238, y: 158 }, // 2 -> 0
	{ x: 238, y: 244 }, // 3 -> 2
	{ x: 438, y: 115 },
	{ x: 530, y: 115 },
	{ x: 622, y: 115 },
	{ x: 714, y: 115 },
];

const PREP_RIGHT_POS: NodePos[] = [
	{ x: 175, y: 68 },
	{ x: 112, y: 158 },
	{ x: 238, y: 158 },
	{ x: 238, y: 244 },
	{ x: 510, y: 68 }, // 4 root (-2)
	{ x: 455, y: 158 }, // 5 -> 4
	{ x: 655, y: 68 }, // 6 root (-2)
	{ x: 655, y: 158 }, // 7 -> 6
];

const AFTER_U4_POS: NodePos[] = [
	{ x: 175, y: 68 },
	{ x: 112, y: 158 },
	{ x: 238, y: 158 },
	{ x: 238, y: 244 },
	{ x: 540, y: 68 }, // 4 root (-4)
	{ x: 470, y: 158 }, // 5 -> 4
	{ x: 610, y: 158 }, // 6 -> 4
	{ x: 610, y: 244 }, // 7 -> 6
];

const MERGED_ALL_POS: NodePos[] = [
	{ x: 350, y: 54 }, // 0 root (-8)
	{ x: 120, y: 136 }, // 1 -> 0
	{ x: 270, y: 136 }, // 2 -> 0
	{ x: 270, y: 222 }, // 3 -> 2
	{ x: 510, y: 136 }, // 4 -> 0
	{ x: 425, y: 222 }, // 5 -> 4
	{ x: 595, y: 222 }, // 6 -> 4
	{ x: 595, y: 304 }, // 7 -> 6
];

const COMPRESSED_POS: NodePos[] = [
	{ x: 385, y: 62 }, // 0 root (-8)
	{ x: 95, y: 172 }, // 1 -> 0
	{ x: 205, y: 172 }, // 2 -> 0
	{ x: 205, y: 270 }, // 3 -> 2
	{ x: 345, y: 172 }, // 4 -> 0
	{ x: 345, y: 270 }, // 5 -> 4
	{ x: 505, y: 172 }, // 6 -> 0 (compressed!)
	{ x: 655, y: 172 }, // 7 -> 0 (compressed!)
];

const RAW_STEPS: UfStepSpec[] = [
	{
		id: "init",
		phase: "init",
		chapterTitle: "01 双亲表示与初始化",
		badge: "S[i] 初始全置 -1",
		pauseSec: 1.5,
		actionSec: 1.5,
		holdSec: 1.0,
		tone: "iris",
		headline: "并查集本质是「双亲表示法森林」：数组 S[i] 存父下标，负数代表根结点！",
		reason: "8 个孤立元素初始化均为各自集合的根：S[i] = -1（绝对值 1 表示当前集合规模为 1）。",
		formula: "约定：S[x] < 0 ⇒ x 为根且 |S[x]| = 集合节点数（规模）；S[x] ≥ 0 ⇒ x 的父结点是 S[x]",
		changedCols: [],
		rootCols: [0, 1, 2, 3, 4, 5, 6, 7],
		before: { parents: [-1, -1, -1, -1, -1, -1, -1, -1], positions: INIT_POS },
		after: { parents: [-1, -1, -1, -1, -1, -1, -1, -1], positions: INIT_POS },
		noteTitle: "为什么考场偏爱 -size 存根？",
		noteBody: "只需一个整型数组 S[n]，负数绝对值顺便记录树规模（或秩），无需额外结构体。",
	},
	{
		id: "u1",
		phase: "union",
		chapterTitle: "02 按规模小树挂大树",
		badge: "Union(0, 1) · 合并成规模 2",
		pauseSec: 1.4,
		actionSec: 1.5,
		holdSec: 0.8,
		tone: "cyan",
		headline: "执行 Union(0, 1)：两者规模均为 1，将 1 挂到 0 下方，S[1]=0 且 S[0] 累加为 -2",
		reason: "按规模合并时：S[0] += S[1] (-1 + -1 = -2)，再令 S[1] = 0。注意不是赋值 0 和 -1，必须把规模加起来！",
		formula: "S[0] = -1 + (-1) = -2（2 个成员）　｜　S[1] = 0（指向父结点 0）",
		changedCols: [0, 1],
		rootCols: [0, 2, 3, 4, 5, 6, 7],
		before: { parents: [-1, -1, -1, -1, -1, -1, -1, -1], positions: INIT_POS, highlightNodes: [0, 1] },
		after: { parents: [-2, 0, -1, -1, -1, -1, -1, -1], positions: AFTER_U1_POS, highlightNodes: [0, 1] },
		noteTitle: "第 1 步合并要点",
		noteBody: "合并两个不同根时，先用 S[big] += S[small] 更新元素总数，再将小根下标改写为大树根。",
	},
	{
		id: "u2",
		phase: "union",
		chapterTitle: "02 按规模小树挂大树",
		badge: "Union(2, 3) & Union(0, 2)",
		pauseSec: 1.4,
		actionSec: 1.8,
		holdSec: 0.9,
		tone: "cyan",
		headline: "先把 {2,3} 合并，再执行 Union(0, 2)：两个规模 2 的树合并成 4 节点树（根 S[0]=-4）",
		reason: "先得 S[2]=-2, S[3]=2；当 Union(0, 2) 时两根均为 -2，将 2 挂入 0 下方，S[0] 更新为 -4，路径出现 3→2→0。",
		formula: "Union(0, 2)：S[0] = -2 + (-2) = -4　｜　S[2] = 0（现存在 2 层路径 3→2→0）",
		changedCols: [0, 2, 3],
		rootCols: [0, 4, 5, 6, 7],
		before: { parents: [-2, 0, -2, 2, -1, -1, -1, -1], positions: AFTER_U2_POS, highlightNodes: [0, 2] },
		after: { parents: [-4, 0, 0, 2, -1, -1, -1, -1], positions: AFTER_U3_POS, highlightNodes: [0, 2, 3] },
		noteTitle: "小树挂大树的树高上界",
		noteBody: "每次合并保证小树至少翻倍才会增高 1 层，因此 n 个元素树高严格 ≤ ⌊log₂n⌋ + 1！",
	},
	{
		id: "u4",
		phase: "union",
		chapterTitle: "02 按规模小树挂大树",
		badge: "右半区建树 · Union(4, 6)",
		pauseSec: 1.4,
		actionSec: 1.6,
		holdSec: 0.9,
		tone: "iris",
		headline: "右侧两棵树 {4,5} 与 {6,7} 合并：Union(4, 6) 得规模 4 的新树，S[4] = -4, S[6] = 4",
		reason: "在右侧同时构造出 2 层路径 7→6→4，为下一步合并后形成 4 层深链做准备。",
		formula: "S[4] = -2 + (-2) = -4　｜　S[6] = 4（路径 7→6→4 已就位）",
		changedCols: [4, 6],
		rootCols: [0, 4],
		before: { parents: [-4, 0, 0, 2, -2, 4, -2, 6], positions: PREP_RIGHT_POS, highlightNodes: [4, 6] },
		after: { parents: [-4, 0, 0, 2, -4, 4, 4, 6], positions: AFTER_U4_POS, highlightNodes: [4, 6, 7] },
		noteTitle: "若按「树高 (-height)」并会怎样？",
		noteBody: "按树高并（按秩并）只有在两树等高时才 S[root]--；若把高为 1 的单点挂到高为 2 的树下，树高不变！",
	},
	{
		id: "u5",
		phase: "union",
		chapterTitle: "02 按规模小树挂大树",
		badge: "Union(1, 7) · 先各自找根再并！",
		pauseSec: 1.6,
		actionSec: 1.8,
		holdSec: 1.0,
		tone: "amber",
		headline: "关键细节！Union(1, 7) 不能直接把 7 挂到 1！必须先 Find(1)=0 与 Find(7)=4，再并根！",
		reason: "新手最常错把非根节点 1 和 7 直接连边。正确做法：Find(1)→0 (规模4)，Find(7)→4 (规模4)，然后让 S[4]=0，S[0]=-8！",
		formula: "Union(1, 7) ⇒ Find(1)=0, Find(7)=4 ⇒ S[0] = -4 + (-4) = -8, S[4] = 0",
		changedCols: [0, 4],
		rootCols: [0],
		before: { parents: [-4, 0, 0, 2, -4, 4, 4, 6], positions: AFTER_U4_POS, highlightNodes: [1, 7, 0, 4] },
		after: { parents: [-8, 0, 0, 2, 0, 4, 4, 6], positions: MERGED_ALL_POS, highlightNodes: [0, 4] },
		noteTitle: "树高已长到 4 层（7→6→4→0）",
		noteBody: "注意现在查询节点 7 需要往上跳 3 步才能找到根 0，下一步演示「Find 路径压缩」如何一键压扁！",
	},
	{
		id: "find-climb",
		phase: "compress",
		chapterTitle: "03 Find 与路径压缩",
		badge: "Find(7) 第一步 · 向上溯源找根",
		pauseSec: 1.5,
		actionSec: 1.8,
		holdSec: 0.9,
		tone: "cyan",
		headline: "调用 Find(7)：顺着父指针一路上爬 S[7]=6 → S[6]=4 → S[4]=0 → S[0]=-8<0（找到根 0！）",
		reason: "沿途依次记录经过的所有节点 [7, 6, 4]，直到遇见 S[0] = -8 < 0 确认根结点为 0。",
		formula: "回溯路径：7 ──▶ S[7]=6 ──▶ S[6]=4 ──▶ S[4]=0 ──▶ S[0]=-8<0（根 = 0）",
		changedCols: [],
		rootCols: [0],
		before: { parents: [-8, 0, 0, 2, 0, 4, 4, 6], positions: MERGED_ALL_POS, highlightNodes: [7] },
		after: {
			parents: [-8, 0, 0, 2, 0, 4, 4, 6],
			positions: MERGED_ALL_POS,
			highlightNodes: [7, 6, 4, 0],
			activePath: [7, 6, 4, 0],
		},
		noteTitle: "不带路径压缩的代价",
		noteBody: "若不压缩路径，每次 Find(7) 都要重复爬 3 步；下面在递归回溯归程执行「路径压缩」！",
	},
	{
		id: "find-compress",
		phase: "compress",
		chapterTitle: "03 Find 与路径压缩",
		badge: "路径压缩 · 沿途直连根 0",
		pauseSec: 1.5,
		actionSec: 2.0,
		holdSec: 1.2,
		tone: "mint",
		headline: "路径压缩触发！把查询链路上 7、6、4 的父指针全改写为 0：S[7]=0, S[6]=0, S[4]=0",
		reason: "Find 归程中，凡路径经过的节点全部直接挂到最终根 0 下方！之后再查 7 或 6 仅需 O(1) 一步直达根 0。",
		formula: "压缩重写：S[7] ← 0 , S[6] ← 0（原 S[4] 已为 0） ⇒ 树深瞬间压扁至 2 层！",
		changedCols: [6, 7],
		rootCols: [0],
		before: {
			parents: [-8, 0, 0, 2, 0, 4, 4, 6],
			positions: MERGED_ALL_POS,
			highlightNodes: [7, 6, 4, 0],
			activePath: [7, 6, 4, 0],
		},
		after: {
			parents: [-8, 0, 0, 2, 0, 4, 0, 0],
			positions: COMPRESSED_POS,
			highlightNodes: [0, 6, 7],
		},
		noteTitle: "注意数组值的变化！",
		noteBody: "数组 S[6] 从 4 变成 0，S[7] 从 6 变成 0，根规模 S[0]=-8 不变，整个集合扁平化！",
	},
	{
		id: "summary",
		phase: "summary",
		chapterTitle: "04 复杂度与考场口诀",
		badge: "按秩合并 vs 路径压缩",
		pauseSec: 1.4,
		actionSec: 1.6,
		holdSec: 1.6,
		tone: "iris",
		headline: "408 并查集终极结论：小树挂大 + 路径压缩，单次操作均摊接近 O(α(n)) ≈ O(1)",
		reason: "牢记考场两种负数含义对比（-size 累加规模 vs -height 仅等高减 1），以及 Find 压缩只改途径节点、不改未经过子树。",
		formula: "暴力并 O(mn)　|　小树挂大树 O(m·log₂n)　|　小树挂大 + 路径压缩 O(m·α(n))",
		changedCols: [],
		rootCols: [0],
		before: { parents: [-8, 0, 0, 2, 0, 4, 0, 0], positions: COMPRESSED_POS },
		after: { parents: [-8, 0, 0, 2, 0, 4, 0, 0], positions: COMPRESSED_POS },
		noteTitle: "为什么节点 3 和 5 没变直连 0？",
		noteBody: "因为本次只执行了 Find(7)，路径压缩只改造「本次查找经过的节点」(7,6,4)，未经过的 3、5 保持原状。",
	},
];

interface BuiltStep extends UfStepSpec {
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

export default function UnionFindLesson({
	lessonTitle = "并查集全解（双亲数组 · 小树挂大 · 路径压缩）",
}: UnionFindLessonProps) {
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
	const showAfterParents = !isInPause && rawAction >= 0.48;
	const parents = showAfterParents ? step.after.parents : step.before.parents;

	const livePositions: NodePos[] = step.before.positions.map((bp, idx) => {
		const ap = step.after.positions[idx];
		return {
			x: isInPause ? bp.x : interpolate(smoothT, [0, 1], [bp.x, ap.x]),
			y: isInPause ? bp.y : interpolate(smoothT, [0, 1], [bp.y, ap.y]),
		};
	});

	const activeSet = showAfterParents
		? step.after.highlightNodes ?? []
		: step.before.highlightNodes ?? [];
	const activePath = !isInPause ? step.after.activePath ?? step.before.activePath ?? [] : [];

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
							408 数据结构 · 第五章 树与森林 · 双亲数组 S[0..7] 与森林图形态实时同步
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
						{isInPause ? "先判根与规模 · 思考中" : "● 数组与树同步更新"}
					</span>
				</div>
				<div style={{ fontSize: 12.5, color: IRIS.textMuted, lineHeight: 1.4 }}>{step.reason}</div>
				<div style={{ fontSize: 12, fontWeight: 700, color: tone.fg, fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace" }}>
					{step.formula}
				</div>
			</div>

			{/* Main Content */}
			<div style={{ height: 462, display: "grid", gridTemplateColumns: "810px 362px", gap: 20 }}>
				{/* Left: Forest View + Parent Array S[0..7] */}
				<div
					style={{
						height: 462,
						boxSizing: "border-box",
						borderRadius: 14,
						border: `1px solid ${IRIS.border}`,
						backgroundColor: IRIS.bgCard,
						padding: "10px 14px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					{/* Forest Tree Canvas */}
					<div
						style={{
							position: "relative",
							width: 782,
							height: 336,
							borderRadius: 12,
							backgroundColor: "#FFFFFF",
							border: `1px solid ${IRIS.border}`,
							overflow: "hidden",
						}}
					>
						<svg
							width={782}
							height={336}
							viewBox="0 0 782 336"
							style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1 }}
						>
							<defs>
								<marker id="uf-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3.5" orient="auto">
									<path d="M0,1 L6,3.5 L0,6 Z" fill={IRIS.textDim} />
								</marker>
								<marker id="uf-arrow-hi" markerWidth="8" markerHeight="8" refX="6" refY="3.5" orient="auto">
									<path d="M0,1 L6,3.5 L0,6 Z" fill={tone.fg} />
								</marker>
							</defs>

							{parents.map((pIdx, childIdx) => {
								if (pIdx < 0) return null;
								const cPos = livePositions[childIdx];
								const pPos = livePositions[pIdx];
								const dx = pPos.x - cPos.x;
								const dy = pPos.y - cPos.y;
								const dist = Math.hypot(dx, dy) || 1;
								const pad = 24;
								const x1 = cPos.x + (dx / dist) * pad;
								const y1 = cPos.y + (dy / dist) * pad;
								const x2 = pPos.x - (dx / dist) * (pad + 3);
								const y2 = pPos.y - (dy / dist) * (pad + 3);

								const isHiEdge =
									(activePath.includes(childIdx) && activePath.includes(pIdx)) ||
									(step.changedCols.includes(childIdx) && showAfterParents);

								return (
									<line
										key={`${childIdx}->${pIdx}`}
										x1={x1}
										y1={y1}
										x2={x2}
										y2={y2}
										stroke={isHiEdge ? tone.fg : "rgba(0,0,0,0.24)"}
										strokeWidth={isHiEdge ? 2.4 : 1.7}
										markerEnd={isHiEdge ? "url(#uf-arrow-hi)" : "url(#uf-arrow)"}
									/>
								);
							})}
						</svg>

						{/* Nodes 0..7 */}
						{livePositions.map((pos, idx) => {
							const pVal = parents[idx];
							const isRoot = pVal < 0;
							const isActive = activeSet.includes(idx);
							const isPathNode = activePath.includes(idx);

							let border = isRoot ? IRIS.irisBright : "rgba(0,0,0,0.22)";
							let bg = isRoot ? IRIS.irisGlow : "#FFFFFF";
							let fg: string = isRoot ? IRIS.iris : IRIS.text;

							if (isPathNode || isActive) {
								border = tone.fg;
								bg = tone.bg;
								fg = tone.fg;
							}

							return (
								<React.Fragment key={idx}>
									<div
										style={{
											position: "absolute",
											left: pos.x,
											top: pos.y,
											transform: `translate(-50%, -50%) scale(${isActive ? interpolate(stepSpring, [0, 1], [1, 1.08]) : 1})`,
											width: 42,
											height: 42,
											borderRadius: 999,
											border: `2px solid ${border}`,
											backgroundColor: bg,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 17,
											fontWeight: 900,
											color: fg,
											boxShadow: isRoot ? "0 3px 10px rgba(124,106,230,0.14)" : "0 1px 4px rgba(0,0,0,0.04)",
											zIndex: 5,
										}}
									>
										{idx}
									</div>

									{isRoot && (
										<div
											style={{
												position: "absolute",
												left: pos.x,
												top: pos.y - 30,
												transform: "translate(-50%, -50%)",
												padding: "1px 7px",
												borderRadius: 999,
												backgroundColor: "#FFFFFF",
												border: `1px solid ${border}`,
												fontSize: 10,
												fontWeight: 800,
												color: fg,
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												whiteSpace: "nowrap",
												zIndex: 6,
											}}
										>
											根 ({pVal})
										</div>
									)}
								</React.Fragment>
							);
						})}
					</div>

					{/* Synchronized Parent Array S[0..7] */}
					<div
						style={{
							borderRadius: 10,
							backgroundColor: "#FFFFFF",
							border: `1px solid ${IRIS.border}`,
							padding: "8px 12px",
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<div style={{ width: 92 }}>
							<div style={{ fontSize: 12, fontWeight: 900, color: IRIS.text }}>双亲数组 S</div>
							<div style={{ fontSize: 10.5, color: IRIS.textDim }}>负值=根 (-规模)</div>
						</div>
						<div style={{ display: "grid", gridTemplateColumns: "repeat(8, 76px)", gap: 6 }}>
							{parents.map((val, idx) => {
								const isRoot = val < 0;
								const isChanged = showAfterParents && step.changedCols.includes(idx);
								return (
									<div
										key={idx}
										style={{
											borderRadius: 8,
											border: `1.5px solid ${isChanged ? tone.fg : isRoot ? IRIS.borderStrong : IRIS.border}`,
											backgroundColor: isChanged ? tone.bg : isRoot ? IRIS.irisGlow : IRIS.bgCard,
											padding: "4px 0",
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										}}
									>
										<span style={{ fontSize: 9.5, color: IRIS.textDim, fontWeight: 700 }}>S[{idx}]</span>
										<span
											style={{
												fontSize: 15,
												fontWeight: 900,
												color: isChanged ? tone.fg : isRoot ? IRIS.iris : IRIS.text,
											}}
										>
											{val}
										</span>
									</div>
								);
							})}
						</div>
					</div>
				</div>

				{/* Right Column: Rules & Complexities */}
				<div style={{ height: 462, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
					<div
						style={{
							borderRadius: 14,
							border: `1px solid ${IRIS.border}`,
							backgroundColor: IRIS.bgCard,
							padding: "10px 13px",
							display: "flex",
							flexDirection: "column",
							gap: 7,
						}}
					>
						<div style={{ fontSize: 13.5, fontWeight: 900, color: IRIS.text }}>并查集核心代码对照</div>

						<div
							style={{
								borderRadius: 10,
								backgroundColor: "#FFFFFF",
								border: `1px solid ${step.phase === "compress" ? IRIS.mint : IRIS.border}`,
								padding: "7px 10px",
							}}
						>
							<div style={{ fontSize: 11, fontWeight: 800, color: IRIS.mint, marginBottom: 3 }}>
								Find（含递归路径压缩）
							</div>
							<pre
								style={{
									margin: 0,
									fontFamily: "'JetBrains Mono Variable', monospace",
									fontSize: 10.4,
									lineHeight: 1.38,
									color: IRIS.text,
								}}
							>
{`int Find(int S[], int x) {
  int root = x;
  while (S[root] >= 0) root = S[root];
  while (x != root) { // 压缩回写
    int t = S[x]; S[x] = root; x = t;
  }
  return root;
}`}
							</pre>
						</div>

						<div
							style={{
								borderRadius: 10,
								backgroundColor: "#FFFFFF",
								border: `1px solid ${step.phase === "union" ? IRIS.cyan : IRIS.border}`,
								padding: "7px 10px",
							}}
						>
							<div style={{ fontSize: 11, fontWeight: 800, color: IRIS.cyan, marginBottom: 3 }}>
								Union（按规模小树挂大树）
							</div>
							<pre
								style={{
									margin: 0,
									fontFamily: "'JetBrains Mono Variable', monospace",
									fontSize: 10.4,
									lineHeight: 1.38,
									color: IRIS.text,
								}}
							>
{`void Union(int S[], int r1, int r2) {
  if (r1 == r2) return;
  if (S[r2] > S[r1]) { // r1 规模更大(更负)
    S[r1] += S[r2]; S[r2] = r1;
  } else {
    S[r2] += S[r1]; S[r1] = r2;
  }
}`}
							</pre>
						</div>
					</div>

					<div
						style={{
							borderRadius: 14,
							border: `1px solid ${IRIS.border}`,
							borderLeft: `3.5px solid ${tone.fg}`,
							backgroundColor: IRIS.bgCard,
							padding: "9px 13px",
							display: "flex",
							flexDirection: "column",
							gap: 4,
						}}
					>
						<div style={{ fontSize: 12, fontWeight: 900, color: tone.fg }}>{step.noteTitle}</div>
						<div style={{ fontSize: 11.2, color: IRIS.textMuted, lineHeight: 1.4 }}>{step.noteBody}</div>
						<div style={{ fontSize: 11, color: IRIS.iris, fontWeight: 700, marginTop: 1 }}>
							• 复杂度：加权 + 压缩 = O(n·α(n)) ≈ O(n)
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
				<span>408 第五章口诀：负值记根又记量，并根必让小挂大，查找顺带全连根（路径压缩）</span>
				<span style={{ color: IRIS.irisSoft, fontWeight: 600 }}>Aqua Blog · 408 Union-Find</span>
			</div>
		</AbsoluteFill>
	);
}
