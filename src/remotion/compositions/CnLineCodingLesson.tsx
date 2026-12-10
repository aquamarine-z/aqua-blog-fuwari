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

export interface CnLineCodingLessonProps extends Record<string, unknown> {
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
// 5 CHAPTERS — 1800 FRAMES TOTAL (60.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "overview",
		num: "01",
		label: "01 物理层基带编码总览",
		frame: 0,
		duration: 270,
		description:
			"将数字比特流 1011001 映射为基带电信号：解决连续 0/1 导致的时钟失步，理解波特率与比特率的关系",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "R_b = R_B × log₂V  ·  二元基带下 1 码元 = 1 比特",
		mnemonic:
			"基带传输直接发送数字脉冲信号；编码核心矛盾 = 自同步能力（时钟提取） vs 频带利用率（波特率开销）",
	},
	{
		id: "nrz-rz-nrzi",
		num: "02",
		label: "02 NRZ / RZ / NRZI 波形逐位绘制",
		frame: 270,
		duration: 390,
		description:
			"对比三种基础不归零/归零编码：NRZ 简单但无自同步；RZ 每位归零自带时钟但效率减半；NRZI 遇 1 翻转但连 0 仍失步",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "NRZ/NRZI: R_B = R_b  ·  RZ: R_B = 2 × R_b",
		mnemonic:
			"NRZ 高1低0无时钟；RZ 每位归零耗带宽；NRZI 遇1翻转遇0不变（抗连1，但怕连0）",
	},
	{
		id: "manchester",
		num: "03",
		label: "03 曼彻斯特编码（Manchester）",
		frame: 660,
		duration: 420,
		description:
			"每位正中间必跳变（同时承担时钟同步与数据表示）：高→低为 1，低→高为 0（408 题干若反定义则以题干为准）",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "位中必跳变（↓=1, ↑=0） ·  波特率 = 2 × 比特率",
		mnemonic:
			"曼彻斯特编码强自同步、频带利用率减半，用于传统 10Mbps 以太网（10Mbps 对应 20MBaud）",
	},
	{
		id: "diff-manchester",
		num: "04",
		label: "04 差分曼彻斯特编码（Differential Manchester）",
		frame: 1080,
		duration: 390,
		description:
			"分工明确：位中间必跳变（仅提供时钟），位起始边界决定数据（遇 0 跳变、遇 1 不跳变），抗干扰更强",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "位中必跳（时钟） + 位界 0跳1不变（数据） ·  R_B = 2R_b",
		mnemonic:
			"差分曼彻斯特口诀：中间定同步，边界定数据——遇 0 跳变、遇 1 不变，用于令牌环网（Token Ring）",
	},
	{
		id: "comparison-exam",
		num: "05",
		label: "05 五种编码对比与 408 真题反推口诀",
		frame: 1470,
		duration: 330,
		description:
			"一表对比五种基带编码规则、自同步、波特率与典型应用，掌握 408 考场“看波形反推比特流”三步法",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "最长平段 = 1 位宽 T  ·  曼/差曼/RZ 均满足 R_B = 2R_b",
		mnemonic:
			"真题反推三步：① 找最长平段定码元宽 T；② 查中心跳变与边界跳变；③ 确认题目 0/1 约定防反定义陷阱",
	},
];

// ============================================================================
// BITSTREAM & SIGNAL DATA (1 0 1 1 0 0 1)
// ============================================================================
const BITS = [1, 0, 1, 1, 0, 0, 1] as const;

type Level = 1 | 0 | -1;

// Each bit has [firstHalfLevel, secondHalfLevel]
const NRZ_HALF: ReadonlyArray<readonly [Level, Level]> = BITS.map((b) =>
	b === 1 ? ([1, 1] as const) : ([-1, -1] as const),
);

const RZ_HALF: ReadonlyArray<readonly [Level, Level]> = BITS.map((b) =>
	b === 1 ? ([1, 0] as const) : ([-1, 0] as const),
);

// NRZI: initial level = -1 (low), 1 => flip, 0 => keep
const NRZI_INIT: Level = -1;
const NRZI_DATA = (() => {
	let cur: Level = NRZI_INIT;
	return BITS.map((b) => {
		const flipped = b === 1;
		if (flipped) {
			cur = cur === 1 ? -1 : 1;
		}
		return {
			bit: b,
			half: [cur, cur] as const,
			flipped,
		};
	});
})();

// Manchester (408 textbook convention: High->Low = 1, Low->High = 0)
const MANCHESTER_HALF: ReadonlyArray<readonly [Level, Level]> = BITS.map((b) =>
	b === 1 ? ([1, -1] as const) : ([-1, 1] as const),
);

// Differential Manchester: initial prevEnd = +1 (high)
// Boundary: 0 => jump, 1 => no jump; Mid-bit: always jump
const DIFF_INIT: Level = 1;
const DIFF_DATA = (() => {
	let prevEnd: Level = DIFF_INIT;
	return BITS.map((b) => {
		const boundaryJump = b === 0;
		const first: Level = boundaryJump ? (prevEnd === 1 ? -1 : 1) : prevEnd;
		const second: Level = first === 1 ? -1 : 1;
		prevEnd = second;
		return {
			bit: b,
			half: [first, second] as const,
			boundaryJump,
		};
	});
})();

// ============================================================================
// HELPERS
// ============================================================================
function clamp01(v: number): number {
	return Math.max(0, Math.min(1, v));
}

function formatTime(frame: number): string {
	const totalSec = Math.floor(frame / VIDEO_FPS);
	const m = Math.floor(totalSec / 60);
	const s = totalSec % 60;
	return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function levelToY(level: Level, yHigh: number, yMid: number, yLow: number): number {
	if (level === 1) return yHigh;
	if (level === -1) return yLow;
	return yMid;
}

/**
 * Build a crisp orthogonal SVG path for a half-bit waveform array.
 * Includes optional initial stub from x0 - stubW to x0 at initLevel.
 */
function buildWaveformPath(
	halfLevels: ReadonlyArray<readonly [Level, Level]>,
	x0: number,
	bitW: number,
	yHigh: number,
	yMid: number,
	yLow: number,
	initLevel?: Level,
	stubW = 0,
): string {
	const pts: string[] = [];
	const toY = (lv: Level) => levelToY(lv, yHigh, yMid, yLow);

	let prevY: number | null = null;
	if (initLevel !== undefined && stubW > 0) {
		const iy = toY(initLevel);
		pts.push(`M ${x0 - stubW} ${iy}`, `L ${x0} ${iy}`);
		prevY = iy;
	}

	halfLevels.forEach(([h1, h2], idx) => {
		const bx = x0 + idx * bitW;
		const mx = bx + bitW / 2;
		const ex = bx + bitW;
		const y1 = toY(h1);
		const y2 = toY(h2);

		if (prevY === null) {
			pts.push(`M ${bx} ${y1}`);
		} else if (prevY !== y1) {
			pts.push(`L ${bx} ${y1}`);
		}
		pts.push(`L ${mx} ${y1}`);
		if (y2 !== y1) {
			pts.push(`L ${mx} ${y2}`);
		}
		pts.push(`L ${ex} ${y2}`);
		prevY = y2;
	});

	return pts.join(" ");
}

const Badge: React.FC<{
	text: string;
	color: string;
	bg: string;
	borderColor?: string;
	mono?: boolean;
}> = ({ text, color, bg, borderColor, mono = false }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			padding: "3px 10px",
			borderRadius: 7,
			background: bg,
			border: `1px solid ${borderColor ?? `${color}45`}`,
			color,
			fontSize: 12,
			fontWeight: 800,
			fontFamily: mono ? FONT_MONO : FONT_SANS,
			whiteSpace: "nowrap",
			flexShrink: 0,
		}}
	>
		{text}
	</span>
);

