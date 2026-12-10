import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	useCurrentFrame,
} from "remotion";

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const DURATION_IN_FRAMES = 3600; // 120.0s @ 30fps (2.5x slower for comfortable reading)

export interface CoCpuDatapathLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

export interface ChapterMeta {
	id: string;
	num: string;
	shortLabel: string;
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
// 1. AQUA BLOG 408 LIGHT ACADEMIC THEME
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

	// 5 Semantic Hues
	indigo: "#6366F1",
	indigoDark: "#4338CA",
	indigoBg: "#EEF2FF",

	sky: "#0284C7",
	skyDark: "#0369A1",
	skyBg: "#E0F2FE",

	amber: "#D97706",
	amberDark: "#B45309",
	amberBg: "#FEF3C7",
	amberSoft: "#FFFBEB",

	emerald: "#059669",
	emeraldDark: "#047857",
	emeraldBg: "#D1FAE5",
	emeraldSoft: "#ECFDF5",

	rose: "#E11D48",
	roseDark: "#BE123C",
	roseBg: "#FFE4E6",
} as const;

const FONT_SANS =
	"'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', 'Inter', sans-serif";
const FONT_MONO =
	"'JetBrains Mono', 'Noto Sans Mono CJK SC', ui-monospace, monospace";

const easeInOutCubic = Easing.inOut(Easing.cubic);

// 3-Beat Explain-First Rhythm Thresholds inside every micro-step:
// Beat 1 [0.00, 0.35): Pause & Explain First + Pulsing Dashed Focus Halo
// Beat 2 [0.35, 0.75): Signal Activation + Smooth Bus Data Packet Flow
// Beat 3 [0.75, 1.00]: Hold Completed State + Crisp Checkmark Summary
const BEAT1_END = 0.35;
const BEAT2_END = 0.75;

type BeatPhase = "explain" | "animate" | "summary";

// ============================================================================
// 2. CHAPTER METADATA (5 CHAPTERS = 3600 FRAMES = 120.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "overview",
		num: "01",
		shortLabel: "01 总览",
		label: "01 单总线 CPU 数据通路总览",
		frame: 0,
		duration: 540,
		description:
			"所有部件挂接于同一条内部总线，每个时钟周期仅允许 1 组数据上总线；示例指令 ADD R1, (R2)",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "ADD R1, (R2)  ⇒  R1 ← (R1) + M[M[(R2)]] = 21 + 43 = 64",
		mnemonic:
			"单总线结构省硬件但易冲突：任意时刻总线只传 1 个数据，必须靠三态门 Xout / Xin 分时选通",
	},
	{
		id: "fetch-if",
		num: "02",
		shortLabel: "02 取指 IF",
		label: "02 取指周期 (IF)：PC→MAR→M→MDR→IR",
		frame: 540,
		duration: 900,
		description:
			"由 PC 给出指令地址送 MAR，访存读指令经 MDR 装入 IR，同时完成 PC+4 更新并送 CU 译码",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "(PC)→MAR · M(MAR)→MDR · (PC)+4→PC · (MDR)→IR · OP(IR)→CU",
		mnemonic:
			"取指五步口诀：PC 送 MAR、读主存到 MDR、PC 增量、MDR 送 IR、操作码送 CU 译码",
	},
	{
		id: "indirect-ind",
		num: "03",
		shortLabel: "03 间址 IND",
		label: "03 间址周期 (IND)：取有效地址",
		frame: 1440,
		duration: 570,
		description:
			"译码识别间接寻址 (R2)，将间址指针 0x0200 送 MAR，访存取出有效地址 EA = 0x0240 锁存",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "(R2)→MAR · Read: M(MAR)→MDR · (MDR)→MAR (EA = 0x0240)",
		mnemonic:
			"间址周期本质：再访存一次，将形式地址/间址指针指向的主存单元内容取出，得到真正有效地址 EA",
	},
	{
		id: "execute-ex",
		num: "04",
		shortLabel: "04 执行 EX",
		label: "04 执行周期 (EX)：Y/ALU/Z 微操作",
		frame: 2010,
		duration: 780,
		description:
			"按有效地址取操作数 0x002B 至 MDR；先送 R1 到暂存器 Y，再送 MDR 经 ALU 相加锁存 Z，最后写回 R1",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "M(MAR)→MDR · R1→Y · (Y)+(MDR)→Z · Z→R1 (0x0040)",
		mnemonic:
			"单总线双操作数运算必经 Y 与 Z：第一操作数进 Y，第二操作数走总线入 ALU，结果先落 Z 再写回",
	},
	{
		id: "interrupt-exam",
		num: "05",
		shortLabel: "05 中断&考点",
		label: "05 中断周期与 408 高频考点",
		frame: 2790,
		duration: 810,
		description:
			"中断隐指令完成关中断、SP-1 压栈保存断点 PC、装入中断向量；总结 Y/Z 存在意义与 408 必考陷阱",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "(SP)-1→MAR · (PC)→MDR→M(MAR) · Vector→PC (0x0800)",
		mnemonic:
			"四周期访存区分：IF 取指令、IND 取有效地址、EX 取/存操作数、INT 压栈存断点 PC（由硬件中断隐指令完成）",
	},
];

// ============================================================================
// 3. MICRO-OPERATION STEP DEFINITIONS & BUS PATHS
// ============================================================================
type UnitId =
	| "PC"
	| "MAR"
	| "MDR"
	| "MEM"
	| "IR"
	| "CU"
	| "GPRS"
	| "R1"
	| "R2"
	| "SP"
	| "Y"
	| "ALU"
	| "Z"
	| "BUS";

interface MicroStep {
	id: string;
	chapterIndex: number;
	startFrame: number;
	endFrame: number;
	stepTag: string;
	rtl: string;
	title: string;
	detail: string;
	explainHint: string;
	actionHint: string;
	resultSummary: string;
	signals: string[];
	activeUnits: UnitId[];
	sourceUnit?: UnitId;
	targetUnit?: UnitId;
	viaUnits?: UnitId[];
	focusUnits?: UnitId[];
	pulsePath?: Array<[number, number]>;
	pulseLabel?: string;
	pulseColor?: string;
	busActive: boolean;
	memRead?: boolean;
	memWrite?: boolean;
	memHighlightAddr?: string;
	aluOp?: string;
	showYZConflictNote?: boolean;
}

// Key SVG Anchor Coordinates (viewBox 0 0 740 530)
// Internal Bus X = 342
const BUS_X = 342;

const ANCHOR = {
	PC_BUS: [288, 68] as [number, number],
	MAR_BUS: [288, 160] as [number, number],
	MAR_MEM: [184, 160] as [number, number],
	MEM_ADDR: [148, 160] as [number, number],
	MEM_DATA: [148, 250] as [number, number],
	MDR_MEM: [184, 250] as [number, number],
	MDR_BUS: [288, 250] as [number, number],
	IR_BUS: [288, 356] as [number, number],
	IR_CU: [184, 372] as [number, number],
	CU_IN: [148, 372] as [number, number],
	GPRS_BUS: [420, 114] as [number, number],
	R1_BUS: [420, 96] as [number, number],
	R2_BUS: [420, 126] as [number, number],
	SP_BUS: [420, 156] as [number, number],
	Y_BUS: [420, 236] as [number, number],
	Y_ALU: [484, 268] as [number, number],
	ALU_LEFT: [484, 314] as [number, number],
	ALU_BUS: [420, 344] as [number, number],
	ALU_RIGHT: [452, 344] as [number, number],
	ALU_OUT: [528, 384] as [number, number],
	Z_IN: [528, 418] as [number, number],
	Z_BUS: [420, 448] as [number, number],
};

// Exact SVG bounding boxes for pulsing dashed focus halos & role tags
type TagPosition = "top" | "bottom" | "right" | "gpr-top-left" | "gpr-top-right";

interface UnitBound {
	x: number;
	y: number;
	w: number;
	h: number;
	rx: number;
	tagPos: TagPosition;
	shortName: string;
}

const UNIT_BOUNDS: Record<UnitId, UnitBound> = {
	MEM: { x: 16, y: 96, w: 132, h: 208, rx: 9, tagPos: "top", shortName: "主存 M" },
	PC: { x: 184, y: 38, w: 104, h: 58, rx: 8, tagPos: "top", shortName: "PC" },
	MAR: { x: 184, y: 130, w: 104, h: 58, rx: 8, tagPos: "top", shortName: "MAR" },
	MDR: { x: 184, y: 220, w: 104, h: 58, rx: 8, tagPos: "top", shortName: "MDR" },
	IR: { x: 184, y: 326, w: 104, h: 62, rx: 8, tagPos: "top", shortName: "IR" },
	CU: { x: 16, y: 334, w: 136, h: 156, rx: 10, tagPos: "top", shortName: "CU" },
	GPRS: { x: 420, y: 38, w: 300, h: 148, rx: 10, tagPos: "top", shortName: "GPRs" },
	R1: { x: 432, y: 94, w: 276, h: 23, rx: 5, tagPos: "gpr-top-left", shortName: "R1" },
	R2: { x: 432, y: 122, w: 276, h: 23, rx: 5, tagPos: "gpr-top-right", shortName: "R2" },
	SP: { x: 432, y: 150, w: 276, h: 23, rx: 5, tagPos: "gpr-top-right", shortName: "SP" },
	Y: { x: 420, y: 208, w: 156, h: 58, rx: 8, tagPos: "right", shortName: "Y" },
	ALU: { x: 450, y: 314, w: 156, h: 70, rx: 10, tagPos: "right", shortName: "ALU" },
	Z: { x: 420, y: 418, w: 196, h: 60, rx: 8, tagPos: "bottom", shortName: "Z" },
	BUS: { x: BUS_X - 11, y: 24, w: 22, h: 480, rx: 11, tagPos: "top", shortName: "总线" },
};

