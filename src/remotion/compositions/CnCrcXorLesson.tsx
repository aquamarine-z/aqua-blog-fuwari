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
export const DURATION_IN_FRAMES = 2100;

export interface CnCrcXorLessonProps extends Record<string, unknown> {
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
	paper: "#FFFEFA",
	card: "#F8FAFC",
	cardAlt: "#F1F5F9",
	border: "#E2E8F0",
	borderStrong: "#CBD5E1",
	lineDark: "#1E293B",
	lineMid: "#334155",
	textPrimary: "#0F172A",
	textSecondary: "#475569",
	textMuted: "#94A3B8",

	indigo: "#6366F1",
	indigoDark: "#4338CA",
	indigoBg: "#EEF2FF",

	amber: "#D97706",
	amberDark: "#B45309",
	amberBg: "#FEF3C7",

	sky: "#0284C7",
	skyBg: "#E0F2FE",
	skyTint: "rgba(2, 132, 199, 0.06)",

	emerald: "#059669",
	emeraldBg: "#D1FAE5",
	emeraldTint: "rgba(5, 150, 105, 0.08)",

	rose: "#E11D48",
	roseBg: "#FFE4E6",
} as const;

const FONT_SANS =
	"'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_MONO = "'Noto Sans Mono CJK SC', ui-monospace, monospace";

const easeOutCubic = Easing.out(Easing.cubic);
const easeInOutCubic = Easing.inOut(Easing.cubic);

// ============================================================================
// 5 CHAPTERS — 2100 FRAMES TOTAL (70.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "crc-principle-padding",
		num: "01",
		label: "01 CRC 原理与补零规则",
		frame: 0,
		duration: 300,
		description:
			"由生成多项式 G(x) = x³ + x² + 1 确定除数 P = 1101（r = 3），在原始数据 M = 101001 后补 r = 3 个 0 得 101001000",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "G(x) = x³+x²+1 ⇒ P = 1101 (4位, r=3) · M' = 101001000",
		mnemonic:
			"除数位数 = r + 1，数据后补 r 个 0；模 2 运算即按位异或 XOR，同为 0、异为 1，不进位也不借位",
	},
	{
		id: "mod2-draft-rounds-1-2",
		num: "02",
		label: "02 草稿纸模2竖式（前两轮）",
		frame: 300,
		duration: 540,
		description:
			"按考场草稿纸真实写法：每次消去前导 0 后直接拉下下一位；若不足 4 位则上商 0 并连续再拉一位，绝不浪费两行减 0000",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "第1~2轮商：1 1 0 · 凑满 4 位再异或 1101",
		mnemonic:
			"考场草稿口诀：去前导 0 后拉下一位；够 4 位就商 1 异或除数，仅 3 位不够除就商 0 再拉一位！",
	},
	{
		id: "mod2-draft-rounds-3-4",
		num: "03",
		label: "03 草稿纸模2竖式（后两轮得 FCS）",
		frame: 840,
		duration: 600,
		description:
			"继续拉下补零位完成第 3、4 轮异或，一页草稿直接算出完整商 Q = 110101 与最终 3 位余数 FCS = 001",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "商 Q = 110101  ·  最终 3 位余数 FCS = 001",
		mnemonic:
			"最后一轮 1100 ⊕ 1101 = 0001，去掉消去的最高位 0 得 r = 3 位余数 FCS = 001，前导 0 不可省略！",
	},
	{
		id: "frame-assembly-verify",
		num: "04",
		label: "04 拼接发送帧与接收端验证",
		frame: 1440,
		duration: 330,
		description:
			"发送帧 T = 101001 + 001 = 101001001；接收端用 P = 1101 模 2 相除，余数 000 校验通过，非 0 则判错丢弃",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "发送帧 T = 101001001  ·  T mod₂ 1101 = 000 (无差错 ✓)",
		mnemonic:
			"接收端除以同一生成多项式 P：余数为全 0 认为无差错并剥离 FCS；余数非 0 说明必有差错，直接丢弃该帧",
	},
	{
		id: "exam-408-traps",
		num: "05",
		label: "05 408 高频考点与易错陷阱",
		frame: 1770,
		duration: 330,
		description:
			"总结 408 计网 CRC 三大必考陷阱：补 r 个 0、余数定长 r 位、数据链路层 CRC 仅检错不纠错且不保证可靠传输",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "CRC 仅实现无比特差错检测 ≠ 可靠传输（无丢失/失序/重复）",
		mnemonic:
			"408 黄金口诀：阶数 r 决定补零数与 FCS 位数；CRC 只检错不纠错，丢弃重传靠高层或确认机制",
	},
];

// ============================================================================
// EXACT VERIFIED CRC MATH DATA (M = 101001, P = 1101, r = 3)
// ============================================================================
const DATA_BITS = [1, 0, 1, 0, 0, 1] as const;
const DIVISOR_BITS = [1, 1, 0, 1] as const;
const PADDED_BITS = [1, 0, 1, 0, 0, 1, 0, 0, 0] as const;
const FCS_BITS = [0, 0, 1] as const;

// Receiver verification using the same authentic 4-round scratch-paper method
interface CompactVerifyRound {
	round: number;
	top: string;
	divisor: string;
	rem: string;
	bringDown: string;
	diverged?: boolean;
}

const VERIFY_OK_ROUNDS: CompactVerifyRound[] = [
	{ round: 1, top: "1010", divisor: "1101", rem: "111", bringDown: "拉 0 → 1110" },
	{
		round: 2,
		top: "1110",
		divisor: "1101",
		rem: "11",
		bringDown: "拉 1(商0) 再拉 0 → 1110",
	},
	{
		round: 3,
		top: "1110",
		divisor: "1101",
		rem: "11",
		bringDown: "拉 0(商0) 再拉 1 → 1101",
	},
	{ round: 4, top: "1101", divisor: "1101", rem: "000", bringDown: "余数 000 ✓" },
];

const VERIFY_ERR_ROUNDS: CompactVerifyRound[] = [
	{ round: 1, top: "1010", divisor: "1101", rem: "111", bringDown: "拉 0 → 1110" },
	{
		round: 2,
		top: "1110",
		divisor: "1101",
		rem: "11",
		bringDown: "拉 1(商0) 再拉 0 → 1110",
	},
	{
		round: 3,
		top: "1110",
		divisor: "1101",
		rem: "11",
		bringDown: "拉 1*(商0) 再拉 1 → 1111",
		diverged: true,
	},
	{
		round: 4,
		top: "1111",
		divisor: "1101",
		rem: "010",
		bringDown: "余数 010 ≠ 000 ✗",
		diverged: true,
	},
];

// ============================================================================
// UTILITY HELPERS & SHARED PRIMITIVES
// ============================================================================
const formatTime = (frame: number): string => {
	const totalSec = Math.floor(frame / VIDEO_FPS);
	const mins = Math.floor(totalSec / 60);
	const secs = totalSec % 60;
	return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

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
			background: bg,
			border: `1px solid ${color}40`,
			color,
			fontSize: 11.5,
			fontWeight: 800,
			fontFamily: mono ? FONT_MONO : FONT_SANS,
			whiteSpace: "nowrap",
			flexShrink: 0,
		}}
	>
		{text}
	</span>
);

const Card: React.FC<{
	title?: string;
	badge?: string;
	badgeColor?: string;
	badgeBg?: string;
	accentLeft?: string;
	style?: React.CSSProperties;
	children: React.ReactNode;
}> = ({
	title,
	badge,
	badgeColor = C.indigo,
	badgeBg = C.indigoBg,
	accentLeft,
	style,
	children,
}) => (
	<div
		style={{
			background: C.card,
			border: `1.5px solid ${C.border}`,
			borderLeft: accentLeft
				? `4px solid ${accentLeft}`
				: `1.5px solid ${C.border}`,
			borderRadius: 12,
			padding: "12px 16px",
			boxSizing: "border-box",
			overflow: "hidden",
			display: "flex",
			flexDirection: "column",
			...style,
		}}
	>
		{(title || badge) && (
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					marginBottom: 10,
					flexShrink: 0,
				}}
			>
				{title && (
					<span
						style={{
							fontSize: 14,
							fontWeight: 800,
							color: C.textPrimary,
							letterSpacing: "-0.01em",
						}}
					>
						{title}
					</span>
				)}
				{badge && <Badge text={badge} color={badgeColor} bg={badgeBg} mono />}
			</div>
		)}
		{children}
	</div>
);

/** Clean bottom bracket under a group of bare monospace digits (no boxes!) */
const UnderBracket: React.FC<{
	color: string;
	label: string;
	width?: number | string;
}> = ({ color, label, width = "100%" }) => (
	<div
		style={{
			width,
			display: "flex",
			flexDirection: "column",
			alignItems: "center",
			marginTop: 2,
		}}
	>
		<div
			style={{
				width: "100%",
				height: 6,
				borderLeft: `1.5px solid ${color}`,
				borderRight: `1.5px solid ${color}`,
				borderBottom: `1.5px solid ${color}`,
				borderBottomLeftRadius: 3,
				borderBottomRightRadius: 3,
				boxSizing: "border-box",
			}}
		/>
		<span
			style={{
				marginTop: 3,
				fontSize: 11,
				fontWeight: 800,
				color,
				whiteSpace: "nowrap",
			}}
		>
			{label}
		</span>
	</div>
);

