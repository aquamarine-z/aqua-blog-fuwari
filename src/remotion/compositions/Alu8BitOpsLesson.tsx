import React from "react";
import {
	AbsoluteFill,
	Easing,
	Interactive,
	Sequence,
	interpolate,
	useCurrentFrame,
} from "remotion";

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;

export interface Alu8BitOpsLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

// ============================================================================
// 1. AQUA BLOG OPEN-WHITEBOARD PALETTE & HELPERS
// ============================================================================
const C = {
	white: "#FFFFFF",
	surface: "#F7F6FC",
	hairline: "#E5E3F0",
	violet: "#7C5CFA",
	violetBg: "#F2EEFF",
	violetDark: "#5637D6",
	sky: "#0EA5E9",
	skyBg: "#EEF8FF",
	skyDark: "#0369A1",
	emerald: "#10B981",
	emeraldBg: "#ECFDF5",
	emeraldDark: "#047857",
	amber: "#F59E0B",
	amberBg: "#FFFBEB",
	amberDark: "#B45309",
	rose: "#F43F5E",
	roseBg: "#FFF1F2",
	roseDark: "#BE123C",
	ink: "#1C192E",
	muted: "#5E5B75",
	light: "#9793AC",
	wire: "#C9C4DC",
} as const;

const FONT_SANS =
	'"Inter", "Roboto", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif';
const FONT_MONO =
	'"JetBrains Mono Variable", "JetBrains Mono", "Fira Code", ui-monospace, monospace';

const toBin = (val: number, bits: number) =>
	((val >>> 0) & ((1 << bits) - 1)).toString(2).padStart(bits, "0");

const toSigned = (val: number, bits: number) => {
	const mask = (1 << bits) - 1;
	const v = val & mask;
	return v & (1 << (bits - 1)) ? v - (1 << bits) : v;
};

// ============================================================================
// 2. PRECOMPUTED 8-BIT HARDWARE SIMULATIONS (READ-FIRST PACING)
// ============================================================================
const ADD_A = 85;
const ADD_B = 58;
const ADD_STEPS = (() => {
	const arr: Array<{
		bit: number;
		start: number;
		dur: number;
		fast: boolean;
		a: number;
		b: number;
		cin: number;
		s: number;
		cout: number;
	}> = [];
	let c = 0;
	let t = 50;
	for (let bit = 0; bit < 8; bit++) {
		const a = (ADD_A >> bit) & 1;
		const b = (ADD_B >> bit) & 1;
		const s = a ^ b ^ c;
		const cout = (a & b) | (c & (a ^ b));
		const dur = bit === 0 ? 215 : bit === 1 ? 115 : 34;
		arr.push({ bit, start: t, dur, fast: bit >= 2, a, b, cin: c, s, cout });
		c = cout;
		t += dur;
	}
	return arr;
})();
const ADD_DONE_AT = ADD_STEPS[7].start + ADD_STEPS[7].dur;
const ADD_DUR = ADD_DONE_AT + 130;

const SUB_A = 53;
const SUB_B = 78;
const SUB_NB = ~SUB_B & 0xff;
const SUB_STEPS = (() => {
	const arr: Array<{
		bit: number;
		start: number;
		dur: number;
		fast: boolean;
		a: number;
		b: number;
		nb: number;
		cin: number;
		s: number;
		cout: number;
	}> = [];
	let c = 1;
	let t = 130;
	for (let bit = 0; bit < 8; bit++) {
		const a = (SUB_A >> bit) & 1;
		const b = (SUB_B >> bit) & 1;
		const nb = (SUB_NB >> bit) & 1;
		const s = a ^ nb ^ c;
		const cout = (a & nb) | (c & (a ^ nb));
		const dur = bit === 0 ? 215 : bit === 1 ? 115 : 32;
		arr.push({ bit, start: t, dur, fast: bit >= 2, a, b, nb, cin: c, s, cout });
		c = cout;
		t += dur;
	}
	return arr;
})();
const SUB_DONE_AT = SUB_STEPS[7].start + SUB_STEPS[7].dur;
const SUB_DUR = SUB_DONE_AT + 130;

const UMUL_M = 179;
const UMUL_Q0 = 107;
const UMUL_CYCLES = (() => {
	const arr: Array<{
		cycle: number;
		start: number;
		dur: number;
		fast: boolean;
		q0: number;
		before: { c: number; p: number; q: number };
		afterAdd: { c: number; p: number; q: number };
		afterShift: { c: number; p: number; q: number };
	}> = [];
	let p = 0;
	let q = UMUL_Q0;
	let c = 0;
	let t = 55;
	for (let cycle = 1; cycle <= 8; cycle++) {
		const q0 = q & 1;
		const before = { c, p, q };
		const tot = q0 === 1 ? p + UMUL_M : p;
		const cMid = (tot >> 8) & 1;
		const pMid = tot & 0xff;
		const afterAdd = { c: cMid, p: pMid, q };
		const qNew = ((pMid & 1) << 7) | (q >> 1);
		const pNew = (cMid << 7) | (pMid >> 1);
		const afterShift = { c: 0, p: pNew, q: qNew };
		const dur = cycle === 1 ? 225 : cycle === 2 ? 120 : 38;
		arr.push({ cycle, start: t, dur, fast: cycle >= 3, q0, before, afterAdd, afterShift });
		c = 0;
		p = pNew;
		q = qNew;
		t += dur;
	}
	return arr;
})();
const UMUL_DONE_AT = UMUL_CYCLES[7].start + UMUL_CYCLES[7].dur;
const UMUL_DUR = UMUL_DONE_AT + 120;

const BMUL_X = -45;
const BMUL_Y = -19;
const BMUL_X_U = BMUL_X & 0xff;
const BMUL_NEGX_U = -BMUL_X & 0xff;
const BMUL_CYCLES = (() => {
	const arr: Array<{
		cycle: number;
		start: number;
		dur: number;
		fast: boolean;
		pair: string;
		act: string;
		signBit: number;
		before: { p: number; q: number; qm1: number };
		afterOp: { p: number; q: number; qm1: number };
		afterShift: { p: number; q: number; qm1: number };
	}> = [];
	let p = 0;
	let q = BMUL_Y & 0xff;
	let qm1 = 0;
	let t = 60;
	for (let cycle = 1; cycle <= 8; cycle++) {
		const q0 = q & 1;
		const pair = `${q0}${qm1}`;
		const before = { p, q, qm1 };
		let pMid = p;
		let act = "nop";
		if (pair === "10") {
			pMid = (p + BMUL_NEGX_U) & 0xff;
			act = "sub";
		} else if (pair === "01") {
			pMid = (p + BMUL_X_U) & 0xff;
			act = "add";
		}
		const afterOp = { p: pMid, q, qm1 };
		const signBit = (pMid >> 7) & 1;
		const qm1New = q & 1;
		const qNew = ((pMid & 1) << 7) | (q >> 1);
		const pNew = (signBit << 7) | (pMid >> 1);
		const afterShift = { p: pNew, q: qNew, qm1: qm1New };
		const dur = cycle === 1 ? 225 : cycle === 2 ? 120 : 38;
		arr.push({
			cycle,
			start: t,
			dur,
			fast: cycle >= 3,
			pair,
			act,
			signBit,
			before,
			afterOp,
			afterShift,
		});
		p = pNew;
		q = qNew;
		qm1 = qm1New;
		t += dur;
	}
	return arr;
})();
const BMUL_DONE_AT = BMUL_CYCLES[7].start + BMUL_CYCLES[7].dur;
const BMUL_DUR = BMUL_DONE_AT + 120;

const DIV_A = 185;
const DIV_M = 13;
const DIV_CYCLES = (() => {
	const arr: Array<{
		cycle: number;
		start: number;
		dur: number;
		fast: boolean;
		msbQ: number;
		before: { r: number; q: number };
		shifted: { r: number; q: number };
		tried: { r: number; s: number; neg: boolean };
		final: { r: number; q: number; q0: number };
	}> = [];
	let r = 0;
	let q = DIV_A;
	let t = 55;
	for (let cycle = 1; cycle <= 8; cycle++) {
		const before = { r, q };
		const msbQ = (q >> 7) & 1;
		const rSh = ((r << 1) | msbQ) & 0x1ff;
		const qSh = (q << 1) & 0xff;
		const rTry = (rSh - DIV_M) & 0x1ff;
		const rTryS = toSigned(rTry, 9);
		const neg = rTryS < 0;
		const rNew = neg ? rSh : rTry;
		const qNew = neg ? qSh : qSh | 1;
		const q0 = neg ? 0 : 1;
		const dur = cycle === 1 ? 225 : cycle === 2 ? 120 : 40;
		arr.push({
			cycle,
			start: t,
			dur,
			fast: cycle >= 3,
			msbQ,
			before,
			shifted: { r: rSh, q: qSh },
			tried: { r: rTry, s: rTryS, neg },
			final: { r: rNew, q: qNew, q0 },
		});
		r = rNew;
		q = qNew;
		t += dur;
	}
	return arr;
})();
const DIV_DONE_AT = DIV_CYCLES[7].start + DIV_CYCLES[7].dur;
const DIV_DUR = DIV_DONE_AT + 130;

