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

export interface OsBankerDeadlockLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

// ============================================================================
// AQUA BLOG UNIFIED IRIS + AQUA/TEAL PALETTE
// ============================================================================
const C = {
	white: "#FFFFFF",
	surface: "#FAFAFC",
	hairline: "rgba(0, 0, 0, 0.08)",
	hairlineSoft: "rgba(0, 0, 0, 0.05)",
	violet: "#8B7CF6",
	violetBg: "#F5F3FF",
	violetDark: "#7C6AE6",
	violetBorder: "rgba(139, 124, 246, 0.42)",
	sky: "#0284C7",
	skyBg: "#EFF8FF",
	skyDark: "#0369A1",
	emerald: "#059669",
	emeraldBg: "#ECFDF5",
	emeraldDark: "#059669",
	teal: "#0D9488",
	tealBg: "#F0FDFA",
	tealDark: "#0F766E",
	rose: "#E11D48",
	roseBg: "#FFF1F2",
	roseDark: "#BE123C",
	ink: "#1F2328",
	muted: "#525866",
	light: "#8C93A0",
} as const;

const outCubic = Easing.out(Easing.cubic);

const FONT_SANS = "'Roboto', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif";
const FONT_MONO = "'JetBrains Mono Variable', ui-monospace, monospace";

const PROCS = ["P0", "P1", "P2", "P3", "P4"];
const MAX_MAT: [number, number, number][] = [
	[7, 5, 3],
	[3, 2, 2],
	[9, 0, 2],
	[2, 2, 2],
	[4, 3, 3],
];
const ALLOC_MAT: [number, number, number][] = [
	[0, 1, 0],
	[2, 0, 0],
	[3, 0, 2],
	[2, 1, 1],
	[0, 0, 2],
];
const NEED_MAT: [number, number, number][] = MAX_MAT.map((m, i) => [
	m[0] - ALLOC_MAT[i][0],
	m[1] - ALLOC_MAT[i][1],
	m[2] - ALLOC_MAT[i][2],
]);

const SAFETY_ROUNDS = [
	{ round: 1, start: 70, dur: 210, fast: false, skip: 0, pick: 1, before: [3, 3, 2], after: [5, 3, 2], seq: ["P1"] },
	{ round: 2, start: 280, dur: 175, fast: false, skip: 2, pick: 3, before: [5, 3, 2], after: [7, 4, 3], seq: ["P1", "P3"] },
	{ round: 3, start: 455, dur: 75, fast: true, skip: -1, pick: 4, before: [7, 4, 3], after: [7, 4, 5], seq: ["P1", "P3", "P4"] },
	{ round: 4, start: 530, dur: 75, fast: true, skip: -1, pick: 0, before: [7, 4, 5], after: [7, 5, 5], seq: ["P1", "P3", "P4", "P0"] },
	{ round: 5, start: 605, dur: 75, fast: true, skip: -1, pick: 2, before: [7, 5, 5], after: [10, 5, 7], seq: ["P1", "P3", "P4", "P0", "P2"] },
];

export const CHAPTERS = [
	{
		id: "banker-init",
		num: "01",
		short: "银行家四表",
		badge: "01 · 银行家四表",
		from: 0,
		dur: 300,
		mnemonic: "408 操作系统口诀 · Need = Max - Allocation；Available = Total - ΣAllocation",
	},
	{
		id: "banker-safe",
		num: "02",
		short: "安全性算法",
		badge: "02 · 安全性算法",
		from: 300,
		dur: 790,
		mnemonic: "408 操作系统口诀 · 找 Need<=Work 的进程，执行完回收 Allocation；全 Finish=True 即安全",
	},
	{
		id: "banker-req",
		num: "03",
		short: "请求四步判定",
		badge: "03 · 请求四步判定",
		from: 1090,
		dur: 440,
		mnemonic: "408 操作系统口诀 · ① <=Need ② <=Available ③ 试探分配 ④ 跑安全性检查，不安全立即回滚！",
	},
	{
		id: "rag-draw",
		num: "04",
		short: "资源图画法",
		badge: "04 · 资源分配图画法",
		from: 1530,
		dur: 340,
		mnemonic: "408 操作系统口诀 · 绿弧=资源已分配给线程，红弧=线程请求资源；弧线起止紧贴图形外缘！",
	},
	{
		id: "rag-cycle",
		num: "05",
		short: "环路与死锁",
		badge: "05 · 环路与死锁判别",
		from: 1870,
		dur: 460,
		mnemonic: "408 操作系统口诀 · 无环必不死锁；单实例有环必死锁；多实例有环不一定死锁（看能否打破）！",
	},
	{
		id: "rag-reduce",
		num: "06",
		short: "死锁定理化简",
		badge: "06 · 死锁定理图化简",
		from: 2330,
		dur: 570,
		mnemonic: "408 操作系统口诀 · 死锁定理：找非阻塞线程消去所有弧边并释放资源，无法完全化简即死锁！",
	},
];
export const TOTAL_FRAMES = 2900;

const fmtVec = (v: number[]) => `(${v[0]}, ${v[1]}, ${v[2]})`;

// ============================================================================
// VECTOR SVG CURVED ARROW + HIERARCHICAL STAGGER LAYER
// ============================================================================

const StaggerLayer: React.FC<{
	name: string;
	delay?: number;
	duration?: number;
	dy?: number;
	style?: React.CSSProperties;
	children: React.ReactNode;
}> = ({ name, delay = 0, duration = 14, dy = 14, style, children }) => {
	const f = useCurrentFrame();
	if (f < delay) return null;
	const ty = interpolate(f, [delay, delay + duration], [dy, 0], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: outCubic,
	});
	return (
		<Interactive.Div
			name={name}
			style={{
				opacity: interpolate(f, [delay, delay + duration], [0, 1], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
					easing: outCubic,
				}),
				transform: `translateY(${ty}px)`,
				...style,
			}}
		>
			{children}
		</Interactive.Div>
	);
};

const Pill: React.FC<{
	text: string;
	bg: string;
	fg: string;
	border?: string;
}> = ({ text, bg, fg, border }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			padding: "4px 12px",
			borderRadius: 999,
			fontSize: 12.5,
			fontWeight: 800,
			backgroundColor: bg,
			color: fg,
			border: border ? `1.5px solid ${border}` : "none",
			whiteSpace: "nowrap",
		}}
	>
		{text}
	</span>
);

const SectionTitle: React.FC<{ title: string; color?: string }> = ({ title, color = C.violetDark }) => (
	<div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 6 }}>
		<div style={{ width: 4, height: 18, borderRadius: 99, backgroundColor: color }} />
		<span style={{ fontSize: 15.5, fontWeight: 800, color: C.ink }}>{title}</span>
	</div>
);

