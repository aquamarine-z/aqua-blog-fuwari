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
export const DURATION_IN_FRAMES = 1440;

export interface OsPvSyncLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

export interface ChapterMeta {
	label: string;
	frame: number;
	description: string;
}

export const CHAPTERS: ChapterMeta[] = [
	{
		label: "01 信号量与 P/V 本质",
		frame: 0,
		description: "记录型信号量结构、P(wait)/V(signal) 原子操作与 S<0 阻塞队列机制",
	},
	{
		label: "02 生产者-消费者同步演示",
		frame: 300,
		description: "有界缓冲区 n=3 下 empty/full/mutex 协同、数据块飞入飞出与阻塞唤醒全流程",
	},
	{
		label: "03 死锁陷阱：P 顺序颠倒",
		frame: 780,
		description: "满缓冲时 P(mutex) 置于 P(empty) 之前，导致生产者与消费者相互阻塞陷入死锁",
	},
	{
		label: "04 读者-写者与 408 考点",
		frame: 1080,
		description: "count/rw/mutex/w 读写公平法：多读者并发读、写者排队防饥饿及 408 设计铁律",
	},
];

// ============================================================================
// AQUA BLOG 408 LIGHT ACADEMIC THEME
// ============================================================================
const THEME = {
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

const easeOutCubic = Easing.out(Easing.cubic);
const easeInOutCubic = Easing.inOut(Easing.cubic);

type AccentTone = "indigo" | "amber" | "sky" | "emerald" | "rose";

const TONE_MAP: Record<AccentTone, { fg: string; bg: string; border: string }> = {
	indigo: { fg: THEME.indigoDark, bg: THEME.indigoBg, border: "#C7D2FE" },
	amber: { fg: THEME.amber, bg: THEME.amberBg, border: "#FDE68A" },
	sky: { fg: THEME.sky, bg: THEME.skyBg, border: "#BAE6FD" },
	emerald: { fg: THEME.emerald, bg: THEME.emeraldBg, border: "#A7F3D0" },
	rose: { fg: THEME.rose, bg: THEME.roseBg, border: "#FECDD3" },
};

// ============================================================================
// PSEUDOCODE DEFINITIONS (FIT <= 16 LINES, ZERO CLIPPING)
// ============================================================================
const CODE_CH1: string[] = [
	"typedef struct {",
	"    int value;       // 剩余资源数 / 负数绝对值为阻塞数",
	"    PCB *L;          // 阻塞队列指针",
	"} semaphore;",
	"",
	"void wait(semaphore S) {    // P(S) 申请资源",
	"    S.value--;",
	"    if (S.value < 0) {",
	"        block(S.L);         // 自我阻塞，挂入队列 L",
	"    }",
	"}",
	"void signal(semaphore S) {  // V(S) 释放资源",
	"    S.value++;",
	"    if (S.value <= 0) {",
	"        wakeup(S.L);        // 从队列 L 唤醒一个进程",
	"    }",
	"}",
];

const CODE_CH2: string[] = [
	"semaphore empty = 3, full = 0, mutex = 1;",
	"",
	"Producer() {                  Consumer() {",
	"  while (1) {                   while (1) {",
	"    produce(item);                P(full);     // 同步P在前",
	"    P(empty);   // 同步P在前      P(mutex);    // 互斥P在后",
	"    P(mutex);   // 互斥P在后      take(item);",
	"    put(item);                    V(mutex);    // 释放互斥锁",
	"    V(mutex);   // 释放互斥锁     V(empty);    // 唤醒生产者",
	"    V(full);    // 唤醒消费者     consume(item);",
	"  }                             }",
	"}                             }",
];

const CODE_CH3: string[] = [
	"// 错误示范：生产者把 P(mutex) 放在 P(empty) 之前！",
	"semaphore empty = 0, full = 3, mutex = 1; // 缓冲区已满",
	"",
	"Producer() {  // ❌ 危险顺序",
	"    produce(D4);",
	"    P(mutex);   // ① 先拿到互斥锁 (mutex: 1 -> 0)",
	"    P(empty);   // ② 满缓冲阻塞! (empty: 0 -> -1)",
	"    put(D4);    // 永远无法执行",
	"    V(mutex);   // 锁永远无法释放！",
	"    V(full);",
	"}",
	"Consumer() {",
	"    P(full);    // ③ full: 3 -> 2，准备取走数据",
	"    P(mutex);   // ④ 申请锁失败阻塞! (mutex: 0 -> -1)",
	"    take(item); // 无法释放空位 -> 双方循环等待死锁！",
	"}",
];

const CODE_CH4: string[] = [
	"int count = 0;  semaphore rw = 1, mutex = 1, w = 1;",
	"",
	"Reader() {                       Writer() {",
	"  P(w);      // 公平排队           P(w);      // 阻塞后续读者",
	"  P(mutex);                        P(rw);     // 等待读者全退",
	"  if (count == 0) P(rw);           // 独占写共享文件",
	"  count++;                         write_file();",
	"  V(mutex);                        V(rw);     // 释放文件锁",
	"  V(w);                            V(w);      // 放行排队者",
	"  read_file(); // 多读者并发     }",
	"  P(mutex);",
	"  count--;",
	"  if (count == 0) V(rw);",
	"  V(mutex);",
	"}",
];

const DESIGN_RULES = [
	{
		id: 0,
		tag: "互斥",
		text: "互斥信号量初值=1，P/V 在同一进程内成对出现，保护临界区。",
	},
	{
		id: 1,
		tag: "同步",
		text: "同步信号量初值=初始资源数，前驱执行 V，后继执行 P（跨进程）。",
	},
	{
		id: 2,
		tag: "防死锁",
		text: "同步 P 必须在互斥 P 之前；连续 V 操作顺序可互换，不影响安全。",
	},
	{
		id: 3,
		tag: "公平法",
		text: "读写公平法加 w=1 排队锁：允许并发读，且写者到达后阻断新读者防饥饿。",
	},
];

// ============================================================================
// HELPER COMPONENTS
// ============================================================================
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

interface SemaphoreGaugeProps {
	name: string;
	subtitle: string;
	value: number;
	maxValue: number;
	tone: AccentTone;
	blockedQueue: string[];
	highlight?: boolean;
	compact?: boolean;
}

const SemaphoreGauge: React.FC<SemaphoreGaugeProps> = ({
	name,
	subtitle,
	value,
	maxValue,
	tone,
	blockedQueue,
	highlight = false,
	compact = false,
}) => {
	const isBlocked = value < 0;
	const activeTone = isBlocked ? TONE_MAP.rose : TONE_MAP[tone];
	const fillRatio = clamp01(Math.max(0, value) / Math.max(1, maxValue));

	return (
		<div
			style={{
				flex: 1,
				background: isBlocked ? THEME.roseBg : highlight ? activeTone.bg : THEME.card,
				border: `1.5px solid ${isBlocked ? THEME.rose : highlight ? activeTone.fg : THEME.border}`,
				borderRadius: 10,
				padding: compact ? "8px 10px" : "9px 12px",
				display: "flex",
				flexDirection: "column",
				gap: 5,
				boxShadow: highlight || isBlocked ? `0 2px 8px ${isBlocked ? "rgba(225,29,72,0.14)" : "rgba(99,102,241,0.12)"}` : "none",
			}}
		>
			<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
				<div style={{ display: "flex", flexDirection: "column" }}>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: compact ? 13 : 14,
							fontWeight: 700,
							color: isBlocked ? THEME.rose : THEME.textPrimary,
							lineHeight: 1.15,
						}}
					>
						{name}
					</span>
					<span
						style={{
							fontSize: 10.5,
							color: THEME.textSecondary,
							lineHeight: 1.2,
						}}
					>
						{subtitle}
					</span>
				</div>
				<div
					style={{
						minWidth: 36,
						height: 28,
						borderRadius: 7,
						background: THEME.bg,
						border: `1.5px solid ${activeTone.fg}`,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						fontFamily: FONT_MONO,
						fontSize: 16,
						fontWeight: 800,
						color: activeTone.fg,
					}}
				>
					{value}
				</div>
			</div>

			{/* Progress bar */}
			<div
				style={{
					height: 6,
					borderRadius: 4,
					background: "#E2E8F0",
					overflow: "hidden",
				}}
			>
				<div
					style={{
						width: `${isBlocked ? 100 : fillRatio * 100}%`,
						height: "100%",
						background: isBlocked ? THEME.rose : activeTone.fg,
						borderRadius: 4,
					}}
				/>
			</div>

			{/* Blocked queue chips */}
			<div
				style={{
					minHeight: 20,
					display: "flex",
					alignItems: "center",
					gap: 4,
					flexWrap: "wrap",
				}}
			>
				{blockedQueue.length > 0 ? (
					<>
						<span
							style={{
								fontSize: 10,
								fontWeight: 700,
								color: THEME.rose,
								fontFamily: FONT_MONO,
							}}
						>
							阻塞队列:
						</span>
						{blockedQueue.map((proc) => (
							<span
								key={proc}
								style={{
									fontSize: 10,
									fontWeight: 700,
									fontFamily: FONT_MONO,
									color: "#FFFFFF",
									background: THEME.rose,
									padding: "1px 6px",
									borderRadius: 999,
								}}
							>
								{proc}
							</span>
						))}
					</>
				) : (
					<span
						style={{
							fontSize: 10,
							color: THEME.textMuted,
							fontFamily: FONT_MONO,
						}}
					>
						L: [空] · {value > 0 ? `可用 ${value}` : "无余量"}
					</span>
				)}
			</div>
		</div>
	);
};

interface CodePanelProps {
	title: string;
	actorBadge: string;
	actorTone: AccentTone;
	lines: string[];
	activeLines: number[]; // 1-indexed
	highlightTone: AccentTone;
}

