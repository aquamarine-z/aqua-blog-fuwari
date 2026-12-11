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
export const DURATION_IN_FRAMES = 1800;

export interface CnUdpChecksumLessonProps extends Record<string, unknown> {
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

	// 12B 伪首部 = Indigo
	indigo: "#6366F1",
	indigoDark: "#4338CA",
	indigoBg: "#EEF2FF",

	// 8B UDP 首部 = Sky
	sky: "#0284C7",
	skyDark: "#0369A1",
	skyBg: "#E0F2FE",

	// 数据部分、补0字节与进位回卷 = Amber
	amber: "#D97706",
	amberDark: "#B45309",
	amberBg: "#FEF3C7",

	// 按位取反得校验和 / 接收端全1通过 = Emerald
	emerald: "#059669",
	emeraldDark: "#047857",
	emeraldBg: "#D1FAE5",

	// 最高位溢出进位 / 差错丢弃 = Rose
	rose: "#E11D48",
	roseDark: "#BE123C",
	roseBg: "#FFE4E6",
} as const;

const FONT_SANS =
	"'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_MONO = "'Noto Sans Mono CJK SC', ui-monospace, monospace";

const easeOutCubic = Easing.out(Easing.cubic);
const easeInOutCubic = Easing.inOut(Easing.cubic);

// ============================================================================
// 5 CHAPTERS — 1800 FRAMES TOTAL (60.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "pseudo-header-scope",
		num: "01",
		label: "01 UDP 伪首部与校验范围",
		frame: 0,
		duration: 330,
		description:
			"UDP 校验和覆盖 12B 临时伪首部 + 8B UDP 首部（校验和先置 0）+ 数据部分（奇数字节末尾临时补 0x00）",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "校验范围 = 12B 伪首部 + 8B UDP首部 + 数据(+0x00补齐)",
		mnemonic:
			"伪首部(12B)与补0字节仅在计算校验和时临时添加，既不向下传送也不向上递交",
	},
	{
		id: "ones-complement-wrap",
		num: "02",
		label: "02 16位分组与反码求和（进位回卷）",
		frame: 330,
		duration: 480,
		description:
			"按 16 位二进制反码相加：0x9913 + 0x890E = 0x12221，最高位溢出进位 1 回卷至最低位得 0x2222",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "0x9913 + 0x890E = 0x12221  ⇒  0x2221 + 1 = 0x2222",
		mnemonic:
			"二进制反码求和核心规则：最高位若产生进位 1，必须循环回卷加到最低位（End-Around Carry）",
	},
	{
		id: "accumulate-and-invert",
		num: "03",
		label: "03 累加后续字并按位取反得 Checksum",
		frame: 810,
		duration: 390,
		description:
			"继续累加 Word 3 (0x6666) 得 0x8888，再按位取反（0↔1）得校验和 0x7777 并填入 UDP 首部校验和字段",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "0x2222 + 0x6666 = 0x8888  ⇒  ~0x8888 = 0x7777",
		mnemonic:
			"全部 16 位字反码累加完毕后，对最终和按位取反即得 UDP 校验和，填入首部后剥离伪首部发送",
	},
	{
		id: "receiver-verification",
		num: "04",
		label: "04 接收端校验：全 1 通过 vs 非全 1 丢弃",
		frame: 1200,
		duration: 330,
		description:
			"接收端重加伪首部并将所有 16 位字连同 Checksum 相加：结果为全 1 (0xFFFF) 通过，含 0 位则检出差错丢弃",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "无错: 0x8888 + 0x7777 = 0xFFFF(全1) ✓  |  出错: 0xFFFD ✗",
		mnemonic:
			"接收端连同校验和一起做反码求和：结果全 1 表示无差错交付上层，非全 1 说明出错直接丢弃",
	},
	{
		id: "exam-traps-summary",
		num: "05",
		label: "05 408 必考陷阱总结",
		frame: 1530,
		duration: 270,
		description:
			"聚焦 408 传输层高频选择题陷阱：UDP vs IP 校验范围、伪首部生命周期、全 0 与全 1 编码区分、协议号 17",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "全0 = 未计算  ·  算得全0填 0xFFFF  ·  UDP 协议号 = 17",
		mnemonic:
			"IP只检首部，UDP首部数据全检；校验和全0代表未启用，若真算得全0须改填全1 (0xFFFF)",
	},
];

// ============================================================================
// VERIFIED 16-BIT ARITHMETIC CONSTANTS
// 0x9913 (39187) + 0x890E (35086) = 0x12221 (74273 = 65536 + 8737)
// Wrap-around: 0x2221 + 1 = 0x2222 (8738)
// + 0x6666 (26214) = 0x8888 (34952)
// ~0x8888 = 0x7777 (30583)
// Receiver OK:  0x8888 + 0x7777 = 0xFFFF (65535)
// Receiver ERR: Word 3 bit-1 flips 0x6666 -> 0x6664 => 0x2222 + 0x6664 = 0x8886 => 0x8886 + 0x7777 = 0xFFFD
// ============================================================================
const BITS = {
	w1: "1001100100010011", // 0x9913
	w2: "1000100100001110", // 0x890E
	rawSum: "0010001000100001", // 0x2221 (with MSB carry = 1)
	carryOne: "0000000000000001", // 0x0001
	wrapped: "0010001000100010", // 0x2222
	w3: "0110011001100110", // 0x6666
	sum3: "1000100010001000", // 0x8888
	checksum: "0111011101110111", // 0x7777
	allOnes: "1111111111111111", // 0xFFFF
	w3Err: "0110011001100100", // 0x6664 (bit 1 flipped 1->0)
	sum3Err: "1000100010000110", // 0x8886
	rxErr: "1111111111111101", // 0xFFFD
} as const;

