import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const DURATION_IN_FRAMES = 1440;

export interface DsShortestPathLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

export interface ChapterMeta {
	id: string;
	num: string;
	label: string;
	frame: number;
	duration: number;
	description: string;
	accent: string;
	accentBg: string;
	formula: string;
	mnemonic: string;
}

// ============================================================================
// AQUA BLOG 408 LIGHT ACADEMIC THEME (5 SEMANTIC HUES)
// ============================================================================
const C = {
	bg: "#FFFFFF",
	card: "#F8FAFC",
	cardAlt: "#F1F5F9",
	border: "#E2E8F0",
	borderStrong: "#CBD5E1",
	textPrimary: "#0F172A",
	textSecondary: "#475569",
	textMuted: "#94A3B8",

	indigo: "#6366F1",
	indigoDark: "#4338CA",
	indigoBg: "#EEF2FF",

	sky: "#0284C7",
	skyDark: "#0369A1",
	skyBg: "#E0F2FE",

	emerald: "#059669",
	emeraldDark: "#047857",
	emeraldBg: "#D1FAE5",

	amber: "#D97706",
	amberDark: "#B45309",
	amberBg: "#FEF3C7",

	rose: "#E11D48",
	roseDark: "#BE123C",
	roseBg: "#FFE4E6",
} as const;

const FONT_SANS =
	"'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_MONO = "'Noto Sans Mono CJK SC', ui-monospace, monospace";

const easeOutCubic = Easing.out(Easing.cubic);

// ============================================================================
// 4 CHAPTERS — 1440 FRAMES TOTAL (48.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "classification",
		num: "01",
		label: "01 最短路径问题与算法分类",
		frame: 0,
		duration: 270,
		description:
			"408 必考三大最短路径模型：无权单源用 BFS，非负权单源用 Dijkstra，多源全对用 Floyd 动态规划",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "BFS O(V+E)  ·  Dijkstra O(V²)  ·  Floyd O(V³)",
		mnemonic:
			"先看边权再看源点：无权图直接 BFS；单源非负权上 Dijkstra；任意两点或含负权边用 Floyd",
	},
	{
		id: "dijkstra",
		num: "02",
		label: "02 Dijkstra 单源贪心松弛（dist/path 同步）",
		frame: 270,
		duration: 450,
		description:
			"从源点 V0 出发，每轮贪心选取未确定集合中 dist 最小顶点加入 final，并松弛其所有出边同步更新 dist[] 与 path[]",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "if (dist[u] + w(u,v) < dist[v]) ⇒ dist[v] = dist[u] + w, path[v] = u",
		mnemonic:
			"Dijkstra 每轮只锁死一个全局最小 dist 顶点：V0(0)→V4(5)→V3(7)→V1(8)→V2(9)，路径逆推靠 path[]",
	},
	{
		id: "floyd",
		num: "03",
		label: "03 Floyd 多源动态规划（A^(k) 矩阵递推）",
		frame: 720,
		duration: 420,
		description:
			"依次允许顶点 k = V0, V1, V2 作为中转点，以第 k 行与第 k 列为枢轴，递推更新所有点对距离矩阵 A^(k)",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "A^(k)[i][j] = min( A^(k-1)[i][j],  A^(k-1)[i][k] + A^(k-1)[k][j] )",
		mnemonic:
			"Floyd 三重循环最外层必须是中转点 k！第 k 行、第 k 列及主对角线在本轮保持不变",
	},
	{
		id: "negative-trap-summary",
		num: "04",
		label: "04 负权边陷阱与 408 对比总结",
		frame: 1140,
		duration: 300,
		description:
			"反例直击 Dijkstra 负权失效根因（贪心锁死后无法回退），一表总结 BFS / Dijkstra / Floyd 复杂度与适用条件",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "Dijkstra 禁负权边  ·  Floyd 允负权边但禁负权回路 (A[i][i] < 0)",
		mnemonic:
			"Dijkstra 怕负权边，Floyd 怕负权回路；求全源非负权也可跑 |V| 次 Dijkstra（同为 O(V³)）",
	},
];

// ============================================================================
// VERIFIED GRAPH DATA: DIJKSTRA (5 VERTICES V0..V4, SOURCE V0)
// ============================================================================
interface NodePos {
	id: number;
	label: string;
	x: number;
	y: number;
}

interface DirectedEdge {
	id: string;
	from: number;
	to: number;
	weight: number;
	curveOffset?: number; // perpendicular control offset for bidirectional/curved edges
	labelT?: number; // 0..1 position of weight pill along curve
}

const DIJKSTRA_NODES: NodePos[] = [
	{ id: 0, label: "V0", x: 86, y: 185 },
	{ id: 1, label: "V1", x: 282, y: 78 },
	{ id: 2, label: "V2", x: 528, y: 78 },
	{ id: 3, label: "V3", x: 528, y: 292 },
	{ id: 4, label: "V4", x: 282, y: 292 },
];

const DIJKSTRA_EDGES: DirectedEdge[] = [
	{ id: "0-1", from: 0, to: 1, weight: 10, labelT: 0.48 },
	{ id: "0-4", from: 0, to: 4, weight: 5, labelT: 0.48 },
	{ id: "1-2", from: 1, to: 2, weight: 1, labelT: 0.5 },
	{ id: "1-4", from: 1, to: 4, weight: 2, curveOffset: 30, labelT: 0.5 },
	{ id: "4-1", from: 4, to: 1, weight: 3, curveOffset: 30, labelT: 0.5 },
	{ id: "2-3", from: 2, to: 3, weight: 4, curveOffset: 30, labelT: 0.5 },
	{ id: "3-2", from: 3, to: 2, weight: 6, curveOffset: 30, labelT: 0.5 },
	{ id: "4-3", from: 4, to: 3, weight: 2, labelT: 0.5 },
	{ id: "4-2", from: 4, to: 2, weight: 9, labelT: 0.36 },
	{ id: "3-0", from: 3, to: 0, weight: 7, curveOffset: 92, labelT: 0.52 },
];

interface DijkstraStep {
	round: number;
	title: string;
	pickedNode: number;
	finalArr: boolean[];
	distArr: Array<number | null>; // null = ∞
	pathArr: number[];
	relaxedEdges: string[];
	updatedNodes: number[];
	explanation: string;
}