const CodePanel: React.FC<CodePanelProps> = ({
	title,
	actorBadge,
	actorTone,
	lines,
	activeLines,
	highlightTone,
}) => {
	const badgeStyle = TONE_MAP[actorTone];
	const hlStyle = TONE_MAP[highlightTone];

	return (
		<div
			style={{
				flex: 1,
				minHeight: 0,
				background: THEME.card,
				border: `1px solid ${THEME.border}`,
				borderRadius: 12,
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
			}}
		>
			<div
				style={{
					padding: "8px 12px",
					background: THEME.cardAlt,
					borderBottom: `1px solid ${THEME.border}`,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: 8,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					<span
						style={{
							width: 8,
							height: 8,
							borderRadius: "50%",
							background: THEME.indigo,
						}}
					/>
					<span
						style={{
							fontSize: 12.5,
							fontWeight: 700,
							color: THEME.textPrimary,
						}}
					>
						{title}
					</span>
				</div>
				<span
					style={{
						fontSize: 11,
						fontWeight: 700,
						color: badgeStyle.fg,
						background: badgeStyle.bg,
						border: `1px solid ${badgeStyle.border}`,
						padding: "2px 8px",
						borderRadius: 999,
						fontFamily: FONT_MONO,
					}}
				>
					{actorBadge}
				</span>
			</div>

			<div
				style={{
					flex: 1,
					padding: "8px 6px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "center",
					gap: 1,
				}}
			>
				{lines.map((line, idx) => {
					const lineNo = idx + 1;
					const isActive = activeLines.includes(lineNo);
					const isComment = line.trim().startsWith("//");
					return (
						<div
							key={lineNo}
							style={{
								display: "flex",
								alignItems: "center",
								height: 19,
								padding: "0 6px",
								borderRadius: 5,
								background: isActive ? hlStyle.bg : "transparent",
								borderLeft: isActive ? `3px solid ${hlStyle.fg}` : "3px solid transparent",
							}}
						>
							<span
								style={{
									width: 14,
									fontSize: 10,
									fontWeight: 800,
									color: isActive ? hlStyle.fg : "transparent",
									fontFamily: FONT_MONO,
									flexShrink: 0,
								}}
							>
								▶
							</span>
							<span
								style={{
									width: 20,
									fontSize: 10.5,
									color: isActive ? hlStyle.fg : THEME.textMuted,
									fontFamily: FONT_MONO,
									flexShrink: 0,
									userSelect: "none",
								}}
							>
								{String(lineNo).padStart(2, "0")}
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 11.5,
									fontWeight: isActive ? 700 : 500,
									color: isActive
										? THEME.textPrimary
										: isComment
											? THEME.textMuted
											: THEME.textSecondary,
									whiteSpace: "pre",
									overflow: "hidden",
									textOverflow: "ellipsis",
								}}
							>
								{line || " "}
							</span>
						</div>
					);
				})}
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 1 VISUAL: SEMAPHORE & P/V ATOMIC MECHANISM (frames 0 - 299)
// ============================================================================
interface Ch1State {
	stepBadge: string;
	title: string;
	desc: string;
	formula: string;
	tone: AccentTone;
	sValue: number;
	queue: string[];
	p1Status: "READY" | "RUNNING" | "DONE";
	p2Status: "READY" | "BLOCKED" | "RUNNING";
	p3Status: "READY" | "BLOCKED";
	activeLines: number[];
	actorBadge: string;
	activeRule: number;
	highlightOp: "NONE" | "P" | "V";
}

function getCh1State(f: number): Ch1State {
	if (f < 70) {
		return {
			stepBadge: "STEP 1.1",
			title: "记录型信号量初始化：S.value = 1，阻塞队列 L 为空",
			desc: "S.value > 0 表示可用资源数；S.value < 0 时，|S.value| 等于阻塞队列 L 中等待的进程数。",
			formula: "S.value = 1 ⇒ 临界区空闲",
			tone: "indigo",
			sValue: 1,
			queue: [],
			p1Status: "READY",
			p2Status: "READY",
			p3Status: "READY",
			activeLines: [1, 2, 3, 4],
			actorBadge: "初始化 S = 1",
			activeRule: 0,
			highlightOp: "NONE",
		};
	}
	if (f < 130) {
		return {
			stepBadge: "STEP 1.2",
			title: "P1 执行 P(S)：S.value 减 1 变为 0，顺利进入临界区",
			desc: "S.value-- 后为 0（不小于 0），无需阻塞，P1 获得唯一互斥资源进入临界区执行。",
			formula: "P(S): 1 → 0 (≥ 0 不阻塞)",
			tone: "emerald",
			sValue: 0,
			queue: [],
			p1Status: "RUNNING",
			p2Status: "READY",
			p3Status: "READY",
			activeLines: [6, 7],
			actorBadge: "执行中: P1 · P(S)",
			activeRule: 0,
			highlightOp: "P",
		};
	}
	if (f < 190) {
		return {
			stepBadge: "STEP 1.3",
			title: "P2 执行 P(S)：S.value 变为 -1 < 0，调用 block(S.L) 阻塞",
			desc: "资源已耗尽，P2 自我阻塞并挂入信号量阻塞队列 L，主动让出 CPU（遵循让权等待原则）。",
			formula: "S = -1 < 0 ⇒ |S| = 1 个进程阻塞",
			tone: "rose",
			sValue: -1,
			queue: ["P2"],
			p1Status: "RUNNING",
			p2Status: "BLOCKED",
			p3Status: "READY",
			activeLines: [7, 8, 9],
			actorBadge: "阻塞: P2 → S.L",
			activeRule: 0,
			highlightOp: "P",
		};
	}
	if (f < 240) {
		return {
			stepBadge: "STEP 1.4",
			title: "P3 执行 P(S)：S.value 变为 -2 < 0，继续排入阻塞队列 L",
			desc: "队列 L 现为 [P2, P3]，|S.value| = 2 精确对应队列中 2 个阻塞进程。",
			formula: "S = -2 < 0 ⇒ L = [P2, P3]",
			tone: "rose",
			sValue: -2,
			queue: ["P2", "P3"],
			p1Status: "RUNNING",
			p2Status: "BLOCKED",
			p3Status: "BLOCKED",
			activeLines: [7, 8, 9],
			actorBadge: "阻塞: P3 → S.L",
			activeRule: 0,
			highlightOp: "P",
		};
	}
	return {
		stepBadge: "STEP 1.5",
		title: "P1 离开临界区执行 V(S)：S.value 变为 -1 ≤ 0，唤醒队首 P2",
		desc: "S.value++ 后仍 ≤ 0，说明队列 L 中还有等待者，调用 wakeup(S.L) 唤醒 P2 接管临界区。",
		formula: "V(S): -2 → -1 (≤ 0) ⇒ wakeup(P2)",
		tone: "amber",
		sValue: -1,
		queue: ["P3"],
		p1Status: "DONE",
		p2Status: "RUNNING",
		p3Status: "BLOCKED",
		activeLines: [12, 13, 14, 15],
		actorBadge: "唤醒: P1 V(S) → P2",
		activeRule: 0,
		highlightOp: "V",
	};
}

const Chapter1Diagram: React.FC<{ state: Ch1State; frame: number }> = ({ state, frame }) => {
	const { fps } = useVideoConfig();
	const popScale = spring({
		frame: frame % 60,
		fps,
		config: { damping: 16, stiffness: 160 },
	});

	const procs: { name: string; status: string; tone: AccentTone }[] = [
		{
			name: "P1",
			status: state.p1Status === "RUNNING" ? "临界区运行" : state.p1Status === "DONE" ? "已退出 V(S)" : "就绪 READY",
			tone: state.p1Status === "RUNNING" ? "emerald" : state.p1Status === "DONE" ? "sky" : "indigo",
		},
		{
			name: "P2",
			status: state.p2Status === "RUNNING" ? "被唤醒运行" : state.p2Status === "BLOCKED" ? "BLOCKED 阻塞" : "就绪 READY",
			tone: state.p2Status === "RUNNING" ? "emerald" : state.p2Status === "BLOCKED" ? "rose" : "indigo",
		},
		{
			name: "P3",
			status: state.p3Status === "BLOCKED" ? "BLOCKED 阻塞" : "就绪 READY",
			tone: state.p3Status === "BLOCKED" ? "rose" : "indigo",
		},
	];

	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
			{/* Top: Semaphore Gauge & Meaning */}
			<div style={{ display: "flex", gap: 10 }}>
				<SemaphoreGauge
					name="semaphore S"
					subtitle="互斥信号量 (初值 1)"
					value={state.sValue}
					maxValue={1}
					tone="indigo"
					blockedQueue={state.queue}
					highlight={state.highlightOp !== "NONE"}
				/>
				<div
					style={{
						flex: 1.15,
						background: THEME.card,
						border: `1px solid ${THEME.border}`,
						borderRadius: 10,
						padding: "9px 12px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div style={{ fontSize: 12, fontWeight: 700, color: THEME.textPrimary }}>
						信号量数值的 408 物理含义
					</div>
					<div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
						{[
							{ cond: "S > 0", desc: "当前还有 S 个可用资源", active: state.sValue > 0, tone: "emerald" as AccentTone },
							{ cond: "S = 0", desc: "资源刚好用完，无进程阻塞", active: state.sValue === 0, tone: "sky" as AccentTone },
							{ cond: "S < 0", desc: "无可用资源，有 |S| 个进程阻塞在 L", active: state.sValue < 0, tone: "rose" as AccentTone },
						].map((row) => (
							<div
								key={row.cond}
								style={{
									display: "flex",
									alignItems: "center",
									gap: 8,
									padding: "3px 7px",
									borderRadius: 6,
									background: row.active ? TONE_MAP[row.tone].bg : "transparent",
									border: `1px solid ${row.active ? TONE_MAP[row.tone].border : "transparent"}`,
								}}
							>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 11.5,
										fontWeight: 700,
										color: TONE_MAP[row.tone].fg,
										width: 44,
									}}
								>
									{row.cond}
								</span>
								<span style={{ fontSize: 11.5, color: row.active ? THEME.textPrimary : THEME.textSecondary, fontWeight: row.active ? 600 : 400 }}>
									{row.desc}
								</span>
							</div>
						))}
					</div>
				</div>
			</div>

			{/* Middle: Process Contention & Critical Section Arena */}
			<div
				style={{
					flex: 1,
					background: THEME.card,
					border: `1px solid ${THEME.border}`,
					borderRadius: 12,
					padding: "12px 14px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					gap: 10,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
					<span style={{ fontSize: 12.5, fontWeight: 700, color: THEME.textPrimary }}>
						临界区互斥访问与阻塞队列动态演示
					</span>
					<span
						style={{
							fontSize: 11,
							fontWeight: 700,
							fontFamily: FONT_MONO,
							color: state.highlightOp === "P" ? THEME.indigoDark : state.highlightOp === "V" ? THEME.amber : THEME.textMuted,
							background: state.highlightOp === "P" ? THEME.indigoBg : state.highlightOp === "V" ? THEME.amberBg : THEME.cardAlt,
							padding: "2px 8px",
							borderRadius: 999,
						}}
					>
						{state.highlightOp === "P" ? "原子执行 P(S) = wait(S)" : state.highlightOp === "V" ? "原子执行 V(S) = signal(S)" : "等待进程申请资源"}
					</span>
				</div>

				{/* 3-column flow: Processes -> Critical Section -> Blocked Queue */}
				<div style={{ display: "flex", alignItems: "stretch", gap: 12, flex: 1 }}>
					{/* Left: Processes */}
					<div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 8 }}>
						<div style={{ fontSize: 11, fontWeight: 700, color: THEME.textMuted, textAlign: "center" }}>
							并发进程池
						</div>
						{procs.map((p) => {
							const st = TONE_MAP[p.tone];
							return (
								<div
									key={p.name}
									style={{
										padding: "8px 10px",
										borderRadius: 9,
										background: st.bg,
										border: `1.5px solid ${st.fg}`,
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
									}}
								>
									<span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 800, color: st.fg }}>
										{p.name}
									</span>
									<span style={{ fontSize: 11, fontWeight: 700, color: st.fg }}>{p.status}</span>
								</div>
							);
						})}
					</div>

					{/* Center: Critical Section */}
					<div
						style={{
							flex: 1.05,
							background: THEME.bg,
							border: `2px dashed ${state.p1Status === "RUNNING" || state.p2Status === "RUNNING" ? THEME.emerald : THEME.border}`,
							borderRadius: 12,
							padding: 12,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							gap: 8,
						}}
					>
						<span style={{ fontSize: 11, fontWeight: 700, color: THEME.textMuted, letterSpacing: "0.04em" }}>
							CRITICAL SECTION 临界区
						</span>
						{state.p1Status === "RUNNING" || state.p2Status === "RUNNING" ? (
							<div
								style={{
									transform: `scale(${0.92 + 0.08 * popScale})`,
									padding: "12px 20px",
									borderRadius: 10,
									background: THEME.emeraldBg,
									border: `2px solid ${THEME.emerald}`,
									textAlign: "center",
								}}
							>
								<div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 800, color: THEME.emerald }}>
									{state.p1Status === "RUNNING" ? "P1" : "P2"}
								</div>
								<div style={{ fontSize: 11, fontWeight: 700, color: THEME.emerald }}>
									独占访问中 (S={state.sValue})
								</div>
							</div>
						) : (
							<div
								style={{
									padding: "12px 18px",
									borderRadius: 10,
									background: THEME.cardAlt,
									border: `1px solid ${THEME.border}`,
									fontSize: 12,
									color: THEME.textMuted,
									fontWeight: 600,
								}}
							>
								空闲 (可进入 1 个进程)
							</div>
						)}
						<div style={{ fontSize: 10.5, color: THEME.textSecondary, textAlign: "center" }}>
							P/V 均为原语：执行期间关中断，不可被打断
						</div>
					</div>

					{/* Right: Blocked Queue L */}
					<div
						style={{
							flex: 1,
							background: state.queue.length > 0 ? THEME.roseBg : THEME.cardAlt,
							border: `1.5px solid ${state.queue.length > 0 ? THEME.rose : THEME.border}`,
							borderRadius: 12,
							padding: 10,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							gap: 8,
						}}
					>
						<span
							style={{
								fontSize: 11,
								fontWeight: 700,
								fontFamily: FONT_MONO,
								color: state.queue.length > 0 ? THEME.rose : THEME.textMuted,
							}}
						>
							阻塞队列 S.L (FIFO)
						</span>
						{state.queue.length > 0 ? (
							<div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
								{state.queue.map((qProc, i) => (
									<div
										key={qProc}
										style={{
											padding: "7px 10px",
											borderRadius: 8,
											background: THEME.bg,
											border: `1.5px solid ${THEME.rose}`,
											display: "flex",
											alignItems: "center",
											justifyContent: "space-between",
										}}
									>
										<span style={{ fontFamily: FONT_MONO, fontWeight: 800, fontSize: 13, color: THEME.rose }}>
											{qProc}
										</span>
										<span style={{ fontSize: 10.5, fontWeight: 700, color: THEME.rose }}>
											{i === 0 ? "队首 (下次唤醒)" : "排队等待"}
										</span>
									</div>
								))}
							</div>
						) : (
							<span style={{ fontSize: 11.5, color: THEME.textMuted, fontFamily: FONT_MONO }}>[ 空队列 ]</span>
						)}
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 2 VISUAL: PRODUCER-CONSUMER (frames 300 - 779, local 0 - 479)
// ============================================================================
interface Ch2State {
	stepBadge: string;
	title: string;
	desc: string;
	formula: string;
	tone: AccentTone;
	empty: number;
	full: number;
	mutex: number;
	emptyQ: string[];
	fullQ: string[];
	mutexQ: string[];
	slots: (string | null)[];
	inPtr: number;
	outPtr: number;
	producerStatus: string;
	producerTone: AccentTone;
	consumerStatus: string;
	consumerTone: AccentTone;
	flyingItem: null | {
		label: string;
		direction: "produce" | "consume";
		slotIndex: number;
		progress: number;
		tone: AccentTone;
	};
	consumedList: string[];
	activeLines: number[];
	actorBadge: string;
	highlightSem: "empty" | "full" | "mutex" | "none";
}

