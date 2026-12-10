import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface OsPageReplacementLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

export const OS_PAGE_REPLACEMENT_FPS = 30;
export const OS_PAGE_REPLACEMENT_WIDTH = 1280;
export const OS_PAGE_REPLACEMENT_HEIGHT = 720;
export const OS_PAGE_REPLACEMENT_DURATION = 1500;

export const OS_PAGE_REPLACEMENT_CHAPTERS = [
	{
		label: "01 题意与对比总览",
		frame: 0,
		description: "经典页面走向 7,0,1,2,0,3,0,4,2,3,0,3,2（3个物理块），明确缺页中断与置换目标",
	},
	{
		label: "02 OPT 与 FIFO（含 Belady 异常）",
		frame: 210,
		description: "OPT 向前看最远（7次缺页）对比 FIFO 先进先出（10次缺页），剖析 Belady 异常",
	},
	{
		label: "03 LRU 最近最久未使用",
		frame: 660,
		description: "LRU 向后看历史最近访问时间（9次缺页），满足栈性质无 Belady 异常",
	},
	{
		label: "04 改进型 CLOCK (A, M) 扫描",
		frame: 960,
		description: "4帧环形时钟表盘与 (A, M) 位动态扫描，演示第1~3轮扫描优先淘汰干净页",
	},
	{
		label: "05 四算法 408 考点对比",
		frame: 1290,
		description: "OPT、FIFO、LRU、改进型 CLOCK 缺页率、Belady 异常与 408 高频真题总结",
	},
] as const;

// ============================================================================
// THEME TOKENS (Aqua Blog 408 Light Academic)
// ============================================================================
const C = {
	bg: "#FFFFFF",
	card: "#F8FAFC",
	cardAlt: "#F1F5F9",
	border: "#E2E8F0",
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

const FONT_SANS = "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_MONO = "'Noto Sans Mono CJK SC', ui-monospace, monospace";
const EASE_OUT = Easing.out(Easing.cubic);

// ============================================================================
// VERIFIED SIMULATION DATA (3 Physical Frames)
// Sequence: 7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2 (length 13)
// ============================================================================
const PAGE_SEQ = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2] as const;

interface SimStep {
	t: number;
	page: number;
	frames: (number | null)[];
	fault: boolean;
	slot: number;
	replaced: number | null;
	reason: string;
	meta?: number[]; // e.g. lastUsed timestamps for LRU or nextUse indices for OPT
}

const OPT_STEPS: SimStep[] = [
	{ t: 0, page: 7, frames: [7, null, null], fault: true, slot: 0, replaced: null, reason: "空闲块 0 直接装入页 7" },
	{ t: 1, page: 0, frames: [7, 0, null], fault: true, slot: 1, replaced: null, reason: "空闲块 1 直接装入页 0" },
	{ t: 2, page: 1, frames: [7, 0, 1], fault: true, slot: 2, replaced: null, reason: "空闲块 2 直接装入页 1（物理块满）" },
	{ t: 3, page: 2, frames: [2, 0, 1], fault: true, slot: 0, replaced: 7, reason: "后续永不再用页 7(∞) 与页 1(∞)，淘汰块 0 页 7" },
	{ t: 4, page: 0, frames: [2, 0, 1], fault: false, slot: 1, replaced: null, reason: "页 0 已在块 1 中，直接命中" },
	{ t: 5, page: 3, frames: [2, 0, 3], fault: true, slot: 2, replaced: 1, reason: "页 2(t=8)、页 0(t=6)，页 1 永不再用(∞)，淘汰页 1" },
	{ t: 6, page: 0, frames: [2, 0, 3], fault: false, slot: 1, replaced: null, reason: "页 0 已在块 1 中，直接命中" },
	{ t: 7, page: 4, frames: [2, 4, 3], fault: true, slot: 1, replaced: 0, reason: "页 2(t=8)、页 3(t=9)、页 0(t=10 最远)，淘汰页 0" },
	{ t: 8, page: 2, frames: [2, 4, 3], fault: false, slot: 0, replaced: null, reason: "页 2 已在块 0 中，直接命中" },
	{ t: 9, page: 3, frames: [2, 4, 3], fault: false, slot: 2, replaced: null, reason: "页 3 已在块 2 中，直接命中" },
	{ t: 10, page: 0, frames: [2, 0, 3], fault: true, slot: 1, replaced: 4, reason: "页 4 后续永不再用(∞)，淘汰块 1 页 4" },
	{ t: 11, page: 3, frames: [2, 0, 3], fault: false, slot: 2, replaced: null, reason: "页 3 已在块 2 中，直接命中" },
	{ t: 12, page: 2, frames: [2, 0, 3], fault: false, slot: 0, replaced: null, reason: "页 2 已在块 0 中，直接命中（总缺页 7 次）" },
];

const FIFO_STEPS: SimStep[] = [
	{ t: 0, page: 7, frames: [7, null, null], fault: true, slot: 0, replaced: null, reason: "装入块 0，队列 [7]" },
	{ t: 1, page: 0, frames: [7, 0, null], fault: true, slot: 1, replaced: null, reason: "装入块 1，队列 [7, 0]" },
	{ t: 2, page: 1, frames: [7, 0, 1], fault: true, slot: 2, replaced: null, reason: "装入块 2，队列 [7, 0, 1]" },
	{ t: 3, page: 2, frames: [2, 0, 1], fault: true, slot: 0, replaced: 7, reason: "队首页 7 最早入队，淘汰页 7，队列 [0, 1, 2]" },
	{ t: 4, page: 0, frames: [2, 0, 1], fault: false, slot: 1, replaced: null, reason: "页 0 命中（注意：FIFO 命中不改变队首顺序！）" },
	{ t: 5, page: 3, frames: [2, 3, 1], fault: true, slot: 1, replaced: 0, reason: "队首页 0 虽刚被访问，仍被淘汰！队列 [1, 2, 3]" },
	{ t: 6, page: 0, frames: [2, 3, 0], fault: true, slot: 2, replaced: 1, reason: "队首页 1 淘汰，页 0 刚换出又缺页，队列 [2, 3, 0]" },
	{ t: 7, page: 4, frames: [4, 3, 0], fault: true, slot: 0, replaced: 2, reason: "队首页 2 淘汰，装入页 4，队列 [3, 0, 4]" },
	{ t: 8, page: 2, frames: [4, 2, 0], fault: true, slot: 1, replaced: 3, reason: "队首页 3 淘汰，装入页 2，队列 [0, 4, 2]" },
	{ t: 9, page: 3, frames: [4, 2, 3], fault: true, slot: 2, replaced: 0, reason: "队首页 0 淘汰，装入页 3，队列 [4, 2, 3]" },
	{ t: 10, page: 0, frames: [0, 2, 3], fault: true, slot: 0, replaced: 4, reason: "队首页 4 淘汰，装入页 0，队列 [2, 3, 0]" },
	{ t: 11, page: 3, frames: [0, 2, 3], fault: false, slot: 2, replaced: null, reason: "页 3 已在块 2 中，直接命中" },
	{ t: 12, page: 2, frames: [0, 2, 3], fault: false, slot: 1, replaced: null, reason: "页 2 已在块 1 中，直接命中（总缺页 10 次）" },
];

const LRU_STEPS: SimStep[] = [
	{ t: 0, page: 7, frames: [7, null, null], fault: true, slot: 0, replaced: null, reason: "空闲块 0 装入页 7 (last=0)", meta: [0, -1, -1] },
	{ t: 1, page: 0, frames: [7, 0, null], fault: true, slot: 1, replaced: null, reason: "空闲块 1 装入页 0 (last=1)", meta: [0, 1, -1] },
	{ t: 2, page: 1, frames: [7, 0, 1], fault: true, slot: 2, replaced: null, reason: "空闲块 2 装入页 1 (last=2)", meta: [0, 1, 2] },
	{ t: 3, page: 2, frames: [2, 0, 1], fault: true, slot: 0, replaced: 7, reason: "最久未用：页 7(t=0) < 页 0(t=1) < 页 1(t=2)，淘汰页 7", meta: [3, 1, 2] },
	{ t: 4, page: 0, frames: [2, 0, 1], fault: false, slot: 1, replaced: null, reason: "页 0 命中！刷新最近访问时刻 t=4", meta: [3, 4, 2] },
	{ t: 5, page: 3, frames: [2, 0, 3], fault: true, slot: 2, replaced: 1, reason: "最久未用：页 1(t=2) < 页 2(t=3) < 页 0(t=4)，淘汰页 1", meta: [3, 4, 5] },
	{ t: 6, page: 0, frames: [2, 0, 3], fault: false, slot: 1, replaced: null, reason: "页 0 命中！刷新最近访问时刻 t=6", meta: [3, 6, 5] },
	{ t: 7, page: 4, frames: [4, 0, 3], fault: true, slot: 0, replaced: 2, reason: "最久未用：页 2(t=3) < 页 3(t=5) < 页 0(t=6)，淘汰页 2", meta: [7, 6, 5] },
	{ t: 8, page: 2, frames: [4, 0, 2], fault: true, slot: 2, replaced: 3, reason: "最久未用：页 3(t=5) < 页 0(t=6) < 页 4(t=7)，淘汰页 3", meta: [7, 6, 8] },
	{ t: 9, page: 3, frames: [4, 3, 2], fault: true, slot: 1, replaced: 0, reason: "最久未用：页 0(t=6) < 页 4(t=7) < 页 2(t=8)，淘汰页 0", meta: [7, 9, 8] },
	{ t: 10, page: 0, frames: [0, 3, 2], fault: true, slot: 0, replaced: 4, reason: "最久未用：页 4(t=7) < 页 2(t=8) < 页 3(t=9)，淘汰页 4", meta: [10, 9, 8] },
	{ t: 11, page: 3, frames: [0, 3, 2], fault: false, slot: 1, replaced: null, reason: "页 3 命中！刷新最近访问时刻 t=11", meta: [10, 11, 8] },
	{ t: 12, page: 2, frames: [0, 3, 2], fault: false, slot: 2, replaced: null, reason: "页 2 命中！刷新最近访问时刻 t=12（总缺页 9 次）", meta: [10, 11, 12] },
];

