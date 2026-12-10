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

export interface CnHammingCodeLessonProps extends Record<string, unknown> {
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
		id: "hamming-distance",
		num: "01",
		label: "01 奇偶校验与海明距离",
		frame: 0,
		duration: 300,
		description:
			"单奇偶校验无法发现偶数位错也无法纠错；最小海明距离 d 决定检错/纠错能力，海明码需满足 2^k ≥ n + k + 1",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "d ≥ e + 1 (检错)  ·  d ≥ 2t + 1 (纠错)  ·  2^k ≥ n + k + 1",
		mnemonic:
			"最小海明距离 d=3 时，海明码可纠 1 位错或检 2 位错（不可同时）；n=4 时 2³=8 ≥ 4+3+1，得 (7,4) 海明码",
	},
	{
		id: "parity-positions",
		num: "02",
		label: "02 排布 2ⁿ 校验位与二进制位号",
		frame: 300,
		duration: 330,
		description:
			"将 7 位码字 H1~H7 按 3 位二进制编号 001~111，校验位 P1, P2, P4 放在 2⁰, 2¹, 2² 位置，数据位 D1~D4 依次填入其余槽位",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "P1(001), P2(010), P4(100) 占 2ⁿ 位  ·  D1~D4 = 1, 0, 1, 1 填 3, 5, 6, 7",
		mnemonic:
			"2ⁿ 位置的二进制位号仅含一个 1，使每个校验位只参与自身分组，彼此正交不冲突",
	},
	{
		id: "even-parity-groups",
		num: "03",
		label: "03 分组偶校验逐位算出 P₁ P₂ P₄",
		frame: 630,
		duration: 420,
		description:
			"按位号二进制第 0/1/2 位为 1 分成三组，每组异或和为 0（偶校验），逐位算出 P1=0, P2=1, P4=0，得发送码字 0110011",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "P1=1⊕0⊕1=0  ·  P2=1⊕1⊕1=1  ·  P4=0⊕1⊕1=0  ⇒  0110011",
		mnemonic:
			"看位号二进制哪一位是 1 就归哪个校验组：P1 管 1,3,5,7；P2 管 2,3,6,7；P4 管 4,5,6,7",
	},
	{
		id: "syndrome-correction",
		num: "04",
		label: "04 模拟信道翻转与指错字 S₃S₂S₁ 纠错",
		frame: 1050,
		duration: 480,
		description:
			"信道干扰使 H5(D2) 从 0 翻转为 1；接收端分别异或三组得指错字 S3S2S1 = 101₂ = 5，精准定位 H5 并取反恢复",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "S1=1, S2=0, S3=1  ⇒  S3S2S1 = 101₂ = 5  ⇒  翻转 H5 恢复 0110011",
		mnemonic:
			"指错字按高位到低位拼成 S3S2S1（不是 S1S2S3！），其十进制值直接等于出错位号，为 000 表示无错",
	},
	{
		id: "exam-comparison",
		num: "05",
		label: "05 408 考点对比：海明码 vs CRC vs 奇偶校验",
		frame: 1530,
		duration: 270,
		description:
			"对比奇偶校验、海明码、扩展海明码与 CRC 的海明距离和检纠错能力，牢记 408 经典陷阱与 SECDED 扩展机制",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "海明码 d=3 (纠1或检2)  ·  扩展海明码 d=4 (同时纠1检2)  ·  CRC 仅检错",
		mnemonic:
			"408 必背陷阱：普通海明码不能同时纠 1 检 2！加 1 位全校验位 P0 升为 d=4 后才可同时纠 1 位错 + 检 2 位错",
	},
];

// ============================================================================
// VERIFIED HAMMING (7,4) DATA MODEL
// Data bits: D1=1, D2=0, D3=1, D4=1
// Codeword H1..H7: 0 1 1 0 0 1 1
// Error at H5 (D2): 0 -> 1 => Received: 0 1 1 0 1 1 1
// Syndrome: S1=1, S2=0, S3=1 => S3S2S1 = 101_2 = 5 => Flip H5 => 0 1 1 0 0 1 1
// ============================================================================
interface BitSlot {
	pos: number; // 1..7
	hLabel: string; // H1..H7
	role: "P" | "D";
	roleLabel: string; // P1, P2, D1, ...
	bin: [0 | 1, 0 | 1, 0 | 1]; // [b2, b1, b0]
	binStr: string;
	encodedBit: 0 | 1;
	receivedBit: 0 | 1;
	groups: number[]; // e.g., [1, 4]
}

const SLOTS: BitSlot[] = [
	{
		pos: 1,
		hLabel: "H1",
		role: "P",
		roleLabel: "P1",
		bin: [0, 0, 1],
		binStr: "001",
		encodedBit: 0,
		receivedBit: 0,
		groups: [1],
	},
	{
		pos: 2,
		hLabel: "H2",
		role: "P",
		roleLabel: "P2",
		bin: [0, 1, 0],
		binStr: "010",
		encodedBit: 1,
		receivedBit: 1,
		groups: [2],
	},
	{
		pos: 3,
		hLabel: "H3",
		role: "D",
		roleLabel: "D1",
		bin: [0, 1, 1],
		binStr: "011",
		encodedBit: 1,
		receivedBit: 1,
		groups: [1, 2],
	},
	{
		pos: 4,
		hLabel: "H4",
		role: "P",
		roleLabel: "P4",
		bin: [1, 0, 0],
		binStr: "100",
		encodedBit: 0,
		receivedBit: 0,
		groups: [4],
	},
	{
		pos: 5,
		hLabel: "H5",
		role: "D",
		roleLabel: "D2",
		bin: [1, 0, 1],
		binStr: "101",
		encodedBit: 0,
		receivedBit: 1, // Flipped 0 -> 1 in transmission!
		groups: [1, 4],
	},
	{
		pos: 6,
		hLabel: "H6",
		role: "D",
		roleLabel: "D3",
		bin: [1, 1, 0],
		binStr: "110",
		encodedBit: 1,
		receivedBit: 1,
		groups: [2, 4],
	},
	{
		pos: 7,
		hLabel: "H7",
		role: "D",
		roleLabel: "D4",
		bin: [1, 1, 1],
		binStr: "111",
		encodedBit: 1,
		receivedBit: 1,
		groups: [1, 2, 4],
	},
];

// ============================================================================
// HELPERS & SHARED PRIMITIVES
// ============================================================================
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
			padding: "3px 10px",
			borderRadius: 7,
			background: bg,
			border: `1px solid ${color}40`,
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

const Card: React.FC<{
	children: React.ReactNode;
	style?: React.CSSProperties;
}> = ({ children, style }) => (
	<div
		style={{
			background: C.card,
			border: `1.5px solid ${C.border}`,
			borderRadius: 12,
			padding: 16,
			boxSizing: "border-box",
			...style,
		}}
	>
		{children}
	</div>
);