const DIJKSTRA_STEPS: DijkstraStep[] = [
	{
		round: 0,
		title: "初始化（源点 V0 入集）",
		pickedNode: 0,
		finalArr: [true, false, false, false, false],
		distArr: [0, 10, null, null, 5],
		pathArr: [-1, 0, -1, -1, 0],
		relaxedEdges: ["0-1", "0-4"],
		updatedNodes: [0, 1, 4],
		explanation: "置 dist[0]=0, final[0]=T；直接邻边写入 dist[1]=10, dist[4]=5，其余为 ∞",
	},
	{
		round: 1,
		title: "第 1 轮：选取最小 V4 (dist=5)",
		pickedNode: 4,
		finalArr: [true, false, false, false, true],
		distArr: [0, 8, 14, 7, 5],
		pathArr: [-1, 4, 4, 4, 0],
		relaxedEdges: ["4-1", "4-2", "4-3"],
		updatedNodes: [1, 2, 3],
		explanation:
			"松弛 V4 出边：V4→V1(5+3=8<10)、V4→V2(5+9=14<∞)、V4→V3(5+2=7<∞)，三项同步刷新！",
	},
	{
		round: 2,
		title: "第 2 轮：选取最小 V3 (dist=7)",
		pickedNode: 3,
		finalArr: [true, false, false, true, true],
		distArr: [0, 8, 13, 7, 5],
		pathArr: [-1, 4, 3, 4, 0],
		relaxedEdges: ["3-2"],
		updatedNodes: [2],
		explanation:
			"松弛 V3→V2：7+6=13 < 14 ⇒ 更新 dist[2]=13, path[2]=3（V3→V0 因 V0 已确定跳过）",
	},
	{
		round: 3,
		title: "第 3 轮：选取最小 V1 (dist=8)",
		pickedNode: 1,
		finalArr: [true, true, false, true, true],
		distArr: [0, 8, 9, 7, 5],
		pathArr: [-1, 4, 1, 4, 0],
		relaxedEdges: ["1-2"],
		updatedNodes: [2],
		explanation:
			"松弛 V1→V2：8+1=9 < 13 ⇒ 再次刷新 dist[2]=9, path[2]=1！（V4 已确定跳过）",
	},
	{
		round: 4,
		title: "第 4 轮：选取 V2 (dist=9)，全部确定！",
		pickedNode: 2,
		finalArr: [true, true, true, true, true],
		distArr: [0, 8, 9, 7, 5],
		pathArr: [-1, 4, 1, 4, 0],
		relaxedEdges: [],
		updatedNodes: [],
		explanation:
			"全部顶点 final=T！逆推 path[2]=1→path[1]=4→path[4]=0 ⇒ 最短路 V0→V4→V1→V2 = 9",
	},
];

// ============================================================================
// VERIFIED GRAPH DATA: FLOYD (3 VERTICES V0, V1, V2)
// ============================================================================
const FLOYD_NODES: NodePos[] = [
	{ id: 0, label: "V0", x: 145, y: 92 },
	{ id: 1, label: "V1", x: 475, y: 92 },
	{ id: 2, label: "V2", x: 310, y: 292 },
];

const FLOYD_EDGES: DirectedEdge[] = [
	{ id: "f-0-1", from: 0, to: 1, weight: 6, curveOffset: -26, labelT: 0.5 },
	{ id: "f-1-0", from: 1, to: 0, weight: 10, curveOffset: -26, labelT: 0.5 },
	{ id: "f-0-2", from: 0, to: 2, weight: 13, curveOffset: 26, labelT: 0.5 },
	{ id: "f-2-0", from: 2, to: 0, weight: 5, curveOffset: 26, labelT: 0.5 },
	{ id: "f-1-2", from: 1, to: 2, weight: 4, curveOffset: 0, labelT: 0.5 },
];

interface FloydStep {
	k: number; // -1, 0, 1, 2
	label: string;
	matrix: Array<Array<number | null>>;
	pathMat: number[][];
	updatedCell: [number, number] | null;
	activeEdges: string[];
	formulaDetail: string;
}

const FLOYD_STEPS: FloydStep[] = [
	{
		k: -1,
		label: "A^(-1) 初始邻接矩阵",
		matrix: [
			[0, 6, 13],
			[10, 0, 4],
			[5, null, 0],
		],
		pathMat: [
			[-1, -1, -1],
			[-1, -1, -1],
			[-1, -1, -1],
		],
		updatedCell: null,
		activeEdges: [],
		formulaDetail: "尚不允许任何中转顶点，仅填入直接有向边权值（无直连记 ∞），path 全为 -1",
	},
	{
		k: 0,
		label: "A^(0) 允许 V0 中转",
		matrix: [
			[0, 6, 13],
			[10, 0, 4],
			[5, 11, 0],
		],
		pathMat: [
			[-1, -1, -1],
			[-1, -1, -1],
			[-1, 0, -1],
		],
		updatedCell: [2, 1],
		activeEdges: ["f-2-0", "f-0-1"],
		formulaDetail: "A[2][0]+A[0][1] = 5+6 = 11 < ∞ ⇒ 更新 A[2][1]=11, path[2][1]=0 (V2→V0→V1)",
	},
	{
		k: 1,
		label: "A^(1) 允许 V0, V1 中转",
		matrix: [
			[0, 6, 10],
			[10, 0, 4],
			[5, 11, 0],
		],
		pathMat: [
			[-1, -1, 1],
			[-1, -1, -1],
			[-1, 0, -1],
		],
		updatedCell: [0, 2],
		activeEdges: ["f-0-1", "f-1-2"],
		formulaDetail: "A[0][1]+A[1][2] = 6+4 = 10 < 13 ⇒ 更新 A[0][2]=10, path[0][2]=1 (V0→V1→V2)",
	},
	{
		k: 2,
		label: "A^(2) 允许 V0, V1, V2 中转",
		matrix: [
			[0, 6, 10],
			[9, 0, 4],
			[5, 11, 0],
		],
		pathMat: [
			[-1, -1, 1],
			[2, -1, -1],
			[-1, 0, -1],
		],
		updatedCell: [1, 0],
		activeEdges: ["f-1-2", "f-2-0"],
		formulaDetail: "A[1][2]+A[2][0] = 4+5 = 9 < 10 ⇒ 更新 A[1][0]=9, path[1][0]=2 (V1→V2→V0)",
	},
];

// ============================================================================
// UTILITY HELPERS
// ============================================================================
function formatTime(frame: number): string {
	const totalSec = Math.floor(frame / VIDEO_FPS);
	const m = Math.floor(totalSec / 60);
	const s = totalSec % 60;
	return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function fmtDist(v: number | null): string {
	return v === null ? "∞" : String(v);
}

// Compute quadratic Bezier path + label point between two circle nodes (radius r)
function computeEdgeGeometry(
	from: NodePos,
	to: NodePos,
	curveOffset = 0,
	labelT = 0.5,
	nodeRadius = 24,
): { pathD: string; lx: number; ly: number } {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const len = Math.hypot(dx, dy) || 1;
	const ux = dx / len;
	const uy = dy / len;
	// perpendicular unit vector
	const px = -uy;
	const py = ux;

	const mx = (from.x + to.x) / 2 + px * curveOffset;
	const my = (from.y + to.y) / 2 + py * curveOffset;

	// Tangent directions at start and end for trimming to node circle boundary
	const sdx = mx - from.x;
	const sdy = my - from.y;
	const slen = Math.hypot(sdx, sdy) || 1;
	const sx = from.x + (sdx / slen) * (nodeRadius + 2);
	const sy = from.y + (sdy / slen) * (nodeRadius + 2);

	const edx = to.x - mx;
	const edy = to.y - my;
	const elen = Math.hypot(edx, edy) || 1;
	const ex = to.x - (edx / elen) * (nodeRadius + 7);
	const ey = to.y - (edy / elen) * (nodeRadius + 7);

	const t = labelT;
	const omt = 1 - t;
	const lx = omt * omt * sx + 2 * omt * t * mx + t * t * ex;
	const ly = omt * omt * sy + 2 * omt * t * my + t * t * ey;

	const pathD =
		curveOffset === 0
			? `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`
			: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;

	return { pathD, lx, ly };
}

// ============================================================================
// SHARED UI PRIMITIVES
// ============================================================================
const Badge: React.FC<{
	text: string;
	color: string;
	bg: string;
	mono?: boolean;
}> = ({ text, color, bg, mono = false }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			padding: "3px 9px",
			borderRadius: 6,
			fontSize: 11.5,
			fontWeight: 800,
			color,
			background: bg,
			border: `1px solid ${color}40`,
			fontFamily: mono ? FONT_MONO : FONT_SANS,
			whiteSpace: "nowrap",
			flexShrink: 0,
		}}
	>
		{text}
	</span>
);

