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
export const DURATION_IN_FRAMES = 3600; // 120.0s @ 30fps (2.5x slower, 3-beat explain-first pacing)

export interface CnSlidingWindowLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

export interface ChapterMeta {
	id: string;
	num: string;
	shortLabel: string;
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
// 1. AQUA BLOG 408 LIGHT ACADEMIC THEME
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
	amberDark: "#B45309",
	amberBg: "#FEF3C7",
	amberSoft: "#FFFBEB",

	sky: "#0284C7",
	skyDark: "#0369A1",
	skyBg: "#E0F2FE",
	skySoft: "#F0F9FF",

	emerald: "#059669",
	emeraldDark: "#047857",
	emeraldBg: "#D1FAE5",
	emeraldSoft: "#ECFDF5",

	rose: "#E11D48",
	roseDark: "#BE123C",
	roseBg: "#FFE4E6",
	roseSoft: "#FFF1F2",
} as const;

const FONT_SANS =
	"'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', 'Inter', sans-serif";
const FONT_MONO =
	"'JetBrains Mono', 'Noto Sans Mono CJK SC', ui-monospace, monospace";

const easeOutCubic = Easing.out(Easing.cubic);
const easeInOutCubic = Easing.inOut(Easing.cubic);

// 3-Beat Explain-First Rhythm inside every micro-step:
// Beat 1 [0.00, 0.35): ① 先读要点（停顿） + Pulsing Dashed Focus Ring
// Beat 2 [0.35, 0.75): ② 传输演示 (ONE clear event at a time in dedicated DATA/ACK lanes)
// Beat 3 [0.75, 1.00]: ③ 窗口更新 (Hold updated window/buffer + crisp ✓ 结论)
const BEAT1_END = 0.35;
const BEAT2_END = 0.75;

type BeatPhase = "explain" | "animate" | "summary";

// ============================================================================
// 2. CHAPTER METADATA (4 CHAPTERS = 3600 FRAMES = 120.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "stop-and-wait",
		num: "01",
		shortLabel: "01 停等协议",
		label: "01 停等协议 (W_T=1, W_R=1)",
		frame: 0,
		duration: 720,
		description:
			"n = 3 位序号循环空间 0..7：演示停等协议发一帧等一帧的信道空等瓶颈，引出流水线滑动窗口",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "停等: W_T = 1, W_R = 1  ·  U = T_d / (T_d + RTT)",
		mnemonic:
			"停等协议只需 1 bit (0/1) 序号即可区分新旧帧，但每发 1 帧必须等待 1 个 RTT，信道利用率极低",
	},
	{
		id: "gbn-protocol",
		num: "02",
		shortLabel: "02 GBN回退N帧",
		label: "02 GBN 回退 N 帧（累计确认与整窗重传）",
		frame: 720,
		duration: 1080,
		description:
			"W_T = 4, W_R = 1：1 号帧丢失后接收端丢弃乱序帧 2, 3 并重发 ACK 0，超时后回退重传 1, 2, 3",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "GBN: W_T ≤ 2ⁿ - 1 (≤ 7),  W_R = 1  ·  累计确认 + 整窗重传",
		mnemonic:
			"GBN 接收窗口恒为 1，按序接收、乱序丢弃；ACK k 表示 ≤k 全收到；超时重传 base 起全部已发未确认帧",
	},
	{
		id: "sr-protocol",
		num: "03",
		shortLabel: "03 SR选择重传",
		label: "03 SR 选择重传（乱序缓存与单帧重传）",
		frame: 1800,
		duration: 1080,
		description:
			"W_T = 4, W_R = 4：1 号帧丢失后接收端缓存乱序帧 2, 3 并逐帧 ACK，发送端仅单帧重传 1 号帧并合并交付",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "SR: W_T + W_R ≤ 2ⁿ 且 W_R ≤ W_T  ⇒  W_max = 2ⁿ⁻¹ (= 4)",
		mnemonic:
			"SR 接收端开缓存、逐帧确认（无累计 ACK）；每帧独立计时，超时只重传丢失帧，避免无谓整窗重传",
	},
	{
		id: "summary-408",
		num: "04",
		shortLabel: "04 对比与公式",
		label: "04 三协议对比与 408 窗口上限公式",
		frame: 2880,
		duration: 720,
		description:
			"一站汇总停等、GBN、SR 的窗口大小上限、确认机制、乱序处理、定时器数量与信道利用率 U 计算公式",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "停等: 1/1  ·  GBN: W_T≤2ⁿ-1, W_R=1  ·  SR: W_T+W_R≤2ⁿ, W_max=2ⁿ⁻¹",
		mnemonic:
			"408 必考口诀：算最大发送窗口 GBN 减 1、SR 对半；算利用率 U = (W·T_d)/(T_d+RTT) 别忘上限 U ≤ 1",
	},
];

// ============================================================================
// 3. HELPER UTILITIES
// ============================================================================
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

const fadeProgress = (localFrame: number, start: number, dur = 16): number =>
	interpolate(localFrame, [start, start + dur], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});

