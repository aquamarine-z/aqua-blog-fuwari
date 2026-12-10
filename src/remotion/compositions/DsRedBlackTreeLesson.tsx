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

export interface DsRedBlackTreeLessonProps extends Record<string, unknown> {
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
// AQUA BLOG 408 LIGHT ACADEMIC THEME + RBT NODE PALETTE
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

	rbtRed: "#E11D48",
	rbtBlack: "#1E293B",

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
const easeInOutCubic = Easing.inOut(Easing.cubic);

// ============================================================================
// 4 CHAPTERS — 1440 FRAMES TOTAL (48.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "rbt-properties",
		num: "01",
		label: "01 红黑树五大性质（左根右·根叶黑·不红红·黑路同）",
		frame: 0,
		duration: 300,
		description:
			"红黑树是带颜色约束的二叉排序树：通过“不红红”与“黑路同”保证最长路径不超过最短路径的 2 倍",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "h ≤ 2·log₂(n + 1)  ·  每条根到 NIL 路径黑高 bh 相等",
		mnemonic:
			"408 必背口诀：左根右（BST 有序）、根叶黑（根和 NIL 叶必黑）、不红红（无相邻红）、黑路同（各路径黑结点数同）",
	},
	{
		id: "uncle-red",
		num: "02",
		label: "02 叔红：叔父爷变色 + 爷变新结点",
		frame: 300,
		duration: 330,
		description:
			"插入 5(R) 触发 10(R)-5(R) 双红冲突，叔结点 30 为红 → 叔父爷变色，根 20 强制染黑，整棵树黑高 +1",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "叔红处理：P→黑, U→黑, G→红  ·  若 G 为根则强制染黑 (bh + 1)",
		mnemonic:
			"新结点默认染红（不破坏黑路同）；遇到双红先看叔：叔红无需旋转，直接叔父爷变色并把爷当新结点向上检查",
	},
	{
		id: "uncle-black-rot",
		num: "03",
		label: "03 叔黑：LL 右旋与 LR 双旋变色",
		frame: 630,
		duration: 480,
		description:
			"叔结点为黑 (含 NIL)：LL 型 (插 2) 右旋爷 10 并换父爷色；LR 型 (插 28) 先左旋父 25 再右旋爷 30 并换儿爷色",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "LL/RR: 单旋 + 换(父,爷)色  ·  LR/RL: 双旋 + 换(儿,爷)色",
		mnemonic:
			"叔黑必旋转：旋转方向与 AVL 完全一致，染色规律永远是“旋转后升到顶部的结点染黑，原来的爷结点染红”",
	},
	{
		id: "rbt-vs-avl",
		num: "04",
		label: "04 红黑树 vs AVL 408 考点对比",
		frame: 1110,
		duration: 330,
		description:
			"红黑树放宽平衡条件以换取极少旋转次数（插入≤2次、删除≤3次），成为 STL map 与 Linux 内核首选",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "插入旋转 ≤ 2 次 · 删除旋转 ≤ 3 次 · 黑高 bh ⇒ n ≥ 2^(bh) - 1",
		mnemonic:
			"选型原则：查询密集用 AVL（树更矮），插入删除频繁用红黑树（统计性能更优，旋转开销小）",
	},
];

// ============================================================================
// HELPERS
// ============================================================================
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

const fadeProgress = (localFrame: number, start: number, dur = 18): number =>
	interpolate(localFrame, [start, start + dur], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});

const lerp = (a: number, b: number, t: number): number => a + (b - a) * clamp01(t);

const formatTime = (frame: number): string => {
	const totalSec = Math.floor(frame / VIDEO_FPS);
	const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
	const ss = String(totalSec % 60).padStart(2, "0");
	return `${mm}:${ss}`;
};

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
			padding: "2px 8px",
			borderRadius: 6,
			fontSize: 11,
			fontWeight: 700,
			color,
			background: bg,
			border: `1px solid ${color}40`,
			fontFamily: mono ? FONT_MONO : FONT_SANS,
			whiteSpace: "nowrap",
		}}
	>
		{text}
	</span>
);

// ============================================================================
// REUSABLE RBT SVG NODE & EDGE RENDERER
// ============================================================================
interface RbtNodeSpec {
	id: string;
	val: number;
	x: number;
	y: number;
	isRed: boolean;
	role?: string;
	highlightRing?: string;
	pulse?: number;
	opacity?: number;
}

interface RbtEdgeSpec {
	from: string;
	to: string;
	color?: string;
	dashed?: boolean;
	width?: number;
}

