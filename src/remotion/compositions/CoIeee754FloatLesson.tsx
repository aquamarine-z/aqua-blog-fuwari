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

export interface CoIeee754FloatLessonProps extends Record<string, unknown> {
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
// AQUA BLOG 408 LIGHT ACADEMIC THEME — 5 SEMANTIC HUES
// S = rose | E = indigo | M = sky | hidden bit 1. = amber | result = emerald
// ============================================================================
const C = {
	bg: "#FFFFFF",
	card: "#F8FAFC",
	cardAlt: "#F1F5F9",
	border: "#E2E8F0",
	textPrimary: "#0F172A",
	textSecondary: "#475569",
	textMuted: "#94A3B8",

	rose: "#E11D48",
	roseDark: "#BE123C",
	roseBg: "#FFE4E6",

	indigo: "#6366F1",
	indigoDark: "#4338CA",
	indigoBg: "#EEF2FF",

	sky: "#0284C7",
	skyDark: "#0369A1",
	skyBg: "#E0F2FE",

	amber: "#D97706",
	amberDark: "#B45309",
	amberBg: "#FEF3C7",

	emerald: "#059669",
	emeraldDark: "#047857",
	emeraldBg: "#D1FAE5",
} as const;

const FONT_SANS =
	"'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_MONO = "'Noto Sans Mono CJK SC', ui-monospace, monospace";

const easeInOutCubic = Easing.inOut(Easing.cubic);

// ============================================================================
// 5 CHAPTERS — 1440 FRAMES TOTAL (48.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "format-32bit",
		num: "01",
		label: "01 IEEE 754 32位格式拆解",
		frame: 0,
		duration: 240,
		description:
			"32位单精度浮点数由 1位符号 S、8位移码阶码 E（偏置 127）与 23位尾数 M 组成，规格化数隐含最高位 1.",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "V = (-1)^S × (1.M)₂ × 2^(E - 127)  ·  1 ≤ E ≤ 254",
		mnemonic:
			"1-8-23 记牢单精度：符号 1 位、阶码 8 位偏置 127、尾数 23 位藏着隐藏位 1. 共 24 位精度",
	},
	{
		id: "dec-to-ieee754",
		num: "02",
		label: "02 十进制转 IEEE 754 实战",
		frame: 240,
		duration: 300,
		description:
			"将 -12.625 依次拆分为二进制 -1100.101₂，左移规格化为 -1.100101×2³，组装 S=1、E=130、M 得 0xC14A0000",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "-12.625 = -1.100101₂ × 2³  ⇒  S=1, E=130, Hex=0xC14A0000",
		mnemonic:
			"十进制转 754 四步走：定符号→转二进制→移点规格化去隐藏 1→阶码加 127、尾数右补 0",
	},
	{
		id: "fp-add-align",
		num: "03",
		label: "03 浮点加减五步曲：对阶与尾数加",
		frame: 540,
		duration: 300,
		description:
			"计算 X=0.5 与 Y=-0.4375 之和：小阶 Y 右移 1 位向大阶 X 看齐，再做尾数加减得 +0.001 × 2⁻¹",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "ΔE = 126 - 125 = 1  ·  1.000 + (-0.111) = +0.001 × 2⁻¹",
		mnemonic:
			"对阶原则：小阶向大阶看齐，小阶尾数右移 ΔE 位（绝不左移大阶，防止高位有效位丢失）",
	},
	{
		id: "fp-norm-round",
		num: "04",
		label: "04 规格化（左规/右规）与舍入",
		frame: 840,
		duration: 300,
		description:
			"+0.001×2⁻¹ 左移 3 位、阶码减 3 得 1.000×2⁻⁴ (0x3D800000)；右规最多 1 次并检查 E≥255 阶码上溢",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "+0.001×2⁻¹ → 左规3位 → 1.000×2⁻⁴ (E=123, 0x3D800000)",
		mnemonic:
			"左规尾数左移阶码减，右规最多一次阶码加；尾数溢出靠右规，唯有阶码上溢才报溢出",
	},
	{
		id: "special-values-408",
		num: "05",
		label: "05 特殊值（0/∞/NaN/非规格化）与 408 考点",
		frame: 1140,
		duration: 300,
		description:
			"阶码全 0 表示 ±0 与非规格化数（阶码固定 -126），全 1 表示 ±∞ 与 NaN；梳理 int/float 精度转换陷阱",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "E=0: ±0 / (-1)^S×0.M×2⁻¹²⁶  ·  E=255: ±∞ / NaN",
		mnemonic:
			"全 0 阶码藏零与非规（真值阶固定 -126），全 1 阶码分无穷与 NaN；int 转 float 超 2²⁴ 丢精度",
	},
];

// ============================================================================
// HELPER UTILITIES
// ============================================================================
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

const fadeIn = (local: number, start: number, dur = 16): number =>
	clamp01((local - start) / dur);

// Verified -12.625 => 0xC14A0000
const ENC_BITS = "11000001010010100000000000000000".split("");
const ENC_NIBBLES = [
	{ bits: "1100", hex: "C", field: "S+E" },
	{ bits: "0001", hex: "1", field: "E" },
	{ bits: "0100", hex: "4", field: "E+M" },
	{ bits: "1010", hex: "A", field: "M" },
	{ bits: "0000", hex: "0", field: "M" },
	{ bits: "0000", hex: "0", field: "M" },
	{ bits: "0000", hex: "0", field: "M" },
	{ bits: "0000", hex: "0", field: "M" },
];

// Verified +0.0625 => 0x3D800000 (S=0, E=123=01111011, M=000...0)
const RES_BITS = "00111101100000000000000000000000".split("");

// ============================================================================
// REUSABLE 32-BIT REGISTER STRIP COMPONENT
// ============================================================================
interface Register32Props {
	bits: string[];
	revealCount?: number;
	highlightSection?: "all" | "S" | "E" | "M" | "none";
	showNibbleDividers?: boolean;
	compact?: boolean;
	badgeLabel?: string;
	hexLabel?: string;
}

const Register32: React.FC<Register32Props> = ({
	bits,
	revealCount = 32,
	highlightSection = "all",
	showNibbleDividers = false,
	compact = false,
	badgeLabel,
	hexLabel,
}) => {
	const charW = compact ? 26 : 29;
	const fontSize = compact ? 16 : 19;
	const groupGap = compact ? 8 : 10;

	const sections: Array<{
		key: "S" | "E" | "M";
		start: number;
		end: number;
		bg: string;
		accent: string;
		dark: string;
		startBitIdx: number;
		endBitIdx: number;
	}> = [
		{
			key: "S",
			start: 0,
			end: 1,
			bg: C.roseBg,
			accent: C.rose,
			dark: C.roseDark,
			startBitIdx: 31,
			endBitIdx: 31,
		},
		{
			key: "E",
			start: 1,
			end: 9,
			bg: C.indigoBg,
			accent: C.indigo,
			dark: C.indigoDark,
			startBitIdx: 30,
			endBitIdx: 23,
		},
		{
			key: "M",
			start: 9,
			end: 32,
			bg: C.skyBg,
			accent: C.sky,
			dark: C.skyDark,
			startBitIdx: 22,
			endBitIdx: 0,
		},
	];

	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
			{(badgeLabel || hexLabel) && (
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						{badgeLabel && (
							<span
								style={{
									fontSize: 12,
									fontWeight: 700,
									color: C.textPrimary,
								}}
							>
								{badgeLabel}
							</span>
						)}
						<span
							style={{
								fontSize: 10.5,
								fontWeight: 700,
								color: C.rose,
								backgroundColor: C.roseBg,
								padding: "1px 6px",
								borderRadius: 4,
							}}
						>
							S (31)
						</span>
						<span
							style={{
								fontSize: 10.5,
								fontWeight: 700,
								color: C.indigoDark,
								backgroundColor: C.indigoBg,
								padding: "1px 6px",
								borderRadius: 4,
							}}
						>
							E (30..23)
						</span>
						<span
							style={{
								fontSize: 10.5,
								fontWeight: 700,
								color: C.skyDark,
								backgroundColor: C.skyBg,
								padding: "1px 6px",
								borderRadius: 4,
							}}
						>
							M (22..0)
						</span>
					</div>
					{hexLabel && (
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 13.5,
								fontWeight: 800,
								color: C.emeraldDark,
								backgroundColor: C.emeraldBg,
								border: `1px solid ${C.emerald}`,
								padding: "2px 10px",
								borderRadius: 6,
							}}
						>
							{hexLabel}
						</span>
					)}
				</div>
			)}

			{/* 3 Semantic Field Regions (S | E | M) with bare monospaced bits */}
			<div
				style={{
					display: "flex",
					alignItems: "flex-start",
					justifyContent: "center",
					gap: 10,
				}}
			>
				{sections.map((sec) => {
					const isActive =
						highlightSection === "all" || highlightSection === sec.key;
					const slice = bits.slice(sec.start, sec.end);

					return (
						<div
							key={sec.key}
							style={{
								display: "flex",
								flexDirection: "column",
								gap: 3,
								opacity: isActive ? 1 : 0.45,
							}}
						>
							<div
								style={{
									display: "flex",
									alignItems: "center",
									padding: compact ? "5px 10px" : "7px 12px",
									borderRadius: 8,
									backgroundColor: isActive ? sec.bg : C.cardAlt,
									border: `1.5px solid ${isActive ? sec.accent : C.border}`,
									boxSizing: "border-box",
								}}
							>
								{slice.map((b, localIdx) => {
									const globalIdx = sec.start + localIdx;
									const isRevealed = globalIdx < revealCount;
									const addGroupGap =
										localIdx > 0 &&
										(showNibbleDividers
											? globalIdx % 4 === 0
											: sec.key === "E"
												? localIdx === 4
												: globalIdx % 4 === 0);

									return (
										<span
											key={globalIdx}
											style={{
												width: charW,
												marginLeft: addGroupGap ? groupGap : 0,
												display: "inline-flex",
												alignItems: "center",
												justifyContent: "center",
												fontFamily: FONT_MONO,
												fontSize,
												fontWeight: 800,
												lineHeight: 1.15,
												color: isRevealed
													? isActive
														? sec.dark
														: C.textSecondary
													: C.textMuted,
											}}
										>
											{isRevealed ? b : "·"}
										</span>
									);
								})}
							</div>

							{!compact && (
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent:
											sec.key === "S" ? "center" : "space-between",
										padding: "0 10px",
										fontFamily: FONT_MONO,
										fontSize: 9.5,
										fontWeight: 700,
										color: C.textMuted,
									}}
								>
									<span>{sec.startBitIdx}</span>
									{sec.key !== "S" && <span>{sec.endBitIdx}</span>}
								</div>
							)}
						</div>
					);
				})}
			</div>
		</div>
	);
};