// ============================================================================
// ENHANCED CLOCK (A, M) SCAN TRACE (Chapter 4: frames 960..1290)
// 4 physical frames: F0=P1(1,1), F1=P2(1,0), F2=P3(1,1), F3=P4(1,0)
// Demonstrates Round 1 -> Round 2 (clears A=0, does NOT evict (1,1)) -> Round 3 (evicts F1 P2(0,0)!)
// ============================================================================
interface ClockFrameState {
	page: string;
	a: 0 | 1;
	m: 0 | 1;
}

interface ClockStep {
	round: 0 | 1 | 2 | 3;
	ptr: number; // 0..3
	angleDeg: number; // cumulative angle for smooth clockwise rotation
	frames: ClockFrameState[];
	status: "init" | "skip" | "clear" | "evict" | "done";
	note: string;
}

const CLOCK_STEPS: ClockStep[] = [
	{
		round: 0,
		ptr: 0,
		angleDeg: 0,
		frames: [
			{ page: "P1", a: 1, m: 1 },
			{ page: "P2", a: 1, m: 0 },
			{ page: "P3", a: 1, m: 1 },
			{ page: "P4", a: 1, m: 0 },
		],
		status: "init",
		note: "新页 P5 缺页中断，内存已满，指针从块 0 开始扫描",
	},
	// Round 1: look for (0,0), do NOT modify A
	{
		round: 1,
		ptr: 0,
		angleDeg: 0,
		frames: [
			{ page: "P1", a: 1, m: 1 },
			{ page: "P2", a: 1, m: 0 },
			{ page: "P3", a: 1, m: 1 },
			{ page: "P4", a: 1, m: 0 },
		],
		status: "skip",
		note: "第 1 轮找 (0,0)：块 0 为 (1,1) 不符合，跳过且不改位",
	},
	{
		round: 1,
		ptr: 1,
		angleDeg: 90,
		frames: [
			{ page: "P1", a: 1, m: 1 },
			{ page: "P2", a: 1, m: 0 },
			{ page: "P3", a: 1, m: 1 },
			{ page: "P4", a: 1, m: 0 },
		],
		status: "skip",
		note: "第 1 轮找 (0,0)：块 1 为 (1,0) 不符合，继续顺时针",
	},
	{
		round: 1,
		ptr: 2,
		angleDeg: 180,
		frames: [
			{ page: "P1", a: 1, m: 1 },
			{ page: "P2", a: 1, m: 0 },
			{ page: "P3", a: 1, m: 1 },
			{ page: "P4", a: 1, m: 0 },
		],
		status: "skip",
		note: "第 1 轮找 (0,0)：块 2 为 (1,1) 不符合，继续顺时针",
	},
	{
		round: 1,
		ptr: 3,
		angleDeg: 270,
		frames: [
			{ page: "P1", a: 1, m: 1 },
			{ page: "P2", a: 1, m: 0 },
			{ page: "P3", a: 1, m: 1 },
			{ page: "P4", a: 1, m: 0 },
		],
		status: "skip",
		note: "第 1 轮找 (0,0)：块 3 为 (1,0) 不符合，第 1 轮失败",
	},
	// Round 2: look for (0,1), set A=0 on visited frames
	{
		round: 2,
		ptr: 0,
		angleDeg: 360,
		frames: [
			{ page: "P1", a: 0, m: 1 },
			{ page: "P2", a: 1, m: 0 },
			{ page: "P3", a: 1, m: 1 },
			{ page: "P4", a: 1, m: 0 },
		],
		status: "clear",
		note: "第 2 轮找 (0,1)：块 0 原为 (1,1)≠(0,1)，置 A=0 → (0,1)",
	},
	{
		round: 2,
		ptr: 1,
		angleDeg: 450,
		frames: [
			{ page: "P1", a: 0, m: 1 },
			{ page: "P2", a: 0, m: 0 },
			{ page: "P3", a: 1, m: 1 },
			{ page: "P4", a: 1, m: 0 },
		],
		status: "clear",
		note: "第 2 轮找 (0,1)：块 1 原为 (1,0)≠(0,1)，置 A=0 → (0,0)",
	},
	{
		round: 2,
		ptr: 2,
		angleDeg: 540,
		frames: [
			{ page: "P1", a: 0, m: 1 },
			{ page: "P2", a: 0, m: 0 },
			{ page: "P3", a: 0, m: 1 },
			{ page: "P4", a: 1, m: 0 },
		],
		status: "clear",
		note: "第 2 轮找 (0,1)：块 2 原为 (1,1)≠(0,1)，置 A=0 → (0,1)",
	},
	{
		round: 2,
		ptr: 3,
		angleDeg: 630,
		frames: [
			{ page: "P1", a: 0, m: 1 },
			{ page: "P2", a: 0, m: 0 },
			{ page: "P3", a: 0, m: 1 },
			{ page: "P4", a: 0, m: 0 },
		],
		status: "clear",
		note: "第 2 轮找 (0,1)：块 3 原为 (1,0) 置 A=0，第 2 轮结束",
	},
	// Round 3: look for (0,0), do NOT modify A
	{
		round: 3,
		ptr: 0,
		angleDeg: 720,
		frames: [
			{ page: "P1", a: 0, m: 1 },
			{ page: "P2", a: 0, m: 0 },
			{ page: "P3", a: 0, m: 1 },
			{ page: "P4", a: 0, m: 0 },
		],
		status: "skip",
		note: "第 3 轮找 (0,0)：块 0 为 (0,1) 脏页，跳过优先保脏页",
	},
	{
		round: 3,
		ptr: 1,
		angleDeg: 810,
		frames: [
			{ page: "P1", a: 0, m: 1 },
			{ page: "P2", a: 0, m: 0 },
			{ page: "P3", a: 0, m: 1 },
			{ page: "P4", a: 0, m: 0 },
		],
		status: "evict",
		note: "第 3 轮命中！块 1 P2(0,0) 干净页，直接淘汰无需写回！",
	},
	{
		round: 3,
		ptr: 2,
		angleDeg: 900,
		frames: [
			{ page: "P1", a: 0, m: 1 },
			{ page: "P5", a: 1, m: 0 },
			{ page: "P3", a: 0, m: 1 },
			{ page: "P4", a: 0, m: 0 },
		],
		status: "done",
		note: "新页 P5(1,0) 载入块 1，指针前移至块 2，完成一次置换",
	},
];

// ============================================================================
// HELPER: CHAPTER META & EXPLANATION CONTENT
// ============================================================================
function getChapterIndex(frame: number): number {
	if (frame < 210) return 0;
	if (frame < 660) return 1;
	if (frame < 960) return 2;
	if (frame < 1290) return 3;
	return 4;
}

function getHeaderInfo(frame: number) {
	if (frame < 210) {
		return {
			stageBadge: "CH 01 · 题意与建模",
			badgeColor: C.indigoDark,
			badgeBg: C.indigoBg,
			dotColor: C.indigo,
			headline: "经典 408 页面走向：3 个物理块，13 次内存访问",
			explanation:
				"页面不在内存时触发缺页中断（Page Fault）；物理块已满则需按置换算法选出淘汰页，核心目标是降低缺页率与外存 I/O。",
			formula: "序列 = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2]  |  缺页率 = 缺页次数 / 13  |  置换次数 = 缺页次数 − 3（初始为空）",
			mnemonic: "408 口诀 · 缺页必中断，置换仅在块满时发生；先算清初始装入再算置换次数",
		};
	}
	if (frame < 420) {
		const stepIdx = Math.min(12, Math.floor((frame - 210) / 15));
		const st = OPT_STEPS[stepIdx];
		return {
			stageBadge: "CH 02A · OPT 最佳置换",
			badgeColor: C.emerald,
			badgeBg: C.emeraldBg,
			dotColor: st.fault ? C.rose : C.emerald,
			headline: `OPT 向前看未来：t=${st.t} 访问页 ${st.page} → ${st.fault ? (st.replaced !== null ? `缺页，淘汰页 ${st.replaced}` : "缺页，直接装入") : "命中"}`,
			explanation: st.reason,
			formula: "OPT 规则：淘汰「未来最长时间不再访问」的页面  |  理论下界，现实无法预知未来（仅作性能基准）",
			mnemonic: "408 口诀 · OPT 往后看（未来最远），理论缺页最少，无 Belady 异常，不可实现",
		};
	}
	if (frame < 660) {
		const stepIdx = Math.min(12, Math.floor((frame - 420) / 15));
		const st = FIFO_STEPS[stepIdx];
		return {
			stageBadge: "CH 02B · FIFO 与 Belady 异常",
			badgeColor: C.rose,
			badgeBg: C.roseBg,
			dotColor: st.fault ? C.rose : C.emerald,
			headline: `FIFO 先进先出：t=${st.t} 访问页 ${st.page} → ${st.fault ? (st.replaced !== null ? `缺页，淘汰队首页 ${st.replaced}` : "缺页，入队") : "命中（队序不变）"}`,
			explanation: st.reason,
			formula: "FIFO 规则：淘汰「最早进入内存」的页面  |  Belady 异常：[1,2,3,4,1,2,5,1,2,3,4,5] 3块=9次 < 4块=10次",
			mnemonic: "408 口诀 · FIFO 只看入队顺序，不看使用频率；四算法中仅 FIFO 会发生 Belady 异常",
		};
	}
	if (frame < 960) {
		const stepIdx = Math.min(12, Math.floor((frame - 660) / 20));
		const st = LRU_STEPS[stepIdx];
		return {
			stageBadge: "CH 03 · LRU 最近最久未使用",
			badgeColor: C.sky,
			badgeBg: C.skyBg,
			dotColor: st.fault ? C.rose : C.emerald,
			headline: `LRU 向后看历史：t=${st.t} 访问页 ${st.page} → ${st.fault ? (st.replaced !== null ? `缺页，淘汰最久未用页 ${st.replaced}` : "缺页，装入") : "命中，刷新时间戳"}`,
			explanation: st.reason,
			formula: "LRU 规则：淘汰「最近最久未被访问」的页面（局部性原理）  |  性能逼近 OPT，无 Belady 异常，硬件开销大",
			mnemonic: "408 口诀 · LRU 往前看（历史最远），满足栈算法性质无 Belady，需寄存器或栈硬件支持",
		};
	}
	if (frame < 1290) {
		const stepIdx = Math.min(CLOCK_STEPS.length - 1, Math.floor((frame - 960) / 27));
		const cs = CLOCK_STEPS[stepIdx];
		return {
			stageBadge: `CH 04 · 改进型 CLOCK${cs.round > 0 ? `（第 ${cs.round} 轮）` : ""}`,
			badgeColor: C.amber,
			badgeBg: C.amberBg,
			dotColor: cs.status === "evict" || cs.status === "done" ? C.emerald : C.amber,
			headline:
				cs.status === "evict"
					? "第 3 轮命中干净页 (0,0)：淘汰 P2，免去外存写回 I/O"
					: cs.status === "done"
						? "置换完成：载入 P5(1,0)，指针顺时针前移一位"
						: "改进型 CLOCK：兼顾访问位 A 与修改位 M，优先换出未修改页",
			explanation: cs.note,
			formula: "淘汰优先级：(0,0) > (0,1) > (1,0) > (1,1)  |  第1/3轮找(0,0)不改位，第2/4轮找(0,1)，仅第2轮置 A=0",
			mnemonic: "408 口诀 · 改进型 CLOCK 最多扫 4 轮：1找00不改，2找01清A，3找00，4找01必中",
		};
	}
	return {
		stageBadge: "CH 05 · 408 全景考点对比",
		badgeColor: C.indigoDark,
		badgeBg: C.indigoBg,
		dotColor: C.indigo,
		headline: "四大页面置换算法核心指标与 408 真题高频陷阱总览",
		explanation:
			"同一序列（3块）缺页次数：OPT(7) < LRU(9) < FIFO(10)；工程中常以改进型 CLOCK 兼顾低开销与减少脏页写回。",
		formula: "OPT 7/13 (53.8%)  <  LRU 9/13 (69.2%)  <  FIFO 10/13 (76.9%)  |  Belady 异常仅 FIFO 存在",
		mnemonic: "408 口诀 · 理论看 OPT，局部性看 LRU，工程折中选改进 CLOCK，真题陷阱盯紧 Belady 与清 A 时机",
	};
}