// ============================================================================
// SHARED UI PRIMITIVES
// ============================================================================
function formatTime(frame: number): string {
	const totalSeconds = Math.floor(frame / VIDEO_FPS);
	const mins = Math.floor(totalSeconds / 60);
	const secs = totalSeconds % 60;
	return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function clamp01(v: number): number {
	return Math.max(0, Math.min(1, v));
}

function Badge({
	text,
	color,
	bg,
	borderColor,
	mono = false,
	size = 11.5,
}: {
	text: string;
	color: string;
	bg: string;
	borderColor?: string;
	mono?: boolean;
	size?: number;
}) {
	return (
		<span
			style={{
				display: "inline-flex",
				alignItems: "center",
				padding: "3px 9px",
				borderRadius: 999,
				background: bg,
				border: `1px solid ${borderColor ?? `${color}45`}`,
				color,
				fontSize: size,
				fontWeight: 800,
				fontFamily: mono ? FONT_MONO : FONT_SANS,
				whiteSpace: "nowrap",
				flexShrink: 0,
				lineHeight: 1.25,
			}}
		>
			{text}
		</span>
	);
}

const SCRATCH_PAPER_STYLE: React.CSSProperties = {
	backgroundColor: "#FFFDF9",
	backgroundImage:
		"linear-gradient(to right, rgba(148, 163, 184, 0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.09) 1px, transparent 1px)",
	backgroundSize: "24px 24px",
};

/**
 * Renders a 16-bit binary word as crisp, bare, aligned monospaced typography
 * in 4 nibble groups (e.g., 1001  1001  0001  0011) with zero per-bit boxes.
 */
function BitRow16({
	bits,
	accent,
	highlightIndices,
	highlightColor = C.rose,
	underlineHighlight = false,
	dimIndices,
	revealedNibbles = 4, // 0..4 from right to left (0=none, 1=LSB nibble, 4=all)
	cellW = 26,
	cellH = 34,
	bitGap = 2,
	nibbleGap = 20,
	fontSize = 24,
	fontWeight = 800,
}: {
	bits: string;
	accent: string;
	highlightIndices?: Set<number>;
	highlightColor?: string;
	underlineHighlight?: boolean;
	dimIndices?: Set<number>;
	revealedNibbles?: number;
	cellW?: number;
	cellH?: number;
	bitGap?: number;
	nibbleGap?: number;
	fontSize?: number;
	fontWeight?: number;
}) {
	const nibbles = [0, 1, 2, 3];
	return (
		<div style={{ display: "flex", alignItems: "center", gap: nibbleGap }}>
			{nibbles.map((nIdx) => {
				// nIdx: 0 = MSB (bits 0..3), 3 = LSB (bits 12..15)
				// revealedNibbles counts from LSB (nIdx 3 first)
				const fromRight = 3 - nIdx;
				const isVisible = fromRight < revealedNibbles;
				return (
					<div
						key={nIdx}
						style={{
							display: "flex",
							gap: bitGap,
							opacity: isVisible ? 1 : 0.08,
							transform: isVisible ? "translateY(0px)" : "translateY(4px)",
						}}
					>
						{[0, 1, 2, 3].map((bOffset) => {
							const bitIdx = nIdx * 4 + bOffset;
							const ch = bits[bitIdx] ?? "0";
							const isHL = highlightIndices?.has(bitIdx) ?? false;
							const isDim = dimIndices?.has(bitIdx) ?? false;
							const fg = isHL
								? highlightColor
								: isDim
									? "#CBD5E1"
									: accent;
							return (
								<span
									key={bitIdx}
									style={{
										width: cellW,
										height: cellH,
										display: "inline-flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: FONT_MONO,
										fontSize,
										fontWeight: isHL ? 900 : isDim ? 500 : fontWeight,
										color: fg,
										lineHeight: 1,
										fontVariantNumeric: "tabular-nums",
										borderBottom:
											isHL && underlineHighlight
												? `2.5px solid ${highlightColor}`
												: "2.5px solid transparent",
										boxSizing: "border-box",
									}}
								>
									{ch}
								</span>
							);
						})}
					</div>
				);
			})}
		</div>
	);
}

// ============================================================================
// CHAPTER 01: UDP 伪首部与校验范围 (0..330, 11.0s)
// ============================================================================
function Chapter01PseudoHeader({ localFrame }: { localFrame: number }) {
	const { fps } = useVideoConfig();

	const pseudoIn = spring({
		frame: localFrame - 8,
		fps,
		config: { damping: 18, stiffness: 120 },
	});
	const headerIn = spring({
		frame: localFrame - 75,
		fps,
		config: { damping: 18, stiffness: 120 },
	});
	const dataIn = spring({
		frame: localFrame - 145,
		fps,
		config: { damping: 18, stiffness: 120 },
	});
	const sliceIn = spring({
		frame: localFrame - 220,
		fps,
		config: { damping: 18, stiffness: 120 },
	});

	// Active spotlight phase
	const activePhase =
		localFrame < 95 ? 0 : localFrame < 175 ? 1 : localFrame < 245 ? 2 : 3;

	const checksumPulse =
		0.5 + 0.5 * Math.sin(((localFrame - 95) / 14) * Math.PI);

	const fieldBox = (
		label: string,
		sub: string,
		flex: number,
		color: string,
		bg: string,
		dashed = false,
		extraStyle?: React.CSSProperties,
	) => (
		<div
			style={{
				flex,
				height: 50,
				borderRadius: 8,
				background: bg,
				border: `1.5px ${dashed ? "dashed" : "solid"} ${color}`,
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				padding: "0 8px",
				boxSizing: "border-box",
				...extraStyle,
			}}
		>
			<div
				style={{
					fontSize: 13.5,
					fontWeight: 800,
					color: C.textPrimary,
					lineHeight: 1.2,
				}}
			>
				{label}
			</div>
			<div
				style={{
					fontSize: 11,
					fontWeight: 700,
					fontFamily: FONT_MONO,
					color,
					lineHeight: 1.2,
					marginTop: 2,
				}}
			>
				{sub}
			</div>
		</div>
	);

	return (
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				gap: 18,
				boxSizing: "border-box",
			}}
		>
			{/* LEFT: 32-bit Wide Packet Structure Diagram */}
			<div
				style={{
					flex: 1.38,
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
				{/* Header & 32-bit Bit Ruler */}
				<div>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 8,
						}}
					>
						<div
							style={{
								fontSize: 15,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							UDP 校验和覆盖结构图（每行 32 bit = 4 字节）
						</div>
						<Badge
							text="按 16 位切分参与反码求和"
							color={C.indigo}
							bg={C.indigoBg}
						/>
					</div>

					{/* Bit ruler */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							marginLeft: 96,
							marginBottom: 6,
							fontFamily: FONT_MONO,
							fontSize: 11,
							fontWeight: 700,
							color: C.textMuted,
						}}
					>
						<div
							style={{
								flex: 1,
								textAlign: "center",
								borderBottom: `1.5px solid ${C.borderStrong}`,
								paddingBottom: 2,
								marginRight: 4,
							}}
						>
							0 ─────── 16 bit (2B) ─────── 15
						</div>
						<div
							style={{
								flex: 1,
								textAlign: "center",
								borderBottom: `1.5px solid ${C.borderStrong}`,
								paddingBottom: 2,
								marginLeft: 4,
							}}
						>
							16 ─────── 16 bit (2B) ─────── 31
						</div>
					</div>
				</div>

				{/* 3 Stacked Packet Regions */}
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: 10,
						flex: 1,
						justifyContent: "center",
					}}
				>
					{/* 1. 12B Pseudo-Header (Indigo, Dashed) */}
					<div
						style={{
							display: "flex",
							alignItems: "stretch",
							gap: 10,
							opacity: clamp01(pseudoIn),
							transform: `translateY(${(1 - clamp01(pseudoIn)) * 12}px)`,
						}}
					>
						<div
							style={{
								width: 86,
								borderRadius: 10,
								background: activePhase === 0 ? C.indigo : C.indigoBg,
								border: `1.5px dashed ${C.indigo}`,
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								padding: 6,
								boxSizing: "border-box",
								flexShrink: 0,
							}}
						>
							<div
								style={{
									fontSize: 13,
									fontWeight: 900,
									color: activePhase === 0 ? "#FFFFFF" : C.indigoDark,
								}}
							>
								伪首部
							</div>
							<div
								style={{
									fontSize: 11.5,
									fontWeight: 800,
									fontFamily: FONT_MONO,
									color: activePhase === 0 ? "#E0E7FF" : C.indigo,
									marginTop: 2,
								}}
							>
								12 字节
							</div>
							<div
								style={{
									fontSize: 10,
									fontWeight: 700,
									color: activePhase === 0 ? "#C7D2FE" : C.indigo,
									marginTop: 4,
									textAlign: "center",
								}}
							>
								临时 · 不发送
							</div>
						</div>

						<div
							style={{
								flex: 1,
								display: "flex",
								flexDirection: "column",
								gap: 6,
								padding: 7,
								borderRadius: 10,
								border: `2px dashed ${activePhase === 0 ? C.indigo : `${C.indigo}70`}`,
								background:
									activePhase === 0 ? `${C.indigoBg}` : `${C.indigoBg}66`,
							}}
						>
							<div style={{ display: "flex", gap: 6 }}>
								{fieldBox("源 IP 地址", "4 字节 (32 bit)", 4, C.indigo, "#FFFFFF", true)}
							</div>
							<div style={{ display: "flex", gap: 6 }}>
								{fieldBox("目的 IP 地址", "4 字节 (32 bit)", 4, C.indigo, "#FFFFFF", true)}
							</div>
							<div style={{ display: "flex", gap: 6 }}>
								{fieldBox("全 0", "1B (0x00)", 1, C.indigo, "#FFFFFF", true)}
								{fieldBox("协议字段", "1B (= 17)", 1, C.indigoDark, C.indigoBg, true)}
								{fieldBox("UDP 长度", "2 字节 (首部+数据)", 2, C.indigo, "#FFFFFF", true)}
							</div>
						</div>
					</div>

					{/* 2. 8B UDP Header (Sky, Solid) */}
					<div
						style={{
							display: "flex",
							alignItems: "stretch",
							gap: 10,
							opacity: clamp01(headerIn),
							transform: `translateY(${(1 - clamp01(headerIn)) * 12}px)`,
						}}
					>
						<div
							style={{
								width: 86,
								borderRadius: 10,
								background: activePhase === 1 ? C.sky : C.skyBg,
								border: `1.5px solid ${C.sky}`,
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								padding: 6,
								boxSizing: "border-box",
								flexShrink: 0,
							}}
						>
							<div
								style={{
									fontSize: 13,
									fontWeight: 900,
									color: activePhase === 1 ? "#FFFFFF" : C.skyDark,
								}}
							>
								UDP 首部
							</div>
							<div
								style={{
									fontSize: 11.5,
									fontWeight: 800,
									fontFamily: FONT_MONO,
									color: activePhase === 1 ? "#E0F2FE" : C.sky,
									marginTop: 2,
								}}
							>
								8 字节
							</div>
							<div
								style={{
									fontSize: 10,
									fontWeight: 700,
									color: activePhase === 1 ? "#BAE6FD" : C.sky,
									marginTop: 4,
								}}
							>
								固定长度
							</div>
						</div>

						<div
							style={{
								flex: 1,
								display: "flex",
								flexDirection: "column",
								gap: 6,
								padding: 7,
								borderRadius: 10,
								border: `2px solid ${activePhase === 1 ? C.sky : `${C.sky}75`}`,
								background: activePhase === 1 ? C.skyBg : `${C.skyBg}66`,
							}}
						>
							<div style={{ display: "flex", gap: 6 }}>
								{fieldBox("源端口号", "2 字节 (16 bit)", 2, C.sky, "#FFFFFF")}
								{fieldBox("目的端口号", "2 字节 (16 bit)", 2, C.sky, "#FFFFFF")}
							</div>
							<div style={{ display: "flex", gap: 6 }}>
								{fieldBox("UDP 长度", "2 字节 (≥ 8B)", 2, C.sky, "#FFFFFF")}
								{fieldBox(
									"校验和 (Checksum)",
									"计算前先填 0x0000",
									2,
									activePhase === 1 ? C.rose : C.skyDark,
									activePhase === 1 ? C.roseBg : "#FFFFFF",
									false,
									{
										boxShadow:
											activePhase === 1
												? `0 0 0 ${2 + checksumPulse * 2}px ${C.rose}35`
												: undefined,
									},
								)}
							</div>
						</div>
					</div>

					{/* 3. Data + Optional 0x00 Padding (Amber) */}
					<div
						style={{
							display: "flex",
							alignItems: "stretch",
							gap: 10,
							opacity: clamp01(dataIn),
							transform: `translateY(${(1 - clamp01(dataIn)) * 12}px)`,
						}}
					>
						<div
							style={{
								width: 86,
								borderRadius: 10,
								background: activePhase === 2 ? C.amber : C.amberBg,
								border: `1.5px solid ${C.amber}`,
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								padding: 6,
								boxSizing: "border-box",
								flexShrink: 0,
							}}
						>
							<div
								style={{
									fontSize: 13,
									fontWeight: 900,
									color: activePhase === 2 ? "#FFFFFF" : C.amberDark,
								}}
							>
								数据部分
							</div>
							<div
								style={{
									fontSize: 11,
									fontWeight: 800,
									fontFamily: FONT_MONO,
									color: activePhase === 2 ? "#FEF3C7" : C.amber,
									marginTop: 2,
								}}
							>
								N 字节
							</div>
						</div>

						<div
							style={{
								flex: 1,
								display: "flex",
								gap: 6,
								padding: 7,
								borderRadius: 10,
								border: `2px solid ${activePhase === 2 ? C.amber : `${C.amber}75`}`,
								background: activePhase === 2 ? C.amberBg : `${C.amberBg}66`,
							}}
						>
							{fieldBox(
								"应用层数据 (Payload)",
								"任意长度字节流",
								3,
								C.amber,
								"#FFFFFF",
							)}
							{fieldBox(
								"补全 0 字节",
								"0x00 · 奇数时临时补",
								1.35,
								C.amberDark,
								C.amberBg,
								true,
							)}
						</div>
					</div>
				</div>
			</div>

			{/* RIGHT: Key Rules & 16-bit Slicing Explanation */}
			<div
				style={{
					flex: 0.92,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				{/* Card 1: Why Pseudo-Header */}
				<div
					style={{
						background: activePhase === 0 ? C.indigoBg : C.card,
						border: `1.5px solid ${activePhase === 0 ? C.indigo : C.border}`,
						borderRadius: 12,
						padding: "13px 15px",
						opacity: clamp01(pseudoIn),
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
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.indigoDark,
							}}
						>
							① 为什么要加 12B 伪首部？
						</span>
						<Badge text="跨层防错投" color={C.indigo} bg="#FFFFFF" />
					</div>
					<div
						style={{
							fontSize: 12.5,
							lineHeight: 1.55,
							color: C.textSecondary,
							fontWeight: 600,
						}}
					>
						把 IP 层的 <strong style={{ color: C.textPrimary }}>源/目的 IP</strong>{" "}
						和 <strong style={{ color: C.indigoDark }}>协议号 17</strong>{" "}
						纳入校验，既检验 UDP 首部与数据，又防止分组被 IP 层误投递到错误主机。
						<span style={{ color: C.indigoDark, fontWeight: 800 }}>
							计算完立即剥离，绝不发送！
						</span>
					</div>
				</div>

				{/* Card 2: UDP Header & Checksum=0 */}
				<div
					style={{
						background: activePhase === 1 ? C.skyBg : C.card,
						border: `1.5px solid ${activePhase === 1 ? C.sky : C.border}`,
						borderRadius: 12,
						padding: "13px 15px",
						opacity: clamp01(headerIn),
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
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.skyDark,
							}}
						>
							② 8B UDP 首部与置 0 准备
						</span>
						<Badge text="校验和先置 0" color={C.sky} bg="#FFFFFF" mono />
					</div>
					<div
						style={{
							fontSize: 12.5,
							lineHeight: 1.55,
							color: C.textSecondary,
							fontWeight: 600,
						}}
					>
						UDP 首部仅 4 个 16 位字段（共 8B）。发送方计算前必须先把{" "}
						<strong style={{ color: C.rose, fontFamily: FONT_MONO }}>
							校验和字段填 0x0000
						</strong>
						，再将整块内容按 16 位分组求和。
					</div>
				</div>

				{/* Card 3: Odd Byte Padding */}
				<div
					style={{
						background: activePhase === 2 ? C.amberBg : C.card,
						border: `1.5px solid ${activePhase === 2 ? C.amber : C.border}`,
						borderRadius: 12,
						padding: "13px 15px",
						opacity: clamp01(dataIn),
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
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.amberDark,
							}}
						>
							③ 数据奇数字节补 0 规则
						</span>
						<Badge text="仅计算 · 不发送" color={C.amber} bg="#FFFFFF" />
					</div>
					<div
						style={{
							fontSize: 12.5,
							lineHeight: 1.55,
							color: C.textSecondary,
							fontWeight: 600,
						}}
					>
						若数据部分字节数为奇数，在末尾临时补{" "}
						<strong style={{ color: C.amberDark, fontFamily: FONT_MONO }}>
							1 个全 0 字节 (0x00)
						</strong>{" "}
						以凑成 16 位整数倍；该补 0 字节不计入 UDP 长度，也不发送。
					</div>
				</div>

				{/* Card 4: Next Step Preview (3 Representative 16-bit Words) */}
				<div
					style={{
						flex: 1,
						background: activePhase === 3 ? C.emeraldBg : C.cardAlt,
						border: `1.5px solid ${activePhase === 3 ? C.emerald : C.border}`,
						borderRadius: 12,
						padding: "12px 15px",
						opacity: clamp01(sliceIn),
						display: "flex",
						flexDirection: "column",
						justifyContent: "center",
						gap: 6,
					}}
				>
					<div
						style={{
							fontSize: 13,
							fontWeight: 800,
							color: C.emeraldDark,
						}}
					>
						即将演示：经典 3 个 16 位字反码逐位演练
					</div>
					<div
						style={{
							display: "flex",
							gap: 8,
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 800,
						}}
					>
						<span
							style={{
								padding: "4px 8px",
								borderRadius: 6,
								background: "#FFFFFF",
								border: `1px solid ${C.indigo}55`,
								color: C.indigoDark,
							}}
						>
							W1: 0x9913
						</span>
						<span
							style={{
								padding: "4px 8px",
								borderRadius: 6,
								background: "#FFFFFF",
								border: `1px solid ${C.sky}55`,
								color: C.skyDark,
							}}
						>
							W2: 0x890E
						</span>
						<span
							style={{
								padding: "4px 8px",
								borderRadius: 6,
								background: "#FFFFFF",
								border: `1px solid ${C.amber}55`,
								color: C.amberDark,
							}}
						>
							W3: 0x6666
						</span>
					</div>
				</div>
			</div>
		</div>
	);
}