const ProgressiveCallout: React.FC<{
	name: string;
	title: string;
	lines: string[];
	visibleCount: number;
	accent?: string;
	bg?: string;
	delay?: number;
}> = ({ name, title, lines, visibleCount, accent = C.sky, bg = C.skyBg, delay = 10 }) => {
	const shown = lines.slice(0, Math.max(1, Math.min(lines.length, visibleCount)));
	return (
		<StaggerLayer
			name={name}
			delay={delay}
			style={{
				backgroundColor: bg,
				border: `1px solid ${C.hairline}`,
				borderLeft: `3.5px solid ${accent}`,
				borderRadius: 12,
				padding: "11px 14px",
				display: "flex",
				flexDirection: "column",
				gap: 6,
			}}
		>
			<div style={{ fontSize: 13.5, fontWeight: 900, color: accent }}>{title}</div>
			{shown.map((ln, i) => {
				const newest = i === shown.length - 1;
				return (
					<div
						key={i}
						style={{
							fontSize: 12.5,
							fontWeight: newest ? 700 : 400,
							color: newest ? C.ink : C.muted,
							lineHeight: 1.48,
						}}
					>
						{ln}
					</div>
				);
			})}
		</StaggerLayer>
	);
};

type Shape =
	| { kind: "circle"; cx: number; cy: number; r: number }
	| { kind: "rect"; x1: number; y1: number; x2: number; y2: number };

function insideShape(px: number, py: number, s: Shape, pad: number): boolean {
	if (s.kind === "circle") {
		return Math.hypot(px - s.cx, py - s.cy) <= s.r + pad;
	}
	return px >= s.x1 - pad && px <= s.x2 + pad && py >= s.y1 - pad && py <= s.y2 + pad;
}

function shapeCenter(s: Shape): [number, number] {
	if (s.kind === "circle") return [s.cx, s.cy];
	return [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2];
}

const SvgCurvedArrow: React.FC<{
	src: Shape;
	dst: Shape;
	bend?: number;
	color: string;
	progress?: number;
	label?: string;
	labelOffset?: [number, number];
}> = ({ src, dst, bend = 32, color, progress = 1, label, labelOffset = [0, 0] }) => {
	const p = outCubic(Math.max(0, Math.min(1, progress)));
	if (p <= 0.02) return null;

	const [x0, y0] = shapeCenter(src);
	const [x2, y2] = shapeCenter(dst);
	const mx = (x0 + x2) / 2;
	const my = (y0 + y2) / 2;
	const dx = x2 - x0;
	const dy = y2 - y0;
	const dist = Math.max(1, Math.hypot(dx, dy));
	const nx = -dy / dist;
	const ny = dx / dist;
	const cx = mx + nx * bend;
	const cy = my + ny * bend;

	const steps = 80;
	const raw: [number, number][] = [];
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const mt = 1 - t;
		raw.push([mt * mt * x0 + 2 * mt * t * cx + t * t * x2, mt * mt * y0 + 2 * mt * t * cy + t * t * y2]);
	}
	let si = 0;
	while (si < raw.length - 2 && insideShape(raw[si][0], raw[si][1], src, 3)) si++;
	let ei = raw.length - 1;
	while (ei > si + 1 && insideShape(raw[ei][0], raw[ei][1], dst, 4)) ei--;
	const full = raw.slice(si, ei + 1);
	if (full.length < 3) return null;

	const cut = Math.max(2, Math.round((full.length - 1) * p));
	const pts = full.slice(0, cut + 1);
	const [tipX, tipY] = pts[pts.length - 1];
	const [prevX, prevY] = pts[pts.length - 2];
	const ang = Math.atan2(tipY - prevY, tipX - prevX);
	const head = 11;
	const wing = 0.42;
	const shaftEndX = tipX - head * 0.65 * Math.cos(ang);
	const shaftEndY = tipY - head * 0.65 * Math.sin(ang);

	const dPath =
		`M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} ` +
		pts
			.slice(1, -1)
			.map((pt) => `L ${pt[0].toFixed(1)} ${pt[1].toFixed(1)}`)
			.join(" ") +
		` L ${shaftEndX.toFixed(1)} ${shaftEndY.toFixed(1)}`;

	const p1x = tipX - head * Math.cos(ang - wing);
	const p1y = tipY - head * Math.sin(ang - wing);
	const p2x = tipX - head * Math.cos(ang + wing);
	const p2y = tipY - head * Math.sin(ang + wing);
	const notchX = tipX - head * 0.72 * Math.cos(ang);
	const notchY = tipY - head * 0.72 * Math.sin(ang);
	const arrowPoly = `${tipX.toFixed(1)},${tipY.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${notchX.toFixed(1)},${notchY.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}`;

	const mid = full[Math.floor(full.length / 2)];
	const lx = mid[0] + labelOffset[0];
	const ly = mid[1] + labelOffset[1];

	return (
		<g>
			<path d={dPath} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
			<polygon points={arrowPoly} fill={color} />
			{label && p >= 0.72 && (
				<g>
					<rect x={lx - 32} y={ly - 10} width={64} height={20} rx={999} fill={C.white} stroke={color} strokeWidth={1.2} />
					<text x={lx} y={ly + 4} textAnchor="middle" fontSize={10.5} fontWeight={800} fill={color} fontFamily={FONT_SANS}>
						{label}
					</text>
				</g>
			)}
		</g>
	);
};

const SvgThreadNode: React.FC<{
	cx: number;
	cy: number;
	code: string;
	role: string;
	theme: "sky" | "violet" | "emerald" | "rose" | "teal";
	faded?: boolean;
}> = ({ cx, cy, code, role, theme, faded }) => {
	const map = {
		sky: [C.skyBg, C.sky, C.skyDark],
		violet: [C.violetBg, C.violetDark, C.violetDark],
		emerald: [C.emeraldBg, C.emerald, C.emeraldDark],
		rose: [C.roseBg, C.rose, C.roseDark],
		teal: [C.tealBg, C.teal, C.tealDark],
	};
	const [bg, bd, fg] = faded ? [C.surface, "rgba(0,0,0,0.12)", C.light] : map[theme];
	return (
		<g>
			<circle cx={cx} cy={cy} r={34} fill={bg} stroke={bd} strokeWidth={2.5} />
			<text x={cx} y={cy - 3} textAnchor="middle" fontSize={16} fontWeight={900} fill={fg} fontFamily={FONT_MONO}>
				{code}
			</text>
			<text x={cx} y={cy + 15} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={fg} fontFamily={FONT_SANS}>
				{role}
			</text>
		</g>
	);
};

