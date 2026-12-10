import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	useCurrentFrame,
} from "remotion";

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const DURATION_IN_FRAMES = 1440;

export interface DsMstLessonProps extends Record<string, unknown> {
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
// AQUA BLOG 408 LIGHT ACADEMIC THEME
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

	amber: "#D97706",
	amberBg: "#FEF3C7",

	sky: "#0284C7",
	skyBg: "#E0F2FE",

	emerald: "#059669",
	emeraldBg: "#D1FAE5",

	rose: "#E11D48",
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
		id: "mst-properties",
		num: "01",
		label: "01 最小生成树性质与 408 考点",
		frame: 0,
		duration: 300,
		description:
			"连通无向加权图 G=(V,E)：6 顶点 10 条边；MST 恰含 |V|-1 = 5 条边、无环连通且总权值最小 (= 15)",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "|E_MST| = |V| - 1 = 5  ·  最小总权值 W = 15  ·  切分性质",
		mnemonic:
			"MST 必含 n-1 条边且无环；若图中存在等权边，MST 可能不唯一，但最小总权值一定唯一",
	},
	{
		id: "prim-algo",
		num: "02",
		label: "02 Prim 算法（加点法 · 适合稠密图）",
		frame: 300,
		duration: 420,
		description:
			"从 V1 出发维护已选点集 U 与最小跨切边数组 lowCost[]：依次并入 V3(1)、V6(4)、V4(2)、V2(5)、V5(3)，总权 15",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "Prim: 邻接矩阵 O(|V|²)  ·  二叉堆 O(|E| log |V|)  ·  适合稠密图",
		mnemonic:
			"Prim 加点法像滚雪球：每轮选 lowCost[] 最小的未入树顶点并入 U，再用它松弛其余邻接点",
	},
	{
		id: "kruskal-algo",
		num: "03",
		label: "03 Kruskal 算法（加边法 + 并查集判环）",
		frame: 720,
		duration: 420,
		description:
			"按边权升序扫描，并查集判环：收下 (1,3)(4,6)(2,5)(3,6)，拒绝成环边 (1,4)=5，收下 (2,3)=5 得总权 15",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "Kruskal: O(|E| log |E|)  ·  并查集判环 α(|V|)≈O(1)  ·  适合稀疏图",
		mnemonic:
			"Kruskal 加边法先排序再选边：两端点同根则必成环（跳过），不同根则合并集合，凑满 |V|-1 条边即停",
	},
	{
		id: "mst-summary",
		num: "04",
		label: "04 Prim vs Kruskal 复杂度与唯一性总结",
		frame: 1140,
		duration: 300,
		description:
			"全面对比 Prim 与 Kruskal 的策略、复杂度、数据结构与适用场景，攻克 408 真题「MST 唯一性」易错点",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "Prim O(|V|²) 稠密图  vs  Kruskal O(|E| log |E|) 稀疏图",
		mnemonic:
			"408 高频陷阱：边权互异 ⇒ MST 必唯一（充分不必要）；有等权边时 MST 仍可能唯一（如本题 W=15 唯一）",
	},
];

// ============================================================================
// VERIFIED 6-VERTEX, 10-EDGE GRAPH DATA (UNIQUE MST TOTAL WEIGHT = 15)
// ============================================================================
interface VertexNode {
	id: number;
	label: string;
	x: number;
	y: number;
}

interface GraphEdge {
	id: string;
	u: number;
	v: number;
	w: number;
	labelDx?: number;
	labelDy?: number;
}

const VERTICES: VertexNode[] = [
	{ id: 1, label: "V1", x: 370, y: 58 },
	{ id: 2, label: "V2", x: 122, y: 175 },
	{ id: 3, label: "V3", x: 370, y: 212 },
	{ id: 4, label: "V4", x: 618, y: 175 },
	{ id: 5, label: "V5", x: 196, y: 374 },
	{ id: 6, label: "V6", x: 544, y: 374 },
];

const EDGES: GraphEdge[] = [
	{ id: "1-2", u: 1, v: 2, w: 6, labelDx: -12, labelDy: -10 },
	{ id: "1-3", u: 1, v: 3, w: 1, labelDx: 15, labelDy: 0 },
	{ id: "1-4", u: 1, v: 4, w: 5, labelDx: 12, labelDy: -10 },
	{ id: "2-3", u: 2, v: 3, w: 5, labelDx: 0, labelDy: -12 },
	{ id: "3-4", u: 3, v: 4, w: 5, labelDx: 0, labelDy: -12 },
	{ id: "2-5", u: 2, v: 5, w: 3, labelDx: -16, labelDy: 4 },
	{ id: "3-5", u: 3, v: 5, w: 6, labelDx: -14, labelDy: -6 },
	{ id: "3-6", u: 3, v: 6, w: 4, labelDx: 14, labelDy: -6 },
	{ id: "4-6", u: 4, v: 6, w: 2, labelDx: 16, labelDy: 4 },
	{ id: "5-6", u: 5, v: 6, w: 6, labelDx: 0, labelDy: 16 },
];

const getVertex = (id: number): VertexNode =>
	VERTICES.find((v) => v.id === id) ?? VERTICES[0];

// ============================================================================
// HELPER UTILITIES
// ============================================================================
const fadeProgress = (localFrame: number, start: number, dur = 18): number =>
	interpolate(localFrame, [start, start + dur], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});

const formatTime = (frame: number): string => {
	const totalSec = Math.floor(frame / VIDEO_FPS);
	const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
	const ss = String(totalSec % 60).padStart(2, "0");
	return `${mm}:${ss}`;
};

// ============================================================================
// SHARED UI PRIMITIVES
// ============================================================================
const Badge: React.FC<{
	text: string;
	color: string;
	bg: string;
	fontSize?: number;
}> = ({ text, color, bg, fontSize = 11.5 }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			padding: "3px 9px",
			borderRadius: 6,
			background: bg,
			color,
			fontSize,
			fontWeight: 800,
			fontFamily: FONT_SANS,
			whiteSpace: "nowrap",
			border: `1px solid ${color}35`,
		}}
	>
		{text}
	</span>
);

const SectionHeader: React.FC<{
	title: string;
	subtitle?: string;
	accent: string;
	rightSlot?: React.ReactNode;
}> = ({ title, subtitle, accent, rightSlot }) => (
	<div
		style={{
			display: "flex",
			alignItems: "center",
			justifyContent: "space-between",
			marginBottom: 10,
			gap: 8,
		}}
	>
		<div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
			<div
				style={{
					width: 4,
					height: 16,
					borderRadius: 2,
					background: accent,
					flexShrink: 0,
				}}
			/>
			<span
				style={{
					fontSize: 13.5,
					fontWeight: 800,
					color: C.textPrimary,
					whiteSpace: "nowrap",
				}}
			>
				{title}
			</span>
			{subtitle && (
				<span
					style={{
						fontSize: 11.5,
						fontWeight: 600,
						color: C.textMuted,
						fontFamily: FONT_MONO,
						whiteSpace: "nowrap",
					}}
				>
					{subtitle}
				</span>
			)}
		</div>
		{rightSlot}
	</div>
);