const Card: React.FC<{
	children: React.ReactNode;
	style?: React.CSSProperties;
	accentLeft?: string;
}> = ({ children, style, accentLeft }) => (
	<div
		style={{
			background: C.card,
			border: `1.5px solid ${C.border}`,
			borderLeft: accentLeft ? `4px solid ${accentLeft}` : `1.5px solid ${C.border}`,
			borderRadius: 12,
			padding: "12px 14px",
			boxSizing: "border-box",
			...style,
		}}
	>
		{children}
	</div>
);

// ============================================================================
// REUSABLE DIRECTED WEIGHTED SVG GRAPH (DIJKSTRA 5-NODE)
// ============================================================================
const DijkstraGraphSvg: React.FC<{
	step: DijkstraStep;
	frame: number;
	highlightFinalPath?: boolean;
}> = ({ step, frame, highlightFinalPath = false }) => {
	const pulse = 0.5 + 0.5 * Math.sin(frame * 0.24);
	const shortestPathEdges = new Set<string>(["0-4", "4-1", "1-2"]);

	return (
		<svg
			width="100%"
			viewBox="0 0 640 375"
			style={{ display: "block", overflow: "visible" }}
		>
			<defs>
				<marker
					id="arrow-default"
					viewBox="0 0 10 10"
					refX="7"
					refY="5"
					markerWidth="6.5"
					markerHeight="6.5"
					orient="auto-start-reverse"
				>
					<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={C.borderStrong} />
				</marker>
				<marker
					id="arrow-amber"
					viewBox="0 0 10 10"
					refX="7"
					refY="5"
					markerWidth="7"
					markerHeight="7"
					orient="auto-start-reverse"
				>
					<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={C.amber} />
				</marker>
				<marker
					id="arrow-emerald"
					viewBox="0 0 10 10"
					refX="7"
					refY="5"
					markerWidth="7"
					markerHeight="7"
					orient="auto-start-reverse"
				>
					<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={C.emerald} />
				</marker>
			</defs>

			{/* Subtle canvas backdrop */}
			<rect
				x={8}
				y={8}
				width={624}
				height={359}
				rx={10}
				fill="#FFFFFF"
				stroke={C.border}
				strokeWidth={1.2}
			/>

			{/* Directed Edges */}
			{DIJKSTRA_EDGES.map((e) => {
				const fromNode = DIJKSTRA_NODES[e.from];
				const toNode = DIJKSTRA_NODES[e.to];
				const { pathD, lx, ly } = computeEdgeGeometry(
					fromNode,
					toNode,
					e.curveOffset ?? 0,
					e.labelT ?? 0.5,
					25,
				);
				const isRelaxed = step.relaxedEdges.includes(e.id);
				const isPathTree =
					highlightFinalPath && shortestPathEdges.has(e.id);

				let strokeCol: string = C.borderStrong;
				let strokeW = 2;
				let markerEnd = "url(#arrow-default)";
				let pillBg: string = C.bg;
				let pillText: string = C.textSecondary;

				if (isPathTree) {
					strokeCol = C.emerald;
					strokeW = 3.6;
					markerEnd = "url(#arrow-emerald)";
					pillBg = C.emeraldBg;
					pillText = C.emeraldDark;
				} else if (isRelaxed) {
					strokeCol = C.amber;
					strokeW = 3.4;
					markerEnd = "url(#arrow-amber)";
					pillBg = C.amberBg;
					pillText = C.amberDark;
				}

				return (
					<g key={e.id}>
						{(isRelaxed || isPathTree) && (
							<path
								d={pathD}
								fill="none"
								stroke={strokeCol}
								strokeWidth={strokeW + 5}
								opacity={0.18 + pulse * 0.14}
								strokeLinecap="round"
							/>
						)}
						<path
							d={pathD}
							fill="none"
							stroke={strokeCol}
							strokeWidth={strokeW}
							markerEnd={markerEnd}
							strokeLinecap="round"
						/>
						<rect
							x={lx - 13}
							y={ly - 10}
							width={26}
							height={20}
							rx={6}
							fill={pillBg}
							stroke={strokeCol}
							strokeWidth={1.2}
						/>
						<text
							x={lx}
							y={ly + 4}
							textAnchor="middle"
							fontSize={11}
							fontWeight={800}
							fontFamily={FONT_MONO}
							fill={pillText}
						>
							{e.weight}
						</text>
					</g>
				);
			})}

			{/* Vertices */}
			{DIJKSTRA_NODES.map((n) => {
				const isPicked = step.pickedNode === n.id;
				const isFinal = step.finalArr[n.id];
				const isUpdated = step.updatedNodes.includes(n.id);
				const distVal = step.distArr[n.id];

				let fillCol: string = C.bg;
				let strokeCol: string = C.borderStrong;
				let textCol: string = C.textPrimary;

				if (isPicked) {
					fillCol = C.emerald;
					strokeCol = C.emeraldDark;
					textCol = "#FFFFFF";
				} else if (isFinal) {
					fillCol = C.emeraldBg;
					strokeCol = C.emerald;
					textCol = C.emeraldDark;
				} else if (isUpdated) {
					fillCol = C.amberBg;
					strokeCol = C.amber;
					textCol = C.amberDark;
				}

				return (
					<g key={n.id}>
						{isPicked && (
							<circle
								cx={n.x}
								cy={n.y}
								r={29 + pulse * 6}
								fill={C.emerald}
								opacity={0.22 * (1 - pulse * 0.35)}
							/>
						)}
						<circle
							cx={n.x}
							cy={n.y}
							r={25}
							fill={fillCol}
							stroke={strokeCol}
							strokeWidth={isPicked || isFinal ? 3 : 2}
						/>
						<text
							x={n.x}
							y={n.y + 5}
							textAnchor="middle"
							fontSize={14}
							fontWeight={900}
							fontFamily={FONT_MONO}
							fill={textCol}
						>
							{n.label}
						</text>

						{/* Live dist badge above/below vertex */}
						<rect
							x={n.x - 24}
							y={n.y < 150 ? n.y - 47 : n.y + 29}
							width={48}
							height={18}
							rx={5}
							fill={isFinal ? C.emeraldBg : isUpdated ? C.amberBg : C.cardAlt}
							stroke={isFinal ? C.emerald : isUpdated ? C.amber : C.border}
							strokeWidth={1.1}
						/>
						<text
							x={n.x}
							y={(n.y < 150 ? n.y - 47 : n.y + 29) + 12.5}
							textAnchor="middle"
							fontSize={10.5}
							fontWeight={800}
							fontFamily={FONT_MONO}
							fill={isFinal ? C.emeraldDark : isUpdated ? C.amberDark : C.textSecondary}
						>
							d={fmtDist(distVal)}
						</text>
					</g>
				);
			})}
		</svg>
	);
};