const ENC_DUR = 285;
const HEX_DUR = 1640;
const RING_DUR = 1060;

export const CHAPTERS = [
	{
		id: "enc",
		badge: "01 · 8位编码原理",
		from: 0,
		dur: ENC_DUR,
		mnemonic: "原理 · 8位模256时钟下，-X ≡ 256-X = (~X)+1，最高位位权为 -128",
	},
	{
		id: "add",
		badge: "02 · 8位加法与进位流",
		from: ENC_DUR,
		dur: ADD_DUR,
		mnemonic: "原理 · 从右向左逐位进位：S=A⊕B⊕Cin，无符号看 CF=C8，补码看 OF=C8⊕C7",
	},
	{
		id: "sub",
		badge: "03 · 8位减法与反相流",
		from: ENC_DUR + ADD_DUR,
		dur: SUB_DUR,
		mnemonic: "原理 · Sub=1 令 B 经 XOR 反相且 C0=1，复用加法器算 A+(~B)+1；借位 CF=Sub⊕C8",
	},
	{
		id: "umul",
		badge: "04 · 8位无符号/原码乘",
		from: ENC_DUR + ADD_DUR + SUB_DUR,
		dur: UMUL_DUR,
		mnemonic: "原理 · 乘数 Q0 控制是否加 M，随后 [C|P|Q] 整体逻辑右移；原码乘末步异或符号",
	},
	{
		id: "bmul",
		badge: "05 · 8位补码 Booth 乘",
		from: ENC_DUR + ADD_DUR + SUB_DUR + UMUL_DUR,
		dur: BMUL_DUR,
		mnemonic: "原理 · Y=Σ(Yi-1-Yi)·2^i 裂项消去负权，(Q0,Q-1)定加减，算术右移高位复制符号位",
	},
	{
		id: "div",
		badge: "06 · 8位恢复余数除法",
		from: ENC_DUR + ADD_DUR + SUB_DUR + UMUL_DUR + BMUL_DUR,
		dur: DIV_DUR,
		mnemonic: "原理 · 左移拉入新位(2R+Q7)试减 M：非负上商1，负则上商0并+M恢复；int余数随被除数",
	},
	{
		id: "hex",
		badge: "07 · 十六进制笔算",
		from: ENC_DUR + ADD_DUR + SUB_DUR + UMUL_DUR + BMUL_DUR + DIV_DUR,
		dur: HEX_DUR,
		mnemonic: "十六进制笔算口诀 · 0~7为正 8~F为负；求负补码列竖式 F减+1；逢16进1、借1当16",
	},
	{
		id: "ring",
		badge: "08 · 补码环与速转",
		from: ENC_DUR + ADD_DUR + SUB_DUR + UMUL_DUR + BMUL_DUR + DIV_DUR + HEX_DUR,
		dur: RING_DUR,
		mnemonic: "终极口诀 · 补码环底 +127/+1→-128；补码负数低7位越小越负(10000000最小)；右起找首个1左边取反秒求真值",
	},
];

export const TOTAL_FRAMES = CHAPTERS.reduce((s, c) => s + c.dur, 0);

// ============================================================================
// 3. REUSABLE REMOTION PRIMITIVES (UNIFIED HIERARCHICAL STAGGER)
// ============================================================================
type ToneKey = "none" | "sky" | "violet" | "emerald" | "amber" | "rose";

const StaggerLayer: React.FC<{
	name: string;
	delay?: number;
	duration?: number;
	dy?: number;
	style?: React.CSSProperties;
	children: React.ReactNode;
}> = ({ name, delay = 0, duration = 14, dy = 14, style, children }) => {
	const frame = useCurrentFrame();
	if (frame < delay) return null;
	const ty = interpolate(frame, [delay, delay + duration], [dy, 0], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: Easing.bezier(0.16, 1, 0.3, 1),
	});
	return (
		<Interactive.Div
			name={name}
			style={{
				opacity: interpolate(frame, [delay, delay + duration], [0, 1], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
					easing: Easing.bezier(0.16, 1, 0.3, 1),
				}),
				transform: `translateY(${ty}px)`,
				...style,
			}}
		>
			{children}
		</Interactive.Div>
	);
};

const SectionTitle: React.FC<{ title: string; color?: string }> = ({
	title,
	color = C.violet,
}) => (
	<div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 8 }}>
		<div style={{ width: 5, height: 18, borderRadius: 3, backgroundColor: color }} />
		<span style={{ fontSize: 16, fontWeight: 700, color: C.ink }}>{title}</span>
	</div>
);

const Pill: React.FC<{
	text: string;
	bg: string;
	fg: string;
	border?: string;
	style?: React.CSSProperties;
}> = ({ text, bg, fg, border, style }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			padding: "4px 12px",
			borderRadius: 999,
			fontSize: 13,
			fontWeight: 700,
			backgroundColor: bg,
			color: fg,
			border: border ? `1.5px solid ${border}` : "none",
			whiteSpace: "nowrap",
			...style,
		}}
	>
		{text}
	</span>
);

const BitStrip: React.FC<{
	bits: string;
	labels?: string[];
	labelPos?: "top" | "bottom" | "none";
	hlMap?: Record<number, ToneKey>;
	dimSet?: Set<number>;
	size?: number;
}> = ({
	bits,
	labels = [],
	labelPos = "top",
	hlMap = {},
	dimSet = new Set(),
	size = 46,
}) => {
	const theme: Record<ToneKey, { bg: string; bd: string; fg: string }> = {
		none: { bg: C.white, bd: C.hairline, fg: C.ink },
		sky: { bg: C.skyBg, bd: C.sky, fg: C.skyDark },
		violet: { bg: C.violetBg, bd: C.violet, fg: C.violetDark },
		emerald: { bg: C.emeraldBg, bd: C.emerald, fg: C.emeraldDark },
		amber: { bg: C.amberBg, bd: C.amber, fg: C.amberDark },
		rose: { bg: C.roseBg, bd: C.rose, fg: C.roseDark },
	};
	return (
		<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
			{bits.split("").map((ch, i) => {
				const isDim = dimSet.has(i);
				const tone = hlMap[i] || "none";
				const th = theme[tone];
				const nibbleGap =
					(bits.length === 8 && i === 4) || (bits.length === 9 && i === 5) ? 10 : 0;
				return (
					<div
						key={i}
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 3,
							marginLeft: nibbleGap,
						}}
					>
						{labelPos === "top" && labels[i] && (
							<span
								style={{
									fontSize: 11,
									fontWeight: 700,
									fontFamily: FONT_MONO,
									color: isDim || !hlMap[i] ? C.light : th.fg,
								}}
							>
								{labels[i]}
							</span>
						)}
						<div
							style={{
								width: size,
								height: size,
								borderRadius: 9,
								backgroundColor: isDim ? C.surface : th.bg,
								border: `2px solid ${isDim ? "#ECEAF5" : th.bd}`,
								color: isDim ? C.light : th.fg,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								fontFamily: FONT_MONO,
								fontWeight: 800,
								fontSize: size >= 46 ? 20 : 17,
							}}
						>
							{ch}
						</div>
						{labelPos === "bottom" && labels[i] && (
							<span
								style={{
									fontSize: 11,
									fontWeight: 700,
									fontFamily: FONT_MONO,
									color: isDim || !hlMap[i] ? C.light : th.fg,
								}}
							>
								{labels[i]}
							</span>
						)}
					</div>
				);
			})}
		</div>
	);
};

const ProgressiveCallout: React.FC<{
	name: string;
	title: string;
	lines: string[];
	visibleCount: number;
	accent?: string;
	bg?: string;
	delay?: number;
}> = ({ name, title, lines, visibleCount, accent = C.skyDark, bg = C.skyBg, delay = 10 }) => {
	const shown = lines.slice(0, Math.max(1, Math.min(lines.length, visibleCount)));
	return (
		<StaggerLayer
			name={name}
			delay={delay}
			style={{
				backgroundColor: bg,
				border: `2px solid ${accent}`,
				borderRadius: 12,
				padding: "10px 14px",
				display: "flex",
				flexDirection: "column",
				gap: 6,
			}}
		>
			<div style={{ fontSize: 13.5, fontWeight: 800, color: accent }}>{title}</div>
			{shown.map((ln, i) => {
				const newest = i === shown.length - 1;
				return (
					<div
						key={i}
						style={{
							fontSize: 12.5,
							fontWeight: newest ? 700 : 400,
							color: newest ? C.ink : C.muted,
							lineHeight: 1.45,
						}}
					>
						{ln}
					</div>
				);
			})}
		</StaggerLayer>
	);
};