// ============================================================================
// CHAPTER 02: 16位分组与反码求和（进位回卷） (330..810, 16.0s)
// ============================================================================
function Chapter02WrapAround({ localFrame }: { localFrame: number }) {
	const { fps } = useVideoConfig();

	// Phases inside 480 frames:
	// 0..75: Word 1 & Word 2 appear
	// 75..210: Nibble-by-nibble addition right-to-left (nibble 0 -> 1 -> 2 -> 3 + MSB carry 1)
	// 210..350: End-around carry arc animates from MSB Rose 1 to LSB +1
	// 350..480: Final wrapped sum 0x2222 appears & locks in
	const w1In = spring({ frame: localFrame - 5, fps, config: { damping: 18, stiffness: 120 } });
	const w2In = spring({ frame: localFrame - 30, fps, config: { damping: 18, stiffness: 120 } });

	const revealedNibbles =
		localFrame < 80
			? 0
			: localFrame < 110
				? 1
				: localFrame < 140
					? 2
					: localFrame < 170
						? 3
						: 4;

	const msbCarryIn = spring({
		frame: localFrame - 185,
		fps,
		config: { damping: 14, stiffness: 140 },
	});

	const arcProgress = interpolate(localFrame, [220, 325], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	const plusOneIn = spring({
		frame: localFrame - 320,
		fps,
		config: { damping: 16, stiffness: 130 },
	});

	const wrappedIn = spring({
		frame: localFrame - 360,
		fps,
		config: { damping: 16, stiffness: 130 },
	});

	// Quadratic Bezier point for traveling carry orb:
	// Label col = 140px (MSB circle right-aligned, center x=123), gap = 16px,
	// BitRow16 = 4*(4*26+3*2) + 3*20 = 500px (x=156..656, LSB center x=643)
	const t = arcProgress;
	const p0 = { x: 123, y: 10 };
	const p1 = { x: 383, y: 72 };
	const p2 = { x: 643, y: 18 };
	const orbX = (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x;
	const orbY = (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y;

	// Highlight changed LSB bits (indices 14 and 15: 01 -> 10) in wrapped result
	const changedLsb = new Set<number>([14, 15]);
	const plusOneLsb = new Set<number>([15]);

	const stepStatus =
		localFrame < 80
			? "步骤 1：对齐两个 16 位二进制字（按 4 位半字节分组）"
			: localFrame < 215
				? "步骤 2：从低位到高位逐位相加，最高位产生溢出进位 1！"
				: localFrame < 355
					? "步骤 3：循环进位（回卷）—— 将最高位进位 1 加到最低位！"
					: "步骤 4：回卷完成！0x2221 + 1 = 0x2222 (0010 0010 0010 0010)";

	return (
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				gap: 18,
				boxSizing: "border-box",
			}}
		>
			{/* LEFT: 16-bit Binary Addition & Wrap-Around Workbench (Scratch-Paper Arithmetic) */}
			<div
				style={{
					flex: 1.55,
					...SCRATCH_PAPER_STYLE,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
					position: "relative",
				}}
			>
				{/* Top Step Banner */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						paddingBottom: 8,
						borderBottom: `1px solid ${C.border}`,
					}}
				>
					<span
						style={{
							fontSize: 14,
							fontWeight: 800,
							color: localFrame >= 185 && localFrame < 355 ? C.rose : C.textPrimary,
						}}
					>
						{stepStatus}
					</span>
					<Badge
						text="16-bit 1's Complement"
						color={C.amber}
						bg={C.amberBg}
						mono
					/>
				</div>

				{/* Bit Column Headers (pixel-aligned with 140px label + 16px gap + 4×110px nibbles @ 20px gap) */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						paddingLeft: 156,
						gap: 20,
						fontFamily: FONT_MONO,
						fontSize: 10.5,
						fontWeight: 700,
						color: C.textMuted,
						marginTop: 6,
					}}
				>
					{["Bit 15..12 (高位)", "Bit 11..8", "Bit 7..4", "Bit 3..0 (低位)"].map(
						(lbl) => (
							<div
								key={lbl}
								style={{
									width: 26 * 4 + 2 * 3,
									textAlign: "center",
								}}
							>
								{lbl}
							</div>
						),
					)}
				</div>

				{/* Main Bit Rows Stack */}
				<div
					style={{
						flex: 1,
						display: "flex",
						flexDirection: "column",
						justifyContent: "center",
						gap: 8,
						position: "relative",
					}}
				>
					{/* Row 1: Word 1 */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 16,
							opacity: clamp01(w1In),
							transform: `translateX(${(1 - clamp01(w1In)) * -14}px)`,
						}}
					>
						<div
							style={{
								width: 140,
								textAlign: "right",
								flexShrink: 0,
							}}
						>
							<div
								style={{
									fontSize: 13,
									fontWeight: 800,
									color: C.indigoDark,
								}}
							>
								Word 1
							</div>
							<div
								style={{
									fontSize: 11.5,
									fontWeight: 700,
									fontFamily: FONT_MONO,
									color: C.indigo,
								}}
							>
								0x9913
							</div>
						</div>
						<BitRow16 bits={BITS.w1} accent={C.indigoDark} />
					</div>

					{/* Row 2: + Word 2 */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 16,
							opacity: clamp01(w2In),
							transform: `translateX(${(1 - clamp01(w2In)) * -14}px)`,
						}}
					>
						<div
							style={{
								width: 140,
								textAlign: "right",
								flexShrink: 0,
								display: "flex",
								alignItems: "center",
								justifyContent: "flex-end",
								gap: 8,
							}}
						>
							<span
								style={{
									fontSize: 20,
									fontWeight: 900,
									fontFamily: FONT_MONO,
									color: C.sky,
								}}
							>
								+
							</span>
							<div>
								<div
									style={{
										fontSize: 13,
										fontWeight: 800,
										color: C.skyDark,
									}}
								>
									Word 2
								</div>
								<div
									style={{
										fontSize: 11.5,
										fontWeight: 700,
										fontFamily: FONT_MONO,
										color: C.sky,
									}}
								>
									0x890E
								</div>
							</div>
						</div>
						<BitRow16 bits={BITS.w2} accent={C.skyDark} />
					</div>

					{/* Horizontal Addition Bar */}
					<div
						style={{
							marginLeft: 104,
							width: 552,
							borderBottom: "1.5px solid #334155",
						}}
					/>

					{/* Row 3: Raw 17-bit Sum (MSB Carry 1 in Rose circle + 0x2221) */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 16,
						}}
					>
						<div
							style={{
								width: 140,
								display: "flex",
								alignItems: "center",
								justifyContent: "flex-end",
								gap: 10,
								flexShrink: 0,
							}}
						>
							<div style={{ textAlign: "right" }}>
								<div
									style={{
										fontSize: 12,
										fontWeight: 800,
										color: C.textSecondary,
									}}
								>
									原始和
								</div>
								<div
									style={{
										fontSize: 11,
										fontWeight: 700,
										fontFamily: FONT_MONO,
										color: C.rose,
									}}
								>
									{revealedNibbles === 4 ? "0x12221" : "计算中..."}
								</div>
							</div>

							{/* MSB Overflow Carry Bit (1) — subtle circular highlight ONLY on overflow carry */}
							<div
								style={{
									width: 34,
									height: 34,
									borderRadius: "50%",
									background: C.roseBg,
									border: `2px solid ${C.rose}`,
									color: C.rose,
									fontFamily: FONT_MONO,
									fontSize: 22,
									fontWeight: 900,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									opacity: clamp01(msbCarryIn),
									transform: `scale(${0.6 + 0.4 * clamp01(msbCarryIn)})`,
									boxSizing: "border-box",
								}}
							>
								1
							</div>
						</div>

						<BitRow16
							bits={BITS.rawSum}
							accent={C.textPrimary}
							revealedNibbles={revealedNibbles}
						/>
					</div>

					{/* SVG End-Around Carry Arc Connector */}
					<div style={{ height: 54, position: "relative", width: "100%" }}>
						<svg
							width="700"
							height="66"
							viewBox="0 0 700 66"
							style={{
								position: "absolute",
								top: -6,
								left: 0,
								overflow: "visible",
								opacity: localFrame >= 215 ? 1 : 0,
							}}
						>
							<defs>
								<marker
									id="carryArrow"
									viewBox="0 0 10 10"
									refX="8"
									refY="5"
									markerWidth="6"
									markerHeight="6"
									orient="auto"
								>
									<path d="M 0 1 L 10 5 L 0 9 z" fill={C.rose} />
								</marker>
							</defs>
							{/* Dashed guide */}
							<path
								d="M 123 10 Q 383 72 643 18"
								fill="none"
								stroke={`${C.rose}35`}
								strokeWidth="2.5"
								strokeDasharray="6 5"
							/>
							{/* Animated solid arc */}
							<path
								d="M 123 10 Q 383 72 643 18"
								fill="none"
								stroke={C.rose}
								strokeWidth="3.5"
								strokeLinecap="round"
								pathLength={100}
								strokeDasharray="100"
								strokeDashoffset={100 * (1 - arcProgress)}
								markerEnd={arcProgress > 0.92 ? "url(#carryArrow)" : undefined}
							/>
							{/* Label pill along arc */}
							{arcProgress > 0.2 && (
								<g opacity={clamp01((arcProgress - 0.2) * 2.5)}>
									<rect
										x="285"
										y="28"
										width="196"
										height="24"
										rx="12"
										fill={C.roseBg}
										stroke={C.rose}
										strokeWidth="1.5"
									/>
									<text
										x="383"
										y="44"
										textAnchor="middle"
										fontSize="12"
										fontWeight="800"
										fontFamily={FONT_SANS}
										fill={C.roseDark}
									>
										最高位进位 1 回卷至最低位 (+1)
									</text>
								</g>
							)}
							{/* Traveling glowing carry orb */}
							{arcProgress > 0 && arcProgress < 1 && (
								<g transform={`translate(${orbX}, ${orbY})`}>
									<circle r="13" fill={C.rose} />
									<text
										y="5"
										textAnchor="middle"
										fontSize="13"
										fontWeight="900"
										fontFamily={FONT_MONO}
										fill="#FFFFFF"
									>
										+1
									</text>
								</g>
							)}
						</svg>
					</div>

					{/* Row 4: + 0000 0000 0000 0001 */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 16,
							opacity: clamp01(plusOneIn),
							transform: `translateY(${(1 - clamp01(plusOneIn)) * 10}px)`,
						}}
					>
						<div
							style={{
								width: 140,
								textAlign: "right",
								flexShrink: 0,
								display: "flex",
								alignItems: "center",
								justifyContent: "flex-end",
								gap: 8,
							}}
						>
							<span
								style={{
									fontSize: 18,
									fontWeight: 900,
									fontFamily: FONT_MONO,
									color: C.rose,
								}}
							>
								+
							</span>
							<div>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										color: C.roseDark,
									}}
								>
									回卷进位
								</div>
								<div
									style={{
										fontSize: 11,
										fontWeight: 700,
										fontFamily: FONT_MONO,
										color: C.rose,
									}}
								>
									0x0001
								</div>
							</div>
						</div>
						<BitRow16
							bits={BITS.carryOne}
							accent={C.textMuted}
							highlightIndices={plusOneLsb}
							highlightColor={C.rose}
							dimIndices={new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])}
						/>
					</div>

					{/* Horizontal Addition Bar 2 */}
					<div
						style={{
							marginLeft: 104,
							width: 552,
							borderBottom: "1.5px solid #334155",
							opacity: clamp01(wrappedIn),
						}}
					/>

					{/* Row 5: Wrapped Sum = 0x2222 */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 16,
							opacity: clamp01(wrappedIn),
							transform: `translateY(${(1 - clamp01(wrappedIn)) * 10}px)`,
						}}
					>
						<div
							style={{
								width: 140,
								textAlign: "right",
								flexShrink: 0,
							}}
						>
							<div
								style={{
									fontSize: 13,
									fontWeight: 900,
									color: C.textPrimary,
								}}
							>
								反码部分和
							</div>
							<div
								style={{
									fontSize: 12,
									fontWeight: 800,
									fontFamily: FONT_MONO,
									color: C.amberDark,
								}}
							>
								0x2222
							</div>
						</div>
						<BitRow16
							bits={BITS.wrapped}
							accent={C.textPrimary}
							highlightIndices={changedLsb}
							highlightColor={C.emerald}
							underlineHighlight
						/>
					</div>
				</div>
			</div>

			{/* RIGHT: Arithmetic Verification & 408 Principle */}
			<div
				style={{
					flex: 0.72,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				{/* Hex & Decimal Verification Card */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "14px 16px",
						display: "flex",
						flexDirection: "column",
						gap: 9,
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
							十六进制与十进制验算
						</span>
						<Badge text="100% 精确" color={C.emerald} bg={C.emeraldBg} />
					</div>

					<div
						style={{
							background: "#FFFFFF",
							border: `1px solid ${C.border}`,
							borderRadius: 9,
							padding: "10px 12px",
							fontFamily: FONT_MONO,
							fontSize: 12.5,
							lineHeight: 1.75,
							color: C.textPrimary,
							fontWeight: 700,
						}}
					>
						<div>
							<span style={{ color: C.indigoDark }}>W1 = 0x9913</span>{" "}
							<span style={{ color: C.textMuted }}>(39,187)</span>
						</div>
						<div>
							<span style={{ color: C.skyDark }}>W2 = 0x890E</span>{" "}
							<span style={{ color: C.textMuted }}>(35,086)</span>
						</div>
						<div
							style={{
								borderTop: `1px dashed ${C.borderStrong}`,
								marginTop: 4,
								paddingTop: 4,
							}}
						>
							原始和 ={" "}
							<span style={{ color: C.rose, fontWeight: 900 }}>0x1</span>
							<span>2221</span>{" "}
							<span style={{ color: C.textMuted }}>(74,273)</span>
						</div>
						<div style={{ color: C.amberDark, fontWeight: 900 }}>
							回卷：0x2221 + 1 = 0x2222
						</div>
					</div>
				</div>

				{/* Nibble-by-Nibble Carry Breakdown */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 12,
						padding: "13px 16px",
						display: "flex",
						flexDirection: "column",
						gap: 7,
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
						}}
					>
						逐半字节进位速查（408 手算技巧）
					</div>
					{[
						{ n: "低位 0", expr: "3 + E(14) = 17 → 1 (进 1)", active: revealedNibbles >= 1 },
						{ n: "半字节 1", expr: "1 + 0 + 进1 = 2 → 2 (进 0)", active: revealedNibbles >= 2 },
						{ n: "半字节 2", expr: "9 + 9 + 进0 = 18 → 2 (进 1)", active: revealedNibbles >= 3 },
						{ n: "高位 3", expr: "9 + 8 + 进1 = 18 → 2 (溢出 1!)", active: revealedNibbles >= 4 },
					].map((row, idx) => (
						<div
							key={row.n}
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								padding: "5px 9px",
								borderRadius: 7,
								background:
									row.active && idx === 3
										? C.roseBg
										: row.active
											? "#FFFFFF"
											: C.cardAlt,
								border: `1px solid ${row.active && idx === 3 ? C.rose : C.border}`,
								opacity: row.active ? 1 : 0.4,
								fontSize: 11.5,
								fontFamily: FONT_MONO,
								fontWeight: 700,
								color: idx === 3 && row.active ? C.roseDark : C.textSecondary,
							}}
						>
							<span style={{ fontFamily: FONT_SANS, fontWeight: 800 }}>
								{row.n}
							</span>
							<span>{row.expr}</span>
						</div>
					))}
				</div>

				{/* Why End-Around Carry */}
				<div
					style={{
						flex: 1,
						background: C.amberBg,
						border: `1.5px solid ${C.amber}75`,
						borderRadius: 12,
						padding: "12px 15px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "center",
						gap: 4,
					}}
				>
					<div
						style={{
							fontSize: 13,
							fontWeight: 900,
							color: C.amberDark,
						}}
					>
						408 考点提示：为何反码加法必须回卷？
					</div>
					<div
						style={{
							fontSize: 12,
							lineHeight: 1.5,
							color: C.textPrimary,
							fontWeight: 600,
						}}
					>
						回卷保证了 16 位反码加法满足交换律与结合律，且与大小端字节序无关；同时让“原和 + 取反校验和”严格等于{" "}
						<strong style={{ fontFamily: FONT_MONO, color: C.emeraldDark }}>
							0xFFFF (全 1)
						</strong>
						。
					</div>
				</div>
			</div>
		</div>
	);
}

