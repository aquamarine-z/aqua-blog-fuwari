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

export interface OsCpuSchedulingLessonProps extends Record<string, unknown> {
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
		label: "01 进程表与核心指标",
		frame: 0,
		duration: 240,
		description: "四进程数据集 (ΣB=14) 与周转时间 T、带权周转时间 W 核心公式",
		mnemonic: "408 必背公式 · 周转时间 T = 完成 C - 到达 A；带权周转 W = T / 服务 B（恒 ≥ 1）",
	},
	{
		label: "02 FCFS vs SJF（护航效应）",
		frame: 240,
		duration: 330,
		description: "FCFS 护航效应导致短进程 P3 剧烈延迟，对比非抢占 SJF 的优化效果",
		mnemonic: "408 高频考点 · FCFS 无饥饿但有护航效应；非抢占 SJF 缩短平均周转，但长作业可能饥饿",
	},
	{
		label: "03 SRTF 最短剩余时间抢占",
		frame: 570,
		duration: 300,
		description: "新进程到达触发剩余时间比较与抢占，平均周转 T=6.00、W=1.56 达理论最优",
		mnemonic: "408 必考结论 · 抢占式短进程优先 (SRTF) 具有最小平均周转时间，同剩余时间按先到/当前优先",
	},
	{
		label: "04 RR 时间片轮转 (q=2)",
		frame: 870,
		duration: 315,
		description: "严格按「同刻新到达先于时间片用完进程入队」推演 FIFO 就绪队列与甘特图",
		mnemonic: "408 易错细节 · RR 审题必看同刻入队顺序！q 过大退化为 FCFS，q 过小上下文切换开销激增",
	},
	{
		label: "05 多级反馈队列与 408 对比",
		frame: 1185,
		duration: 315,
		description: "三级反馈队列 (Q1 q=1 → Q2 q=2 → Q3 q=4) 动态调度与五大算法 408 对比矩阵",
		mnemonic: "408 终极总结 · 通用 OS 首选多级反馈队列：新进程入 Q1 保响应，用完降级兼顾吞吐（高优先抢占）",
	},
];

// ============================================================================
// AQUA BLOG 408 LIGHT ACADEMIC THEME & SEMANTIC 5-HUE PALETTE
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
	purple: "#7C3AED",
	purpleBg: "#F5F3FF",
	purpleBorder: "#DDD6FE",
	rose: "#E11D48",
	roseBg: "#FFF1F2",
	roseBorder: "#FECDD3",
	emerald: "#059669",
	emeraldBg: "#ECFDF5",
	emeraldBorder: "#A7F3D0",
	sky: "#0284C7",
	skyBg: "#E0F2FE",
	skyBorder: "#BAE6FD",
	amber: "#D97706",
	amberBg: "#FFFBEB",
	amberBorder: "#FDE68A",
} as const;

const FONT_SANS =
	"'Inter', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, -apple-system, sans-serif";
const FONT_MONO =
	"'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

type Pid = "P1" | "P2" | "P3" | "P4";

interface ProcessDef {
	id: Pid;
	arrival: number;
	burst: number;
	color: string;
	bg: string;
	border: string;
	role: string;
}

const PROCESSES: ProcessDef[] = [
	{
		id: "P1",
		arrival: 0,
		burst: 7,
		color: "#4F46E5", // Indigo
		bg: "#EEF2FF",
		border: "#C7D2FE",
		role: "长作业",
	},
	{
		id: "P2",
		arrival: 2,
		burst: 4,
		color: "#0284C7", // Sky
		bg: "#E0F2FE",
		border: "#BAE6FD",
		role: "中等作业",
	},
	{
		id: "P3",
		arrival: 4,
		burst: 1,
		color: "#059669", // Emerald
		bg: "#ECFDF5",
		border: "#A7F3D0",
		role: "极短作业",
	},
	{
		id: "P4",
		arrival: 5,
		burst: 2,
		color: "#D97706", // Amber
		bg: "#FFFBEB",
		border: "#FDE68A",
		role: "短作业",
	},
];

const PROC_MAP: Record<Pid, ProcessDef> = {
	P1: PROCESSES[0],
	P2: PROCESSES[1],
	P3: PROCESSES[2],
	P4: PROCESSES[3],
};

const TOTAL_TIME = 14;

interface GanttSlice {
	pid: Pid;
	start: number;
	end: number;
	note?: string;
	preemptAtEnd?: boolean;
}

interface AlgoMetricRow {
	pid: Pid;
	arrival: number;
	burst: number;
	completion: number;
	turnaround: number;
	weighted: number;
}

interface AlgoData {
	key: "FCFS" | "SJF" | "SRTF" | "RR";
	name: string;
	shortName: string;
	slices: GanttSlice[];
	metrics: Record<Pid, AlgoMetricRow>;
	avgT: number;
	avgW: number;
	preemptPoints: number[];
}

function buildAlgoData(
	key: "FCFS" | "SJF" | "SRTF" | "RR",
	name: string,
	shortName: string,
	slices: GanttSlice[],
	preemptPoints: number[],
): AlgoData {
	const completion: Record<Pid, number> = { P1: 0, P2: 0, P3: 0, P4: 0 };
	for (const s of slices) {
		if (s.end > completion[s.pid]) {
			completion[s.pid] = s.end;
		}
	}
	const metrics = {} as Record<Pid, AlgoMetricRow>;
	let sumT = 0;
	let sumW = 0;
	for (const p of PROCESSES) {
		const c = completion[p.id];
		const t = c - p.arrival;
		const w = t / p.burst;
		sumT += t;
		sumW += w;
		metrics[p.id] = {
			pid: p.id,
			arrival: p.arrival,
			burst: p.burst,
			completion: c,
			turnaround: t,
			weighted: w,
		};
	}
	return {
		key,
		name,
		shortName,
		slices,
		metrics,
		avgT: sumT / PROCESSES.length,
		avgW: sumW / PROCESSES.length,
		preemptPoints,
	};
}

// Verified exact scheduling timelines
const FCFS_DATA = buildAlgoData(
	"FCFS",
	"FCFS 先来先服务（非抢占）",
	"FCFS",
	[
		{ pid: "P1", start: 0, end: 7, note: "长作业占满 CPU" },
		{ pid: "P2", start: 7, end: 11 },
		{ pid: "P3", start: 11, end: 12, note: "W=8.00 护航受害者" },
		{ pid: "P4", start: 12, end: 14 },
	],
	[],
);

const SJF_DATA = buildAlgoData(
	"SJF",
	"SJF 短作业优先（非抢占）",
	"SJF",
	[
		{ pid: "P1", start: 0, end: 7, note: "不可抢占，执行至完" },
		{ pid: "P3", start: 7, end: 8, note: "t=7 选最短 B=1" },
		{ pid: "P4", start: 8, end: 10, note: "次短 B=2" },
		{ pid: "P2", start: 10, end: 14, note: "最后执行 B=4" },
	],
	[],
);

const SRTF_DATA = buildAlgoData(
	"SRTF",
	"SRTF 最短剩余时间优先（抢占式）",
	"SRTF",
	[
		{ pid: "P1", start: 0, end: 2, note: "rem 7→5", preemptAtEnd: true },
		{ pid: "P2", start: 2, end: 4, note: "rem 4→2", preemptAtEnd: true },
		{ pid: "P3", start: 4, end: 5, note: "B=1 完工" },
		{ pid: "P2", start: 5, end: 7, note: "同 rem=2 保 P2" },
		{ pid: "P4", start: 7, end: 9, note: "B=2 完工" },
		{ pid: "P1", start: 9, end: 14, note: "余 5 完工" },
	],
	[2, 4],
);

// RR (q=2): Rule = new arrivals at t enter Ready Queue BEFORE preempted running process at t
const RR_DATA = buildAlgoData(
	"RR",
	"RR 时间片轮转 (q=2)",
	"RR (q=2)",
	[
		{ pid: "P1", start: 0, end: 2, note: "rem 5" },
		{ pid: "P2", start: 2, end: 4, note: "rem 2" },
		{ pid: "P1", start: 4, end: 6, note: "rem 3" },
		{ pid: "P3", start: 6, end: 7, note: "完工" },
		{ pid: "P2", start: 7, end: 9, note: "完工" },
		{ pid: "P4", start: 9, end: 11, note: "完工" },
		{ pid: "P1", start: 11, end: 13, note: "rem 1" },
		{ pid: "P1", start: 13, end: 14, note: "完工" },
	],
	[2, 4, 6, 13],
);

// Standard half-up 2-decimal formatter (ensures 2.625 -> "2.63")
function fmt2(val: number): string {
	return (Math.round((val + Number.EPSILON) * 100) / 100).toFixed(2);
}

interface QueueItem {
	pid: Pid;
	rem: number;
	highlight?: boolean;
}