const WhiteboardShell: React.FC<{
	chIdx: number;
	globalFrame: number;
	stepBadge: string;
	badgeCol: string;
	headline: string;
	subTrail: string;
	isFast?: boolean;
	isSlowFirst?: boolean;
	left: React.ReactNode;
	right: React.ReactNode;
}> = ({
	chIdx,
	globalFrame,
	stepBadge,
	badgeCol,
	headline,
	subTrail,
	isFast,
	isSlowFirst,
	left,
	right,
}) => {
	const ch = CHAPTERS[chIdx];
	return (
		<AbsoluteFill
			style={{
				backgroundColor: C.white,
				fontFamily: FONT_SANS,
				color: C.ink,
				userSelect: "none",
				WebkitUserSelect: "none",
			}}
		>
			{/* Top Status Bar */}
			<Interactive.Div
				name="TopStatusBar"
				style={{
					height: 74,
					backgroundColor: C.surface,
					borderBottom: `2px solid ${C.hairline}`,
					padding: "0 24px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 14 }}>
					<Pill text={stepBadge} bg={badgeCol} fg={C.white} />
					<div>
						<div style={{ fontSize: 17, fontWeight: 700, color: C.ink }}>{headline}</div>
						<div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{subTrail}</div>
					</div>
				</div>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					{isFast && <Pill text="» 重复步骤加速 2.4×" bg={C.amberBg} fg={C.amberDark} border={C.amber} />}
					{!isFast && isSlowFirst && (
						<Pill text="首步慢速精讲" bg={C.skyBg} fg={C.skyDark} border={C.sky} />
					)}
					<Pill text={ch.badge} bg={C.violetBg} fg={C.violetDark} />
					<span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 700, color: C.light }}>
						{String(globalFrame).padStart(4, "0")}f
					</span>
				</div>
			</Interactive.Div>

			{/* Open Two-Column Whiteboard Body */}
			<div style={{ flex: 1, display: "flex", padding: "12px 24px 8px", gap: 22, minHeight: 0 }}>
				<div
					style={{
						flex: 1.95,
						display: "flex",
						flexDirection: "column",
						gap: 12,
						position: "relative",
					}}
				>
					{left}
				</div>
				<div style={{ width: 2, backgroundColor: C.hairline }} />
				<div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>{right}</div>
			</div>

			{/* Bottom 8-Segment Progress Bar + Mnemonic */}
			<Interactive.Div
				name="BottomProgressBar"
				style={{ height: 48, padding: "4px 24px 10px", boxSizing: "border-box" }}
			>
				<div style={{ display: "flex", gap: 3, height: 5, marginBottom: 7 }}>
					{CHAPTERS.map((item) => {
						const pct =
							globalFrame <= item.from
								? 0
								: globalFrame >= item.from + item.dur
									? 100
									: ((globalFrame - item.from) / item.dur) * 100;
						return (
							<div
								key={item.id}
								style={{
									flex: item.dur,
									backgroundColor: "#EAE7F5",
									borderRadius: 3,
									overflow: "hidden",
								}}
							>
								<div style={{ width: `${pct}%`, height: "100%", backgroundColor: C.violet }} />
							</div>
						);
					})}
				</div>
				<div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
					<span style={{ color: C.muted }}>{ch.mnemonic}</span>
					<span style={{ fontWeight: 700, color: C.violet }}>Aqua Blog · 8-bit ALU Datapath</span>
				</div>
			</Interactive.Div>
		</AbsoluteFill>
	);
};

// ============================================================================
// 4. EIGHT COMPLETE CHAPTER SCENES (PURE FRAME-DRIVEN)
// ============================================================================

const Scene01Encoding: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const phase = f < 95 ? 0 : f < 190 ? 1 : 2;
	const badges = ["阶段 1 · 8位位权对比", "阶段 2 · 补码数学原理", "阶段 3 · ALU 统一设计"];
	const heads = [
		"同一串 8-bit 信号 1011 0101：无符号是 181，补码是 -75",
		"为什么负数补码 = 按位取反 + 1？本质是 8 位模 256 运算！",
		"硬件只需一套 8 位加法器：符号含义由标志位与移位规则决定",
	];
	const bits = "10110101";
	const notes: Array<[string, string]> = [
		["1. 时钟模 256 原理", "8 位寄存器最多存 256 个状态。倒拨 75 格等价于顺拨 256 - 75 = 181 格。"],
		["2. 取反加一的数学来源", "256 - X = (255 - X) + 1，用 1111 1111 减 X 刚好逐位翻转，再 +1 得补码。"],
		["3. 硬件极致简化", "补码让 (+75)+(-75) 自然归零，ALU 只需加法器，减法可直接复用。"],
		["4. 节奏说明", "后续运算采用「文字先行、动画随后」与「首步慢讲、3步起加速」。"],
	];

	return (
		<WhiteboardShell
			chIdx={0}
			globalFrame={globalFrame}
			stepBadge={badges[phase]}
			badgeCol={[C.violet, C.sky, C.emerald][phase]}
			headline={heads[phase]}
			subTrail="8-bit 寄存器模型（与 32-bit unsigned int / int 硬件原理 100% 一致）"
			left={
				<>
					<StaggerLayer name="RegBits" delay={0}>
						<SectionTitle title="8-bit 寄存器电平信号  Reg[7..0] = 1011 0101(2)" />
						<BitStrip
							bits={bits}
							size={64}
							labels={["b7", "b6", "b5", "b4", "b3", "b2", "b1", "b0"]}
							hlMap={{ 0: "rose", 2: "violet", 3: "violet", 5: "violet", 7: "violet" }}
						/>
					</StaggerLayer>
					<StaggerLayer
						name="UnsignedWeights"
						delay={8}
						style={{ borderBottom: `1px solid ${C.hairline}`, paddingBottom: 10 }}
					>
						<div style={{ fontSize: 14, fontWeight: 700, color: C.skyDark }}>
							unsigned int 位权：+128, +64, +32, +16, +8, +4, +2, +1
						</div>
						<div style={{ fontSize: 15, fontWeight: 800, color: C.skyDark, marginTop: 4 }}>
							累加真值：128 + 32 + 16 + 4 + 1 = 181 （范围 0 ~ 255）
						</div>
					</StaggerLayer>
					<StaggerLayer
						name="SignedWeights"
						delay={45}
						style={{ borderBottom: `1px solid ${C.hairline}`, paddingBottom: 10 }}
					>
						<div style={{ fontSize: 14, fontWeight: 700, color: C.violetDark }}>
							int 补码位权：<span style={{ color: C.roseDark }}>-128</span>, +64, +32, +16, +8, +4, +2, +1
						</div>
						<div style={{ fontSize: 15, fontWeight: 800, color: C.violetDark, marginTop: 4 }}>
							累加真值：-128 + 32 + 16 + 4 + 1 = -75 （范围 -128 ~ +127）
						</div>
					</StaggerLayer>
					<StaggerLayer name="ConversionChain" delay={75}>
						<SectionTitle title="数据流向：+75 如何一步步变成 -75 的补码？" color={C.sky} />
						<div style={{ display: "flex", alignItems: "center", gap: 14 }}>
							<div
								style={{
									padding: "12px 18px",
									borderRadius: 12,
									backgroundColor: C.surface,
									border: `2px solid ${C.hairline}`,
									fontFamily: FONT_MONO,
									fontSize: 20,
									fontWeight: 800,
								}}
							>
								0100 1011 (+75)
							</div>
							<span style={{ fontWeight: 800, color: C.sky }}>── 逐位取反 →</span>
							<div
								style={{
									padding: "12px 18px",
									borderRadius: 12,
									backgroundColor: C.skyBg,
									border: `2px solid ${C.sky}`,
									fontFamily: FONT_MONO,
									fontSize: 20,
									fontWeight: 800,
									color: C.skyDark,
								}}
							>
								1011 0100 (~75)
							</div>
							<span style={{ fontWeight: 800, color: C.emerald }}>── 末位+1 →</span>
							<div
								style={{
									padding: "12px 18px",
									borderRadius: 12,
									backgroundColor: C.emeraldBg,
									border: `2px solid ${C.emerald}`,
									fontFamily: FONT_MONO,
									fontSize: 20,
									fontWeight: 800,
									color: C.emeraldDark,
								}}
							>
								1011 0101 (-75)
							</div>
						</div>
					</StaggerLayer>
				</>
			}
			right={
				<>
					<StaggerLayer name="RightPrincipleTitle" delay={10}>
						<SectionTitle title="底层原理：为什么用补码？" color={C.emerald} />
					</StaggerLayer>
					{notes.map(([t, body], i) => (
						<StaggerLayer
							key={i}
							name={`EncNote${i}`}
							delay={[14, 75, 155, 225][i]}
							style={{ borderBottom: `1px solid ${C.hairline}`, paddingBottom: 10 }}
						>
							<div style={{ fontSize: 15, fontWeight: 700, color: C.violetDark }}>{t}</div>
							<div style={{ fontSize: 13, color: C.ink, marginTop: 4, lineHeight: 1.5 }}>{body}</div>
						</StaggerLayer>
					))}
				</>
			}
		/>
	);
};

