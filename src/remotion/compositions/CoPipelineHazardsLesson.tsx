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
export const DURATION_IN_FRAMES = 1500;

export interface CoPipelineHazardsLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

export interface ChapterMeta {
	label: string;
	frame: number;
	duration: number;
	description: string;
	mnemonic: string;
}

export const CHAPTERS: ChapterMeta[] = [
	{
		label: "01 五段流水线时空图与吞吐率",
		frame: 0,
		duration: 270,
		description: "IF/ID/EX/MEM/WB 五级并行时空图与 408 吞吐率、加速比、效率公式",
		mnemonic:
			"408 核心公式 · 执行时间 T=(k+n-1)Δt；加速比 S=nk/(k+n-1)→k；吞吐率 TP=n/T→1/Δt",
	},
	{
		label: "02 结构冒险（访存冲突）",
		frame: 270,
		duration: 285,
		description: "单口主存下 I1(MEM) 与 I4(IF) 同周期争用内存，分离 I-Cache/D-Cache 彻底化解",
		mnemonic:
			"408 结构冒险 · 本质是硬件资源争用；解法：插入气泡(Stall)或采用哈佛结构分离 I-Cache/D-Cache",
	},
	{
		label: "03 数据冒险 RAW 与旁路转发",
		frame: 555,
		duration: 315,
		description: "写后读 (RAW) 依赖无需等 WB 写回，通过 EX/MEM→EX 与 MEM/WB→EX 旁路转发零停顿",
		mnemonic:
			"408 旁路转发 · 算术指令 R1 在 EX 末已算完，EX/MEM→EX 定向直通可完全消除常规 RAW 气泡",
	},
	{
		label: "04 Load-Use 必插气泡 (Stall)",
		frame: 870,
		duration: 315,
		description: "LW 数据直到 MEM 末才就绪，紧随 ADD 即使有旁路转发也必插 1 周期气泡（或编译重排）",
		mnemonic:
			"408 必考陷阱 · Load-Use 冒险转发也救不了！必插 1 个 Stall 气泡，或靠编译器指令调度填补空隙",
	},
	{
		label: "05 控制冒险冲刷与 408 公式",
		frame: 1185,
		duration: 315,
		description: "BEQ 预测失败在 EX 阶段冲刷 2 条误取指令 (FLUSH ×)，汇总 408 流水线公式与冒险矩阵",
		mnemonic:
			"408 终极口诀 · 结构靠分 Cache，RAW 靠转发，Load-Use 必插 1 气泡，分支靠预测与冲刷 (Flush)",
	},
];

// ============================================================================
// AQUA BLOG 408 LIGHT ACADEMIC THEME & 5-STAGE SEMANTIC PALETTE
// ============================================================================
const THEME = {
	bg: "#FFFFFF",
	card: "#F8FAFC",
	surface: "#F1F5F9",
	border: "#E2E8F0",
	borderStrong: "#CBD5E1",
	ink: "#0F172A",
	text: "#334155",
	muted: "#64748B",
	subtle: "#94A3B8",

	// 5 Pipeline Stage Hues + Hazard Rose
	indigo: "#4F46E5",
	indigoBg: "#EEF2FF",
	indigoBorder: "#C7D2FE",

	sky: "#0284C7",
	skyBg: "#E0F2FE",
	skyBorder: "#BAE6FD",

	amber: "#D97706",
	amberBg: "#FEF3C7",
	amberBorder: "#FDE68A",

	emerald: "#059669",
	emeraldBg: "#D1FAE5",
	emeraldBorder: "#A7F3D0",

	violet: "#7C3AED",
	violetBg: "#F3E8FF",
	violetBorder: "#DDD6FE",

	rose: "#E11D48",
	roseBg: "#FFE4E6",
	roseBorder: "#FECDD3",
} as const;

const FONT_SANS =
	'"Inter", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
const FONT_MONO =
	'"JetBrains Mono", "Fira Code", "SFMono-Regular", Consolas, monospace';

type StageKind = "IF" | "ID" | "EX" | "MEM" | "WB" | "STALL" | "FLUSH";

interface StagePalette {
	fg: string;
	bg: string;
	border: string;
	label: string;
	cn: string;
}

const STAGE_STYLE: Record<StageKind, StagePalette> = {
	IF: {
		fg: THEME.indigo,
		bg: THEME.indigoBg,
		border: THEME.indigoBorder,
		label: "IF",
		cn: "取指",
	},
	ID: {
		fg: THEME.sky,
		bg: THEME.skyBg,
		border: THEME.skyBorder,
		label: "ID",
		cn: "译码",
	},
	EX: {
		fg: THEME.amber,
		bg: THEME.amberBg,
		border: THEME.amberBorder,
		label: "EX",
		cn: "执行",
	},
	MEM: {
		fg: THEME.emerald,
		bg: THEME.emeraldBg,
		border: THEME.emeraldBorder,
		label: "MEM",
		cn: "访存",
	},
	WB: {
		fg: THEME.violet,
		bg: THEME.violetBg,
		border: THEME.violetBorder,
		label: "WB",
		cn: "写回",
	},
	STALL: {
		fg: THEME.rose,
		bg: THEME.roseBg,
		border: THEME.roseBorder,
		label: "Stall",
		cn: "气泡",
	},
	FLUSH: {
		fg: THEME.rose,
		bg: THEME.roseBg,
		border: THEME.roseBorder,
		label: "FLUSH ×",
		cn: "冲刷",
	},
};

interface CellSpec {
	cc: number; // 1-based clock cycle (1..10)
	stage: StageKind;
	sub?: string;
	conflict?: boolean;
	highlight?: boolean;
	crossed?: boolean;
}

interface RowSpec {
	id: string;
	asm: string;
	tag?: string;
	cells: CellSpec[];
}

interface ForwardArrowSpec {
	fromRow: number; // 0-based
	fromCc: number; // 1-based
	toRow: number;
	toCc: number;
	label: string;
	color: string;
	startFrame: number;
	isImpossible?: boolean;
}

// ============================================================================
// CHAPTER DATA MODELS (STRICT 408 5-STAGE MIPS/RISC-V PIPELINE)
// ============================================================================

// Ch 1: Ideal 5-stage pipeline (5 independent instructions, CC1..CC9)
const CH1_ROWS: RowSpec[] = [
	{
		id: "I1",
		asm: "ADD R1, R2, R3",
		cells: [
			{ cc: 1, stage: "IF" },
			{ cc: 2, stage: "ID" },
			{ cc: 3, stage: "EX" },
			{ cc: 4, stage: "MEM" },
			{ cc: 5, stage: "WB" },
		],
	},
	{
		id: "I2",
		asm: "SUB R4, R5, R6",
		cells: [
			{ cc: 2, stage: "IF" },
			{ cc: 3, stage: "ID" },
			{ cc: 4, stage: "EX" },
			{ cc: 5, stage: "MEM" },
			{ cc: 6, stage: "WB" },
		],
	},
	{
		id: "I3",
		asm: "AND R7, R8, R9",
		cells: [
			{ cc: 3, stage: "IF" },
			{ cc: 4, stage: "ID" },
			{ cc: 5, stage: "EX" },
			{ cc: 6, stage: "MEM" },
			{ cc: 7, stage: "WB" },
		],
	},
	{
		id: "I4",
		asm: "OR  R10, R11, R12",
		cells: [
			{ cc: 4, stage: "IF" },
			{ cc: 5, stage: "ID" },
			{ cc: 6, stage: "EX" },
			{ cc: 7, stage: "MEM" },
			{ cc: 8, stage: "WB" },
		],
	},
	{
		id: "I5",
		asm: "XOR R13, R14, R15",
		cells: [
			{ cc: 5, stage: "IF" },
			{ cc: 6, stage: "ID" },
			{ cc: 7, stage: "EX" },
			{ cc: 8, stage: "MEM" },
			{ cc: 9, stage: "WB" },
		],
	},
];

// Ch 2A: Structural Hazard (Unified Memory — I1 MEM collides with I4 IF at CC4)
const CH2_CONFLICT_ROWS: RowSpec[] = [
	{
		id: "I1",
		asm: "LW  R1, 0(R2)",
		tag: "访存",
		cells: [
			{ cc: 1, stage: "IF" },
			{ cc: 2, stage: "ID" },
			{ cc: 3, stage: "EX" },
			{ cc: 4, stage: "MEM", conflict: true, sub: "读主存" },
			{ cc: 5, stage: "WB" },
		],
	},
	{
		id: "I2",
		asm: "ADD R3, R4, R5",
		cells: [
			{ cc: 2, stage: "IF" },
			{ cc: 3, stage: "ID" },
			{ cc: 4, stage: "EX" },
			{ cc: 5, stage: "MEM" },
			{ cc: 6, stage: "WB" },
		],
	},
	{
		id: "I3",
		asm: "OR  R6, R7, R8",
		cells: [
			{ cc: 3, stage: "IF" },
			{ cc: 4, stage: "ID" },
			{ cc: 5, stage: "EX" },
			{ cc: 6, stage: "MEM" },
			{ cc: 7, stage: "WB" },
		],
	},
	{
		id: "I4",
		asm: "SUB R9, R10, R11",
		tag: "取指受阻",
		cells: [
			{ cc: 4, stage: "STALL", conflict: true, sub: "访存冲突" },
			{ cc: 5, stage: "IF" },
			{ cc: 6, stage: "ID" },
			{ cc: 7, stage: "EX" },
			{ cc: 8, stage: "MEM" },
			{ cc: 9, stage: "WB" },
		],
	},
	{
		id: "I5",
		asm: "AND R12, R13, R14",
		cells: [
			{ cc: 6, stage: "IF" },
			{ cc: 7, stage: "ID" },
			{ cc: 8, stage: "EX" },
			{ cc: 9, stage: "MEM" },
			{ cc: 10, stage: "WB" },
		],
	},
];

