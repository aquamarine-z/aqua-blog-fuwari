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
export const SPEED_SLOWDOWN = 2.5;
export const DURATION_IN_FRAMES = 3600;

export interface CnTcpCongestionLessonProps extends Record<string, unknown> {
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

	// Slow Start = Indigo
	indigo: "#6366F1",
	indigoDark: "#4338CA",
	indigoBg: "#EEF2FF",

	// Congestion Avoidance = Sky
	sky: "#0284C7",
	skyDark: "#0369A1",
	skyBg: "#E0F2FE",

	// Timeout = Rose
	rose: "#E11D48",
	roseDark: "#BE123C",
	roseBg: "#FFE4E6",

	// Fast Recovery = Emerald
	emerald: "#059669",
	emeraldDark: "#047857",
	emeraldBg: "#D1FAE5",

	// ssthresh dashed line = Amber
	amber: "#D97706",
	amberDark: "#B45309",
	amberBg: "#FEF3C7",
} as const;

const FONT_SANS =
	"'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_MONO = "'Noto Sans Mono CJK SC', ui-monospace, monospace";

const easeOutCubic = Easing.out(Easing.cubic);
const easeInOutCubic = Easing.inOut(Easing.cubic);

// ============================================================================
// 5 CHAPTERS — 3600 FRAMES TOTAL (120.0s @ 30fps, 2.5x 舒缓节奏)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "overview",
		num: "01",
		label: "01 发送窗口与四阶段总览",
		frame: 0,
		duration: 600,
		description:
			"发送窗口 swnd = min(rwnd, cwnd)：流量控制由接收方决定，拥塞控制由网络全局负载决定，完整经历四阶段",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "swnd = min(rwnd, cwnd)  ·  初始 ssthresh = 16 MSS",
		mnemonic:
			"rwnd 管接收方点对点流量控制，cwnd 管网络全局拥塞控制，发送窗口始终取二者较小值",
	},
	{
		id: "slow-start",
		num: "02",
		label: "02 慢开始（指数翻倍）",
		frame: 600,
		duration: 675,
		description:
			"初始 cwnd = 1 MSS，每收到 1 个 ACK 使 cwnd + 1 ⇒ 每经过 1 个 RTT 翻倍（1→2→4→8→16）直至触及 ssthresh",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "cwnd(n) = 2ⁿ MSS  ·  1 → 2 → 4 → 8 → 16 (触及 ssthresh)",
		mnemonic:
			"慢开始并不慢：按指数翻倍试探带宽；当 cwnd ≥ ssthresh 时立刻切换为拥塞避免（封顶不越界）",
	},
	{
		id: "congestion-avoidance",
		num: "03",
		label: "03 拥塞避免（线性 +1）",
		frame: 1275,
		duration: 675,
		description:
			"cwnd ≥ ssthresh 后进入拥塞避免：每经过 1 个 RTT 仅线性增长 +1 MSS（16→17→…→24），按加法增大探测极限",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "每 ACK: cwnd += 1/cwnd  ⇒  每 RTT: cwnd += 1 MSS",
		mnemonic:
			"拥塞避免不是完全避免拥塞，而是让 cwnd 按线性缓慢增长，直到 RTT=12 (cwnd=24) 触发超时",
	},
	{
		id: "timeout-vs-fast-recovery",
		num: "04",
		label: "04 超时重传 vs 3冗余ACK快恢复",
		frame: 1950,
		duration: 900,
		description:
			"超时：ssthresh=cwnd/2, cwnd=1（二次慢开始 8→12 封顶）；3冗余ACK：Reno 直接 cwnd=ssthresh=8，Tahoe 跌回 1",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "超时: cwnd→1  |  3冗余ACK: Reno cwnd→ssthresh(8) vs Tahoe→1",
		mnemonic:
			"超时必回 1；3 个冗余 ACK（共 4 个相同 ACK）触发快重传，Reno 快恢复降到 ssthresh，Tahoe 降到 1",
	},
	{
		id: "exam-summary",
		num: "05",
		label: "05 408 经典计算题与公式总结",
		frame: 2850,
		duration: 750,
		description:
			"串联 0..24 轮完整王道 408 轨迹，拆解经典计算题步进推导与四大高频考场陷阱",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "ssthresh' = ⌊cwnd/2⌋  ·  swnd = min(rwnd, cwnd)",
		mnemonic:
			"做 408 拥塞控制大题三步走：①盯 ssthresh 封顶 ②辨超时与 3-ACK ③别忘最终与 rwnd 取 min",
	},
];

// ============================================================================
// CLASSIC WANGDAO 408 EXACT TRAJECTORY DATA (RTT 0..24)
// ============================================================================
type PhaseKind =
	| "slow-start"
	| "congestion-avoidance"
	| "timeout"
	| "fast-recovery";

interface TrajectoryPoint {
	idx: number;
	rtt: number;
	cwnd: number;
	ssthresh: number;
	phase: PhaseKind;
	segPhase: PhaseKind; // color of incoming segment from prev point
	note: string;
}

const RWND_DEFAULT = 32; // MSS (assume ample receiver buffer)