// ============================================================================
// CHAPTER 01: 最短路径问题与算法分类 (270 frames)
// ============================================================================
const Chapter01Classification: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();
	const card1 = spring({ frame: Math.max(0, localFrame - 8), fps, config: { damping: 16, stiffness: 120 } });
	const card2 = spring({ frame: Math.max(0, localFrame - 42), fps, config: { damping: 16, stiffness: 120 } });
	const card3 = spring({ frame: Math.max(0, localFrame - 76), fps, config: { damping: 16, stiffness: 120 } });

	const cards = [
		{
			prog: card1,
			badge: "单源 · 无权图",
			title: "BFS 广度优先搜索",
			complexity: "时间 O(|V|+|E|) 或 O(|V|²)",
			color: C.indigo,
			bg: C.indigoBg,
			desc: "边权全部为 1 时，按层扩展首次访问即最短路径，借助队列即可线性求解。",
		},
		{
			prog: card2,
			badge: "单源 · 非负权图",
			title: "Dijkstra 迪杰斯特拉算法",
			complexity: "时间 O(|V|²) / 堆优化 O(|E|log|V|)",
			color: C.emerald,
			bg: C.emeraldBg,
			desc: "贪心策略：维护 final[] / dist[] / path[]，每轮锁死当前最短顶点并松弛出边；不支持负权边。",
		},
		{
			prog: card3,
			badge: "多源 · 任意两点",
			title: "Floyd 弗洛伊德算法",
			complexity: "时间 O(|V|³) · 空间 O(|V|²)",
			color: C.sky,
			bg: C.skyBg,
			desc: "动态规划：递推矩阵 A^(k)[i][j]，依次允许 V0..Vn-1 作为中转点；支持负权边但不支持负权回路。",
		},
	];

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.25fr 1fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Graph Preview (Shows final shortest path tree V0->V4->V1->V2=9) */}
			<Card
				style={{
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					padding: "12px 14px",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						marginBottom: 4,
					}}
				>
					<span style={{ fontSize: 13.5, fontWeight: 800, color: C.textPrimary }}>
						408 经典带权有向图示例（源点 V0 → V2 最短路 = 9）
					</span>
					<Badge text="V0 → V4 → V1 → V2" color={C.emerald} bg={C.emeraldBg} mono />
				</div>

				<DijkstraGraphSvg
					step={DIJKSTRA_STEPS[4]}
					frame={localFrame}
					highlightFinalPath={localFrame > 80}
				/>

				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						gap: 18,
						fontSize: 11,
						fontWeight: 700,
						color: C.textSecondary,
						paddingTop: 4,
					}}
				>
					<span>• 边数少≠路径短：直达 V0→V1→V2 = 11，绕行 V0→V4→V1→V2 = 9</span>
				</div>
			</Card>

			{/* RIGHT: Three Algorithm Taxonomy Cards */}
			<div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
				{cards.map((c) => (
					<Card
						key={c.title}
						accentLeft={c.color}
						style={{
							flex: 1,
							opacity: c.prog,
							transform: `translateY(${(1 - c.prog) * 14}px)`,
							display: "flex",
							flexDirection: "column",
							justifyContent: "center",
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								marginBottom: 5,
								gap: 8,
							}}
						>
							<span style={{ fontSize: 14, fontWeight: 900, color: C.textPrimary }}>
								{c.title}
							</span>
							<Badge text={c.badge} color={c.color} bg={c.bg} />
						</div>
						<div
							style={{
								fontSize: 11.5,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								color: c.color,
								marginBottom: 4,
							}}
						>
							{c.complexity}
						</div>
						<div style={{ fontSize: 11.5, color: C.textSecondary, lineHeight: 1.5 }}>
							{c.desc}
						</div>
					</Card>
				))}
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 02: Dijkstra 单源贪心松弛（dist/path 同步） (450 frames)
// ============================================================================
const Chapter02Dijkstra: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	// 5 steps across 450 frames: 90 frames per step
	const stepIdx = Math.min(4, Math.floor(localFrame / 90));
	const step = DIJKSTRA_STEPS[stepIdx];
	const isComplete = stepIdx === 4;

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.28fr 1fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Animated Directed SVG Graph */}
			<Card
				style={{
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					padding: "12px 14px",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						marginBottom: 4,
					}}
				>
					<span style={{ fontSize: 13.5, fontWeight: 800, color: C.textPrimary }}>
						{step.title}
					</span>
					<Badge
						text={`Round ${step.round} / 4`}
						color={C.emerald}
						bg={C.emeraldBg}
						mono
					/>
				</div>

				<DijkstraGraphSvg
					step={step}
					frame={localFrame}
					highlightFinalPath={isComplete}
				/>

				{/* Legend */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						gap: 16,
						fontSize: 10.5,
						fontWeight: 700,
						color: C.textSecondary,
						paddingTop: 4,
					}}
				>
					<span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
						<span style={{ width: 10, height: 10, borderRadius: "50%", background: C.emerald, display: "inline-block" }} />
						当前选定 / 已确定 (final=T)
					</span>
					<span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
						<span style={{ width: 14, height: 3, background: C.amber, display: "inline-block" }} />
						本轮松弛更新边
					</span>
					<span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
						<span style={{ width: 10, height: 10, borderRadius: "50%", background: C.amberBg, border: `1.5px solid ${C.amber}`, display: "inline-block" }} />
						dist/path 刷新顶点
					</span>
				</div>
			</Card>

			{/* RIGHT: Live final[] / dist[] / path[] Table + Relaxation Log + Path Backtrack */}
			<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
				{/* Live Arrays Table */}
				<Card accentLeft={C.emerald} style={{ padding: "10px 12px" }}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 7,
						}}
					>
						<span style={{ fontSize: 12.5, fontWeight: 800, color: C.textPrimary }}>
							实时数组状态：final[] · dist[] · path[]
						</span>
						<Badge text="源点 V0" color={C.indigo} bg={C.indigoBg} mono />
					</div>

					<table
						style={{
							width: "100%",
							borderCollapse: "collapse",
							fontFamily: FONT_MONO,
							fontSize: 12,
							textAlign: "center",
						}}
					>
						<thead>
							<tr style={{ background: C.cardAlt, color: C.textSecondary }}>
								<th style={{ padding: "5px 6px", border: `1px solid ${C.border}`, textAlign: "left" }}>
									数组 \ 顶点
								</th>
								{DIJKSTRA_NODES.map((n) => {
									const isPick = step.pickedNode === n.id;
									return (
										<th
											key={n.id}
											style={{
												padding: "5px 6px",
												border: `1px solid ${C.border}`,
												background: isPick ? C.emerald : C.cardAlt,
												color: isPick ? "#FFFFFF" : C.textPrimary,
												fontWeight: 900,
											}}
										>
											{n.label}
										</th>
									);
								})}
							</tr>
						</thead>
						<tbody>
							{/* final[] */}
							<tr>
								<td style={{ padding: "6px", border: `1px solid ${C.border}`, fontWeight: 800, textAlign: "left", background: C.bg }}>
									final[]
								</td>
								{step.finalArr.map((f, idx) => (
									<td
										key={`f-${idx}`}
										style={{
											padding: "6px",
											border: `1px solid ${C.border}`,
											fontWeight: 900,
											background: f ? C.emeraldBg : C.bg,
											color: f ? C.emeraldDark : C.textMuted,
										}}
									>
										{f ? "T" : "F"}
									</td>
								))}
							</tr>
							{/* dist[] */}
							<tr>
								<td style={{ padding: "6px", border: `1px solid ${C.border}`, fontWeight: 800, textAlign: "left", background: C.bg }}>
									dist[]
								</td>
								{step.distArr.map((d, idx) => {
									const isUpd = step.updatedNodes.includes(idx);
									let cellBg: string = C.bg;
									let cellCol: string = C.textPrimary;
									if (isUpd) {
										cellBg = C.amberBg;
										cellCol = C.amberDark;
									} else if (step.finalArr[idx]) {
										cellBg = C.emeraldBg;
										cellCol = C.emeraldDark;
									}
									return (
										<td
											key={`d-${idx}`}
											style={{
												padding: "6px",
												border: `1px solid ${C.border}`,
												fontWeight: 900,
												background: cellBg,
												color: cellCol,
											}}
										>
											{fmtDist(d)}
										</td>
									);
								})}
							</tr>
							{/* path[] */}
							<tr>
								<td style={{ padding: "6px", border: `1px solid ${C.border}`, fontWeight: 800, textAlign: "left", background: C.bg }}>
									path[]
								</td>
								{step.pathArr.map((p, idx) => {
									const isUpd = step.updatedNodes.includes(idx);
									return (
										<td
											key={`p-${idx}`}
											style={{
												padding: "6px",
												border: `1px solid ${C.border}`,
												fontWeight: 800,
												background: isUpd ? C.amberBg : C.bg,
												color: isUpd ? C.amberDark : C.textSecondary,
											}}
										>
											{p}
										</td>
									);
								})}
							</tr>
						</tbody>
					</table>
				</Card>

				{/* Current Round Explanation */}
				<Card accentLeft={C.amber} style={{ padding: "10px 12px" }}>
					<div style={{ fontSize: 12, fontWeight: 800, color: C.amberDark, marginBottom: 4 }}>
						本轮松弛动作解析
					</div>
					<div style={{ fontSize: 11.8, fontWeight: 700, color: C.textPrimary, lineHeight: 1.55 }}>
						{step.explanation}
					</div>
				</Card>

				{/* Round Timeline + Shortest Path Reconstruction */}
				<Card accentLeft={C.indigo} style={{ flex: 1, padding: "10px 12px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
					<div style={{ fontSize: 12, fontWeight: 800, color: C.indigoDark, marginBottom: 5 }}>
						顶点入集顺序（408 手算必考序列）
					</div>
					<div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
						{[
							{ label: "V0(0)", r: 0 },
							{ label: "V4(5)", r: 1 },
							{ label: "V3(7)", r: 2 },
							{ label: "V1(8)", r: 3 },
							{ label: "V2(9)", r: 4 },
						].map((item, idx) => {
							const active = stepIdx >= item.r;
							const current = stepIdx === item.r;
							return (
								<React.Fragment key={item.label}>
									<span
										style={{
											padding: "4px 8px",
											borderRadius: 7,
											fontFamily: FONT_MONO,
											fontSize: 11.5,
											fontWeight: 900,
											background: current ? C.emerald : active ? C.emeraldBg : C.cardAlt,
											color: current ? "#FFFFFF" : active ? C.emeraldDark : C.textMuted,
											border: `1.5px solid ${active ? C.emerald : C.border}`,
										}}
									>
										{item.label}
									</span>
									{idx < 4 && (
										<span style={{ color: C.textMuted, fontWeight: 800, fontSize: 11 }}>→</span>
									)}
								</React.Fragment>
							);
						})}
					</div>

					<div
						style={{
							marginTop: 8,
							padding: "7px 10px",
							borderRadius: 8,
							background: isComplete ? C.emeraldBg : C.bg,
							border: `1px solid ${isComplete ? C.emerald : C.border}`,
							fontSize: 11.5,
							fontWeight: 800,
							color: isComplete ? C.emeraldDark : C.textSecondary,
							fontFamily: FONT_MONO,
						}}
					>
						{isComplete
							? "✓ V0→V2 逆推: path[2]=1 → path[1]=4 → path[4]=0 ⇒ V0→V4→V1→V2 (5+3+1=9)"
							: "提示：松弛成功必须同步修改 dist[v] 与 path[v]，不可遗漏前驱！"}
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 03: Floyd 多源动态规划（A^(k) 矩阵递推） (420 frames)
// ============================================================================
const Chapter03Floyd: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	// 4 steps across 420 frames: 105 frames per step (A^-1, A^0, A^1, A^2)
	const stepIdx = Math.min(3, Math.floor(localFrame / 105));
	const step = FLOYD_STEPS[stepIdx];
	const pulse = 0.5 + 0.5 * Math.sin(localFrame * 0.24);

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.12fr 1fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Compact 3-Vertex Directed Graph SVG */}
			<Card
				style={{
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					padding: "12px 14px",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						marginBottom: 4,
					}}
				>
					<span style={{ fontSize: 13.5, fontWeight: 800, color: C.textPrimary }}>
						Floyd 3 顶点有向图演示（枢轴中转点 k = {step.k < 0 ? "无" : `V${step.k}`}）
					</span>
					<Badge text={step.label} color={C.sky} bg={C.skyBg} mono />
				</div>

				<svg
					width="100%"
					viewBox="0 0 620 365"
					style={{ display: "block", overflow: "visible" }}
				>
					<defs>
						<marker
							id="floyd-arr-def"
							viewBox="0 0 10 10"
							refX="7"
							refY="5"
							markerWidth="6.5"
							markerHeight="6.5"
							orient="auto-start-reverse"
						>
							<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={C.borderStrong} />
						</marker>
						<marker
							id="floyd-arr-sky"
							viewBox="0 0 10 10"
							refX="7"
							refY="5"
							markerWidth="7"
							markerHeight="7"
							orient="auto-start-reverse"
						>
							<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={C.sky} />
						</marker>
					</defs>

					<rect
						x={8}
						y={8}
						width={604}
						height={349}
						rx={10}
						fill="#FFFFFF"
						stroke={C.border}
						strokeWidth={1.2}
					/>

					{/* Edges */}
					{FLOYD_EDGES.map((e) => {
						const fromN = FLOYD_NODES[e.from];
						const toN = FLOYD_NODES[e.to];
						const { pathD, lx, ly } = computeEdgeGeometry(
							fromN,
							toN,
							e.curveOffset ?? 0,
							e.labelT ?? 0.5,
							28,
						);
						const isActive = step.activeEdges.includes(e.id);
						const strokeCol: string = isActive ? C.sky : C.borderStrong;

						return (
							<g key={e.id}>
								{isActive && (
									<path
										d={pathD}
										fill="none"
										stroke={C.sky}
										strokeWidth={9}
										opacity={0.18 + pulse * 0.14}
										strokeLinecap="round"
									/>
								)}
								<path
									d={pathD}
									fill="none"
									stroke={strokeCol}
									strokeWidth={isActive ? 3.5 : 2.2}
									markerEnd={isActive ? "url(#floyd-arr-sky)" : "url(#floyd-arr-def)"}
									strokeLinecap="round"
								/>
								<rect
									x={lx - 15}
									y={ly - 11}
									width={30}
									height={22}
									rx={6}
									fill={isActive ? C.skyBg : C.bg}
									stroke={strokeCol}
									strokeWidth={1.3}
								/>
								<text
									x={lx}
									y={ly + 4}
									textAnchor="middle"
									fontSize={12}
									fontWeight={900}
									fontFamily={FONT_MONO}
									fill={isActive ? C.skyDark : C.textSecondary}
								>
									{e.weight}
								</text>
							</g>
						);
					})}

					{/* Nodes */}
					{FLOYD_NODES.map((n) => {
						const isPivot = step.k === n.id;
						let fillCol: string = C.bg;
						let strokeCol: string = C.borderStrong;
						let textCol: string = C.textPrimary;
						if (isPivot) {
							fillCol = C.sky;
							strokeCol = C.skyDark;
							textCol = "#FFFFFF";
						}

						return (
							<g key={n.id}>
								{isPivot && (
									<circle
										cx={n.x}
										cy={n.y}
										r={34 + pulse * 6}
										fill={C.sky}
										opacity={0.22}
									/>
								)}
								<circle
									cx={n.x}
									cy={n.y}
									r={28}
									fill={fillCol}
									stroke={strokeCol}
									strokeWidth={isPivot ? 3.2 : 2.2}
								/>
								<text
									x={n.x}
									y={n.y + 5}
									textAnchor="middle"
									fontSize={15}
									fontWeight={900}
									fontFamily={FONT_MONO}
									fill={textCol}
								>
									{n.label}
								</text>
								{isPivot && (
									<g>
										<rect
											x={n.x - 36}
											y={n.y + 33}
											width={72}
											height={18}
											rx={5}
											fill={C.skyBg}
											stroke={C.sky}
											strokeWidth={1.1}
										/>
										<text
											x={n.x}
											y={n.y + 45.5}
											textAnchor="middle"
											fontSize={10}
											fontWeight={800}
											fill={C.skyDark}
										>
											中转点 k={n.id}
										</text>
									</g>
								)}
							</g>
						);
					})}
				</svg>

				<div
					style={{
						fontSize: 11,
						fontWeight: 700,
						color: C.textSecondary,
						textAlign: "center",
						paddingTop: 4,
					}}
				>
					蓝色高亮边为本轮经中转点 <span style={{ fontFamily: FONT_MONO, color: C.skyDark }}>V{Math.max(0, step.k)}</span> 形成更短松弛的路径
				</div>
			</Card>

			{/* RIGHT: Live A^(k) & path^(k) Matrices + Pivot Explanation */}
			<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
				{/* Step selector pills */}
				<div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7 }}>
					{FLOYD_STEPS.map((fs, i) => {
						const active = i === stepIdx;
						const done = i < stepIdx;
						let bg: string = C.card;
						let col: string = C.textMuted;
						let bdr: string = C.border;
						if (active) {
							bg = C.skyBg;
							col = C.skyDark;
							bdr = C.sky;
						} else if (done) {
							bg = C.cardAlt;
							col = C.textSecondary;
						}
						return (
							<div
								key={fs.k}
								style={{
									background: bg,
									color: col,
									border: `1.5px solid ${bdr}`,
									borderRadius: 8,
									padding: "5px 6px",
									textAlign: "center",
									fontFamily: FONT_MONO,
									fontSize: 11.5,
									fontWeight: 900,
								}}
							>
								A^({fs.k})
							</div>
						);
					})}
				</div>

				{/* A^(k) and path^(k) side by side */}
				<div style={{ display: "grid", gridTemplateColumns: "1.15fr 1fr", gap: 10 }}>
					{/* Distance Matrix A^(k) */}
					<Card accentLeft={C.sky} style={{ padding: "10px 12px" }}>
						<div style={{ fontSize: 12, fontWeight: 800, color: C.skyDark, marginBottom: 6 }}>
							距离矩阵 A^({step.k})
						</div>
						<table
							style={{
								width: "100%",
								borderCollapse: "collapse",
								fontFamily: FONT_MONO,
								fontSize: 13,
								textAlign: "center",
							}}
						>
							<thead>
								<tr style={{ background: C.cardAlt }}>
									<th style={{ padding: "5px", border: `1px solid ${C.border}`, color: C.textMuted }}>i\j</th>
									{[0, 1, 2].map((c) => (
										<th
											key={`ch-${c}`}
											style={{
												padding: "5px",
												border: `1px solid ${C.border}`,
												background: step.k === c ? C.skyBg : C.cardAlt,
												color: step.k === c ? C.skyDark : C.textPrimary,
											}}
										>
											V{c}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{step.matrix.map((row, r) => (
									<tr key={`r-${r}`}>
										<td
											style={{
												padding: "6px 5px",
												border: `1px solid ${C.border}`,
												fontWeight: 800,
												background: step.k === r ? C.skyBg : C.cardAlt,
												color: step.k === r ? C.skyDark : C.textPrimary,
											}}
										>
											V{r}
										</td>
										{row.map((val, c) => {
											const isUpd =
												step.updatedCell !== null &&
												step.updatedCell[0] === r &&
												step.updatedCell[1] === c;
											const isPivotLine = step.k >= 0 && (r === step.k || c === step.k);
											let bg: string = C.bg;
											let col: string = C.textPrimary;
											if (isUpd) {
												bg = C.amberBg;
												col = C.amberDark;
											} else if (isPivotLine) {
												bg = C.skyBg;
												col = C.skyDark;
											}
											return (
												<td
													key={`c-${r}-${c}`}
													style={{
														padding: "6px 5px",
														border: `1px solid ${isUpd ? C.amber : C.border}`,
														fontWeight: isUpd ? 900 : 700,
														background: bg,
														color: col,
													}}
												>
													{fmtDist(val)}
												</td>
											);
										})}
									</tr>
								))}
							</tbody>
						</table>
					</Card>

					{/* Path Matrix path^(k) */}
					<Card accentLeft={C.indigo} style={{ padding: "10px 12px" }}>
						<div style={{ fontSize: 12, fontWeight: 800, color: C.indigoDark, marginBottom: 6 }}>
							中转矩阵 path^({step.k})
						</div>
						<table
							style={{
								width: "100%",
								borderCollapse: "collapse",
								fontFamily: FONT_MONO,
								fontSize: 13,
								textAlign: "center",
							}}
						>
							<thead>
								<tr style={{ background: C.cardAlt }}>
									<th style={{ padding: "5px", border: `1px solid ${C.border}`, color: C.textMuted }}>i\j</th>
									{[0, 1, 2].map((c) => (
										<th key={`ph-${c}`} style={{ padding: "5px", border: `1px solid ${C.border}` }}>
											V{c}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{step.pathMat.map((row, r) => (
									<tr key={`pr-${r}`}>
										<td style={{ padding: "6px 5px", border: `1px solid ${C.border}`, fontWeight: 800, background: C.cardAlt }}>
											V{r}
										</td>
										{row.map((val, c) => {
											const isUpd =
												step.updatedCell !== null &&
												step.updatedCell[0] === r &&
												step.updatedCell[1] === c;
											return (
												<td
													key={`pc-${r}-${c}`}
													style={{
														padding: "6px 5px",
														border: `1px solid ${isUpd ? C.amber : C.border}`,
														fontWeight: isUpd ? 900 : 700,
														background: isUpd ? C.amberBg : C.bg,
														color: isUpd ? C.amberDark : val >= 0 ? C.indigoDark : C.textMuted,
													}}
												>
													{val}
												</td>
											);
										})}
									</tr>
								))}
							</tbody>
						</table>
					</Card>
				</div>

				{/* Formula Detail Box */}
				<Card accentLeft={C.amber} style={{ padding: "10px 12px" }}>
					<div style={{ fontSize: 12, fontWeight: 800, color: C.amberDark, marginBottom: 4 }}>
						本轮矩阵松弛推导（蓝底 = 第 k 行/列枢轴）
					</div>
					<div style={{ fontSize: 11.8, fontWeight: 700, color: C.textPrimary, lineHeight: 1.55, fontFamily: FONT_MONO }}>
						{step.formulaDetail}
					</div>
				</Card>

				{/* Core Code Skeleton */}
				<Card accentLeft={C.sky} style={{ flex: 1, padding: "9px 12px" }}>
					<div style={{ fontSize: 12, fontWeight: 800, color: C.skyDark, marginBottom: 4 }}>
						408 必背三重循环（k 必须在最外层！）
					</div>
					<pre
						style={{
							margin: 0,
							fontFamily: FONT_MONO,
							fontSize: 11,
							lineHeight: 1.48,
							color: C.textPrimary,
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 7,
							padding: "6px 10px",
						}}
					>
{`for (int k = 0; k < n; k++)        // 中转顶点 k 放最外层!
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)
      if (A[i][k] + A[k][j] < A[i][j]) {
        A[i][j] = A[i][k] + A[k][j];  path[i][j] = k;
      }`}
					</pre>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: 负权边陷阱与 408 对比总结 (300 frames)
// ============================================================================
const Chapter04NegativeTrapSummary: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const pulse = 0.5 + 0.5 * Math.sin(localFrame * 0.25);
	const showFail = localFrame >= 65;

	const negNodes: NodePos[] = [
		{ id: 0, label: "V0", x: 95, y: 145 },
		{ id: 1, label: "V1", x: 355, y: 60 },
		{ id: 2, label: "V2", x: 355, y: 230 },
	];

	const negEdges: DirectedEdge[] = [
		{ id: "n-0-1", from: 0, to: 1, weight: 4, labelT: 0.5 },
		{ id: "n-0-2", from: 0, to: 2, weight: 5, labelT: 0.5 },
		{ id: "n-2-1", from: 2, to: 1, weight: -3, labelT: 0.5 },
	];

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.02fr 1.28fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Negative-Weight Edge Counterexample for Dijkstra */}
			<Card
				accentLeft={C.rose}
				style={{
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					padding: "12px 14px",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						marginBottom: 4,
					}}
				>
					<span style={{ fontSize: 13.5, fontWeight: 800, color: C.roseDark }}>
						反例直击：为什么 Dijkstra 不能处理负权边？
					</span>
					<Badge text="408 必考反例" color={C.rose} bg={C.roseBg} />
				</div>

				<svg width="100%" viewBox="0 0 460 285" style={{ display: "block" }}>
					<defs>
						<marker
							id="neg-arr-def"
							viewBox="0 0 10 10"
							refX="7"
							refY="5"
							markerWidth="6.5"
							markerHeight="6.5"
							orient="auto-start-reverse"
						>
							<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={C.borderStrong} />
						</marker>
						<marker
							id="neg-arr-rose"
							viewBox="0 0 10 10"
							refX="7"
							refY="5"
							markerWidth="7"
							markerHeight="7"
							orient="auto-start-reverse"
						>
							<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={C.rose} />
						</marker>
					</defs>

					<rect
						x={6}
						y={6}
						width={448}
						height={273}
						rx={10}
						fill="#FFFFFF"
						stroke={C.border}
						strokeWidth={1.2}
					/>

					{negEdges.map((e) => {
						const fn = negNodes[e.from];
						const tn = negNodes[e.to];
						const { pathD, lx, ly } = computeEdgeGeometry(fn, tn, 0, 0.5, 25);
						const isNeg = e.weight < 0;
						const col: string = isNeg && showFail ? C.rose : C.borderStrong;

						return (
							<g key={e.id}>
								{isNeg && showFail && (
									<path
										d={pathD}
										fill="none"
										stroke={C.rose}
										strokeWidth={9}
										opacity={0.2 + pulse * 0.15}
									/>
								)}
								<path
									d={pathD}
									fill="none"
									stroke={col}
									strokeWidth={isNeg ? 3.5 : 2.2}
									markerEnd={isNeg && showFail ? "url(#neg-arr-rose)" : "url(#neg-arr-def)"}
								/>
								<rect
									x={lx - 17}
									y={ly - 11}
									width={34}
									height={22}
									rx={6}
									fill={isNeg ? C.roseBg : C.bg}
									stroke={isNeg ? C.rose : C.borderStrong}
									strokeWidth={1.3}
								/>
								<text
									x={lx}
									y={ly + 4}
									textAnchor="middle"
									fontSize={12}
									fontWeight={900}
									fontFamily={FONT_MONO}
									fill={isNeg ? C.roseDark : C.textSecondary}
								>
									{e.weight}
								</text>
							</g>
						);
					})}

					{negNodes.map((n) => {
						const isLockedWrong = n.id === 1 && showFail;
						return (
							<g key={n.id}>
								<circle
									cx={n.x}
									cy={n.y}
									r={25}
									fill={isLockedWrong ? C.roseBg : n.id === 0 ? C.emeraldBg : C.bg}
									stroke={isLockedWrong ? C.rose : n.id === 0 ? C.emerald : C.borderStrong}
									strokeWidth={isLockedWrong || n.id === 0 ? 3 : 2}
								/>
								<text
									x={n.x}
									y={n.y + 5}
									textAnchor="middle"
									fontSize={14}
									fontWeight={900}
									fontFamily={FONT_MONO}
									fill={isLockedWrong ? C.roseDark : C.textPrimary}
								>
									{n.label}
								</text>
							</g>
						);
					})}

					{showFail && (
						<g>
							<rect
								x={250}
								y={14}
								width={194}
								height={20}
								rx={5}
								fill={C.roseBg}
								stroke={C.rose}
								strokeWidth={1}
							/>
							<text
								x={347}
								y={28}
								textAnchor="middle"
								fontSize={10.5}
								fontWeight={800}
								fill={C.roseDark}
							>
								V1 已被锁死为 4，无法更新为 2!
							</text>
						</g>
					)}
				</svg>

				<div
					style={{
						background: C.roseBg,
						border: `1px solid ${C.rose}45`,
						borderRadius: 9,
						padding: "8px 10px",
						fontSize: 11.5,
						color: C.textPrimary,
						lineHeight: 1.55,
					}}
				>
					<div>
						<b style={{ color: C.roseDark }}>贪心失效过程：</b>
						第 1 轮贪心锁死 <span style={{ fontFamily: FONT_MONO, fontWeight: 800 }}>dist[V1]=4</span>（设 final[1]=T）；第 2 轮访问 V2(5) 经负权边 <span style={{ fontFamily: FONT_MONO, fontWeight: 800 }}>5+(-3)=2 &lt; 4</span>，但 V1 已出队不再回退！
					</div>
				</div>
			</Card>

			{/* RIGHT: 408 Comprehensive Comparison Table + High-Freq Exam Traps */}
			<div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
				<Card accentLeft={C.indigo} style={{ padding: "11px 13px" }}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 8,
						}}
					>
						<span style={{ fontSize: 13, fontWeight: 800, color: C.textPrimary }}>
							408 最短路径三大算法全景对比表
						</span>
						<Badge text="必背对比" color={C.indigo} bg={C.indigoBg} />
					</div>

					<table
						style={{
							width: "100%",
							borderCollapse: "collapse",
							fontSize: 11.2,
						}}
					>
						<thead>
							<tr style={{ background: C.cardAlt, color: C.textSecondary }}>
								<th style={{ padding: "6px 7px", border: `1px solid ${C.border}`, textAlign: "left" }}>维度</th>
								<th style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.indigoDark }}>BFS</th>
								<th style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.emeraldDark }}>Dijkstra</th>
								<th style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.skyDark }}>Floyd</th>
							</tr>
						</thead>
						<tbody>
							<tr>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontWeight: 800 }}>问题类型</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}` }}>单源最短路</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}` }}>单源最短路</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontWeight: 700 }}>全源每对顶点</td>
							</tr>
							<tr style={{ background: C.bg }}>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontWeight: 800 }}>算法思想</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}` }}>队列按层遍历</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}` }}>贪心法</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}` }}>动态规划 DP</td>
							</tr>
							<tr>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontWeight: 800 }}>时间复杂度</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontFamily: FONT_MONO }}>O(V+E)</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontFamily: FONT_MONO }}>O(V²) / E log V</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontFamily: FONT_MONO }}>O(V³)</td>
							</tr>
							<tr style={{ background: C.bg }}>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontWeight: 800 }}>无权图</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.emeraldDark, fontWeight: 800 }}>✓ 最优</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.emeraldDark }}>✓ 可用</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.emeraldDark }}>✓ 可用</td>
							</tr>
							<tr>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontWeight: 800 }}>负权边</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.roseDark, fontWeight: 800 }}>✗ 不适用</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.roseDark, fontWeight: 800 }}>✗ 失效</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.emeraldDark, fontWeight: 800 }}>✓ 支持</td>
							</tr>
							<tr style={{ background: C.bg }}>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, fontWeight: 800 }}>负权回路</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.roseDark }}>✗</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.roseDark }}>✗</td>
								<td style={{ padding: "6px 7px", border: `1px solid ${C.border}`, color: C.roseDark, fontWeight: 800 }}>✗ 禁（对角&lt;0可判）</td>
							</tr>
						</tbody>
					</table>
				</Card>

				<Card accentLeft={C.amber} style={{ flex: 1, padding: "10px 13px" }}>
					<div style={{ fontSize: 12.5, fontWeight: 800, color: C.amberDark, marginBottom: 6 }}>
						408 考场四大高频判断题陷阱
					</div>
					<div style={{ fontSize: 11.4, color: C.textSecondary, lineHeight: 1.62 }}>
						<div>
							<b style={{ color: C.textPrimary }}>① 负权回路无最短路径：</b>
							绕回路一圈总权值为负，距离可无限趋近 −∞，所有最短路算法均无解。
						</div>
						<div>
							<b style={{ color: C.textPrimary }}>② 全源非负权对比：</b>
							对每个顶点跑一次 Dijkstra 复杂度为 <span style={{ fontFamily: FONT_MONO }}>|V|×O(V²)=O(V³)</span>，与 Floyd 同阶；稀疏图堆优化更优。
						</div>
						<div>
							<b style={{ color: C.textPrimary }}>③ 有向图与无向图：</b>
							Dijkstra 与 Floyd 均适用于有向图和无向图（无向边视为双向等权有向边）。
						</div>
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION: DsShortestPathLesson
// ============================================================================
export const DsShortestPathLesson: React.FC<DsShortestPathLessonProps> = ({
	lessonTitle = "最短路径算法（Dijkstra 单源贪心 · Floyd 多源动态规划）",
}) => {
	const frame = useCurrentFrame();

	let chapterIdx = 0;
	for (let i = 0; i < CHAPTERS.length; i++) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
		}
	}
	const chapter = CHAPTERS[chapterIdx];
	const localFrame = Math.max(0, frame - chapter.frame);
	const overallProgress = Math.min(1, frame / DURATION_IN_FRAMES);

	const stageFade = interpolate(localFrame, [0, 12], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});

	return (
		<AbsoluteFill
			style={{
				background: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
			}}
		>
			{/* TOP PROGRESS BAR (4px) */}
			<div
				style={{
					height: 4,
					width: "100%",
					background: C.cardAlt,
					flexShrink: 0,
				}}
			>
				<div
					style={{
						width: `${overallProgress * 100}%`,
						height: "100%",
						background: chapter.accent,
					}}
				/>
			</div>

			{/* BAND 1: TOP HEADER BAR (64px) */}
			<div
				style={{
					height: 64,
					padding: "0 24px",
					borderBottom: `1.5px solid ${C.border}`,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					background: C.bg,
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div
						style={{
							background: C.indigo,
							color: "#FFFFFF",
							fontWeight: 800,
							fontSize: 12.5,
							padding: "4px 10px",
							borderRadius: 7,
							letterSpacing: 0.3,
						}}
					>
						408 数据结构
					</div>
					<div
						style={{
							fontSize: 18,
							fontWeight: 800,
							color: C.textPrimary,
							letterSpacing: -0.2,
						}}
					>
						{lessonTitle}
					</div>
				</div>

				{/* Chapter Navigation Pills + Timer */}
				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					{CHAPTERS.map((ch, idx) => {
						const isActive = idx === chapterIdx;
						const isDone = idx < chapterIdx;
						let pillBg: string = C.card;
						let pillColor: string = C.textMuted;
						let pillBorder: string = C.border;
						if (isActive) {
							pillBg = ch.accentBg;
							pillColor = ch.accent;
							pillBorder = ch.accent;
						} else if (isDone) {
							pillBg = C.cardAlt;
							pillColor = C.textSecondary;
						}
						return (
							<div
								key={ch.id}
								style={{
									padding: "4px 9px",
									borderRadius: 7,
									border: `1.5px solid ${pillBorder}`,
									background: pillBg,
									color: pillColor,
									fontSize: 11.5,
									fontWeight: 800,
									fontFamily: FONT_MONO,
								}}
							>
								{ch.num}
							</div>
						);
					})}
					<div
						style={{
							marginLeft: 8,
							fontSize: 12,
							fontFamily: FONT_MONO,
							fontWeight: 700,
							color: C.textSecondary,
							background: C.cardAlt,
							padding: "4px 9px",
							borderRadius: 7,
						}}
					>
						{formatTime(frame)} / {formatTime(DURATION_IN_FRAMES)}
					</div>
				</div>
			</div>

			{/* BAND 2: DYNAMIC EXPLANATION & FORMULA CARD (72px) */}
			<div
				style={{
					height: 72,
					padding: "10px 24px 0 24px",
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div
					style={{
						height: "100%",
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderLeft: `4px solid ${chapter.accent}`,
						borderRadius: 11,
						padding: "0 16px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 14,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 10,
							minWidth: 0,
						}}
					>
						<Badge
							text={chapter.label}
							color={chapter.accent}
							bg={chapter.accentBg}
						/>
						<span
							style={{
								fontSize: 12.5,
								fontWeight: 600,
								color: C.textSecondary,
								whiteSpace: "nowrap",
								overflow: "hidden",
								textOverflow: "ellipsis",
							}}
						>
							{chapter.description}
						</span>
					</div>

					<div
						style={{
							background: chapter.accentBg,
							border: `1px solid ${chapter.accent}50`,
							color: chapter.accent,
							padding: "5px 11px",
							borderRadius: 8,
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 800,
							whiteSpace: "nowrap",
							flexShrink: 0,
						}}
					>
						{chapter.formula}
					</div>
				</div>
			</div>

			{/* BAND 3: DUAL-VIEW MAIN STAGE (flex: 1, ~536px) */}
			<div
				style={{
					flex: 1,
					padding: "12px 24px",
					opacity: stageFade,
					boxSizing: "border-box",
					minHeight: 0,
				}}
			>
				{chapterIdx === 0 && <Chapter01Classification localFrame={localFrame} />}
				{chapterIdx === 1 && <Chapter02Dijkstra localFrame={localFrame} />}
				{chapterIdx === 2 && <Chapter03Floyd localFrame={localFrame} />}
				{chapterIdx === 3 && (
					<Chapter04NegativeTrapSummary localFrame={localFrame} />
				)}
			</div>

			{/* BAND 4: BOTTOM 408 MNEMONIC FOOTER (44px) */}
			<div
				style={{
					height: 44,
					padding: "0 24px",
					borderTop: `1.5px solid ${C.border}`,
					background: C.card,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<Badge text="408 考点助记" color={chapter.accent} bg={chapter.accentBg} />
					<span
						style={{
							fontSize: 12.5,
							fontWeight: 700,
							color: C.textPrimary,
						}}
					>
						{chapter.mnemonic}
					</span>
				</div>
				<span
					style={{
						fontSize: 12,
						fontWeight: 700,
						fontFamily: FONT_MONO,
						color: C.textMuted,
						whiteSpace: "nowrap",
					}}
				>
					Aqua Blog · 408 Shortest Path (Dijkstra &amp; Floyd)
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default DsShortestPathLesson;