const RbtTreeSvg: React.FC<{
	nodes: RbtNodeSpec[];
	edges: RbtEdgeSpec[];
	nilLeaves?: Array<{ x: number; y: number; parentId: string; highlight?: boolean }>;
	callout?: { x: number; y: number; text: string; color: string; bg: string } | null;
	arrowArc?: { d: string; label: string; lx: number; ly: number; color: string } | null;
}> = ({ nodes, edges, nilLeaves = [], callout = null, arrowArc = null }) => {
	const nodeMap = new Map<string, RbtNodeSpec>();
	for (const n of nodes) {
		nodeMap.set(n.id, n);
	}

	return (
		<svg
			width="720"
			height="350"
			viewBox="0 0 720 350"
			style={{ display: "block", width: "100%", height: "auto" }}
		>
			{/* NIL Leaf Connectors & Black Squares */}
			{nilLeaves.map((leaf, i) => {
				const p = nodeMap.get(leaf.parentId);
				if (!p) return null;
				return (
					<g key={`nil-${i}`}>
						<line
							x1={p.x}
							y1={p.y}
							x2={leaf.x}
							y2={leaf.y}
							stroke={leaf.highlight ? C.emerald : C.borderStrong}
							strokeWidth={leaf.highlight ? 2.2 : 1.4}
							strokeDasharray="3 3"
						/>
						<rect
							x={leaf.x - 14}
							y={leaf.y - 9}
							width={28}
							height={18}
							rx={4}
							fill={C.rbtBlack}
							stroke={leaf.highlight ? C.emerald : C.rbtBlack}
							strokeWidth={leaf.highlight ? 2 : 1}
						/>
						<text
							x={leaf.x}
							y={leaf.y + 3.5}
							textAnchor="middle"
							fontSize={9}
							fontWeight={800}
							fontFamily={FONT_MONO}
							fill="#FFFFFF"
						>
							NIL
						</text>
					</g>
				);
			})}

			{/* Tree Edges */}
			{edges.map((e, i) => {
				const a = nodeMap.get(e.from);
				const b = nodeMap.get(e.to);
				if (!a || !b) return null;
				const edgeOpacity = Math.min(a.opacity ?? 1, b.opacity ?? 1);
				return (
					<line
						key={`e-${i}`}
						x1={a.x}
						y1={a.y}
						x2={b.x}
						y2={b.y}
						stroke={e.color ?? C.borderStrong}
						strokeWidth={e.width ?? 2.6}
						strokeDasharray={e.dashed ? "6 4" : undefined}
						opacity={edgeOpacity}
					/>
				);
			})}

			{/* Optional Rotation Arc */}
			{arrowArc ? (
				<g>
					<path
						d={arrowArc.d}
						fill="none"
						stroke={arrowArc.color}
						strokeWidth={2.5}
						strokeDasharray="5 3"
					/>
					<rect
						x={arrowArc.lx - 48}
						y={arrowArc.ly - 12}
						width={96}
						height={22}
						rx={6}
						fill={arrowArc.color}
					/>
					<text
						x={arrowArc.lx}
						y={arrowArc.ly + 3}
						textAnchor="middle"
						fontSize={11}
						fontWeight={800}
						fill="#FFFFFF"
						fontFamily={FONT_SANS}
					>
						{arrowArc.label}
					</text>
				</g>
			) : null}

			{/* RBT Nodes */}
			{nodes.map((n) => {
				const fillCol: string = n.isRed ? C.rbtRed : C.rbtBlack;
				const r = 24 + (n.pulse ?? 0) * 3;
				return (
					<g key={n.id} opacity={n.opacity ?? 1}>
						{n.highlightRing ? (
							<circle
								cx={n.x}
								cy={n.y}
								r={r + 7}
								fill="none"
								stroke={n.highlightRing}
								strokeWidth={2.8}
								strokeDasharray="5 3"
							/>
						) : null}
						<circle
							cx={n.x}
							cy={n.y}
							r={r}
							fill={fillCol}
							stroke="#FFFFFF"
							strokeWidth={2.5}
						/>
						<text
							x={n.x}
							y={n.y + 5}
							textAnchor="middle"
							fontSize={15}
							fontWeight={800}
							fontFamily={FONT_MONO}
							fill="#FFFFFF"
						>
							{n.val}
						</text>
						{n.role ? (
							<g transform={`translate(${n.x}, ${n.y - 35})`}>
								<rect
									x={-26}
									y={-10}
									width={52}
									height={18}
									rx={5}
									fill={C.cardAlt}
									stroke={C.borderStrong}
								/>
								<text
									x={0}
									y={3}
									textAnchor="middle"
									fontSize={10}
									fontWeight={800}
									fontFamily={FONT_SANS}
									fill={C.textPrimary}
								>
									{n.role}
								</text>
							</g>
						) : null}
					</g>
				);
			})}

			{/* Optional Callout Pill */}
			{callout ? (
				<g transform={`translate(${callout.x}, ${callout.y})`}>
					<rect
						x={-98}
						y={-15}
						width={196}
						height={28}
						rx={8}
						fill={callout.bg}
						stroke={callout.color}
						strokeWidth={1.8}
					/>
					<text
						x={0}
						y={3}
						textAnchor="middle"
						fontSize={11.5}
						fontWeight={800}
						fill={callout.color}
						fontFamily={FONT_SANS}
					>
						{callout.text}
					</text>
				</g>
			) : null}
		</svg>
	);
};