function getCh2State(local: number): Ch2State {
	// 2.1 (0-49): Init
	if (local < 50) {
		return {
			stepBadge: "STEP 2.1",
			title: "初始化有界缓冲区 (n = 3)：empty = 3，full = 0，mutex = 1",
			desc: "empty 表示空槽数，full 表示满槽数，mutex 保证同一时刻只有一个进程读写缓冲区。",
			formula: "守恒关系：empty + full = n = 3",
			tone: "indigo",
			empty: 3,
			full: 0,
			mutex: 1,
			emptyQ: [],
			fullQ: [],
			mutexQ: [],
			slots: [null, null, null],
			inPtr: 0,
			outPtr: 0,
			producerStatus: "准备生产 D1",
			producerTone: "sky",
			consumerStatus: "等待 full > 0",
			consumerTone: "indigo",
			flyingItem: null,
			consumedList: [],
			activeLines: [1],
			actorBadge: "初始化 n = 3",
			highlightSem: "none",
		};
	}
	// 2.2 (50-109): Produce D1 into slot 0
	if (local < 110) {
		const p = clamp01((local - 62) / 30);
		const placed = local >= 92;
		const inCS = local >= 58 && local < 98;
		return {
			stepBadge: "STEP 2.2",
			title: "生产者放入 D1：先 P(empty) 后 P(mutex)，放入 Slot 0 后双 V",
			desc: "先申请空槽 empty: 3→2，再加锁 mutex: 1→0，数据块 D1 写入 Slot 0，释放锁后 V(full) 使 full: 0→1。",
			formula: "empty=2, full=1, mutex=1",
			tone: "sky",
			empty: 2,
			full: placed ? 1 : 0,
			mutex: inCS ? 0 : 1,
			emptyQ: [],
			fullQ: [],
			mutexQ: [],
			slots: [placed ? "D1" : null, null, null],
			inPtr: placed ? 1 : 0,
			outPtr: 0,
			producerStatus: inCS ? "写入 Slot 0" : "完成 V(full)",
			producerTone: "sky",
			consumerStatus: placed ? "可消费 (full=1)" : "空闲 IDLE",
			consumerTone: "emerald",
			flyingItem: !placed && local >= 60 ? { label: "D1", direction: "produce", slotIndex: 0, progress: p, tone: "sky" } : null,
			consumedList: [],
			activeLines: local < 62 ? [6, 7] : local < 94 ? [8] : [9, 10],
			actorBadge: "执行中: Producer (D1)",
			highlightSem: local < 62 ? "empty" : local < 94 ? "mutex" : "full",
		};
	}
	// 2.3 (110-169): Produce D2 into slot 1
	if (local < 170) {
		const p = clamp01((local - 122) / 30);
		const placed = local >= 152;
		const inCS = local >= 118 && local < 158;
		return {
			stepBadge: "STEP 2.3",
			title: "生产者连续放入 D2：Slot 1 写入，empty 降至 1，full 升至 2",
			desc: "遵循同步 P 在前、互斥 P 在后，写入完成后立即 V(mutex) 缩小临界区，再 V(full)。",
			formula: "empty=1, full=2, mutex=1",
			tone: "sky",
			empty: 1,
			full: placed ? 2 : 1,
			mutex: inCS ? 0 : 1,
			emptyQ: [],
			fullQ: [],
			mutexQ: [],
			slots: ["D1", placed ? "D2" : null, null],
			inPtr: placed ? 2 : 1,
			outPtr: 0,
			producerStatus: inCS ? "写入 Slot 1" : "完成 V(full)",
			producerTone: "sky",
			consumerStatus: "就绪 READY",
			consumerTone: "emerald",
			flyingItem: !placed && local >= 120 ? { label: "D2", direction: "produce", slotIndex: 1, progress: p, tone: "sky" } : null,
			consumedList: [],
			activeLines: local < 122 ? [6, 7] : local < 154 ? [8] : [9, 10],
			actorBadge: "执行中: Producer (D2)",
			highlightSem: local < 122 ? "empty" : local < 154 ? "mutex" : "full",
		};
	}
	// 2.4 (170-229): Produce D3 into slot 2 (Buffer Full!)
	if (local < 230) {
		const p = clamp01((local - 182) / 30);
		const placed = local >= 212;
		const inCS = local >= 178 && local < 218;
		return {
			stepBadge: "STEP 2.4",
			title: "生产者放入 D3：缓冲区全部填满 (empty = 0，full = 3)",
			desc: "三个槽位全部占满，in 指针回绕至 0；此时 empty 归零，但 mutex 已安全释放为 1。",
			formula: "Buffer FULL: empty=0, full=3",
			tone: "amber",
			empty: 0,
			full: placed ? 3 : 2,
			mutex: inCS ? 0 : 1,
			emptyQ: [],
			fullQ: [],
			mutexQ: [],
			slots: ["D1", "D2", placed ? "D3" : null],
			inPtr: placed ? 0 : 2,
			outPtr: 0,
			producerStatus: inCS ? "写入 Slot 2" : "缓冲已满",
			producerTone: "amber",
			consumerStatus: "准备消费",
			consumerTone: "emerald",
			flyingItem: !placed && local >= 180 ? { label: "D3", direction: "produce", slotIndex: 2, progress: p, tone: "sky" } : null,
			consumedList: [],
			activeLines: local < 182 ? [6, 7] : local < 214 ? [8] : [9, 10],
			actorBadge: "执行中: Producer (D3)",
			highlightSem: local < 182 ? "empty" : local < 214 ? "mutex" : "full",
		};
	}
	// 2.5 (230-294): Producer tries D4 -> P(empty) blocks! mutex stays 1!
	if (local < 295) {
		return {
			stepBadge: "STEP 2.5",
			title: "生产者尝试生产 D4：P(empty) 使 empty = -1，安全阻塞且不占锁！",
			desc: "关键：因为同步 P(empty) 写在 P(mutex) 之前，生产者阻塞时并未持有 mutex (仍为 1)，消费者可正常进入！",
			formula: "empty = -1 (阻塞 Producer) · mutex = 1 (安全)",
			tone: "rose",
			empty: -1,
			full: 3,
			mutex: 1,
			emptyQ: ["Producer"],
			fullQ: [],
			mutexQ: [],
			slots: ["D1", "D2", "D3"],
			inPtr: 0,
			outPtr: 0,
			producerStatus: "BLOCKED (等 empty)",
			producerTone: "rose",
			consumerStatus: "可获取 mutex=1",
			consumerTone: "emerald",
			flyingItem: null,
			consumedList: [],
			activeLines: [5, 6],
			actorBadge: "阻塞: Producer @ P(empty)",
			highlightSem: "empty",
		};
	}
	// 2.6 (295-359): Consumer P(full), P(mutex), takes D1 from Slot 0
	if (local < 360) {
		const p = clamp01((local - 312) / 34);
		const taken = local >= 346;
		return {
			stepBadge: "STEP 2.6",
			title: "消费者执行 P(full) 与 P(mutex)，从 Slot 0 取走 D1",
			desc: "full: 3→2，mutex: 1→0 成功加锁；数据块 D1 从缓冲区飞向消费者，out 指针前移至 1。",
			formula: "P(full): 3→2 · P(mutex): 1→0",
			tone: "emerald",
			empty: -1,
			full: 2,
			mutex: 0,
			emptyQ: ["Producer"],
			fullQ: [],
			mutexQ: [],
			slots: [local >= 312 ? null : "D1", "D2", "D3"],
			inPtr: 0,
			outPtr: taken ? 1 : 0,
			producerStatus: "BLOCKED (等 empty)",
			producerTone: "rose",
			consumerStatus: taken ? "已取出 D1" : "正在取 D1",
			consumerTone: "emerald",
			flyingItem: !taken && local >= 312 ? { label: "D1", direction: "consume", slotIndex: 0, progress: p, tone: "emerald" } : null,
			consumedList: taken ? ["D1"] : [],
			activeLines: local < 312 ? [5, 6] : [7],
			actorBadge: "执行中: Consumer (取 D1)",
			highlightSem: local < 312 ? "full" : "mutex",
		};
	}
	// 2.7 (360-419): Consumer V(mutex), V(empty) -> wakes Producer!
	if (local < 420) {
		const woke = local >= 380;
		return {
			stepBadge: "STEP 2.7",
			title: "消费者执行 V(mutex) 与 V(empty)：empty: -1 → 0，唤醒生产者！",
			desc: "V(empty) 后 empty ≤ 0，立即从 empty.L 阻塞队列唤醒 Producer，缓冲区恢复协作流动。",
			formula: "V(empty): -1 → 0 ⇒ wakeup(Producer)",
			tone: "amber",
			empty: woke ? 0 : -1,
			full: 2,
			mutex: 1,
			emptyQ: woke ? [] : ["Producer"],
			fullQ: [],
			mutexQ: [],
			slots: [null, "D2", "D3"],
			inPtr: 0,
			outPtr: 1,
			producerStatus: woke ? "被唤醒 READY!" : "等待唤醒",
			producerTone: woke ? "amber" : "rose",
			consumerStatus: "消费完成 D1",
			consumerTone: "emerald",
			flyingItem: null,
			consumedList: ["D1"],
			activeLines: [8, 9, 10],
			actorBadge: "唤醒: Consumer V(empty)",
			highlightSem: "empty",
		};
	}
	// 2.8 (420-479): Awakened Producer puts D4 into Slot 0
	const p = clamp01((local - 432) / 30);
	const placed = local >= 462;
	const inCS = local >= 426 && local < 466;
	return {
		stepBadge: "STEP 2.8",
		title: "生产者被唤醒后执行 P(mutex)，将 D4 写入空出的 Slot 0",
		desc: "被唤醒的生产者已通过 P(empty)，直接 P(mutex) 写入 D4 后 V(mutex)、V(full)，系统无死锁流畅运行！",
		formula: "最终态：empty=0, full=3, mutex=1",
		tone: "emerald",
		empty: 0,
		full: placed ? 3 : 2,
		mutex: inCS ? 0 : 1,
		emptyQ: [],
		fullQ: [],
		mutexQ: [],
		slots: [placed ? "D4" : null, "D2", "D3"],
		inPtr: placed ? 1 : 0,
		outPtr: 1,
		producerStatus: placed ? "完成放入 D4" : "写入 Slot 0",
		producerTone: "sky",
		consumerStatus: "已消费 [D1]",
		consumerTone: "emerald",
		flyingItem: !placed && local >= 430 ? { label: "D4", direction: "produce", slotIndex: 0, progress: p, tone: "sky" } : null,
		consumedList: ["D1"],
		activeLines: local < 432 ? [7] : local < 464 ? [8] : [9, 10],
		actorBadge: "执行中: Producer (D4)",
		highlightSem: placed ? "full" : "mutex",
	};
}