// ============================================================================
// CHAPTER 03: 累加后续字并按位取反得 Checksum (810..1200, 13.0s)
// ============================================================================
function Chapter03AccumulateAndInvert({ localFrame }: { localFrame: number }) {
	const { fps } = useVideoConfig();

	// 0..125: Add Word 3 (0x6666) to 0x2222 -> 0x8888 (no carry)
	// 125..265: Bit-by-bit 1's complement inversion 0x8888 -> 0x7777
	// 265..390: Fly 0x7777 into UDP Header Checksum slot
	const sumIn = spring({
		frame: localFrame - 45,
		fps,
		config: { damping: 16, stiffness: 120 },
	});

	const invertStart = 125;
	const invertWave = interpolate(localFrame, [invertStart, 245], [0, 16], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});

	const flyProgress = interpolate(localFrame, [265, 340], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	const headerFilled = flyProgress > 0.85;

	return (
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				gap: 18,
				boxSizing: "border-box",
			}}
		>
			{/* LEFT: Add Word 3 + Bit-by-Bit Inversion (Scratch-Paper Arithmetic) */}
			<div
				style={{
					flex: 1.5,
					...SCRATCH_PAPER_STYLE,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "15px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				{/* Step 1: Add Word 3 */}
				<div
					style={{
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
							paddingBottom: 6,
							borderBottom: `1px solid ${C.border}`,
						}}
					>
						<span
							style={{
								fontSize: 14.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							① 继续累加 Word 3 (0x6666)
						</span>
						<Badge
							text="最高位无溢出 (Carry = 0)"
							color={C.sky}
							bg={C.skyBg}
							mono
						/>
					</div>

					{/* Nibble Column Headers (aligned with 124px label + 16px gap + 4×110px nibbles @ 20px gap) */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							paddingLeft: 140,
							gap: 20,
							fontFamily: FONT_MONO,
							fontSize: 10.5,
							fontWeight: 700,
							color: C.textMuted,
						}}
					>
						{["Bit 15..12", "Bit 11..8", "Bit 7..4", "Bit 3..0"].map((lbl) => (
							<div
								key={lbl}
								style={{
									width: 26 * 4 + 2 * 3,
									textAlign: "center",
								}}
							>
								{lbl}
							</div>
						))}
					</div>

					{/* Partial Sum 0x2222 */}
					<div style={{ display: "flex", alignItems: "center", gap: 16 }}>
						<div style={{ width: 124, textAlign: "right", flexShrink: 0 }}>
							<div style={{ fontSize: 12.5, fontWeight: 800, color: C.textSecondary }}>
								前两字回卷和
							</div>
							<div
								style={{
									fontSize: 11.5,
									fontWeight: 700,
									fontFamily: FONT_MONO,
									color: C.amberDark,
								}}
							>
								0x2222
							</div>
						</div>
						<BitRow16 bits={BITS.wrapped} accent={C.textPrimary} />
					</div>

					{/* + Word 3 0x6666 */}
					<div style={{ display: "flex", alignItems: "center", gap: 16 }}>
						<div
							style={{
								width: 124,
								textAlign: "right",
								flexShrink: 0,
								display: "flex",
								alignItems: "center",
								justifyContent: "flex-end",
								gap: 8,
							}}
						>
							<span
								style={{
									fontSize: 19,
									fontWeight: 900,
									fontFamily: FONT_MONO,
									color: C.indigo,
								}}
							>
								+
							</span>
							<div>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										color: C.indigoDark,
									}}
								>
									Word 3
								</div>
								<div
									style={{
										fontSize: 11.5,
										fontWeight: 700,
										fontFamily: FONT_MONO,
										color: C.indigo,
									}}
								>
									0x6666
								</div>
							</div>
						</div>
						<BitRow16 bits={BITS.w3} accent={C.indigoDark} />
					</div>

					{/* Horizontal Addition Bar */}
					<div
						style={{
							marginLeft: 140,
							width: 500,
							borderBottom: "1.5px solid #334155",
						}}
					/>

					{/* Final Sum 0x8888 */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 16,
							opacity: clamp01(sumIn),
							transform: `translateY(${(1 - clamp01(sumIn)) * 8}px)`,
						}}
					>
						<div style={{ width: 124, textAlign: "right", flexShrink: 0 }}>
							<div style={{ fontSize: 13, fontWeight: 900, color: C.skyDark }}>
								最终累加和
							</div>
							<div
								style={{
									fontSize: 12,
									fontWeight: 800,
									fontFamily: FONT_MONO,
									color: C.sky,
								}}
							>
								0x8888
							</div>
						</div>
						<BitRow16 bits={BITS.sum3} accent={C.skyDark} />
					</div>
				</div>

				{/* Inversion Arrow Strip */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						gap: 12,
						padding: "8px 14px",
						borderRadius: 10,
						background: localFrame >= invertStart ? C.emeraldBg : C.cardAlt,
						border: `1.5px solid ${localFrame >= invertStart ? C.emerald : C.border}`,
						opacity: interpolate(localFrame, [110, 130], [0.35, 1], {
							extrapolateLeft: "clamp",
							extrapolateRight: "clamp",
						}),
					}}
				>
					<span
						style={{
							fontSize: 14,
							fontWeight: 900,
							color: C.emeraldDark,
						}}
					>
						② 按位取反（1's Complement）：
					</span>
					<Badge text="1 → 0" color={C.rose} bg="#FFFFFF" mono />
					<Badge text="0 → 1" color={C.emerald} bg="#FFFFFF" mono />
					<span
						style={{
							fontSize: 12.5,
							fontWeight: 800,
							fontFamily: FONT_MONO,
							color: C.emeraldDark,
						}}
					>
						~0x8888 = 0x7777
					</span>
				</div>

				{/* Step 2: Animated Bit-by-Bit Inversion Output Row (bare monospace digits) */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 16,
					}}
				>
					<div style={{ width: 124, textAlign: "right", flexShrink: 0 }}>
						<div
							style={{
								fontSize: 13.5,
								fontWeight: 900,
								color: C.emeraldDark,
							}}
						>
							UDP 校验和
						</div>
						<div
							style={{
								fontSize: 13,
								fontWeight: 900,
								fontFamily: FONT_MONO,
								color: C.emerald,
							}}
						>
							{invertWave >= 15.5 ? "0x7777" : "取反中..."}
						</div>
					</div>

					{/* Animated Flipping 16 Bits — bare aligned monospace typography */}
					<div style={{ display: "flex", alignItems: "center", gap: 20 }}>
						{[0, 1, 2, 3].map((nIdx) => (
							<div key={nIdx} style={{ display: "flex", gap: 2 }}>
								{[0, 1, 2, 3].map((bOff) => {
									const idx = nIdx * 4 + bOff;
									const flipped = invertWave > idx;
									const origCh = BITS.sum3[idx];
									const invCh = BITS.checksum[idx];
									const localFlip = clamp01(invertWave - idx);
									const scaleY =
										localFlip < 0.5
											? 1 - localFlip * 2
											: (localFlip - 0.5) * 2;
									const showInv = localFlip >= 0.5;
									return (
										<span
											key={idx}
											style={{
												width: 26,
												height: 36,
												display: "inline-flex",
												alignItems: "center",
												justifyContent: "center",
												fontFamily: FONT_MONO,
												fontSize: 25,
												fontWeight: 900,
												color: showInv ? C.emerald : C.skyDark,
												lineHeight: 1,
												fontVariantNumeric: "tabular-nums",
												transform: flipped
													? `scaleY(${Math.max(0.15, scaleY)})`
													: "scaleY(1)",
											}}
										>
											{showInv ? invCh : origCh}
										</span>
									);
								})}
							</div>
						))}
					</div>
				</div>
			</div>

			{/* RIGHT: UDP Header Slot Fill Animation + Transmission Rule */}
			<div
				style={{
					flex: 0.85,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				{/* Mini UDP Header Fill Card */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${headerFilled ? C.emerald : C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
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
						}}
					>
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							③ 填入 UDP 首部校验和字段
						</span>
						<Badge
							text={headerFilled ? "已装填 ✓" : "待填入"}
							color={headerFilled ? C.emerald : C.textMuted}
							bg={headerFilled ? C.emeraldBg : C.cardAlt}
						/>
					</div>

					{/* Stripped Pseudo-Header Ghost */}
					<div
						style={{
							padding: "7px 10px",
							borderRadius: 8,
							border: `1.5px dashed ${C.indigo}60`,
							background: `${C.indigoBg}60`,
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							opacity: headerFilled ? 0.45 : 0.85,
						}}
					>
						<span
							style={{
								fontSize: 11.5,
								fontWeight: 700,
								color: C.indigoDark,
								textDecoration: headerFilled ? "line-through" : "none",
							}}
						>
							12B 伪首部（发送前剥离）
						</span>
						<Badge
							text={headerFilled ? "已移除" : "计算完毕"}
							color={C.indigo}
							bg="#FFFFFF"
							size={10.5}
						/>
					</div>

					{/* 8B UDP Header 2x2 */}
					<div
						style={{
							padding: 8,
							borderRadius: 10,
							border: `2px solid ${C.sky}`,
							background: C.skyBg,
							display: "flex",
							flexDirection: "column",
							gap: 6,
						}}
					>
						<div style={{ display: "flex", gap: 6 }}>
							<div
								style={{
									flex: 1,
									height: 44,
									borderRadius: 7,
									background: "#FFFFFF",
									border: `1px solid ${C.sky}`,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
								}}
							>
								<span style={{ fontSize: 12, fontWeight: 800, color: C.textPrimary }}>
									源端口 (2B)
								</span>
							</div>
							<div
								style={{
									flex: 1,
									height: 44,
									borderRadius: 7,
									background: "#FFFFFF",
									border: `1px solid ${C.sky}`,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
								}}
							>
								<span style={{ fontSize: 12, fontWeight: 800, color: C.textPrimary }}>
									目的端口 (2B)
								</span>
							</div>
						</div>

						<div style={{ display: "flex", gap: 6 }}>
							<div
								style={{
									flex: 1,
									height: 54,
									borderRadius: 7,
									background: "#FFFFFF",
									border: `1px solid ${C.sky}`,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
								}}
							>
								<span style={{ fontSize: 12, fontWeight: 800, color: C.textPrimary }}>
									UDP 长度 (2B)
								</span>
							</div>

							{/* Checksum Target Slot */}
							<div
								style={{
									flex: 1,
									height: 54,
									borderRadius: 7,
									background: headerFilled ? C.emerald : "#FFFFFF",
									border: `2px solid ${headerFilled ? C.emeraldDark : C.rose}`,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
									transform: headerFilled
										? `scale(${1 + Math.sin((localFrame - 330) * 0.2) * 0.02})`
										: "scale(1)",
									boxShadow: headerFilled
										? `0 4px 14px ${C.emerald}45`
										: undefined,
								}}
							>
								<span
									style={{
										fontSize: 11,
										fontWeight: 800,
										color: headerFilled ? "#D1FAE5" : C.textSecondary,
									}}
								>
									校验和 (2B)
								</span>
								<span
									style={{
										fontSize: 15,
										fontWeight: 900,
										fontFamily: FONT_MONO,
										color: headerFilled ? "#FFFFFF" : C.rose,
										marginTop: 1,
									}}
								>
									{headerFilled ? "0x7777" : "0x0000"}
								</span>
							</div>
						</div>
					</div>

					{/* Animated Fly-In Status Pill */}
					{flyProgress > 0 && flyProgress < 1 && (
						<div
							style={{
								alignSelf: "center",
								padding: "5px 12px",
								borderRadius: 999,
								background: C.emerald,
								color: "#FFFFFF",
								fontFamily: FONT_MONO,
								fontSize: 12.5,
								fontWeight: 900,
								transform: `translateY(${(1 - flyProgress) * 18}px)`,
								opacity: Math.sin(flyProgress * Math.PI),
							}}
						>
							↑ 写入 0x7777 (0111 0111 0111 0111)
						</div>
					)}
				</div>

				{/* Actual Sent Frame Summary */}
				<div
					style={{
						flex: 1,
						background: C.emeraldBg,
						border: `1.5px solid ${C.emerald}75`,
						borderRadius: 12,
						padding: "13px 15px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "center",
						gap: 6,
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 900,
							color: C.emeraldDark,
						}}
					>
						发送端封装结果（交付 IP 层）
					</div>
					<div
						style={{
							fontSize: 12.5,
							lineHeight: 1.55,
							color: C.textPrimary,
							fontWeight: 600,
						}}
					>
						实际向下层发送的仅为{" "}
						<strong style={{ color: C.skyDark }}>8B UDP 首部（含 0x7777）</strong>{" "}
						+ <strong style={{ color: C.amberDark }}>原始应用层数据</strong>。
						临时伪首部与补 0 字节均被丢弃，不占用网络带宽。
					</div>
				</div>
			</div>
		</div>
	);
}