const SvgResBox: React.FC<{
	cx: number;
	cy: number;
	name: string;
	dots: 1 | 2;
	dotColors: string[];
	labelPos: "top" | "bottom" | "left" | "right";
}> = ({ cx, cy, name, dots, dotColors, labelPos }) => {
	const bw = dots === 2 ? 92 : 68;
	const bh = 48;
	const x1 = cx - bw / 2;
	const y1 = cy - bh / 2;
	const dotPos = dots === 1 ? [[cx, cy]] : [[cx - 20, cy], [cx + 20, cy]];
	return (
		<g>
			<rect x={x1} y={y1} width={bw} height={bh} rx={10} fill={C.white} stroke={C.ink} strokeWidth={2} />
			{dotPos.map(([dx, dy], i) => (
				<circle key={i} cx={dx} cy={dy} r={8} fill={dotColors[i] || C.violetDark} />
			))}
			{labelPos === "top" && (
				<text x={cx} y={y1 - 9} textAnchor="middle" fontSize={12.5} fontWeight={800} fill={C.ink} fontFamily={FONT_SANS}>
					{name}
				</text>
			)}
			{labelPos === "bottom" && (
				<text x={cx} y={y1 + bh + 18} textAnchor="middle" fontSize={12.5} fontWeight={800} fill={C.ink} fontFamily={FONT_SANS}>
					{name}
				</text>
			)}
			{labelPos === "left" && (
				<text x={x1 - 10} y={cy + 5} textAnchor="end" fontSize={12.5} fontWeight={800} fill={C.ink} fontFamily={FONT_SANS}>
					{name}
				</text>
			)}
			{labelPos === "right" && (
				<text x={x1 + bw + 10} y={cy + 5} textAnchor="start" fontSize={12.5} fontWeight={800} fill={C.ink} fontFamily={FONT_SANS}>
					{name}
				</text>
			)}
		</g>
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
	isSlow?: boolean;
	left: React.ReactNode;
	right: React.ReactNode;
}> = ({ chIdx, globalFrame, stepBadge, badgeCol, headline, subTrail, isFast, isSlow, left, right }) => {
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
			<Interactive.Div
				name="TopStatusBar"
				style={{
					height: 76,
					backgroundColor: C.surface,
					borderBottom: `1px solid ${C.hairline}`,
					padding: "0 28px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
					<Pill text={stepBadge} bg={badgeCol} fg={C.white} />
					<div style={{ minWidth: 0 }}>
						<div style={{ fontSize: 16.5, fontWeight: 800, color: C.ink, letterSpacing: -0.2 }}>{headline}</div>
						<div style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>{subTrail}</div>
					</div>
				</div>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					{isFast && <Pill text="» 重复步骤加速 2.3×" bg={C.tealBg} fg={C.tealDark} border={C.teal} />}
					{!isFast && isSlow && <Pill text="慢速精讲" bg={C.skyBg} fg={C.skyDark} border={C.sky} />}
					<Pill text={ch.badge} bg={C.violetBg} fg={C.violetDark} border={C.violetBorder} />
					<span style={{ fontFamily: FONT_MONO, fontSize: 12.5, fontWeight: 700, color: C.light }}>
						{String(globalFrame).padStart(4, "0")}f
					</span>
				</div>
			</Interactive.Div>

			<div style={{ flex: 1, display: "flex", padding: "14px 28px 8px", gap: 22, minHeight: 0 }}>
				<div style={{ flex: 1.95, display: "flex", flexDirection: "column", gap: 10, position: "relative" }}>
					{left}
				</div>
				<div style={{ width: 1, backgroundColor: C.hairline }} />
				<div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>{right}</div>
			</div>

			<Interactive.Div
				name="BottomProgressBar"
				style={{
					height: 50,
					padding: "6px 28px 10px",
					borderTop: `1px solid ${C.hairlineSoft}`,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", gap: 4, height: 5, marginBottom: 7 }}>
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
								style={{ flex: item.dur, backgroundColor: C.violetBg, borderRadius: 99, overflow: "hidden" }}
							>
								<div style={{ width: `${pct}%`, height: "100%", backgroundColor: C.violet }} />
							</div>
						);
					})}
				</div>
				<div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
					<span style={{ color: C.muted }}>{ch.mnemonic}</span>
					<span style={{ fontWeight: 700, color: C.violetDark }}>Aqua Blog · 408 OS Banker &amp; Deadlock</span>
				</div>
			</Interactive.Div>
		</AbsoluteFill>
	);
};

// ============================================================================
// SIX VECTOR SCENES
// ============================================================================

const BankerTable: React.FC<{
	showNeedUpto: number;
	hlRow?: number;
	hlTheme?: "sky" | "emerald" | "rose";
	finished?: Set<number>;
	showFinish?: boolean;
}> = ({ showNeedUpto, hlRow = -1, hlTheme = "sky", finished = new Set(), showFinish = false }) => {
	const hlMap = {
		sky: [C.skyBg, C.sky, C.skyDark],
		emerald: [C.emeraldBg, C.emerald, C.emeraldDark],
		rose: [C.roseBg, C.rose, C.roseDark],
	};
	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
			<div
				style={{
					display: "grid",
					gridTemplateColumns: showFinish ? "70px 1fr 1fr 1.15fr 100px" : "70px 1fr 1fr 1.15fr",
					backgroundColor: C.surface,
					border: `1px solid ${C.hairline}`,
					borderRadius: 10,
					padding: "8px 14px",
					fontSize: 13,
					fontWeight: 700,
					color: C.muted,
				}}
			>
				<span>进程</span>
				<span>Max (最大需求)</span>
				<span>Allocation (已分配)</span>
				<span>Need (= Max - Alloc)</span>
				{showFinish && <span>Finish</span>}
			</div>
			{PROCS.map((p, i) => {
				const isFin = finished.has(i);
				const isHl = i === hlRow;
				const [bg, bd, fg] = isHl
					? hlMap[hlTheme]
					: isFin
						? [C.emeraldBg, "rgba(5, 150, 105, 0.35)", C.emeraldDark]
						: [C.white, "transparent", C.ink];
				return (
					<div
						key={p}
						style={{
							display: "grid",
							gridTemplateColumns: showFinish ? "70px 1fr 1fr 1.15fr 100px" : "70px 1fr 1fr 1.15fr",
							alignItems: "center",
							backgroundColor: bg,
							border: `1.8px solid ${isHl || isFin ? bd : "transparent"}`,
							borderBottom: isHl || isFin ? undefined : `1px solid ${C.hairlineSoft}`,
							borderRadius: 10,
							padding: "9px 14px",
							fontFamily: FONT_MONO,
							fontSize: 15,
						}}
					>
						<span style={{ fontWeight: 800, color: fg }}>{p}</span>
						<span>{fmtVec(MAX_MAT[i])}</span>
						<span style={{ fontWeight: 700, color: isHl ? C.violetDark : C.ink }}>{fmtVec(ALLOC_MAT[i])}</span>
						<span style={{ fontWeight: 700, color: i < showNeedUpto ? (isHl ? fg : C.ink) : C.light }}>
							{i < showNeedUpto ? fmtVec(NEED_MAT[i]) : "( ?, ?, ? )"}
						</span>
						{showFinish && (
							<Pill text={isFin ? "True [√]" : "False"} bg={isFin ? C.emerald : C.surface} fg={isFin ? C.white : C.light} />
						)}
					</div>
				);
			})}
		</div>
	);
};