// ============================================================================
// CHAPTER 01: CRC 原理与补零规则 (frames 0..300) — CLEAN BARE MONOSPACE
// ============================================================================
const Chapter01PrinciplePadding: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	const p1 = spring({
		frame: localFrame,
		fps,
		config: { damping: 18, stiffness: 140 },
	});
	const p2 = spring({
		frame: Math.max(0, localFrame - 48),
		fps,
		config: { damping: 18, stiffness: 140 },
	});
	const p3 = spring({
		frame: Math.max(0, localFrame - 110),
		fps,
		config: { damping: 16, stiffness: 130 },
	});

	const zeroPop = [0, 1, 2].map((i) =>
		spring({
			frame: Math.max(0, localFrame - (132 + i * 18)),
			fps,
			config: { damping: 14, stiffness: 160 },
		}),
	);

	const activeXorRow = Math.floor(localFrame / 40) % 4;
	const xorRows = [
		{ a: 0, b: 0, res: 0, note: "相同为 0" },
		{ a: 1, b: 1, res: 0, note: "相同为 0（无进位）" },
		{ a: 0, b: 1, res: 1, note: "相异为 1" },
		{ a: 1, b: 0, res: 1, note: "相异为 1（无借位）" },
	];

	const polyTerms = [
		{ coeff: 1, exp: "x³", active: true },
		{ coeff: 1, exp: "x²", active: true },
		{ coeff: 0, exp: "x¹", active: false },
		{ coeff: 1, exp: "1", active: true },
	];

	const DIGIT_COL = 34;

	return (
		<div
			style={{
				display: "flex",
				gap: 16,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* LEFT COLUMN (60%): CLEAN BARE MONOSPACE REPRESENTATION */}
			<div
				style={{
					flex: "0 0 60%",
					display: "flex",
					flexDirection: "column",
					gap: 12,
					minHeight: 0,
				}}
			>
				{/* Step 1: Original Data M */}
				<Card
					title="① 待发送原始数据 M（6 比特）"
					badge="k = 6 bits"
					badgeColor={C.indigo}
					badgeBg={C.indigoBg}
					accentLeft={C.indigo}
					style={{
						opacity: clamp01(p1),
						transform: `translateY(${(1 - p1) * 12}px)`,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							gap: 14,
						}}
					>
						<div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
							<div style={{ display: "flex", alignItems: "baseline" }}>
								{DATA_BITS.map((b, i) => (
									<div
										key={`m-${i}`}
										style={{
											width: DIGIT_COL,
											textAlign: "center",
											fontFamily: FONT_MONO,
											fontSize: 26,
											fontWeight: 800,
											color: C.indigoDark,
											lineHeight: 1.2,
										}}
									>
										{b}
									</div>
								))}
							</div>
							<UnderBracket color={C.indigo} label="原始数据 M = 101001" />
						</div>

						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 9,
								padding: "9px 14px",
								fontSize: 12.5,
								color: C.textSecondary,
								lineHeight: 1.6,
							}}
						>
							<div>
								数据比特串：
								<strong style={{ fontFamily: FONT_MONO, color: C.indigoDark }}>
									101001
								</strong>
							</div>
							<div>
								目标：求出 <strong style={{ color: C.emerald }}>r = 3</strong> 位帧检验序列{" "}
								<strong style={{ color: C.emerald }}>FCS</strong>
							</div>
						</div>
					</div>
				</Card>

				{/* Step 2: Generator Polynomial G(x) -> P */}
				<Card
					title="② 生成多项式 G(x) 与除数 P"
					badge="r = 3 · 除数 4 位"
					badgeColor={C.amber}
					badgeBg={C.amberBg}
					accentLeft={C.amber}
					style={{
						opacity: clamp01(p2),
						transform: `translateY(${(1 - p2) * 12}px)`,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							gap: 14,
						}}
					>
						<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 16,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								G(x) ={" "}
								<span style={{ color: C.amberDark }}>x³</span> +{" "}
								<span style={{ color: C.amberDark }}>x²</span> +{" "}
								<span style={{ color: C.textMuted }}>0·x¹</span> +{" "}
								<span style={{ color: C.amberDark }}>1</span>
							</div>
							<div style={{ fontSize: 12.5, color: C.textSecondary }}>
								最高次幂{" "}
								<strong style={{ color: C.amberDark, fontFamily: FONT_MONO }}>
									r = 3
								</strong>
								，系数按降幂排列得 4 位除数{" "}
								<strong style={{ color: C.amberDark, fontFamily: FONT_MONO }}>
									P = 1101
								</strong>
							</div>
						</div>

						{/* Clean aligned exponent + bare digit columns */}
						<div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
							<div style={{ display: "flex" }}>
								{polyTerms.map((item, idx) => (
									<div
										key={`poly-${idx}`}
										style={{
											width: 36,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
										}}
									>
										<span
											style={{
												fontSize: 11.5,
												fontFamily: FONT_MONO,
												fontWeight: 700,
												color: item.active ? C.amber : C.textMuted,
											}}
										>
											{item.exp}
										</span>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 25,
												fontWeight: 800,
												color: item.active ? C.amberDark : C.textMuted,
												borderBottom: item.active
													? `2px solid ${C.amber}`
													: `2px dashed ${C.borderStrong}`,
												padding: "0 4px",
												lineHeight: 1.25,
											}}
										>
											{item.coeff}
										</span>
									</div>
								))}
							</div>
						</div>
					</div>
				</Card>

				{/* Step 3: Append r=3 Zeros */}
				<Card
					title="③ 原始数据末尾补 r = 3 个 0（等价于 M · 2³）"
					badge="被除数 M' = 101001000 (9位)"
					badgeColor={C.sky}
					badgeBg={C.skyBg}
					accentLeft={C.sky}
					style={{
						flex: 1,
						opacity: clamp01(p3),
						transform: `translateY(${(1 - p3) * 12}px)`,
						justifyContent: "space-between",
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "flex-start",
							justifyContent: "center",
							gap: 10,
							paddingTop: 8,
						}}
					>
						{/* 6 data digits */}
						<div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
							<div style={{ display: "flex" }}>
								{DATA_BITS.map((b, i) => (
									<div
										key={`pad-d-${i}`}
										style={{
											width: 36,
											textAlign: "center",
											fontFamily: FONT_MONO,
											fontSize: 28,
											fontWeight: 800,
											color: C.textPrimary,
											lineHeight: 1.2,
										}}
									>
										{b}
									</div>
								))}
							</div>
							<UnderBracket color={C.indigo} label="原始数据 6 位" />
						</div>

						{/* 3 appended zeros */}
						<div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
							<div style={{ display: "flex" }}>
								{[0, 1, 2].map((zIdx) => (
									<div
										key={`pad-z-${zIdx}`}
										style={{
											width: 36,
											textAlign: "center",
											fontFamily: FONT_MONO,
											fontSize: 28,
											fontWeight: 800,
											color: C.amber,
											lineHeight: 1.2,
											opacity: clamp01(zeroPop[zIdx]),
											transform: `translateY(${(1 - zeroPop[zIdx]) * 8}px)`,
										}}
									>
										0
									</div>
								))}
							</div>
							<UnderBracket color={C.amber} label="补 r = 3 个 0" />
						</div>
					</div>

					<div
						style={{
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 8,
							padding: "8px 12px",
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							fontSize: 12.5,
							color: C.textSecondary,
						}}
					>
						<span>
							补零规则：除数 <strong style={{ fontFamily: FONT_MONO }}>1101</strong> 有 4
							位，则末尾补{" "}
							<strong style={{ color: C.amberDark }}>4 − 1 = 3 个 0</strong>
						</span>
						<span style={{ fontFamily: FONT_MONO, fontWeight: 800, color: C.sky }}>
							9 bits ÷ 4 bits → 商 6 位, 余 3 位
						</span>
					</div>
				</Card>
			</div>

			{/* RIGHT COLUMN (40%): XOR TRUTH TABLE & WORKFLOW */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
					minHeight: 0,
				}}
			>
				<Card
					title="模 2 异或运算（XOR / ⊕）真值表"
					badge="不进位 · 不借位"
					badgeColor={C.rose}
					badgeBg={C.roseBg}
					accentLeft={C.rose}
				>
					<div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
						{xorRows.map((row, idx) => {
							const isActive = idx === activeXorRow;
							const isOne = row.res === 1;
							return (
								<div
									key={`xor-${idx}`}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "8px 12px",
										borderRadius: 9,
										background: isActive
											? isOne
												? C.roseBg
												: C.skyBg
											: C.bg,
										border: `1.5px solid ${
											isActive ? (isOne ? C.rose : C.sky) : C.border
										}`,
									}}
								>
									<div
										style={{
											fontFamily: FONT_MONO,
											fontSize: 17,
											fontWeight: 800,
											color: C.textPrimary,
											display: "flex",
											alignItems: "center",
											gap: 10,
										}}
									>
										<span>{row.a}</span>
										<span style={{ color: C.sky }}>⊕</span>
										<span>{row.b}</span>
										<span style={{ color: C.textMuted }}>=</span>
										<span
											style={{
												color: isOne ? C.rose : C.textSecondary,
												fontWeight: 900,
											}}
										>
											{row.res}
										</span>
									</div>
									<span
										style={{
											fontSize: 12,
											fontWeight: 700,
											color: isActive
												? isOne
													? C.rose
													: C.sky
												: C.textSecondary,
										}}
									>
										{row.note}
									</span>
								</div>
							);
						})}
					</div>
				</Card>

				<Card
					title="CRC 编码与校验四步流程"
					badge="408 必考框架"
					badgeColor={C.emerald}
					badgeBg={C.emeraldBg}
					accentLeft={C.emerald}
					style={{ flex: 1, justifyContent: "space-between" }}
				>
					{[
						{
							step: "1",
							title: "末尾补 r 个 0",
							desc: "M = 101001 后补 3 个 0 → 101001000",
							color: C.indigo,
						},
						{
							step: "2",
							title: "草稿纸模 2 长除",
							desc: "用 P = 1101 连续异或，不够 4 位商 0 再拉一位",
							color: C.sky,
						},
						{
							step: "3",
							title: "拼接 r 位余数 FCS",
							desc: "将 3 位余数 001 替换补零位 → 发送帧 101001001",
							color: C.emerald,
						},
						{
							step: "4",
							title: "接收端除以 P 验算",
							desc: "余数 = 000 放行；余数 ≠ 0 必有差错，直接丢弃",
							color: C.amber,
						},
					].map((item) => (
						<div
							key={item.step}
							style={{
								display: "flex",
								alignItems: "center",
								gap: 10,
								padding: "6px 10px",
								borderRadius: 8,
								background: C.bg,
								border: `1px solid ${C.border}`,
							}}
						>
							<span
								style={{
									width: 22,
									height: 22,
									borderRadius: "50%",
									background: `${item.color}18`,
									color: item.color,
									fontFamily: FONT_MONO,
									fontSize: 12,
									fontWeight: 900,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									flexShrink: 0,
								}}
							>
								{item.step}
							</span>
							<div style={{ minWidth: 0 }}>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										color: C.textPrimary,
									}}
								>
									{item.title}
								</div>
								<div
									style={{
										fontSize: 11.5,
										color: C.textSecondary,
										whiteSpace: "nowrap",
										overflow: "hidden",
										textOverflow: "ellipsis",
									}}
								>
									{item.desc}
								</div>
							</div>
						</div>
					))}
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTERS 02 & 03: AUTHENTIC SCRATCH-PAPER LONG DIVISION (frames 300..1440)
// Continuous 1-page vertical draft (divisionFrame: 0..1139)
// ============================================================================
// Timeline (divisionFrame = globalFrame - 300):
// Round 1 (0..240):
//   0..30:   Show dividend + divisor + highlight active window col 0..3 (1010)
//   30..85:  Write Q[3]=1, show Divisor 1101 at col 0..3 + line
//   85..160: XOR 1010 ^ 1101 = 0111 -> write 1 1 1 at col 1..3 (col 0 blank)
//   160..240: Drop D[4]=0 along col 4 -> same row becomes 1 1 1 0 at col 1..4
// Round 2 (240..540):
//   240..300: Write Q[4]=1, show Divisor 1101 at col 1..4 + line
//   300..375: XOR 1110 ^ 1101 = 0011 -> write 1 1 at col 3..4 (col 1,2 blank)
//   375..455: Drop D[5]=1 along col 5 -> 1 1 1 (only 3 bits!) -> Q[5]=0!
//   455..540: Drop D[6]=0 along col 6 -> same row becomes 1 1 1 0 at col 3..6
// Round 3 (540..840):
//   540..600: Write Q[6]=1, show Divisor 1101 at col 3..6 + line
//   600..675: XOR 1110 ^ 1101 = 0011 -> write 1 1 at col 5..6 (col 3,4 blank)
//   675..755: Drop D[7]=0 along col 7 -> 1 1 0 (only 3 bits!) -> Q[7]=0!
//   755..840: Drop D[8]=0 along col 8 -> same row becomes 1 1 0 0 at col 5..8
// Round 4 (840..1140):
//   840..900: Write Q[8]=1, show Divisor 1101 at col 5..8 + line
//   900..990: XOR 1100 ^ 1101 = 0001 -> write 0 0 1 at col 6..8 in Emerald
//   990..1140: Final highlight: FCS = 001, Q = 110101

