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
		id: "crc-principle-padding",
		num: "01",
		label: "01 CRC 原理与补零规则",
		frame: 0,
		duration: 270,
		description:
			"由生成多项式 G(x) = x³ + x² + 1 确定除数 P = 1101（r = 3），在原始数据 M = 101001 后补 r = 3 个 0 得 101001000",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "G(x) = x³+x²+1 ⇒ P = 1101 (4位, r=3) · M' = 101001000",
		mnemonic:
			"除数位数 = r + 1，数据后补 r 个 0；模 2 运算即按位异或 XOR，同为 0、异为 1，不进位也不借位",
	},
	{
		id: "mod2-division-steps-1-3",
		num: "02",
		label: "02 模2长除法（第 1~3 步）",
		frame: 270,
		duration: 480,
		description:
			"逐位执行模 2 异或长除：首位为 1 上商 1 异或 1101，首位为 0 上商 0 异或 0000，每步消去首位并拉下下一位",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "第1~3步商位：1, 1, 0  ·  当前 4 位窗口 → 1110",
		mnemonic:
			"模 2 除法看最高位定商：最高位为 1 商 1 减 1101，最高位为 0 商 0 减 0000，切勿按十进制大小比较！",
	},
	{
		id: "mod2-division-steps-4-6",
		num: "03",
		label: "03 模2长除法（第 4~6 步得 FCS）",
		frame: 750,
		duration: 480,
		description:
			"继续处理补入的 3 个 0，完成第 4~6 步异或，得完整商 110101 与 3 位余数 FCS = 001",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "商 Q = 110101  ·  3 位余数 FCS = 001（不足 r 位高位补 0）",
		mnemonic:
			"最后一步 1100 ⊕ 1101 = 0001，去掉首位 0 得 r = 3 位余数 FCS = 001，前导 0 不可省略！",
	},
	{
		id: "frame-assembly-verify",
		num: "04",
		label: "04 拼接发送帧与接收端验证",
		frame: 1230,
		duration: 300,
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
		frame: 1530,
		duration: 270,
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
const FRAME_BITS = [1, 0, 1, 0, 0, 1, 0, 0, 1] as const;

interface DivisionStep {
	stepNum: number; // 1..6
	colStart: number; // 0..5
	windowBits: [number, number, number, number];
	quotientBit: number; // 1 or 0
	xorOperand: [number, number, number, number];
	xorResult: [number, number, number, number];
	bringDownCol: number | null; // 4..8, or null on step 6
	bringDownBit: number | null;
	nextWindow: string; // 4-bit string for steps 1..5, or 3-bit FCS "001" on step 6
	reason: string;
	actionText: string;
}

const DIVISION_STEPS: DivisionStep[] = [
	{
		stepNum: 1,
		colStart: 0,
		windowBits: [1, 0, 1, 0],
		quotientBit: 1,
		xorOperand: [1, 1, 0, 1],
		xorResult: [0, 1, 1, 1],
		bringDownCol: 4,
		bringDownBit: 0,
		nextWindow: "1110",
		reason: "当前 4 位 1010 最高位为 1 → 上商 1，与除数 1101 异或",
		actionText: "1010 ⊕ 1101 = 0111，去首位 0 得 111，拉下第 4 位 0 → 1110",
	},
	{
		stepNum: 2,
		colStart: 1,
		windowBits: [1, 1, 1, 0],
		quotientBit: 1,
		xorOperand: [1, 1, 0, 1],
		xorResult: [0, 0, 1, 1],
		bringDownCol: 5,
		bringDownBit: 1,
		nextWindow: "0111",
		reason: "当前 4 位 1110 最高位为 1 → 上商 1，与除数 1101 异或",
		actionText: "1110 ⊕ 1101 = 0011，去首位 0 得 011，拉下第 5 位 1 → 0111",
	},
	{
		stepNum: 3,
		colStart: 2,
		windowBits: [0, 1, 1, 1],
		quotientBit: 0,
		xorOperand: [0, 0, 0, 0],
		xorResult: [0, 1, 1, 1],
		bringDownCol: 6,
		bringDownBit: 0,
		nextWindow: "1110",
		reason: "当前 4 位 0111 最高位为 0 → 上商 0，与 0000 异或",
		actionText: "0111 ⊕ 0000 = 0111，去首位 0 得 111，拉下补零位 0 → 1110",
	},
	{
		stepNum: 4,
		colStart: 3,
		windowBits: [1, 1, 1, 0],
		quotientBit: 1,
		xorOperand: [1, 1, 0, 1],
		xorResult: [0, 0, 1, 1],
		bringDownCol: 7,
		bringDownBit: 0,
		nextWindow: "0110",
		reason: "当前 4 位 1110 最高位为 1 → 上商 1，与除数 1101 异或",
		actionText: "1110 ⊕ 1101 = 0011，去首位 0 得 011，拉下补零位 0 → 0110",
	},
	{
		stepNum: 5,
		colStart: 4,
		windowBits: [0, 1, 1, 0],
		quotientBit: 0,
		xorOperand: [0, 0, 0, 0],
		xorResult: [0, 1, 1, 0],
		bringDownCol: 8,
		bringDownBit: 0,
		nextWindow: "1100",
		reason: "当前 4 位 0110 最高位为 0 → 上商 0，与 0000 异或",
		actionText: "0110 ⊕ 0000 = 0110，去首位 0 得 110，拉下末位补零 0 → 1100",
	},
	{
		stepNum: 6,
		colStart: 5,
		windowBits: [1, 1, 0, 0],
		quotientBit: 1,
		xorOperand: [1, 1, 0, 1],
		xorResult: [0, 0, 0, 1],
		bringDownCol: null,
		bringDownBit: null,
		nextWindow: "001",
		reason: "最后 4 位 1100 最高位为 1 → 上商 1，与除数 1101 异或",
		actionText: "1100 ⊕ 1101 = 0001，去首位 0 得最终 3 位余数 FCS = 001！",
	},
];

interface VerifyRow {
	step: number;
	window: string;
	divisor: string;
	result: string;
	nextBit: string;
}

const VERIFY_OK_ROWS: VerifyRow[] = [
	{ step: 1, window: "1010", divisor: "1101", result: "0111", nextBit: "↓0" },
	{ step: 2, window: "1110", divisor: "1101", result: "0011", nextBit: "↓1" },
	{ step: 3, window: "0111", divisor: "0000", result: "0111", nextBit: "↓0" },
	{ step: 4, window: "1110", divisor: "1101", result: "0011", nextBit: "↓0" },
	{ step: 5, window: "0110", divisor: "0000", result: "0110", nextBit: "↓1" },
	{ step: 6, window: "1101", divisor: "1101", result: "0000", nextBit: "余000" },
];

const VERIFY_ERR_ROWS: VerifyRow[] = [
	{ step: 1, window: "1010", divisor: "1101", result: "0111", nextBit: "↓0" },
	{ step: 2, window: "1110", divisor: "1101", result: "0011", nextBit: "↓1" },
	{ step: 3, window: "0111", divisor: "0000", result: "0111", nextBit: "↓0" },
	{ step: 4, window: "1110", divisor: "1101", result: "0011", nextBit: "↓1*" },
	{ step: 5, window: "0111", divisor: "0000", result: "0111", nextBit: "↓1" },
	{ step: 6, window: "1111", divisor: "1101", result: "0010", nextBit: "余010" },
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
			borderLeft: accentLeft ? `4px solid ${accentLeft}` : `1.5px solid ${C.border}`,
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

const BitBox: React.FC<{
	bit: number | string;
	color: string;
	bg: string;
	borderColor?: string;
	size?: number;
	fontSize?: number;
	subLabel?: string;
	opacity?: number;
	scale?: number;
	highlighted?: boolean;
}> = ({
	bit,
	color,
	bg,
	borderColor,
	size = 42,
	fontSize = 18,
	subLabel,
	opacity = 1,
	scale = 1,
	highlighted = false,
}) => (
	<div
		style={{
			display: "flex",
			flexDirection: "column",
			alignItems: "center",
			gap: 3,
			opacity,
			transform: `scale(${scale})`,
		}}
	>
		<div
			style={{
				width: size,
				height: size,
				borderRadius: 8,
				background: bg,
				border: `2px solid ${borderColor ?? color}`,
				color,
				fontFamily: FONT_MONO,
				fontSize,
				fontWeight: 800,
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				boxShadow: highlighted ? `0 0 0 3px ${color}33` : "none",
				boxSizing: "border-box",
			}}
		>
			{bit}
		</div>
		{subLabel !== undefined && (
			<span
				style={{
					fontSize: 10.5,
					fontFamily: FONT_MONO,
					fontWeight: 700,
					color: C.textMuted,
				}}
			>
				{subLabel}
			</span>
		)}
	</div>
);

// ============================================================================
// CHAPTER 01: CRC 原理与补零规则 (frames 0..270)
// ============================================================================
const Chapter01PrinciplePadding: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	const p1 = spring({ frame: localFrame, fps, config: { damping: 18, stiffness: 140 } });
	const p2 = spring({
		frame: Math.max(0, localFrame - 45),
		fps,
		config: { damping: 18, stiffness: 140 },
	});
	const p3 = spring({
		frame: Math.max(0, localFrame - 105),
		fps,
		config: { damping: 16, stiffness: 130 },
	});

	// Animate the 3 appended zeros popping in one by one
	const zeroPop = [0, 1, 2].map((i) =>
		spring({
			frame: Math.max(0, localFrame - (125 + i * 16)),
			fps,
			config: { damping: 14, stiffness: 160 },
		}),
	);

	// Sweep highlight across XOR truth table rows
	const activeXorRow = Math.floor(localFrame / 36) % 4;
	const xorRows = [
		{ a: 0, b: 0, res: 0, note: "相同为 0" },
		{ a: 1, b: 1, res: 0, note: "相同为 0（无进位）" },
		{ a: 0, b: 1, res: 1, note: "相异为 1" },
		{ a: 1, b: 0, res: 1, note: "相异为 1（无借位）" },
	];

	const polyTerms = [
		{ term: "1·x³", coeff: 1, exp: "x³", active: true },
		{ term: "1·x²", coeff: 1, exp: "x²", active: true },
		{ term: "0·x¹", coeff: 0, exp: "x¹", active: false },
		{ term: "1·x⁰", coeff: 1, exp: "1", active: true },
	];

	return (
		<div
			style={{
				display: "flex",
				gap: 16,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* LEFT COLUMN (60%): DATA, GENERATOR POLYNOMIAL & ZERO-PADDING */}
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
							gap: 12,
						}}
					>
						<div style={{ display: "flex", gap: 8 }}>
							{DATA_BITS.map((b, i) => (
								<BitBox
									key={`m-${i}`}
									bit={b}
									color={C.indigo}
									bg={C.indigoBg}
									size={44}
									fontSize={19}
									subLabel={`d${i}`}
								/>
							))}
						</div>
						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 9,
								padding: "8px 12px",
								fontSize: 12.5,
								color: C.textSecondary,
								lineHeight: 1.5,
							}}
						>
							<div>
								数据比特串：
								<strong style={{ fontFamily: FONT_MONO, color: C.indigo }}>
									101001
								</strong>
							</div>
							<div>
								目标：追加 <strong style={{ color: C.emerald }}>r = 3</strong> 位帧检验序列{" "}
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
									fontSize: 15,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								G(x) ={" "}
								<span style={{ color: C.amber }}>x³</span> +{" "}
								<span style={{ color: C.amber }}>x²</span> +{" "}
								<span style={{ color: C.textMuted }}>0·x¹</span> +{" "}
								<span style={{ color: C.amber }}>1</span>
							</div>
							<div style={{ fontSize: 12, color: C.textSecondary }}>
								最高次幂{" "}
								<strong style={{ color: C.amber, fontFamily: FONT_MONO }}>
									r = 3
								</strong>
								，对应二进制除数位数{" "}
								<strong style={{ color: C.amber, fontFamily: FONT_MONO }}>
									r + 1 = 4
								</strong>
							</div>
						</div>

						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							{polyTerms.map((item, idx) => (
								<div
									key={`poly-${idx}`}
									style={{
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										gap: 4,
									}}
								>
									<span
										style={{
											fontSize: 11,
											fontFamily: FONT_MONO,
											fontWeight: 700,
											color: item.active ? C.amber : C.textMuted,
										}}
									>
										{item.exp}
									</span>
									<BitBox
										bit={item.coeff}
										color={item.active ? C.amber : C.textMuted}
										bg={item.active ? C.amberBg : C.cardAlt}
										borderColor={item.active ? C.amber : C.borderStrong}
										size={40}
										fontSize={18}
									/>
								</div>
							))}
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
						justifyContent: "center",
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							gap: 7,
							marginBottom: 10,
						}}
					>
						{DATA_BITS.map((b, i) => (
							<BitBox
								key={`pad-d-${i}`}
								bit={b}
								color={C.indigo}
								bg={C.indigoBg}
								size={46}
								fontSize={20}
								subLabel={`[${i}]`}
							/>
						))}

						<div
							style={{
								fontSize: 18,
								fontWeight: 900,
								color: C.amber,
								margin: "0 2px 16px 2px",
							}}
						>
							+
						</div>

						{[0, 1, 2].map((zIdx) => (
							<BitBox
								key={`pad-z-${zIdx}`}
								bit={0}
								color={C.amber}
								bg={C.amberBg}
								size={46}
								fontSize={20}
								subLabel={`补0`}
								opacity={clamp01(zeroPop[zIdx])}
								scale={0.7 + 0.3 * zeroPop[zIdx]}
								highlighted={zeroPop[zIdx] > 0.6}
							/>
						))}
					</div>

					<div
						style={{
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 8,
							padding: "7px 12px",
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
							<strong style={{ color: C.amber }}>4 − 1 = 3 个 0</strong>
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
											fontSize: 16,
											fontWeight: 800,
											color: C.textPrimary,
											display: "flex",
											alignItems: "center",
											gap: 8,
										}}
									>
										<span>{row.a}</span>
										<span style={{ color: C.sky }}>⊕</span>
										<span>{row.b}</span>
										<span style={{ color: C.textMuted }}>=</span>
										<span
											style={{
												color: isOne ? C.rose : C.textSecondary,
												background: isOne ? C.roseBg : C.cardAlt,
												padding: "1px 8px",
												borderRadius: 5,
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
					title="CRC 编码 3 步标准流程"
					badge="408 必背"
					badgeColor={C.emerald}
					badgeBg={C.emeraldBg}
					style={{ flex: 1, justifyContent: "space-between" }}
				>
					{[
						{
							num: "1",
							title: "末尾补 r 个 0",
							desc: "r 为生成多项式 G(x) 的最高次幂（本题 r = 3）",
							color: C.amber,
							bg: C.amberBg,
						},
						{
							num: "2",
							title: "模 2 除法求余数",
							desc: "用 M' 对除数 P 做按位 XOR 长除，得 r 位余数 FCS",
							color: C.sky,
							bg: C.skyBg,
						},
						{
							num: "3",
							title: "拼接发送并校验",
							desc: "发送 M + FCS；接收端同除 P，余数全 0 则无差错",
							color: C.emerald,
							bg: C.emeraldBg,
						},
					].map((item) => (
						<div
							key={item.num}
							style={{
								display: "flex",
								alignItems: "flex-start",
								gap: 10,
								padding: "7px 10px",
								borderRadius: 8,
								background: C.bg,
								border: `1px solid ${C.border}`,
							}}
						>
							<div
								style={{
									width: 24,
									height: 24,
									borderRadius: 6,
									background: item.bg,
									color: item.color,
									fontFamily: FONT_MONO,
									fontSize: 13,
									fontWeight: 900,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									flexShrink: 0,
									marginTop: 1,
								}}
							>
								{item.num}
							</div>
							<div style={{ minWidth: 0 }}>
								<div
									style={{
										fontSize: 13,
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
										marginTop: 1,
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
// SHARED LONG-DIVISION BOARD FOR CHAPTERS 02 & 03
// ============================================================================
const CELL_W = 42;
const CELL_GAP = 4;
const ROW_H = 26;
const STEP_FRAMES = 160;

interface LongDivisionStageProps {
	localFrame: number;
	startStepIndex: number; // 0 for Ch02 (Steps 1..3), 3 for Ch03 (Steps 4..6)
}

const LongDivisionStage: React.FC<LongDivisionStageProps> = ({
	localFrame,
	startStepIndex,
}) => {
	const { fps } = useVideoConfig();

	// Which of the 3 steps in this chapter is currently animating (0, 1, or 2)
	const relStepIdx = Math.min(2, Math.floor(localFrame / STEP_FRAMES));
	const stepLocalFrame = localFrame - relStepIdx * STEP_FRAMES;
	const activeStepIdx = startStepIndex + relStepIdx; // 0..5
	const activeStep = DIVISION_STEPS[activeStepIdx];

	// Sub-phases within 160 frames:
	// 0..32: Highlight current 4-bit window & check leading bit
	// 32..72: Divisor aligned + quotient bit appears
	// 72..120: Bit-by-bit XOR sweeps 4 columns (12f per bit)
	// 120..160: Drop leading 0 + bring-down arrow for next bit (or highlight FCS on step 6)
	const showDivisor = stepLocalFrame >= 32;
	const divisorProgress = spring({
		frame: Math.max(0, stepLocalFrame - 32),
		fps,
		config: { damping: 16, stiffness: 160 },
	});

	const xorBitsRevealed =
		stepLocalFrame < 72
			? 0
			: Math.min(4, Math.floor((stepLocalFrame - 72) / 11) + 1);

	const showBringDown = stepLocalFrame >= 120;
	const bringDownProgress = interpolate(stepLocalFrame, [120, 146], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});

	const isFinalFcsReveal = activeStepIdx === 5 && stepLocalFrame >= 120;
	const fcsPulse = spring({
		frame: Math.max(0, stepLocalFrame - 122),
		fps,
		config: { damping: 12, stiffness: 150 },
	});

	// Steps rendered in the vertical board for this chapter (3 steps -> zero overflow!)
	const visibleStepIndices = [
		startStepIndex,
		startStepIndex + 1,
		startStepIndex + 2,
	];

	// Helper to compute x-offset for a 9-column grid cell (0..8)
	const colLeft = (col: number): number => col * (CELL_W + CELL_GAP);

	return (
		<div
			style={{
				display: "flex",
				gap: 16,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* LEFT COLUMN (60%): VERTICAL LONG-DIVISION BOARD */}
			<Card
				title={
					startStepIndex === 0
						? "模 2 异或长除法竖式（第 1 ~ 3 步）"
						: "模 2 异或长除法竖式（第 4 ~ 6 步 → 得 FCS）"
				}
				badge={`Step ${activeStep.stepNum} / 6`}
				badgeColor={isFinalFcsReveal ? C.emerald : C.sky}
				badgeBg={isFinalFcsReveal ? C.emeraldBg : C.skyBg}
				accentLeft={isFinalFcsReveal ? C.emerald : C.sky}
				style={{ flex: "0 0 60%", height: "100%" }}
			>
				{/* Column Index Guide + Quotient Row + Dividend Row */}
				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${C.border}`,
						borderRadius: 10,
						padding: "10px 14px",
						flex: 1,
						display: "flex",
						flexDirection: "column",
						overflow: "hidden",
					}}
				>
					{/* Fixed Top Header of Long Division: Divisor + Quotient + Dividend */}
					<div style={{ display: "flex", alignItems: "flex-end", flexShrink: 0 }}>
						{/* Left gutter for divisor "1101 )" */}
						<div
							style={{
								width: 112,
								flexShrink: 0,
								display: "flex",
								flexDirection: "column",
								alignItems: "flex-end",
								paddingRight: 10,
								boxSizing: "border-box",
							}}
						>
							<span
								style={{
									fontSize: 10.5,
									fontWeight: 700,
									color: C.textMuted,
									marginBottom: 4,
								}}
							>
								商 Q (6位)
							</span>
							<div
								style={{
									height: 34,
									display: "flex",
									alignItems: "center",
									gap: 6,
								}}
							>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 17,
										fontWeight: 900,
										color: C.amber,
										background: C.amberBg,
										border: `1.5px solid ${C.amber}`,
										padding: "2px 8px",
										borderRadius: 6,
									}}
								>
									1101
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 22,
										fontWeight: 400,
										color: C.textSecondary,
									}}
								>
									)
								</span>
							</div>
						</div>

						{/* 9-column aligned header: Quotient on top, division bar, 9-bit Dividend */}
						<div style={{ position: "relative", width: 9 * CELL_W + 8 * CELL_GAP }}>
							{/* Quotient Row (aligned above cols 3..8) */}
							<div
								style={{
									display: "flex",
									gap: CELL_GAP,
									marginBottom: 4,
									height: 26,
								}}
							>
								{PADDED_BITS.map((_, col) => {
									const qIdx = col - 3; // cols 3..8 hold quotient bits 0..5
									if (qIdx < 0) {
										return (
											<div
												key={`q-empty-${col}`}
												style={{
													width: CELL_W,
													height: 26,
													display: "flex",
													alignItems: "center",
													justifyContent: "center",
													fontSize: 10,
													fontFamily: FONT_MONO,
													color: C.textMuted,
												}}
											>
												{col}
											</div>
										);
									}
									const isKnown =
										qIdx < activeStepIdx ||
										(qIdx === activeStepIdx && showDivisor);
									const isCurrent = qIdx === activeStepIdx && showDivisor;
									const qBit = DIVISION_STEPS[qIdx].quotientBit;
									return (
										<div
											key={`q-${col}`}
											style={{
												width: CELL_W,
												height: 26,
												borderRadius: 6,
												background: isCurrent
													? C.skyBg
													: isKnown
														? C.indigoBg
														: C.cardAlt,
												border: `1.5px solid ${
													isCurrent
														? C.sky
														: isKnown
															? C.indigo
															: C.border
												}`,
												color: isCurrent
													? C.sky
													: isKnown
														? C.indigo
														: C.textMuted,
												fontFamily: FONT_MONO,
												fontSize: 15,
												fontWeight: 900,
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
												transform: isCurrent
													? `scale(${0.8 + 0.2 * divisorProgress})`
													: "scale(1)",
											}}
										>
											{isKnown ? qBit : "·"}
										</div>
									);
								})}
							</div>

							{/* Horizontal Division Bar */}
							<div
								style={{
									height: 2.5,
									background: C.textPrimary,
									borderRadius: 2,
									marginBottom: 4,
								}}
							/>

							{/* 9-bit Dividend Row: 101001 (Indigo) + 000 (Amber) */}
							<div style={{ display: "flex", gap: CELL_GAP, height: 34 }}>
								{PADDED_BITS.map((b, col) => {
									const isPad = col >= 6;
									const isBringDownSource =
										showBringDown && activeStep.bringDownCol === col;
									const isConsumed =
										col < activeStep.colStart + 4 &&
										!(startStepIndex === 0 && activeStepIdx === 0 && col < 4);
									return (
										<div
											key={`div-${col}`}
											style={{
												width: CELL_W,
												height: 34,
												borderRadius: 7,
												background: isBringDownSource
													? C.skyBg
													: isPad
														? C.amberBg
														: C.indigoBg,
												border: `1.5px solid ${
													isBringDownSource
														? C.sky
														: isPad
															? C.amber
															: C.indigo
												}`,
												color: isBringDownSource
													? C.sky
													: isPad
														? C.amber
														: C.indigo,
												fontFamily: FONT_MONO,
												fontSize: 17,
												fontWeight: 900,
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
												opacity: isConsumed && !isBringDownSource ? 0.65 : 1,
												boxShadow: isBringDownSource
													? `0 0 0 3px ${C.sky}35`
													: "none",
											}}
										>
											{b}
										</div>
									);
								})}
							</div>
						</div>
					</div>

					{/* Carry-over banner for Chapter 03 so Steps 1..3 don't cause overflow */}
					{startStepIndex === 3 && (
						<div
							style={{
								marginTop: 8,
								marginLeft: 112,
								padding: "4px 10px",
								borderRadius: 7,
								background: C.cardAlt,
								border: `1px dashed ${C.borderStrong}`,
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								fontSize: 11.5,
								color: C.textSecondary,
								flexShrink: 0,
							}}
						>
							<span>
								⋮ 第 1~3 步已完成（已得商{" "}
								<strong style={{ fontFamily: FONT_MONO, color: C.indigo }}>
									110
								</strong>
								），拉下第 6 位补零{" "}
								<strong style={{ fontFamily: FONT_MONO, color: C.amber }}>0</strong>
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontWeight: 800,
									color: C.sky,
								}}
							>
								续算窗口 → 1110
							</span>
						</div>
					)}

					{/* Vertical Steps Body (3 steps max per chapter -> strictly fits!) */}
					<div
						style={{
							marginTop: 8,
							display: "flex",
							flexDirection: "column",
							gap: 7,
							flex: 1,
							minHeight: 0,
						}}
					>
						{visibleStepIndices.map((sIdx) => {
							const step = DIVISION_STEPS[sIdx];
							const isPast = sIdx < activeStepIdx;
							const isCurrent = sIdx === activeStepIdx;
							const isFuture = sIdx > activeStepIdx;
							if (isFuture) return null;

							const showStepDivisor = isPast || (isCurrent && showDivisor);
							const stepXorCount = isPast ? 4 : xorBitsRevealed;
							const stepBringDone = isPast || (isCurrent && showBringDown);
							const isLastStep = sIdx === 5;
							const leftPx = colLeft(step.colStart);

							return (
								<div
									key={`step-block-${step.stepNum}`}
									style={{
										display: "flex",
										flexDirection: "column",
										gap: 3,
										opacity: isPast ? 0.82 : 1,
									}}
								>
									{/* Row A: Current 4-bit window (skipped for Step 1 since it sits in Dividend row, shown for Steps 2..6) */}
									{step.stepNum > 1 && (
										<div style={{ display: "flex", alignItems: "center", height: ROW_H }}>
											<div
												style={{
													width: 112,
													flexShrink: 0,
													paddingRight: 10,
													textAlign: "right",
													fontSize: 11,
													fontWeight: 800,
													fontFamily: FONT_MONO,
													color: isCurrent ? C.sky : C.textMuted,
													boxSizing: "border-box",
												}}
											>
												Step {step.stepNum} 窗口
											</div>
											<div style={{ position: "relative", height: ROW_H, flex: 1 }}>
												<div
													style={{
														position: "absolute",
														left: leftPx,
														display: "flex",
														gap: CELL_GAP,
													}}
												>
													{step.windowBits.map((bit, bIdx) => {
														const isLeading = bIdx === 0;
														const isBrought = bIdx === 3;
														return (
															<div
																key={`win-${step.stepNum}-${bIdx}`}
																style={{
																	width: CELL_W,
																	height: ROW_H,
																	borderRadius: 5,
																	background:
																		isCurrent && isLeading
																			? bit === 1
																				? C.indigoBg
																				: C.cardAlt
																			: isBrought
																				? C.amberBg
																				: C.card,
																	border: `1.5px solid ${
																		isCurrent && isLeading
																			? bit === 1
																				? C.indigo
																				: C.textSecondary
																			: isBrought
																				? C.amber
																				: C.border
																	}`,
																	color: isBrought
																		? C.amber
																		: C.textPrimary,
																	fontFamily: FONT_MONO,
																	fontSize: 15,
																	fontWeight: 800,
																	display: "flex",
																	alignItems: "center",
																	justifyContent: "center",
																}}
															>
																{bit}
															</div>
														);
													})}
												</div>
											</div>
										</div>
									)}

									{/* Row B: Aligned XOR Operand (1101 or 0000) */}
									{showStepDivisor && (
										<div
											style={{
												display: "flex",
												alignItems: "center",
												height: ROW_H,
												opacity: isCurrent ? clamp01(divisorProgress) : 1,
											}}
										>
											<div
												style={{
													width: 112,
													flexShrink: 0,
													paddingRight: 10,
													textAlign: "right",
													fontSize: 11,
													fontWeight: 800,
													fontFamily: FONT_MONO,
													color:
														step.quotientBit === 1 ? C.amber : C.textMuted,
													boxSizing: "border-box",
												}}
											>
												{step.stepNum === 1 ? "Step 1 " : ""}⊕{" "}
												{step.quotientBit === 1 ? "P(商1)" : "0(商0)"}
											</div>
											<div style={{ position: "relative", height: ROW_H, flex: 1 }}>
												<div
													style={{
														position: "absolute",
														left: leftPx,
														display: "flex",
														gap: CELL_GAP,
														borderBottom: `2px solid ${
															isCurrent ? C.sky : C.borderStrong
														}`,
														paddingBottom: 2,
													}}
												>
													{step.xorOperand.map((bit, bIdx) => (
														<div
															key={`op-${step.stepNum}-${bIdx}`}
															style={{
																width: CELL_W,
																height: ROW_H - 3,
																borderRadius: 5,
																background:
																	step.quotientBit === 1
																		? C.amberBg
																		: C.cardAlt,
																color:
																	step.quotientBit === 1
																		? C.amber
																		: C.textMuted,
																fontFamily: FONT_MONO,
																fontSize: 15,
																fontWeight: 800,
																display: "flex",
																alignItems: "center",
																justifyContent: "center",
															}}
														>
															{bit}
														</div>
													))}
												</div>
											</div>
										</div>
									)}

									{/* Row C: XOR Result + Bring-down arrow (or Final FCS) */}
									{stepXorCount > 0 && (
										<div style={{ display: "flex", alignItems: "center", height: ROW_H + 2 }}>
											<div
												style={{
													width: 112,
													flexShrink: 0,
													paddingRight: 10,
													textAlign: "right",
													fontSize: 11,
													fontWeight: 800,
													fontFamily: FONT_MONO,
													color:
														isLastStep && stepBringDone
															? C.emerald
															: C.rose,
													boxSizing: "border-box",
												}}
											>
												{isLastStep && stepBringDone ? "FCS 余数" : "异或结果"}
											</div>
											<div style={{ position: "relative", height: ROW_H + 2, flex: 1 }}>
												<div
													style={{
														position: "absolute",
														left: leftPx,
														display: "flex",
														gap: CELL_GAP,
														alignItems: "center",
													}}
												>
													{step.xorResult.map((bit, bIdx) => {
														const visible = bIdx < stepXorCount;
														const isDroppedLead = bIdx === 0 && stepBringDone;
														const isFcsBit =
															isLastStep && stepBringDone && bIdx >= 1;
														return (
															<div
																key={`res-${step.stepNum}-${bIdx}`}
																style={{
																	width: CELL_W,
																	height: ROW_H,
																	borderRadius: 5,
																	background: isFcsBit
																		? C.emeraldBg
																		: isDroppedLead
																			? "transparent"
																			: bit === 1
																				? C.roseBg
																				: C.cardAlt,
																	border: isFcsBit
																		? `2px solid ${C.emerald}`
																		: isDroppedLead
																			? `1px dashed ${C.borderStrong}`
																			: `1.5px solid ${
																					bit === 1 ? C.rose : C.border
																				}`,
																	color: isFcsBit
																		? C.emerald
																		: isDroppedLead
																			? C.textMuted
																			: bit === 1
																				? C.rose
																				: C.textSecondary,
																	fontFamily: FONT_MONO,
																	fontSize: 15,
																	fontWeight: 900,
																	display: "flex",
																	alignItems: "center",
																	justifyContent: "center",
																	opacity: visible
																		? isDroppedLead
																			? 0.4
																			: 1
																		: 0,
																	transform: isFcsBit
																		? `scale(${0.85 + 0.15 * fcsPulse})`
																		: "scale(1)",
																	boxShadow: isFcsBit
																		? `0 0 0 3px ${C.emerald}30`
																		: "none",
																}}
															>
																{bit}
															</div>
														);
													})}

													{/* Animated Bring-down bit cell for Steps 1..5 */}
													{!isLastStep && stepBringDone && step.bringDownBit !== null && (
														<div
															style={{
																width: CELL_W,
																height: ROW_H,
																borderRadius: 5,
																background: C.skyBg,
																border: `1.5px solid ${C.sky}`,
																color: C.sky,
																fontFamily: FONT_MONO,
																fontSize: 14,
																fontWeight: 900,
																display: "flex",
																alignItems: "center",
																justifyContent: "center",
																gap: 2,
																opacity: isCurrent ? bringDownProgress : 1,
																transform: isCurrent
																	? `translateY(${(1 - bringDownProgress) * -14}px)`
																	: "none",
															}}
														>
															<span style={{ fontSize: 11 }}>↓</span>
															<span>{step.bringDownBit}</span>
														</div>
													)}

													{/* Final FCS Badge on Step 6 */}
													{isLastStep && stepBringDone && (
														<div
															style={{
																marginLeft: 6,
																opacity: clamp01(fcsPulse),
																transform: `scale(${0.85 + 0.15 * fcsPulse})`,
															}}
														>
															<Badge
																text="FCS = 001 ✓"
																color={C.emerald}
																bg={C.emeraldBg}
																mono
															/>
														</div>
													)}
												</div>
											</div>
										</div>
									)}
								</div>
							);
						})}
					</div>
				</div>
			</Card>

			{/* RIGHT COLUMN (40%): LIVE XOR MICROSCOPE + STEP EXPLANATION + QUOTIENT */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
					minHeight: 0,
				}}
			>
				{/* 1. Live 4-bit XOR Microscope */}
				<Card
					title={`第 ${activeStep.stepNum} 步按位异或放大镜`}
					badge={activeStep.quotientBit === 1 ? "首位=1 ⇒ 商1" : "首位=0 ⇒ 商0"}
					badgeColor={activeStep.quotientBit === 1 ? C.sky : C.textSecondary}
					badgeBg={activeStep.quotientBit === 1 ? C.skyBg : C.cardAlt}
					accentLeft={C.sky}
				>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "repeat(4, 1fr)",
							gap: 8,
						}}
					>
						{[0, 1, 2, 3].map((i) => {
							const a = activeStep.windowBits[i];
							const b = activeStep.xorOperand[i];
							const r = activeStep.xorResult[i];
							const revealed = i < xorBitsRevealed;
							const isActiveBit = i === xorBitsRevealed - 1 && stepLocalFrame < 120;
							return (
								<div
									key={`micro-${i}`}
									style={{
										background: isActiveBit
											? C.skyBg
											: revealed
												? r === 1
													? C.roseBg
													: C.bg
												: C.bg,
										border: `1.5px solid ${
											isActiveBit
												? C.sky
												: revealed && r === 1
													? C.rose
													: C.border
										}`,
										borderRadius: 9,
										padding: "7px 4px",
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										gap: 3,
										fontFamily: FONT_MONO,
									}}
								>
									<span
										style={{
											fontSize: 10,
											color: C.textMuted,
											fontWeight: 700,
										}}
									>
										位 {activeStep.colStart + i}
									</span>
									<span
										style={{
											fontSize: 16,
											fontWeight: 900,
											color: C.indigo,
										}}
									>
										{a}
									</span>
									<span
										style={{
											fontSize: 11,
											color: C.textMuted,
											lineHeight: 1,
										}}
									>
										⊕
									</span>
									<span
										style={{
											fontSize: 16,
											fontWeight: 900,
											color: showDivisor
												? activeStep.quotientBit === 1
													? C.amber
													: C.textMuted
												: C.borderStrong,
										}}
									>
										{showDivisor ? b : "?"}
									</span>
									<div
										style={{
											width: "70%",
											height: 1.5,
											background: C.borderStrong,
											margin: "1px 0",
										}}
									/>
									<span
										style={{
											fontSize: 17,
											fontWeight: 900,
											color: revealed
												? r === 1
													? C.rose
													: C.textSecondary
												: C.textMuted,
										}}
									>
										{revealed ? r : "·"}
									</span>
								</div>
							);
						})}
					</div>
				</Card>

				{/* 2. Current Step Explanation */}
				<Card
					title="当前步骤推导说明"
					badge={
						activeStep.bringDownCol !== null
							? `拉下第 ${activeStep.bringDownCol} 位`
							: "计算结束"
					}
					badgeColor={activeStep.bringDownCol !== null ? C.indigo : C.emerald}
					badgeBg={activeStep.bringDownCol !== null ? C.indigoBg : C.emeraldBg}
					style={{ flex: 1, justifyContent: "space-between" }}
				>
					<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 8,
								padding: "8px 11px",
								fontSize: 12.5,
								fontWeight: 700,
								color: C.textPrimary,
								lineHeight: 1.45,
							}}
						>
							{activeStep.reason}
						</div>

						<div
							style={{
								background:
									isFinalFcsReveal ? C.emeraldBg : C.skyBg,
								border: `1px solid ${
									isFinalFcsReveal ? C.emerald : C.sky
								}55`,
								borderRadius: 8,
								padding: "8px 11px",
								fontSize: 12.5,
								fontWeight: 700,
								color: isFinalFcsReveal ? C.emerald : C.sky,
								lineHeight: 1.45,
								opacity: stepLocalFrame >= 72 ? 1 : 0.45,
							}}
						>
							{activeStep.actionText}
						</div>
					</div>

					{/* Quotient & FCS Status Bar */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							gap: 8,
							paddingTop: 8,
							borderTop: `1px solid ${C.border}`,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 5 }}>
							<span
								style={{
									fontSize: 11.5,
									fontWeight: 800,
									color: C.textSecondary,
								}}
							>
								商 Q：
							</span>
							{DIVISION_STEPS.map((st, idx) => {
								const known =
									idx < activeStepIdx ||
									(idx === activeStepIdx && showDivisor);
								const active = idx === activeStepIdx;
								return (
									<div
										key={`q-pill-${idx}`}
										style={{
											width: 24,
											height: 24,
											borderRadius: 5,
											background: active
												? C.skyBg
												: known
													? C.indigoBg
													: C.cardAlt,
											border: `1.5px solid ${
												active ? C.sky : known ? C.indigo : C.border
											}`,
											color: active
												? C.sky
												: known
													? C.indigo
													: C.textMuted,
											fontFamily: FONT_MONO,
											fontSize: 13,
											fontWeight: 900,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
										}}
									>
										{known ? st.quotientBit : "_"}
									</div>
								);
							})}
						</div>

						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12.5,
								fontWeight: 900,
								padding: "4px 10px",
								borderRadius: 7,
								background: isFinalFcsReveal ? C.emeraldBg : C.cardAlt,
								border: `1.5px solid ${
									isFinalFcsReveal ? C.emerald : C.border
								}`,
								color: isFinalFcsReveal ? C.emerald : C.textMuted,
							}}
						>
							FCS: {isFinalFcsReveal ? "001" : "待定"}
						</div>
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: 拼接发送帧与接收端验证 (frames 1230..1530)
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
	const fcsSlide = interpolate(localFrame, [15, 55], [24, 0], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});

	// Reveal rows of both receiver checks progressively
	const rowsShown = Math.min(
		6,
		Math.max(0, Math.floor((localFrame - 55) / 22) + 1),
	);
	const showVerdict = localFrame >= 195;
	const verdictPop = spring({
		frame: Math.max(0, localFrame - 195),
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
			{/* TOP BAND: TRANSMITTED FRAME ASSEMBLY */}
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
						gap: 14,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
						{DATA_BITS.map((b, i) => (
							<BitBox
								key={`tx-m-${i}`}
								bit={b}
								color={C.indigo}
								bg={C.indigoBg}
								size={40}
								fontSize={18}
							/>
						))}
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 6,
								transform: `translateX(${fcsSlide}px)`,
							}}
						>
							<span
								style={{
									fontSize: 18,
									fontWeight: 900,
									color: C.emerald,
									margin: "0 2px",
								}}
							>
								+
							</span>
							{FCS_BITS.map((b, i) => (
								<BitBox
									key={`tx-fcs-${i}`}
									bit={b}
									color={C.emerald}
									bg={C.emeraldBg}
									size={40}
									fontSize={18}
									highlighted
								/>
							))}
						</div>
					</div>

					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 10,
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 9,
							padding: "8px 14px",
							fontSize: 12.5,
							color: C.textSecondary,
						}}
					>
						<span>发送帧：</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 16,
								fontWeight: 900,
								letterSpacing: "0.06em",
							}}
						>
							<span style={{ color: C.indigo }}>101001</span>
							<span style={{ color: C.emerald }}>001</span>
						</span>
						<Badge text="÷ 1101 验证" color={C.amber} bg={C.amberBg} mono />
					</div>
				</div>
			</Card>

			{/* BOTTOM 2-COLUMN COMPARISON: NO ERROR VS 1-BIT ERROR */}
			<div style={{ display: "flex", gap: 16, flex: 1, minHeight: 0 }}>
				{/* LEFT: NO ERROR CHECK */}
				<Card
					title="场景 A：无差错接收 101001001"
					badge="余数 = 000 · 校验通过 ✓"
					badgeColor={C.emerald}
					badgeBg={C.emeraldBg}
					accentLeft={C.emerald}
					style={{ flex: 1, minHeight: 0 }}
				>
					<div
						style={{
							display: "flex",
							gap: 4,
							marginBottom: 8,
							justifyContent: "center",
						}}
					>
						{FRAME_BITS.map((b, i) => (
							<div
								key={`rx-ok-${i}`}
								style={{
									width: 32,
									height: 26,
									borderRadius: 5,
									background: i < 6 ? C.indigoBg : C.emeraldBg,
									border: `1.5px solid ${i < 6 ? C.indigo : C.emerald}`,
									color: i < 6 ? C.indigo : C.emerald,
									fontFamily: FONT_MONO,
									fontSize: 14,
									fontWeight: 900,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
								}}
							>
								{b}
							</div>
						))}
					</div>

					{/* 6-step compact trace */}
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 4,
							flex: 1,
						}}
					>
						{VERIFY_OK_ROWS.map((row, idx) => {
							const shown = idx < rowsShown;
							const isFinal = idx === 5;
							return (
								<div
									key={`ok-r-${row.step}`}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "4px 10px",
										borderRadius: 6,
										background: isFinal && shown ? C.emeraldBg : C.bg,
										border: `1px solid ${
											isFinal && shown ? C.emerald : C.border
										}`,
										fontFamily: FONT_MONO,
										fontSize: 12.5,
										opacity: shown ? 1 : 0.15,
									}}
								>
									<span style={{ color: C.textMuted, fontWeight: 700 }}>
										#{row.step}
									</span>
									<span style={{ fontWeight: 800, color: C.textPrimary }}>
										{row.window}{" "}
										<span style={{ color: C.amber }}>⊕ {row.divisor}</span> ={" "}
										<span
											style={{
												color: isFinal ? C.emerald : C.sky,
												fontWeight: 900,
											}}
										>
											{row.result}
										</span>
									</span>
									<span
										style={{
											fontWeight: 800,
											color: isFinal ? C.emerald : C.textSecondary,
										}}
									>
										{row.nextBit}
									</span>
								</div>
							);
						})}
					</div>

					<div
						style={{
							marginTop: 8,
							padding: "7px 12px",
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
					title="场景 B：第 7 位翻转差错 1010010[1]1"
					badge="余数 = 010 ≠ 000 · 丢弃 ✗"
					badgeColor={C.rose}
					badgeBg={C.roseBg}
					accentLeft={C.rose}
					style={{ flex: 1, minHeight: 0 }}
				>
					<div
						style={{
							display: "flex",
							gap: 4,
							marginBottom: 8,
							justifyContent: "center",
						}}
					>
						{[1, 0, 1, 0, 0, 1, 0, 1, 1].map((b, i) => {
							const isErr = i === 7;
							return (
								<div
									key={`rx-err-${i}`}
									style={{
										width: 32,
										height: 26,
										borderRadius: 5,
										background: isErr
											? C.roseBg
											: i < 6
												? C.indigoBg
												: C.emeraldBg,
										border: `1.5px solid ${
											isErr ? C.rose : i < 6 ? C.indigo : C.emerald
										}`,
										color: isErr ? C.rose : i < 6 ? C.indigo : C.emerald,
										fontFamily: FONT_MONO,
										fontSize: 14,
										fontWeight: 900,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										boxShadow: isErr ? `0 0 0 2.5px ${C.rose}40` : "none",
									}}
								>
									{b}
								</div>
							);
						})}
					</div>

					{/* 6-step compact trace */}
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 4,
							flex: 1,
						}}
					>
						{VERIFY_ERR_ROWS.map((row, idx) => {
							const shown = idx < rowsShown;
							const isDiverged = idx >= 3;
							const isFinal = idx === 5;
							return (
								<div
									key={`err-r-${row.step}`}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "4px 10px",
										borderRadius: 6,
										background: isFinal && shown ? C.roseBg : C.bg,
										border: `1px solid ${
											isFinal && shown
												? C.rose
												: isDiverged && shown
													? `${C.rose}60`
													: C.border
										}`,
										fontFamily: FONT_MONO,
										fontSize: 12.5,
										opacity: shown ? 1 : 0.15,
									}}
								>
									<span style={{ color: C.textMuted, fontWeight: 700 }}>
										#{row.step}
									</span>
									<span style={{ fontWeight: 800, color: C.textPrimary }}>
										{row.window}{" "}
										<span style={{ color: C.amber }}>⊕ {row.divisor}</span> ={" "}
										<span
											style={{
												color: isFinal
													? C.rose
													: isDiverged
														? C.rose
														: C.sky,
												fontWeight: 900,
											}}
										>
											{row.result}
										</span>
									</span>
									<span
										style={{
											fontWeight: 800,
											color: isDiverged ? C.rose : C.textSecondary,
										}}
									>
										{row.nextBit}
									</span>
								</div>
							);
						})}
					</div>

					<div
						style={{
							marginTop: 8,
							padding: "7px 12px",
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
// CHAPTER 05: 408 高频考点与易错陷阱 (frames 1530..1800)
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
							{ label: "原始数据 M", val: "101001 (6位)", color: C.indigo },
							{
								label: "生成多项式 P",
								val: "1101 (r = 3)",
								color: C.amber,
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

	// Resolve current chapter
	let chapterIdx = 0;
	for (let i = CHAPTERS.length - 1; i >= 0; i--) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
			break;
		}
	}
	const chapter = CHAPTERS[chapterIdx];
	const localFrame = frame - chapter.frame;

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
				{chapterIdx === 1 && (
					<LongDivisionStage localFrame={localFrame} startStepIndex={0} />
				)}
				{chapterIdx === 2 && (
					<LongDivisionStage localFrame={localFrame} startStepIndex={3} />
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