// ============================================================================
// ANIMATED UNDIRECTED WEIGHTED GRAPH CANVAS
// ============================================================================
type EdgeVisualState =
	| "normal"
	| "dim"
	| "candidate"
	| "active"
	| "mst"
	| "rejected"
	| "cycle";

type VertexVisualState = "idle" | "inTree" | "active" | "cycle";

interface GraphCanvasProps {
	title: string;
	subtitle: string;
	accent: string;
	badgeText: string;
	badgeColor: string;
	badgeBg: string;
	edgeStates: Record<string, EdgeVisualState>;
	vertexStates: Record<number, VertexVisualState>;
	vertexSublabels?: Record<number, string>;
	totalWeight: number;
	edgeCount: number;
	statusBanner?: {
		text: string;
		color: string;
		bg: string;
	} | null;
	showCutLine?: boolean;
}

const GraphCanvas: React.FC<GraphCanvasProps> = ({
	title,
	subtitle,
	accent,
	badgeText,
	badgeColor,
	badgeBg,
	edgeStates,
	vertexStates,
	vertexSublabels,
	totalWeight,
	edgeCount,
	statusBanner,
	showCutLine = false,
}) => {
	return (
		<div
			style={{
				background: C.card,
				border: `1.5px solid ${C.border}`,
				borderRadius: 14,
				padding: "13px 16px",
				height: "100%",
				boxSizing: "border-box",
				display: "flex",
				flexDirection: "column",
				position: "relative",
			}}
		>
			<SectionHeader
				title={title}
				subtitle={subtitle}
				accent={accent}
				rightSlot={
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text={badgeText} color={badgeColor} bg={badgeBg} />
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 800,
								color: C.emerald,
								background: C.emeraldBg,
								border: `1px solid ${C.emerald}45`,
								padding: "3px 9px",
								borderRadius: 6,
							}}
						>
							边数 {edgeCount}/5 · W={totalWeight}
						</span>
					</div>
				}
			/>

			<div
				style={{
					flex: 1,
					position: "relative",
					background: "#FFFFFF",
					border: `1.5px solid ${C.border}`,
					borderRadius: 12,
					overflow: "hidden",
				}}
			>
				<svg
					width={740}
					height={440}
					viewBox="0 0 740 440"
					style={{ width: "100%", height: "100%" }}
				>
					{/* Subtle background dot grid */}
					<defs>
						<pattern
							id="mst-grid"
							width="28"
							height="28"
							patternUnits="userSpaceOnUse"
						>
							<circle cx="2" cy="2" r="1" fill="#E2E8F0" />
						</pattern>
					</defs>
					<rect x="0" y="0" width="740" height="440" fill="url(#mst-grid)" />

					{/* Optional Cut Property curve around V1 in Chapter 1 */}
					{showCutLine && (
						<g>
							<path
								d="M 245 18 Q 370 148 495 18"
								fill="none"
								stroke={C.indigo}
								strokeWidth={2.5}
								strokeDasharray="7 5"
							/>
							<rect
								x={252}
								y={22}
								width={64}
								height={20}
								rx={5}
								fill={C.indigoBg}
								stroke={C.indigo}
								strokeWidth={1.2}
							/>
							<text
								x={284}
								y={35.5}
								textAnchor="middle"
								fill={C.indigoDark}
								fontSize={10.5}
								fontWeight={800}
								fontFamily={FONT_MONO}
							>
								割集 S
							</text>
						</g>
					)}

					{/* EDGES */}
					{EDGES.map((e) => {
						const v1 = getVertex(e.u);
						const v2 = getVertex(e.v);
						const st = edgeStates[e.id] ?? "normal";

						let stroke: string = C.borderStrong;
						let strokeWidth = 2.4;
						let dash = "";
						let opacity = 1;
						let badgeFill: string = "#FFFFFF";
						let badgeBorder: string = C.borderStrong;
						let badgeTextCol: string = C.textSecondary;

						if (st === "dim") {
							stroke = C.border;
							strokeWidth = 1.8;
							opacity = 0.45;
							badgeBorder = C.border;
							badgeTextCol = C.textMuted;
						} else if (st === "candidate") {
							stroke = C.amber;
							strokeWidth = 3;
							dash = "6 4";
							badgeFill = C.amberBg;
							badgeBorder = C.amber;
							badgeTextCol = C.amber;
						} else if (st === "active") {
							stroke = C.sky;
							strokeWidth = 4.6;
							badgeFill = C.sky;
							badgeBorder = C.sky;
							badgeTextCol = "#FFFFFF";
						} else if (st === "mst") {
							stroke = C.emerald;
							strokeWidth = 4.6;
							badgeFill = C.emerald;
							badgeBorder = C.emerald;
							badgeTextCol = "#FFFFFF";
						} else if (st === "rejected") {
							stroke = C.rose;
							strokeWidth = 4.4;
							dash = "7 4";
							badgeFill = C.rose;
							badgeBorder = C.rose;
							badgeTextCol = "#FFFFFF";
						} else if (st === "cycle") {
							stroke = C.rose;
							strokeWidth = 3.8;
							badgeFill = C.roseBg;
							badgeBorder = C.rose;
							badgeTextCol = C.rose;
						}

						const mx = (v1.x + v2.x) / 2 + (e.labelDx ?? 0);
						const my = (v1.y + v2.y) / 2 + (e.labelDy ?? 0);

						return (
							<g key={e.id} opacity={opacity}>
								{(st === "mst" || st === "active" || st === "rejected") && (
									<line
										x1={v1.x}
										y1={v1.y}
										x2={v2.x}
										y2={v2.y}
										stroke={stroke}
										strokeWidth={10}
										strokeLinecap="round"
										opacity={0.18}
									/>
								)}
								<line
									x1={v1.x}
									y1={v1.y}
									x2={v2.x}
									y2={v2.y}
									stroke={stroke}
									strokeWidth={strokeWidth}
									strokeDasharray={dash || undefined}
									strokeLinecap="round"
								/>
								{/* Weight pill */}
								<circle
									cx={mx}
									cy={my}
									r={13.5}
									fill={badgeFill}
									stroke={badgeBorder}
									strokeWidth={1.8}
								/>
								<text
									x={mx}
									y={my + 4.5}
									textAnchor="middle"
									fill={badgeTextCol}
									fontSize={12.5}
									fontWeight={900}
									fontFamily={FONT_MONO}
								>
									{e.w}
								</text>
								{st === "rejected" && (
									<g transform={`translate(${mx + 15}, ${my - 14})`}>
										<circle cx={0} cy={0} r={9.5} fill={C.rose} />
										<text
											x={0}
											y={3.5}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={12}
											fontWeight={900}
											fontFamily={FONT_MONO}
										>
											×
										</text>
									</g>
								)}
							</g>
						);
					})}

					{/* VERTICES */}
					{VERTICES.map((v) => {
						const st = vertexStates[v.id] ?? "idle";
						let fill: string = "#FFFFFF";
						let stroke: string = C.borderStrong;
						let textCol: string = C.textPrimary;

						if (st === "inTree") {
							fill = C.emeraldBg;
							stroke = C.emerald;
							textCol = C.emerald;
						} else if (st === "active") {
							fill = C.sky;
							stroke = C.sky;
							textCol = "#FFFFFF";
						} else if (st === "cycle") {
							fill = C.roseBg;
							stroke = C.rose;
							textCol = C.rose;
						}

						const sub = vertexSublabels?.[v.id];

						return (
							<g key={v.id}>
								{st === "active" && (
									<circle
										cx={v.x}
										cy={v.y}
										r={31}
										fill={C.sky}
										opacity={0.18}
									/>
								)}
								<circle
									cx={v.x}
									cy={v.y}
									r={23}
									fill={fill}
									stroke={stroke}
									strokeWidth={2.8}
								/>
								<text
									x={v.x}
									y={v.y + 5}
									textAnchor="middle"
									fill={textCol}
									fontSize={15}
									fontWeight={900}
									fontFamily={FONT_MONO}
								>
									{v.label}
								</text>
								{sub && (
									<g transform={`translate(${v.x}, ${v.y + 34})`}>
										<rect
											x={-26}
											y={-9}
											width={52}
											height={17}
											rx={5}
											fill={C.cardAlt}
											stroke={C.border}
											strokeWidth={1}
										/>
										<text
											x={0}
											y={3}
											textAnchor="middle"
											fill={C.textSecondary}
											fontSize={9.5}
											fontWeight={800}
											fontFamily={FONT_MONO}
										>
											{sub}
										</text>
									</g>
								)}
							</g>
						);
					})}
				</svg>

				{/* STATUS BANNER AT BOTTOM OF GRAPH */}
				{statusBanner && (
					<div
						style={{
							position: "absolute",
							left: 16,
							right: 16,
							bottom: 12,
							background: statusBanner.bg,
							border: `1.5px solid ${statusBanner.color}`,
							color: statusBanner.color,
							borderRadius: 9,
							padding: "6px 12px",
							fontSize: 12,
							fontWeight: 800,
							textAlign: "center",
							boxShadow: "0 2px 6px rgba(15,23,42,0.06)",
						}}
					>
						{statusBanner.text}
					</div>
				)}
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 1: 最小生成树性质与 408 考点 (0..300)
// ============================================================================
const Chapter01Properties: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Phase 1 (0..95): Full weighted graph G=(V,E)
	// Phase 2 (95..190): Cut Property around S={V1}, crossing edges (1,2)=6, (1,3)=1, (1,4)=5 -> min (1,3)=1
	// Phase 3 (190..300): Reveal final unique MST (5 edges, W=15)

	const edgeStates: Record<string, EdgeVisualState> = {};
	const vertexStates: Record<number, VertexVisualState> = {};

	let totalWeight = 0;
	let edgeCount = 0;
	let showCutLine = false;
	let bannerText = "连通无向加权图 G=(V,E)：共 6 个顶点、10 条带权边";
	let bannerColor: string = C.indigo;
	let bannerBg: string = C.indigoBg;

	if (localFrame < 95) {
		for (const e of EDGES) edgeStates[e.id] = "normal";
		for (const v of VERTICES) vertexStates[v.id] = "idle";
	} else if (localFrame < 190) {
		showCutLine = true;
		for (const e of EDGES) edgeStates[e.id] = "dim";
		edgeStates["1-2"] = "candidate";
		edgeStates["1-4"] = "candidate";
		edgeStates["1-3"] = "mst";
		vertexStates[1] = "active";
		vertexStates[3] = "inTree";
		totalWeight = 1;
		edgeCount = 1;
		bannerText =
			"切分性质 (Cut Property)：跨割集 S={V1} 的最小权边 (V1,V3)=1 必属于某棵 MST";
		bannerColor = C.indigo;
		bannerBg = C.indigoBg;
	} else {
		const mstIds = ["1-3", "4-6", "2-5", "3-6", "2-3"];
		const revealN = Math.min(
			5,
			Math.floor((localFrame - 190) / 14) + 1,
		);
		const weights = [1, 2, 3, 4, 5];
		for (const e of EDGES) edgeStates[e.id] = "dim";
		for (let i = 0; i < revealN; i++) {
			edgeStates[mstIds[i]] = "mst";
			totalWeight += weights[i];
			edgeCount += 1;
		}
		for (const v of VERTICES) vertexStates[v.id] = "inTree";
		bannerText =
			"唯一最小生成树：恰含 |V|-1 = 5 条边，无环连通，最小总权值 W = 1+2+3+4+5 = 15";
		bannerColor = C.emerald;
		bannerBg = C.emeraldBg;
	}

	const propsCards = [
		{
			tag: "性质 1",
			title: "边数与连通性",
			desc: "包含全部 |V| 个顶点，恰有 |V|-1 条边；删去任一边则不连通，加上任一边必成环。",
			color: C.indigo,
			bg: C.indigoBg,
			t: 10,
		},
		{
			tag: "性质 2",
			title: "切分性质 (Cut Property)",
			desc: "将顶点任意划分为 S 与 V-S，连接两集合的权值最小跨切边，必定安全加入 MST。",
			color: C.sky,
			bg: C.skyBg,
			t: 85,
		},
		{
			tag: "性质 3",
			title: "唯一性与最小权值",
			desc: "若各边权值互不相同，MST 唯一；存在等权边时 MST 形态可能不唯一，但总权值一定唯一。",
			color: C.emerald,
			bg: C.emeraldBg,
			t: 175,
		},
	];

	return (
		<div style={{ display: "flex", gap: 16, height: "100%" }}>
			<div style={{ flex: "1 1 0%", minWidth: 0 }}>
				<GraphCanvas
					title="无向加权连通图 G = (V, E)"
					subtitle="|V| = 6, |E| = 10"
					accent={C.indigo}
					badgeText={
						localFrame >= 190
							? "目标 MST (W=15)"
							: localFrame >= 95
								? "切分性质演示"
								: "原始带权图"
					}
					badgeColor={localFrame >= 190 ? C.emerald : C.indigo}
					badgeBg={localFrame >= 190 ? C.emeraldBg : C.indigoBg}
					edgeStates={edgeStates}
					vertexStates={vertexStates}
					totalWeight={totalWeight}
					edgeCount={edgeCount}
					showCutLine={showCutLine}
					statusBanner={{
						text: bannerText,
						color: bannerColor,
						bg: bannerBg,
					}}
				/>
			</div>

			<div
				style={{
					width: 400,
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "13px 14px",
						flex: 1,
						display: "flex",
						flexDirection: "column",
						gap: 10,
					}}
				>
					<SectionHeader
						title="MST 核心性质与贪心基石"
						subtitle="408 必考概念"
						accent={C.indigo}
					/>
					{propsCards.map((c) => {
						const op = fadeProgress(localFrame, c.t, 18);
						return (
							<div
								key={c.tag}
								style={{
									background: "#FFFFFF",
									border: `1.5px solid ${c.color}55`,
									borderLeft: `4px solid ${c.color}`,
									borderRadius: 10,
									padding: "10px 12px",
									opacity: op,
									transform: `translateY(${(1 - op) * 8}px)`,
								}}
							>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										gap: 7,
										marginBottom: 4,
									}}
								>
									<Badge text={c.tag} color={c.color} bg={c.bg} fontSize={10.5} />
									<span
										style={{
											fontSize: 13,
											fontWeight: 800,
											color: C.textPrimary,
										}}
									>
										{c.title}
									</span>
								</div>
								<div
									style={{
										fontSize: 11.8,
										fontWeight: 600,
										color: C.textSecondary,
										lineHeight: 1.5,
									}}
								>
									{c.desc}
								</div>
							</div>
						);
					})}

					{/* Preview of the two algorithms */}
					<div
						style={{
							marginTop: "auto",
							background: C.cardAlt,
							border: `1px solid ${C.border}`,
							borderRadius: 10,
							padding: "9px 11px",
							display: "flex",
							justifyContent: "space-between",
							gap: 8,
						}}
					>
						<div style={{ flex: 1 }}>
							<div
								style={{ fontSize: 11.5, fontWeight: 800, color: C.sky }}
							>
								Prim · 加点法
							</div>
							<div
								style={{
									fontSize: 10.5,
									fontWeight: 600,
									color: C.textSecondary,
									marginTop: 2,
								}}
							>
								单棵树向外扩张，适合稠密图
							</div>
						</div>
						<div
							style={{
								width: 1,
								background: C.borderStrong,
								alignSelf: "stretch",
							}}
						/>
						<div style={{ flex: 1, paddingLeft: 4 }}>
							<div
								style={{ fontSize: 11.5, fontWeight: 800, color: C.emerald }}
							>
								Kruskal · 加边法
							</div>
							<div
								style={{
									fontSize: 10.5,
									fontWeight: 600,
									color: C.textSecondary,
									marginTop: 2,
								}}
							>
								全局选短边+判环，适合稀疏图
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 2: Prim 算法（加点法） (300..720 -> localFrame 0..420)
// ============================================================================
interface PrimStep {
	startFrame: number;
	pickedVertex: number | null;
	pickedEdge: string | null;
	treeVertices: number[];
	mstEdges: string[];
	candidateEdges: string[];
	totalWeight: number;
	lowCost: (number | "∞")[]; // index 0..5 -> V1..V6
	fromVex: string[]; // index 0..5 -> V1..V6
	updatedIdx: number[]; // 1-based vertex ids updated in this step
	banner: string;
}