const COL_W = 34;
const LEFT_GUTTER = 122; // Space for "1101 )" to the left of col 0
const ROW_H = 34;

// Exact Y positions (relative to the scratch paper grid origin)
const Y_QUOTIENT = 4;
const Y_TOP_BAR = 38;
const Y_DIVIDEND = 44;
const Y_R1_DIV = 82;
const Y_R1_LINE = 115;
const Y_R1_REM = 120;
const Y_R2_DIV = 156;
const Y_R2_LINE = 189;
const Y_R2_REM = 194;
const Y_R3_DIV = 230;
const Y_R3_LINE = 263;
const Y_R3_REM = 268;
const Y_R4_DIV = 304;
const Y_R4_LINE = 337;
const Y_R4_REM = 344;

const colX = (col: number): number => LEFT_GUTTER + col * COL_W;

const DraftDigit: React.FC<{
	col: number;
	top: number;
	value: number | string;
	color?: string;
	opacity?: number;
	scale?: number;
	weight?: number;
	underlineColor?: string;
}> = ({
	col,
	top,
	value,
	color = C.textPrimary,
	opacity = 1,
	scale = 1,
	weight = 800,
	underlineColor,
}) => (
	<div
		style={{
			position: "absolute",
			left: colX(col),
			top,
			width: COL_W,
			height: ROW_H,
			display: "flex",
			alignItems: "center",
			justifyContent: "center",
			fontFamily: FONT_MONO,
			fontSize: 24,
			fontWeight: weight,
			color,
			opacity: clamp01(opacity),
			transform: `scale(${scale})`,
			lineHeight: 1,
			userSelect: "none",
		}}
	>
		<span
			style={{
				borderBottom: underlineColor ? `2.5px solid ${underlineColor}` : "none",
				paddingBottom: underlineColor ? 1 : 0,
			}}
		>
			{value}
		</span>
	</div>
);

interface DropArrowProps {
	col: number;
	targetRowTop: number;
	progress: number; // 0..1 animated descent
	active: boolean;
}

const VerticalDropArrow: React.FC<DropArrowProps> = ({
	col,
	targetRowTop,
	progress,
	active,
}) => {
	if (progress <= 0.01) return null;
	const x = colX(col) + COL_W / 2;
	const startY = Y_DIVIDEND + ROW_H - 2;
	const endY = targetRowTop + 2;
	const currentY = startY + (endY - startY) * clamp01(progress);
	const arrowOpacity = active ? 0.9 : 0.2;

	return (
		<g opacity={arrowOpacity}>
			<line
				x1={x}
				y1={startY}
				x2={x}
				y2={currentY}
				stroke={C.sky}
				strokeWidth={active ? 1.6 : 1.1}
				strokeDasharray="3.5 3.5"
			/>
			{progress > 0.75 && (
				<polygon
					points={`${x - 3.5},${currentY - 5} ${x + 3.5},${currentY - 5} ${x},${currentY + 1}`}
					fill={C.sky}
				/>
			)}
		</g>
	);
};

interface XorInspectorData {
	roundLabel: string;
	topBits: [number, number, number, number];
	botBits: [number, number, number, number];
	resBits: [number, number, number, number];
	showResult: boolean;
	isFinal: boolean;
	stepBadge: string;
	headline: string;
	detail: string;
	callout?: string;
}