const MICRO_STEPS: MicroStep[] = [
	// ---- CHAPTER 01: OVERVIEW (0..540, 180f each = 6.0s/step) ----
	{
		id: "ov-1",
		chapterIndex: 0,
		startFrame: 0,
		endFrame: 180,
		stepTag: "结构 1",
		rtl: "Single Internal Bus 互联全部寄存器",
		title: "单内部总线与三态门控制",
		detail: "PC/MAR/MDR/IR/GPRs/Y/Z 均通过 Xout/Xin 三态门挂接于中央内部总线",
		explainHint: "先看中央单总线与两侧寄存器：所有部件共用一条通道，每拍仅允许 1 组数据上总线",
		actionHint: "演示总线传输通道：由三态门 Xout 控制送出、Xin 控制写入，分时复用避免冲突",
		resultSummary: "已明确单总线核心约束：任意时刻只能有 1 个输出门打开，否则发生总线竞争",
		signals: ["Xout", "Xin", "Single Bus"],
		activeUnits: ["BUS", "PC", "MAR", "MDR", "IR", "GPRS"],
		focusUnits: ["BUS", "PC", "MAR", "GPRS"],
		busActive: true,
		pulsePath: [
			[BUS_X, 54],
			[BUS_X, 470],
		],
		pulseLabel: "1 数据 / 周期",
		pulseColor: C.indigo,
	},
	{
		id: "ov-2",
		chapterIndex: 0,
		startFrame: 180,
		endFrame: 360,
		stepTag: "结构 2",
		rtl: "Y (输入暂存) + ALU (组合逻辑) + Z (输出暂存)",
		title: "运算通路与 Y / Z 暂存器",
		detail: "ALU 无存储功能；Y 锁存第一操作数，Z 锁存运算结果隔离内部总线",
		explainHint: "重点看右下角 Y→ALU→Z：ALU 是纯组合电路无记忆，单总线双操作数必须靠 Y/Z 暂存",
		actionHint: "演示运算通路流向：操作数 A 先存 Y，操作数 B 经总线直通 ALU，结果落入 Z 暂存",
		resultSummary: "已掌握 Y/Z 分工：Y 暂存第一输入端 A，Z 隔离 ALU 输出防止回灌内部总线",
		signals: ["Yin", "ALU_OP", "Zin", "Zout"],
		activeUnits: ["Y", "ALU", "Z", "BUS"],
		focusUnits: ["Y", "ALU", "Z"],
		busActive: false,
		pulsePath: [
			[484, 266],
			[484, 316],
			[528, 360],
			[528, 418],
		],
		pulseLabel: "Y → ALU → Z",
		pulseColor: C.indigo,
	},
	{
		id: "ov-3",
		chapterIndex: 0,
		startFrame: 360,
		endFrame: 540,
		stepTag: "示例",
		rtl: "ADD R1, (R2)  [R1=0x0015, R2=0x0200]",
		title: "即将追踪的 408 经典指令",
		detail: "M[0x0100]=指令, M[0x0200]=0x0240(EA), M[0x0240]=0x002B(43)",
		explainHint: "先核对初始状态：PC=0x0100 指向指令，R1=21，R2=0x0200 指向间接地址单元",
		actionHint: "即将按 IF 取指 → IND 间址 → EX 执行 → INT 中断 四大周期逐步拆解每拍微操作",
		resultSummary: "初值确认完毕：最终目标 R1 ← 21 + 43 = 64 (0x0040)，下面进入取指周期 IF",
		signals: ["IF", "IND", "EX", "INT"],
		activeUnits: ["MEM", "PC", "R1", "R2", "CU"],
		focusUnits: ["MEM", "PC", "R1", "R2"],
		busActive: false,
		memHighlightAddr: "0x0100",
	},

	// ---- CHAPTER 02: IF FETCH (540..1440, 180f each = 6.0s/step) ----
	{
		id: "if-1",
		chapterIndex: 1,
		startFrame: 540,
		endFrame: 720,
		stepTag: "IF · T1",
		rtl: "(PC) → Bus → MAR",
		title: "指令地址送 MAR",
		detail: "打开 PCout 与 MARin，将 PC 中指令地址 0x0100 经内部总线送入 MAR",
		explainHint: "取指第 1 步：先把 PC 中的指令地址 0x0100 送入地址寄存器 MAR，准备访问主存",
		actionHint: "激活 PCout 与 MARin：0x0100 从 PC 经单内部总线流向 MAR",
		resultSummary: "MAR 已更新为 0x0100（指向主存指令单元），下一步即可发出读主存命令",
		signals: ["PCout", "MARin"],
		activeUnits: ["PC", "BUS", "MAR", "CU"],
		sourceUnit: "PC",
		targetUnit: "MAR",
		pulsePath: [
			ANCHOR.PC_BUS,
			[BUS_X, 68],
			[BUS_X, 160],
			ANCHOR.MAR_BUS,
		],
		pulseLabel: "0x0100",
		pulseColor: C.sky,
		busActive: true,
	},
	{
		id: "if-2",
		chapterIndex: 1,
		startFrame: 720,
		endFrame: 900,
		stepTag: "IF · T2",
		rtl: "Read: M(MAR) → MDR",
		title: "主存读指令至 MDR",
		detail: "CU 发 MemR 读命令，按 MAR=0x0100 读出指令 ADD R1,(R2) 装入 MDR",
		explainHint: "取指第 2 步：不占内部总线！按 MAR=0x0100 经地址/数据线从主存读出指令到 MDR",
		actionHint: "激活 MemR 与 MDRinE：主存 M[0x0100] 读出 ADD R1,(R2) 写入 MDR",
		resultSummary: "MDR 已装入指令 ADD R1,(R2)；注意此步未占用内部总线，可与 PC+4 并行",
		signals: ["MemR", "MDRinE"],
		activeUnits: ["MAR", "MEM", "MDR", "CU"],
		sourceUnit: "MEM",
		targetUnit: "MDR",
		viaUnits: ["MAR"],
		pulsePath: [
			ANCHOR.MAR_MEM,
			ANCHOR.MEM_ADDR,
			[100, 160],
			[100, 250],
			ANCHOR.MEM_DATA,
			ANCHOR.MDR_MEM,
		],
		pulseLabel: "ADD R1,(R2)",
		pulseColor: C.sky,
		busActive: false,
		memRead: true,
		memHighlightAddr: "0x0100",
	},
	{
		id: "if-3",
		chapterIndex: 1,
		startFrame: 900,
		endFrame: 1080,
		stepTag: "IF · T3",
		rtl: "(PC) + 4 → Z → PC",
		title: "PC 增量指向下条指令",
		detail: "PC 经总线送 ALU 加 4（可与访存重叠），结果经 Z 写回 PC = 0x0104",
		explainHint: "取指第 3 步：PC 值 0x0100 需加 4 指向下条指令，经 ALU 计算后借 Z 暂存再回写 PC",
		actionHint: "激活 PCout / ALU_ADD(+4) / Zin → Zout / PCin：0x0100+4=0x0104 经 Z 写回 PC",
		resultSummary: "Z 暂存 0x0104 并已写回 PC，PC 现指向下条指令地址 0x0104",
		signals: ["PCout", "+4", "ALU_ADD", "Zin", "Zout", "PCin"],
		activeUnits: ["PC", "BUS", "ALU", "Z", "CU"],
		sourceUnit: "PC",
		targetUnit: "PC",
		viaUnits: ["ALU", "Z"],
		pulsePath: [
			ANCHOR.PC_BUS,
			[BUS_X, 68],
			[BUS_X, 344],
			ANCHOR.ALU_RIGHT,
			[528, 360],
			ANCHOR.Z_IN,
			[528, 448],
			[BUS_X, 448],
			[BUS_X, 68],
			ANCHOR.PC_BUS,
		],
		pulseLabel: "0x0104",
		pulseColor: C.sky,
		busActive: true,
		aluOp: "+4",
	},
	{
		id: "if-4",
		chapterIndex: 1,
		startFrame: 1080,
		endFrame: 1260,
		stepTag: "IF · T4",
		rtl: "(MDR) → Bus → IR",
		title: "指令装入指令寄存器 IR",
		detail: "打开 MDRout 与 IRin，将取回的指令送入 IR 稳定保存",
		explainHint: "取指第 4 步：MDR 后续还要读写数据，必须把指令转存到指令寄存器 IR 中长期保持",
		actionHint: "激活 MDRout 与 IRin：指令 ADD R1,(R2) 从 MDR 经内部总线送入 IR",
		resultSummary: "IR 已稳定保存 ADD R1,(R2)，接下来即可将操作码送往控制器 CU 译码",
		signals: ["MDRout", "IRin"],
		activeUnits: ["MDR", "BUS", "IR", "CU"],
		sourceUnit: "MDR",
		targetUnit: "IR",
		pulsePath: [
			ANCHOR.MDR_BUS,
			[BUS_X, 250],
			[BUS_X, 356],
			ANCHOR.IR_BUS,
		],
		pulseLabel: "ADD R1,(R2)",
		pulseColor: C.sky,
		busActive: true,
	},
	{
		id: "if-5",
		chapterIndex: 1,
		startFrame: 1260,
		endFrame: 1440,
		stepTag: "ID · T5",
		rtl: "OP(IR) → CU (指令译码)",
		title: "CU 译码并判定寻址方式",
		detail: "IR 操作码送 CU 译码：识别为间接寻址 ADD，下一周期进入间址周期 IND",
		explainHint: "取指末步（译码）：将 IR 中的操作码字段直接送 CU，识别指令类型与寻址方式",
		actionHint: "OP(IR)→CU 专用连线传输：CU 译码识别出 ADD 且源操作数为间接寻址 (R2)",
		resultSummary: "译码完成！因存在间接寻址，CPU 下一周期转入间址周期 IND（而非直接执行）",
		signals: ["OP(IR)→CU", "Decode", "Next: IND"],
		activeUnits: ["IR", "CU"],
		sourceUnit: "IR",
		targetUnit: "CU",
		pulsePath: [ANCHOR.IR_CU, ANCHOR.CU_IN],
		pulseLabel: "OP: ADD(IND)",
		pulseColor: C.indigo,
		busActive: false,
	},

	// ---- CHAPTER 03: IND INDIRECT (1440..2010, 190f each = 6.33s/step) ----
	{
		id: "ind-1",
		chapterIndex: 2,
		startFrame: 1440,
		endFrame: 1630,
		stepTag: "IND · T1",
		rtl: "(R2) → Bus → MAR",
		title: "间址指针 R2 送入 MAR",
		detail: "打开 R2out 与 MARin，将间址指针 0x0200 经内部总线送入 MAR",
		explainHint: "间址第 1 步：R2 中存的是间址指针 0x0200（不是操作数），需先送 MAR 访存找真正地址",
		actionHint: "激活 R2out 与 MARin：间址指针 0x0200 从 R2 经单内部总线送入 MAR",
		resultSummary: "MAR 已更新为 0x0200，下一步读取 M[0x0200] 取出真正的有效地址 EA",
		signals: ["R2out", "MARin"],
		activeUnits: ["GPRS", "R2", "BUS", "MAR", "CU"],
		sourceUnit: "R2",
		targetUnit: "MAR",
		pulsePath: [
			ANCHOR.R2_BUS,
			[BUS_X, 126],
			[BUS_X, 160],
			ANCHOR.MAR_BUS,
		],
		pulseLabel: "0x0200",
		pulseColor: C.amber,
		busActive: true,
	},
	{
		id: "ind-2",
		chapterIndex: 2,
		startFrame: 1630,
		endFrame: 1820,
		stepTag: "IND · T2",
		rtl: "Read: M(MAR) → MDR",
		title: "访存读出有效地址 EA",
		detail: "CU 发 MemR，读取 M[0x0200] 中存放的有效地址 EA = 0x0240 送至 MDR",
		explainHint: "间址第 2 步：按 MAR=0x0200 访问主存，读出其中存放的真正有效地址 EA = 0x0240",
		actionHint: "激活 MemR 与 MDRinE：主存 M[0x0200] 读出有效地址 0x0240 装入 MDR",
		resultSummary: "MDR 已取得有效地址 EA = 0x0240（注意：这仍是地址，不是最终操作数 43）",
		signals: ["MemR", "MDRinE"],
		activeUnits: ["MAR", "MEM", "MDR", "CU"],
		sourceUnit: "MEM",
		targetUnit: "MDR",
		viaUnits: ["MAR"],
		pulsePath: [
			ANCHOR.MAR_MEM,
			ANCHOR.MEM_ADDR,
			[100, 198],
			[100, 250],
			ANCHOR.MEM_DATA,
			ANCHOR.MDR_MEM,
		],
		pulseLabel: "EA 0x0240",
		pulseColor: C.amber,
		busActive: false,
		memRead: true,
		memHighlightAddr: "0x0200",
	},
	{
		id: "ind-3",
		chapterIndex: 2,
		startFrame: 1820,
		endFrame: 2010,
		stepTag: "IND · T3",
		rtl: "(MDR) → Bus → MAR",
		title: "有效地址 EA 送入 MAR",
		detail: "打开 MDRout 与 MARin，将有效地址 0x0240 锁存至 MAR（或 Ad(IR)）",
		explainHint: "间址第 3 步：把刚刚读出的有效地址 0x0240 从 MDR 送入 MAR，供执行周期取操作数",
		actionHint: "激活 MDRout 与 MARin：EA = 0x0240 经内部总线由 MDR 写入 MAR",
		resultSummary: "MAR 已更新为 EA = 0x0240，间址周期结束，下一步进入执行周期 EX 读操作数",
		signals: ["MDRout", "MARin"],
		activeUnits: ["MDR", "BUS", "MAR", "CU"],
		sourceUnit: "MDR",
		targetUnit: "MAR",
		pulsePath: [
			ANCHOR.MDR_BUS,
			[BUS_X, 250],
			[BUS_X, 160],
			ANCHOR.MAR_BUS,
		],
		pulseLabel: "0x0240",
		pulseColor: C.amber,
		busActive: true,
	},

	// ---- CHAPTER 04: EX EXECUTE (2010..2790, 195f each = 6.5s/step) ----
	{
		id: "ex-1",
		chapterIndex: 3,
		startFrame: 2010,
		endFrame: 2205,
		stepTag: "EX · T1 (MEM)",
		rtl: "Read: M(MAR) → MDR",
		title: "按有效地址取操作数",
		detail: "CU 发 MemR，从 M[0x0240] 读出第二操作数 0x002B (43) 装入 MDR",
		explainHint: "执行第 1 步：MAR 已就绪为 0x0240，发 MemR 读出主存中的第二操作数 0x002B (43)",
		actionHint: "激活 MemR 与 MDRinE：主存 M[0x0240] 将操作数 0x002B (43) 经数据线送入 MDR",
		resultSummary: "MDR 已拿到第二操作数 0x002B (43)；但单总线不能把 R1 和 MDR 同时送 ALU！",
		signals: ["MemR", "MDRinE"],
		activeUnits: ["MAR", "MEM", "MDR", "CU"],
		sourceUnit: "MEM",
		targetUnit: "MDR",
		viaUnits: ["MAR"],
		pulsePath: [
			ANCHOR.MAR_MEM,
			ANCHOR.MEM_ADDR,
			[100, 232],
			[100, 250],
			ANCHOR.MEM_DATA,
			ANCHOR.MDR_MEM,
		],
		pulseLabel: "0x002B (43)",
		pulseColor: C.emerald,
		busActive: false,
		memRead: true,
		memHighlightAddr: "0x0240",
	},
	{
		id: "ex-2",
		chapterIndex: 3,
		startFrame: 2205,
		endFrame: 2400,
		stepTag: "EX · T2 (Y)",
		rtl: "(R1) → Bus → Y",
		title: "第一操作数 R1 暂存至 Y",
		detail: "打开 R1out 与 Yin，将 R1 = 0x0015 (21) 经总线锁存进暂存器 Y",
		explainHint: "执行第 2 步（关键）：单总线每拍只能传 1 个数，先将 R1=21 送入暂存器 Y 锁存",
		actionHint: "激活 R1out 与 Yin：第一操作数 0x0015 (21) 从 R1 经内部总线写入 Y",
		resultSummary: "Y 暂存器已锁存 0x0015 (21) 并直连 ALU 左端，下一拍总线即可空出传送 MDR",
		signals: ["R1out", "Yin"],
		activeUnits: ["GPRS", "R1", "BUS", "Y", "CU"],
		sourceUnit: "R1",
		targetUnit: "Y",
		pulsePath: [
			ANCHOR.R1_BUS,
			[BUS_X, 96],
			[BUS_X, 236],
			ANCHOR.Y_BUS,
		],
		pulseLabel: "0x0015 (21)",
		pulseColor: C.emerald,
		busActive: true,
	},
	{
		id: "ex-3",
		chapterIndex: 3,
		startFrame: 2400,
		endFrame: 2595,
		stepTag: "EX · T3 (ALU)",
		rtl: "(Y) + (MDR) → Z",
		title: "第二操作数上总线，ALU 求和落 Z",
		detail: "MDRout 送 0x002B 至 ALU 右端，与 Y 中 0x0015 相加得 0x0040 锁入 Z",
		explainHint: "执行第 3 步（核心）：MDR 经总线入 ALU 右端与 Y(21) 相加，结果先锁入 Z 避免总线冲突",
		actionHint: "激活 MDRout / ALU_ADD / Zin：43 走总线入 ALU，21+43=64 (0x0040) 落入 Z",
		resultSummary: "Z 暂存器已锁存运算结果 0x0040 (64)，下一拍即可安全写回目标寄存器 R1",
		signals: ["MDRout", "ALU_ADD", "Zin"],
		activeUnits: ["MDR", "BUS", "Y", "ALU", "Z", "CU"],
		sourceUnit: "MDR",
		targetUnit: "Z",
		viaUnits: ["Y", "ALU"],
		pulsePath: [
			ANCHOR.MDR_BUS,
			[BUS_X, 250],
			[BUS_X, 344],
			ANCHOR.ALU_RIGHT,
			[528, 354],
			ANCHOR.Z_IN,
		],
		pulseLabel: "21 + 43 = 64",
		pulseColor: C.emerald,
		busActive: true,
		aluOp: "ADD",
	},
	{
		id: "ex-4",
		chapterIndex: 3,
		startFrame: 2595,
		endFrame: 2790,
		stepTag: "EX · T4 (WB)",
		rtl: "(Z) → Bus → R1",
		title: "运算结果从 Z 写回 R1",
		detail: "打开 Zout 与 R1in，将 Z = 0x0040 (64) 经总线写回目标寄存器 R1",
		explainHint: "执行第 4 步（写回）：此时总线已空闲，把 Z 中结果 0x0040 (64) 经总线写回 R1",
		actionHint: "激活 Zout 与 R1in：运算结果 0x0040 (64) 由 Z 经内部总线写入 R1",
		resultSummary: "R1 已更新为 0x0040 (=64 ✓)！ADD R1,(R2) 指令执行完毕，下面检测中断请求",
		signals: ["Zout", "R1in"],
		activeUnits: ["Z", "BUS", "GPRS", "R1", "CU"],
		sourceUnit: "Z",
		targetUnit: "R1",
		pulsePath: [
			ANCHOR.Z_BUS,
			[BUS_X, 448],
			[BUS_X, 96],
			ANCHOR.R1_BUS,
		],
		pulseLabel: "0x0040 (64)",
		pulseColor: C.emerald,
		busActive: true,
	},

	// ---- CHAPTER 05: INTERRUPT & 408 EXAM POINTS (2790..3600) ----
	{
		id: "int-1",
		chapterIndex: 4,
		startFrame: 2790,
		endFrame: 2980,
		stepTag: "INT · T1",
		rtl: "(SP) - 1 → Z → MAR, SP",
		title: "修改栈指针并送栈顶地址",
		detail: "中断隐指令先将 SP 减 1 (0x0F00→0x0EFF)，送入 MAR 指向压栈位置",
		explainHint: "中断第 1 步：响应中断后由硬件中断隐指令将 SP 减 1，得到新栈顶地址送 MAR",
		actionHint: "激活 SPout / ALU_DEC / Zin → Zout / MARin / SPin：0x0F00-1=0x0EFF 写入 SP 与 MAR",
		resultSummary: "SP 与 MAR 均更新为 0x0EFF，已定位主存堆栈写入位置，下一步压入断点 PC",
		signals: ["SPout", "ALU_DEC", "Zin", "Zout", "MARin", "SPin"],
		activeUnits: ["GPRS", "SP", "BUS", "ALU", "Z", "MAR", "CU"],
		sourceUnit: "SP",
		targetUnit: "MAR",
		viaUnits: ["ALU", "Z"],
		pulsePath: [
			ANCHOR.SP_BUS,
			[BUS_X, 156],
			[BUS_X, 344],
			ANCHOR.ALU_RIGHT,
			[528, 360],
			ANCHOR.Z_IN,
			[528, 448],
			[BUS_X, 448],
			[BUS_X, 160],
			ANCHOR.MAR_BUS,
		],
		pulseLabel: "SP-1 = 0x0EFF",
		pulseColor: C.rose,
		busActive: true,
		aluOp: "DEC",
	},
	{
		id: "int-2",
		chapterIndex: 4,
		startFrame: 2980,
		endFrame: 3170,
		stepTag: "INT · T2",
		rtl: "(PC) → MDR → M(MAR)",
		title: "断点 PC 经 MDR 压入主存栈",
		detail: "打开 PCout/MDRin 将断点 0x0104 送 MDR，再发 MemW 写入 M[0x0EFF]",
		explainHint: "中断第 2 步：把当前 PC 中的断点地址 0x0104 经 MDR 写入栈顶 M[0x0EFF] 保存",
		actionHint: "激活 PCout / MDRin 与 MemW：断点 0x0104 先上总线进 MDR，再写入主存栈顶",
		resultSummary: "断点 0x0104 已安全压入 M[0x0EFF]（注意：仅存断点 PC，通用寄存器由软件保护）",
		signals: ["PCout", "MDRin", "MemW", "MDRoutE"],
		activeUnits: ["PC", "BUS", "MDR", "MEM", "MAR", "CU"],
		sourceUnit: "PC",
		targetUnit: "MEM",
		viaUnits: ["MDR", "MAR"],
		pulsePath: [
			ANCHOR.PC_BUS,
			[BUS_X, 68],
			[BUS_X, 250],
			ANCHOR.MDR_BUS,
			ANCHOR.MDR_MEM,
			ANCHOR.MEM_DATA,
			[100, 270],
		],
		pulseLabel: "断点 0x0104",
		pulseColor: C.rose,
		busActive: true,
		memWrite: true,
		memHighlightAddr: "0x0EFF",
	},
	{
		id: "int-3",
		chapterIndex: 4,
		startFrame: 3170,
		endFrame: 3360,
		stepTag: "INT · T3",
		rtl: "Vector → PC (关中断)",
		title: "中断向量入口地址送入 PC",
		detail: "CU 置关中断标志，并将中断服务程序入口向量 0x0800 装入 PC",
		explainHint: "中断第 3 步：CU 关中断 (EINT=0) 并把中断向量地址 0x0800 送 PC，准备跳转服务程序",
		actionHint: "激活 IntVec 与 PCin：中断向量 0x0800 由 CU 经内部总线装入 PC",
		resultSummary: "PC 已跳转至中断入口 0x0800，中断周期完成！下一步总结 408 必考 Y/Z 原理",
		signals: ["IntVec", "PCin", "EINT=0"],
		activeUnits: ["CU", "BUS", "PC"],
		sourceUnit: "CU",
		targetUnit: "PC",
		pulsePath: [
			[148, 430],
			[BUS_X, 430],
			[BUS_X, 68],
			ANCHOR.PC_BUS,
		],
		pulseLabel: "Vec 0x0800",
		pulseColor: C.rose,
		busActive: true,
	},
	{
		id: "int-4",
		chapterIndex: 4,
		startFrame: 3360,
		endFrame: 3600,
		stepTag: "408 必考",
		rtl: "为何单总线必须设置 Y 与 Z 暂存器？",
		title: "Y / Z 暂存器存在性 + 408 高频总结",
		detail: "单总线每拍只能传 1 个数；Y 锁存第一输入，Z 锁存输出防止 ALU 输出直接回灌总线造成竞争！",
		explainHint: "408 终极必考：请重点对照图中 Y、ALU、Z 与单总线，理解双暂存器缺一不可的原因",
		actionHint: "Y 解决“总线每拍仅传 1 数，ALU 需双输入”；Z 解决“传 B 时总线被占，结果不能直回”",
		resultSummary: "全篇复盘完成：IF 取指令 · IND 取 EA · EX 用 Y/Z 运算 · INT 隐指令压栈存断点",
		signals: ["1数/周期", "Y锁存A端", "Z隔离输出", "硬件隐指令"],
		activeUnits: ["BUS", "Y", "ALU", "Z"],
		focusUnits: ["BUS", "Y", "ALU", "Z"],
		busActive: true,
		showYZConflictNote: true,
	},
];