const Scene02Addition: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const active = ADD_STEPS.find((st) => f >= st.start && f < st.start + st.dur) || null;
	const isFlags = f >= ADD_DONE_AT;
	const curCol = active ? 7 - active.bit : -1;
	const sChars = Array.from({ length: 8 }, (_, i) => {
		const st = ADD_STEPS[7 - i];
		return f >= st.start + st.dur * 0.65 ? String(st.s) : "?";
	}).join("");
	const cChars = Array.from({ length: 8 }, (_, i) => {
		const st = ADD_STEPS[7 - i];
		return f >= st.start + st.dur * 0.65 ? String(st.cout) : "?";
	}).join("");
	const stShow = active || ADD_STEPS[7];

	return (
		<WhiteboardShell
			chIdx={1}
			globalFrame={globalFrame}
			stepBadge={
				f < 50 ? "原理 · 全加器" : active ? `Bit ${active.bit}/7 · FA${active.bit}` : "完成 · CF 与 OF"
			}
			badgeCol={isFlags ? C.emerald : active?.fast ? C.amber : C.sky}
			headline={
				active
					? `FA${active.bit}：A${active.bit}=${active.a}, B${active.bit}=${active.b} 与进位 C${active.bit}=${active.cin} 汇入 → S${active.bit}=${active.s}, C${active.bit + 1}=${active.cout}`
					: isFlags
						? "8位和 = 1000 1111：unsigned int 得 143 正确，int 补码得 -113 正溢出！"
						: "8位加法 85 + 58：数据从最低位 Bit 0 开始，进位自右向左逐位传递"
			}
			subTrail="数据总流向：① A、B 向下送入全加器 → ② 算出本位和 S 向下写入 → ③ 进位 C 向左送入下一位"
			isFast={Boolean(active?.fast)}
			isSlowFirst={Boolean(active && active.bit === 0)}
			left={
				<>
					<StaggerLayer name="AddCarryRow" delay={0}>
						<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
							<SectionTitle title="8位行波进位加法器数据流 (A = 85, B = 58)" />
							<Pill text="← 进位流向：Bit 0 逐位传向 Bit 7" bg={C.amberBg} fg={C.amberDark} border={C.amber} />
						</div>
						<div style={{ display: "flex", alignItems: "center", gap: 14 }}>
							<span style={{ width: 64, fontSize: 13, fontWeight: 700, color: C.amberDark }}>进位 C</span>
							<BitStrip
								bits={cChars}
								size={46}
								labels={["C8", "C7", "C6", "C5", "C4", "C3", "C2", "C1"]}
								hlMap={Object.fromEntries(
									[...cChars].map((ch, i) => [i, (ch === "1" ? "amber" : "none") as ToneKey]),
								)}
							/>
						</div>
					</StaggerLayer>
					<StaggerLayer
						name="AddRowA"
						delay={6}
						style={{ display: "flex", alignItems: "center", gap: 14 }}
					>
						<span style={{ width: 64, fontSize: 14, fontWeight: 700, color: C.skyDark }}>A (85)</span>
						<BitStrip
							bits={toBin(ADD_A, 8)}
							size={46}
							labels={["A7", "A6", "A5", "A4", "A3", "A2", "A1", "A0"]}
							hlMap={curCol >= 0 ? { [curCol]: "sky" } : {}}
						/>
					</StaggerLayer>
					<StaggerLayer
						name="AddRowB"
						delay={12}
						style={{ display: "flex", alignItems: "center", gap: 14 }}
					>
						<span style={{ width: 64, fontSize: 14, fontWeight: 700, color: C.violetDark }}>B (58)</span>
						<BitStrip
							bits={toBin(ADD_B, 8)}
							size={46}
							labelPos="none"
							hlMap={curCol >= 0 ? { [curCol]: "violet" } : {}}
						/>
					</StaggerLayer>
					<StaggerLayer
						name="AddRowSum"
						delay={18}
						style={{ display: "flex", alignItems: "center", gap: 14 }}
					>
						<span style={{ width: 64, fontSize: 14, fontWeight: 700, color: C.emeraldDark }}>和 Sum</span>
						<BitStrip
							bits={sChars}
							size={46}
							labels={["S7", "S6", "S5", "S4", "S3", "S2", "S1", "S0"]}
							labelPos="bottom"
							hlMap={Object.fromEntries(
								[...sChars].map((ch, i) => [
									i,
									(ch === "?" ? "none" : i === 0 && isFlags ? "rose" : "emerald") as ToneKey,
								]),
							)}
						/>
					</StaggerLayer>
					<StaggerLayer
						name="AddFullAdderGates"
						delay={24}
						style={{ borderTop: `2px solid ${C.hairline}`, paddingTop: 12 }}
					>
						<SectionTitle title={`当前全加器 FA${stShow.bit} 内部门级数据流`} color={C.sky} />
						<div style={{ display: "flex", alignItems: "center", gap: 16 }}>
							<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
								<Pill text={`A${stShow.bit} = ${stShow.a}`} bg={C.skyBg} fg={C.skyDark} border={C.sky} />
								<Pill
									text={`B${stShow.bit} = ${stShow.b}`}
									bg={C.violetBg}
									fg={C.violetDark}
									border={C.violet}
								/>
								<Pill
									text={`上步进位 C${stShow.bit} = ${stShow.cin}`}
									bg={C.amberBg}
									fg={C.amberDark}
									border={C.amber}
								/>
							</div>
							<span style={{ fontWeight: 800, color: C.violet }}>→</span>
							<div
								style={{
									padding: "12px 18px",
									borderRadius: 12,
									backgroundColor: C.surface,
									border: `2px solid ${C.violet}`,
									textAlign: "center",
								}}
							>
								<div style={{ fontSize: 12, fontWeight: 700, color: C.violetDark }}>XOR 门</div>
								<div style={{ fontSize: 16, fontWeight: 800, fontFamily: FONT_MONO }}>
									A⊕B = {stShow.a ^ stShow.b}
								</div>
							</div>
							<span style={{ fontWeight: 800, color: C.emerald }}>→</span>
							<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
								<Pill text={`本位和 S${stShow.bit} = ${stShow.s}`} bg={C.emerald} fg={C.white} />
								<Pill text={`新进位 C${stShow.bit + 1} = ${stShow.cout}`} bg={C.amber} fg={C.white} />
							</div>
						</div>
					</StaggerLayer>
				</>
			}
			right={
				<>
					{active && active.bit === 0 ? (
						<ProgressiveCallout
							name="AddSlowCallout"
							title="首步慢速精讲 · 第 0 位如何算起？"
							visibleCount={1 + Math.floor(Math.min(1, (f - active.start) / (active.dur * 0.72)) * 4)}
							lines={[
								"1. 加法从最右最低位 Bit 0 开始，初始进位 C0 = 0。",
								"2. A0=1 与 B0=0 向下流入 FA0，先经 XOR 得 1。",
								"3. 再与 C0=0 异或，向下写入本位和 S0 = 1。",
								"4. 进位门算出 C1 = 0，向左沿进位总线送给 FA1！",
							]}
						/>
					) : (
						<StaggerLayer name="AddStepInfo" delay={0}>
							<SectionTitle title="本步推导与溢出判别" color={C.emerald} />
							<div style={{ fontSize: 13.5, color: C.ink, lineHeight: 1.7 }}>
								{active ? (
									<>
										<div>• 接收上步进位 C{active.bit} = {active.cin}</div>
										<div>
											• 本位和 S{active.bit} = {active.a}⊕{active.b}⊕{active.cin} = <b>{active.s}</b>
										</div>
										<div>
											• 产生新进位 C{active.bit + 1} = <b>{active.cout}</b>
										</div>
									</>
								) : (
									<>
										<div style={{ color: C.emeraldDark, fontWeight: 700 }}>
											unsigned int：CF = C8 = 0 → 143 [√]
										</div>
										<div style={{ color: C.roseDark, fontWeight: 700, marginTop: 6 }}>
											int 补码：OF = C8⊕C7 = 0⊕1 = 1 → 正溢出 (-113)!
										</div>
									</>
								)}
							</div>
						</StaggerLayer>
					)}
				</>
			}
		/>
	);
};