// ============================================================================
// CHAPTER 01: 奇偶校验与海明距离 (frame 0..300)
// ============================================================================
const Chapter01HammingDistance: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	// 8-bit frame with even parity: data 1 0 1 1 0 0 1 (four 1s) + P=0 => total four 1s (even)
	const origBits: (0 | 1)[] = [1, 0, 1, 1, 0, 0, 1, 0];

	// Phase transitions inside Ch01
	const singleFlipProg = fadeProgress(localFrame, 35, 22);
	const doubleFlipProg = fadeProgress(localFrame, 115, 22);
	const isDoublePhase = localFrame >= 115;
	const isSinglePhase = localFrame >= 35 && localFrame < 115;

	const distCardProg = fadeProgress(localFrame, 165, 22);
	const ineqProg = fadeProgress(localFrame, 50, 22);
	const row1Prog = fadeProgress(localFrame, 95, 18);
	const row2Prog = fadeProgress(localFrame, 130, 18);
	const row3Prog = fadeProgress(localFrame, 170, 20);
	const summaryPop = spring({
		frame: Math.max(0, localFrame - 210),
		fps,
		config: { damping: 14, stiffness: 140 },
	});

	const displayedBits = origBits.map((b, i) => {
		if (isDoublePhase && (i === 2 || i === 5)) return (1 - b) as 0 | 1;
		if (isSinglePhase && i === 2) return (1 - b) as 0 | 1;
		return b;
	});

	const onesCount = displayedBits.reduce<number>((acc, b) => acc + b, 0);
	const isEven = onesCount % 2 === 0;

	return (
		<div
			style={{
				display: "flex",
				gap: 18,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* LEFT COLUMN: Parity limitation + Hamming distance */}
			<div
				style={{
					flex: 1.25,
					display: "flex",
					flexDirection: "column",
					gap: 14,
					minWidth: 0,
				}}
			>
				{/* Top Card: Why single parity fails */}
				<Card
					style={{
						flex: 1.08,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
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
							<Badge
								text="偶校验局限"
								color={isDoublePhase ? C.rose : C.indigo}
								bg={isDoublePhase ? C.roseBg : C.indigoBg}
							/>
							<span
								style={{
									fontSize: 15,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								单校验位为何会漏检且无法纠错？
							</span>
						</div>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 700,
								color: C.textSecondary,
							}}
						>
							{isDoublePhase
								? "场景 B：2 位同时翻转"
								: isSinglePhase
									? "场景 A：1 位翻转"
									: "初始偶校验帧"}
						</span>
					</div>

					{/* 8-bit frame row */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							gap: 10,
							margin: "6px 0",
						}}
					>
						{displayedBits.map((bit, idx) => {
							const isParity = idx === 7;
							const isFlipped =
								(isSinglePhase && idx === 2) ||
								(isDoublePhase && (idx === 2 || idx === 5));
							const bg = isFlipped
								? C.roseBg
								: isParity
									? C.amberBg
									: C.indigoBg;
							const border = isFlipped
								? C.rose
								: isParity
									? C.amber
									: C.indigo;
							const color = isFlipped
								? C.rose
								: isParity
									? C.amber
									: C.indigoDark;

							return (
								<div
									key={idx}
									style={{
										width: 62,
										height: 68,
										borderRadius: 10,
										background: bg,
										border: `2px solid ${border}`,
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										justifyContent: "center",
										gap: 2,
										transform: isFlipped ? "scale(1.06)" : "scale(1)",
									}}
								>
									<span
										style={{
											fontSize: 10.5,
											fontWeight: 700,
											fontFamily: FONT_MONO,
											color: isFlipped ? C.rose : C.textSecondary,
										}}
									>
										{isParity ? "校验 P" : `b${idx + 1}`}
									</span>
									<span
										style={{
											fontSize: 24,
											fontWeight: 900,
											fontFamily: FONT_MONO,
											color,
											lineHeight: 1.1,
										}}
									>
										{bit}
									</span>
								</div>
							);
						})}
					</div>

					{/* Status bar */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							background: isDoublePhase
								? C.roseBg
								: isSinglePhase
									? C.emeraldBg
									: C.cardAlt,
							border: `1.5px solid ${
								isDoublePhase
									? C.rose
									: isSinglePhase
										? C.emerald
										: C.border
							}`,
							borderRadius: 9,
							padding: "10px 14px",
							opacity:
								isDoublePhase
									? doubleFlipProg
									: isSinglePhase
										? singleFlipProg
										: 1,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 13.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								1 的个数 = {onesCount} ({isEven ? "偶数" : "奇数"})
							</span>
						</div>
						<span
							style={{
								fontSize: 13,
								fontWeight: 800,
								color: isDoublePhase
									? C.rose
									: isSinglePhase
										? C.emerald
										: C.textSecondary,
							}}
						>
							{isDoublePhase
								? "✗ 偶校验误判通过 → 2 位错漏检！"
								: isSinglePhase
									? "✓ 检出 1 位错，但不知哪一位出错（无法纠错）"
									: "发送前：偶校验合法码字（1 的个数为偶数）"}
						</span>
					</div>
				</Card>

				{/* Bottom Card: Hamming Distance & d formulas */}
				<Card
					style={{
						flex: 0.92,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						opacity: distCardProg,
						transform: `translateY(${(1 - distCardProg) * 14}px)`,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="海明距离 d" color={C.sky} bg={C.skyBg} />
						<span
							style={{
								fontSize: 15,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							合法码字间最小不同位数 d 决定检错与纠错上限
						</span>
					</div>

					{/* Visual distance diagram */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							background: C.bg,
							border: `1.5px solid ${C.border}`,
							borderRadius: 10,
							padding: "12px 18px",
						}}
					>
						<div style={{ textAlign: "center" }}>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 16,
									fontWeight: 900,
									color: C.indigo,
									background: C.indigoBg,
									padding: "4px 12px",
									borderRadius: 8,
									border: `1.5px solid ${C.indigo}`,
								}}
							>
								码字 A (000)
							</div>
						</div>

						<div
							style={{
								flex: 1,
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								margin: "0 14px",
							}}
						>
							<span
								style={{
									fontSize: 12,
									fontWeight: 800,
									fontFamily: FONT_MONO,
									color: C.sky,
									marginBottom: 4,
								}}
							>
								海明距离 d = 3（错 1 位仍离原码字最近）
							</span>
							<div
								style={{
									width: "100%",
									height: 6,
									borderRadius: 3,
									background: C.cardAlt,
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									position: "relative",
								}}
							>
								<div
									style={{
										width: "33%",
										height: "100%",
										background: C.emerald,
										borderRadius: 3,
									}}
								/>
								<div
									style={{
										width: 10,
										height: 10,
										borderRadius: "50%",
										background: C.emerald,
									}}
								/>
								<div
									style={{
										width: 10,
										height: 10,
										borderRadius: "50%",
										background: C.amber,
									}}
								/>
								<div
									style={{
										width: "33%",
										height: "100%",
										background: C.rose,
										borderRadius: 3,
									}}
								/>
							</div>
							<div
								style={{
									width: "100%",
									display: "flex",
									justifyContent: "space-between",
									marginTop: 4,
									fontSize: 11,
									fontFamily: FONT_MONO,
									color: C.textMuted,
								}}
							>
								<span>错 1 位 → 纠回 A</span>
								<span>错 2 位 → 靠近 B</span>
							</div>
						</div>

						<div style={{ textAlign: "center" }}>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 16,
									fontWeight: 900,
									color: C.indigo,
									background: C.indigoBg,
									padding: "4px 12px",
									borderRadius: 8,
									border: `1.5px solid ${C.indigo}`,
								}}
							>
								码字 B (111)
							</div>
						</div>
					</div>

					{/* Two core formulas */}
					<div style={{ display: "flex", gap: 12 }}>
						<div
							style={{
								flex: 1,
								background: C.skyBg,
								border: `1.5px solid ${C.sky}55`,
								borderRadius: 9,
								padding: "8px 12px",
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
							}}
						>
							<span style={{ fontSize: 12.5, fontWeight: 700, color: C.sky }}>
								检测 e 位错
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 15,
									fontWeight: 900,
									color: C.textPrimary,
								}}
							>
								d ≥ e + 1
							</span>
						</div>
						<div
							style={{
								flex: 1,
								background: C.emeraldBg,
								border: `1.5px solid ${C.emerald}55`,
								borderRadius: 9,
								padding: "8px 12px",
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
							}}
						>
							<span
								style={{ fontSize: 12.5, fontWeight: 700, color: C.emerald }}
							>
								纠正 t 位错
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 15,
									fontWeight: 900,
									color: C.textPrimary,
								}}
							>
								d ≥ 2t + 1
							</span>
						</div>
					</div>
				</Card>
			</div>

			{/* RIGHT COLUMN: 2^k >= n + k + 1 Inequality Derivation */}
			<Card
				style={{
					flex: 0.9,
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					opacity: ineqProg,
					transform: `translateY(${(1 - ineqProg) * 14}px)`,
				}}
			>
				<div>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="408 必考公式" color={C.amber} bg={C.amberBg} />
						<span
							style={{
								fontSize: 15,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							需要多少个校验位 k？
						</span>
					</div>

					{/* Main formula box */}
					<div
						style={{
							marginTop: 12,
							background: C.bg,
							border: `2px solid ${C.indigo}`,
							borderRadius: 11,
							padding: "14px 16px",
							textAlign: "center",
						}}
					>
						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 28,
								fontWeight: 900,
								color: C.indigoDark,
								letterSpacing: 0.5,
							}}
						>
							2ᵏ ≥ n + k + 1
						</div>
						<div
							style={{
								marginTop: 6,
								fontSize: 12,
								fontWeight: 600,
								color: C.textSecondary,
							}}
						>
							k 位指错字共 2ᵏ 种状态 ≥ (n+k) 个单错位 + 1 种“无错”
						</div>
					</div>
				</div>

				{/* Step-by-step substitution for n = 4 */}
				<div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
					<div
						style={{
							fontSize: 13,
							fontWeight: 800,
							color: C.textSecondary,
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<span>代入本例有效数据位 n = 4：</span>
						<span style={{ fontFamily: FONT_MONO, color: C.indigo }}>
							D1~D4 = 1 0 1 1
						</span>
					</div>

					{[
						{
							k: 1,
							lhs: "2¹ = 2",
							rhs: "4 + 1 + 1 = 6",
							ok: false,
							prog: row1Prog,
						},
						{
							k: 2,
							lhs: "2² = 4",
							rhs: "4 + 2 + 1 = 7",
							ok: false,
							prog: row2Prog,
						},
						{
							k: 3,
							lhs: "2³ = 8",
							rhs: "4 + 3 + 1 = 8",
							ok: true,
							prog: row3Prog,
						},
					].map((item) => (
						<div
							key={item.k}
							style={{
								opacity: item.prog,
								transform: `translateX(${(1 - item.prog) * 16}px)`,
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								padding: "10px 14px",
								borderRadius: 9,
								background: item.ok ? C.emeraldBg : C.bg,
								border: `1.5px solid ${item.ok ? C.emerald : C.border}`,
							}}
						>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 14,
									fontWeight: 800,
									color: item.ok ? C.emerald : C.textSecondary,
								}}
							>
								k = {item.k}
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 14,
									fontWeight: 700,
									color: C.textPrimary,
								}}
							>
								{item.lhs} {item.ok ? "≥" : "<"} {item.rhs}
							</span>
							<Badge
								text={item.ok ? "✓ 满足" : "✗ 不足"}
								color={item.ok ? C.emerald : C.rose}
								bg={item.ok ? "#FFFFFF" : C.roseBg}
							/>
						</div>
					))}
				</div>

				{/* Result conclusion banner */}
				<div
					style={{
						transform: `scale(${0.92 + 0.08 * summaryPop})`,
						opacity: summaryPop,
						background: C.indigoBg,
						border: `1.5px solid ${C.indigo}`,
						borderRadius: 10,
						padding: "11px 14px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div>
						<div
							style={{
								fontSize: 14,
								fontWeight: 900,
								color: C.indigoDark,
							}}
						>
							最终构造：(7, 4) 海明码
						</div>
						<div
							style={{
								fontSize: 11.5,
								fontWeight: 600,
								color: C.textSecondary,
								marginTop: 2,
							}}
						>
							4 位数据 + 3 位校验 = 7 位码字，恰占满 8 种状态
						</div>
					</div>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 18,
							fontWeight: 900,
							color: C.indigo,
						}}
					>
						N = 7
					</span>
				</div>
			</Card>
		</div>
	);
};