const Scene01BankerInit: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const needCnt = f < 65 ? 0 : f < 105 ? 1 : f < 145 ? 2 : f < 175 ? 3 : f < 200 ? 4 : 5;
	const hlRow = f >= 65 && f < 225 ? needCnt - 1 : -1;
	const showAvail = f >= 225;
	const vis = f < 30 ? 1 : f < 65 ? 2 : f < 145 ? 3 : 4;

	return (
		<WhiteboardShell
			chIdx={0}
			globalFrame={globalFrame}
			stepBadge={f < 65 ? "01 · 理解四张表" : f < 225 ? "01 · 逐行算 Need" : "01 · 算 Available"}
			badgeCol={showAvail ? C.emerald : C.violetDark}
			headline={
				showAvail
					? "算出当前空闲资源：Available = Total(10,5,7) - 已分配总和(7,2,5) = (3,3,2)"
					: "银行家算法第一步：逐行算出每个进程的还需资源 Need = Max - Allocation"
			}
			subTrail="系统共有 3 类资源 A=10, B=5, C=7，当前 5 个进程 P0~P4 并发运行"
			isSlow
			left={
				<>
					<StaggerLayer name="B1Title" delay={0}>
						<SectionTitle title="银行家算法核心数据表（Total = (10, 5, 7)）" />
					</StaggerLayer>
					<StaggerLayer name="B1Table" delay={7}>
						<BankerTable showNeedUpto={needCnt} hlRow={hlRow} hlTheme="sky" />
					</StaggerLayer>
					{showAvail && (
						<StaggerLayer
							name="B1Avail"
							delay={0}
							style={{
								marginTop: 8,
								padding: "13px 18px",
								borderRadius: 12,
								backgroundColor: C.emeraldBg,
								border: `1.5px solid ${C.emerald}`,
							}}
						>
							<div style={{ fontSize: 13.5, color: C.ink }}>
								已分配总和 ΣAllocation = (0+2+3+2+0, 1+0+0+1+0, 0+0+2+1+2) = (7, 2, 5)
							</div>
							<div style={{ fontSize: 14.5, fontWeight: 800, color: C.emeraldDark, marginTop: 6 }}>
								Available = Total (10, 5, 7) - (7, 2, 5) = (3, 3, 2) → 作为安全性检查初始 Work！
							</div>
						</StaggerLayer>
					)}
				</>
			}
			right={
				<>
					<ProgressiveCallout
						name="B1Callout"
						title="先读懂 4 个核心数据结构"
						visibleCount={vis}
						accent={C.violetDark}
						bg={C.violetBg}
						lines={[
							"1. Max：每个进程运行完毕总共最多需要多少资源。",
							"2. Allocation：系统目前已经借给它的资源数。",
							"3. Need = Max - Allocation：还差多少才能完工！",
							"4. Available：银行金库里现在还剩多少空闲资源。",
						]}
					/>
					{hlRow >= 0 && (
						<StaggerLayer
							name="B1Calc"
							delay={0}
							style={{
								borderTop: `1px solid ${C.hairline}`,
								paddingTop: 12,
								fontFamily: FONT_MONO,
								fontSize: 15,
								lineHeight: 1.8,
							}}
						>
							<SectionTitle title={`正在计算 ${PROCS[hlRow]} 的 Need`} color={C.sky} />
							<div>Max({PROCS[hlRow]}) = {fmtVec(MAX_MAT[hlRow])}</div>
							<div style={{ color: C.violetDark }}>- Alloc = {fmtVec(ALLOC_MAT[hlRow])}</div>
							<div style={{ fontWeight: 800, color: C.skyDark, borderTop: `1.5px solid ${C.ink}`, paddingTop: 4 }}>
								= Need = {fmtVec(NEED_MAT[hlRow])}
							</div>
						</StaggerLayer>
					)}
				</>
			}
		/>
	);
};