// Ch 2B: Harvard Split I-Cache / D-Cache (Conflict Resolved!)
const CH2_HARVARD_ROWS: RowSpec[] = [
	{
		id: "I1",
		asm: "LW  R1, 0(R2)",
		tag: "D-Cache",
		cells: [
			{ cc: 1, stage: "IF" },
			{ cc: 2, stage: "ID" },
			{ cc: 3, stage: "EX" },
			{ cc: 4, stage: "MEM", highlight: true, sub: "D-Cache" },
			{ cc: 5, stage: "WB" },
		],
	},
	{
		id: "I2",
		asm: "ADD R3, R4, R5",
		cells: [
			{ cc: 2, stage: "IF" },
			{ cc: 3, stage: "ID" },
			{ cc: 4, stage: "EX" },
			{ cc: 5, stage: "MEM" },
			{ cc: 6, stage: "WB" },
		],
	},
	{
		id: "I3",
		asm: "OR  R6, R7, R8",
		cells: [
			{ cc: 3, stage: "IF" },
			{ cc: 4, stage: "ID" },
			{ cc: 5, stage: "EX" },
			{ cc: 6, stage: "MEM" },
			{ cc: 7, stage: "WB" },
		],
	},
	{
		id: "I4",
		asm: "SUB R9, R10, R11",
		tag: "I-Cache",
		cells: [
			{ cc: 4, stage: "IF", highlight: true, sub: "I-Cache" },
			{ cc: 5, stage: "ID" },
			{ cc: 6, stage: "EX" },
			{ cc: 7, stage: "MEM" },
			{ cc: 8, stage: "WB" },
		],
	},
	{
		id: "I5",
		asm: "AND R12, R13, R14",
		cells: [
			{ cc: 5, stage: "IF" },
			{ cc: 6, stage: "ID" },
			{ cc: 7, stage: "EX" },
			{ cc: 8, stage: "MEM" },
			{ cc: 9, stage: "WB" },
		],
	},
];

// Ch 3A: RAW Data Hazard WITHOUT Forwarding (stalls waiting for WB)
const CH3_NO_FWD_ROWS: RowSpec[] = [
	{
		id: "I1",
		asm: "ADD R1, R2, R3",
		tag: "写 R1",
		cells: [
			{ cc: 1, stage: "IF" },
			{ cc: 2, stage: "ID" },
			{ cc: 3, stage: "EX", highlight: true, sub: "算完R1" },
			{ cc: 4, stage: "MEM" },
			{ cc: 5, stage: "WB", highlight: true, sub: "写回R1" },
		],
	},
	{
		id: "I2",
		asm: "SUB R4, R1, R5",
		tag: "读 R1",
		cells: [
			{ cc: 2, stage: "IF" },
			{ cc: 3, stage: "STALL", conflict: true, sub: "等R1" },
			{ cc: 4, stage: "STALL", conflict: true, sub: "等R1" },
			{ cc: 5, stage: "ID", sub: "前半写后半读" },
			{ cc: 6, stage: "EX" },
			{ cc: 7, stage: "MEM" },
			{ cc: 8, stage: "WB" },
		],
	},
	{
		id: "I3",
		asm: "AND R6, R1, R7",
		tag: "读 R1",
		cells: [
			{ cc: 5, stage: "IF" },
			{ cc: 6, stage: "ID" },
			{ cc: 7, stage: "EX" },
			{ cc: 8, stage: "MEM" },
			{ cc: 9, stage: "WB" },
		],
	},
	{
		id: "I4",
		asm: "OR  R8, R9, R10",
		cells: [
			{ cc: 6, stage: "IF" },
			{ cc: 7, stage: "ID" },
			{ cc: 8, stage: "EX" },
			{ cc: 9, stage: "MEM" },
			{ cc: 10, stage: "WB" },
		],
	},
];

// Ch 3B: RAW Data Hazard WITH Forwarding (EX/MEM -> EX and MEM/WB -> EX)
const CH3_FWD_ROWS: RowSpec[] = [
	{
		id: "I1",
		asm: "ADD R1, R2, R3",
		tag: "产 R1",
		cells: [
			{ cc: 1, stage: "IF" },
			{ cc: 2, stage: "ID" },
			{ cc: 3, stage: "EX", highlight: true, sub: "EX/MEM" },
			{ cc: 4, stage: "MEM", highlight: true, sub: "MEM/WB" },
			{ cc: 5, stage: "WB" },
		],
	},
	{
		id: "I2",
		asm: "SUB R4, R1, R5",
		tag: "用 R1",
		cells: [
			{ cc: 2, stage: "IF" },
			{ cc: 3, stage: "ID" },
			{ cc: 4, stage: "EX", highlight: true, sub: "收转发" },
			{ cc: 5, stage: "MEM" },
			{ cc: 6, stage: "WB" },
		],
	},
	{
		id: "I3",
		asm: "AND R6, R1, R7",
		tag: "用 R1",
		cells: [
			{ cc: 3, stage: "IF" },
			{ cc: 4, stage: "ID" },
			{ cc: 5, stage: "EX", highlight: true, sub: "收转发" },
			{ cc: 6, stage: "MEM" },
			{ cc: 7, stage: "WB" },
		],
	},
	{
		id: "I4",
		asm: "OR  R8, R9, R10",
		cells: [
			{ cc: 4, stage: "IF" },
			{ cc: 5, stage: "ID" },
			{ cc: 6, stage: "EX" },
			{ cc: 7, stage: "MEM" },
			{ cc: 8, stage: "WB" },
		],
	},
];

// Ch 4: Load-Use Hazard (LW R1, 0(R2) followed by ADD R3, R1, R4 -> 1 mandatory Stall + MEM/WB -> EX Forward)
const CH4_LOAD_USE_ROWS: RowSpec[] = [
	{
		id: "I1",
		asm: "LW  R1, 0(R2)",
		tag: "MEM出R1",
		cells: [
			{ cc: 1, stage: "IF" },
			{ cc: 2, stage: "ID" },
			{ cc: 3, stage: "EX", sub: "算地址" },
			{ cc: 4, stage: "MEM", highlight: true, sub: "读出R1" },
			{ cc: 5, stage: "WB" },
		],
	},
	{
		id: "I2",
		asm: "ADD R3, R1, R4",
		tag: "必插气泡",
		cells: [
			{ cc: 2, stage: "IF" },
			{ cc: 3, stage: "ID" },
			{ cc: 4, stage: "STALL", conflict: true, sub: "Bubble" },
			{ cc: 5, stage: "EX", highlight: true, sub: "收转发" },
			{ cc: 6, stage: "MEM" },
			{ cc: 7, stage: "WB" },
		],
	},
	{
		id: "I3",
		asm: "SUB R5, R6, R7",
		cells: [
			{ cc: 3, stage: "IF" },
			{ cc: 4, stage: "STALL", sub: "随I2停顿" },
			{ cc: 5, stage: "ID" },
			{ cc: 6, stage: "EX" },
			{ cc: 7, stage: "MEM" },
			{ cc: 8, stage: "WB" },
		],
	},
	{
		id: "I4",
		asm: "OR  R8, R9, R10",
		cells: [
			{ cc: 5, stage: "IF" },
			{ cc: 6, stage: "ID" },
			{ cc: 7, stage: "EX" },
			{ cc: 8, stage: "MEM" },
			{ cc: 9, stage: "WB" },
		],
	},
];

// Ch 5: Control Hazard — BEQ resolves in EX (CC3), flushes I2 & I3, fetches Target at CC4
const CH5_BRANCH_ROWS: RowSpec[] = [
	{
		id: "I1",
		asm: "BEQ R1, R2, Target",
		tag: "EX判跳",
		cells: [
			{ cc: 1, stage: "IF" },
			{ cc: 2, stage: "ID" },
			{ cc: 3, stage: "EX", highlight: true, sub: "跳转成立!" },
			{ cc: 4, stage: "MEM" },
			{ cc: 5, stage: "WB" },
		],
	},
	{
		id: "I2",
		asm: "ADD R3, R4, R5",
		tag: "误取冲刷",
		cells: [
			{ cc: 2, stage: "IF", crossed: true },
			{ cc: 3, stage: "ID", crossed: true },
			{ cc: 4, stage: "FLUSH", conflict: true, sub: "清除" },
		],
	},
	{
		id: "I3",
		asm: "SUB R6, R7, R8",
		tag: "误取冲刷",
		cells: [
			{ cc: 3, stage: "IF", crossed: true },
			{ cc: 4, stage: "FLUSH", conflict: true, sub: "清除" },
		],
	},
	{
		id: "I4",
		asm: "Target: OR R9,R10,R11",
		tag: "正确目标",
		cells: [
			{ cc: 4, stage: "IF", highlight: true, sub: "重取指" },
			{ cc: 5, stage: "ID" },
			{ cc: 6, stage: "EX" },
			{ cc: 7, stage: "MEM" },
			{ cc: 8, stage: "WB" },
		],
	},
	{
		id: "I5",
		asm: "XOR R12, R13, R14",
		cells: [
			{ cc: 5, stage: "IF" },
			{ cc: 6, stage: "ID" },
			{ cc: 7, stage: "EX" },
			{ cc: 8, stage: "MEM" },
			{ cc: 9, stage: "WB" },
		],
	},
];