const getStageInfo = (f: number): XorInspectorData => {
	if (f < 240) {
		const showResult = f >= 85;
		if (f < 30) {
			return {
				roundLabel: "第 1 轮（列 0 ~ 3）",
				topBits: [1, 0, 1, 0],
				botBits: [1, 1, 0, 1],
				resBits: [0, 1, 1, 1],
				showResult: false,
				isFinal: false,
				stepBadge: "第 1 轮 · 对齐首位",
				headline: "取被除数前 4 位 1010，首位为 1 → 上商 1",
				detail:
					"商的第 1 位写在列 3 正上方，除数 1101 对齐列 0~3 准备做按位异或。",
			};
		}
		if (f < 160) {
			return {
				roundLabel: "第 1 轮（列 0 ~ 3）",
				topBits: [1, 0, 1, 0],
				botBits: [1, 1, 0, 1],
				resBits: [0, 1, 1, 1],
				showResult,
				isFinal: false,
				stepBadge: "第 1 轮 · 按位异或",
				headline: "1010 ⊕ 1101 = 0111，前导 0 留空不写",
				detail:
					"草稿纸上直接略去最高位消掉的 0，在列 1~3 写下有效余数 111。",
			};
		}
		return {
			roundLabel: "第 1 轮（列 0 ~ 3）",
			topBits: [1, 0, 1, 0],
			botBits: [1, 1, 0, 1],
			resBits: [0, 1, 1, 1],
			showResult: true,
			isFinal: false,
			stepBadge: "第 1 轮 · 拉下下一位",
			headline: "在同一行直接拉下列 4 的「0」凑成 1110",
			detail:
				"不需要把 111 再抄一遍！直接把列 4 的 0 拉到 111 右边，凑满 4 位 1110 进入第 2 轮。",
		};
	}

	if (f < 540) {
		const showResult = f >= 300;
		if (f < 375) {
			return {
				roundLabel: "第 2 轮（列 1 ~ 4）",
				topBits: [1, 1, 1, 0],
				botBits: [1, 1, 0, 1],
				resBits: [0, 0, 1, 1],
				showResult,
				isFinal: false,
				stepBadge: "第 2 轮 · 商 1 异或",
				headline: "列 4 上商 1，计算 1110 ⊕ 1101 = 0011",
				detail:
					"前两位 1⊕1 全部消成 0，草稿纸上留空列 1、2，只写下有效余数 11（列 3~4）。",
			};
		}
		if (f < 455) {
			return {
				roundLabel: "第 2 轮（列 1 ~ 4）",
				topBits: [1, 1, 1, 0],
				botBits: [1, 1, 0, 1],
				resBits: [0, 0, 1, 1],
				showResult: true,
				isFinal: false,
				stepBadge: "关键技巧 · 不够 4 位商 0",
				headline: "拉下列 5 的「1」得 111，仅 3 位不够除！",
				detail:
					"真实草稿从不浪费两行去减 0000：看到只有 3 位 111，直接在列 5 上商「0」，准备再拉一位！",
				callout: "仅 3 位不够除 → 列 5 上商 0，再拉下一位！",
			};
		}
		return {
			roundLabel: "第 2 轮（列 1 ~ 4）",
			topBits: [1, 1, 1, 0],
			botBits: [1, 1, 0, 1],
			resBits: [0, 0, 1, 1],
			showResult: true,
			isFinal: false,
			stepBadge: "第 2 轮 · 连续再拉一位",
			headline: "同一行再拉下列 6 的补零「0」，凑满 4 位 1110",
			detail:
				"现在列 3~6 为 1110（满 4 位），直接对齐除数 1101 开始第 3 轮异或。",
			callout: "列 5 商 0 + 拉下列 6 的 0 → 同一行得 1110",
		};
	}

	if (f < 840) {
		const showResult = f >= 600;
		if (f < 675) {
			return {
				roundLabel: "第 3 轮（列 3 ~ 6）",
				topBits: [1, 1, 1, 0],
				botBits: [1, 1, 0, 1],
				resBits: [0, 0, 1, 1],
				showResult,
				isFinal: false,
				stepBadge: "第 3 轮 · 商 1 异或",
				headline: "列 6 上商 1，计算 1110 ⊕ 1101 = 0011",
				detail:
					"再次消去前两位 0，留空列 3、4，在列 5~6 写下有效余数 11。",
			};
		}
		if (f < 755) {
			return {
				roundLabel: "第 3 轮（列 3 ~ 6）",
				topBits: [1, 1, 1, 0],
				botBits: [1, 1, 0, 1],
				resBits: [0, 0, 1, 1],
				showResult: true,
				isFinal: false,
				stepBadge: "关键技巧 · 再次商 0",
				headline: "拉下列 7 的补零「0」得 110，仅 3 位不够除！",
				detail:
					"同样不写减 0000：在列 7 直接上商「0」，紧接着把最后一位补零拉下来！",
				callout: "仅 3 位不够除 → 列 7 上商 0，再拉下一位！",
			};
		}
		return {
			roundLabel: "第 3 轮（列 3 ~ 6）",
			topBits: [1, 1, 1, 0],
			botBits: [1, 1, 0, 1],
			resBits: [0, 0, 1, 1],
			showResult: true,
			isFinal: false,
			stepBadge: "第 3 轮 · 拉下末位",
			headline: "同一行拉下末位列 8 的「0」，凑满 4 位 1100",
			detail:
				"所有被除数比特都已拉下，列 5~8 为 1100，进入最后一轮模 2 异或！",
			callout: "列 7 商 0 + 拉下末位 0 → 同一行得 1100",
		};
	}

	const showResult = f >= 900;
	if (f < 990) {
		return {
			roundLabel: "第 4 轮（列 5 ~ 8）",
			topBits: [1, 1, 0, 0],
			botBits: [1, 1, 0, 1],
			resBits: [0, 0, 0, 1],
			showResult,
			isFinal: true,
			stepBadge: "第 4 轮 · 末轮异或",
			headline: "列 8 上商 1，计算 1100 ⊕ 1101 = 0001",
			detail:
				"去掉消去的最高位 0（列 5 留空），保留定长 r = 3 位余数：0 0 1！",
		};
	}

	return {
		roundLabel: "第 4 轮（计算完成）",
		topBits: [1, 1, 0, 0],
		botBits: [1, 1, 0, 1],
		resBits: [0, 0, 0, 1],
		showResult: true,
		isFinal: true,
		stepBadge: "计算完成 · 得到 FCS",
		headline: "完整商 Q = 110101，3 位余数 FCS = 001",
		detail:
			"注意：余数必须保留 r = 3 位（列 6~8 的 001），绝不可省去前导 0 写成 1！",
		callout: "最终校验码 FCS = 001（共 4 轮异或，一页草稿写完！）",
	};
};