function getRemainingAt(algo: AlgoData, pid: Pid, t: number): number {
	const burst = PROC_MAP[pid].burst;
	let ran = 0;
	for (const s of algo.slices) {
		if (s.pid === pid && t > s.start) {
			ran += Math.min(t, s.end) - s.start;
		}
	}
	return Math.max(0, Math.round((burst - ran) * 10) / 10);
}

function getReadyQueueAndEvent(
	algoKey: "FCFS" | "SJF" | "SRTF" | "RR",
	t: number,
): { running: Pid | null; queue: QueueItem[]; eventText: string } {
	const tick = Math.min(14, Math.floor(t + 1e-6));

	if (algoKey === "FCFS") {
		const running =
			tick < 7 ? "P1" : tick < 11 ? "P2" : tick < 12 ? "P3" : tick < 14 ? "P4" : null;
		const order: Pid[] = ["P1", "P2", "P3", "P4"];
		const queue: QueueItem[] = [];
		for (const pid of order) {
			const p = PROC_MAP[pid];
			const rem = getRemainingAt(FCFS_DATA, pid, tick);
			if (p.arrival <= tick && rem > 0 && pid !== running) {
				queue.push({ pid, rem: Math.ceil(rem), highlight: pid === "P3" && tick >= 4 });
			}
		}
		let eventText = "t=0：P1(B=7) 到达并占用 CPU，后续进程按到达顺序排队";
		if (tick >= 2 && tick < 4) eventText = "t=2：P2(B=4) 到达，进入就绪队列等待 P1 完成";
		else if (tick >= 4 && tick < 5) eventText = "t=4：短作业 P3(B=1) 到达，被迫排在 P2 之后（护航效应开始）";
		else if (tick >= 5 && tick < 7) eventText = "t=5：P4(B=2) 到达；P1 仍占 CPU，队列积压 [P2, P3, P4]";
		else if (tick >= 7 && tick < 11) eventText = "t=7：P1 完成(C=7)；按先来顺序调度 P2，P3 继续干等！";
		else if (tick >= 11 && tick < 12) eventText = "t=11：P3 终于运行，仅需 1 单位却等了 7 单位，W = 8.00！";
		else if (tick >= 12 && tick < 14) eventText = "t=12：P3 完成(C=12)；最后调度 P4(B=2) 至 t=14";
		else if (tick >= 14) eventText = "t=14：全部完成！平均周转 T=8.25，平均带权 W=3.94（受护航效应拖累）";
		return { running, queue, eventText };
	}

	if (algoKey === "SJF") {
		const running =
			tick < 7 ? "P1" : tick < 8 ? "P3" : tick < 10 ? "P4" : tick < 14 ? "P2" : null;
		const candidates: Pid[] = [];
		for (const p of PROCESSES) {
			const rem = getRemainingAt(SJF_DATA, p.id, tick);
			if (p.arrival <= tick && rem > 0 && p.id !== running) {
				candidates.push(p.id);
			}
		}
		candidates.sort((a, b) => PROC_MAP[a].burst - PROC_MAP[b].burst || PROC_MAP[a].arrival - PROC_MAP[b].arrival);
		const queue: QueueItem[] = candidates.map((pid) => ({
			pid,
			rem: Math.ceil(getRemainingAt(SJF_DATA, pid, tick)),
			highlight: pid === "P3" && tick >= 4 && tick < 7,
		}));
		let eventText = "t=0：P1(B=7) 到达并运行；非抢占式 SJF 期间不打断 P1";
		if (tick >= 2 && tick < 4) eventText = "t=2：P2(B=4) 到达；因非抢占，P1 继续运行，P2 入队";
		else if (tick >= 4 && tick < 5) eventText = "t=4：P3(B=1) 到达，按服务时间排在 P2 之前 → [P3, P2]";
		else if (tick >= 5 && tick < 7) eventText = "t=5：P4(B=2) 到达，按服务时间排序 → [P3(1), P4(2), P2(4)]";
		else if (tick >= 7 && tick < 8) eventText = "t=7：P1 完成！立即选最短的 P3(B=1) 执行，打破护航效应";
		else if (tick >= 8 && tick < 10) eventText = "t=8：P3 完成(C=8, W=4.00)；次短 P4(B=2) 获得 CPU";
		else if (tick >= 10 && tick < 14) eventText = "t=10：P4 完成(C=10)；最后执行 P2(B=4)，可见长/中作业被推迟";
		else if (tick >= 14) eventText = "t=14：SJF 完成！Avg T 降至 7.00（-1.25），Avg W 降至 2.63（-1.31）";
		return { running, queue, eventText };
	}

	if (algoKey === "SRTF") {
		const running =
			tick < 2
				? "P1"
				: tick < 4
					? "P2"
					: tick < 5
						? "P3"
						: tick < 7
							? "P2"
							: tick < 9
								? "P4"
								: tick < 14
									? "P1"
									: null;
		const candidates: Pid[] = [];
		for (const p of PROCESSES) {
			const rem = getRemainingAt(SRTF_DATA, p.id, tick);
			if (p.arrival <= tick && rem > 0 && p.id !== running) {
				candidates.push(p.id);
			}
		}
		candidates.sort(
			(a, b) =>
				getRemainingAt(SRTF_DATA, a, tick) - getRemainingAt(SRTF_DATA, b, tick) ||
				PROC_MAP[a].arrival - PROC_MAP[b].arrival,
		);
		const queue: QueueItem[] = candidates.map((pid) => ({
			pid,
			rem: Math.ceil(getRemainingAt(SRTF_DATA, pid, tick)),
		}));
		let eventText = "t=0：P1(rem=7) 开始运行";
		if (tick >= 2 && tick < 4)
			eventText = "⚡ t=2 抢占！P2(B=4) < P1(rem=5)，P2 立即抢占 CPU，P1 退回就绪队列";
		else if (tick >= 4 && tick < 5)
			eventText = "⚡ t=4 再次抢占！P3(B=1) < P2(rem=2)，P3 抢占并立即运行";
		else if (tick >= 5 && tick < 7)
			eventText = "t=5：P3 完成(W=1.00)！P4(B=2) 到达，与 P2(rem=2) 相等 → 保持先到/当前 P2 优先";
		else if (tick >= 7 && tick < 9)
			eventText = "t=7：P2 完成(C=7)；比较 P4(rem=2) < P1(rem=5)，调度 P4";
		else if (tick >= 9 && tick < 14)
			eventText = "t=9：P4 完成(C=9)；仅剩 P1(rem=5)，连续执行至 t=14";
		else if (tick >= 14)
			eventText = "t=14：SRTF 完成！Avg T=6.00、Avg W=1.56，达所有算法理论最优值";
		return { running, queue, eventText };
	}

	// RR (q=2) exact FIFO ready queue snapshots
	const rrSnapshots: Array<{
		from: number;
		to: number;
		running: Pid | null;
		queue: QueueItem[];
		eventText: string;
	}> = [
		{
			from: 0,
			to: 2,
			running: "P1",
			queue: [],
			eventText: "t=0..2：P1 运行第 1 个时间片 (rem 7→5)；t=2 时 P2 到达先入队，P1 再入队尾",
		},
		{
			from: 2,
			to: 4,
			running: "P2",
			queue: [{ pid: "P1", rem: 5 }],
			eventText: "t=2..4：队头 P2 运行 (rem 4→2)；t=4 时 P3 到达先入队，P2 再入队尾",
		},
		{
			from: 4,
			to: 5,
			running: "P1",
			queue: [
				{ pid: "P3", rem: 1 },
				{ pid: "P2", rem: 2 },
			],
			eventText: "t=4..6：队头 P1 运行 (rem 5→3)；队列为 [P3(1), P2(2)]",
		},
		{
			from: 5,
			to: 6,
			running: "P1",
			queue: [
				{ pid: "P3", rem: 1 },
				{ pid: "P2", rem: 2 },
				{ pid: "P4", rem: 2, highlight: true },
			],
			eventText: "t=5：P4(B=2) 到达入队尾；t=6 时 P1 用完时间片排在 P4 之后",
		},
		{
			from: 6,
			to: 7,
			running: "P3",
			queue: [
				{ pid: "P2", rem: 2 },
				{ pid: "P4", rem: 2 },
				{ pid: "P1", rem: 3 },
			],
			eventText: "t=6..7：P3 仅需 1 单位即完成(C=7)，提前释放 CPU（无需占满 q=2）",
		},
		{
			from: 7,
			to: 9,
			running: "P2",
			queue: [
				{ pid: "P4", rem: 2 },
				{ pid: "P1", rem: 3 },
			],
			eventText: "t=7..9：队头 P2 运行剩余 2 单位并完成(C=9, T=7, W=1.75)",
		},
		{
			from: 9,
			to: 11,
			running: "P4",
			queue: [{ pid: "P1", rem: 3 }],
			eventText: "t=9..11：队头 P4 运行 2 单位并完成(C=11, T=6, W=3.00)",
		},
		{
			from: 11,
			to: 13,
			running: "P1",
			queue: [],
			eventText: "t=11..13：仅剩 P1 运行一个时间片 (rem 3→1)，重入队头继续",
		},
		{
			from: 13,
			to: 14,
			running: "P1",
			queue: [],
			eventText: "t=13..14：P1 运行最后 1 单位并完成(C=14)",
		},
		{
			from: 14,
			to: 99,
			running: null,
			queue: [],
			eventText: "t=14：RR (q=2) 完成！Avg T=7.50，Avg W=2.44；无饥饿且响应公平",
		},
	];
	const snap = rrSnapshots.find((s) => tick >= s.from && tick < s.to) ?? rrSnapshots[rrSnapshots.length - 1];
	return { running: snap.running, queue: snap.queue, eventText: snap.eventText };
}