const smoothRange = (
	val: number,
	inStart: number,
	inEnd: number,
	outStart: number,
	outEnd: number,
): number =>
	interpolate(val, [inStart, inEnd], [outStart, outEnd], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

const formatTime = (frame: number): string => {
	const totalSec = Math.floor(frame / VIDEO_FPS);
	const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
	const ss = String(totalSec % 60).padStart(2, "0");
	return `${mm}:${ss}`;
};

interface BeatState {
	stepIdx: number;
	stepLocalFrame: number;
	stepDuration: number;
	progress: number; // 0..1 within current step
	phase: BeatPhase;
	beat1Progress: number;
	beat2Progress: number;
	beat3Progress: number;
}

const computeBeatState = (
	localFrame: number,
	stepCount: number,
	stepDuration: number,
): BeatState => {
	const rawIdx = Math.floor(localFrame / stepDuration);
	const stepIdx = Math.max(0, Math.min(stepCount - 1, rawIdx));
	const stepLocalFrame = Math.max(0, localFrame - stepIdx * stepDuration);
	const progress = clamp01(stepLocalFrame / Math.max(1, stepDuration));

	let phase: BeatPhase = "explain";
	if (progress >= BEAT2_END) {
		phase = "summary";
	} else if (progress >= BEAT1_END) {
		phase = "animate";
	}

	const beat1Progress = clamp01(progress / BEAT1_END);
	const beat2Progress = clamp01(
		(progress - BEAT1_END) / (BEAT2_END - BEAT1_END),
	);
	const beat3Progress = clamp01((progress - BEAT2_END) / (1 - BEAT2_END));

	return {
		stepIdx,
		stepLocalFrame,
		stepDuration,
		progress,
		phase,
		beat1Progress,
		beat2Progress,
		beat3Progress,
	};
};

// ============================================================================
// 4. SHARED UI PRIMITIVES
// ============================================================================
const Badge: React.FC<{
	text: string;
	color: string;
	bg: string;
	fontSize?: number;
}> = ({ text, color, bg, fontSize = 11 }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			padding: "2px 8px",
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
			marginBottom: 8,
			gap: 8,
			flexShrink: 0,
		}}
	>
		<div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
			<div
				style={{
					width: 4,
					height: 15,
					borderRadius: 2,
					background: accent,
					flexShrink: 0,
				}}
			/>
			<span
				style={{
					fontSize: 13,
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
						fontSize: 11,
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
// 5. TOP 3-BEAT TEACHING GUIDANCE CARD (教学引导卡)
// ============================================================================
interface TeachingStepInfo {
	stepTag: string;
	title: string;
	explainText: string;
	animateText: string;
	summaryText: string;
	shortSummary: string;
	badgeLabel: string;
	badgeColor: string;
	badgeBg: string;
}

const TeachingGuidanceCard: React.FC<{
	chapter: ChapterMeta;
	step: TeachingStepInfo;
	beat: BeatState;
}> = ({ chapter, step, beat }) => {
	const isExplain = beat.phase === "explain";
	const isAnimate = beat.phase === "animate";
	const isSummary = beat.phase === "summary";

	let cardBg: string = C.amberSoft;
	let cardBorder: string = C.amber;
	let badgeBg: string = C.amber;
	let badgeText = "① 先读要点（停顿）";
	let bodyText = step.explainText;
	let bodyColor: string = C.amberDark;

	if (isAnimate) {
		cardBg = chapter.accentBg;
		cardBorder = chapter.accent;
		badgeBg = chapter.accent;
		badgeText = "② 传输演示";
		bodyText = step.animateText;
		bodyColor = C.textPrimary;
	} else if (isSummary) {
		cardBg = C.emeraldSoft;
		cardBorder = C.emerald;
		badgeBg = C.emerald;
		badgeText = "③ 窗口更新";
		bodyText = step.summaryText;
		bodyColor = C.emeraldDark;
	}

	const beats = [
		{
			id: "b1",
			label: "① 先读要点",
			active: isExplain,
			done: !isExplain,
			progress: beat.beat1Progress,
			color: C.amber,
		},
		{
			id: "b2",
			label: "② 传输演示",
			active: isAnimate,
			done: isSummary,
			progress: beat.beat2Progress,
			color: chapter.accent,
		},
		{
			id: "b3",
			label: "③ 窗口更新",
			active: isSummary,
			done: false,
			progress: beat.beat3Progress,
			color: C.emerald,
		},
	];

	return (
		<div
			style={{
				height: 74,
				padding: "8px 20px 0 20px",
				flexShrink: 0,
				boxSizing: "border-box",
			}}
		>
			<div
				style={{
					height: "100%",
					background: cardBg,
					border: `1.5px solid ${cardBorder}`,
					borderLeft: `5px solid ${cardBorder}`,
					borderRadius: 10,
					padding: "6px 14px",
					boxSizing: "border-box",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
				}}
			>
				{/* Top Row: Beat Badge + Step Title + 3-Beat Rhythm Bar */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 10,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 8,
							minWidth: 0,
						}}
					>
						<span
							style={{
								padding: "2px 9px",
								borderRadius: 999,
								background: badgeBg,
								color: "#FFFFFF",
								fontSize: 10.5,
								fontWeight: 800,
								whiteSpace: "nowrap",
								flexShrink: 0,
							}}
						>
							{badgeText}
						</span>
						<span
							style={{
								fontSize: 11.5,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								color: chapter.accent,
								whiteSpace: "nowrap",
								flexShrink: 0,
							}}
						>
							{step.stepTag}
						</span>
						<span
							style={{
								fontSize: 12,
								fontWeight: 800,
								color: C.textPrimary,
								whiteSpace: "nowrap",
								overflow: "hidden",
								textOverflow: "ellipsis",
							}}
						>
							{step.title}
						</span>
					</div>

					{/* 3-Beat Progress Indicator */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 8,
							flexShrink: 0,
						}}
					>
						{beats.map((b) => (
							<div
								key={b.id}
								style={{
									display: "flex",
									flexDirection: "column",
									gap: 2,
									width: 78,
								}}
							>
								<span
									style={{
										fontSize: 9.5,
										fontWeight: b.active ? 800 : 600,
										color: b.active
											? b.color
											: b.done
												? C.emeraldDark
												: C.textMuted,
										textAlign: "center",
										lineHeight: 1,
									}}
								>
									{b.done ? `✓ ${b.label.slice(2)}` : b.label}
								</span>
								<div
									style={{
										height: 4,
										borderRadius: 999,
										background: "#E2E8F0",
										overflow: "hidden",
									}}
								>
									<div
										style={{
											height: "100%",
											width: `${Math.round(
												(b.done ? 1 : b.active ? b.progress : 0) * 100,
											)}%`,
											background: b.done ? C.emerald : b.color,
											borderRadius: 999,
										}}
									/>
								</div>
							</div>
						))}
					</div>
				</div>

				{/* Bottom Row: Plain-Language Teaching Explanation */}
				<div
					style={{
						fontSize: 12.8,
						fontWeight: 700,
						color: bodyColor,
						lineHeight: 1.25,
						whiteSpace: "nowrap",
						overflow: "hidden",
						textOverflow: "ellipsis",
					}}
				>
					{bodyText}
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// 6. DUAL-LANE SLIDING WINDOW STAGE (SEPARATE UPPER DATA & LOWER ACK LANES)
// ============================================================================
type SenderCellState =
	| "idle"
	| "acked"
	| "inflight"
	| "lost"
	| "retransmit"
	| "ready";

type ReceiverCellState =
	| "idle"
	| "delivered"
	| "expected"
	| "buffered"
	| "discarded";

interface LanePacket {
	id: string;
	kind: "data" | "ack";
	label: string;
	sublabel?: string;
	seqIndex: number; // 0..7 slot column
	progress: number; // 0..1 within its dedicated lane
	status: "normal" | "lost" | "retransmit" | "dup-ack" | "cum-ack" | "sr-ack";
	opacity?: number;
}

interface DualLaneStageProps {
	frame: number;
	protocolTag: string;
	protocolColor: string;
	protocolBg: string;
	senderBase: number;
	senderSize: number;
	receiverBase: number;
	receiverSize: number;
	senderStates: SenderCellState[];
	receiverStates: ReceiverCellState[];
	packets: LanePacket[];
	focusSenderSlots?: number[];
	focusReceiverSlots?: number[];
	focusColor?: string;
	telemetryLeft: string;
	timerInfo?: {
		label: string;
		progress: number; // 0..1
		expired: boolean;
		color: string;
	} | null;
	statusChip?: {
		text: string;
		color: string;
		bg: string;
	} | null;
}

// Clean SVG Coordinate System (viewBox 0 0 800 470)
// Slot width 78, gap 10 => 8*78 + 7*10 = 694; left margin 86 => right edge 780
const SVG_W = 800;
const SVG_H = 470;
const LANE_LEFT_PAD = 86;
const LANE_CELL_W = 78;
const LANE_CELL_GAP = 10;

const cellX = (idx: number): number =>
	LANE_LEFT_PAD + idx * (LANE_CELL_W + LANE_CELL_GAP);
const cellCenterX = (idx: number): number => cellX(idx) + LANE_CELL_W / 2;

// Disjoint vertical lanes => ZERO overlap between DATA and ACK!
const DATA_LANE_Y = 126;
const DATA_LANE_H = 84;
const ACK_LANE_Y = 222;
const ACK_LANE_H = 84;
const TELEMETRY_Y = 314;

const DualLaneStage: React.FC<DualLaneStageProps> = ({
	frame,
	protocolTag,
	protocolColor,
	protocolBg,
	senderBase,
	senderSize,
	receiverBase,
	receiverSize,
	senderStates,
	receiverStates,
	packets,
	focusSenderSlots = [],
	focusReceiverSlots = [],
	focusColor = C.amber,
	telemetryLeft,
	timerInfo,
	statusChip,
}) => {
	const seqNums = [0, 1, 2, 3, 4, 5, 6, 7];

	// Pulsing dashed focus ring animation for Beat 1
	const pulseAlpha = 0.6 + 0.4 * Math.sin(frame * 0.22);
	const dashOffset = -(frame * 1.4) % 24;

	// Window bracket coordinates
	const senderWinX = cellX(senderBase) - 5;
	const senderWinW =
		senderSize * LANE_CELL_W + Math.max(0, senderSize - 1) * LANE_CELL_GAP + 10;
	const senderLabelX = Math.min(SVG_W - 114, Math.max(LANE_LEFT_PAD - 5, senderWinX + 4));

	const receiverWinX = cellX(receiverBase) - 5;
	const receiverWinW =
		receiverSize * LANE_CELL_W +
		Math.max(0, receiverSize - 1) * LANE_CELL_GAP +
		10;
	const receiverLabelX = Math.min(
		SVG_W - 114,
		Math.max(LANE_LEFT_PAD - 5, receiverWinX + 4),
	);

	const getSenderStyle = (st: SenderCellState) => {
		let bg: string = "#FFFFFF";
		let border: string = C.border;
		let text: string = C.textMuted;
		let tag = "未发送";
		if (st === "acked") {
			bg = C.emeraldBg;
			border = C.emerald;
			text = C.emeraldDark;
			tag = "已确认";
		} else if (st === "inflight") {
			bg = C.skyBg;
			border = C.sky;
			text = C.skyDark;
			tag = "已发待确认";
		} else if (st === "lost") {
			bg = C.roseBg;
			border = C.rose;
			text = C.roseDark;
			tag = "丢失/超时";
		} else if (st === "retransmit") {
			bg = C.amberBg;
			border = C.amber;
			text = C.amberDark;
			tag = "重传中";
		} else if (st === "ready") {
			bg = C.indigoBg;
			border = C.indigo;
			text = C.indigoDark;
			tag = "可发送";
		}
		return { bg, border, text, tag };
	};

	const getReceiverStyle = (st: ReceiverCellState) => {
		let bg: string = "#FFFFFF";
		let border: string = C.border;
		let text: string = C.textMuted;
		let tag = "窗外";
		if (st === "delivered") {
			bg = C.emeraldBg;
			border = C.emerald;
			text = C.emeraldDark;
			tag = "已交付";
		} else if (st === "expected") {
			bg = C.indigoBg;
			border = C.indigo;
			text = C.indigoDark;
			tag = "期望接收";
		} else if (st === "buffered") {
			bg = C.amberBg;
			border = C.amber;
			text = C.amberDark;
			tag = "乱序缓存";
		} else if (st === "discarded") {
			bg = C.roseBg;
			border = C.rose;
			text = C.roseDark;
			tag = "乱序丢弃";
		}
		return { bg, border, text, tag };
	};

	return (
		<div
			style={{
				background: C.card,
				border: `1.5px solid ${C.border}`,
				borderRadius: 13,
				padding: "10px 14px",
				height: "100%",
				boxSizing: "border-box",
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
			}}
		>
			<SectionHeader
				title="双端滑动窗口与分离式信道演示"
				subtitle="n = 3 bit · Seq ∈ [0..7]"
				accent={protocolColor}
				rightSlot={
					<Badge text={protocolTag} color={protocolColor} bg={protocolBg} />
				}
			/>

			<div
				style={{
					flex: 1,
					minHeight: 0,
					background: "#FFFFFF",
					border: `1.5px solid ${C.border}`,
					borderRadius: 10,
					overflow: "hidden",
					display: "flex",
				}}
			>
				<svg
					viewBox={`0 0 ${SVG_W} ${SVG_H}`}
					style={{
						width: "100%",
						height: "100%",
						display: "block",
					}}
				>
					{/* Vertical alignment guides per sequence slot 0..7 */}
					{seqNums.map((s) => {
						const cx = cellCenterX(s);
						return (
							<line
								key={`guide-${s}`}
								x1={cx}
								y1={108}
								x2={cx}
								y2={354}
								stroke={C.border}
								strokeWidth={1}
								strokeDasharray="4 4"
								opacity={0.75}
							/>
						);
					})}

					{/* ====================================================
					    UPPER HORIZONTAL LANE: DATA FRAMES (SENDER -> RECEIVER)
					    ==================================================== */}
					<rect
						x={12}
						y={DATA_LANE_Y}
						width={SVG_W - 24}
						height={DATA_LANE_H}
						rx={10}
						fill={C.skySoft}
						stroke="#BAE6FD"
						strokeWidth={1.2}
					/>
					<rect
						x={18}
						y={DATA_LANE_Y + 18}
						width={60}
						height={48}
						rx={7}
						fill="#FFFFFF"
						stroke={C.sky}
						strokeWidth={1.3}
					/>
					<text
						x={48}
						y={DATA_LANE_Y + 38}
						textAnchor="middle"
						fill={C.skyDark}
						fontSize={11}
						fontWeight={800}
						fontFamily={FONT_MONO}
					>
						DATA ↓
					</text>
					<text
						x={48}
						y={DATA_LANE_Y + 54}
						textAnchor="middle"
						fill={C.textSecondary}
						fontSize={9.5}
						fontWeight={700}
						fontFamily={FONT_SANS}
					>
						数据通道
					</text>

					{/* ====================================================
					    LOWER HORIZONTAL LANE: ACK FRAMES (RECEIVER -> SENDER)
					    ==================================================== */}
					<rect
						x={12}
						y={ACK_LANE_Y}
						width={SVG_W - 24}
						height={ACK_LANE_H}
						rx={10}
						fill={C.emeraldSoft}
						stroke="#A7F3D0"
						strokeWidth={1.2}
					/>
					<rect
						x={18}
						y={ACK_LANE_Y + 18}
						width={60}
						height={48}
						rx={7}
						fill="#FFFFFF"
						stroke={C.emerald}
						strokeWidth={1.3}
					/>
					<text
						x={48}
						y={ACK_LANE_Y + 38}
						textAnchor="middle"
						fill={C.emeraldDark}
						fontSize={11}
						fontWeight={800}
						fontFamily={FONT_MONO}
					>
						ACK ↑
					</text>
					<text
						x={48}
						y={ACK_LANE_Y + 54}
						textAnchor="middle"
						fill={C.textSecondary}
						fontSize={9.5}
						fontWeight={700}
						fontFamily={FONT_SANS}
					>
						确认通道
					</text>

					{/* ====================================================
					    DEDICATED NON-OVERLAPPING TELEMETRY & TIMER STRIP
					    ==================================================== */}
					<rect
						x={12}
						y={TELEMETRY_Y}
						width={SVG_W - 24}
						height={28}
						rx={7}
						fill={C.card}
						stroke={C.border}
						strokeWidth={1}
					/>
					<text
						x={24}
						y={TELEMETRY_Y + 18}
						fill={C.textSecondary}
						fontSize={11}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						{telemetryLeft}
					</text>

					{timerInfo && (
						<g transform={`translate(${SVG_W - 266}, ${TELEMETRY_Y + 4})`}>
							<rect
								x={0}
								y={0}
								width={244}
								height={20}
								rx={5}
								fill={timerInfo.expired ? C.roseBg : "#FFFFFF"}
								stroke={timerInfo.expired ? C.rose : C.borderStrong}
								strokeWidth={1.2}
							/>
							<text
								x={8}
								y={13.5}
								fill={timerInfo.expired ? C.roseDark : C.textPrimary}
								fontSize={10}
								fontWeight={800}
								fontFamily={FONT_MONO}
							>
								{timerInfo.label}
							</text>
							<rect
								x={96}
								y={6}
								width={94}
								height={8}
								rx={4}
								fill={C.cardAlt}
							/>
							<rect
								x={96}
								y={6}
								width={Math.max(4, Math.round(clamp01(timerInfo.progress) * 94))}
								height={8}
								rx={4}
								fill={timerInfo.expired ? C.rose : timerInfo.color}
							/>
							<text
								x={236}
								y={13.5}
								textAnchor="end"
								fill={timerInfo.expired ? C.roseDark : C.textSecondary}
								fontSize={10}
								fontWeight={800}
								fontFamily={FONT_MONO}
							>
								{timerInfo.expired
									? "超时!"
									: `${Math.round(clamp01(timerInfo.progress) * 100)}%`}
							</text>
						</g>
					)}

					{!timerInfo && statusChip && (
						<g transform={`translate(${SVG_W - 256}, ${TELEMETRY_Y + 4})`}>
							<rect
								x={0}
								y={0}
								width={234}
								height={20}
								rx={5}
								fill={statusChip.bg}
								stroke={statusChip.color}
								strokeWidth={1.2}
							/>
							<text
								x={117}
								y={13.5}
								textAnchor="middle"
								fill={statusChip.color}
								fontSize={10.2}
								fontWeight={800}
								fontFamily={FONT_SANS}
							>
								{statusChip.text}
							</text>
						</g>
					)}

					{/* ====================================================
					    SENDER ROLE LABEL + SLIDING WINDOW W_T + CELLS 0..7
					    ==================================================== */}
					<text
						x={46}
						y={62}
						textAnchor="middle"
						fill={C.indigoDark}
						fontSize={12.5}
						fontWeight={900}
						fontFamily={FONT_SANS}
					>
						发送方
					</text>
					<text
						x={46}
						y={78}
						textAnchor="middle"
						fill={C.textMuted}
						fontSize={9.5}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						Sender
					</text>

					{/* Sender Window Bracket */}
					<rect
						x={senderWinX}
						y={26}
						width={senderWinW}
						height={82}
						rx={10}
						fill={`${C.indigo}12`}
						stroke={C.indigo}
						strokeWidth={2.5}
					/>
					<rect
						x={senderLabelX}
						y={11}
						width={106}
						height={18}
						rx={5}
						fill={C.indigo}
					/>
					<text
						x={senderLabelX + 53}
						y={23.5}
						textAnchor="middle"
						fill="#FFFFFF"
						fontSize={10.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
					>
						发送窗口 W_T={Math.round(senderSize)}
					</text>

					{/* Sender Buffer Slots 0..7 */}
					{seqNums.map((s) => {
						const x = cellX(s);
						const st = getSenderStyle(senderStates[s] ?? "idle");
						const isFocused = focusSenderSlots.includes(s);
						return (
							<g key={`s-cell-${s}`}>
								<rect
									x={x}
									y={34}
									width={LANE_CELL_W}
									height={66}
									rx={8}
									fill={st.bg}
									stroke={st.border}
									strokeWidth={1.8}
								/>
								{isFocused && (
									<rect
										x={x - 3}
										y={31}
										width={LANE_CELL_W + 6}
										height={72}
										rx={10}
										fill="none"
										stroke={focusColor}
										strokeWidth={2.6}
										strokeDasharray="6 4"
										strokeDashoffset={dashOffset}
										opacity={pulseAlpha}
									/>
								)}
								<text
									x={x + LANE_CELL_W / 2}
									y={62}
									textAnchor="middle"
									fill={st.text}
									fontSize={19}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									{s}
								</text>
								<text
									x={x + LANE_CELL_W / 2}
									y={86}
									textAnchor="middle"
									fill={st.text}
									fontSize={10.2}
									fontWeight={700}
									fontFamily={FONT_SANS}
								>
									{st.tag}
								</text>
							</g>
						);
					})}

					{/* ====================================================
					    RECEIVER ROLE LABEL + SLIDING WINDOW W_R + CELLS 0..7
					    ==================================================== */}
					<text
						x={46}
						y={390}
						textAnchor="middle"
						fill={C.emeraldDark}
						fontSize={12.5}
						fontWeight={900}
						fontFamily={FONT_SANS}
					>
						接收方
					</text>
					<text
						x={46}
						y={406}
						textAnchor="middle"
						fill={C.textMuted}
						fontSize={9.5}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						Receiver
					</text>

					{/* Receiver Window Bracket */}
					<rect
						x={receiverWinX}
						y={354}
						width={receiverWinW}
						height={82}
						rx={10}
						fill={`${C.emerald}14`}
						stroke={C.emerald}
						strokeWidth={2.5}
					/>
					<rect
						x={receiverLabelX}
						y={432}
						width={106}
						height={18}
						rx={5}
						fill={C.emerald}
					/>
					<text
						x={receiverLabelX + 53}
						y={444.5}
						textAnchor="middle"
						fill="#FFFFFF"
						fontSize={10.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
					>
						接收窗口 W_R={Math.round(receiverSize)}
					</text>

					{/* Receiver Buffer Slots 0..7 */}
					{seqNums.map((s) => {
						const x = cellX(s);
						const st = getReceiverStyle(receiverStates[s] ?? "idle");
						const isFocused = focusReceiverSlots.includes(s);
						return (
							<g key={`r-cell-${s}`}>
								<rect
									x={x}
									y={362}
									width={LANE_CELL_W}
									height={66}
									rx={8}
									fill={st.bg}
									stroke={st.border}
									strokeWidth={1.8}
								/>
								{isFocused && (
									<rect
										x={x - 3}
										y={359}
										width={LANE_CELL_W + 6}
										height={72}
										rx={10}
										fill="none"
										stroke={focusColor}
										strokeWidth={2.6}
										strokeDasharray="6 4"
										strokeDashoffset={dashOffset}
										opacity={pulseAlpha}
									/>
								)}
								<text
									x={x + LANE_CELL_W / 2}
									y={390}
									textAnchor="middle"
									fill={st.text}
									fontSize={19}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									{s}
								</text>
								<text
									x={x + LANE_CELL_W / 2}
									y={414}
									textAnchor="middle"
									fill={st.text}
									fontSize={10.2}
									fontWeight={700}
									fontFamily={FONT_SANS}
								>
									{st.tag}
								</text>
							</g>
						);
					})}

					{/* ====================================================
					    FLYING PACKETS (STRICTLY INSIDE THEIR OWN LANE)
					    ==================================================== */}
					{packets.map((pkt) => {
						const p = clamp01(pkt.progress);
						const cx = cellCenterX(pkt.seqIndex);

						// Upper lane for DATA (y: 146 -> 190), Lower lane for ACK (y: 286 -> 242)
						const y =
							pkt.kind === "data"
								? DATA_LANE_Y + 20 + p * (DATA_LANE_H - 40)
								: ACK_LANE_Y + ACK_LANE_H - 20 - p * (ACK_LANE_H - 40);

						let fill: string = C.skyDark;
						let bgFill: string = C.skyBg;
						let stroke: string = C.sky;

						if (pkt.status === "lost") {
							fill = C.roseDark;
							bgFill = C.roseBg;
							stroke = C.rose;
						} else if (pkt.status === "retransmit") {
							fill = C.amberDark;
							bgFill = C.amberBg;
							stroke = C.amber;
						} else if (pkt.status === "dup-ack") {
							fill = C.roseDark;
							bgFill = C.roseBg;
							stroke = C.rose;
						} else if (
							pkt.status === "cum-ack" ||
							pkt.status === "sr-ack" ||
							pkt.kind === "ack"
						) {
							fill = C.emeraldDark;
							bgFill = C.emeraldBg;
							stroke = C.emerald;
						}

						const op = pkt.opacity ?? 1;
						const w = 74;
						const h = pkt.sublabel ? 36 : 26;

						return (
							<g key={pkt.id} opacity={op}>
								{/* Vertical active connector trace to sender/receiver */}
								{pkt.kind === "data" && pkt.status !== "lost" && (
									<line
										x1={cx}
										y1={102}
										x2={cx}
										y2={y - h / 2}
										stroke={stroke}
										strokeWidth={2.2}
										strokeDasharray="4 3"
										opacity={0.65}
									/>
								)}
								{pkt.kind === "ack" && (
									<line
										x1={cx}
										y1={360}
										x2={cx}
										y2={y + h / 2}
										stroke={stroke}
										strokeWidth={2.2}
										strokeDasharray="4 3"
										opacity={0.65}
									/>
								)}

								{/* Packet Pill */}
								<rect
									x={cx - w / 2}
									y={y - h / 2}
									width={w}
									height={h}
									rx={7}
									fill={bgFill}
									stroke={stroke}
									strokeWidth={2.1}
								/>
								<text
									x={cx}
									y={pkt.sublabel ? y - 2 : y + 4}
									textAnchor="middle"
									fill={fill}
									fontSize={11.5}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									{pkt.label}
								</text>
								{pkt.sublabel && (
									<text
										x={cx}
										y={y + 12}
										textAnchor="middle"
										fill={fill}
										fontSize={9.5}
										fontWeight={700}
										fontFamily={FONT_SANS}
									>
										{pkt.sublabel}
									</text>
								)}

								{/* Lost X Marker */}
								{pkt.status === "lost" && (
									<g transform={`translate(${cx + 34}, ${y - 14})`}>
										<circle cx={0} cy={0} r={10} fill={C.rose} />
										<text
											x={0}
											y={3.8}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={12.5}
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
				</svg>
			</div>
		</div>
	);
};

// ============================================================================
// 7. RIGHT SIDEBAR: STEP TRACKER + COMPACT 408 FORMULA CARD (ZERO FOOTER CLIP!)
// ============================================================================
const RightSidebar: React.FC<{
	title: string;
	subtitle: string;
	accent: string;
	steps: TeachingStepInfo[];
	beat: BeatState;
	activeProtocol: "sw" | "gbn" | "sr";
}> = ({ title, subtitle, accent, steps, beat, activeProtocol }) => {
	const formulas = [
		{
			id: "sw" as const,
			name: "停等协议 (Stop-and-Wait)",
			eq: "W_T = 1, W_R = 1",
			note: "仅需 n = 1 bit (0/1 交替)，信道利用率最低",
			color: C.indigo,
			bg: C.indigoBg,
		},
		{
			id: "gbn" as const,
			name: "回退 N 帧 (GBN)",
			eq: "W_T ≤ 2ⁿ - 1, W_R = 1",
			note: "累计确认；若 W_T = 2ⁿ 无法区分新旧窗口",
			color: C.rose,
			bg: C.roseBg,
		},
		{
			id: "sr" as const,
			name: "选择重传 (SR)",
			eq: "W_T + W_R ≤ 2ⁿ ⇒ W_max = 2ⁿ⁻¹",
			note: "逐帧确认 + 乱序缓存；n = 3 时 W_max = 4",
			color: C.emerald,
			bg: C.emeraldBg,
		},
	];

	return (
		<div
			style={{
				width: 404,
				flexShrink: 0,
				height: "100%",
				display: "flex",
				flexDirection: "column",
				gap: 10,
				minHeight: 0,
				overflow: "hidden",
			}}
		>
			{/* CARD A: LIVE STEP TRACKER */}
			<div
				style={{
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 12,
					padding: "10px 12px",
					flex: 1,
					minHeight: 0,
					display: "flex",
					flexDirection: "column",
					overflow: "hidden",
				}}
			>
				<SectionHeader title={title} subtitle={subtitle} accent={accent} />
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: 5,
						flex: 1,
						minHeight: 0,
						justifyContent: "space-between",
					}}
				>
					{steps.map((st, idx) => {
						const isActive = idx === beat.stepIdx;
						const isDone = idx < beat.stepIdx;
						const isExplain = isActive && beat.phase === "explain";
						const isSummary = isActive && beat.phase === "summary";

						let rowBg: string = "#FFFFFF";
						let rowBorder: string = C.border;
						let opacity = 0.52;
						let tagText = "";
						let tagBg: string = accent;

						if (isActive) {
							opacity = 1;
							if (isExplain) {
								rowBg = C.amberSoft;
								rowBorder = C.amber;
								tagText = "先读";
								tagBg = C.amber;
							} else if (isSummary) {
								rowBg = C.emeraldSoft;
								rowBorder = C.emerald;
								tagText = "确认";
								tagBg = C.emerald;
							} else {
								rowBg = "#FFFFFF";
								rowBorder = accent;
								tagText = "演示";
								tagBg = accent;
							}
						} else if (isDone) {
							opacity = 0.85;
							rowBg = C.cardAlt;
						}

						return (
							<div
								key={st.stepTag}
								style={{
									background: rowBg,
									border: `1.5px solid ${rowBorder}`,
									borderRadius: 8,
									padding: steps.length >= 6 ? "5px 9px" : "8px 10px",
									opacity,
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									gap: 8,
								}}
							>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										gap: 7,
										minWidth: 0,
									}}
								>
									<Badge
										text={isDone ? `✓ ${st.badgeLabel}` : st.badgeLabel}
										color={isDone ? C.emeraldDark : st.badgeColor}
										bg={isDone ? C.emeraldBg : st.badgeBg}
										fontSize={10}
									/>
									<span
										style={{
											fontSize: 11.4,
											fontWeight: isActive ? 800 : 600,
											color: isActive ? C.textPrimary : C.textSecondary,
											whiteSpace: "nowrap",
											overflow: "hidden",
											textOverflow: "ellipsis",
										}}
									>
										{st.shortSummary}
									</span>
								</div>
								{isActive && (
									<span
										style={{
											padding: "1.5px 6px",
											borderRadius: 999,
											background: tagBg,
											color: "#FFFFFF",
											fontSize: 9.5,
											fontWeight: 800,
											whiteSpace: "nowrap",
											flexShrink: 0,
										}}
									>
										{tagText}
									</span>
								)}
							</div>
						);
					})}
				</div>
			</div>

			{/* CARD B: COMPACT 408 FORMULA CARD (STRICTLY SIZED FOR ≥12px FOOTER GAP) */}
			<div
				style={{
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 12,
					padding: "8px 11px",
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 5,
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
						<div
							style={{
								width: 4,
								height: 13,
								borderRadius: 2,
								background: C.indigo,
							}}
						/>
						<span
							style={{
								fontSize: 12,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							408 必背窗口公式
						</span>
					</div>
					<span
						style={{
							fontSize: 10.5,
							fontWeight: 700,
							fontFamily: FONT_MONO,
							color: C.textMuted,
						}}
					>
						n 位序号 (0..2ⁿ-1)
					</span>
				</div>

				{formulas.map((f) => {
					const active = f.id === activeProtocol;
					return (
						<div
							key={f.id}
							style={{
								background: active ? f.bg : "#FFFFFF",
								border: `1.4px solid ${active ? f.color : C.border}`,
								borderRadius: 8,
								padding: "5px 9px",
								opacity: active ? 1 : 0.72,
							}}
						>
							<div
								style={{
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									gap: 6,
								}}
							>
								<span
									style={{
										fontSize: 10.8,
										fontWeight: 800,
										color: active ? f.color : C.textPrimary,
									}}
								>
									{f.name}
								</span>
								<span
									style={{
										fontSize: 10.8,
										fontWeight: 800,
										fontFamily: FONT_MONO,
										color: active ? f.color : C.textSecondary,
									}}
								>
									{f.eq}
								</span>
							</div>
							<div
								style={{
									fontSize: 10.2,
									fontWeight: 600,
									color: C.textSecondary,
									marginTop: 1,
									lineHeight: 1.25,
								}}
							>
								{f.note}
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
};

// ============================================================================
// 8. CHAPTER 01: 停等协议 (W_T=1, W_R=1) — 720 FRAMES (4 STEPS × 180f)
// ============================================================================
const CH01_STEPS: TeachingStepInfo[] = [
	{
		stepTag: "Step 1/4",
		title: "停等协议发送 0 号帧（W_T = 1, W_R = 1）",
		explainText:
			"第 1 步：序号 n=3 位共 0..7 循环使用。停等协议发送窗口 W_T=1、接收窗口 W_R=1，每次只允许发 1 帧！",
		animateText:
			"正在演示：0 号帧从发送方经上方 DATA 通道发往接收方；注意 1..7 号帧此时被窗口挡住，不能发送。",
		summaryText:
			"✓ 结论：0 号帧成功交付上层，接收窗口 W_R 右移到 1 号帧，并准备从下方 ACK 通道回复 ACK 0。",
		shortSummary: "W_T=1 单独发送 0 号帧至接收方",
		badgeLabel: "发帧0",
		badgeColor: C.skyDark,
		badgeBg: C.skyBg,
	},
	{
		stepTag: "Step 2/4",
		title: "原地停等 ACK 0 返回（信道空等瓶颈）",
		explainText:
			"第 2 步：发出 0 号帧后，发送方必须原地“停等” ACK 0 返回，整个往返时延 RTT 期间不能发新帧。",
		animateText:
			"正在演示：ACK 0 沿下方 ACK 通道返回发送方；上方 DATA 通道完全空置，带宽利用率极低。",
		summaryText:
			"✓ 结论：收到 ACK 0 后，0 号帧标记已确认，发送窗口 W_T 才右移 1 格到 1 号帧。",
		shortSummary: "等待 ACK 0 返回，窗口 W_T 滑至 1",
		badgeLabel: "等ACK",
		badgeColor: C.emeraldDark,
		badgeBg: C.emeraldBg,
	},
	{
		stepTag: "Step 3/4",
		title: "继续发 1 号帧并停等 ACK 1（只需 1 bit 序号）",
		explainText:
			"第 3 步：窗口滑到 1 号帧后重复“发一帧→等一帧”。因在途最多 1 帧，停等其实只需 0/1 两位序号。",
		animateText:
			"正在演示：先经 DATA 通道发出 1 号帧，到达交付后再经 ACK 通道返回 ACK 1（严格一问一答）。",
		summaryText:
			"✓ 结论：1 号帧完成确认，双端窗口移至 2。停等利用率 U = T_d / (T_d + RTT)，高延迟链路极低效。",
		shortSummary: "1 号帧一发一等完成，利用率 U 偏低",
		badgeLabel: "帧1完",
		badgeColor: C.indigoDark,
		badgeBg: C.indigoBg,
	},
	{
		stepTag: "Step 4/4",
		title: "升级流水线滑动窗口：扩大 W_T = 4",
		explainText:
			"第 4 步：如何把信道填满？将发送窗口扩大到 W_T = 4，不等前帧 ACK 即可连续发出 4 个帧！",
		animateText:
			"正在演示：发送窗口 W_T 从 1 扩大到 4（覆盖 2, 3, 4, 5），信道利用率提升至 U = (W·T_d)/(T_d+RTT)。",
		summaryText:
			"✓ 结论：流水线效率倍增，但一旦中间丢包如何处理？接下来对比 GBN（整窗重传）与 SR（选择重传）！",
		shortSummary: "扩大 W_T=4 开启流水线，引出 GBN/SR",
		badgeLabel: "流水线",
		badgeColor: C.amberDark,
		badgeBg: C.amberBg,
	},
];

const Chapter01StopAndWait: React.FC<{
	frame: number;
	localFrame: number;
	beat: BeatState;
}> = ({ frame, beat }) => {
	const { stepIdx, phase, beat2Progress } = beat;
	const isExplain = phase === "explain";
	const isAnimate = phase === "animate";
	const isSummary = phase === "summary";

	const senderStates: SenderCellState[] = Array(8).fill("idle");
	const receiverStates: ReceiverCellState[] = Array(8).fill("idle");
	const packets: LanePacket[] = [];

	let senderBase = 0;
	let senderSize = 1;
	let receiverBase = 0;
	const receiverSize = 1;
	let focusSenderSlots: number[] = [];
	let focusReceiverSlots: number[] = [];
	let telemetryLeft = "W_T = 1 · W_R = 1 · base = 0 · expected = 0";
	let statusChip: { text: string; color: string; bg: string } | null = null;

	if (stepIdx === 0) {
		senderStates[0] = isExplain ? "ready" : "inflight";
		receiverStates[0] = isSummary ? "delivered" : "expected";
		if (isSummary) {
			receiverBase = 1;
			receiverStates[1] = "expected";
		}
		if (isExplain) {
			focusSenderSlots = [0];
			focusReceiverSlots = [0];
		}
		if (isAnimate) {
			packets.push({
				id: "sw-d0",
				kind: "data",
				label: "Seq 0",
				sublabel: "DATA",
				seqIndex: 0,
				progress: beat2Progress,
				status: "normal",
			});
		}
		telemetryLeft = `W_T = 1 · W_R = 1 · base = 0 · expected = ${isSummary ? 1 : 0}`;
		statusChip = {
			text: isSummary ? "0 号帧已交付，准备发 ACK 0" : "停等模式：一次仅 1 帧在途",
			color: C.indigoDark,
			bg: C.indigoBg,
		};
	} else if (stepIdx === 1) {
		receiverBase = 1;
		receiverStates[0] = "delivered";
		receiverStates[1] = "expected";
		senderStates[0] = isSummary ? "acked" : "inflight";
		if (isSummary) {
			senderBase = 1;
			senderStates[1] = "ready";
		} else if (isAnimate && beat2Progress > 0.85) {
			senderBase = smoothRange(beat2Progress, 0.85, 1, 0, 1);
		}
		if (isExplain) {
			focusSenderSlots = [0];
		}
		if (isAnimate) {
			packets.push({
				id: "sw-a0",
				kind: "ack",
				label: "ACK 0",
				sublabel: "确认帧0",
				seqIndex: 0,
				progress: beat2Progress,
				status: "sr-ack",
			});
		}
		telemetryLeft = `W_T = 1 · W_R = 1 · base = ${isSummary ? 1 : 0} · expected = 1`;
		statusChip = {
			text: isSummary ? "收到 ACK 0 → W_T 右移到 1" : "等待 ACK 0 期间信道空闲",
			color: C.emeraldDark,
			bg: C.emeraldBg,
		};
	} else if (stepIdx === 2) {
		senderStates[0] = "acked";
		receiverStates[0] = "delivered";
		senderBase = isSummary ? 2 : 1;
		receiverBase = isSummary ? 2 : 1;

		if (isExplain) {
			senderStates[1] = "ready";
			receiverStates[1] = "expected";
			focusSenderSlots = [1];
			focusReceiverSlots = [1];
		} else if (isAnimate) {
			if (beat2Progress < 0.5) {
				// First half: DATA 1 in upper lane
				const p = beat2Progress / 0.5;
				senderStates[1] = "inflight";
				receiverStates[1] = "expected";
				packets.push({
					id: "sw-d1",
					kind: "data",
					label: "Seq 1",
					sublabel: "DATA",
					seqIndex: 1,
					progress: p,
					status: "normal",
				});
			} else {
				// Second half: ACK 1 in lower lane (no overlap!)
				const p = (beat2Progress - 0.5) / 0.5;
				senderStates[1] = "inflight";
				receiverStates[1] = "delivered";
				receiverBase = 2;
				receiverStates[2] = "expected";
				packets.push({
					id: "sw-a1",
					kind: "ack",
					label: "ACK 1",
					sublabel: "确认帧1",
					seqIndex: 1,
					progress: p,
					status: "sr-ack",
				});
			}
		} else {
			senderStates[1] = "acked";
			senderStates[2] = "ready";
			receiverStates[1] = "delivered";
			receiverStates[2] = "expected";
		}
		telemetryLeft = `W_T = 1 · W_R = 1 · base = ${isSummary ? 2 : 1} · expected = ${isSummary ? 2 : 1}`;
		statusChip = {
			text: "U = T_d / (T_d + RTT) 利用率极低",
			color: C.amberDark,
			bg: C.amberBg,
		};
	} else {
		// Step 4: Expand W_T from 1 to 4
		senderStates[0] = "acked";
		senderStates[1] = "acked";
		receiverStates[0] = "delivered";
		receiverStates[1] = "delivered";
		senderBase = 2;
		receiverBase = 2;
		receiverStates[2] = "expected";

		if (isExplain) {
			senderSize = 1;
			senderStates[2] = "ready";
			focusSenderSlots = [2, 3, 4, 5];
		} else if (isAnimate) {
			senderSize = smoothRange(beat2Progress, 0, 0.85, 1, 4);
			senderStates[2] = "ready";
			if (senderSize > 1.5) senderStates[3] = "ready";
			if (senderSize > 2.5) senderStates[4] = "ready";
			if (senderSize > 3.5) senderStates[5] = "ready";
		} else {
			senderSize = 4;
			senderStates[2] = "ready";
			senderStates[3] = "ready";
			senderStates[4] = "ready";
			senderStates[5] = "ready";
		}
		telemetryLeft = `流水线窗口 W_T = ${Math.round(senderSize)} · 连续发送提升利用率`;
		statusChip = {
			text: "U = min(1, W·T_d / (T_d + RTT))",
			color: C.indigoDark,
			bg: C.indigoBg,
		};
	}

	return (
		<div style={{ display: "flex", gap: 14, height: "100%", minHeight: 0 }}>
			<div style={{ flex: 1, minWidth: 0, height: "100%" }}>
				<DualLaneStage
					frame={frame}
					protocolTag={
						stepIdx === 3 && !isExplain
							? "流水线窗口 (W_T = 4)"
							: "停等协议 (W_T = 1, W_R = 1)"
					}
					protocolColor={C.indigo}
					protocolBg={C.indigoBg}
					senderBase={senderBase}
					senderSize={senderSize}
					receiverBase={receiverBase}
					receiverSize={receiverSize}
					senderStates={senderStates}
					receiverStates={receiverStates}
					packets={packets}
					focusSenderSlots={focusSenderSlots}
					focusReceiverSlots={focusReceiverSlots}
					focusColor={C.amber}
					telemetryLeft={telemetryLeft}
					statusChip={statusChip}
				/>
			</div>
			<RightSidebar
				title="停等协议 → 流水线"
				subtitle="W_T=1 瓶颈演示"
				accent={C.indigo}
				steps={CH01_STEPS}
				beat={beat}
				activeProtocol="sw"
			/>
		</div>
	);
};

// ============================================================================
// 9. CHAPTER 02: GBN 回退 N 帧 — 1080 FRAMES (6 STEPS × 180f)
// ============================================================================
const CH02_STEPS: TeachingStepInfo[] = [
	{
		stepTag: "Step 1/6",
		title: "连发 0, 1, 2, 3 号帧，但 1 号帧在信道丢失！",
		explainText:
			"第 1 步：GBN 发送窗口 W_T=4、接收窗口 W_R=1。发送方连发 0,1,2,3 号帧，其中 0 号到达，1 号帧在信道中丢失！",
		animateText:
			"正在演示：0 号帧顺利到达接收方并交付；1 号帧在上方 DATA 通道中途丢失（×）；2, 3 号帧已发出待确认。",
		summaryText:
			"✓ 结论：0 号帧按序交付，接收窗口 W_R 移至 1（只认 1 号帧）；发送方为 1 号帧开启超时计时器。",
		shortSummary: "连发 0..3：0 到达，1 号帧信道丢包",
		badgeLabel: "丢包1",
		badgeColor: C.roseDark,
		badgeBg: C.roseBg,
	},
	{
		stepTag: "Step 2/6",
		title: "累计确认 ACK 0 返回，发送窗口滑至 1..4",
		explainText:
			"第 2 步：接收方发回 ACK 0（累计确认：0 号及之前均已收到），发送方收到后窗口右移 1 格到 1..4。",
		animateText:
			"正在演示：ACK 0 沿下方 ACK 通道返回发送方；0 号帧变为已确认，W_T 从 0..3 平滑右移至 1..4。",
		summaryText:
			"✓ 结论：发送窗口移至 1..4，但丢失的 1 号帧卡在窗头 base=1；此时乱序的 2 号帧即将到达接收方。",
		shortSummary: "收到 ACK 0，发送窗口 W_T 右移至 1..4",
		badgeLabel: "ACK0",
		badgeColor: C.emeraldDark,
		badgeBg: C.emeraldBg,
	},
	{
		stepTag: "Step 3/6",
		title: "2 号帧乱序到达 → W_R=1 丢弃并重发 ACK 0",
		explainText:
			"第 3 步：2 号帧到达接收方，但 GBN 的 W_R=1 没有任何乱序缓存！期望 1 ≠ 2，只能直接丢弃 2 号帧！",
		animateText:
			"正在演示：2 号帧到达后被标红丢弃；随后接收方沿下方 ACK 通道重发重复确认 ACK 0。",
		summaryText:
			"✓ 结论：2 号帧被直接丢弃，接收窗口 W_R 仍停在 1，重发 ACK 0 告诉发送方“1 号帧还没收到”。",
		shortSummary: "W_R=1 丢弃乱序 2 号帧并重发 ACK 0",
		badgeLabel: "丢弃2",
		badgeColor: C.roseDark,
		badgeBg: C.roseBg,
	},
	{
		stepTag: "Step 4/6",
		title: "3 号帧同样被丢弃 → 1 号帧计时器超时！",
		explainText:
			"第 4 步：3 号帧紧接着到达，同样因为 3 ≠ 1 被直接丢弃！此时发送方 1 号帧计时器走满触发超时。",
		animateText:
			"正在演示：3 号帧到达后同样被丢弃；底部 Timer(Seq 1) 进度走满 100% 触发超时警报！",
		summaryText:
			"✓ 结论：1 号帧超时！GBN 无法得知 2, 3 是否被丢弃，只能回退重传 base=1 起的全部已发未确认帧。",
		shortSummary: "3 号帧再被丢弃，Timer(Seq 1) 超时",
		badgeLabel: "超时!",
		badgeColor: C.amberDark,
		badgeBg: C.amberBg,
	},
	{
		stepTag: "Step 5/6",
		title: "GBN 整窗重传 1, 2, 3 号帧（回退 N 帧）",
		explainText:
			"第 5 步：发送方执行“回退 N 帧”：将 1, 2, 3 号帧全部重传！即使 2, 3 曾完好送达，也会浪费带宽重发。",
		animateText:
			"正在演示：1, 2, 3 号帧（橙色重传）沿上方 DATA 通道依次按序抵达接收方并全部交付！",
		summaryText:
			"✓ 结论：接收方按序收齐 1, 2, 3 号帧并交付上层，接收窗口 W_R 一口气右移至 4 号帧！",
		shortSummary: "整窗重传 1, 2, 3 并按序交付（浪费带宽）",
		badgeLabel: "整窗传",
		badgeColor: C.amberDark,
		badgeBg: C.amberBg,
	},
	{
		stepTag: "Step 6/6",
		title: "累计确认 ACK 3 返回，发送窗口直滑至 4..7",
		explainText:
			"第 6 步：GBN 支持累计确认！接收方只需发 1 个 ACK 3，就能一次性确认 1, 2, 3 号全部帧。",
		animateText:
			"正在演示：累计确认 ACK 3 沿下方 ACK 通道返回；发送方 1, 2, 3 全部变绿，W_T 一口气滑至 4..7。",
		summaryText:
			"✓ 结论：GBN 核心 = W_R=1 乱序丢弃 + 累计确认 + 超时整窗重传；窗口上限 W_T ≤ 2ⁿ - 1。",
		shortSummary: "累计 ACK 3 使发送窗口 W_T 滑至 4..7",
		badgeLabel: "累计ACK",
		badgeColor: C.emeraldDark,
		badgeBg: C.emeraldBg,
	},
];

const Chapter02Gbn: React.FC<{
	frame: number;
	localFrame: number;
	beat: BeatState;
}> = ({ frame, beat }) => {
	const { stepIdx, phase, beat2Progress } = beat;
	const isExplain = phase === "explain";
	const isAnimate = phase === "animate";
	const isSummary = phase === "summary";

	const senderStates: SenderCellState[] = Array(8).fill("idle");
	const receiverStates: ReceiverCellState[] = Array(8).fill("idle");
	const packets: LanePacket[] = [];

	let senderBase = 0;
	const senderSize = 4;
	let receiverBase = 0;
	const receiverSize = 1;
	let focusSenderSlots: number[] = [];
	let focusReceiverSlots: number[] = [];
	let telemetryLeft = "GBN · base = 0 · nextSeq = 4 · expected = 0";
	let timerInfo: DualLaneStageProps["timerInfo"] = null;
	let statusChip: DualLaneStageProps["statusChip"] = null;

	if (stepIdx === 0) {
		senderBase = 0;
		senderStates[0] = isExplain ? "ready" : "inflight";
		senderStates[1] = isExplain ? "ready" : isSummary ? "lost" : "inflight";
		senderStates[2] = isExplain ? "ready" : "inflight";
		senderStates[3] = isExplain ? "ready" : "inflight";

		receiverBase = isSummary ? 1 : 0;
		receiverStates[0] = isSummary ? "delivered" : "expected";
		if (isSummary) receiverStates[1] = "expected";

		if (isExplain) {
			focusSenderSlots = [0, 1, 2, 3];
			focusReceiverSlots = [0];
		}
		if (isAnimate) {
			packets.push({
				id: "gbn-d0",
				kind: "data",
				label: "Seq 0",
				sublabel: "到达",
				seqIndex: 0,
				progress: beat2Progress,
				status: "normal",
			});
			packets.push({
				id: "gbn-d1-lost",
				kind: "data",
				label: "Seq 1",
				sublabel: "信道丢包!",
				seqIndex: 1,
				progress: Math.min(0.52, beat2Progress * 0.9),
				status: "lost",
			});
		}
		telemetryLeft = `GBN · base = 0 · nextSeq = 4 · expected = ${isSummary ? 1 : 0}`;
		timerInfo = isSummary
			? { label: "Timer(Seq 1)", progress: 0.15, expired: false, color: C.amber }
			: null;
		if (!timerInfo) {
			statusChip = {
				text: "1 号帧在 DATA 通道中途丢失",
				color: C.roseDark,
				bg: C.roseBg,
			};
		}
	} else if (stepIdx === 1) {
		senderStates[0] = isSummary ? "acked" : "inflight";
		senderStates[1] = "lost";
		senderStates[2] = "inflight";
		senderStates[3] = "inflight";
		receiverBase = 1;
		receiverStates[0] = "delivered";
		receiverStates[1] = "expected";

		if (isSummary) {
			senderBase = 1;
			senderStates[4] = "ready";
		} else if (isAnimate && beat2Progress > 0.75) {
			senderBase = smoothRange(beat2Progress, 0.75, 1, 0, 1);
		}
		if (isExplain) {
			focusSenderSlots = [0];
			focusReceiverSlots = [0];
		}
		if (isAnimate) {
			packets.push({
				id: "gbn-a0",
				kind: "ack",
				label: "ACK 0",
				sublabel: "累计确认",
				seqIndex: 0,
				progress: beat2Progress,
				status: "cum-ack",
			});
		}
		telemetryLeft = `GBN · base = ${isSummary ? 1 : 0} · nextSeq = 4 · expected = 1`;
		timerInfo = {
			label: "Timer(Seq 1)",
			progress: isSummary ? 0.35 : 0.25,
			expired: false,
			color: C.amber,
		};
	} else if (stepIdx === 2) {
		senderBase = 1;
		senderStates[0] = "acked";
		senderStates[1] = "lost";
		senderStates[2] = "inflight";
		senderStates[3] = "inflight";
		senderStates[4] = "ready";

		receiverBase = 1;
		receiverStates[0] = "delivered";
		receiverStates[1] = "expected";

		if (isExplain) {
			focusReceiverSlots = [1, 2];
		} else if (isAnimate) {
			if (beat2Progress < 0.5) {
				const p = beat2Progress / 0.5;
				packets.push({
					id: "gbn-d2",
					kind: "data",
					label: "Seq 2",
					sublabel: "乱序到达",
					seqIndex: 2,
					progress: p,
					status: "normal",
				});
				if (p > 0.75) receiverStates[2] = "discarded";
			} else {
				const p = (beat2Progress - 0.5) / 0.5;
				receiverStates[2] = "discarded";
				packets.push({
					id: "gbn-dup-a0",
					kind: "ack",
					label: "ACK 0",
					sublabel: "重复确认",
					seqIndex: 2,
					progress: p,
					status: "dup-ack",
				});
			}
		} else {
			receiverStates[2] = "discarded";
		}

		telemetryLeft = "GBN · base = 1 · 期望 1 ≠ 2 → 丢弃 2 并重发 ACK 0";
		timerInfo = {
			label: "Timer(Seq 1)",
			progress: isSummary ? 0.62 : isAnimate ? 0.45 + beat2Progress * 0.17 : 0.42,
			expired: false,
			color: C.amber,
		};
	} else if (stepIdx === 3) {
		senderBase = 1;
		senderStates[0] = "acked";
		senderStates[1] = isSummary ? "retransmit" : "lost";
		senderStates[2] = isSummary ? "retransmit" : "inflight";
		senderStates[3] = isSummary ? "retransmit" : "inflight";
		senderStates[4] = "ready";

		receiverBase = 1;
		receiverStates[0] = "delivered";
		receiverStates[1] = "expected";
		receiverStates[2] = "discarded";

		if (isExplain) {
			focusReceiverSlots = [1, 3];
		} else if (isAnimate) {
			if (beat2Progress < 0.55) {
				const p = beat2Progress / 0.55;
				packets.push({
					id: "gbn-d3",
					kind: "data",
					label: "Seq 3",
					sublabel: "乱序到达",
					seqIndex: 3,
					progress: p,
					status: "normal",
				});
				if (p > 0.75) receiverStates[3] = "discarded";
			} else {
				receiverStates[3] = "discarded";
			}
		} else {
			receiverStates[3] = "discarded";
		}

		const tProg = isExplain
			? 0.68
			: isAnimate
				? 0.68 + beat2Progress * 0.32
				: 1;
		telemetryLeft = "GBN · base = 1 · 3 号帧丢弃 → Timer(Seq 1) 超时!";
		timerInfo = {
			label: "Timer(Seq 1)",
			progress: tProg,
			expired: tProg >= 0.96,
			color: C.rose,
		};
	} else if (stepIdx === 4) {
		senderBase = 1;
		senderStates[0] = "acked";
		senderStates[1] = "retransmit";
		senderStates[2] = "retransmit";
		senderStates[3] = "retransmit";
		senderStates[4] = "ready";

		receiverStates[0] = "delivered";

		if (isExplain) {
			receiverBase = 1;
			receiverStates[1] = "expected";
			focusSenderSlots = [1, 2, 3];
		} else if (isAnimate) {
			receiverBase = beat2Progress > 0.85 ? smoothRange(beat2Progress, 0.85, 1, 1, 4) : 1;
			receiverStates[1] = beat2Progress > 0.75 ? "delivered" : "expected";
			if (beat2Progress > 0.82) receiverStates[2] = "delivered";
			if (beat2Progress > 0.88) receiverStates[3] = "delivered";
			[1, 2, 3].forEach((seq) => {
				packets.push({
					id: `gbn-retx-${seq}`,
					kind: "data",
					label: `Seq ${seq}`,
					sublabel: "整窗重传",
					seqIndex: seq,
					progress: beat2Progress,
					status: "retransmit",
				});
			});
		} else {
			receiverBase = 4;
			receiverStates[1] = "delivered";
			receiverStates[2] = "delivered";
			receiverStates[3] = "delivered";
			receiverStates[4] = "expected";
		}

		telemetryLeft = `GBN · 回退重传 1, 2, 3 · expected = ${isSummary ? 4 : 1}`;
		statusChip = {
			text: isSummary ? "1, 2, 3 按序收齐 → W_R 滑至 4" : "整窗重传 1, 2, 3（重复发送 2, 3）",
			color: C.amberDark,
			bg: C.amberBg,
		};
	} else {
		// Step 6: Cumulative ACK 3 -> W_T slides 1..4 -> 4..7
		receiverBase = 4;
		receiverStates[0] = "delivered";
		receiverStates[1] = "delivered";
		receiverStates[2] = "delivered";
		receiverStates[3] = "delivered";
		receiverStates[4] = "expected";

		senderStates[0] = "acked";
		if (isExplain) {
			senderBase = 1;
			senderStates[1] = "inflight";
			senderStates[2] = "inflight";
			senderStates[3] = "inflight";
			senderStates[4] = "ready";
			focusSenderSlots = [1, 2, 3];
		} else if (isAnimate) {
			senderBase = beat2Progress > 0.72 ? smoothRange(beat2Progress, 0.72, 1, 1, 4) : 1;
			const done = beat2Progress > 0.78;
			senderStates[1] = done ? "acked" : "inflight";
			senderStates[2] = done ? "acked" : "inflight";
			senderStates[3] = done ? "acked" : "inflight";
			senderStates[4] = "ready";
			if (done) {
				senderStates[5] = "ready";
				senderStates[6] = "ready";
				senderStates[7] = "ready";
			}
			packets.push({
				id: "gbn-cum-a3",
				kind: "ack",
				label: "ACK 3",
				sublabel: "累计确认",
				seqIndex: 3,
				progress: beat2Progress,
				status: "cum-ack",
			});
		} else {
			senderBase = 4;
			senderStates[1] = "acked";
			senderStates[2] = "acked";
			senderStates[3] = "acked";
			senderStates[4] = "ready";
			senderStates[5] = "ready";
			senderStates[6] = "ready";
			senderStates[7] = "ready";
		}

		telemetryLeft = `GBN · 累计 ACK 3 确认 1..3 · base = ${isSummary ? 4 : 1}`;
		statusChip = {
			text: "W_T ≤ 2ⁿ - 1 (= 7), W_R = 1",
			color: C.emeraldDark,
			bg: C.emeraldBg,
		};
	}

	return (
		<div style={{ display: "flex", gap: 14, height: "100%", minHeight: 0 }}>
			<div style={{ flex: 1, minWidth: 0, height: "100%" }}>
				<DualLaneStage
					frame={frame}
					protocolTag="GBN (W_T = 4, W_R = 1)"
					protocolColor={C.rose}
					protocolBg={C.roseBg}
					senderBase={senderBase}
					senderSize={senderSize}
					receiverBase={receiverBase}
					receiverSize={receiverSize}
					senderStates={senderStates}
					receiverStates={receiverStates}
					packets={packets}
					focusSenderSlots={focusSenderSlots}
					focusReceiverSlots={focusReceiverSlots}
					focusColor={C.amber}
					telemetryLeft={telemetryLeft}
					timerInfo={timerInfo}
					statusChip={statusChip}
				/>
			</div>
			<RightSidebar
				title="GBN 实时状态追踪"
				subtitle="W_R=1 · 整窗重传"
				accent={C.rose}
				steps={CH02_STEPS}
				beat={beat}
				activeProtocol="gbn"
			/>
		</div>
	);
};

// ============================================================================
// 10. CHAPTER 03: SR 选择重传 — 1080 FRAMES (6 STEPS × 180f)
// ============================================================================
const CH03_STEPS: TeachingStepInfo[] = [
	{
		stepTag: "Step 1/6",
		title: "SR 设 W_T=4, W_R=4：同样连发，1 号帧丢失！",
		explainText:
			"第 1 步：SR 将接收窗口扩大到 W_R=4（带乱序缓存）。同样连发 0,1,2,3：0 号顺利到达，1 号帧丢包！",
		animateText:
			"正在演示：0 号帧到达接收方交付；1 号帧在上方 DATA 通道中途丢失（×），与刚才 GBN 场景完全一致。",
		summaryText:
			"✓ 结论：0 号帧交付，接收窗口 W_R 移至 1..4；由于 2, 3 号帧也在 W_R 内，接下来不会被丢弃！",
		shortSummary: "W_T=4, W_R=4：0 到达，1 号帧丢包",
		badgeLabel: "丢包1",
		badgeColor: C.roseDark,
		badgeBg: C.roseBg,
	},
	{
		stepTag: "Step 2/6",
		title: "逐帧确认 ACK 0 返回，发送窗口滑至 1..4",
		explainText:
			"第 2 步：SR 采用逐帧确认（无累计 ACK）。ACK 0 返回后，发送方确认 0 号帧并将 W_T 右移至 1..4。",
		animateText:
			"正在演示：单帧 ACK 0 沿下方 ACK 通道返回发送方；0 号帧变绿，W_T 滑至 1..4，每帧独立计时。",
		summaryText:
			"✓ 结论：双方窗口对齐 1..4，1 号帧卡在窗头；现在看看乱序到达的 2 号帧在 SR 里如何处理！",
		shortSummary: "单帧 ACK 0 返回，W_T 滑至 1..4",
		badgeLabel: "ACK0",
		badgeColor: C.emeraldDark,
		badgeBg: C.emeraldBg,
	},
	{
		stepTag: "Step 3/6",
		title: "2 号帧乱序到达 → 缓存不丢弃，单发 ACK 2！",
		explainText:
			"第 3 步：核心区别！2 号帧虽乱序，但落在接收窗口 [1..4] 内 → 接收方将其缓存，并单发 ACK 2！",
		animateText:
			"正在演示：2 号帧落入接收方缓存（橙色），随后下方 ACK 通道返回单帧 ACK 2，发送方 2 号标记已确认！",
		summaryText:
			"✓ 结论：2 号帧已被缓存且发送端已确认，但因窗头 1 号未到，双方窗口暂时停在 base=1 等待补齐。",
		shortSummary: "接收端缓存 2 号帧并单发 ACK 2",
		badgeLabel: "缓存2",
		badgeColor: C.amberDark,
		badgeBg: C.amberBg,
	},
	{
		stepTag: "Step 4/6",
		title: "3 号帧同样缓存并 ACK 3，仅 1 号帧独立超时",
		explainText:
			"第 4 步：3 号帧到达同样被缓存并回复 ACK 3！随后仅 1 号帧的独立计时器超时，2, 3 号帧不受影响。",
		animateText:
			"正在演示：3 号帧进入缓存并返回 ACK 3；底部仅 Timer(Seq 1) 走满 100% 触发单帧超时！",
		summaryText:
			"✓ 结论：发送方 2, 3 号帧早已变绿确认，超时只需单独重传 1 号帧，彻底省去无谓重传！",
		shortSummary: "缓存 3 号帧并 ACK 3，仅 1 号帧超时",
		badgeLabel: "缓存3",
		badgeColor: C.amberDark,
		badgeBg: C.amberBg,
	},
	{
		stepTag: "Step 5/6",
		title: "仅单帧重传 1 号帧 → 触发 1, 2, 3 合并交付！",
		explainText:
			"第 5 步：发送方仅重传丢失的 1 号帧！它一到达，就与缓存中的 2, 3 拼成连续序列，一口气合并交付！",
		animateText:
			"正在演示：仅 1 号帧沿上方 DATA 通道重传到达，瞬间触发 1, 2, 3 合并变绿交付，W_R 跳至 4..7！",
		summaryText:
			"✓ 结论：1, 2, 3 一次性合并交付上层，接收窗口 W_R 直接跳过已缓存帧，右移至 4..7！",
		shortSummary: "单帧重传 1 → 触发 1, 2, 3 合并交付",
		badgeLabel: "单帧传",
		badgeColor: C.emeraldDark,
		badgeBg: C.emeraldBg,
	},
	{
		stepTag: "Step 6/6",
		title: "单帧 ACK 1 返回，发送窗口连跳至 4..7！",
		explainText:
			"第 6 步：接收方回复单帧 ACK 1。发送方收到后发现 1, 2, 3 全部已确认，发送窗口 W_T 立刻连跳至 4..7！",
		animateText:
			"正在演示：ACK 1 沿下方 ACK 通道返回，1 号帧变绿，W_T 跨过早已确认的 2, 3 直接滑至 4..7！",
		summaryText:
			"✓ 结论：SR 核心 = 乱序缓存 + 逐帧确认 + 单帧重传；408 必背 W_T + W_R ≤ 2ⁿ，最大 W_max = 2ⁿ⁻¹。",
		shortSummary: "收到 ACK 1，W_T 跨过 2, 3 连跳至 4..7",
		badgeLabel: "连跳窗",
		badgeColor: C.emeraldDark,
		badgeBg: C.emeraldBg,
	},
];

const Chapter03Sr: React.FC<{
	frame: number;
	localFrame: number;
	beat: BeatState;
}> = ({ frame, beat }) => {
	const { stepIdx, phase, beat2Progress } = beat;
	const isExplain = phase === "explain";
	const isAnimate = phase === "animate";
	const isSummary = phase === "summary";

	const senderStates: SenderCellState[] = Array(8).fill("idle");
	const receiverStates: ReceiverCellState[] = Array(8).fill("idle");
	const packets: LanePacket[] = [];

	let senderBase = 0;
	const senderSize = 4;
	let receiverBase = 0;
	const receiverSize = 4;
	let focusSenderSlots: number[] = [];
	let focusReceiverSlots: number[] = [];
	let telemetryLeft = "SR · W_T=4, W_R=4 · base = 0 · rcv_base = 0";
	let timerInfo: DualLaneStageProps["timerInfo"] = null;
	let statusChip: DualLaneStageProps["statusChip"] = null;

	if (stepIdx === 0) {
		senderBase = 0;
		senderStates[0] = isExplain ? "ready" : "inflight";
		senderStates[1] = isExplain ? "ready" : isSummary ? "lost" : "inflight";
		senderStates[2] = isExplain ? "ready" : "inflight";
		senderStates[3] = isExplain ? "ready" : "inflight";

		receiverBase = isSummary ? 1 : 0;
		receiverStates[0] = isSummary ? "delivered" : "expected";
		receiverStates[1] = "expected";
		receiverStates[2] = "expected";
		receiverStates[3] = "expected";
		if (isSummary) receiverStates[4] = "expected";

		if (isExplain) {
			focusSenderSlots = [0, 1, 2, 3];
			focusReceiverSlots = [0, 1, 2, 3];
		}
		if (isAnimate) {
			packets.push({
				id: "sr-d0",
				kind: "data",
				label: "Seq 0",
				sublabel: "到达",
				seqIndex: 0,
				progress: beat2Progress,
				status: "normal",
			});
			packets.push({
				id: "sr-d1-lost",
				kind: "data",
				label: "Seq 1",
				sublabel: "信道丢包!",
				seqIndex: 1,
				progress: Math.min(0.52, beat2Progress * 0.9),
				status: "lost",
			});
		}
		telemetryLeft = `SR · base = 0 · rcv_base = ${isSummary ? 1 : 0} · 接收窗口支持乱序缓存`;
		statusChip = {
			text: isSummary ? "W_R=[1..4] 准备缓存乱序帧" : "同场景：1 号帧在 DATA 通道丢包",
			color: C.emeraldDark,
			bg: C.emeraldBg,
		};
	} else if (stepIdx === 1) {
		senderStates[0] = isSummary ? "acked" : "inflight";
		senderStates[1] = "lost";
		senderStates[2] = "inflight";
		senderStates[3] = "inflight";
		receiverBase = 1;
		receiverStates[0] = "delivered";
		receiverStates[1] = "expected";
		receiverStates[2] = "expected";
		receiverStates[3] = "expected";
		receiverStates[4] = "expected";

		if (isSummary) {
			senderBase = 1;
			senderStates[4] = "ready";
		} else if (isAnimate && beat2Progress > 0.75) {
			senderBase = smoothRange(beat2Progress, 0.75, 1, 0, 1);
		}
		if (isExplain) {
			focusSenderSlots = [0];
		}
		if (isAnimate) {
			packets.push({
				id: "sr-a0",
				kind: "ack",
				label: "ACK 0",
				sublabel: "逐帧确认",
				seqIndex: 0,
				progress: beat2Progress,
				status: "sr-ack",
			});
		}
		telemetryLeft = `SR · base = ${isSummary ? 1 : 0} · rcv_base = 1 · 每帧独立计时`;
		timerInfo = {
			label: "Timer(Seq 1)",
			progress: isSummary ? 0.35 : 0.22,
			expired: false,
			color: C.amber,
		};
	} else if (stepIdx === 2) {
		senderBase = 1;
		receiverBase = 1;
		senderStates[0] = "acked";
		senderStates[1] = "lost";
		senderStates[2] = isSummary ? "acked" : "inflight";
		senderStates[3] = "inflight";
		senderStates[4] = "ready";

		receiverStates[0] = "delivered";
		receiverStates[1] = "expected";
		receiverStates[2] = isExplain ? "expected" : "buffered";
		receiverStates[3] = "expected";
		receiverStates[4] = "expected";

		if (isExplain) {
			focusReceiverSlots = [2];
		} else if (isAnimate) {
			if (beat2Progress < 0.5) {
				const p = beat2Progress / 0.5;
				receiverStates[2] = p > 0.75 ? "buffered" : "expected";
				packets.push({
					id: "sr-d2",
					kind: "data",
					label: "Seq 2",
					sublabel: "乱序到达",
					seqIndex: 2,
					progress: p,
					status: "normal",
				});
			} else {
				const p = (beat2Progress - 0.5) / 0.5;
				receiverStates[2] = "buffered";
				if (p > 0.85) senderStates[2] = "acked";
				packets.push({
					id: "sr-a2",
					kind: "ack",
					label: "ACK 2",
					sublabel: "单帧确认",
					seqIndex: 2,
					progress: p,
					status: "sr-ack",
				});
			}
		}

		telemetryLeft = "SR · 2 号帧落入 W_R=[1..4] → 缓存并单发 ACK 2";
		timerInfo = {
			label: "Timer(Seq 1)",
			progress: isSummary ? 0.62 : 0.45,
			expired: false,
			color: C.amber,
		};
	} else if (stepIdx === 3) {
		senderBase = 1;
		receiverBase = 1;
		senderStates[0] = "acked";
		senderStates[1] = isSummary ? "retransmit" : "lost";
		senderStates[2] = "acked";
		senderStates[3] = isSummary ? "acked" : "inflight";
		senderStates[4] = "ready";

		receiverStates[0] = "delivered";
		receiverStates[1] = "expected";
		receiverStates[2] = "buffered";
		receiverStates[3] = isExplain ? "expected" : "buffered";
		receiverStates[4] = "expected";

		if (isExplain) {
			focusReceiverSlots = [3];
			focusSenderSlots = [1];
		} else if (isAnimate) {
			if (beat2Progress < 0.5) {
				const p = beat2Progress / 0.5;
				receiverStates[3] = p > 0.75 ? "buffered" : "expected";
				packets.push({
					id: "sr-d3",
					kind: "data",
					label: "Seq 3",
					sublabel: "乱序到达",
					seqIndex: 3,
					progress: p,
					status: "normal",
				});
			} else {
				const p = (beat2Progress - 0.5) / 0.5;
				receiverStates[3] = "buffered";
				if (p > 0.85) senderStates[3] = "acked";
				packets.push({
					id: "sr-a3",
					kind: "ack",
					label: "ACK 3",
					sublabel: "单帧确认",
					seqIndex: 3,
					progress: p,
					status: "sr-ack",
				});
			}
		}

		const tProg = isExplain
			? 0.68
			: isAnimate
				? 0.68 + beat2Progress * 0.32
				: 1;
		telemetryLeft = "SR · 2, 3 已缓存并确认 · 仅 Timer(Seq 1) 超时!";
		timerInfo = {
			label: "Timer(Seq 1)",
			progress: tProg,
			expired: tProg >= 0.96,
			color: C.rose,
		};
	} else if (stepIdx === 4) {
		senderBase = 1;
		senderStates[0] = "acked";
		senderStates[1] = "retransmit";
		senderStates[2] = "acked";
		senderStates[3] = "acked";
		senderStates[4] = "ready";

		receiverStates[0] = "delivered";

		if (isExplain) {
			receiverBase = 1;
			receiverStates[1] = "expected";
			receiverStates[2] = "buffered";
			receiverStates[3] = "buffered";
			receiverStates[4] = "expected";
			focusSenderSlots = [1];
			focusReceiverSlots = [1, 2, 3];
		} else if (isAnimate) {
			const merged = beat2Progress > 0.78;
			receiverBase = merged ? smoothRange(beat2Progress, 0.78, 1, 1, 4) : 1;
			receiverStates[1] = merged ? "delivered" : "expected";
			receiverStates[2] = merged ? "delivered" : "buffered";
			receiverStates[3] = merged ? "delivered" : "buffered";
			receiverStates[4] = "expected";
			if (merged) {
				receiverStates[5] = "expected";
				receiverStates[6] = "expected";
				receiverStates[7] = "expected";
			}
			packets.push({
				id: "sr-retx-1",
				kind: "data",
				label: "Seq 1",
				sublabel: "单帧重传",
				seqIndex: 1,
				progress: beat2Progress,
				status: "retransmit",
			});
		} else {
			receiverBase = 4;
			receiverStates[1] = "delivered";
			receiverStates[2] = "delivered";
			receiverStates[3] = "delivered";
			receiverStates[4] = "expected";
			receiverStates[5] = "expected";
			receiverStates[6] = "expected";
			receiverStates[7] = "expected";
		}

		telemetryLeft = `SR · 仅重传 1 号帧 · 1, 2, 3 合并交付 → rcv_base = ${isSummary ? 4 : 1}`;
		statusChip = {
			text: isSummary ? "1, 2, 3 合并交付！W_R 跳至 4..7" : "只传 1 号帧，绝不重发 2, 3！",
			color: C.emeraldDark,
			bg: C.emeraldBg,
		};
	} else {
		// Step 6: Single ACK 1 -> W_T jumps 1..4 -> 4..7
		receiverBase = 4;
		receiverStates[0] = "delivered";
		receiverStates[1] = "delivered";
		receiverStates[2] = "delivered";
		receiverStates[3] = "delivered";
		receiverStates[4] = "expected";
		receiverStates[5] = "expected";
		receiverStates[6] = "expected";
		receiverStates[7] = "expected";

		senderStates[0] = "acked";
		senderStates[2] = "acked";
		senderStates[3] = "acked";

		if (isExplain) {
			senderBase = 1;
			senderStates[1] = "inflight";
			senderStates[4] = "ready";
			focusSenderSlots = [1, 2, 3];
		} else if (isAnimate) {
			const done = beat2Progress > 0.75;
			senderBase = done ? smoothRange(beat2Progress, 0.75, 1, 1, 4) : 1;
			senderStates[1] = done ? "acked" : "inflight";
			senderStates[4] = "ready";
			if (done) {
				senderStates[5] = "ready";
				senderStates[6] = "ready";
				senderStates[7] = "ready";
			}
			packets.push({
				id: "sr-a1",
				kind: "ack",
				label: "ACK 1",
				sublabel: "单帧确认",
				seqIndex: 1,
				progress: beat2Progress,
				status: "sr-ack",
			});
		} else {
			senderBase = 4;
			senderStates[1] = "acked";
			senderStates[4] = "ready";
			senderStates[5] = "ready";
			senderStates[6] = "ready";
			senderStates[7] = "ready";
		}

		telemetryLeft = `SR · 单帧 ACK 1 返回 → base 跨过 2, 3 连跳至 ${isSummary ? 4 : 1}`;
		statusChip = {
			text: "W_T + W_R ≤ 2ⁿ ⇒ W_max = 2ⁿ⁻¹ (= 4)",
			color: C.emeraldDark,
			bg: C.emeraldBg,
		};
	}

	return (
		<div style={{ display: "flex", gap: 14, height: "100%", minHeight: 0 }}>
			<div style={{ flex: 1, minWidth: 0, height: "100%" }}>
				<DualLaneStage
					frame={frame}
					protocolTag="SR (W_T = 4, W_R = 4)"
					protocolColor={C.emerald}
					protocolBg={C.emeraldBg}
					senderBase={senderBase}
					senderSize={senderSize}
					receiverBase={receiverBase}
					receiverSize={receiverSize}
					senderStates={senderStates}
					receiverStates={receiverStates}
					packets={packets}
					focusSenderSlots={focusSenderSlots}
					focusReceiverSlots={focusReceiverSlots}
					focusColor={C.amber}
					telemetryLeft={telemetryLeft}
					timerInfo={timerInfo}
					statusChip={statusChip}
				/>
			</div>
			<RightSidebar
				title="SR 实时状态追踪"
				subtitle="W_R=4 · 单帧重传"
				accent={C.emerald}
				steps={CH03_STEPS}
				beat={beat}
				activeProtocol="sr"
			/>
		</div>
	);
};

// ============================================================================
// 11. CHAPTER 04: 三协议对比与 408 窗口上限公式 — 720 FRAMES (4 STEPS × 180f)
// ============================================================================
const CH04_STEPS: TeachingStepInfo[] = [
	{
		stepTag: "考点 1/4",
		title: "408 核心必背：三大协议窗口大小上限公式",
		explainText:
			"第 1 点：给出序号位宽 n 时，停等恒为 1/1，GBN 发送窗最大 2ⁿ - 1（减 1），SR 最大 2ⁿ⁻¹（对半）！",
		animateText:
			"重点对照：请聚焦对比表前 3 行（发送窗口 W_T、接收窗口 W_R、n=3 具体上限），牢记“GBN 减 1、SR 对半”。",
		summaryText:
			"✓ 结论：若题目问最小序号位数 n，直接套用 GBN: 2ⁿ ≥ W_T + 1；SR: 2ⁿ ≥ W_T + W_R（常取 2W）。",
		shortSummary: "窗口上限：GBN 减 1，SR 对半",
		badgeLabel: "窗口",
		badgeColor: C.indigoDark,
		badgeBg: C.indigoBg,
	},
	{
		stepTag: "考点 2/4",
		title: "确认机制、乱序处理与超时重传对比",
		explainText:
			"第 2 点：GBN 靠累计确认 + 整窗重传（省接收缓存），SR 靠逐帧确认 + 乱序缓存 + 单帧重传（省重传带宽）。",
		animateText:
			"重点对照：请查看对比表第 4–7 行：GBN 仅 1 个定时器、无接收缓存；SR 每帧独立计时、必须逐帧 ACK。",
		summaryText:
			"✓ 结论：408 判断题高频陷阱——SR 没有累计确认！收到乱序帧必须发该帧的独立 ACK。",
		shortSummary: "累计确认 vs 逐帧确认 + 乱序缓存",
		badgeLabel: "机制",
		badgeColor: C.roseDark,
		badgeBg: C.roseBg,
	},
	{
		stepTag: "考点 3/4",
		title: "信道利用率 U 与有效吞吐率计算公式",
		explainText:
			"第 3 点：408 大题与计算题必考信道利用率 U = (W · T_d) / (T_d + RTT)，其中 T_d = L/R，RTT = 2T_p。",
		animateText:
			"重点对照：请看右上角公式卡片！当 W·T_d ≥ T_d + RTT 时，发送方可不间断发帧，此时利用率封顶 U = 100%。",
		summaryText:
			"✓ 结论：算完 U 一定要检查是否超过 1（必须取 min(1, ...)），有效吞吐率 = U × 链路带宽 R。",
		shortSummary: "U = min(1, W·T_d / (T_d + RTT))",
		badgeLabel: "利用率",
		badgeColor: C.skyDark,
		badgeBg: C.skyBg,
	},
	{
		stepTag: "考点 4/4",
		title: "408 历年真题三大高频避坑总结",
		explainText:
			"第 4 点：最后盘点 408 考场最易丢分的三个陷阱：序号空间冲突、最大窗口误算、利用率漏写上限。",
		animateText:
			"重点对照：请看右下角三大避坑卡，逐条核对 GBN/SR 新旧帧混淆条件与 ACK 编号含义。",
		summaryText:
			"✓ 结论：掌握“停等 1/1、GBN 减 1 整窗传、SR 对半单帧传、U ≤ 1”，408 滑动窗口题稳拿满分！",
		shortSummary: "三大真题避坑口诀一站收官",
		badgeLabel: "避坑",
		badgeColor: C.amberDark,
		badgeBg: C.amberBg,
	},
];

const Chapter04Summary: React.FC<{
	localFrame: number;
	beat: BeatState;
}> = ({ localFrame, beat }) => {
	const { stepIdx } = beat;

	const rows = [
		{
			dim: "发送窗口 W_T",
			sw: "1",
			gbn: "1 ≤ W_T ≤ 2ⁿ - 1",
			sr: "1 ≤ W_T ≤ 2ⁿ⁻¹",
			group: 0,
		},
		{
			dim: "接收窗口 W_R",
			sw: "1",
			gbn: "恒为 1",
			sr: "W_R ≤ W_T 且 W_T+W_R ≤ 2ⁿ",
			group: 0,
		},
		{
			dim: "n=3 时最大窗口",
			sw: "1 / 1",
			gbn: "W_T=7, W_R=1",
			sr: "W_T=4, W_R=4",
			group: 0,
		},
		{
			dim: "确认方式",
			sw: "逐帧确认",
			gbn: "累计确认 (ACK k)",
			sr: "逐帧确认（无累计 ACK）",
			group: 1,
		},
		{
			dim: "乱序到达处理",
			sw: "无乱序问题",
			gbn: "直接丢弃，重发旧 ACK",
			sr: "先缓存，齐后合并交付",
			group: 1,
		},
		{
			dim: "超时重传范围",
			sw: "重传当前 1 帧",
			gbn: "回退重传 base 起全部帧",
			sr: "仅重传超时的单个帧",
			group: 1,
		},
		{
			dim: "定时器数量",
			sw: "1 个",
			gbn: "1 个（仅最老未确认帧）",
			sr: "每帧独立计时器（最多 W_T 个）",
			group: 1,
		},
	];

	const traps = [
		{
			num: "坑 1",
			title: "GBN 窗口不能取 2ⁿ（必须 ≤ 2ⁿ - 1）",
			desc: "若 n=3 取 W_T=8，连发 0..7 后 ACK 7 丢失导致重传 0..7，接收方无法分辨这是新帧 0 还是旧帧 0。",
			color: C.rose,
			bg: C.roseBg,
		},
		{
			num: "坑 2",
			title: "SR 要求 W_T + W_R ≤ 2ⁿ 且 W_R ≤ W_T",
			desc: "接收窗口大于发送窗口无意义；对称最大值为 W_T = W_R = 2ⁿ⁻¹，否则新旧窗口重叠导致误收。",
			color: C.emerald,
			bg: C.emeraldBg,
		},
		{
			num: "坑 3",
			title: "信道利用率 U 最大不超过 100%",
			desc: "当 W·T_d ≥ T_d + RTT 时，发送端连续发帧无停顿，此时 U = 1，切勿算出大于 1 的错误答案！",
			color: C.amber,
			bg: C.amberBg,
		},
	];

	const highlightUtil = stepIdx === 2;
	const highlightTraps = stepIdx === 3;

	return (
		<div style={{ display: "flex", gap: 14, height: "100%", minHeight: 0 }}>
			{/* LEFT: 3-PROTOCOL COMPARISON MATRIX */}
			<div style={{ flex: 1, minWidth: 0, height: "100%" }}>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 13,
						padding: "11px 14px",
						height: "100%",
						boxSizing: "border-box",
						display: "flex",
						flexDirection: "column",
						overflow: "hidden",
					}}
				>
					<SectionHeader
						title="停等 · GBN · SR 核心考点全景对比"
						subtitle="408 计网必考表格"
						accent={C.amber}
					/>

					<div
						style={{
							flex: 1,
							minHeight: 0,
							background: "#FFFFFF",
							border: `1.5px solid ${C.border}`,
							borderRadius: 10,
							overflow: "hidden",
							display: "flex",
							flexDirection: "column",
						}}
					>
						{/* Table Header */}
						<div
							style={{
								display: "grid",
								gridTemplateColumns: "124px 0.85fr 1.25fr 1.45fr",
								background: C.cardAlt,
								borderBottom: `1.5px solid ${C.borderStrong}`,
								padding: "9px 12px",
								fontSize: 12,
								fontWeight: 800,
								color: C.textPrimary,
								flexShrink: 0,
							}}
						>
							<div>对比维度</div>
							<div style={{ color: C.indigoDark }}>停等协议</div>
							<div style={{ color: C.roseDark }}>GBN 回退 N 帧</div>
							<div style={{ color: C.emeraldDark }}>SR 选择重传</div>
						</div>

						{/* Table Rows */}
						<div
							style={{
								flex: 1,
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
							}}
						>
							{rows.map((r, idx) => {
								const op = fadeProgress(localFrame, 6 + idx * 8, 14);
								const isGroupFocused =
									(stepIdx === 0 && r.group === 0) ||
									(stepIdx === 1 && r.group === 1);
								const rowBg: string = isGroupFocused
									? C.amberSoft
									: idx % 2 === 1
										? "#F8FAFC"
										: "#FFFFFF";
								return (
									<div
										key={r.dim}
										style={{
											display: "grid",
											gridTemplateColumns: "124px 0.85fr 1.25fr 1.45fr",
											alignItems: "center",
											padding: "8px 12px",
											flex: 1,
											background: rowBg,
											borderLeft: isGroupFocused
												? `4px solid ${C.amber}`
												: "4px solid transparent",
											borderBottom:
												idx < rows.length - 1
													? `1px solid ${C.border}`
													: "none",
											opacity: op,
											fontSize: 11.8,
										}}
									>
										<div style={{ fontWeight: 800, color: C.textPrimary }}>
											{r.dim}
										</div>
										<div
											style={{
												fontFamily: idx <= 2 ? FONT_MONO : FONT_SANS,
												fontWeight: 700,
												color: C.textSecondary,
											}}
										>
											{r.sw}
										</div>
										<div
											style={{
												fontFamily: idx <= 2 ? FONT_MONO : FONT_SANS,
												fontWeight: 700,
												color: C.roseDark,
											}}
										>
											{r.gbn}
										</div>
										<div
											style={{
												fontFamily: idx <= 2 ? FONT_MONO : FONT_SANS,
												fontWeight: 700,
												color: C.emeraldDark,
											}}
										>
											{r.sr}
										</div>
									</div>
								);
							})}
						</div>
					</div>
				</div>
			</div>

			{/* RIGHT: CHANNEL UTILIZATION + 408 TRAPS (CLEANLY FITTED ABOVE FOOTER) */}
			<div
				style={{
					width: 404,
					flexShrink: 0,
					height: "100%",
					display: "flex",
					flexDirection: "column",
					gap: 10,
					minHeight: 0,
					overflow: "hidden",
				}}
			>
				{/* Channel Utilization Formula Card */}
				<div
					style={{
						background: highlightUtil ? C.skySoft : C.card,
						border: `1.6px solid ${highlightUtil ? C.sky : C.border}`,
						borderRadius: 12,
						padding: "10px 12px",
						flexShrink: 0,
					}}
				>
					<SectionHeader
						title="信道利用率计算公式"
						subtitle="真题必算"
						accent={C.sky}
					/>
					<div
						style={{
							background: C.skyBg,
							border: `1.5px solid ${C.sky}`,
							borderRadius: 8,
							padding: "8px 10px",
							textAlign: "center",
							fontFamily: FONT_MONO,
							fontSize: 13.5,
							fontWeight: 800,
							color: C.skyDark,
						}}
					>
						U = min(1, (W · T_d) / (T_d + RTT))
					</div>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							marginTop: 7,
							fontSize: 11,
							fontWeight: 700,
							fontFamily: FONT_MONO,
							color: C.textSecondary,
						}}
					>
						<span>T_d = L / R</span>
						<span>RTT = 2 · T_p</span>
						<span>有效吞吐 = U · R</span>
					</div>
				</div>

				{/* 408 Pitfalls Card */}
				<div
					style={{
						background: highlightTraps ? C.amberSoft : C.card,
						border: `1.6px solid ${highlightTraps ? C.amber : C.border}`,
						borderRadius: 12,
						padding: "10px 12px",
						flex: 1,
						minHeight: 0,
						display: "flex",
						flexDirection: "column",
						overflow: "hidden",
					}}
				>
					<SectionHeader title="408 历年高频避坑" accent={C.amber} />
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 7,
							flex: 1,
							justifyContent: "space-between",
						}}
					>
						{traps.map((tr) => (
							<div
								key={tr.num}
								style={{
									background: "#FFFFFF",
									border: `1.4px solid ${tr.color}55`,
									borderLeft: `4px solid ${tr.color}`,
									borderRadius: 8,
									padding: "7px 10px",
								}}
							>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										gap: 6,
										marginBottom: 2,
									}}
								>
									<Badge
										text={tr.num}
										color={tr.color}
										bg={tr.bg}
										fontSize={10}
									/>
									<span
										style={{
											fontSize: 11.6,
											fontWeight: 800,
											color: C.textPrimary,
										}}
									>
										{tr.title}
									</span>
								</div>
								<div
									style={{
										fontSize: 10.8,
										fontWeight: 600,
										color: C.textSecondary,
										lineHeight: 1.35,
									}}
								>
									{tr.desc}
								</div>
							</div>
						))}
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// 12. MAIN COMPOSITION (1280 × 720 · 3600 FRAMES = 120.0s @ 30fps)
// ============================================================================
export const CnSlidingWindowLesson: React.FC<CnSlidingWindowLessonProps> = ({
	lessonTitle = "408 计算机网络 · 滑动窗口协议（停等 / GBN / SR）",
}) => {
	const frame = useCurrentFrame();

	// Resolve active chapter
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

	// Compute 3-beat state for the active chapter (every step is 180 frames = 6.0s!)
	const stepLists = [CH01_STEPS, CH02_STEPS, CH03_STEPS, CH04_STEPS];
	const activeSteps = stepLists[chapterIdx];
	const beat = computeBeatState(localFrame, activeSteps.length, 180);
	const activeStep = activeSteps[beat.stepIdx];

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
			{/* BAND 1: TOP HEADER BAR (48px) */}
			<div
				style={{
					height: 48,
					padding: "0 20px",
					borderBottom: `1.5px solid ${C.border}`,
					background: C.card,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 9 }}>
					<Badge text="408 计网" color={C.indigo} bg={C.indigoBg} fontSize={11.5} />
					<span
						style={{
							fontSize: 15.5,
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
									padding: "3px 9px",
									borderRadius: 7,
									border: `1.5px solid ${pillBorder}`,
									background: pillBg,
									color: pillColor,
									fontSize: 11,
									fontWeight: 800,
									fontFamily: FONT_SANS,
									whiteSpace: "nowrap",
								}}
							>
								{ch.shortLabel}
							</div>
						);
					})}
					<div
						style={{
							marginLeft: 6,
							fontSize: 11.5,
							fontFamily: FONT_MONO,
							fontWeight: 700,
							color: C.textSecondary,
							background: C.cardAlt,
							padding: "3px 9px",
							borderRadius: 7,
						}}
					>
						{formatTime(frame)} / {formatTime(DURATION_IN_FRAMES)}
					</div>
				</div>
			</div>

			{/* BAND 2: TOP 3-BEAT TEACHING GUIDANCE CARD (74px) */}
			<TeachingGuidanceCard
				chapter={chapter}
				step={activeStep}
				beat={beat}
			/>

			{/* BAND 3: MAIN STAGE (558px total; 10px top + 14px bottom breathing room above footer) */}
			<div
				style={{
					flex: 1,
					padding: "10px 20px 14px 20px",
					opacity: stageFade,
					boxSizing: "border-box",
					minHeight: 0,
					overflow: "hidden",
				}}
			>
				{chapterIdx === 0 && (
					<Chapter01StopAndWait
						frame={frame}
						localFrame={localFrame}
						beat={beat}
					/>
				)}
				{chapterIdx === 1 && (
					<Chapter02Gbn frame={frame} localFrame={localFrame} beat={beat} />
				)}
				{chapterIdx === 2 && (
					<Chapter03Sr frame={frame} localFrame={localFrame} beat={beat} />
				)}
				{chapterIdx === 3 && (
					<Chapter04Summary localFrame={localFrame} beat={beat} />
				)}
			</div>

			{/* BAND 4: BOTTOM 408 MNEMONIC FOOTER (40px) */}
			<div
				style={{
					height: 40,
					padding: "0 20px",
					borderTop: `1.5px solid ${C.border}`,
					background: C.card,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 9,
						minWidth: 0,
					}}
				>
					<Badge
						text="408 考点助记"
						color={chapter.accent}
						bg={chapter.accentBg}
						fontSize={10.5}
					/>
					<span
						style={{
							fontSize: 11.8,
							fontWeight: 700,
							color: C.textPrimary,
							whiteSpace: "nowrap",
							overflow: "hidden",
							textOverflow: "ellipsis",
						}}
					>
						{chapter.mnemonic}
					</span>
				</div>
				<span
					style={{
						fontSize: 11.2,
						fontWeight: 700,
						fontFamily: FONT_MONO,
						color: C.textMuted,
						whiteSpace: "nowrap",
						marginLeft: 12,
						flexShrink: 0,
					}}
				>
					Aqua Blog · 408 GBN vs SR Sliding Window
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CnSlidingWindowLesson;