// ============================================================================
// SPACE-TIME DIAGRAM COMPONENT (SVG)
// ============================================================================
interface SpaceTimeDiagramProps {
	rows: RowSpec[];
	activeCc: number; // floating-point clock cycle (e.g., 1.0 .. 10.2)
	localFrame: number;
	fps: number;
	arrows?: ForwardArrowSpec[];
	conflictColumn?: number; // highlight vertical column in rose
	conflictNote?: string;
	flushAtCc?: number;
	showFlushCross?: boolean;
}

const SpaceTimeDiagram: React.FC<SpaceTimeDiagramProps> = ({
	rows,
	activeCc,
	localFrame,
	fps,
	arrows = [],
	conflictColumn,
	conflictNote,
	flushAtCc,
	showFlushCross = false,
}) => {
	const W = 728;
	const H = 356;
	const labelColW = 158;
	const numCols = 10;
	const gridLeft = labelColW + 8;
	const gridRight = W - 12;
	const colW = (gridRight - gridLeft) / numCols; // ~55px per CC
	const headerH = 38;
	const rowH = rows.length <= 4 ? 68 : 56;
	const cellPadX = 3.5;
	const cellPadY = rows.length <= 4 ? 11 : 7;

	const clampedCc = Math.max(1, Math.min(numCols + 0.35, activeCc));
	const cursorX = gridLeft + (clampedCc - 1) * colW + colW * 0.5;
	const currentIntCc = Math.min(numCols, Math.max(1, Math.floor(clampedCc)));

	const pulse = 0.5 + 0.5 * Math.sin(localFrame * 0.22);

	return (
		<svg
			width="100%"
			height="100%"
			viewBox={`0 0 ${W} ${H}`}
			style={{ display: "block", overflow: "visible" }}
		>
			<defs>
				<marker
					id="arrow-emerald"
					markerWidth="8"
					markerHeight="8"
					refX="6.5"
					refY="4"
					orient="auto"
				>
					<path d="M0,1 L7,4 L0,7 Z" fill={THEME.emerald} />
				</marker>
				<marker
					id="arrow-amber"
					markerWidth="8"
					markerHeight="8"
					refX="6.5"
					refY="4"
					orient="auto"
				>
					<path d="M0,1 L7,4 L0,7 Z" fill={THEME.amber} />
				</marker>
				<marker
					id="arrow-rose"
					markerWidth="8"
					markerHeight="8"
					refX="6.5"
					refY="4"
					orient="auto"
				>
					<path d="M0,1 L7,4 L0,7 Z" fill={THEME.rose} />
				</marker>
				<filter id="glow-amber" x="-25%" y="-25%" width="150%" height="150%">
					<feGaussianBlur stdDeviation="2.2" result="blur" />
					<feMerge>
						<feMergeNode in="blur" />
						<feMergeNode in="SourceGraphic" />
					</feMerge>
				</filter>
				<pattern
					id="stall-hatch"
					width="8"
					height="8"
					patternUnits="userSpaceOnUse"
					patternTransform="rotate(45)"
				>
					<rect width="8" height="8" fill={THEME.roseBg} />
					<line
						x1="0"
						y1="0"
						x2="0"
						y2="8"
						stroke={THEME.roseBorder}
						strokeWidth="2.5"
					/>
				</pattern>
			</defs>

			{/* Grid background */}
			<rect
				x={gridLeft}
				y={headerH}
				width={gridRight - gridLeft}
				height={rows.length * rowH}
				rx={8}
				fill="#FFFFFF"
				stroke={THEME.border}
				strokeWidth={1}
			/>

			{/* Alternating column tints & CC headers */}
			{Array.from({ length: numCols }).map((_, idx) => {
				const cc = idx + 1;
				const x = gridLeft + idx * colW;
				const isCurrent = cc === currentIntCc;
				const isConflictCol = conflictColumn === cc && activeCc >= cc - 0.1;
				const isFlushCol = flushAtCc === cc && activeCc >= cc - 0.1;

				let colFill: string = idx % 2 === 0 ? "#FFFFFF" : "#FAFCFF";
				if (isConflictCol) colFill = "rgba(225, 29, 72, 0.08)";
				else if (isFlushCol) colFill = "rgba(225, 29, 72, 0.06)";
				else if (isCurrent) colFill = "rgba(79, 70, 229, 0.045)";

				let headerColor: string = THEME.muted;
				if (isConflictCol || isFlushCol) headerColor = THEME.rose;
				else if (isCurrent) headerColor = THEME.indigo;

				return (
					<g key={cc}>
						<rect
							x={x}
							y={headerH}
							width={colW}
							height={rows.length * rowH}
							fill={colFill}
						/>
						{idx > 0 && (
							<line
								x1={x}
								y1={headerH}
								x2={x}
								y2={headerH + rows.length * rowH}
								stroke={THEME.border}
								strokeWidth={1}
								strokeDasharray="3 3"
							/>
						)}
						{/* Clock cycle header pill */}
						<rect
							x={x + 5}
							y={6}
							width={colW - 10}
							height={24}
							rx={6}
							fill={
								isConflictCol || isFlushCol
									? THEME.roseBg
									: isCurrent
										? THEME.indigoBg
										: THEME.surface
							}
							stroke={
								isConflictCol || isFlushCol
									? THEME.roseBorder
									: isCurrent
										? THEME.indigoBorder
										: THEME.border
							}
							strokeWidth={1}
						/>
						<text
							x={x + colW / 2}
							y={22}
							textAnchor="middle"
							fontFamily={FONT_MONO}
							fontSize={11.5}
							fontWeight={800}
							fill={headerColor}
						>
							CC{cc}
						</text>
					</g>
				);
			})}

			{/* Row horizontal dividers & Y-axis instruction labels */}
			{rows.map((row, rIdx) => {
				const y = headerH + rIdx * rowH;
				return (
					<g key={row.id}>
						{rIdx > 0 && (
							<line
								x1={gridLeft}
								y1={y}
								x2={gridRight}
								y2={y}
								stroke={THEME.border}
								strokeWidth={1}
							/>
						)}
						{/* Y-axis instruction badge */}
						<rect
							x={4}
							y={y + 6}
							width={labelColW - 4}
							height={rowH - 12}
							rx={7}
							fill={THEME.card}
							stroke={THEME.border}
							strokeWidth={1}
						/>
						<text
							x={12}
							y={y + (rowH <= 58 ? 24 : 28)}
							fontFamily={FONT_MONO}
							fontSize={11}
							fontWeight={800}
							fill={THEME.indigo}
						>
							{row.id}
						</text>
						{row.tag && (
							<g>
								<rect
									x={36}
									y={y + (rowH <= 58 ? 12 : 16)}
									width={Math.min(118, row.tag.length * 10 + 18)}
									height={15}
									rx={4}
									fill={
										row.tag.includes("冲刷") ||
										row.tag.includes("气泡") ||
										row.tag.includes("受阻")
											? THEME.roseBg
											: row.tag.includes("目标") || row.tag.includes("Cache")
												? THEME.emeraldBg
												: THEME.amberBg
									}
								/>
								<text
									x={42}
									y={y + (rowH <= 58 ? 22.5 : 26.5)}
									fontFamily={FONT_SANS}
									fontSize={9.5}
									fontWeight={700}
									fill={
										row.tag.includes("冲刷") ||
										row.tag.includes("气泡") ||
										row.tag.includes("受阻")
											? THEME.rose
											: row.tag.includes("目标") || row.tag.includes("Cache")
												? THEME.emerald
												: THEME.amber
									}
								>
									{row.tag}
								</text>
							</g>
						)}
						<text
							x={12}
							y={y + (rowH <= 58 ? 41 : 47)}
							fontFamily={FONT_MONO}
							fontSize={10.2}
							fontWeight={600}
							fill={THEME.ink}
						>
							{row.asm}
						</text>
					</g>
				);
			})}

			{/* Pipeline stage cells */}
			{rows.map((row, rIdx) => {
				const rowTop = headerH + rIdx * rowH;
				return row.cells.map((cell) => {
					const appearProgress = interpolate(
						activeCc,
						[cell.cc - 0.55, cell.cc + 0.05],
						[0, 1],
						{
							extrapolateLeft: "clamp",
							extrapolateRight: "clamp",
							easing: Easing.out(Easing.cubic),
						},
					);
					if (appearProgress <= 0.01) return null;

					const style = STAGE_STYLE[cell.stage];
					const x = gridLeft + (cell.cc - 1) * colW + cellPadX;
					const y = rowTop + cellPadY;
					const w = colW - cellPadX * 2;
					const h = rowH - cellPadY * 2;
					const scale = 0.86 + 0.14 * appearProgress;
					const cx = x + w / 2;
					const cy = y + h / 2;

					const isStall = cell.stage === "STALL";
					const isFlush = cell.stage === "FLUSH";
					const isCrossedNow =
						Boolean(cell.crossed) && showFlushCross && activeCc >= (flushAtCc ?? 4) - 0.15;

					let fillVal: string = isStall ? "url(#stall-hatch)" : style.bg;
					let strokeVal: string = style.border;
					let strokeW = 1.5;

					if (cell.conflict) {
						strokeVal = THEME.rose;
						strokeW = 2 + pulse * 0.6;
					} else if (cell.highlight) {
						strokeVal = style.fg;
						strokeW = 2;
					}
					if (isCrossedNow) {
						fillVal = "#F8FAFC";
						strokeVal = THEME.roseBorder;
					}

					const crossProg = isCrossedNow
						? interpolate(
								activeCc,
								[(flushAtCc ?? 4) - 0.15, (flushAtCc ?? 4) + 0.35],
								[0, 1],
								{ extrapolateLeft: "clamp", extrapolateRight: "clamp" },
							)
						: 0;

					return (
						<g
							key={`${row.id}-${cell.cc}-${cell.stage}`}
							opacity={appearProgress * (isCrossedNow ? 0.58 : 1)}
							transform={`translate(${cx}, ${cy}) scale(${scale}) translate(${-cx}, ${-cy})`}
						>
							<rect
								x={x}
								y={y}
								width={w}
								height={h}
								rx={7}
								fill={fillVal}
								stroke={strokeVal}
								strokeWidth={strokeW}
								strokeDasharray={isStall || isFlush ? "4 2.5" : undefined}
							/>
							<text
								x={cx}
								y={cell.sub ? cy - 2 : cy + 4}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={isFlush ? 9.5 : 12}
								fontWeight={800}
								fill={isCrossedNow ? THEME.muted : style.fg}
							>
								{style.label}
							</text>
							{cell.sub && (
								<text
									x={cx}
									y={cy + 11}
									textAnchor="middle"
									fontFamily={FONT_SANS}
									fontSize={8.5}
									fontWeight={700}
									fill={isStall || isFlush ? THEME.rose : THEME.muted}
								>
									{cell.sub}
								</text>
							)}
							{/* Animated FLUSH X cross-out on mispredicted instructions */}
							{isCrossedNow && crossProg > 0 && (
								<g stroke={THEME.rose} strokeWidth={2.4} strokeLinecap="round">
									<line
										x1={x + 6}
										y1={y + 6}
										x2={x + 6 + (w - 12) * crossProg}
										y2={y + 6 + (h - 12) * crossProg}
									/>
									<line
										x1={x + w - 6}
										y1={y + 6}
										x2={x + w - 6 - (w - 12) * crossProg}
										y2={y + 6 + (h - 12) * crossProg}
									/>
								</g>
							)}
						</g>
					);
				});
			})}

			{/* Smoothly advancing vertical Clock Cycle Cursor */}
			<g>
				<line
					x1={cursorX}
					y1={32}
					x2={cursorX}
					y2={headerH + rows.length * rowH + 6}
					stroke={THEME.indigo}
					strokeWidth={2}
					strokeDasharray="5 3"
					opacity={0.78}
				/>
				<polygon
					points={`${cursorX - 5},30 ${cursorX + 5},30 ${cursorX},37`}
					fill={THEME.indigo}
				/>
			</g>

			{/* Glowing Curved Forwarding Arrows (EX/MEM -> EX, MEM/WB -> EX) */}
			{arrows.map((arr, idx) => {
				const prog = spring({
					frame: localFrame - arr.startFrame,
					fps,
					config: { damping: 16, stiffness: 120, mass: 0.7 },
				});
				if (prog <= 0.02) return null;

				const x1 = gridLeft + (arr.fromCc - 1) * colW + colW - cellPadX - 2;
				const y1 = headerH + arr.fromRow * rowH + rowH * 0.5;
				const x2 = gridLeft + (arr.toCc - 1) * colW + cellPadX + 2;
				const y2 = headerH + arr.toRow * rowH + rowH * 0.5;

				const midX = (x1 + x2) / 2 + (arr.isImpossible ? -18 : 16);
				const midY = (y1 + y2) / 2;
				const d = `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`;

				const markerId: string =
					arr.color === THEME.emerald
						? "url(#arrow-emerald)"
						: arr.color === THEME.rose
							? "url(#arrow-rose)"
							: "url(#arrow-amber)";

				return (
					<g key={idx} opacity={prog}>
						{/* Soft outer glow */}
						<path
							d={d}
							fill="none"
							stroke={arr.color}
							strokeWidth={6}
							opacity={0.22 + pulse * 0.14}
							strokeLinecap="round"
						/>
						{/* Crisp curved path */}
						<path
							d={d}
							fill="none"
							stroke={arr.color}
							strokeWidth={2.6}
							strokeDasharray={arr.isImpossible ? "5 3" : undefined}
							markerEnd={markerId}
							filter="url(#glow-amber)"
						/>
						{/* Forwarding label pill */}
						<g
							transform={`translate(${midX + (arr.isImpossible ? -48 : 8)}, ${midY - 9})`}
						>
							<rect
								x={0}
								y={0}
								width={arr.label.length * 7.2 + 14}
								height={18}
								rx={5}
								fill="#FFFFFF"
								stroke={arr.color}
								strokeWidth={1.4}
							/>
							<text
								x={(arr.label.length * 7.2 + 14) / 2}
								y={12.5}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={9.5}
								fontWeight={800}
								fill={arr.color}
							>
								{arr.label}
							</text>
						</g>
					</g>
				);
			})}

			{/* Optional bottom conflict callout inside SVG */}
			{conflictNote && conflictColumn && activeCc >= conflictColumn - 0.1 && (
				<g
					opacity={interpolate(
						activeCc,
						[conflictColumn - 0.1, conflictColumn + 0.3],
						[0, 1],
						{ extrapolateLeft: "clamp", extrapolateRight: "clamp" },
					)}
				>
					<rect
						x={gridLeft + 8}
						y={headerH + rows.length * rowH + 10}
						width={gridRight - gridLeft - 16}
						height={24}
						rx={6}
						fill={THEME.roseBg}
						stroke={THEME.roseBorder}
						strokeWidth={1}
					/>
					<text
						x={(gridLeft + gridRight) / 2}
						y={headerH + rows.length * rowH + 25.5}
						textAnchor="middle"
						fontFamily={FONT_SANS}
						fontSize={11.5}
						fontWeight={700}
						fill={THEME.rose}
					>
						{conflictNote}
					</text>
				</g>
			)}
		</svg>
	);
};