// ============================================================================
// REUSABLE SUB-COMPONENTS
// ============================================================================

const GanttStrip: React.FC<{
	algo: AlgoData;
	simTime: number;
	compact?: boolean;
	showPreemptMarkers?: boolean;
	highlightPid?: Pid | null;
	titleOverride?: string;
}> = ({
	algo,
	simTime,
	compact = false,
	showPreemptMarkers = false,
	highlightPid = null,
	titleOverride,
}) => {
	const barHeight = compact ? 38 : 56;
	const clampedT = Math.max(0, Math.min(TOTAL_TIME, simTime));
	const playheadPct = (clampedT / TOTAL_TIME) * 100;

	return (
		<div style={{ width: "100%" }}>
			{/* Strip Header */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					marginBottom: compact ? 6 : 8,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span
						style={{
							fontSize: compact ? 12 : 14,
							fontWeight: 700,
							color: THEME.ink,
						}}
					>
						{titleOverride ?? algo.name}
					</span>
					{compact && (
						<span
							style={{
								fontSize: 11,
								fontWeight: 600,
								fontFamily: FONT_MONO,
								color: THEME.muted,
								background: THEME.surface,
								padding: "2px 7px",
								borderRadius: 6,
								border: `1px solid ${THEME.border}`,
							}}
						>
							Avg T={fmt2(algo.avgT)} · Avg W={fmt2(algo.avgW)}
						</span>
					)}
				</div>
				<div
					style={{
						fontSize: 12,
						fontFamily: FONT_MONO,
						fontWeight: 700,
						color: clampedT >= TOTAL_TIME ? THEME.emerald : THEME.purple,
						background: clampedT >= TOTAL_TIME ? THEME.emeraldBg : THEME.purpleBg,
						border: `1px solid ${clampedT >= TOTAL_TIME ? THEME.emeraldBorder : THEME.purpleBorder}`,
						padding: "2px 8px",
						borderRadius: 6,
					}}
				>
					t = {clampedT.toFixed(1)} / {TOTAL_TIME}
				</div>
			</div>

			{/* Gantt Track */}
			<div
				style={{
					position: "relative",
					width: "100%",
					height: barHeight,
					background: "#FFFFFF",
					borderRadius: 10,
					border: `1px solid ${THEME.borderStrong}`,
					overflow: "visible",
				}}
			>
				{/* Vertical 0..14 grid lines */}
				{Array.from({ length: TOTAL_TIME + 1 }).map((_, tick) => (
					<div
						key={tick}
						style={{
							position: "absolute",
							left: `${(tick / TOTAL_TIME) * 100}%`,
							top: 0,
							bottom: 0,
							width: 1,
							background:
								tick === 0 || tick === TOTAL_TIME
									? "transparent"
									: "rgba(148, 163, 184, 0.25)",
							pointerEvents: "none",
						}}
					/>
				))}

				{/* Animated Slices */}
				{algo.slices.map((slice, idx) => {
					const visibleEnd = Math.min(slice.end, clampedT);
					if (visibleEnd <= slice.start) return null;
					const proc = PROC_MAP[slice.pid];
					const leftPct = (slice.start / TOTAL_TIME) * 100;
					const widthPct = ((visibleEnd - slice.start) / TOTAL_TIME) * 100;
					const dur = slice.end - slice.start;
					const isHighlighted = highlightPid === slice.pid;
					const isNarrow = dur <= 1;

					return (
						<div
							key={`${slice.pid}-${slice.start}-${idx}`}
							style={{
								position: "absolute",
								left: `${leftPct}%`,
								width: `${widthPct}%`,
								top: 3,
								bottom: 3,
								background: proc.color,
								borderRadius: 6,
								boxSizing: "border-box",
								border: isHighlighted
									? `2px solid ${THEME.rose}`
									: "1px solid rgba(255,255,255,0.45)",
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								overflow: "hidden",
								boxShadow: isHighlighted
									? "0 0 0 2px rgba(225, 29, 72, 0.25)"
									: "0 1px 2px rgba(15, 23, 42, 0.08)",
							}}
						>
							<span
								style={{
									color: "#FFFFFF",
									fontSize: compact ? 11.5 : isNarrow ? 12 : 13.5,
									fontWeight: 800,
									lineHeight: 1.1,
									whiteSpace: "nowrap",
								}}
							>
								{slice.pid}
							</span>
							{!compact && widthPct > 9 && (
								<span
									style={{
										color: "rgba(255,255,255,0.88)",
										fontSize: 10.5,
										fontFamily: FONT_MONO,
										fontWeight: 600,
										lineHeight: 1.1,
										marginTop: 2,
										whiteSpace: "nowrap",
									}}
								>
									[{slice.start}..{slice.end}]
								</span>
							)}
						</div>
					);
				})}

				{/* Preemption Markers */}
				{showPreemptMarkers &&
					algo.preemptPoints.map((pt) => {
						if (clampedT < pt) return null;
						const pct = (pt / TOTAL_TIME) * 100;
						return (
							<div
								key={pt}
								style={{
									position: "absolute",
									left: `${pct}%`,
									top: -11,
									transform: "translateX(-50%)",
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									zIndex: 5,
								}}
							>
								<span
									style={{
										fontSize: 10,
										fontWeight: 800,
										color: "#FFFFFF",
										background: THEME.rose,
										padding: "1px 5px",
										borderRadius: 4,
										whiteSpace: "nowrap",
										boxShadow: "0 1px 3px rgba(225,29,72,0.3)",
									}}
								>
									⚡抢占 t={pt}
								</span>
							</div>
						);
					})}

				{/* Playhead Needle */}
				{clampedT > 0 && clampedT < TOTAL_TIME && (
					<div
						style={{
							position: "absolute",
							left: `${playheadPct}%`,
							top: -5,
							bottom: -5,
							width: 2.5,
							background: THEME.rose,
							transform: "translateX(-50%)",
							zIndex: 6,
							borderRadius: 2,
						}}
					>
						<div
							style={{
								position: "absolute",
								top: -4,
								left: "50%",
								transform: "translateX(-50%)",
								width: 8,
								height: 8,
								borderRadius: "50%",
								background: THEME.rose,
							}}
						/>
					</div>
				)}
			</div>

			{/* Tick Labels 0..14 */}
			<div
				style={{
					position: "relative",
					width: "100%",
					height: compact ? 16 : 18,
					marginTop: 3,
				}}
			>
				{Array.from({ length: TOTAL_TIME + 1 }).map((_, tick) => {
					const isArrival = tick === 0 || tick === 2 || tick === 4 || tick === 5;
					return (
						<span
							key={tick}
							style={{
								position: "absolute",
								left: `${(tick / TOTAL_TIME) * 100}%`,
								transform: "translateX(-50%)",
								fontSize: compact ? 10 : 11,
								fontFamily: FONT_MONO,
								fontWeight: isArrival ? 700 : 500,
								color: isArrival ? THEME.ink : THEME.subtle,
							}}
						>
							{tick}
						</span>
					);
				})}
			</div>
		</div>
	);
};

const MetricsTableCard: React.FC<{
	algo: AlgoData | null;
	simTime: number;
	runningPid: Pid | null;
	compareWithFcfs?: boolean;
}> = ({ algo, simTime, runningPid, compareWithFcfs = false }) => {
	const allDone = algo !== null && simTime >= TOTAL_TIME - 0.01;

	return (
		<div
			style={{
				background: THEME.card,
				border: `1px solid ${THEME.border}`,
				borderRadius: 12,
				padding: "11px 14px",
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
				<span style={{ fontSize: 13.5, fontWeight: 800, color: THEME.ink }}>
					{algo ? `${algo.shortName} 实时指标表` : "408 标准四进程数据集"}
				</span>
				<span
					style={{
						fontSize: 11,
						fontFamily: FONT_MONO,
						color: THEME.muted,
						fontWeight: 600,
					}}
				>
					ΣB = 14 · 4 Processes
				</span>
			</div>

			{/* Table Header */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1.15fr 0.75fr 0.75fr 0.8fr 0.8fr 1fr",
					background: THEME.surface,
					borderRadius: 7,
					padding: "5px 8px",
					fontSize: 11.5,
					fontWeight: 700,
					color: THEME.muted,
					textAlign: "center",
				}}
			>
				<span style={{ textAlign: "left" }}>进程</span>
				<span>到达 A</span>
				<span>服务 B</span>
				<span>完成 C</span>
				<span>周转 T</span>
				<span>带权 W</span>
			</div>

			{/* Rows */}
			{PROCESSES.map((p) => {
				const m = algo ? algo.metrics[p.id] : null;
				const finished = m !== null && simTime >= m.completion - 0.01;
				const isRunning = runningPid === p.id;
				const isConvoyVictim =
					algo?.key === "FCFS" && p.id === "P3" && finished;

				return (
					<div
						key={p.id}
						style={{
							display: "grid",
							gridTemplateColumns: "1.15fr 0.75fr 0.75fr 0.8fr 0.8fr 1fr",
							alignItems: "center",
							padding: "5px 8px",
							borderRadius: 7,
							background: isConvoyVictim
								? THEME.roseBg
								: isRunning
									? p.bg
									: "#FFFFFF",
							border: `1px solid ${
								isConvoyVictim
									? THEME.roseBorder
									: isRunning
										? p.border
										: THEME.border
							}`,
							fontSize: 12.5,
							fontFamily: FONT_MONO,
							textAlign: "center",
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 6,
								textAlign: "left",
								fontFamily: FONT_SANS,
							}}
						>
							<span
								style={{
									width: 9,
									height: 9,
									borderRadius: "50%",
									background: p.color,
									flexShrink: 0,
								}}
							/>
							<span style={{ fontWeight: 800, color: THEME.ink }}>{p.id}</span>
							{isRunning && (
								<span
									style={{
										fontSize: 9.5,
										fontWeight: 700,
										color: p.color,
										background: "#FFFFFF",
										border: `1px solid ${p.border}`,
										borderRadius: 4,
										padding: "0 4px",
									}}
								>
									RUN
								</span>
							)}
						</div>
						<span style={{ color: THEME.text, fontWeight: 600 }}>{p.arrival}</span>
						<span style={{ color: THEME.text, fontWeight: 600 }}>{p.burst}</span>
						<span
							style={{
								color: finished ? THEME.ink : THEME.subtle,
								fontWeight: finished ? 700 : 500,
							}}
						>
							{finished && m ? m.completion : "—"}
						</span>
						<span
							style={{
								color: finished ? THEME.ink : THEME.subtle,
								fontWeight: finished ? 700 : 500,
							}}
						>
							{finished && m ? m.turnaround : "—"}
						</span>
						<span
							style={{
								color: isConvoyVictim
									? THEME.rose
									: finished
										? p.color
										: THEME.subtle,
								fontWeight: finished ? 800 : 500,
							}}
						>
							{finished && m ? fmt2(m.weighted) : "—"}
						</span>
					</div>
				);
			})}

			{/* Summary Avg Row */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "2.65fr 0.8fr 0.8fr 1fr",
					alignItems: "center",
					padding: "6px 8px",
					borderRadius: 7,
					background: allDone ? THEME.purpleBg : THEME.surface,
					border: `1px solid ${allDone ? THEME.purpleBorder : THEME.border}`,
					fontSize: 12,
					fontFamily: FONT_MONO,
					textAlign: "center",
				}}
			>
				<span
					style={{
						textAlign: "left",
						fontFamily: FONT_SANS,
						fontWeight: 800,
						color: allDone ? THEME.purple : THEME.muted,
					}}
				>
					平均值 (Average)
					{compareWithFcfs && allDone && algo && (
						<span
							style={{
								marginLeft: 6,
								fontSize: 10.5,
								color: THEME.emerald,
								fontWeight: 700,
							}}
						>
							较 FCFS ↓{fmt2(FCFS_DATA.avgT - algo.avgT)}
						</span>
					)}
				</span>
				<span style={{ color: THEME.subtle }}>—</span>
				<span
					style={{
						fontWeight: 800,
						color: allDone ? THEME.purple : THEME.subtle,
					}}
				>
					{allDone && algo ? fmt2(algo.avgT) : "—"}
				</span>
				<span
					style={{
						fontWeight: 800,
						color: allDone ? THEME.purple : THEME.subtle,
					}}
				>
					{allDone && algo ? fmt2(algo.avgW) : "—"}
				</span>
			</div>
		</div>
	);
};

const COMPARE_ROWS = [
	{
		key: "FCFS",
		label: "FCFS",
		preemptive: "否",
		starvation: "否",
		avgT: "8.25",
		avgW: "3.94",
		note: "护航效应",
	},
	{
		key: "SJF",
		label: "SJF",
		preemptive: "否",
		starvation: "是",
		avgT: "7.00",
		avgW: "2.63",
		note: "长作业饥饿",
	},
	{
		key: "SRTF",
		label: "SRTF",
		preemptive: "是",
		starvation: "是",
		avgT: "6.00",
		avgW: "1.56",
		note: "平均周转最优",
	},
	{
		key: "RR",
		label: "RR (q=2)",
		preemptive: "是",
		starvation: "否",
		avgT: "7.50",
		avgW: "2.44",
		note: "分时公平响应",
	},
	{
		key: "MLFQ",
		label: "MLFQ",
		preemptive: "是",
		starvation: "是*",
		avgT: "综合优",
		avgW: "综合优",
		note: "通用 OS 首选",
	},
];

const CompactMatrixCard: React.FC<{ activeKey: string; unlockedKeys: string[] }> = ({
	activeKey,
	unlockedKeys,
}) => {
	return (
		<div
			style={{
				flex: 1,
				background: THEME.card,
				border: `1px solid ${THEME.border}`,
				borderRadius: 12,
				padding: "10px 14px",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
			}}
		>
			<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
				<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
					408 算法性能对比矩阵
				</span>
				<span style={{ fontSize: 11, color: THEME.muted }}>*MLFQ 长作业可配老化防饥饿</span>
			</div>

			<div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1.15fr 0.65fr 0.65fr 0.9fr 0.9fr",
						padding: "3px 6px",
						fontSize: 11,
						fontWeight: 700,
						color: THEME.muted,
						textAlign: "center",
					}}
				>
					<span style={{ textAlign: "left" }}>算法</span>
					<span>抢占</span>
					<span>饥饿</span>
					<span>Avg T</span>
					<span>Avg W</span>
				</div>
				{COMPARE_ROWS.map((row) => {
					const isActive = row.key === activeKey;
					const unlocked = unlockedKeys.includes(row.key);
					return (
						<div
							key={row.key}
							style={{
								display: "grid",
								gridTemplateColumns: "1.15fr 0.65fr 0.65fr 0.9fr 0.9fr",
								alignItems: "center",
								padding: "4px 6px",
								borderRadius: 6,
								background: isActive ? THEME.purpleBg : "#FFFFFF",
								border: `1px solid ${isActive ? THEME.purpleBorder : THEME.border}`,
								fontSize: 11.5,
								textAlign: "center",
								opacity: unlocked || isActive ? 1 : 0.45,
							}}
						>
							<span
								style={{
									textAlign: "left",
									fontWeight: 800,
									color: isActive ? THEME.purple : THEME.ink,
								}}
							>
								{row.label}
							</span>
							<span style={{ color: row.preemptive === "是" ? THEME.sky : THEME.muted, fontWeight: 700 }}>
								{row.preemptive}
							</span>
							<span style={{ color: row.starvation.startsWith("是") ? THEME.rose : THEME.emerald, fontWeight: 700 }}>
								{row.starvation}
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontWeight: 700,
									color: row.key === "SRTF" && unlocked ? THEME.emerald : THEME.ink,
								}}
							>
								{unlocked ? row.avgT : "···"}
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontWeight: 700,
									color: row.key === "SRTF" && unlocked ? THEME.emerald : THEME.ink,
								}}
							>
								{unlocked ? row.avgW : "···"}
							</span>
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
export const OsCpuSchedulingLesson: React.FC<OsCpuSchedulingLessonProps> = ({
	lessonTitle = "408 操作系统 · CPU 调度算法全景对比",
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

	// Chapter 2 has two sub-phases: 2A FCFS (0..165), 2B SJF (165..330)
	const isCh2Sjf = chapterIdx === 1 && localFrame >= 165;

	// Compute simulation time for Gantt chapters
	let simTime = 0;
	if (chapterIdx === 1) {
		if (!isCh2Sjf) {
			simTime = interpolate(localFrame, [15, 130], [0, TOTAL_TIME], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.inOut(Easing.quad),
			});
		} else {
			simTime = interpolate(localFrame - 165, [15, 130], [0, TOTAL_TIME], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.inOut(Easing.quad),
			});
		}
	} else if (chapterIdx === 2) {
		simTime = interpolate(localFrame, [18, 240], [0, TOTAL_TIME], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: Easing.inOut(Easing.quad),
		});
	} else if (chapterIdx === 3) {
		simTime = interpolate(localFrame, [18, 255], [0, TOTAL_TIME], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: Easing.inOut(Easing.quad),
		});
	}

	// Determine active algorithm data & unlocked matrix rows
	let activeAlgo: AlgoData | null = null;
	let activeMatrixKey = "";
	let unlockedKeys: string[] = [];

	if (chapterIdx === 1 && !isCh2Sjf) {
		activeAlgo = FCFS_DATA;
		activeMatrixKey = "FCFS";
		unlockedKeys = simTime >= TOTAL_TIME - 0.1 ? ["FCFS"] : [];
	} else if (chapterIdx === 1 && isCh2Sjf) {
		activeAlgo = SJF_DATA;
		activeMatrixKey = "SJF";
		unlockedKeys = simTime >= TOTAL_TIME - 0.1 ? ["FCFS", "SJF"] : ["FCFS"];
	} else if (chapterIdx === 2) {
		activeAlgo = SRTF_DATA;
		activeMatrixKey = "SRTF";
		unlockedKeys =
			simTime >= TOTAL_TIME - 0.1 ? ["FCFS", "SJF", "SRTF"] : ["FCFS", "SJF"];
	} else if (chapterIdx === 3) {
		activeAlgo = RR_DATA;
		activeMatrixKey = "RR";
		unlockedKeys =
			simTime >= TOTAL_TIME - 0.1
				? ["FCFS", "SJF", "SRTF", "RR"]
				: ["FCFS", "SJF", "SRTF"];
	} else if (chapterIdx === 4) {
		activeMatrixKey = "MLFQ";
		unlockedKeys = ["FCFS", "SJF", "SRTF", "RR", "MLFQ"];
	}

	const queueState = activeAlgo
		? getReadyQueueAndEvent(activeAlgo.key, simTime)
		: { running: null, queue: [], eventText: "" };

	// Dynamic Band 2 explanation & rule badge
	let bannerBadge = "核心指标";
	let bannerText =
		"同一组 4 个进程（总服务时间 ΣB = 14），不同调度策略对周转时间 T 与带权周转 W 影响巨大。";
	let rulePill = "T = C - A · W = T / B";
	let ruleColor: string = THEME.purple;
	let ruleBg: string = THEME.purpleBg;
	let ruleBorder: string = THEME.purpleBorder;

	if (chapterIdx === 1 && !isCh2Sjf) {
		bannerBadge = "FCFS 护航效应";
		bannerText =
			"先来先服务按到达顺序执行：长作业 P1(B=7) 独占 CPU，短作业 P3(B=1) 苦等 7 单位，带权周转高达 W=8.00！";
		rulePill = "护航效应 · Convoy Effect";
		ruleColor = THEME.rose;
		ruleBg = THEME.roseBg;
		ruleBorder = THEME.roseBorder;
	} else if (chapterIdx === 1 && isCh2Sjf) {
		bannerBadge = "非抢占 SJF";
		bannerText =
			"t=7 时 P1 释放 CPU，SJF 优先挑选最短的 P3(1) → P4(2) → P2(4)，平均周转从 8.25 降至 7.00。";
		rulePill = "非抢占 · 长作业可能饥饿";
		ruleColor = THEME.amber;
		ruleBg = THEME.amberBg;
		ruleBorder = THEME.amberBorder;
	} else if (chapterIdx === 2) {
		bannerBadge = "SRTF 抢占式";
		bannerText =
			"每当新进程到达立即比较剩余时间：t=2 P2(4)<P1(5) 抢占，t=4 P3(1)<P2(2) 抢占；t=5 同为 2 保持 P2。";
		rulePill = "⚡ 抢占点 t=2, 4 · 最优 T=6.00";
		ruleColor = THEME.rose;
		ruleBg = THEME.roseBg;
		ruleBorder = THEME.roseBorder;
	} else if (chapterIdx === 3) {
		bannerBadge = "RR 时间片 q=2";
		bannerText =
			"就绪队列严格 FIFO 轮转：每片最多运行 q=2，提前完工立刻让出 CPU，无饥饿且交互响应快。";
		rulePill = "规则：同刻新到达先于用完进程入队";
		ruleColor = THEME.sky;
		ruleBg = THEME.skyBg;
		ruleBorder = THEME.skyBorder;
	} else if (chapterIdx === 4) {
		bannerBadge = "多级反馈队列";
		bannerText =
			"Q1(q=1)→Q2(q=2)→Q3(q=4)：CPU 密集长进程逐级降权，I/O 交互短进程留在 Q1 享最高优先级！";
		rulePill = "高优先抢占 · 逐级降权";
		ruleColor = THEME.emerald;
		ruleBg = THEME.emeraldBg;
		ruleBorder = THEME.emeraldBorder;
	}

	// Chapter 5 MLFQ animation progress (0..1)
	const mlfqT =
		chapterIdx === 4
			? interpolate(localFrame, [15, 250], [0, 1], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: 0;

	// P_cpu moves: Q1 (0..0.28) -> arrow Q1->Q2 (0.28..0.38) -> Q2 (0.38..0.64) -> arrow Q2->Q3 (0.64..0.74) -> Q3 (0.74..1.0)
	const cpuLevel = mlfqT < 0.33 ? 1 : mlfqT < 0.69 ? 2 : 3;
	const cpuX =
		cpuLevel === 1
			? interpolate(mlfqT, [0, 0.28], [18, 72], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
			: cpuLevel === 2
				? interpolate(mlfqT, [0.38, 0.64], [18, 72], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
				: interpolate(mlfqT, [0.74, 0.96], [18, 78], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

	// P_io enters Q1 at mlfqT=0.45, runs in Q1 (preempts!), yields for I/O at 0.68, returns to Q1 at 0.78..0.96
	const ioVisible = mlfqT >= 0.42;
	const ioPhase = mlfqT < 0.68 ? 1 : mlfqT < 0.78 ? 2 : 3; // 1=run Q1, 2=I/O wait, 3=back in Q1
	const ioX =
		ioPhase === 1
			? interpolate(mlfqT, [0.42, 0.65], [16, 62], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
			: ioPhase === 2
				? 78
				: interpolate(mlfqT, [0.78, 0.96], [16, 60], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

	return (
		<AbsoluteFill
			style={{
				backgroundColor: THEME.bg,
				fontFamily: FONT_SANS,
				color: THEME.ink,
				padding: "16px 26px 14px",
				display: "flex",
				flexDirection: "column",
				gap: 11,
				boxSizing: "border-box",
				overflow: "hidden",
			}}
		>
			{/* ================================================================ */}
			{/* BAND 1: TOP BAR                                                  */}
			{/* ================================================================ */}
			<div
				style={{
					height: 54,
					flexShrink: 0,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					borderBottom: `1px solid ${THEME.border}`,
					paddingBottom: 8,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div
						style={{
							width: 5,
							height: 40,
							borderRadius: 3,
							background: THEME.purple,
							flexShrink: 0,
						}}
					/>
					<div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
						<div
							style={{
								fontSize: 20,
								fontWeight: 800,
								color: THEME.ink,
								letterSpacing: "-0.02em",
								lineHeight: 1.15,
							}}
						>
							{lessonTitle}
						</div>
						<div style={{ fontSize: 12, color: THEME.muted, fontWeight: 500 }}>
							FCFS · SJF · SRTF · RR (q=2) · 多级反馈队列 (MLFQ) · 1280×720 408 精讲
						</div>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					{/* 5-step progress dots */}
					<div style={{ display: "flex", alignItems: "center", gap: 5 }}>
						{CHAPTERS.map((c, idx) => (
							<div
								key={c.label}
								style={{
									width: idx === chapterIdx ? 20 : 7,
									height: 7,
									borderRadius: 4,
									background:
										idx === chapterIdx
											? THEME.purple
											: idx < chapterIdx
												? "#A78BFA"
												: THEME.borderStrong,
								}}
							/>
						))}
					</div>

					{/* Chapter Pill */}
					<div
						style={{
							background: THEME.purpleBg,
							border: `1px solid ${THEME.purpleBorder}`,
							color: THEME.purple,
							fontSize: 13,
							fontWeight: 800,
							padding: "5px 12px",
							borderRadius: 999,
							whiteSpace: "nowrap",
						}}
					>
						{chapter.label}
					</div>

					{/* Frame Counter */}
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 700,
							color: THEME.muted,
							background: THEME.surface,
							border: `1px solid ${THEME.border}`,
							padding: "5px 10px",
							borderRadius: 8,
							whiteSpace: "nowrap",
						}}
					>
						{String(frame).padStart(4, "0")} / {DURATION_IN_FRAMES}
					</div>
				</div>
			</div>

			{/* ================================================================ */}
			{/* BAND 2: DYNAMIC EXPLANATION & FORMULA CARD                       */}
			{/* ================================================================ */}
			<div
				style={{
					height: 60,
					flexShrink: 0,
					background: THEME.card,
					border: `1px solid ${THEME.border}`,
					borderRadius: 11,
					padding: "8px 14px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: 14,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
					<span
						style={{
							background: ruleBg,
							color: ruleColor,
							border: `1px solid ${ruleBorder}`,
							fontSize: 12,
							fontWeight: 800,
							padding: "4px 9px",
							borderRadius: 7,
							whiteSpace: "nowrap",
							flexShrink: 0,
						}}
					>
						{bannerBadge}
					</span>
					<span
						style={{
							fontSize: 13.5,
							fontWeight: 600,
							color: THEME.text,
							lineHeight: 1.35,
						}}
					>
						{bannerText}
					</span>
				</div>

				{/* Formula / Rule Pills */}
				<div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 700,
							color: THEME.ink,
							background: "#FFFFFF",
							border: `1px solid ${THEME.borderStrong}`,
							padding: "5px 10px",
							borderRadius: 7,
							whiteSpace: "nowrap",
						}}
					>
						T = C - A
					</div>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 700,
							color: THEME.ink,
							background: "#FFFFFF",
							border: `1px solid ${THEME.borderStrong}`,
							padding: "5px 10px",
							borderRadius: 7,
							whiteSpace: "nowrap",
						}}
					>
						W = T / B
					</div>
					<div
						style={{
							fontSize: 12,
							fontWeight: 700,
							color: ruleColor,
							background: ruleBg,
							border: `1px solid ${ruleBorder}`,
							padding: "5px 10px",
							borderRadius: 7,
							whiteSpace: "nowrap",
						}}
					>
						{rulePill}
					</div>
				</div>
			</div>

			{/* ================================================================ */}
			{/* BAND 3: DUAL-VIEW CORE AREA                                      */}
			{/* ================================================================ */}
			<div
				style={{
					flex: 1,
					minHeight: 0,
					display: "flex",
					gap: 14,
				}}
			>
				{/* ---------------- CHAPTER 1 VIEW ---------------- */}
				{chapterIdx === 0 && (
					<>
						{/* Left: Arrival & Burst Visual Timeline */}
						<div
							style={{
								flex: "1.15 1 0%",
								minWidth: 0,
								background: THEME.card,
								border: `1px solid ${THEME.border}`,
								borderRadius: 12,
								padding: "16px 18px",
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
							}}
						>
							<div>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										marginBottom: 12,
									}}
								>
									<span style={{ fontSize: 15, fontWeight: 800, color: THEME.ink }}>
										四进程到达时刻 (A) 与服务时间 (B) 分布
									</span>
									<span
										style={{
											fontSize: 12,
											fontFamily: FONT_MONO,
											fontWeight: 700,
											color: THEME.purple,
											background: THEME.purpleBg,
											padding: "3px 9px",
											borderRadius: 6,
										}}
									>
										总工作量 ΣB = 7 + 4 + 1 + 2 = 14
									</span>
								</div>

								{/* Process Bars */}
								<div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 8 }}>
									{PROCESSES.map((p, idx) => {
										const prog = spring({
											frame: localFrame - idx * 18 - 10,
											fps,
											config: { damping: 16, stiffness: 120 },
										});
										const leftPct = (p.arrival / TOTAL_TIME) * 100;
										const widthPct = (p.burst / TOTAL_TIME) * 100 * prog;

										return (
											<div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
												<div
													style={{
														width: 78,
														flexShrink: 0,
														display: "flex",
														flexDirection: "column",
													}}
												>
													<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
														<span
															style={{
																width: 10,
																height: 10,
																borderRadius: "50%",
																background: p.color,
															}}
														/>
														<span style={{ fontSize: 14, fontWeight: 800, color: THEME.ink }}>
															{p.id}
														</span>
													</div>
													<span style={{ fontSize: 11, color: THEME.muted }}>{p.role}</span>
												</div>

												<div
													style={{
														flex: 1,
														height: 36,
														background: "#FFFFFF",
														border: `1px solid ${THEME.border}`,
														borderRadius: 8,
														position: "relative",
													}}
												>
													{/* Arrival marker */}
													<div
														style={{
															position: "absolute",
															left: `${leftPct}%`,
															top: 0,
															bottom: 0,
															width: 2,
															background: p.color,
															opacity: 0.45,
														}}
													/>
													{/* Burst bar starting at arrival */}
													<div
														style={{
															position: "absolute",
															left: `${leftPct}%`,
															width: `${widthPct}%`,
															top: 4,
															bottom: 4,
															background: p.color,
															borderRadius: 6,
															display: "flex",
															alignItems: "center",
															justifyContent: "center",
															overflow: "hidden",
														}}
													>
														<span
															style={{
																color: "#FFFFFF",
																fontSize: 12,
																fontFamily: FONT_MONO,
																fontWeight: 700,
																whiteSpace: "nowrap",
															}}
														>
															B={p.burst}
														</span>
													</div>
												</div>

												<div
													style={{
														width: 78,
														flexShrink: 0,
														textAlign: "right",
														fontFamily: FONT_MONO,
														fontSize: 12,
														fontWeight: 700,
														color: p.color,
													}}
												>
													A={p.arrival}, B={p.burst}
												</div>
											</div>
										);
									})}
								</div>

								{/* Axis 0..14 */}
								<div
									style={{
										marginLeft: 90,
										marginRight: 90,
										position: "relative",
										height: 20,
										marginTop: 8,
									}}
								>
									{[0, 2, 4, 5, 7, 10, 12, 14].map((tick) => (
										<span
											key={tick}
											style={{
												position: "absolute",
												left: `${(tick / TOTAL_TIME) * 100}%`,
												transform: "translateX(-50%)",
												fontSize: 11,
												fontFamily: FONT_MONO,
												fontWeight: 700,
												color: THEME.muted,
											}}
										>
											t={tick}
										</span>
									))}
								</div>
							</div>

							{/* 3 Core 408 Formula Cards */}
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "1fr 1fr 1fr",
									gap: 10,
									marginTop: 12,
								}}
							>
								{[
									{
										title: "周转时间 T",
										formula: "T = C - A",
										desc: "从到达至完成的总耗时",
										color: "#4F46E5",
										bg: "#EEF2FF",
									},
									{
										title: "带权周转 W",
										formula: "W = T / B",
										desc: "衡量短作业相对等待程度",
										color: "#059669",
										bg: "#ECFDF5",
									},
									{
										title: "等待时间 Wait",
										formula: "Wait = T - B",
										desc: "在就绪队列中干等的时间",
										color: "#D97706",
										bg: "#FFFBEB",
									},
								].map((card, i) => {
									const op = interpolate(localFrame, [60 + i * 20, 85 + i * 20], [0, 1], {
										extrapolateLeft: "clamp",
										extrapolateRight: "clamp",
									});
									return (
										<div
											key={card.title}
											style={{
												opacity: op,
												background: card.bg,
												border: `1px solid ${THEME.border}`,
												borderRadius: 10,
												padding: "10px 12px",
												display: "flex",
												flexDirection: "column",
												gap: 3,
											}}
										>
											<span style={{ fontSize: 12, fontWeight: 700, color: card.color }}>
												{card.title}
											</span>
											<span
												style={{
													fontSize: 15,
													fontFamily: FONT_MONO,
													fontWeight: 800,
													color: THEME.ink,
												}}
											>
												{card.formula}
											</span>
											<span style={{ fontSize: 11, color: THEME.muted }}>{card.desc}</span>
										</div>
									);
								})}
							</div>
						</div>

						{/* Right: Process Table + Preview Matrix */}
						<div
							style={{
								flex: "0.92 1 0%",
								minWidth: 0,
								display: "flex",
								flexDirection: "column",
								gap: 10,
							}}
						>
							<MetricsTableCard algo={null} simTime={0} runningPid={null} />
							<CompactMatrixCard activeKey="" unlockedKeys={[]} />
						</div>
					</>
				)}

				{/* ---------------- CHAPTERS 2, 3, 4 VIEW ---------------- */}
				{chapterIdx >= 1 && chapterIdx <= 3 && activeAlgo && (
					<>
						{/* Left: Gantt Chart(s) + Live Ready Queue */}
						<div
							style={{
								flex: "1.18 1 0%",
								minWidth: 0,
								display: "flex",
								flexDirection: "column",
								gap: 10,
							}}
						>
							{/* Gantt Card */}
							<div
								style={{
									flex: 1,
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 12,
									padding: "14px 16px",
									display: "flex",
									flexDirection: "column",
									justifyContent: "space-between",
								}}
							>
								{/* In Chapter 2B (SJF), show completed FCFS above for direct visual comparison */}
								{isCh2Sjf && (
									<div
										style={{
											paddingBottom: 10,
											borderBottom: `1px dashed ${THEME.borderStrong}`,
											marginBottom: 8,
										}}
									>
										<GanttStrip
											algo={FCFS_DATA}
											simTime={TOTAL_TIME}
											compact
											highlightPid="P3"
											titleOverride="对比基准 · FCFS（P3 在 t=11..12 才执行，W=8.00）"
										/>
									</div>
								)}

								{/* Primary Active Gantt Strip */}
								<GanttStrip
									algo={activeAlgo}
									simTime={simTime}
									showPreemptMarkers={chapterIdx === 2}
									highlightPid={
										chapterIdx === 1 && !isCh2Sjf && simTime >= 11 ? "P3" : null
									}
								/>

								{/* Algorithm-Specific Legend / Insight Row */}
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										background: "#FFFFFF",
										border: `1px solid ${THEME.border}`,
										borderRadius: 8,
										padding: "8px 12px",
										marginTop: 6,
									}}
								>
									<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
										{PROCESSES.map((p) => {
											const rem = getRemainingAt(activeAlgo, p.id, simTime);
											const done = rem <= 0;
											return (
												<div
													key={p.id}
													style={{
														display: "flex",
														alignItems: "center",
														gap: 5,
														opacity: done ? 0.5 : 1,
													}}
												>
													<span
														style={{
															width: 9,
															height: 9,
															borderRadius: 3,
															background: p.color,
														}}
													/>
													<span
														style={{
															fontSize: 11.5,
															fontFamily: FONT_MONO,
															fontWeight: 700,
															color: THEME.ink,
														}}
													>
														{p.id}:
														<span style={{ color: done ? THEME.emerald : p.color }}>
															{done ? "✓" : `rem ${rem.toFixed(0)}`}
														</span>
													</span>
												</div>
											);
										})}
									</div>
									<span
										style={{
											fontSize: 11.5,
											fontWeight: 700,
											color: THEME.muted,
										}}
									>
										{chapterIdx === 1 && !isCh2Sjf && "顺序：P1 → P2 → P3 → P4"}
										{isCh2Sjf && "顺序：P1 → P3 → P4 → P2"}
										{chapterIdx === 2 && "t=5 同 rem=2：保持 P2"}
										{chapterIdx === 3 && "时间片 q=2 · FIFO 轮转"}
									</span>
								</div>
							</div>

							{/* Live Ready Queue & Event Trace Card */}
							<div
								style={{
									height: 122,
									flexShrink: 0,
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 12,
									padding: "11px 15px",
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
									<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
										<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
											实时就绪队列 Ready Queue
										</span>
										<span
											style={{
												fontSize: 11,
												fontWeight: 600,
												color: THEME.muted,
												background: THEME.surface,
												padding: "2px 7px",
												borderRadius: 5,
											}}
										>
											队头 Head → 队尾 Tail
										</span>
									</div>

									{/* Running CPU Pill */}
									<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
										<span style={{ fontSize: 11.5, color: THEME.muted, fontWeight: 700 }}>
											CPU 运行中:
										</span>
										{queueState.running ? (
											<span
												style={{
													fontSize: 12,
													fontFamily: FONT_MONO,
													fontWeight: 800,
													color: "#FFFFFF",
													background: PROC_MAP[queueState.running].color,
													padding: "2px 9px",
													borderRadius: 6,
												}}
											>
												{queueState.running}
											</span>
										) : (
											<span
												style={{
													fontSize: 12,
													fontWeight: 700,
													color: THEME.emerald,
													background: THEME.emeraldBg,
													padding: "2px 9px",
													borderRadius: 6,
												}}
											>
												全部完成
											</span>
										)}
									</div>
								</div>

								{/* Queue Pills */}
								<div
									style={{
										display: "flex",
										alignItems: "center",
										gap: 8,
										minHeight: 34,
									}}
								>
									{queueState.queue.length === 0 ? (
										<span
											style={{
												fontSize: 12,
												color: THEME.subtle,
												fontStyle: "italic",
												background: "#FFFFFF",
												border: `1px dashed ${THEME.borderStrong}`,
												padding: "5px 12px",
												borderRadius: 7,
											}}
										>
											就绪队列为空 (Empty)
										</span>
									) : (
										queueState.queue.map((item, idx) => {
											const proc = PROC_MAP[item.pid];
											return (
												<React.Fragment key={`${item.pid}-${idx}`}>
													<div
														style={{
															display: "flex",
															alignItems: "center",
															gap: 6,
															background: proc.bg,
															border: `1.5px solid ${item.highlight ? THEME.rose : proc.color}`,
															borderRadius: 8,
															padding: "4px 10px",
														}}
													>
														<span
															style={{
																fontSize: 12.5,
																fontWeight: 800,
																color: proc.color,
															}}
														>
															{item.pid}
														</span>
														<span
															style={{
																fontSize: 11,
																fontFamily: FONT_MONO,
																fontWeight: 700,
																color: THEME.text,
															}}
														>
															rem={item.rem}
														</span>
													</div>
													{idx < queueState.queue.length - 1 && (
														<span style={{ color: THEME.subtle, fontWeight: 800 }}>→</span>
													)}
												</React.Fragment>
											);
										})
									)}
								</div>

								{/* Live Event Trace Line */}
								<div
									style={{
										fontSize: 12,
										fontWeight: 600,
										color: THEME.text,
										background: "#FFFFFF",
										border: `1px solid ${THEME.border}`,
										borderRadius: 6,
										padding: "4px 10px",
										whiteSpace: "nowrap",
										overflow: "hidden",
										textOverflow: "ellipsis",
									}}
								>
									{queueState.eventText}
								</div>
							</div>
						</div>

						{/* Right: Live Process Metrics Table + Compact Matrix */}
						<div
							style={{
								flex: "0.92 1 0%",
								minWidth: 0,
								display: "flex",
								flexDirection: "column",
								gap: 10,
							}}
						>
							<MetricsTableCard
								algo={activeAlgo}
								simTime={simTime}
								runningPid={queueState.running}
								compareWithFcfs={isCh2Sjf || chapterIdx === 2 || chapterIdx === 3}
							/>
							<CompactMatrixCard activeKey={activeMatrixKey} unlockedKeys={unlockedKeys} />
						</div>
					</>
				)}

				{/* ---------------- CHAPTER 5 VIEW: MLFQ + FULL 408 MATRIX ---------------- */}
				{chapterIdx === 4 && (
					<>
						{/* Left: 3-Level Multilevel Feedback Queue Visual */}
						<div
							style={{
								flex: "1.12 1 0%",
								minWidth: 0,
								background: THEME.card,
								border: `1px solid ${THEME.border}`,
								borderRadius: 12,
								padding: "14px 16px",
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
							}}
						>
							<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
								<span style={{ fontSize: 14.5, fontWeight: 800, color: THEME.ink }}>
									多级反馈队列 (MLFQ) 三级动态调度示意
								</span>
								<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
									<span
										style={{
											fontSize: 11,
											fontWeight: 700,
											color: "#4F46E5",
											background: "#EEF2FF",
											border: "1px solid #C7D2FE",
											padding: "2px 7px",
											borderRadius: 5,
										}}
									>
										● P_cpu (长作业降级)
									</span>
									<span
										style={{
											fontSize: 11,
											fontWeight: 700,
											color: "#059669",
											background: "#ECFDF5",
											border: "1px solid #A7F3D0",
											padding: "2px 7px",
											borderRadius: 5,
										}}
									>
										● P_io (短交互保级)
									</span>
								</div>
							</div>

							{/* 3 Queue Lanes */}
							<div style={{ display: "flex", flexDirection: "column", gap: 10, position: "relative" }}>
								{[
									{
										level: 1,
										name: "Q1 最高优先级",
										q: "q = 1",
										desc: "新进程必入 Q1 · 极速响应",
										accent: "#059669",
										bg: "#ECFDF5",
										border: "#A7F3D0",
									},
									{
										level: 2,
										name: "Q2 中等优先级",
										q: "q = 2",
										desc: "Q1 用完时间片降级至此",
										accent: "#0284C7",
										bg: "#E0F2FE",
										border: "#BAE6FD",
									},
									{
										level: 3,
										name: "Q3 最低优先级",
										q: "q = 4",
										desc: "Q2 用完降级 · 长作业吞吐",
										accent: "#4F46E5",
										bg: "#EEF2FF",
										border: "#C7D2FE",
									},
								].map((lane) => {
									const hasCpu = cpuLevel === lane.level;
									const hasIo = ioVisible && lane.level === 1;
									return (
										<div key={lane.level} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
											<div
												style={{
													display: "flex",
													alignItems: "center",
													gap: 10,
													background: "#FFFFFF",
													border: `1.5px solid ${hasCpu || hasIo ? lane.accent : THEME.border}`,
													borderRadius: 10,
													padding: "10px 12px",
													position: "relative",
													height: 76,
													boxSizing: "border-box",
												}}
											>
												{/* Lane Label */}
												<div
													style={{
														width: 122,
														flexShrink: 0,
														display: "flex",
														flexDirection: "column",
														gap: 3,
													}}
												>
													<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
														<span
															style={{
																fontSize: 13,
																fontWeight: 800,
																color: lane.accent,
															}}
														>
															{lane.name.split(" ")[0]}
														</span>
														<span
															style={{
																fontSize: 11.5,
																fontFamily: FONT_MONO,
																fontWeight: 800,
																color: lane.accent,
																background: lane.bg,
																border: `1px solid ${lane.border}`,
																padding: "1px 6px",
																borderRadius: 5,
															}}
														>
															{lane.q}
														</span>
													</div>
													<span style={{ fontSize: 10.5, color: THEME.muted }}>{lane.desc}</span>
												</div>

												{/* Track Area */}
												<div
													style={{
														flex: 1,
														height: 46,
														background: THEME.surface,
														borderRadius: 8,
														border: `1px dashed ${THEME.borderStrong}`,
														position: "relative",
														overflow: "hidden",
													}}
												>
													{/* CPU-bound token */}
													{hasCpu && (
														<div
															style={{
																position: "absolute",
																left: `${cpuX}%`,
																top: "50%",
																transform: "translate(-50%, -50%)",
																background: "#4F46E5",
																color: "#FFFFFF",
																padding: "5px 11px",
																borderRadius: 7,
																fontSize: 12,
																fontWeight: 800,
																whiteSpace: "nowrap",
																boxShadow: "0 2px 6px rgba(79,70,229,0.28)",
															}}
														>
															P_cpu {lane.level === 1 ? "(用满 q=1 ↓)" : lane.level === 2 ? "(用满 q=2 ↓)" : "(大时间片运行)"}
														</div>
													)}

													{/* I/O-bound token stays in Q1 */}
													{hasIo && (
														<div
															style={{
																position: "absolute",
																left: `${ioX}%`,
																top: "50%",
																transform: "translate(-50%, -50%)",
																background: ioPhase === 2 ? THEME.amber : "#059669",
																color: "#FFFFFF",
																padding: "5px 11px",
																borderRadius: 7,
																fontSize: 12,
																fontWeight: 800,
																whiteSpace: "nowrap",
																boxShadow: "0 2px 6px rgba(5,150,105,0.28)",
															}}
														>
															{ioPhase === 1
																? "⚡ P_io 抢占 Q1 (<q=1)"
																: ioPhase === 2
																	? "P_io 阻塞 I/O"
																	: "P_io 回归 Q1 保级!"}
														</div>
													)}
												</div>
											</div>

											{/* Demotion Arrow between lanes */}
											{lane.level < 3 && (
												<div
													style={{
														display: "flex",
														alignItems: "center",
														justifyContent: "center",
														gap: 6,
														height: 16,
														fontSize: 11,
														fontWeight: 700,
														color:
															(lane.level === 1 && mlfqT >= 0.28) ||
															(lane.level === 2 && mlfqT >= 0.64)
																? THEME.rose
																: THEME.subtle,
													}}
												>
													<span>↓</span>
													<span>
														{lane.level === 1
															? "用完 q=1 未结束 → 降级进入 Q2 队尾"
															: "用完 q=2 未结束 → 降级进入 Q3 队尾"}
													</span>
												</div>
											)}
										</div>
									);
								})}
							</div>

							{/* 3 MLFQ Core Rules Footer */}
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "1fr 1fr 1fr",
									gap: 8,
									marginTop: 4,
								}}
							>
								{[
									{ k: "规则 1", v: "新进程一律进 Q1，逐级加倍 q" },
									{ k: "规则 2", v: "高队列非空时，绝不调度低队列" },
									{ k: "规则 3", v: "低队列运行时被 Q1 抢占，回原队列尾" },
								].map((r) => (
									<div
										key={r.k}
										style={{
											background: "#FFFFFF",
											border: `1px solid ${THEME.border}`,
											borderRadius: 7,
											padding: "6px 9px",
											fontSize: 11,
											color: THEME.text,
											lineHeight: 1.35,
										}}
									>
										<span style={{ fontWeight: 800, color: THEME.purple }}>{r.k}：</span>
										{r.v}
									</div>
								))}
							</div>
						</div>

						{/* Right: Full 408 Algorithm Comparison Matrix & Exam Takeaways */}
						<div
							style={{
								flex: "1.02 1 0%",
								minWidth: 0,
								background: THEME.card,
								border: `1px solid ${THEME.border}`,
								borderRadius: 12,
								padding: "14px 16px",
								display: "flex",
								flexDirection: "column",
								justifyContent: "space-between",
							}}
						>
							<div>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										marginBottom: 10,
									}}
								>
									<span style={{ fontSize: 14.5, fontWeight: 800, color: THEME.ink }}>
										408 五大调度算法全景对比矩阵
									</span>
									<span
										style={{
											fontSize: 11,
											fontWeight: 700,
											color: THEME.purple,
											background: THEME.purpleBg,
											padding: "2px 8px",
											borderRadius: 5,
										}}
									>
										本例四进程实测
									</span>
								</div>

								{/* Expanded Table Header */}
								<div
									style={{
										display: "grid",
										gridTemplateColumns: "1.05fr 0.6fr 0.6fr 0.8fr 0.8fr 1.25fr",
										background: THEME.surface,
										borderRadius: 7,
										padding: "6px 8px",
										fontSize: 11.5,
										fontWeight: 700,
										color: THEME.muted,
										textAlign: "center",
										marginBottom: 6,
									}}
								>
									<span style={{ textAlign: "left" }}>算法</span>
									<span>抢占</span>
									<span>饥饿</span>
									<span>Avg T</span>
									<span>Avg W</span>
									<span style={{ textAlign: "right" }}>408 考点</span>
								</div>

								{/* Expanded Rows */}
								<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
									{COMPARE_ROWS.map((row, idx) => {
										const op = interpolate(localFrame, [idx * 14, idx * 14 + 24], [0, 1], {
											extrapolateLeft: "clamp",
											extrapolateRight: "clamp",
										});
										const isBest = row.key === "SRTF";
										const isMlfq = row.key === "MLFQ";
										return (
											<div
												key={row.key}
												style={{
													opacity: op,
													display: "grid",
													gridTemplateColumns: "1.05fr 0.6fr 0.6fr 0.8fr 0.8fr 1.25fr",
													alignItems: "center",
													padding: "8px 8px",
													borderRadius: 8,
													background: isBest
														? THEME.emeraldBg
														: isMlfq
															? THEME.purpleBg
															: "#FFFFFF",
													border: `1px solid ${
														isBest
															? THEME.emeraldBorder
															: isMlfq
																? THEME.purpleBorder
																: THEME.border
													}`,
													fontSize: 12,
													textAlign: "center",
												}}
											>
												<span style={{ textAlign: "left", fontWeight: 800, color: THEME.ink }}>
													{row.label}
												</span>
												<span
													style={{
														fontWeight: 700,
														color: row.preemptive === "是" ? THEME.sky : THEME.muted,
													}}
												>
													{row.preemptive}
												</span>
												<span
													style={{
														fontWeight: 700,
														color: row.starvation.startsWith("是")
															? THEME.rose
															: THEME.emerald,
													}}
												>
													{row.starvation}
												</span>
												<span
													style={{
														fontFamily: FONT_MONO,
														fontWeight: 800,
														color: isBest ? THEME.emerald : THEME.ink,
													}}
												>
													{row.avgT}
												</span>
												<span
													style={{
														fontFamily: FONT_MONO,
														fontWeight: 800,
														color: isBest ? THEME.emerald : THEME.ink,
													}}
												>
													{row.avgW}
												</span>
												<span
													style={{
														textAlign: "right",
														fontSize: 11.5,
														fontWeight: 700,
														color: isBest
															? THEME.emerald
															: isMlfq
																? THEME.purple
																: THEME.text,
													}}
												>
													{row.note}
												</span>
											</div>
										);
									})}
								</div>
							</div>

							{/* 408 Exam Decision Callout */}
							<div
								style={{
									background: "#FFFFFF",
									border: `1px solid ${THEME.borderStrong}`,
									borderRadius: 9,
									padding: "10px 12px",
									display: "flex",
									flexDirection: "column",
									gap: 5,
								}}
							>
								<div style={{ fontSize: 12.5, fontWeight: 800, color: THEME.ink }}>
									408 真题秒选口诀
								</div>
								<div style={{ fontSize: 11.5, color: THEME.text, lineHeight: 1.45 }}>
									• 问「平均周转/等待时间最短」→ 选 <strong style={{ color: THEME.emerald }}>SRTF / SJF</strong>（注意是否允许抢占）
									<br />• 问「绝不会发生饥饿」→ 选 <strong style={{ color: THEME.sky }}>FCFS、RR、HRRN（高响应比优先）</strong>
									<br />• 问「无需预知服务时间且兼顾短/长/交互」→ 选 <strong style={{ color: THEME.purple }}>MLFQ 多级反馈队列</strong>
								</div>
							</div>
						</div>
					</>
				)}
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
						fontSize: 12.5,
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
					Aqua Blog · 408 CPU Scheduling
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default OsCpuSchedulingLesson;