// ============================================================================
// CHAPTER 01: FIVE RBT PROPERTIES & BLACK-HEIGHT DEMO (0 - 300)
// ============================================================================
const Chapter01Properties: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Highlight each of the 4 mnemonic groups sequentially:
	// 0..75: 左根右 (BST)
	// 75..150: 根叶黑 (Root & NIL Black)
	// 150..225: 不红红 (No adjacent Red)
	// 225..300: 黑路同 (Equal Black-Height bh = 2)
	const propIdx =
		localFrame < 75 ? 0 : localFrame < 150 ? 1 : localFrame < 225 ? 2 : 3;

	const nodes: RbtNodeSpec[] = [
		{
			id: "20",
			val: 20,
			x: 360,
			y: 64,
			isRed: false,
			role: propIdx === 1 ? "根=黑" : "Root",
			highlightRing: propIdx === 1 || propIdx === 3 ? C.indigo : undefined,
		},
		{
			id: "5",
			val: 5,
			x: 200,
			y: 152,
			isRed: false,
			highlightRing: propIdx === 3 ? C.emerald : undefined,
		},
		{
			id: "28",
			val: 28,
			x: 520,
			y: 152,
			isRed: false,
			highlightRing: propIdx === 3 ? C.emerald : undefined,
		},
		{
			id: "2",
			val: 2,
			x: 120,
			y: 238,
			isRed: true,
			highlightRing: propIdx === 2 ? C.rose : undefined,
		},
		{
			id: "10",
			val: 10,
			x: 280,
			y: 238,
			isRed: true,
			highlightRing: propIdx === 2 ? C.rose : undefined,
		},
		{
			id: "25",
			val: 25,
			x: 440,
			y: 238,
			isRed: true,
			highlightRing: propIdx === 2 ? C.rose : undefined,
		},
		{
			id: "30",
			val: 30,
			x: 600,
			y: 238,
			isRed: true,
			highlightRing: propIdx === 2 ? C.rose : undefined,
		},
	];

	const edges: RbtEdgeSpec[] = [
		{
			from: "20",
			to: "5",
			color: propIdx === 3 ? C.emerald : C.borderStrong,
			width: propIdx === 3 ? 3.5 : 2.6,
		},
		{
			from: "20",
			to: "28",
			color: propIdx === 3 ? C.emerald : C.borderStrong,
			width: propIdx === 3 ? 3.5 : 2.6,
		},
		{
			from: "5",
			to: "2",
			color: propIdx === 3 ? C.emerald : C.borderStrong,
			width: propIdx === 3 ? 3 : 2.6,
		},
		{ from: "5", to: "10" },
		{ from: "28", to: "25" },
		{
			from: "28",
			to: "30",
			color: propIdx === 3 ? C.emerald : C.borderStrong,
			width: propIdx === 3 ? 3 : 2.6,
		},
	];

	const nilLeaves = [
		{ x: 90, y: 304, parentId: "2", highlight: propIdx === 1 || propIdx === 3 },
		{ x: 150, y: 304, parentId: "2", highlight: propIdx === 1 },
		{ x: 250, y: 304, parentId: "10", highlight: propIdx === 1 },
		{ x: 310, y: 304, parentId: "10", highlight: propIdx === 1 },
		{ x: 410, y: 304, parentId: "25", highlight: propIdx === 1 },
		{ x: 470, y: 304, parentId: "25", highlight: propIdx === 1 },
		{ x: 570, y: 304, parentId: "30", highlight: propIdx === 1 },
		{ x: 630, y: 304, parentId: "30", highlight: propIdx === 1 || propIdx === 3 },
	];

	const rules = [
		{
			tag: "① 左根右",
			title: "二叉排序树 (BST) 有序性",
			desc: "任意结点满足：左子树关键字 < 根 < 右子树，中序遍历 2, 5, 10, 20, 25, 28, 30 递增。",
			c: C.indigo,
			bg: C.indigoBg,
		},
		{
			tag: "② 根叶黑",
			title: "根结点 & 外部 NIL 叶均为黑色",
			desc: "根 20 必为黑；所有空指针指向的外部叶子结点 NIL（黑方块）也一律视为黑色。",
			c: C.sky,
			bg: C.skyBg,
		},
		{
			tag: "③ 不红红",
			title: "不存在两个相邻的红色结点",
			desc: "红结点的父结点与左右孩子都必须是黑色（如 2, 10, 25, 30 的父与 NIL 均为黑）。",
			c: C.rose,
			bg: C.roseBg,
		},
		{
			tag: "④ 黑路同",
			title: "任意结点到各叶子的黑高相等",
			desc: "从根 20 到任意 NIL 路径均恰好经过 2 个内部黑结点 (bh = 2)，保证最长路径 ≤ 2×最短路径！",
			c: C.emerald,
			bg: C.emeraldBg,
		},
	];

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE: Valid 7-Node RBT SVG */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="标准红黑树示例" color={C.indigo} bg={C.indigoBg} />
						<span style={{ fontSize: 13.5, fontWeight: 800 }}>
							黑高 bh = 2 · 每条根→NIL 路径均含 2 个黑结点
						</span>
					</div>
					<Badge
						text={rules[propIdx].tag}
						color={rules[propIdx].c}
						bg={rules[propIdx].bg}
					/>
				</div>

				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "8px 6px",
					}}
				>
					<RbtTreeSvg
						nodes={nodes}
						edges={edges}
						nilLeaves={nilLeaves}
						callout={
							propIdx === 3
								? {
										x: 360,
										y: 332,
										text: "所有路径黑结点数 = 2 (bh=2)",
										color: C.emerald,
										bg: C.emeraldBg,
									}
								: null
						}
					/>
				</div>

				<div
					style={{
						background: C.indigoBg,
						border: `1px solid ${C.indigo}40`,
						borderRadius: 8,
						padding: "8px 14px",
						fontSize: 12,
						fontWeight: 700,
						color: C.indigoDark,
						display: "flex",
						justifyContent: "space-between",
					}}
				>
					<span>性质 5 推论：最短路径全黑 (长 bh)，最长路径红黑交替 (长 2·bh)</span>
					<span style={{ fontFamily: FONT_MONO }}>h ≤ 2·log₂(n+1)</span>
				</div>
			</div>

			{/* RIGHT PANEL: 4-Part Mnemonic Breakdown */}
			<div
				style={{
					flex: 1,
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 16px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
				}}
			>
				<div
					style={{
						fontSize: 13.5,
						fontWeight: 800,
						color: C.textPrimary,
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
					}}
				>
					<span>五大性质速记（左根右·根叶黑·不红红·黑路同）</span>
				</div>

				<div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
					{rules.map((r, idx) => {
						const active = idx === propIdx;
						let borderCol: string = C.border;
						let bgCol: string = C.bg;
						if (active) {
							borderCol = r.c;
							bgCol = r.bg;
						}
						return (
							<div
								key={r.tag}
								style={{
									border: `1.5px solid ${borderCol}`,
									background: bgCol,
									borderRadius: 9,
									padding: "9px 11px",
									boxShadow: active ? `0 3px 10px ${r.c}1F` : "none",
								}}
							>
								<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
									<Badge text={r.tag} color={r.c} bg={C.bg} />
									<span
										style={{
											fontSize: 12.5,
											fontWeight: 800,
											color: C.textPrimary,
										}}
									>
										{r.title}
									</span>
								</div>
								<div
									style={{
										fontSize: 11.5,
										color: C.textSecondary,
										marginTop: 4,
										lineHeight: 1.45,
									}}
								>
									{r.desc}
								</div>
							</div>
						);
					})}
				</div>

				<div
					style={{
						background: C.cardAlt,
						borderRadius: 8,
						padding: "8px 12px",
						fontSize: 11.5,
						fontWeight: 700,
						color: C.textSecondary,
						fontFamily: FONT_MONO,
						textAlign: "center",
					}}
				>
					注：性质 1 为“每个结点非红即黑”，合称红黑树五大定义
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 02: CASE 1 — UNCLE RED RECOLORING (300 - 630, duration 330)
// ============================================================================
const Chapter02UncleRed: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Phases over 330 frames:
	// Phase 0 (0..105): Insert 5(R) under 10(R) -> Double-Red conflict (10R-5R), Uncle 30 is RED!
	// Phase 1 (105..215): Recolor P(10)->B, U(30)->B, G(20)->R (Grandparent becomes new node)
	// Phase 2 (215..330): Root 20(R) forced back to 20(B) -> Black-height increases 1 -> 2!
	const phase = localFrame < 105 ? 0 : localFrame < 215 ? 1 : 2;

	const insP = fadeProgress(localFrame, 12, 24);
	const recolorPulse =
		phase === 1
			? Math.sin(((localFrame - 105) / 110) * Math.PI)
			: phase === 2 && localFrame < 260
				? Math.sin(((localFrame - 215) / 45) * Math.PI)
				: 0;

	const is20Red = phase === 1;
	const is10Red = phase === 0;
	const is30Red = phase === 0;

	const nodes: RbtNodeSpec[] = [
		{
			id: "20",
			val: 20,
			x: 360,
			y: 78,
			isRed: is20Red,
			role: phase === 2 ? "根染黑" : "爷 G",
			highlightRing: phase >= 1 ? (phase === 1 ? C.rose : C.emerald) : undefined,
			pulse: phase >= 1 ? recolorPulse : 0,
		},
		{
			id: "10",
			val: 10,
			x: 210,
			y: 174,
			isRed: is10Red,
			role: "父 P",
			highlightRing: phase === 0 ? C.rose : phase === 1 ? C.amber : undefined,
			pulse: phase === 1 ? recolorPulse : 0,
		},
		{
			id: "30",
			val: 30,
			x: 510,
			y: 174,
			isRed: is30Red,
			role: "叔 U",
			highlightRing: phase === 0 ? C.amber : phase === 1 ? C.amber : undefined,
			pulse: phase === 1 ? recolorPulse : 0,
		},
		{
			id: "5",
			val: 5,
			x: lerp(100, 140, insP),
			y: lerp(296, 266, insP),
			isRed: true,
			role: "新结点",
			highlightRing: phase === 0 ? C.rose : undefined,
			opacity: insP,
		},
	];

	const edges: RbtEdgeSpec[] = [
		{ from: "20", to: "10" },
		{ from: "20", to: "30" },
		{
			from: "10",
			to: "5",
			color: phase === 0 ? C.rose : C.borderStrong,
			dashed: phase === 0,
			width: phase === 0 ? 3.4 : 2.6,
		},
	];

	const steps = [
		{
			tag: "步骤 1：插入 5(R)",
			desc: "新结点默认染红挂在 10(R) 左下 → 触发 10(R)-5(R) 双红冲突！观察叔结点 30 为红色。",
			c: C.rose,
			bg: C.roseBg,
		},
		{
			tag: "步骤 2：叔父爷变色",
			desc: "叔红无需旋转！直接将 父 10→黑、叔 30→黑、爷 20→红，并把爷 20 视作新结点继续向上检验。",
			c: C.amber,
			bg: C.amberBg,
		},
		{
			tag: "步骤 3：根强制染黑",
			desc: "爷 20 是整棵树的根，按“根叶黑”强制染回黑色 20(B)。全树恢复合法，且黑高 bh 由 1 增至 2！",
			c: C.emerald,
			bg: C.emeraldBg,
		},
	];

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="Case 1：叔结点为红" color={C.rose} bg={C.roseBg} />
						<span style={{ fontSize: 13.5, fontWeight: 800 }}>
							向 [20(B), 10(R), 30(R)] 插入 5(R)
						</span>
					</div>
					<Badge
						text={phase === 2 ? "当前黑高 bh = 2 (+1)" : "当前黑高 bh = 1"}
						color={phase === 2 ? C.emerald : C.indigo}
						bg={phase === 2 ? C.emeraldBg : C.indigoBg}
						mono
					/>
				</div>

				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${phase === 0 ? C.rose : phase === 1 ? C.amber : C.emerald}`,
						borderRadius: 12,
						padding: "8px 6px",
					}}
				>
					<RbtTreeSvg
						nodes={nodes}
						edges={edges}
						callout={
							phase === 0
								? {
										x: 360,
										y: 318,
										text: "⚠ 双红冲突! 叔 30 为红 → 仅需变色",
										color: C.rose,
										bg: C.roseBg,
									}
								: phase === 1
									? {
											x: 360,
											y: 318,
											text: "变色: 10(B), 30(B), 20(R) → 检查根 20",
											color: C.amber,
											bg: C.amberBg,
										}
									: {
											x: 360,
											y: 318,
											text: "✓ 根 20 强制染黑 → 平衡完成 (bh: 1→2)",
											color: C.emerald,
											bg: C.emeraldBg,
										}
						}
					/>
				</div>

				<div
					style={{
						background: C.roseBg,
						border: `1px solid ${C.rose}45`,
						borderRadius: 8,
						padding: "8px 14px",
						fontSize: 12,
						fontWeight: 700,
						color: C.rose,
						textAlign: "center",
					}}
				>
					408 考点：红黑树黑高 bh 增加的唯一途径 = 叔红变色一直传播到根结点，并将根重新染黑！
				</div>
			</div>

			{/* RIGHT PANEL */}
			<div
				style={{
					flex: 1,
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 16px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
				}}
			>
				<div style={{ fontSize: 13.5, fontWeight: 800 }}>
					叔红调整步骤追踪（0 次旋转）
				</div>

				<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
					{steps.map((s, idx) => {
						const active = idx === phase;
						const reached = idx <= phase;
						let borderCol: string = C.border;
						let bgCol: string = C.bg;
						if (active) {
							borderCol = s.c;
							bgCol = s.bg;
						} else if (reached) {
							bgCol = C.cardAlt;
						}
						return (
							<div
								key={s.tag}
								style={{
									opacity: reached ? 1 : 0.36,
									border: `1.5px solid ${borderCol}`,
									background: bgCol,
									borderRadius: 9,
									padding: "10px 12px",
								}}
							>
								<Badge text={s.tag} color={s.c} bg={C.bg} />
								<div
									style={{
										fontSize: 12,
										color: C.textSecondary,
										marginTop: 5,
										lineHeight: 1.5,
									}}
								>
									{s.desc}
								</div>
							</div>
						);
					})}
				</div>

				<div
					style={{
						background: C.bg,
						border: `1px solid ${C.border}`,
						borderRadius: 9,
						padding: "10px 12px",
						fontSize: 11.5,
						color: C.textSecondary,
						lineHeight: 1.5,
					}}
				>
					<strong>为何新结点默认染红？</strong>
					<br />
					若新结点染黑，会直接导致该条路径黑高 +1，必然违反“黑路同”；染红只在父结点也是红时才需调整！
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 03: CASE 2 (LL RIGHT ROTATION) & CASE 3 (LR DOUBLE ROTATION) (630-1110)
// ============================================================================
const Chapter03UncleBlack: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Split 480 frames evenly:
	// 0..240: Sub-case A (LL): Insert 2(R) under 5(R) -> Right-rotate around 10 + Recolor 5(B), 10(R)
	// 240..480: Sub-case B (LR): 30(B) has 25(R), Insert 28(R) -> Left-rotate 25 -> Right-rotate 30 + Recolor 28(B), 30(R)
	const isLR = localFrame >= 240;
	const subF = isLR ? localFrame - 240 : localFrame;

	let nodes: RbtNodeSpec[] = [];
	let edges: RbtEdgeSpec[] = [];
	let callout: { x: number; y: number; text: string; color: string; bg: string } | null =
		null;
	let arrowArc: {
		d: string;
		label: string;
		lx: number;
		ly: number;
		color: string;
	} | null = null;

	let activeStep = 0;

	if (!isLR) {
		// ---- SUB-CASE A: LL RIGHT ROTATION ----
		// 0..75: Insert 2(R) -> LL violation (10B - 5R - 2R, uncle NIL=B)
		// 75..165: Smooth right-rotation around 10 + recolor 5->B, 10->R
		// 165..240: Settled subtree 5(B)[2(R), 10(R)]
		const insP = fadeProgress(subF, 8, 22);
		const rotP = interpolate(subF, [82, 155], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: easeInOutCubic,
		});
		const recolored = subF >= 130;
		activeStep = subF < 82 ? 0 : subF < 165 ? 1 : 2;

		nodes = [
			{ id: "20", val: 20, x: 360, y: 66, isRed: false, role: "Root" },
			{
				id: "10",
				val: 10,
				x: lerp(200, 280, rotP),
				y: lerp(150, 240, rotP),
				isRed: recolored,
				role: rotP < 0.5 ? "爷 G" : "G→红",
				highlightRing: rotP > 0.1 && rotP < 0.95 ? C.amber : undefined,
			},
			{
				id: "30",
				val: 30,
				x: 520,
				y: 150,
				isRed: false,
			},
			{
				id: "5",
				val: 5,
				x: lerp(135, 200, rotP),
				y: lerp(236, 150, rotP),
				isRed: !recolored,
				role: rotP < 0.5 ? "父 P" : "P→黑",
				highlightRing: subF < 82 ? C.rose : C.emerald,
			},
			{
				id: "2",
				val: 2,
				x: lerp(85, 120, rotP),
				y: lerp(304, 240, rotP),
				isRed: true,
				role: "新结点",
				highlightRing: subF < 82 ? C.rose : undefined,
				opacity: insP,
			},
		];

		edges =
			rotP < 0.5
				? [
						{ from: "20", to: "10" },
						{ from: "20", to: "30" },
						{ from: "10", to: "5" },
						{ from: "5", to: "2", color: C.rose, dashed: true, width: 3.2 },
					]
				: [
						{ from: "20", to: "5", color: C.emerald, width: 3 },
						{ from: "20", to: "30" },
						{ from: "5", to: "2", color: C.emerald, width: 2.8 },
						{ from: "5", to: "10", color: C.emerald, width: 2.8 },
					];

		if (subF >= 50 && subF < 155) {
			arrowArc = {
				d: "M 172 132 Q 218 106 254 148",
				label: "右旋 LL",
				lx: 214,
				ly: 102,
				color: C.emerald,
			};
		}

		callout =
			subF < 82
				? {
						x: 470,
						y: 296,
						text: "LL 型：叔 NIL 为黑 → 右旋 10 + 换(5,10)色",
						color: C.rose,
						bg: C.roseBg,
					}
				: {
						x: 470,
						y: 296,
						text: "✓ 左子树完成：5(B) [2(R), 10(R)] · bh=2",
						color: C.emerald,
						bg: C.emeraldBg,
					};
	} else {
		// ---- SUB-CASE B: LR DOUBLE ROTATION ----
		// 0..65: Insert 28(R) under 25(R) -> LR violation (30B - 25R - 28R, uncle NIL=B)
		// 65..130: Step 1: Left-rotate around 25 -> 28 moves up, 25 moves down-left (now LL!)
		// 130..195: Step 2: Right-rotate around 30 + Recolor 28->B, 30->R
		// 195..240: Final valid 7-node RBT (all paths bh = 2!)
		const insP = fadeProgress(subF, 8, 22);
		const rot1P = interpolate(subF, [68, 122], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: easeInOutCubic,
		});
		const rot2P = interpolate(subF, [132, 188], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: easeInOutCubic,
		});
		const recolored = subF >= 165;
		activeStep = subF < 68 ? 0 : subF < 132 ? 1 : 2;

		// Node 25: (450, 232) -> after rot1 (405, 300) -> after rot2 (440, 240)
		const x25 = rot2P > 0 ? lerp(405, 440, rot2P) : lerp(450, 405, rot1P);
		const y25 = rot2P > 0 ? lerp(300, 240, rot2P) : lerp(232, 300, rot1P);

		// Node 28: (505, 300) -> after rot1 (450, 232) -> after rot2 (520, 150)
		const x28 = rot2P > 0 ? lerp(450, 520, rot2P) : lerp(505, 450, rot1P);
		const y28 = rot2P > 0 ? lerp(232, 150, rot2P) : lerp(300, 232, rot1P);

		// Node 30: (520, 150) -> after rot2 (600, 240)
		const x30 = lerp(520, 600, rot2P);
		const y30 = lerp(150, 240, rot2P);

		nodes = [
			{ id: "20", val: 20, x: 360, y: 66, isRed: false, role: "Root" },
			{ id: "5", val: 5, x: 200, y: 150, isRed: false },
			{ id: "2", val: 2, x: 120, y: 240, isRed: true },
			{ id: "10", val: 10, x: 280, y: 240, isRed: true },
			{
				id: "30",
				val: 30,
				x: x30,
				y: y30,
				isRed: recolored,
				role: rot2P < 0.5 ? "爷 G" : "G→红",
			},
			{
				id: "25",
				val: 25,
				x: x25,
				y: y25,
				isRed: true,
				role: rot1P < 0.5 ? "父 P" : undefined,
				highlightRing: subF < 68 ? C.rose : undefined,
			},
			{
				id: "28",
				val: 28,
				x: x28,
				y: y28,
				isRed: !recolored,
				role: rot2P < 0.5 ? "儿 Z" : "Z→黑",
				highlightRing: subF < 132 ? C.rose : C.emerald,
				opacity: insP,
			},
		];

		edges =
			rot1P < 0.5
				? [
						{ from: "20", to: "5" },
						{ from: "5", to: "2" },
						{ from: "5", to: "10" },
						{ from: "20", to: "30" },
						{ from: "30", to: "25" },
						{ from: "25", to: "28", color: C.rose, dashed: true, width: 3.2 },
					]
				: rot2P < 0.5
					? [
							{ from: "20", to: "5" },
							{ from: "5", to: "2" },
							{ from: "5", to: "10" },
							{ from: "20", to: "30" },
							{ from: "30", to: "28", color: C.amber, width: 3 },
							{ from: "28", to: "25", color: C.amber, width: 3 },
						]
					: [
							{ from: "20", to: "5" },
							{ from: "5", to: "2" },
							{ from: "5", to: "10" },
							{ from: "20", to: "28", color: C.emerald, width: 3 },
							{ from: "28", to: "25", color: C.emerald, width: 2.8 },
							{ from: "28", to: "30", color: C.emerald, width: 2.8 },
						];

		if (subF >= 58 && subF < 126) {
			arrowArc = {
				d: "M 498 270 Q 478 214 432 238",
				label: "① 左旋 25",
				lx: 548,
				ly: 230,
				color: C.amber,
			};
		} else if (subF >= 126 && subF < 192) {
			arrowArc = {
				d: "M 490 132 Q 536 104 574 146",
				label: "② 右旋 30",
				lx: 536,
				ly: 100,
				color: C.emerald,
			};
		}

		callout =
			subF < 68
				? {
						x: 200,
						y: 316,
						text: "LR 型：先左旋父 25 → 再右旋爷 30",
						color: C.rose,
						bg: C.roseBg,
					}
				: subF < 132
					? {
							x: 200,
							y: 316,
							text: "已转为 LL (30-28-25) → 准备右旋 30",
							color: C.amber,
							bg: C.amberBg,
						}
					: {
							x: 200,
							y: 316,
							text: "✓ 全树平衡！所有路径黑高 bh = 2",
							color: C.emerald,
							bg: C.emeraldBg,
						};
	}

	const rightSteps = !isLR
		? [
				{
					t: "LL 冲突检测",
					d: "在 5(R) 左下插入 2(R)：爷 10(B) → 左父 5(R) → 左儿 2(R)，叔 NIL 为黑。",
					c: C.rose,
					bg: C.roseBg,
				},
				{
					t: "LL 右旋 + 换(父,爷)色",
					d: "以爷 10 为轴右旋，父 5 升顶染黑 5(B)，原爷 10 降右染红 10(R)。",
					c: C.amber,
					bg: C.amberBg,
				},
				{
					t: "左子树黑高校验",
					d: "子树 5(B)[2(R), 10(R)] 黑高仍为 1，加上根 20(B) 后所有路径 bh = 2！",
					c: C.emerald,
					bg: C.emeraldBg,
				},
			]
		: [
				{
					t: "LR 冲突检测",
					d: "30(B) 左子 25(R) 右下插入 28(R)：爷 30 → 左父 25 → 右儿 28，叔 NIL 为黑。",
					c: C.rose,
					bg: C.roseBg,
				},
				{
					t: "① 先左旋父结点 25",
					d: "28 升为 30 的左孩子，25 降为 28 的左孩子，化归为标准 LL 结构。",
					c: C.amber,
					bg: C.amberBg,
				},
				{
					t: "② 再右旋爷 30 + 换(儿,爷)色",
					d: "28 升顶染黑 28(B)，原爷 30 降右染红 30(R) → 全树 7 结点合法 bh=2！",
					c: C.emerald,
					bg: C.emeraldBg,
				},
			];

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge
							text={!isLR ? "Case 2：叔黑 LL 单旋" : "Case 3：叔黑 LR 双旋"}
							color={C.emerald}
							bg={C.emeraldBg}
						/>
						<span style={{ fontSize: 13.5, fontWeight: 800 }}>
							{!isLR
								? "插入 2(R) → 右旋 10 + 变色 (5黑, 10红)"
								: "插入 28(R) → 左旋 25 + 右旋 30 + 变色 (28黑, 30红)"}
						</span>
					</div>
					<Badge text="bh = 2 恒定" color={C.indigo} bg={C.indigoBg} mono />
				</div>

				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "8px 6px",
					}}
				>
					<RbtTreeSvg
						nodes={nodes}
						edges={edges}
						callout={callout}
						arrowArc={arrowArc}
					/>
				</div>

				<div
					style={{
						background: C.emeraldBg,
						border: `1px solid ${C.emerald}50`,
						borderRadius: 8,
						padding: "8px 14px",
						fontSize: 12,
						fontWeight: 700,
						color: C.emerald,
						textAlign: "center",
					}}
				>
					旋转后新子树根必为黑色 ⇒ 不会向上产生新的双红冲突，调整立刻结束（插入至多 2 次旋转）！
				</div>
			</div>

			{/* RIGHT PANEL */}
			<div
				style={{
					flex: 1,
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 16px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
				}}
			>
				<div
					style={{
						fontSize: 13.5,
						fontWeight: 800,
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
					}}
				>
					<span>{!isLR ? "LL 右旋执行轨迹" : "LR 双旋执行轨迹"}</span>
					<Badge
						text={!isLR ? "1 次旋转" : "2 次旋转"}
						color={C.emerald}
						bg={C.emeraldBg}
						mono
					/>
				</div>

				<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
					{rightSteps.map((s, idx) => {
						const active = idx === activeStep;
						const reached = idx <= activeStep;
						let borderCol: string = C.border;
						let bgCol: string = C.bg;
						if (active) {
							borderCol = s.c;
							bgCol = s.bg;
						} else if (reached) {
							bgCol = C.cardAlt;
						}
						return (
							<div
								key={s.t}
								style={{
									opacity: reached ? 1 : 0.36,
									border: `1.5px solid ${borderCol}`,
									background: bgCol,
									borderRadius: 9,
									padding: "10px 12px",
								}}
							>
								<Badge text={s.t} color={s.c} bg={C.bg} />
								<div
									style={{
										fontSize: 12,
										color: C.textSecondary,
										marginTop: 5,
										lineHeight: 1.5,
									}}
								>
									{s.d}
								</div>
							</div>
						);
					})}
				</div>

				<div
					style={{
						background: C.cardAlt,
						borderRadius: 8,
						padding: "9px 12px",
						fontSize: 11.5,
						fontFamily: FONT_MONO,
						color: C.textPrimary,
						fontWeight: 700,
						lineHeight: 1.5,
					}}
				>
					统一记忆法：
					<br />• LL/RR：单旋 + 换 <strong>(父, 爷)</strong> 颜色
					<br />• LR/RL：双旋 + 换 <strong>(儿, 爷)</strong> 颜色
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: RED-BLACK TREE VS AVL 408 EXAM COMPARISON (1110 - 1440)
// ============================================================================
const Chapter04Comparison: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();
	const tablePop = spring({
		frame: localFrame,
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const tipsIn = fadeProgress(localFrame, 30, 26);

	const rows = [
		{
			metric: "平衡条件",
			rbt: "最长路径 ≤ 2×最短路径 (黑路同)",
			avl: "任意结点 |平衡因子 BF| ≤ 1",
		},
		{
			metric: "树高上界",
			rbt: "h ≤ 2·log₂(n + 1)",
			avl: "h ≤ 1.44·log₂(n + 2)（更矮）",
		},
		{
			metric: "查找效率",
			rbt: "O(log n)（略慢于 AVL）",
			avl: "O(log n)（最严格，查找最快）",
		},
		{
			metric: "插入旋转次数",
			rbt: "最多 2 次旋转 (O(1))",
			avl: "最多 2 次旋转 (O(1))",
		},
		{
			metric: "删除旋转次数",
			rbt: "最多 3 次旋转 (O(1) 优势!)",
			avl: "最坏 O(log n) 次旋转（回溯至根）",
		},
		{
			metric: "工程应用",
			rbt: "C++ STL map/set · Java TreeMap · Linux CFS",
			avl: "读多写少的内存索引 / 数据库静态字典",
		},
	];

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE: Comparison Matrix */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "15px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
					opacity: clamp01(tablePop),
				}}
			>
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="408 核心对比" color={C.amber} bg={C.amberBg} />
						<span style={{ fontSize: 14, fontWeight: 800 }}>
							红黑树 (Red-Black Tree) vs 平衡二叉树 (AVL)
						</span>
					</div>
					<Badge text="增删选 RBT · 查找选 AVL" color={C.indigo} bg={C.indigoBg} />
				</div>

				<table
					style={{
						width: "100%",
						borderCollapse: "collapse",
						fontSize: 12.5,
					}}
				>
					<thead>
						<tr style={{ background: C.cardAlt, textAlign: "left" }}>
							<th style={{ padding: "9px 10px", width: "20%", color: C.textSecondary }}>
								对比维度
							</th>
							<th style={{ padding: "9px 10px", width: "42%", color: C.rose }}>
								红黑树 (RBT)
							</th>
							<th style={{ padding: "9px 10px", width: "38%", color: C.sky }}>
								平衡二叉树 (AVL)
							</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((r, i) => (
							<tr
								key={r.metric}
								style={{
									background: i % 2 === 0 ? C.bg : C.card,
									borderBottom: `1px solid ${C.border}`,
								}}
							>
								<td
									style={{
										padding: "10px 10px",
										fontWeight: 800,
										color: C.textPrimary,
									}}
								>
									{r.metric}
								</td>
								<td
									style={{
										padding: "10px 10px",
										fontWeight: 700,
										color: i === 4 ? C.rose : C.textPrimary,
										fontFamily: i === 1 ? FONT_MONO : FONT_SANS,
									}}
								>
									{r.rbt}
								</td>
								<td
									style={{
										padding: "10px 10px",
										fontWeight: 600,
										color: C.textSecondary,
										fontFamily: i === 1 ? FONT_MONO : FONT_SANS,
									}}
								>
									{r.avl}
								</td>
							</tr>
						))}
					</tbody>
				</table>

				<div
					style={{
						background: C.amberBg,
						border: `1.5px solid ${C.amber}`,
						borderRadius: 9,
						padding: "9px 14px",
						fontSize: 12,
						fontWeight: 800,
						color: C.textPrimary,
						display: "flex",
						justifyContent: "space-between",
					}}
				>
					<span>为什么红黑树更适合频繁插入/删除？</span>
					<span style={{ color: C.amber }}>
						删除最多仅 3 次旋转，避免 AVL 级联回溯！
					</span>
				</div>
			</div>

			{/* RIGHT PANEL: 408 Quantitative Formulas & Pitfalls */}
			<div
				style={{
					flex: 1,
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 16px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					opacity: 0.35 + 0.65 * tipsIn,
				}}
			>
				<div>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							marginBottom: 10,
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
						}}
					>
						<span>408 真题高频公式与易错点</span>
						<Badge text="必背 4 条" color={C.rose} bg={C.roseBg} />
					</div>

					<div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
						{[
							{
								num: "01",
								title: "黑高 bh 与最少内部结点数",
								body: "黑高为 bh 的红黑树，内部结点数至少为 2^(bh) - 1（此时为全黑满二叉树），树高最大为 2·bh。",
								c: C.indigo,
							},
							{
								num: "02",
								title: "全黑满二叉树也是合法红黑树",
								body: "红黑树不要求一定存在红结点！全黑满二叉树满足全部五条性质，且每个结点 bh 相等。",
								c: C.sky,
							},
							{
								num: "03",
								title: "仅 1 个孩子的结点必为黑父 + 红子",
								body: "若某内部结点只有一个非空孩子，为满足“黑路同”，该结点必黑、其唯一孩子必为红叶！",
								c: C.rose,
							},
							{
								num: "04",
								title: "与 4 阶 B 树 (2-3-4 树) 等价",
								body: "将每个红结点向上拉平与黑父合并，红黑树即与 4 阶 B 树一一对应（超级节点最多 3 关键字）。",
								c: C.emerald,
							},
						].map((tip) => (
							<div
								key={tip.num}
								style={{
									background: C.bg,
									border: `1.5px solid ${C.border}`,
									borderLeft: `4px solid ${tip.c}`,
									borderRadius: 8,
									padding: "8px 11px",
								}}
							>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										color: tip.c,
										marginBottom: 2,
									}}
								>
									{tip.num} · {tip.title}
								</div>
								<div
									style={{
										fontSize: 11.5,
										color: C.textSecondary,
										lineHeight: 1.44,
									}}
								>
									{tip.body}
								</div>
							</div>
						))}
					</div>
				</div>

				<div
					style={{
						background: C.indigoBg,
						border: `1px solid ${C.indigo}40`,
						borderRadius: 8,
						padding: "8px 12px",
						fontSize: 12,
						fontWeight: 800,
						color: C.indigoDark,
						textAlign: "center",
					}}
				>
					插入调整总口诀：看叔色 → 叔红变色上推，叔黑旋转换色！
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION: 4-BAND AQUA BLOG 408 LAYOUT (1280×720)
// ============================================================================
export const DsRedBlackTreeLesson: React.FC<DsRedBlackTreeLessonProps> = ({
	lessonTitle = "红黑树 (RBT) 五大性质、插入调整与 AVL 对比",
}) => {
	const frame = useCurrentFrame();

	let chapterIdx = 0;
	for (let i = 0; i < CHAPTERS.length; i++) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
		}
	}
	const chapter = CHAPTERS[chapterIdx];
	const localFrame = frame - chapter.frame;
	const overallProgress = clamp01(frame / DURATION_IN_FRAMES);
	const stageFade = fadeProgress(localFrame, 0, 12);

	return (
		<AbsoluteFill
			style={{
				width: VIDEO_WIDTH,
				height: VIDEO_HEIGHT,
				background: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
				boxSizing: "border-box",
			}}
		>
			{/* Top Progress Bar */}
			<div
				style={{
					width: "100%",
					height: 4,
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
							background: C.rbtRed,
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

				{/* Chapter Pills + Timer */}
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
									padding: "4px 10px",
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

			{/* BAND 3: DUAL-VIEW MAIN STAGE */}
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
				{chapterIdx === 1 && <Chapter02UncleRed localFrame={localFrame} />}
				{chapterIdx === 2 && <Chapter03UncleBlack localFrame={localFrame} />}
				{chapterIdx === 3 && <Chapter04Comparison localFrame={localFrame} />}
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
					<Badge
						text="408 考点助记"
						color={chapter.accent}
						bg={chapter.accentBg}
					/>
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
					Aqua Blog · 408 Red-Black Tree
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default DsRedBlackTreeLesson;