const PRIM_STEPS: PrimStep[] = [
	{
		startFrame: 0,
		pickedVertex: 1,
		pickedEdge: null,
		treeVertices: [1],
		mstEdges: [],
		candidateEdges: ["1-2", "1-3", "1-4"],
		totalWeight: 0,
		lowCost: [0, 6, 1, 5, "∞", "∞"],
		fromVex: ["-", "V1", "V1", "V1", "-", "-"],
		updatedIdx: [2, 3, 4],
		banner: "初始化起点 U={V1}：扫描邻边得 lowCost[3]=1 最小！",
	},
	{
		startFrame: 65,
		pickedVertex: 3,
		pickedEdge: "1-3",
		treeVertices: [1, 3],
		mstEdges: ["1-3"],
		candidateEdges: ["2-3", "1-4", "3-5", "3-6"],
		totalWeight: 1,
		lowCost: [0, 5, 0, 5, 6, 4],
		fromVex: ["-", "V3", "V1", "V1", "V3", "V3"],
		updatedIdx: [2, 5, 6],
		banner: "第 1 步：选 (V1,V3)=1 并入 V3 (W=1)；松弛得 lowCost[6]=4 最小！",
	},
	{
		startFrame: 135,
		pickedVertex: 6,
		pickedEdge: "3-6",
		treeVertices: [1, 3, 6],
		mstEdges: ["1-3", "3-6"],
		candidateEdges: ["2-3", "4-6", "3-5"],
		totalWeight: 5,
		lowCost: [0, 5, 0, 2, 6, 0],
		fromVex: ["-", "V3", "V1", "V6", "V3", "V3"],
		updatedIdx: [4],
		banner: "第 2 步：选 (V3,V6)=4 并入 V6 (W=5)；松弛得 lowCost[4]=2 最小！",
	},
	{
		startFrame: 205,
		pickedVertex: 4,
		pickedEdge: "4-6",
		treeVertices: [1, 3, 6, 4],
		mstEdges: ["1-3", "3-6", "4-6"],
		candidateEdges: ["2-3", "3-5"],
		totalWeight: 7,
		lowCost: [0, 5, 0, 0, 6, 0],
		fromVex: ["-", "V3", "V1", "V6", "V3", "V3"],
		updatedIdx: [],
		banner: "第 3 步：选 (V6,V4)=2 并入 V4 (W=7)；剩余未入树点中 lowCost[2]=5 最小！",
	},
	{
		startFrame: 275,
		pickedVertex: 2,
		pickedEdge: "2-3",
		treeVertices: [1, 3, 6, 4, 2],
		mstEdges: ["1-3", "3-6", "4-6", "2-3"],
		candidateEdges: ["2-5"],
		totalWeight: 12,
		lowCost: [0, 0, 0, 0, 3, 0],
		fromVex: ["-", "V3", "V1", "V6", "V2", "V3"],
		updatedIdx: [5],
		banner: "第 4 步：选 (V3,V2)=5 并入 V2 (W=12)；松弛得 lowCost[5]=3 最小！",
	},
	{
		startFrame: 345,
		pickedVertex: 5,
		pickedEdge: "2-5",
		treeVertices: [1, 3, 6, 4, 2, 5],
		mstEdges: ["1-3", "3-6", "4-6", "2-3", "2-5"],
		candidateEdges: [],
		totalWeight: 15,
		lowCost: [0, 0, 0, 0, 0, 0],
		fromVex: ["-", "V3", "V1", "V6", "V2", "V3"],
		updatedIdx: [],
		banner: "第 5 步：选 (V2,V5)=3 并入 V5 → 全部 6 点入树，Prim 完工 (总权 W=15)！",
	},
];