// ============================================================================
// CHAPTER 02: 排布 2^n 校验位与二进制位号 (frame 300..630)
// ============================================================================
const Chapter02ParityPositions: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	const binReveal = fadeProgress(localFrame, 15, 25);
	const parityDropStart = 75;
	const dataDropStart = 165;
	const bottomLeftProg = fadeProgress(localFrame, 110, 22);
	const bottomRightProg = fadeProgress(localFrame, 215, 22);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 16,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* TOP MAIN STAGE: 7-slot horizontal Hamming layout */}
			<Card
				style={{
					flex: 1.35,
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					padding: "16px 22px",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
						<Badge text="左→右编号 H1~H7" color={C.sky} bg={C.skyBg} />
						<span
							style={{
								fontSize: 15.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							王道 408 排布规范：2⁰, 2¹, 2² 放校验位，其余顺序填数据位
						</span>
					</div>
					<div style={{ display: "flex", gap: 10 }}>
						<Badge text="校验位 P1, P2, P4" color={C.amber} bg={C.amberBg} />
						<Badge text="数据位 D1~D4 = 1,0,1,1" color={C.indigo} bg={C.indigoBg} />
					</div>
				</div>

				{/* 7 Bit Cells */}
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						gap: 14,
						margin: "6px 0",
					}}
				>
					{SLOTS.map((slot, idx) => {
						const isParity = slot.role === "P";
						const pOrder = slot.pos === 1 ? 0 : slot.pos === 2 ? 1 : 2;
						const dOrder =
							slot.pos === 3 ? 0 : slot.pos === 5 ? 1 : slot.pos === 6 ? 2 : 3;

						const dropStart = isParity
							? parityDropStart + pOrder * 22
							: dataDropStart + dOrder * 18;
						const dropSpring = spring({
							frame: Math.max(0, localFrame - dropStart),
							fps,
							config: { damping: 14, stiffness: 150 },
						});
						const isFilled = localFrame >= dropStart;

						const powerLabel =
							slot.pos === 1
								? "2⁰ = 1"
								: slot.pos === 2
									? "2¹ = 2"
									: slot.pos === 4
										? "2² = 4"
										: `位置 ${slot.pos}`;

						return (
							<div
								key={slot.pos}
								style={{
									flex: 1,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									gap: 8,
								}}
							>
								{/* Power-of-2 / Position Tag */}
								<div
									style={{
										fontFamily: FONT_MONO,
										fontSize: 12,
										fontWeight: 800,
										color: isParity ? C.amber : C.textSecondary,
										background: isParity ? C.amberBg : C.cardAlt,
										padding: "3px 10px",
										borderRadius: 6,
										border: `1px solid ${isParity ? C.amber + "60" : C.border}`,
									}}
								>
									{slot.hLabel} · {powerLabel}
								</div>

								{/* Main Slot Card */}
								<div
									style={{
										width: "100%",
										height: 112,
										borderRadius: 12,
										background: !isFilled
											? C.bg
											: isParity
												? C.amberBg
												: C.indigoBg,
										border: `2px ${isFilled ? "solid" : "dashed"} ${
											!isFilled
												? C.borderStrong
												: isParity
													? C.amber
													: C.indigo
										}`,
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										justifyContent: "center",
										gap: 4,
										transform: isFilled
											? `translateY(${(1 - dropSpring) * -18}px) scale(${0.92 + 0.08 * dropSpring})`
											: "none",
									}}
								>
									{isFilled ? (
										<>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 13.5,
													fontWeight: 800,
													color: isParity ? C.amber : C.indigo,
												}}
											>
												{slot.roleLabel}
											</span>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 34,
													fontWeight: 900,
													color: isParity ? C.amber : C.indigoDark,
													lineHeight: 1.05,
												}}
											>
												{isParity ? "?" : slot.encodedBit}
											</span>
											<span
												style={{
													fontSize: 11,
													fontWeight: 700,
													color: C.textSecondary,
												}}
											>
												{isParity ? "待计算校验" : "有效数据位"}
											</span>
										</>
									) : (
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 13,
												fontWeight: 700,
												color: C.textMuted,
											}}
										>
											槽位 {idx + 1}
										</span>
									)}
								</div>

								{/* 3-bit Binary Index Box */}
								<div
									style={{
										opacity: binReveal,
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										gap: 3,
									}}
								>
									<div style={{ display: "flex", gap: 4 }}>
										{slot.bin.map((bitVal, bIdx) => (
											<span
												key={bIdx}
												style={{
													width: 24,
													height: 24,
													borderRadius: 5,
													display: "inline-flex",
													alignItems: "center",
													justifyContent: "center",
													fontFamily: FONT_MONO,
													fontSize: 13,
													fontWeight: 900,
													background: bitVal === 1 ? C.skyBg : C.bg,
													color: bitVal === 1 ? C.sky : C.textMuted,
													border: `1.5px solid ${
														bitVal === 1 ? C.sky : C.border
													}`,
												}}
											>
												{bitVal}
											</span>
										))}
									</div>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 10.5,
											color: C.textMuted,
											fontWeight: 700,
										}}
									>
										b₂ b₁ b₀
									</span>
								</div>
							</div>
						);
					})}
				</div>
			</Card>

			{/* BOTTOM 2-COLUMN EXPLANATION CARDS */}
			<div style={{ flex: 0.85, display: "flex", gap: 16 }}>
				<Card
					style={{
						flex: 1,
						opacity: bottomLeftProg,
						transform: `translateY(${(1 - bottomLeftProg) * 12}px)`,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="核心原理" color={C.amber} bg={C.amberBg} />
						<span
							style={{ fontSize: 14.5, fontWeight: 800, color: C.textPrimary }}
						>
							为什么校验位必须放在 2⁰, 2¹, 2² 位置？
						</span>
					</div>
					<div
						style={{
							fontSize: 13,
							lineHeight: 1.65,
							color: C.textSecondary,
							fontWeight: 600,
						}}
					>
						位置 <strong style={{ color: C.amber }}>1 (001)</strong>、
						<strong style={{ color: C.amber }}>2 (010)</strong>、
						<strong style={{ color: C.amber }}>4 (100)</strong>{" "}
						的二进制编码<strong>各自只有一个 1</strong>
						，构成 3 维正交基。因此每个校验位只出现在它自己负责的那一组中，计算
						P₁ 时完全不依赖 P₂ 和 P₄！
					</div>
					<div style={{ display: "flex", gap: 8 }}>
						<Badge text="P1 → 仅 b₀=1" color={C.amber} bg={C.amberBg} mono />
						<Badge text="P2 → 仅 b₁=1" color={C.amber} bg={C.amberBg} mono />
						<Badge text="P4 → 仅 b₂=1" color={C.amber} bg={C.amberBg} mono />
					</div>
				</Card>

				<Card
					style={{
						flex: 1.15,
						opacity: bottomRightProg,
						transform: `translateY(${(1 - bottomRightProg) * 12}px)`,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="二进制分解 = 校验归属" color={C.sky} bg={C.skyBg} />
						<span
							style={{ fontSize: 14.5, fontWeight: 800, color: C.textPrimary }}
						>
							每个数据位被哪些校验位覆盖？
						</span>
					</div>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 8,
						}}
					>
						{[
							{
								slot: "H3 (D1=1)",
								bin: "011 = 1 + 2",
								cov: "P1, P2",
							},
							{
								slot: "H5 (D2=0)",
								bin: "101 = 1 + 4",
								cov: "P1, P4",
							},
							{
								slot: "H6 (D3=1)",
								bin: "110 = 2 + 4",
								cov: "P2, P4",
							},
							{
								slot: "H7 (D4=1)",
								bin: "111 = 1 + 2 + 4",
								cov: "P1, P2, P4",
							},
						].map((item) => (
							<div
								key={item.slot}
								style={{
									background: C.bg,
									border: `1.5px solid ${C.border}`,
									borderRadius: 8,
									padding: "7px 11px",
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
								}}
							>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 12.5,
										fontWeight: 800,
										color: C.indigoDark,
									}}
								>
									{item.slot}
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 11.5,
										fontWeight: 700,
										color: C.textSecondary,
									}}
								>
									{item.bin}
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 12,
										fontWeight: 800,
										color: C.sky,
									}}
								>
									{item.cov}
								</span>
							</div>
						))}
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 03: 分组偶校验逐位算出 P1, P2, P4 (frame 630..1050)
// ============================================================================
const Chapter03ParityGroups: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	// 4 sub-phases inside 420 frames:
	// Phase 0 (0..125): Group 1 (P1) -> calculated at frame 75
	// Phase 1 (125..250): Group 2 (P2) -> calculated at frame 200
	// Phase 2 (250..365): Group 4 (P4) -> calculated at frame 320
	// Phase 3 (365..420): All complete! Transmitted codeword 0 1 1 0 0 1 1
	const activeGroup =
		localFrame < 125
			? 1
			: localFrame < 250
				? 2
				: localFrame < 365
					? 4
					: 0; // 0 = all complete

	const p1Done = localFrame >= 75;
	const p2Done = localFrame >= 200;
	const p4Done = localFrame >= 320;
	const allDone = localFrame >= 365;

	const p1Pop = spring({
		frame: Math.max(0, localFrame - 75),
		fps,
		config: { damping: 12, stiffness: 160 },
	});
	const p2Pop = spring({
		frame: Math.max(0, localFrame - 200),
		fps,
		config: { damping: 12, stiffness: 160 },
	});
	const p4Pop = spring({
		frame: Math.max(0, localFrame - 320),
		fps,
		config: { damping: 12, stiffness: 160 },
	});

	// SVG geometry for 7 slots inside width 1188
	const svgW = 1188;
	const cellCenter = (pos: number) => ((pos - 0.5) / 7) * svgW;

	const activePositions =
		activeGroup === 1
			? [1, 3, 5, 7]
			: activeGroup === 2
				? [2, 3, 6, 7]
				: activeGroup === 4
					? [4, 5, 6, 7]
					: [];

	const activeBitIdx =
		activeGroup === 1 ? 2 : activeGroup === 2 ? 1 : activeGroup === 4 ? 0 : -1;

	const groupTitle =
		activeGroup === 1
			? "第 1 组：检验位号最低位 b₀ = 1（H1, H3, H5, H7）"
			: activeGroup === 2
				? "第 2 组：检验位号中间位 b₁ = 1（H2, H3, H6, H7）"
				: activeGroup === 4
					? "第 3 组：检验位号最高位 b₂ = 1（H4, H5, H6, H7）"
					: "三组偶校验全部完成 → 生成最终 7 位发送码字 0110011 ✓";

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 14,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* TOP: 7-Slot Codeword + SVG Group Brackets */}
			<Card
				style={{
					flex: 1.25,
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					padding: "14px 22px",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
						<Badge
							text={
								allDone
									? "编码完成"
									: activeGroup === 1
										? "计算 P1"
										: activeGroup === 2
											? "计算 P2"
											: "计算 P4"
							}
							color={allDone ? C.emerald : C.sky}
							bg={allDone ? C.emeraldBg : C.skyBg}
						/>
						<span
							style={{ fontSize: 15, fontWeight: 800, color: C.textPrimary }}
						>
							{groupTitle}
						</span>
					</div>
					<Badge
						text="偶校验原则：组内异或和 = 0"
						color={C.emerald}
						bg={C.emeraldBg}
						mono
					/>
				</div>

				{/* 7 Cells Row */}
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						gap: 14,
						marginTop: 6,
					}}
				>
					{SLOTS.map((slot) => {
						const isParity = slot.role === "P";
						const inActiveGroup =
							activeGroup > 0 && slot.groups.includes(activeGroup);
						const isTargetParity =
							(activeGroup === 1 && slot.pos === 1) ||
							(activeGroup === 2 && slot.pos === 2) ||
							(activeGroup === 4 && slot.pos === 4);

						const isRevealed =
							!isParity ||
							(slot.pos === 1 && p1Done) ||
							(slot.pos === 2 && p2Done) ||
							(slot.pos === 4 && p4Done);

						const popVal =
							slot.pos === 1
								? p1Pop
								: slot.pos === 2
									? p2Pop
									: slot.pos === 4
										? p4Pop
										: 1;

						const dimmed = activeGroup > 0 && !inActiveGroup;

						let bg: string = isParity ? C.amberBg : C.indigoBg;
						let border: string = isParity ? C.amber : C.indigo;
						if (allDone) {
							bg = isParity ? C.amberBg : C.indigoBg;
							border = C.emerald;
						} else if (isTargetParity) {
							bg = C.amberBg;
							border = C.amber;
						} else if (inActiveGroup) {
							bg = C.skyBg;
							border = C.sky;
						} else if (dimmed) {
							bg = C.bg;
							border = C.border;
						}

						return (
							<div
								key={slot.pos}
								style={{
									flex: 1,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									gap: 5,
									opacity: dimmed ? 0.38 : 1,
								}}
							>
								{/* Binary index with active bit highlighted */}
								<div style={{ display: "flex", gap: 3 }}>
									{slot.bin.map((bVal, bIdx) => {
										const isKeyBit = bIdx === activeBitIdx && bVal === 1;
										return (
											<span
												key={bIdx}
												style={{
													width: 22,
													height: 20,
													borderRadius: 4,
													display: "inline-flex",
													alignItems: "center",
													justifyContent: "center",
													fontFamily: FONT_MONO,
													fontSize: 12,
													fontWeight: 900,
													background: isKeyBit ? C.sky : C.cardAlt,
													color: isKeyBit ? "#FFFFFF" : C.textSecondary,
												}}
											>
												{bVal}
											</span>
										);
									})}
								</div>

								{/* Main Cell */}
								<div
									style={{
										width: "100%",
										height: 92,
										borderRadius: 11,
										background: bg,
										border: `2.5px solid ${border}`,
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										justifyContent: "center",
										transform:
											isParity && isRevealed
												? `scale(${0.92 + 0.08 * popVal})`
												: inActiveGroup
													? "translateY(-3px)"
													: "none",
										boxShadow: allDone
											? `0 0 0 3px ${C.emerald}25`
											: isTargetParity
												? `0 0 0 3px ${C.amber}30`
												: "none",
									}}
								>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 12,
											fontWeight: 800,
											color: isParity ? C.amber : C.indigo,
										}}
									>
										{slot.hLabel} ({slot.roleLabel})
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 32,
											fontWeight: 900,
											color:
												!isRevealed
													? C.amber
													: isParity
														? C.amber
														: C.indigoDark,
											lineHeight: 1.15,
										}}
									>
										{isRevealed ? slot.encodedBit : "?"}
									</span>
								</div>
							</div>
						);
					})}
				</div>

				{/* SVG Connecting Bracket for Active Group */}
				<svg
					width="100%"
					height={42}
					viewBox={`0 0 ${svgW} 42`}
					style={{ display: "block", overflow: "visible" }}
				>
					{activePositions.length > 0 && (
						<>
							<line
								x1={cellCenter(activePositions[0])}
								y1={28}
								x2={cellCenter(activePositions[activePositions.length - 1])}
								y2={28}
								stroke={C.sky}
								strokeWidth={3}
								strokeLinecap="round"
							/>
							{activePositions.map((pos) => {
								const cx = cellCenter(pos);
								const isP = pos === activeGroup;
								return (
									<g key={pos}>
										<line
											x1={cx}
											y1={4}
											x2={cx}
											y2={28}
											stroke={isP ? C.amber : C.sky}
											strokeWidth={3}
											strokeLinecap="round"
										/>
										<circle
											cx={cx}
											cy={28}
											r={5}
											fill={isP ? C.amber : C.sky}
										/>
									</g>
								);
							})}
						</>
					)}
					{allDone && (
						<g>
							<rect
								x={svgW / 2 - 230}
								y={5}
								width={460}
								height={32}
								rx={9}
								fill={C.emeraldBg}
								stroke={C.emerald}
								strokeWidth={1.8}
							/>
							<text
								x={svgW / 2}
								y={26}
								textAnchor="middle"
								fill={C.emerald}
								fontFamily={FONT_MONO}
								fontSize={15}
								fontWeight={900}
							>
								最终发送海明码：H1~H7 = 0 1 1 0 0 1 1 ✓
							</text>
						</g>
					)}
				</svg>
			</Card>

			{/* BOTTOM: 3 Parity Calculation Cards Side-by-Side */}
			<div style={{ flex: 0.95, display: "flex", gap: 14 }}>
				{[
					{
						id: 1,
						title: "P1（组 1：b₀ = 1）",
						positions: "覆盖 H1, H3, H5, H7",
						expr: "P1 = D1 ⊕ D2 ⊕ D4",
						calc: "= 1 ⊕ 0 ⊕ 1 = 0",
						verify: "0 ⊕ 1 ⊕ 0 ⊕ 1 = 0 ✓",
						value: "0",
						unlocked: localFrame >= 0,
						done: p1Done,
						isActive: activeGroup === 1,
					},
					{
						id: 2,
						title: "P2（组 2：b₁ = 1）",
						positions: "覆盖 H2, H3, H6, H7",
						expr: "P2 = D1 ⊕ D3 ⊕ D4",
						calc: "= 1 ⊕ 1 ⊕ 1 = 1",
						verify: "1 ⊕ 1 ⊕ 1 ⊕ 1 = 0 ✓",
						value: "1",
						unlocked: localFrame >= 125,
						done: p2Done,
						isActive: activeGroup === 2,
					},
					{
						id: 4,
						title: "P4（组 4：b₂ = 1）",
						positions: "覆盖 H4, H5, H6, H7",
						expr: "P4 = D2 ⊕ D3 ⊕ D4",
						calc: "= 0 ⊕ 1 ⊕ 1 = 0",
						verify: "0 ⊕ 0 ⊕ 1 ⊕ 1 = 0 ✓",
						value: "0",
						unlocked: localFrame >= 250,
						done: p4Done,
						isActive: activeGroup === 4,
					},
				].map((g) => (
					<Card
						key={g.id}
						style={{
							flex: 1,
							opacity: g.unlocked ? 1 : 0.38,
							border: `2px solid ${
								g.isActive
									? C.sky
									: g.done
										? C.emerald
										: C.border
							}`,
							background: g.isActive ? "#F0F9FF" : C.card,
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
							padding: "13px 16px",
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
									fontWeight: 900,
									color: g.isActive ? C.sky : C.textPrimary,
								}}
							>
								{g.title}
							</span>
							<Badge
								text={g.done ? `P${g.id} = ${g.value}` : "计算中..."}
								color={g.done ? C.amber : C.textMuted}
								bg={g.done ? C.amberBg : C.cardAlt}
								mono
							/>
						</div>

						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 700,
								color: C.textSecondary,
							}}
						>
							{g.positions}
						</div>

						<div
							style={{
								background: C.bg,
								border: `1.5px solid ${C.border}`,
								borderRadius: 9,
								padding: "9px 12px",
								fontFamily: FONT_MONO,
							}}
						>
							<div
								style={{
									fontSize: 13.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								{g.expr}
							</div>
							<div
								style={{
									fontSize: 15,
									fontWeight: 900,
									color: g.done ? C.amber : C.textMuted,
									marginTop: 3,
								}}
							>
								{g.done ? g.calc : "= ?"}
							</div>
						</div>

						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 800,
								color: g.done ? C.emerald : C.textMuted,
								background: g.done ? C.emeraldBg : C.cardAlt,
								padding: "5px 10px",
								borderRadius: 7,
								textAlign: "center",
							}}
						>
							{g.done ? `偶校验验算：${g.verify}` : "等待计算结果"}
						</div>
					</Card>
				))}
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: 模拟信道翻转与指错字 S3S2S1 纠错 (frame 1050..1530)
// ============================================================================
const Chapter04SyndromeCorrection: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	// 480 frames timeline:
	// 0..95: Transmit 0110011 -> Lightning strikes H5 at frame 35 -> flips 0 -> 1!
	// 95..185: Compute S1 (Group 1: 1,3,5,7) => 1 (Rose)
	// 185..270: Compute S2 (Group 2: 2,3,6,7) => 0 (Emerald)
	// 270..355: Compute S3 (Group 4: 4,5,6,7) => 1 (Rose)
	// 355..480: Assemble S3S2S1 = 101_2 = 5 -> Arrow points to H5 -> at frame 415 flip H5 1 -> 0 (Emerald restored!)

	const errorFlipped = localFrame >= 40;
	const corrected = localFrame >= 415;

	const s1Shown = localFrame >= 100;
	const s1Done = localFrame >= 145;
	const s2Shown = localFrame >= 190;
	const s2Done = localFrame >= 230;
	const s3Shown = localFrame >= 275;
	const s3Done = localFrame >= 315;
	const decodeShown = localFrame >= 355;

	const activeCheckGroup =
		localFrame >= 95 && localFrame < 185
			? 1
			: localFrame >= 185 && localFrame < 270
				? 2
				: localFrame >= 270 && localFrame < 355
					? 4
					: 0;

	// Lightning strike animation (frame 25..75)
	const strikeOpacity =
		localFrame >= 20 && localFrame <= 80
			? interpolate(localFrame, [20, 35, 55, 80], [0, 1, 1, 0], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: 0;

	const flipShake =
		localFrame >= 40 && localFrame <= 65
			? Math.sin((localFrame - 40) * 1.4) * 5
			: 0;

	const correctPop = spring({
		frame: Math.max(0, localFrame - 415),
		fps,
		config: { damping: 12, stiffness: 160 },
	});

	const arrowProg = fadeProgress(localFrame, 375, 28);

	const stageBanner = corrected
		? "纠错成功！翻转 H5 (1 → 0) 恢复正确码字 0110011，提取数据 D1~D4 = 1011 ✓"
		: decodeShown
			? "拼装指错字 S₃S₂S₁ = 101₂ = 5 → 精准指向第 5 位 (H5)！"
			: activeCheckGroup === 1
				? "接收端验算第 1 组 (H1, H3, H5, H7) → 得 S₁ = 1（发现异常）"
				: activeCheckGroup === 2
					? "接收端验算第 2 组 (H2, H3, H6, H7) → 得 S₂ = 0（本组正常）"
					: activeCheckGroup === 4
						? "接收端验算第 3 组 (H4, H5, H6, H7) → 得 S₃ = 1（发现异常）"
						: errorFlipped
							? "信道干扰！第 5 位 H5 (D2) 由 0 翻转为 1，接收码字变为 0110[1]11"
							: "发送码字 0110011 进入信道传输...";

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 14,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* TOP: 7-Slot Received Codeword Stage */}
			<Card
				style={{
					flex: 1.15,
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					padding: "14px 22px",
					position: "relative",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
						<Badge
							text={
								corrected
									? "纠错恢复 ✓"
									: errorFlipped
										? "单比特出错"
										: "信道传输"
							}
							color={corrected ? C.emerald : errorFlipped ? C.rose : C.indigo}
							bg={
								corrected ? C.emeraldBg : errorFlipped ? C.roseBg : C.indigoBg
							}
						/>
						<span
							style={{ fontSize: 14.5, fontWeight: 800, color: C.textPrimary }}
						>
							{stageBanner}
						</span>
					</div>
				</div>

				{/* 7 Bit Cells */}
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						gap: 14,
						marginTop: 8,
						position: "relative",
					}}
				>
					{SLOTS.map((slot) => {
						const isH5 = slot.pos === 5;
						const isParity = slot.role === "P";
						const inGroup =
							activeCheckGroup > 0 && slot.groups.includes(activeCheckGroup);
						const dimmed = activeCheckGroup > 0 && !inGroup;

						const currentBit = isH5
							? corrected
								? 0
								: errorFlipped
									? 1
									: 0
							: slot.encodedBit;

						let bg: string = isParity ? C.amberBg : C.indigoBg;
						let border: string = isParity ? C.amber : C.indigo;
						let textColor: string = isParity ? C.amber : C.indigoDark;

						if (isH5 && corrected) {
							bg = C.emeraldBg;
							border = C.emerald;
							textColor = C.emerald;
						} else if (isH5 && errorFlipped) {
							bg = C.roseBg;
							border = C.rose;
							textColor = C.rose;
						} else if (inGroup) {
							bg = C.skyBg;
							border = C.sky;
						} else if (dimmed) {
							bg = C.bg;
							border = C.border;
						}

						return (
							<div
								key={slot.pos}
								style={{
									flex: 1,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									gap: 5,
									opacity: dimmed ? 0.35 : 1,
									position: "relative",
								}}
							>
								{/* Top indicator for H5: Lightning or Correction Arrow */}
								<div
									style={{
										height: 24,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
									}}
								>
									{isH5 && strikeOpacity > 0 && (
										<span
											style={{
												opacity: strikeOpacity,
												background: C.rose,
												color: "#FFFFFF",
												fontSize: 11.5,
												fontWeight: 900,
												padding: "2px 9px",
												borderRadius: 6,
												whiteSpace: "nowrap",
											}}
										>
											⚡ 信道翻转 0→1
										</span>
									)}
									{isH5 && decodeShown && !corrected && (
										<span
											style={{
												opacity: arrowProg,
												background: C.rose,
												color: "#FFFFFF",
												fontSize: 11.5,
												fontWeight: 900,
												padding: "2px 9px",
												borderRadius: 6,
												whiteSpace: "nowrap",
											}}
										>
											↓ 定位 H5 (101₂=5)
										</span>
									)}
									{isH5 && corrected && (
										<span
											style={{
												background: C.emerald,
												color: "#FFFFFF",
												fontSize: 11.5,
												fontWeight: 900,
												padding: "2px 9px",
												borderRadius: 6,
												whiteSpace: "nowrap",
											}}
										>
											✓ 翻转恢复 1→0
										</span>
									)}
									{!isH5 && (
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 11.5,
												fontWeight: 700,
												color: C.textMuted,
											}}
										>
											{slot.binStr}
										</span>
									)}
								</div>

								{/* Cell Box */}
								<div
									style={{
										width: "100%",
										height: 98,
										borderRadius: 11,
										background: bg,
										border: `2.5px solid ${border}`,
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										justifyContent: "center",
										transform: isH5
											? corrected
												? `scale(${0.92 + 0.08 * correctPop})`
												: `translateX(${flipShake}px)`
											: inGroup
												? "translateY(-3px)"
												: "none",
										boxShadow:
											isH5 && corrected
												? `0 0 0 4px ${C.emerald}30`
												: isH5 && errorFlipped
													? `0 0 0 4px ${C.rose}28`
													: "none",
									}}
								>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 12,
											fontWeight: 800,
											color:
												isH5 && errorFlipped && !corrected
													? C.rose
													: isH5 && corrected
														? C.emerald
														: C.textSecondary,
										}}
									>
										{slot.hLabel} ({slot.roleLabel})
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 34,
											fontWeight: 900,
											color: textColor,
											lineHeight: 1.1,
										}}
									>
										{currentBit}
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 10.5,
											fontWeight: 700,
											color: C.textMuted,
										}}
									>
										位号 {slot.pos} ({slot.binStr})
									</span>
								</div>
							</div>
						);
					})}
				</div>
			</Card>

			{/* BOTTOM: Left = S1, S2, S3 Equations | Right = Syndrome S3S2S1 Decoder */}
			<div style={{ flex: 1.05, display: "flex", gap: 16 }}>
				{/* Left: Syndrome Equations */}
				<Card
					style={{
						flex: 1.28,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						padding: "13px 16px",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="接收端偶校验方程" color={C.sky} bg={C.skyBg} />
						<span
							style={{ fontSize: 14, fontWeight: 800, color: C.textPrimary }}
						>
							逐组异或计算指错字分量（结果非 0 表示该组出错）
						</span>
					</div>

					{[
						{
							name: "S₁",
							eq: "H1 ⊕ H3 ⊕ H5 ⊕ H7",
							vals: "0 ⊕ 1 ⊕ [1] ⊕ 1",
							res: "1",
							err: true,
							shown: s1Shown,
							done: s1Done,
							active: activeCheckGroup === 1,
						},
						{
							name: "S₂",
							eq: "H2 ⊕ H3 ⊕ H6 ⊕ H7",
							vals: "1 ⊕ 1 ⊕ 1 ⊕ 1",
							res: "0",
							err: false,
							shown: s2Shown,
							done: s2Done,
							active: activeCheckGroup === 2,
						},
						{
							name: "S₃",
							eq: "H4 ⊕ H5 ⊕ H6 ⊕ H7",
							vals: "0 ⊕ [1] ⊕ 1 ⊕ 1",
							res: "1",
							err: true,
							shown: s3Shown,
							done: s3Done,
							active: activeCheckGroup === 4,
						},
					].map((row) => (
						<div
							key={row.name}
							style={{
								opacity: row.shown ? 1 : 0.32,
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								padding: "9px 14px",
								borderRadius: 9,
								background: row.active
									? C.skyBg
									: row.done
										? row.err
											? C.roseBg
											: C.emeraldBg
										: C.bg,
								border: `1.5px solid ${
									row.active
										? C.sky
										: row.done
											? row.err
												? C.rose
												: C.emerald
											: C.border
								}`,
							}}
						>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 15,
									fontWeight: 900,
									color: C.textPrimary,
									width: 34,
								}}
							>
								{row.name} =
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 13.5,
									fontWeight: 700,
									color: C.textSecondary,
									width: 175,
								}}
							>
								{row.eq}
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 13.5,
									fontWeight: 800,
									color: C.textPrimary,
									width: 150,
								}}
							>
								= {row.shown ? row.vals : "…"}
							</span>
							<Badge
								text={
									row.done
										? row.err
											? `= ${row.res} (异常!)`
											: `= ${row.res} (正常 ✓)`
										: "= ?"
								}
								color={
									row.done ? (row.err ? C.rose : C.emerald) : C.textMuted
								}
								bg="#FFFFFF"
								mono
							/>
						</div>
					))}
				</Card>

				{/* Right: Syndrome Binary Assembly & Restoration */}
				<Card
					style={{
						flex: 0.92,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						padding: "13px 16px",
						border: `2px solid ${
							corrected ? C.emerald : decodeShown ? C.rose : C.border
						}`,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge
							text="指错字定位"
							color={corrected ? C.emerald : C.rose}
							bg={corrected ? C.emeraldBg : C.roseBg}
						/>
						<span
							style={{ fontSize: 14, fontWeight: 800, color: C.textPrimary }}
						>
							高位 S₃ 在左，低位 S₁ 在右
						</span>
					</div>

					{/* 3-Bit Syndrome Display */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							gap: 12,
						}}
					>
						{[
							{ label: "S₃", val: s3Done ? "1" : "?", err: true, done: s3Done },
							{
								label: "S₂",
								val: s2Done ? "0" : "?",
								err: false,
								done: s2Done,
							},
							{ label: "S₁", val: s1Done ? "1" : "?", err: true, done: s1Done },
						].map((b) => (
							<div
								key={b.label}
								style={{
									width: 78,
									height: 76,
									borderRadius: 11,
									background: !b.done
										? C.bg
										: b.err
											? C.roseBg
											: C.emeraldBg,
									border: `2px solid ${
										!b.done ? C.border : b.err ? C.rose : C.emerald
									}`,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
								}}
							>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 12,
										fontWeight: 800,
										color: C.textSecondary,
									}}
								>
									{b.label}
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 30,
										fontWeight: 900,
										color: !b.done
											? C.textMuted
											: b.err
												? C.rose
												: C.emerald,
										lineHeight: 1.1,
									}}
								>
									{b.val}
								</span>
							</div>
						))}
					</div>

					{/* Decimal decode & Final Restoration Box */}
					<div
						style={{
							opacity: decodeShown ? 1 : 0.3,
							background: corrected ? C.emeraldBg : C.roseBg,
							border: `1.5px solid ${corrected ? C.emerald : C.rose}`,
							borderRadius: 10,
							padding: "10px 14px",
							textAlign: "center",
						}}
					>
						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 16,
								fontWeight: 900,
								color: corrected ? C.emerald : C.rose,
							}}
						>
							{corrected
								? "H5 翻转 1 → 0  ⇒  0110011 ✓"
								: "S₃S₂S₁ = 101₂ = 5  ⇒  H5 出错！"}
						</div>
						<div
							style={{
								fontSize: 12,
								fontWeight: 700,
								color: C.textSecondary,
								marginTop: 3,
							}}
						>
							{corrected
								? "还原有效数据：D1 D2 D3 D4 = 1 0 1 1"
								: "对第 5 位取反即可自动完成单比特纠错"}
						</div>
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 05: 408 考点对比：海明码 vs CRC vs 奇偶校验 (frame 1530..1800)
// ============================================================================
const Chapter05ExamComparison: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const rows = [
		{
			name: "奇偶校验码",
			tagColor: C.textSecondary,
			tagBg: C.cardAlt,
			d: "d = 2",
			cap: "仅检 1 位错（奇数位错），不能纠错",
			mech: "末尾加 1 位使 1 的总数为偶 / 奇",
			scene: "早期内存、串口通信",
			start: 10,
		},
		{
			name: "海明码 (7,4)",
			tagColor: C.indigo,
			tagBg: C.indigoBg,
			d: "d = 3",
			cap: "可纠 1 位错，或检 2 位错（不可同时）",
			mech: "2ᵏ ≥ n+k+1，校验位占 2ⁱ，指错字定位",
			scene: "纠错编码基础、ECC 原理",
			start: 35,
		},
		{
			name: "扩展海明码 (SECDED)",
			tagColor: C.emerald,
			tagBg: C.emeraldBg,
			d: "d = 4",
			cap: "同时纠 1 位错 + 检 2 位错",
			mech: "海明码外再加 1 位全校验位 P₀",
			scene: "现代服务器 ECC 内存",
			start: 60,
		},
		{
			name: "循环冗余校验 (CRC)",
			tagColor: C.sky,
			tagBg: C.skyBg,
			d: "依 G(x)",
			cap: "极强检错（单/双/奇数/突发错），链路层不纠错",
			mech: "模 2 除法余数作为帧检验序列 FCS",
			scene: "以太网 FCS、Wi-Fi、HDLC",
			start: 85,
		},
	];

	const trapProg = fadeProgress(localFrame, 125, 22);
	const secdedProg = fadeProgress(localFrame, 165, 22);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 14,
				height: "100%",
				boxSizing: "border-box",
			}}
		>
			{/* TOP: Comparison Table Card */}
			<Card
				style={{
					flex: 1.32,
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					padding: "14px 18px",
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
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="408 全景对比" color={C.indigo} bg={C.indigoBg} />
						<span
							style={{ fontSize: 15, fontWeight: 800, color: C.textPrimary }}
						>
							数据链路层四大差错控制编码核心指标
						</span>
					</div>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 700,
							color: C.textMuted,
						}}
					>
						差错控制：检错重传 (ARQ) vs 前向纠错 (FEC)
					</span>
				</div>

				{/* Table Header */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1.15fr 0.55fr 1.65fr 1.55fr 1.05fr",
						gap: 10,
						padding: "8px 12px",
						borderRadius: 8,
						background: C.cardAlt,
						fontSize: 12.5,
						fontWeight: 800,
						color: C.textSecondary,
					}}
				>
					<span>编码方式</span>
					<span>最小距离</span>
					<span>检错 / 纠错能力</span>
					<span>核心机制与公式</span>
					<span>典型应用</span>
				</div>

				{/* Table Rows */}
				<div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
					{rows.map((r) => {
						const prog = fadeProgress(localFrame, r.start, 18);
						return (
							<div
								key={r.name}
								style={{
									opacity: prog,
									transform: `translateY(${(1 - prog) * 10}px)`,
									display: "grid",
									gridTemplateColumns: "1.15fr 0.55fr 1.65fr 1.55fr 1.05fr",
									gap: 10,
									alignItems: "center",
									padding: "9px 12px",
									borderRadius: 9,
									background: C.bg,
									border: `1.5px solid ${
										r.name.includes("海明码") ? `${r.tagColor}55` : C.border
									}`,
									fontSize: 12.5,
									fontWeight: 600,
									color: C.textPrimary,
								}}
							>
								<div>
									<Badge text={r.name} color={r.tagColor} bg={r.tagBg} />
								</div>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontWeight: 900,
										color: r.tagColor,
									}}
								>
									{r.d}
								</span>
								<span style={{ fontWeight: 700, color: C.textPrimary }}>
									{r.cap}
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 12,
										color: C.textSecondary,
									}}
								>
									{r.mech}
								</span>
								<span style={{ color: C.textSecondary }}>{r.scene}</span>
							</div>
						);
					})}
				</div>
			</Card>

			{/* BOTTOM: 2-Column 408 Exam Traps & SECDED */}
			<div style={{ flex: 0.88, display: "flex", gap: 16 }}>
				{/* Left: 408 Classic Trap */}
				<Card
					style={{
						flex: 1,
						opacity: trapProg,
						transform: `translateY(${(1 - trapProg) * 12}px)`,
						border: `1.5px solid ${C.rose}70`,
						background: "#FFF1F2",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						padding: "13px 16px",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="408 高频陷阱" color={C.rose} bg="#FFFFFF" />
						<span style={{ fontSize: 14.5, fontWeight: 900, color: C.rose }}>
							普通海明码 (d=3) 不能同时纠 1 检 2！
						</span>
					</div>
					<div
						style={{
							fontSize: 13,
							lineHeight: 1.65,
							color: C.textPrimary,
							fontWeight: 600,
						}}
					>
						• <strong>纠 1 位错</strong>与<strong>检 2 位错</strong>
						只能二选一：若实际发生了 2 位错，仍按单错逻辑纠错会指向第 3
						个无辜比特，导致<strong>误纠成 3 位错</strong>。<br />•{" "}
						<strong>真题细节</strong>：408
						手算时务必先确认题目约定是<strong>偶校验</strong>还是
						<strong>奇校验</strong>，且指错字高位在左 (S₃S₂S₁)。
					</div>
				</Card>

				{/* Right: Extended Hamming Code SECDED */}
				<Card
					style={{
						flex: 1.05,
						opacity: secdedProg,
						transform: `translateY(${(1 - secdedProg) * 12}px)`,
						border: `1.5px solid ${C.emerald}70`,
						background: "#ECFDF5",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						padding: "13px 16px",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge text="扩展海明码 SECDED" color={C.emerald} bg="#FFFFFF" />
						<span style={{ fontSize: 14.5, fontWeight: 900, color: C.emerald }}>
							加 1 位全校验位 P₀（d: 3 → 4）实现同时纠 1 检 2
						</span>
					</div>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr 1fr",
							gap: 8,
						}}
					>
						{[
							{
								cond: "S = 0, P₀ 正常",
								res: "传输无错 ✓",
								color: C.emerald,
							},
							{
								cond: "S ≠ 0, P₀ 异常",
								res: "单比特错 → 按 S 纠错",
								color: C.indigo,
							},
							{
								cond: "S ≠ 0, P₀ 正常",
								res: "双比特错 → 仅报错不纠",
								color: C.rose,
							},
						].map((item) => (
							<div
								key={item.cond}
								style={{
									background: "#FFFFFF",
									border: `1.5px solid ${item.color}55`,
									borderRadius: 8,
									padding: "8px 10px",
									display: "flex",
									flexDirection: "column",
									gap: 4,
								}}
							>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 11.5,
										fontWeight: 800,
										color: item.color,
									}}
								>
									{item.cond}
								</span>
								<span
									style={{
										fontSize: 12,
										fontWeight: 700,
										color: C.textPrimary,
									}}
								>
									{item.res}
								</span>
							</div>
						))}
					</div>
				</Card>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION: 4-BAND FLEXBOX LAYOUT (1280×720, 30fps)