const Scene02BankerSafety: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const isDone = f >= 680;
	const rd = SAFETY_ROUNDS.find((r) => f >= r.start && f < r.start + r.dur) || null;
	const finished = new Set<number>();
	let curWork = [3, 3, 2];
	let curSeq: string[] = [];
	let hlRow = -1;
	let hlTheme: "sky" | "emerald" | "rose" = "sky";
	let subPhase = "init";

	if (isDone) {
		[0, 1, 2, 3, 4].forEach((i) => finished.add(i));
		curWork = [10, 5, 7];
		curSeq = ["P1", "P3", "P4", "P0", "P2"];
		subPhase = "done";
	} else if (rd) {
		SAFETY_ROUNDS.forEach((p) => {
			if (p.round < rd.round) finished.add(p.pick);
		});
		const loc = (f - rd.start) / rd.dur;
		if (rd.skip >= 0 && loc < 0.36) {
			subPhase = "skip";
			hlRow = rd.skip;
			hlTheme = "rose";
			curWork = rd.before;
			curSeq = rd.seq.slice(0, -1);
		} else if (loc < 0.68) {
			subPhase = "match";
			hlRow = rd.pick;
			hlTheme = "sky";
			curWork = rd.before;
			curSeq = rd.seq.slice(0, -1);
		} else {
			subPhase = "reclaim";
			hlRow = rd.pick;
			hlTheme = "emerald";
			finished.add(rd.pick);
			curWork = rd.after;
			curSeq = rd.seq;
		}
	}

	return (
		<WhiteboardShell
			chIdx={1}
			globalFrame={globalFrame}
			stepBadge={
				isDone
					? "完成 · 安全状态 [√]"
					: rd
						? `第 ${rd.round}/5 轮 · ${subPhase === "skip" ? "不够跳过" : subPhase === "match" ? `选中 ${PROCS[rd.pick]}` : `回收 ${PROCS[rd.pick]}`}`
						: "初始化 · Work=Available"
			}
			badgeCol={
				isDone || subPhase === "reclaim"
					? C.emerald
					: subPhase === "skip"
						? C.rose
						: rd?.fast
							? C.teal
							: C.sky
			}
			headline={
				isDone
					? "全部 5 个进程均 Finish=True！找到安全序列 <P1, P3, P4, P0, P2> → 系统安全！"
					: rd
						? `当前 Work = ${fmtVec(curWork)}，${subPhase === "reclaim" ? `回收 ${PROCS[rd.pick]} 的 Allocation ${fmtVec(ALLOC_MAT[rd.pick])}` : `检查 ${PROCS[hlRow]} 是否满足 Need <= Work`}`
						: "初始化工作向量 Work = Available = (3, 3, 2)，准备逐轮寻找安全序列"
			}
			subTrail="核心循环：找 Finish=False 且 Need <= Work 的进程 → 回收其 Allocation → Work 越滚越大！"
			isFast={Boolean(rd?.fast)}
			isSlow={Boolean(rd && rd.round <= 2)}
			left={
				<>
					<StaggerLayer name="B2WorkBar" delay={0} style={{ display: "flex", gap: 12 }}>
						<div
							style={{
								padding: "10px 18px",
								borderRadius: 10,
								backgroundColor: subPhase === "reclaim" ? C.emeraldBg : C.violetBg,
								border: `1.5px solid ${subPhase === "reclaim" ? C.emerald : C.violetDark}`,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								color: subPhase === "reclaim" ? C.emeraldDark : C.violetDark,
							}}
						>
							当前 Work = {fmtVec(curWork)}
						</div>
						<div
							style={{
								flex: 1,
								padding: "10px 16px",
								borderRadius: 10,
								backgroundColor: C.surface,
								border: `1px solid ${C.hairline}`,
								fontWeight: 700,
								color: C.skyDark,
							}}
						>
							安全序列：{curSeq.length ? curSeq.join(" → ") : "等待寻找第 1 个可完工进程..."}
						</div>
					</StaggerLayer>
					<StaggerLayer name="B2Table" delay={8}>
						<BankerTable showNeedUpto={5} hlRow={hlRow} hlTheme={hlTheme} finished={finished} showFinish />
					</StaggerLayer>
					<StaggerLayer name="B2Footer" delay={14} style={{ borderTop: `1px solid ${C.hairline}`, paddingTop: 10, fontSize: 14 }}>
						{rd && subPhase === "reclaim" ? (
							<div style={{ fontWeight: 700 }}>
								旧 Work {fmtVec(rd.before)} + 释放 Allocation({PROCS[rd.pick]}) {fmtVec(ALLOC_MAT[rd.pick])} ={" "}
								<span style={{ color: C.emeraldDark }}>新 Work {fmtVec(rd.after)}</span>
							</div>
						) : (
							<div style={{ color: C.muted }}>判定条件：三个分量必须同时满足 Need &lt;= Work；收回的是 Allocation 不是 Max！</div>
						)}
					</StaggerLayer>
				</>
			}
			right={
				<>
					<ProgressiveCallout
						name="B2Callout"
						title={rd?.round === 1 ? "第 1 轮慢速精讲 · 如何选出 P1？" : rd?.round === 2 ? "第 2 轮慢速精讲 · Work 滚雪球！" : "安全性检查进度"}
						visibleCount={rd?.round === 1 ? (f - rd.start < 50 ? 1 : f - rd.start < 100 ? 2 : f - rd.start < 145 ? 3 : 4) : 4}
						accent={isDone ? C.emeraldDark : C.skyDark}
						bg={isDone ? C.emeraldBg : C.skyBg}
						lines={
							rd?.round === 1
								? [
										"1. 先看 P0：Need (7,4,3) > Work (3,3,2)，A 不够跳过。",
										"2. 再看 P1：Need (1,2,2) <= (3,3,2)，三项全满足！",
										"3. 银行把资源借给 P1，P1 跑完归还已占资源。",
										"4. Work = (3,3,2) + Alloc(2,0,0) = (5,3,2)！",
									]
								: [
										"• 依次回收已完工进程的 Allocation，Work 持续增大。",
										"• 最终 Work = (10,5,7) 恰好等于系统总资源 Total！",
									]
						}
					/>
					<SectionTitle title="各轮 Work 演化轨迹" color={C.emerald} />
					{SAFETY_ROUNDS.filter((item) => f >= item.start).map((item) => (
						<StaggerLayer
							key={item.round}
							name={`SafeRow${item.round}`}
							delay={0}
							style={{
								padding: "6px 10px",
								borderRadius: 8,
								backgroundColor: rd?.round === item.round ? C.skyBg : C.surface,
								border: `1px solid ${rd?.round === item.round ? C.sky : C.hairline}`,
								fontSize: 13,
								fontFamily: FONT_MONO,
							}}
						>
							<b>
								第 {item.round} 轮：选 {PROCS[item.pick]}
							</b>{" "}
							→ {fmtVec(item.after)}
						</StaggerLayer>
					))}
				</>
			}
		/>
	);
};

const Scene03BankerRequest: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const isCaseA = f < 290;
	const steps = [
		{
			t: "步骤 1 · 合法性检查：Request1 <= Need1 ?",
			d: "(1, 0, 2) <= (1, 2, 2) → [√] 未超最大需求！",
			bg: C.skyBg,
			bd: C.sky,
			fg: C.skyDark,
			at: 0,
		},
		{
			t: "步骤 2 · 可用性检查：Request1 <= Available ?",
			d: "(1, 0, 2) <= (3, 3, 2) → [√] 金库余粮足够！",
			bg: C.violetBg,
			bd: C.violetDark,
			fg: C.violetDark,
			at: 70,
		},
		{
			t: "步骤 3 · 试探性分配（草稿纸假装借出）",
			d: "Avail → (2,3,0) | Alloc1 → (3,0,2) | Need1 → (0,2,0)",
			bg: C.tealBg,
			bd: C.teal,
			fg: C.tealDark,
			at: 135,
		},
		{
			t: "步骤 4 · 跑安全性算法验证",
			d: "找到安全序列 <P1, P3, P4, P0, P2> → [√] 正式批准！",
			bg: C.emeraldBg,
			bd: C.emerald,
			fg: C.emeraldDark,
			at: 210,
		},
	];

	return (
		<WhiteboardShell
			chIdx={2}
			globalFrame={globalFrame}
			stepBadge={isCaseA ? "案例 A · 请求四步判定" : "案例 B · 不安全回滚"}
			badgeCol={isCaseA ? C.sky : C.rose}
			headline={
				isCaseA
					? "P1 请求 Request1 = (1, 0, 2)：严格走完 4 步检查，安全才正式分配！"
					: "若第 4 步找不到安全序列 → 立即撤回试分配，令进程阻塞等待！"
			}
			subTrail="银行家算法的核心：用试探分配 + 安全性检查，将系统死锁扼杀在摇篮中"
			isSlow
			left={
				<>
					<SectionTitle title="P1 请求 (1, 0, 2) 四步判定流程图" color={C.sky} />
					{steps.map((s, idx) => (
						<StaggerLayer
							key={idx}
							name={`ReqStep${idx}`}
							delay={s.at}
							style={{
								padding: "12px 16px",
								borderRadius: 12,
								backgroundColor: s.bg,
								border: `1.5px solid ${s.bd}`,
							}}
						>
							<div style={{ fontSize: 15, fontWeight: 800, color: s.fg }}>{s.t}</div>
							<div style={{ fontSize: 13.5, fontWeight: 700, color: C.ink, marginTop: 4 }}>{s.d}</div>
						</StaggerLayer>
					))}
					{!isCaseA && (
						<StaggerLayer
							name="ReqRollback"
							delay={0}
							style={{
								padding: "12px 16px",
								borderRadius: 12,
								backgroundColor: C.roseBg,
								border: `1.5px solid ${C.rose}`,
								marginTop: 6,
							}}
						>
							<div style={{ fontSize: 14.5, fontWeight: 800, color: C.roseDark }}>
								案例 B（不安全回滚）：如 P0 请求 (0,2,0) 试分配后无安全序列
							</div>
							<div style={{ fontSize: 13.5, color: C.ink, marginTop: 4 }}>
								处理方式：立即作废试分配、恢复原表，令 P0 阻塞等待！
							</div>
						</StaggerLayer>
					)}
				</>
			}
			right={
				<ProgressiveCallout
					name="ReqRight"
					title="考场必考：不安全状态 = 死锁吗？"
					visibleCount={f < 70 ? 1 : f < 135 ? 2 : f < 290 ? 3 : 4}
					accent={C.violetDark}
					bg={C.violetBg}
					lines={[
						"1. 安全状态 一定不会 发生死锁。",
						"2. 不安全状态 不一定 立刻死锁，但有死锁风险。",
						"3. 银行家算法采取保守策略：绝不踏入不安全状态！",
						"4. 一旦试分配不安全，必须立刻回滚并阻塞该进程。",
					]}
				/>
			}
		/>
	);
};