const Chapter02Prim: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	let stepIdx = 0;
	for (let i = 0; i < PRIM_STEPS.length; i++) {
		if (localFrame >= PRIM_STEPS[i].startFrame) stepIdx = i;
	}
	const step = PRIM_STEPS[stepIdx];
	const isDone = stepIdx === PRIM_STEPS.length - 1;

	const edgeStates: Record<string, EdgeVisualState> = {};
	for (const e of EDGES) edgeStates[e.id] = "dim";
	for (const cid of step.candidateEdges) edgeStates[cid] = "candidate";
	for (const mid of step.mstEdges) edgeStates[mid] = "mst";
	if (step.pickedEdge && localFrame - step.startFrame < 32) {
		edgeStates[step.pickedEdge] = "active";
	}

	const vertexStates: Record<number, VertexVisualState> = {};
	for (const v of VERTICES) vertexStates[v.id] = "idle";
	for (const tid of step.treeVertices) vertexStates[tid] = "inTree";
	if (step.pickedVertex !== null && localFrame - step.startFrame < 35) {
		vertexStates[step.pickedVertex] = "active";
	}

	// Find next minimum non-zero lowCost for highlighting in table
	let nextMinIdx = -1;
	let nextMinVal = Infinity;
	for (let i = 0; i < 6; i++) {
		const v = step.lowCost[i];
		if (typeof v === "number" && v > 0 && v < nextMinVal) {
			nextMinVal = v;
			nextMinIdx = i;
		}
	}

	return (
		<div style={{ display: "flex", gap: 16, height: "100%" }}>
			{/* LEFT: GRAPH */}
			<div style={{ flex: "1 1 0%", minWidth: 0 }}>
				<GraphCanvas
					title="Prim 加点法动态演示"
					subtitle={`起点 V1 · 步骤 ${stepIdx}/5`}
					accent={C.sky}
					badgeText={isDone ? "Prim 完成 (W=15)" : `U = {${step.treeVertices.map((i) => `V${i}`).join(",")}}`}
					badgeColor={isDone ? C.emerald : C.sky}
					badgeBg={isDone ? C.emeraldBg : C.skyBg}
					edgeStates={edgeStates}
					vertexStates={vertexStates}
					totalWeight={step.totalWeight}
					edgeCount={step.mstEdges.length}
					statusBanner={{
						text: step.banner,
						color: isDone ? C.emerald : C.sky,
						bg: isDone ? C.emeraldBg : C.skyBg,
					}}
				/>
			</div>

			{/* RIGHT: LIVE lowCost[] TABLE + ORDER LIST */}
			<div
				style={{
					width: 405,
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 11,
				}}
			>
				{/* lowCost[] Table */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "11px 13px",
					}}
				>
					<SectionHeader
						title="实时 lowCost[] 与前驱表"
						subtitle="0 = 已入树 U"
						accent={C.sky}
					/>
					<div
						style={{
							background: "#FFFFFF",
							border: `1.5px solid ${C.border}`,
							borderRadius: 9,
							overflow: "hidden",
						}}
					>
						<div
							style={{
								display: "grid",
								gridTemplateColumns: "60px 82px 82px 1fr",
								background: C.cardAlt,
								borderBottom: `1.5px solid ${C.border}`,
								padding: "6px 10px",
								fontSize: 11,
								fontWeight: 800,
								color: C.textSecondary,
								fontFamily: FONT_MONO,
							}}
						>
							<div>顶点</div>
							<div>lowCost</div>
							<div>adjVex</div>
							<div>当前状态</div>
						</div>
						{[0, 1, 2, 3, 4, 5].map((i) => {
							const vid = i + 1;
							const cost = step.lowCost[i];
							const inU = cost === 0;
							const isNextMin = i === nextMinIdx;
							const isJustPicked = step.pickedVertex === vid;
							const isUpdated = step.updatedIdx.includes(vid);

							let rowBg: string = "#FFFFFF";
							let statusText = "未连接";
							let statusCol: string = C.textMuted;

							if (isJustPicked) {
								rowBg = C.skyBg;
								statusText = "本轮并入 U";
								statusCol = C.sky;
							} else if (inU) {
								rowBg = C.emeraldBg;
								statusText = "已在树 U 中";
								statusCol = C.emerald;
							} else if (isNextMin) {
								rowBg = C.amberBg;
								statusText = "下轮最小候选 ★";
								statusCol = C.amber;
							} else if (isUpdated) {
								rowBg = C.indigoBg;
								statusText = "距离已更新";
								statusCol = C.indigo;
							} else if (typeof cost === "number") {
								statusText = "跨切候选边";
								statusCol = C.textSecondary;
							}

							return (
								<div
									key={vid}
									style={{
										display: "grid",
										gridTemplateColumns: "60px 82px 82px 1fr",
										alignItems: "center",
										padding: "6.5px 10px",
										background: rowBg,
										borderBottom: i < 5 ? `1px solid ${C.border}` : "none",
										fontSize: 12,
									}}
								>
									<div
										style={{
											fontFamily: FONT_MONO,
											fontWeight: 900,
											color: C.textPrimary,
										}}
									>
										V{vid}
									</div>
									<div
										style={{
											fontFamily: FONT_MONO,
											fontWeight: 800,
											color: isNextMin
												? C.amber
												: inU
													? C.emerald
													: C.textPrimary,
										}}
									>
										{cost}
									</div>
									<div
										style={{
											fontFamily: FONT_MONO,
											fontWeight: 700,
											color: C.textSecondary,
										}}
									>
										{step.fromVex[i]}
									</div>
									<div
										style={{
											fontSize: 11,
											fontWeight: 800,
											color: statusCol,
										}}
									>
										{statusText}
									</div>
								</div>
							);
						})}
					</div>
				</div>

				{/* Selected Edge Sequence */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "11px 13px",
						flex: 1,
						display: "flex",
						flexDirection: "column",
					}}
				>
					<SectionHeader
						title="Prim 选边顺序"
						subtitle="累计权值 W"
						accent={C.emerald}
					/>
					<div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
						{[
							{ s: 1, edge: "(V1, V3) = 1", w: 1 },
							{ s: 2, edge: "(V3, V6) = 4", w: 5 },
							{ s: 3, edge: "(V6, V4) = 2", w: 7 },
							{ s: 4, edge: "(V3, V2) = 5", w: 12 },
							{ s: 5, edge: "(V2, V5) = 3", w: 15 },
						].map((item) => {
							const done = stepIdx >= item.s;
							const current = stepIdx === item.s;
							const borderCol: string = current
								? C.sky
								: done
									? C.emerald
									: C.border;
							const bgCol: string = current
								? C.skyBg
								: done
									? "#FFFFFF"
									: C.cardAlt;
							return (
								<div
									key={item.s}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "5px 9px",
										borderRadius: 7,
										background: bgCol,
										border: `1.5px solid ${borderCol}`,
										opacity: done ? 1 : 0.4,
										fontSize: 11.5,
										fontFamily: FONT_MONO,
										fontWeight: 800,
									}}
								>
									<span style={{ color: current ? C.sky : C.textPrimary }}>
										#{item.s} {item.edge}
									</span>
									<span style={{ color: done ? C.emerald : C.textMuted }}>
										W = {item.w}
									</span>
								</div>
							);
						})}
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 3: Kruskal 算法（加边法 + 并查集判环） (720..1140 -> localFrame 0..420)
// ============================================================================
interface KruskalStep {
	startFrame: number;
	currentEdgeIdx: number; // 0..5 in sorted list, -1 for init
	acceptedEdges: string[];
	rejectedEdge: string | null;
	cycleEdges: string[];
	cycleVertices: number[];
	parent: number[]; // index 0..5 -> V1..V6 (1-based root/parent)
	roots: number[]; // find(i) for V1..V6
	totalWeight: number;
	banner: string;
}