// ============================================================================
// PIPELINE STEP BAR FOR CHAPTERS 3 & 4
// ============================================================================
const FIVE_STEPS = [
	{ num: "1", label: "对阶", sub: "小阶→大阶" },
	{ num: "2", label: "尾数加减", sub: "对齐后相加" },
	{ num: "3", label: "规格化", sub: "左规 / 右规" },
	{ num: "4", label: "舍入", sub: "就近偶数/0舍1入" },
	{ num: "5", label: "溢出判断", sub: "仅看阶码上溢" },
];

const PipelineBar: React.FC<{ activeIndices: number[]; doneIndices: number[] }> = ({
	activeIndices,
	doneIndices,
}) => (
	<div
		style={{
			display: "flex",
			alignItems: "center",
			justifyContent: "space-between",
			gap: 8,
			padding: "7px 12px",
			borderRadius: 10,
			backgroundColor: C.card,
			border: `1px solid ${C.border}`,
		}}
	>
		{FIVE_STEPS.map((st, idx) => {
			const isActive = activeIndices.includes(idx);
			const isDone = doneIndices.includes(idx);
			let bg: string = C.bg;
			let borderCol: string = C.border;
			let numBg: string = C.cardAlt;
			let numCol: string = C.textSecondary;
			let labelCol: string = C.textSecondary;

			if (isActive) {
				bg = idx < 2 ? C.amberBg : C.emeraldBg;
				borderCol = idx < 2 ? C.amber : C.emerald;
				numBg = idx < 2 ? C.amber : C.emerald;
				numCol = "#FFFFFF";
				labelCol = C.textPrimary;
			} else if (isDone) {
				bg = C.indigoBg;
				borderCol = C.indigo;
				numBg = C.indigo;
				numCol = "#FFFFFF";
				labelCol = C.indigoDark;
			}

			return (
				<React.Fragment key={st.num}>
					<div
						style={{
							flex: 1,
							display: "flex",
							alignItems: "center",
							gap: 8,
							padding: "5px 10px",
							borderRadius: 8,
							backgroundColor: bg,
							border: `1.5px solid ${borderCol}`,
						}}
					>
						<div
							style={{
								width: 22,
								height: 22,
								borderRadius: 99,
								backgroundColor: numBg,
								color: numCol,
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 800,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								flexShrink: 0,
							}}
						>
							{isDone ? "✓" : st.num}
						</div>
						<div style={{ display: "flex", flexDirection: "column" }}>
							<span
								style={{
									fontSize: 12.5,
									fontWeight: 800,
									color: labelCol,
									lineHeight: 1.15,
								}}
							>
								{st.label}
							</span>
							<span
								style={{
									fontSize: 10,
									fontWeight: 600,
									color: C.textMuted,
									lineHeight: 1.15,
								}}
							>
								{st.sub}
							</span>
						</div>
					</div>
					{idx < FIVE_STEPS.length - 1 && (
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textMuted,
								flexShrink: 0,
							}}
						>
							→
						</span>
					)}
				</React.Fragment>
			);
		})}
	</div>
);