const SHAPES = {
	t1: { kind: "circle" as const, cx: 145, cy: 145, r: 34 },
	t2: { kind: "circle" as const, cx: 385, cy: 385, r: 34 },
	t3: { kind: "circle" as const, cx: 625, cy: 145, r: 34 },
	t4: { kind: "circle" as const, cx: 95, cy: 420, r: 34 },
	t5: { kind: "circle" as const, cx: 675, cy: 420, r: 34 },
	r1: { kind: "rect" as const, x1: 351, y1: 46, x2: 419, y2: 94 },
	r2: { kind: "rect" as const, x1: 149, y1: 261, x2: 241, y2: 309 },
	r3: { kind: "rect" as const, x1: 529, y1: 261, x2: 621, y2: 309 },
	r4: { kind: "rect" as const, x1: 351, y1: 472, x2: 419, y2: 520 },
};

const Scene04RagDraw: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const st = f < 85 ? 0 : f < 170 ? 1 : f < 255 ? 2 : 3;

	return (
		<WhiteboardShell
			chIdx={3}
			globalFrame={globalFrame}
			stepBadge={["4.1 · 节点建模", "4.2 · 绿弧分配边", "4.3 · 红弧请求边", "4.4 · 矢量图例"][st]}
			badgeCol={st === 3 ? C.emerald : C.sky}
			headline="真实后端并发资源分配图：绿弧（资源→线程 = 已占有），红弧（线程→资源 = 正在等）"
			subTrail="100% SVG 矢量渲染（零锯齿），起止点自动裁剪在图形外缘，连线按步骤渐进生长！"
			isSlow
			left={
				<StaggerLayer name="Rag4Svg" delay={4} style={{ flex: 1 }}>
					<SectionTitle title="电商后端 4 线程 × 3 资源（矢量贝塞尔曲线）" />
					<svg viewBox="0 0 780 540" style={{ width: "100%", height: "100%", maxHeight: 500 }}>
						<SvgThreadNode cx={145} cy={145} code="T1" role="支付" theme="sky" />
						<SvgThreadNode cx={385} cy={385} code="T2" role="库存" theme="violet" />
						<SvgThreadNode cx={625} cy={145} code="T3" role="订单" theme="teal" />
						<SvgThreadNode cx={95} cy={420} code="T4" role="日志" theme="emerald" />
						<SvgResBox cx={385} cy={70} name="R1 账本锁(1)" dots={1} dotColors={[C.violetDark]} labelPos="top" />
						<SvgResBox cx={195} cy={285} name="R2 库存锁(2)" dots={2} dotColors={[C.emerald, C.emerald]} labelPos="right" />
						<SvgResBox cx={575} cy={285} name="R3 数据库(2)" dots={2} dotColors={[C.emerald, C.sky]} labelPos="left" />

						<SvgCurvedArrow src={SHAPES.r1} dst={SHAPES.t1} bend={-32} color={C.emerald} label="已占 R1" labelOffset={[0, -14]} progress={(f - 95) / 24} />
						<SvgCurvedArrow src={SHAPES.r2} dst={SHAPES.t2} bend={-24} color={C.emerald} label="已占 R2" labelOffset={[22, -10]} progress={(f - 110) / 24} />
						<SvgCurvedArrow src={SHAPES.r2} dst={SHAPES.t4} bend={-24} color={C.emerald} label="T4占R2" labelOffset={[-32, 0]} progress={(f - 125) / 24} />
						<SvgCurvedArrow src={SHAPES.r3} dst={SHAPES.t3} bend={28} color={C.emerald} label="已占 R3" labelOffset={[32, 0]} progress={(f - 140) / 24} />

						<SvgCurvedArrow src={SHAPES.t1} dst={SHAPES.r2} bend={28} color={C.rose} label="等 R2" labelOffset={[-28, 0]} progress={(f - 182) / 24} />
						<SvgCurvedArrow src={SHAPES.t2} dst={SHAPES.r3} bend={24} color={C.rose} label="等 R3" labelOffset={[26, 12]} progress={(f - 198) / 24} />
						<SvgCurvedArrow src={SHAPES.t3} dst={SHAPES.r1} bend={-32} color={C.rose} label="等 R1" labelOffset={[0, -14]} progress={(f - 214) / 24} />
					</svg>
				</StaggerLayer>
			}
			right={
				<ProgressiveCallout
					name="Rag4Callout"
					title="画图 4 条铁律（对照左侧弧线）"
					visibleCount={st + 1}
					lines={[
						"1. 圆形 = 并发线程；方框 = 资源类，圆点 ● = 实例数。",
						"2. 绿弧线（分配边）：从资源框指向线程圆（已分配）。",
						"3. 红弧线（请求边）：从线程圆指向资源框（正在等）。",
						"4. 所有图形与弧线均由 SVG 矢量绘制，放大也零锯齿！",
					]}
				/>
			}
		/>
	);
};