// ============================================================================
// CHAPTER 04: 接收端校验：全 1 通过 vs 非全 1 丢弃 (1200..1530, 11.0s)
// ============================================================================
function Chapter04ReceiverCheck({ localFrame }: { localFrame: number }) {
	const { fps } = useVideoConfig();

	const okIn = spring({
		frame: localFrame - 10,
		fps,
		config: { damping: 18, stiffness: 120 },
	});
	const okResultIn = spring({
		frame: localFrame - 85,
		fps,
		config: { damping: 15, stiffness: 130 },
	});

	const errIn = spring({
		frame: localFrame - 140,
		fps,
		config: { damping: 18, stiffness: 120 },
	});
	const errResultIn = spring({
		frame: localFrame - 220,
		fps,
		config: { damping: 15, stiffness: 130 },
	});

	const flippedBitIdx = new Set<number>([14]); // bit 1 (index 14 in 0..15)

	return (
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				gap: 12,
				boxSizing: "border-box",
			}}
		>
			{/* Dual Comparison Cards */}
			<div
				style={{
					flex: 1,
					display: "flex",
					gap: 16,
					minHeight: 0,
				}}
			>
				{/* LEFT CARD: Normal Transmission -> All 1s (0xFFFF) PASS */}
				<div
					style={{
						flex: 1,
						background: C.card,
						border: `2px solid ${C.emerald}`,
						borderRadius: 14,
						padding: "14px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						opacity: clamp01(okIn),
						transform: `translateY(${(1 - clamp01(okIn)) * 12}px)`,
						boxSizing: "border-box",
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
								fontWeight: 900,
								color: C.emeraldDark,
							}}
						>
							情况 A：传输无差错（连同 Checksum 全部相加）
						</span>
						<Badge text="全 1 通过 ✓" color={C.emerald} bg={C.emeraldBg} />
					</div>

					{/* Accumulation steps */}
					<div
						style={{
							background: "#FFFFFF",
							border: `1px solid ${C.border}`,
							borderRadius: 10,
							padding: "10px 14px",
							display: "flex",
							flexDirection: "column",
							gap: 7,
							fontFamily: FONT_MONO,
							fontSize: 12.5,
							fontWeight: 700,
						}}
					>
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: C.textSecondary }}>
								W1 ⊕ W2 (回卷后)
							</span>
							<span style={{ color: C.amberDark }}>
								0x9913 ⊕ 0x890E = 0x2222
							</span>
						</div>
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: C.textSecondary }}>+ 收到 W3 (无错)</span>
							<span style={{ color: C.skyDark }}>
								0x2222 + 0x6666 = 0x8888
							</span>
						</div>
						<div
							style={{
								display: "flex",
								justifyContent: "space-between",
								paddingTop: 5,
								borderTop: `1px dashed ${C.borderStrong}`,
							}}
						>
							<span style={{ color: C.emeraldDark, fontWeight: 900 }}>
								+ 收到 Checksum
							</span>
							<span style={{ color: C.emeraldDark, fontWeight: 900 }}>
								0x8888 + 0x7777 = 0xFFFF
							</span>
						</div>
					</div>

					{/* 16-bit All 1s Display (bare monospace on subtle scratch-paper strip) */}
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 8,
							opacity: clamp01(okResultIn),
							transform: `scale(${0.94 + 0.06 * clamp01(okResultIn)})`,
						}}
					>
						<div
							style={{
								width: "100%",
								...SCRATCH_PAPER_STYLE,
								border: `1px solid ${C.border}`,
								borderRadius: 10,
								padding: "8px 12px",
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								gap: 4,
								boxSizing: "border-box",
							}}
						>
							<div
								style={{
									display: "flex",
									gap: 18,
									fontFamily: FONT_MONO,
									fontSize: 10,
									fontWeight: 700,
									color: C.textMuted,
								}}
							>
								{["Bit 15..12", "Bit 11..8", "Bit 7..4", "Bit 3..0"].map((lbl) => (
									<div key={lbl} style={{ width: 24 * 4 + 2 * 3, textAlign: "center" }}>
										{lbl}
									</div>
								))}
							</div>
							<BitRow16
								bits={BITS.allOnes}
								accent={C.emerald}
								cellW={24}
								cellH={32}
								bitGap={2}
								nibbleGap={18}
								fontSize={24}
								fontWeight={900}
							/>
						</div>
						<div
							style={{
								width: "100%",
								padding: "9px 14px",
								borderRadius: 10,
								background: C.emerald,
								color: "#FFFFFF",
								textAlign: "center",
								fontSize: 13.5,
								fontWeight: 900,
							}}
						>
							结果 = 1111 1111 1111 1111 (全 1) ⇒ 检验无差错，交付上层 ✓
						</div>
					</div>
				</div>

				{/* RIGHT CARD: 1-Bit Error in Transit -> Non-All-1s (0xFFFD) DROP */}
				<div
					style={{
						flex: 1,
						background: C.card,
						border: `2px solid ${C.rose}`,
						borderRadius: 14,
						padding: "14px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						opacity: clamp01(errIn),
						transform: `translateY(${(1 - clamp01(errIn)) * 12}px)`,
						boxSizing: "border-box",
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
								fontWeight: 900,
								color: C.roseDark,
							}}
						>
							情况 B：传输发生 1-bit 翻转（W3 受损）
						</span>
						<Badge text="非全 1 丢弃 ✗" color={C.rose} bg={C.roseBg} />
					</div>

					{/* Accumulation steps with error */}
					<div
						style={{
							background: "#FFFFFF",
							border: `1px solid ${C.border}`,
							borderRadius: 10,
							padding: "10px 14px",
							display: "flex",
							flexDirection: "column",
							gap: 7,
							fontFamily: FONT_MONO,
							fontSize: 12.5,
							fontWeight: 700,
						}}
					>
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: C.textSecondary }}>
								W1 ⊕ W2 (回卷后)
							</span>
							<span style={{ color: C.amberDark }}>
								0x9913 ⊕ 0x890E = 0x2222
							</span>
						</div>
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: C.roseDark, fontWeight: 900 }}>
								+ 受损 W3' (bit1: 1→0)
							</span>
							<span style={{ color: C.roseDark, fontWeight: 900 }}>
								0x2222 + 0x6664 = 0x8886
							</span>
						</div>
						<div
							style={{
								display: "flex",
								justifyContent: "space-between",
								paddingTop: 5,
								borderTop: `1px dashed ${C.borderStrong}`,
							}}
						>
							<span style={{ color: C.roseDark, fontWeight: 900 }}>
								+ 收到 Checksum
							</span>
							<span style={{ color: C.roseDark, fontWeight: 900 }}>
								0x8886 + 0x7777 = 0xFFFD
							</span>
						</div>
					</div>

					{/* 16-bit Non-All-1s Display (bare monospace on subtle scratch-paper strip) */}
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 8,
							opacity: clamp01(errResultIn),
							transform: `scale(${0.94 + 0.06 * clamp01(errResultIn)})`,
						}}
					>
						<div
							style={{
								width: "100%",
								...SCRATCH_PAPER_STYLE,
								border: `1px solid ${C.border}`,
								borderRadius: 10,
								padding: "8px 12px",
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								gap: 4,
								boxSizing: "border-box",
							}}
						>
							<div
								style={{
									display: "flex",
									gap: 18,
									fontFamily: FONT_MONO,
									fontSize: 10,
									fontWeight: 700,
									color: C.textMuted,
								}}
							>
								{["Bit 15..12", "Bit 11..8", "Bit 7..4", "Bit 3..0"].map((lbl) => (
									<div key={lbl} style={{ width: 24 * 4 + 2 * 3, textAlign: "center" }}>
										{lbl}
									</div>
								))}
							</div>
							<BitRow16
								bits={BITS.rxErr}
								accent={C.textPrimary}
								highlightIndices={flippedBitIdx}
								highlightColor={C.rose}
								underlineHighlight
								cellW={24}
								cellH={32}
								bitGap={2}
								nibbleGap={18}
								fontSize={24}
								fontWeight={800}
							/>
						</div>
						<div
							style={{
								width: "100%",
								padding: "9px 14px",
								borderRadius: 10,
								background: C.rose,
								color: "#FFFFFF",
								textAlign: "center",
								fontSize: 13.5,
								fontWeight: 900,
							}}
						>
							结果 = 1111 1111 1111 1101 (含 0 位) ⇒ 检出差错，直接丢弃 ✗
						</div>
					</div>
				</div>
			</div>

			{/* Bottom Explanation Strip */}
			<div
				style={{
					background: C.skyBg,
					border: `1.5px solid ${C.sky}60`,
					borderRadius: 11,
					padding: "10px 16px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: 14,
					flexShrink: 0,
				}}
			>
				<div
					style={{
						fontSize: 12.5,
						fontWeight: 700,
						color: C.textPrimary,
					}}
				>
					<strong style={{ color: C.skyDark }}>等价判定写法：</strong>
					接收端将全部 16 位字（含伪首部与校验和）反码求和后，直接判{" "}
					<strong style={{ fontFamily: FONT_MONO, color: C.emeraldDark }}>
						和 == 0xFFFF (全 1)
					</strong>{" "}
					，或再按位取反判{" "}
					<strong style={{ fontFamily: FONT_MONO, color: C.emeraldDark }}>
						~和 == 0x0000 (全 0)
					</strong>{" "}
					，二者完全等价！
				</div>
				<Badge text="只检错 · 不纠错不重传" color={C.skyDark} bg="#FFFFFF" />
			</div>
		</div>
	);
}