const Chapter2Diagram: React.FC<{ state: Ch2State }> = ({ state }) => {
	// Slot centers inside the 650px arena: Producer ~76px, Slots ~246/326/406px, Consumer ~574px
	const slotCentersX = [242, 326, 410];
	let flyEl: React.ReactNode = null;
	if (state.flyingItem) {
		const { label, direction, slotIndex, progress, tone } = state.flyingItem;
		const eased = easeInOutCubic(progress);
		const startX = direction === "produce" ? 90 : slotCentersX[slotIndex];
		const endX = direction === "produce" ? slotCentersX[slotIndex] : 562;
		const x = interpolate(eased, [0, 1], [startX, endX]);
		const arcY = -Math.sin(eased * Math.PI) * 56;
		const toneStyle = TONE_MAP[tone];
		flyEl = (
			<div
				style={{
					position: "absolute",
					left: x - 26,
					top: 108 + arcY,
					width: 52,
					height: 36,
					borderRadius: 8,
					background: toneStyle.fg,
					color: "#FFFFFF",
					fontFamily: FONT_MONO,
					fontWeight: 800,
					fontSize: 13,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					boxShadow: "0 6px 14px rgba(15, 23, 42, 0.22)",
					zIndex: 10,
				}}
			>
				{label}
			</div>
		);
	}

	const prodTone = TONE_MAP[state.producerTone];
	const consTone = TONE_MAP[state.consumerTone];

	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
			{/* Top: 3 Live Semaphore Gauges */}
			<div style={{ display: "flex", gap: 10 }}>
				<SemaphoreGauge
					name="empty"
					subtitle="空槽同步 (初值 3)"
					value={state.empty}
					maxValue={3}
					tone="sky"
					blockedQueue={state.emptyQ}
					highlight={state.highlightSem === "empty"}
				/>
				<SemaphoreGauge
					name="full"
					subtitle="满槽同步 (初值 0)"
					value={state.full}
					maxValue={3}
					tone="emerald"
					blockedQueue={state.fullQ}
					highlight={state.highlightSem === "full"}
				/>
				<SemaphoreGauge
					name="mutex"
					subtitle="互斥锁 (初值 1)"
					value={state.mutex}
					maxValue={1}
					tone="indigo"
					blockedQueue={state.mutexQ}
					highlight={state.highlightSem === "mutex"}
				/>
			</div>

			{/* Middle: Producer -> Buffer(n=3) -> Consumer Arena */}
			<div
				style={{
					flex: 1,
					position: "relative",
					background: THEME.card,
					border: `1px solid ${THEME.border}`,
					borderRadius: 12,
					padding: "12px 14px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
					<span style={{ fontSize: 12.5, fontWeight: 700, color: THEME.textPrimary }}>
						有界缓冲区 Bounded Buffer (n = 3) 同步协作
					</span>
					<span style={{ fontFamily: FONT_MONO, fontSize: 11, color: THEME.textSecondary }}>
						in = {state.inPtr} · out = {state.outPtr} · mutex = {state.mutex === 1 ? "🔓 空闲" : "🔒 已锁定"}
					</span>
				</div>

				{/* Flying tile layer */}
				{flyEl}

				{/* 3 horizontal actors */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 12,
						flex: 1,
					}}
				>
					{/* Producer Card */}
					<div
						style={{
							width: 146,
							padding: "12px 10px",
							borderRadius: 11,
							background: prodTone.bg,
							border: `2px solid ${prodTone.fg}`,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 6,
						}}
					>
						<span style={{ fontSize: 13.5, fontWeight: 800, color: prodTone.fg }}>Producer</span>
						<span style={{ fontSize: 11, color: THEME.textSecondary }}>生产者进程</span>
						<div
							style={{
								marginTop: 2,
								padding: "3px 8px",
								borderRadius: 6,
								background: THEME.bg,
								border: `1px solid ${prodTone.border}`,
								fontSize: 10.5,
								fontWeight: 700,
								fontFamily: FONT_MONO,
								color: prodTone.fg,
								textAlign: "center",
							}}
						>
							{state.producerStatus}
						</div>
					</div>

					{/* Arrow */}
					<div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 800, color: THEME.sky }}>→</div>

					{/* Bounded Buffer (n=3) */}
					<div
						style={{
							flex: 1,
							padding: "12px 12px 10px",
							borderRadius: 12,
							background: THEME.bg,
							border: `1.5px solid ${state.mutex === 0 ? THEME.indigo : THEME.border}`,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 8,
						}}
					>
						<div style={{ fontSize: 11, fontWeight: 700, color: THEME.textMuted, fontFamily: FONT_MONO }}>
							BUFFER[0..2] (n = 3)
						</div>
						<div style={{ display: "flex", gap: 10, width: "100%", justifyContent: "center" }}>
							{state.slots.map((item, idx) => {
								const hasItem = item !== null;
								const isIn = state.inPtr === idx;
								const isOut = state.outPtr === idx;
								return (
									<div
										key={idx}
										style={{
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											gap: 4,
										}}
									>
										<div
											style={{
												width: 72,
												height: 54,
												borderRadius: 9,
												background: hasItem ? THEME.indigoBg : THEME.cardAlt,
												border: `2px solid ${hasItem ? THEME.indigo : THEME.border}`,
												display: "flex",
												flexDirection: "column",
												alignItems: "center",
												justifyContent: "center",
											}}
										>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 15,
													fontWeight: 800,
													color: hasItem ? THEME.indigoDark : THEME.textMuted,
												}}
											>
												{item ?? "空"}
											</span>
											<span style={{ fontSize: 9.5, fontFamily: FONT_MONO, color: THEME.textMuted }}>
												Slot {idx}
											</span>
										</div>
										<div style={{ height: 16, display: "flex", gap: 3 }}>
											{isIn && (
												<span
													style={{
														fontSize: 9.5,
														fontFamily: FONT_MONO,
														fontWeight: 700,
														color: THEME.sky,
														background: THEME.skyBg,
														padding: "0 5px",
														borderRadius: 4,
													}}
												>
													in
												</span>
											)}
											{isOut && (
												<span
													style={{
														fontSize: 9.5,
														fontFamily: FONT_MONO,
														fontWeight: 700,
														color: THEME.emerald,
														background: THEME.emeraldBg,
														padding: "0 5px",
														borderRadius: 4,
													}}
												>
													out
												</span>
											)}
										</div>
									</div>
								);
							})}
						</div>
					</div>

					{/* Arrow */}
					<div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 800, color: THEME.emerald }}>→</div>

					{/* Consumer Card */}
					<div
						style={{
							width: 146,
							padding: "12px 10px",
							borderRadius: 11,
							background: consTone.bg,
							border: `2px solid ${consTone.fg}`,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 6,
						}}
					>
						<span style={{ fontSize: 13.5, fontWeight: 800, color: consTone.fg }}>Consumer</span>
						<span style={{ fontSize: 11, color: THEME.textSecondary }}>消费者进程</span>
						<div
							style={{
								marginTop: 2,
								padding: "3px 8px",
								borderRadius: 6,
								background: THEME.bg,
								border: `1px solid ${consTone.border}`,
								fontSize: 10.5,
								fontWeight: 700,
								fontFamily: FONT_MONO,
								color: consTone.fg,
								textAlign: "center",
							}}
						>
							{state.consumerStatus}
						</div>
					</div>
				</div>
			</div>

			{/* Bottom: Invariant & Consumed Log */}
			<div
				style={{
					background: THEME.cardAlt,
					border: `1px solid ${THEME.border}`,
					borderRadius: 10,
					padding: "8px 14px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span style={{ fontSize: 11.5, fontWeight: 700, color: THEME.indigoDark }}>同步验证：</span>
					<span style={{ fontSize: 11.5, color: THEME.textSecondary }}>
						生产者阻塞在 <code style={{ fontFamily: FONT_MONO, color: THEME.sky, fontWeight: 700 }}>P(empty)</code> 时未持锁，消费者可顺利取走数据并 <code style={{ fontFamily: FONT_MONO, color: THEME.emerald, fontWeight: 700 }}>V(empty)</code> 唤醒。
					</span>
				</div>
				<span
					style={{
						fontFamily: FONT_MONO,
						fontSize: 11,
						fontWeight: 700,
						color: THEME.emerald,
						background: THEME.emeraldBg,
						padding: "2px 8px",
						borderRadius: 6,
					}}
				>
					已消费: {state.consumedList.length > 0 ? state.consumedList.join(", ") : "无"}
				</span>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 3 VISUAL: DEADLOCK TRAP (frames 780 - 1079, local 0 - 299)
// ============================================================================
interface Ch3State {
	stepBadge: string;
	title: string;
	desc: string;
	formula: string;
	tone: AccentTone;
	empty: number;
	full: number;
	mutex: number;
	emptyQ: string[];
	mutexQ: string[];
	producerStatus: string;
	producerBlocked: boolean;
	producerHoldsMutex: boolean;
	consumerStatus: string;
	consumerBlocked: boolean;
	isDeadlock: boolean;
	activeLines: number[];
	actorBadge: string;
}

function getCh3State(local: number): Ch3State {
	if (local < 60) {
		return {
			stepBadge: "STEP 3.1",
			title: "死锁陷阱前提：缓冲区已满 (empty = 0)，但错误代码将 P(mutex) 放在前面",
			desc: "如果把生产者的 P(mutex) 写在 P(empty) 之前，满缓冲状态下会发生致命的循环等待！",
			formula: "错误顺序：P(mutex) → P(empty)",
			tone: "amber",
			empty: 0,
			full: 3,
			mutex: 1,
			emptyQ: [],
			mutexQ: [],
			producerStatus: "准备生产 D4",
			producerBlocked: false,
			producerHoldsMutex: false,
			consumerStatus: "准备消费 D1",
			consumerBlocked: false,
			isDeadlock: false,
			activeLines: [1, 2, 4],
			actorBadge: "错误示范：满缓冲",
		};
	}
	if (local < 125) {
		return {
			stepBadge: "STEP 3.2",
			title: "① 生产者先执行 P(mutex)：成功夺走互斥锁 (mutex: 1 → 0)",
			desc: "生产者尚未检查是否有空槽，就已经把缓冲区大门锁死，此时 mutex = 0 被生产者独占。",
			formula: "Producer 持有 mutex (mutex = 0)",
			tone: "amber",
			empty: 0,
			full: 3,
			mutex: 0,
			emptyQ: [],
			mutexQ: [],
			producerStatus: "持有 mutex 锁!",
			producerBlocked: false,
			producerHoldsMutex: true,
			consumerStatus: "等待调度",
			consumerBlocked: false,
			isDeadlock: false,
			activeLines: [6],
			actorBadge: "Producer: P(mutex)",
		};
	}
	if (local < 190) {
		return {
			stepBadge: "STEP 3.3",
			title: "② 生产者再执行 P(empty)：empty = -1 < 0，带着锁直接阻塞！",
			desc: "缓冲区已满，生产者被迫挂入 empty.L 阻塞队列，但它手里依然死死攥着 mutex 锁不放！",
			formula: "Producer BLOCKED (占 mutex, 等 empty)",
			tone: "rose",
			empty: -1,
			full: 3,
			mutex: 0,
			emptyQ: ["Producer"],
			mutexQ: [],
			producerStatus: "BLOCKED (带着锁!)",
			producerBlocked: true,
			producerHoldsMutex: true,
			consumerStatus: "准备拯救缓冲区",
			consumerBlocked: false,
			isDeadlock: false,
			activeLines: [7],
			actorBadge: "阻塞: Producer @ P(empty)",
		};
	}
	if (local < 245) {
		return {
			stepBadge: "STEP 3.4",
			title: "③ 消费者执行 P(full) 后执行 P(mutex)：mutex = -1 < 0，也阻塞！",
			desc: "消费者想取走数据腾出空槽，但申请 mutex 失败，挂入 mutex.L 阻塞队列，永远无法执行 V(empty)！",
			formula: "Consumer BLOCKED (等 mutex)",
			tone: "rose",
			empty: -1,
			full: 2,
			mutex: -1,
			emptyQ: ["Producer"],
			mutexQ: ["Consumer"],
			producerStatus: "BLOCKED (占 mutex)",
			producerBlocked: true,
			producerHoldsMutex: true,
			consumerStatus: "BLOCKED (等 mutex)",
			consumerBlocked: true,
			isDeadlock: false,
			activeLines: [13, 14],
			actorBadge: "阻塞: Consumer @ P(mutex)",
		};
	}
	return {
		stepBadge: "STEP 3.5",
		title: "④ DEADLOCK 死锁爆发：双方永久互等，系统彻底僵死！",
		desc: "生产者等消费者 V(empty)，消费者等生产者 V(mutex)——构成循环等待！必须坚持：同步 P 在前、互斥 P 在后。",
		formula: "DEADLOCK: empty=-1, mutex=-1",
		tone: "rose",
		empty: -1,
		full: 2,
		mutex: -1,
		emptyQ: ["Producer"],
		mutexQ: ["Consumer"],
		producerStatus: "BLOCKED · DEADLOCK",
		producerBlocked: true,
		producerHoldsMutex: true,
		consumerStatus: "BLOCKED · DEADLOCK",
		consumerBlocked: true,
		isDeadlock: true,
		activeLines: [6, 7, 14, 15],
		actorBadge: "DEADLOCK 死锁!",
	};
}

const Chapter3Diagram: React.FC<{ state: Ch3State; local: number }> = ({ state, local }) => {
	const pulse = state.isDeadlock ? 0.5 + 0.5 * Math.sin(local * 0.25) : 0;

	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
			{/* Top: 3 Gauges */}
			<div style={{ display: "flex", gap: 10 }}>
				<SemaphoreGauge
					name="empty"
					subtitle="空槽同步 (已满=0)"
					value={state.empty}
					maxValue={3}
					tone="sky"
					blockedQueue={state.emptyQ}
					highlight={state.empty < 0}
				/>
				<SemaphoreGauge
					name="full"
					subtitle="满槽同步 (已满=3)"
					value={state.full}
					maxValue={3}
					tone="emerald"
					blockedQueue={[]}
				/>
				<SemaphoreGauge
					name="mutex"
					subtitle="互斥锁 (被占用!)"
					value={state.mutex}
					maxValue={1}
					tone="amber"
					blockedQueue={state.mutexQ}
					highlight={state.mutex <= 0}
				/>
			</div>

			{/* Middle: Deadlock Arena */}
			<div
				style={{
					flex: 1,
					background: state.isDeadlock ? "#FFF5F7" : THEME.card,
					border: `1.5px solid ${state.isDeadlock ? THEME.rose : THEME.border}`,
					borderRadius: 12,
					padding: "12px 14px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxShadow: state.isDeadlock ? `0 0 ${12 + 8 * pulse}px rgba(225, 29, 72, 0.22)` : "none",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
					<span style={{ fontSize: 12.5, fontWeight: 700, color: state.isDeadlock ? THEME.rose : THEME.textPrimary }}>
						死锁形成现场：满缓冲 + P(mutex) 置于 P(empty) 之前
					</span>
					{state.isDeadlock && (
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 11,
								fontWeight: 800,
								color: "#FFFFFF",
								background: THEME.rose,
								padding: "2px 10px",
								borderRadius: 999,
							}}
						>
							⚠ DEADLOCK 死锁
						</span>
					)}
				</div>

				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flex: 1 }}>
					{/* Producer */}
					<div
						style={{
							width: 162,
							padding: "12px 10px",
							borderRadius: 11,
							background: state.producerBlocked ? THEME.roseBg : state.producerHoldsMutex ? THEME.amberBg : THEME.skyBg,
							border: `2px solid ${state.producerBlocked ? THEME.rose : state.producerHoldsMutex ? THEME.amber : THEME.sky}`,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 6,
						}}
					>
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: state.producerBlocked ? THEME.rose : state.producerHoldsMutex ? THEME.amber : THEME.sky,
							}}
						>
							Producer
						</span>
						{state.producerHoldsMutex && (
							<span
								style={{
									fontSize: 10,
									fontWeight: 700,
									fontFamily: FONT_MONO,
									color: "#FFFFFF",
									background: THEME.amber,
									padding: "1px 7px",
									borderRadius: 999,
								}}
							>
								🔒 持有 mutex
							</span>
						)}
						<div
							style={{
								padding: "3px 8px",
								borderRadius: 6,
								background: THEME.bg,
								border: `1px solid ${state.producerBlocked ? THEME.rose : THEME.border}`,
								fontSize: 10.5,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								color: state.producerBlocked ? THEME.rose : THEME.textPrimary,
							}}
						>
							{state.producerStatus}
						</div>
					</div>

					{/* Center: Full Buffer + Circular Wait Arrows */}
					<div
						style={{
							flex: 1,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 8,
						}}
					>
						<div
							style={{
								width: "100%",
								padding: "10px 10px",
								borderRadius: 10,
								background: THEME.bg,
								border: `1.5px solid ${THEME.rose}`,
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								gap: 6,
							}}
						>
							<span style={{ fontSize: 10.5, fontFamily: FONT_MONO, fontWeight: 700, color: THEME.rose }}>
								满缓冲区 FULL (3 / 3)
							</span>
							<div style={{ display: "flex", gap: 8 }}>
								{["D1", "D2", "D3"].map((item) => (
									<div
										key={item}
										style={{
											width: 60,
											height: 38,
											borderRadius: 7,
											background: THEME.indigoBg,
											border: `1.5px solid ${THEME.indigo}`,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											fontFamily: FONT_MONO,
											fontSize: 13,
											fontWeight: 800,
											color: THEME.indigoDark,
										}}
									>
										{item}
									</div>
								))}
							</div>
						</div>

						{/* Circular wait visual */}
						<div
							style={{
								width: "100%",
								padding: "7px 10px",
								borderRadius: 8,
								background: state.producerBlocked && state.consumerBlocked ? THEME.roseBg : THEME.cardAlt,
								border: `1px dashed ${state.producerBlocked && state.consumerBlocked ? THEME.rose : THEME.border}`,
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								gap: 3,
							}}
						>
							<span style={{ fontSize: 11, fontWeight: 700, fontFamily: FONT_MONO, color: state.producerBlocked ? THEME.rose : THEME.textMuted }}>
								Producer ── 等待 V(empty) ──▶ Consumer
							</span>
							<span style={{ fontSize: 11, fontWeight: 700, fontFamily: FONT_MONO, color: state.consumerBlocked ? THEME.rose : THEME.textMuted }}>
								Producer ◀── 等待 V(mutex) ── Consumer
							</span>
						</div>
					</div>

					{/* Consumer */}
					<div
						style={{
							width: 162,
							padding: "12px 10px",
							borderRadius: 11,
							background: state.consumerBlocked ? THEME.roseBg : THEME.emeraldBg,
							border: `2px solid ${state.consumerBlocked ? THEME.rose : THEME.emerald}`,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							gap: 6,
						}}
					>
						<span
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: state.consumerBlocked ? THEME.rose : THEME.emerald,
							}}
						>
							Consumer
						</span>
						<span style={{ fontSize: 10.5, color: THEME.textSecondary }}>
							{state.consumerBlocked ? "被锁在门外!" : "准备消费腾空槽"}
						</span>
						<div
							style={{
								padding: "3px 8px",
								borderRadius: 6,
								background: THEME.bg,
								border: `1px solid ${state.consumerBlocked ? THEME.rose : THEME.border}`,
								fontSize: 10.5,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								color: state.consumerBlocked ? THEME.rose : THEME.emerald,
							}}
						>
							{state.consumerStatus}
						</div>
					</div>
				</div>
			</div>

			{/* Bottom: Root cause diagnosis */}
			<div
				style={{
					background: THEME.roseBg,
					border: `1px solid #FECDD3`,
					borderRadius: 10,
					padding: "8px 14px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<span style={{ fontSize: 11.5, fontWeight: 700, color: THEME.rose }}>
					408 避坑结论：绝不可把互斥 P(mutex) 放在同步 P(empty)/P(full) 之前，否则极易引发“持锁阻塞”死锁！
				</span>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 4 VISUAL: READER-WRITER FAIR QUEUE (frames 1080 - 1439, local 0 - 359)
// ============================================================================
interface Ch4State {
	stepBadge: string;
	title: string;
	desc: string;
	formula: string;
	tone: AccentTone;
	count: number;
	rw: number;
	mutex: number;
	w: number;
	rwQ: string[];
	wQ: string[];
	inFile: { name: string; role: "reader" | "writer" }[];
	waitingArea: { name: string; role: "reader" | "writer"; reason: string }[];
	doneList: string[];
	activeLines: number[];
	actorBadge: string;
	highlightSem: "count" | "rw" | "mutex" | "w" | "none";
}

function getCh4State(local: number): Ch4State {
	if (local < 60) {
		return {
			stepBadge: "STEP 4.1",
			title: "首位读者 R1 进入：count == 0 触发 P(rw) 锁文件，count 变为 1",
			desc: "R1 依次通过公平锁 P(w)、互斥锁 P(mutex)，因是第一个读者执行 P(rw) 阻止写者，随后释放 mutex 与 w。",
			formula: "首位读者加锁：if (count==0) P(rw)",
			tone: "sky",
			count: 1,
			rw: 0,
			mutex: 1,
			w: 1,
			rwQ: [],
			wQ: [],
			inFile: [{ name: "R1", role: "reader" }],
			waitingArea: [
				{ name: "R2", role: "reader", reason: "即将到达" },
				{ name: "W1", role: "writer", reason: "尚未到达" },
			],
			doneList: [],
			activeLines: [4, 5, 6, 7, 8, 9, 10],
			actorBadge: "读中: R1 (count=1)",
			highlightSem: "rw",
		};
	}
	if (local < 125) {
		return {
			stepBadge: "STEP 4.2",
			title: "第二位读者 R2 到达：count = 1 ≠ 0，跳过 P(rw) 实现多读者并发读！",
			desc: "R2 更新 count: 1→2，无需再申请 rw 锁，直接与 R1 同时进入共享文件并发读取，大幅提升吞吐。",
			formula: "多读者并发：count = 2, rw = 0",
			tone: "emerald",
			count: 2,
			rw: 0,
			mutex: 1,
			w: 1,
			rwQ: [],
			wQ: [],
			inFile: [
				{ name: "R1", role: "reader" },
				{ name: "R2", role: "reader" },
			],
			waitingArea: [{ name: "W1", role: "writer", reason: "即将到达" }],
			doneList: [],
			activeLines: [4, 5, 7, 8, 9, 10],
			actorBadge: "并发读: R1 + R2",
			highlightSem: "count",
		};
	}
	if (local < 190) {
		return {
			stepBadge: "STEP 4.3",
			title: "写者 W1 到达：先占公平锁 P(w) (w=0)，再 P(rw) 阻塞等待读者全退",
			desc: "W1 执行 P(w) 将 w 置 0，随后执行 P(rw) 使 rw: 0→-1，进入 rw.L 等待 R1、R2 读完。",
			formula: "W1 占 w=0，阻塞于 rw=-1",
			tone: "amber",
			count: 2,
			rw: -1,
			mutex: 1,
			w: 0,
			rwQ: ["W1"],
			wQ: [],
			inFile: [
				{ name: "R1", role: "reader" },
				{ name: "R2", role: "reader" },
			],
			waitingArea: [{ name: "W1", role: "writer", reason: "BLOCKED @ rw" }],
			doneList: [],
			activeLines: [4, 5],
			actorBadge: "等待: W1 @ P(rw)",
			highlightSem: "rw",
		};
	}
	if (local < 250) {
		return {
			stepBadge: "STEP 4.4",
			title: "新读者 R3 到达：被公平锁 P(w) 拦在门外 (w = -1)，杜绝写者饥饿！",
			desc: "若无 w 信号量，源源不断的读者会让 W1 永远饿死；引入 w=1 后，R3 只能排在 W1 之后等待！",
			formula: "公平锁生效：w = -1 (拦截 R3)",
			tone: "rose",
			count: 2,
			rw: -1,
			mutex: 1,
			w: -1,
			rwQ: ["W1"],
			wQ: ["R3"],
			inFile: [
				{ name: "R1", role: "reader" },
				{ name: "R2", role: "reader" },
			],
			waitingArea: [
				{ name: "W1", role: "writer", reason: "BLOCKED @ rw" },
				{ name: "R3", role: "reader", reason: "BLOCKED @ w (排队)" },
			],
			doneList: [],
			activeLines: [4],
			actorBadge: "拦截: R3 @ P(w)",
			highlightSem: "w",
		};
	}
	if (local < 310) {
		return {
			stepBadge: "STEP 4.5",
			title: "R1、R2 依次退出：末位读者使 count == 0 触发 V(rw)，唤醒写者 W1！",
			desc: "R2 退出后 count 归零，执行 V(rw) 将 rw: -1→0 唤醒 W1；W1 立即独占共享文件执行写操作。",
			formula: "末位读者解锁：if (count==0) V(rw)",
			tone: "amber",
			count: 0,
			rw: 0,
			mutex: 1,
			w: -1,
			rwQ: [],
			wQ: ["R3"],
			inFile: [{ name: "W1", role: "writer" }],
			waitingArea: [{ name: "R3", role: "reader", reason: "BLOCKED @ w (待放行)" }],
			doneList: ["R1", "R2"],
			activeLines: [6, 7, 12, 13],
			actorBadge: "独占写: W1",
			highlightSem: "rw",
		};
	}
	return {
		stepBadge: "STEP 4.6",
		title: "写者 W1 写完释放 V(rw) 与 V(w)：唤醒排队的 R3，读写公平闭环！",
		desc: "W1 释放 rw 和 w 后，阻塞在 w.L 中的 R3 立刻被唤醒进入读操作，兼顾高并发读与无写者饥饿。",
		formula: "408 满分模板：rw + mutex + count + w",
		tone: "emerald",
		count: 1,
		rw: 0,
		mutex: 1,
		w: 1,
		rwQ: [],
		wQ: [],
		inFile: [{ name: "R3", role: "reader" }],
		waitingArea: [],
		doneList: ["R1", "R2", "W1"],
		activeLines: [8, 9, 10],
		actorBadge: "放行: R3 读中",
		highlightSem: "w",
	};
}

const Chapter4Diagram: React.FC<{ state: Ch4State }> = ({ state }) => {
	const isWriting = state.inFile.some((x) => x.role === "writer");

	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
			{/* Top: 4 Compact Gauges */}
			<div style={{ display: "flex", gap: 8 }}>
				<SemaphoreGauge
					name="count"
					subtitle="当前读者数"
					value={state.count}
					maxValue={3}
					tone="sky"
					blockedQueue={[]}
					highlight={state.highlightSem === "count"}
					compact
				/>
				<SemaphoreGauge
					name="rw"
					subtitle="文件读写互斥"
					value={state.rw}
					maxValue={1}
					tone="amber"
					blockedQueue={state.rwQ}
					highlight={state.highlightSem === "rw"}
					compact
				/>
				<SemaphoreGauge
					name="mutex"
					subtitle="保护 count"
					value={state.mutex}
					maxValue={1}
					tone="indigo"
					blockedQueue={[]}
					highlight={state.highlightSem === "mutex"}
					compact
				/>
				<SemaphoreGauge
					name="w"
					subtitle="读写公平队列"
					value={state.w}
					maxValue={1}
					tone="emerald"
					blockedQueue={state.wQ}
					highlight={state.highlightSem === "w"}
					compact
				/>
			</div>

			{/* Middle: Shared File & Waiting Queue Arena */}
			<div
				style={{
					flex: 1,
					background: THEME.card,
					border: `1px solid ${THEME.border}`,
					borderRadius: 12,
					padding: "12px 14px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					gap: 10,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
					<span style={{ fontSize: 12.5, fontWeight: 700, color: THEME.textPrimary }}>
						共享文件访问区与公平排队门 (w)
					</span>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11,
							fontWeight: 700,
							color: isWriting ? THEME.amber : THEME.emerald,
							background: isWriting ? THEME.amberBg : THEME.emeraldBg,
							padding: "2px 8px",
							borderRadius: 999,
						}}
					>
						{isWriting ? "✍ 写者独占模式" : `📖 多读者并发 (${state.count} 人)`}
					</span>
				</div>

				<div style={{ display: "flex", alignItems: "stretch", gap: 12, flex: 1 }}>
					{/* Left: Shared File */}
					<div
						style={{
							flex: 1.15,
							background: THEME.bg,
							border: `2px solid ${isWriting ? THEME.amber : THEME.emerald}`,
							borderRadius: 12,
							padding: 12,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							gap: 10,
						}}
					>
						<span style={{ fontSize: 11, fontWeight: 700, fontFamily: FONT_MONO, color: THEME.textMuted }}>
							SHARED FILE 共享文件区
						</span>
						<div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
							{state.inFile.map((actor) => {
								const isW = actor.role === "writer";
								return (
									<div
										key={actor.name}
										style={{
											padding: "10px 16px",
											borderRadius: 10,
											background: isW ? THEME.amberBg : THEME.skyBg,
											border: `2px solid ${isW ? THEME.amber : THEME.sky}`,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											gap: 2,
										}}
									>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 16,
												fontWeight: 800,
												color: isW ? THEME.amber : THEME.sky,
											}}
										>
											{actor.name}
										</span>
										<span style={{ fontSize: 10.5, fontWeight: 700, color: isW ? THEME.amber : THEME.sky }}>
											{isW ? "独占写入中" : "并发读取中"}
										</span>
									</div>
								);
							})}
						</div>
						<span style={{ fontSize: 10.5, color: THEME.textSecondary }}>
							读-读允许并发 · 读-写互斥 · 写-写互斥
						</span>
					</div>

					{/* Right: Waiting / Fair Queue */}
					<div
						style={{
							flex: 1,
							background: THEME.cardAlt,
							border: `1.5px solid ${state.rwQ.length > 0 || state.wQ.length > 0 ? THEME.rose : THEME.border}`,
							borderRadius: 12,
							padding: 10,
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
							gap: 8,
						}}
					>
						<span style={{ fontSize: 11, fontWeight: 700, fontFamily: FONT_MONO, color: THEME.textPrimary }}>
							公平排队与阻塞状态
						</span>
						<div style={{ display: "flex", flexDirection: "column", gap: 7, flex: 1, justifyContent: "center" }}>
							{state.waitingArea.length > 0 ? (
								state.waitingArea.map((item) => {
									const isBlk = item.reason.includes("BLOCKED");
									return (
										<div
											key={item.name}
											style={{
												padding: "7px 10px",
												borderRadius: 8,
												background: isBlk ? THEME.roseBg : THEME.bg,
												border: `1.5px solid ${isBlk ? THEME.rose : THEME.border}`,
												display: "flex",
												alignItems: "center",
												justifyContent: "space-between",
											}}
										>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontWeight: 800,
													fontSize: 13,
													color: isBlk ? THEME.rose : item.role === "writer" ? THEME.amber : THEME.sky,
												}}
											>
												{item.name}
											</span>
											<span
												style={{
													fontSize: 10.5,
													fontWeight: 700,
													fontFamily: FONT_MONO,
													color: isBlk ? THEME.rose : THEME.textSecondary,
												}}
											>
												{item.reason}
											</span>
										</div>
									);
								})
							) : (
								<div style={{ textAlign: "center", fontSize: 11.5, color: THEME.emerald, fontWeight: 700 }}>
									所有等待进程已全部放行 ✓
								</div>
							)}
						</div>
						<div
							style={{
								fontSize: 10.5,
								fontFamily: FONT_MONO,
								color: THEME.textSecondary,
								borderTop: `1px solid ${THEME.border}`,
								paddingTop: 5,
							}}
						>
							已完成: {state.doneList.length > 0 ? state.doneList.join(" → ") : "无"}
						</div>
					</div>
				</div>
			</div>

			{/* Bottom: 408 Key Exam Note */}
			<div
				style={{
					background: THEME.indigoBg,
					border: `1px solid #C7D2FE`,
					borderRadius: 10,
					padding: "8px 14px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<span style={{ fontSize: 11.5, fontWeight: 700, color: THEME.indigoDark }}>
					408 高频考点：mutex 仅保护 count 自增/自减；rw 实现读写互斥；w=1 实现读写公平（先来先服务）。
				</span>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION
// ============================================================================
export const OsPvSyncLesson: React.FC<OsPvSyncLessonProps> = ({
	lessonTitle = "408 操作系统 · PV 操作与经典进程同步",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	// Determine active chapter
	const chapterIdx = frame < 300 ? 0 : frame < 780 ? 1 : frame < 1080 ? 2 : 3;
	const chapter = CHAPTERS[chapterIdx];

	// Chapter entrance micro-fade
	const localInChapter = frame - chapter.frame;
	const chFade = interpolate(localInChapter, [0, 12], [0.85, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeOutCubic,
	});

	// Resolve chapter-specific state
	let stepBadge = "";
	let bannerTitle = "";
	let bannerDesc = "";
	let bannerFormula = "";
	let bannerTone: AccentTone = "indigo";
	let codeTitle = "";
	let codeLines: string[] = [];
	let activeLines: number[] = [];
	let actorBadge = "";
	let activeRuleIdx = 0;
	let leftDiagram: React.ReactNode = null;

	if (chapterIdx === 0) {
		const s = getCh1State(frame);
		stepBadge = s.stepBadge;
		bannerTitle = s.title;
		bannerDesc = s.desc;
		bannerFormula = s.formula;
		bannerTone = s.tone;
		codeTitle = "记录型信号量与 P/V 原语定义";
		codeLines = CODE_CH1;
		activeLines = s.activeLines;
		actorBadge = s.actorBadge;
		activeRuleIdx = s.activeRule;
		leftDiagram = <Chapter1Diagram state={s} frame={frame} />;
	} else if (chapterIdx === 1) {
		const s = getCh2State(frame - 300);
		stepBadge = s.stepBadge;
		bannerTitle = s.title;
		bannerDesc = s.desc;
		bannerFormula = s.formula;
		bannerTone = s.tone;
		codeTitle = "生产者-消费者 PV 同步伪代码 (n = 3)";
		codeLines = CODE_CH2;
		activeLines = s.activeLines;
		actorBadge = s.actorBadge;
		activeRuleIdx = 1;
		leftDiagram = <Chapter2Diagram state={s} />;
	} else if (chapterIdx === 2) {
		const s = getCh3State(frame - 780);
		stepBadge = s.stepBadge;
		bannerTitle = s.title;
		bannerDesc = s.desc;
		bannerFormula = s.formula;
		bannerTone = s.tone;
		codeTitle = "死锁反例：P(mutex) 置于 P(empty) 之前";
		codeLines = CODE_CH3;
		activeLines = s.activeLines;
		actorBadge = s.actorBadge;
		activeRuleIdx = 2;
		leftDiagram = <Chapter3Diagram state={s} local={frame - 780} />;
	} else {
		const s = getCh4State(frame - 1080);
		stepBadge = s.stepBadge;
		bannerTitle = s.title;
		bannerDesc = s.desc;
		bannerFormula = s.formula;
		bannerTone = s.tone;
		codeTitle = "读者-写者问题 (读写公平法 408 模板)";
		codeLines = CODE_CH4;
		activeLines = s.activeLines;
		actorBadge = s.actorBadge;
		activeRuleIdx = 3;
		leftDiagram = <Chapter4Diagram state={s} />;
	}

	const bannerStyle = TONE_MAP[bannerTone];
	const seconds = (frame / fps).toFixed(1);

	return (
		<AbsoluteFill
			style={{
				backgroundColor: THEME.bg,
				fontFamily: FONT_SANS,
				color: THEME.textPrimary,
				padding: "16px 24px 14px",
				boxSizing: "border-box",
				display: "flex",
				flexDirection: "column",
				gap: 9,
			}}
		>
			{/* ==================== BAND 1: TOP BAR ==================== */}
			<div
				style={{
					height: 50,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					flexShrink: 0,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div
						style={{
							width: 5,
							height: 42,
							borderRadius: 3,
							background: THEME.indigo,
						}}
					/>
					<div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
						<div style={{ fontSize: 19, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.15 }}>
							{lessonTitle}
						</div>
						<div style={{ fontSize: 12, color: THEME.textSecondary, lineHeight: 1.15 }}>
							信号量与 P/V 本质 · 生产者-消费者 · 死锁陷阱 · 读者-写者公平法
						</div>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					{/* Chapter indicator pill */}
					<div
						style={{
							padding: "5px 12px",
							borderRadius: 999,
							background: THEME.indigoBg,
							border: `1px solid #C7D2FE`,
							fontSize: 12.5,
							fontWeight: 700,
							color: THEME.indigoDark,
						}}
					>
						{chapter.label}
					</div>
					{/* Frame counter */}
					<div
						style={{
							padding: "5px 10px",
							borderRadius: 8,
							background: THEME.cardAlt,
							border: `1px solid ${THEME.border}`,
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 600,
							color: THEME.textSecondary,
						}}
					>
						F {String(frame).padStart(4, "0")}/{DURATION_IN_FRAMES} · {seconds}s
					</div>
				</div>
			</div>

			{/* ==================== BAND 2: DYNAMIC EXPLANATION & FORMULA CARD ==================== */}
			<div
				style={{
					height: 62,
					flexShrink: 0,
					background: THEME.card,
					border: `1px solid ${THEME.border}`,
					borderLeft: `4px solid ${bannerStyle.fg}`,
					borderRadius: 10,
					padding: "8px 14px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: 14,
				}}
			>
				<div style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1, minWidth: 0 }}>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 10.5,
								fontWeight: 800,
								color: bannerStyle.fg,
								background: bannerStyle.bg,
								border: `1px solid ${bannerStyle.border}`,
								padding: "1px 7px",
								borderRadius: 5,
								flexShrink: 0,
							}}
						>
							{stepBadge}
						</span>
						<span
							style={{
								fontSize: 13.5,
								fontWeight: 700,
								color: THEME.textPrimary,
								whiteSpace: "nowrap",
								overflow: "hidden",
								textOverflow: "ellipsis",
							}}
						>
							{bannerTitle}
						</span>
					</div>
					<div
						style={{
							fontSize: 11.5,
							color: THEME.textSecondary,
							whiteSpace: "nowrap",
							overflow: "hidden",
							textOverflow: "ellipsis",
						}}
					>
						{bannerDesc}
					</div>
				</div>

				<div
					style={{
						flexShrink: 0,
						padding: "6px 12px",
						borderRadius: 8,
						background: bannerStyle.bg,
						border: `1px solid ${bannerStyle.border}`,
						fontFamily: FONT_MONO,
						fontSize: 11.5,
						fontWeight: 700,
						color: bannerStyle.fg,
					}}
				>
					{bannerFormula}
				</div>
			</div>

			{/* ==================== BAND 3: DUAL-VIEW CORE AREA ==================== */}
			<div
				style={{
					flex: 1,
					minHeight: 0,
					display: "flex",
					gap: 14,
					opacity: chFade,
				}}
			>
				{/* Left: Visual Diagram */}
				<div style={{ flex: 1.18, minWidth: 0, display: "flex", flexDirection: "column" }}>
					{leftDiagram}
				</div>

				{/* Right: Live Code Panel + 408 Rules Card */}
				<div
					style={{
						flex: 0.92,
						minWidth: 0,
						display: "flex",
						flexDirection: "column",
						gap: 10,
					}}
				>
					<CodePanel
						title={codeTitle}
						actorBadge={actorBadge}
						actorTone={bannerTone}
						lines={codeLines}
						activeLines={activeLines}
						highlightTone={bannerTone === "rose" ? "rose" : bannerTone === "amber" ? "amber" : "indigo"}
					/>

					{/* 408 PV Design Rules Summary Card */}
					<div
						style={{
							height: 122,
							flexShrink: 0,
							background: THEME.card,
							border: `1px solid ${THEME.border}`,
							borderRadius: 12,
							padding: "8px 12px",
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
						}}
					>
						<div style={{ fontSize: 11.5, fontWeight: 800, color: THEME.indigoDark }}>
							408 PV 设计四大铁律速查
						</div>
						<div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
							{DESIGN_RULES.map((r) => {
								const active = r.id === activeRuleIdx;
								return (
									<div
										key={r.id}
										style={{
											display: "flex",
											alignItems: "center",
											gap: 6,
											padding: "2px 6px",
											borderRadius: 5,
											background: active ? THEME.indigoBg : "transparent",
										}}
									>
										<span
											style={{
												fontSize: 10,
												fontWeight: 700,
												fontFamily: FONT_MONO,
												color: active ? "#FFFFFF" : THEME.indigoDark,
												background: active ? THEME.indigo : THEME.cardAlt,
												padding: "0px 5px",
												borderRadius: 4,
												flexShrink: 0,
												width: 40,
												textAlign: "center",
											}}
										>
											{r.tag}
										</span>
										<span
											style={{
												fontSize: 10.8,
												color: active ? THEME.textPrimary : THEME.textSecondary,
												fontWeight: active ? 600 : 400,
												whiteSpace: "nowrap",
												overflow: "hidden",
												textOverflow: "ellipsis",
											}}
										>
											{r.text}
										</span>
									</div>
								);
							})}
						</div>
					</div>
				</div>
			</div>

			{/* ==================== BAND 4: BOTTOM 408 MNEMONIC FOOTER ==================== */}
			<div
				style={{
					height: 34,
					flexShrink: 0,
					background: THEME.cardAlt,
					border: `1px solid ${THEME.border}`,
					borderRadius: 8,
					padding: "0 14px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<span style={{ fontSize: 11.5, fontWeight: 700, color: THEME.indigoDark }}>
					408 PV 口诀：同步 P 在前、互斥 P 在后；V 操作顺序无所谓，成对出现防死锁
				</span>
				<span style={{ fontFamily: FONT_MONO, fontSize: 11, fontWeight: 600, color: THEME.textMuted }}>
					Aqua Blog · 408 PV Synchronization
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default OsPvSyncLesson;