// ============================================================================
// 4. GEOMETRY & STATE HELPERS
// ============================================================================
function pointOnPolyline(
	pts: Array<[number, number]>,
	tRaw: number,
): { x: number; y: number } {
	if (pts.length === 0) return { x: 0, y: 0 };
	if (pts.length === 1) return { x: pts[0][0], y: pts[0][1] };
	const t = Math.max(0, Math.min(1, tRaw));
	const segLens: number[] = [];
	let totalLen = 0;
	for (let i = 0; i < pts.length - 1; i++) {
		const dx = pts[i + 1][0] - pts[i][0];
		const dy = pts[i + 1][1] - pts[i][1];
		const len = Math.hypot(dx, dy);
		segLens.push(len);
		totalLen += len;
	}
	if (totalLen <= 0.0001) return { x: pts[0][0], y: pts[0][1] };
	const target = t * totalLen;
	let acc = 0;
	for (let i = 0; i < segLens.length; i++) {
		const nextAcc = acc + segLens[i];
		if (target <= nextAcc || i === segLens.length - 1) {
			const localT =
				segLens[i] > 0.0001 ? (target - acc) / segLens[i] : 0;
			return {
				x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * localT,
				y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * localT,
			};
		}
		acc = nextAcc;
	}
	const last = pts[pts.length - 1];
	return { x: last[0], y: last[1] };
}