// ============================================================================
// CHAPTER 05: 408 必考陷阱总结 (1530..1800, 9.0s)
// ============================================================================
function Chapter05ExamTraps({ localFrame }: { localFrame: number }) {
	const { fps } = useVideoConfig();

	const traps = [
		{
			num: "陷阱 01",
			title: "既校验首部，又校验数据（对比 IP）",
			tag: "校验范围",
			color: C.sky,
			dark: C.skyDark,
			bg: C.skyBg,
			body: "UDP 校验和覆盖 12B 伪首部 + 8B UDP 首部 + 数据部分；而 IPv4 首部校验和只校验 IP 首部，完全不校验数据部分！",
			delay: 8,
		},
		{
			num: "陷阱 02",
			title: "伪首部与补 0 字节仅临时参与计算",
			tag: "不发送 · 不递交",
			color: C.indigo,
			dark: C.indigoDark,
			bg: C.indigoBg,
			body: "12B 伪首部和奇数数据末尾补上的 0x00 字节既不向下传送，也不向上递交，更不计入 UDP 首部的「长度」字段。",
			delay: 35,
		},
		{
			num: "陷阱 03",
			title: "校验和全 0 = 未计算；算得全 0 须填全 1",
			tag: "0x0000 vs 0xFFFF",
			color: C.amber,
			dark: C.amberDark,
			bg: C.amberBg,
			body: "UDP 校验和可选：字段为 0x0000 表示发送方未计算校验和；若按位取反后结果恰为全 0，则必须改填 0xFFFF（全 1）以示区分！",
			delay: 62,
		},
		{
			num: "陷阱 04",
			title: "协议字段 UDP = 17（TCP = 6）",
			tag: "首部固定 8B",
			color: C.emerald,
			dark: C.emeraldDark,
			bg: C.emeraldBg,
			body: "伪首部第 10 字节为协议字段：UDP = 17，TCP = 6；UDP 首部固定仅 8 字节，无连接、尽最大努力交付、检出差错直接丢弃。",
			delay: 89,
		},
	];

	const tableIn = spring({
		frame: localFrame - 120,
		fps,
		config: { damping: 18, stiffness: 120 },
	});

	return (
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				gap: 12,
				boxSizing: "border-box",
			}}
		>
			{/* 2x2 Exam Traps Grid */}
			<div
				style={{
					flex: 1,
					display: "grid",
					gridTemplateColumns: "1fr 1fr",
					gridTemplateRows: "1fr 1fr",
					gap: 12,
					minHeight: 0,
				}}
			>
				{traps.map((t) => {
					const prog = spring({
						frame: localFrame - t.delay,
						fps,
						config: { damping: 17, stiffness: 125 },
					});
					return (
						<div
							key={t.num}
							style={{
								background: C.card,
								border: `1.5px solid ${t.color}70`,
								borderLeft: `5px solid ${t.color}`,
								borderRadius: 12,
								padding: "13px 16px",
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
								opacity: clamp01(prog),
								transform: `translateY(${(1 - clamp01(prog)) * 12}px)`,
								boxSizing: "border-box",
							}}
						>
							<div
								style={{
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									gap: 8,
								}}
							>
								<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
									<Badge text={t.num} color={t.dark} bg={t.bg} />
									<span
										style={{
											fontSize: 14.5,
											fontWeight: 900,
											color: C.textPrimary,
										}}
									>
										{t.title}
									</span>
								</div>
								<Badge text={t.tag} color={t.color} bg="#FFFFFF" mono size={10.5} />
							</div>
							<div
								style={{
									fontSize: 13,
									lineHeight: 1.55,
									color: C.textSecondary,
									fontWeight: 600,
									marginTop: 6,
								}}
							>
								{t.body}
							</div>
						</div>
					);
				})}
			</div>

			{/* Bottom Compact Comparison Table: UDP Checksum vs IPv4 Header Checksum */}
			<div
				style={{
					background: C.cardAlt,
					border: `1.5px solid ${C.borderStrong}`,
					borderRadius: 12,
					padding: "10px 16px",
					opacity: clamp01(tableIn),
					transform: `translateY(${(1 - clamp01(tableIn)) * 8}px)`,
					flexShrink: 0,
				}}
			>
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1.1fr 1.6fr 1.1fr 1.1fr 1.2fr",
						gap: 10,
						alignItems: "center",
						fontSize: 12,
						fontWeight: 700,
					}}
				>
					<div style={{ color: C.textMuted, fontWeight: 800 }}>408 对比维度</div>
					<div style={{ color: C.textMuted, fontWeight: 800 }}>校验覆盖范围</div>
					<div style={{ color: C.textMuted, fontWeight: 800 }}>是否用伪首部</div>
					<div style={{ color: C.textMuted, fontWeight: 800 }}>是否可选</div>
					<div style={{ color: C.textMuted, fontWeight: 800 }}>算法与结果</div>

					<div style={{ color: C.skyDark, fontWeight: 900 }}>UDP 校验和</div>
					<div style={{ color: C.textPrimary }}>伪首部 + UDP 首部 + 数据</div>
					<div style={{ color: C.indigoDark, fontWeight: 800 }}>是 (12B, 协议=17)</div>
					<div style={{ color: C.amberDark, fontWeight: 800 }}>可选 (0x0000)</div>
					<div style={{ color: C.emeraldDark, fontFamily: FONT_MONO }}>
						16位反码求和取反
					</div>

					<div style={{ color: C.roseDark, fontWeight: 900 }}>IPv4 首部校验和</div>
					<div style={{ color: C.textPrimary }}>仅校验 IP 首部（不含数据）</div>
					<div style={{ color: C.textSecondary }}>否</div>
					<div style={{ color: C.textSecondary }}>必选（每跳重算）</div>
					<div style={{ color: C.textSecondary, fontFamily: FONT_MONO }}>
						16位反码求和取反
					</div>
				</div>
			</div>
		</div>
	);
}