const KRUSKAL_QUEUE = [
	{ id: "1-3", label: "(V1, V3)", w: 1, u: 1, v: 3 },
	{ id: "4-6", label: "(V4, V6)", w: 2, u: 4, v: 6 },
	{ id: "2-5", label: "(V2, V5)", w: 3, u: 2, v: 5 },
	{ id: "3-6", label: "(V3, V6)", w: 4, u: 3, v: 6 },
	{ id: "1-4", label: "(V1, V4)", w: 5, u: 1, v: 4 },
	{ id: "2-3", label: "(V2, V3)", w: 5, u: 2, v: 3 },
];

const KRUSKAL_STEPS: KruskalStep[] = [
	{
		startFrame: 0,
		currentEdgeIdx: -1,
		acceptedEdges: [],
		rejectedEdge: null,
		cycleEdges: [],
		cycleVertices: [],
		parent: [1, 2, 3, 4, 5, 6],
		roots: [1, 2, 3, 4, 5, 6],
		totalWeight: 0,
		banner: "初始化：6 个顶点各自独立成集 (6 棵单点树)，所有边按权值升序排列",
	},
	{
		startFrame: 50,
		currentEdgeIdx: 0,
		acceptedEdges: ["1-3"],
		rejectedEdge: null,
		cycleEdges: [],
		cycleVertices: [],
		parent: [1, 2, 1, 4, 5, 6],
		roots: [1, 2, 1, 4, 5, 6],
		totalWeight: 1,
		banner: "边 1：(1,3)=1，find(1)=1 ≠ find(3)=3 → 采纳并合并 {V1,V3} (W=1)",
	},
	{
		startFrame: 110,
		currentEdgeIdx: 1,
		acceptedEdges: ["1-3", "4-6"],
		rejectedEdge: null,
		cycleEdges: [],
		cycleVertices: [],
		parent: [1, 2, 1, 4, 5, 4],
		roots: [1, 2, 1, 4, 5, 4],
		totalWeight: 3,
		banner: "边 2：(4,6)=2，find(4)=4 ≠ find(6)=6 → 采纳并合并 {V4,V6} (W=3)",
	},
	{
		startFrame: 170,
		currentEdgeIdx: 2,
		acceptedEdges: ["1-3", "4-6", "2-5"],
		rejectedEdge: null,
		cycleEdges: [],
		cycleVertices: [],
		parent: [1, 2, 1, 4, 2, 4],
		roots: [1, 2, 1, 4, 2, 4],
		totalWeight: 6,
		banner: "边 3：(2,5)=3，find(2)=2 ≠ find(5)=5 → 采纳并合并 {V2,V5} (W=6)",
	},
	{
		startFrame: 230,
		currentEdgeIdx: 3,
		acceptedEdges: ["1-3", "4-6", "2-5", "3-6"],
		rejectedEdge: null,
		cycleEdges: [],
		cycleVertices: [],
		parent: [1, 2, 1, 1, 2, 4],
		roots: [1, 2, 1, 1, 2, 1],
		totalWeight: 10,
		banner: "边 4：(3,6)=4，find(3)=1 ≠ find(6)=4 → 采纳！{1,3,4,6} 合并同根 1 (W=10)",
	},
	{
		startFrame: 290,
		currentEdgeIdx: 4,
		acceptedEdges: ["1-3", "4-6", "2-5", "3-6"],
		rejectedEdge: "1-4",
		cycleEdges: ["1-3", "3-6", "4-6"],
		cycleVertices: [1, 3, 6, 4],
		parent: [1, 2, 1, 1, 2, 4],
		roots: [1, 2, 1, 1, 2, 1],
		totalWeight: 10,
		banner: "× 边 5：(1,4)=5，find(1)=find(4)=1 同根 → 构成环 1-3-6-4，拒绝！",
	},
	{
		startFrame: 355,
		currentEdgeIdx: 5,
		acceptedEdges: ["1-3", "4-6", "2-5", "3-6", "2-3"],
		rejectedEdge: null,
		cycleEdges: [],
		cycleVertices: [],
		parent: [1, 1, 1, 1, 2, 4],
		roots: [1, 1, 1, 1, 1, 1],
		totalWeight: 15,
		banner: "✓ 边 6：(2,3)=5，find(2)=2 ≠ find(3)=1 → 采纳！集满 5 边完工 (总权 W=15)",
	},
];