const Scene03Subtraction: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const isPrep = f < 130;
	const xorDone = f >= 78;
	const isFlags = f >= SUB_DONE_AT;
	const active = SUB_STEPS.find((st) => f >= st.start && f < st.start + st.dur) || null;
	const curCol = active ? 7 - active.bit : -1;
	const sChars = Array.from({ length: 8 }, (_, i) => {
		const st = SUB_STEPS[7 - i];
		return f >= st.start + st.dur * 0.65 ? String(st.s) : "?";
	}).join("");

	return (
		<WhiteboardShell
			chIdx={2}
			globalFrame={globalFrame}
			stepBadge={
				isPrep
					? "预处理 · Sub=1 反相"
					: active
						? `Bit ${active.bit}/7 · 复用 FA${active.bit}`
						: "完成 · 借位 CF 与 OF"
			}
			badgeCol={isFlags ? C.emerald : isPrep ? C.rose : active?.fast ? C.amber : C.sky}
			headline={
				isPrep
					? "8位减法 53 - 78：Sub=1 沿红线把 B 逐位取反得 ~B，同时注入 C0=1"
					: active
						? `FA${active.bit}：A${active.bit}=${active.a} + ~B${active.bit}=${active.nb} + C${active.bit}=${active.cin} → S${active.bit}=${active.s}`
						: "结果 = 1110 0111：int 补码 -25 正确，unsigned int 发生借位 CF=1！"
			}
			subTrail="数据总流向：① Sub=1 反相 B 并注入 C0=1 → ② A 与 ~B 向下入全加器 → ③ 输出差 S"
			isFast={Boolean(active?.fast)}
			isSlowFirst={isPrep || Boolean(active && active.bit === 0)}
			left={
				<>
					<StaggerLayer name="SubRowB" delay={0}>
						<SectionTitle title="可控加减法器数据流：Sub = 1 驱动 8 个 XOR 反相门" color={C.rose} />
						<div style={{ display: "flex", alignItems: "center", gap: 14 }}>
							<span style={{ width: 64, fontSize: 13, fontWeight: 700, color: C.muted }}>原 B(78)</span>
							<BitStrip
								bits={toBin(SUB_B, 8)}
								size={44}
								labels={["B7", "B6", "B5", "B4", "B3", "B2", "B1", "B0"]}
							/>
						</div>
					</StaggerLayer>
					<StaggerLayer
						name="SubRowNB"
						delay={7}
						style={{ display: "flex", alignItems: "center", gap: 14 }}
					>
						<span style={{ width: 64, fontSize: 13, fontWeight: 700, color: C.roseDark }}>
							~B(177)
						</span>
						<BitStrip
							bits={xorDone ? toBin(SUB_NB, 8) : toBin(SUB_B, 8)}
							size={44}
							labelPos="none"
							hlMap={
								xorDone
									? Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, "rose" as ToneKey]))
									: {}
							}
						/>
					</StaggerLayer>
					<StaggerLayer
						name="SubRowA"
						delay={14}
						style={{ display: "flex", alignItems: "center", gap: 14 }}
					>
						<span style={{ width: 64, fontSize: 14, fontWeight: 700, color: C.skyDark }}>A (53)</span>
						<BitStrip
							bits={toBin(SUB_A, 8)}
							size={44}
							labels={["A7", "A6", "A5", "A4", "A3", "A2", "A1", "A0"]}
							hlMap={curCol >= 0 ? { [curCol]: "sky" } : {}}
						/>
					</StaggerLayer>
					<StaggerLayer name="SubAdderSum" delay={20}>
						<div
							style={{
								padding: "12px 16px",
								borderRadius: 12,
								backgroundColor: C.violetBg,
								border: `2px solid ${C.violet}`,
								textAlign: "center",
								fontWeight: 700,
								color: C.violetDark,
								marginBottom: 12,
							}}
						>
							8位全加器阵列 FA7 ← FA6 ← FA5 ← FA4 ← FA3 ← FA2 ← FA1 ← FA0 [注入 C0 = 1]
						</div>
						<div style={{ display: "flex", alignItems: "center", gap: 14 }}>
							<span style={{ width: 64, fontSize: 14, fontWeight: 700, color: C.emeraldDark }}>差 Sum</span>
							<BitStrip
								bits={sChars}
								size={46}
								labels={["S7", "S6", "S5", "S4", "S3", "S2", "S1", "S0"]}
								labelPos="bottom"
								hlMap={Object.fromEntries(
									[...sChars].map((ch, i) => [i, (ch === "?" ? "none" : "emerald") as ToneKey]),
								)}
							/>
						</div>
					</StaggerLayer>
				</>
			}
			right={
				isPrep ? (
					<ProgressiveCallout
						name="SubPrepCallout"
						title="首步慢速精讲 · 减法怎么变加法？"
						accent={C.roseDark}
						bg={C.roseBg}
						visibleCount={1 + Math.floor(Math.min(1, f / 90) * 4)}
						lines={[
							"1. 控制器把减法信号 Sub 拉高为 1。",
							"2. B 每位与 1 异或即逐位取反得 ~B。",
							"3. 同时把 C0=1 注入最右侧 FA0！",
							"4. (~B) + 1 刚好等于 [-B]补，完美复用加法器。",
						]}
					/>
				) : (
					<StaggerLayer name="SubRightDone" delay={0}>
						<SectionTitle title="int 与 unsigned int 双解读" color={C.emerald} />
						<div style={{ fontSize: 14, lineHeight: 1.7 }}>
							<div style={{ color: C.emeraldDark, fontWeight: 700 }}>
								int 补码：1110 0111 = -25 (OF=0) [√]
							</div>
							<div style={{ color: C.roseDark, fontWeight: 700, marginTop: 8 }}>
								unsigned int：CF = Sub⊕C8 = 1 → 借位下溢 (231)!
							</div>
						</div>
					</StaggerLayer>
				)
			}
		/>
	);
};

const Scene04UnsignedMul: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const isDone = f >= UMUL_DONE_AT;
	const cyc = UMUL_CYCLES.find((c) => f >= c.start && f < c.start + c.dur) || null;
	const loc = cyc ? (f - cyc.start) / cyc.dur : 0;
	const reg = isDone
		? UMUL_CYCLES[7].afterShift
		: cyc
			? loc < 0.28
				? cyc.before
				: loc < 0.64
					? cyc.afterAdd
					: cyc.afterShift
			: { c: 0, p: 0, q: UMUL_Q0 };

	return (
		<WhiteboardShell
			chIdx={3}
			globalFrame={globalFrame}
			stepBadge={
				isDone ? "完成 · 16位积 19153" : cyc ? `第 ${cyc.cycle}/8 轮 · Q0=${cyc.q0}` : "初始化 · 8位乘法器"
			}
			badgeCol={isDone ? C.emerald : cyc?.fast ? C.amber : C.sky}
			headline={
				isDone
					? "8 轮完成！16位乘积 [P|Q] = 0100 1010 1101 0001 = 19153 (179×107)"
					: "8位无符号乘法 179 × 107：用 1 个 8位加法器 + 16位右移寄存器完成"
			}
			subTrail="数据总流向：① Q0 沿外侧反馈控制 ALU → ② M 向下入 ALU 写入 P → ③ C→P→Q 逻辑右移"
			isFast={Boolean(cyc?.fast)}
			isSlowFirst={Boolean(cyc && cyc.cycle === 1)}
			left={
				<>
					<StaggerLayer name="UMulM" delay={0}>
						<SectionTitle title="移位加法乘法器硬件数据通路 (M = 179, Q = 107)" />
						<BitStrip
							bits={toBin(UMUL_M, 8)}
							size={42}
							labels={["M7", "M6", "M5", "M4", "M3", "M2", "M1", "M0"]}
							hlMap={{ 0: "violet", 2: "violet", 3: "violet", 6: "violet", 7: "violet" }}
						/>
					</StaggerLayer>
					<StaggerLayer name="UMulALU" delay={7}>
						<div
							style={{
								padding: "14px 20px",
								borderRadius: 14,
								backgroundColor: C.emeraldBg,
								border: `2px solid ${C.emerald}`,
								fontWeight: 700,
								color: C.emeraldDark,
							}}
						>
							8-bit ALU 加法器：
							{cyc
								? cyc.q0 === 1
									? `P_new = ${cyc.before.p} + 179 = ${cyc.afterAdd.c * 256 + cyc.afterAdd.p}`
									: "Q0=0，跳过加法"
								: "等待第 1 轮触发"}
						</div>
					</StaggerLayer>
					<StaggerLayer
						name="UMulShiftReg"
						delay={14}
						style={{ display: "flex", gap: 14, alignItems: "flex-end" }}
					>
						<BitStrip
							bits={String(reg.c)}
							size={38}
							labels={["C"]}
							hlMap={{ 0: reg.c ? "amber" : "none" }}
						/>
						<BitStrip
							bits={toBin(reg.p, 8)}
							size={36}
							labels={["P7", "P6", "P5", "P4", "P3", "P2", "P1", "P0"]}
							hlMap={
								isDone
									? Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, "emerald" as ToneKey]))
									: {}
							}
						/>
						<BitStrip
							bits={toBin(reg.q, 8)}
							size={36}
							labels={["Q7", "Q6", "Q5", "Q4", "Q3", "Q2", "Q1", "Q0"]}
							hlMap={
								isDone
									? Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, "emerald" as ToneKey]))
									: { 7: "sky" }
							}
						/>
					</StaggerLayer>
					<StaggerLayer
						name="UMulPrinciple"
						delay={21}
						style={{
							borderTop: `1px solid ${C.hairline}`,
							paddingTop: 10,
							fontSize: 13,
							color: C.muted,
							lineHeight: 1.6,
						}}
					>
						• 反向把部分积 P 每步右移 1 位，仅需 1 个 8 位加法器即可求出 16 位乘积；原码一位乘末步异或符号位 S = Xs ⊕ Ys。
					</StaggerLayer>
				</>
			}
			right={
				<>
					{cyc && cyc.cycle === 1 && (
						<ProgressiveCallout
							name="UMulC1Callout"
							title="首步慢速精讲 · 第 1 轮乘法怎么走？"
							visibleCount={loc < 0.16 ? 1 : loc < 0.34 ? 2 : loc < 0.54 ? 3 : 4}
							lines={[
								"1. 检测最右侧乘数最低位 Q0 = 1。",
								"2. Q0=1 打开 ALU：M(179) 向下流入加法器。",
								"3. 算出新部分积 P = 0 + 179 = 1011 0011。",
								"4. [C|P|Q] 整体向右移 1 位，P0 移入 Q7！",
							]}
						/>
					)}
					<SectionTitle title="全部 8 轮演化轨迹" color={C.sky} />
					{UMUL_CYCLES.filter((item) => f >= item.start).map((item) => (
						<StaggerLayer
							key={item.cycle}
							name={`UMulRow${item.cycle}`}
							delay={0}
							style={{
								display: "flex",
								justifyContent: "space-between",
								fontSize: 13,
								fontFamily: FONT_MONO,
								padding: "4px 8px",
								borderRadius: 6,
								backgroundColor: cyc?.cycle === item.cycle ? C.skyBg : "transparent",
							}}
						>
							<span>
								C{item.cycle} (Q0={item.q0})
							</span>
							<span style={{ color: C.violetDark, fontWeight: 700 }}>
								{toBin(item.afterShift.p, 8)} {toBin(item.afterShift.q, 8)}
							</span>
						</StaggerLayer>
					))}
				</>
			}
		/>
	);
};

