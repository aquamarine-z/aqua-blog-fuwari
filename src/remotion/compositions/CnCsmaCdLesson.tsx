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

export interface CnCsmaCdLessonProps extends Record<string, unknown> {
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
		id: "carrier-sense",
		num: "01",
		label: "01 载波监听与总线传播时延 τ",
		frame: 0,
		duration: 360,
		description:
			"共享总线以太网遵循“先听后发、边发边听”：电磁波沿总线单程传播需时延 τ，造成各站点感知到的信道状态存在时间差",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "τ = L / v  ·  电磁波传播存在延迟 ⇒ 先听后发仍可能碰撞",
		mnemonic:
			"CSMA/CD = 载波监听 (先听后发) + 多点接入 (共享总线) + 碰撞检测 (边发边听)，仅用于半双工有线以太网",
	},
	{
		id: "collision-2tau",
		num: "02",
		label: "02 极限碰撞过程（2τ 争用期）",
		frame: 360,
		duration: 360,
		description:
			"A 在 t=0 发送，B 在 t=τ-δ 误判空闲发送并立即碰撞；碰撞波传回 A 耗时至 t=2τ-δ ≈ 2τ，A 停发并广播 48b Jam 信号",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "极限检测时间 = 2τ（争用期 / 碰撞窗口）  ·  10Mbps 下 2τ = 51.2 μs",
		mnemonic:
			"经过 2τ 争用期未检测到碰撞，才能确保本次发送绝对不会再发生碰撞！检测到碰撞立即停发 + 发 48b Jam 信号",
	},
	{
		id: "min-frame-size",
		num: "03",
		label: "03 最小帧长推导（64B = 512b）",
		frame: 720,
		duration: 360,
		description:
			"为保证在发送完毕前必能检测到极限碰撞，必须满足发送时延 ≥ 2τ：10Mbps 以太网最小帧长 L_min = 51.2μs × 10Mbps = 64B",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "L_min / B ≥ 2τ  ⇒  L_min = 2τ × B = 51.2μs × 10Mbps = 512b = 64B",
		mnemonic:
			"凡长度小于 64 字节的帧均为碰撞异常中止产生的无效残帧，接收端直接丢弃；速率升 10 倍则最大电缆长度缩为 1/10",
	},
	{
		id: "binary-backoff",
		num: "04",
		label: "04 截断二进制指数退避与 408 考点",
		frame: 1080,
		duration: 360,
		description:
			"碰撞后按 k = min(重传次数, 10) 从 {0..2^k - 1} 随机取 r，退避 r × 2τ 后重传；连续重传 16 次失败则丢弃并报错",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "k = min(c, 10)  ·  r ∈ {0, …, 2ᵏ-1}  ·  T_wait = r × 2τ  ·  c=16 放弃",
		mnemonic:
			"退避窗口最大截断在 k=10 (0~1023)，第 16 次碰撞放弃重传；有线 LAN 用 CSMA/CD，无线 Wi-Fi 用 CSMA/CA",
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
// SHARED ANIMATED ETHERNET BUS SVG COMPONENT
// ============================================================================
interface BusVisualProps {
	/** Normalized wave front from A (0..1 along bus) */
	aWaveEnd: number;
	/** Normalized wave start from A (0..1, usually 0 unless frame finished) */
	aWaveStart?: number;
	/** Normalized wave front from B (1..0 along bus; 1 means not started) */
	bWaveLeft: number;
	/** Normalized jammed collision wave expanding leftward from collision point */
	jamWaveLeft?: number;
	jamOrigin?: number;
	showCollisionBolt?: boolean;
	collisionXNorm?: number;
	statusA: string;
	statusAColor: string;
	statusB: string;
	statusBColor: string;
	timeLabel: string;
	timeProgress: number; // 0..1 corresponding to 0..2tau
	jamSignalActive?: boolean;
}

const SharedEthernetBusSvg: React.FC<BusVisualProps> = ({
	aWaveEnd,
	aWaveStart = 0,
	bWaveLeft,
	jamWaveLeft = 1,
	jamOrigin = 0.94,
	showCollisionBolt = false,
	collisionXNorm = 0.94,
	statusA,
	statusAColor,
	statusB,
	statusBColor,
	timeLabel,
	timeProgress,
	jamSignalActive = false,
}) => {
	const busX1 = 108;
	const busX2 = 612;
	const busLen = busX2 - busX1;
	const busY = 106;

	const aX1 = busX1 + clamp01(aWaveStart) * busLen;
	const aX2 = busX1 + clamp01(aWaveEnd) * busLen;
	const bX1 = busX1 + clamp01(bWaveLeft) * busLen;
	const jX1 = busX1 + clamp01(jamWaveLeft) * busLen;
	const jX2 = busX1 + clamp01(jamOrigin) * busLen;
	const boltX = busX1 + clamp01(collisionXNorm) * busLen;

	return (
		<svg
			width="720"
			height="210"
			viewBox="0 0 720 210"
			style={{ display: "block", width: "100%", height: "auto" }}
		>
			<defs>
				<linearGradient id="waveA" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0%" stopColor={C.indigo} stopOpacity="0.22" />
					<stop offset="100%" stopColor={C.indigo} stopOpacity="0.62" />
				</linearGradient>
				<linearGradient id="waveB" x1="1" y1="0" x2="0" y2="0">
					<stop offset="0%" stopColor={C.sky} stopOpacity="0.22" />
					<stop offset="100%" stopColor={C.sky} stopOpacity="0.65" />
				</linearGradient>
				<linearGradient id="waveJam" x1="1" y1="0" x2="0" y2="0">
					<stop offset="0%" stopColor={C.rose} stopOpacity="0.3" />
					<stop offset="100%" stopColor={C.rose} stopOpacity="0.78" />
				</linearGradient>
			</defs>

			{/* Top Distance & Tau Dimension Bar */}
			<line
				x1={busX1}
				y1={24}
				x2={busX2}
				y2={24}
				stroke={C.borderStrong}
				strokeWidth={1.5}
				strokeDasharray="4 4"
			/>
			<line x1={busX1} y1={18} x2={busX1} y2={30} stroke={C.textMuted} strokeWidth={1.5} />
			<line x1={busX2} y1={18} x2={busX2} y2={30} stroke={C.textMuted} strokeWidth={1.5} />
			<rect
				x={276}
				y={11}
				width={168}
				height={24}
				rx={6}
				fill={C.cardAlt}
				stroke={C.border}
			/>
			<text
				x={360}
				y={27}
				textAnchor="middle"
				fontSize={11.5}
				fontWeight={700}
				fontFamily={FONT_MONO}
				fill={C.textSecondary}
			>
				总线长度 L · 单程时延 τ
			</text>

			{/* Base Shared Bus Coaxial Cable */}
			<rect
				x={busX1 - 6}
				y={busY - 5}
				width={busLen + 12}
				height={10}
				rx={5}
				fill={C.cardAlt}
				stroke={C.borderStrong}
				strokeWidth={1.5}
			/>

			{/* Wave A (Indigo rightward) */}
			{aX2 > aX1 + 1 ? (
				<g>
					<rect
						x={aX1}
						y={busY - 18}
						width={aX2 - aX1}
						height={36}
						rx={6}
						fill="url(#waveA)"
						stroke={C.indigo}
						strokeWidth={1.8}
					/>
					<text
						x={(aX1 + aX2) / 2}
						y={busY + 4}
						textAnchor="middle"
						fontSize={11}
						fontWeight={800}
						fontFamily={FONT_MONO}
						fill={C.indigoDark}
					>
						{aX2 - aX1 > 90 ? "A 帧信号 →" : "A→"}
					</text>
				</g>
			) : null}

			{/* Wave B (Sky leftward) */}
			{busX2 > bX1 + 1 ? (
				<g>
					<rect
						x={bX1}
						y={busY - 18}
						width={busX2 - bX1}
						height={36}
						rx={6}
						fill="url(#waveB)"
						stroke={C.sky}
						strokeWidth={1.8}
					/>
					<text
						x={(bX1 + busX2) / 2}
						y={busY + 4}
						textAnchor="middle"
						fontSize={10.5}
						fontWeight={800}
						fontFamily={FONT_MONO}
						fill={C.sky}
					>
						{busX2 - bX1 > 48 ? "←B" : "B"}
					</text>
				</g>
			) : null}

			{/* Collision Jammed Wave (Rose propagating back to A) */}
			{jX2 > jX1 + 1 ? (
				<g>
					<rect
						x={jX1}
						y={busY - 22}
						width={jX2 - jX1}
						height={44}
						rx={7}
						fill="url(#waveJam)"
						stroke={C.rose}
						strokeWidth={2.2}
						strokeDasharray="6 3"
					/>
					{jX2 - jX1 > 105 ? (
						<text
							x={(jX1 + jX2) / 2}
							y={busY + 4}
							textAnchor="middle"
							fontSize={11.5}
							fontWeight={800}
							fontFamily={FONT_MONO}
							fill="#FFFFFF"
						>
							← 碰撞叠加波 (Collision)
						</text>
					) : null}
				</g>
			) : null}

			{/* Collision Lightning Burst */}
			{showCollisionBolt ? (
				<g transform={`translate(${boltX}, ${busY})`}>
					<circle r={22} fill={C.rose} fillOpacity={0.18} />
					<circle r={13} fill={C.rose} fillOpacity={0.32} />
					<polygon
						points="-4,-24 8,-6 1,-4 10,22 -9,2 -2,0"
						fill={C.rose}
						stroke="#FFFFFF"
						strokeWidth={1.5}
					/>
					<rect
						x={-54}
						y={-52}
						width={108}
						height={22}
						rx={6}
						fill={C.rose}
					/>
					<text
						x={0}
						y={-37}
						textAnchor="middle"
						fontSize={11}
						fontWeight={800}
						fill="#FFFFFF"
						fontFamily={FONT_SANS}
					>
						⚡ 发生碰撞!
					</text>
				</g>
			) : null}

			{/* 48-bit Jam Signal Badge at Host A */}
			{jamSignalActive ? (
				<g transform={`translate(${busX1 + 14}, ${busY - 52})`}>
					<rect
						x={0}
						y={0}
						width={176}
						height={24}
						rx={6}
						fill={C.amber}
					/>
					<text
						x={88}
						y={16}
						textAnchor="middle"
						fontSize={11}
						fontWeight={800}
						fill="#FFFFFF"
						fontFamily={FONT_MONO}
					>
						广播 48-bit Jam 干扰信号
					</text>
				</g>
			) : null}

			{/* Host A Node (Left End, x = 0) */}
			<g transform="translate(14, 62)">
				<rect
					x={0}
					y={0}
					width={88}
					height={88}
					rx={12}
					fill={C.bg}
					stroke={statusAColor}
					strokeWidth={2.4}
				/>
				<text
					x={44}
					y={26}
					textAnchor="middle"
					fontSize={14}
					fontWeight={800}
					fill={C.textPrimary}
				>
					主机 A
				</text>
				<text
					x={44}
					y={44}
					textAnchor="middle"
					fontSize={11}
					fontWeight={700}
					fontFamily={FONT_MONO}
					fill={C.textMuted}
				>
					x = 0
				</text>
				<rect
					x={8}
					y={55}
					width={72}
					height={22}
					rx={6}
					fill={`${statusAColor}1F`}
				/>
				<text
					x={44}
					y={70}
					textAnchor="middle"
					fontSize={10.5}
					fontWeight={800}
					fill={statusAColor}
					fontFamily={FONT_MONO}
				>
					{statusA}
				</text>
			</g>

			{/* Host B Node (Right End, x = L) */}
			<g transform="translate(618, 62)">
				<rect
					x={0}
					y={0}
					width={88}
					height={88}
					rx={12}
					fill={C.bg}
					stroke={statusBColor}
					strokeWidth={2.4}
				/>
				<text
					x={44}
					y={26}
					textAnchor="middle"
					fontSize={14}
					fontWeight={800}
					fill={C.textPrimary}
				>
					主机 B
				</text>
				<text
					x={44}
					y={44}
					textAnchor="middle"
					fontSize={11}
					fontWeight={700}
					fontFamily={FONT_MONO}
					fill={C.textMuted}
				>
					x = L
				</text>
				<rect
					x={8}
					y={55}
					width={72}
					height={22}
					rx={6}
					fill={`${statusBColor}1F`}
				/>
				<text
					x={44}
					y={70}
					textAnchor="middle"
					fontSize={10.5}
					fontWeight={800}
					fill={statusBColor}
					fontFamily={FONT_MONO}
				>
					{statusB}
				</text>
			</g>

			{/* Bottom Time Progress Axis (0 -> tau -> 2tau) */}
			<g transform="translate(108, 174)">
				<rect x={0} y={0} width={busLen} height={8} rx={4} fill={C.cardAlt} />
				<rect
					x={0}
					y={0}
					width={clamp01(timeProgress) * busLen}
					height={8}
					rx={4}
					fill={timeProgress > 0.48 && showCollisionBolt ? C.rose : C.indigo}
				/>
				{/* Ticks */}
				<circle cx={0} cy={4} r={4} fill={C.indigo} />
				<circle cx={busLen / 2} cy={4} r={4} fill={C.sky} />
				<circle cx={busLen} cy={4} r={4} fill={C.rose} />

				<text
					x={0}
					y={24}
					fontSize={11}
					fontWeight={700}
					fontFamily={FONT_MONO}
					fill={C.textSecondary}
				>
					t = 0
				</text>
				<text
					x={busLen / 2}
					y={24}
					textAnchor="middle"
					fontSize={11}
					fontWeight={700}
					fontFamily={FONT_MONO}
					fill={C.sky}
				>
					t = τ (25.6 μs)
				</text>
				<text
					x={busLen}
					y={24}
					textAnchor="end"
					fontSize={11}
					fontWeight={700}
					fontFamily={FONT_MONO}
					fill={C.rose}
				>
					t = 2τ (51.2 μs)
				</text>
				<text
					x={busLen / 2}
					y={-8}
					textAnchor="middle"
					fontSize={11.5}
					fontWeight={800}
					fontFamily={FONT_MONO}
					fill={C.textPrimary}
				>
					{timeLabel}
				</text>
			</g>
		</svg>
	);
};

// ============================================================================
// CHAPTER 01: CARRIER SENSE & PROPAGATION DELAY τ (0 - 360)
// ============================================================================
const Chapter01CarrierSense: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();
	const cardPop = spring({
		frame: localFrame,
		fps,
		config: { damping: 16, stiffness: 110 },
	});

	// Wave A travels from 0 -> 1 over frames 40..240, then B receives it
	const waveA = interpolate(localFrame, [40, 240], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const bHeard = waveA >= 0.98;
	const aSending = localFrame >= 40;

	let statusA: string = "监听空闲";
	let statusACol: string = C.emerald;
	if (aSending) {
		statusA = "发送中 TX";
		statusACol = C.indigo;
	}

	let statusB: string = "感知空闲!";
	let statusBCol: string = C.amber;
	if (bHeard) {
		statusB = "感知信道忙";
		statusBCol = C.sky;
	}

	const timeLabel = !aSending
		? "t < 0 · 主机 A 载波监听：总线空闲"
		: !bHeard
			? `0 < t < τ · 信号传播中 (${Math.round(waveA * 100)}%)，主机 B 仍以为总线空闲！`
			: "t = τ · 信号抵达 B，B 此时才感知信道忙";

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
						<Badge text="共享总线物理层" color={C.indigo} bg={C.indigoBg} />
						<span style={{ fontSize: 13.5, fontWeight: 800 }}>
							为什么“先听后发”仍无法彻底避免碰撞？
						</span>
					</div>
					<span
						style={{
							fontSize: 11.5,
							fontFamily: FONT_MONO,
							fontWeight: 700,
							color: C.textSecondary,
						}}
					>
						v ≈ 2×10⁸ m/s (电缆波速)
					</span>
				</div>

				{/* Animated Bus SVG */}
				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "10px 8px",
					}}
				>
					<SharedEthernetBusSvg
						aWaveEnd={waveA}
						bWaveLeft={1}
						statusA={statusA}
						statusAColor={statusACol}
						statusB={statusB}
						statusBColor={statusBCol}
						timeLabel={timeLabel}
						timeProgress={waveA * 0.5}
					/>
				</div>

				{/* CSMA/CD 3 Pillars */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1fr 1fr 1fr",
						gap: 10,
						opacity: clamp01(cardPop),
					}}
				>
					{[
						{
							tag: "CS 载波监听",
							title: "先听后发",
							desc: "发送前持续检测总线电压；忙则等待，空闲再发。",
							c: C.indigo,
							bg: C.indigoBg,
						},
						{
							tag: "MA 多点接入",
							title: "共享总线",
							desc: "多台主机挂接在同一条广播总线，任意时刻仅允许 1 帧。",
							c: C.sky,
							bg: C.skyBg,
						},
						{
							tag: "CD 碰撞检测",
							title: "边发边听",
							desc: "发送同时监测总线电平，发现叠加异常立即中止并退避。",
							c: C.rose,
							bg: C.roseBg,
						},
					].map((p) => (
						<div
							key={p.tag}
							style={{
								background: C.bg,
								border: `1.5px solid ${p.c}50`,
								borderRadius: 10,
								padding: "10px 12px",
							}}
						>
							<Badge text={p.tag} color={p.c} bg={p.bg} />
							<div
								style={{
									fontSize: 13,
									fontWeight: 800,
									color: C.textPrimary,
									marginTop: 6,
								}}
							>
								{p.title}
							</div>
							<div
								style={{
									fontSize: 11.5,
									color: C.textSecondary,
									marginTop: 3,
									lineHeight: 1.45,
								}}
							>
								{p.desc}
							</div>
						</div>
					))}
				</div>
			</div>

			{/* RIGHT PANEL */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 10,
							display: "flex",
							justifyContent: "space-between",
						}}
					>
						<span>10Mbps 以太网基准参数</span>
						<Badge text="IEEE 802.3" color={C.indigo} bg={C.indigoBg} mono />
					</div>
					<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
						{[
							{ k: "数据传输率 B", v: "10 Mbps", c: C.indigo },
							{ k: "单程传播时延 τ", v: "25.6 μs", c: C.sky },
							{ k: "争用期 2τ", v: "51.2 μs", c: C.rose },
							{ k: "最小帧长 L_min", v: "512 b = 64 B", c: C.emerald },
						].map((it) => (
							<div
								key={it.k}
								style={{
									background: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 8,
									padding: "8px 10px",
								}}
							>
								<div style={{ fontSize: 11, color: C.textMuted }}>{it.k}</div>
								<div
									style={{
										fontSize: 13.5,
										fontWeight: 800,
										fontFamily: FONT_MONO,
										color: it.c,
										marginTop: 2,
									}}
								>
									{it.v}
								</div>
							</div>
						))}
					</div>
				</div>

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
						关键盲区：时间窗口 (0, τ)
					</div>
					<div
						style={{
							background: C.amberBg,
							border: `1.5px solid ${C.amber}`,
							borderRadius: 10,
							padding: "11px 13px",
							fontSize: 12,
							color: C.textPrimary,
							lineHeight: 1.55,
						}}
					>
						<strong style={{ color: C.amber }}>核心矛盾：</strong>
						主机 A 在 t=0 发出信号后，电信号以有限速度传播，需耗时{" "}
						<strong style={{ fontFamily: FONT_MONO }}>τ</strong> 才到达主机 B。
						在这段盲区内，主机 B 监听总线仍为“空闲”，随时可能同时发送导致{" "}
						<strong style={{ color: C.rose }}>碰撞</strong>！
					</div>
					<div
						style={{
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 9,
							padding: "9px 12px",
							fontSize: 11.5,
							color: C.textSecondary,
							lineHeight: 1.5,
						}}
					>
						• <strong>双工模式限制</strong>：CSMA/CD 仅用于
						<strong>半双工 (Half-Duplex)</strong> 共享介质（如集线器 Hub
						连接），全双工交换机端口独享信道无需 CSMA/CD。
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 02: EXTREME COLLISION PROCESS — 2τ CONTENTION PERIOD (360 - 720)
// ============================================================================
const Chapter02Collision2Tau: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// 4 distinct phases over 360 frames:
	// Phase 0 (0..95):   t = 0 -> τ-δ : A transmits rightward (0 -> 0.92)
	// Phase 1 (95..145): t = τ-δ -> τ-δ/2 : B senses idle, transmits leftward; COLLISION at 0.94!
	// Phase 2 (145..265): t = τ -> 2τ-δ : Jammed collision wave travels back from 0.94 -> 0 to A
	// Phase 3 (265..360): t = 2τ : A detects collision, stops TX, broadcasts 48-bit Jam signal -> Backoff
	const phase =
		localFrame < 95 ? 0 : localFrame < 145 ? 1 : localFrame < 265 ? 2 : 3;

	const aWaveEnd =
		phase === 0
			? interpolate(localFrame, [0, 95], [0.02, 0.92], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: phase === 1
				? interpolate(localFrame, [95, 120], [0.92, 0.96], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					})
				: 0.96;

	const bWaveLeft =
		phase === 0
			? 1
			: interpolate(localFrame, [95, 130], [1, 0.91], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				});

	const collided = localFrame >= 115;

	const jamWaveLeft =
		phase < 2
			? 0.94
			: phase === 2
				? interpolate(localFrame, [145, 265], [0.94, 0], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					})
				: 0;

	const timeProgress =
		phase === 0
			? interpolate(localFrame, [0, 95], [0, 0.46])
			: phase === 1
				? interpolate(localFrame, [95, 145], [0.46, 0.5])
				: phase === 2
					? interpolate(localFrame, [145, 265], [0.5, 0.98])
					: 1;

	let statusA: string = "发送中 TX";
	let statusACol: string = C.indigo;
	if (phase === 3) {
		statusA = "检出碰撞!";
		statusACol = C.rose;
	}

	let statusB: string = "监听空闲";
	let statusBCol: string = C.emerald;
	if (phase === 1 && !collided) {
		statusB = "开始发送";
		statusBCol = C.sky;
	} else if (collided) {
		statusB = "碰撞停发";
		statusBCol = C.rose;
	}

	const timeLabel =
		phase === 0
			? "t = 0 → τ-δ · A 的帧前导几乎到达 B，但 B 尚未收到"
			: phase === 1
				? "t = τ-δ/2 · B 误判空闲发帧 → 立即在 B 附近发生极限碰撞！"
				: phase === 2
					? "τ → 2τ-δ · 碰撞叠加波向左传回主机 A，A 仍在持续发送..."
					: "t = 2τ-δ ≈ 2τ · A 检测到碰撞！立即停发并广播 48-bit Jam 信号";

	const timelineSteps = [
		{
			t: "t = 0",
			title: "主机 A 监听空闲并发送",
			desc: "电磁波从 x=0 向右传播，耗时 τ 才能抵达主机 B。",
			c: C.indigo,
			bg: C.indigoBg,
		},
		{
			t: "t = τ - δ",
			title: "主机 B 误判空闲并发送",
			desc: "A 信号差极短时间 δ 到 B，B 监听仍为空闲遂发帧，瞬间碰撞！",
			c: C.sky,
			bg: C.skyBg,
		},
		{
			t: "τ → 2τ - δ",
			title: "碰撞波向主机 A 折返",
			desc: "B 立刻发现碰撞停发；但碰撞叠加波需再花近 τ 才能传回 A。",
			c: C.rose,
			bg: C.roseBg,
		},
		{
			t: "t ≈ 2τ",
			title: "A 检出碰撞 + 发 48b Jam",
			desc: "A 边发边听终于感知碰撞 → 停发并广播 48b Jam，转入指数退避。",
			c: C.amber,
			bg: C.amberBg,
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
						<Badge text="极限最坏情况" color={C.rose} bg={C.roseBg} />
						<span style={{ fontSize: 13.5, fontWeight: 800 }}>
							端到端极限碰撞演示：为何争用期是 2τ？
						</span>
					</div>
					<Badge
						text={phase === 3 ? "触发 48b Jam + 退避" : `当前阶段 ${phase + 1}/4`}
						color={phase === 3 ? C.amber : C.rose}
						bg={phase === 3 ? C.amberBg : C.roseBg}
						mono
					/>
				</div>

				{/* Animated Bus SVG */}
				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${collided ? C.rose : C.border}`,
						borderRadius: 12,
						padding: "10px 8px",
						boxShadow: collided ? `0 0 0 3px ${C.rose}18` : "none",
					}}
				>
					<SharedEthernetBusSvg
						aWaveEnd={aWaveEnd}
						bWaveLeft={bWaveLeft}
						jamWaveLeft={jamWaveLeft}
						jamOrigin={0.94}
						showCollisionBolt={collided}
						collisionXNorm={0.94}
						statusA={statusA}
						statusAColor={statusACol}
						statusB={statusB}
						statusBColor={statusBCol}
						timeLabel={timeLabel}
						timeProgress={timeProgress}
						jamSignalActive={phase === 3}
					/>
				</div>

				{/* Key Takeaways Row */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1fr 1fr",
						gap: 10,
					}}
				>
					<div
						style={{
							background: C.roseBg,
							border: `1.5px solid ${C.rose}60`,
							borderRadius: 10,
							padding: "10px 13px",
						}}
					>
						<div style={{ fontSize: 12.5, fontWeight: 800, color: C.rose }}>
							为什么是 2τ 而不是 τ？
						</div>
						<div
							style={{
								fontSize: 11.5,
								color: C.textSecondary,
								marginTop: 4,
								lineHeight: 1.48,
							}}
						>
							去程：A 的帧几乎传到 B 耗时 <strong>τ - δ</strong>；回程：碰撞信号从
							B 折返到 A 又耗时 <strong>τ</strong>。往返总计{" "}
							<strong style={{ fontFamily: FONT_MONO, color: C.rose }}>
								2τ - δ → 2τ
							</strong>
							！
						</div>
					</div>
					<div
						style={{
							background: C.amberBg,
							border: `1.5px solid ${C.amber}60`,
							borderRadius: 10,
							padding: "10px 13px",
						}}
					>
						<div style={{ fontSize: 12.5, fontWeight: 800, color: C.amber }}>
							48-bit 人为干扰信号 (Jam Signal)
						</div>
						<div
							style={{
								fontSize: 11.5,
								color: C.textSecondary,
								marginTop: 4,
								lineHeight: 1.48,
							}}
						>
							检测到碰撞后不是静默停发，而是额外发 <strong>48 bit</strong>{" "}
							强干扰信号，确保总线上所有主机都能明确感知本次碰撞。
						</div>
					</div>
				</div>
			</div>

			{/* RIGHT PANEL: Live Timeline Tracker */}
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
					<span>实时时间轴追踪 (0 → τ → 2τ)</span>
					<Badge text="争用期 2τ" color={C.rose} bg={C.roseBg} mono />
				</div>

				<div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
					{timelineSteps.map((st, idx) => {
						const active = idx === phase;
						const reached = idx <= phase;
						let borderCol: string = C.border;
						let bgCol: string = C.bg;
						if (active) {
							borderCol = st.c;
							bgCol = st.bg;
						} else if (reached) {
							bgCol = C.cardAlt;
						}
						return (
							<div
								key={st.t}
								style={{
									opacity: reached ? 1 : 0.36,
									border: `1.5px solid ${borderCol}`,
									background: bgCol,
									borderRadius: 9,
									padding: "9px 11px",
								}}
							>
								<div
									style={{
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
									}}
								>
									<span
										style={{
											fontSize: 12.5,
											fontWeight: 800,
											color: C.textPrimary,
										}}
									>
										{st.title}
									</span>
									<Badge text={st.t} color={st.c} bg={C.bg} mono />
								</div>
								<div
									style={{
										fontSize: 11.5,
										color: C.textSecondary,
										marginTop: 4,
										lineHeight: 1.45,
									}}
								>
									{st.desc}
								</div>
							</div>
						);
					})}
				</div>

				<div
					style={{
						background: C.indigoBg,
						border: `1px solid ${C.indigo}40`,
						borderRadius: 8,
						padding: "8px 12px",
						fontSize: 11.5,
						fontWeight: 700,
						color: C.indigoDark,
					}}
				>
					结论：若 A 在 t = 2τ 前就已发完整个帧，则碰撞波传回时 A 已停止“边发边听”，将导致漏检！
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 03: MINIMUM FRAME SIZE DERIVATION (64B = 512b) (720 - 1080)
// ============================================================================
const Chapter03MinFrameSize: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Compare 2 scenarios visually:
	// First half (0..175): Frame TOO SHORT (32B -> 25.6 us < 51.2 us) => A finishes TX at t=tau, misses collision at t=2tau!
	// Second half (175..360): Valid Min Frame (64B -> 51.2 us = 2tau) => A is still TX at t=2tau, catches collision!
	const isValidCase = localFrame >= 175;
	const subFrame = isValidCase ? localFrame - 175 : localFrame;

	const tProg = interpolate(subFrame, [10, 145], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	// For short frame (32B), frame tail leaves A at t=0.5 (tau), so aWaveStart advances after t=0.5!
	const aWaveEnd = clamp01(tProg * 2 * 0.94);
	const aWaveStart = !isValidCase && tProg > 0.5 ? clamp01((tProg - 0.5) * 1.1) : 0;
	const collided = tProg >= 0.48;
	const jamWaveLeft = collided ? clamp01(0.94 - (tProg - 0.48) * 1.9) : 0.94;
	const hitA = tProg >= 0.96;

	let statusA: string = "发送中 TX";
	let statusACol: string = C.indigo;
	if (!isValidCase && tProg > 0.5) {
		statusA = hitA ? "漏检! 误判成功" : "已发完 (停听)";
		statusACol = C.rose;
	} else if (isValidCase && hitA) {
		statusA = "✓ 检出碰撞!";
		statusACol = C.emerald;
	}

	const timeLabel = !isValidCase
		? tProg <= 0.5
			? "错误案例：32B 短帧仅需 25.6 μs (τ) 即发完"
			: "t = 2τ · 碰撞波回到 A 时，A 已发完停听 → 漏检碰撞！"
		: tProg < 0.96
			? "正确案例：64B 最小帧耗时 51.2 μs (2τ)，A 持续边发边听"
			: "t = 2τ · 碰撞波到达时 A 仍在发送最后 1 bit → 成功检出！";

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
							text={isValidCase ? "✓ 64B 最小帧 (512b)" : "✗ 32B 过短帧 (256b)"}
							color={isValidCase ? C.emerald : C.rose}
							bg={isValidCase ? C.emeraldBg : C.roseBg}
							mono
						/>
						<span style={{ fontSize: 13.5, fontWeight: 800 }}>
							{isValidCase
								? "满足 t_发送 ≥ 2τ：发送结束前必定捕获极限碰撞"
								: "违反 t_发送 ≥ 2τ：帧太短导致 A 发完后碰撞波才传回"}
						</span>
					</div>
				</div>

				{/* Animated Bus SVG */}
				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${isValidCase ? C.emerald : C.rose}`,
						borderRadius: 12,
						padding: "10px 8px",
					}}
				>
					<SharedEthernetBusSvg
						aWaveEnd={aWaveEnd}
						aWaveStart={aWaveStart}
						bWaveLeft={collided ? 0.91 : 1}
						jamWaveLeft={jamWaveLeft}
						jamOrigin={0.94}
						showCollisionBolt={collided}
						collisionXNorm={0.94}
						statusA={statusA}
						statusAColor={statusACol}
						statusB={collided ? "碰撞" : "空闲"}
						statusBColor={collided ? C.rose : C.sky}
						timeLabel={timeLabel}
						timeProgress={tProg}
					/>
				</div>

				{/* Step-by-Step Formula Derivation Box */}
				<div
					style={{
						background: C.emeraldBg,
						border: `1.5px solid ${C.emerald}`,
						borderRadius: 10,
						padding: "11px 15px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 12,
					}}
				>
					<div>
						<div
							style={{
								fontSize: 12,
								fontWeight: 800,
								color: C.emerald,
								marginBottom: 3,
							}}
						>
							最小帧长核心不等式（408 必考推导）
						</div>
						<div
							style={{
								fontSize: 13.5,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								color: C.textPrimary,
							}}
						>
							t_发送 = L_min / B ≥ 2τ  ⇒  L_min = 2τ × B
						</div>
					</div>
					<div
						style={{
							background: C.bg,
							border: `1.5px solid ${C.emerald}`,
							borderRadius: 8,
							padding: "6px 12px",
							fontFamily: FONT_MONO,
							fontSize: 13,
							fontWeight: 800,
							color: C.emerald,
							textAlign: "right",
						}}
					>
						51.2 μs × 10 Mbps
						<br />= 512 bit = 64 Byte
					</div>
				</div>
			</div>

			{/* RIGHT PANEL: 10Mbps Calculation & Rate Scaling */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 10,
							display: "flex",
							justifyContent: "space-between",
						}}
					>
						<span>10Mbps 以太网数值验证</span>
						<Badge text="真题高频" color={C.emerald} bg={C.emeraldBg} />
					</div>

					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 7,
							fontFamily: FONT_MONO,
							fontSize: 12,
						}}
					>
						{[
							{ l: "争用期 2τ", v: "51.2 μs = 51.2×10⁻⁶ s", c: C.rose },
							{ l: "总线带宽 B", v: "10 Mbps = 10×10⁶ bit/s", c: C.indigo },
							{ l: "最小帧长 (bit)", v: "51.2 × 10 = 512 bit", c: C.emerald },
							{ l: "最小帧长 (Byte)", v: "512 ÷ 8 = 64 Byte", c: C.emerald },
						].map((r) => (
							<div
								key={r.l}
								style={{
									display: "flex",
									justifyContent: "space-between",
									background: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 7,
									padding: "7px 10px",
								}}
							>
								<span style={{ color: C.textSecondary, fontWeight: 700 }}>
									{r.l}
								</span>
								<span style={{ color: r.c, fontWeight: 800 }}>{r.v}</span>
							</div>
						))}
					</div>
				</div>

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
						408 变形计算：速率与电缆长度权衡
					</div>
					<div
						style={{
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 9,
							padding: "10px 12px",
							fontSize: 12,
							color: C.textSecondary,
							lineHeight: 1.55,
						}}
					>
						<div>
							由 <strong style={{ fontFamily: FONT_MONO }}>L_min = 2(d/v)·B</strong>：
						</div>
						<div style={{ marginTop: 6 }}>
							• <strong>100Mbps 快速以太网</strong> 若保持最小帧长{" "}
							<strong>64B</strong> 不变 → 最大电缆长度 d 必须缩短为{" "}
							<strong style={{ color: C.rose }}>1/10</strong>（争用期缩至{" "}
							<strong style={{ fontFamily: FONT_MONO }}>5.12 μs</strong>）。
						</div>
						<div style={{ marginTop: 6 }}>
							• <strong>无效残帧规则</strong>：收到长度{" "}
							<strong style={{ color: C.rose }}>&lt; 64B</strong> 的帧必为碰撞碎片，直接丢弃！
						</div>
					</div>
					<div
						style={{
							background: C.indigoBg,
							border: `1px solid ${C.indigo}40`,
							borderRadius: 8,
							padding: "7px 10px",
							fontSize: 11.5,
							fontWeight: 700,
							color: C.indigoDark,
							fontFamily: FONT_MONO,
							textAlign: "center",
						}}
					>
						数据部分最小 46B + 首部 14B + FCS 4B = 64B
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: TRUNCATED BINARY EXPONENTIAL BACKOFF & 408 EXAM RULES (1080-1440)
// ============================================================================
const Chapter04BackoffAndRules: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Animate through collision counts c = 1, 2, 3, 10 (truncated), 16 (abort)
	const stage =
		localFrame < 68
			? 0
			: localFrame < 136
				? 1
				: localFrame < 204
					? 2
					: localFrame < 276
						? 3
						: 4;

	const backoffRows = [
		{
			c: "第 1 次 (c=1)",
			k: "k = 1",
			set: "{0, 1}",
			maxWait: "1 × 2τ (51.2 μs)",
			note: "2 种选择",
			color: C.indigo,
			bg: C.indigoBg,
		},
		{
			c: "第 2 次 (c=2)",
			k: "k = 2",
			set: "{0, 1, 2, 3}",
			maxWait: "3 × 2τ (153.6 μs)",
			note: "4 种选择",
			color: C.sky,
			bg: C.skyBg,
		},
		{
			c: "第 3 次 (c=3)",
			k: "k = 3",
			set: "{0, 1, …, 7}",
			maxWait: "7 × 2τ (358.4 μs)",
			note: "8 种选择",
			color: C.emerald,
			bg: C.emeraldBg,
		},
		{
			c: "第 10~15 次",
			k: "k = 10 (截断!)",
			set: "{0, 1, …, 1023}",
			maxWait: "1023 × 2τ (52.4 ms)",
			note: "窗口不再翻倍",
			color: C.amber,
			bg: C.amberBg,
		},
		{
			c: "第 16 次 (c=16)",
			k: "达到上限!",
			set: "停止重传",
			maxWait: "丢弃帧 + 报告上层",
			note: "Abort",
			color: C.rose,
			bg: C.roseBg,
		},
	];

	const activeRow = backoffRows[stage];
	const rulesFade = fadeProgress(localFrame, 12, 22);

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE: Binary Exponential Backoff Algorithm & Table */}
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
				<div>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: 8,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Badge text="动态退避算法" color={C.amber} bg={C.amberBg} />
							<span style={{ fontSize: 13.5, fontWeight: 800 }}>
								截断二进制指数退避 (Truncated Binary Exponential Backoff)
							</span>
						</div>
						<Badge
							text={`当前演示: ${activeRow.c}`}
							color={activeRow.color}
							bg={activeRow.bg}
							mono
						/>
					</div>

					{/* 4-Step Algorithm Formula Strip */}
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr 1fr 1fr",
							gap: 7,
						}}
					>
						{[
							{ step: "① 确定参数 k", val: "k = min(c, 10)", c: C.indigo },
							{ step: "② 随机选整数 r", val: "r ∈ {0..2ᵏ-1}", c: C.sky },
							{ step: "③ 等待退避时延", val: "T = r × 2τ", c: C.amber },
							{ step: "④ 极限丢弃", val: "c = 16 报错", c: C.rose },
						].map((b) => (
							<div
								key={b.step}
								style={{
									background: C.bg,
									border: `1.5px solid ${b.c}50`,
									borderRadius: 8,
									padding: "7px 9px",
									textAlign: "center",
								}}
							>
								<div style={{ fontSize: 11, color: C.textMuted, fontWeight: 700 }}>
									{b.step}
								</div>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										fontFamily: FONT_MONO,
										color: b.c,
										marginTop: 2,
									}}
								>
									{b.val}
								</div>
							</div>
						))}
					</div>
				</div>

				{/* Animated Backoff Expansion Rows */}
				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${C.border}`,
						borderRadius: 10,
						padding: "10px 12px",
						display: "flex",
						flexDirection: "column",
						gap: 7,
					}}
				>
					{backoffRows.map((row, idx) => {
						const isActive = idx === stage;
						const reached = idx <= stage;
						let borderCol: string = C.border;
						let bgCol: string = C.card;
						if (isActive) {
							borderCol = row.color;
							bgCol = row.bg;
						} else if (reached) {
							bgCol = C.bg;
						}
						return (
							<div
								key={row.c}
								style={{
									opacity: reached ? 1 : 0.38,
									display: "grid",
									gridTemplateColumns: "1.15fr 1fr 1.25fr 1.35fr 0.85fr",
									alignItems: "center",
									padding: "8px 10px",
									borderRadius: 8,
									border: `1.5px solid ${borderCol}`,
									background: bgCol,
									fontFamily: FONT_MONO,
									fontSize: 11.5,
									boxShadow: isActive ? `0 3px 10px ${row.color}20` : "none",
								}}
							>
								<span
									style={{
										fontWeight: 800,
										color: row.color,
										fontFamily: FONT_SANS,
									}}
								>
									{row.c}
								</span>
								<span style={{ fontWeight: 800, color: C.textPrimary }}>
									{row.k}
								</span>
								<span style={{ fontWeight: 700, color: C.textSecondary }}>
									{row.set}
								</span>
								<span style={{ fontWeight: 700, color: C.textPrimary }}>
									{row.maxWait}
								</span>
								<span style={{ textAlign: "right" }}>
									<Badge text={row.note} color={row.color} bg={C.bg} />
								</span>
							</div>
						);
					})}
				</div>

				{/* Probability Insight */}
				<div
					style={{
						background: C.amberBg,
						border: `1px solid ${C.amber}60`,
						borderRadius: 8,
						padding: "8px 14px",
						fontSize: 12,
						fontWeight: 700,
						color: C.textPrimary,
						display: "flex",
						justifyContent: "space-between",
					}}
				>
					<span>
						408 概率题：两站第 1 次碰撞后立即再次碰撞的概率 ={" "}
						<strong style={{ color: C.rose, fontFamily: FONT_MONO }}>
							2 / (2×2) = 1/2
						</strong>
					</span>
					<span style={{ color: C.amber, fontFamily: FONT_MONO }}>
						(r_A = r_B ∈ {"{0,1}"})
					</span>
				</div>
			</div>

			{/* RIGHT PANEL: 408 Exam Rules Checklist */}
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
					opacity: 0.4 + 0.6 * rulesFade,
				}}
			>
				<div>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 10,
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
						}}
					>
						<span>408 计网必考辨析清单</span>
						<Badge text="高频易错" color={C.amber} bg={C.amberBg} />
					</div>

					<div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
						{[
							{
								num: "01",
								title: "仅适用于半双工共享以太网",
								body: "采用集线器 (Hub) 或同轴电缆共享冲突域时需 CSMA/CD；全双工交换机点对点链路不存在碰撞，关闭 CSMA/CD。",
								c: C.indigo,
							},
							{
								num: "02",
								title: "有线 CSMA/CD vs 无线 CSMA/CA",
								body: "无线局域网 (802.11 Wi-Fi) 存在隐蔽站且无法边发边听，采用 CSMA/CA（碰撞避免 + RTS/CTS + ACK 确认）。",
								c: C.sky,
							},
							{
								num: "03",
								title: "第 10 次截断、第 16 次放弃",
								body: "重传次数 c > 10 时 k 固定为 10（窗口不再翻倍）；连续 16 次碰撞仍失败则丢弃该帧并向上层报告错误。",
								c: C.amber,
							},
							{
								num: "04",
								title: "若 r = 0，无需等待立即监听重传",
								body: "随机数 r 包含 0！抽到 r=0 的站点只需等帧间最小间隔 (9.6 μs) 即可尝试重传，并非至少等 1 个 2τ。",
								c: C.rose,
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
						background: C.emeraldBg,
						border: `1px solid ${C.emerald}50`,
						borderRadius: 8,
						padding: "8px 12px",
						fontSize: 12,
						fontWeight: 800,
						color: C.emerald,
						textAlign: "center",
					}}
				>
					口诀：先听后发、边发边听、冲突停发、48b Jam、随机退避！
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION: 4-BAND AQUA BLOG 408 LAYOUT (1280×720)
// ============================================================================
export const CnCsmaCdLesson: React.FC<CnCsmaCdLessonProps> = ({
	lessonTitle = "CSMA/CD 碰撞检测、最小帧长与二进制指数退避",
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
				{chapterIdx === 0 && <Chapter01CarrierSense localFrame={localFrame} />}
				{chapterIdx === 1 && <Chapter02Collision2Tau localFrame={localFrame} />}
				{chapterIdx === 2 && <Chapter03MinFrameSize localFrame={localFrame} />}
				{chapterIdx === 3 && (
					<Chapter04BackoffAndRules localFrame={localFrame} />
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
					Aqua Blog · 408 CSMA/CD &amp; Min Frame Size
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CnCsmaCdLesson;