// ============================================================================
// CHAPTER 01: 物理层基带编码总览 (0..270)
// ============================================================================
const Chapter01Overview: React.FC<{ localFrame: number }> = ({ localFrame }) => {
	const { fps } = useVideoConfig();

	const leftCardOp = interpolate(localFrame, [0, 22], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});
	const clockCardOp = interpolate(localFrame, [55, 80], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});
	const driftProgress = interpolate(localFrame, [95, 225], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	const encodingCards = [
		{
			name: "NRZ",
			cn: "不归零码",
			tag: "高1低0 · 无自同步",
			color: C.indigo,
			bg: C.indigoBg,
		},
		{
			name: "RZ",
			cn: "归零码",
			tag: "每位归零 · 耗带宽",
			color: C.amber,
			bg: C.amberBg,
		},
		{
			name: "NRZI",
			cn: "反向不归零",
			tag: "遇1翻转 · 连0失步",
			color: C.sky,
			bg: C.skyBg,
		},
		{
			name: "Manchester",
			cn: "曼彻斯特",
			tag: "位中跳变 · 以太网",
			color: C.emerald,
			bg: C.emeraldBg,
		},
		{
			name: "Diff-Manch",
			cn: "差分曼彻斯特",
			tag: "边界0跳 · 令牌环",
			color: C.rose,
			bg: C.roseBg,
		},
	];

	return (
		<div
			style={{
				display: "flex",
				gap: 18,
				height: "100%",
				width: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* LEFT COLUMN (60%) */}
			<div
				style={{
					flex: "1.45 1 0",
					display: "flex",
					flexDirection: "column",
					gap: 14,
					minWidth: 0,
				}}
			>
				{/* Card 1: Why Baseband Coding + Bitstream */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "16px 20px",
						opacity: leftCardOp,
						display: "flex",
						flexDirection: "column",
						gap: 12,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Badge text="核心任务" color={C.indigo} bg={C.indigoBg} />
							<span
								style={{
									fontSize: 16,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								为什么物理层需要基带信号编码？
							</span>
						</div>
						<span
							style={{
								fontSize: 12,
								fontWeight: 700,
								fontFamily: FONT_MONO,
								color: C.textMuted,
							}}
						>
							本课演示比特流：1011001 (7 bits)
						</span>
					</div>

					{/* Pipeline diagram: Bitstream -> Encoder -> Channel */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 11,
							padding: "14px 16px",
							gap: 12,
						}}
					>
						<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
							<span
								style={{
									fontSize: 11.5,
									fontWeight: 700,
									color: C.textMuted,
								}}
							>
								数字比特序列（Bit Stream）
							</span>
							<div style={{ display: "flex", gap: 6 }}>
								{BITS.map((b, idx) => {
									const s = spring({
										frame: localFrame - 12 - idx * 6,
										fps,
										config: { damping: 16, stiffness: 180 },
									});
									const isOne = b === 1;
									return (
										<div
											key={idx}
											style={{
												width: 40,
												height: 44,
												borderRadius: 9,
												background: isOne ? C.indigoBg : C.cardAlt,
												border: `2px solid ${isOne ? C.indigo : C.borderStrong}`,
												display: "flex",
												flexDirection: "column",
												alignItems: "center",
												justifyContent: "center",
												transform: `scale(${clamp01(s)})`,
											}}
										>
											<span
												style={{
													fontSize: 18,
													fontWeight: 900,
													fontFamily: FONT_MONO,
													color: isOne ? C.indigoDark : C.textSecondary,
													lineHeight: 1.1,
												}}
											>
												{b}
											</span>
											<span
												style={{
													fontSize: 9.5,
													fontFamily: FONT_MONO,
													color: C.textMuted,
												}}
											>
												b{idx}
											</span>
										</div>
									);
								})}
							</div>
						</div>

						<div
							style={{
								fontSize: 22,
								fontWeight: 900,
								color: C.indigo,
								fontFamily: FONT_MONO,
							}}
						>
							→
						</div>

						<div
							style={{
								padding: "10px 14px",
								borderRadius: 10,
								background: C.indigoBg,
								border: `1.5px solid ${C.indigo}`,
								textAlign: "center",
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
								基带编码器
							</div>
							<div
								style={{
									fontSize: 11,
									fontWeight: 600,
									color: C.textSecondary,
									marginTop: 2,
								}}
							>
								0/1 映射为电平跳变
							</div>
						</div>

						<div
							style={{
								fontSize: 22,
								fontWeight: 900,
								color: C.emerald,
								fontFamily: FONT_MONO,
							}}
						>
							→
						</div>

						<div
							style={{
								padding: "10px 14px",
								borderRadius: 10,
								background: C.emeraldBg,
								border: `1.5px solid ${C.emerald}`,
								textAlign: "center",
								flexShrink: 0,
							}}
						>
							<div
								style={{
									fontSize: 13,
									fontWeight: 800,
									color: C.emerald,
								}}
							>
								双绞线 / 同轴
							</div>
							<div
								style={{
									fontSize: 11,
									fontWeight: 600,
									color: C.textSecondary,
									marginTop: 2,
								}}
							>
								矩形脉冲电信号
							</div>
						</div>
					</div>
				</div>

				{/* Card 2: Clock Synchronization Problem on Consecutive 0s / 1s */}
				<div
					style={{
						flex: 1,
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "16px 20px",
						opacity: clockCardOp,
						display: "flex",
						flexDirection: "column",
						gap: 10,
						minHeight: 0,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Badge text="核心痛点" color={C.rose} bg={C.roseBg} />
							<span
								style={{
									fontSize: 15.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								时钟同步危机：连续多个 0 或 1 时，接收端怎么数有几位？
							</span>
						</div>
					</div>

					<div
						style={{
							flex: 1,
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 11,
							padding: "8px 12px",
							display: "flex",
							alignItems: "center",
							minHeight: 0,
						}}
					>
						<svg
							viewBox="0 0 680 185"
							style={{ width: "100%", height: "100%", display: "block" }}
						>
							{/* Left labels */}
							<text
								x={12}
								y={36}
								fill={C.textSecondary}
								fontSize={12.5}
								fontWeight={800}
								fontFamily={FONT_SANS}
							>
								发送端时钟
							</text>
							<text
								x={12}
								y={96}
								fill={C.rose}
								fontSize={12.5}
								fontWeight={800}
								fontFamily={FONT_SANS}
							>
								连续 0 电平
							</text>
							<text
								x={12}
								y={152}
								fill={C.amber}
								fontSize={12.5}
								fontWeight={800}
								fontFamily={FONT_SANS}
							>
								接收端漂移
							</text>

							{/* Ideal sender clock ticks (5 slots of 100px each from x=115..615) */}
							{[0, 1, 2, 3, 4, 5].map((i) => {
								const x = 115 + i * 100;
								return (
									<g key={`tx-${i}`}>
										<line
											x1={x}
											y1={16}
											x2={x}
											y2={170}
											stroke={C.border}
											strokeDasharray="4 4"
											strokeWidth={1.2}
										/>
										{i < 5 && (
											<g>
												<rect
													x={x + 8}
													y={18}
													width={84}
													height={24}
													rx={6}
													fill={C.indigoBg}
													stroke={C.indigo}
													strokeWidth={1.2}
												/>
												<text
													x={x + 50}
													y={34}
													textAnchor="middle"
													fill={C.indigoDark}
													fontSize={12}
													fontWeight={800}
													fontFamily={FONT_MONO}
												>
													0 (T{i + 1})
												</text>
											</g>
										)}
									</g>
								);
							})}

							{/* Flat zero-level signal across all 5 bits */}
							<rect
								x={115}
								y={76}
								width={500}
								height={34}
								rx={7}
								fill={C.roseBg}
								opacity={0.55}
							/>
							<line
								x1={115}
								y1={98}
								x2={615}
								y2={98}
								stroke={C.rose}
								strokeWidth={4}
								strokeLinecap="round"
							/>
							<text
								x={365}
								y={89}
								textAnchor="middle"
								fill={C.rose}
								fontSize={12.5}
								fontWeight={800}
								fontFamily={FONT_SANS}
							>
								全程无电平跳变（平直一条线），接收端无法校准采样边界！
							</text>

							{/* Drifted receiver sampling ticks (slightly faster: 6 ticks instead of 5) */}
							{[0, 1, 2, 3, 4, 5].map((i) => {
								const idealX = 115 + i * 100;
								const driftedX = 115 + i * 83;
								const x = idealX + (driftedX - idealX) * driftProgress;
								return (
									<g key={`rx-${i}`}>
										<line
											x1={x}
											y1={124}
											x2={x}
											y2={166}
											stroke={C.amber}
											strokeWidth={2.2}
										/>
										<circle cx={x} cy={124} r={4} fill={C.amber} />
										{i < 5 && (
											<text
												x={x + 41}
												y={152}
												textAnchor="middle"
												fill={C.amber}
												fontSize={11.5}
												fontWeight={800}
												fontFamily={FONT_MONO}
											>
												0?
											</text>
										)}
									</g>
								);
							})}

							{/* Extra misread bit badge when drifted */}
							<g opacity={interpolate(driftProgress, [0.55, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}>
								<rect
									x={535}
									y={132}
									width={126}
									height={28}
									rx={7}
									fill={C.amberBg}
									stroke={C.amber}
									strokeWidth={1.5}
								/>
								<text
									x={598}
									y={150}
									textAnchor="middle"
									fill={C.amber}
									fontSize={12}
									fontWeight={800}
									fontFamily={FONT_SANS}
								>
									5个0误判为6个0!
								</text>
							</g>
						</svg>
					</div>

					<div
						style={{
							fontSize: 12.5,
							fontWeight: 600,
							color: C.textSecondary,
							lineHeight: 1.45,
						}}
					>
						结论：若想省去单独的时钟同步线，信号波形自身必须在每位中蕴含
						<strong style={{ color: C.emerald }}>规律的电平跳变（自同步）</strong>
						，让接收端随时“对表”。
					</div>
				</div>
			</div>

			{/* RIGHT COLUMN (40%) */}
			<div
				style={{
					flex: "1 1 0",
					display: "flex",
					flexDirection: "column",
					gap: 14,
					minWidth: 0,
				}}
			>
				{/* Card 3: Baud Rate vs Bit Rate */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "15px 18px",
						display: "flex",
						flexDirection: "column",
						gap: 10,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="408 必考概念" color={C.sky} bg={C.skyBg} />
						<span
							style={{
								fontSize: 15,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							波特率 vs 比特率
						</span>
					</div>

					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 10,
						}}
					>
						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 10,
								padding: "10px 12px",
							}}
						>
							<div
								style={{
									fontSize: 12,
									fontWeight: 800,
									color: C.sky,
									marginBottom: 4,
								}}
							>
								波特率 R_B（码元速率）
							</div>
							<div
								style={{
									fontSize: 11.5,
									color: C.textSecondary,
									lineHeight: 1.45,
								}}
							>
								每秒传输的<strong>码元（电平状态）</strong>个数，单位{" "}
								<span style={{ fontFamily: FONT_MONO, fontWeight: 700 }}>
									Baud
								</span>
							</div>
						</div>
						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 10,
								padding: "10px 12px",
							}}
						>
							<div
								style={{
									fontSize: 12,
									fontWeight: 800,
									color: C.indigo,
									marginBottom: 4,
								}}
							>
								比特率 R_b（信息速率）
							</div>
							<div
								style={{
									fontSize: 11.5,
									color: C.textSecondary,
									lineHeight: 1.45,
								}}
							>
								每秒传输的<strong>二进制比特</strong>个数，单位{" "}
								<span style={{ fontFamily: FONT_MONO, fontWeight: 700 }}>
									bit/s
								</span>
							</div>
						</div>
					</div>

					<div
						style={{
							background: C.indigoBg,
							border: `1px solid ${C.indigo}45`,
							borderRadius: 9,
							padding: "8px 12px",
							fontSize: 12,
							fontWeight: 700,
							color: C.indigoDark,
							fontFamily: FONT_MONO,
							textAlign: "center",
						}}
					>
						NRZ/NRZI: R_B = R_b &nbsp;|&nbsp; RZ/曼/差曼: R_B = 2×R_b
					</div>
				</div>

				{/* Card 4: 5 Encodings Roadmap */}
				<div
					style={{
						flex: 1,
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 18px",
						display: "flex",
						flexDirection: "column",
						gap: 8,
						minHeight: 0,
					}}
				>
					<div
						style={{
							fontSize: 14,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 2,
						}}
					>
						本课精讲五种基带编码
					</div>

					{encodingCards.map((item, idx) => {
						const op = interpolate(
							localFrame,
							[35 + idx * 18, 55 + idx * 18],
							[0, 1],
							{ extrapolateLeft: "clamp", extrapolateRight: "clamp" },
						);
						const tx = interpolate(
							localFrame,
							[35 + idx * 18, 55 + idx * 18],
							[16, 0],
							{
								extrapolateLeft: "clamp",
								extrapolateRight: "clamp",
								easing: easeOutCubic,
							},
						);
						return (
							<div
								key={item.name}
								style={{
									opacity: op,
									transform: `translateX(${tx}px)`,
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									background: C.bg,
									border: `1px solid ${C.border}`,
									borderLeft: `4px solid ${item.color}`,
									borderRadius: 9,
									padding: "7px 12px",
								}}
							>
								<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 12.5,
											fontWeight: 900,
											color: item.color,
										}}
									>
										{item.name}
									</span>
									<span
										style={{
											fontSize: 12.5,
											fontWeight: 700,
											color: C.textPrimary,
										}}
									>
										{item.cn}
									</span>
								</div>
								<span
									style={{
										fontSize: 11.5,
										fontWeight: 700,
										color: item.color,
										background: item.bg,
										padding: "2px 8px",
										borderRadius: 6,
									}}
								>
									{item.tag}
								</span>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 02: NRZ / RZ / NRZI 波形逐位绘制 (270..660, duration 390)
// ============================================================================
const Chapter02NrzRzNrzi: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const x0 = 195;
	const bitW = 132;
	const totalW = bitW * BITS.length; // 924 -> x goes 195..1119 inside 1200

	// Sweep playhead smoothly across 7 bits from frame 28 to 308 (40 frames/bit)
	const progress = interpolate(localFrame, [28, 308], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const playheadX = x0 + progress * totalW;
	const activeBitIdx =
		progress > 0 && progress < 1 ? Math.min(6, Math.floor(progress * 7)) : -1;

	// Track Y coordinates inside viewBox 0 0 1200 326
	const tracks = [
		{
			id: "nrz",
			title: "NRZ",
			sub: "不归零码",
			color: C.indigo,
			bg: C.indigoBg,
			yHigh: 72,
			yMid: 96,
			yLow: 120,
			path: buildWaveformPath(NRZ_HALF, x0, bitW, 72, 96, 120),
		},
		{
			id: "rz",
			title: "RZ",
			sub: "归零码",
			color: C.amber,
			bg: C.amberBg,
			yHigh: 162,
			yMid: 186,
			yLow: 210,
			path: buildWaveformPath(RZ_HALF, x0, bitW, 162, 186, 210),
		},
		{
			id: "nrzi",
			title: "NRZI",
			sub: "反向不归零",
			color: C.sky,
			bg: C.skyBg,
			yHigh: 252,
			yMid: 276,
			yLow: 300,
			path: buildWaveformPath(
				NRZI_DATA.map((d) => d.half),
				x0,
				bitW,
				252,
				276,
				300,
				NRZI_INIT,
				26,
			),
		},
	];

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 12,
				height: "100%",
				width: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* Main Waveform Card */}
			<div
				style={{
					flex: 1,
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "10px 14px",
					minHeight: 0,
					display: "flex",
					flexDirection: "column",
				}}
			>
				<svg
					viewBox="0 0 1200 326"
					style={{ width: "100%", height: "100%", display: "block" }}
				>
					<defs>
						<clipPath id="ch2-reveal-clip">
							<rect x={0} y={0} width={playheadX} height={326} />
						</clipPath>
					</defs>

					{/* Bit Header Row */}
					<text
						x={22}
						y={34}
						fill={C.textMuted}
						fontSize={12.5}
						fontWeight={800}
						fontFamily={FONT_SANS}
					>
						输入比特流
					</text>
					{BITS.map((b, idx) => {
						const bx = x0 + idx * bitW;
						const isActive = idx === activeBitIdx;
						const isRevealed = playheadX >= bx + 4;
						return (
							<g key={`bit-hdr-${idx}`}>
								{isActive && (
									<rect
										x={bx}
										y={46}
										width={bitW}
										height={270}
										fill={C.indigoBg}
										opacity={0.42}
									/>
								)}
								<rect
									x={bx + 28}
									y={10}
									width={bitW - 56}
									height={30}
									rx={8}
									fill={
										isActive
											? C.indigo
											: isRevealed
												? C.indigoBg
												: C.cardAlt
									}
									stroke={
										isActive || isRevealed ? C.indigo : C.borderStrong
									}
									strokeWidth={1.5}
								/>
								<text
									x={bx + bitW / 2}
									y={30}
									textAnchor="middle"
									fill={isActive ? "#FFFFFF" : C.textPrimary}
									fontSize={16}
									fontWeight={900}
									fontFamily={FONT_MONO}
								>
									{b}
								</text>
							</g>
						);
					})}

					{/* Track Backgrounds & Left Labels */}
					{tracks.map((t) => (
						<g key={t.id}>
							<rect
								x={16}
								y={t.yHigh - 16}
								width={1168}
								height={80}
								rx={10}
								fill={C.bg}
								stroke={C.border}
								strokeWidth={1.2}
							/>
							<rect
								x={16}
								y={t.yHigh - 16}
								width={6}
								height={80}
								rx={3}
								fill={t.color}
							/>
							<text
								x={34}
								y={t.yMid - 4}
								fill={t.color}
								fontSize={16}
								fontWeight={900}
								fontFamily={FONT_MONO}
							>
								{t.title}
							</text>
							<text
								x={34}
								y={t.yMid + 15}
								fill={C.textSecondary}
								fontSize={12}
								fontWeight={700}
								fontFamily={FONT_SANS}
							>
								{t.sub}
							</text>

							{/* Voltage axis hints */}
							<text
								x={152}
								y={t.yHigh + 4}
								textAnchor="end"
								fill={C.textMuted}
								fontSize={10.5}
								fontWeight={700}
								fontFamily={FONT_MONO}
							>
								+V
							</text>
							{t.id === "rz" && (
								<text
									x={152}
									y={t.yMid + 4}
									textAnchor="end"
									fill={C.amber}
									fontSize={10.5}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									0V
								</text>
							)}
							<text
								x={152}
								y={t.yLow + 4}
								textAnchor="end"
								fill={C.textMuted}
								fontSize={10.5}
								fontWeight={700}
								fontFamily={FONT_MONO}
							>
								-V
							</text>

							{/* Horizontal center/zero dashed guide */}
							<line
								x1={x0 - 26}
								y1={t.yMid}
								x2={x0 + totalW}
								y2={t.yMid}
								stroke={t.id === "rz" ? `${C.amber}70` : C.border}
								strokeDasharray={t.id === "rz" ? "5 4" : "3 5"}
								strokeWidth={t.id === "rz" ? 1.5 : 1}
							/>
						</g>
					))}

					{/* NRZI initial state badge */}
					<text
						x={x0 - 13}
						y={290}
						textAnchor="middle"
						fill={C.sky}
						fontSize={10}
						fontWeight={800}
						fontFamily={FONT_SANS}
					>
						初态低
					</text>

					{/* Vertical Bit-Slot Dashed Guides & Mid-Bit Dotted Guides */}
					{Array.from({ length: BITS.length + 1 }).map((_, idx) => {
						const x = x0 + idx * bitW;
						return (
							<g key={`vguide-${idx}`}>
								<line
									x1={x}
									y1={48}
									x2={x}
									y2={316}
									stroke={C.borderStrong}
									strokeDasharray="5 4"
									strokeWidth={1.3}
								/>
								{idx < BITS.length && (
									<line
										x1={x + bitW / 2}
										y1={56}
										x2={x + bitW / 2}
										y2={316}
										stroke={C.border}
										strokeDasharray="2 5"
										strokeWidth={1}
									/>
								)}
							</g>
						);
					})}

					{/* Animated Clipped Waveforms */}
					<g clipPath="url(#ch2-reveal-clip)">
						{tracks.map((t) => (
							<path
								key={`wf-${t.id}`}
								d={t.path}
								fill="none"
								stroke={t.color}
								strokeWidth={3.6}
								strokeLinejoin="round"
								strokeLinecap="round"
							/>
						))}

						{/* NRZ consecutive 1s and 0s callout */}
						<rect
							x={x0 + 2 * bitW + 10}
							y={80}
							width={bitW * 2 - 20}
							height={22}
							rx={6}
							fill={C.indigoBg}
							stroke={C.indigo}
							strokeWidth={1}
						/>
						<text
							x={x0 + 3 * bitW}
							y={95}
							textAnchor="middle"
							fill={C.indigoDark}
							fontSize={11}
							fontWeight={800}
							fontFamily={FONT_SANS}
						>
							连 1 无跳变（难同步）
						</text>

						<rect
							x={x0 + 4 * bitW + 10}
							y={88}
							width={bitW * 2 - 20}
							height={22}
							rx={6}
							fill={C.roseBg}
							stroke={C.rose}
							strokeWidth={1}
						/>
						<text
							x={x0 + 5 * bitW}
							y={103}
							textAnchor="middle"
							fill={C.rose}
							fontSize={11}
							fontWeight={800}
							fontFamily={FONT_SANS}
						>
							连 0 无跳变（难同步）
						</text>

						{/* RZ return-to-zero mid-bit dots */}
						{BITS.map((_, idx) => (
							<circle
								key={`rz-dot-${idx}`}
								cx={x0 + idx * bitW + bitW / 2}
								cy={186}
								r={4}
								fill={C.amber}
							/>
						))}

						{/* NRZI flip markers on bit=1 */}
						{NRZI_DATA.map((d, idx) => {
							const bx = x0 + idx * bitW;
							if (!d.flipped) return null;
							return (
								<g key={`nrzi-flip-${idx}`}>
									<circle
										cx={bx}
										cy={276}
										r={5.5}
										fill={C.skyBg}
										stroke={C.sky}
										strokeWidth={2}
									/>
									<text
										x={bx + 28}
										y={271}
										textAnchor="middle"
										fill={C.sky}
										fontSize={10.5}
										fontWeight={800}
										fontFamily={FONT_SANS}
									>
										1:翻转
									</text>
								</g>
							);
						})}

						{/* NRZI consecutive 0s warning */}
						<rect
							x={x0 + 4 * bitW + 14}
							y={266}
							width={bitW * 2 - 28}
							height={22}
							rx={6}
							fill={C.roseBg}
							stroke={C.rose}
							strokeWidth={1}
						/>
						<text
							x={x0 + 5 * bitW}
							y={281}
							textAnchor="middle"
							fill={C.rose}
							fontSize={11}
							fontWeight={800}
							fontFamily={FONT_SANS}
						>
							连 0 电平不变（仍失步）
						</text>
					</g>

					{/* Animated Playhead */}
					{progress > 0 && progress < 1 && (
						<g>
							<line
								x1={playheadX}
								y1={44}
								x2={playheadX}
								y2={318}
								stroke={C.rose}
								strokeWidth={2.2}
							/>
							<polygon
								points={`${playheadX - 6},42 ${playheadX + 6},42 ${playheadX},50`}
								fill={C.rose}
							/>
						</g>
					)}
				</svg>
			</div>

			{/* Bottom 3-Column Summary Cards */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1fr 1fr",
					gap: 12,
					height: 118,
					flexShrink: 0,
				}}
			>
				{[
					{
						badge: "NRZ · 不归零码",
						color: C.indigo,
						bg: C.indigoBg,
						rule: "高电平 = 1，低电平 = 0，全周期保持",
						prosCons: "❌ 无自同步能力，需额外时钟线；优点：波特率 = 比特率",
					},
					{
						badge: "RZ · 归零码",
						color: C.amber,
						bg: C.amberBg,
						rule: "前半周期表 1/0，后半周期强制归零（0V）",
						prosCons: "✅ 每位自带时钟跳变；缺点：归零占用一半带宽，效率低",
					},
					{
						badge: "NRZI · 反向不归零码",
						color: C.sky,
						bg: C.skyBg,
						rule: "遇 1 电平翻转，遇 0 电平保持不变",
						prosCons: "⚠️ 连 1 可同步，但遇连续 0 仍无跳变（USB 用位填充解决）",
					},
				].map((c) => (
					<div
						key={c.badge}
						style={{
							background: C.card,
							border: `1.5px solid ${C.border}`,
							borderTop: `3.5px solid ${c.color}`,
							borderRadius: 12,
							padding: "10px 14px",
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Badge text={c.badge} color={c.color} bg={c.bg} />
						</div>
						<div
							style={{
								fontSize: 12.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							{c.rule}
						</div>
						<div
							style={{
								fontSize: 11.5,
								fontWeight: 600,
								color: C.textSecondary,
								lineHeight: 1.35,
							}}
						>
							{c.prosCons}
						</div>
					</div>
				))}
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 03: 曼彻斯特编码（Manchester） (660..1080, duration 420)
// ============================================================================
const Chapter03Manchester: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const x0 = 150;
	const bitW = 142;
	const totalW = bitW * BITS.length; // 994 -> 150..1144 inside 1200

	// Sweep playhead from localFrame 30..310 (40 frames/bit), then 110 frames to inspect
	const progress = interpolate(localFrame, [30, 310], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const playheadX = x0 + progress * totalW;
	const activeBitIdx =
		progress > 0 && progress < 1 ? Math.min(6, Math.floor(progress * 7)) : -1;

	const yHigh = 86;
	const yMid = 132;
	const yLow = 178;
	const wfPath = buildWaveformPath(MANCHESTER_HALF, x0, bitW, yHigh, yMid, yLow);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 12,
				height: "100%",
				width: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* Top Rule & 408 Exam Warning Strip */}
			<div
				style={{
					display: "flex",
					gap: 12,
					height: 60,
					flexShrink: 0,
				}}
			>
				<div
					style={{
						flex: "1.2 1 0",
						background: C.emeraldBg,
						border: `1.5px solid ${C.emerald}`,
						borderRadius: 11,
						padding: "0 16px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 10,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
						<Badge text="核心规则" color="#FFFFFF" bg={C.emerald} />
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							位中间必跳变：
							<span style={{ color: C.emerald }}>高→低 (↓) = 1</span>
							&nbsp;｜&nbsp;
							<span style={{ color: C.sky }}>低→高 (↑) = 0</span>
						</span>
					</div>
				</div>

				<div
					style={{
						flex: "1 1 0",
						background: C.amberBg,
						border: `1.5px solid ${C.amber}`,
						borderRadius: 11,
						padding: "0 14px",
						display: "flex",
						alignItems: "center",
						gap: 8,
					}}
				>
					<Badge text="408 题干注意" color="#FFFFFF" bg={C.amber} />
					<span
						style={{
							fontSize: 12,
							fontWeight: 700,
							color: C.textPrimary,
							lineHeight: 1.35,
						}}
					>
						若题目反定义为「低→高=1，高→低=0」，<strong>一律以题干约定为准</strong>！
					</span>
				</div>
			</div>

			{/* Middle Waveform Stage */}
			<div
				style={{
					flex: 1,
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "10px 14px",
					minHeight: 0,
				}}
			>
				<svg
					viewBox="0 0 1200 256"
					style={{ width: "100%", height: "100%", display: "block" }}
				>
					<defs>
						<clipPath id="ch3-reveal-clip">
							<rect x={0} y={0} width={playheadX} height={256} />
						</clipPath>
					</defs>

					{/* Waveform background box */}
					<rect
						x={16}
						y={54}
						width={1168}
						height={190}
						rx={12}
						fill={C.bg}
						stroke={C.border}
						strokeWidth={1.3}
					/>
					<rect
						x={16}
						y={54}
						width={6}
						height={190}
						rx={3}
						fill={C.emerald}
					/>

					{/* Left labels */}
					<text
						x={36}
						y={114}
						fill={C.emerald}
						fontSize={16}
						fontWeight={900}
						fontFamily={FONT_SANS}
					>
						曼彻斯特
					</text>
					<text
						x={36}
						y={136}
						fill={C.textSecondary}
						fontSize={12}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						Manchester
					</text>
					<text
						x={36}
						y={162}
						fill={C.textMuted}
						fontSize={11}
						fontWeight={700}
						fontFamily={FONT_SANS}
					>
						位中必跳变
					</text>

					{/* Voltage markers */}
					<text
						x={136}
						y={yHigh + 5}
						textAnchor="end"
						fill={C.textMuted}
						fontSize={11}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						高 (+V)
					</text>
					<text
						x={136}
						y={yLow + 5}
						textAnchor="end"
						fill={C.textMuted}
						fontSize={11}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						低 (-V)
					</text>

					{/* Center dashed line */}
					<line
						x1={x0}
						y1={yMid}
						x2={x0 + totalW}
						y2={yMid}
						stroke={C.border}
						strokeDasharray="4 4"
						strokeWidth={1.2}
					/>

					{/* Bit Header & Guides */}
					{BITS.map((b, idx) => {
						const bx = x0 + idx * bitW;
						const mx = bx + bitW / 2;
						const isActive = idx === activeBitIdx;
						const isRevealed = playheadX >= mx;
						return (
							<g key={`m-slot-${idx}`}>
								{isActive && (
									<rect
										x={bx}
										y={56}
										width={bitW}
										height={186}
										fill={C.emeraldBg}
										opacity={0.35}
									/>
								)}
								{/* Bit header pill */}
								<rect
									x={bx + 36}
									y={10}
									width={bitW - 72}
									height={32}
									rx={8}
									fill={
										isActive
											? C.emerald
											: isRevealed
												? C.emeraldBg
												: C.cardAlt
									}
									stroke={
										isActive || isRevealed ? C.emerald : C.borderStrong
									}
									strokeWidth={1.6}
								/>
								<text
									x={mx}
									y={31}
									textAnchor="middle"
									fill={isActive ? "#FFFFFF" : C.textPrimary}
									fontSize={17}
									fontWeight={900}
									fontFamily={FONT_MONO}
								>
									{b}
								</text>

								{/* Left bit boundary dashed line */}
								<line
									x1={bx}
									y1={56}
									x2={bx}
									y2={242}
									stroke={C.borderStrong}
									strokeDasharray="5 4"
									strokeWidth={1.3}
								/>

								{/* Mid-bit highlighted Emerald guide */}
								<line
									x1={mx}
									y1={64}
									x2={mx}
									y2={202}
									stroke={`${C.emerald}60`}
									strokeDasharray="3 3"
									strokeWidth={1.5}
								/>
							</g>
						);
					})}

					{/* Rightmost boundary line */}
					<line
						x1={x0 + totalW}
						y1={56}
						x2={x0 + totalW}
						y2={242}
						stroke={C.borderStrong}
						strokeDasharray="5 4"
						strokeWidth={1.3}
					/>

					{/* Clipped Waveform + Mid-Bit Arrows */}
					<g clipPath="url(#ch3-reveal-clip)">
						<path
							d={wfPath}
							fill="none"
							stroke={C.emerald}
							strokeWidth={4.2}
							strokeLinejoin="round"
							strokeLinecap="round"
						/>

						{BITS.map((b, idx) => {
							const bx = x0 + idx * bitW;
							const mx = bx + bitW / 2;
							const isDown = b === 1;
							const badgeColor = isDown ? C.emerald : C.sky;
							const badgeBg = isDown ? C.emeraldBg : C.skyBg;
							return (
								<g key={`m-arrow-${idx}`}>
									{/* Mid-bit arrow triangle */}
									{isDown ? (
										<polygon
											points={`${mx - 7},${yMid - 5} ${mx + 7},${yMid - 5} ${mx},${yMid + 9}`}
											fill={C.emerald}
										/>
									) : (
										<polygon
											points={`${mx - 7},${yMid + 5} ${mx + 7},${yMid + 5} ${mx},${yMid - 9}`}
											fill={C.sky}
										/>
									)}

									{/* Bottom explanation pill per bit */}
									<rect
										x={bx + 18}
										y={204}
										width={bitW - 36}
										height={26}
										rx={7}
										fill={badgeBg}
										stroke={`${badgeColor}65`}
										strokeWidth={1.2}
									/>
									<text
										x={mx}
										y={221}
										textAnchor="middle"
										fill={badgeColor}
										fontSize={12}
										fontWeight={800}
										fontFamily={FONT_SANS}
									>
										{isDown ? "高→低 ↓ = 1" : "低→高 ↑ = 0"}
									</text>
								</g>
							);
						})}
					</g>

					{/* Playhead */}
					{progress > 0 && progress < 1 && (
						<g>
							<line
								x1={playheadX}
								y1={48}
								x2={playheadX}
								y2={244}
								stroke={C.rose}
								strokeWidth={2.4}
							/>
							<polygon
								points={`${playheadX - 6},46 ${playheadX + 6},46 ${playheadX},54`}
								fill={C.rose}
							/>
						</g>
					)}
				</svg>
			</div>

			{/* Bottom 2-Column Insight Cards */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1fr",
					gap: 14,
					height: 118,
					flexShrink: 0,
				}}
			>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderLeft: `4px solid ${C.emerald}`,
						borderRadius: 12,
						padding: "12px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="优势：强自同步" color={C.emerald} bg={C.emeraldBg} />
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							每位正中间必跳变，彻底消除连 0/连 1 失步
						</span>
					</div>
					<div
						style={{
							fontSize: 12.5,
							color: C.textSecondary,
							lineHeight: 1.45,
						}}
					>
						注意观察第 3~4 位（连 1）与第 5~6 位（连 0）：即便比特相同，
						<strong>位边界自动复位跳变</strong>，保证位中间跳变方向绝对准确。
					</div>
				</div>

				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderLeft: `4px solid ${C.indigo}`,
						borderRadius: 12,
						padding: "12px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="代价：频带利用率减半" color={C.indigo} bg={C.indigoBg} />
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textPrimary,
								fontFamily: FONT_MONO,
							}}
						>
							波特率 = 2 × 比特率
						</span>
					</div>
					<div
						style={{
							fontSize: 12.5,
							color: C.textSecondary,
							lineHeight: 1.45,
						}}
					>
						每传输 1 bit 需要 2 个半周期码元，所需频带宽度加倍。经典应用：
						<strong style={{ color: C.indigoDark }}>
							10Mbps 传统以太网（10BASE-T）
						</strong>
						的波特率为 20 MBaud。
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: 差分曼彻斯特编码（Differential Manchester） (1080..1470, duration 390)
// ============================================================================
const Chapter04DiffManchester: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const x0 = 162;
	const bitW = 140;
	const totalW = bitW * BITS.length; // 980 -> 162..1142 inside 1200

	const progress = interpolate(localFrame, [28, 298], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const playheadX = x0 + progress * totalW;
	const activeBitIdx =
		progress > 0 && progress < 1 ? Math.min(6, Math.floor(progress * 7)) : -1;

	const yHigh = 104;
	const yMid = 144;
	const yLow = 184;
	const wfPath = buildWaveformPath(
		DIFF_DATA.map((d) => d.half),
		x0,
		bitW,
		yHigh,
		yMid,
		yLow,
		DIFF_INIT,
		34,
	);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 12,
				height: "100%",
				width: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* Top Dual-Rule Strip */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1.25fr",
					gap: 12,
					height: 58,
					flexShrink: 0,
				}}
			>
				<div
					style={{
						background: C.skyBg,
						border: `1.5px solid ${C.sky}`,
						borderRadius: 11,
						padding: "0 16px",
						display: "flex",
						alignItems: "center",
						gap: 10,
					}}
				>
					<Badge text="规则 ① 时钟" color="#FFFFFF" bg={C.sky} />
					<span
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
						}}
					>
						<strong>位中间必跳变</strong>（仅用于时钟同步，不表 0/1）
					</span>
				</div>

				<div
					style={{
						background: C.roseBg,
						border: `1.5px solid ${C.rose}`,
						borderRadius: 11,
						padding: "0 16px",
						display: "flex",
						alignItems: "center",
						gap: 10,
					}}
				>
					<Badge text="规则 ② 数据" color="#FFFFFF" bg={C.rose} />
					<span
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
						}}
					>
						<strong>位起始边界</strong>：
						<span style={{ color: C.rose }}>遇 0 跳变</span>
						&nbsp;｜&nbsp;
						<span style={{ color: C.textSecondary }}>遇 1 不跳变</span>
						（相对前位末尾）
					</span>
				</div>
			</div>

			{/* Middle Waveform Stage */}
			<div
				style={{
					flex: 1,
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "8px 14px",
					minHeight: 0,
				}}
			>
				<svg
					viewBox="0 0 1200 264"
					style={{ width: "100%", height: "100%", display: "block" }}
				>
					<defs>
						<clipPath id="ch4-reveal-clip">
							<rect x={0} y={0} width={playheadX} height={264} />
						</clipPath>
					</defs>

					{/* Waveform container box */}
					<rect
						x={16}
						y={50}
						width={1168}
						height={204}
						rx={12}
						fill={C.bg}
						stroke={C.border}
						strokeWidth={1.3}
					/>
					<rect
						x={16}
						y={50}
						width={6}
						height={204}
						rx={3}
						fill={C.rose}
					/>

					{/* Left labels */}
					<text
						x={32}
						y={114}
						fill={C.rose}
						fontSize={15}
						fontWeight={900}
						fontFamily={FONT_SANS}
					>
						差分曼彻斯特
					</text>
					<text
						x={32}
						y={135}
						fill={C.textSecondary}
						fontSize={11.5}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						Diff-Manchester
					</text>
					<rect
						x={32}
						y={150}
						width={84}
						height={24}
						rx={6}
						fill={C.cardAlt}
						stroke={C.borderStrong}
						strokeWidth={1}
					/>
					<text
						x={74}
						y={166}
						textAnchor="middle"
						fill={C.textSecondary}
						fontSize={11}
						fontWeight={800}
						fontFamily={FONT_SANS}
					>
						初态：高(+V)
					</text>

					{/* Horizontal midline */}
					<line
						x1={x0 - 34}
						y1={yMid}
						x2={x0 + totalW}
						y2={yMid}
						stroke={C.border}
						strokeDasharray="4 4"
						strokeWidth={1.2}
					/>

					{/* Bit Headers & Vertical Guides */}
					{BITS.map((b, idx) => {
						const bx = x0 + idx * bitW;
						const mx = bx + bitW / 2;
						const isActive = idx === activeBitIdx;
						const isRevealed = playheadX >= bx + 6;
						return (
							<g key={`dm-slot-${idx}`}>
								{isActive && (
									<rect
										x={bx}
										y={52}
										width={bitW}
										height={200}
										fill={C.roseBg}
										opacity={0.32}
									/>
								)}
								<rect
									x={bx + 36}
									y={8}
									width={bitW - 72}
									height={30}
									rx={8}
									fill={
										isActive
											? C.rose
											: isRevealed
												? C.roseBg
												: C.cardAlt
									}
									stroke={
										isActive || isRevealed ? C.rose : C.borderStrong
									}
									strokeWidth={1.5}
								/>
								<text
									x={mx}
									y={28}
									textAnchor="middle"
									fill={isActive ? "#FFFFFF" : C.textPrimary}
									fontSize={16.5}
									fontWeight={900}
									fontFamily={FONT_MONO}
								>
									{b}
								</text>

								{/* Bit boundary dashed line */}
								<line
									x1={bx}
									y1={52}
									x2={bx}
									y2={252}
									stroke={C.borderStrong}
									strokeDasharray="5 4"
									strokeWidth={1.4}
								/>

								{/* Mid-bit sky dotted guide */}
								<line
									x1={mx}
									y1={92}
									x2={mx}
									y2={216}
									stroke={`${C.sky}65`}
									strokeDasharray="3 3"
									strokeWidth={1.4}
								/>
							</g>
						);
					})}

					{/* Rightmost boundary */}
					<line
						x1={x0 + totalW}
						y1={52}
						x2={x0 + totalW}
						y2={252}
						stroke={C.borderStrong}
						strokeDasharray="5 4"
						strokeWidth={1.4}
					/>

					{/* Clipped Waveform + Boundary & Mid-Bit Badges */}
					<g clipPath="url(#ch4-reveal-clip)">
						<path
							d={wfPath}
							fill="none"
							stroke={C.rose}
							strokeWidth={4.2}
							strokeLinejoin="round"
							strokeLinecap="round"
						/>

						{DIFF_DATA.map((d, idx) => {
							const bx = x0 + idx * bitW;
							const mx = bx + bitW / 2;
							const jumpColor = d.boundaryJump ? C.rose : C.textSecondary;
							const jumpBg = d.boundaryJump ? C.roseBg : C.cardAlt;
							return (
								<g key={`dm-marks-${idx}`}>
									{/* Bit Boundary Badge (TOP row: y=58..82) */}
									<rect
										x={bx - 30}
										y={58}
										width={60}
										height={23}
										rx={6}
										fill={jumpBg}
										stroke={d.boundaryJump ? C.rose : C.borderStrong}
										strokeWidth={1.3}
									/>
									<text
										x={bx}
										y={74}
										textAnchor="middle"
										fill={jumpColor}
										fontSize={11}
										fontWeight={800}
										fontFamily={FONT_SANS}
									>
										{d.boundaryJump ? "0:跳变" : "1:不变"}
									</text>

									{/* Boundary jump dot on waveform */}
									{d.boundaryJump ? (
										<circle
											cx={bx}
											cy={yMid}
											r={6}
											fill={C.roseBg}
											stroke={C.rose}
											strokeWidth={2.4}
										/>
									) : (
										<circle
											cx={bx}
											cy={levelToY(d.half[0], yHigh, yMid, yLow)}
											r={4.5}
											fill={C.bg}
											stroke={C.textSecondary}
											strokeWidth={2}
										/>
									)}

									{/* Mid-bit Clock Dot & Badge (BOTTOM row: y=214..238) */}
									<circle
										cx={mx}
										cy={yMid}
										r={5}
										fill={C.skyBg}
										stroke={C.sky}
										strokeWidth={2.2}
									/>
									<rect
										x={mx - 26}
										y={214}
										width={52}
										height={23}
										rx={6}
										fill={C.skyBg}
										stroke={`${C.sky}70`}
										strokeWidth={1.2}
									/>
									<text
										x={mx}
										y={230}
										textAnchor="middle"
										fill={C.sky}
										fontSize={11}
										fontWeight={800}
										fontFamily={FONT_SANS}
									>
										时钟↕
									</text>
								</g>
							);
						})}
					</g>

					{/* Playhead */}
					{progress > 0 && progress < 1 && (
						<g>
							<line
								x1={playheadX}
								y1={46}
								x2={playheadX}
								y2={254}
								stroke={C.indigo}
								strokeWidth={2.4}
							/>
							<polygon
								points={`${playheadX - 6},44 ${playheadX + 6},44 ${playheadX},52`}
								fill={C.indigo}
							/>
						</g>
					)}
				</svg>
			</div>

			{/* Bottom 2-Column Insight Cards */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1fr 1fr",
					gap: 14,
					height: 112,
					flexShrink: 0,
				}}
			>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderLeft: `4px solid ${C.rose}`,
						borderRadius: 12,
						padding: "11px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="为什么更抗干扰？" color={C.rose} bg={C.roseBg} />
						<span
							style={{
								fontSize: 13.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							只看“相对跳变”，不怕线路极性反转
						</span>
					</div>
					<div
						style={{
							fontSize: 12,
							color: C.textSecondary,
							lineHeight: 1.45,
						}}
					>
						即使传输中整条波形上下颠倒（高变低、低变高），边界“跳变/不变”的相对关系完全不变，
						因此抗噪声与抗极性反转能力优于普通曼彻斯特编码。
					</div>
				</div>

				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderLeft: `4px solid ${C.sky}`,
						borderRadius: 12,
						padding: "11px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="速率与典型应用" color={C.sky} bg={C.skyBg} />
						<span
							style={{
								fontSize: 13.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							波特率 = 2 × 比特率 · 令牌环网（IEEE 802.5）
						</span>
					</div>
					<div
						style={{
							fontSize: 12,
							color: C.textSecondary,
							lineHeight: 1.45,
						}}
					>
						与曼彻斯特编码相同，每比特需 2 个半周期码元（频带利用率减半）；408 常考
						<strong>“以太网 → 曼彻斯特，令牌环网 → 差分曼彻斯特”</strong>对应关系。
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 05: 五种编码对比与 408 真题反推口诀 (1470..1800, duration 330)
// ============================================================================
const Chapter05ComparisonAndExam: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const rows = [
		{
			name: "NRZ 不归零码",
			color: C.indigo,
			bg: C.indigoBg,
			rule: "高电平=1，低电平=0，全周期保持",
			sync: "❌ 无自同步（连0/连1失步）",
			rate: "波特率 = 比特率 (1:1)",
			app: "简单低速串行通信（需另配时钟线）",
		},
		{
			name: "RZ 归零码",
			color: C.amber,
			bg: C.amberBg,
			rule: "前半周期表 1/0，后半周期强制归 0V",
			sync: "✅ 有自同步（每位必归零）",
			rate: "波特率 = 2×比特率 (2:1)",
			app: "基础教学对比（归零耗费一半带宽）",
		},
		{
			name: "NRZI 反向不归零",
			color: C.sky,
			bg: C.skyBg,
			rule: "遇 1 电平翻转，遇 0 电平保持不变",
			sync: "⚠️ 半自同步（连 0 仍失步）",
			rate: "波特率 = 比特率 (1:1)",
			app: "USB 2.0（配合位填充解决连 0）",
		},
		{
			name: "曼彻斯特编码",
			color: C.emerald,
			bg: C.emeraldBg,
			rule: "位中必跳变：高→低=1，低→高=0*",
			sync: "✅ 强自同步（位中必跳）",
			rate: "波特率 = 2×比特率 (2:1)",
			app: "传统 10Mbps 以太网（IEEE 802.3）",
		},
		{
			name: "差分曼彻斯特",
			color: C.rose,
			bg: C.roseBg,
			rule: "位中必跳（时钟）+ 边界 0跳1不变",
			sync: "✅ 强自同步 + 强抗干扰",
			rate: "波特率 = 2×比特率 (2:1)",
			app: "令牌环网 Token Ring（IEEE 802.5）",
		},
	];

	const examSteps = [
		{
			step: "STEP 01",
			title: "找最长平段定码元宽度 T",
			color: C.indigo,
			bg: C.indigoBg,
			body: "曼彻斯特/差分波形中，不会出现超过 1 个位宽 T 的平直段！找到最长连续电平段，其长度即为 1 个位宽 T（跨边界相连的两个半周期），由此精准切分所有位边界与位中心。",
		},
		{
			step: "STEP 02",
			title: "先看位中心，再查位边界",
			color: C.emerald,
			bg: C.emeraldBg,
			body: "曼彻斯特直接读每个位中心箭头方向（注意先核对题干是否反定义）；差分曼彻斯特只看每个位起始边界是否发生跳变：有跳变写 0，无跳变写 1。",
		},
		{
			step: "STEP 03",
			title: "波特率与比特率换算防坑",
			color: C.rose,
			bg: C.roseBg,
			body: "看到“曼彻斯特 / 差分曼彻斯特”求波特率直接 ×2（如 100Mbps ⇒ 200MBaud）；已知信道波特率求最大比特率则 ÷2。NRZ / NRZI 保持 1:1。",
		},
	];

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 14,
				height: "100%",
				width: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* Top Comparison Table */}
			<div
				style={{
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "12px 16px",
					display: "flex",
					flexDirection: "column",
					gap: 6,
				}}
			>
				{/* Table Header */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1.15fr 1.65fr 1.2fr 1.15fr 1.45fr",
						gap: 10,
						padding: "8px 12px",
						background: C.cardAlt,
						borderRadius: 9,
						fontSize: 12,
						fontWeight: 800,
						color: C.textSecondary,
					}}
				>
					<div>编码方式</div>
					<div>编码规则</div>
					<div>自同步能力</div>
					<div>波特率 vs 比特率</div>
					<div>典型应用 / 408 考点</div>
				</div>

				{/* Table Rows */}
				{rows.map((r, idx) => {
					const op = interpolate(
						localFrame,
						[8 + idx * 14, 26 + idx * 14],
						[0, 1],
						{ extrapolateLeft: "clamp", extrapolateRight: "clamp" },
					);
					const ty = interpolate(
						localFrame,
						[8 + idx * 14, 26 + idx * 14],
						[10, 0],
						{
							extrapolateLeft: "clamp",
							extrapolateRight: "clamp",
							easing: easeOutCubic,
						},
					);
					return (
						<div
							key={r.name}
							style={{
								opacity: op,
								transform: `translateY(${ty}px)`,
								display: "grid",
								gridTemplateColumns: "1.15fr 1.65fr 1.2fr 1.15fr 1.45fr",
								gap: 10,
								alignItems: "center",
								padding: "9px 12px",
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderLeft: `4px solid ${r.color}`,
								borderRadius: 9,
								fontSize: 12,
							}}
						>
							<div>
								<Badge text={r.name} color={r.color} bg={r.bg} />
							</div>
							<div style={{ fontWeight: 700, color: C.textPrimary }}>
								{r.rule}
							</div>
							<div style={{ fontWeight: 700, color: C.textSecondary }}>
								{r.sync}
							</div>
							<div
								style={{
									fontWeight: 800,
									fontFamily: FONT_MONO,
									color: r.color,
									fontSize: 11.5,
								}}
							>
								{r.rate}
							</div>
							<div style={{ fontWeight: 600, color: C.textSecondary }}>
								{r.app}
							</div>
						</div>
					);
				})}
			</div>

			{/* Bottom 408 Exam Reverse-Reading 3-Step Cards */}
			<div
				style={{
					flex: 1,
					display: "grid",
					gridTemplateColumns: "1fr 1fr 1fr",
					gap: 14,
					minHeight: 0,
				}}
			>
				{examSteps.map((s, idx) => {
					const op = interpolate(
						localFrame,
						[95 + idx * 24, 120 + idx * 24],
						[0, 1],
						{ extrapolateLeft: "clamp", extrapolateRight: "clamp" },
					);
					return (
						<div
							key={s.step}
							style={{
								opacity: op,
								background: C.card,
								border: `1.5px solid ${C.border}`,
								borderTop: `4px solid ${s.color}`,
								borderRadius: 13,
								padding: "13px 16px",
								display: "flex",
								flexDirection: "column",
								gap: 8,
							}}
						>
							<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
								<Badge text={s.step} color={s.color} bg={s.bg} mono />
								<span
									style={{
										fontSize: 14,
										fontWeight: 800,
										color: C.textPrimary,
									}}
								>
									{s.title}
								</span>
							</div>
							<div
								style={{
									fontSize: 12.2,
									fontWeight: 600,
									color: C.textSecondary,
									lineHeight: 1.55,
								}}
							>
								{s.body}
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION
// ============================================================================
export const CnLineCodingLesson: React.FC<CnLineCodingLessonProps> = ({
	lessonTitle = "基带信号编码方式全解（NRZ · RZ · NRZI · 曼彻斯特 · 差分曼彻斯特）",
}) => {
	const frame = useCurrentFrame();

	let chapterIdx = CHAPTERS.length - 1;
	for (let i = 0; i < CHAPTERS.length; i++) {
		const ch = CHAPTERS[i];
		if (frame >= ch.frame && frame < ch.frame + ch.duration) {
			chapterIdx = i;
			break;
		}
	}

	const chapter = CHAPTERS[chapterIdx];
	const localFrame = frame - chapter.frame;

	const stageFade = interpolate(
		localFrame,
		[0, 14, chapter.duration - 10, chapter.duration],
		[0, 1, 1, 0.92],
		{ extrapolateLeft: "clamp", extrapolateRight: "clamp" },
	);

	return (
		<AbsoluteFill
			style={{
				background: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				display: "flex",
				flexDirection: "column",
				width: VIDEO_WIDTH,
				height: VIDEO_HEIGHT,
				overflow: "hidden",
			}}
		>
			{/* BAND 1: HEADER (68px) */}
			<div
				style={{
					height: 68,
					padding: "0 24px",
					borderBottom: `1.5px solid ${C.border}`,
					background: C.bg,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
					<div
						style={{
							padding: "5px 11px",
							borderRadius: 8,
							background: C.indigo,
							color: "#FFFFFF",
							fontSize: 12,
							fontWeight: 900,
							letterSpacing: 0.3,
							whiteSpace: "nowrap",
							flexShrink: 0,
						}}
					>
						408 计网 · 第2章 物理层
					</div>
					<div
						style={{
							fontSize: 17.5,
							fontWeight: 900,
							color: C.textPrimary,
							whiteSpace: "nowrap",
							overflow: "hidden",
							textOverflow: "ellipsis",
						}}
					>
						{lessonTitle}
					</div>
				</div>

				{/* Chapter pills + Timer */}
				<div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
					{CHAPTERS.map((ch, idx) => {
						const isCurrent = idx === chapterIdx;
						const isDone = idx < chapterIdx;
						return (
							<div
								key={ch.id}
								style={{
									padding: "4px 9px",
									borderRadius: 7,
									border: `1.5px solid ${
										isCurrent
											? ch.accent
											: isDone
												? `${ch.accent}60`
												: C.border
									}`,
									background: isCurrent
										? ch.accent
										: isDone
											? ch.accentBg
											: C.card,
									color: isCurrent
										? "#FFFFFF"
										: isDone
											? ch.accent
											: C.textMuted,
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
							marginLeft: 6,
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

			{/* BAND 2: CHAPTER DESCRIPTION & FORMULA STRIP (58px) */}
			<div
				style={{
					height: 58,
					padding: "8px 24px 0 24px",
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
						borderRadius: 10,
						padding: "0 14px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 12,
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
							padding: "4px 10px",
							borderRadius: 7,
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

			{/* BAND 3: MAIN CONTENT STAGE (~514px) */}
			<div
				style={{
					flex: 1,
					padding: "10px 24px",
					opacity: stageFade,
					boxSizing: "border-box",
					minHeight: 0,
					overflow: "hidden",
				}}
			>
				{chapterIdx === 0 && <Chapter01Overview localFrame={localFrame} />}
				{chapterIdx === 1 && <Chapter02NrzRzNrzi localFrame={localFrame} />}
				{chapterIdx === 2 && <Chapter03Manchester localFrame={localFrame} />}
				{chapterIdx === 3 && (
					<Chapter04DiffManchester localFrame={localFrame} />
				)}
				{chapterIdx === 4 && (
					<Chapter05ComparisonAndExam localFrame={localFrame} />
				)}
			</div>

			{/* BAND 4: FOOTER WITH CHAPTER PROGRESS BAR & 408 MNEMONIC (80px) */}
			<div
				style={{
					height: 80,
					padding: "8px 24px 10px 24px",
					borderTop: `1.5px solid ${C.border}`,
					background: C.card,
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				{/* Segmented Chapter Progress Bar */}
				<div style={{ display: "flex", gap: 6, width: "100%" }}>
					{CHAPTERS.map((ch, idx) => {
						const segProgress =
							idx < chapterIdx
								? 1
								: idx > chapterIdx
									? 0
									: clamp01(localFrame / ch.duration);
						return (
							<div
								key={`prog-${ch.id}`}
								style={{
									flex: ch.duration,
									display: "flex",
									flexDirection: "column",
									gap: 3,
								}}
							>
								<div
									style={{
										height: 6,
										borderRadius: 999,
										background: C.border,
										overflow: "hidden",
									}}
								>
									<div
										style={{
											height: "100%",
											width: `${segProgress * 100}%`,
											background: ch.accent,
											borderRadius: 999,
										}}
									/>
								</div>
								<div
									style={{
										fontSize: 10,
										fontWeight: idx === chapterIdx ? 800 : 600,
										color:
											idx === chapterIdx ? ch.accent : C.textMuted,
										whiteSpace: "nowrap",
										overflow: "hidden",
										textOverflow: "ellipsis",
									}}
								>
									{ch.label}
								</div>
							</div>
						);
					})}
				</div>

				{/* Mnemonic Row */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 12,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
						<Badge
							text="408 考点助记"
							color={chapter.accent}
							bg={chapter.accentBg}
						/>
						<span
							style={{
								fontSize: 12.2,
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
							fontSize: 11.5,
							fontWeight: 700,
							fontFamily: FONT_MONO,
							color: C.textMuted,
							whiteSpace: "nowrap",
							flexShrink: 0,
						}}
					>
						Aqua Blog · 408 Line Coding
					</span>
				</div>
			</div>
		</AbsoluteFill>
	);
};

export default CnLineCodingLesson;
