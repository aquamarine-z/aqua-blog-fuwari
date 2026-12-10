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

export interface CnSlidingWindowLessonProps extends Record<string, unknown> {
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
const easeInOutCubic = Easing.inOut(Easing.cubic);

// ============================================================================
// 4 CHAPTERS — 1440 FRAMES TOTAL (48.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "window-basics",
		num: "01",
		label: "01 滑动窗口与序号约束",
		frame: 0,
		duration: 300,
		description:
			"n = 3 位序号循环空间 0..7：对比停等协议 (W_T=1, W_R=1) 与流水线滑动窗口如何提升信道利用率",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "n = 3 → 2ⁿ = 8 序号 (0..7)  ·  U = (W · T_d) / (T_d + RTT)",
		mnemonic:
			"序号位宽 n 决定模 2ⁿ 循环空间；窗口越大流水线越满，但受限于序号空间以防新旧帧混淆",
	},
	{
		id: "gbn-protocol",
		num: "02",
		label: "02 GBN 回退 N 帧（累计确认与整窗重传）",
		frame: 300,
		duration: 420,
		description:
			"W_T = 4, W_R = 1：连发帧 0,1,2,3；帧 1 丢失后接收端丢弃乱序帧 2,3 并重发 ACK 0，超时后整窗重传 1,2,3",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "GBN: W_T ≤ 2ⁿ - 1 (≤ 7),  W_R = 1  ·  累计确认 + 整窗重传",
		mnemonic:
			"GBN 接收窗口恒为 1，按序接收、乱序丢弃；ACK k 表示 ≤k 全收到；超时重传 base 起全部已发未确认帧",
	},
	{
		id: "sr-protocol",
		num: "03",
		label: "03 SR 选择重传（乱序缓存与单独重传）",
		frame: 720,
		duration: 420,
		description:
			"W_T = 4, W_R = 4：帧 1 丢失后接收端缓存乱序帧 2,3 并逐帧 ACK 2/3；发送端仅单独重传帧 1，到达后 1,2,3 合并交付",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "SR: W_T + W_R ≤ 2ⁿ 且 W_R ≤ W_T  ⇒  W_max = 2ⁿ⁻¹ (= 4)",
		mnemonic:
			"SR 接收端开缓存、逐帧确认（无累计 ACK）；发送端每帧独立计时，超时只重传丢失帧，避免无谓重传",
	},
	{
		id: "summary-408",
		num: "04",
		label: "04 三协议窗口公式与 408 考点对比",
		frame: 1140,
		duration: 300,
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
// HELPER UTILITIES
// ============================================================================
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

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
// DUAL-LANE SLIDING WINDOW STAGE (LEFT PANEL VISUAL ENGINE)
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

interface FlyingPacket {
	id: string;
	kind: "data" | "ack";
	label: string;
	sublabel?: string;
	seqIndex: number; // 0..7 horizontal lane position
	progress: number; // 0..1 (data: top->bottom, ack: bottom->top)
	status: "normal" | "lost" | "retransmit" | "dup-ack" | "cum-ack" | "sr-ack";
	opacity?: number;
}

interface DualLaneStageProps {
	protocolTag: string;
	protocolColor: string;
	protocolBg: string;
	senderBase: number; // animated float 0..7
	senderSize: number; // animated float 1..4
	receiverBase: number; // animated float 0..7
	receiverSize: number; // animated float 1..4
	senderStates: SenderCellState[];
	receiverStates: ReceiverCellState[];
	packets: FlyingPacket[];
	channelBanner?: {
		text: string;
		color: string;
		bg: string;
	} | null;
	timerInfo?: {
		label: string;
		progress: number; // 0..1
		expired: boolean;
		color: string;
	} | null;
	discardToast?: {
		seqIndex: number;
		text: string;
		opacity: number;
	} | null;
	deliverToast?: {
		text: string;
		opacity: number;
	} | null;
}

const LANE_CELL_W = 72;
const LANE_CELL_GAP = 10;
const LANE_LEFT_PAD = 42;

const cellCenterX = (idx: number): number =>
	LANE_LEFT_PAD + idx * (LANE_CELL_W + LANE_CELL_GAP) + LANE_CELL_W / 2;

const DualLaneStage: React.FC<DualLaneStageProps> = ({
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
	channelBanner,
	timerInfo,
	discardToast,
	deliverToast,
}) => {
	const seqNums = [0, 1, 2, 3, 4, 5, 6, 7];
	const totalTrackW = LANE_LEFT_PAD * 2 + 8 * LANE_CELL_W + 7 * LANE_CELL_GAP;

	// Window frame coordinates
	const senderWinX =
		LANE_LEFT_PAD + senderBase * (LANE_CELL_W + LANE_CELL_GAP) - 6;
	const senderWinW =
		senderSize * LANE_CELL_W + Math.max(0, senderSize - 1) * LANE_CELL_GAP + 12;

	const receiverWinX =
		LANE_LEFT_PAD + receiverBase * (LANE_CELL_W + LANE_CELL_GAP) - 6;
	const receiverWinW =
		receiverSize * LANE_CELL_W +
		Math.max(0, receiverSize - 1) * LANE_CELL_GAP +
		12;

	const getSenderStyle = (st: SenderCellState) => {
		let bg: string = "#FFFFFF";
		let border: string = C.border;
		let text: string = C.textMuted;
		let tag = "未发送";
		if (st === "acked") {
			bg = C.emeraldBg;
			border = C.emerald;
			text = C.emerald;
			tag = "已确认";
		} else if (st === "inflight") {
			bg = C.skyBg;
			border = C.sky;
			text = C.sky;
			tag = "已发待确认";
		} else if (st === "lost") {
			bg = C.roseBg;
			border = C.rose;
			text = C.rose;
			tag = "丢失/超时";
		} else if (st === "retransmit") {
			bg = C.amberBg;
			border = C.amber;
			text = C.amber;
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
			text = C.emerald;
			tag = "已交付";
		} else if (st === "expected") {
			bg = C.indigoBg;
			border = C.indigo;
			text = C.indigoDark;
			tag = "期望接收";
		} else if (st === "buffered") {
			bg = C.amberBg;
			border = C.amber;
			text = C.amber;
			tag = "乱序缓存";
		} else if (st === "discarded") {
			bg = C.roseBg;
			border = C.rose;
			text = C.rose;
			tag = "乱序丢弃";
		}
		return { bg, border, text, tag };
	};

	const channelTopY = 128;
	const channelBottomY = 342;
	const channelSpan = channelBottomY - channelTopY;

	return (
		<div
			style={{
				background: C.card,
				border: `1.5px solid ${C.border}`,
				borderRadius: 14,
				padding: "14px 16px",
				height: "100%",
				boxSizing: "border-box",
				display: "flex",
				flexDirection: "column",
				position: "relative",
				overflow: "hidden",
			}}
		>
			<SectionHeader
				title="双端滑动窗口与信道帧传输"
				subtitle="n = 3 bit  ·  Seq ∈ [0..7]"
				accent={protocolColor}
				rightSlot={
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text={protocolTag} color={protocolColor} bg={protocolBg} />
					</div>
				}
			/>

			{/* MAIN SVG + HTML HYBRID CANVAS */}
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
				{/* Subtle grid background in channel */}
				<svg
					width={totalTrackW}
					height={455}
					viewBox={`0 0 ${totalTrackW} 455`}
					style={{
						position: "absolute",
						inset: 0,
						width: "100%",
						height: "100%",
					}}
				>
					{/* Vertical lane guides for each seq 0..7 */}
					{seqNums.map((s) => {
						const cx = cellCenterX(s);
						return (
							<line
								key={`guide-${s}`}
								x1={cx}
								y1={118}
								x2={cx}
								y2={352}
								stroke={C.border}
								strokeWidth={1}
								strokeDasharray="4 4"
							/>
						);
					})}

					{/* Channel band tint */}
					<rect
						x={18}
						y={128}
						width={totalTrackW - 36}
						height={214}
						rx={10}
						fill="#F8FAFC"
						stroke={C.border}
						strokeWidth={1}
					/>

					{/* Downward / Upward directional hints on left margin */}
					<text
						x={28}
						y={175}
						fill={C.sky}
						fontSize={10.5}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						DATA ↓
					</text>
					<text
						x={28}
						y={308}
						fill={C.emerald}
						fontSize={10.5}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						ACK ↑
					</text>

					{/* SENDER WINDOW SLIDING FRAME (Indigo) */}
					<rect
						x={senderWinX}
						y={28}
						width={senderWinW}
						height={82}
						rx={11}
						fill={`${C.indigo}12`}
						stroke={C.indigo}
						strokeWidth={2.5}
					/>
					<rect
						x={senderWinX + 4}
						y={14}
						width={88}
						height={18}
						rx={5}
						fill={C.indigo}
					/>
					<text
						x={senderWinX + 48}
						y={26.5}
						textAnchor="middle"
						fill="#FFFFFF"
						fontSize={10.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
					>
						发送窗口 W_T
					</text>

					{/* SENDER ARRAY CELLS (0..7) */}
					{seqNums.map((s) => {
						const x = LANE_LEFT_PAD + s * (LANE_CELL_W + LANE_CELL_GAP);
						const st = getSenderStyle(senderStates[s] ?? "idle");
						return (
							<g key={`s-cell-${s}`}>
								<rect
									x={x}
									y={36}
									width={LANE_CELL_W}
									height={66}
									rx={8}
									fill={st.bg}
									stroke={st.border}
									strokeWidth={1.8}
								/>
								<text
									x={x + LANE_CELL_W / 2}
									y={64}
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
									y={88}
									textAnchor="middle"
									fill={st.text}
									fontSize={10}
									fontWeight={700}
									fontFamily={FONT_SANS}
								>
									{st.tag}
								</text>
							</g>
						);
					})}

					{/* RECEIVER WINDOW SLIDING FRAME (Emerald) */}
					<rect
						x={receiverWinX}
						y={356}
						width={receiverWinW}
						height={82}
						rx={11}
						fill={`${C.emerald}14`}
						stroke={C.emerald}
						strokeWidth={2.5}
					/>
					<rect
						x={receiverWinX + 4}
						y={431}
						width={88}
						height={18}
						rx={5}
						fill={C.emerald}
					/>
					<text
						x={receiverWinX + 48}
						y={443.5}
						textAnchor="middle"
						fill="#FFFFFF"
						fontSize={10.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
					>
						接收窗口 W_R
					</text>

					{/* RECEIVER ARRAY CELLS (0..7) */}
					{seqNums.map((s) => {
						const x = LANE_LEFT_PAD + s * (LANE_CELL_W + LANE_CELL_GAP);
						const st = getReceiverStyle(receiverStates[s] ?? "idle");
						return (
							<g key={`r-cell-${s}`}>
								<rect
									x={x}
									y={364}
									width={LANE_CELL_W}
									height={66}
									rx={8}
									fill={st.bg}
									stroke={st.border}
									strokeWidth={1.8}
								/>
								<text
									x={x + LANE_CELL_W / 2}
									y={392}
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
									y={416}
									textAnchor="middle"
									fill={st.text}
									fontSize={10}
									fontWeight={700}
									fontFamily={FONT_SANS}
								>
									{st.tag}
								</text>
							</g>
						);
					})}

					{/* FLYING DATA & ACK PACKETS */}
					{packets.map((pkt) => {
						const p = clamp01(pkt.progress);
						const cx =
							cellCenterX(pkt.seqIndex) + (pkt.kind === "ack" ? 10 : -10);
						const y =
							pkt.kind === "data"
								? channelTopY + 18 + p * (channelSpan - 42)
								: channelBottomY - 24 - p * (channelSpan - 42);

						let fill: string = C.sky;
						let bgFill: string = C.skyBg;
						let stroke: string = C.sky;

						if (pkt.status === "lost") {
							fill = C.rose;
							bgFill = C.roseBg;
							stroke = C.rose;
						} else if (pkt.status === "retransmit") {
							fill = C.amber;
							bgFill = C.amberBg;
							stroke = C.amber;
						} else if (pkt.status === "dup-ack") {
							fill = C.rose;
							bgFill = C.roseBg;
							stroke = C.rose;
						} else if (pkt.status === "cum-ack" || pkt.status === "sr-ack") {
							fill = C.emerald;
							bgFill = C.emeraldBg;
							stroke = C.emerald;
						} else if (pkt.kind === "ack") {
							fill = C.emerald;
							bgFill = C.emeraldBg;
							stroke = C.emerald;
						}

						const op = pkt.opacity ?? 1;
						const w = 68;
						const h = pkt.sublabel ? 34 : 26;

						return (
							<g key={pkt.id} opacity={op}>
								{/* Motion trail */}
								{pkt.status !== "lost" && (
									<line
										x1={cx}
										y1={pkt.kind === "data" ? Math.max(channelTopY + 6, y - 24) : Math.min(channelBottomY - 6, y + 24)}
										x2={cx}
										y2={y}
										stroke={stroke}
										strokeWidth={2}
										strokeDasharray="3 3"
										opacity={0.55}
									/>
								)}
								<rect
									x={cx - w / 2}
									y={y - h / 2}
									width={w}
									height={h}
									rx={7}
									fill={bgFill}
									stroke={stroke}
									strokeWidth={2}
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
										y={y + 11}
										textAnchor="middle"
										fill={fill}
										fontSize={9.5}
										fontWeight={700}
										fontFamily={FONT_SANS}
									>
										{pkt.sublabel}
									</text>
								)}
								{/* Lost X explosion badge */}
								{pkt.status === "lost" && (
									<g transform={`translate(${cx + 28}, ${y - 12})`}>
										<circle cx={0} cy={0} r={11} fill={C.rose} />
										<text
											x={0}
											y={4}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={13}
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

					{/* DISCARD TOAST NEAR RECEIVER */}
					{discardToast && discardToast.opacity > 0.02 && (
						<g opacity={discardToast.opacity}>
							<rect
								x={cellCenterX(discardToast.seqIndex) - 52}
								y={316}
								width={104}
								height={24}
								rx={6}
								fill={C.rose}
							/>
							<text
								x={cellCenterX(discardToast.seqIndex)}
								y={332}
								textAnchor="middle"
								fill="#FFFFFF"
								fontSize={10.5}
								fontWeight={800}
								fontFamily={FONT_SANS}
							>
								{discardToast.text}
							</text>
						</g>
					)}
				</svg>

				{/* CHANNEL STATUS BANNER OVERLAY */}
				{channelBanner && (
					<div
						style={{
							position: "absolute",
							right: 26,
							top: 138,
							background: channelBanner.bg,
							border: `1.5px solid ${channelBanner.color}`,
							color: channelBanner.color,
							padding: "5px 12px",
							borderRadius: 8,
							fontSize: 11.5,
							fontWeight: 800,
							fontFamily: FONT_SANS,
							boxShadow: "0 2px 6px rgba(15,23,42,0.06)",
						}}
					>
						{channelBanner.text}
					</div>
				)}

				{/* DELIVER TOAST OVERLAY */}
				{deliverToast && deliverToast.opacity > 0.02 && (
					<div
						style={{
							position: "absolute",
							left: "50%",
							bottom: 108,
							transform: "translateX(-50%)",
							opacity: deliverToast.opacity,
							background: C.emerald,
							color: "#FFFFFF",
							padding: "5px 14px",
							borderRadius: 8,
							fontSize: 12,
							fontWeight: 800,
							fontFamily: FONT_SANS,
							boxShadow: "0 4px 10px rgba(5,150,105,0.28)",
							whiteSpace: "nowrap",
						}}
					>
						{deliverToast.text}
					</div>
				)}

				{/* TIMER BAR OVERLAY (Sender timeout countdown) */}
				{timerInfo && (
					<div
						style={{
							position: "absolute",
							right: 26,
							bottom: 124,
							width: 196,
							background: timerInfo.expired ? C.roseBg : "#FFFFFF",
							border: `1.5px solid ${timerInfo.expired ? C.rose : C.borderStrong}`,
							borderRadius: 8,
							padding: "6px 10px",
							boxShadow: "0 2px 6px rgba(15,23,42,0.06)",
						}}
					>
						<div
							style={{
								display: "flex",
								justifyContent: "space-between",
								fontSize: 10.5,
								fontWeight: 800,
								color: timerInfo.expired ? C.rose : C.textPrimary,
								marginBottom: 4,
								fontFamily: FONT_MONO,
							}}
						>
							<span>{timerInfo.label}</span>
							<span>
								{timerInfo.expired
									? "TIMEOUT!"
									: `${Math.round(clamp01(timerInfo.progress) * 100)}%`}
							</span>
						</div>
						<div
							style={{
								height: 6,
								borderRadius: 3,
								background: C.cardAlt,
								overflow: "hidden",
							}}
						>
							<div
								style={{
									width: `${clamp01(timerInfo.progress) * 100}%`,
									height: "100%",
									background: timerInfo.expired ? C.rose : timerInfo.color,
									borderRadius: 3,
								}}
							/>
						</div>
					</div>
				)}
			</div>
		</div>
	);
};

// ============================================================================
// RIGHT-SIDE REUSABLE FORMULA & METRIC CARDS
// ============================================================================
const FormulaPanel: React.FC<{
	activeProtocol: "sw" | "gbn" | "sr" | "all";
}> = ({ activeProtocol }) => {
	const items = [
		{
			key: "sw",
			name: "停等协议 (Stop-and-Wait)",
			formula: "W_T = 1,  W_R = 1",
			note: "仅需 n = 1 bit (0/1 交替)，信道利用率最低",
			color: C.indigo,
			bg: C.indigoBg,
		},
		{
			key: "gbn",
			name: "回退 N 帧 (GBN)",
			formula: "W_T ≤ 2ⁿ - 1,  W_R = 1",
			note: "累计确认；若 W_T = 2ⁿ 无法区分新旧窗口",
			color: C.rose,
			bg: C.roseBg,
		},
		{
			key: "sr",
			name: "选择重传 (SR)",
			formula: "W_T + W_R ≤ 2ⁿ,  W_R ≤ W_T ⇒ W_max = 2ⁿ⁻¹",
			note: "逐帧确认 + 乱序缓存；n = 3 时 W_max = 4",
			color: C.emerald,
			bg: C.emeraldBg,
		},
	];

	return (
		<div
			style={{
				background: C.card,
				border: `1.5px solid ${C.border}`,
				borderRadius: 12,
				padding: "11px 13px",
			}}
		>
			<SectionHeader
				title="408 必背窗口公式"
				subtitle="n 位序号"
				accent={C.indigo}
			/>
			<div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
				{items.map((item) => {
					const isHighlighted =
						activeProtocol === "all" || activeProtocol === item.key;
					const borderCol: string = isHighlighted ? item.color : C.border;
					const bgCol: string = isHighlighted ? item.bg : "#FFFFFF";
					return (
						<div
							key={item.key}
							style={{
								background: bgCol,
								border: `1.5px solid ${borderCol}`,
								borderRadius: 9,
								padding: "7px 10px",
								opacity: isHighlighted ? 1 : 0.52,
							}}
						>
							<div
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									gap: 6,
								}}
							>
								<span
									style={{
										fontSize: 11.5,
										fontWeight: 800,
										color: isHighlighted ? item.color : C.textSecondary,
									}}
								>
									{item.name}
								</span>
							</div>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 12,
									fontWeight: 800,
									color: C.textPrimary,
									marginTop: 2,
								}}
							>
								{item.formula}
							</div>
							<div
								style={{
									fontSize: 10.5,
									fontWeight: 600,
									color: C.textSecondary,
									marginTop: 2,
								}}
							>
								{item.note}
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 1: 滑动窗口与序号约束 (0..300)
// ============================================================================
const Chapter01Basics: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	const { fps } = useVideoConfig();
	const isPipeline = localFrame >= 145;

	// Animated sender window size: 1 in Stop-and-Wait, smoothly expands to 4 in Pipeline
	const expandP = spring({
		frame: Math.max(0, localFrame - 145),
		fps,
		config: { damping: 18, stiffness: 120 },
	});

	// Stop-and-Wait (0..144): Seq 0 down (10..55), ACK 0 up (60..105), slide 0->1 (105..125), Seq 1 down (115..144)
	const swSlide = interpolate(localFrame, [105, 125], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const swRecvSlide = interpolate(localFrame, [55, 72], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	// Pipeline (145..300): window [0..3], sends 0,1,2,3; ACK 0 returns at 245 -> slides to [1..4]
	const pipeSenderSlide = interpolate(localFrame, [245, 270], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const pipeRecvSlide = interpolate(localFrame, [205, 225], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	const senderBase = isPipeline ? pipeSenderSlide : swSlide;
	const senderSize = isPipeline ? 1 + 3 * expandP : 1;
	const receiverBase = isPipeline ? pipeRecvSlide : swRecvSlide;
	const receiverSize = 1;

	// Cell states
	const senderStates: SenderCellState[] = [
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
	];
	const receiverStates: ReceiverCellState[] = [
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
	];

	const packets: FlyingPacket[] = [];

	if (!isPipeline) {
		// Stop-and-Wait states
		if (localFrame < 10) {
			senderStates[0] = "ready";
			receiverStates[0] = "expected";
		} else if (localFrame < 55) {
			senderStates[0] = "inflight";
			receiverStates[0] = "expected";
			packets.push({
				id: "sw-d0",
				kind: "data",
				label: "Seq 0",
				seqIndex: 0,
				progress: (localFrame - 10) / 45,
				status: "normal",
			});
		} else if (localFrame < 105) {
			senderStates[0] = "inflight";
			receiverStates[0] = "delivered";
			receiverStates[1] = "expected";
			packets.push({
				id: "sw-a0",
				kind: "ack",
				label: "ACK 0",
				seqIndex: 0,
				progress: (localFrame - 60) / 45,
				status: "normal",
			});
		} else {
			senderStates[0] = "acked";
			senderStates[1] = localFrame >= 115 ? "inflight" : "ready";
			receiverStates[0] = "delivered";
			receiverStates[1] = "expected";
			if (localFrame >= 115) {
				packets.push({
					id: "sw-d1",
					kind: "data",
					label: "Seq 1",
					seqIndex: 1,
					progress: (localFrame - 115) / 45,
					status: "normal",
				});
			}
		}
	} else {
		// Pipeline mode (145..300)
		const pf = localFrame - 145; // 0..155
		senderStates[0] = pf >= 100 ? "acked" : pf >= 15 ? "inflight" : "ready";
		senderStates[1] = pf >= 30 ? "inflight" : "ready";
		senderStates[2] = pf >= 45 ? "inflight" : "ready";
		senderStates[3] = pf >= 60 ? "inflight" : "ready";
		if (pf >= 100) senderStates[4] = "ready";

		receiverStates[0] = pf >= 60 ? "delivered" : "expected";
		receiverStates[1] = pf >= 60 ? "expected" : "idle";

		if (pf >= 15 && pf < 60) {
			packets.push({
				id: "p-d0",
				kind: "data",
				label: "Seq 0",
				seqIndex: 0,
				progress: (pf - 15) / 45,
				status: "normal",
			});
		}
		if (pf >= 30 && pf < 90) {
			packets.push({
				id: "p-d1",
				kind: "data",
				label: "Seq 1",
				seqIndex: 1,
				progress: (pf - 30) / 60,
				status: "normal",
			});
		}
		if (pf >= 45 && pf < 115) {
			packets.push({
				id: "p-d2",
				kind: "data",
				label: "Seq 2",
				seqIndex: 2,
				progress: (pf - 45) / 70,
				status: "normal",
			});
		}
		if (pf >= 60 && pf < 140) {
			packets.push({
				id: "p-d3",
				kind: "data",
				label: "Seq 3",
				seqIndex: 3,
				progress: (pf - 60) / 80,
				status: "normal",
			});
		}
		if (pf >= 62 && pf < 102) {
			packets.push({
				id: "p-a0",
				kind: "ack",
				label: "ACK 0",
				seqIndex: 0,
				progress: (pf - 62) / 40,
				status: "normal",
			});
		}
	}

	const utilPct = isPipeline
		? Math.round(interpolate(localFrame, [145, 195], [20, 80], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }))
		: 20;

	return (
		<div style={{ display: "flex", gap: 16, height: "100%" }}>
			{/* LEFT: DUAL-LANE VISUAL */}
			<div style={{ flex: "1 1 0%", minWidth: 0 }}>
				<DualLaneStage
					protocolTag={
						isPipeline ? "流水线滑动窗口 (W_T = 4)" : "停等协议 (W_T = 1, W_R = 1)"
					}
					protocolColor={isPipeline ? C.sky : C.indigo}
					protocolBg={isPipeline ? C.skyBg : C.indigoBg}
					senderBase={senderBase}
					senderSize={senderSize}
					receiverBase={receiverBase}
					receiverSize={receiverSize}
					senderStates={senderStates}
					receiverStates={receiverStates}
					packets={packets}
					channelBanner={{
						text: isPipeline
							? "流水线并发：连续发送 0, 1, 2, 3，填满传播时延管道"
							: "停等瓶颈：发 1 帧干等 1 RTT，信道大部分时间空闲",
						color: isPipeline ? C.sky : C.indigo,
						bg: isPipeline ? C.skyBg : C.indigoBg,
					}}
				/>
			</div>

			{/* RIGHT: LIVE PROTOCOL STATE & UTILIZATION */}
			<div
				style={{
					width: 400,
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				{/* Channel Utilization Card */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "12px 14px",
					}}
				>
					<SectionHeader
						title="信道利用率对比"
						subtitle="T_d = 1ms, RTT = 4ms"
						accent={isPipeline ? C.sky : C.indigo}
					/>
					<div
						style={{
							background: "#FFFFFF",
							border: `1px solid ${C.border}`,
							borderRadius: 9,
							padding: "8px 11px",
							fontFamily: FONT_MONO,
							fontSize: 12.5,
							fontWeight: 800,
							color: C.textPrimary,
							textAlign: "center",
							marginBottom: 10,
						}}
					>
						U = (W · T_d) / (T_d + RTT)
					</div>

					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							fontSize: 12,
							fontWeight: 800,
							marginBottom: 5,
						}}
					>
						<span style={{ color: C.textSecondary }}>
							当前窗口 W = {isPipeline ? "4" : "1"}
						</span>
						<span
							style={{
								color: isPipeline ? C.emerald : C.rose,
								fontFamily: FONT_MONO,
							}}
						>
							U = {utilPct}%
						</span>
					</div>
					<div
						style={{
							height: 12,
							background: C.cardAlt,
							borderRadius: 6,
							overflow: "hidden",
							border: `1px solid ${C.border}`,
						}}
					>
						<div
							style={{
								width: `${utilPct}%`,
								height: "100%",
								background: isPipeline ? C.emerald : C.rose,
								borderRadius: 6,
							}}
						/>
					</div>
					<div
						style={{
							fontSize: 11,
							color: C.textSecondary,
							marginTop: 7,
							lineHeight: 1.45,
						}}
					>
						{isPipeline
							? "窗口扩至 W=4 后，一个 RTT 内连续发出 4 帧，利用率跃升 4 倍至 80%！"
							: "停等协议每次仅 1 帧在途：U = 1 / (1 + 4) = 20%，高时延链路极度浪费。"}
					</div>
				</div>

				{/* Mandatory 408 Formulas */}
				<FormulaPanel activeProtocol={isPipeline ? "all" : "sw"} />
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 2: GBN 回退 N 帧 (300..720 -> localFrame 0..420)
// ============================================================================
const Chapter02Gbn: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	// Timeline:
	// 10..55: Seq 0 flies down -> arrives 55 -> W_R slides 0->1 (55..72), ACK 0 flies up (60..105)
	// 30..62: Seq 1 flies down -> LOST mid-flight at 62! Visible lost marker 62..195
	// 55..105: Seq 2 flies down -> arrives 105 -> DISCARDED! Dup ACK 0 flies up (110..155)
	// 80..130: Seq 3 flies down -> arrives 130 -> DISCARDED! Dup ACK 0 flies up (135..180)
	// 105..125: ACK 0 arrives at Sender -> W_T slides 0->1 ([1..4])
	// 115..210: Timer(Seq 1) counts up -> TIMEOUT at 210!
	// 235..280: Retransmit Seq 1 -> arrives 280 -> W_R slides 1->2
	// 260..305: Retransmit Seq 2 -> arrives 305 -> W_R slides 2->3
	// 285..330: Retransmit Seq 3 -> arrives 330 -> W_R slides 3->4, Cumulative ACK 3 flies up (335..380)
	// 380..405: ACK 3 arrives at Sender -> W_T slides 1->4 ([4..7])!

	const senderSlide1 = interpolate(localFrame, [105, 125], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const senderSlide2 = interpolate(localFrame, [380, 405], [0, 3], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const senderBase = senderSlide1 + senderSlide2;

	const rSlide0 = interpolate(localFrame, [55, 72], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const rSlide1 = interpolate(localFrame, [280, 294], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const rSlide2 = interpolate(localFrame, [305, 319], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const rSlide3 = interpolate(localFrame, [330, 344], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const receiverBase = rSlide0 + rSlide1 + rSlide2 + rSlide3;

	const senderStates: SenderCellState[] = [
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
	];
	const receiverStates: ReceiverCellState[] = [
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
	];

	// Sender cell states
	senderStates[0] =
		localFrame >= 105 ? "acked" : localFrame >= 10 ? "inflight" : "ready";
	if (localFrame >= 380) {
		senderStates[1] = "acked";
		senderStates[2] = "acked";
		senderStates[3] = "acked";
		senderStates[4] = "ready";
		senderStates[5] = "ready";
		senderStates[6] = "ready";
		senderStates[7] = "ready";
	} else if (localFrame >= 235) {
		senderStates[1] = "retransmit";
		senderStates[2] = localFrame >= 260 ? "retransmit" : "inflight";
		senderStates[3] = localFrame >= 285 ? "retransmit" : "inflight";
		senderStates[4] = "ready";
	} else {
		senderStates[1] =
			localFrame >= 205 ? "lost" : localFrame >= 30 ? "inflight" : "ready";
		senderStates[2] = localFrame >= 55 ? "inflight" : "ready";
		senderStates[3] = localFrame >= 80 ? "inflight" : "ready";
		if (localFrame >= 105) senderStates[4] = "ready";
	}

	// Receiver cell states
	receiverStates[0] = localFrame >= 55 ? "delivered" : "expected";
	if (localFrame >= 330) {
		receiverStates[1] = "delivered";
		receiverStates[2] = "delivered";
		receiverStates[3] = "delivered";
		receiverStates[4] = "expected";
	} else if (localFrame >= 305) {
		receiverStates[1] = "delivered";
		receiverStates[2] = "delivered";
		receiverStates[3] = "expected";
	} else if (localFrame >= 280) {
		receiverStates[1] = "delivered";
		receiverStates[2] = "expected";
	} else if (localFrame >= 55) {
		receiverStates[1] = "expected";
		if (localFrame >= 105 && localFrame < 145) receiverStates[2] = "discarded";
		if (localFrame >= 130 && localFrame < 170) receiverStates[3] = "discarded";
	}

	// Flying packets
	const packets: FlyingPacket[] = [];
	if (localFrame >= 10 && localFrame < 55) {
		packets.push({
			id: "gbn-d0",
			kind: "data",
			label: "Seq 0",
			seqIndex: 0,
			progress: (localFrame - 10) / 45,
			status: "normal",
		});
	}
	if (localFrame >= 60 && localFrame < 105) {
		packets.push({
			id: "gbn-a0",
			kind: "ack",
			label: "ACK 0",
			seqIndex: 0,
			progress: (localFrame - 60) / 45,
			status: "normal",
		});
	}
	// Seq 1 lost mid-flight
	if (localFrame >= 30 && localFrame < 205) {
		const isLostYet = localFrame >= 62;
		const p1 = isLostYet ? 0.52 : ((localFrame - 30) / 32) * 0.52;
		const lostOp = isLostYet
			? interpolate(localFrame, [175, 205], [1, 0], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: 1;
		packets.push({
			id: "gbn-d1-lost",
			kind: "data",
			label: "Seq 1",
			sublabel: isLostYet ? "丢失!" : undefined,
			seqIndex: 1,
			progress: p1,
			status: isLostYet ? "lost" : "normal",
			opacity: lostOp,
		});
	}
	// Out-of-order Seq 2 & 3
	if (localFrame >= 55 && localFrame < 105) {
		packets.push({
			id: "gbn-d2",
			kind: "data",
			label: "Seq 2",
			seqIndex: 2,
			progress: (localFrame - 55) / 50,
			status: "normal",
		});
	}
	if (localFrame >= 110 && localFrame < 155) {
		packets.push({
			id: "gbn-da0-2",
			kind: "ack",
			label: "ACK 0",
			sublabel: "重复确认",
			seqIndex: 2,
			progress: (localFrame - 110) / 45,
			status: "dup-ack",
		});
	}
	if (localFrame >= 80 && localFrame < 130) {
		packets.push({
			id: "gbn-d3",
			kind: "data",
			label: "Seq 3",
			seqIndex: 3,
			progress: (localFrame - 80) / 50,
			status: "normal",
		});
	}
	if (localFrame >= 135 && localFrame < 180) {
		packets.push({
			id: "gbn-da0-3",
			kind: "ack",
			label: "ACK 0",
			sublabel: "重复确认",
			seqIndex: 3,
			progress: (localFrame - 135) / 45,
			status: "dup-ack",
		});
	}
	// Retransmit 1, 2, 3
	if (localFrame >= 235 && localFrame < 280) {
		packets.push({
			id: "gbn-r1",
			kind: "data",
			label: "Seq 1",
			sublabel: "重传",
			seqIndex: 1,
			progress: (localFrame - 235) / 45,
			status: "retransmit",
		});
	}
	if (localFrame >= 260 && localFrame < 305) {
		packets.push({
			id: "gbn-r2",
			kind: "data",
			label: "Seq 2",
			sublabel: "整窗重传",
			seqIndex: 2,
			progress: (localFrame - 260) / 45,
			status: "retransmit",
		});
	}
	if (localFrame >= 285 && localFrame < 330) {
		packets.push({
			id: "gbn-r3",
			kind: "data",
			label: "Seq 3",
			sublabel: "整窗重传",
			seqIndex: 3,
			progress: (localFrame - 285) / 45,
			status: "retransmit",
		});
	}
	// Cumulative ACK 3
	if (localFrame >= 335 && localFrame < 380) {
		packets.push({
			id: "gbn-cum3",
			kind: "ack",
			label: "ACK 3",
			sublabel: "累计确认",
			seqIndex: 3,
			progress: (localFrame - 335) / 45,
			status: "cum-ack",
		});
	}

	// Discard toast
	let discardToast: { seqIndex: number; text: string; opacity: number } | null =
		null;
	if (localFrame >= 105 && localFrame < 132) {
		discardToast = {
			seqIndex: 2,
			text: "期望 1 ≠ 2 → 丢弃!",
			opacity: fadeProgress(localFrame, 105, 8),
		};
	} else if (localFrame >= 132 && localFrame < 165) {
		discardToast = {
			seqIndex: 3,
			text: "期望 1 ≠ 3 → 丢弃!",
			opacity: fadeProgress(localFrame, 132, 8),
		};
	}

	// Channel banner
	let bannerText = "发送端连发窗口内 4 帧 (0, 1, 2, 3)";
	let bannerColor: string = C.sky;
	let bannerBg: string = C.skyBg;
	if (localFrame >= 380) {
		bannerText = "收到累计 ACK 3：帧 1,2,3 一次确认，窗口滑至 [4..7]";
		bannerColor = C.emerald;
		bannerBg = C.emeraldBg;
	} else if (localFrame >= 235) {
		bannerText = "回退 N 帧：即使 2,3 曾到达过，也必须整窗重传 1, 2, 3";
		bannerColor = C.amber;
		bannerBg = C.amberBg;
	} else if (localFrame >= 205) {
		bannerText = "帧 1 定时器超时！触发 Go-Back-N 整窗重传";
		bannerColor = C.rose;
		bannerBg = C.roseBg;
	} else if (localFrame >= 105) {
		bannerText = "接收端 W_R=1 无法缓存：丢弃乱序 2,3 并重发 ACK 0";
		bannerColor = C.rose;
		bannerBg = C.roseBg;
	} else if (localFrame >= 62) {
		bannerText = "帧 1 在信道中途丢失 (×)，后续帧 2,3 继续到达";
		bannerColor = C.rose;
		bannerBg = C.roseBg;
	}

	const timerInfo =
		localFrame >= 105 && localFrame < 240
			? {
					label: "Timer(Seq 1)",
					progress: interpolate(localFrame, [105, 205], [0.15, 1], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					}),
					expired: localFrame >= 205,
					color: C.amber,
				}
			: null;

	const events = [
		{
			t: 10,
			tag: "发送",
			text: "连发帧 0, 1, 2, 3；帧 0 到达并返回 ACK 0",
			color: C.sky,
		},
		{
			t: 62,
			tag: "丢失",
			text: "帧 1 信道丢失 (×)；帧 2, 3 乱序到达",
			color: C.rose,
		},
		{
			t: 105,
			tag: "丢弃",
			text: "W_R=1 仅期望 1 → 丢弃 2, 3 并重发重复 ACK 0",
			color: C.rose,
		},
		{
			t: 205,
			tag: "重传",
			text: "帧 1 超时 → 回退整窗重传 1, 2, 3（浪费带宽）",
			color: C.amber,
		},
		{
			t: 335,
			tag: "累计",
			text: "按序收齐 1,2,3 → 累计 ACK 3 使发送窗滑至 4..7",
			color: C.emerald,
		},
	];

	const activeIdx = events.reduce(
		(acc, ev, idx) => (localFrame >= ev.t ? idx : acc),
		0,
	);

	return (
		<div style={{ display: "flex", gap: 16, height: "100%" }}>
			{/* LEFT: GBN DUAL-LANE */}
			<div style={{ flex: "1 1 0%", minWidth: 0 }}>
				<DualLaneStage
					protocolTag="GBN (W_T = 4, W_R = 1)"
					protocolColor={C.rose}
					protocolBg={C.roseBg}
					senderBase={senderBase}
					senderSize={4}
					receiverBase={receiverBase}
					receiverSize={1}
					senderStates={senderStates}
					receiverStates={receiverStates}
					packets={packets}
					channelBanner={{
						text: bannerText,
						color: bannerColor,
						bg: bannerBg,
					}}
					timerInfo={timerInfo}
					discardToast={discardToast}
				/>
			</div>

			{/* RIGHT: LIVE GBN STATE & FORMULAS */}
			<div
				style={{
					width: 400,
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 11,
				}}
			>
				{/* Live Execution Trace */}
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
						title="GBN 实时状态追踪"
						subtitle={`Base=${Math.round(senderBase)} · Exp=${Math.round(receiverBase)}`}
						accent={C.rose}
					/>
					<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
						{events.map((ev, idx) => {
							const reached = localFrame >= ev.t;
							const isCurrent = idx === activeIdx;
							const borderCol: string = isCurrent ? ev.color : C.border;
							const bgCol: string = isCurrent ? "#FFFFFF" : C.cardAlt;
							return (
								<div
									key={ev.tag}
									style={{
										display: "flex",
										alignItems: "center",
										gap: 8,
										padding: "6px 9px",
										borderRadius: 8,
										background: bgCol,
										border: `1.5px solid ${borderCol}`,
										opacity: reached ? 1 : 0.35,
									}}
								>
									<span
										style={{
											fontSize: 10,
											fontWeight: 800,
											color: "#FFFFFF",
											background: reached ? ev.color : C.textMuted,
											padding: "2px 6px",
											borderRadius: 5,
											flexShrink: 0,
										}}
									>
										{ev.tag}
									</span>
									<span
										style={{
											fontSize: 11.5,
											fontWeight: isCurrent ? 700 : 600,
											color: isCurrent ? C.textPrimary : C.textSecondary,
											lineHeight: 1.35,
										}}
									>
										{ev.text}
									</span>
								</div>
							);
						})}
					</div>
				</div>

				{/* Highlighted GBN Formula */}
				<FormulaPanel activeProtocol="gbn" />
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 3: SR 选择重传 (720..1140 -> localFrame 0..420)
// ============================================================================
const Chapter03Sr: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	// Timeline:
	// 10..55: Seq 0 flies down -> arrives 55 -> W_R slides 0->1 ([1..4]), ACK 0 flies up (60..105)
	// 30..62: Seq 1 flies down -> LOST mid-flight at 62!
	// 55..105: Seq 2 flies down -> arrives 105 -> BUFFERED (amber 缓存), individual ACK 2 up (110..155)
	// 80..130: Seq 3 flies down -> arrives 130 -> BUFFERED (amber 缓存), individual ACK 3 up (135..180)
	// 105..125: ACK 0 arrives at Sender -> W_T slides 0->1 ([1..4])
	// 155: ACK 2 arrives -> Sender marks 2 acked (individually!)
	// 180: ACK 3 arrives -> Sender marks 3 acked (individually!)
	// 205: Per-frame Timer(Seq 1) expires!
	// 235..290: Sender retransmits ONLY Seq 1!
	// 290: Seq 1 arrives -> Receiver merges 1,2,3 and delivers together! W_R slides 1->4 ([4..7])!
	// 305..355: ACK 1 flies up -> arrives 355 -> Sender slides W_T 1->4 ([4..7])!

	const sSlide1 = interpolate(localFrame, [105, 125], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const sSlide2 = interpolate(localFrame, [355, 385], [0, 3], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const senderBase = sSlide1 + sSlide2;

	const rSlide1 = interpolate(localFrame, [55, 72], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const rSlide2 = interpolate(localFrame, [300, 330], [0, 3], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const receiverBase = rSlide1 + rSlide2;

	const senderStates: SenderCellState[] = [
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
	];
	const receiverStates: ReceiverCellState[] = [
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
		"idle",
	];

	// Sender cell states
	senderStates[0] =
		localFrame >= 105 ? "acked" : localFrame >= 10 ? "inflight" : "ready";
	if (localFrame >= 355) {
		senderStates[1] = "acked";
		senderStates[2] = "acked";
		senderStates[3] = "acked";
		senderStates[4] = "ready";
		senderStates[5] = "ready";
		senderStates[6] = "ready";
		senderStates[7] = "ready";
	} else {
		senderStates[1] =
			localFrame >= 235
				? "retransmit"
				: localFrame >= 205
					? "lost"
					: localFrame >= 30
						? "inflight"
						: "ready";
		senderStates[2] =
			localFrame >= 155 ? "acked" : localFrame >= 55 ? "inflight" : "ready";
		senderStates[3] =
			localFrame >= 180 ? "acked" : localFrame >= 80 ? "inflight" : "ready";
		if (localFrame >= 105) senderStates[4] = "ready";
	}

	// Receiver cell states
	receiverStates[0] = localFrame >= 55 ? "delivered" : "expected";
	if (localFrame >= 290) {
		receiverStates[1] = "delivered";
		receiverStates[2] = "delivered";
		receiverStates[3] = "delivered";
		receiverStates[4] = "expected";
		receiverStates[5] = "expected";
		receiverStates[6] = "expected";
		receiverStates[7] = "expected";
	} else {
		receiverStates[1] = "expected";
		receiverStates[2] = localFrame >= 105 ? "buffered" : "expected";
		receiverStates[3] = localFrame >= 130 ? "buffered" : "expected";
		if (localFrame >= 55) receiverStates[4] = "expected";
	}

	const packets: FlyingPacket[] = [];
	if (localFrame >= 10 && localFrame < 55) {
		packets.push({
			id: "sr-d0",
			kind: "data",
			label: "Seq 0",
			seqIndex: 0,
			progress: (localFrame - 10) / 45,
			status: "normal",
		});
	}
	if (localFrame >= 60 && localFrame < 105) {
		packets.push({
			id: "sr-a0",
			kind: "ack",
			label: "ACK 0",
			seqIndex: 0,
			progress: (localFrame - 60) / 45,
			status: "sr-ack",
		});
	}
	// Seq 1 lost mid-flight
	if (localFrame >= 30 && localFrame < 205) {
		const isLostYet = localFrame >= 62;
		const p1 = isLostYet ? 0.52 : ((localFrame - 30) / 32) * 0.52;
		const lostOp = isLostYet
			? interpolate(localFrame, [175, 205], [1, 0], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: 1;
		packets.push({
			id: "sr-d1-lost",
			kind: "data",
			label: "Seq 1",
			sublabel: isLostYet ? "丢失!" : undefined,
			seqIndex: 1,
			progress: p1,
			status: isLostYet ? "lost" : "normal",
			opacity: lostOp,
		});
	}
	// Seq 2 & 3 buffered + individual ACK 2, ACK 3
	if (localFrame >= 55 && localFrame < 105) {
		packets.push({
			id: "sr-d2",
			kind: "data",
			label: "Seq 2",
			seqIndex: 2,
			progress: (localFrame - 55) / 50,
			status: "normal",
		});
	}
	if (localFrame >= 110 && localFrame < 155) {
		packets.push({
			id: "sr-a2",
			kind: "ack",
			label: "ACK 2",
			sublabel: "单独确认",
			seqIndex: 2,
			progress: (localFrame - 110) / 45,
			status: "sr-ack",
		});
	}
	if (localFrame >= 80 && localFrame < 130) {
		packets.push({
			id: "sr-d3",
			kind: "data",
			label: "Seq 3",
			seqIndex: 3,
			progress: (localFrame - 80) / 50,
			status: "normal",
		});
	}
	if (localFrame >= 135 && localFrame < 180) {
		packets.push({
			id: "sr-a3",
			kind: "ack",
			label: "ACK 3",
			sublabel: "单独确认",
			seqIndex: 3,
			progress: (localFrame - 135) / 45,
			status: "sr-ack",
		});
	}
	// Selective retransmit ONLY Seq 1!
	if (localFrame >= 235 && localFrame < 290) {
		packets.push({
			id: "sr-r1",
			kind: "data",
			label: "Seq 1",
			sublabel: "仅单独重传",
			seqIndex: 1,
			progress: (localFrame - 235) / 55,
			status: "retransmit",
		});
	}
	// Individual ACK 1
	if (localFrame >= 305 && localFrame < 355) {
		packets.push({
			id: "sr-a1",
			kind: "ack",
			label: "ACK 1",
			sublabel: "补齐确认",
			seqIndex: 1,
			progress: (localFrame - 305) / 50,
			status: "sr-ack",
		});
	}

	const deliverToast =
		localFrame >= 290 && localFrame < 360
			? {
					text: "✓ 帧 1 到达！与缓存 2, 3 合并交付上层，接收窗直滑至 [4..7]",
					opacity:
						fadeProgress(localFrame, 290, 10) *
						interpolate(localFrame, [340, 360], [1, 0], {
							extrapolateLeft: "clamp",
							extrapolateRight: "clamp",
						}),
				}
			: null;

	let bannerText = "发送端连发 0, 1, 2, 3；接收窗口 W_R = 4 支持乱序缓存";
	let bannerColor: string = C.sky;
	let bannerBg: string = C.skyBg;
	if (localFrame >= 355) {
		bannerText = "收到 ACK 1：1,2,3 均已确认，发送窗口直接滑至 [4..7]";
		bannerColor = C.emerald;
		bannerBg = C.emeraldBg;
	} else if (localFrame >= 290) {
		bannerText = "帧 1 补齐！接收端将 1,2,3 打包交付并发送 ACK 1";
		bannerColor = C.emerald;
		bannerBg = C.emeraldBg;
	} else if (localFrame >= 235) {
		bannerText = "选择重传：仅重发丢失的帧 1（2,3 已确认无需重传！）";
		bannerColor = C.amber;
		bannerBg = C.amberBg;
	} else if (localFrame >= 105) {
		bannerText = "帧 2,3 落入接收窗：标记为「乱序缓存」并单独回复 ACK 2/3";
		bannerColor = C.amber;
		bannerBg = C.amberBg;
	} else if (localFrame >= 62) {
		bannerText = "帧 1 丢失 (×)，但接收端 W_R=4 可继续收下 2, 3";
		bannerColor = C.rose;
		bannerBg = C.roseBg;
	}

	const timerInfo =
		localFrame >= 105 && localFrame < 240
			? {
					label: "Timer[1] (独立计时)",
					progress: interpolate(localFrame, [105, 205], [0.15, 1], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					}),
					expired: localFrame >= 205,
					color: C.emerald,
				}
			: null;

	const events = [
		{
			t: 10,
			tag: "发送",
			text: "连发 0, 1, 2, 3；帧 0 交付，帧 1 信道丢失",
			color: C.sky,
		},
		{
			t: 105,
			tag: "缓存",
			text: "帧 2, 3 落入 W_R=4 → 存入缓存并逐帧回 ACK 2, 3",
			color: C.amber,
		},
		{
			t: 155,
			tag: "停表",
			text: "发送端收到 ACK 2/3 → 标记已确认、停止 T2/T3",
			color: C.emerald,
		},
		{
			t: 205,
			tag: "单传",
			text: "仅 T1 超时 → 发送端只单独重传帧 1（零冗余）",
			color: C.amber,
		},
		{
			t: 290,
			tag: "合并",
			text: "帧 1 到达 → 1,2,3 合并交付，双端窗口滑至 4..7",
			color: C.emerald,
		},
	];

	const activeIdx = events.reduce(
		(acc, ev, idx) => (localFrame >= ev.t ? idx : acc),
		0,
	);

	return (
		<div style={{ display: "flex", gap: 16, height: "100%" }}>
			{/* LEFT: SR DUAL-LANE */}
			<div style={{ flex: "1 1 0%", minWidth: 0 }}>
				<DualLaneStage
					protocolTag="SR (W_T = 4, W_R = 4)"
					protocolColor={C.emerald}
					protocolBg={C.emeraldBg}
					senderBase={senderBase}
					senderSize={4}
					receiverBase={receiverBase}
					receiverSize={4}
					senderStates={senderStates}
					receiverStates={receiverStates}
					packets={packets}
					channelBanner={{
						text: bannerText,
						color: bannerColor,
						bg: bannerBg,
					}}
					timerInfo={timerInfo}
					deliverToast={deliverToast}
				/>
			</div>

			{/* RIGHT: LIVE SR STATE & FORMULAS */}
			<div
				style={{
					width: 400,
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 11,
				}}
			>
				{/* Live SR Trace */}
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
						title="SR 实时状态追踪"
						subtitle={`W_T=4 · W_R=4 · Base=${Math.round(senderBase)}`}
						accent={C.emerald}
					/>
					<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
						{events.map((ev, idx) => {
							const reached = localFrame >= ev.t;
							const isCurrent = idx === activeIdx;
							const borderCol: string = isCurrent ? ev.color : C.border;
							const bgCol: string = isCurrent ? "#FFFFFF" : C.cardAlt;
							return (
								<div
									key={ev.tag}
									style={{
										display: "flex",
										alignItems: "center",
										gap: 8,
										padding: "6px 9px",
										borderRadius: 8,
										background: bgCol,
										border: `1.5px solid ${borderCol}`,
										opacity: reached ? 1 : 0.35,
									}}
								>
									<span
										style={{
											fontSize: 10,
											fontWeight: 800,
											color: "#FFFFFF",
											background: reached ? ev.color : C.textMuted,
											padding: "2px 6px",
											borderRadius: 5,
											flexShrink: 0,
										}}
									>
										{ev.tag}
									</span>
									<span
										style={{
											fontSize: 11.5,
											fontWeight: isCurrent ? 700 : 600,
											color: isCurrent ? C.textPrimary : C.textSecondary,
											lineHeight: 1.35,
										}}
									>
										{ev.text}
									</span>
								</div>
							);
						})}
					</div>
				</div>

				{/* Highlighted SR Formula */}
				<FormulaPanel activeProtocol="sr" />
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 4: 三协议窗口公式与 408 考点对比 (1140..1440 -> localFrame 0..300)
// ============================================================================
const Chapter04Summary: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	const rows = [
		{
			dim: "发送窗口 W_T",
			sw: "W_T = 1",
			gbn: "1 ≤ W_T ≤ 2ⁿ - 1",
			sr: "W_T ≤ 2ⁿ⁻¹ (与 W_R 等大)",
		},
		{
			dim: "接收窗口 W_R",
			sw: "W_R = 1",
			gbn: "W_R = 1 (恒为 1)",
			sr: "W_R ≤ W_T 且 W_T+W_R ≤ 2ⁿ",
		},
		{
			dim: "n=3 最大窗口",
			sw: "W_T = 1, W_R = 1",
			gbn: "W_T = 7, W_R = 1",
			sr: "W_T = 4, W_R = 4",
		},
		{
			dim: "确认机制",
			sw: "逐帧确认",
			gbn: "累计确认 (ACK k)",
			sr: "逐帧独立确认 (无累计)",
		},
		{
			dim: "乱序帧处理",
			sw: "无乱序",
			gbn: "直接丢弃 + 重发旧 ACK",
			sr: "缓存乱序帧 + 单独 ACK",
		},
		{
			dim: "超时重传",
			sw: "重传当前帧",
			gbn: "整窗回退重传 base..next-1",
			sr: "仅单独重传超时那一帧",
		},
		{
			dim: "定时器数量",
			sw: "1 个",
			gbn: "1 个 (最早未确认帧)",
			sr: "W_T 个 (每帧独立计时)",
		},
	];

	const traps = [
		{
			num: "考点 1",
			title: "统一约束公式 W_T + W_R ≤ 2ⁿ",
			desc: "GBN 因 W_R=1 代入即得 W_T ≤ 2ⁿ-1；SR 因 W_R ≤ W_T 代入即得 W_max = 2ⁿ⁻¹。",
			color: C.indigo,
			bg: C.indigoBg,
		},
		{
			num: "考点 2",
			title: "为什么 SR 要求 W_R ≤ W_T？",
			desc: "发送端最多同时发 W_T 帧，接收窗口大于 W_T 多出的槽位永远收不到新帧，纯属浪费。",
			color: C.emerald,
			bg: C.emeraldBg,
		},
		{
			num: "考点 3",
			title: "信道利用率上限与确认帧时延",
			desc: "U = (W·T_d)/(T_d+RTT) ≤ 1；若题目给出 ACK 发送时延 T_ack，分母须加 T_ack。",
			color: C.amber,
			bg: C.amberBg,
		},
	];

	return (
		<div style={{ display: "flex", gap: 16, height: "100%" }}>
			{/* LEFT: 3-PROTOCOL COMPARISON MATRIX */}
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
					title="停等 vs GBN vs SR 核心特性对比"
					subtitle="408 计算机网络必考汇总"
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
					{/* Table Header */}
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "118px 1fr 1.25fr 1.35fr",
							background: C.cardAlt,
							borderBottom: `1.5px solid ${C.border}`,
							padding: "10px 12px",
							fontSize: 12,
							fontWeight: 800,
							color: C.textPrimary,
						}}
					>
						<div>对比维度</div>
						<div style={{ color: C.indigo }}>停等 (Stop-and-Wait)</div>
						<div style={{ color: C.rose }}>回退 N 帧 (GBN)</div>
						<div style={{ color: C.emerald }}>选择重传 (SR)</div>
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
							const op = fadeProgress(localFrame, 10 + idx * 14, 16);
							const rowBg: string = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
							return (
								<div
									key={r.dim}
									style={{
										display: "grid",
										gridTemplateColumns: "118px 1fr 1.25fr 1.35fr",
										alignItems: "center",
										padding: "10px 12px",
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
											color: C.rose,
										}}
									>
										{r.gbn}
									</div>
									<div
										style={{
											fontFamily: idx <= 2 ? FONT_MONO : FONT_SANS,
											fontWeight: 700,
											color: C.emerald,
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

			{/* RIGHT: CHANNEL UTILIZATION + 408 TRAPS */}
			<div
				style={{
					width: 410,
					flexShrink: 0,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				{/* Channel Utilization Formula Box */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "12px 14px",
						opacity: fadeProgress(localFrame, 25, 18),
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
							borderRadius: 9,
							padding: "9px 12px",
							textAlign: "center",
							fontFamily: FONT_MONO,
							fontSize: 13.5,
							fontWeight: 800,
							color: C.sky,
						}}
					>
						U = min(1,  (W · T_d) / (T_d + RTT))
					</div>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							marginTop: 8,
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

				{/* 408 Pitfalls */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "12px 14px",
						flex: 1,
						display: "flex",
						flexDirection: "column",
						gap: 8,
					}}
				>
					<SectionHeader title="408 历年高频避坑" accent={C.amber} />
					{traps.map((tr, idx) => {
						const op = fadeProgress(localFrame, 70 + idx * 24, 18);
						return (
							<div
								key={tr.num}
								style={{
									background: "#FFFFFF",
									border: `1.5px solid ${tr.color}55`,
									borderLeft: `4px solid ${tr.color}`,
									borderRadius: 9,
									padding: "8px 10px",
									opacity: op,
									transform: `translateX(${(1 - op) * 10}px)`,
								}}
							>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										gap: 7,
										marginBottom: 3,
									}}
								>
									<Badge text={tr.num} color={tr.color} bg={tr.bg} fontSize={10} />
									<span
										style={{
											fontSize: 12,
											fontWeight: 800,
											color: C.textPrimary,
										}}
									>
										{tr.title}
									</span>
								</div>
								<div
									style={{
										fontSize: 11.2,
										fontWeight: 600,
										color: C.textSecondary,
										lineHeight: 1.4,
									}}
								>
									{tr.desc}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION
// ============================================================================
export const CnSlidingWindowLesson: React.FC<CnSlidingWindowLessonProps> = ({
	lessonTitle = "408 计算机网络 · 滑动窗口协议（停等 / GBN / SR）",
}) => {
	const frame = useCurrentFrame();

	// Determine active chapter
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
					<Badge text="408 计网" color={C.indigo} bg={C.indigoBg} fontSize={12} />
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
				{chapterIdx === 0 && <Chapter01Basics localFrame={localFrame} />}
				{chapterIdx === 1 && <Chapter02Gbn localFrame={localFrame} />}
				{chapterIdx === 2 && <Chapter03Sr localFrame={localFrame} />}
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
					Aqua Blog · 408 GBN vs SR Sliding Window
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CnSlidingWindowLesson;