function polylineToPathD(pts: Array<[number, number]>): string {
	if (pts.length === 0) return "";
	return pts
		.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p[0]} ${p[1]}`)
		.join(" ");
}

function formatTime(frame: number): string {
	const totalSec = Math.floor(frame / VIDEO_FPS);
	const mm = Math.floor(totalSec / 60)
		.toString()
		.padStart(2, "0");
	const ss = (totalSec % 60).toString().padStart(2, "0");
	return `${mm}:${ss}`;
}

function stepCommitFrame(stepId: string, ratio: number = 0.7): number {
	const s = MICRO_STEPS.find((item) => item.id === stepId);
	if (!s) return Number.MAX_SAFE_INTEGER;
	return Math.round(s.startFrame + (s.endFrame - s.startFrame) * ratio);
}

interface RegisterSnapshot {
	pc: string;
	mar: string;
	mdr: string;
	ir: string;
	r0: string;
	r1: string;
	r2: string;
	sp: string;
	y: string;
	z: string;
	stackTopVal: string;
}

function getRegisterSnapshot(frame: number): RegisterSnapshot {
	let pc: string = "0x0100";
	let mar: string = "0x0000";
	let mdr: string = "0x0000";
	let ir: string = "NOP";
	const r0: string = "0x0000";
	let r1: string = "0x0015";
	const r2: string = "0x0200";
	let sp: string = "0x0F00";
	let y: string = "0x0000";
	let z: string = "0x0000";
	let stackTopVal: string = "— (空闲)";

	// IF updates (synced to packet arrival at end of Beat 2)
	if (frame >= stepCommitFrame("if-1", 0.7)) mar = "0x0100";
	if (frame >= stepCommitFrame("if-2", 0.7)) mdr = "ADD R1,(R2)";
	if (frame >= stepCommitFrame("if-3", 0.56)) z = "0x0104";
	if (frame >= stepCommitFrame("if-3", 0.72)) pc = "0x0104";
	if (frame >= stepCommitFrame("if-4", 0.7)) ir = "ADD R1,(R2)";

	// IND updates
	if (frame >= stepCommitFrame("ind-1", 0.7)) mar = "0x0200";
	if (frame >= stepCommitFrame("ind-2", 0.7)) mdr = "0x0240";
	if (frame >= stepCommitFrame("ind-3", 0.7)) mar = "0x0240";

	// EX updates
	if (frame >= stepCommitFrame("ex-1", 0.7)) mdr = "0x002B";
	if (frame >= stepCommitFrame("ex-2", 0.7)) y = "0x0015";
	if (frame >= stepCommitFrame("ex-3", 0.7)) z = "0x0040";
	if (frame >= stepCommitFrame("ex-4", 0.7)) r1 = "0x0040";

	// INT updates
	if (frame >= stepCommitFrame("int-1", 0.58)) z = "0x0EFF";
	if (frame >= stepCommitFrame("int-1", 0.72)) {
		sp = "0x0EFF";
		mar = "0x0EFF";
	}
	if (frame >= stepCommitFrame("int-2", 0.55)) mdr = "0x0104";
	if (frame >= stepCommitFrame("int-2", 0.72)) stackTopVal = "0x0104 (断点)";
	if (frame >= stepCommitFrame("int-3", 0.7)) pc = "0x0800";

	return { pc, mar, mdr, ir, r0, r1, r2, sp, y, z, stackTopVal };
}

// ============================================================================
// 5. MAIN REMOTION COMPONENT
// ============================================================================
export const CoCpuDatapathLesson: React.FC<CoCpuDatapathLessonProps> = ({
	lessonTitle,
}) => {
	const frame = useCurrentFrame();

	// Resolve active chapter
	let chapterIdx = 0;
	for (let i = 0; i < CHAPTERS.length; i++) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
		}
	}
	const ch = CHAPTERS[chapterIdx];

	// Resolve active micro-operation step
	let activeStep = MICRO_STEPS[0];
	for (let i = 0; i < MICRO_STEPS.length; i++) {
		const s = MICRO_STEPS[i];
		if (frame >= s.startFrame && frame < s.endFrame) {
			activeStep = s;
			break;
		}
		if (frame >= MICRO_STEPS[MICRO_STEPS.length - 1].startFrame) {
			activeStep = MICRO_STEPS[MICRO_STEPS.length - 1];
		}
	}

	const chapterSteps = MICRO_STEPS.filter(
		(s) => s.chapterIndex === chapterIdx,
	);
	const regs = getRegisterSnapshot(frame);

	// Step progress [0, 1] and 3-Beat phase resolution
	const stepDuration = Math.max(1, activeStep.endFrame - activeStep.startFrame);
	const rawStepT = (frame - activeStep.startFrame) / stepDuration;
	const stepT = Math.max(0, Math.min(1, rawStepT));

	const beatPhase: BeatPhase =
		stepT < BEAT1_END
			? "explain"
			: stepT < BEAT2_END
				? "animate"
				: "summary";

	const isExplain = beatPhase === "explain";
	const isAnimate = beatPhase === "animate";
	const isSummary = beatPhase === "summary";
	const signalsEngaged = !isExplain; // Signals arm in Beat 1, fully fire in Beat 2 & hold in Beat 3

	// Local progress inside each beat [0, 1]
	const beat1Progress = interpolate(stepT, [0, BEAT1_END], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const beat2Progress = interpolate(stepT, [BEAT1_END, BEAT2_END], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const beat3Progress = interpolate(stepT, [BEAT2_END, 1], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	// Data packet ONLY moves during Beat 2 [0.35, 0.75]
	const pulseT = interpolate(stepT, [BEAT1_END + 0.02, BEAT2_END - 0.02], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const pulseOpacity = interpolate(
		stepT,
		[BEAT1_END, BEAT1_END + 0.04, BEAT2_END - 0.03, BEAT2_END + 0.03],
		[0, 1, 1, 0],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		},
	);

	// Smooth breathing wave for focus halos
	const glowWave = 0.5 + 0.5 * Math.sin((frame / 11) * Math.PI);
	const dashOffset = -(frame * 0.9);

	const isUnitActive = (u: UnitId): boolean =>
		activeStep.activeUnits.includes(u);
	const hasSignal = (sig: string): boolean => activeStep.signals.includes(sig);
	const isSignalLive = (sig: string): boolean =>
		signalsEngaged && hasSignal(sig);

	const getBoxStyle = (
		u: UnitId,
		baseFill: string = C.bg,
	): { fill: string; stroke: string; strokeWidth: number } => {
		const active = isUnitActive(u);
		let fill: string = baseFill;
		let stroke: string = C.borderStrong;
		let strokeWidth = 1.6;
		if (active) {
			if (isSummary && u === activeStep.targetUnit) {
				fill = C.emeraldSoft;
				stroke = C.emerald;
				strokeWidth = 2.6;
			} else if (isExplain) {
				fill = baseFill === C.bg ? "#FFFFFF" : C.card;
				stroke = ch.accent;
				strokeWidth = 2.0;
			} else {
				fill = ch.accentBg;
				stroke = ch.accent;
				strokeWidth = 2.4;
			}
		}
		return { fill, stroke, strokeWidth };
	};

	const gatePillColor = (
		sigMatch: boolean,
	): { bg: string; fg: string; border: string; dashed: boolean } => {
		if (sigMatch && signalsEngaged) {
			return { bg: ch.accent, fg: "#FFFFFF", border: ch.accent, dashed: false };
		}
		if (sigMatch && isExplain) {
			return { bg: C.amberSoft, fg: C.amberDark, border: C.amber, dashed: true };
		}
		return { bg: C.cardAlt, fg: C.textMuted, border: C.border, dashed: false };
	};

	// Helper to render a tri-state gate tag along a bus tap
	const renderGateBadge = (
		x: number,
		y: number,
		label: string,
		sigMatch: boolean,
		w: number = 46,
	) => {
		const colors = gatePillColor(sigMatch);
		return (
			<g>
				<rect
					x={x - w / 2}
					y={y - 9}
					width={w}
					height={18}
					rx={5}
					fill={colors.bg}
					stroke={colors.border}
					strokeWidth={sigMatch ? 1.4 : 1}
					strokeDasharray={colors.dashed ? "3 2" : undefined}
				/>
				<text
					x={x}
					y={y + 3.5}
					textAnchor="middle"
					fontSize={9.5}
					fontWeight={sigMatch ? 800 : 600}
					fontFamily={FONT_MONO}
					fill={colors.fg}
				>
					{label}
				</text>
			</g>
		);
	};

	// Helper to render a pulsing dashed focus halo & floating role tag around any UnitId
	const renderFocusHalo = (
		u: UnitId,
		color: string,
		tagText: string | null,
		mode: "pulse" | "steady" | "done",
	) => {
		const b = UNIT_BOUNDS[u];
		const pad = mode === "pulse" ? 4.5 + 2.5 * glowWave : 4.5;
		const opacity =
			mode === "pulse" ? 0.72 + 0.28 * glowWave : mode === "done" ? 0.95 : 0.48;

		// Compute safe tag coordinates that never overlap neighboring boxes
		let tx = b.x + b.w / 2;
		let ty = b.y - 14;
		if (b.tagPos === "bottom") {
			tx = b.x + b.w / 2;
			ty = b.y + b.h + 15;
		} else if (b.tagPos === "right") {
			tx = b.x + b.w + 40;
			ty = b.y + b.h / 2;
		} else if (b.tagPos === "gpr-top-left") {
			tx = 486;
			ty = 24;
		} else if (b.tagPos === "gpr-top-right") {
			tx = 648;
			ty = 24;
		}

		// Clamp tag horizontally inside SVG canvas
		const pillW = tagText ? Math.max(54, tagText.length * 10 + 16) : 0;
		const safeTx = Math.max(pillW / 2 + 8, Math.min(732 - pillW / 2, tx));
		const safeTy = Math.max(16, Math.min(514, ty));

		return (
			<g key={`halo-${u}-${mode}-${tagText ?? "none"}`}>
				<rect
					x={b.x - pad}
					y={b.y - pad}
					width={b.w + pad * 2}
					height={b.h + pad * 2}
					rx={b.rx + 4}
					fill="none"
					stroke={color}
					strokeWidth={mode === "pulse" ? 2.6 : mode === "done" ? 2.4 : 1.8}
					strokeDasharray={mode === "done" ? undefined : "7 4"}
					strokeDashoffset={mode === "pulse" ? dashOffset : 0}
					opacity={opacity}
				/>
				{tagText && (
					<g transform={`translate(${safeTx}, ${safeTy})`}>
						<rect
							x={-pillW / 2}
							y={-9}
							width={pillW}
							height={18}
							rx={9}
							fill={color}
							stroke="#FFFFFF"
							strokeWidth={1.4}
						/>
						<text
							x={0}
							y={3.5}
							textAnchor="middle"
							fontSize={9.2}
							fontWeight={800}
							fontFamily={FONT_SANS}
							fill="#FFFFFF"
						>
							{tagText}
						</text>
					</g>
				)}
			</g>
		);
	};

	// Pulse coordinates
	const pulsePt = activeStep.pulsePath
		? pointOnPolyline(activeStep.pulsePath, pulseT)
		: null;
	const pulseColor: string = activeStep.pulseColor ?? ch.accent;

	// Memory rows
	const memRows = [
		{ addr: "0x0100", val: "ADD R1,(R2)", tag: "指令" },
		{ addr: "0x0200", val: "0x0240", tag: "EA 指针" },
		{ addr: "0x0240", val: "0x002B (43)", tag: "操作数" },
		{ addr: "0x0EFF", val: regs.stackTopVal, tag: "中断栈" },
	];

	// Cycle stage badge
	const cycleStages = [
		{ id: "IF", label: "IF 取指", active: chapterIdx === 1, done: chapterIdx > 1, color: C.sky },
		{ id: "IND", label: "IND 间址", active: chapterIdx === 2, done: chapterIdx > 2, color: C.amber },
		{ id: "EX", label: "EX 执行", active: chapterIdx === 3, done: chapterIdx > 3, color: C.emerald },
		{ id: "INT", label: "INT 中断", active: chapterIdx === 4, done: false, color: C.rose },
	];

	// Control signal bank for the middle right card
	const allSignals = [
		"PCout",
		"PCin",
		"MARin",
		"MemR",
		"MemW",
		"MDRinE",
		"MDRin",
		"MDRout",
		"IRin",
		"R1out",
		"R1in",
		"R2out",
		"SPout",
		"Yin",
		"ALU_ADD",
		"ALU_DEC",
		"Zin",
		"Zout",
		"IntVec",
	];

	const busLive = activeStep.busActive && signalsEngaged;
	const busStroke: string = busLive
		? ch.accent
		: activeStep.busActive && isExplain
			? C.amber
			: "#94A3B8";
	const busRailBg: string = busLive
		? ch.accentBg
		: activeStep.busActive && isExplain
			? C.amberSoft
			: "#F1F5F9";

	// Callout banner theme by BeatPhase
	const calloutTheme = isExplain
		? {
				bg: C.amberSoft,
				border: C.amber,
				badgeBg: C.amber,
				badgeText: "📖 先看要点 · 停顿阅读",
				body: activeStep.explainHint,
				textColor: C.textPrimary,
			}
		: isAnimate
			? {
					bg: ch.accentBg,
					border: ch.accent,
					badgeBg: ch.accent,
					badgeText: "⚡ 正在执行 · 信号流动",
					body: activeStep.actionHint,
					textColor: C.textPrimary,
				}
			: {
					bg: C.emeraldSoft,
					border: C.emerald,
					badgeBg: C.emerald,
					badgeText: "✓ 本步完成 · 状态确认",
					body: activeStep.resultSummary,
					textColor: C.emeraldDark,
				};

	// Build focus halos for current beat
	const renderStepFocusHalos = () => {
		const nodes: React.ReactNode[] = [];
		const hideRightTags = Boolean(activeStep.showYZConflictNote);

		if (isExplain) {
			if (activeStep.sourceUnit && activeStep.targetUnit) {
				if (activeStep.sourceUnit === activeStep.targetUnit) {
					nodes.push(
						renderFocusHalo(
							activeStep.sourceUnit,
							C.amber,
							`源/目标: ${UNIT_BOUNDS[activeStep.sourceUnit].shortName}`,
							"pulse",
						),
					);
				} else {
					nodes.push(
						renderFocusHalo(
							activeStep.sourceUnit,
							C.amber,
							`① 源: ${UNIT_BOUNDS[activeStep.sourceUnit].shortName}`,
							"pulse",
						),
					);
					nodes.push(
						renderFocusHalo(
							activeStep.targetUnit,
							ch.accent,
							`② 目标: ${UNIT_BOUNDS[activeStep.targetUnit].shortName}`,
							"pulse",
						),
					);
				}
				if (activeStep.viaUnits) {
					for (const vu of activeStep.viaUnits) {
						nodes.push(renderFocusHalo(vu, ch.accent, null, "steady"));
					}
				}
			} else if (activeStep.focusUnits) {
				for (const fu of activeStep.focusUnits) {
					const showTag = !hideRightTags && fu !== "BUS";
					nodes.push(
						renderFocusHalo(
							fu,
							C.amber,
							showTag ? `重点: ${UNIT_BOUNDS[fu].shortName}` : null,
							"pulse",
						),
					);
				}
			}
		} else if (isAnimate) {
			if (activeStep.sourceUnit) {
				nodes.push(renderFocusHalo(activeStep.sourceUnit, ch.accent, null, "steady"));
			}
			if (activeStep.targetUnit && activeStep.targetUnit !== activeStep.sourceUnit) {
				nodes.push(renderFocusHalo(activeStep.targetUnit, ch.accent, null, "steady"));
			}
		} else if (isSummary) {
			if (activeStep.targetUnit) {
				nodes.push(
					renderFocusHalo(
						activeStep.targetUnit,
						C.emerald,
						`✓ ${UNIT_BOUNDS[activeStep.targetUnit].shortName} 已更新`,
						"done",
					),
				);
			} else if (activeStep.focusUnits) {
				for (const fu of activeStep.focusUnits) {
					nodes.push(renderFocusHalo(fu, C.emerald, null, "done"));
				}
			}
		}

		return nodes;
	};

	return (
		<AbsoluteFill
			style={{
				backgroundColor: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				padding: "12px 18px 10px 18px",
				display: "flex",
				flexDirection: "column",
				gap: 8,
				boxSizing: "border-box",
				overflow: "hidden",
			}}
		>
			{/* ================================================================
			    BAND 1: HEADER & CHAPTER PROGRESS PILLS
			    ================================================================ */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					height: 40,
					flexShrink: 0,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<span
						style={{
							padding: "3px 9px",
							borderRadius: 6,
							backgroundColor: ch.accentBg,
							color: ch.accent,
							border: `1.5px solid ${ch.accent}`,
							fontSize: 11.5,
							fontWeight: 800,
							letterSpacing: 0.2,
						}}
					>
						408 计组 · 单总线 CPU
					</span>
					<span
						style={{
							fontSize: 18,
							fontWeight: 800,
							color: C.textPrimary,
							letterSpacing: -0.2,
						}}
					>
						{lessonTitle ?? "单总线 CPU 指令周期与数据通路微操作"}
					</span>
					<span
						style={{
							padding: "2px 8px",
							borderRadius: 6,
							backgroundColor: C.cardAlt,
							border: `1px solid ${C.border}`,
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 700,
							color: C.indigoDark,
						}}
					>
						ADD R1, (R2)
					</span>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					{CHAPTERS.map((item, idx) => {
						const isCurrent = idx === chapterIdx;
						const isPast = idx < chapterIdx;
						let pillBg: string = C.card;
						let pillBorder: string = C.border;
						let pillColor: string = C.textMuted;
						if (isCurrent) {
							pillBg = item.accent;
							pillBorder = item.accent;
							pillColor = "#FFFFFF";
						} else if (isPast) {
							pillBg = item.accentBg;
							pillBorder = item.accent;
							pillColor = item.accent;
						}
						return (
							<div
								key={item.id}
								style={{
									padding: "3px 8px",
									borderRadius: 999,
									backgroundColor: pillBg,
									border: `1.2px solid ${pillBorder}`,
									fontSize: 11,
									fontWeight: isCurrent ? 800 : 600,
									color: pillColor,
									whiteSpace: "nowrap",
								}}
							>
								{item.shortLabel}
							</div>
						);
					})}
					<span
						style={{
							marginLeft: 4,
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 700,
							color: C.textMuted,
						}}
					>
						{formatTime(frame)} / {formatTime(DURATION_IN_FRAMES)}
					</span>
				</div>
			</div>

			{/* ================================================================
			    BAND 2: CHAPTER BANNER & RTL FORMULA STRIP
			    ================================================================ */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					padding: "6px 12px",
					borderRadius: 8,
					backgroundColor: C.card,
					border: `1px solid ${C.border}`,
					borderLeft: `4px solid ${ch.accent}`,
					height: 36,
					flexShrink: 0,
					boxSizing: "border-box",
					gap: 12,
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 8,
						minWidth: 0,
					}}
				>
					<span
						style={{
							fontSize: 13,
							fontWeight: 800,
							color: ch.accent,
							whiteSpace: "nowrap",
						}}
					>
						{ch.label}
					</span>
					<span
						style={{
							fontSize: 12,
							color: C.textSecondary,
							fontWeight: 500,
							whiteSpace: "nowrap",
							overflow: "hidden",
							textOverflow: "ellipsis",
						}}
					>
						— {ch.description}
					</span>
				</div>
				<div
					style={{
						padding: "2px 9px",
						borderRadius: 6,
						backgroundColor: ch.accentBg,
						color: ch.accent,
						fontFamily: FONT_MONO,
						fontSize: 11,
						fontWeight: 700,
						whiteSpace: "nowrap",
						flexShrink: 0,
					}}
				>
					{ch.formula}
				</div>
			</div>

			{/* ================================================================
			    BAND 3: MAIN 2-COLUMN WORKSPACE (LEFT: SVG DATAPATH, RIGHT: MICRO-OPS)
			    ================================================================ */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1.34fr 0.92fr",
					gap: 12,
					flex: 1,
					minHeight: 0,
				}}
			>
				{/* ---- LEFT COLUMN: 3-BEAT CALLOUT + SINGLE-BUS CPU SVG ---- */}
				<div
					style={{
						backgroundColor: C.card,
						border: `1.2px solid ${C.border}`,
						borderRadius: 12,
						padding: "8px 10px",
						display: "flex",
						flexDirection: "column",
						position: "relative",
						minHeight: 0,
						gap: 5,
					}}
				>
					{/* Datapath Top Bar */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							flexShrink: 0,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<span
								style={{
									fontSize: 12.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								单总线 CPU 数据通路架构 (Single-Bus Datapath)
							</span>
							<span
								style={{
									padding: "1px 7px",
									borderRadius: 999,
									backgroundColor: isExplain
										? C.amberBg
										: isSummary
											? C.emeraldBg
											: activeStep.busActive
												? ch.accentBg
												: C.cardAlt,
									color: isExplain
										? C.amberDark
										: isSummary
											? C.emeraldDark
											: activeStep.busActive
												? ch.accent
												: C.textMuted,
									fontSize: 10.2,
									fontWeight: 800,
									fontFamily: FONT_MONO,
								}}
							>
								{isExplain
									? "⏸ 先读要点"
									: isSummary
										? "✓ 状态保持"
										: activeStep.busActive
											? "● BUS ACTIVE"
											: "○ BUS IDLE (主存/内部)"}
							</span>
						</div>
						<span
							style={{
								fontSize: 11,
								fontFamily: FONT_MONO,
								fontWeight: 700,
								color: ch.accent,
							}}
						>
							{activeStep.stepTag}: {activeStep.rtl}
						</span>
					</div>

					{/* 3-BEAT EXPLAIN-FIRST CALLOUT BANNER */}
					<div
						style={{
							backgroundColor: calloutTheme.bg,
							border: `1.4px solid ${calloutTheme.border}`,
							borderLeft: `4px solid ${calloutTheme.border}`,
							borderRadius: 8,
							padding: "5px 10px",
							display: "flex",
							flexDirection: "column",
							gap: 4,
							flexShrink: 0,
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
							<div style={{ display: "flex", alignItems: "center", gap: 7 }}>
								<span
									style={{
										padding: "1.5px 8px",
										borderRadius: 999,
										backgroundColor: calloutTheme.badgeBg,
										color: "#FFFFFF",
										fontSize: 10.2,
										fontWeight: 800,
										whiteSpace: "nowrap",
									}}
								>
									{calloutTheme.badgeText}
								</span>
								<span
									style={{
										fontSize: 11,
										fontWeight: 800,
										color: C.textSecondary,
									}}
								>
									{activeStep.title}
								</span>
							</div>

							{/* 3-Beat Rhythm Progress Indicator */}
							<div
								style={{
									display: "flex",
									alignItems: "center",
									gap: 5,
									flexShrink: 0,
								}}
							>
								{[
									{
										id: "b1",
										label: "1.先读要点",
										active: isExplain,
										done: !isExplain,
										progress: beat1Progress,
										color: C.amber,
									},
									{
										id: "b2",
										label: "2.总线执行",
										active: isAnimate,
										done: isSummary,
										progress: beat2Progress,
										color: ch.accent,
									},
									{
										id: "b3",
										label: "3.状态确认",
										active: isSummary,
										done: false,
										progress: beat3Progress,
										color: C.emerald,
									},
								].map((b) => (
									<div
										key={b.id}
										style={{
											display: "flex",
											flexDirection: "column",
											gap: 2,
											width: 66,
										}}
									>
										<span
											style={{
												fontSize: 9.2,
												fontWeight: b.active ? 800 : 600,
												color: b.active
													? b.color
													: b.done
														? C.emeraldDark
														: C.textMuted,
												textAlign: "center",
												lineHeight: 1,
											}}
										>
											{b.done ? `✓ ${b.label.slice(2)}` : b.label}
										</span>
										<div
											style={{
												height: 3.5,
												borderRadius: 999,
												backgroundColor: "#E2E8F0",
												overflow: "hidden",
											}}
										>
											<div
												style={{
													height: "100%",
													width: `${Math.round(
														(b.done ? 1 : b.active ? b.progress : 0) * 100,
													)}%`,
													backgroundColor: b.done ? C.emerald : b.color,
													borderRadius: 999,
												}}
											/>
										</div>
									</div>
								))}
							</div>
						</div>

						<div
							style={{
								fontSize: 12.2,
								fontWeight: 700,
								color: calloutTheme.textColor,
								lineHeight: 1.3,
								whiteSpace: "nowrap",
								overflow: "hidden",
								textOverflow: "ellipsis",
							}}
						>
							{calloutTheme.body}
						</div>
					</div>

					{/* SINGLE-BUS DATAPATH SVG DIAGRAM */}
					<svg
						viewBox="0 0 740 530"
						style={{
							width: "100%",
							height: "100%",
							flex: 1,
							minHeight: 0,
							display: "block",
						}}
					>
						<defs>
							<filter id="pulseGlow" x="-40%" y="-40%" width="180%" height="180%">
								<feGaussianBlur stdDeviation="4" result="blur" />
								<feMerge>
									<feMergeNode in="blur" />
									<feMergeNode in="SourceGraphic" />
								</feMerge>
							</filter>
							<marker
								id="arrowSlate"
								viewBox="0 0 10 10"
								refX="8"
								refY="5"
								markerWidth="6"
								markerHeight="6"
								orient="auto-start-reverse"
							>
								<path d="M 0 1 L 10 5 L 0 9 z" fill="#94A3B8" />
							</marker>
							<marker
								id="arrowActive"
								viewBox="0 0 10 10"
								refX="8"
								refY="5"
								markerWidth="6"
								markerHeight="6"
								orient="auto-start-reverse"
							>
								<path d="M 0 1 L 10 5 L 0 9 z" fill={ch.accent} />
							</marker>
						</defs>

						{/* Subtle academic canvas */}
						<rect
							x={4}
							y={4}
							width={732}
							height={522}
							rx={10}
							fill="#FFFFFF"
							stroke={C.border}
							strokeWidth={1}
						/>

						{/* ====================================================
						    CENTRAL SINGLE INTERNAL BUS
						    ==================================================== */}
						<rect
							x={BUS_X - 11}
							y={24}
							width={22}
							height={480}
							rx={11}
							fill={busRailBg}
							stroke={busStroke}
							strokeWidth={busLive ? 2.4 : 1.6}
						/>
						<line
							x1={BUS_X - 4}
							y1={36}
							x2={BUS_X - 4}
							y2={492}
							stroke={busStroke}
							strokeWidth={1}
							strokeDasharray="4 4"
							opacity={0.55}
						/>
						<line
							x1={BUS_X + 4}
							y1={36}
							x2={BUS_X + 4}
							y2={492}
							stroke={busStroke}
							strokeWidth={1}
							strokeDasharray="4 4"
							opacity={0.55}
						/>
						<text
							x={BUS_X}
							y={518}
							textAnchor="middle"
							fontSize={10.5}
							fontWeight={800}
							fill={busLive ? ch.accent : C.textSecondary}
						>
							单内部总线 (Single Internal Bus)
						</text>

						{/* ====================================================
						    WIRES & CONNECTIONS TO INTERNAL BUS
						    ==================================================== */}
						{/* PC <-> Bus */}
						<line
							x1={288}
							y1={68}
							x2={BUS_X - 11}
							y2={68}
							stroke={
								isSignalLive("PCout") || isSignalLive("PCin")
									? ch.accent
									: C.borderStrong
							}
							strokeWidth={
								isSignalLive("PCout") || isSignalLive("PCin") ? 2.6 : 1.6
							}
						/>
						{/* MAR <- Bus */}
						<line
							x1={288}
							y1={160}
							x2={BUS_X - 11}
							y2={160}
							stroke={isSignalLive("MARin") ? ch.accent : C.borderStrong}
							strokeWidth={isSignalLive("MARin") ? 2.6 : 1.6}
						/>
						{/* MDR <-> Bus */}
						<line
							x1={288}
							y1={250}
							x2={BUS_X - 11}
							y2={250}
							stroke={
								isSignalLive("MDRout") || isSignalLive("MDRin")
									? ch.accent
									: C.borderStrong
							}
							strokeWidth={
								isSignalLive("MDRout") || isSignalLive("MDRin") ? 2.6 : 1.6
							}
						/>
						{/* IR <- Bus */}
						<line
							x1={288}
							y1={356}
							x2={BUS_X - 11}
							y2={356}
							stroke={isSignalLive("IRin") ? ch.accent : C.borderStrong}
							strokeWidth={isSignalLive("IRin") ? 2.6 : 1.6}
						/>
						{/* CU -> Bus (Interrupt Vector) */}
						<line
							x1={154}
							y1={430}
							x2={BUS_X - 11}
							y2={430}
							stroke={isSignalLive("IntVec") ? ch.accent : C.border}
							strokeWidth={isSignalLive("IntVec") ? 2.6 : 1.3}
							strokeDasharray={isSignalLive("IntVec") ? undefined : "4 3"}
						/>
						<text
							x={244}
							y={424}
							textAnchor="middle"
							fontSize={9}
							fontWeight={700}
							fontFamily={FONT_MONO}
							fill={isSignalLive("IntVec") ? ch.accent : C.textMuted}
						>
							IntVec (中断向量)
						</text>

						{/* MAR -> Main Memory (Address Bus) */}
						<line
							x1={184}
							y1={160}
							x2={152}
							y2={160}
							stroke={
								signalsEngaged && (activeStep.memRead || activeStep.memWrite)
									? ch.accent
									: C.borderStrong
							}
							strokeWidth={
								signalsEngaged && (activeStep.memRead || activeStep.memWrite)
									? 2.6
									: 1.6
							}
							markerEnd={
								signalsEngaged && (activeStep.memRead || activeStep.memWrite)
									? "url(#arrowActive)"
									: "url(#arrowSlate)"
							}
						/>
						<text
							x={168}
							y={152}
							textAnchor="middle"
							fontSize={8.5}
							fontWeight={700}
							fill={C.textMuted}
						>
							AB
						</text>

						{/* Main Memory <-> MDR (Data Bus) */}
						<line
							x1={152}
							y1={250}
							x2={184}
							y2={250}
							stroke={
								signalsEngaged && (activeStep.memRead || activeStep.memWrite)
									? ch.accent
									: C.borderStrong
							}
							strokeWidth={
								signalsEngaged && (activeStep.memRead || activeStep.memWrite)
									? 2.6
									: 1.6
							}
						/>
						<text
							x={168}
							y={242}
							textAnchor="middle"
							fontSize={8.5}
							fontWeight={700}
							fill={C.textMuted}
						>
							DB
						</text>

						{/* IR -> CU (OP code) */}
						<line
							x1={184}
							y1={372}
							x2={156}
							y2={372}
							stroke={
								isSignalLive("OP(IR)→CU") ? C.indigo : C.borderStrong
							}
							strokeWidth={isSignalLive("OP(IR)→CU") ? 2.6 : 1.5}
							markerEnd={
								isSignalLive("OP(IR)→CU")
									? "url(#arrowActive)"
									: "url(#arrowSlate)"
							}
						/>
						<text
							x={170}
							y={364}
							textAnchor="middle"
							fontSize={8.5}
							fontWeight={700}
							fill={isSignalLive("OP(IR)→CU") ? C.indigo : C.textMuted}
						>
							OP
						</text>

						{/* Bus <-> GPRs */}
						<line
							x1={BUS_X + 11}
							y1={96}
							x2={420}
							y2={96}
							stroke={
								isSignalLive("R1out") || isSignalLive("R1in")
									? ch.accent
									: C.borderStrong
							}
							strokeWidth={
								isSignalLive("R1out") || isSignalLive("R1in") ? 2.6 : 1.5
							}
						/>
						<line
							x1={BUS_X + 11}
							y1={126}
							x2={420}
							y2={126}
							stroke={isSignalLive("R2out") ? ch.accent : C.borderStrong}
							strokeWidth={isSignalLive("R2out") ? 2.6 : 1.5}
						/>
						<line
							x1={BUS_X + 11}
							y1={156}
							x2={420}
							y2={156}
							stroke={
								isSignalLive("SPout") || isSignalLive("SPin")
									? ch.accent
									: C.borderStrong
							}
							strokeWidth={
								isSignalLive("SPout") || isSignalLive("SPin") ? 2.6 : 1.5
							}
						/>

						{/* Bus -> Y */}
						<line
							x1={BUS_X + 11}
							y1={236}
							x2={420}
							y2={236}
							stroke={isSignalLive("Yin") ? ch.accent : C.borderStrong}
							strokeWidth={isSignalLive("Yin") ? 2.6 : 1.6}
						/>

						{/* Y -> ALU (Input A) */}
						<line
							x1={484}
							y1={268}
							x2={484}
							y2={310}
							stroke={
								signalsEngaged && isUnitActive("ALU") && isUnitActive("Y")
									? ch.accent
									: C.borderStrong
							}
							strokeWidth={
								signalsEngaged && isUnitActive("ALU") && isUnitActive("Y")
									? 2.6
									: 1.8
							}
							markerEnd={
								signalsEngaged && isUnitActive("ALU") && isUnitActive("Y")
									? "url(#arrowActive)"
									: "url(#arrowSlate)"
							}
						/>
						<text
							x={496}
							y={292}
							fontSize={9}
							fontWeight={700}
							fontFamily={FONT_MONO}
							fill={C.textMuted}
						>
							In A
						</text>

						{/* Bus -> ALU (Direct Input B) */}
						<line
							x1={BUS_X + 11}
							y1={344}
							x2={450}
							y2={344}
							stroke={
								isSignalLive("ALU_ADD") || isSignalLive("ALU_DEC")
									? ch.accent
									: C.borderStrong
							}
							strokeWidth={
								isSignalLive("ALU_ADD") || isSignalLive("ALU_DEC") ? 2.6 : 1.6
							}
							markerEnd={
								isSignalLive("ALU_ADD") || isSignalLive("ALU_DEC")
									? "url(#arrowActive)"
									: "url(#arrowSlate)"
							}
						/>
						<text
							x={396}
							y={336}
							textAnchor="middle"
							fontSize={9}
							fontWeight={700}
							fontFamily={FONT_MONO}
							fill={
								isSignalLive("ALU_ADD") || isSignalLive("ALU_DEC")
									? ch.accent
									: C.textMuted
							}
						>
							In B (直通)
						</text>

						{/* ALU -> Z */}
						<line
							x1={528}
							y1={384}
							x2={528}
							y2={414}
							stroke={isSignalLive("Zin") ? ch.accent : C.borderStrong}
							strokeWidth={isSignalLive("Zin") ? 2.6 : 1.8}
							markerEnd={
								isSignalLive("Zin")
									? "url(#arrowActive)"
									: "url(#arrowSlate)"
							}
						/>

						{/* Z -> Bus */}
						<line
							x1={420}
							y1={448}
							x2={BUS_X + 11}
							y2={448}
							stroke={isSignalLive("Zout") ? ch.accent : C.borderStrong}
							strokeWidth={isSignalLive("Zout") ? 2.6 : 1.6}
						/>

						{/* ====================================================
						    LEFT SIDE COMPONENTS: MAIN MEMORY, PC, MAR, MDR, IR, CU
						    ==================================================== */}

						{/* MAIN MEMORY (M) */}
						{(() => {
							const st = getBoxStyle("MEM", C.card);
							return (
								<g>
									<rect
										x={16}
										y={96}
										width={132}
										height={208}
										rx={9}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={82}
										y={114}
										textAnchor="middle"
										fontSize={11.5}
										fontWeight={800}
										fill={C.textPrimary}
									>
										主存储器 (M)
									</text>
									<text
										x={82}
										y={127}
										textAnchor="middle"
										fontSize={9}
										fontWeight={700}
										fontFamily={FONT_MONO}
										fill={
											signalsEngaged && activeStep.memRead
												? C.sky
												: signalsEngaged && activeStep.memWrite
													? C.rose
													: C.textMuted
										}
									>
										{signalsEngaged && activeStep.memRead
											? "● MemR (读主存)"
											: signalsEngaged && activeStep.memWrite
												? "● MemW (写主存)"
												: "Main Memory"}
									</text>

									{memRows.map((row, idx) => {
										const ry = 136 + idx * 40;
										const isHit =
											activeStep.memHighlightAddr === row.addr;
										let rowFill: string = "#FFFFFF";
										let rowStroke: string = C.border;
										if (isHit) {
											rowFill = isExplain ? C.amberSoft : ch.accentBg;
											rowStroke = isExplain ? C.amber : ch.accent;
										}
										return (
											<g key={row.addr}>
												<rect
													x={23}
													y={ry}
													width={118}
													height={34}
													rx={6}
													fill={rowFill}
													stroke={rowStroke}
													strokeWidth={isHit ? 1.8 : 1}
												/>
												<text
													x={29}
													y={ry + 13}
													fontSize={9}
													fontWeight={800}
													fontFamily={FONT_MONO}
													fill={isHit ? rowStroke : C.textMuted}
												>
													{row.addr}
												</text>
												<text
													x={135}
													y={ry + 13}
													textAnchor="end"
													fontSize={8.5}
													fontWeight={700}
													fill={C.textMuted}
												>
													{row.tag}
												</text>
												<text
													x={29}
													y={ry + 27}
													fontSize={10}
													fontWeight={800}
													fontFamily={FONT_MONO}
													fill={C.textPrimary}
												>
													{row.val}
												</text>
											</g>
										);
									})}
								</g>
							);
						})()}

						{/* PC */}
						{(() => {
							const st = getBoxStyle("PC");
							return (
								<g>
									<rect
										x={184}
										y={38}
										width={104}
										height={58}
										rx={8}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={194}
										y={56}
										fontSize={11.5}
										fontWeight={800}
										fill={C.textPrimary}
									>
										PC
									</text>
									<text
										x={278}
										y={56}
										textAnchor="end"
										fontSize={9}
										fontWeight={600}
										fill={C.textMuted}
									>
										程序计数器
									</text>
									<text
										x={236}
										y={82}
										textAnchor="middle"
										fontSize={14}
										fontWeight={800}
										fontFamily={FONT_MONO}
										fill={isUnitActive("PC") ? ch.accent : C.textPrimary}
									>
										{regs.pc}
									</text>
								</g>
							);
						})()}

						{/* MAR */}
						{(() => {
							const st = getBoxStyle("MAR");
							return (
								<g>
									<rect
										x={184}
										y={130}
										width={104}
										height={58}
										rx={8}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={194}
										y={148}
										fontSize={11.5}
										fontWeight={800}
										fill={C.textPrimary}
									>
										MAR
									</text>
									<text
										x={278}
										y={148}
										textAnchor="end"
										fontSize={9}
										fontWeight={600}
										fill={C.textMuted}
									>
										地址寄存器
									</text>
									<text
										x={236}
										y={174}
										textAnchor="middle"
										fontSize={14}
										fontWeight={800}
										fontFamily={FONT_MONO}
										fill={isUnitActive("MAR") ? ch.accent : C.textPrimary}
									>
										{regs.mar}
									</text>
								</g>
							);
						})()}

						{/* MDR */}
						{(() => {
							const st = getBoxStyle("MDR");
							return (
								<g>
									<rect
										x={184}
										y={220}
										width={104}
										height={58}
										rx={8}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={194}
										y={238}
										fontSize={11.5}
										fontWeight={800}
										fill={C.textPrimary}
									>
										MDR
									</text>
									<text
										x={278}
										y={238}
										textAnchor="end"
										fontSize={9}
										fontWeight={600}
										fill={C.textMuted}
									>
										数据寄存器
									</text>
									<text
										x={236}
										y={264}
										textAnchor="middle"
										fontSize={regs.mdr.length > 7 ? 11 : 13.5}
										fontWeight={800}
										fontFamily={FONT_MONO}
										fill={isUnitActive("MDR") ? ch.accent : C.textPrimary}
									>
										{regs.mdr}
									</text>
								</g>
							);
						})()}

						{/* IR */}
						{(() => {
							const st = getBoxStyle("IR");
							return (
								<g>
									<rect
										x={184}
										y={326}
										width={104}
										height={62}
										rx={8}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={194}
										y={344}
										fontSize={11.5}
										fontWeight={800}
										fill={C.textPrimary}
									>
										IR
									</text>
									<text
										x={278}
										y={344}
										textAnchor="end"
										fontSize={9}
										fontWeight={600}
										fill={C.textMuted}
									>
										指令寄存器
									</text>
									<text
										x={236}
										y={372}
										textAnchor="middle"
										fontSize={11.5}
										fontWeight={800}
										fontFamily={FONT_MONO}
										fill={isUnitActive("IR") ? ch.accent : C.textPrimary}
									>
										{regs.ir}
									</text>
								</g>
							);
						})()}

						{/* CU (Control Unit) */}
						{(() => {
							const st = getBoxStyle("CU", C.card);
							return (
								<g>
									<rect
										x={16}
										y={334}
										width={136}
										height={156}
										rx={10}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={84}
										y={355}
										textAnchor="middle"
										fontSize={12}
										fontWeight={800}
										fill={C.textPrimary}
									>
										CU 控制器
									</text>
									<text
										x={84}
										y={370}
										textAnchor="middle"
										fontSize={9}
										fontWeight={700}
										fontFamily={FONT_MONO}
										fill={ch.accent}
									>
										Control Unit
									</text>
									<line
										x1={28}
										y1={378}
										x2={140}
										y2={378}
										stroke={C.border}
										strokeWidth={1}
									/>
									<text
										x={84}
										y={394}
										textAnchor="middle"
										fontSize={9.5}
										fontWeight={700}
										fill={C.textSecondary}
									>
										{isExplain ? "即将发出微命令:" : "当前发出微命令:"}
									</text>
									{activeStep.signals.slice(0, 4).map((sig, idx) => {
										const col = idx % 2;
										const row = Math.floor(idx / 2);
										const bx = 25 + col * 60;
										const by = 404 + row * 24;
										return (
											<g key={sig}>
												<rect
													x={bx}
													y={by}
													width={56}
													height={19}
													rx={5}
													fill={isExplain ? C.amberSoft : ch.accent}
													stroke={isExplain ? C.amber : ch.accent}
													strokeWidth={1.2}
													strokeDasharray={isExplain ? "3 2" : undefined}
												/>
												<text
													x={bx + 28}
													y={by + 13}
													textAnchor="middle"
													fontSize={8.8}
													fontWeight={800}
													fontFamily={FONT_MONO}
													fill={isExplain ? C.amberDark : "#FFFFFF"}
												>
													{sig}
												</text>
											</g>
										);
									})}
									<text
										x={84}
										y={476}
										textAnchor="middle"
										fontSize={9}
										fontWeight={700}
										fill={C.textMuted}
									>
										{chapterIdx === 4
											? "中断隐指令控制"
											: "节拍脉冲 T1 → T4"}
									</text>
								</g>
							);
						})()}

						{/* ====================================================
						    RIGHT SIDE COMPONENTS: GPRs, Y, ALU, Z
						    ==================================================== */}

						{/* GPRs (R0..R3/SP) */}
						{(() => {
							const st = getBoxStyle("GPRS", C.card);
							const gprItems = [
								{
									id: "R0",
									name: "R0",
									val: regs.r0,
									note: "通用",
									active: false,
								},
								{
									id: "R1",
									name: "R1",
									val: regs.r1,
									note: regs.r1 === "0x0040" ? "=64 ✓" : "=21",
									active: isUnitActive("R1"),
								},
								{
									id: "R2",
									name: "R2",
									val: regs.r2,
									note: "间址指针",
									active: isUnitActive("R2"),
								},
								{
									id: "SP",
									name: "R3 / SP",
									val: regs.sp,
									note: "栈指针",
									active: isUnitActive("SP"),
								},
							];
							return (
								<g>
									<rect
										x={420}
										y={38}
										width={300}
										height={148}
										rx={10}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={434}
										y={57}
										fontSize={11.5}
										fontWeight={800}
										fill={C.textPrimary}
									>
										通用寄存器组 (GPRs)
									</text>
									<text
										x={708}
										y={57}
										textAnchor="end"
										fontSize={9.5}
										fontWeight={700}
										fontFamily={FONT_MONO}
										fill={C.textMuted}
									>
										R0 .. R3 (SP)
									</text>

									{gprItems.map((g, idx) => {
										const gy = 66 + idx * 28;
										let rBg: string = "#FFFFFF";
										let rStroke: string = C.border;
										if (g.active) {
											rBg = isSummary && activeStep.targetUnit === g.id
												? C.emeraldSoft
												: isExplain
													? C.amberSoft
													: ch.accentBg;
											rStroke = isSummary && activeStep.targetUnit === g.id
												? C.emerald
												: isExplain
													? C.amber
													: ch.accent;
										}
										return (
											<g key={g.id}>
												<rect
													x={432}
													y={gy}
													width={276}
													height={23}
													rx={5}
													fill={rBg}
													stroke={rStroke}
													strokeWidth={g.active ? 1.8 : 1}
												/>
												<text
													x={442}
													y={gy + 15.5}
													fontSize={10.5}
													fontWeight={800}
													fontFamily={FONT_MONO}
													fill={g.active ? rStroke : C.textPrimary}
												>
													{g.name}
												</text>
												<text
													x={560}
													y={gy + 15.5}
													textAnchor="middle"
													fontSize={11.5}
													fontWeight={800}
													fontFamily={FONT_MONO}
													fill={g.active ? rStroke : C.textPrimary}
												>
													{g.val}
												</text>
												<text
													x={698}
													y={gy + 15.5}
													textAnchor="end"
													fontSize={9.5}
													fontWeight={700}
													fill={g.active ? rStroke : C.textMuted}
												>
													{g.note}
												</text>
											</g>
										);
									})}
								</g>
							);
						})()}

						{/* Y Temporary Register */}
						{(() => {
							const st = getBoxStyle("Y");
							return (
								<g>
									<rect
										x={420}
										y={208}
										width={156}
										height={58}
										rx={8}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={432}
										y={226}
										fontSize={11.5}
										fontWeight={800}
										fill={C.textPrimary}
									>
										Y 暂存器
									</text>
									<text
										x={566}
										y={226}
										textAnchor="end"
										fontSize={9}
										fontWeight={700}
										fill={C.amberDark}
									>
										锁存输入 A
									</text>
									<text
										x={498}
										y={252}
										textAnchor="middle"
										fontSize={14}
										fontWeight={800}
										fontFamily={FONT_MONO}
										fill={isUnitActive("Y") ? ch.accent : C.textPrimary}
									>
										{regs.y}
									</text>
								</g>
							);
						})()}

						{/* ALU (Classic V-Notch Trapezoid) */}
						{(() => {
							const st = getBoxStyle("ALU", C.card);
							return (
								<g>
									<polygon
										points="450,314 514,314 528,332 542,314 606,314 576,384 480,384"
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
										strokeLinejoin="round"
									/>
									<text
										x={528}
										y={355}
										textAnchor="middle"
										fontSize={14}
										fontWeight={900}
										fontFamily={FONT_MONO}
										fill={isUnitActive("ALU") ? ch.accent : C.textPrimary}
									>
										ALU
									</text>
									<text
										x={528}
										y={373}
										textAnchor="middle"
										fontSize={10}
										fontWeight={800}
										fontFamily={FONT_MONO}
										fill={
											signalsEngaged && activeStep.aluOp
												? ch.accent
												: C.textMuted
										}
									>
										{signalsEngaged && activeStep.aluOp
											? `OP: ${activeStep.aluOp}`
											: "无存储组合电路"}
									</text>
								</g>
							);
						})()}

						{/* Z Temporary Register */}
						{(() => {
							const st = getBoxStyle("Z");
							return (
								<g>
									<rect
										x={420}
										y={418}
										width={196}
										height={60}
										rx={8}
										fill={st.fill}
										stroke={st.stroke}
										strokeWidth={st.strokeWidth}
									/>
									<text
										x={432}
										y={436}
										fontSize={11.5}
										fontWeight={800}
										fill={C.textPrimary}
									>
										Z 暂存器
									</text>
									<text
										x={606}
										y={436}
										textAnchor="end"
										fontSize={9}
										fontWeight={700}
										fill={C.roseDark}
									>
										隔离输出防冲突
									</text>
									<text
										x={518}
										y={463}
										textAnchor="middle"
										fontSize={14}
										fontWeight={800}
										fontFamily={FONT_MONO}
										fill={isUnitActive("Z") ? ch.accent : C.textPrimary}
									>
										{regs.z}
									</text>
								</g>
							);
						})()}

						{/* ====================================================
						    TRI-STATE GATE INDICATORS (Xout / Xin)
						    ==================================================== */}
						{renderGateBadge(
							312,
							54,
							hasSignal("PCin") ? "PCin" : "PCout",
							hasSignal("PCout") || hasSignal("PCin"),
							44,
						)}
						{renderGateBadge(312, 146, "MARin", hasSignal("MARin"), 44)}
						{renderGateBadge(
							312,
							236,
							hasSignal("MDRin") ? "MDRin" : "MDRout",
							hasSignal("MDRout") || hasSignal("MDRin"),
							46,
						)}
						{renderGateBadge(312, 342, "IRin", hasSignal("IRin"), 40)}
						{renderGateBadge(
							384,
							82,
							hasSignal("R1in") ? "R1in" : "R1out",
							hasSignal("R1out") || hasSignal("R1in"),
							44,
						)}
						{renderGateBadge(384, 118, "R2out", hasSignal("R2out"), 44)}
						{renderGateBadge(384, 156, "SPout", hasSignal("SPout"), 44)}
						{renderGateBadge(384, 222, "Yin", hasSignal("Yin"), 38)}
						{renderGateBadge(384, 434, "Zout", hasSignal("Zout"), 42)}
						{renderGateBadge(566, 400, "Zin", hasSignal("Zin"), 38)}

						{/* ====================================================
						    CHAPTER 5 SPECIAL CALLOUT: WHY Y & Z ARE MANDATORY
						    ==================================================== */}
						{activeStep.showYZConflictNote && (
							<g opacity={0.8 + 0.2 * glowWave}>
								<rect
									x={586}
									y={204}
									width={142}
									height={102}
									rx={8}
									fill={C.amberBg}
									stroke={C.amber}
									strokeWidth={1.8}
								/>
								<text
									x={657}
									y={222}
									textAnchor="middle"
									fontSize={10.5}
									fontWeight={800}
									fill={C.amberDark}
								>
									为什么必须有 Y？
								</text>
								<text
									x={657}
									y={240}
									textAnchor="middle"
									fontSize={9.2}
									fontWeight={600}
									fill={C.textPrimary}
								>
									单总线每拍只能传
								</text>
								<text
									x={657}
									y={254}
									textAnchor="middle"
									fontSize={9.2}
									fontWeight={800}
									fill={C.amberDark}
								>
									1 个操作数
								</text>
								<text
									x={657}
									y={272}
									textAnchor="middle"
									fontSize={9}
									fontWeight={600}
									fill={C.textSecondary}
								>
									Y 先锁存操作数 A，
								</text>
								<text
									x={657}
									y={286}
									textAnchor="middle"
									fontSize={9}
									fontWeight={600}
									fill={C.textSecondary}
								>
									下拍总线再送 B！
								</text>

								<rect
									x={622}
									y={392}
									width={106}
									height={96}
									rx={8}
									fill={C.roseBg}
									stroke={C.rose}
									strokeWidth={1.8}
								/>
								<text
									x={675}
									y={410}
									textAnchor="middle"
									fontSize={10.5}
									fontWeight={800}
									fill={C.roseDark}
								>
									为何要有 Z？
								</text>
								<text
									x={675}
									y={428}
									textAnchor="middle"
									fontSize={9}
									fontWeight={600}
									fill={C.textPrimary}
								>
									此时总线正传 B，
								</text>
								<text
									x={675}
									y={443}
									textAnchor="middle"
									fontSize={9}
									fontWeight={800}
									fill={C.roseDark}
								>
									不能同时回写！
								</text>
								<text
									x={675}
									y={460}
									textAnchor="middle"
									fontSize={9}
									fontWeight={600}
									fill={C.textSecondary}
								>
									Z 暂存结果，
								</text>
								<text
									x={675}
									y={474}
									textAnchor="middle"
									fontSize={9}
									fontWeight={600}
									fill={C.textSecondary}
								>
									下拍再 Zout
								</text>
							</g>
						)}

						{/* ====================================================
						    PULSING DASHED FOCUS HALOS (BEAT 1 EXPLAIN / BEAT 3 DONE)
						    ==================================================== */}
						{renderStepFocusHalos()}

						{/* ====================================================
						    ACTIVE DATA FLOW PATH & GLOWING PULSE (BEAT 2)
						    ==================================================== */}
						{activeStep.pulsePath && activeStep.pulsePath.length >= 2 && (
							<g>
								{/* Beat 1 shows dashed route preview; Beat 2 & 3 show solid active trace */}
								<path
									d={polylineToPathD(activeStep.pulsePath)}
									fill="none"
									stroke={isExplain ? C.amber : pulseColor}
									strokeWidth={isExplain ? 2.6 : 4}
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeDasharray={isExplain ? "7 5" : undefined}
									strokeDashoffset={isExplain ? dashOffset : 0}
									opacity={isExplain ? 0.55 : isSummary ? 0.22 : 0.35}
								/>
								{pulsePt && pulseOpacity > 0.01 && (
									<g opacity={pulseOpacity}>
										<circle
											cx={pulsePt.x}
											cy={pulsePt.y}
											r={11}
											fill={pulseColor}
											opacity={0.28}
											filter="url(#pulseGlow)"
										/>
										<circle
											cx={pulsePt.x}
											cy={pulsePt.y}
											r={6}
											fill={pulseColor}
											stroke="#FFFFFF"
											strokeWidth={2}
										/>
										{activeStep.pulseLabel && (
											<g
												transform={`translate(${Math.min(640, Math.max(70, pulsePt.x))}, ${Math.max(24, pulsePt.y - 20)})`}
											>
												<rect
													x={-48}
													y={-11}
													width={96}
													height={20}
													rx={6}
													fill={pulseColor}
												/>
												<text
													x={0}
													y={3}
													textAnchor="middle"
													fontSize={10}
													fontWeight={800}
													fontFamily={FONT_MONO}
													fill="#FFFFFF"
												>
													{activeStep.pulseLabel}
												</text>
											</g>
										)}
									</g>
								)}
							</g>
						)}
					</svg>
				</div>

				{/* ---- RIGHT COLUMN: MICRO-OPS + CONTROL SIGNALS + 408 PANEL ---- */}
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: 10,
						minHeight: 0,
					}}
				>
					{/* CARD A: LIVE MICRO-OPERATION SEQUENCE */}
					<div
						style={{
							backgroundColor: C.card,
							border: `1.2px solid ${C.border}`,
							borderRadius: 12,
							padding: "10px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 6,
							flex: 1.15,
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
							<span
								style={{
									fontSize: 13,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								实时微操作序列 (Micro-Operations)
							</span>
							<span
								style={{
									padding: "2px 8px",
									borderRadius: 999,
									backgroundColor: ch.accentBg,
									color: ch.accent,
									fontSize: 10.5,
									fontWeight: 800,
									fontFamily: FONT_MONO,
								}}
							>
								{activeStep.stepTag}
							</span>
						</div>

						<div
							style={{
								display: "flex",
								flexDirection: "column",
								gap: 5,
								flex: 1,
								justifyContent: "space-between",
							}}
						>
							{chapterSteps.map((step) => {
								const isActive = step.id === activeStep.id;
								const isDone = frame >= step.endFrame;
								let rowBg: string = C.bg;
								let rowBorder: string = C.border;
								let badgeColor: string = C.textMuted;
								if (isActive) {
									rowBg = isExplain
										? C.amberSoft
										: isSummary
											? C.emeraldSoft
											: ch.accentBg;
									rowBorder = isExplain
										? C.amber
										: isSummary
											? C.emerald
											: ch.accent;
									badgeColor = rowBorder;
								} else if (isDone) {
									rowBg = "#F8FAFC";
									rowBorder = C.border;
									badgeColor = C.emerald;
								}

								return (
									<div
										key={step.id}
										style={{
											padding: "6px 9px",
											borderRadius: 8,
											backgroundColor: rowBg,
											border: `1.5px solid ${rowBorder}`,
											display: "flex",
											flexDirection: "column",
											gap: 2,
										}}
									>
										<div
											style={{
												display: "flex",
												alignItems: "center",
												justifyContent: "space-between",
												gap: 6,
											}}
										>
											<div
												style={{
													display: "flex",
													alignItems: "center",
													gap: 6,
													minWidth: 0,
												}}
											>
												<span
													style={{
														fontSize: 11,
														fontWeight: 900,
														color: badgeColor,
														width: 14,
														textAlign: "center",
														flexShrink: 0,
													}}
												>
													{isActive
														? isSummary
															? "✓"
															: "▶"
														: isDone
															? "✓"
															: "○"}
												</span>
												<span
													style={{
														fontSize: 11,
														fontWeight: 800,
														fontFamily: FONT_MONO,
														color: isActive
															? badgeColor
															: C.textSecondary,
														whiteSpace: "nowrap",
													}}
												>
													{step.stepTag}
												</span>
												<span
													style={{
														fontSize: 11.5,
														fontWeight: 800,
														fontFamily: FONT_MONO,
														color: C.textPrimary,
														whiteSpace: "nowrap",
														overflow: "hidden",
														textOverflow: "ellipsis",
													}}
												>
													{step.rtl}
												</span>
											</div>
											{isActive && (
												<span
													style={{
														padding: "1px 6px",
														borderRadius: 999,
														backgroundColor: badgeColor,
														color: "#FFFFFF",
														fontSize: 9.2,
														fontWeight: 800,
														whiteSpace: "nowrap",
														flexShrink: 0,
													}}
												>
													{isExplain
														? "先读"
														: isAnimate
															? "执行"
															: "完成"}
												</span>
											)}
										</div>
										<div
											style={{
												paddingLeft: 20,
												fontSize: 10.8,
												fontWeight: isActive ? 600 : 500,
												color: isActive
													? C.textPrimary
													: C.textSecondary,
												lineHeight: 1.25,
											}}
										>
											{step.detail}
										</div>
									</div>
								);
							})}
						</div>
					</div>

					{/* CARD B: ACTIVE CONTROL SIGNALS PANEL */}
					<div
						style={{
							backgroundColor: C.card,
							border: `1.2px solid ${C.border}`,
							borderRadius: 12,
							padding: "9px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 6,
							flexShrink: 0,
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
									color: C.textPrimary,
								}}
							>
								{isExplain
									? "即将激活控制信号 (Armed)"
									: "当前激活控制信号 (Control Signals)"}
							</span>
							<span
								style={{
									fontSize: 10.5,
									fontWeight: 700,
									color: isExplain ? C.amberDark : ch.accent,
									fontFamily: FONT_MONO,
								}}
							>
								{activeStep.signals.join(" · ")}
							</span>
						</div>

						<div
							style={{
								display: "flex",
								flexWrap: "wrap",
								gap: 5,
							}}
						>
							{allSignals.map((sig) => {
								const matched = activeStep.signals.includes(sig);
								const lit = matched && signalsEngaged;
								const armed = matched && isExplain;
								let bg: string = C.bg;
								let bd: string = C.border;
								let fg: string = C.textMuted;
								if (lit) {
									bg = ch.accent;
									bd = ch.accent;
									fg = "#FFFFFF";
								} else if (armed) {
									bg = C.amberSoft;
									bd = C.amber;
									fg = C.amberDark;
								}
								return (
									<span
										key={sig}
										style={{
											padding: "2px 7px",
											borderRadius: 5,
											backgroundColor: bg,
											border: armed
												? `1.2px dashed ${bd}`
												: `1px solid ${bd}`,
											color: fg,
											fontSize: 10.5,
											fontWeight: matched ? 800 : 600,
											fontFamily: FONT_MONO,
										}}
									>
										{sig}
									</span>
								);
							})}
						</div>
					</div>

					{/* CARD C: CYCLE TRACKER (CH 1-4) OR 408 EXAM SUMMARY (CH 5) */}
					<div
						style={{
							backgroundColor:
								chapterIdx === 4 ? C.roseBg : C.card,
							border: `1.4px solid ${chapterIdx === 4 ? C.rose : C.border}`,
							borderRadius: 12,
							padding: "9px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 6,
							flexShrink: 0,
						}}
					>
						{chapterIdx < 4 ? (
							<>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
									}}
								>
									<span
										style={{
											fontSize: 12,
											fontWeight: 800,
											color: C.textPrimary,
										}}
									>
										指令周期状态机 (Machine Cycle FSM)
									</span>
									<span
										style={{
											fontSize: 10.5,
											fontFamily: FONT_MONO,
											fontWeight: 700,
											color: C.textSecondary,
										}}
									>
										R1={regs.r1} · MAR={regs.mar}
									</span>
								</div>
								<div
									style={{
										display: "grid",
										gridTemplateColumns: "repeat(4, 1fr)",
										gap: 6,
									}}
								>
									{cycleStages.map((st) => {
										let bg: string = C.bg;
										let bd: string = C.border;
										let fg: string = C.textMuted;
										if (st.active) {
											bg = st.color;
											bd = st.color;
											fg = "#FFFFFF";
										} else if (st.done) {
											bg = C.emeraldBg;
											bd = C.emerald;
											fg = C.emeraldDark;
										}
										return (
											<div
												key={st.id}
												style={{
													padding: "5px 4px",
													borderRadius: 7,
													backgroundColor: bg,
													border: `1.2px solid ${bd}`,
													textAlign: "center",
													fontSize: 11,
													fontWeight: 800,
													color: fg,
												}}
											>
												{st.done ? `✓ ${st.id}` : st.label}
											</div>
										);
									})}
								</div>
							</>
						) : (
							<>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
									}}
								>
									<span
										style={{
											fontSize: 12,
											fontWeight: 800,
											color: C.roseDark,
										}}
									>
										408 高频考点：Y / Z 暂存器与中断隐指令
									</span>
									<span
										style={{
											padding: "1px 6px",
											borderRadius: 4,
											backgroundColor: C.rose,
											color: "#FFFFFF",
											fontSize: 9.5,
											fontWeight: 800,
										}}
									>
										必背
									</span>
								</div>
								<div
									style={{
										fontSize: 11,
										lineHeight: 1.4,
										color: C.textPrimary,
										fontWeight: 600,
										display: "flex",
										flexDirection: "column",
										gap: 3,
									}}
								>
									<div>
										• <strong>为何必设 Y/Z：</strong>单总线每拍仅传 1
										个数；ALU 无存储能力，Y 锁存第一操作数，Z
										锁存输出防总线竞争。
									</div>
									<div>
										• <strong>中断隐指令：</strong>SP-1→MAR、PC→MDR→M
										保存断点、向量→PC（硬件完成，保护通用寄存器由软件完成）。
									</div>
								</div>
							</>
						)}
					</div>
				</div>
			</div>

			{/* ================================================================
			    BAND 4: FOOTER (408 MNEMONIC + BRANDING)
			    ================================================================ */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					padding: "5px 12px",
					borderRadius: 8,
					backgroundColor: C.card,
					border: `1px solid ${C.border}`,
					height: 30,
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span
						style={{
							padding: "1.5px 7px",
							borderRadius: 5,
							backgroundColor: ch.accentBg,
							color: ch.accent,
							fontSize: 10.5,
							fontWeight: 800,
							flexShrink: 0,
						}}
					>
						408 考点口诀
					</span>
					<span
						style={{
							fontSize: 11.5,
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
					Aqua Blog · 408 Single-Bus CPU Datapath
				</div>
			</div>
		</AbsoluteFill>
	);
};

export default CoCpuDatapathLesson;