// ============================================================================
export const CnHammingCodeLesson: React.FC<CnHammingCodeLessonProps> = ({
	lessonTitle = "第3章 数据链路层 · 海明码 (7,4) 编解码与单比特纠错",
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
	const overallProgress = Math.min(1, Math.max(0, frame / DURATION_IN_FRAMES));

	const stageFade = interpolate(
		localFrame,
		[0, 14, Math.max(15, chapter.duration - 10), chapter.duration],
		[0, 1, 1, 0.92],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: easeInOutCubic,
		},
	);

	return (
		<AbsoluteFill
			style={{
				background: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
				boxSizing: "border-box",
			}}
		>
			{/* Top Progress Bar (4px) */}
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

			{/* BAND 1: TOP HEADER BAR (60px) */}
			<div
				style={{
					height: 60,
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

			{/* BAND 3: MAIN STAGE */}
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
					<Chapter01HammingDistance localFrame={localFrame} />
				)}
				{chapterIdx === 1 && (
					<Chapter02ParityPositions localFrame={localFrame} />
				)}
				{chapterIdx === 2 && <Chapter03ParityGroups localFrame={localFrame} />}
				{chapterIdx === 3 && (
					<Chapter04SyndromeCorrection localFrame={localFrame} />
				)}
				{chapterIdx === 4 && (
					<Chapter05ExamComparison localFrame={localFrame} />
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
					Aqua Blog · 408 Hamming Code (7,4)
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CnHammingCodeLesson;