// 27 vertices (indices 0..26) covering RTT 0..24 with vertical drops at RTT=12 and RTT=20
const RENO_POINTS: TrajectoryPoint[] = [
	{ idx: 0, rtt: 0, cwnd: 1, ssthresh: 16, phase: "slow-start", segPhase: "slow-start", note: "初始 cwnd=1, ssthresh=16" },
	{ idx: 1, rtt: 1, cwnd: 2, ssthresh: 16, phase: "slow-start", segPhase: "slow-start", note: "慢开始 ×2 → 2" },
	{ idx: 2, rtt: 2, cwnd: 4, ssthresh: 16, phase: "slow-start", segPhase: "slow-start", note: "慢开始 ×2 → 4" },
	{ idx: 3, rtt: 3, cwnd: 8, ssthresh: 16, phase: "slow-start", segPhase: "slow-start", note: "慢开始 ×2 → 8" },
	{ idx: 4, rtt: 4, cwnd: 16, ssthresh: 16, phase: "slow-start", segPhase: "slow-start", note: "达到 ssthresh=16，切入拥塞避免" },
	{ idx: 5, rtt: 5, cwnd: 17, ssthresh: 16, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 17" },
	{ idx: 6, rtt: 6, cwnd: 18, ssthresh: 16, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 18" },
	{ idx: 7, rtt: 7, cwnd: 19, ssthresh: 16, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 19" },
	{ idx: 8, rtt: 8, cwnd: 20, ssthresh: 16, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 20" },
	{ idx: 9, rtt: 9, cwnd: 21, ssthresh: 16, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 21" },
	{ idx: 10, rtt: 10, cwnd: 22, ssthresh: 16, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 22" },
	{ idx: 11, rtt: 11, cwnd: 23, ssthresh: 16, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 23" },
	{ idx: 12, rtt: 12, cwnd: 24, ssthresh: 16, phase: "timeout", segPhase: "congestion-avoidance", note: "RTT=12 发生超时 Timeout!" },
	{ idx: 13, rtt: 12, cwnd: 1, ssthresh: 12, phase: "timeout", segPhase: "timeout", note: "超时重传: ssthresh=24/2=12, cwnd=1" },
	{ idx: 14, rtt: 13, cwnd: 2, ssthresh: 12, phase: "slow-start", segPhase: "slow-start", note: "二次慢开始 ×2 → 2" },
	{ idx: 15, rtt: 14, cwnd: 4, ssthresh: 12, phase: "slow-start", segPhase: "slow-start", note: "二次慢开始 ×2 → 4" },
	{ idx: 16, rtt: 15, cwnd: 8, ssthresh: 12, phase: "slow-start", segPhase: "slow-start", note: "二次慢开始 ×2 → 8 (下轮封顶!)" },
	{ idx: 17, rtt: 16, cwnd: 12, ssthresh: 12, phase: "slow-start", segPhase: "slow-start", note: "8→12 直接封顶于 ssthresh=12!" },
	{ idx: 18, rtt: 17, cwnd: 13, ssthresh: 12, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 13" },
	{ idx: 19, rtt: 18, cwnd: 14, ssthresh: 12, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 14" },
	{ idx: 20, rtt: 19, cwnd: 15, ssthresh: 12, phase: "congestion-avoidance", segPhase: "congestion-avoidance", note: "拥塞避免 +1 → 15" },
	{ idx: 21, rtt: 20, cwnd: 16, ssthresh: 12, phase: "fast-recovery", segPhase: "congestion-avoidance", note: "RTT=20 收到 3 个冗余 ACK!" },
	{ idx: 22, rtt: 20, cwnd: 8, ssthresh: 8, phase: "fast-recovery", segPhase: "fast-recovery", note: "Reno 快恢复: ssthresh=8, cwnd=8" },
	{ idx: 23, rtt: 21, cwnd: 9, ssthresh: 8, phase: "fast-recovery", segPhase: "fast-recovery", note: "Reno 拥塞避免 +1 → 9" },
	{ idx: 24, rtt: 22, cwnd: 10, ssthresh: 8, phase: "fast-recovery", segPhase: "fast-recovery", note: "Reno 拥塞避免 +1 → 10" },
	{ idx: 25, rtt: 23, cwnd: 11, ssthresh: 8, phase: "fast-recovery", segPhase: "fast-recovery", note: "Reno 拥塞避免 +1 → 11" },
	{ idx: 26, rtt: 24, cwnd: 12, ssthresh: 8, phase: "fast-recovery", segPhase: "fast-recovery", note: "Reno 拥塞避免 +1 → 12" },
];

// Tahoe comparison branch after 3 Duplicate ACKs at RTT=20 (cwnd=16 -> 1 -> 2 -> 4 -> 8 -> 9)
const TAHOE_BRANCH: Array<{ rtt: number; cwnd: number }> = [
	{ rtt: 20, cwnd: 16 },
	{ rtt: 20, cwnd: 1 },
	{ rtt: 21, cwnd: 2 },
	{ rtt: 22, cwnd: 4 },
	{ rtt: 23, cwnd: 8 },
	{ rtt: 24, cwnd: 9 },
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

function getPhaseStyle(phase: PhaseKind): {
	label: string;
	en: string;
	color: string;
	bg: string;
} {
	if (phase === "slow-start") {
		return {
			label: "慢开始",
			en: "Slow Start",
			color: C.indigo,
			bg: C.indigoBg,
		};
	}
	if (phase === "congestion-avoidance") {
		return {
			label: "拥塞避免",
			en: "Congestion Avoidance",
			color: C.sky,
			bg: C.skyBg,
		};
	}
	if (phase === "timeout") {
		return {
			label: "超时重传",
			en: "Timeout → cwnd=1",
			color: C.rose,
			bg: C.roseBg,
		};
	}
	return {
		label: "快重传 + 快恢复",
		en: "Fast Recovery (Reno)",
		color: C.emerald,
		bg: C.emeraldBg,
	};
}

function getSegmentColor(phase: PhaseKind): string {
	let col: string = C.indigo;
	if (phase === "congestion-avoidance") {
		col = C.sky;
	} else if (phase === "timeout") {
		col = C.rose;
	} else if (phase === "fast-recovery") {
		col = C.emerald;
	}
	return col;
}

function sampleTrajectory(progressIdx: number): {
	rtt: number;
	cwnd: number;
	ssthresh: number;
	phase: PhaseKind;
	note: string;
	exactIdx: number;
} {
	const clamped = Math.max(0, Math.min(RENO_POINTS.length - 1, progressIdx));
	const base = Math.floor(clamped);
	const next = Math.min(RENO_POINTS.length - 1, base + 1);
	const frac = clamped - base;
	const p0 = RENO_POINTS[base];
	const p1 = RENO_POINTS[next];

	const rtt = p0.rtt + (p1.rtt - p0.rtt) * frac;
	const cwnd = p0.cwnd + (p1.cwnd - p0.cwnd) * frac;
	const activePoint = frac > 0.5 ? p1 : p0;

	return {
		rtt,
		cwnd,
		ssthresh: activePoint.ssthresh,
		phase: activePoint.phase,
		note: activePoint.note,
		exactIdx: base,
	};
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
// LIVE STATE GAUGES PANEL (RIGHT COLUMN TOP)
// ============================================================================
const LiveStateGauges: React.FC<{
	rttDisplay: number;
	cwndDisplay: number;
	ssthreshDisplay: number;
	rwnd?: number;
	phase: PhaseKind;
	statusNote: string;
	highlightMetric?: "cwnd" | "ssthresh" | "swnd" | "none";
}> = ({
	rttDisplay,
	cwndDisplay,
	ssthreshDisplay,
	rwnd = RWND_DEFAULT,
	phase,
	statusNote,
	highlightMetric = "none",
}) => {
	const phaseMeta = getPhaseStyle(phase);
	const swnd = Math.min(rwnd, cwndDisplay);

	const gauges: Array<{
		id: string;
		label: string;
		value: string;
		sub: string;
		color: string;
		bg: string;
		highlighted: boolean;
	}> = [
		{
			id: "rtt",
			label: "传输轮次 RTT",
			value: `${Math.round(rttDisplay)}`,
			sub: "轮次 (0..24)",
			color: C.textPrimary,
			bg: C.bg,
			highlighted: false,
		},
		{
			id: "cwnd",
			label: "拥塞窗口 cwnd",
			value: `${Math.round(cwndDisplay)}`,
			sub: "MSS",
			color: phaseMeta.color,
			bg: phaseMeta.bg,
			highlighted: highlightMetric === "cwnd",
		},
		{
			id: "ssthresh",
			label: "慢开始门限 ssthresh",
			value: `${ssthreshDisplay}`,
			sub: "MSS (虚线)",
			color: C.amber,
			bg: C.amberBg,
			highlighted: highlightMetric === "ssthresh",
		},
		{
			id: "swnd",
			label: "发送窗口 swnd",
			value: `${Math.round(swnd)}`,
			sub: `min(${rwnd}, ${Math.round(cwndDisplay)})`,
			color: C.sky,
			bg: C.skyBg,
			highlighted: highlightMetric === "swnd",
		},
	];

	return (
		<Card style={{ padding: "11px 13px" }}>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					marginBottom: 8,
					gap: 8,
				}}
			>
				<div
					style={{
						fontSize: 12,
						fontWeight: 800,
						color: C.textSecondary,
						letterSpacing: 0.2,
					}}
				>
					实时状态仪表盘
				</div>
				<Badge
					text={`${phaseMeta.label} · ${phaseMeta.en}`}
					color={phaseMeta.color}
					bg={phaseMeta.bg}
				/>
			</div>

			<div
				style={{
					display: "grid",
					gridTemplateColumns: "repeat(4, 1fr)",
					gap: 8,
				}}
			>
				{gauges.map((g) => (
					<div
						key={g.id}
						style={{
							background: g.bg,
							border: `1.5px solid ${g.highlighted ? g.color : C.border}`,
							borderRadius: 9,
							padding: "7px 8px",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							textAlign: "center",
						}}
					>
						<span
							style={{
								fontSize: 10,
								fontWeight: 700,
								color: C.textSecondary,
								whiteSpace: "nowrap",
							}}
						>
							{g.label}
						</span>
						<span
							style={{
								fontSize: 22,
								fontWeight: 900,
								fontFamily: FONT_MONO,
								color: g.color,
								lineHeight: 1.15,
								marginTop: 2,
							}}
						>
							{g.value}
						</span>
						<span
							style={{
								fontSize: 9.5,
								fontWeight: 700,
								fontFamily: FONT_MONO,
								color: C.textMuted,
								whiteSpace: "nowrap",
							}}
						>
							{g.sub}
						</span>
					</div>
				))}
			</div>

			<div
				style={{
					marginTop: 8,
					padding: "6px 10px",
					background: C.bg,
					border: `1px solid ${C.border}`,
					borderRadius: 7,
					fontSize: 11.5,
					fontWeight: 700,
					color: C.textPrimary,
					display: "flex",
					alignItems: "center",
					gap: 7,
				}}
			>
				<span
					style={{
						width: 8,
						height: 8,
						borderRadius: "50%",
						background: phaseMeta.color,
						flexShrink: 0,
					}}
				/>
				<span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
					{statusNote}
				</span>
			</div>
		</Card>
	);
};

// ============================================================================
// ANIMATED SVG CWND vs RTT CHART (LEFT STAGE)
// ============================================================================
const TcpCongestionChart: React.FC<{
	progressIdx: number; // 0..26 continuous
	frame: number;
	showTahoe?: boolean;
	tahoeProgress?: number; // 0..5 continuous along TAHOE_BRANCH
	highlightRange?: [number, number] | null; // [rttStart, rttEnd]
	highlightColor?: string;
	showAllAnnotations?: boolean;
	compactHeight?: number;
}> = ({
	progressIdx,
	frame,
	showTahoe = false,
	tahoeProgress = 0,
	highlightRange = null,
	highlightColor = C.indigoBg,
	showAllAnnotations = false,
	compactHeight = 382,
}) => {
	const W = 710;
	const H = compactHeight;
	const padL = 52;
	const padR = 26;
	const padT = 26;
	const padB = 42;
	const plotW = W - padL - padR;
	const plotH = H - padT - padB;

	const xOf = (rtt: number): number => padL + (rtt / 24) * plotW;
	const yOf = (cwnd: number): number => padT + plotH - (cwnd / 26) * plotH;

	const clamped = Math.max(0, Math.min(RENO_POINTS.length - 1, progressIdx));
	const fullSegCount = Math.floor(clamped);
	const segFrac = clamped - fullSegCount;
	const sampled = sampleTrajectory(clamped);

	const activeX = xOf(sampled.rtt);
	const activeY = yOf(sampled.cwnd);
	const activeColor: string = getSegmentColor(sampled.phase);

	// Pulsing ring around active marker
	const pulse = 0.5 + 0.5 * Math.sin(frame * 0.25);

	// Build animated ssthresh dashed horizontal segments
	const currentSsthresh = sampled.ssthresh;
	const showSs2 = clamped >= 12.6 || showAllAnnotations;
	const showSs3 = clamped >= 21.6 || showAllAnnotations;

	// Build Tahoe dashed segments if enabled
	const tahoeClamped = Math.max(0, Math.min(TAHOE_BRANCH.length - 1, tahoeProgress));
	const tahoeFull = Math.floor(tahoeClamped);
	const tahoeFrac = tahoeClamped - tahoeFull;

	return (
		<svg
			width="100%"
			viewBox={`0 0 ${W} ${H}`}
			style={{ display: "block", overflow: "visible" }}
		>
			{/* Plot background */}
			<rect
				x={padL}
				y={padT}
				width={plotW}
				height={plotH}
				rx={6}
				fill="#FFFFFF"
				stroke={C.border}
				strokeWidth={1.2}
			/>

			{/* Optional phase highlight band */}
			{highlightRange && (
				<rect
					x={xOf(highlightRange[0])}
					y={padT + 1}
					width={xOf(highlightRange[1]) - xOf(highlightRange[0])}
					height={plotH - 2}
					fill={highlightColor}
					opacity={0.55}
				/>
			)}

			{/* Horizontal Y gridlines (0..24 step 4) */}
			{[0, 4, 8, 12, 16, 20, 24].map((val) => {
				const y = yOf(val);
				return (
					<g key={`yg-${val}`}>
						<line
							x1={padL}
							y1={y}
							x2={padL + plotW}
							y2={y}
							stroke={val === 0 ? C.borderStrong : C.border}
							strokeWidth={val === 0 ? 1.5 : 1}
							strokeDasharray={val === 0 ? undefined : "3 4"}
						/>
						<text
							x={padL - 8}
							y={y + 4}
							textAnchor="end"
							fontSize={10.5}
							fontWeight={700}
							fontFamily={FONT_MONO}
							fill={C.textSecondary}
						>
							{val}
						</text>
					</g>
				);
			})}

			{/* Vertical X gridlines (0..24 step 2) */}
			{[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24].map((rtt) => {
				const x = xOf(rtt);
				return (
					<g key={`xg-${rtt}`}>
						<line
							x1={x}
							y1={padT}
							x2={x}
							y2={padT + plotH}
							stroke={C.border}
							strokeWidth={1}
							strokeDasharray="3 4"
							opacity={0.7}
						/>
						<text
							x={x}
							y={padT + plotH + 16}
							textAnchor="middle"
							fontSize={10.5}
							fontWeight={700}
							fontFamily={FONT_MONO}
							fill={C.textSecondary}
						>
							{rtt}
						</text>
					</g>
				);
			})}

			{/* Axis Titles */}
			<text
				x={padL + plotW / 2}
				y={H - 6}
				textAnchor="middle"
				fontSize={11.5}
				fontWeight={800}
				fontFamily={FONT_SANS}
				fill={C.textSecondary}
			>
				传输轮次 RTT (0 .. 24)
			</text>
			<text
				x={14}
				y={padT + plotH / 2}
				textAnchor="middle"
				fontSize={11.5}
				fontWeight={800}
				fontFamily={FONT_SANS}
				fill={C.textSecondary}
				transform={`rotate(-90 14 ${padT + plotH / 2})`}
			>
				cwnd (MSS)
			</text>

			{/* ssthresh = 16 dashed amber line (RTT 0..12) */}
			<line
				x1={xOf(0)}
				y1={yOf(16)}
				x2={xOf(12)}
				y2={yOf(16)}
				stroke={C.amber}
				strokeWidth={2}
				strokeDasharray="6 4"
			/>
			<rect
				x={xOf(0.25)}
				y={yOf(16) + 5}
				width={86}
				height={15}
				rx={4}
				fill={C.amberBg}
				stroke={C.amber}
				strokeWidth={1}
			/>
			<text
				x={xOf(0.25) + 43}
				y={yOf(16) + 16}
				textAnchor="middle"
				fontSize={9.5}
				fontWeight={800}
				fontFamily={FONT_MONO}
				fill={C.amberDark}
			>
				ssthresh = 16
			</text>

			{/* ssthresh = 12 dashed amber line (RTT 12..20) */}
			{showSs2 && (
				<g>
					<line
						x1={xOf(12)}
						y1={yOf(16)}
						x2={xOf(12)}
						y2={yOf(12)}
						stroke={C.amber}
						strokeWidth={1.4}
						strokeDasharray="3 3"
						opacity={0.7}
					/>
					<line
						x1={xOf(12)}
						y1={yOf(12)}
						x2={xOf(20)}
						y2={yOf(12)}
						stroke={C.amber}
						strokeWidth={2}
						strokeDasharray="6 4"
					/>
					<rect
						x={xOf(12.3)}
						y={yOf(12) + 5}
						width={86}
						height={15}
						rx={4}
						fill={C.amberBg}
						stroke={C.amber}
						strokeWidth={1}
					/>
					<text
						x={xOf(12.3) + 43}
						y={yOf(12) + 16}
						textAnchor="middle"
						fontSize={9.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
						fill={C.amberDark}
					>
						ssthresh = 12
					</text>
				</g>
			)}

			{/* ssthresh = 8 dashed amber line (RTT 20..24) */}
			{showSs3 && (
				<g>
					<line
						x1={xOf(20)}
						y1={yOf(12)}
						x2={xOf(20)}
						y2={yOf(8)}
						stroke={C.amber}
						strokeWidth={1.4}
						strokeDasharray="3 3"
						opacity={0.7}
					/>
					<line
						x1={xOf(20)}
						y1={yOf(8)}
						x2={xOf(24)}
						y2={yOf(8)}
						stroke={C.amber}
						strokeWidth={2}
						strokeDasharray="6 4"
					/>
					<rect
						x={xOf(20.3)}
						y={yOf(8) + 6}
						width={80}
						height={15}
						rx={4}
						fill={C.amberBg}
						stroke={C.amber}
						strokeWidth={1}
					/>
					<text
						x={xOf(20.3) + 40}
						y={yOf(8) + 17}
						textAnchor="middle"
						fontSize={9.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
						fill={C.amberDark}
					>
						ssthresh = 8
					</text>
				</g>
			)}

			{/* Active ssthresh indicator tick on right axis */}
			<circle
				cx={padL + plotW}
				cy={yOf(currentSsthresh)}
				r={3.5}
				fill={C.amber}
			/>

			{/* Tahoe dashed comparison branch (RTT 20..24) */}
			{showTahoe && tahoeClamped > 0.05 && (
				<g>
					{TAHOE_BRANCH.map((pt, i) => {
						if (i === 0 || i > tahoeFull + 1) return null;
						const prev = TAHOE_BRANCH[i - 1];
						const isPartial = i === tahoeFull + 1;
						const t = isPartial ? tahoeFrac : 1;
						const x2 = xOf(prev.rtt + (pt.rtt - prev.rtt) * t);
						const y2 = yOf(prev.cwnd + (pt.cwnd - prev.cwnd) * t);
						return (
							<line
								key={`tahoe-seg-${i}`}
								x1={xOf(prev.rtt)}
								y1={yOf(prev.cwnd)}
								x2={x2}
								y2={y2}
								stroke={C.rose}
								strokeWidth={2.4}
								strokeDasharray="5 4"
								opacity={0.85}
							/>
						);
					})}
					{TAHOE_BRANCH.map((pt, i) => {
						if (i === 0 || i > tahoeFull) return null;
						return (
							<circle
								key={`tahoe-pt-${i}`}
								cx={xOf(pt.rtt)}
								cy={yOf(pt.cwnd)}
								r={3.2}
								fill="#FFFFFF"
								stroke={C.rose}
								strokeWidth={2}
							/>
						);
					})}
					{tahoeClamped >= 3.5 && (
						<g>
							<rect
								x={xOf(21.1)}
								y={yOf(3.2)}
								width={76}
								height={17}
								rx={4}
								fill={C.roseBg}
								stroke={C.rose}
								strokeWidth={1}
							/>
							<text
								x={xOf(21.1) + 38}
								y={yOf(3.2) + 12}
								textAnchor="middle"
								fontSize={9.5}
								fontWeight={800}
								fontFamily={FONT_MONO}
								fill={C.roseDark}
							>
								Tahoe (→1)
							</text>
						</g>
					)}
				</g>
			)}

			{/* Reno main trajectory segments */}
			{RENO_POINTS.map((pt, i) => {
				if (i === 0 || i > fullSegCount + 1) return null;
				const prev = RENO_POINTS[i - 1];
				const isPartial = i === fullSegCount + 1;
				const t = isPartial ? segFrac : 1;
				const x1 = xOf(prev.rtt);
				const y1 = yOf(prev.cwnd);
				const x2 = xOf(prev.rtt + (pt.rtt - prev.rtt) * t);
				const y2 = yOf(prev.cwnd + (pt.cwnd - prev.cwnd) * t);
				const col: string = getSegmentColor(pt.segPhase);
				const isVerticalDrop = pt.rtt === prev.rtt;

				return (
					<line
						key={`reno-seg-${i}`}
						x1={x1}
						y1={y1}
						x2={x2}
						y2={y2}
						stroke={col}
						strokeWidth={isVerticalDrop ? 2.6 : 3.2}
						strokeDasharray={isVerticalDrop ? "4 3" : undefined}
						strokeLinecap="round"
					/>
				);
			})}

			{/* Vertex dots along drawn Reno path */}
			{RENO_POINTS.map((pt, i) => {
				if (i > fullSegCount) return null;
				const col: string = getSegmentColor(pt.phase);
				const isKeyPoint =
					i === 0 ||
					i === 4 ||
					i === 12 ||
					i === 13 ||
					i === 17 ||
					i === 21 ||
					i === 22 ||
					i === 26;
				return (
					<circle
						key={`reno-pt-${i}`}
						cx={xOf(pt.rtt)}
						cy={yOf(pt.cwnd)}
						r={isKeyPoint ? 4.4 : 3.0}
						fill="#FFFFFF"
						stroke={col}
						strokeWidth={isKeyPoint ? 2.4 : 1.8}
					/>
				);
			})}

			{/* Key Milestone Callout Annotations */}
			{(clamped >= 4 || showAllAnnotations) && (
				<g>
					<rect
						x={xOf(4) - 42}
						y={yOf(16) - 24}
						width={84}
						height={17}
						rx={4}
						fill={C.indigoBg}
						stroke={C.indigo}
						strokeWidth={1}
					/>
					<text
						x={xOf(4)}
						y={yOf(16) - 12}
						textAnchor="middle"
						fontSize={9.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
						fill={C.indigoDark}
					>
						(4, 16) 拐点
					</text>
				</g>
			)}

			{(clamped >= 12 || showAllAnnotations) && (
				<g>
					<rect
						x={xOf(12) - 56}
						y={yOf(24) - 22}
						width={112}
						height={17}
						rx={4}
						fill={C.roseBg}
						stroke={C.rose}
						strokeWidth={1}
					/>
					<text
						x={xOf(12)}
						y={yOf(24) - 10}
						textAnchor="middle"
						fontSize={9.5}
						fontWeight={800}
						fontFamily={FONT_SANS}
						fill={C.roseDark}
					>
						超时 (12, 24) → 1
					</text>
				</g>
			)}

			{(clamped >= 17 || showAllAnnotations) && (
				<g>
					<rect
						x={xOf(16) - 54}
						y={yOf(12) - 24}
						width={108}
						height={17}
						rx={4}
						fill={C.amberBg}
						stroke={C.amber}
						strokeWidth={1.2}
					/>
					<text
						x={xOf(16)}
						y={yOf(12) - 12}
						textAnchor="middle"
						fontSize={9.5}
						fontWeight={800}
						fontFamily={FONT_SANS}
						fill={C.amberDark}
					>
						8→12 封顶陷阱!
					</text>
				</g>
			)}

			{(clamped >= 21 || showAllAnnotations) && (
				<g>
					<rect
						x={xOf(20) - 58}
						y={yOf(16) - 24}
						width={116}
						height={17}
						rx={4}
						fill={C.emeraldBg}
						stroke={C.emerald}
						strokeWidth={1}
					/>
					<text
						x={xOf(20)}
						y={yOf(16) - 12}
						textAnchor="middle"
						fontSize={9.5}
						fontWeight={800}
						fontFamily={FONT_SANS}
						fill={C.emeraldDark}
					>
						3冗余ACK (20,16)→8
					</text>
				</g>
			)}

			{(clamped >= 25.5 || showAllAnnotations) && (
				<g>
					<rect
						x={xOf(21.4)}
						y={yOf(13.2)}
						width={72}
						height={17}
						rx={4}
						fill={C.emeraldBg}
						stroke={C.emerald}
						strokeWidth={1}
					/>
					<text
						x={xOf(21.4) + 36}
						y={yOf(13.2) + 12}
						textAnchor="middle"
						fontSize={9.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
						fill={C.emeraldDark}
					>
						Reno (→8)
					</text>
				</g>
			)}

			{/* Pulsing Active Point Marker */}
			<circle
				cx={activeX}
				cy={activeY}
				r={7 + pulse * 5}
				fill={activeColor}
				opacity={0.22 * (1 - pulse * 0.4)}
			/>
			<circle
				cx={activeX}
				cy={activeY}
				r={5.5}
				fill={activeColor}
				stroke="#FFFFFF"
				strokeWidth={2}
			/>
		</svg>
	);
};

// Legend bar under SVG Chart
const ChartLegend: React.FC<{ showTahoe?: boolean }> = ({ showTahoe = true }) => {
	const items: Array<{ label: string; color: string; dashed?: boolean }> = [
		{ label: "慢开始 (×2)", color: C.indigo },
		{ label: "拥塞避免 (+1)", color: C.sky },
		{ label: "超时重传 (→1)", color: C.rose },
		{ label: "Reno 快恢复 (→ssthresh)", color: C.emerald },
		{ label: "ssthresh 门限", color: C.amber, dashed: true },
	];
	if (showTahoe) {
		items.push({ label: "Tahoe 对比 (→1)", color: C.rose, dashed: true });
	}
	return (
		<div
			style={{
				display: "flex",
				flexWrap: "wrap",
				alignItems: "center",
				justifyContent: "center",
				gap: 12,
				paddingTop: 6,
			}}
		>
			{items.map((it) => (
				<div
					key={it.label}
					style={{
						display: "flex",
						alignItems: "center",
						gap: 5,
						fontSize: 10.5,
						fontWeight: 700,
						color: C.textSecondary,
					}}
				>
					<span
						style={{
							width: 16,
							height: 0,
							borderTop: `2.5px ${it.dashed ? "dashed" : "solid"} ${it.color}`,
							display: "inline-block",
						}}
					/>
					<span>{it.label}</span>
				</div>
			))}
		</div>
	);
};

// ============================================================================
// CHAPTER 01: 发送窗口与四阶段总览 (240 frames)
// ============================================================================
const Chapter01Overview: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	const { fps } = useVideoConfig();
	const progressIdx = interpolate(localFrame, [10, 195], [0, 26], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const tahoeProgress = interpolate(localFrame, [155, 205], [0, 5], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});
	const sampled = sampleTrajectory(progressIdx);

	const card1Pop = spring({
		frame: Math.max(0, localFrame - 12),
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const card2Pop = spring({
		frame: Math.max(0, localFrame - 35),
		fps,
		config: { damping: 16, stiffness: 120 },
	});

	const phases: Array<{
		num: string;
		name: string;
		rule: string;
		color: string;
		bg: string;
	}> = [
		{ num: "①", name: "慢开始", rule: "cwnd × 2 / RTT", color: C.indigo, bg: C.indigoBg },
		{ num: "②", name: "拥塞避免", rule: "cwnd + 1 / RTT", color: C.sky, bg: C.skyBg },
		{ num: "③", name: "快重传", rule: "收 3 个冗余 ACK 立即重传", color: C.emerald, bg: C.emeraldBg },
		{ num: "④", name: "快恢复", rule: "ssthresh=cwnd/2, cwnd=ssthresh", color: C.emerald, bg: C.emeraldBg },
	];

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.42fr 1fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Full Trajectory Preview */}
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
						王道 408 经典拥塞控制全程轨迹（RTT 0..24）
					</span>
					<Badge text="初始 ssthresh = 16 MSS" color={C.amber} bg={C.amberBg} mono />
				</div>
				<TcpCongestionChart
					progressIdx={progressIdx}
					frame={localFrame}
					showTahoe={true}
					tahoeProgress={tahoeProgress}
					compactHeight={410}
				/>
				<ChartLegend showTahoe={true} />
			</Card>

			{/* RIGHT: Gauges + swnd Formula + 4 Phases */}
			<div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
				<LiveStateGauges
					rttDisplay={sampled.rtt}
					cwndDisplay={sampled.cwnd}
					ssthreshDisplay={sampled.ssthresh}
					phase={sampled.phase}
					statusNote={sampled.note}
					highlightMetric="swnd"
				/>

				{/* Flow Control vs Congestion Control */}
				<Card
					accentLeft={C.sky}
					style={{
						opacity: card1Pop,
						transform: `translateY(${(1 - card1Pop) * 10}px)`,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 6,
						}}
					>
						<span style={{ fontSize: 12.5, fontWeight: 800, color: C.textPrimary }}>
							核心关系：流量控制 vs 拥塞控制
						</span>
						<Badge text="swnd = min(rwnd, cwnd)" color={C.sky} bg={C.skyBg} mono />
					</div>
					<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 8,
								padding: "7px 9px",
							}}
						>
							<div style={{ fontSize: 11.5, fontWeight: 800, color: C.sky }}>
								rwnd（接收窗口）
							</div>
							<div style={{ fontSize: 11, color: C.textSecondary, marginTop: 3, lineHeight: 1.45 }}>
								点对点<b>流量控制</b>，由接收方缓存余量决定，经 TCP 首部窗口字段通告。
							</div>
						</div>
						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 8,
								padding: "7px 9px",
							}}
						>
							<div style={{ fontSize: 11.5, fontWeight: 800, color: C.indigo }}>
								cwnd（拥塞窗口）
							</div>
							<div style={{ fontSize: 11, color: C.textSecondary, marginTop: 3, lineHeight: 1.45 }}>
								网络全局<b>拥塞控制</b>，由发送方根据丢包/超时与 ACK 动态估算。
							</div>
						</div>
					</div>
				</Card>

				{/* 4 Phases Grid */}
				<Card
					accentLeft={C.indigo}
					style={{
						flex: 1,
						opacity: card2Pop,
						transform: `translateY(${(1 - card2Pop) * 10}px)`,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ fontSize: 12.5, fontWeight: 800, color: C.textPrimary, marginBottom: 6 }}>
						TCP 拥塞控制四大算法（Reno 标准）
					</div>
					<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7, flex: 1 }}>
						{phases.map((p) => (
							<div
								key={p.name}
								style={{
									background: p.bg,
									border: `1px solid ${p.color}35`,
									borderRadius: 8,
									padding: "7px 9px",
									display: "flex",
									flexDirection: "column",
									justifyContent: "center",
								}}
							>
								<div style={{ fontSize: 12, fontWeight: 800, color: p.color }}>
									{p.num} {p.name}
								</div>
								<div
									style={{
										fontSize: 10.5,
										fontWeight: 700,
										fontFamily: FONT_MONO,
										color: C.textSecondary,
										marginTop: 2,
									}}
								>
									{p.rule}
								</div>
							</div>
						))}
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 02: 慢开始（指数翻倍） (270 frames)
// ============================================================================
const Chapter02SlowStart: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	// Animate smoothly from RTT 0 to RTT 4 (indices 0..4)
	const progressIdx = interpolate(localFrame, [15, 200], [0, 4], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const sampled = sampleTrajectory(progressIdx);
	const currentRttInt = Math.min(4, Math.floor(progressIdx + 0.01));

	const steps = [
		{ rtt: 0, cwnd: 1, acks: "+1 ACK" },
		{ rtt: 1, cwnd: 2, acks: "+2 ACK" },
		{ rtt: 2, cwnd: 4, acks: "+4 ACK" },
		{ rtt: 3, cwnd: 8, acks: "+8 ACK" },
		{ rtt: 4, cwnd: 16, acks: "触及 ssthresh" },
	];

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.42fr 1fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Chart + Exponential Packet Burst Strip */}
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
						慢开始阶段：RTT 0 → 4 指数翻倍（1 → 2 → 4 → 8 → 16）
					</span>
					<Badge text="每 RTT 翻倍 (×2)" color={C.indigo} bg={C.indigoBg} mono />
				</div>

				<TcpCongestionChart
					progressIdx={progressIdx}
					frame={localFrame}
					highlightRange={[0, 4]}
					highlightColor={C.indigoBg}
					compactHeight={350}
				/>

				{/* Exponential step strip */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "repeat(5, 1fr)",
						gap: 7,
						marginTop: 6,
					}}
				>
					{steps.map((st, idx) => {
						const isActive = idx === currentRttInt;
						const isPassed = idx < currentRttInt;
						let bg: string = C.bg;
						let borderCol: string = C.border;
						let numCol: string = C.textMuted;
						if (isActive) {
							bg = C.indigoBg;
							borderCol = C.indigo;
							numCol = C.indigoDark;
						} else if (isPassed) {
							bg = C.cardAlt;
							borderCol = C.borderStrong;
							numCol = C.textPrimary;
						}
						return (
							<div
								key={st.rtt}
								style={{
									background: bg,
									border: `1.5px solid ${borderCol}`,
									borderRadius: 8,
									padding: "5px 6px",
									textAlign: "center",
								}}
							>
								<div style={{ fontSize: 10, fontWeight: 700, fontFamily: FONT_MONO, color: C.textSecondary }}>
									RTT={st.rtt}
								</div>
								<div style={{ fontSize: 15, fontWeight: 900, fontFamily: FONT_MONO, color: numCol }}>
									{st.cwnd} MSS
								</div>
								<div style={{ fontSize: 9.5, fontWeight: 700, color: isActive ? C.indigo : C.textMuted }}>
									{st.acks}
								</div>
							</div>
						);
					})}
				</div>
			</Card>

			{/* RIGHT: Gauges + Mechanism + 408 Exam Trap */}
			<div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
				<LiveStateGauges
					rttDisplay={sampled.rtt}
					cwndDisplay={sampled.cwnd}
					ssthreshDisplay={sampled.ssthresh}
					phase="slow-start"
					statusNote={sampled.note}
					highlightMetric="cwnd"
				/>

				<Card accentLeft={C.indigo}>
					<div style={{ fontSize: 12.5, fontWeight: 800, color: C.indigoDark, marginBottom: 6 }}>
						指数增长的底层驱动：ACK 触发机制
					</div>
					<div style={{ fontSize: 11.8, color: C.textSecondary, lineHeight: 1.6 }}>
						<div>
							• 初始置 <b style={{ color: C.textPrimary, fontFamily: FONT_MONO }}>cwnd = 1 MSS</b>，由小到大试探网络拥塞程度。
						</div>
						<div>
							• 每收到 <b>1 个新的确认 ACK</b>，就令{" "}
							<b style={{ color: C.indigo, fontFamily: FONT_MONO }}>cwnd = cwnd + 1</b>。
						</div>
						<div>
							• 1 个 RTT 内发送的 <span style={{ fontFamily: FONT_MONO }}>cwnd</span> 个报文段全部被确认 ⇒ 经过 1 个 RTT 后{" "}
							<b style={{ color: C.indigoDark, fontFamily: FONT_MONO }}>cwnd × 2</b>。
						</div>
					</div>
				</Card>

				<Card accentLeft={C.amber} style={{ flex: 1 }}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 6,
						}}
					>
						<span style={{ fontSize: 12.5, fontWeight: 800, color: C.amberDark }}>
							408 考场高频易错点
						</span>
						<Badge text="必考陷阱" color={C.amber} bg={C.amberBg} />
					</div>
					<div style={{ fontSize: 11.5, color: C.textSecondary, lineHeight: 1.6 }}>
						<div style={{ marginBottom: 5 }}>
							<b style={{ color: C.textPrimary }}>1. “慢开始”并不慢：</b>
							“慢”指起点低（从 1 开始），增长速度实为<b>指数级</b>。
						</div>
						<div style={{ marginBottom: 5 }}>
							<b style={{ color: C.textPrimary }}>2. 门限切换条件：</b>
							当 <span style={{ fontFamily: FONT_MONO, fontWeight: 700 }}>cwnd &lt; ssthresh</span> 用慢开始；
							<span style={{ fontFamily: FONT_MONO, fontWeight: 700 }}>cwnd &gt; ssthresh</span> 用拥塞避免；
							<b>相等时</b>（如 RTT=4, cwnd=16）两者皆可，408 习惯切入<b>拥塞避免</b>。
						</div>
						<div>
							<b style={{ color: C.amberDark }}>3. 封顶原则（预告）：</b>
							若下轮翻倍会超过 <span style={{ fontFamily: FONT_MONO }}>ssthresh</span>，则直接封顶为{" "}
							<span style={{ fontFamily: FONT_MONO, fontWeight: 800 }}>ssthresh</span>！
						</div>
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 03: 拥塞避免（线性 +1） (270 frames)
// ============================================================================
const Chapter03CongestionAvoidance: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Animate from RTT 4 (idx 4, cwnd 16) to RTT 12 (idx 12, cwnd 24)
	const progressIdx = interpolate(localFrame, [15, 215], [4, 12], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const sampled = sampleTrajectory(progressIdx);
	const reachedTimeout = progressIdx >= 11.85;

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.42fr 1fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Chart focusing on RTT 4..12 */}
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
						拥塞避免阶段：RTT 4 → 12 线性增长（16 → 17 → … → 24）
					</span>
					<Badge text="加法增大 +1 MSS / RTT" color={C.sky} bg={C.skyBg} mono />
				</div>

				<TcpCongestionChart
					progressIdx={progressIdx}
					frame={localFrame}
					highlightRange={[4, 12]}
					highlightColor={C.skyBg}
					compactHeight={388}
				/>

				<ChartLegend showTahoe={false} />
			</Card>

			{/* RIGHT: Gauges + Linear +1 Explanation + Exam Trap */}
			<div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
				<LiveStateGauges
					rttDisplay={sampled.rtt}
					cwndDisplay={sampled.cwnd}
					ssthreshDisplay={sampled.ssthresh}
					phase={reachedTimeout ? "timeout" : "congestion-avoidance"}
					statusNote={sampled.note}
					highlightMetric="cwnd"
				/>

				<Card accentLeft={C.sky}>
					<div style={{ fontSize: 12.5, fontWeight: 800, color: C.skyDark, marginBottom: 6 }}>
						加法增大（AIMD 中的 AI）原理
					</div>
					<div style={{ fontSize: 11.8, color: C.textSecondary, lineHeight: 1.6 }}>
						<div>
							• 每收到 1 个 ACK，令{" "}
							<b style={{ color: C.sky, fontFamily: FONT_MONO }}>cwnd += 1 / cwnd</b>。
						</div>
						<div>
							• 经过 1 个完整 RTT（收到 <span style={{ fontFamily: FONT_MONO }}>cwnd</span> 个 ACK）后，累计增量为{" "}
							<b style={{ color: C.skyDark, fontFamily: FONT_MONO }}>+1 MSS</b>。
						</div>
						<div>
							• 本段共耗时 <b>8 个 RTT</b>（RTT 5..12），窗口从{" "}
							<span style={{ fontFamily: FONT_MONO, fontWeight: 800 }}>16 → 24 MSS</span>，稳健试探网络容量上限。
						</div>
					</div>
				</Card>

				<Card accentLeft={reachedTimeout ? C.rose : C.amber} style={{ flex: 1 }}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 6,
						}}
					>
						<span
							style={{
								fontSize: 12.5,
								fontWeight: 800,
								color: reachedTimeout ? C.roseDark : C.amberDark,
							}}
						>
							{reachedTimeout
								? "临界点触发：RTT = 12 发生超时！"
								: "408 概念辨析：拥塞避免 ≠ 无拥塞"}
						</span>
						<Badge
							text={reachedTimeout ? "cwnd = 24 超时" : "概念陷阱"}
							color={reachedTimeout ? C.rose : C.amber}
							bg={reachedTimeout ? C.roseBg : C.amberBg}
						/>
					</div>
					<div style={{ fontSize: 11.5, color: C.textSecondary, lineHeight: 1.6 }}>
						<div style={{ marginBottom: 6 }}>
							• <b>“拥塞避免”</b>并不能完全避免拥塞，只是将窗口增长率从指数降为线性，使网络<b>比较不容易</b>出现拥塞。
						</div>
						<div>
							• 随着窗口线性爬升至 <b style={{ color: C.rose, fontFamily: FONT_MONO }}>cwnd = 24 MSS</b>，路由器队列溢出导致报文段丢失，触发<b>超时重传（Timeout）</b>，下一章立刻观察乘法减小！
						</div>
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: 超时重传 vs 3冗余ACK快恢复 (360 frames)
// ============================================================================
const Chapter04TimeoutVsFastRecovery: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Sub-phase A (0..180): idx 12 -> 21 (Timeout drop to 1, Slow Start 1->2->4->8->12 capped, CA 13->16)
	// Sub-phase B (180..360): idx 21 -> 26 (3-Dup-ACK: Reno 16->8->9->10->11->12 vs Tahoe 16->1->2->4->8->9)
	const progressIdx =
		localFrame < 180
			? interpolate(localFrame, [8, 168], [12, 21], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
					easing: easeInOutCubic,
				})
			: interpolate(localFrame, [185, 325], [21, 26], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
					easing: easeInOutCubic,
				});

	const tahoeProgress = interpolate(localFrame, [195, 325], [0, 5], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	const sampled = sampleTrajectory(progressIdx);
	const inSubPhaseB = localFrame >= 178;
	const inCapTrap = progressIdx >= 15.5 && progressIdx <= 18.2;

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.42fr 1fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Chart with Timeout drop, 8->12 cap, and Reno vs Tahoe split */}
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
						{inSubPhaseB
							? "RTT=20 收到 3 冗余 ACK：Reno 快恢复 vs Tahoe 跌回 1"
							: "RTT=12 超时重传与二次慢开始（8 → 12 封顶陷阱）"}
					</span>
					<Badge
						text={inSubPhaseB ? "Reno vs Tahoe" : "Timeout → ssthresh=12"}
						color={inSubPhaseB ? C.emerald : C.rose}
						bg={inSubPhaseB ? C.emeraldBg : C.roseBg}
						mono
					/>
				</div>

				<TcpCongestionChart
					progressIdx={progressIdx}
					frame={localFrame}
					showTahoe={inSubPhaseB}
					tahoeProgress={tahoeProgress}
					highlightRange={inSubPhaseB ? [20, 24] : [12, 16]}
					highlightColor={inSubPhaseB ? C.emeraldBg : C.roseBg}
					compactHeight={388}
				/>

				<ChartLegend showTahoe={true} />
			</Card>

			{/* RIGHT: Gauges + Tahoe vs Reno Comparison Table + Trap Callout */}
			<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
				<LiveStateGauges
					rttDisplay={sampled.rtt}
					cwndDisplay={sampled.cwnd}
					ssthreshDisplay={sampled.ssthresh}
					phase={sampled.phase}
					statusNote={sampled.note}
					highlightMetric={inSubPhaseB ? "cwnd" : "ssthresh"}
				/>

				{/* Tahoe vs Reno Comparison Table */}
				<Card accentLeft={inSubPhaseB ? C.emerald : C.rose} style={{ padding: "10px 12px" }}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 6,
						}}
					>
						<span style={{ fontSize: 12.5, fontWeight: 800, color: C.textPrimary }}>
							TCP Tahoe vs TCP Reno 响应对比
						</span>
						<Badge text="乘法减小 MD" color={C.emerald} bg={C.emeraldBg} />
					</div>
					<table
						style={{
							width: "100%",
							borderCollapse: "collapse",
							fontSize: 11,
							fontFamily: FONT_SANS,
						}}
					>
						<thead>
							<tr style={{ background: C.cardAlt, color: C.textSecondary }}>
								<th style={{ padding: "5px 6px", textAlign: "left", border: `1px solid ${C.border}` }}>
									丢包事件
								</th>
								<th style={{ padding: "5px 6px", textAlign: "left", border: `1px solid ${C.border}`, color: C.roseDark }}>
									TCP Tahoe
								</th>
								<th style={{ padding: "5px 6px", textAlign: "left", border: `1px solid ${C.border}`, color: C.emeraldDark }}>
									TCP Reno (408默认)
								</th>
							</tr>
						</thead>
						<tbody>
							<tr style={{ background: !inSubPhaseB ? C.roseBg : C.bg }}>
								<td style={{ padding: "5px 6px", fontWeight: 800, border: `1px solid ${C.border}` }}>
									超时 Timeout
									<div style={{ fontSize: 9.5, color: C.textMuted, fontFamily: FONT_MONO }}>RTT=12 (24)</div>
								</td>
								<td style={{ padding: "5px 6px", fontFamily: FONT_MONO, fontWeight: 700, border: `1px solid ${C.border}` }}>
									ssthresh=12
									<br />
									cwnd → 1
								</td>
								<td style={{ padding: "5px 6px", fontFamily: FONT_MONO, fontWeight: 700, border: `1px solid ${C.border}` }}>
									ssthresh=12
									<br />
									cwnd → 1
								</td>
							</tr>
							<tr style={{ background: inSubPhaseB ? C.emeraldBg : C.bg }}>
								<td style={{ padding: "5px 6px", fontWeight: 800, border: `1px solid ${C.border}` }}>
									3 个冗余 ACK
									<div style={{ fontSize: 9.5, color: C.textMuted, fontFamily: FONT_MONO }}>RTT=20 (16)</div>
								</td>
								<td style={{ padding: "5px 6px", fontFamily: FONT_MONO, fontWeight: 700, color: C.roseDark, border: `1px solid ${C.border}` }}>
									ssthresh=8
									<br />
									cwnd → 1 (2,4,8,9)
								</td>
								<td style={{ padding: "5px 6px", fontFamily: FONT_MONO, fontWeight: 800, color: C.emeraldDark, border: `1px solid ${C.border}` }}>
									ssthresh=8
									<br />
									cwnd → 8 (9,10,11,12)
								</td>
							</tr>
						</tbody>
					</table>
				</Card>

				{/* Dynamic 408 Trap Box */}
				<Card
					accentLeft={inCapTrap ? C.amber : inSubPhaseB ? C.emerald : C.rose}
					style={{ flex: 1, padding: "10px 12px" }}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 5,
						}}
					>
						<span style={{ fontSize: 12, fontWeight: 800, color: C.textPrimary }}>
							{inSubPhaseB
								? "408 考点：为什么 3 个冗余 ACK 不回 1？"
								: "408 头号计算陷阱：8 → 12 封顶！"}
						</span>
						<Badge
							text={inSubPhaseB ? "快重传 + 快恢复" : "ssthresh 截断"}
							color={inSubPhaseB ? C.emerald : C.amber}
							bg={inSubPhaseB ? C.emeraldBg : C.amberBg}
						/>
					</div>
					{inSubPhaseB ? (
						<div style={{ fontSize: 11.3, color: C.textSecondary, lineHeight: 1.55 }}>
							收到 <b>3 个重复 ACK</b>（即连续 4 个相同确认号）说明后续报文仍能到达接收方，网络只是<b>轻度拥塞</b>，因此 Reno 执行快重传后跳过慢开始，直接置{" "}
							<b style={{ color: C.emeraldDark, fontFamily: FONT_MONO }}>cwnd = ssthresh = 8</b> 进入拥塞避免！
						</div>
					) : (
						<div style={{ fontSize: 11.3, color: C.textSecondary, lineHeight: 1.55 }}>
							二次慢开始在 RTT=15 时 <span style={{ fontFamily: FONT_MONO, fontWeight: 700 }}>cwnd = 8</span>。若盲目翻倍将得 16，已超过{" "}
							<b style={{ color: C.amberDark, fontFamily: FONT_MONO }}>ssthresh = 12</b>！408 规定此时直接截断封顶为{" "}
							<b style={{ color: C.amberDark, fontFamily: FONT_MONO }}>12</b>，下一轮 RTT=17 立即进入拥塞避免（13, 14, 15, 16）。
						</div>
					)}
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 05: 408 经典计算题与公式总结 (300 frames)
// ============================================================================
const Chapter05ExamSummary: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	const { fps } = useVideoConfig();

	const step1 = spring({ frame: Math.max(0, localFrame - 10), fps, config: { damping: 16, stiffness: 120 } });
	const step2 = spring({ frame: Math.max(0, localFrame - 55), fps, config: { damping: 16, stiffness: 120 } });
	const step3 = spring({ frame: Math.max(0, localFrame - 105), fps, config: { damping: 16, stiffness: 120 } });
	const step4 = spring({ frame: Math.max(0, localFrame - 155), fps, config: { damping: 16, stiffness: 120 } });

	const calcSteps = [
		{
			prog: step1,
			tag: "步骤 1 · 慢开始",
			color: C.indigo,
			bg: C.indigoBg,
			text: "RTT 0..4：1 → 2 → 4 → 8 → 16 KB（触及 ssthresh = 16 KB）",
		},
		{
			prog: step2,
			tag: "步骤 2 · 拥塞避免与超时",
			color: C.rose,
			bg: C.roseBg,
			text: "RTT 5..12：17 → … → 24 KB 发生超时 ⇒ ssthresh = 24/2 = 12，cwnd = 1",
		},
		{
			prog: step3,
			tag: "步骤 3 · 二次慢开始封顶",
			color: C.amber,
			bg: C.amberBg,
			text: "RTT 13..16：2 → 4 → 8 → 12 KB（8×2=16 > 12，必须封顶为 12！）",
		},
		{
			prog: step4,
			tag: "步骤 4 · 3冗余ACK与rwnd",
			color: C.emerald,
			bg: C.emeraldBg,
			text: "RTT 20 (16 KB) 3-ACK ⇒ Reno cwnd=8 (9..12)；若题目给 rwnd=10 KB，则 swnd 封顶 10 KB！",
		},
	];

	return (
		<div
			style={{
				display: "grid",
				gridTemplateColumns: "1.35fr 1fr",
				gap: 14,
				height: "100%",
			}}
		>
			{/* LEFT: Full Annotated Reference Chart + Core Formula Strip */}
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
						408 拥塞控制全景速查图（含全部关键拐点）
					</span>
					<Badge text="完整 0..24 RTT" color={C.amber} bg={C.amberBg} mono />
				</div>

				<TcpCongestionChart
					progressIdx={26}
					frame={localFrame}
					showTahoe={true}
					tahoeProgress={5}
					showAllAnnotations={true}
					compactHeight={350}
				/>

				{/* 3 Core Formulas Strip */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "repeat(3, 1fr)",
						gap: 8,
						marginTop: 6,
					}}
				>
					<div
						style={{
							background: C.skyBg,
							border: `1px solid ${C.sky}45`,
							borderRadius: 8,
							padding: "6px 8px",
							textAlign: "center",
						}}
					>
						<div style={{ fontSize: 10, fontWeight: 700, color: C.skyDark }}>发送窗口上限</div>
						<div style={{ fontSize: 11.5, fontWeight: 900, fontFamily: FONT_MONO, color: C.textPrimary, marginTop: 2 }}>
							swnd = min(rwnd, cwnd)
						</div>
					</div>
					<div
						style={{
							background: C.amberBg,
							border: `1px solid ${C.amber}45`,
							borderRadius: 8,
							padding: "6px 8px",
							textAlign: "center",
						}}
					>
						<div style={{ fontSize: 10, fontWeight: 700, color: C.amberDark }}>门限减半规则</div>
						<div style={{ fontSize: 11.5, fontWeight: 900, fontFamily: FONT_MONO, color: C.textPrimary, marginTop: 2 }}>
							ssthresh&apos; = max(⌊cwnd/2⌋, 2)
						</div>
					</div>
					<div
						style={{
							background: C.emeraldBg,
							border: `1px solid ${C.emerald}45`,
							borderRadius: 8,
							padding: "6px 8px",
							textAlign: "center",
						}}
					>
						<div style={{ fontSize: 10, fontWeight: 700, color: C.emeraldDark }}>稳态平均吞吐量</div>
						<div style={{ fontSize: 11.5, fontWeight: 900, fontFamily: FONT_MONO, color: C.textPrimary, marginTop: 2 }}>
							Thr ≈ 0.75 × W_max / RTT
						</div>
					</div>
				</div>
			</Card>

			{/* RIGHT: Classic 408 Problem Walkthrough + 4-Point Exam Checklist */}
			<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
				<Card accentLeft={C.indigo} style={{ padding: "10px 12px" }}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 6,
						}}
					>
						<span style={{ fontSize: 12.5, fontWeight: 800, color: C.textPrimary }}>
							408 经典真题演练（MSS = 1 KB）
						</span>
						<Badge text="真题步进" color={C.indigo} bg={C.indigoBg} />
					</div>
					<div
						style={{
							fontSize: 11,
							color: C.textSecondary,
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 7,
							padding: "6px 8px",
							marginBottom: 8,
							lineHeight: 1.45,
						}}
					>
						<b>题干：</b>设 <span style={{ fontFamily: FONT_MONO }}>MSS=1KB</span>，初始{" "}
						<span style={{ fontFamily: FONT_MONO }}>ssthresh=16KB</span>，在{" "}
						<span style={{ fontFamily: FONT_MONO }}>cwnd=24KB</span> 超时、随后{" "}
						<span style={{ fontFamily: FONT_MONO }}>cwnd=16KB</span> 收 3 个冗余 ACK，求各阶段窗口变化。
					</div>

					<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
						{calcSteps.map((st) => (
							<div
								key={st.tag}
								style={{
									opacity: st.prog,
									transform: `translateX(${(1 - st.prog) * 14}px)`,
									background: st.bg,
									border: `1px solid ${st.color}40`,
									borderRadius: 8,
									padding: "6px 9px",
								}}
							>
								<div style={{ fontSize: 10.5, fontWeight: 800, color: st.color }}>
									{st.tag}
								</div>
								<div
									style={{
										fontSize: 11,
										fontWeight: 700,
										color: C.textPrimary,
										marginTop: 1,
										lineHeight: 1.35,
									}}
								>
									{st.text}
								</div>
							</div>
						))}
					</div>
				</Card>

				<Card accentLeft={C.amber} style={{ flex: 1, padding: "9px 12px" }}>
					<div style={{ fontSize: 12, fontWeight: 800, color: C.amberDark, marginBottom: 5 }}>
						考场四大必查清单
					</div>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 6,
							fontSize: 10.8,
							fontWeight: 700,
							color: C.textSecondary,
							lineHeight: 1.4,
						}}
					>
						<div>① 单位换算：MSS vs 字节 KB</div>
						<div>② 慢开始翻倍遇 ssthresh 封顶</div>
						<div>③ 3冗余ACK：Reno→ssthresh</div>
						<div>④ 最终发送量别忘与 rwnd 取 min</div>
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION: CnTcpCongestionLesson
// ============================================================================
export const CnTcpCongestionLesson: React.FC<CnTcpCongestionLessonProps> = ({
	lessonTitle = "TCP 拥塞控制（慢开始 · 拥塞避免 · 快重传 · 快恢复）",
}) => {
	const frame = useCurrentFrame();

	// Determine active chapter
	let chapterIdx = 0;
	for (let i = 0; i < CHAPTERS.length; i++) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
		}
	}
	const chapter = CHAPTERS[chapterIdx];
	const localFrame = Math.max(0, frame - chapter.frame);
	const scaledLocalFrame = localFrame / SPEED_SLOWDOWN;
	const overallProgress = Math.min(1, frame / DURATION_IN_FRAMES);

	// Smooth chapter transition fade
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
						408 计网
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
				{chapterIdx === 0 && <Chapter01Overview localFrame={scaledLocalFrame} />}
				{chapterIdx === 1 && <Chapter02SlowStart localFrame={scaledLocalFrame} />}
				{chapterIdx === 2 && (
					<Chapter03CongestionAvoidance localFrame={scaledLocalFrame} />
				)}
				{chapterIdx === 3 && (
					<Chapter04TimeoutVsFastRecovery localFrame={scaledLocalFrame} />
				)}
				{chapterIdx === 4 && <Chapter05ExamSummary localFrame={scaledLocalFrame} />}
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
					Aqua Blog · 408 TCP Congestion Control
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CnTcpCongestionLesson;
