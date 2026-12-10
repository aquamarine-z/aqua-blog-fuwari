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
export const DURATION_IN_FRAMES = 3540;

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
		duration: 690,
		description: "IF/ID/EX/MEM/WB 五级并行时空图与 408 吞吐率、加速比、效率公式",
		mnemonic:
			"408 核心公式 · 执行时间 T=(k+n-1)Δt；加速比 S=nk/(k+n-1)→k；吞吐率 TP=n/T→1/Δt",
	},
	{
		label: "02 结构冒险（访存冲突）",
		frame: 690,
		duration: 690,
		description: "单口主存下 I1(MEM) 与 I4(IF) 同周期争用内存，分离 I-Cache/D-Cache 彻底化解",
		mnemonic:
			"408 结构冒险 · 本质是硬件资源争用；解法：插入气泡(Stall)或采用哈佛结构分离 I-Cache/D-Cache",
	},
	{
		label: "03 数据冒险 RAW 与旁路转发",
		frame: 1380,
		duration: 750,
		description: "写后读 (RAW) 依赖无需等 WB 写回，通过 EX/MEM→EX 与 MEM/WB→EX 旁路转发零停顿",
		mnemonic:
			"408 旁路转发 · 算术指令 R1 在 EX 末已算完，EX/MEM→EX 定向直通可完全消除常规 RAW 气泡",
	},
	{
		label: "04 Load-Use 必插气泡 (Stall)",
		frame: 2130,
		duration: 690,
		description: "LW 数据直到 MEM 末才就绪，紧随 ADD 即使有旁路转发也必插 1 周期气泡（或编译重排）",
		mnemonic:
			"408 必考陷阱 · Load-Use 冒险转发也救不了！必插 1 个 Stall 气泡，或靠编译器指令调度填补空隙",
	},
	{
		label: "05 控制冒险冲刷与 408 公式",
		frame: 2820,
		duration: 720,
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
type ToneKind = "indigo" | "amber" | "emerald" | "rose" | "sky";
type BeatPhase = "explain" | "animate" | "hold";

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

function getTonePalette(tone: ToneKind): {
	fg: string;
	bg: string;
	bd: string;
} {
	if (tone === "rose")
		return { fg: THEME.rose, bg: THEME.roseBg, bd: THEME.roseBorder };
	if (tone === "amber")
		return { fg: THEME.amber, bg: THEME.amberBg, bd: THEME.amberBorder };
	if (tone === "emerald")
		return { fg: THEME.emerald, bg: THEME.emeraldBg, bd: THEME.emeraldBorder };
	if (tone === "sky")
		return { fg: THEME.sky, bg: THEME.skyBg, bd: THEME.skyBorder };
	return { fg: THEME.indigo, bg: THEME.indigoBg, bd: THEME.indigoBorder };
}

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
	revealProgress: number; // 0..1 animated draw progress
	previewHalo?: boolean; // Beat 1 pulsing dashed preview before animating
	isImpossible?: boolean;
}

interface FocusTarget {
	row: number; // 0-based row index
	cc: number; // 1-based clock cycle column (1..10)
	color: string;
	label?: string;
	labelPos?: "right" | "top" | "bottom" | "left";
}

interface CycleStepSpec {
	id: string;
	duration: number; // total frames for this 3-beat step
	prevCc: number; // clock cycle held during Beat 1 (Explain First)
	cc: number; // primary clock cycle being demonstrated
	targetEndCc?: number; // final clock cycle at end of Beat 2 (defaults to cc)
	phaseTag: string; // e.g. "CC1 · 取指启动"
	explainPrompt: string; // Beat 1+ readable Chinese callout
	holdStatus: string; // Beat 3 crisp summary status badge
	holdTone: ToneKind;
	focusTargets: FocusTarget[];
	focusArrowIdx?: number; // index into chapter's forwarding arrows
	activeCodeRow?: number;
}

interface ResolvedStepState {
	step: CycleStepSpec;
	stepIdx: number;
	stepLocalFrame: number;
	beat: BeatPhase;
	beatProgress: number;
	activeCc: number;
	stepCount: number;
}