// ============================================================================
// MAIN COMPOSITION SHELL (4-BAND FLEXBOX LAYOUT — 1280×720 @ 30fps)
// ============================================================================
export const CnUdpChecksumLesson: React.FC<CnUdpChecksumLessonProps> = ({
	lessonTitle = "408 计网 · 第5章 UDP 伪首部与 16 位反码校验和",
}) => {
	const frame = useCurrentFrame();

	// Determine active chapter
	let chapterIdx = CHAPTERS.length - 1;
	for (let i = 0; i < CHAPTERS.length; i++) {
		const ch = CHAPTERS[i];
		if (frame >= ch.frame && frame < ch.frame + ch.duration) {
			chapterIdx = i;
			break;
		}
	}

	const chapter = CHAPTERS[chapterIdx];
	const localFrame = Math.max(0, frame - chapter.frame);

	// Smooth chapter transition fade (first 10 frames & last 8 frames)
	const fadeIn = interpolate(localFrame, [0, 10], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const fadeOut =
		chapterIdx < CHAPTERS.length - 1
			? interpolate(
					localFrame,
					[chapter.duration - 8, chapter.duration],
					[1, 0],
					{ extrapolateLeft: "clamp", extrapolateRight: "clamp" },
				)
			: 1;
	const stageFade = Math.min(fadeIn, fadeOut);

	return (
		<AbsoluteFill
			style={{
				width: VIDEO_WIDTH,
				height: VIDEO_HEIGHT,
				background: C.bg,
				fontFamily: FONT_SANS,
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
				boxSizing: "border-box",
			}}
		>
			{/* BAND 1: TOP HEADER BAR & CHAPTER PILLS (56px) */}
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
					<div
						style={{
							width: 10,
							height: 26,
							borderRadius: 5,
							background: chapter.accent,
						}}
					/>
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

				{/* Chapter Progress Pills + Clock */}
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<div style={{ display: "flex", alignItems: "center", gap: 5 }}>
						{CHAPTERS.map((ch, idx) => {
							const isActive = idx === chapterIdx;
							const isDone = idx < chapterIdx;
							return (
								<div
									key={ch.id}
									style={{
										padding: "4px 9px",
										borderRadius: 7,
										fontSize: 11.5,
										fontWeight: 800,
										fontFamily: FONT_MONO,
										background: isActive
											? ch.accent
											: isDone
												? ch.accentBg
												: "#FFFFFF",
										color: isActive
											? "#FFFFFF"
											: isDone
												? ch.accent
												: C.textMuted,
										border: `1.5px solid ${
											isActive || isDone ? ch.accent : C.border
										}`,
									}}
								>
									{ch.num}
								</div>
							);
						})}
					</div>

					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 800,
							color: C.textSecondary,
							background: "#FFFFFF",
							border: `1.5px solid ${C.border}`,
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

			{/* BAND 3: MAIN STAGE (flex: 1, ~548px) */}
			<div
				style={{
					flex: 1,
					padding: "12px 24px",
					opacity: stageFade,
					boxSizing: "border-box",
					minHeight: 0,
				}}
			>
				{chapterIdx === 0 && (
					<Chapter01PseudoHeader localFrame={localFrame} />
				)}
				{chapterIdx === 1 && <Chapter02WrapAround localFrame={localFrame} />}
				{chapterIdx === 2 && (
					<Chapter03AccumulateAndInvert localFrame={localFrame} />
				)}
				{chapterIdx === 3 && (
					<Chapter04ReceiverCheck localFrame={localFrame} />
				)}
				{chapterIdx === 4 && <Chapter05ExamTraps localFrame={localFrame} />}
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
					Aqua Blog · 408 UDP Checksum
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CnUdpChecksumLesson;