const Scene05BoothMul: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const isDone = f >= BMUL_DONE_AT;
	const cyc = BMUL_CYCLES.find((c) => f >= c.start && f < c.start + c.dur) || null;
	const loc = cyc ? (f - cyc.start) / cyc.dur : 0;
	const reg = isDone
		? BMUL_CYCLES[7].afterShift
		: cyc
			? loc < 0.28
				? cyc.before
				: loc < 0.64
					? cyc.afterOp
					: cyc.afterShift
			: { p: 0, q: BMUL_Y & 0xff, qm1: 0 };

	return (
		<WhiteboardShell
			chIdx={4}
			globalFrame={globalFrame}
			stepBadge={
				isDone ? "完成 · 补码积 +855" : cyc ? `第 ${cyc.cycle}/8 轮 · (${cyc.pair})` : "原理 · Booth 裂项"
			}
			badgeCol={isDone ? C.emerald : cyc?.fast ? C.amber : C.violet}
			headline={
				isDone
					? "8 轮 Booth 完成！16位补码 [P|Q] = 0000 0011 0101 0111 = +855"
					: "8位补码 Booth 乘法 (-45)×(-19)：符号位直接参算，算术右移保符号"
			}
			subTrail="数据总流向：① (Q0,Q-1) 控制加 X / 减 X / 不变 → ② 写入 P → ③ 算术右移高位复制 P7"
			isFast={Boolean(cyc?.fast)}
			isSlowFirst={Boolean(cyc && cyc.cycle === 1)}
			left={
				<>
					<StaggerLayer name="BoothRules" delay={0}>
						<SectionTitle title="Booth 补码乘法器 (X = -45 = 11010011, -X = +45 = 00101101)" />
						<div style={{ display: "flex", gap: 10 }}>
							<Pill
								text="10 → P - X (+45)"
								bg={cyc?.pair === "10" ? C.roseBg : C.surface}
								fg={C.roseDark}
								border={C.rose}
							/>
							<Pill
								text="01 → P + X (-45)"
								bg={cyc?.pair === "01" ? C.emeraldBg : C.surface}
								fg={C.emeraldDark}
								border={C.emerald}
							/>
							<Pill
								text="00/11 → +0 (不变)"
								bg={cyc?.act === "nop" ? C.skyBg : C.surface}
								fg={C.skyDark}
								border={C.sky}
							/>
						</div>
					</StaggerLayer>
					<StaggerLayer name="BoothReg" delay={12} style={{ display: "flex", gap: 12, marginTop: 12 }}>
						<BitStrip
							bits={toBin(reg.p, 8)}
							size={36}
							labels={["符", "P6", "P5", "P4", "P3", "P2", "P1", "P0"]}
							hlMap={{ 0: "rose" }}
						/>
						<BitStrip
							bits={toBin(reg.q, 8)}
							size={36}
							labels={["Q7", "Q6", "Q5", "Q4", "Q3", "Q2", "Q1", "Q0"]}
							hlMap={{ 7: "sky" }}
						/>
						<BitStrip bits={String(reg.qm1)} size={36} labels={["Q-1"]} hlMap={{ 0: "amber" }} />
					</StaggerLayer>
					<StaggerLayer
						name="BoothMath"
						delay={20}
						style={{
							borderTop: `1px solid ${C.hairline}`,
							paddingTop: 10,
							fontSize: 13,
							color: C.ink,
							lineHeight: 1.6,
						}}
					>
						<b>裂项恒等式</b>：Y = Σ(Yi-1 - Yi)·2^i（令 Y-1=0），自动吸收负权 -2^7；算术右移高位复制符号位 P7。
					</StaggerLayer>
				</>
			}
			right={
				<>
					<SectionTitle title="全部 8 轮 Booth 轨迹" color={C.violet} />
					{BMUL_CYCLES.filter((item) => f >= item.start).map((item) => (
						<StaggerLayer
							key={item.cycle}
							name={`BoothRow${item.cycle}`}
							delay={0}
							style={{
								display: "flex",
								justifyContent: "space-between",
								fontSize: 13,
								fontFamily: FONT_MONO,
								padding: "4px 8px",
								borderRadius: 6,
								backgroundColor: cyc?.cycle === item.cycle ? C.violetBg : "transparent",
							}}
						>
							<span>
								C{item.cycle}({item.pair})
							</span>
							<span style={{ color: C.violetDark, fontWeight: 700 }}>
								{toBin(item.afterShift.p, 8)} {toBin(item.afterShift.q, 8)}
							</span>
						</StaggerLayer>
					))}
				</>
			}
		/>
	);
};