function resolveStepTimeline(
	steps: CycleStepSpec[],
	localFrame: number,
): ResolvedStepState {
	let acc = 0;
	let stepIdx = steps.length - 1;
	let stepLocalFrame = steps[steps.length - 1].duration - 1;

	for (let i = 0; i < steps.length; i++) {
		const dur = steps[i].duration;
		if (localFrame < acc + dur) {
			stepIdx = i;
			stepLocalFrame = Math.max(0, localFrame - acc);
			break;
		}
		acc += dur;
	}

	const step = steps[stepIdx];
	const explainEnd = Math.round(step.duration * 0.35);
	const animateEnd = Math.round(step.duration * 0.75);
	const targetCc = step.targetEndCc ?? step.cc;

	let beat: BeatPhase;
	let beatProgress: number;
	let activeCc: number;

	if (stepLocalFrame < explainEnd) {
		beat = "explain";
		beatProgress = explainEnd > 0 ? stepLocalFrame / explainEnd : 1;
		activeCc = step.prevCc;
	} else if (stepLocalFrame < animateEnd) {
		beat = "animate";
		beatProgress =
			animateEnd > explainEnd
				? (stepLocalFrame - explainEnd) / (animateEnd - explainEnd)
				: 1;
		const eased = Easing.inOut(Easing.cubic)(
			Math.min(1, Math.max(0, beatProgress)),
		);
		activeCc = step.prevCc + (targetCc - step.prevCc) * eased;
	} else {
		beat = "hold";
		const holdDur = Math.max(1, step.duration - animateEnd);
		beatProgress = Math.min(1, (stepLocalFrame - animateEnd) / holdDur);
		activeCc = targetCc;
	}

	return {
		step,
		stepIdx,
		stepLocalFrame,
		beat,
		beatProgress,
		activeCc,
		stepCount: steps.length,
	};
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
// 3-BEAT STEP TIMELINES FOR EACH CHAPTER (EXPLAIN FIRST -> ANIMATE -> PAUSE)
// ============================================================================

// Ch 1: 690 frames total
const CH1_STEPS: CycleStepSpec[] = [
	{
		id: "ch1-cc1",
		duration: 105,
		prevCc: 0,
		cc: 1,
		phaseTag: "CC1 · 取指启动",
		explainPrompt:
			"📖 本周期要点：I1 进入 IF（取指）阶段，按 PC 从指令存储器取出 ADD 指令，流水线正式启动。",
		holdStatus: "✅ IF 取指完成 · I1 锁存进 IF/ID",
		holdTone: "indigo",
		activeCodeRow: 0,
		focusTargets: [
			{ row: 0, cc: 1, color: THEME.indigo, label: "I1 取指 IF", labelPos: "right" },
		],
	},
	{
		id: "ch1-cc2",
		duration: 105,
		prevCc: 1,
		cc: 2,
		phaseTag: "CC2 · 译码 + 重叠取指",
		explainPrompt:
			"📖 本周期要点：I1 推进至 ID（译码并读 R2/R3），同时 I2 进入 IF 取指——两条指令首次并行重叠！",
		holdStatus: "✅ 2 级并行 · I1(ID) 与 I2(IF) 同步推进",
		holdTone: "sky",
		activeCodeRow: 1,
		focusTargets: [
			{ row: 0, cc: 2, color: THEME.sky, label: "I1 译码 ID", labelPos: "right" },
			{ row: 1, cc: 2, color: THEME.indigo, label: "I2 取指 IF", labelPos: "right" },
		],
	},
	{
		id: "ch1-cc3",
		duration: 105,
		prevCc: 2,
		cc: 3,
		phaseTag: "CC3 · ALU 执行登场",
		explainPrompt:
			"📖 本周期要点：I1 进入 EX（ALU 算术运算），I2 译码、I3 取指，三条指令同时占用不同硬件部件。",
		holdStatus: "✅ 3 级并行 · ALU 首次投入运算",
		holdTone: "amber",
		activeCodeRow: 2,
		focusTargets: [
			{ row: 0, cc: 3, color: THEME.amber, label: "I1 执行 EX", labelPos: "right" },
			{ row: 2, cc: 3, color: THEME.indigo, label: "I3 入列 IF", labelPos: "right" },
		],
	},
	{
		id: "ch1-cc4",
		duration: 105,
		prevCc: 3,
		cc: 4,
		phaseTag: "CC4 · 访存阶段推进",
		explainPrompt:
			"📖 本周期要点：I1 进入 MEM（访存段），I2 执行、I3 译码、I4 取指，5 级流水线已填满 4 级。",
		holdStatus: "✅ 4 级并行 · 距满载仅差最后 1 拍",
		holdTone: "emerald",
		activeCodeRow: 3,
		focusTargets: [
			{ row: 0, cc: 4, color: THEME.emerald, label: "I1 访存 MEM", labelPos: "right" },
			{ row: 3, cc: 4, color: THEME.indigo, label: "I4 取指 IF", labelPos: "right" },
		],
	},
	{
		id: "ch1-cc5",
		duration: 125,
		prevCc: 4,
		cc: 5,
		phaseTag: "CC5 · 首条写回 & 五级满载",
		explainPrompt:
			"📖 本周期要点：I1 进入 WB 写回结果（首条完成），同时 I5 入列 IF——IF/ID/EX/MEM/WB 五级全部满载！",
		holdStatus: "✅ 5 级满载稳态 · 此后每 1Δt 完成 1 条指令",
		holdTone: "emerald",
		activeCodeRow: 4,
		focusTargets: [
			{ row: 0, cc: 5, color: THEME.violet, label: "I1 写回完成!", labelPos: "right" },
			{ row: 4, cc: 5, color: THEME.indigo, label: "I5 满载入列", labelPos: "right" },
		],
	},
	{
		id: "ch1-drain",
		duration: 145,
		prevCc: 5,
		cc: 6,
		targetEndCc: 9,
		phaseTag: "CC6→CC9 · 稳态排空与公式结算",
		explainPrompt:
			"📖 本周期要点：稳态排空阶段（CC6→CC9），每拍稳定写回 1 条指令；5 条共耗 T=(5+5-1)Δt=9Δt！",
		holdStatus: "✅ 全部 5 条完成 · T=9Δt, 加速比 S=2.78×",
		holdTone: "emerald",
		activeCodeRow: 4,
		focusTargets: [
			{ row: 1, cc: 6, color: THEME.violet, label: "每拍写回 1 条", labelPos: "right" },
			{ row: 4, cc: 9, color: THEME.emerald, label: "CC9 结束", labelPos: "left" },
		],
	},
];

// Ch 2: 690 frames total (Phase A: 0..390f, Phase B: 390..690f)
const CH2_PHASE_B_START = 390;

const CH2_PHASE_A_STEPS: CycleStepSpec[] = [
	{
		id: "ch2a-prep",
		duration: 120,
		prevCc: 0,
		cc: 3,
		phaseTag: "CC1→CC3 · 单口主存正常推进",
		explainPrompt:
			"📖 本周期要点：冯·诺依曼单口主存下，CC1→CC3 正常推进，I1(LW) 在 EX 算完访存地址，下拍将读主存。",
		holdStatus: "✅ CC3 就绪 · I1 即将进入 MEM 访存",
		holdTone: "amber",
		activeCodeRow: 0,
		focusTargets: [
			{ row: 0, cc: 3, color: THEME.amber, label: "LW 算完地址", labelPos: "right" },
		],
	},
	{
		id: "ch2a-conflict",
		duration: 150,
		prevCc: 3,
		cc: 4,
		phaseTag: "CC4 · 访存结构冲突爆发!",
		explainPrompt:
			"📖 本周期要点：CC4 爆发结构冒险！I1(MEM) 占用唯一主存端口读数据，导致 I4(IF) 无法取指，被迫插入 1 气泡！",
		holdStatus: "⚠️ 访存冲突生效 · I4 插入 Bubble 停顿 1Δt",
		holdTone: "rose",
		activeCodeRow: 3,
		focusTargets: [
			{ row: 0, cc: 4, color: THEME.rose, label: "MEM 占主存!", labelPos: "right" },
			{ row: 3, cc: 4, color: THEME.rose, label: "IF 受阻→Stall", labelPos: "right" },
		],
	},
	{
		id: "ch2a-drain",
		duration: 120,
		prevCc: 4,
		cc: 5,
		targetEndCc: 10,
		phaseTag: "CC5→CC10 · I4 顺延取指与完工",
		explainPrompt:
			"📖 本周期要点：CC5 主存释放后 I4 才重新取指，后续 I5 同步后移 1 拍，总耗时由 9Δt 拉长至 10Δt。",
		holdStatus: "⚠️ 单口主存完工 · 总耗时 10Δt (+1 气泡)",
		holdTone: "rose",
		activeCodeRow: 3,
		focusTargets: [
			{ row: 3, cc: 5, color: THEME.indigo, label: "I4 延后取指", labelPos: "right" },
		],
	},
];

const CH2_PHASE_B_STEPS: CycleStepSpec[] = [
	{
		id: "ch2b-harvard",
		duration: 165,
		prevCc: 3,
		cc: 4,
		phaseTag: "CC4 · 哈佛结构分离 I/D-Cache",
		explainPrompt:
			"📖 本周期要点：切换哈佛结构（分离 I-Cache 与 D-Cache）！CC4 时 I1 读 D-Cache、I4 读 I-Cache，彻底并行不冲突！",
		holdStatus: "✅ 冲突已消除 · D-Cache 与 I-Cache 同步工作",
		holdTone: "emerald",
		activeCodeRow: 3,
		focusTargets: [
			{ row: 0, cc: 4, color: THEME.emerald, label: "走 D-Cache", labelPos: "right" },
			{ row: 3, cc: 4, color: THEME.emerald, label: "走 I-Cache", labelPos: "right" },
		],
	},
	{
		id: "ch2b-drain",
		duration: 135,
		prevCc: 4,
		cc: 5,
		targetEndCc: 9,
		phaseTag: "CC5→CC9 · 零气泡恢复 9Δt",
		explainPrompt:
			"📖 本周期要点：后续指令无缝衔接，5 条指令恢复理想总耗时 9Δt，结构冒险实现 0 Stall 根治！",
		holdStatus: "✅ 哈佛结构完工 · 总耗时 9Δt (0 气泡)",
		holdTone: "emerald",
		activeCodeRow: 3,
		focusTargets: [
			{ row: 4, cc: 5, color: THEME.indigo, label: "I5 准时入列", labelPos: "right" },
			{ row: 4, cc: 9, color: THEME.emerald, label: "CC9 完工", labelPos: "left" },
		],
	},
];

// Ch 3: 750 frames total (Phase A: 0..330f, Phase B: 330..750f)
const CH3_PHASE_B_START = 330;

const CH3_PHASE_A_STEPS: CycleStepSpec[] = [
	{
		id: "ch3a-start",
		duration: 90,
		prevCc: 0,
		cc: 2,
		phaseTag: "CC1→CC2 · RAW 数据依赖出现",
		explainPrompt:
			"📖 本周期要点：I1(ADD) 将修改 R1，紧随其后的 I2(SUB) 与 I3(AND) 都要读取 R1——构成写后读 (RAW) 冒险！",
		holdStatus: "⚠️ RAW 依赖就绪 · 无转发将无法提前读 R1",
		holdTone: "amber",
		activeCodeRow: 0,
		focusTargets: [
			{ row: 0, cc: 2, color: THEME.amber, label: "I1 译码(写R1)", labelPos: "right" },
			{ row: 1, cc: 2, color: THEME.rose, label: "I2 取指(读R1)", labelPos: "right" },
		],
	},
	{
		id: "ch3a-stalls",
		duration: 130,
		prevCc: 2,
		cc: 3,
		targetEndCc: 4,
		phaseTag: "CC3→CC4 · 无转发被迫连插 2 气泡",
		explainPrompt:
			"📖 本周期要点：无旁路转发时，尽管 I1 在 CC3(EX) 已算出 R1，但尚未写回寄存器堆，I2 被迫连插 2 个 Stall 气泡！",
		holdStatus: "⚠️ 停顿 2 周期 · 等待 I1 走到 CC5 写回",
		holdTone: "rose",
		activeCodeRow: 1,
		focusTargets: [
			{ row: 0, cc: 3, color: THEME.amber, label: "已算完但未写回", labelPos: "right" },
			{ row: 1, cc: 3, color: THEME.rose, label: "气泡×2", labelPos: "top" },
			{ row: 1, cc: 4, color: THEME.rose },
		],
	},
	{
		id: "ch3a-wb",
		duration: 110,
		prevCc: 4,
		cc: 5,
		targetEndCc: 10,
		phaseTag: "CC5→CC10 · WB 写回后恢复执行",
		explainPrompt:
			"📖 本周期要点：直到 CC5（前半周期 WB 写 R1、后半周期 ID 读 R1），I2 才得以译码，4 条指令共耗 10Δt。",
		holdStatus: "⚠️ 无转发完工 · 总耗时 10Δt (损失 2 拍)",
		holdTone: "rose",
		activeCodeRow: 1,
		focusTargets: [
			{ row: 0, cc: 5, color: THEME.violet, label: "前半周期写 R1", labelPos: "right" },
			{ row: 1, cc: 5, color: THEME.sky, label: "后半周期读 R1", labelPos: "right" },
		],
	},
];

const CH3_PHASE_B_STEPS: CycleStepSpec[] = [
	{
		id: "ch3b-ex",
		duration: 110,
		prevCc: 2,
		cc: 3,
		phaseTag: "CC3 · 旁路开启，EX 末锁存新 R1",
		explainPrompt:
			"📖 本周期要点：开启旁路转发！I1 在 CC3(EX) 结束时已算出新 R1 并锁存于 EX/MEM 段间寄存器，I2 正常译码不停顿！",
		holdStatus: "✅ EX/MEM 已锁存新 R1 · 准备直通转发",
		holdTone: "amber",
		activeCodeRow: 0,
		focusTargets: [
			{ row: 0, cc: 3, color: THEME.amber, label: "EX/MEM 锁存 R1", labelPos: "right" },
			{ row: 1, cc: 3, color: THEME.sky, label: "I2 正常 ID", labelPos: "right" },
		],
	},
	{
		id: "ch3b-fwd1",
		duration: 155,
		prevCc: 3,
		cc: 4,
		phaseTag: "CC4 · 旁路通路 1：EX/MEM → EX",
		explainPrompt:
			"📖 本周期要点：CC4 触发「EX/MEM → EX」旁路！将新 R1 直接旁路送入 I2 的 ALU 输入端，实现 0 气泡执行！",
		holdStatus: "✅ EX/MEM→EX 转发成功 · I2 零停顿执行",
		holdTone: "amber",
		activeCodeRow: 1,
		focusArrowIdx: 0,
		focusTargets: [
			{ row: 0, cc: 3, color: THEME.amber, label: "转发源", labelPos: "bottom" },
			{ row: 1, cc: 4, color: THEME.amber, label: "I2 ALU 收转发!", labelPos: "right" },
		],
	},
	{
		id: "ch3b-fwd2",
		duration: 155,
		prevCc: 4,
		cc: 5,
		targetEndCc: 8,
		phaseTag: "CC5→CC8 · 旁路通路 2：MEM/WB → EX",
		explainPrompt:
			"📖 本周期要点：CC5 触发「MEM/WB → EX」旁路，将 R1 直通给 I3 的 ALU；4 条指令仅 8Δt 零停顿完工！",
		holdStatus: "✅ 旁路转发完工 · 总耗时 8Δt (省去 2 气泡)",
		holdTone: "emerald",
		activeCodeRow: 2,
		focusArrowIdx: 1,
		focusTargets: [
			{ row: 0, cc: 4, color: THEME.emerald, label: "MEM/WB 源", labelPos: "right" },
			{ row: 2, cc: 5, color: THEME.emerald, label: "I3 ALU 收转发!", labelPos: "right" },
		],
	},
];

// Ch 4: 690 frames total
const CH4_STEPS: CycleStepSpec[] = [
	{
		id: "ch4-start",
		duration: 105,
		prevCc: 0,
		cc: 2,
		phaseTag: "CC1→CC2 · Load-Use 经典组合登场",
		explainPrompt:
			"📖 本周期要点：408 必考 Load-Use 陷阱！I1 为取数指令 LW R1，紧随其后的 I2(ADD) 立刻要以 R1 为操作数。",
		holdStatus: "✅ CC2 完成 · 下拍 I1 进入 EX 算地址",
		holdTone: "indigo",
		activeCodeRow: 0,
		focusTargets: [
			{ row: 0, cc: 2, color: THEME.sky, label: "LW 译码", labelPos: "right" },
			{ row: 1, cc: 2, color: THEME.rose, label: "ADD 紧跟取指", labelPos: "right" },
		],
	},
	{
		id: "ch4-ex",
		duration: 125,
		prevCc: 2,
		cc: 3,
		phaseTag: "CC3 · 关键：LW 的 EX 只算地址!",
		explainPrompt:
			"📖 本周期要点：注意看！LW 在 CC3(EX) 仅计算有效地址 0+R2，此时 R1 的真正数据还未从内存读出！",
		holdStatus: "⚠️ 冒险检测单元报警 · CC4 无法直接转发",
		holdTone: "amber",
		activeCodeRow: 1,
		focusTargets: [
			{ row: 0, cc: 3, color: THEME.amber, label: "EX 只算地址!", labelPos: "right" },
			{ row: 1, cc: 3, color: THEME.rose, label: "I2 译码检出冲突", labelPos: "right" },
		],
	},
	{
		id: "ch4-stall",
		duration: 165,
		prevCc: 3,
		cc: 4,
		phaseTag: "CC4 · 时间悖论 → 必插 1 气泡!",
		explainPrompt:
			"📖 本周期要点：数据不能「时光倒流」！LW 到 CC4(MEM) 末才读出 R1，硬件必冻结 PC 并在 I2 插入 1 个 Bubble！",
		holdStatus: "⚠️ 1 周期气泡生效 · I1(MEM) 末已读出 R1",
		holdTone: "rose",
		activeCodeRow: 1,
		focusTargets: [
			{ row: 0, cc: 4, color: THEME.emerald, label: "MEM 末读出 R1", labelPos: "right" },
			{ row: 1, cc: 4, color: THEME.rose, label: "必插 1 Bubble!", labelPos: "right" },
		],
	},
	{
		id: "ch4-fwd",
		duration: 160,
		prevCc: 4,
		cc: 5,
		phaseTag: "CC5 · MEM/WB → EX 旁路转发救场",
		explainPrompt:
			"📖 本周期要点：停顿 1 拍后，CC5 启动「MEM/WB → EX」转发，把刚读出的 R1 精准送入 I2 的 ALU，I3/I4 恢复推进！",
		holdStatus: "✅ MEM/WB→EX 转发成功 · 流水恢复畅通",
		holdTone: "emerald",
		activeCodeRow: 1,
		focusArrowIdx: 0,
		focusTargets: [
			{ row: 0, cc: 4, color: THEME.emerald },
			{ row: 1, cc: 5, color: THEME.emerald, label: "I2 收转发执行!", labelPos: "right" },
		],
	},
	{
		id: "ch4-drain",
		duration: 135,
		prevCc: 5,
		cc: 6,
		targetEndCc: 9,
		phaseTag: "CC6→CC9 · 完工与编译调度解法",
		explainPrompt:
			"📖 本周期要点：后续顺畅完工（共 9Δt）。若编译器将无关指令 I3 调至 LW 与 ADD 之间，可彻底消除这 1 个气泡！",
		holdStatus: "✅ Load-Use 总结 · 硬件 1 Stall / 调度 0 Stall",
		holdTone: "emerald",
		activeCodeRow: 2,
		focusTargets: [
			{ row: 3, cc: 9, color: THEME.violet, label: "CC9 完工", labelPos: "left" },
		],
	},
];

// Ch 5: 720 frames total
const CH5_STEPS: CycleStepSpec[] = [
	{
		id: "ch5-start",
		duration: 115,
		prevCc: 0,
		cc: 2,
		phaseTag: "CC1→CC2 · 静态预测「不跳转」",
		explainPrompt:
			"📖 本周期要点：控制冒险登场！CC2 时 BEQ 尚未判定是否跳转，CPU 静态预测不跳转，继续顺序预取 I2(ADD)。",
		holdStatus: "✅ CC2 预取 I2 · 分支结果尚未揭晓",
		holdTone: "sky",
		activeCodeRow: 0,
		focusTargets: [
			{ row: 0, cc: 2, color: THEME.sky, label: "BEQ 译码", labelPos: "right" },
			{ row: 1, cc: 2, color: THEME.indigo, label: "顺序预取 I2", labelPos: "right" },
		],
	},
	{
		id: "ch5-branch",
		duration: 150,
		prevCc: 2,
		cc: 3,
		phaseTag: "CC3 · EX 阶段确认跳转成立!",
		explainPrompt:
			"📖 本周期要点：CC3 时 BEQ 在 EX 比较 R1==R2，确认跳转成立！但此时 I2(ID) 与 I3(IF) 已被错误取入流水线！",
		holdStatus: "⚠️ 分支预测失败 · 须冲刷 2 条误取指令",
		holdTone: "amber",
		activeCodeRow: 0,
		focusTargets: [
			{ row: 0, cc: 3, color: THEME.amber, label: "EX 判跳成立!", labelPos: "right" },
			{ row: 1, cc: 3, color: THEME.rose, label: "误取 I2", labelPos: "right" },
			{ row: 2, cc: 3, color: THEME.rose, label: "误取 I3", labelPos: "right" },
		],
	},
	{
		id: "ch5-flush",
		duration: 170,
		prevCc: 3,
		cc: 4,
		phaseTag: "CC4 · FLUSH × 冲刷 + 重取 Target",
		explainPrompt:
			"📖 本周期要点：CC4 触发冲刷！清除 I2、I3 的流水段内容（打叉 FLUSH ×），PC 跳转至 Target 重新取指 I4！",
		holdStatus: "✅ 冲刷完成 · 损失 2 周期，Target 已入列",
		holdTone: "rose",
		activeCodeRow: 3,
		focusTargets: [
			{ row: 1, cc: 4, color: THEME.rose, label: "FLUSH ×", labelPos: "right" },
			{ row: 2, cc: 4, color: THEME.rose, label: "FLUSH ×", labelPos: "right" },
			{ row: 3, cc: 4, color: THEME.emerald, label: "Target 重取指!", labelPos: "right" },
		],
	},
	{
		id: "ch5-drain",
		duration: 145,
		prevCc: 4,
		cc: 5,
		targetEndCc: 9,
		phaseTag: "CC5→CC9 · 目标路径顺畅推进",
		explainPrompt:
			"📖 本周期要点：CC5→CC9 沿正确目标路径执行。若把分支比较器前移至 ID 阶段，冲刷代价可从 2 拍降至 1 拍！",
		holdStatus: "✅ 目标路径完工 · 分支代价 2Δt",
		holdTone: "emerald",
		activeCodeRow: 3,
		focusTargets: [
			{ row: 3, cc: 8, color: THEME.violet, label: "Target 写回", labelPos: "right" },
		],
	},
	{
		id: "ch5-summary",
		duration: 140,
		prevCc: 9,
		cc: 9,
		phaseTag: "408 终极复盘 · 公式与三大冒险总表",
		explainPrompt:
			"📖 本周期要点：对照右侧 408 公式与解法总表复习：结构靠分 Cache，RAW 靠转发，Load-Use 必插 1 气泡，分支靠预测与冲刷！",
		holdStatus: "🎓 全课复盘就绪 · 408 流水线核心考点全掌握",
		holdTone: "indigo",
		activeCodeRow: -1,
		focusTargets: [],
	},
];

// ============================================================================
// SPACE-TIME DIAGRAM COMPONENT (SVG) WITH PULSING FOCUS HALOS
// ============================================================================
interface SpaceTimeDiagramProps {
	rows: RowSpec[];
	activeCc: number; // floating-point clock cycle (0 .. 10)
	localFrame: number;
	arrows?: ForwardArrowSpec[];
	focusTargets?: FocusTarget[];
	beat: BeatPhase;
	beatProgress: number;
	conflictColumn?: number;
	conflictNote?: string;
	flushAtCc?: number;
	showFlushCross?: boolean;
}

const SpaceTimeDiagram: React.FC<SpaceTimeDiagramProps> = ({
	rows,
	activeCc,
	localFrame,
	arrows = [],
	focusTargets = [],
	beat,
	beatProgress,
	conflictColumn,
	conflictNote,
	flushAtCc,
	showFlushCross = false,
}) => {
	const W = 728;
	const H = 352;
	const labelColW = 158;
	const numCols = 10;
	const gridLeft = labelColW + 8;
	const gridRight = W - 12;
	const colW = (gridRight - gridLeft) / numCols; // ~55px per CC
	const headerH = 38;
	const rowH = rows.length <= 4 ? 65 : 53;
	const cellPadX = 3.5;
	const cellPadY = rows.length <= 4 ? 10 : 6.5;

	const showCursor = activeCc >= 0.25;
	const clampedCc = Math.max(1, Math.min(numCols + 0.35, activeCc));
	const cursorX = gridLeft + (clampedCc - 1) * colW + colW * 0.5;
	const currentIntCc = showCursor
		? Math.min(numCols, Math.max(1, Math.floor(clampedCc + 0.05)))
		: 0;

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
				const isFocusedCol =
					beat === "explain" && focusTargets.some((t) => t.cc === cc);
				const isConflictCol = conflictColumn === cc && activeCc >= cc - 0.1;
				const isFlushCol = flushAtCc === cc && activeCc >= cc - 0.1;

				let colFill: string = idx % 2 === 0 ? "#FFFFFF" : "#FAFCFF";
				if (isConflictCol) colFill = "rgba(225, 29, 72, 0.08)";
				else if (isFlushCol) colFill = "rgba(225, 29, 72, 0.06)";
				else if (isFocusedCol) colFill = "rgba(79, 70, 229, 0.055)";
				else if (isCurrent) colFill = "rgba(79, 70, 229, 0.045)";

				let headerColor: string = THEME.muted;
				if (isConflictCol || isFlushCol) headerColor = THEME.rose;
				else if (isFocusedCol || isCurrent) headerColor = THEME.indigo;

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
									: isFocusedCol || isCurrent
										? THEME.indigoBg
										: THEME.surface
							}
							stroke={
								isConflictCol || isFlushCol
									? THEME.roseBorder
									: isFocusedCol || isCurrent
										? THEME.indigo
										: THEME.border
							}
							strokeWidth={isFocusedCol ? 1.6 : 1}
							strokeDasharray={isFocusedCol ? "3 2" : undefined}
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
							y={y + 5}
							width={labelColW - 4}
							height={rowH - 10}
							rx={7}
							fill={THEME.card}
							stroke={THEME.border}
							strokeWidth={1}
						/>
						<text
							x={12}
							y={y + (rowH <= 56 ? 22 : 26)}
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
									y={y + (rowH <= 56 ? 10 : 14)}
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
									y={y + (rowH <= 56 ? 20.5 : 24.5)}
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
							y={y + (rowH <= 56 ? 39 : 45)}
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
					// Clean boundary: at activeCc = k, CC(k) is 100% settled while CC(k+1) is 0% (hidden during Beat 1)
					const appearProgress = interpolate(
						activeCc,
						[cell.cc - 0.7, cell.cc - 0.05],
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
						Boolean(cell.crossed) &&
						showFlushCross &&
						activeCc >= (flushAtCc ?? 4) - 0.7;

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
								[(flushAtCc ?? 4) - 0.7, (flushAtCc ?? 4) - 0.08],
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
			{showCursor && (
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
			)}

			{/* Glowing Curved Forwarding Arrows (with Beat-1 Dashed Preview Halo) */}
			{arrows.map((arr, idx) => {
				const showPreview = Boolean(arr.previewHalo);
				if (arr.revealProgress <= 0.01 && !showPreview) return null;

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

				// Beat 1 preview: pulsing dashed guide path before firing
				if (showPreview && arr.revealProgress <= 0.01) {
					return (
						<g key={`preview-${idx}`} opacity={0.75 + pulse * 0.25}>
							<path
								d={d}
								fill="none"
								stroke={arr.color}
								strokeWidth={2.5}
								strokeDasharray="6 4"
								strokeDashoffset={-localFrame * 0.8}
								markerEnd={markerId}
							/>
							<circle cx={x1} cy={y1} r={4.5} fill={arr.color} />
						</g>
					);
				}

				const prog = arr.revealProgress;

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

			{/* BEAT 1 & BEAT 2: PULSING DASHED FOCUS CIRCLES / HALOS */}
			{focusTargets.length > 0 && beat !== "hold" && (
				<g>
					{focusTargets.map((target, tIdx) => {
						if (target.row < 0 || target.row >= rows.length) return null;
						const rowTop = headerH + target.row * rowH;
						const x = gridLeft + (target.cc - 1) * colW + cellPadX;
						const y = rowTop + cellPadY;
						const w = colW - cellPadX * 2;
						const h = rowH - cellPadY * 2;

						const haloOpacity =
							beat === "explain"
								? interpolate(beatProgress, [0, 0.18], [0, 1], {
										extrapolateLeft: "clamp",
										extrapolateRight: "clamp",
									})
								: interpolate(beatProgress, [0, 1], [0.72, 0.12], {
										extrapolateLeft: "clamp",
										extrapolateRight: "clamp",
									});

						const isNotYetRevealed = activeCc < target.cc - 0.45;
						const pos = target.labelPos ?? "right";
						const labelText = target.label ?? "";
						// Estimate Chinese/ASCII pill width accurately
						const pillW = Math.max(46, labelText.length * 9.5 + 14);
						const pillH = 18;

						let pillX = x + w + 7;
						let pillY = y + h / 2 - pillH / 2;
						if (pos === "left") {
							pillX = x - pillW - 7;
							pillY = y + h / 2 - pillH / 2;
						} else if (pos === "top") {
							pillX = x + w / 2 - pillW / 2;
							pillY = y - pillH - 6;
						} else if (pos === "bottom") {
							pillX = x + w / 2 - pillW / 2;
							pillY = y + h + 6;
						}
						// Clamp pill inside SVG horizontal bounds
						pillX = Math.max(gridLeft + 2, Math.min(gridRight - pillW - 2, pillX));

						return (
							<g key={`focus-${tIdx}`} opacity={haloOpacity}>
								{/* Soft ghost fill inside upcoming empty slot during Beat 1 */}
								{beat === "explain" && isNotYetRevealed && (
									<rect
										x={x}
										y={y}
										width={w}
										height={h}
										rx={7}
										fill={target.color}
										fillOpacity={0.09 + pulse * 0.08}
									/>
								)}
								{/* Soft outer glow halo */}
								<rect
									x={x - 5}
									y={y - 5}
									width={w + 10}
									height={h + 10}
									rx={11}
									fill="none"
									stroke={target.color}
									strokeWidth={6}
									opacity={0.14 + pulse * 0.12}
								/>
								{/* Pulsing dashed focus ring (marching ants) */}
								<rect
									x={x - 4.5}
									y={y - 4.5}
									width={w + 9}
									height={h + 9}
									rx={10.5}
									fill="none"
									stroke={target.color}
									strokeWidth={2.3 + pulse * 0.7}
									strokeDasharray="6 3.5"
									strokeDashoffset={-localFrame * 0.75}
								/>
								{/* Floating focus label pill during Beat 1 */}
								{beat === "explain" && labelText && (
									<g transform={`translate(${pillX}, ${pillY})`}>
										<rect
											x={0}
											y={0}
											width={pillW}
											height={pillH}
											rx={5}
											fill="#FFFFFF"
											stroke={target.color}
											strokeWidth={1.5}
										/>
										<text
											x={pillW / 2}
											y={12.5}
											textAnchor="middle"
											fontFamily={FONT_SANS}
											fontSize={9.5}
											fontWeight={800}
											fill={target.color}
										>
											{labelText}
										</text>
									</g>
								)}
							</g>
						);
					})}
				</g>
			)}

			{/* Optional bottom conflict callout inside SVG */}
			{conflictNote && conflictColumn && activeCc >= conflictColumn - 0.1 && (
				<g
					opacity={interpolate(
						activeCc,
						[conflictColumn - 0.1, conflictColumn + 0.15],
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
						fontSize={11.2}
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
// EXPLAIN-FIRST 3-BEAT CALLOUT BANNER (READ -> CIRCLE -> ANIMATE -> PAUSE)
// ============================================================================
const ExplainFirstCallout: React.FC<{
	resolved: ResolvedStepState;
	fps: number;
}> = ({ resolved, fps }) => {
	const { step, beat, stepLocalFrame } = resolved;
	const tone = getTonePalette(step.holdTone);

	const cardEnter = interpolate(stepLocalFrame, [0, 10], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: Easing.out(Easing.cubic),
	});

	const holdBadgePop =
		beat === "hold"
			? spring({
					frame: Math.max(
						0,
						stepLocalFrame - Math.round(step.duration * 0.75),
					),
					fps,
					config: { damping: 16, stiffness: 160, mass: 0.6 },
				})
			: 0;

	const accentColor =
		beat === "explain"
			? THEME.indigo
			: beat === "animate"
				? THEME.amber
				: tone.fg;

	const bgTint =
		beat === "explain"
			? "#F8FAFF"
			: beat === "animate"
				? "#FFFDF7"
				: tone.bg;

	return (
		<div
			style={{
				background: bgTint,
				border: `1.5px solid ${accentColor}55`,
				borderLeft: `4px solid ${accentColor}`,
				borderRadius: 9,
				padding: "7px 11px",
				display: "flex",
				flexDirection: "column",
				gap: 5,
				minHeight: 62,
				justifyContent: "center",
				opacity: 0.65 + 0.35 * cardEnter,
			}}
		>
			{/* Top row: Phase tag + 3-Beat rhythm pills + Beat 3 status badge */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: 8,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 10.5,
							fontWeight: 800,
							color: "#FFFFFF",
							background: accentColor,
							padding: "1.5px 7px",
							borderRadius: 5,
							whiteSpace: "nowrap",
						}}
					>
						{step.phaseTag}
					</span>

					{/* 3-Beat Indicator Pills */}
					<div style={{ display: "flex", alignItems: "center", gap: 4 }}>
						{(
							[
								{ key: "explain", text: "① 阅读圈画" },
								{ key: "animate", text: "② 执行演示" },
								{ key: "hold", text: "③ 停顿总结" },
							] as Array<{ key: BeatPhase; text: string }>
						).map((b) => {
							const active = beat === b.key;
							return (
								<span
									key={b.key}
									style={{
										fontSize: 9.5,
										fontWeight: active ? 800 : 600,
										color: active ? accentColor : THEME.subtle,
										background: active ? "#FFFFFF" : "transparent",
										border: `1px solid ${active ? accentColor : THEME.border}`,
										borderRadius: 4,
										padding: "1px 5px",
										whiteSpace: "nowrap",
									}}
								>
									{b.text}
								</span>
							);
						})}
					</div>
				</div>

				{/* Beat 3 Crisp Status Badge */}
				{beat === "hold" && (
					<span
						style={{
							fontSize: 10.5,
							fontWeight: 800,
							color: tone.fg,
							background: "#FFFFFF",
							border: `1.5px solid ${tone.fg}`,
							borderRadius: 6,
							padding: "1.5px 8px",
							whiteSpace: "nowrap",
							transform: `scale(${0.88 + 0.12 * holdBadgePop})`,
							opacity: holdBadgePop,
						}}
					>
						{step.holdStatus}
					</span>
				)}
			</div>

			{/* Main readable Chinese explanation prompt */}
			<div
				style={{
					fontSize: 12.2,
					fontWeight: 700,
					color: THEME.ink,
					lineHeight: 1.38,
				}}
			>
				{step.explainPrompt}
			</div>
		</div>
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
	badgeTone?: ToneKind;
	strike?: boolean;
}

const InstructionSnippetCard: React.FC<{
	title: string;
	subtitle: string;
	lines: CodeLineSpec[];
	activeRowIdx?: number;
}> = ({ title, subtitle, lines, activeRowIdx = -1 }) => {
	return (
		<div
			style={{
				background: THEME.card,
				border: `1px solid ${THEME.border}`,
				borderRadius: 11,
				padding: "10px 13px",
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
					const tc = getTonePalette(line.badgeTone ?? "indigo");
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
										? THEME.indigoBg
										: "#FFFFFF",
								border: `1px solid ${
									line.strike
										? THEME.roseBorder
										: isActive
											? THEME.indigo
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
								<span
									style={{
										display: "inline-flex",
										alignItems: "center",
										gap: 2,
									}}
								>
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

	// Resolve 3-beat step state for current chapter
	const ch2Solved = chapterIdx === 1 && localFrame >= CH2_PHASE_B_START;
	const ch3Fwd = chapterIdx === 2 && localFrame >= CH3_PHASE_B_START;

	let resolved: ResolvedStepState;
	if (chapterIdx === 0) {
		resolved = resolveStepTimeline(CH1_STEPS, localFrame);
	} else if (chapterIdx === 1) {
		resolved = ch2Solved
			? resolveStepTimeline(CH2_PHASE_B_STEPS, localFrame - CH2_PHASE_B_START)
			: resolveStepTimeline(CH2_PHASE_A_STEPS, localFrame);
	} else if (chapterIdx === 2) {
		resolved = ch3Fwd
			? resolveStepTimeline(CH3_PHASE_B_STEPS, localFrame - CH3_PHASE_B_START)
			: resolveStepTimeline(CH3_PHASE_A_STEPS, localFrame);
	} else if (chapterIdx === 3) {
		resolved = resolveStepTimeline(CH4_STEPS, localFrame);
	} else {
		resolved = resolveStepTimeline(CH5_STEPS, localFrame);
	}

	const activeCc = resolved.activeCc;

	// Helper to compute arrow revealProgress & previewHalo from current 3-beat step
	const getArrowState = (
		arrowStepIdx: number,
	): { revealProgress: number; previewHalo: boolean } => {
		if (resolved.stepIdx < arrowStepIdx) {
			return { revealProgress: 0, previewHalo: false };
		}
		if (resolved.stepIdx === arrowStepIdx) {
			if (resolved.beat === "explain") {
				return { revealProgress: 0, previewHalo: true };
			}
			if (resolved.beat === "animate") {
				return {
					revealProgress: interpolate(
						resolved.beatProgress,
						[0.08, 0.72],
						[0, 1],
						{
							extrapolateLeft: "clamp",
							extrapolateRight: "clamp",
							easing: Easing.out(Easing.cubic),
						},
					),
					previewHalo: false,
				};
			}
			return { revealProgress: 1, previewHalo: false };
		}
		return { revealProgress: 1, previewHalo: false };
	};

	// Left-side Space-Time Diagram configuration by chapter
	let leftTitle: string = "";
	let leftBadge: string = "";
	let leftBadgeColor: string = THEME.indigo;
	let leftBadgeBg: string = THEME.indigoBg;
	let rows: RowSpec[] = CH1_ROWS;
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
		bottomCaption =
			"CC5 时五级硬件 (IF/ID/EX/MEM/WB) 同时满载运行；9 个时钟周期完成 5 条指令，比非流水线 (25Δt) 提速 2.78×。";
	} else if (chapterIdx === 1) {
		if (!ch2Solved) {
			leftTitle = "结构冒险：冯·诺依曼单口主存冲突";
			leftBadge = "CC4 冲突 · 插入 1 周期气泡";
			leftBadgeColor = THEME.rose;
			leftBadgeBg = THEME.roseBg;
			rows = CH2_CONFLICT_ROWS;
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
			const a0 = getArrowState(1); // CH3_PHASE_B_STEPS[1] = CC4
			const a1 = getArrowState(2); // CH3_PHASE_B_STEPS[2] = CC5
			arrows = [
				{
					fromRow: 0,
					fromCc: 3,
					toRow: 1,
					toCc: 4,
					label: "EX/MEM→EX (R1)",
					color: THEME.amber,
					revealProgress: a0.revealProgress,
					previewHalo: a0.previewHalo,
				},
				{
					fromRow: 0,
					fromCc: 4,
					toRow: 2,
					toCc: 5,
					label: "MEM/WB→EX (R1)",
					color: THEME.emerald,
					revealProgress: a1.revealProgress,
					previewHalo: a1.previewHalo,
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
		conflictColumn = 4;
		const a0 = getArrowState(3); // CH4_STEPS[3] = CC5
		arrows = [
			{
				fromRow: 0,
				fromCc: 4,
				toRow: 1,
				toCc: 5,
				label: "MEM/WB→EX (R1)",
				color: THEME.emerald,
				revealProgress: a0.revealProgress,
				previewHalo: a0.previewHalo,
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
		flushAtCc = 4;
		showFlushCross = true;
		conflictNote =
			"CC3(EX) 确认 BEQ 跳转成立 → CC4 冲刷误取的 I2、I3 (FLUSH ×)，从 Target 重新取指！";
		bottomCaption =
			"五段流水线若在 EX 确定分支结果，预测失败代价为 2 周期；将比较器前移至 ID 阶段可将冲刷代价降至 1 周期。";
	}

	// Completed instructions counter for Ch1
	const ch1Completed =
		chapterIdx === 0
			? Math.max(0, Math.min(5, Math.floor(activeCc - 4 + 0.05)))
			: 0;

	const clockPillText =
		resolved.beat === "explain"
			? `预备: CC${resolved.step.cc}`
			: `时钟: CC${Math.min(10, Math.max(1, Math.floor(activeCc + 0.05)))}`;

	return (
		<AbsoluteFill
			style={{
				background: THEME.bg,
				fontFamily: FONT_SANS,
				color: THEME.ink,
				padding: "12px 20px",
				display: "flex",
				flexDirection: "column",
				gap: 8,
				boxSizing: "border-box",
			}}
		>
			{/* ================================================================ */}
			{/* BAND 1: TOP HEADER BAR                                           */}
			{/* ================================================================ */}
			<div
				style={{
					height: 40,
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
					height: 30,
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
								height: 28,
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
				{/* LEFT COLUMN: EXPLAIN-FIRST CALLOUT + ANIMATED SPACE-TIME DIAGRAM */}
				<div
					style={{
						width: 760,
						flexShrink: 0,
						background: THEME.card,
						border: `1px solid ${THEME.border}`,
						borderRadius: 12,
						padding: "10px 14px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						gap: 7,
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
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: THEME.ink,
							}}
						>
							{leftTitle}
						</span>
						<div style={{ display: "flex", alignItems: "center", gap: 7 }}>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 10.8,
									fontWeight: 800,
									color: THEME.indigo,
									background: "#FFFFFF",
									border: `1px solid ${THEME.indigoBorder}`,
									borderRadius: 6,
									padding: "2px 8px",
								}}
							>
								{clockPillText}
							</span>
							<span
								style={{
									fontSize: 10.8,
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

					{/* Explain-First 3-Beat Callout Card (Reads First Before Animation) */}
					<ExplainFirstCallout resolved={resolved} fps={fps} />

					{/* SVG Space-Time Grid with Pulsing Focus Halos */}
					<div style={{ flex: 1, minHeight: 0 }}>
						<SpaceTimeDiagram
							rows={rows}
							activeCc={activeCc}
							localFrame={localFrame}
							arrows={arrows}
							focusTargets={resolved.step.focusTargets}
							beat={resolved.beat}
							beatProgress={resolved.beatProgress}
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
							padding: "6.5px 10px",
							display: "flex",
							alignItems: "center",
							gap: 8,
						}}
					>
						<span
							style={{
								fontSize: 10.2,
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
								fontSize: 11.6,
								fontWeight: 600,
								color: THEME.text,
								lineHeight: 1.38,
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
								activeRowIdx={resolved.step.activeCodeRow ?? -1}
								lines={[
									{
										id: "I1",
										op: "ADD",
										args: [{ text: "R1, R2, R3" }],
										badge: activeCc >= 4.95 ? "已完成" : "执行中",
										badgeTone: activeCc >= 4.95 ? "emerald" : "indigo",
									},
									{
										id: "I2",
										op: "SUB",
										args: [{ text: "R4, R5, R6" }],
										badge: activeCc >= 5.95 ? "已完成" : "流水重叠",
										badgeTone: activeCc >= 5.95 ? "emerald" : "sky",
									},
									{
										id: "I3",
										op: "AND",
										args: [{ text: "R7, R8, R9" }],
										badge: activeCc >= 6.95 ? "已完成" : "流水重叠",
										badgeTone: activeCc >= 6.95 ? "emerald" : "sky",
									},
									{
										id: "I4",
										op: "OR",
										args: [{ text: "R10, R11, R12" }],
										badge: activeCc >= 7.95 ? "已完成" : "流水重叠",
										badgeTone: activeCc >= 7.95 ? "emerald" : "sky",
									},
									{
										id: "I5",
										op: "XOR",
										args: [{ text: "R13, R14, R15" }],
										badge: activeCc >= 8.95 ? "已完成" : "流水重叠",
										badgeTone: activeCc >= 8.95 ? "emerald" : "sky",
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
									<span
										style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}
									>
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
								activeRowIdx={resolved.step.activeCodeRow ?? -1}
								lines={[
									{
										id: "I1",
										op: "LW",
										args: [
											{
												text: "R1, 0(R2)",
												role: ch2Solved ? "target" : "cons",
											},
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
											<strong>I4 的 IF 取指</strong>争夺唯一存储器端口 →
											必须暂停后续取指 1 周期。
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
									结构冒险本质是<strong>硬件资源不足</strong>
									，靠「资源重复配置」或「分时复用」根治。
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
								activeRowIdx={resolved.step.activeCodeRow ?? -1}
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
										<div
											style={{
												fontSize: 11.5,
												color: THEME.text,
												lineHeight: 1.4,
											}}
										>
											I1 在 CC3 结束时已将新{" "}
											<strong style={{ color: THEME.amber }}>R1</strong> 存入
											EX/MEM，CC4 直接送入 I2 的 ALU 多路选择器。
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
										<div
											style={{
												fontSize: 11.5,
												color: THEME.text,
												lineHeight: 1.4,
											}}
										>
											CC4 结束时新{" "}
											<strong style={{ color: THEME.emerald }}>R1</strong> 进入
											MEM/WB，CC5 直接送入 I3 的 ALU，无需等待写回完成。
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
								activeRowIdx={resolved.step.activeCodeRow ?? -1}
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
									<div
										style={{
											fontSize: 11.5,
											color: THEME.text,
											lineHeight: 1.45,
										}}
									>
										• <code style={{ fontFamily: FONT_MONO }}>LW R1</code> 在
										CC3(EX) 只算有效地址，直到{" "}
										<strong>CC4(MEM) 结束</strong>才从 D-Cache 读出 R1。
										<br />• 若 I2 在 CC4 执行 EX，就必须在 CC4{" "}
										<strong>开始</strong>拿到 R1 → 不可能！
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
									<div
										style={{
											fontSize: 11.5,
											color: THEME.text,
											lineHeight: 1.45,
										}}
									>
										1. <strong>硬件阻塞 + 转发</strong>：冒险检测单元冻结 PC 与
										IF/ID 1 周期（插入{" "}
										<code style={{ fontFamily: FONT_MONO }}>Bubble</code>
										），CC5 再走{" "}
										<code style={{ fontFamily: FONT_MONO }}>MEM/WB→EX</code>。
										<br />
										2. <strong>编译指令调度</strong>：将无关指令（如 I3）调至 LW
										与 ADD 之间填补延迟槽！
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
								activeRowIdx={resolved.step.activeCodeRow ?? -1}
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
										strike: activeCc >= 3.55,
									},
									{
										id: "I3",
										op: "SUB",
										args: [{ text: "R6, R7, R8" }],
										badge: "FLUSH ×",
										badgeTone: "rose",
										strike: activeCc >= 3.55,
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
					height: 34,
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