const Chapter03Kruskal: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	let stepIdx = 0;
	for (let i = 0; i < KRUSKAL_STEPS.length; i++) {
		if (localFrame >= KRUSKAL_STEPS[i].startFrame) stepIdx = i;
	}
	const step = KRUSKAL_STEPS[stepIdx];
	const isRejectStep = step.rejectedEdge !== null;
	const isDone = stepIdx === KRUSKAL_STEPS.length - 1;

	const edgeStates: Record<string, EdgeVisualState> = {};
	for (const e of EDGES) edgeStates[e.id] = "dim";
	for (const aid of step.acceptedEdges) edgeStates[aid] = "mst";
	if (isRejectStep) {
		for (const cid of step.cycleEdges) edgeStates[cid] = "cycle";
		if (step.rejectedEdge) edgeStates[step.rejectedEdge] = "rejected";
	} else if (
		step.currentEdgeIdx >= 0 &&
		localFrame - step.startFrame < 26
	) {
		edgeStates[KRUSKAL_QUEUE[step.currentEdgeIdx].id] = "active";
	}

	const vertexStates: Record<number, VertexVisualState> = {};
	const vertexSublabels: Record<number, string> = {};
	for (let i = 0; i < 6; i++) {
		const vid = i + 1;
		vertexSublabels[vid] = `root=${step.roots[i]}`;
		if (step.cycleVertices.includes(vid)) {
			vertexStates[vid] = "cycle";
		} else if (step.acceptedEdges.some((eid) => eid.includes(String(vid)))) {
			vertexStates[vid] = "inTree";
		} else {
			vertexStates[vid] = "idle";
		}
	}

	return (
		<div style={{ display: "flex", gap: 16, height: "100%" }}>
			{/* LEFT: GRAPH WITH FOREST ROOTS & CYCLE DETECTION */}
			<div style={{ flex: "1 1 0%", minWidth: 0 }}>
				<GraphCanvas
					title="Kruskal 加边法与并查集判环"
					subtitle="按权升序扫描 · 实时显示各点根 root"
					accent={isRejectStep ? C.rose : C.emerald}
					badgeText={
						isRejectStep
							? "× 同根成环拒绝"
							: isDone
								? "Kruskal 完成 (W=15)"
								: `扫描第 ${Math.max(0, step.currentEdgeIdx + 1)} 条边`
					}
					badgeColor={isRejectStep ? C.rose : C.emerald}
					badgeBg={isRejectStep ? C.roseBg : C.emeraldBg}
					edgeStates={edgeStates}
					vertexStates={vertexStates}
					vertexSublabels={vertexSublabels}
					totalWeight={step.totalWeight}
					edgeCount={step.acceptedEdges.length}
					statusBanner={{
						text: step.banner,
						color: isRejectStep ? C.rose : C.emerald,
						bg: isRejectStep ? C.roseBg : C.emeraldBg,
					}}
				/>
			</div>

			{/* RIGHT: SORTED EDGE QUEUE + UNION-FIND PARENT ARRAY */}
			<div
				style={{
					width: 405,
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 11,
				}}
			>
				{/* Sorted Edge Queue */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "11px 13px",
					}}
				>
					<SectionHeader
						title="升序边队列 (Sorted Edges)"
						subtitle="依次判环"
						accent={C.emerald}
					/>
					<div style={{ display: "flex", flexDirection: "column", gap: 5.5 }}>
						{KRUSKAL_QUEUE.map((item, idx) => {
							const isCurrent = idx === step.currentEdgeIdx;
							const isVisited = idx <= step.currentEdgeIdx;
							const isRejected = item.id === "1-4" && isVisited;
							const isAccepted = !isRejected && isVisited;

							let borderCol: string = C.border;
							let bgCol: string = "#FFFFFF";
							let statusTag = "待扫描";
							let statusCol: string = C.textMuted;

							if (isRejected) {
								borderCol = C.rose;
								bgCol = C.roseBg;
								statusTag = "× 成环拒绝";
								statusCol = C.rose;
							} else if (isCurrent) {
								borderCol = C.sky;
								bgCol = C.skyBg;
								statusTag = "✓ 采纳合并";
								statusCol = C.sky;
							} else if (isAccepted) {
								borderCol = C.emerald;
								bgCol = C.emeraldBg;
								statusTag = "✓ 已采纳";
								statusCol = C.emerald;
							}

							return (
								<div
									key={item.id}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "6px 10px",
										borderRadius: 8,
										background: bgCol,
										border: `1.5px solid ${borderCol}`,
										opacity: isVisited || idx === step.currentEdgeIdx + 1 ? 1 : 0.55,
									}}
								>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 12,
											fontWeight: 800,
											color: isRejected ? C.rose : C.textPrimary,
										}}
									>
										{idx + 1}. {item.label} = {item.w}
									</span>
									<span
										style={{
											fontSize: 11,
											fontWeight: 800,
											color: statusCol,
										}}
									>
										{statusTag}
									</span>
								</div>
							);
						})}
					</div>
				</div>

				{/* Union-Find Parent Array */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "11px 13px",
						flex: 1,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<SectionHeader
						title="并查集 parent[] 数组"
						subtitle="find(u) == find(v) ⇒ 成环"
						accent={isRejectStep ? C.rose : C.indigo}
					/>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "repeat(6, 1fr)",
							gap: 6,
						}}
					>
						{[0, 1, 2, 3, 4, 5].map((i) => {
							const vid = i + 1;
							const pVal = step.parent[i];
							const rVal = step.roots[i];
							const isCycleNode = step.cycleVertices.includes(vid);
							const borderCol: string = isCycleNode
								? C.rose
								: rVal === 1 && stepIdx > 0
									? C.emerald
									: C.borderStrong;
							const bgCol: string = isCycleNode
								? C.roseBg
								: rVal === 1 && stepIdx > 0
									? C.emeraldBg
									: "#FFFFFF";
							return (
								<div
									key={vid}
									style={{
										background: bgCol,
										border: `1.5px solid ${borderCol}`,
										borderRadius: 8,
										padding: "6px 4px",
										textAlign: "center",
									}}
								>
									<div
										style={{
											fontSize: 10,
											fontWeight: 700,
											color: C.textMuted,
											fontFamily: FONT_MONO,
										}}
									>
										V{vid}
									</div>
									<div
										style={{
											fontSize: 15,
											fontWeight: 900,
											color: isCycleNode ? C.rose : C.textPrimary,
											fontFamily: FONT_MONO,
											margin: "2px 0",
										}}
									>
										{pVal}
									</div>
									<div
										style={{
											fontSize: 9.5,
											fontWeight: 800,
											color: isCycleNode ? C.rose : C.indigo,
											fontFamily: FONT_MONO,
										}}
									>
										r={rVal}
									</div>
								</div>
							);
						})}
					</div>

					<div
						style={{
							marginTop: 8,
							background: isRejectStep ? C.roseBg : C.cardAlt,
							border: `1px solid ${isRejectStep ? C.rose : C.border}`,
							borderRadius: 8,
							padding: "6px 10px",
							fontSize: 11.2,
							fontWeight: 700,
							color: isRejectStep ? C.rose : C.textSecondary,
							lineHeight: 1.4,
						}}
					>
						{isRejectStep
							? "判环触发：find(V1)=1 且 find(V4)=1，加入 (1,4) 会形成环 1-3-6-4，必须丢弃！"
							: "按秩合并 + 路径压缩后，每次 find/union 近乎 O(1)，整体瓶颈在边排序 O(|E| log |E|)。"}
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 4: Prim vs Kruskal 复杂度与唯一性总结 (1140..1440 -> localFrame 0..300)
// ============================================================================
const Chapter04Summary: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	const rows = [
		{
			dim: "核心思想",
			prim: "加点法：单棵树向外扩张",
			kruskal: "加边法：森林逐步合并成树",
		},
		{
			dim: "时间复杂度",
			prim: "O(|V|²) (朴素) / O(|E|log|V|) (堆)",
			kruskal: "O(|E| log |E|) (边排序主导)",
		},
		{
			dim: "核心结构",
			prim: "lowCost[] 数组 / 优先队列",
			kruskal: "最小堆(排序) + 并查集判环",
		},
		{
			dim: "适用图类型",
			prim: "稠密图 (|E| 接近 |V|²)",
			kruskal: "稀疏图 (|E| 远小于 |V|²)",
		},
		{
			dim: "中间形态",
			prim: "始终是一棵连通子树",
			kruskal: "多棵互不相交的子树 (森林)",
		},
		{
			dim: "本题选边序",
			prim: "(1,3)→(3,6)→(4,6)→(2,3)→(2,5)",
			kruskal: "(1,3)→(4,6)→(2,5)→(3,6)→[拒1,4]→(2,3)",
		},
	];

	const traps = [
		{
			tag: "考点 1",
			title: "MST 唯一性的充分条件",
			desc: "若连通图所有边权值互不相同，则 MST 必唯一；且 Prim 与 Kruskal 得到的树完全一致。",
			color: C.indigo,
			bg: C.indigoBg,
		},
		{
			tag: "考点 2",
			title: "有等权边 ⇒ MST 一定不唯一？错！",
			desc: "本题含 3 条权值 5 与 3 条权值 6 的边，但 (1,4) 与 (3,4) 均会成环，最终 MST 依然唯一 (W=15)！",
			color: C.rose,
			bg: C.roseBg,
		},
		{
			tag: "考点 3",
			title: "408 复杂度速记口诀",
			desc: "Prim 朴素实现不依赖边数 |E| → 稠密图首选；Kruskal 用堆排序 + 并查集 → 稀疏图首选。",
			color: C.amber,
			bg: C.amberBg,
		},
	];

	return (
		<div style={{ display: "flex", gap: 16, height: "100%" }}>
			{/* LEFT: COMPARISON TABLE */}
			<div
				style={{
					flex: "1 1 0%",
					minWidth: 0,
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 16px",
					display: "flex",
					flexDirection: "column",
				}}
			>
				<SectionHeader
					title="Prim vs Kruskal 全维度对比"
					subtitle="408 数据结构高频考点"
					accent={C.amber}
				/>
				<div
					style={{
						flex: 1,
						background: "#FFFFFF",
						border: `1.5px solid ${C.border}`,
						borderRadius: 11,
						overflow: "hidden",
						display: "flex",
						flexDirection: "column",
					}}
				>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "110px 1fr 1.15fr",
							background: C.cardAlt,
							borderBottom: `1.5px solid ${C.border}`,
							padding: "10px 12px",
							fontSize: 12.5,
							fontWeight: 800,
						}}
					>
						<div style={{ color: C.textPrimary }}>对比维度</div>
						<div style={{ color: C.sky }}>Prim 算法（加点法）</div>
						<div style={{ color: C.emerald }}>Kruskal 算法（加边法）</div>
					</div>
					<div
						style={{
							flex: 1,
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
						}}
					>
						{rows.map((r, idx) => {
							const op = fadeProgress(localFrame, 10 + idx * 14, 16);
							const rowBg: string = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
							return (
								<div
									key={r.dim}
									style={{
										display: "grid",
										gridTemplateColumns: "110px 1fr 1.15fr",
										alignItems: "center",
										padding: "11px 12px",
										background: rowBg,
										borderBottom:
											idx < rows.length - 1 ? `1px solid ${C.border}` : "none",
										opacity: op,
										transform: `translateY(${(1 - op) * 8}px)`,
										fontSize: 12,
									}}
								>
									<div style={{ fontWeight: 800, color: C.textPrimary }}>
										{r.dim}
									</div>
									<div
										style={{
											fontFamily: idx === 1 || idx === 5 ? FONT_MONO : FONT_SANS,
											fontWeight: 700,
											color: C.sky,
										}}
									>
										{r.prim}
									</div>
									<div
										style={{
											fontFamily: idx === 1 || idx === 5 ? FONT_MONO : FONT_SANS,
											fontWeight: 700,
											color: C.emerald,
										}}
									>
										{r.kruskal}
									</div>
								</div>
							);
						})}
					</div>
				</div>
			</div>

			{/* RIGHT: UNIQUENESS & 408 EXAM PITFALLS */}
			<div
				style={{
					width: 410,
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "13px 14px",
						flex: 1,
						display: "flex",
						flexDirection: "column",
						gap: 10,
					}}
				>
					<SectionHeader
						title="408 唯一性与复杂度避坑"
						subtitle="真题高频判断"
						accent={C.amber}
					/>
					{traps.map((tr, idx) => {
						const op = fadeProgress(localFrame, 40 + idx * 28, 18);
						return (
							<div
								key={tr.tag}
								style={{
									background: "#FFFFFF",
									border: `1.5px solid ${tr.color}55`,
									borderLeft: `4px solid ${tr.color}`,
									borderRadius: 10,
									padding: "10px 12px",
									opacity: op,
									transform: `translateX(${(1 - op) * 10}px)`,
								}}
							>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										gap: 7,
										marginBottom: 4,
									}}
								>
									<Badge text={tr.tag} color={tr.color} bg={tr.bg} fontSize={10.5} />
									<span
										style={{
											fontSize: 12.5,
											fontWeight: 800,
											color: C.textPrimary,
										}}
									>
										{tr.title}
									</span>
								</div>
								<div
									style={{
										fontSize: 11.5,
										fontWeight: 600,
										color: C.textSecondary,
										lineHeight: 1.48,
									}}
								>
									{tr.desc}
								</div>
							</div>
						);
					})}

					<div
						style={{
							marginTop: "auto",
							background: C.emeraldBg,
							border: `1.5px solid ${C.emerald}`,
							borderRadius: 10,
							padding: "9px 12px",
							textAlign: "center",
							fontFamily: FONT_MONO,
							fontSize: 12.5,
							fontWeight: 900,
							color: C.emerald,
						}}
					>
						本题唯一 MST 总权值 = 1 + 2 + 3 + 4 + 5 = 15
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION
// ============================================================================
export const DsMstLesson: React.FC<DsMstLessonProps> = ({
	lessonTitle = "408 数据结构 · 最小生成树（Prim 与 Kruskal）",
}) => {
	const frame = useCurrentFrame();

	let chapterIdx = 0;
	for (let i = 0; i < CHAPTERS.length; i++) {
		const ch = CHAPTERS[i];
		if (frame >= ch.frame && frame < ch.frame + ch.duration) {
			chapterIdx = i;
			break;
		}
		if (i === CHAPTERS.length - 1 && frame >= ch.frame) {
			chapterIdx = i;
		}
	}

	const chapter = CHAPTERS[chapterIdx];
	const localFrame = Math.max(0, frame - chapter.frame);
	const stageFade = fadeProgress(localFrame, 0, 12);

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
			{/* BAND 1: TOP HEADER BAR (56px) */}
			<div
				style={{
					height: 56,
					padding: "0 24px",
					borderBottom: `1.5px solid ${C.border}`,
					background: C.card,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<Badge text="408 数据结构" color={C.indigo} bg={C.indigoBg} fontSize={12} />
					<span
						style={{
							fontSize: 16.5,
							fontWeight: 900,
							color: C.textPrimary,
							letterSpacing: "-0.01em",
						}}
					>
						{lessonTitle}
					</span>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					{CHAPTERS.map((ch, idx) => {
						const isActive = idx === chapterIdx;
						const isDone = idx < chapterIdx;
						let pillBg: string = "#FFFFFF";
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
								fontSize: 12.2,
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
							fontSize: 11.2,
							fontWeight: 800,
							whiteSpace: "nowrap",
							flexShrink: 0,
						}}
					>
						{chapter.formula}
					</div>
				</div>
			</div>

			{/* BAND 3: DUAL-VIEW MAIN STAGE (flex: 1, ~548px) */}
			<div
				style={{
					flex: 1,
					padding: "12px 24px",
					opacity: stageFade,
					boxSizing: "border-box",
					minHeight: 0,
				}}
			>
				{chapterIdx === 0 && <Chapter01Properties localFrame={localFrame} />}
				{chapterIdx === 1 && <Chapter02Prim localFrame={localFrame} />}
				{chapterIdx === 2 && <Chapter03Kruskal localFrame={localFrame} />}
				{chapterIdx === 3 && <Chapter04Summary localFrame={localFrame} />}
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
							fontSize: 12.2,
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
					Aqua Blog · 408 Minimum Spanning Tree (Prim &amp; Kruskal)
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default DsMstLesson;