const Scene06Division: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const isDone = f >= DIV_DONE_AT;
	const cyc = DIV_CYCLES.find((c) => f >= c.start && f < c.start + c.dur) || null;
	const loc = cyc ? (f - cyc.start) / cyc.dur : 0;
	const rVal = isDone
		? DIV_CYCLES[7].final.r
		: cyc
			? loc < 0.3
				? cyc.shifted.r
				: loc < 0.65
					? cyc.tried.r
					: cyc.final.r
			: 0;
	const qVal = isDone
		? DIV_CYCLES[7].final.q
		: cyc
			? loc < 0.65
				? cyc.shifted.q
				: cyc.final.q
			: DIV_A;

	return (
		<WhiteboardShell
			chIdx={5}
			globalFrame={globalFrame}
			stepBadge={
				isDone ? "完成 · 商 14 余 3" : cyc ? `第 ${cyc.cycle}/8 轮 · 试减` : "初始化 · 8位除法器"
			}
			badgeCol={isDone ? C.emerald : cyc?.fast ? C.amber : C.sky}
			headline={
				isDone
					? "8 轮完成！商 Q = 14 (0000 1110)，余数 R = 3 (0000 0011)"
					: "8位恢复余数除法 185 ÷ 13：左移拉入被除数高位，ALU 试减判符号"
			}
			subTrail="数据总流向：① Q→R 整体左移 → ② ALU 试减 M(13) → ③ 符号位 R8 反馈上商并决定是否恢复"
			isFast={Boolean(cyc?.fast)}
			isSlowFirst={Boolean(cyc && cyc.cycle === 1)}
			left={
				<>
					<StaggerLayer name="DivALU" delay={0}>
						<SectionTitle title="恢复余数除法器 (被除数 Q = 185, 除数 M = 13)" color={C.sky} />
						<div
							style={{
								padding: "12px 18px",
								borderRadius: 12,
								backgroundColor: C.surface,
								border: `2px solid ${C.sky}`,
								fontWeight: 700,
							}}
						>
							9-bit ALU 试减 / 恢复单元：
							{cyc
								? `${cyc.shifted.r} - 13 = ${cyc.tried.s} (${cyc.tried.neg ? "负→恢复, Q0=0" : "非负→保留, Q0=1"})`
								: "验算 13 × 14 + 3 = 185"}
						</div>
					</StaggerLayer>
					<StaggerLayer name="DivReg" delay={10} style={{ display: "flex", gap: 16, marginTop: 12 }}>
						<BitStrip
							bits={toBin(rVal, 9)}
							size={34}
							labels={["符", "R7", "R6", "R5", "R4", "R3", "R2", "R1", "R0"]}
							hlMap={{ 0: cyc?.tried.neg ? "rose" : "emerald" }}
						/>
						<BitStrip
							bits={toBin(qVal, 8)}
							size={34}
							labels={["Q7", "Q6", "Q5", "Q4", "Q3", "Q2", "Q1", "Q0"]}
							hlMap={
								isDone
									? Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, "emerald" as ToneKey]))
									: { 7: "emerald" }
							}
						/>
					</StaggerLayer>
					<StaggerLayer
						name="DivSignedRule"
						delay={18}
						style={{ borderTop: `1px solid ${C.hairline}`, paddingTop: 10, fontSize: 13, lineHeight: 1.6 }}
					>
						<b>int 有符号补码除法</b>：先取绝对值循环试减，再修正符号——<b>商符号 = Xs ⊕ Ys</b>，<b>余数符号 = Xs（随被除数）</b>；唯一溢出边界{" "}
						<code>(-128) ÷ (-1)</code>。
					</StaggerLayer>
				</>
			}
			right={
				<>
					<SectionTitle title="全部 8 轮试减恢复轨迹" color={C.emerald} />
					{DIV_CYCLES.filter((item) => f >= item.start).map((item) => (
						<StaggerLayer
							key={item.cycle}
							name={`DivRow${item.cycle}`}
							delay={0}
							style={{
								display: "flex",
								justifyContent: "space-between",
								fontSize: 13,
								fontFamily: FONT_MONO,
								padding: "4px 8px",
								borderRadius: 6,
								backgroundColor: cyc?.cycle === item.cycle ? C.skyBg : "transparent",
							}}
						>
							<span>
								C{item.cycle}: {item.shifted.r}-13={item.tried.s}
							</span>
							<span style={{ color: item.tried.neg ? C.roseDark : C.emeraldDark, fontWeight: 700 }}>
								Q0={item.final.q0} R={item.final.r}
							</span>
						</StaggerLayer>
					))}
				</>
			}
		/>
	);
};

const Scene07HexHandCalc: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const fRaw = useCurrentFrame();
	const f = Math.floor((fRaw * 1240) / HEX_DUR);
	const sub = f < 240 ? 0 : f < 450 ? 1 : f < 700 ? 2 : f < 980 ? 3 : 4;
	const titles = [
		["7.1 · 不跳步竖式 F减+1", "前置方法不跳步竖式：0x4E (+78) → 0xFF-0x4E=0xB1 → +0x01=0xB2 (-78)"],
		["7.2 · 十六进制加法", "十六进制笔算加法：0x55 + 0x3A = 0x8F（无符号 143 正确，补码 OF=1 正溢出）"],
		["7.3 · 十六进制减法", "十六进制笔算减法 0x35 - 0x4E = 0xE7：无符号借 1 当 16，补码 F减+1 变加法"],
		["7.4 · 十六进制乘法", "十六进制笔算乘法：无符号 0xB3×0x6B=0x4AD1；带符号 0xD3×0xED → |0x2D|×|0x13|=0x0357"],
		["7.5 · 十六进制除法", "十六进制笔算除法：无符号 0xB9÷0x0D = 0x0E 余 0x03；带符号 0xB5÷0x0D = 商 0xFB(-5) 余 0xF6(-10)"],
	];

	return (
		<WhiteboardShell
			chIdx={6}
			globalFrame={globalFrame}
			stepBadge={titles[sub][0]}
			badgeCol={[C.violet, C.sky, C.violet, C.sky, C.emerald][sub]}
			headline={titles[sub][1]}
			subTrail="十六进制笔算口诀：首位 0~7 正 / 8~F 负；求负补码列竖式 F减+1；逢 16 进 1、借 1 当 16"
			isSlowFirst
			left={
				<StaggerLayer
					key={sub}
					name={`HexSub${sub}`}
					delay={0}
					style={{ display: "flex", flexDirection: "column", gap: 14, fontFamily: FONT_MONO, fontSize: 15 }}
				>
					{sub === 0 && (
						<>
							<SectionTitle title="竖式① 0xFF - 0x4E = 0xB1  →  竖式② 0xB1 + 0x01 = 0xB2" color={C.sky} />
							<div>低位：F(15) - E(14) = 1；高位：F(15) - 4 = B(11) → 反码 0xB1</div>
							<div>末位加一：0xB1 + 0x01 → 低位 1+1=2，高位 B+0=B → 补码 0xB2 (-78)</div>
							<div style={{ color: C.violetDark, fontWeight: 700 }}>
								验证：0x4E + 0xB2 = 0x100 → 低 8 位归零 0x00！
							</div>
						</>
					)}
					{sub === 1 && (
						<>
							<SectionTitle title="竖式：0x55 (85) + 0x3A (58) = 0x8F" />
							<div>① 低位：5 + A(10) = 15 = F（进位 0）</div>
							<div>② 高位：5 + 3 + 0 = 8 → 结果 0x8F</div>
							<div style={{ color: C.emeraldDark }}>
								无符号：CF=0 → 143 [√]；带符号：双正得负 (首位 8≥8) → OF=1 溢出！
							</div>
						</>
					)}
					{sub === 2 && (
						<>
							<SectionTitle title="无符号借 1 当 16 vs 带符号 F减+1 变加法 (0x35 - 0x4E)" color={C.sky} />
							<div>方法 A（无符号）：低位 5+16-14=7，高位 2+16-4=E → 0xE7 (CF=1 下溢回绕 231)</div>
							<div>方法 B（带符号）：-0x4E = 0xB2 → 0x35 + 0xB2 = 0xE7 (OF=0) → 真值 -0x19 = -25</div>
						</>
					)}
					{sub === 3 && (
						<>
							<SectionTitle title="无符号竖式 0xB3×0x6B & 带符号绝对值法 0xD3×0xED" color={C.violet} />
							<div>无符号：0xB3×B = 0x07B1，0xB3×60 = 0x4320 → 相加 0x4AD1 (19153)</div>
							<div>带符号：负负得正；|0xD3|=0x2D (45)，|0xED|=0x13 (19) → 0x2D×0x13 = 0x0357 (+855)</div>
						</>
					)}
					{sub === 4 && (
						<>
							<SectionTitle title="无符号长除 0xB9÷0x0D & 带符号双修正 0xB5÷0x0D" color={C.emerald} />
							<div>无符号：0xB9(185) ÷ 0x0D(13) → 试商 E(14)：13×14=0xB6 → 商 0x0E 余 0x03</div>
							<div>带符号：|0xB5|=0x4B(75) ÷ 0x0D → 商 5 余 A(10) → 异号商 -5 (0xFB)，余随被除数 -10 (0xF6)</div>
						</>
					)}
				</StaggerLayer>
			}
			right={
				<ProgressiveCallout
					name="HexRightNote"
					title="十六进制笔算速记"
					visibleCount={4}
					accent={C.violetDark}
					bg={C.violetBg}
					lines={[
						"• A=10, B=11, C=12, D=13, E=14, F=15",
						"• 补码判正负：首位 0~7 为正，8~F 为负",
						"• 补码取反加一：竖式 0xFF - X + 1（永不借位）",
						"• 有符号乘除：先转正数按无符号算，最后修正符号",
					]}
				/>
			}
		/>
	);
};