// ============================================================================
// SUB-COMPONENT: PAGE REFERENCE MATRIX (Chapters 2 & 3)
// ============================================================================
const PageMatrixView: React.FC<{
	steps: SimStep[];
	activeIdx: number;
	stepProgress: number; // 0..1 within current step
	accentColor: string;
	accentBg: string;
	algoLabel: string;
	fps: number;
	localStepFrame: number;
}> = ({ steps, activeIdx, accentColor, accentBg, algoLabel, fps, localStepFrame }) => {
	const currentStep = steps[activeIdx];
	const flySpring = spring({
		frame: localStepFrame,
		fps,
		config: { damping: 14, stiffness: 180, mass: 0.7 },
	});

	const colWidth = 50;
	const labelWidth = 68;

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			{/* Matrix header bar */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					marginBottom: 8,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span
						style={{
							fontSize: 12,
							fontWeight: 700,
							color: accentColor,
							backgroundColor: accentBg,
							padding: "3px 9px",
							borderRadius: 6,
							fontFamily: FONT_MONO,
						}}
					>
						{algoLabel}
					</span>
					<span style={{ fontSize: 13, fontWeight: 600, color: C.textPrimary }}>
						页面访问走向与 3 物理块状态演进
					</span>
				</div>
				<div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 11, color: C.textSecondary }}>
					<span style={{ display: "flex", alignItems: "center", gap: 4 }}>
						<span
							style={{
								width: 9,
								height: 9,
								borderRadius: 3,
								backgroundColor: C.rose,
								display: "inline-block",
							}}
						/>
						缺页 (Fault)
					</span>
					<span style={{ display: "flex", alignItems: "center", gap: 4 }}>
						<span
							style={{
								width: 9,
								height: 9,
								borderRadius: 3,
								backgroundColor: C.emerald,
								display: "inline-block",
							}}
						/>
						命中 (Hit)
					</span>
				</div>
			</div>

			{/* Active Column Pointer Row */}
			<div style={{ position: "relative", width: labelWidth + colWidth * 13, height: 22 }}>
				<div
					style={{
						position: "absolute",
						left: labelWidth + activeIdx * colWidth,
						top: 0,
						width: colWidth,
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
					}}
				>
					<span
						style={{
							fontSize: 10,
							fontWeight: 700,
							color: accentColor,
							fontFamily: FONT_MONO,
							lineHeight: 1.1,
						}}
					>
						t={activeIdx}
					</span>
					<div
						style={{
							width: 0,
							height: 0,
							borderLeft: "5px solid transparent",
							borderRight: "5px solid transparent",
							borderTop: `6px solid ${accentColor}`,
							marginTop: 1,
						}}
					/>
				</div>
			</div>

			{/* Main Grid */}
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					gap: 6,
					width: labelWidth + colWidth * 13,
				}}
			>
				{/* Row 0: Reference String */}
				<div style={{ display: "flex", alignItems: "center" }}>
					<div
						style={{
							width: labelWidth,
							fontSize: 12,
							fontWeight: 700,
							color: C.textSecondary,
							paddingRight: 8,
							textAlign: "right",
						}}
					>
						页面走向
					</div>
					{PAGE_SEQ.map((p, idx) => {
						const isActive = idx === activeIdx;
						const isPast = idx < activeIdx;
						return (
							<div
								key={idx}
								style={{
									width: colWidth,
									display: "flex",
									justifyContent: "center",
								}}
							>
								<div
									style={{
										width: 40,
										height: 36,
										borderRadius: 8,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: FONT_MONO,
										fontSize: 16,
										fontWeight: 800,
										backgroundColor: isActive ? accentColor : isPast ? C.cardAlt : "#FFFFFF",
										color: isActive ? "#FFFFFF" : isPast ? C.textSecondary : C.textMuted,
										border: `1.5px solid ${isActive ? accentColor : C.border}`,
										boxShadow: isActive ? `0 3px 10px ${accentColor}33` : "none",
									}}
								>
									{p}
								</div>
							</div>
						);
					})}
				</div>

				{/* Rows 1..3: Physical Frames 0, 1, 2 */}
				{[0, 1, 2].map((frameSlot) => (
					<div key={frameSlot} style={{ display: "flex", alignItems: "center" }}>
						<div
							style={{
								width: labelWidth,
								fontSize: 12,
								fontWeight: 600,
								color: C.textSecondary,
								paddingRight: 8,
								textAlign: "right",
								fontFamily: FONT_MONO,
							}}
						>
							物理块 {frameSlot}
						</div>
						{steps.map((st, idx) => {
							const isVisible = idx <= activeIdx;
							const isActiveCol = idx === activeIdx;
							const val = isVisible ? st.frames[frameSlot] : null;
							const isChangedSlot = isVisible && st.fault && st.slot === frameSlot;
							const isHitSlot = isVisible && !st.fault && st.slot === frameSlot;

							// Flying tile animation for newly loaded / replaced page in active column
							const translateY =
								isActiveCol && isChangedSlot ? interpolate(flySpring, [0, 1], [-22, 0]) : 0;
							const scale =
								isActiveCol && (isChangedSlot || isHitSlot)
									? interpolate(flySpring, [0, 0.6, 1], [0.85, 1.07, 1])
									: 1;

							let bg : string = "#FFFFFF";
							let borderColor : string = C.border;
							let textColor : string = C.textPrimary;

							if (!isVisible || val === null) {
								bg = "#F8FAFC";
								borderColor = "#E2E8F0";
								textColor = C.textMuted;
							} else if (isChangedSlot) {
								bg = isActiveCol ? C.roseBg : "#FFF5F6";
								borderColor = isActiveCol ? C.rose : "#FDA4AF";
								textColor = C.rose;
							} else if (isHitSlot) {
								bg = isActiveCol ? C.emeraldBg : "#ECFDF5";
								borderColor = isActiveCol ? C.emerald : "#6EE7B7";
								textColor = C.emerald;
							} else if (isActiveCol) {
								bg = C.card;
								borderColor = "#CBD5E1";
							}

							return (
								<div
									key={idx}
									style={{
										width: colWidth,
										display: "flex",
										justifyContent: "center",
									}}
								>
									<div
										style={{
											width: 40,
											height: 44,
											borderRadius: 8,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
											backgroundColor: bg,
											border: `1.5px solid ${borderColor}`,
											fontFamily: FONT_MONO,
											fontSize: 16,
											fontWeight: 700,
											color: textColor,
											transform: `translateY(${translateY}px) scale(${scale})`,
											position: "relative",
										}}
									>
										<span>{val !== null ? val : "–"}</span>
										{isActiveCol && isChangedSlot && st.replaced !== null && (
											<span
												style={{
													position: "absolute",
													bottom: 1,
													fontSize: 8.5,
													fontWeight: 700,
													color: C.rose,
													opacity: 0.85,
												}}
											>
												↑{st.replaced}
											</span>
										)}
									</div>
								</div>
							);
						})}
					</div>
				))}

				{/* Row 4: Fault / Hit Status Row */}
				<div style={{ display: "flex", alignItems: "center", marginTop: 2 }}>
					<div
						style={{
							width: labelWidth,
							fontSize: 11,
							fontWeight: 700,
							color: C.textSecondary,
							paddingRight: 8,
							textAlign: "right",
						}}
					>
						结果标记
					</div>
					{steps.map((st, idx) => {
						const isVisible = idx <= activeIdx;
						const isActiveCol = idx === activeIdx;
						return (
							<div
								key={idx}
								style={{
									width: colWidth,
									display: "flex",
									justifyContent: "center",
								}}
							>
								<div
									style={{
										width: 40,
										height: 24,
										borderRadius: 6,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontSize: 10.5,
										fontWeight: 800,
										fontFamily: FONT_MONO,
										backgroundColor: !isVisible
											? "transparent"
											: st.fault
												? isActiveCol
													? C.rose
													: C.roseBg
												: isActiveCol
													? C.emerald
													: C.emeraldBg,
										color: !isVisible
											? "transparent"
											: isActiveCol
												? "#FFFFFF"
												: st.fault
													? C.rose
													: C.emerald,
									}}
								>
									{isVisible ? (st.fault ? "缺页" : "命中") : ""}
								</div>
							</div>
						);
					})}
				</div>
			</div>

			{/* Live Replacement Callout Strip at bottom of left panel */}
			<div
				style={{
					marginTop: 12,
					padding: "10px 14px",
					borderRadius: 10,
					backgroundColor: currentStep.fault ? C.roseBg : C.emeraldBg,
					border: `1px solid ${currentStep.fault ? "#FDA4AF" : "#6EE7B7"}`,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<span
						style={{
							fontSize: 11,
							fontWeight: 800,
							fontFamily: FONT_MONO,
							color: "#FFFFFF",
							backgroundColor: currentStep.fault ? C.rose : C.emerald,
							padding: "3px 8px",
							borderRadius: 5,
						}}
					>
						{currentStep.fault ? "PAGE FAULT" : "PAGE HIT"}
					</span>
					<span style={{ fontSize: 13, fontWeight: 600, color: C.textPrimary }}>
						{currentStep.reason}
					</span>
				</div>
				<span
					style={{
						fontSize: 12,
						fontWeight: 700,
						fontFamily: FONT_MONO,
						color: currentStep.fault ? C.rose : C.emerald,
					}}
				>
					{currentStep.replaced !== null
						? `换出 ${currentStep.replaced} → 载入 ${currentStep.page}`
						: currentStep.fault
							? `冷启动载入 ${currentStep.page}`
							: `命中块 ${currentStep.slot}`}
				</span>
			</div>
		</div>
	);
};