const ScratchPaperDivision: React.FC<{ divisionFrame: number }> = ({
	divisionFrame,
}) => {
	const { fps } = useVideoConfig();
	const f = Math.max(0, divisionFrame);
	const info = getStageInfo(f);

	const fadeIn = (start: number, dur = 16) =>
		interpolate(f, [start, start + dur], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: easeOutCubic,
		});

	const popIn = (start: number) =>
		f < start
			? 0
			: spring({
					frame: f - start,
					fps,
					config: { damping: 16, stiffness: 170 },
				});

	const dropProg = (start: number, dur = 28) =>
		interpolate(f, [start, start + dur], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: easeInOutCubic,
		});

	// Quotient bits at col 3..8: [1, 1, 0, 1, 0, 1]
	const qReveal: Array<{ col: number; bit: number; start: number; isZeroSkip?: boolean }> = [
		{ col: 3, bit: 1, start: 32 },
		{ col: 4, bit: 1, start: 245 },
		{ col: 5, bit: 0, start: 405, isZeroSkip: true },
		{ col: 6, bit: 1, start: 545 },
		{ col: 7, bit: 0, start: 705, isZeroSkip: true },
		{ col: 8, bit: 1, start: 845 },
	];

	// Active subtle pale highlight band coordinates
	let activeBand: { top: number; height: number; leftCol: number; cols: number; color?: string } | null =
		null;
	if (f < 160) {
		activeBand = { top: Y_DIVIDEND - 2, height: 74, leftCol: 0, cols: 4 };
	} else if (f < 240) {
		activeBand = { top: Y_R1_REM - 2, height: ROW_H + 4, leftCol: 1, cols: 4 };
	} else if (f < 375) {
		activeBand = { top: Y_R1_REM - 2, height: 74, leftCol: 1, cols: 4 };
	} else if (f < 540) {
		activeBand = { top: Y_R2_REM - 2, height: ROW_H + 4, leftCol: 3, cols: 4 };
	} else if (f < 675) {
		activeBand = { top: Y_R2_REM - 2, height: 74, leftCol: 3, cols: 4 };
	} else if (f < 840) {
		activeBand = { top: Y_R3_REM - 2, height: ROW_H + 4, leftCol: 5, cols: 4 };
	} else if (f < 990) {
		activeBand = { top: Y_R3_REM - 2, height: 74, leftCol: 5, cols: 4 };
	} else {
		activeBand = {
			top: Y_R4_REM - 2,
			height: ROW_H + 4,
			leftCol: 6,
			cols: 3,
			color: C.emeraldTint,
		};
	}

	// Inline scratch-paper annotations on the right side of the active rows
	const r2SkipCalloutOp = f >= 390 && f < 540 ? fadeIn(390, 14) : f >= 540 ? 0.55 : 0;
	const r3SkipCalloutOp = f >= 690 && f < 840 ? fadeIn(690, 14) : f >= 840 ? 0.55 : 0;
	const fcsBadgePop = popIn(965);

	return (
		<div
			style={{
				display: "flex",
				gap: 16,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* LEFT COLUMN (61%): AUTHENTIC 1-PAGE SCRATCH PAPER */}
			<Card
				title="考场草稿纸：模 2 异或长除法竖式（完整一页）"
				badge={f < 540 ? "前两轮 · 商 1 1 0" : f < 990 ? "后两轮 · 商 1 0 1" : "商 110101 · 余 001"}
				badgeColor={f >= 965 ? C.emerald : C.sky}
				badgeBg={f >= 965 ? C.emeraldBg : C.skyBg}
				accentLeft={f >= 965 ? C.emerald : C.sky}
				style={{
					flex: "0 0 61%",
					minHeight: 0,
					background: C.paper,
				}}
			>
				{/* Subtle ruled scratch-paper canvas */}
				<div
					style={{
						position: "relative",
						flex: 1,
						minHeight: 0,
						backgroundImage:
							"radial-gradient(#CBD5E1 0.8px, transparent 0.8px)",
						backgroundSize: "18px 18px",
						borderRadius: 8,
						border: `1px solid ${C.border}`,
						backgroundColor: C.paper,
						overflow: "hidden",
					}}
				>
					{/* Soft pale highlight band for active XOR / drop row */}
					{activeBand && (
						<div
							style={{
								position: "absolute",
								left: colX(activeBand.leftCol) - 6,
								top: activeBand.top,
								width: activeBand.cols * COL_W + 12,
								height: activeBand.height,
								borderRadius: 6,
								background: activeBand.color ?? C.skyTint,
							}}
						/>
					)}

					{/* Vertical dashed drop arrows (SVG overlay) */}
					<svg
						width="100%"
						height="100%"
						style={{
							position: "absolute",
							inset: 0,
							pointerEvents: "none",
						}}
					>
						<VerticalDropArrow
							col={4}
							targetRowTop={Y_R1_REM}
							progress={dropProg(162, 30)}
							active={f >= 162 && f < 245}
						/>
						<VerticalDropArrow
							col={5}
							targetRowTop={Y_R2_REM}
							progress={dropProg(378, 26)}
							active={f >= 378 && f < 455}
						/>
						<VerticalDropArrow
							col={6}
							targetRowTop={Y_R2_REM}
							progress={dropProg(458, 28)}
							active={f >= 458 && f < 545}
						/>
						<VerticalDropArrow
							col={7}
							targetRowTop={Y_R3_REM}
							progress={dropProg(678, 26)}
							active={f >= 678 && f < 755}
						/>
						<VerticalDropArrow
							col={8}
							targetRowTop={Y_R3_REM}
							progress={dropProg(758, 28)}
							active={f >= 758 && f < 845}
						/>
					</svg>

					{/* QUOTIENT LABEL + DIGITS (col 3..8) */}
					<div
						style={{
							position: "absolute",
							left: 16,
							top: Y_QUOTIENT + 8,
							fontSize: 12,
							fontWeight: 700,
							color: C.textMuted,
						}}
					>
						商 Q
					</div>
					{qReveal.map((q) => {
						const p = popIn(q.start);
						if (p <= 0.01) return null;
						return (
							<DraftDigit
								key={`q-${q.col}`}
								col={q.col}
								top={Y_QUOTIENT}
								value={q.bit}
								color={q.isZeroSkip ? C.sky : C.indigoDark}
								opacity={p}
								scale={0.75 + 0.25 * p}
								underlineColor={q.isZeroSkip ? C.sky : undefined}
							/>
						);
					})}

					{/* HORIZONTAL DIVISION BAR ABOVE DIVIDEND */}
					<div
						style={{
							position: "absolute",
							left: colX(0) - 6,
							top: Y_TOP_BAR,
							width: 9 * COL_W + 12,
							height: 2,
							background: C.lineDark,
						}}
					/>

					{/* DIVISOR "1101 )" TO THE LEFT OF DIVIDEND */}
					<div
						style={{
							position: "absolute",
							left: 18,
							top: Y_DIVIDEND,
							width: LEFT_GUTTER - 24,
							height: ROW_H,
							display: "flex",
							alignItems: "center",
							justifyContent: "flex-end",
							gap: 8,
							fontFamily: FONT_MONO,
							fontSize: 23,
							fontWeight: 800,
							color: C.amberDark,
							lineHeight: 1,
						}}
					>
						<span style={{ letterSpacing: "0.08em" }}>1101</span>
						<span
							style={{
								color: C.lineDark,
								fontSize: 28,
								fontWeight: 500,
								transform: "translateY(-1px)",
							}}
						>
							)
						</span>
					</div>

					{/* DIVIDEND DIGITS (col 0..8): 1 0 1 0 0 1 [0 0 0] */}
					{PADDED_BITS.map((b, idx) => (
						<DraftDigit
							key={`div-${idx}`}
							col={idx}
							top={Y_DIVIDEND}
							value={b}
							color={idx < 6 ? C.textPrimary : C.amber}
						/>
					))}

					{/* Thin amber bracket under col 6..8 ("补 3 个 0") in empty space right below dividend */}
					<div
						style={{
							position: "absolute",
							left: colX(6) + 2,
							top: Y_DIVIDEND + ROW_H + 1,
							width: 3 * COL_W - 4,
							opacity: f < 455 ? 0.95 : 0.3,
						}}
					>
						<UnderBracket color={C.amber} label="补 3 个 0" />
					</div>

					{/* ==================== ROUND 1 (col 0..3) ==================== */}
					{f >= 35 && (
						<>
							{DIVISOR_BITS.map((b, i) => (
								<DraftDigit
									key={`r1-d-${i}`}
									col={0 + i}
									top={Y_R1_DIV}
									value={b}
									color={C.amberDark}
									opacity={fadeIn(35, 16)}
								/>
							))}
							<div
								style={{
									position: "absolute",
									left: colX(0),
									top: Y_R1_LINE,
									width: 4 * COL_W * fadeIn(52, 16),
									height: 1.5,
									background: C.lineMid,
								}}
							/>
						</>
					)}

					{/* Round 1 Remainder (col 1..3 = 1 1 1) + Dropped D[4] (col 4 = 0) */}
					{f >= 92 &&
						[1, 1, 1].map((b, i) => (
							<DraftDigit
								key={`r1-r-${i}`}
								col={1 + i}
								top={Y_R1_REM}
								value={b}
								color={C.textPrimary}
								opacity={fadeIn(92 + i * 8, 14)}
							/>
						))}
					{f >= 184 && (
						<DraftDigit
							col={4}
							top={Y_R1_REM}
							value={0}
							color={C.sky}
							opacity={popIn(184)}
							scale={0.8 + 0.2 * popIn(184)}
						/>
					)}

					{/* ==================== ROUND 2 (col 1..4) ==================== */}
					{f >= 248 && (
						<>
							{DIVISOR_BITS.map((b, i) => (
								<DraftDigit
									key={`r2-d-${i}`}
									col={1 + i}
									top={Y_R2_DIV}
									value={b}
									color={C.amberDark}
									opacity={fadeIn(248, 16)}
								/>
							))}
							<div
								style={{
									position: "absolute",
									left: colX(1),
									top: Y_R2_LINE,
									width: 4 * COL_W * fadeIn(264, 16),
									height: 1.5,
									background: C.lineMid,
								}}
							/>
						</>
					)}

					{/* Round 2 Remainder (col 3..4 = 1 1) + Drop D[5]=1 + Drop D[6]=0 */}
					{f >= 308 &&
						[1, 1].map((b, i) => (
							<DraftDigit
								key={`r2-r-${i}`}
								col={3 + i}
								top={Y_R2_REM}
								value={b}
								color={C.textPrimary}
								opacity={fadeIn(308 + i * 8, 14)}
							/>
						))}
					{f >= 398 && (
						<DraftDigit
							col={5}
							top={Y_R2_REM}
							value={1}
							color={C.sky}
							opacity={popIn(398)}
							scale={0.8 + 0.2 * popIn(398)}
						/>
					)}
					{f >= 480 && (
						<DraftDigit
							col={6}
							top={Y_R2_REM}
							value={0}
							color={C.amber}
							opacity={popIn(480)}
							scale={0.8 + 0.2 * popIn(480)}
						/>
					)}
					{r2SkipCalloutOp > 0.01 && (
						<div
							style={{
								position: "absolute",
								left: colX(7) + 8,
								top: Y_R2_REM + 6,
								opacity: r2SkipCalloutOp,
								fontSize: 11.5,
								fontWeight: 700,
								color: C.sky,
								whiteSpace: "nowrap",
							}}
						>
							← 111 不够4位，商0再拉0
						</div>
					)}

					{/* ==================== ROUND 3 (col 3..6) ==================== */}
					{f >= 548 && (
						<>
							{DIVISOR_BITS.map((b, i) => (
								<DraftDigit
									key={`r3-d-${i}`}
									col={3 + i}
									top={Y_R3_DIV}
									value={b}
									color={C.amberDark}
									opacity={fadeIn(548, 16)}
								/>
							))}
							<div
								style={{
									position: "absolute",
									left: colX(3),
									top: Y_R3_LINE,
									width: 4 * COL_W * fadeIn(564, 16),
									height: 1.5,
									background: C.lineMid,
								}}
							/>
						</>
					)}

					{/* Round 3 Remainder (col 5..6 = 1 1) + Drop D[7]=0 + Drop D[8]=0 */}
					{f >= 608 &&
						[1, 1].map((b, i) => (
							<DraftDigit
								key={`r3-r-${i}`}
								col={5 + i}
								top={Y_R3_REM}
								value={b}
								color={C.textPrimary}
								opacity={fadeIn(608 + i * 8, 14)}
							/>
						))}
					{f >= 698 && (
						<DraftDigit
							col={7}
							top={Y_R3_REM}
							value={0}
							color={C.amber}
							opacity={popIn(698)}
							scale={0.8 + 0.2 * popIn(698)}
						/>
					)}
					{f >= 780 && (
						<DraftDigit
							col={8}
							top={Y_R3_REM}
							value={0}
							color={C.amber}
							opacity={popIn(780)}
							scale={0.8 + 0.2 * popIn(780)}
						/>
					)}
					{r3SkipCalloutOp > 0.01 && (
						<div
							style={{
								position: "absolute",
								left: colX(9) + 6,
								top: Y_R3_REM + 6,
								opacity: r3SkipCalloutOp,
								fontSize: 11.5,
								fontWeight: 700,
								color: C.sky,
								whiteSpace: "nowrap",
							}}
						>
							← 110 商0再拉0
						</div>
					)}

					{/* ==================== ROUND 4 (col 5..8) ==================== */}
					{f >= 848 && (
						<>
							{DIVISOR_BITS.map((b, i) => (
								<DraftDigit
									key={`r4-d-${i}`}
									col={5 + i}
									top={Y_R4_DIV}
									value={b}
									color={C.amberDark}
									opacity={fadeIn(848, 16)}
								/>
							))}
							<div
								style={{
									position: "absolute",
									left: colX(5),
									top: Y_R4_LINE,
									width: 4 * COL_W * fadeIn(864, 16),
									height: 1.5,
									background: C.lineMid,
								}}
							/>
						</>
					)}

					{/* Final 3-bit Remainder (col 6..8 = 0 0 1) in Emerald */}
					{f >= 912 &&
						FCS_BITS.map((b, i) => (
							<DraftDigit
								key={`r4-fcs-${i}`}
								col={6 + i}
								top={Y_R4_REM}
								value={b}
								color={C.emerald}
								weight={900}
								opacity={fadeIn(912 + i * 10, 14)}
								underlineColor={f >= 965 ? C.emerald : undefined}
							/>
						))}

					{/* Clean Emerald FCS callout pill right beside final remainder */}
					{f >= 965 && (
						<div
							style={{
								position: "absolute",
								left: colX(9) + 10,
								top: Y_R4_REM + 4,
								opacity: clamp01(fcsBadgePop),
								transform: `scale(${0.85 + 0.15 * fcsBadgePop})`,
								display: "inline-flex",
								alignItems: "center",
								gap: 5,
								padding: "4px 10px",
								borderRadius: 999,
								background: C.emeraldBg,
								border: `1.5px solid ${C.emerald}`,
								color: C.emerald,
								fontFamily: FONT_MONO,
								fontSize: 12.5,
								fontWeight: 900,
								whiteSpace: "nowrap",
							}}
						>
							← FCS = 001
						</div>
					)}

					{/* Subtle column legend at bottom-left of scratch paper */}
					<div
						style={{
							position: "absolute",
							left: 16,
							bottom: 10,
							display: "flex",
							alignItems: "center",
							gap: 14,
							fontSize: 11.5,
							color: C.textSecondary,
						}}
					>
						<span>
							<strong style={{ color: C.textPrimary }}>黑字</strong> 原始数据/余数
						</span>
						<span>
							<strong style={{ color: C.amberDark }}>橙字</strong> 除数/补零
						</span>
						<span>
							<strong style={{ color: C.sky }}>蓝字</strong> 拉下位/商 0
						</span>
						<span>
							<strong style={{ color: C.emerald }}>绿字</strong> 3位余数 FCS
						</span>
					</div>
				</div>
			</Card>

			{/* RIGHT COLUMN (39%): CLEAN XOR INSPECTOR & STEP GUIDE */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
					minHeight: 0,
				}}
			>
				{/* TOP CARD: COMPACT PLAIN MONOSPACE XOR CHECK (NO 4 SUB-CARDS!) */}
				<Card
					title="当前异或核对"
					badge={info.roundLabel}
					badgeColor={info.isFinal ? C.emerald : C.indigo}
					badgeBg={info.isFinal ? C.emeraldBg : C.indigoBg}
					accentLeft={info.isFinal ? C.emerald : C.indigo}
				>
					<div
						style={{
							background: C.paper,
							border: `1px solid ${C.border}`,
							borderRadius: 9,
							padding: "12px 18px",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 4,
						}}
					>
						{/* Top operand */}
						<div style={{ display: "flex", alignItems: "center" }}>
							<div style={{ width: 28 }} />
							{info.topBits.map((b, i) => (
								<div
									key={`xt-${i}`}
									style={{
										width: 38,
										textAlign: "center",
										fontFamily: FONT_MONO,
										fontSize: 26,
										fontWeight: 800,
										color: C.textPrimary,
										lineHeight: 1.25,
									}}
								>
									{b}
								</div>
							))}
						</div>

						{/* XOR operator + Divisor */}
						<div style={{ display: "flex", alignItems: "center" }}>
							<div
								style={{
									width: 28,
									textAlign: "center",
									fontFamily: FONT_MONO,
									fontSize: 20,
									fontWeight: 800,
									color: C.sky,
								}}
							>
								⊕
							</div>
							{info.botBits.map((b, i) => (
								<div
									key={`xb-${i}`}
									style={{
										width: 38,
										textAlign: "center",
										fontFamily: FONT_MONO,
										fontSize: 26,
										fontWeight: 800,
										color: C.amberDark,
										lineHeight: 1.25,
									}}
								>
									{b}
								</div>
							))}
						</div>

						{/* Crisp horizontal line */}
						<div
							style={{
								width: 28 + 4 * 38,
								height: 1.5,
								background: C.lineMid,
								margin: "2px 0",
							}}
						/>

						{/* Result row */}
						<div style={{ display: "flex", alignItems: "center" }}>
							<div style={{ width: 28 }} />
							{info.resBits.map((b, i) => {
								const isLeadingZero = info.isFinal
									? i === 0
									: i === 0 || (i === 1 && info.resBits[1] === 0);
								const resColor = !info.showResult
									? C.borderStrong
									: isLeadingZero
										? C.textMuted
										: info.isFinal
											? C.emerald
											: C.sky;
								return (
									<div
										key={`xr-${i}`}
										style={{
											width: 38,
											textAlign: "center",
											fontFamily: FONT_MONO,
											fontSize: 26,
											fontWeight: 900,
											color: resColor,
											lineHeight: 1.25,
											opacity: info.showResult
												? isLeadingZero
													? 0.45
													: 1
												: 0.3,
										}}
									>
										{info.showResult ? b : "·"}
									</div>
								);
							})}
						</div>
					</div>

					<div
						style={{
							marginTop: 8,
							fontSize: 12,
							color: C.textSecondary,
							textAlign: "center",
						}}
					>
						同为 0、异为 1 · 灰色前导 0 在草稿纸中直接留空不写
					</div>
				</Card>

				{/* BOTTOM CARD: PLAIN CHINESE DRAFT STEP GUIDE */}
				<Card
					title="草稿步骤提示"
					badge={info.stepBadge}
					badgeColor={info.callout ? C.sky : C.indigo}
					badgeBg={info.callout ? C.skyBg : C.indigoBg}
					accentLeft={info.isFinal ? C.emerald : C.sky}
					style={{ flex: 1, justifyContent: "space-between" }}
				>
					<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
						<div
							style={{
								fontSize: 15,
								fontWeight: 900,
								color: C.textPrimary,
								lineHeight: 1.45,
							}}
						>
							{info.headline}
						</div>
						<div
							style={{
								fontSize: 13,
								color: C.textSecondary,
								lineHeight: 1.6,
							}}
						>
							{info.detail}
						</div>

						{info.callout && (
							<div
								style={{
									padding: "8px 12px",
									borderRadius: 8,
									background: info.isFinal ? C.emeraldBg : C.skyBg,
									border: `1.5px solid ${info.isFinal ? C.emerald : C.sky}`,
									color: info.isFinal ? C.emerald : C.sky,
									fontSize: 12.5,
									fontWeight: 800,
								}}
							>
								{info.callout}
							</div>
						)}
					</div>

					{/* Bottom clean monospace status bar (no digit boxes!) */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							paddingTop: 10,
							borderTop: `1px solid ${C.border}`,
							fontFamily: FONT_MONO,
							fontSize: 14,
							fontWeight: 800,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
							<span style={{ color: C.textSecondary, fontFamily: FONT_SANS, fontSize: 12.5 }}>
								商 Q =
							</span>
							<span style={{ letterSpacing: "0.14em" }}>
								{qReveal.map((q) => {
									const known = f >= q.start;
									return (
										<span
											key={`qs-${q.col}`}
											style={{
												color: !known
													? C.borderStrong
													: q.isZeroSkip
														? C.sky
														: C.indigoDark,
											}}
										>
											{known ? q.bit : "·"}
										</span>
									);
								})}
							</span>
						</div>
						<span
							style={{
								color: f >= 965 ? C.emerald : C.textMuted,
								fontSize: 13.5,
							}}
						>
							FCS = {f >= 965 ? "001" : "···"}
						</span>
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: 拼接发送帧与接收端验证 (frames 1440..1770) — CLEAN MONOSPACE
// ============================================================================
const Chapter04VerifyFrame: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	const assembleProgress = spring({
		frame: localFrame,
		fps,
		config: { damping: 16, stiffness: 130 },
	});
	const fcsSlide = interpolate(localFrame, [15, 58], [26, 0], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	const roundsShown = Math.min(
		4,
		Math.max(0, Math.floor((localFrame - 60) / 36) + 1),
	);
	const showVerdict = localFrame >= 215;
	const verdictPop = spring({
		frame: Math.max(0, localFrame - 215),
		fps,
		config: { damping: 14, stiffness: 150 },
	});

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 12,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* TOP BAND: TRANSMITTED FRAME ASSEMBLY — CLEAN BARE MONOSPACE */}
			<Card
				title="发送端：拼接原始数据 M 与 3 位校验码 FCS → 完整发送帧 T"
				badge="T = 101001001 (9 bits)"
				badgeColor={C.emerald}
				badgeBg={C.emeraldBg}
				accentLeft={C.indigo}
				style={{ flexShrink: 0, opacity: clamp01(assembleProgress) }}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 16,
					}}
				>
					<div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
						<div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 27,
									fontWeight: 800,
									color: C.indigoDark,
									letterSpacing: "0.22em",
									paddingLeft: 4,
									lineHeight: 1.2,
								}}
							>
								101001
							</div>
							<UnderBracket color={C.indigo} label="原始数据 M (6位)" />
						</div>

						<div
							style={{
								fontSize: 22,
								fontWeight: 900,
								color: C.textMuted,
								paddingTop: 2,
							}}
						>
							+
						</div>

						<div
							style={{
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								transform: `translateX(${fcsSlide}px)`,
							}}
						>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 27,
									fontWeight: 900,
									color: C.emerald,
									letterSpacing: "0.22em",
									paddingLeft: 4,
									lineHeight: 1.2,
								}}
							>
								001
							</div>
							<UnderBracket color={C.emerald} label="校验码 FCS (3位)" />
						</div>
					</div>

					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 12,
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 9,
							padding: "9px 16px",
							fontSize: 13,
							color: C.textSecondary,
						}}
					>
						<span>发送帧 T =</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 20,
								fontWeight: 900,
								letterSpacing: "0.1em",
							}}
						>
							<span style={{ color: C.indigoDark }}>101001</span>
							<span style={{ color: C.emerald }}>001</span>
						</span>
						<Badge text="÷ 1101 验证" color={C.amberDark} bg={C.amberBg} mono />
					</div>
				</div>
			</Card>

			{/* BOTTOM 2-COLUMN COMPARISON: NO ERROR VS 1-BIT ERROR */}
			<div style={{ display: "flex", gap: 16, flex: 1, minHeight: 0 }}>
				{/* LEFT: NO ERROR CHECK */}
				<Card
					title="场景 A：无差错接收"
					badge="余数 = 000 · 校验通过 ✓"
					badgeColor={C.emerald}
					badgeBg={C.emeraldBg}
					accentLeft={C.emerald}
					style={{ flex: 1, minHeight: 0 }}
				>
					{/* Bare colored received bit string */}
					<div
						style={{
							textAlign: "center",
							fontFamily: FONT_MONO,
							fontSize: 22,
							fontWeight: 900,
							letterSpacing: "0.24em",
							paddingBottom: 8,
							marginBottom: 8,
							borderBottom: `1.5px solid ${C.border}`,
						}}
					>
						<span style={{ color: C.indigoDark }}>101001</span>
						<span style={{ color: C.emerald }}>001</span>
					</div>

					{/* 4-round authentic scratch-paper trace */}
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 7,
							flex: 1,
							justifyContent: "center",
						}}
					>
						{VERIFY_OK_ROUNDS.map((r, idx) => {
							const shown = idx < roundsShown;
							const isFinal = idx === 3;
							return (
								<div
									key={`ok-${r.round}`}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "7px 12px",
										borderRadius: 7,
										background: isFinal && shown ? C.emeraldBg : C.bg,
										border: `1px solid ${
											isFinal && shown ? C.emerald : C.border
										}`,
										fontFamily: FONT_MONO,
										fontSize: 13.5,
										opacity: shown ? 1 : 0.15,
									}}
								>
									<span style={{ color: C.textMuted, fontWeight: 700, fontFamily: FONT_SANS, fontSize: 12 }}>
										第{r.round}轮
									</span>
									<span style={{ fontWeight: 800, color: C.textPrimary }}>
										{r.top}{" "}
										<span style={{ color: C.amberDark }}>⊕ {r.divisor}</span>{" "}
										={" "}
										<span
											style={{
												color: isFinal ? C.emerald : C.sky,
												fontWeight: 900,
											}}
										>
											{r.rem}
										</span>
									</span>
									<span
										style={{
											fontFamily: FONT_SANS,
											fontSize: 12,
											fontWeight: 800,
											color: isFinal ? C.emerald : C.textSecondary,
										}}
									>
										{r.bringDown}
									</span>
								</div>
							);
						})}
					</div>

					<div
						style={{
							marginTop: 8,
							padding: "8px 12px",
							borderRadius: 8,
							background: C.emeraldBg,
							border: `1.5px solid ${C.emerald}`,
							color: C.emerald,
							fontSize: 12.5,
							fontWeight: 800,
							textAlign: "center",
							opacity: showVerdict ? clamp01(verdictPop) : 0.2,
							transform: showVerdict
								? `scale(${0.92 + 0.08 * verdictPop})`
								: "scale(0.95)",
						}}
					>
						✓ 余数为全 000：无差错，剥离 FCS 后接收原始数据 101001
					</div>
				</Card>

				{/* RIGHT: 1-BIT ERROR CHECK */}
				<Card
					title="场景 B：第 7 位翻转差错"
					badge="余数 = 010 ≠ 000 · 丢弃 ✗"
					badgeColor={C.rose}
					badgeBg={C.roseBg}
					accentLeft={C.rose}
					style={{ flex: 1, minHeight: 0 }}
				>
					{/* Bare colored received bit string with flipped bit underlined in Rose */}
					<div
						style={{
							textAlign: "center",
							fontFamily: FONT_MONO,
							fontSize: 22,
							fontWeight: 900,
							letterSpacing: "0.24em",
							paddingBottom: 8,
							marginBottom: 8,
							borderBottom: `1.5px solid ${C.border}`,
						}}
					>
						<span style={{ color: C.indigoDark }}>101001</span>
						<span style={{ color: C.emerald }}>0</span>
						<span
							style={{
								color: C.rose,
								borderBottom: `2.5px solid ${C.rose}`,
							}}
						>
							1
						</span>
						<span style={{ color: C.emerald }}>1</span>
					</div>

					{/* 4-round authentic scratch-paper trace */}
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 7,
							flex: 1,
							justifyContent: "center",
						}}
					>
						{VERIFY_ERR_ROUNDS.map((r, idx) => {
							const shown = idx < roundsShown;
							const isFinal = idx === 3;
							return (
								<div
									key={`err-${r.round}`}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "7px 12px",
										borderRadius: 7,
										background: isFinal && shown ? C.roseBg : C.bg,
										border: `1px solid ${
											isFinal && shown
												? C.rose
												: r.diverged && shown
													? `${C.rose}65`
													: C.border
										}`,
										fontFamily: FONT_MONO,
										fontSize: 13.5,
										opacity: shown ? 1 : 0.15,
									}}
								>
									<span style={{ color: C.textMuted, fontWeight: 700, fontFamily: FONT_SANS, fontSize: 12 }}>
										第{r.round}轮
									</span>
									<span style={{ fontWeight: 800, color: C.textPrimary }}>
										{r.top}{" "}
										<span style={{ color: C.amberDark }}>⊕ {r.divisor}</span>{" "}
										={" "}
										<span
											style={{
												color: r.diverged ? C.rose : C.sky,
												fontWeight: 900,
											}}
										>
											{r.rem}
										</span>
									</span>
									<span
										style={{
											fontFamily: FONT_SANS,
											fontSize: 12,
											fontWeight: 800,
											color: r.diverged ? C.rose : C.textSecondary,
										}}
									>
										{r.bringDown}
									</span>
								</div>
							);
						})}
					</div>

					<div
						style={{
							marginTop: 8,
							padding: "8px 12px",
							borderRadius: 8,
							background: C.roseBg,
							border: `1.5px solid ${C.rose}`,
							color: C.rose,
							fontSize: 12.5,
							fontWeight: 800,
							textAlign: "center",
							opacity: showVerdict ? clamp01(verdictPop) : 0.2,
							transform: showVerdict
								? `scale(${0.92 + 0.08 * verdictPop})`
								: "scale(0.95)",
						}}
					>
						✗ 余数 010 ≠ 000：必有传输差错，直接丢弃该帧（不纠错）
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 05: 408 高频考点与易错陷阱 (frames 1770..2100)
// ============================================================================
const Chapter05ExamTraps: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	const traps = [
		{
			num: "陷阱 01",
			title: "补零个数 = G(x) 最高次幂 r，而非除数位数！",
			detail:
				"除数 P 共有 r + 1 位，原始数据后只能补 r 个 0。例如 P = 1101（4 位）对应 G(x) = x³ + x² + 1，r = 3，必须补 3 个 0，误补 4 个 0 会导致全题算错。",
			accent: C.amber,
			bg: C.amberBg,
			delay: 0,
		},
		{
			num: "陷阱 02",
			title: "余数不足 r 位时，必须在高位补 0 凑满 r 位",
			detail:
				"FCS 的长度严格等于 r 位。本题最后一步 1100 ⊕ 1101 = 0001，去掉消去的最高位后得 001（3 位），不可写成 1 或 01！",
			accent: C.emerald,
			bg: C.emeraldBg,
			delay: 35,
		},
		{
			num: "陷阱 03",
			title: "CRC 仅实现“无比特差错检测”，不能纠错且非可靠传输",
			detail:
				"数据链路层使用 CRC 只能检测比特差错并直接丢弃错帧，无法定位纠错；且不能防止帧丢失、帧重复、帧失序，因此“使用 CRC ≠ 实现可靠传输”。",
			accent: C.rose,
			bg: C.roseBg,
			delay: 70,
		},
	];

	const rightCardPop = spring({
		frame: Math.max(0, localFrame - 95),
		fps,
		config: { damping: 16, stiffness: 130 },
	});

	return (
		<div
			style={{
				display: "flex",
				gap: 16,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* LEFT COLUMN (62%): 3 EXAM TRAP CARDS */}
			<div
				style={{
					flex: "0 0 62%",
					display: "flex",
					flexDirection: "column",
					gap: 12,
					justifyContent: "space-between",
				}}
			>
				{traps.map((t) => {
					const prog = spring({
						frame: Math.max(0, localFrame - t.delay),
						fps,
						config: { damping: 16, stiffness: 140 },
					});
					return (
						<Card
							key={t.num}
							accentLeft={t.accent}
							style={{
								flex: 1,
								justifyContent: "center",
								opacity: clamp01(prog),
								transform: `translateY(${(1 - prog) * 14}px)`,
							}}
						>
							<div
								style={{
									display: "flex",
									alignItems: "center",
									gap: 10,
									marginBottom: 6,
								}}
							>
								<Badge text={t.num} color={t.accent} bg={t.bg} mono />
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
							<div
								style={{
									fontSize: 12.5,
									color: C.textSecondary,
									lineHeight: 1.55,
								}}
							>
								{t.detail}
							</div>
						</Card>
					);
				})}
			</div>

			{/* RIGHT COLUMN (38%): COMPLETE RECAP & 408 QUICK CHEATSHEET */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
					opacity: clamp01(rightCardPop),
					transform: `translateY(${(1 - rightCardPop) * 12}px)`,
				}}
			>
				<Card
					title="本题完整计算结果复盘"
					badge="标准答案"
					badgeColor={C.indigo}
					badgeBg={C.indigoBg}
					accentLeft={C.indigo}
				>
					<div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
						{[
							{ label: "原始数据 M", val: "101001 (6位)", color: C.indigoDark },
							{
								label: "生成多项式 P",
								val: "1101 (r = 3)",
								color: C.amberDark,
							},
							{
								label: "补零被除数 M'",
								val: "101001000 (9位)",
								color: C.sky,
							},
							{ label: "模 2 商 Q", val: "110101", color: C.textPrimary },
							{ label: "校验余数 FCS", val: "001 (3位)", color: C.emerald },
							{
								label: "最终发送帧 T",
								val: "101001001",
								color: C.emerald,
							},
						].map((item) => (
							<div
								key={item.label}
								style={{
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									padding: "5px 10px",
									borderRadius: 7,
									background: C.bg,
									border: `1px solid ${C.border}`,
									fontSize: 12.5,
								}}
							>
								<span style={{ color: C.textSecondary, fontWeight: 700 }}>
									{item.label}
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontWeight: 900,
										color: item.color,
									}}
								>
									{item.val}
								</span>
							</div>
						))}
					</div>
				</Card>

				<Card
					title="408 选择题高频结论"
					badge="直接秒杀"
					badgeColor={C.sky}
					badgeBg={C.skyBg}
					style={{ flex: 1, justifyContent: "space-between" }}
				>
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 7,
							fontSize: 12,
							color: C.textSecondary,
							lineHeight: 1.5,
						}}
					>
						<div>
							•{" "}
							<strong style={{ color: C.textPrimary }}>
								硬件实现极快：
							</strong>
							仅需移位寄存器与异或门，广泛用于以太网 FCS（CRC-32）。
						</div>
						<div>
							•{" "}
							<strong style={{ color: C.textPrimary }}>
								检错能力极强：
							</strong>
							可检测全部单比特错、全部长度 ≤ r 的突发错误；当 G(x) 含因子 (x+1)
							时可检测所有奇数个错误。
						</div>
						<div>
							•{" "}
							<strong style={{ color: C.rose }}>
								凡余数 ≠ 0 必错；
							</strong>
							余数 = 0 仅以极高概率无差错（漏检率约为 2⁻ʳ）。
						</div>
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION COMPONENT (4-BAND LAYOUT)
// ============================================================================
export const CnCrcXorLesson: React.FC<CnCrcXorLessonProps> = ({
	lessonTitle = "CRC 循环冗余校验与模 2 异或长除法",
}) => {
	const frame = useCurrentFrame();

	let chapterIdx = 0;
	for (let i = CHAPTERS.length - 1; i >= 0; i--) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
			break;
		}
	}
	const chapter = CHAPTERS[chapterIdx];
	const localFrame = frame - chapter.frame;

	// Avoid fading out between Chapter 2 and Chapter 3 since they share the continuous scratch paper
	const isContinuousDivision = chapterIdx === 2;
	const stageFade = isContinuousDivision
		? 1
		: interpolate(localFrame, [0, 12], [0, 1], {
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
			{/* BAND 1: TOP HEADER BAR (56px) */}
			<div
				style={{
					height: 56,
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
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<Badge
						text="408 计网 · 第3章 数据链路层"
						color={C.indigo}
						bg={C.indigoBg}
					/>
					<div
						style={{
							fontSize: 18,
							fontWeight: 900,
							color: C.textPrimary,
							letterSpacing: "-0.02em",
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

			{/* BAND 2: DYNAMIC EXPLANATION & FORMULA BAR (68px) */}
			<div
				style={{
					height: 68,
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

			{/* BAND 3: MAIN 2-COLUMN TEACHING STAGE (552px) */}
			<div
				style={{
					flex: 1,
					padding: "12px 24px",
					opacity: stageFade,
					boxSizing: "border-box",
					minHeight: 0,
					overflow: "hidden",
				}}
			>
				{chapterIdx === 0 && (
					<Chapter01PrinciplePadding localFrame={localFrame} />
				)}
				{(chapterIdx === 1 || chapterIdx === 2) && (
					<ScratchPaperDivision divisionFrame={frame - CHAPTERS[1].frame} />
				)}
				{chapterIdx === 3 && (
					<Chapter04VerifyFrame localFrame={localFrame} />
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
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 10,
						minWidth: 0,
					}}
				>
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
						fontSize: 12,
						fontWeight: 700,
						fontFamily: FONT_MONO,
						color: C.textMuted,
						whiteSpace: "nowrap",
						marginLeft: 12,
					}}
				>
					Aqua Blog · 408 CRC &amp; Modulo-2 XOR
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CnCrcXorLesson;