// ============================================================================
// CHAPTER 01: IEEE 754 32-BIT FORMAT BREAKDOWN (Frames 0..239)
// ============================================================================
const Chapter01Format: React.FC<{ local: number; fps: number }> = ({
	local,
	fps,
}) => {
	const revealCount = Math.floor(
		interpolate(local, [8, 52], [0, 32], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		}),
	);

	let activeSec: "all" | "S" | "E" | "M" = "all";
	if (local >= 55 && local < 100) activeSec = "S";
	else if (local >= 100 && local < 150) activeSec = "E";
	else if (local >= 150 && local < 200) activeSec = "M";

	const sampleBits = "01000000101000000000000000000000".split(""); // +5.0 as visual example
	const hiddenPulse = spring({
		frame: Math.max(0, local - 152),
		fps,
		config: { damping: 14, stiffness: 160 },
	});

	const cards = [
		{
			key: "S",
			title: "符号位 S (Sign)",
			bits: "1 bit · 第 31 位",
			accent: C.rose,
			bg: C.roseBg,
			dark: C.roseDark,
			lines: [
				"S = 0 表示正数 (+)，S = 1 表示负数 (-)",
				"独立符号位决定整体正负（原码思想）",
				"支持区分 +0 与 -0（均在 E=0, M=0）",
			],
		},
		{
			key: "E",
			title: "阶码 E (Exponent)",
			bits: "8 bits · 第 30..23 位",
			accent: C.indigo,
			bg: C.indigoBg,
			dark: C.indigoDark,
			lines: [
				"采用移码表示，偏置值 Bias = 127 (2⁷-1)",
				"真值阶 e = E - 127，规格化范围 1 ≤ E ≤ 254",
				"真值阶范围 e ∈ [-126, +127]；0 与 255 保留",
			],
		},
		{
			key: "M",
			title: "尾数 M (Significand)",
			bits: "23 bits · 第 22..0 位",
			accent: C.sky,
			bg: C.skyBg,
			dark: C.skyDark,
			lines: [
				"纯小数部分，规格化时省略最高位 1.",
				"实际有效尾数 = (1.M)₂，共 24 位有效精度",
				"十进制精度 ≈ log₁₀(2²⁴) ≈ 7.22 位有效数字",
			],
		},
	];

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 12,
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			{/* Top 32-bit Register Card */}
			<div
				style={{
					backgroundColor: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 12,
					padding: "14px 16px 10px",
					display: "flex",
					flexDirection: "column",
					gap: 10,
				}}
			>
				<Register32
					bits={sampleBits}
					revealCount={revealCount}
					highlightSection={activeSec}
					badgeLabel="IEEE 754 单精度 32位寄存器布局（示例：+5.0 = 0x40A00000）"
					hexLabel="Total = 32 bits (4 Bytes)"
				/>

				{/* Width brackets aligned with the 3 semantic register bands */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						gap: 10,
						opacity: fadeIn(local, 36, 16),
					}}
				>
					<div
						style={{
							width: 56,
							textAlign: "center",
							fontSize: 11,
							fontWeight: 800,
							color: C.roseDark,
							backgroundColor: C.roseBg,
							borderRadius: 6,
							padding: "3px 0",
						}}
					>
						1b S
					</div>
					<div
						style={{
							width: 269,
							textAlign: "center",
							fontSize: 11,
							fontWeight: 800,
							color: C.indigoDark,
							backgroundColor: C.indigoBg,
							borderRadius: 6,
							padding: "3px 0",
						}}
					>
						8 bits 移码阶码 E (Bias = 127)
					</div>
					<div
						style={{
							width: 744,
							textAlign: "center",
							fontSize: 11,
							fontWeight: 800,
							color: C.skyDark,
							backgroundColor: C.skyBg,
							borderRadius: 6,
							padding: "3px 0",
						}}
					>
						23 bits 尾数小数部分 M（隐含前导 1. ⇒ 24位有效精度）
					</div>
				</div>
			</div>

			{/* Middle 3 Field Cards */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1fr 1fr",
					gap: 12,
					flex: 1,
				}}
			>
				{cards.map((card, idx) => {
					const isFocused = activeSec === "all" || activeSec === card.key;
					const cardOpacity = fadeIn(local, 46 + idx * 14, 16);
					const borderCol: string =
						activeSec === card.key ? card.accent : C.border;

					return (
						<div
							key={card.key}
							style={{
								backgroundColor: C.card,
								border: `2px solid ${borderCol}`,
								borderRadius: 12,
								padding: "12px 14px",
								display: "flex",
								flexDirection: "column",
								gap: 8,
								opacity: cardOpacity * (isFocused ? 1 : 0.55),
								boxShadow:
									activeSec === card.key
										? `0 4px 14px ${card.bg}`
										: "none",
							}}
						>
							<div
								style={{
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
								}}
							>
								<span
									style={{
										fontSize: 15,
										fontWeight: 800,
										color: card.dark,
									}}
								>
									{card.title}
								</span>
								<span
									style={{
										fontSize: 11,
										fontWeight: 700,
										fontFamily: FONT_MONO,
										color: card.dark,
										backgroundColor: card.bg,
										padding: "2px 8px",
										borderRadius: 99,
									}}
								>
									{card.bits}
								</span>
							</div>
							<div
								style={{
									display: "flex",
									flexDirection: "column",
									gap: 6,
									marginTop: 2,
								}}
							>
								{card.lines.map((line) => (
									<div
										key={line}
										style={{
											display: "flex",
											alignItems: "flex-start",
											gap: 6,
											fontSize: 12.5,
											fontWeight: 600,
											color: C.textSecondary,
											lineHeight: 1.4,
										}}
									>
										<span style={{ color: card.accent, fontWeight: 900 }}>
											•
										</span>
										<span>{line}</span>
									</div>
								))}
							</div>
						</div>
					);
				})}
			</div>

			{/* Bottom Value Formula & Hidden Bit Spotlight */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1.35fr 1fr",
					gap: 12,
					opacity: fadeIn(local, 100, 18),
				}}
			>
				<div
					style={{
						backgroundColor: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "12px 16px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
						<span
							style={{
								fontSize: 11.5,
								fontWeight: 800,
								color: C.textMuted,
							}}
						>
							规格化真值公式（1 ≤ E ≤ 254）
						</span>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 6,
								fontFamily: FONT_MONO,
								fontSize: 20,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							<span>V =</span>
							<span
								style={{
									color: C.roseDark,
									backgroundColor: C.roseBg,
									padding: "2px 8px",
									borderRadius: 6,
								}}
							>
								(-1)^S
							</span>
							<span>×</span>
							<span
								style={{
									display: "inline-flex",
									alignItems: "center",
									padding: "2px 8px",
									borderRadius: 6,
									backgroundColor: C.skyBg,
									color: C.skyDark,
								}}
							>
								(
								<span
									style={{
										color: C.amberDark,
										backgroundColor: C.amberBg,
										border: `1.5px solid ${C.amber}`,
										borderRadius: 5,
										padding: "0 5px",
										marginRight: 2,
										transform: `scale(${0.92 + 0.08 * hiddenPulse})`,
										display: "inline-block",
									}}
								>
									1.
								</span>
								M)₂
							</span>
							<span>×</span>
							<span
								style={{
									color: C.indigoDark,
									backgroundColor: C.indigoBg,
									padding: "2px 8px",
									borderRadius: 6,
								}}
							>
								2^(E-127)
							</span>
						</div>
					</div>
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "flex-end",
							gap: 3,
						}}
					>
						<span
							style={{
								fontSize: 11,
								fontWeight: 800,
								color: C.amberDark,
								backgroundColor: C.amberBg,
								border: `1px solid ${C.amber}`,
								padding: "2px 8px",
								borderRadius: 6,
							}}
						>
							隐藏位 1. 不占存储位
						</span>
						<span
							style={{
								fontSize: 11,
								fontWeight: 600,
								color: C.textSecondary,
							}}
						>
							白赚 1 位尾数精度！
						</span>
					</div>
				</div>

				<div
					style={{
						backgroundColor: C.emeraldBg,
						border: `1.5px solid ${C.emerald}`,
						borderRadius: 12,
						padding: "12px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "center",
						gap: 5,
					}}
				>
					<span
						style={{
							fontSize: 12,
							fontWeight: 800,
							color: C.emeraldDark,
						}}
					>
						规格化正数表示范围（408 必背）
					</span>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 13,
							fontWeight: 700,
							color: C.textPrimary,
						}}
					>
						最小正规格化：1.0 × 2⁻¹²⁶ ≈ 1.175 × 10⁻³⁸ (0x00800000)
					</div>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 13,
							fontWeight: 700,
							color: C.textPrimary,
						}}
					>
						最大正规格化：(2 - 2⁻²³) × 2¹²⁷ ≈ 3.403 × 10³⁸ (0x7F7FFFFF)
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 02: DECIMAL -12.625 -> IEEE 754 0xC14A0000 (Frames 240..539)
// ============================================================================
const Chapter02Encode: React.FC<{ local: number; fps: number }> = ({
	local,
	fps,
}) => {
	// Step 1 (0..65): Split sign, int 12=1100, frac 0.625=.101 -> -1100.101
	// Step 2 (65..135): Shift point left 3 places -> -1.100101 × 2^3
	// Step 3 (135..205): Compute S=1, E=3+127=130=10000010, M=100101000...0
	// Step 4 (205..300): Fill 32-bit register & group nibbles -> 0xC14A0000
	const shiftProgress = interpolate(local, [78, 118], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const dotOffsetX = interpolate(shiftProgress, [0, 1], [0, -91]);
	const expVal = Math.round(shiftProgress * 3);

	const regReveal = Math.floor(
		interpolate(local, [185, 232], [0, 32], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		}),
	);

	const nibbleReveal = Math.floor(
		interpolate(local, [232, 272], [0, 8], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		}),
	);

	const finalPop = spring({
		frame: Math.max(0, local - 266),
		fps,
		config: { damping: 12, stiffness: 150 },
	});

	const step2Digits = ["1", "1", "0", "0", "1", "0", "1"];

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 11,
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			{/* Top Row: Step 1 & Step 2 */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1.15fr",
					gap: 12,
				}}
			>
				{/* Step 1: Decimal to Binary */}
				<div
					style={{
						backgroundColor: C.card,
						border: `2px solid ${local < 70 ? C.sky : C.border}`,
						borderRadius: 12,
						padding: "11px 14px",
						display: "flex",
						flexDirection: "column",
						gap: 8,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<span
							style={{
								fontSize: 13.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							步骤 1：十进制 -12.625 转二进制
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 13,
								fontWeight: 800,
								color: C.roseDark,
								backgroundColor: C.roseBg,
								padding: "2px 8px",
								borderRadius: 6,
							}}
						>
							负数 ⇒ S = 1
						</span>
					</div>

					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 8,
							opacity: fadeIn(local, 10, 14),
						}}
					>
						<div
							style={{
								backgroundColor: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 8,
								padding: "8px 10px",
							}}
						>
							<div
								style={{
									fontSize: 11,
									fontWeight: 700,
									color: C.textMuted,
								}}
							>
								整数部分（除2取余）
							</div>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 14,
									fontWeight: 800,
									color: C.textPrimary,
									marginTop: 3,
								}}
							>
								12₁₀ = 8 + 4 ={" "}
								<span style={{ color: C.skyDark }}>1100₂</span>
							</div>
						</div>
						<div
							style={{
								backgroundColor: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 8,
								padding: "8px 10px",
							}}
						>
							<div
								style={{
									fontSize: 11,
									fontWeight: 700,
									color: C.textMuted,
								}}
							>
								小数部分（乘2取整）
							</div>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 14,
									fontWeight: 800,
									color: C.textPrimary,
									marginTop: 3,
								}}
							>
								0.625 = ½ + ⅛ ={" "}
								<span style={{ color: C.skyDark }}>.101₂</span>
							</div>
						</div>
					</div>

					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							gap: 8,
							padding: "6px 10px",
							borderRadius: 8,
							backgroundColor: C.skyBg,
							fontFamily: FONT_MONO,
							fontSize: 15,
							fontWeight: 800,
							color: C.skyDark,
							opacity: fadeIn(local, 34, 14),
						}}
					>
						<span>合并定点二进制：</span>
						<span style={{ color: C.roseDark }}>-</span>
						<span>1100.101₂</span>
					</div>
				</div>

				{/* Step 2: Normalize with animated decimal point jump */}
				<div
					style={{
						backgroundColor: C.card,
						border: `2px solid ${local >= 70 && local < 140 ? C.amber : C.border}`,
						borderRadius: 12,
						padding: "11px 14px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						gap: 8,
						opacity: fadeIn(local, 55, 16),
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<span
							style={{
								fontSize: 13.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							步骤 2：小数点左移 3 位规格化
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 800,
								color: C.amberDark,
								backgroundColor: C.amberBg,
								padding: "2px 8px",
								borderRadius: 6,
							}}
						>
							隐藏位 1. 留作隐含
						</span>
					</div>

					{/* Animated Bare Monospace Bit Row with gliding decimal point */}
					<div
						style={{
							position: "relative",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							gap: 4,
							padding: "10px 10px",
							backgroundColor: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 8,
						}}
					>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 22,
								fontWeight: 900,
								color: C.roseDark,
								marginRight: 2,
							}}
						>
							-
						</span>
						{step2Digits.map((d, idx) => {
							const isHiddenBit = idx === 0 && shiftProgress > 0.75;
							const isMantissaBit = idx > 0 && shiftProgress > 0.75;
							const tCol: string = isHiddenBit
								? C.amberDark
								: isMantissaBit
									? C.skyDark
									: C.textPrimary;
							const underlineCol: string = isHiddenBit
								? C.amber
								: isMantissaBit
									? C.sky
									: "transparent";

							return (
								<React.Fragment key={idx}>
									<span
										style={{
											width: 24,
											height: 32,
											display: "inline-flex",
											alignItems: "center",
											justifyContent: "center",
											fontFamily: FONT_MONO,
											fontSize: 22,
											fontWeight: 800,
											color: tCol,
											borderBottom: `2.5px solid ${underlineCol}`,
											boxSizing: "border-box",
										}}
									>
										{d}
									</span>
									{idx === 3 && (
										<div
											style={{
												position: "relative",
												width: 10,
												height: 32,
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
											}}
										>
											<span
												style={{
													position: "absolute",
													transform: `translateX(${dotOffsetX}px)`,
													fontFamily: FONT_MONO,
													fontSize: 26,
													fontWeight: 900,
													color: C.amber,
													lineHeight: 1,
												}}
											>
												.
											</span>
										</div>
									)}
								</React.Fragment>
							);
						})}

						<div
							style={{
								marginLeft: 10,
								fontFamily: FONT_MONO,
								fontSize: 17,
								fontWeight: 800,
								color: C.indigoDark,
								backgroundColor: C.indigoBg,
								border: `1.5px solid ${C.indigo}`,
								padding: "4px 10px",
								borderRadius: 7,
							}}
						>
							× 2^{expVal}
						</div>
					</div>

					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							fontSize: 12,
							fontWeight: 700,
							color: C.textSecondary,
						}}
					>
						<span>
							真值阶码{" "}
							<span style={{ fontFamily: FONT_MONO, color: C.indigoDark }}>
								e = +3
							</span>
						</span>
						<span>
							去掉前导{" "}
							<span style={{ fontFamily: FONT_MONO, color: C.amberDark }}>
								1.
							</span>{" "}
							得尾数前缀{" "}
							<span style={{ fontFamily: FONT_MONO, color: C.skyDark }}>
								100101
							</span>
						</span>
					</div>
				</div>
			</div>

			{/* Middle Row: Step 3 S / E / M Assembly */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "0.65fr 1.15fr 1.35fr",
					gap: 12,
					opacity: fadeIn(local, 130, 16),
				}}
			>
				<div
					style={{
						backgroundColor: C.roseBg,
						border: `1.5px solid ${C.rose}`,
						borderRadius: 10,
						padding: "10px 12px",
						display: "flex",
						flexDirection: "column",
						gap: 4,
					}}
				>
					<span style={{ fontSize: 11.5, fontWeight: 800, color: C.roseDark }}>
						步骤 3a · 符号位 S (1b)
					</span>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 18,
							fontWeight: 900,
							color: C.roseDark,
						}}
					>
						S = 1
					</div>
					<span style={{ fontSize: 11, fontWeight: 600, color: C.textSecondary }}>
						原数 -12.625 &lt; 0
					</span>
				</div>

				<div
					style={{
						backgroundColor: C.indigoBg,
						border: `1.5px solid ${C.indigo}`,
						borderRadius: 10,
						padding: "10px 12px",
						display: "flex",
						flexDirection: "column",
						gap: 4,
					}}
				>
					<span style={{ fontSize: 11.5, fontWeight: 800, color: C.indigoDark }}>
						步骤 3b · 移码阶码 E (8b)
					</span>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 15,
							fontWeight: 800,
							color: C.indigoDark,
						}}
					>
						E = 3 + 127 = 130 = 10000010₂
					</div>
					<span style={{ fontSize: 11, fontWeight: 600, color: C.textSecondary }}>
						130 = 128 (2⁷) + 2 (2¹)
					</span>
				</div>

				<div
					style={{
						backgroundColor: C.skyBg,
						border: `1.5px solid ${C.sky}`,
						borderRadius: 10,
						padding: "10px 12px",
						display: "flex",
						flexDirection: "column",
						gap: 4,
					}}
				>
					<span style={{ fontSize: 11.5, fontWeight: 800, color: C.skyDark }}>
						步骤 3c · 尾数 M (23b，右侧补 0)
					</span>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 13.5,
							fontWeight: 800,
							color: C.skyDark,
						}}
					>
						100101<span style={{ opacity: 0.6 }}>00000000000000000</span>₂
					</div>
					<span style={{ fontSize: 11, fontWeight: 600, color: C.textSecondary }}>
						6 位有效小数 + 17 个尾随 0 = 23 bits
					</span>
				</div>
			</div>

			{/* Bottom Card: 32-bit Register + 4-bit Nibble to Hex 0xC14A0000 */}
			<div
				style={{
					backgroundColor: C.card,
					border: `2px solid ${local >= 205 ? C.emerald : C.border}`,
					borderRadius: 12,
					padding: "12px 16px",
					display: "flex",
					flexDirection: "column",
					gap: 10,
					opacity: fadeIn(local, 178, 16),
				}}
			>
				<Register32
					bits={ENC_BITS}
					revealCount={regReveal}
					showNibbleDividers
					compact
					badgeLabel="步骤 4：32位拼接并按每 4 位分组转十六进制"
					hexLabel={nibbleReveal >= 8 ? "Hex = 0xC14A0000 ✓" : "拼装中..."}
				/>

				<div
					style={{
						display: "grid",
						gridTemplateColumns: "repeat(8, 1fr) 1.6fr",
						gap: 8,
						alignItems: "center",
					}}
				>
					{ENC_NIBBLES.map((nib, idx) => {
						const visible = idx < nibbleReveal;
						const isNonZero = idx < 4;
						return (
							<div
								key={idx}
								style={{
									backgroundColor: visible
										? isNonZero
											? C.bg
											: C.cardAlt
										: C.card,
									border: `1.5px solid ${visible ? (isNonZero ? C.indigo : C.border) : C.border}`,
									borderRadius: 8,
									padding: "5px 4px",
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									gap: 2,
									opacity: visible ? 1 : 0.25,
								}}
							>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 11,
										fontWeight: 700,
										color: C.textSecondary,
									}}
								>
									{nib.bits}
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 17,
										fontWeight: 900,
										color: isNonZero ? C.emeraldDark : C.textMuted,
									}}
								>
									{nib.hex}
								</span>
							</div>
						);
					})}

					<div
						style={{
							backgroundColor: C.emeraldBg,
							border: `2px solid ${C.emerald}`,
							borderRadius: 10,
							padding: "7px 10px",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							transform: `scale(${0.92 + 0.08 * finalPop})`,
							opacity: nibbleReveal >= 4 ? 1 : 0.3,
						}}
					>
						<span
							style={{
								fontSize: 10.5,
								fontWeight: 800,
								color: C.emeraldDark,
							}}
						>
							最终机器数
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 18,
								fontWeight: 900,
								color: C.emeraldDark,
							}}
						>
							0xC14A0000
						</span>
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 03: FLOATING-POINT ADDITION — ALIGN & ADD (Frames 540..839)
// X = 0.5 (1.000 × 2^-1, E=126) + Y = -0.4375 (-1.110 × 2^-2, E=125)
// ============================================================================
const Chapter03AddAlign: React.FC<{ local: number; fps: number }> = ({
	local,
	fps,
}) => {
	// 0..70: Introduce X and Y
	// 70..170: Step 1 Align Exponents (ΔE = 126 - 125 = 1, Y shifts right 1 bit)
	// 170..300: Step 2 Add Significands (1.000 + (-0.111) = +0.001 × 2^-1)
	const shiftT = interpolate(local, [95, 148], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	// Bare monospace digit pitch = 32px
	const CELL_PITCH = 32;
	const yExpDisplay = shiftT > 0.5 ? 126 : 125;
	const yTrueExpDisplay = shiftT > 0.5 ? "-1" : "-2";

	const sumFade = fadeIn(local, 182, 18);
	const warnPop = spring({
		frame: Math.max(0, local - 232),
		fps,
		config: { damping: 14, stiffness: 160 },
	});

	const xBits = ["1", "0", "0", "0"];
	const yOrigBits = ["1", "1", "1", "0"];
	const sumBits = ["0", "0", "0", "1"];

	const renderBitRow = (
		bits: string[],
		_accent: string,
		_bg: string,
		dark: string,
		isLeadingAmber = true,
	) => (
		<div style={{ display: "flex", alignItems: "center", gap: 4 }}>
			{bits.map((b, i) => (
				<React.Fragment key={i}>
					<span
						style={{
							width: 28,
							height: 30,
							display: "inline-flex",
							alignItems: "center",
							justifyContent: "center",
							fontFamily: FONT_MONO,
							fontSize: 22,
							fontWeight: 800,
							color: i === 0 && isLeadingAmber ? C.amberDark : dark,
							borderBottom:
								i === 0 && isLeadingAmber
									? `2.5px solid ${C.amber}`
									: "2.5px solid transparent",
							boxSizing: "border-box",
						}}
					>
						{b}
					</span>
					{i === 0 && (
						<span
							style={{
								width: 12,
								textAlign: "center",
								fontFamily: FONT_MONO,
								fontSize: 22,
								fontWeight: 900,
								color: C.textPrimary,
							}}
						>
							.
						</span>
					)}
				</React.Fragment>
			))}
		</div>
	);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 11,
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			<PipelineBar
				activeIndices={local < 175 ? [0] : [1]}
				doneIndices={local >= 175 ? [0] : []}
			/>

			{/* Operands Row */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1fr",
					gap: 12,
				}}
			>
				<div
					style={{
						backgroundColor: C.card,
						border: `1.5px solid ${C.sky}`,
						borderRadius: 11,
						padding: "10px 14px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
						<span style={{ fontSize: 12, fontWeight: 800, color: C.skyDark }}>
							操作数 X = +0.5（较大阶）
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 15,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							+1.000₂ × 2⁻¹
						</span>
					</div>
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "flex-end",
							gap: 3,
						}}
					>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12.5,
								fontWeight: 800,
								color: C.indigoDark,
								backgroundColor: C.indigoBg,
								padding: "2px 8px",
								borderRadius: 6,
							}}
						>
							E_X = 126 (01111110₂)
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 11,
								fontWeight: 700,
								color: C.textMuted,
							}}
						>
							IEEE 754: 0x3F000000
						</span>
					</div>
				</div>

				<div
					style={{
						backgroundColor: C.card,
						border: `1.5px solid ${C.rose}`,
						borderRadius: 11,
						padding: "10px 14px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
						<span style={{ fontSize: 12, fontWeight: 800, color: C.roseDark }}>
							操作数 Y = -0.4375（较小阶）
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 15,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							-1.110₂ × 2⁻²
						</span>
					</div>
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "flex-end",
							gap: 3,
						}}
					>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12.5,
								fontWeight: 800,
								color: C.indigoDark,
								backgroundColor: C.indigoBg,
								padding: "2px 8px",
								borderRadius: 6,
							}}
						>
							E_Y = 125 (01111101₂)
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 11,
								fontWeight: 700,
								color: C.textMuted,
							}}
						>
							IEEE 754: 0xBEE00000
						</span>
					</div>
				</div>
			</div>

			{/* Main Animation Area: Left = Step 1 Bit Shift Alignment, Right = Step 2 Significand Addition */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1.08fr 1fr",
					gap: 12,
					flex: 1,
				}}
			>
				{/* Step 1: Exponent Alignment */}
				<div
					style={{
						backgroundColor: C.card,
						border: `2px solid ${local >= 65 && local < 175 ? C.amber : C.border}`,
						borderRadius: 12,
						padding: "12px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						gap: 8,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							第 1 步：对阶（小阶向大阶看齐）
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12.5,
								fontWeight: 800,
								color: C.amberDark,
								backgroundColor: C.amberBg,
								padding: "2px 9px",
								borderRadius: 6,
							}}
						>
							ΔE = E_X - E_Y = 126 - 125 = +1
						</span>
					</div>

					{/* Animated Right-Shift Track for Y */}
					<div
						style={{
							backgroundColor: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 10,
							padding: "12px 14px",
							display: "flex",
							flexDirection: "column",
							gap: 10,
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								fontSize: 12,
								fontWeight: 700,
								color: C.textSecondary,
							}}
						>
							<span>Y 尾数右移 1 位（高位补 0，阶码 +1）</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									color: shiftT > 0.5 ? C.emeraldDark : C.indigoDark,
									fontWeight: 800,
								}}
							>
								E_Y: {yExpDisplay} (2^{yTrueExpDisplay})
							</span>
						</div>

						{/* Scratch-paper aligned bare monospace sliding bits */}
						<div
							style={{
								position: "relative",
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								height: 52,
								overflow: "hidden",
							}}
						>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 22,
									fontWeight: 900,
									color: C.roseDark,
									marginRight: 6,
								}}
							>
								-
							</span>

							<div
								style={{
									position: "relative",
									width: 5 * CELL_PITCH + 12,
									height: 38,
								}}
							>
								{/* Fixed Decimal Point after slot 0 */}
								<span
									style={{
										position: "absolute",
										left: 26,
										top: 3,
										width: 12,
										textAlign: "center",
										fontFamily: FONT_MONO,
										fontSize: 24,
										fontWeight: 900,
										color: C.amber,
										zIndex: 3,
									}}
								>
									.
								</span>

								{/* Incoming Leading 0 at slot 0 (bare digit with dashed underline) */}
								<span
									style={{
										position: "absolute",
										left: 0,
										top: 3,
										width: 26,
										height: 32,
										display: "inline-flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: FONT_MONO,
										fontSize: 22,
										fontWeight: 800,
										color: C.amberDark,
										borderBottom: `2px dashed ${C.amber}`,
										opacity: shiftT,
										boxSizing: "border-box",
									}}
								>
									0
								</span>

								{/* Sliding bare original bits 1, 1, 1, (0 shifts out as guard bit) */}
								{yOrigBits.map((bit, i) => {
									const baseLeft = i === 0 ? 0 : i * CELL_PITCH + 8;
									const targetLeft =
										i === 0 ? CELL_PITCH + 8 : (i + 1) * CELL_PITCH + 8;
									const leftPx =
										baseLeft + (targetLeft - baseLeft) * shiftT;
									const isGuardBit = i === 3;
									const guardShifted = isGuardBit && shiftT > 0.5;
									const bitOpacity = isGuardBit
										? 1 - 0.55 * shiftT
										: 1;

									return (
										<span
											key={i}
											style={{
												position: "absolute",
												left: leftPx,
												top: 3,
												width: 26,
												height: 32,
												display: "inline-flex",
												alignItems: "center",
												justifyContent: "center",
												fontFamily: FONT_MONO,
												fontSize: 22,
												fontWeight: 800,
												color: guardShifted
													? C.textMuted
													: i === 0 && shiftT < 0.3
														? C.amberDark
														: C.roseDark,
												borderBottom: guardShifted
													? `2px dashed ${C.amber}`
													: i === 0 && shiftT < 0.3
														? `2.5px solid ${C.amber}`
														: "2.5px solid transparent",
												textDecoration:
													isGuardBit && shiftT > 0.65
														? "line-through"
														: "none",
												opacity: bitOpacity,
												boxSizing: "border-box",
											}}
										>
											{bit}
										</span>
									);
								})}
							</div>

							<span
								style={{
									marginLeft: 10,
									fontFamily: FONT_MONO,
									fontSize: 15,
									fontWeight: 800,
									color: C.indigoDark,
									backgroundColor: C.indigoBg,
									padding: "4px 8px",
									borderRadius: 6,
								}}
							>
								× 2^{yTrueExpDisplay}
							</span>
						</div>

						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								gap: 8,
								fontSize: 12,
								fontWeight: 700,
								color: C.emeraldDark,
								opacity: shiftT > 0.85 ? 1 : 0.25,
							}}
						>
							<span>✓ 对阶完成：Y&apos; = -0.111₂ × 2⁻¹（E_X = E_Y&apos; = 126）</span>
						</div>
					</div>

					<div
						style={{
							fontSize: 11.5,
							fontWeight: 600,
							color: C.textSecondary,
							backgroundColor: C.cardAlt,
							padding: "7px 10px",
							borderRadius: 8,
							lineHeight: 1.4,
						}}
					>
						<strong style={{ color: C.textPrimary }}>408 必考原因：</strong>
						若把大阶左移，最高有效位会被移出导致严重误差；小阶右移仅可能丢失最低位（误差最小且可舍入补偿）。
					</div>
				</div>

				{/* Step 2: Aligned Significand Addition */}
				<div
					style={{
						backgroundColor: C.card,
						border: `2px solid ${local >= 175 ? C.indigo : C.border}`,
						borderRadius: 12,
						padding: "12px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						gap: 8,
						opacity: fadeIn(local, 162, 16),
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							第 2 步：尾数相加（共同阶码 E = 126）
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 800,
								color: C.indigoDark,
								backgroundColor: C.indigoBg,
								padding: "2px 8px",
								borderRadius: 6,
							}}
						>
							× 2⁻¹
						</span>
					</div>

					{/* Vertical Column Adder */}
					<div
						style={{
							backgroundColor: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 10,
							padding: "12px 16px",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 8,
						}}
					>
						{/* Row X */}
						<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
							<span
								style={{
									width: 48,
									fontFamily: FONT_MONO,
									fontSize: 13,
									fontWeight: 800,
									color: C.skyDark,
									textAlign: "right",
								}}
							>
								X (+)
							</span>
							{renderBitRow(xBits, C.sky, C.skyBg, C.skyDark, true)}
						</div>

						{/* Row Y' */}
						<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
							<span
								style={{
									width: 48,
									fontFamily: FONT_MONO,
									fontSize: 13,
									fontWeight: 800,
									color: C.roseDark,
									textAlign: "right",
								}}
							>
								Y&apos; (-)
							</span>
							{renderBitRow(
								["0", "1", "1", "1"],
								C.rose,
								C.roseBg,
								C.roseDark,
								false,
							)}
						</div>

						{/* Adder Divider */}
						<div
							style={{
								width: "88%",
								height: 2,
								backgroundColor: C.textPrimary,
								margin: "2px 0",
							}}
						/>

						{/* Row Sum */}
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 12,
								opacity: sumFade,
							}}
						>
							<span
								style={{
									width: 48,
									fontFamily: FONT_MONO,
									fontSize: 13,
									fontWeight: 800,
									color: C.emeraldDark,
									textAlign: "right",
								}}
							>
								和 (+)
							</span>
							{renderBitRow(
								sumBits,
								C.emerald,
								C.emeraldBg,
								C.emeraldDark,
								false,
							)}
						</div>
					</div>

					{/* Result Diagnosis Banner */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							padding: "8px 12px",
							borderRadius: 8,
							backgroundColor: C.amberBg,
							border: `1.5px solid ${C.amber}`,
							opacity: sumFade,
							transform: `scale(${0.95 + 0.05 * warnPop})`,
						}}
					>
						<div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 13.5,
									fontWeight: 800,
									color: C.amberDark,
								}}
							>
								当前和 = +0.001₂ × 2⁻¹（E = 126）
							</span>
							<span
								style={{
									fontSize: 11.5,
									fontWeight: 600,
									color: C.textSecondary,
								}}
							>
								隐藏位为 0 而非 1. ⇒ 尚未规格化，下一步执行左规！
							</span>
						</div>
						<span
							style={{
								fontSize: 11.5,
								fontWeight: 800,
								color: "#FFFFFF",
								backgroundColor: C.amber,
								padding: "4px 9px",
								borderRadius: 6,
								flexShrink: 0,
							}}
						>
							需左规 →
						</span>
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: NORMALIZE (LEFT & RIGHT) + ROUNDING & OVERFLOW (Frames 840..1139)
// ============================================================================
const Chapter04NormRound: React.FC<{ local: number; fps: number }> = ({
	local,
	fps,
}) => {
	// 0..130: Smooth Left-Normalize of +0.001 × 2^-1 -> 1.000 × 2^-4 (3 left shifts)
	// 130..215: Right-Normalize example 10.10 × 2^2 -> 1.010 × 2^3 (1 right shift)
	// 215..300: Rounding & Overflow check
	const leftStepProgress = interpolate(local, [18, 108], [0, 3], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const shiftCount = Math.min(3, Math.floor(leftStepProgress + 0.05));
	const currE = 126 - shiftCount;
	const currTrueE = -1 - shiftCount;

	const CELL_STEP = 34;
	const leftOffsetPx = -leftStepProgress * CELL_STEP;
	const leftDone = leftStepProgress >= 2.95;

	// Right-normalize animation
	const rightT = interpolate(local, [145, 190], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const rightExp = rightT > 0.5 ? 3 : 2;

	const resPop = spring({
		frame: Math.max(0, local - 110),
		fps,
		config: { damping: 14, stiffness: 160 },
	});

	const leftTrackBits = ["0", "0", "0", "1", "0", "0", "0"];

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 11,
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			<PipelineBar
				activeIndices={local < 210 ? [2] : [3, 4]}
				doneIndices={local < 210 ? [0, 1] : [0, 1, 2]}
			/>

			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1.12fr 1fr",
					gap: 12,
					flex: 1,
				}}
			>
				{/* LEFT COLUMN: Left-Normalize Live Animation + Final 32-bit Result */}
				<div
					style={{
						backgroundColor: C.card,
						border: `2px solid ${local < 135 ? C.emerald : C.border}`,
						borderRadius: 12,
						padding: "12px 15px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						gap: 8,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							左规（Left-Normalize）：尾数左移，阶码减
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 800,
								color: C.emeraldDark,
								backgroundColor: C.emeraldBg,
								padding: "2px 8px",
								borderRadius: 6,
							}}
						>
							已左移 {shiftCount} 位 · E - {shiftCount}
						</span>
					</div>

					{/* Animated Left-Shift Window */}
					<div
						style={{
							backgroundColor: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 10,
							padding: "12px 14px",
							display: "flex",
							flexDirection: "column",
							gap: 10,
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								fontSize: 12,
								fontWeight: 700,
								color: C.textSecondary,
							}}
						>
							<span>直到最高位 1 进入隐藏位 (1.)</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 13,
									fontWeight: 800,
									color: C.indigoDark,
								}}
							>
								E = {currE} (2^{currTrueE})
							</span>
						</div>

						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								gap: 10,
							}}
						>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 18,
									fontWeight: 900,
									color: C.emeraldDark,
								}}
							>
								+
							</span>

							{/* Clipped 4-slot bare monospace viewport */}
							<div
								style={{
									position: "relative",
									width: 4 * CELL_STEP + 6,
									height: 42,
									overflow: "hidden",
									borderBottom: `1px solid ${C.border}`,
								}}
							>
								{/* Fixed Hidden-Bit Underline Indicator at Slot 0 */}
								<div
									style={{
										position: "absolute",
										left: 6,
										bottom: 2,
										width: 22,
										height: 3,
										borderRadius: 2,
										backgroundColor: leftDone ? C.emerald : C.amber,
										zIndex: 3,
										pointerEvents: "none",
									}}
								/>
								{/* Fixed Decimal Point after Slot 0 */}
								<span
									style={{
										position: "absolute",
										left: 29,
										top: 6,
										width: 10,
										textAlign: "center",
										fontFamily: FONT_MONO,
										fontSize: 24,
										fontWeight: 900,
										color: C.amber,
										zIndex: 4,
									}}
								>
									.
								</span>

								{/* Sliding Bare Monospace Tape */}
								<div
									style={{
										position: "absolute",
										left: leftOffsetPx,
										top: 2,
										display: "flex",
										alignItems: "center",
										gap: 0,
									}}
								>
									{leftTrackBits.map((b, idx) => {
										const isOne = b === "1";
										return (
											<span
												key={idx}
												style={{
													width: CELL_STEP,
													height: 36,
													display: "inline-flex",
													alignItems: "center",
													justifyContent: "center",
													fontFamily: FONT_MONO,
													fontSize: 22,
													fontWeight: 800,
													color: isOne
														? leftDone
															? C.emeraldDark
															: C.amberDark
														: C.textSecondary,
													flexShrink: 0,
												}}
											>
												{b}
											</span>
										);
									})}
								</div>
							</div>

							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 15,
									fontWeight: 800,
									color: C.indigoDark,
									backgroundColor: C.indigoBg,
									padding: "5px 9px",
									borderRadius: 7,
								}}
							>
								× 2^{currTrueE}
							</span>
						</div>

						{/* Step Trail */}
						<div
							style={{
								display: "flex",
								justifyContent: "space-between",
								fontFamily: FONT_MONO,
								fontSize: 11,
								fontWeight: 700,
								color: C.textMuted,
							}}
						>
							<span style={{ color: shiftCount === 0 ? C.amberDark : C.textMuted }}>
								0.001×2⁻¹
							</span>
							<span>→</span>
							<span style={{ color: shiftCount === 1 ? C.amberDark : C.textMuted }}>
								0.010×2⁻²
							</span>
							<span>→</span>
							<span style={{ color: shiftCount === 2 ? C.amberDark : C.textMuted }}>
								0.100×2⁻³
							</span>
							<span>→</span>
							<span style={{ color: leftDone ? C.emeraldDark : C.textMuted }}>
								1.000×2⁻⁴ ✓
							</span>
						</div>
					</div>

					{/* Final Verified IEEE 754 Result Box */}
					<div
						style={{
							backgroundColor: C.emeraldBg,
							border: `2px solid ${C.emerald}`,
							borderRadius: 10,
							padding: "10px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 6,
							opacity: fadeIn(local, 102, 16),
							transform: `scale(${0.95 + 0.05 * resPop})`,
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
							}}
						>
							<span
								style={{
									fontSize: 12.5,
									fontWeight: 800,
									color: C.emeraldDark,
								}}
							>
								最终结果：0.5 + (-0.4375) = +0.0625 (1.000 × 2⁻⁴)
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 14,
									fontWeight: 900,
									color: "#FFFFFF",
									backgroundColor: C.emerald,
									padding: "2px 9px",
									borderRadius: 6,
								}}
							>
								0x3D800000
							</span>
						</div>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 6,
								fontFamily: FONT_MONO,
								fontSize: 11.5,
								fontWeight: 800,
							}}
						>
							<span
								style={{
									backgroundColor: C.roseBg,
									color: C.roseDark,
									padding: "2px 6px",
									borderRadius: 4,
								}}
							>
								S=0
							</span>
							<span
								style={{
									backgroundColor: C.indigoBg,
									color: C.indigoDark,
									padding: "2px 6px",
									borderRadius: 4,
								}}
							>
								E=123 (01111011₂)
							</span>
							<span
								style={{
									backgroundColor: C.skyBg,
									color: C.skyDark,
									padding: "2px 6px",
									borderRadius: 4,
								}}
							>
								M=000...0₂
							</span>
							<span style={{ color: C.emeraldDark, marginLeft: "auto" }}>
								{RES_BITS.slice(0, 12).join("")}…
							</span>
						</div>
					</div>
				</div>

				{/* RIGHT COLUMN: Right-Normalize Mini-Demo + Rounding & Overflow */}
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: 11,
					}}
				>
					{/* Top: Right-Normalize Card */}
					<div
						style={{
							backgroundColor: C.card,
							border: `2px solid ${local >= 135 && local < 215 ? C.indigo : C.border}`,
							borderRadius: 12,
							padding: "11px 14px",
							display: "flex",
							flexDirection: "column",
							gap: 8,
							opacity: fadeIn(local, 130, 16),
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
							}}
						>
							<span
								style={{
									fontSize: 13.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								右规（Right-Normalize）：尾数溢位时
							</span>
							<span
								style={{
									fontSize: 11,
									fontWeight: 800,
									color: C.indigoDark,
									backgroundColor: C.indigoBg,
									padding: "2px 7px",
									borderRadius: 6,
								}}
							>
								最多右移 1 次
							</span>
						</div>

						<div
							style={{
								backgroundColor: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 8,
								padding: "9px 12px",
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								fontFamily: FONT_MONO,
							}}
						>
							<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
								<span
									style={{
										fontSize: 14,
										fontWeight: 800,
										color: rightT < 0.5 ? C.roseDark : C.textMuted,
										backgroundColor: rightT < 0.5 ? C.roseBg : C.cardAlt,
										padding: "3px 7px",
										borderRadius: 6,
									}}
								>
									10.10 × 2²
								</span>
								<span style={{ fontSize: 14, fontWeight: 900, color: C.indigo }}>
									⇒
								</span>
								<span
									style={{
										fontSize: 14,
										fontWeight: 800,
										color: rightT >= 0.5 ? C.emeraldDark : C.textMuted,
										backgroundColor:
											rightT >= 0.5 ? C.emeraldBg : C.cardAlt,
										padding: "3px 7px",
										borderRadius: 6,
									}}
								>
									1.010 × 2^{rightExp}
								</span>
							</div>
							<span
								style={{
									fontSize: 11.5,
									fontWeight: 800,
									color: C.indigoDark,
								}}
							>
								尾数右移1位，E+1
							</span>
						</div>

						<div
							style={{
								fontSize: 11.5,
								fontWeight: 700,
								color: C.roseDark,
								backgroundColor: C.roseBg,
								padding: "5px 9px",
								borderRadius: 6,
							}}
						>
							右规后必查阶码上溢：若 E + 1 ≥ 255 (11111111₂) ⇒ 阶码上溢 (±∞)！
						</div>
					</div>

					{/* Bottom: Step 4 Rounding & Step 5 Overflow */}
					<div
						style={{
							backgroundColor: C.card,
							border: `2px solid ${local >= 215 ? C.amber : C.border}`,
							borderRadius: 12,
							padding: "11px 14px",
							display: "flex",
							flexDirection: "column",
							gap: 7,
							flex: 1,
							justifyContent: "space-between",
							opacity: fadeIn(local, 200, 16),
						}}
					>
						<span
							style={{
								fontSize: 13.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							第 4–5 步：舍入策略与溢出判断（408 核心）
						</span>

						<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
							<div
								style={{
									backgroundColor: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 8,
									padding: "7px 10px",
									fontSize: 12,
									lineHeight: 1.4,
								}}
							>
								<strong style={{ color: C.skyDark }}>① 舍入（Rounding）：</strong>
								<span style={{ color: C.textSecondary, fontWeight: 600 }}>
									IEEE 754 默认{" "}
									<strong style={{ color: C.textPrimary }}>
										就近舍入（向偶数舍入）
									</strong>
									，借助保护位 G、舍入位 R、粘位 S；408 也常考 0舍1入 与 恒置1法。
								</span>
							</div>

							<div
								style={{
									backgroundColor: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 8,
									padding: "7px 10px",
									fontSize: 12,
									lineHeight: 1.4,
								}}
							>
								<strong style={{ color: C.roseDark }}>② 溢出判断：</strong>
								<span style={{ color: C.textSecondary, fontWeight: 600 }}>
									尾数溢出不等于浮点溢出（右规可解）；
									<strong style={{ color: C.roseDark }}>
										仅阶码上溢 (E ≥ 255) 报溢出
									</strong>
									，阶码下溢 (E ≤ 0) 按非规格化数或机器零处理。
								</span>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 05: SPECIAL VALUES TABLE & 408 EXAM TRAPS (Frames 1140..1439)
// ============================================================================
interface SpecialRow {
	id: string;
	eCol: string;
	mCol: string;
	type: string;
	value: string;
	note: string;
	accent: string;
	bg: string;
	dark: string;
}

const SPECIAL_ROWS: SpecialRow[] = [
	{
		id: "zero",
		eCol: "E = 0 (全0)",
		mCol: "M = 0 (全0)",
		type: "±0（机器零）",
		value: "+0: 0x00000000 / -0: 0x80000000",
		note: "S 决定正负零，数值相等",
		accent: C.sky,
		bg: C.skyBg,
		dark: C.skyDark,
	},
	{
		id: "denorm",
		eCol: "E = 0 (全0)",
		mCol: "M ≠ 0",
		type: "非规格化数",
		value: "(-1)^S × 0.M × 2⁻¹²⁶",
		note: "无隐藏位 1.，阶固定 -126（渐进下溢）",
		accent: C.amber,
		bg: C.amberBg,
		dark: C.amberDark,
	},
	{
		id: "norm",
		eCol: "1 ≤ E ≤ 254",
		mCol: "任意 M",
		type: "规格化数",
		value: "(-1)^S × 1.M × 2^(E-127)",
		note: "隐含前导 1.，常规表示区间",
		accent: C.emerald,
		bg: C.emeraldBg,
		dark: C.emeraldDark,
	},
	{
		id: "inf",
		eCol: "E = 255 (全1)",
		mCol: "M = 0 (全0)",
		type: "±∞（无穷大）",
		value: "+∞: 0x7F800000 / -∞: 0xFF800000",
		note: "非零数除 0 或阶码上溢结果",
		accent: C.indigo,
		bg: C.indigoBg,
		dark: C.indigoDark,
	},
	{
		id: "nan",
		eCol: "E = 255 (全1)",
		mCol: "M ≠ 0",
		type: "NaN（非数）",
		value: "0/0、∞ - ∞、√(-1)",
		note: "非法运算标记，NaN != NaN",
		accent: C.rose,
		bg: C.roseBg,
		dark: C.roseDark,
	},
];

const EXAM_TRAPS = [
	{
		tag: "陷阱 1",
		title: "int 与 float 转换精度",
		body: "int 有 31 位数值位，float 仅 24 位有效尾数：int → float 超 2²⁴ (16777216) 可能舍入失真；int → double (53位) 完全无损。",
		accent: C.rose,
		bg: C.roseBg,
	},
	{
		tag: "陷阱 2",
		title: "非规格化数阶码是 -126",
		body: "E = 0 且 M ≠ 0 时，真值阶固定为 -126（不是 0-127=-127！），保证与最小规格化数 1.0×2⁻¹²⁶ 平滑衔接。",
		accent: C.amber,
		bg: C.amberBg,
	},
	{
		tag: "陷阱 3",
		title: "float → int 截断与溢出",
		body: "小数部分直接向零截断；若超出 [-2³¹, 2³¹-1] 则发生整数溢出。浮点加法不满足严格结合律 (a+b)+c ≠ a+(b+c)。",
		accent: C.indigo,
		bg: C.indigoBg,
	},
	{
		tag: "速记 4",
		title: "408 常考十六进制锚点",
		body: "1.0 = 0x3F800000 · -1.0 = 0xBF800000 · 0.5 = 0x3F000000 · -12.625 = 0xC14A0000 · +∞ = 0x7F800000",
		accent: C.emerald,
		bg: C.emeraldBg,
	},
];

const Chapter05Special408: React.FC<{ local: number }> = ({ local }) => {
	// Sequentially highlight each of the 5 special rows during 0..185, then all clean
	const activeRowIdx =
		local < 185 ? Math.min(4, Math.floor(local / 37)) : -1;

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 11,
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			{/* Special Values Table Card */}
			<div
				style={{
					backgroundColor: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 12,
					padding: "11px 14px",
					display: "flex",
					flexDirection: "column",
					gap: 6,
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						marginBottom: 2,
					}}
				>
					<span
						style={{
							fontSize: 14,
							fontWeight: 800,
							color: C.textPrimary,
						}}
					>
						IEEE 754 单精度特殊值全景表（按阶码 E 与尾数 M 分类）
					</span>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 700,
							color: C.textMuted,
						}}
					>
						Bias = 127 · 8位阶码 0..255
					</span>
				</div>

				{/* Header Row */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "135px 125px 135px 295px 1fr",
						gap: 8,
						padding: "5px 10px",
						borderRadius: 7,
						backgroundColor: C.cardAlt,
						fontSize: 11.5,
						fontWeight: 800,
						color: C.textSecondary,
					}}
				>
					<span>阶码 E (8位)</span>
					<span>尾数 M (23位)</span>
					<span>数值类型</span>
					<span>真值公式 / 机器数示例</span>
					<span>408 考点说明</span>
				</div>

				{/* 5 Data Rows */}
				{SPECIAL_ROWS.map((row, idx) => {
					const isHighlighted = activeRowIdx === idx;
					const rowOpacity = fadeIn(local, idx * 12, 14);
					const borderCol: string = isHighlighted ? row.accent : C.border;
					const bgCol: string = isHighlighted ? row.bg : C.bg;

					return (
						<div
							key={row.id}
							style={{
								display: "grid",
								gridTemplateColumns: "135px 125px 135px 295px 1fr",
								gap: 8,
								alignItems: "center",
								padding: "7px 10px",
								borderRadius: 8,
								backgroundColor: bgCol,
								border: `1.5px solid ${borderCol}`,
								opacity: rowOpacity,
							}}
						>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 12,
									fontWeight: 800,
									color: C.indigoDark,
								}}
							>
								{row.eCol}
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 12,
									fontWeight: 800,
									color: C.skyDark,
								}}
							>
								{row.mCol}
							</span>
							<span
								style={{
									fontSize: 12.5,
									fontWeight: 800,
									color: row.dark,
									backgroundColor: row.bg,
									padding: "2px 8px",
									borderRadius: 5,
									width: "fit-content",
								}}
							>
								{row.type}
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 12,
									fontWeight: 700,
									color: C.textPrimary,
								}}
							>
								{row.value}
							</span>
							<span
								style={{
									fontSize: 12,
									fontWeight: 600,
									color: C.textSecondary,
								}}
							>
								{row.note}
							</span>
						</div>
					);
				})}
			</div>

			{/* Bottom 4 Exam Trap Cards */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "repeat(4, 1fr)",
					gap: 10,
					flex: 1,
				}}
			>
				{EXAM_TRAPS.map((trap, idx) => {
					const cardOpacity = fadeIn(local, 140 + idx * 18, 16);
					const activeTrap = local >= 185 + idx * 24 && local < 209 + idx * 24;
					const borderCol: string = activeTrap ? trap.accent : C.border;

					return (
						<div
							key={trap.tag}
							style={{
								backgroundColor: C.card,
								border: `1.5px solid ${borderCol}`,
								borderRadius: 11,
								padding: "10px 12px",
								display: "flex",
								flexDirection: "column",
								gap: 5,
								opacity: cardOpacity,
							}}
						>
							<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
								<span
									style={{
										fontSize: 10.5,
										fontWeight: 800,
										color: trap.accent,
										backgroundColor: trap.bg,
										padding: "1px 6px",
										borderRadius: 5,
									}}
								>
									{trap.tag}
								</span>
								<span
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										color: C.textPrimary,
									}}
								>
									{trap.title}
								</span>
							</div>
							<p
								style={{
									margin: 0,
									fontSize: 11.5,
									fontWeight: 600,
									color: C.textSecondary,
									lineHeight: 1.45,
								}}
							>
								{trap.body}
							</p>
						</div>
					);
				})}
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION — 4-BAND AQUA BLOG 408 LAYOUT
// ============================================================================
export const CoIeee754FloatLesson: React.FC<CoIeee754FloatLessonProps> = ({
	lessonTitle = "IEEE 754 单精度浮点数表示与浮点加减运算",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	const chIdx = CHAPTERS.findIndex(
		(c) => frame >= c.frame && frame < c.frame + c.duration,
	);
	const safeIdx = chIdx === -1 ? CHAPTERS.length - 1 : chIdx;
	const ch = CHAPTERS[safeIdx];
	const local = Math.max(0, frame - ch.frame);
	const chProgress = clamp01(local / ch.duration);

	const sec = (frame / fps).toFixed(1);

	return (
		<AbsoluteFill
			style={{
				backgroundColor: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				padding: "14px 20px 12px",
				display: "flex",
				flexDirection: "column",
				gap: 9,
				boxSizing: "border-box",
			}}
		>
			{/* ==================================================================
			    BAND 1: TOP HEADER BAR
			    ================================================================== */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					height: 44,
					flexShrink: 0,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<span
						style={{
							padding: "3px 10px",
							borderRadius: 7,
							backgroundColor: C.indigoBg,
							border: `1.5px solid ${C.indigo}`,
							color: C.indigoDark,
							fontSize: 12,
							fontWeight: 800,
						}}
					>
						408 计组核心
					</span>
					<h1
						style={{
							margin: 0,
							fontSize: 20,
							fontWeight: 900,
							letterSpacing: "-0.01em",
							color: C.textPrimary,
						}}
					>
						{lessonTitle}
					</h1>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<div
						style={{
							padding: "4px 12px",
							borderRadius: 8,
							backgroundColor: ch.accentBg,
							border: `1px solid ${ch.accent}`,
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 800,
							color: C.textPrimary,
						}}
					>
						{ch.formula}
					</div>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 700,
							color: C.textMuted,
							minWidth: 58,
							textAlign: "right",
						}}
					>
						{sec}s / 48.0s
					</span>
				</div>
			</div>

			{/* ==================================================================
			    BAND 2: 5-CHAPTER NAVIGATION PILL BAR
			    ================================================================== */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "repeat(5, 1fr)",
					gap: 8,
					height: 36,
					flexShrink: 0,
				}}
			>
				{CHAPTERS.map((item, idx) => {
					const isActive = idx === safeIdx;
					const isPast = idx < safeIdx;
					const bg: string = isActive
						? item.accentBg
						: isPast
							? C.cardAlt
							: C.card;
					const borderCol: string = isActive ? item.accent : C.border;
					const txtCol: string = isActive
						? C.textPrimary
						: isPast
							? C.textSecondary
							: C.textMuted;

					return (
						<div
							key={item.id}
							style={{
								position: "relative",
								overflow: "hidden",
								borderRadius: 8,
								backgroundColor: bg,
								border: `1.5px solid ${borderCol}`,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								padding: "0 8px",
							}}
						>
							<span
								style={{
									fontSize: 11.5,
									fontWeight: isActive ? 800 : 600,
									color: txtCol,
									whiteSpace: "nowrap",
									overflow: "hidden",
									textOverflow: "ellipsis",
								}}
							>
								{item.label}
							</span>
							{isActive && (
								<div
									style={{
										position: "absolute",
										left: 0,
										bottom: 0,
										height: 3,
										width: `${chProgress * 100}%`,
										backgroundColor: item.accent,
									}}
								/>
							)}
						</div>
					);
				})}
			</div>

			{/* ==================================================================
			    BAND 3: MAIN VISUALIZATION STAGE
			    ================================================================== */}
			<div style={{ flex: 1, minHeight: 0 }}>
				{safeIdx === 0 && <Chapter01Format local={local} fps={fps} />}
				{safeIdx === 1 && <Chapter02Encode local={local} fps={fps} />}
				{safeIdx === 2 && <Chapter03AddAlign local={local} fps={fps} />}
				{safeIdx === 3 && <Chapter04NormRound local={local} fps={fps} />}
				{safeIdx === 4 && <Chapter05Special408 local={local} />}
			</div>

			{/* ==================================================================
			    BAND 4: BOTTOM 408 MNEMONIC FOOTER
			    ================================================================== */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					padding: "6px 14px",
					borderRadius: 8,
					backgroundColor: C.card,
					border: `1px solid ${C.border}`,
					height: 32,
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span
						style={{
							padding: "2px 7px",
							borderRadius: 5,
							backgroundColor: C.indigoBg,
							color: C.indigoDark,
							fontSize: 10.5,
							fontWeight: 800,
							flexShrink: 0,
						}}
					>
						408 考点口诀
					</span>
					<span
						style={{
							fontSize: 12,
							fontWeight: 600,
							color: C.textPrimary,
						}}
					>
						{ch.mnemonic}
					</span>
				</div>
				<div
					style={{
						fontSize: 11.5,
						fontWeight: 700,
						color: C.textMuted,
						fontFamily: FONT_MONO,
						whiteSpace: "nowrap",
					}}
				>
					Aqua Blog · 408 IEEE 754 Floating-Point
				</div>
			</div>
		</AbsoluteFill>
	);
};

export default CoIeee754FloatLesson;