const Scene05RagCycle: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const isSingle = f < 220;
	const lf = isSingle ? f : f - 220;

	return (
		<WhiteboardShell
			chIdx={4}
			globalFrame={globalFrame}
			stepBadge={isSingle ? "5.1 · 单实例三线程死锁环" : "5.2 · 5线程多实例：有环无死锁!"}
			badgeCol={isSingle ? C.rose : C.emerald}
			headline={
				isSingle
					? "单实例资源：T1支付 → R2 → T2库存 → R3 → T3订单 → R1 → T1 成环必死锁！"
					: "5 线程多实例：中心 T1-T2-T3 成环，但环外 T4日志/T5缓存能释放资源打破环路！"
			}
			subTrail="408 必考：单实例有环 ⇔ 死锁；多实例有环只是必要条件，不一定是死锁！"
			isSlow
			left={
				<StaggerLayer key={isSingle ? "s" : "m"} name="Rag5Svg" delay={4} style={{ flex: 1 }}>
					<SectionTitle
						title={isSingle ? "单实例 3 线程连环死锁（有环 ⇔ 死锁）" : "多实例 5 线程：有环但 T4/T5 解救全图！"}
						color={isSingle ? C.rose : C.emerald}
					/>
					<svg viewBox="0 0 780 540" style={{ width: "100%", height: "100%", maxHeight: 500 }}>
						<SvgThreadNode cx={145} cy={145} code="T1" role="支付" theme={isSingle ? "rose" : "sky"} />
						<SvgThreadNode cx={385} cy={385} code="T2" role="库存" theme={isSingle ? "rose" : "violet"} />
						<SvgThreadNode cx={625} cy={145} code="T3" role="订单" theme={isSingle ? "rose" : "teal"} />
						{!isSingle && <SvgThreadNode cx={95} cy={420} code="T4" role="日志" theme="emerald" />}
						{!isSingle && <SvgThreadNode cx={675} cy={420} code="T5" role="缓存" theme="emerald" />}

						<SvgResBox cx={385} cy={70} name="R1 账本(1)" dots={1} dotColors={[isSingle ? C.rose : C.violetDark]} labelPos="top" />
						<SvgResBox
							cx={195}
							cy={285}
							name={isSingle ? "R2 库存(1)" : "R2 库存(2)"}
							dots={isSingle ? 1 : 2}
							dotColors={isSingle ? [C.rose] : [C.emerald, C.violetDark]}
							labelPos="right"
						/>
						<SvgResBox
							cx={575}
							cy={285}
							name={isSingle ? "R3 磁盘(1)" : "R3 数据库(2)"}
							dots={isSingle ? 1 : 2}
							dotColors={isSingle ? [C.rose] : [C.violetDark, C.emerald]}
							labelPos="left"
						/>

						<SvgCurvedArrow src={SHAPES.r1} dst={SHAPES.t1} bend={-32} color={C.emerald} progress={(lf - 14) / 22} />
						<SvgCurvedArrow src={SHAPES.t1} dst={SHAPES.r2} bend={26} color={C.rose} progress={(lf - 26) / 22} />
						<SvgCurvedArrow src={SHAPES.r2} dst={SHAPES.t2} bend={-24} color={C.emerald} progress={(lf - 38) / 22} />
						<SvgCurvedArrow src={SHAPES.t2} dst={SHAPES.r3} bend={24} color={C.rose} progress={(lf - 50) / 22} />
						<SvgCurvedArrow src={SHAPES.r3} dst={SHAPES.t3} bend={26} color={C.emerald} progress={(lf - 62) / 22} />
						<SvgCurvedArrow src={SHAPES.t3} dst={SHAPES.r1} bend={-32} color={C.rose} progress={(lf - 74) / 22} />

						{!isSingle && (
							<>
								<SvgCurvedArrow src={SHAPES.r2} dst={SHAPES.t4} bend={-26} color={C.emerald} label="T4无请求" labelOffset={[-34, 0]} progress={(lf - 86) / 22} />
								<SvgCurvedArrow src={SHAPES.r3} dst={SHAPES.t5} bend={26} color={C.emerald} label="T5无请求" labelOffset={[34, 0]} progress={(lf - 98) / 22} />
							</>
						)}
					</svg>
				</StaggerLayer>
			}
			right={
				<ProgressiveCallout
					name="Rag5Callout"
					title={isSingle ? "为什么单实例成环必死锁？" : "为什么 5 线程有环却没死锁？"}
					accent={isSingle ? C.roseDark : C.emeraldDark}
					bg={isSingle ? C.roseBg : C.emeraldBg}
					visibleCount={lf < 45 ? 1 : lf < 90 ? 2 : lf < 135 ? 3 : 4}
					lines={
						isSingle
							? [
									"1. R1、R2、R3 各自都只有 1 个实例且全满。",
									"2. T1 等 T2、T2 等 T3、T3 又反过来等 T1。",
									"3. 环外没有任何备用实例可释放 → 必然死锁！",
								]
							: [
									"1. 中间 T1→R2→T2→R3→T3→R1→T1 确实成环。",
									"2. 但 R2、R3 各有 2 个实例，多余实例在 T4、T5 手里。",
									"3. T4 与 T5 都不再申请资源，很快完工释放！",
									"4. 环路立刻被打破，5 线程全部顺利跑完 → 无死锁！",
								]
					}
				/>
			}
		/>
	);
};