// ============================================================================
// SUB-COMPONENT: ENHANCED CLOCK DIAL (Chapter 4)
// ============================================================================
const EnhancedClockDial: React.FC<{
	frame: number;
	fps: number;
}> = ({ frame, fps }) => {
	const local = Math.max(0, frame - 960);
	const stepDuration = 27;
	const stepIdx = Math.min(CLOCK_STEPS.length - 1, Math.floor(local / stepDuration));
	const prevIdx = Math.max(0, stepIdx - 1);
	const inStep = local - stepIdx * stepDuration;

	const curr = CLOCK_STEPS[stepIdx];
	const prev = CLOCK_STEPS[prevIdx];

	const rotProgress = spring({
		frame: inStep,
		fps,
		config: { damping: 16, stiffness: 120, mass: 0.8 },
	});

	const currentAngle = interpolate(rotProgress, [0, 1], [prev.angleDeg, curr.angleDeg]);

	// 4 frame positions around center (220, 195) with radius 132
	const cx = 220;
	const cy = 195;
	const positions = [
		{ x: cx, y: cy - 134, label: "块 0" }, // 12 o'clock (0 deg)
		{ x: cx + 150, y: cy, label: "块 1" }, // 3 o'clock (90 deg)
		{ x: cx, y: cy + 134, label: "块 2" }, // 6 o'clock (180 deg)
		{ x: cx - 150, y: cy, label: "块 3" }, // 9 o'clock (270 deg)
	];

	const handColor =
		curr.status === "evict" || curr.status === "done"
			? C.emerald
			: curr.status === "clear"
				? C.amber
				: C.indigo;

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span
						style={{
							fontSize: 12,
							fontWeight: 700,
							color: C.amber,
							backgroundColor: C.amberBg,
							padding: "3px 9px",
							borderRadius: 6,
							fontFamily: FONT_MONO,
						}}
					>
						ENHANCED CLOCK (A, M)
					</span>
					<span style={{ fontSize: 13, fontWeight: 600, color: C.textPrimary }}>
						4 物理块循环队列与指针扫描演示
					</span>
				</div>
				<span
					style={{
						fontSize: 11,
						fontWeight: 700,
						fontFamily: FONT_MONO,
						color: C.textSecondary,
					}}
				>
					新缺页：P5 → 目标寻找最低代价淘汰页
				</span>
			</div>

			{/* Dial Area */}
			<div
				style={{
					position: "relative",
					width: 440,
					height: 390,
					margin: "0 auto",
				}}
			>
				{/* SVG Ring + Rotating Clock Hand */}
				<svg width={440} height={390} style={{ position: "absolute", top: 0, left: 0 }}>
					{/* Outer dashed ring */}
					<circle
						cx={cx}
						cy={cy}
						r={118}
						fill="none"
						stroke={C.border}
						strokeWidth={2.5}
						strokeDasharray="6 6"
					/>
					{/* Inner subtle ring */}
					<circle cx={cx} cy={cy} r={62} fill={C.card} stroke={C.border} strokeWidth={1.5} />

					{/* Clockwise direction arc hint */}
					<path
						d={`M ${cx + 42} ${cy - 72} A 84 84 0 0 1 ${cx + 76} ${cy - 34}`}
						fill="none"
						stroke={C.textMuted}
						strokeWidth={1.5}
						strokeLinecap="round"
					/>

					{/* Rotating Clock Hand */}
					<g transform={`rotate(${currentAngle}, ${cx}, ${cy})`}>
						<line
							x1={cx}
							y1={cy}
							x2={cx}
							y2={cy - 82}
							stroke={handColor}
							strokeWidth={4}
							strokeLinecap="round"
						/>
						<polygon
							points={`${cx},${cy - 95} ${cx - 7},${cy - 78} ${cx + 7},${cy - 78}`}
							fill={handColor}
						/>
					</g>

					{/* Center Hub */}
					<circle cx={cx} cy={cy} r={34} fill="#FFFFFF" stroke={handColor} strokeWidth={2.5} />
				</svg>

				{/* Center Hub Text */}
				<div
					style={{
						position: "absolute",
						left: cx - 34,
						top: cy - 34,
						width: 68,
						height: 68,
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						justifyContent: "center",
						textAlign: "center",
					}}
				>
					<span style={{ fontSize: 10, fontWeight: 700, color: C.textMuted, fontFamily: FONT_MONO }}>
						{curr.round === 0 ? "INIT" : `ROUND ${curr.round}`}
					</span>
					<span style={{ fontSize: 13, fontWeight: 800, color: handColor, fontFamily: FONT_MONO }}>
						{curr.round === 0
							? "缺页"
							: curr.round === 1 || curr.round === 3
								? "(0,0)"
								: "(0,1)"}
					</span>
				</div>

				{/* 4 Frame Nodes */}
				{curr.frames.map((fr, idx) => {
					const pos = positions[idx];
					const isPointed = curr.ptr === idx;
					const isEvicted = curr.status === "evict" && idx === 1;
					const isNewLoaded = curr.status === "done" && idx === 1;
					const isJustCleared = curr.status === "clear" && isPointed;

					let cardBg = "#FFFFFF";
					let cardBorder: string = C.border;
					if (isEvicted) {
						cardBg = C.roseBg;
						cardBorder = C.rose;
					} else if (isNewLoaded) {
						cardBg = C.emeraldBg;
						cardBorder = C.emerald;
					} else if (isJustCleared) {
						cardBg = C.amberBg;
						cardBorder = C.amber;
					} else if (isPointed) {
						cardBg = C.indigoBg;
						cardBorder = C.indigo;
					}

					return (
						<div
							key={idx}
							style={{
								position: "absolute",
								left: pos.x - 58,
								top: pos.y - 40,
								width: 116,
								height: 80,
								borderRadius: 12,
								backgroundColor: cardBg,
								border: `2px solid ${cardBorder}`,
								boxShadow: isPointed ? `0 4px 14px ${cardBorder}33` : "0 1px 4px rgba(15,23,42,0.05)",
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								gap: 4,
							}}
						>
							<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
								<span style={{ fontSize: 10.5, fontWeight: 700, color: C.textMuted, fontFamily: FONT_MONO }}>
									{pos.label}
								</span>
								<span
									style={{
										fontSize: 15,
										fontWeight: 800,
										color: isNewLoaded ? C.emerald : isEvicted ? C.rose : C.textPrimary,
										fontFamily: FONT_MONO,
									}}
								>
									{fr.page}
								</span>
							</div>
							<div style={{ display: "flex", alignItems: "center", gap: 5 }}>
								<span
									style={{
										fontSize: 11,
										fontWeight: 700,
										fontFamily: FONT_MONO,
										padding: "2px 6px",
										borderRadius: 5,
										backgroundColor: fr.a === 1 ? C.indigoBg : C.emeraldBg,
										color: fr.a === 1 ? C.indigoDark : C.emerald,
									}}
								>
									A={fr.a}
								</span>
								<span
									style={{
										fontSize: 11,
										fontWeight: 700,
										fontFamily: FONT_MONO,
										padding: "2px 6px",
										borderRadius: 5,
										backgroundColor: fr.m === 1 ? C.amberBg : C.skyBg,
										color: fr.m === 1 ? C.amber : C.sky,
									}}
								>
									M={fr.m}
								</span>
							</div>
							<span style={{ fontSize: 9.5, fontWeight: 600, color: C.textSecondary }}>
								{isEvicted
									? "选中淘汰！"
									: isNewLoaded
										? "新页载入"
										: isJustCleared
											? "置 A=0"
											: fr.m === 1
												? "已修改(脏页)"
												: "未修改(干净)"}
							</span>
						</div>
					);
				})}
			</div>

			{/* Bottom strip inside left panel */}
			<div
				style={{
					padding: "8px 12px",
					borderRadius: 9,
					backgroundColor: C.cardAlt,
					border: `1px solid ${C.border}`,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					fontSize: 12,
				}}
			>
				<span style={{ color: C.textSecondary, fontWeight: 600 }}>
					408 易错点：第 2 轮先判是否 <code style={{ fontFamily: FONT_MONO, color: C.amber }}>(0,1)</code>，不满足才将{" "}
					<code style={{ fontFamily: FONT_MONO, color: C.indigoDark }}>A 置 0</code>
				</span>
				<span style={{ fontFamily: FONT_MONO, fontWeight: 700, color: C.emerald }}>
					本次淘汰：P2（免写回）
				</span>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION
// ============================================================================
export const OsPageReplacementLesson: React.FC<OsPageReplacementLessonProps> = ({
	lessonTitle = "408 操作系统 · 页面置换算法",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	const chIdx = getChapterIndex(frame);
	const chapter = OS_PAGE_REPLACEMENT_CHAPTERS[chIdx];
	const header = getHeaderInfo(frame);

	// Compute live counters for Chapters 2 & 3
	const optActiveIdx = frame >= 210 && frame < 420 ? Math.min(12, Math.floor((frame - 210) / 15)) : 12;
	const fifoActiveIdx = frame >= 420 && frame < 660 ? Math.min(12, Math.floor((frame - 420) / 15)) : 12;
	const lruActiveIdx = frame >= 660 && frame < 960 ? Math.min(12, Math.floor((frame - 660) / 20)) : 12;

	const countFaultsUpTo = (steps: SimStep[], idx: number) =>
		steps.slice(0, idx + 1).filter((s) => s.fault).length;

	const optFaultsLive = frame < 210 ? 0 : countFaultsUpTo(OPT_STEPS, optActiveIdx);
	const fifoFaultsLive = frame < 420 ? 0 : countFaultsUpTo(FIFO_STEPS, fifoActiveIdx);
	const lruFaultsLive = frame < 660 ? 0 : countFaultsUpTo(LRU_STEPS, lruActiveIdx);

	// Fade-in transition on chapter start
	const chapterLocalFrame = frame - chapter.frame;
	const chapterOpacity = interpolate(chapterLocalFrame, [0, 12], [0.25, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: EASE_OUT,
	});

	// Clock active round for Chapter 4 right card
	const clockStepIdx =
		frame >= 960 && frame < 1290
			? Math.min(CLOCK_STEPS.length - 1, Math.floor((frame - 960) / 27))
			: 0;
	const clockActiveRound = CLOCK_STEPS[clockStepIdx].round;

	return (
		<AbsoluteFill
			style={{
				backgroundColor: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				padding: "12px 20px 10px 20px",
				display: "flex",
				flexDirection: "column",
				gap: 8,
				boxSizing: "border-box",
				overflow: "hidden",
			}}
		>
			{/* ================================================================
			    BAND 1: TOP BAR (height: 48px)
			    ================================================================ */}
			<div
				style={{
					height: 48,
					flexShrink: 0,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					borderBottom: `1px solid ${C.border}`,
					paddingBottom: 6,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<div
						style={{
							width: 4,
							height: 34,
							borderRadius: 3,
							backgroundColor: C.indigo,
						}}
					/>
					<div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
						<span style={{ fontSize: 16, fontWeight: 800, color: C.textPrimary, lineHeight: 1.2 }}>
							{lessonTitle}
						</span>
						<span style={{ fontSize: 11.5, color: C.textSecondary, lineHeight: 1.2 }}>
							OPT · FIFO（Belady 异常）· LRU · 改进型 CLOCK (A, M)
						</span>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<div
						style={{
							padding: "4px 12px",
							borderRadius: 999,
							backgroundColor: C.indigoBg,
							border: `1px solid ${C.indigo}33`,
							fontSize: 12,
							fontWeight: 700,
							color: C.indigoDark,
						}}
					>
						{chapter.label}
					</div>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 600,
							color: C.textMuted,
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							padding: "4px 10px",
							borderRadius: 8,
							minWidth: 94,
							textAlign: "center",
						}}
					>
						{String(frame).padStart(4, "0")} / {OS_PAGE_REPLACEMENT_DURATION}
					</div>
				</div>
			</div>

			{/* ================================================================
			    BAND 2: DYNAMIC EXPLANATION & FORMULA CARD (height: 86px)
			    ================================================================ */}
			<div
				style={{
					height: 86,
					flexShrink: 0,
					backgroundColor: C.card,
					border: `1px solid ${C.border}`,
					borderRadius: 12,
					padding: "8px 14px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
					<div style={{ display: "flex", alignItems: "center", gap: 9 }}>
						<span
							style={{
								fontSize: 11,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								color: header.badgeColor,
								backgroundColor: header.badgeBg,
								padding: "2px 8px",
								borderRadius: 6,
							}}
						>
							{header.stageBadge}
						</span>
						<span style={{ fontSize: 14, fontWeight: 700, color: C.textPrimary }}>
							{header.headline}
						</span>
					</div>
					<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
						<span
							style={{
								width: 8,
								height: 8,
								borderRadius: "50%",
								backgroundColor: header.dotColor,
								display: "inline-block",
							}}
						/>
						<span style={{ fontSize: 11, fontWeight: 600, color: C.textMuted, fontFamily: FONT_MONO }}>
							LIVE STEP
						</span>
					</div>
				</div>

				<div
					style={{
						fontSize: 12.5,
						color: C.textSecondary,
						whiteSpace: "nowrap",
						overflow: "hidden",
						textOverflow: "ellipsis",
					}}
				>
					{header.explanation}
				</div>

				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: 11.5,
						fontWeight: 600,
						color: C.indigoDark,
						backgroundColor: "#FFFFFF",
						border: `1px solid ${C.border}`,
						borderRadius: 6,
						padding: "3px 10px",
						whiteSpace: "nowrap",
						overflow: "hidden",
						textOverflow: "ellipsis",
					}}
				>
					{header.formula}
				</div>
			</div>

			{/* ================================================================
			    BAND 3: DUAL-VIEW CORE AREA (flex: 1, ~510px)
			    ================================================================ */}
			<div
				style={{
					flex: 1,
					minHeight: 0,
					display: "flex",
					gap: 14,
					opacity: chapterOpacity,
					overflow: "hidden",
				}}
			>
				{/* LEFT PANEL (756px) */}
				<div
					style={{
						width: 756,
						flexShrink: 0,
						backgroundColor: C.card,
						border: `1px solid ${C.border}`,
						borderRadius: 12,
						padding: "14px 14px",
						boxSizing: "border-box",
						display: "flex",
						flexDirection: "column",
						overflow: "hidden",
					}}
				>
					{/* CHAPTER 1 LEFT: Problem Setup & Reference String */}
					{chIdx === 0 && (
						<div
							style={{
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
								height: "100%",
							}}
						>
							<div>
								<div style={{ fontSize: 14, fontWeight: 800, color: C.textPrimary, marginBottom: 6 }}>
									王道 408 经典算例：页面访问序列（共 13 次）
								</div>
								<div style={{ fontSize: 12, color: C.textSecondary, marginBottom: 14 }}>
									进程分配到 <strong style={{ color: C.indigoDark }}>3 个空闲物理块</strong>
									，按顺序依次访问以下逻辑页号：
								</div>

								{/* Staggered Page Reference Strip */}
								<div style={{ display: "flex", gap: 6, flexWrap: "nowrap" }}>
									{PAGE_SEQ.map((p, idx) => {
										const appear = spring({
											frame: Math.max(0, frame - idx * 4),
											fps,
											config: { damping: 14, stiffness: 180 },
										});
										return (
											<div
												key={idx}
												style={{
													flex: 1,
													height: 54,
													borderRadius: 10,
													backgroundColor: "#FFFFFF",
													border: `1.5px solid ${C.indigo}55`,
													display: "flex",
													flexDirection: "column",
													alignItems: "center",
													justifyContent: "center",
													transform: `translateY(${interpolate(appear, [0, 1], [14, 0])}px)`,
													opacity: appear,
												}}
											>
												<span style={{ fontSize: 10, color: C.textMuted, fontFamily: FONT_MONO }}>
													t={idx}
												</span>
												<span
													style={{
														fontSize: 18,
														fontWeight: 800,
														color: C.indigoDark,
														fontFamily: FONT_MONO,
													}}
												>
													{p}
												</span>
											</div>
										);
									})}
								</div>
							</div>

							{/* 3 Empty Physical Frames Illustration */}
							<div
								style={{
									backgroundColor: "#FFFFFF",
									border: `1px solid ${C.border}`,
									borderRadius: 12,
									padding: "14px 16px",
								}}
							>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 700,
										color: C.textPrimary,
										marginBottom: 10,
										display: "flex",
										justifyContent: "space-between",
									}}
								>
									<span>内存驻留集（物理块数 M = 3）</span>
									<span style={{ fontFamily: FONT_MONO, color: C.textMuted, fontSize: 11.5 }}>
										初始状态：全空（前 3 个不同页必发生冷缺页）
									</span>
								</div>
								<div style={{ display: "flex", gap: 12 }}>
									{[0, 1, 2].map((b) => (
										<div
											key={b}
											style={{
												flex: 1,
												height: 64,
												borderRadius: 10,
												border: `2px dashed ${C.indigo}55`,
												backgroundColor: C.indigoBg,
												display: "flex",
												flexDirection: "column",
												alignItems: "center",
												justifyContent: "center",
											}}
										>
											<span style={{ fontSize: 13, fontWeight: 800, color: C.indigoDark, fontFamily: FONT_MONO }}>
												Frame {b}
											</span>
											<span style={{ fontSize: 11, color: C.textSecondary }}>初始空闲</span>
										</div>
									))}
								</div>
							</div>

							{/* Hit vs Fault Mechanism Cards */}
							<div style={{ display: "flex", gap: 12 }}>
								<div
									style={{
										flex: 1,
										padding: "12px 14px",
										borderRadius: 10,
										backgroundColor: C.emeraldBg,
										border: `1px solid ${C.emerald}44`,
									}}
								>
									<div style={{ fontSize: 13, fontWeight: 800, color: C.emerald, marginBottom: 4 }}>
										命中（Page Hit）
									</div>
									<div style={{ fontSize: 12, color: C.textPrimary, lineHeight: 1.5 }}>
										目标页已在物理块中，直接访存，不触发中断。LRU / CLOCK 会更新访问位或时间戳，FIFO 队列不变。
									</div>
								</div>
								<div
									style={{
										flex: 1,
										padding: "12px 14px",
										borderRadius: 10,
										backgroundColor: C.roseBg,
										border: `1px solid ${C.rose}44`,
									}}
								>
									<div style={{ fontSize: 13, fontWeight: 800, color: C.rose, marginBottom: 4 }}>
										缺页中断（Page Fault）
									</div>
									<div style={{ fontSize: 12, color: C.textPrimary, lineHeight: 1.5 }}>
										目标页不在内存，触发内中断；若块满则按算法淘汰一页（若 M=1 需写回外存），再调入新页。
									</div>
								</div>
							</div>
						</div>
					)}

					{/* CHAPTER 2A LEFT: OPT Matrix */}
					{chIdx === 1 && frame < 420 && (
						<PageMatrixView
							steps={OPT_STEPS}
							activeIdx={optActiveIdx}
							stepProgress={((frame - 210) % 15) / 15}
							accentColor={C.emerald}
							accentBg={C.emeraldBg}
							algoLabel="OPT · 最佳置换"
							fps={fps}
							localStepFrame={(frame - 210) % 15}
						/>
					)}

					{/* CHAPTER 2B LEFT: FIFO Matrix */}
					{chIdx === 1 && frame >= 420 && (
						<PageMatrixView
							steps={FIFO_STEPS}
							activeIdx={fifoActiveIdx}
							stepProgress={((frame - 420) % 15) / 15}
							accentColor={C.rose}
							accentBg={C.roseBg}
							algoLabel="FIFO · 先进先出"
							fps={fps}
							localStepFrame={(frame - 420) % 15}
						/>
					)}

					{/* CHAPTER 3 LEFT: LRU Matrix */}
					{chIdx === 2 && (
						<PageMatrixView
							steps={LRU_STEPS}
							activeIdx={lruActiveIdx}
							stepProgress={((frame - 660) % 20) / 20}
							accentColor={C.sky}
							accentBg={C.skyBg}
							algoLabel="LRU · 最近最久未使用"
							fps={fps}
							localStepFrame={(frame - 660) % 20}
						/>
					)}

					{/* CHAPTER 4 LEFT: Animated Circular Enhanced CLOCK Dial */}
					{chIdx === 3 && <EnhancedClockDial frame={frame} fps={fps} />}

					{/* CHAPTER 5 LEFT: Verified Fault Rate Bar Chart + Key Exam Insights */}
					{chIdx === 4 && (
						<div
							style={{
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
								height: "100%",
							}}
						>
							<div>
								<div style={{ fontSize: 14, fontWeight: 800, color: C.textPrimary, marginBottom: 4 }}>
									同一经典序列（3 物理块，13 次访问）缺页率实测对比
								</div>
								<div style={{ fontSize: 12, color: C.textSecondary, marginBottom: 14 }}>
									序列：[7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2] — 缺页次数越低，外存 I/O 开销越小
								</div>

								{/* Bar Chart */}
								<div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
									{[
										{
											name: "OPT 最佳置换",
											faults: 7,
											hits: 6,
											replacements: 4,
											rate: 53.8,
											color: C.emerald,
											bg: C.emeraldBg,
											tag: "理论下界",
										},
										{
											name: "LRU 最近最久未使用",
											faults: 9,
											hits: 4,
											replacements: 6,
											rate: 69.2,
											color: C.sky,
											bg: C.skyBg,
											tag: "局部性最优",
										},
										{
											name: "FIFO 先进先出",
											faults: 10,
											hits: 3,
											replacements: 7,
											rate: 76.9,
											color: C.rose,
											bg: C.roseBg,
											tag: "有 Belady 异常",
										},
									].map((item, idx) => {
										const grow = spring({
											frame: Math.max(0, frame - 1295 - idx * 10),
											fps,
											config: { damping: 16, stiffness: 120 },
										});
										const barPct = interpolate(grow, [0, 1], [0, item.rate]);
										return (
											<div
												key={item.name}
												style={{
													backgroundColor: "#FFFFFF",
													border: `1px solid ${C.border}`,
													borderRadius: 10,
													padding: "10px 14px",
												}}
											>
												<div
													style={{
														display: "flex",
														justifyContent: "space-between",
														alignItems: "center",
														marginBottom: 6,
													}}
												>
													<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
														<span style={{ fontSize: 13.5, fontWeight: 800, color: C.textPrimary }}>
															{item.name}
														</span>
														<span
															style={{
																fontSize: 10.5,
																fontWeight: 700,
																color: item.color,
																backgroundColor: item.bg,
																padding: "2px 7px",
																borderRadius: 5,
															}}
														>
															{item.tag}
														</span>
													</div>
													<span style={{ fontFamily: FONT_MONO, fontSize: 12.5, fontWeight: 800, color: item.color }}>
														缺页 {item.faults}/13 ({item.rate}%) · 置换 {item.replacements} 次
													</span>
												</div>
												<div
													style={{
														height: 16,
														backgroundColor: C.cardAlt,
														borderRadius: 8,
														overflow: "hidden",
													}}
												>
													<div
														style={{
															width: `${barPct}%`,
															height: "100%",
															backgroundColor: item.color,
															borderRadius: 8,
														}}
													/>
												</div>
											</div>
										);
									})}
								</div>
							</div>

							{/* Two Compact 408 Exam Trap Cards */}
							<div style={{ display: "flex", gap: 12 }}>
								<div
									style={{
										flex: 1,
										backgroundColor: C.roseBg,
										border: `1px solid ${C.rose}44`,
										borderRadius: 10,
										padding: "10px 12px",
									}}
								>
									<div style={{ fontSize: 12.5, fontWeight: 800, color: C.rose, marginBottom: 3 }}>
										真题陷阱 1：缺页次数 ≠ 置换次数
									</div>
									<div style={{ fontSize: 11.5, color: C.textPrimary, lineHeight: 1.45 }}>
										初始物理块为空时，前 3 次装入只发生缺页、不发生置换。故 OPT 缺页 7 次但仅置换 4 次！
									</div>
								</div>
								<div
									style={{
										flex: 1,
										backgroundColor: C.amberBg,
										border: `1px solid ${C.amber}44`,
										borderRadius: 10,
										padding: "10px 12px",
									}}
								>
									<div style={{ fontSize: 12.5, fontWeight: 800, color: C.amber, marginBottom: 3 }}>
										真题陷阱 2：改进型 CLOCK 最多 4 轮
									</div>
									<div style={{ fontSize: 11.5, color: C.textPrimary, lineHeight: 1.45 }}>
										第 1、3 轮不改位，仅第 2 轮把扫描过的页置 A=0，从而保证淘汰顺序严格为 (0,0)→(0,1)→(1,0)→(1,1)。
									</div>
								</div>
							</div>
						</div>
					)}
				</div>

				{/* RIGHT PANEL (flex: 1, ~470px) */}
				<div
					style={{
						flex: 1,
						minWidth: 0,
						backgroundColor: C.card,
						border: `1px solid ${C.border}`,
						borderRadius: 12,
						padding: "14px 14px",
						boxSizing: "border-box",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						overflow: "hidden",
					}}
				>
					{/* CHAPTER 1 RIGHT: 4-Algorithm Roadmap */}
					{chIdx === 0 && (
						<div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
							<div style={{ fontSize: 13.5, fontWeight: 800, color: C.textPrimary }}>
								本课四大算法总览（408 核心必考）
							</div>
							{[
								{
									code: "OPT",
									title: "最佳置换算法",
									desc: "淘汰未来最长时间不再使用的页，缺页率理论最低（基准）。",
									color: C.emerald,
									bg: C.emeraldBg,
								},
								{
									code: "FIFO",
									title: "先进先出置换算法",
									desc: "淘汰最早进入内存的页，实现最简单但存在 Belady 异常。",
									color: C.rose,
									bg: C.roseBg,
								},
								{
									code: "LRU",
									title: "最近最久未使用算法",
									desc: "基于时间局部性淘汰最久未访问的页，无 Belady 异常。",
									color: C.sky,
									bg: C.skyBg,
								},
								{
									code: "CLOCK+",
									title: "改进型时钟置换算法",
									desc: "结合访问位 A 与修改位 M，优先换出未修改页以降低写回 I/O。",
									color: C.amber,
									bg: C.amberBg,
								},
							].map((a, idx) => {
								const enter = spring({
									frame: Math.max(0, frame - 20 - idx * 10),
									fps,
									config: { damping: 16, stiffness: 140 },
								});
								return (
									<div
										key={a.code}
										style={{
											flex: 1,
											backgroundColor: "#FFFFFF",
											border: `1px solid ${C.border}`,
											borderLeft: `4px solid ${a.color}`,
											borderRadius: 10,
											padding: "10px 12px",
											display: "flex",
											flexDirection: "column",
											justifyContent: "center",
											opacity: enter,
											transform: `translateX(${interpolate(enter, [0, 1], [16, 0])}px)`,
										}}
									>
										<div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 11,
													fontWeight: 800,
													color: a.color,
													backgroundColor: a.bg,
													padding: "2px 7px",
													borderRadius: 5,
												}}
											>
												{a.code}
											</span>
											<span style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary }}>
												{a.title}
											</span>
										</div>
										<div style={{ fontSize: 11.5, color: C.textSecondary, lineHeight: 1.4 }}>
											{a.desc}
										</div>
									</div>
								);
							})}
						</div>
					)}

					{/* CHAPTER 2 RIGHT: Live OPT vs FIFO Counter + Belady Anomaly Mini-Card */}
					{chIdx === 1 && (
						<div
							style={{
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
								height: "100%",
								gap: 10,
							}}
						>
							{/* Live Counter Card */}
							<div
								style={{
									backgroundColor: "#FFFFFF",
									border: `1px solid ${C.border}`,
									borderRadius: 10,
									padding: "12px 14px",
								}}
							>
								<div style={{ fontSize: 13, fontWeight: 800, color: C.textPrimary, marginBottom: 10 }}>
									实时缺页 / 命中统计（3 物理块）
								</div>
								<div style={{ display: "flex", gap: 10 }}>
									<div
										style={{
											flex: 1,
											padding: "10px 10px",
											borderRadius: 9,
											backgroundColor: C.emeraldBg,
											border: `1.5px solid ${frame < 420 ? C.emerald : "#A7F3D0"}`,
										}}
									>
										<div style={{ fontSize: 11, fontWeight: 700, color: C.emerald, fontFamily: FONT_MONO }}>
											OPT 最佳置换
										</div>
										<div style={{ fontSize: 22, fontWeight: 800, color: C.textPrimary, fontFamily: FONT_MONO, marginTop: 2 }}>
											{optFaultsLive} <span style={{ fontSize: 12, fontWeight: 600, color: C.textSecondary }}>次缺页</span>
										</div>
										<div style={{ fontSize: 11, color: C.emerald, fontFamily: FONT_MONO }}>
											最终：7/13 (53.8%)
										</div>
									</div>
									<div
										style={{
											flex: 1,
											padding: "10px 10px",
											borderRadius: 9,
											backgroundColor: frame >= 420 ? C.roseBg : C.cardAlt,
											border: `1.5px solid ${frame >= 420 ? C.rose : C.border}`,
										}}
									>
										<div
											style={{
												fontSize: 11,
												fontWeight: 700,
												color: frame >= 420 ? C.rose : C.textMuted,
												fontFamily: FONT_MONO,
											}}
										>
											FIFO 先进先出
										</div>
										<div style={{ fontSize: 22, fontWeight: 800, color: C.textPrimary, fontFamily: FONT_MONO, marginTop: 2 }}>
											{frame >= 420 ? fifoFaultsLive : "–"}{" "}
											<span style={{ fontSize: 12, fontWeight: 600, color: C.textSecondary }}>次缺页</span>
										</div>
										<div style={{ fontSize: 11, color: frame >= 420 ? C.rose : C.textMuted, fontFamily: FONT_MONO }}>
											最终：10/13 (76.9%)
										</div>
									</div>
								</div>
							</div>

							{/* Belady Anomaly Mini-Card */}
							<div
								style={{
									flex: 1,
									backgroundColor: frame >= 540 ? "#FFF5F6" : "#FFFFFF",
									border: `1.5px solid ${frame >= 540 ? C.rose : C.border}`,
									borderRadius: 10,
									padding: "12px 14px",
									display: "flex",
									flexDirection: "column",
									justifyContent: "space-between",
								}}
							>
								<div>
									<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
										<span style={{ fontSize: 13, fontWeight: 800, color: C.rose }}>
											Belady 异常（FIFO 独有缺陷）
										</span>
										<span
											style={{
												fontSize: 10,
												fontWeight: 700,
												fontFamily: FONT_MONO,
												color: "#FFFFFF",
												backgroundColor: C.rose,
												padding: "2px 7px",
												borderRadius: 5,
											}}
										>
											408 高频考点
										</span>
									</div>
									<div style={{ fontSize: 11.5, color: C.textSecondary, lineHeight: 1.45, marginBottom: 8 }}>
										分配的物理块增多，缺页次数反而上升的反常现象！经典验证序列：
									</div>
									<div
										style={{
											fontFamily: FONT_MONO,
											fontSize: 12,
											fontWeight: 700,
											color: C.textPrimary,
											backgroundColor: C.cardAlt,
											padding: "5px 9px",
											borderRadius: 6,
											textAlign: "center",
											marginBottom: 10,
										}}
									>
										1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5
									</div>
								</div>

								{/* 3 frames vs 4 frames comparison bars */}
								<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
									<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
										<span style={{ width: 64, fontSize: 11.5, fontWeight: 700, fontFamily: FONT_MONO, color: C.textPrimary }}>
											3 物理块
										</span>
										<div style={{ flex: 1, height: 18, backgroundColor: C.cardAlt, borderRadius: 6, overflow: "hidden" }}>
											<div style={{ width: "75%", height: "100%", backgroundColor: C.sky, borderRadius: 6 }} />
										</div>
										<span style={{ width: 66, fontSize: 12, fontWeight: 800, fontFamily: FONT_MONO, color: C.sky, textAlign: "right" }}>
											9 次缺页
										</span>
									</div>
									<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
										<span style={{ width: 64, fontSize: 11.5, fontWeight: 700, fontFamily: FONT_MONO, color: C.textPrimary }}>
											4 物理块
										</span>
										<div style={{ flex: 1, height: 18, backgroundColor: C.cardAlt, borderRadius: 6, overflow: "hidden" }}>
											<div style={{ width: "86%", height: "100%", backgroundColor: C.rose, borderRadius: 6 }} />
										</div>
										<span style={{ width: 66, fontSize: 12, fontWeight: 800, fontFamily: FONT_MONO, color: C.rose, textAlign: "right" }}>
											10 次缺页 ↑
										</span>
									</div>
								</div>

								<div
									style={{
										marginTop: 8,
										fontSize: 11,
										color: C.textSecondary,
										borderTop: `1px solid ${C.border}`,
										paddingTop: 6,
									}}
								>
									原因：FIFO 不满足「栈算法」包含性质；OPT、LRU 均满足栈性质，绝无 Belady 异常。
								</div>
							</div>
						</div>
					)}

					{/* CHAPTER 3 RIGHT: LRU Live Last-Used Timestamps + 3-Way Counter */}
					{chIdx === 2 && (
						<div
							style={{
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
								height: "100%",
								gap: 10,
							}}
						>
							{/* Live Resident Timestamps */}
							<div
								style={{
									backgroundColor: "#FFFFFF",
									border: `1px solid ${C.border}`,
									borderRadius: 10,
									padding: "12px 14px",
								}}
							>
								<div style={{ fontSize: 13, fontWeight: 800, color: C.sky, marginBottom: 4 }}>
									LRU 驻留页最近访问时刻表（t={lruActiveIdx}）
								</div>
								<div style={{ fontSize: 11.5, color: C.textSecondary, marginBottom: 10 }}>
									每次缺页时，淘汰「最近访问时刻 t 最小」的物理块
								</div>

								<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
									{[0, 1, 2].map((slot) => {
										const st = LRU_STEPS[lruActiveIdx];
										const pageVal = st.frames[slot];
										const lastT = st.meta ? st.meta[slot] : -1;
										const validMetas = (st.meta ?? []).filter((m) => m >= 0);
										const minT = validMetas.length === 3 ? Math.min(...validMetas) : -99;
										const isOldest = lastT === minT && pageVal !== null;
										const isActiveSlot = st.slot === slot;

										return (
											<div
												key={slot}
												style={{
													display: "flex",
													alignItems: "center",
													justifyContent: "space-between",
													padding: "8px 12px",
													borderRadius: 8,
													backgroundColor: isActiveSlot
														? st.fault
															? C.roseBg
															: C.emeraldBg
														: isOldest
															? C.amberBg
															: C.card,
													border: `1.5px solid ${
														isActiveSlot
															? st.fault
																? C.rose
																: C.emerald
															: isOldest
																? C.amber
																: C.border
													}`,
												}}
											>
												<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
													<span style={{ fontSize: 11.5, fontWeight: 700, fontFamily: FONT_MONO, color: C.textSecondary }}>
														物理块 {slot}
													</span>
													<span style={{ fontSize: 16, fontWeight: 800, fontFamily: FONT_MONO, color: C.textPrimary }}>
														{pageVal !== null ? `页 ${pageVal}` : "空闲"}
													</span>
												</div>
												<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
													<span style={{ fontSize: 12, fontWeight: 700, fontFamily: FONT_MONO, color: C.textSecondary }}>
														{lastT >= 0 ? `last t=${lastT}` : "—"}
													</span>
													{isOldest && !isActiveSlot && (
														<span
															style={{
																fontSize: 10,
																fontWeight: 800,
																color: C.amber,
																backgroundColor: "#FFFFFF",
																padding: "2px 6px",
																borderRadius: 4,
															}}
														>
															下次候选淘汰
														</span>
													)}
													{isActiveSlot && (
														<span
															style={{
																fontSize: 10,
																fontWeight: 800,
																color: "#FFFFFF",
																backgroundColor: st.fault ? C.rose : C.emerald,
																padding: "2px 6px",
																borderRadius: 4,
															}}
														>
															{st.fault ? "新载入" : "刚刷新"}
														</span>
													)}
												</div>
											</div>
										);
									})}
								</div>
							</div>

							{/* 3-Algorithm Scoreboard */}
							<div
								style={{
									backgroundColor: "#FFFFFF",
									border: `1px solid ${C.border}`,
									borderRadius: 10,
									padding: "12px 14px",
								}}
							>
								<div style={{ fontSize: 12.5, fontWeight: 800, color: C.textPrimary, marginBottom: 8 }}>
									三算法实时对比（当前 LRU 缺页：{lruFaultsLive}）
								</div>
								<div style={{ display: "flex", gap: 8 }}>
									{[
										{ k: "OPT", v: "7 次", sub: "53.8%", c: C.emerald, bg: C.emeraldBg },
										{ k: "LRU", v: `${lruFaultsLive} 次`, sub: "终值 9 (69.2%)", c: C.sky, bg: C.skyBg },
										{ k: "FIFO", v: "10 次", sub: "76.9%", c: C.rose, bg: C.roseBg },
									].map((m) => (
										<div
											key={m.k}
											style={{
												flex: 1,
												borderRadius: 8,
												backgroundColor: m.bg,
												padding: "8px 8px",
												textAlign: "center",
											}}
										>
											<div style={{ fontSize: 11, fontWeight: 800, color: m.c, fontFamily: FONT_MONO }}>{m.k}</div>
											<div style={{ fontSize: 17, fontWeight: 800, color: C.textPrimary, fontFamily: FONT_MONO }}>
												{m.v}
											</div>
											<div style={{ fontSize: 10, color: C.textSecondary, fontFamily: FONT_MONO }}>{m.sub}</div>
										</div>
									))}
								</div>
							</div>

							{/* Hardware Cost Callout */}
							<div
								style={{
									padding: "10px 12px",
									borderRadius: 9,
									backgroundColor: C.skyBg,
									border: `1px solid ${C.sky}44`,
									fontSize: 11.5,
									color: C.textPrimary,
									lineHeight: 1.45,
								}}
							>
								<strong style={{ color: C.sky }}>工程痛点：</strong>
								纯 LRU 每次访存都需更新硬件移位寄存器或双向链表栈，实现开销大 → 引出下一章低开销近似算法{" "}
								<strong>改进型 CLOCK</strong>。
							</div>
						</div>
					)}

					{/* CHAPTER 4 RIGHT: 4-Round Enhanced CLOCK Priority Rules Card */}
					{chIdx === 3 && (
						<div
							style={{
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
								height: "100%",
								gap: 8,
							}}
						>
							<div>
								<div style={{ fontSize: 13.5, fontWeight: 800, color: C.textPrimary, marginBottom: 4 }}>
									改进型 CLOCK 四轮扫描优先级规则
								</div>
								<div style={{ fontSize: 11.5, color: C.textSecondary }}>
									(A=访问位, M=修改位) — 尽量避免换出已修改脏页，减少磁盘写回 I/O
								</div>
							</div>

							<div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, justifyContent: "center" }}>
								{[
									{
										r: 1,
										target: "(0, 0)",
										action: "不修改任何标志位",
										desc: "找最近未访问、未修改的最佳干净页",
										color: C.emerald,
										bg: C.emeraldBg,
									},
									{
										r: 2,
										target: "(0, 1)",
										action: "扫描过但未中则置 A=0",
										desc: "找最近未访问、已修改页（并将所有 A 清 0）",
										color: C.amber,
										bg: C.amberBg,
									},
									{
										r: 3,
										target: "(0, 0)",
										action: "不修改任何标志位",
										desc: "原 (1,0) 已变为 (0,0)，优先淘汰免写回！",
										color: C.sky,
										bg: C.skyBg,
									},
									{
										r: 4,
										target: "(0, 1)",
										action: "必然命中淘汰",
										desc: "原 (1,1) 已变为 (0,1)，最后才换出脏页",
										color: C.rose,
										bg: C.roseBg,
									},
								].map((rule) => {
									const isActive = clockActiveRound === rule.r;
									return (
										<div
											key={rule.r}
											style={{
												padding: "9px 12px",
												borderRadius: 10,
												backgroundColor: isActive ? rule.bg : "#FFFFFF",
												border: `1.5px solid ${isActive ? rule.color : C.border}`,
												boxShadow: isActive ? `0 3px 10px ${rule.color}28` : "none",
											}}
										>
											<div
												style={{
													display: "flex",
													alignItems: "center",
													justifyContent: "space-between",
													marginBottom: 3,
												}}
											>
												<div style={{ display: "flex", alignItems: "center", gap: 7 }}>
													<span
														style={{
															fontSize: 11,
															fontWeight: 800,
															fontFamily: FONT_MONO,
															color: "#FFFFFF",
															backgroundColor: isActive ? rule.color : C.textMuted,
															padding: "2px 7px",
															borderRadius: 5,
														}}
													>
														第 {rule.r} 轮
													</span>
													<span style={{ fontSize: 13, fontWeight: 800, fontFamily: FONT_MONO, color: C.textPrimary }}>
														找 {rule.target}
													</span>
												</div>
												<span style={{ fontSize: 10.5, fontWeight: 700, color: rule.color }}>
													{rule.action}
												</span>
											</div>
											<div style={{ fontSize: 11.5, color: C.textSecondary }}>{rule.desc}</div>
										</div>
									);
								})}
							</div>

							<div
								style={{
									padding: "8px 12px",
									borderRadius: 8,
									backgroundColor: C.indigoBg,
									border: `1px solid ${C.indigo}33`,
									fontSize: 11.5,
									color: C.indigoDark,
									fontWeight: 600,
									textAlign: "center",
									fontFamily: FONT_MONO,
								}}
							>
								淘汰优先级：(0,0) &gt; (0,1) &gt; (1,0) &gt; (1,1)
							</div>
						</div>
					)}

					{/* CHAPTER 5 RIGHT: Structured 408 Exam Comparison Table */}
					{chIdx === 4 && (
						<div
							style={{
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
								height: "100%",
							}}
						>
							<div>
								<div style={{ fontSize: 13.5, fontWeight: 800, color: C.textPrimary, marginBottom: 4 }}>
									408 四大页面置换算法全维度对比表
								</div>
								<div style={{ fontSize: 11.5, color: C.textSecondary, marginBottom: 10 }}>
									考场选择题秒杀对照：淘汰依据 · 开销 · Belady 异常
								</div>

								{/* Table */}
								<div
									style={{
										border: `1px solid ${C.border}`,
										borderRadius: 10,
										overflow: "hidden",
										backgroundColor: "#FFFFFF",
									}}
								>
									{/* Header Row */}
									<div
										style={{
											display: "grid",
											gridTemplateColumns: "82px 1fr 68px 72px",
											backgroundColor: C.cardAlt,
											borderBottom: `1px solid ${C.border}`,
											padding: "8px 10px",
											fontSize: 11,
											fontWeight: 800,
											color: C.textSecondary,
										}}
									>
										<span>算法</span>
										<span>淘汰依据 / 特点</span>
										<span style={{ textAlign: "center" }}>硬件开销</span>
										<span style={{ textAlign: "center" }}>Belady</span>
									</div>

									{/* Data Rows */}
									{[
										{
											name: "OPT",
											basis: "未来最远使用（不可实现，作性能基准）",
											cost: "—",
											belady: "无",
											bColor: C.emerald,
											bBg: C.emeraldBg,
											tagColor: C.emerald,
										},
										{
											name: "FIFO",
											basis: "最早进入内存（队首淘汰，忽略局部性）",
											cost: "极低",
											belady: "有！",
											bColor: C.rose,
											bBg: C.roseBg,
											tagColor: C.rose,
										},
										{
											name: "LRU",
											basis: "最近最久未使用（满足栈性质，逼近 OPT）",
											cost: "高",
											belady: "无",
											bColor: C.emerald,
											bBg: C.emeraldBg,
											tagColor: C.sky,
										},
										{
											name: "CLOCK+",
											basis: "循环扫描 (A,M)，4 轮优先换出干净页",
											cost: "较低",
											belady: "无*",
											bColor: C.amber,
											bBg: C.amberBg,
											tagColor: C.amber,
										},
									].map((row, idx) => {
										const appear = spring({
											frame: Math.max(0, frame - 1300 - idx * 12),
											fps,
											config: { damping: 16, stiffness: 140 },
										});
										return (
											<div
												key={row.name}
												style={{
													display: "grid",
													gridTemplateColumns: "82px 1fr 68px 72px",
													alignItems: "center",
													padding: "11px 10px",
													borderBottom: idx < 3 ? `1px solid ${C.border}` : "none",
													fontSize: 11.5,
													opacity: appear,
												}}
											>
												<span
													style={{
														fontFamily: FONT_MONO,
														fontWeight: 800,
														color: row.tagColor,
														fontSize: 12,
													}}
												>
													{row.name}
												</span>
												<span style={{ color: C.textPrimary, lineHeight: 1.35, paddingRight: 6 }}>
													{row.basis}
												</span>
												<span
													style={{
														textAlign: "center",
														fontWeight: 700,
														color: C.textSecondary,
													}}
												>
													{row.cost}
												</span>
												<div style={{ display: "flex", justifyContent: "center" }}>
													<span
														style={{
															fontSize: 11,
															fontWeight: 800,
															color: row.bColor,
															backgroundColor: row.bBg,
															padding: "2px 8px",
															borderRadius: 5,
														}}
													>
														{row.belady}
													</span>
												</div>
											</div>
										);
									})}
								</div>
							</div>

							{/* Exam Takeaways Box */}
							<div
								style={{
									backgroundColor: C.indigoBg,
									border: `1px solid ${C.indigo}44`,
									borderRadius: 10,
									padding: "10px 12px",
									fontSize: 11.5,
									color: C.textPrimary,
									lineHeight: 1.5,
								}}
							>
								<div style={{ fontWeight: 800, color: C.indigoDark, marginBottom: 3 }}>
									408 考场速记结论
								</div>
								<div>
									• 手算大题：<strong>OPT 往右看，LRU 往左看，FIFO 维护队列</strong>
								</div>
								<div>
									• 概念选择：仅 FIFO 考 Belady 异常；改进型 CLOCK 靠 M=0 减少磁盘 I/O（*408 教材默认只强调 FIFO 有 Belady 异常）。
								</div>
							</div>
						</div>
					)}
				</div>
			</div>

			{/* ================================================================
			    BAND 4: BOTTOM 408 MNEMONIC FOOTER (height: 30px)
			    ================================================================ */}
			<div
				style={{
					height: 30,
					flexShrink: 0,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					borderTop: `1px solid ${C.border}`,
					paddingTop: 4,
					fontSize: 11.5,
				}}
			>
				<span
					style={{
						color: C.textSecondary,
						fontWeight: 600,
						whiteSpace: "nowrap",
						overflow: "hidden",
						textOverflow: "ellipsis",
						maxWidth: 960,
					}}
				>
					{header.mnemonic}
				</span>
				<span
					style={{
						fontFamily: FONT_MONO,
						fontSize: 11.5,
						fontWeight: 700,
						color: C.textMuted,
					}}
				>
					Aqua Blog · 408 Page Replacement
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default OsPageReplacementLesson;