const Scene08RingAndFastDecode: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const fRaw = useCurrentFrame();
	const f = Math.floor((fRaw * 780) / RING_DUR);
	const sub = f < 260 ? 0 : f < 490 ? 1 : 2;
	const handDeg =
		f < 95
			? interpolate(Math.max(0, f - 24), [0, 71], [-90, 80], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: f < 175
				? interpolate(Math.max(95, f - 24), [95, 151], [80, 106], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					})
				: interpolate(Math.max(175, f - 24), [175, 235], [106, 266], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					});

	return (
		<WhiteboardShell
			chIdx={7}
			globalFrame={globalFrame}
			stepBadge={
				sub === 0 ? "8.1 · 模 256 补码环" : sub === 1 ? "8.2 · 负数大小规律" : "8.3 · 补码速转真值"
			}
			badgeCol={sub === 0 ? C.rose : sub === 1 ? C.violet : C.emerald}
			headline={
				sub === 0
					? "8位补码环（模 256 时钟）：底部 +127 (0x7F) 与 -128 (0x80) 相邻即溢出断崖！"
					: sub === 1
						? "负数二进制何时真值越小？补码低 7 位越小越负 (10000000 最小)，原码相反！"
						: "快速把补码换成真值 (1011 0100 = 0xB4)：右起找首个 1 法 & 十六进制竖式法！"
			}
			subTrail="终极口诀：补码环顺时针 +1；补码负数越接近全 0 越负；右起首个 1 左边取反秒求真值"
			isSlowFirst
			left={
				sub === 0 ? (
					<StaggerLayer
						name="RingCanvas"
						delay={6}
						style={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1 }}
					>
						<svg width="520" height="460" viewBox="0 0 520 460">
							<circle
								cx="260"
								cy="230"
								r="175"
								fill="none"
								stroke={C.sky}
								strokeWidth="10"
								strokeDasharray="540 560"
								transform="rotate(-90 260 230)"
							/>
							<circle
								cx="260"
								cy="230"
								r="175"
								fill="none"
								stroke={C.violet}
								strokeWidth="10"
								strokeDasharray="540 560"
								transform="rotate(94 260 230)"
							/>
							<line x1="260" y1="382" x2="260" y2="430" stroke={C.rose} strokeWidth="4" />
							<line
								x1="260"
								y1="230"
								x2={260 + 145 * Math.cos((handDeg * Math.PI) / 180)}
								y2={230 + 145 * Math.sin((handDeg * Math.PI) / 180)}
								stroke={f >= 95 && f < 175 ? C.rose : C.sky}
								strokeWidth="4"
								strokeLinecap="round"
							/>
							<circle cx="260" cy="230" r="7" fill={C.rose} />
							<text x="260" y="34" textAnchor="middle" fontSize="14" fontWeight="700" fill={C.ink}>
								0x00 (0)
							</text>
							<text x="470" y="234" textAnchor="middle" fontSize="14" fontWeight="700" fill={C.skyDark}>
								0x40 (+64)
							</text>
							<text x="52" y="234" textAnchor="middle" fontSize="14" fontWeight="700" fill={C.violetDark}>
								0xC0 (-64)
							</text>
							<text
								x="345"
								y="424"
								textAnchor="middle"
								fontSize="13"
								fontWeight="700"
								fill={C.emeraldDark}
							>
								0x7F (+127 最大)
							</text>
							<text x="175" y="424" textAnchor="middle" fontSize="13" fontWeight="700" fill={C.roseDark}>
								0x80 (-128 最小)
							</text>
							<text x="172" y="56" textAnchor="middle" fontSize="13" fontWeight="700" fill={C.violetDark}>
								0xFF (-1)
							</text>
						</svg>
					</StaggerLayer>
				) : sub === 1 ? (
					<StaggerLayer
						name="NegCompare"
						delay={0}
						style={{ display: "flex", flexDirection: "column", gap: 12 }}
					>
						<SectionTitle title="补码负数：低 7 位越小（1 越少），真值越小！" color={C.violet} />
						<div
							style={{
								padding: 12,
								borderRadius: 12,
								backgroundColor: C.roseBg,
								border: `2px solid ${C.rose}`,
								fontFamily: FONT_MONO,
								fontWeight: 700,
							}}
						>
							最小负数：1000 0000 (0x80) = -128 + 0 = -128（后 7 位全 0）
						</div>
						<div
							style={{
								padding: 12,
								borderRadius: 12,
								backgroundColor: C.emeraldBg,
								border: `2px solid ${C.emerald}`,
								fontFamily: FONT_MONO,
								fontWeight: 700,
							}}
						>
							最大负数：1111 1111 (0xFF) = -128 + 127 = -1（后 7 位全 1）
						</div>
						<SectionTitle title="原码负数（对比）：低 7 位越大，真值越小！" color={C.sky} />
						<div
							style={{
								padding: 12,
								borderRadius: 12,
								backgroundColor: C.surface,
								border: `2px solid ${C.sky}`,
								fontFamily: FONT_MONO,
							}}
						>
							原码最小：1111 1111 (-127) ；原码最大：1000 0001 (-1)
						</div>
					</StaggerLayer>
				) : (
					<StaggerLayer
						name="FastDecode"
						delay={0}
						style={{ display: "flex", flexDirection: "column", gap: 14 }}
					>
						<SectionTitle title="方法一（1 秒秒杀）：从右往左找首个 1，左边取反、右边不变！" color={C.sky} />
						<BitStrip
							bits="10110100"
							size={48}
							labels={["符", "反", "反", "反", "反", "首1", "不变", "不变"]}
							hlMap={{
								0: "rose",
								1: "violet",
								2: "violet",
								3: "violet",
								4: "violet",
								5: "emerald",
								6: "sky",
								7: "sky",
							}}
						/>
						<BitStrip
							bits="01001100"
							size={48}
							labels={["0", "64", "32", "16", "8", "4", "2", "1"]}
							labelPos="bottom"
							hlMap={{ 1: "violet", 4: "violet", 5: "emerald" }}
						/>
						<SectionTitle
							title="方法二（十六进制不跳步竖式）：0xFF - 0xB4 = 0x4B → +1 = 0x4C (76) → -76"
							color={C.emerald}
						/>
					</StaggerLayer>
				)
			}
			right={
				<ProgressiveCallout
					name="RingRightCallout"
					title={
						sub === 0 ? "看懂补码环，秒懂所有溢出！" : sub === 1 ? "一眼比大小口诀" : "为什么「右起找首个1」成立？"
					}
					accent={sub === 0 ? C.roseDark : C.skyDark}
					bg={sub === 0 ? C.roseBg : C.skyBg}
					visibleCount={4}
					lines={
						sub === 0
							? [
									"1. 右半环 (0x00~0x7F)：0 走到 +127。",
									"2. 跨过底部红线：+127+1 瞬间跌到 -128（溢出!）",
									"3. 左半环 (0x80~0xFF)：-128 走到 -1。",
									"4. 0xFF(-1) + 1 平滑回到 0，并非溢出！",
								]
							: sub === 1
								? [
										"1. 两个补码负数比大小：直接当无符号数比！",
										"   0x80 < 0xB5 < 0xFF 对应 -128 < -75 < -1。",
										"2. 两个原码负数比大小：低 7 位越大反而越小！",
									]
								: [
										"• 逐位取反再 +1 时，最右连续 0 变 1 再 +1 进位归 0；",
										"• 直到最右首个 1（取反变 0）吸收进位变回 1；",
										"• 所以首个 1 及右侧不变，左侧全部取反！",
									]
					}
				/>
			}
		/>
	);
};

export default function Alu8BitOpsLesson(_props: Alu8BitOpsLessonProps) {
	const globalFrame = useCurrentFrame();
	return (
		<AbsoluteFill style={{ backgroundColor: C.white }}>
			<Sequence from={CHAPTERS[0].from} durationInFrames={CHAPTERS[0].dur}>
				<Scene01Encoding globalFrame={globalFrame} />
			</Sequence>
			<Sequence from={CHAPTERS[1].from} durationInFrames={CHAPTERS[1].dur}>
				<Scene02Addition globalFrame={globalFrame} />
			</Sequence>
			<Sequence from={CHAPTERS[2].from} durationInFrames={CHAPTERS[2].dur}>
				<Scene03Subtraction globalFrame={globalFrame} />
			</Sequence>
			<Sequence from={CHAPTERS[3].from} durationInFrames={CHAPTERS[3].dur}>
				<Scene04UnsignedMul globalFrame={globalFrame} />
			</Sequence>
			<Sequence from={CHAPTERS[4].from} durationInFrames={CHAPTERS[4].dur}>
				<Scene05BoothMul globalFrame={globalFrame} />
			</Sequence>
			<Sequence from={CHAPTERS[5].from} durationInFrames={CHAPTERS[5].dur}>
				<Scene06Division globalFrame={globalFrame} />
			</Sequence>
			<Sequence from={CHAPTERS[6].from} durationInFrames={CHAPTERS[6].dur}>
				<Scene07HexHandCalc globalFrame={globalFrame} />
			</Sequence>
			<Sequence from={CHAPTERS[7].from} durationInFrames={CHAPTERS[7].dur}>
				<Scene08RingAndFastDecode globalFrame={globalFrame} />
			</Sequence>
		</AbsoluteFill>
	);
}