const Scene06RagReduce: React.FC<{ globalFrame: number }> = ({ globalFrame }) => {
	const f = useCurrentFrame();
	const isCase1 = f < 390;
	const st = f < 130 ? 0 : f < 240 ? 1 : f < 300 ? 2 : f < 350 ? 3 : 4;
	const t4g = isCase1 && f >= 68;
	const t5g = isCase1 && f >= 180;
	const t1g = isCase1 && f >= 265;
	const t23g = isCase1 && f >= 325;
	const lf2 = f - 390;

	return (
		<WhiteboardShell
			chIdx={5}
			globalFrame={globalFrame}
			stepBadge={
				isCase1
					? ["6.1 · 消 T4", "6.1 · 消 T5", "6.1 · 消 T1", "6.1 · 消 T3/T2", "6.1 · 可完全化简 [√]"][st]
					: "6.2 · 不可化简 = 死锁!"
			}
			badgeCol={isCase1 ? (st === 4 ? C.emerald : st >= 2 ? C.teal : C.sky) : C.rose}
			headline={
				isCase1
					? "死锁定理图化简：依次消去非阻塞线程 T4 → T5 → T1 → T3/T2，全图清空即无死锁！"
					: "加入第 4 类资源 R4 磁盘(1)，让 T4 与 T5 都申请 R4 → 5 线程全阻塞死锁！"
			}
			subTrail="死锁定理（充要条件）：系统死锁 ⇔ 资源分配图不可完全化简！"
			isFast={isCase1 && (st === 2 || st === 3)}
			isSlow={!isCase1 || st <= 1}
			left={
				<StaggerLayer key={isCase1 ? "c1" : "c2"} name="Rag6Svg" delay={4} style={{ flex: 1 }}>
					<SectionTitle
						title={isCase1 ? "5 线程逐步化简（无死锁）" : "5 线程 × 4 资源不可化简死锁图（全员卡死）"}
						color={isCase1 ? C.emerald : C.rose}
					/>
					<svg viewBox="0 0 780 550" style={{ width: "100%", height: "100%", maxHeight: 500 }}>
						<SvgThreadNode cx={145} cy={145} code="T1" role="支付" theme={isCase1 ? "sky" : "rose"} faded={t1g} />
						<SvgThreadNode cx={385} cy={385} code="T2" role="库存" theme={isCase1 ? "violet" : "rose"} faded={t23g} />
						<SvgThreadNode cx={625} cy={145} code="T3" role="订单" theme={isCase1 ? "teal" : "rose"} faded={t23g} />
						<SvgThreadNode cx={95} cy={420} code="T4" role="日志" theme={isCase1 ? "emerald" : "rose"} faded={t4g} />
						<SvgThreadNode cx={675} cy={420} code="T5" role="缓存" theme={isCase1 ? "emerald" : "rose"} faded={t5g} />

						<SvgResBox
							cx={385}
							cy={70}
							name={isCase1 ? "R1 账本(1)" : "R1 账本(1满)"}
							dots={1}
							dotColors={[isCase1 ? (t1g ? C.emerald : C.violetDark) : C.rose]}
							labelPos="top"
						/>
						<SvgResBox
							cx={195}
							cy={285}
							name={isCase1 ? "R2 库存(2)" : "R2 库存(2满)"}
							dots={2}
							dotColors={isCase1 ? [t4g ? C.emerald : C.violetDark, t23g ? C.emerald : C.violetDark] : [C.rose, C.rose]}
							labelPos="right"
						/>
						<SvgResBox
							cx={575}
							cy={285}
							name={isCase1 ? "R3 数据库(2)" : "R3 数据库(2满)"}
							dots={2}
							dotColors={isCase1 ? [t23g ? C.emerald : C.violetDark, t5g ? C.emerald : C.violetDark] : [C.rose, C.rose]}
							labelPos="left"
						/>
						{!isCase1 && <SvgResBox cx={385} cy={496} name="R4 磁盘(1满)" dots={1} dotColors={[C.rose]} labelPos="bottom" />}

						{!t1g && <SvgCurvedArrow src={SHAPES.r1} dst={SHAPES.t1} bend={-32} color={C.emerald} />}
						{!t1g && <SvgCurvedArrow src={SHAPES.t1} dst={SHAPES.r2} bend={26} color={C.rose} />}
						{!t23g && <SvgCurvedArrow src={SHAPES.r2} dst={SHAPES.t2} bend={-24} color={C.emerald} />}
						{!t23g && <SvgCurvedArrow src={SHAPES.t2} dst={SHAPES.r3} bend={24} color={C.rose} />}
						{!t23g && <SvgCurvedArrow src={SHAPES.r3} dst={SHAPES.t3} bend={26} color={C.emerald} />}
						{!t23g && <SvgCurvedArrow src={SHAPES.t3} dst={SHAPES.r1} bend={-32} color={C.rose} />}
						{!t4g && <SvgCurvedArrow src={SHAPES.r2} dst={SHAPES.t4} bend={-26} color={C.emerald} />}
						{!t5g && <SvgCurvedArrow src={SHAPES.r3} dst={SHAPES.t5} bend={26} color={C.emerald} />}

						{!isCase1 && (
							<>
								<SvgCurvedArrow src={SHAPES.r4} dst={SHAPES.t2} bend={-18} color={C.emerald} progress={(lf2 - 18) / 22} />
								<SvgCurvedArrow src={SHAPES.t4} dst={SHAPES.r4} bend={24} color={C.rose} label="T4等R4" labelOffset={[0, 14]} progress={(lf2 - 36) / 24} />
								<SvgCurvedArrow src={SHAPES.t5} dst={SHAPES.r4} bend={-24} color={C.rose} label="T5等R4" labelOffset={[0, 14]} progress={(lf2 - 54) / 24} />
							</>
						)}
					</svg>
				</StaggerLayer>
			}
			right={
				<ProgressiveCallout
					name="Rag6Callout"
					title={isCase1 ? "化简顺序记录（渐进解锁）" : "死锁定理终极判定"}
					accent={isCase1 ? C.emeraldDark : C.roseDark}
					bg={isCase1 ? C.emeraldBg : C.roseBg}
					visibleCount={isCase1 ? Math.min(4, st + 1) : lf2 < 45 ? 1 : lf2 < 95 ? 2 : 3}
					lines={
						isCase1
							? [
									"1. 消 T4 日志 → 释放 R2 空闲实例 +1。",
									"2. 消 T5 缓存 → 释放 R3 空闲实例 +1。",
									"3. T1 拿到 R2 完工 → 释放 R1 账本锁。",
									"4. T3 拿 R1、T2 拿 R3 全部完工 → 化简成功！",
								]
							: [
									"1. 扫描 4 类资源：R1、R2、R3、R4 空闲数全为 0！",
									"2. 扫描 5 个线程：T1~T5 全部带有未满足红弧请求！",
									"3. 找不到任何可消去线程 → 不可完全化简 ⇒ 死锁！",
								]
					}
				/>
			}
		/>
	);
};

export default function OsBankerDeadlockLesson(_props: OsBankerDeadlockLessonProps) {
	const gf = useCurrentFrame();
	return (
		<AbsoluteFill style={{ backgroundColor: C.white }}>
			<Sequence from={CHAPTERS[0].from} durationInFrames={CHAPTERS[0].dur}>
				<Scene01BankerInit globalFrame={gf} />
			</Sequence>
			<Sequence from={CHAPTERS[1].from} durationInFrames={CHAPTERS[1].dur}>
				<Scene02BankerSafety globalFrame={gf} />
			</Sequence>
			<Sequence from={CHAPTERS[2].from} durationInFrames={CHAPTERS[2].dur}>
				<Scene03BankerRequest globalFrame={gf} />
			</Sequence>
			<Sequence from={CHAPTERS[3].from} durationInFrames={CHAPTERS[3].dur}>
				<Scene04RagDraw globalFrame={gf} />
			</Sequence>
			<Sequence from={CHAPTERS[4].from} durationInFrames={CHAPTERS[4].dur}>
				<Scene05RagCycle globalFrame={gf} />
			</Sequence>
			<Sequence from={CHAPTERS[5].from} durationInFrames={CHAPTERS[5].dur}>
				<Scene06RagReduce globalFrame={gf} />
			</Sequence>
		</AbsoluteFill>
	);
}