// ============================================================================
// RIGHT PANEL: LIVE INSTRUCTION SNIPPET WITH REGISTER HIGHLIGHTS
// ============================================================================
interface CodeLineSpec {
	id: string;
	op: string;
	args: Array<{ text: string; role?: "prod" | "cons" | "target" | "normal" }>;
	badge?: string;
	badgeTone?: "indigo" | "amber" | "emerald" | "rose" | "sky";
	strike?: boolean;
}

const InstructionSnippetCard: React.FC<{
	title: string;
	subtitle: string;
	lines: CodeLineSpec[];
	activeRowIdx?: number;
}> = ({ title, subtitle, lines, activeRowIdx = -1 }) => {
	const getToneColors = (
		tone?: "indigo" | "amber" | "emerald" | "rose" | "sky",
	): { fg: string; bg: string; bd: string } => {
		if (tone === "rose")
			return { fg: THEME.rose, bg: THEME.roseBg, bd: THEME.roseBorder };
		if (tone === "amber")
			return { fg: THEME.amber, bg: THEME.amberBg, bd: THEME.amberBorder };
		if (tone === "emerald")
			return { fg: THEME.emerald, bg: THEME.emeraldBg, bd: THEME.emeraldBorder };
		if (tone === "sky")
			return { fg: THEME.sky, bg: THEME.skyBg, bd: THEME.skyBorder };
		return { fg: THEME.indigo, bg: THEME.indigoBg, bd: THEME.indigoBorder };
	};

	return (
		<div
			style={{
				background: THEME.card,
				border: `1px solid ${THEME.border}`,
				borderRadius: 11,
				padding: "11px 13px",
				display: "flex",
				flexDirection: "column",
				gap: 7,
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
					{title}
				</span>
				<span
					style={{
						fontSize: 10.5,
						fontWeight: 700,
						color: THEME.muted,
						fontFamily: FONT_MONO,
					}}
				>
					{subtitle}
				</span>
			</div>

			<div style={{ display: "flex", flexDirection: "column", gap: 4.5 }}>
				{lines.map((line, idx) => {
					const isActive = idx === activeRowIdx;
					const tc = getToneColors(line.badgeTone);
					return (
						<div
							key={line.id}
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								padding: "4.5px 8px",
								borderRadius: 7,
								background: line.strike
									? "rgba(255, 228, 230, 0.55)"
									: isActive
										? "#FFFFFF"
										: "#FFFFFF",
								border: `1px solid ${
									line.strike
										? THEME.roseBorder
										: isActive
											? THEME.indigoBorder
											: THEME.border
								}`,
								opacity: line.strike ? 0.72 : 1,
							}}
						>
							<div
								style={{
									display: "flex",
									alignItems: "center",
									gap: 6,
									fontFamily: FONT_MONO,
									fontSize: 11.5,
									textDecoration: line.strike ? "line-through" : "none",
									textDecorationColor: THEME.rose,
									textDecorationThickness: 2,
								}}
							>
								<span
									style={{
										fontWeight: 800,
										color: THEME.indigo,
										minWidth: 20,
									}}
								>
									{line.id}
								</span>
								<span
									style={{
										fontWeight: 800,
										color: THEME.ink,
										minWidth: 32,
									}}
								>
									{line.op}
								</span>
								<span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
									{line.args.map((arg, aIdx) => {
										let bg: string = "transparent";
										let fg: string = THEME.text;
										let bd: string = "transparent";
										if (arg.role === "prod") {
											bg = THEME.amberBg;
											fg = THEME.amber;
											bd = THEME.amberBorder;
										} else if (arg.role === "cons") {
											bg = THEME.roseBg;
											fg = THEME.rose;
											bd = THEME.roseBorder;
										} else if (arg.role === "target") {
											bg = THEME.emeraldBg;
											fg = THEME.emerald;
											bd = THEME.emeraldBorder;
										}
										const isPill = arg.role && arg.role !== "normal";
										return (
											<span
												key={aIdx}
												style={{
													background: bg,
													color: fg,
													border: isPill ? `1px solid ${bd}` : "none",
													borderRadius: isPill ? 4 : 0,
													padding: isPill ? "0 4px" : "0",
													fontWeight: isPill ? 800 : 600,
												}}
											>
												{arg.text}
											</span>
										);
									})}
								</span>
							</div>

							{line.badge && (
								<span
									style={{
										fontSize: 10,
										fontWeight: 800,
										color: tc.fg,
										background: tc.bg,
										border: `1px solid ${tc.bd}`,
										borderRadius: 5,
										padding: "1.5px 6px",
										whiteSpace: "nowrap",
									}}
								>
									{line.badge}
								</span>
							)}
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
export const CoPipelineHazardsLesson: React.FC<CoPipelineHazardsLessonProps> = ({
	lessonTitle = "408 计组 · 五段指令流水线与三大冒险",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	// Determine active chapter
	let chapterIdx = 0;
	for (let i = 0; i < CHAPTERS.length; i++) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
		}
	}
	const chapter = CHAPTERS[chapterIdx];
	const localFrame = frame - chapter.frame;

	// Chapter entrance fade
	const chapterOpacity = interpolate(localFrame, [0, 14], [0.25, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	// Per-chapter animation states
	// Ch 1: smooth CC1 -> CC9.3 sweep
	const ch1Cc = interpolate(localFrame, [10, 215], [1, 9.3], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	// Ch 2: Phase A (Conflict 0..148) vs Phase B (Harvard Split 148..285)
	const ch2Solved = localFrame >= 148;
	const ch2Cc = ch2Solved
		? interpolate(localFrame, [152, 260], [3.6, 9.2], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
			})
		: interpolate(localFrame, [8, 132], [1, 9.8], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
			});

	// Ch 3: Phase A (No Forwarding 0..118) vs Phase B (Forwarding 118..315)
	const ch3Fwd = localFrame >= 118;
	const ch3Cc = ch3Fwd
		? interpolate(localFrame, [122, 285], [2.4, 8.4], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
			})
		: interpolate(localFrame, [8, 106], [1, 9.6], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
			});

	// Ch 4: Load-Use Stall (CC1 -> CC9.2)
	const ch4Cc = interpolate(localFrame, [10, 255], [1, 9.2], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	// Ch 5: Control Hazard Branch Flush (CC1 -> CC9.2)
	const ch5Cc = interpolate(localFrame, [10, 255], [1, 9.2], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	// Left-side Space-Time Diagram configuration by chapter
	let leftTitle: string = "";
	let leftBadge: string = "";
	let leftBadgeColor: string = THEME.indigo;
	let leftBadgeBg: string = THEME.indigoBg;
	let rows: RowSpec[] = CH1_ROWS;
	let activeCc = ch1Cc;
	let arrows: ForwardArrowSpec[] = [];
	let conflictColumn: number | undefined;
	let conflictNote: string | undefined;
	let flushAtCc: number | undefined;
	let showFlushCross = false;
	let bottomCaption: string = "";

	if (chapterIdx === 0) {
		leftTitle = "五段理想流水线时空图 (k = 5, n = 5)";
		leftBadge = "无冒险 · 满载每周期完成 1 条";
		leftBadgeColor = THEME.emerald;
		leftBadgeBg = THEME.emeraldBg;
		rows = CH1_ROWS;
		activeCc = ch1Cc;
		bottomCaption =
			"CC5 时五级硬件 (IF/ID/EX/MEM/WB) 同时满载运行；9 个时钟周期完成 5 条指令，比非流水线 (25Δt) 提速 2.78×。";
	} else if (chapterIdx === 1) {
		if (!ch2Solved) {
			leftTitle = "结构冒险：冯·诺依曼单口主存冲突";
			leftBadge = "CC4 冲突 · 插入 1 周期气泡";
			leftBadgeColor = THEME.rose;
			leftBadgeBg = THEME.roseBg;
			rows = CH2_CONFLICT_ROWS;
			activeCc = ch2Cc;
			conflictColumn = 4;
			conflictNote =
				"CC4 冲突：I1(MEM 读数据) 与 I4(IF 取指令) 争用同一主存端口 → I4 停顿 1 周期！";
			bottomCaption =
				"单口存储器在同一时钟周期无法既读指令又读数据，迫使 I4 插入 Bubble (Stall)，总耗时增至 10Δt。";
		} else {
			leftTitle = "解法：哈佛结构（分离 I-Cache 与 D-Cache）";
			leftBadge = "零停顿 · 冲突已消除";
			leftBadgeColor = THEME.emerald;
			leftBadgeBg = THEME.emeraldBg;
			rows = CH2_HARVARD_ROWS;
			activeCc = ch2Cc;
			bottomCaption =
				"现代 CPU 一级缓存分离为指令缓存 (I-Cache) 与数据缓存 (D-Cache)，CC4 取指与访存并行不冲突！";
		}
	} else if (chapterIdx === 2) {
		if (!ch3Fwd) {
			leftTitle = "数据冒险 (RAW)：无旁路转发时被迫停顿";
			leftBadge = "等待 WB 写回 · 损失 2 周期";
			leftBadgeColor = THEME.rose;
			leftBadgeBg = THEME.roseBg;
			rows = CH3_NO_FWD_ROWS;
			activeCc = ch3Cc;
			conflictColumn = 3;
			conflictNote =
				"I2 需读 R1，但 I1 直到 CC5 才 WB 写回寄存器堆（前半周期写、后半周期读）→ 停顿 2 周期";
			bottomCaption =
				"不设旁路时，即使采用「前半周期写、后半周期读」寄存器堆，I2 仍须等至 CC5 译码，插入 2 个 Stall 气泡。";
		} else {
			leftTitle = "旁路转发 (Forwarding)：EX/MEM → EX 零气泡";
			leftBadge = "旁路直通 · 0 Stall";
			leftBadgeColor = THEME.emerald;
			leftBadgeBg = THEME.emeraldBg;
			rows = CH3_FWD_ROWS;
			activeCc = ch3Cc;
			arrows = [
				{
					fromRow: 0,
					fromCc: 3,
					toRow: 1,
					toCc: 4,
					label: "EX/MEM→EX (R1)",
					color: THEME.amber,
					startFrame: 150,
				},
				{
					fromRow: 0,
					fromCc: 4,
					toRow: 2,
					toCc: 5,
					label: "MEM/WB→EX (R1)",
					color: THEME.emerald,
					startFrame: 195,
				},
			];
			bottomCaption =
				"I1 在 CC3 的 EX 末已算出 R1，经 EX/MEM 流水段寄存器直接转发给 I2 的 ALU 输入端，彻底消除气泡！";
		}
	} else if (chapterIdx === 3) {
		leftTitle = "Load-Use 冒险：LW 后紧跟使用指令";
		leftBadge = "必插 1 气泡 (Stall) + MEM/WB 转发";
		leftBadgeColor = THEME.rose;
		leftBadgeBg = THEME.roseBg;
		rows = CH4_LOAD_USE_ROWS;
		activeCc = ch4Cc;
		conflictColumn = 4;
		arrows = [
			{
				fromRow: 0,
				fromCc: 4,
				toRow: 1,
				toCc: 5,
				label: "MEM/WB→EX (R1)",
				color: THEME.emerald,
				startFrame: 125,
			},
		];
		conflictNote =
			"LW 在 CC4(MEM) 末才读出 R1，不能时光倒流给 CC4(EX)！必须插入 1 个 Bubble 再经 MEM/WB→EX 转发";
		bottomCaption =
			"硬件阻塞 (Stall) 1 周期后，I2 的 EX 推迟至 CC5，此时刚好接收 I1(MEM 末) 转发的 R1；亦可用编译器指令调度消除。";
	} else {
		leftTitle = "控制冒险：BEQ 预测失败与流水线冲刷 (FLUSH ×)";
		leftBadge = "EX 判跳 · 冲刷 2 条误取指令";
		leftBadgeColor = THEME.rose;
		leftBadgeBg = THEME.roseBg;
		rows = CH5_BRANCH_ROWS;
		activeCc = ch5Cc;
		flushAtCc = 4;
		showFlushCross = true;
		conflictNote =
			"CC3(EX) 确认 BEQ 跳转成立 → CC4 冲刷误取的 I2、I3 (FLUSH ×)，从 Target 重新取指！";
		bottomCaption =
			"五段流水线若在 EX 确定分支结果，预测失败代价为 2 周期；将比较器前移至 ID 阶段可将冲刷代价降至 1 周期。";
	}

	// Completed instructions counter for Ch1
	const ch1Completed = Math.max(0, Math.min(5, Math.floor(ch1Cc - 4)));

	return (
		<AbsoluteFill
			style={{
				background: THEME.bg,
				fontFamily: FONT_SANS,
				color: THEME.ink,
				padding: "14px 20px",
				display: "flex",
				flexDirection: "column",
				gap: 10,
				boxSizing: "border-box",
			}}
		>
			{/* ================================================================ */}
			{/* BAND 1: TOP HEADER BAR                                           */}
			{/* ================================================================ */}
			<div
				style={{
					height: 44,
					flexShrink: 0,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					borderBottom: `1px solid ${THEME.border}`,
					paddingBottom: 6,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<span
						style={{
							background: THEME.indigo,
							color: "#FFFFFF",
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 800,
							padding: "3px 8px",
							borderRadius: 6,
							letterSpacing: 0.4,
						}}
					>
						408 计组
					</span>
					<span
						style={{
							fontSize: 18,
							fontWeight: 800,
							color: THEME.ink,
							letterSpacing: -0.2,
						}}
					>
						{lessonTitle}
					</span>
				</div>

				{/* 5-Stage Semantic Legend */}
				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					{(["IF", "ID", "EX", "MEM", "WB", "STALL"] as StageKind[]).map(
						(st) => {
							const s = STAGE_STYLE[st];
							return (
								<div
									key={st}
									style={{
										display: "flex",
										alignItems: "center",
										gap: 4,
										background: s.bg,
										border: `1px solid ${s.border}`,
										borderRadius: 6,
										padding: "2px 7px",
									}}
								>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 10.5,
											fontWeight: 800,
											color: s.fg,
										}}
									>
										{s.label}
									</span>
									<span
										style={{
											fontSize: 10,
											fontWeight: 700,
											color: THEME.muted,
										}}
									>
										{s.cn}
									</span>
								</div>
							);
						},
					)}
				</div>
			</div>

			{/* ================================================================ */}
			{/* BAND 2: 5-CHAPTER PROGRESS NAVIGATION BAR                        */}
			{/* ================================================================ */}
			<div
				style={{
					height: 32,
					flexShrink: 0,
					display: "flex",
					alignItems: "center",
					gap: 7,
				}}
			>
				{CHAPTERS.map((ch, idx) => {
					const isActive = idx === chapterIdx;
					const isDone = idx < chapterIdx;
					const fillPct = isDone
						? 100
						: isActive
							? Math.min(100, Math.max(0, (localFrame / ch.duration) * 100))
							: 0;

					return (
						<div
							key={ch.label}
							style={{
								flex: 1,
								height: 30,
								position: "relative",
								borderRadius: 7,
								background: isActive ? THEME.indigoBg : THEME.card,
								border: `1px solid ${
									isActive
										? THEME.indigo
										: isDone
											? THEME.indigoBorder
											: THEME.border
								}`,
								overflow: "hidden",
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								padding: "0 8px",
							}}
						>
							<div
								style={{
									position: "absolute",
									left: 0,
									bottom: 0,
									height: 3,
									width: `${fillPct}%`,
									background: isActive ? THEME.indigo : THEME.emerald,
								}}
							/>
							<span
								style={{
									fontSize: 11,
									fontWeight: isActive ? 800 : 600,
									color: isActive
										? THEME.indigo
										: isDone
											? THEME.text
											: THEME.muted,
									whiteSpace: "nowrap",
									overflow: "hidden",
									textOverflow: "ellipsis",
								}}
							>
								{ch.label}
							</span>
						</div>
					);
				})}
			</div>

			{/* ================================================================ */}
			{/* BAND 3: MAIN 2-COLUMN WORKSPACE                                  */}
			{/* ================================================================ */}
			<div
				style={{
					flex: 1,
					minHeight: 0,
					display: "flex",
					gap: 14,
					opacity: chapterOpacity,
				}}
			>
				{/* LEFT COLUMN: ANIMATED SPACE-TIME DIAGRAM */}
				<div
					style={{
						width: 760,
						flexShrink: 0,
						background: THEME.card,
						border: `1px solid ${THEME.border}`,
						borderRadius: 12,
						padding: "12px 14px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						gap: 8,
					}}
				>
					{/* Diagram Top Header */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<span
								style={{
									fontSize: 14.5,
									fontWeight: 800,
									color: THEME.ink,
								}}
							>
								{leftTitle}
							</span>
						</div>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 11,
									fontWeight: 800,
									color: THEME.indigo,
									background: "#FFFFFF",
									border: `1px solid ${THEME.indigoBorder}`,
									borderRadius: 6,
									padding: "2px 8px",
								}}
							>
								时钟: CC{Math.min(10, Math.max(1, Math.floor(activeCc)))}
							</span>
							<span
								style={{
									fontSize: 11,
									fontWeight: 800,
									color: leftBadgeColor,
									background: leftBadgeBg,
									border: `1px solid ${leftBadgeColor}40`,
									borderRadius: 6,
									padding: "2px 8px",
								}}
							>
								{leftBadge}
							</span>
						</div>
					</div>

					{/* SVG Space-Time Grid */}
					<div style={{ flex: 1, minHeight: 0 }}>
						<SpaceTimeDiagram
							rows={rows}
							activeCc={activeCc}
							localFrame={localFrame}
							fps={fps}
							arrows={arrows}
							conflictColumn={conflictColumn}
							conflictNote={conflictNote}
							flushAtCc={flushAtCc}
							showFlushCross={showFlushCross}
						/>
					</div>

					{/* Diagram Bottom Explanation Strip */}
					<div
						style={{
							background: "#FFFFFF",
							border: `1px solid ${THEME.border}`,
							borderRadius: 8,
							padding: "8px 11px",
							display: "flex",
							alignItems: "center",
							gap: 8,
						}}
					>
						<span
							style={{
								fontSize: 10.5,
								fontWeight: 800,
								color: "#FFFFFF",
								background: THEME.indigo,
								borderRadius: 5,
								padding: "2px 6px",
								flexShrink: 0,
							}}
						>
							图解
						</span>
						<span
							style={{
								fontSize: 12,
								fontWeight: 600,
								color: THEME.text,
								lineHeight: 1.4,
							}}
						>
							{bottomCaption}
						</span>
					</div>
				</div>

				{/* RIGHT COLUMN: LIVE SNIPPET + 408 FORMULAS & RESOLUTION MATRIX */}
				<div
					style={{
						flex: 1,
						minWidth: 0,
						display: "flex",
						flexDirection: "column",
						gap: 10,
					}}
				>
					{/* CHAPTER 1 RIGHT PANEL */}
					{chapterIdx === 0 && (
						<>
							<InstructionSnippetCard
								title="无依赖指令序列 (n = 5)"
								subtitle="k = 5 级流水"
								activeRowIdx={Math.min(4, Math.max(0, Math.floor(ch1Cc) - 1))}
								lines={[
									{
										id: "I1",
										op: "ADD",
										args: [{ text: "R1, R2, R3" }],
										badge: ch1Cc >= 5 ? "已完成" : "执行中",
										badgeTone: ch1Cc >= 5 ? "emerald" : "indigo",
									},
									{
										id: "I2",
										op: "SUB",
										args: [{ text: "R4, R5, R6" }],
										badge: ch1Cc >= 6 ? "已完成" : "流水重叠",
										badgeTone: ch1Cc >= 6 ? "emerald" : "sky",
									},
									{
										id: "I3",
										op: "AND",
										args: [{ text: "R7, R8, R9" }],
										badge: ch1Cc >= 7 ? "已完成" : "流水重叠",
										badgeTone: ch1Cc >= 7 ? "emerald" : "sky",
									},
									{
										id: "I4",
										op: "OR",
										args: [{ text: "R10, R11, R12" }],
										badge: ch1Cc >= 8 ? "已完成" : "流水重叠",
										badgeTone: ch1Cc >= 8 ? "emerald" : "sky",
									},
									{
										id: "I5",
										op: "XOR",
										args: [{ text: "R13, R14, R15" }],
										badge: ch1Cc >= 9 ? "已完成" : "流水重叠",
										badgeTone: ch1Cc >= 9 ? "emerald" : "sky",
									},
								]}
							/>

							{/* 408 Core Pipeline Performance Formulas */}
							<div
								style={{
									flex: 1,
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "11px 13px",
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
									<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
										408 流水线性能核心公式
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 11,
											fontWeight: 800,
											color: THEME.emerald,
											background: THEME.emeraldBg,
											padding: "2px 7px",
											borderRadius: 5,
										}}
									>
										已完成 {ch1Completed} / 5 条
									</span>
								</div>

								<div
									style={{
										display: "grid",
										gridTemplateColumns: "1fr 1fr",
										gap: 7,
									}}
								>
									{[
										{
											title: "总执行时间 T",
											formula: "T = (k + n - 1)Δt",
											val: "(5+5-1)Δt = 9Δt",
											color: THEME.indigo,
											bg: THEME.indigoBg,
										},
										{
											title: "加速比 S",
											formula: "S = nk / (k + n - 1)",
											val: "25 / 9 ≈ 2.78 (→5)",
											color: THEME.amber,
											bg: THEME.amberBg,
										},
										{
											title: "吞吐率 TP",
											formula: "TP = n / [(k+n-1)Δt]",
											val: "5 / 9Δt (极限 1/Δt)",
											color: THEME.emerald,
											bg: THEME.emeraldBg,
										},
										{
											title: "效率 E (时空面积比)",
											formula: "E = S / k = n/(k+n-1)",
											val: "5 / 9 ≈ 55.6% (→1)",
											color: THEME.violet,
											bg: THEME.violetBg,
										},
									].map((item) => (
										<div
											key={item.title}
											style={{
												background: "#FFFFFF",
												border: `1px solid ${THEME.border}`,
												borderRadius: 8,
												padding: "7px 9px",
												display: "flex",
												flexDirection: "column",
												gap: 3,
											}}
										>
											<span
												style={{
													fontSize: 10.5,
													fontWeight: 700,
													color: THEME.muted,
												}}
											>
												{item.title}
											</span>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 11.5,
													fontWeight: 800,
													color: item.color,
												}}
											>
												{item.formula}
											</span>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 10.5,
													fontWeight: 700,
													color: THEME.ink,
													background: item.bg,
													padding: "1.5px 5px",
													borderRadius: 4,
													alignSelf: "flex-start",
												}}
											>
												{item.val}
											</span>
										</div>
									))}
								</div>

								<div
									style={{
										background: "#FFFFFF",
										border: `1px solid ${THEME.borderStrong}`,
										borderRadius: 8,
										padding: "7px 10px",
										fontSize: 11.5,
										color: THEME.text,
										lineHeight: 1.45,
									}}
								>
									<strong style={{ color: THEME.indigo }}>408 必考提醒：</strong>
									时钟周期 <code style={{ fontFamily: FONT_MONO }}>Δt</code>{" "}
									取决于<strong>最慢流水段</strong>耗时 + 锁存器延迟；理想稳态{" "}
									<code style={{ fontFamily: FONT_MONO }}>CPI = 1</code>。
								</div>
							</div>
						</>
					)}

					{/* CHAPTER 2 RIGHT PANEL */}
					{chapterIdx === 1 && (
						<>
							<InstructionSnippetCard
								title="访存冲突指令片段"
								subtitle={ch2Solved ? "分离 Cache 模式" : "单口主存模式"}
								activeRowIdx={ch2Solved ? 3 : 0}
								lines={[
									{
										id: "I1",
										op: "LW",
										args: [
											{ text: "R1, 0(R2)", role: ch2Solved ? "target" : "cons" },
										],
										badge: ch2Solved ? "CC4: D-Cache" : "CC4: MEM 占主存",
										badgeTone: ch2Solved ? "emerald" : "rose",
									},
									{
										id: "I2",
										op: "ADD",
										args: [{ text: "R3, R4, R5" }],
									},
									{
										id: "I3",
										op: "OR",
										args: [{ text: "R6, R7, R8" }],
									},
									{
										id: "I4",
										op: "SUB",
										args: [
											{
												text: "R9, R10, R11",
												role: ch2Solved ? "target" : "cons",
											},
										],
										badge: ch2Solved ? "CC4: I-Cache" : "CC4: IF 被迫 Stall",
										badgeTone: ch2Solved ? "emerald" : "rose",
									},
								]}
							/>

							<div
								style={{
									flex: 1,
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "12px 13px",
									display: "flex",
									flexDirection: "column",
									justifyContent: "space-between",
									gap: 8,
								}}
							>
								<div style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									结构冒险 (Structural Hazard) 根因与解法
								</div>

								{/* Architecture Comparison Boxes */}
								<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
									<div
										style={{
											background: !ch2Solved ? THEME.roseBg : "#FFFFFF",
											border: `1.5px solid ${
												!ch2Solved ? THEME.rose : THEME.border
											}`,
											borderRadius: 9,
											padding: "9px 11px",
										}}
									>
										<div
											style={{
												display: "flex",
												justifyContent: "space-between",
												marginBottom: 4,
											}}
										>
											<span
												style={{
													fontSize: 12,
													fontWeight: 800,
													color: THEME.rose,
												}}
											>
												① 冯·诺依曼单口主存（冲突）
											</span>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 10.5,
													fontWeight: 800,
													color: THEME.rose,
												}}
											>
												+1 Stall
											</span>
										</div>
										<div
											style={{
												fontSize: 11.5,
												color: THEME.text,
												lineHeight: 1.45,
											}}
										>
											同一时钟周期内，<strong>I1 的 MEM 访存</strong>与{" "}
											<strong>I4 的 IF 取指</strong>争夺唯一存储器端口 → 必须暂停后续取指 1 周期。
										</div>
									</div>

									<div
										style={{
											background: ch2Solved ? THEME.emeraldBg : "#FFFFFF",
											border: `1.5px solid ${
												ch2Solved ? THEME.emerald : THEME.border
											}`,
											borderRadius: 9,
											padding: "9px 11px",
										}}
									>
										<div
											style={{
												display: "flex",
												justifyContent: "space-between",
												marginBottom: 4,
											}}
										>
											<span
												style={{
													fontSize: 12,
													fontWeight: 800,
													color: THEME.emerald,
												}}
											>
												② 哈佛结构：分离 I-Cache & D-Cache（最优）
											</span>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 10.5,
													fontWeight: 800,
													color: THEME.emerald,
												}}
											>
												0 Stall
											</span>
										</div>
										<div
											style={{
												fontSize: 11.5,
												color: THEME.text,
												lineHeight: 1.45,
											}}
										>
											取指走 <strong>I-Cache</strong>，读写数据走{" "}
											<strong>D-Cache</strong>；寄存器堆采用
											<strong>前半周期写、后半周期读</strong>避免写口/读口冲突。
										</div>
									</div>
								</div>

								<div
									style={{
										background: "#FFFFFF",
										border: `1px solid ${THEME.borderStrong}`,
										borderRadius: 8,
										padding: "7px 10px",
										fontSize: 11.5,
										color: THEME.text,
									}}
								>
									<strong style={{ color: THEME.indigo }}>408 考点：</strong>
									结构冒险本质是<strong>硬件资源不足</strong>，靠「资源重复配置」或「分时复用」根治。
								</div>
							</div>
						</>
					)}

					{/* CHAPTER 3 RIGHT PANEL */}
					{chapterIdx === 2 && (
						<>
							<InstructionSnippetCard
								title="数据冒险 RAW 寄存器依赖链"
								subtitle={ch3Fwd ? "旁路转发已开启" : "无旁路转发"}
								activeRowIdx={ch3Fwd ? 1 : 0}
								lines={[
									{
										id: "I1",
										op: "ADD",
										args: [
											{ text: "R1", role: "prod" },
											{ text: ", R2, R3" },
										],
										badge: "生产者 (EX 末出值)",
										badgeTone: "amber",
									},
									{
										id: "I2",
										op: "SUB",
										args: [
											{ text: "R4, " },
											{ text: "R1", role: "cons" },
											{ text: ", R5" },
										],
										badge: ch3Fwd ? "EX/MEM→EX 转发" : "RAW 停顿 2 周期",
										badgeTone: ch3Fwd ? "emerald" : "rose",
									},
									{
										id: "I3",
										op: "AND",
										args: [
											{ text: "R6, " },
											{ text: "R1", role: "cons" },
											{ text: ", R7" },
										],
										badge: ch3Fwd ? "MEM/WB→EX 转发" : "顺延推迟",
										badgeTone: ch3Fwd ? "emerald" : "sky",
									},
									{
										id: "I4",
										op: "OR",
										args: [{ text: "R8, R9, R10" }],
										badge: "无依赖",
										badgeTone: "indigo",
									},
								]}
							/>

							<div
								style={{
									flex: 1,
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "12px 13px",
									display: "flex",
									flexDirection: "column",
									justifyContent: "space-between",
									gap: 8,
								}}
							>
								<div style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									旁路转发 (Forwarding / Bypassing) 通路
								</div>

								<div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
									<div
										style={{
											background: ch3Fwd ? THEME.amberBg : "#FFFFFF",
											border: `1.5px solid ${
												ch3Fwd ? THEME.amber : THEME.border
											}`,
											borderRadius: 8,
											padding: "8px 10px",
										}}
									>
										<div
											style={{
												fontFamily: FONT_MONO,
												fontSize: 11.5,
												fontWeight: 800,
												color: THEME.amber,
												marginBottom: 3,
											}}
										>
											通路 1：EX/MEM 寄存器 → EX (ALU 输入)
										</div>
										<div style={{ fontSize: 11.5, color: THEME.text, lineHeight: 1.4 }}>
											I1 在 CC3 结束时已将新 <strong style={{ color: THEME.amber }}>R1</strong>{" "}
											存入 EX/MEM，CC4 直接送入 I2 的 ALU 多路选择器。
										</div>
									</div>

									<div
										style={{
											background: ch3Fwd ? THEME.emeraldBg : "#FFFFFF",
											border: `1.5px solid ${
												ch3Fwd ? THEME.emerald : THEME.border
											}`,
											borderRadius: 8,
											padding: "8px 10px",
										}}
									>
										<div
											style={{
												fontFamily: FONT_MONO,
												fontSize: 11.5,
												fontWeight: 800,
												color: THEME.emerald,
												marginBottom: 3,
											}}
										>
											通路 2：MEM/WB 寄存器 → EX (ALU 输入)
										</div>
										<div style={{ fontSize: 11.5, color: THEME.text, lineHeight: 1.4 }}>
											CC4 结束时新 <strong style={{ color: THEME.emerald }}>R1</strong>{" "}
											进入 MEM/WB，CC5 直接送入 I3 的 ALU，无需等待写回完成。
										</div>
									</div>
								</div>

								<div
									style={{
										background: "#FFFFFF",
										border: `1px solid ${THEME.borderStrong}`,
										borderRadius: 8,
										padding: "7px 10px",
										fontSize: 11.5,
										color: THEME.text,
										lineHeight: 1.4,
									}}
								>
									<strong style={{ color: THEME.indigo }}>408 结论：</strong>
									按序发射五段流水线仅存在 <strong>RAW (写后读)</strong>{" "}
									冒险（无 WAR/WAW）；算术类指令靠旁路转发可实现{" "}
									<strong style={{ color: THEME.emerald }}>0 气泡</strong>！
								</div>
							</div>
						</>
					)}

					{/* CHAPTER 4 RIGHT PANEL */}
					{chapterIdx === 3 && (
						<>
							<InstructionSnippetCard
								title="Load-Use 经典陷阱指令片段"
								subtitle="LW 后紧跟 ADD"
								activeRowIdx={1}
								lines={[
									{
										id: "I1",
										op: "LW",
										args: [
											{ text: "R1", role: "prod" },
											{ text: ", 0(R2)" },
										],
										badge: "MEM 末才出 R1",
										badgeTone: "emerald",
									},
									{
										id: "I2",
										op: "ADD",
										args: [
											{ text: "R3, " },
											{ text: "R1", role: "cons" },
											{ text: ", R4" },
										],
										badge: "必插 1 Stall!",
										badgeTone: "rose",
									},
									{
										id: "I3",
										op: "SUB",
										args: [{ text: "R5, R6, R7" }],
										badge: "顺延 1 周期",
										badgeTone: "sky",
									},
									{
										id: "I4",
										op: "OR",
										args: [{ text: "R8, R9, R10" }],
										badge: "顺延 1 周期",
										badgeTone: "indigo",
									},
								]}
							/>

							<div
								style={{
									flex: 1,
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "12px 13px",
									display: "flex",
									flexDirection: "column",
									justifyContent: "space-between",
									gap: 8,
								}}
							>
								<div style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									为什么有旁路转发仍必插 1 个气泡？
								</div>

								<div
									style={{
										background: THEME.roseBg,
										border: `1.5px solid ${THEME.rose}`,
										borderRadius: 9,
										padding: "9px 11px",
									}}
								>
									<div
										style={{
											fontSize: 12,
											fontWeight: 800,
											color: THEME.rose,
											marginBottom: 4,
										}}
									>
										时间悖论：数据无法「时光倒流」！
									</div>
									<div style={{ fontSize: 11.5, color: THEME.text, lineHeight: 1.45 }}>
										• <code style={{ fontFamily: FONT_MONO }}>LW R1</code> 在 CC3(EX) 只算有效地址，
										直到 <strong>CC4(MEM) 结束</strong>才从 D-Cache 读出 R1。
										<br />• 若 I2 在 CC4 执行 EX，就必须在 CC4 <strong>开始</strong>拿到 R1 → 不可能！
									</div>
								</div>

								<div
									style={{
										background: THEME.emeraldBg,
										border: `1px solid ${THEME.emeraldBorder}`,
										borderRadius: 9,
										padding: "9px 11px",
									}}
								>
									<div
										style={{
											fontSize: 12,
											fontWeight: 800,
											color: THEME.emerald,
											marginBottom: 3,
										}}
									>
										双重解法（408 高频简答/选择）
									</div>
									<div style={{ fontSize: 11.5, color: THEME.text, lineHeight: 1.45 }}>
										1. <strong>硬件阻塞 + 转发</strong>：冒险检测单元冻结 PC 与 IF/ID 1 周期（插入{" "}
										<code style={{ fontFamily: FONT_MONO }}>Bubble</code>），CC5 再走{" "}
										<code style={{ fontFamily: FONT_MONO }}>MEM/WB→EX</code>。
										<br />
										2. <strong>编译指令调度</strong>：将无关指令（如 I3）调至 LW 与 ADD 之间填补延迟槽！
									</div>
								</div>
							</div>
						</>
					)}

					{/* CHAPTER 5 RIGHT PANEL */}
					{chapterIdx === 4 && (
						<>
							<InstructionSnippetCard
								title="条件分支控制冒险 (BEQ 预测失败)"
								subtitle="静态预测不跳转"
								activeRowIdx={0}
								lines={[
									{
										id: "I1",
										op: "BEQ",
										args: [
											{ text: "R1, R2, " },
											{ text: "Target", role: "target" },
										],
										badge: "CC3 EX 判跳成立",
										badgeTone: "amber",
									},
									{
										id: "I2",
										op: "ADD",
										args: [{ text: "R3, R4, R5" }],
										badge: "FLUSH ×",
										badgeTone: "rose",
										strike: ch5Cc >= 3.85,
									},
									{
										id: "I3",
										op: "SUB",
										args: [{ text: "R6, R7, R8" }],
										badge: "FLUSH ×",
										badgeTone: "rose",
										strike: ch5Cc >= 3.85,
									},
									{
										id: "I4",
										op: "OR",
										args: [
											{ text: "Target: ", role: "target" },
											{ text: "R9, R10, R11" },
										],
										badge: "CC4 正确重取指",
										badgeTone: "emerald",
									},
								]}
							/>

							{/* 408 Formulas + Hazard Resolution Matrix */}
							<div
								style={{
									flex: 1,
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "10px 12px",
									display: "flex",
									flexDirection: "column",
									justifyContent: "space-between",
									gap: 7,
								}}
							>
								{/* Compact 408 Formula Strip */}
								<div
									style={{
										background: THEME.indigoBg,
										border: `1px solid ${THEME.indigoBorder}`,
										borderRadius: 8,
										padding: "6px 9px",
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										fontFamily: FONT_MONO,
										fontSize: 10.5,
										fontWeight: 800,
										color: THEME.indigo,
									}}
								>
									<span>T=(k+n-1)Δt</span>
									<span>S=nk/(k+n-1)</span>
									<span>E=S/k</span>
									<span>TP=n/T</span>
								</div>

								{/* Three Hazards Resolution Matrix */}
								<div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
									<div
										style={{
											fontSize: 12,
											fontWeight: 800,
											color: THEME.ink,
										}}
									>
										408 三大流水线冒险解法总表
									</div>

									<div
										style={{
											background: "#FFFFFF",
											border: `1px solid ${THEME.border}`,
											borderRadius: 8,
											overflow: "hidden",
										}}
									>
										{/* Table Header */}
										<div
											style={{
												display: "grid",
												gridTemplateColumns: "82px 92px 1fr",
												background: THEME.surface,
												borderBottom: `1px solid ${THEME.border}`,
												padding: "4.5px 8px",
												fontSize: 10.5,
												fontWeight: 800,
												color: THEME.muted,
											}}
										>
											<span>冒险类型</span>
											<span>典型诱因</span>
											<span>408 核心解决策略</span>
										</div>

										{[
											{
												type: "结构冒险",
												cause: "单口主存争用",
												sol: "分离 I-Cache/D-Cache；寄存器前半写后半读",
												color: THEME.sky,
											},
											{
												type: "数据 RAW",
												cause: "写后读依赖",
												sol: "旁路转发 (EX/MEM→EX, MEM/WB→EX) 零气泡",
												color: THEME.amber,
											},
											{
												type: "Load-Use",
												cause: "LW 后紧跟用",
												sol: "必插 1 周期 Bubble (Stall) 或编译指令调度",
												color: THEME.rose,
											},
											{
												type: "控制冒险",
												cause: "BEQ/JMP 跳转",
												sol: "分支预测 (2-bit BHT) + 失败冲刷 (Flush) + 提前判跳",
												color: THEME.violet,
											},
										].map((row, rIdx) => (
											<div
												key={row.type}
												style={{
													display: "grid",
													gridTemplateColumns: "82px 92px 1fr",
													padding: "5px 8px",
													fontSize: 10.5,
													alignItems: "center",
													borderTop:
														rIdx > 0 ? `1px solid ${THEME.border}` : "none",
												}}
											>
												<span style={{ fontWeight: 800, color: row.color }}>
													{row.type}
												</span>
												<span style={{ fontWeight: 700, color: THEME.ink }}>
													{row.cause}
												</span>
												<span
													style={{
														color: THEME.text,
														fontWeight: 600,
														lineHeight: 1.3,
													}}
												>
													{row.sol}
												</span>
											</div>
										))}
									</div>
								</div>
							</div>
						</>
					)}
				</div>
			</div>

			{/* ================================================================ */}
			{/* BAND 4: BOTTOM 408 MNEMONIC FOOTER                               */}
			{/* ================================================================ */}
			<div
				style={{
					height: 36,
					flexShrink: 0,
					background: THEME.surface,
					border: `1px solid ${THEME.border}`,
					borderRadius: 8,
					padding: "0 14px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<span
					style={{
						fontSize: 12.2,
						fontWeight: 700,
						color: THEME.text,
						whiteSpace: "nowrap",
						overflow: "hidden",
						textOverflow: "ellipsis",
					}}
				>
					{chapter.mnemonic}
				</span>
				<span
					style={{
						fontSize: 12,
						fontFamily: FONT_MONO,
						fontWeight: 700,
						color: THEME.muted,
						whiteSpace: "nowrap",
						flexShrink: 0,
						marginLeft: 12,
					}}
				>
					Aqua Blog · 408 5-Stage Pipeline
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CoPipelineHazardsLesson;
