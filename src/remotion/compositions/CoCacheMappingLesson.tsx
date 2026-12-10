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
export const DURATION_IN_FRAMES = 1470;

export interface CoCacheMappingLessonProps extends Record<string, unknown> {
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
// 5 CHAPTERS — 1470 FRAMES TOTAL (49.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "addr-split",
		num: "01",
		label: "01 地址拆分与三种映射总览",
		frame: 0,
		duration: 270,
		description:
			"16位主存地址 (64KB)，块大小 64B (6b Offset)，Cache 共 8 行 (512B 数据)：按相联度不同拆分为三种结构",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "16b 地址 = Tag + Index + Offset(6b)  ·  主存 1024 块 → Cache 8 行",
		mnemonic:
			"块大小 64B = 2⁶B ⇒ 低 6 位固定为块内偏移 Offset；高 10 位主存块号按映射方式再拆为 Tag 与 Index",
	},
	{
		id: "direct-mapped",
		num: "02",
		label: "02 直接映射（冲突抖动演示）",
		frame: 270,
		duration: 300,
		description:
			"直接映射行号 = 块号 mod 8：访问序列 0→8→0→8 全部落入 Line 0，其余 7 行空闲仍反复淘汰（抖动）",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "Tag (7b) | Line (3b) | Offset (6b)  ·  Line = Block mod 8",
		mnemonic:
			"直接映射仅需 1 个 7b 比较器、速度最快，但同余块死锁同一行，极易发生冲突抖动 (Thrashing)",
	},
	{
		id: "fully-assoc",
		num: "03",
		label: "03 全相联映射（并行比较器）",
		frame: 570,
		duration: 270,
		description:
			"无 Index 位，主存块可放入任意行：块 0 与块 8 共存于 Line 0/1，查找时 8 个 10b 比较器并行比对",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "Tag (10b) | Offset (6b)  ·  8 × 10b 并行比较器 + OR 门",
		mnemonic:
			"全相联彻底消除冲突缺失、空间利用率最高，但 Tag 最长且需 8 路并行 CAM 比较器，成本功耗极高",
	},
	{
		id: "two-way-lru",
		num: "04",
		label: "04 2路组相联与 LRU 替换",
		frame: 840,
		duration: 360,
		description:
			"4 组 × 2 路：块 0(脏) 与块 8 共存于 Set 0；块 4 到达时按 LRU 淘汰最久未用的块 0，并触发脏块写回主存",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "Tag (8b) | Set (2b) | Offset (6b)  ·  Set = Block mod 4",
		mnemonic:
			"组相联折中成本与命中率：2 个 8b 比较器并行查同组两路；替换时若 Dirty=1，必须先写回主存再装入新块",
	},
	{
		id: "capacity-408",
		num: "05",
		label: "05 Cache 总容量计算与 408 考点",
		frame: 1200,
		duration: 270,
		description:
			"408 高频真题：Cache 总位数 = 行数 × (数据位 + Tag + 有效位 V + 脏位 D + LRU 位)，注意区分标称容量",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "总容量 = 8 × (512b + Tag + V[1b] + D[1b] + LRU)",
		mnemonic:
			"408 必考坑：回写法加 1b 脏位、全写法不加；直接映射无替换位；标称容量 512B 仅指数据区不含控制位",
	},
];

// ============================================================================
// HELPER UTILITIES
// ============================================================================
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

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

// ============================================================================
// SHARED UI ATOMS
// ============================================================================
const BitSegment: React.FC<{
	label: string;
	bits: string;
	sub?: string;
	widthPct: number;
	color: string;
	bg: string;
	highlight?: boolean;
	height?: number;
}> = ({
	label,
	bits,
	sub,
	widthPct,
	color,
	bg,
	highlight = false,
	height = 46,
}) => (
	<div
		style={{
			width: `${widthPct}%`,
			height,
			background: bg,
			border: `${highlight ? 2.5 : 1.5}px solid ${color}`,
			borderRadius: 8,
			display: "flex",
			flexDirection: "column",
			alignItems: "center",
			justifyContent: "center",
			boxShadow: highlight ? `0 0 0 3px ${color}25` : "none",
			padding: "0 4px",
			boxSizing: "border-box",
		}}
	>
		<div
			style={{
				fontSize: 12,
				fontWeight: 700,
				color,
				fontFamily: FONT_MONO,
				lineHeight: 1.15,
				whiteSpace: "nowrap",
			}}
		>
			{label} ({bits})
		</div>
		{sub ? (
			<div
				style={{
					fontSize: 10.5,
					fontWeight: 600,
					color: C.textSecondary,
					fontFamily: FONT_MONO,
					lineHeight: 1.15,
					marginTop: 2,
				}}
			>
				{sub}
			</div>
		) : null}
	</div>
);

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
			padding: "2px 8px",
			borderRadius: 6,
			fontSize: 11,
			fontWeight: 700,
			color,
			background: bg,
			border: `1px solid ${color}40`,
			fontFamily: mono ? FONT_MONO : FONT_SANS,
			whiteSpace: "nowrap",
		}}
	>
		{text}
	</span>
);

// ============================================================================
// CHAPTER 01: ADDRESS SPLIT & THREE MAPPING OVERVIEW (0 - 270)
// ============================================================================
const Chapter01Overview: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const { fps } = useVideoConfig();

	const headerPop = spring({
		frame: localFrame,
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const row1In = fadeProgress(localFrame, 30, 22);
	const row2In = fadeProgress(localFrame, 85, 22);
	const row3In = fadeProgress(localFrame, 140, 22);
	const tradeIn = fadeProgress(localFrame, 195, 24);

	// Highlight cycle across the 3 modes
	const activeRow =
		localFrame < 85 ? 0 : localFrame < 140 ? 1 : localFrame < 195 ? 2 : -1;

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE: Animated 16-bit Address Split */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "16px 20px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				{/* Top: Unified 16-bit Main Memory Address */}
				<div
					style={{
						opacity: clamp01(headerPop),
						transform: `translateY(${(1 - clamp01(headerPop)) * 12}px)`,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 8,
						}}
					>
						<div
							style={{
								fontSize: 14,
								fontWeight: 800,
								color: C.textPrimary,
								display: "flex",
								alignItems: "center",
								gap: 8,
							}}
						>
							<Badge text="基准架构" color={C.indigo} bg={C.indigoBg} />
							16 位主存物理地址拆分（按字节编址）
						</div>
						<span
							style={{
								fontSize: 12,
								fontFamily: FONT_MONO,
								color: C.textSecondary,
								fontWeight: 600,
							}}
						>
							bits [15 : 0] · 2¹⁶ = 64 KB
						</span>
					</div>

					<div style={{ display: "flex", gap: 6, width: "100%" }}>
						<BitSegment
							label="主存块号 Block Num"
							bits="10b"
							sub="bits 15..6 · 共 2¹⁰ = 1024 块"
							widthPct={62.5}
							color={C.indigo}
							bg={C.indigoBg}
							height={50}
						/>
						<BitSegment
							label="块内偏移 Offset"
							bits="6b"
							sub="bits 5..0 · 2⁶ = 64 B"
							widthPct={37.5}
							color={C.amber}
							bg={C.amberBg}
							height={50}
						/>
					</div>
				</div>

				{/* Connector Arrows */}
				<div
					style={{
						display: "flex",
						justifyContent: "center",
						alignItems: "center",
						gap: 12,
						fontSize: 11.5,
						color: C.textMuted,
						fontWeight: 600,
						margin: "2px 0",
					}}
				>
					<span>▼ 高 10 位主存块号按 Cache 组织方式（共 8 行）重新划分 ▼</span>
				</div>

				{/* Three Mapping Rows */}
				<div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
					{/* Mode 1: Direct Mapped */}
					<div
						style={{
							opacity: row1In,
							transform: `translateX(${(1 - row1In) * -18}px)`,
							background: C.bg,
							border: `1.5px solid ${activeRow === 0 ? C.rose : C.border}`,
							borderRadius: 10,
							padding: "10px 14px",
							boxShadow:
								activeRow === 0 ? `0 4px 14px ${C.rose}1A` : "none",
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
								<Badge text="① 直接映射" color={C.rose} bg={C.roseBg} />
								<span
									style={{
										fontSize: 12.5,
										fontWeight: 700,
										color: C.textPrimary,
									}}
								>
									8 行 = 2³ ⇒ 3 位行号
								</span>
							</div>
							<span
								style={{
									fontSize: 11.5,
									fontFamily: FONT_MONO,
									color: C.rose,
									fontWeight: 700,
								}}
							>
								1 个 7b 比较器 · Line = Block mod 8
							</span>
						</div>
						<div style={{ display: "flex", gap: 5 }}>
							<BitSegment
								label="Tag"
								bits="7b"
								sub="15..9"
								widthPct={43.75}
								color={C.rose}
								bg={C.roseBg}
								highlight={activeRow === 0}
								height={42}
							/>
							<BitSegment
								label="Line Index"
								bits="3b"
								sub="8..6"
								widthPct={18.75}
								color={C.indigo}
								bg={C.indigoBg}
								highlight={activeRow === 0}
								height={42}
							/>
							<BitSegment
								label="Offset"
								bits="6b"
								sub="5..0"
								widthPct={37.5}
								color={C.amber}
								bg={C.amberBg}
								height={42}
							/>
						</div>
					</div>

					{/* Mode 2: 2-Way Set Associative */}
					<div
						style={{
							opacity: row2In,
							transform: `translateX(${(1 - row2In) * -18}px)`,
							background: C.bg,
							border: `1.5px solid ${activeRow === 1 ? C.emerald : C.border}`,
							borderRadius: 10,
							padding: "10px 14px",
							boxShadow:
								activeRow === 1 ? `0 4px 14px ${C.emerald}1A` : "none",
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
								<Badge
									text="② 2路组相联"
									color={C.emerald}
									bg={C.emeraldBg}
								/>
								<span
									style={{
										fontSize: 12.5,
										fontWeight: 700,
										color: C.textPrimary,
									}}
								>
									8 行 ÷ 2 路 = 4 组 (2²) ⇒ 2 位组号
								</span>
							</div>
							<span
								style={{
									fontSize: 11.5,
									fontFamily: FONT_MONO,
									color: C.emerald,
									fontWeight: 700,
								}}
							>
								2 个 8b 比较器 · Set = Block mod 4
							</span>
						</div>
						<div style={{ display: "flex", gap: 5 }}>
							<BitSegment
								label="Tag"
								bits="8b"
								sub="15..8"
								widthPct={50}
								color={C.emerald}
								bg={C.emeraldBg}
								highlight={activeRow === 1}
								height={42}
							/>
							<BitSegment
								label="Set"
								bits="2b"
								sub="7..6"
								widthPct={12.5}
								color={C.indigo}
								bg={C.indigoBg}
								highlight={activeRow === 1}
								height={42}
							/>
							<BitSegment
								label="Offset"
								bits="6b"
								sub="5..0"
								widthPct={37.5}
								color={C.amber}
								bg={C.amberBg}
								height={42}
							/>
						</div>
					</div>

					{/* Mode 3: Fully Associative */}
					<div
						style={{
							opacity: row3In,
							transform: `translateX(${(1 - row3In) * -18}px)`,
							background: C.bg,
							border: `1.5px solid ${activeRow === 2 ? C.sky : C.border}`,
							borderRadius: 10,
							padding: "10px 14px",
							boxShadow: activeRow === 2 ? `0 4px 14px ${C.sky}1A` : "none",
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
								<Badge text="③ 全相联映射" color={C.sky} bg={C.skyBg} />
								<span
									style={{
										fontSize: 12.5,
										fontWeight: 700,
										color: C.textPrimary,
									}}
								>
									1 组 × 8 路 ⇒ 无 Index 位，块号全作 Tag
								</span>
							</div>
							<span
								style={{
									fontSize: 11.5,
									fontFamily: FONT_MONO,
									color: C.sky,
									fontWeight: 700,
								}}
							>
								8 个 10b 并行比较器 · 任意行存放
							</span>
						</div>
						<div style={{ display: "flex", gap: 5 }}>
							<BitSegment
								label="Tag (完整主存块号)"
								bits="10b"
								sub="15..6"
								widthPct={62.5}
								color={C.sky}
								bg={C.skyBg}
								highlight={activeRow === 2}
								height={42}
							/>
							<BitSegment
								label="Offset"
								bits="6b"
								sub="5..0"
								widthPct={37.5}
								color={C.amber}
								bg={C.amberBg}
								height={42}
							/>
						</div>
					</div>
				</div>

				{/* Spectrum Bar */}
				<div
					style={{
						opacity: tradeIn,
						background: C.cardAlt,
						borderRadius: 8,
						padding: "8px 14px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						fontSize: 12,
						fontWeight: 700,
					}}
				>
					<span style={{ color: C.rose }}>← 硬件最简 / 冲突率高 (1路)</span>
					<span style={{ color: C.emerald }}>相联度 k 增大 · 折中平衡 (2路)</span>
					<span style={{ color: C.sky }}>零冲突 / 硬件最贵 (8路) →</span>
				</div>
			</div>

			{/* RIGHT PANEL: Architecture Specs & Comparison Matrix */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				{/* System Parameters Card */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 10,
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
						}}
					>
						<span>本课统一硬件参数</span>
						<Badge text="408 标准模型" color={C.indigo} bg={C.indigoBg} />
					</div>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 8,
						}}
					>
						{[
							{ k: "主存地址 / 容量", v: "16 bit / 64 KB", c: C.indigo },
							{ k: "主存块 = Cache 行", v: "64 B (Offset 6b)", c: C.amber },
							{ k: "主存总块数", v: "1024 块 (2¹⁰)", c: C.sky },
							{ k: "Cache 行数 / 数据", v: "8 行 / 512 B", c: C.emerald },
						].map((item) => (
							<div
								key={item.k}
								style={{
									background: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 8,
									padding: "8px 10px",
								}}
							>
								<div
									style={{
										fontSize: 11,
										color: C.textMuted,
										fontWeight: 600,
									}}
								>
									{item.k}
								</div>
								<div
									style={{
										fontSize: 13,
										fontWeight: 800,
										color: item.c,
										fontFamily: FONT_MONO,
										marginTop: 2,
									}}
								>
									{item.v}
								</div>
							</div>
						))}
					</div>
				</div>

				{/* Comparison Table */}
				<div
					style={{
						flex: 1,
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 8,
						}}
					>
						三种映射核心参数对比
					</div>
					<table
						style={{
							width: "100%",
							borderCollapse: "collapse",
							fontSize: 12,
							fontFamily: FONT_MONO,
						}}
					>
						<thead>
							<tr
								style={{
									background: C.cardAlt,
									color: C.textSecondary,
									textAlign: "left",
								}}
							>
								<th style={{ padding: "7px 8px", borderRadius: "6px 0 0 6px" }}>
									映射方式
								</th>
								<th style={{ padding: "7px 6px" }}>Tag</th>
								<th style={{ padding: "7px 6px" }}>Idx</th>
								<th style={{ padding: "7px 6px" }}>比较器</th>
								<th
									style={{ padding: "7px 8px", borderRadius: "0 6px 6px 0" }}
								>
									替换算法
								</th>
							</tr>
						</thead>
						<tbody>
							{[
								{
									name: "直接映射",
									tag: "7b",
									idx: "3b",
									cmp: "1×7b",
									rep: "无需",
									c: C.rose,
									hi: activeRow === 0,
								},
								{
									name: "2路组相联",
									tag: "8b",
									idx: "2b",
									cmp: "2×8b",
									rep: "组内LRU",
									c: C.emerald,
									hi: activeRow === 1,
								},
								{
									name: "全相联",
									tag: "10b",
									idx: "0b",
									cmp: "8×10b",
									rep: "全局LRU",
									c: C.sky,
									hi: activeRow === 2,
								},
							].map((row) => (
								<tr
									key={row.name}
									style={{
										background: row.hi ? `${row.c}12` : C.bg,
										borderBottom: `1px solid ${C.border}`,
									}}
								>
									<td
										style={{
											padding: "9px 8px",
											fontWeight: 800,
											color: row.c,
											fontFamily: FONT_SANS,
										}}
									>
										{row.name}
									</td>
									<td style={{ padding: "9px 6px", fontWeight: 700 }}>
										{row.tag}
									</td>
									<td style={{ padding: "9px 6px", fontWeight: 700 }}>
										{row.idx}
									</td>
									<td style={{ padding: "9px 6px", fontWeight: 700 }}>
										{row.cmp}
									</td>
									<td
										style={{
											padding: "9px 8px",
											fontFamily: FONT_SANS,
											fontWeight: 600,
											color: C.textSecondary,
										}}
									>
										{row.rep}
									</td>
								</tr>
							))}
						</tbody>
					</table>

					<div
						style={{
							marginTop: 10,
							background: C.indigoBg,
							border: `1px solid ${C.indigo}40`,
							borderRadius: 8,
							padding: "9px 12px",
							fontSize: 12,
							color: C.indigoDark,
							fontWeight: 600,
							lineHeight: 1.5,
						}}
					>
						核心规律：相联度每翻倍 (1→2→8)，组数减半，Index 少 1 位，Tag 多 1
						位；<strong>Tag + Index = 10 位</strong> 始终恒定！
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 02: DIRECT MAPPED & THRASHING DEMO (270 - 570, duration 300)
// ============================================================================
interface DirectStep {
	idx: number;
	block: number;
	tagHex: string;
	tagBin: string;
	lineBin: string;
	prevBlock: number | null;
	status: string;
	detail: string;
}

const DIRECT_STEPS: DirectStep[] = [
	{
		idx: 0,
		block: 0,
		tagHex: "0x00",
		tagBin: "0000000",
		lineBin: "000",
		prevBlock: null,
		status: "冷缺失 (Cold Miss)",
		detail: "Line 0 有效位 V=0 → 装入主存块 0",
	},
	{
		idx: 1,
		block: 8,
		tagHex: "0x01",
		tagBin: "0000001",
		lineBin: "000",
		prevBlock: 0,
		status: "冲突缺失 (Conflict)",
		detail: "8 mod 8 = 0！Tag 0x01≠0x00 → 淘汰块 0，装入块 8",
	},
	{
		idx: 2,
		block: 0,
		tagHex: "0x00",
		tagBin: "0000000",
		lineBin: "000",
		prevBlock: 8,
		status: "冲突缺失 (Thrash!)",
		detail: "0 mod 8 = 0！Tag 0x00≠0x01 → 淘汰块 8，装回块 0",
	},
	{
		idx: 3,
		block: 8,
		tagHex: "0x01",
		tagBin: "0000001",
		lineBin: "000",
		prevBlock: 0,
		status: "冲突缺失 (Thrash!)",
		detail: "再次冲突淘汰块 0！Lines 1~7 全空却命中率 0%",
	},
];

const Chapter02DirectMapped: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const stepDuration = 75;
	const stepIdx = Math.min(3, Math.floor(localFrame / stepDuration));
	const stepFrame = localFrame - stepIdx * stepDuration;
	const step = DIRECT_STEPS[stepIdx];

	// Animation phases within each 75-frame step:
	// 0..22: Address decode & compare
	// 22..45: Miss flash / Evict previous
	// 45..68: Flying block lands in Line 0
	const compareP = fadeProgress(stepFrame, 6, 16);
	const missFlash =
		stepFrame >= 22 && stepFrame < 48
			? Math.sin(((stepFrame - 22) / 26) * Math.PI)
			: 0;
	const flyP = interpolate(stepFrame, [38, 62], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
	const loaded = stepFrame >= 56;

	const line0Block = loaded ? step.block : step.prevBlock;
	const line0Tag =
		line0Block === null ? "---" : line0Block === 0 ? "0x00" : "0x01";
	const line0Valid = line0Block !== null ? 1 : 0;

	const missesSoFar = stepIdx + (stepFrame >= 24 ? 1 : 0);

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE: Address Split + 1 Comparator + 8-Line Cache */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					position: "relative",
					boxSizing: "border-box",
				}}
			>
				{/* Address Split Bar */}
				<div>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: 6,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Badge
								text={`访问 #${stepIdx + 1}`}
								color={C.rose}
								bg={C.roseBg}
								mono
							/>
							<span
								style={{
									fontSize: 13.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								CPU 请求主存块 Block {step.block}
							</span>
						</div>
						<span
							style={{
								fontSize: 12,
								fontFamily: FONT_MONO,
								color: C.textSecondary,
								fontWeight: 700,
							}}
						>
							{step.block} mod 8 = Line 0 (000₂)
						</span>
					</div>

					<div style={{ display: "flex", gap: 5 }}>
						<BitSegment
							label={`Tag = ${step.tagHex}`}
							bits="7b"
							sub={step.tagBin}
							widthPct={43.75}
							color={C.rose}
							bg={C.roseBg}
							highlight
							height={44}
						/>
						<BitSegment
							label="Line = 0"
							bits="3b"
							sub={step.lineBin}
							widthPct={18.75}
							color={C.indigo}
							bg={C.indigoBg}
							highlight
							height={44}
						/>
						<BitSegment
							label="Offset"
							bits="6b"
							sub="000000"
							widthPct={37.5}
							color={C.amber}
							bg={C.amberBg}
							height={44}
						/>
					</div>
				</div>

				{/* Middle: Comparator & Flying Block Lane */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						background: C.bg,
						border: `1.5px solid ${missFlash > 0.2 ? C.rose : C.border}`,
						borderRadius: 10,
						padding: "10px 14px",
						position: "relative",
						boxShadow:
							missFlash > 0.2 ? `0 0 0 3px ${C.rose}25` : "none",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
						<div
							style={{
								background: C.indigoBg,
								border: `1.5px solid ${C.indigo}`,
								borderRadius: 8,
								padding: "6px 10px",
								fontFamily: FONT_MONO,
								fontSize: 11.5,
								fontWeight: 700,
								color: C.indigoDark,
							}}
						>
							译码器 → 定位 Line 0
						</div>
						<span style={{ color: C.textMuted, fontWeight: 800 }}>→</span>
						<div
							style={{
								background: missFlash > 0.2 ? C.roseBg : C.cardAlt,
								border: `1.5px solid ${missFlash > 0.2 ? C.rose : C.borderStrong}`,
								borderRadius: 8,
								padding: "6px 12px",
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 800,
								color: missFlash > 0.2 ? C.rose : C.textPrimary,
								opacity: 0.3 + 0.7 * compareP,
							}}
						>
							1× 7b 比较器: {step.tagHex} == {line0Tag} ?{" "}
							{stepFrame >= 22 ? "✗ MISS" : "..."}
						</div>
					</div>

					{/* Flying Block Indicator */}
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 8,
							opacity: flyP > 0 && !loaded ? 1 : 0.85,
						}}
					>
						<div
							style={{
								padding: "5px 10px",
								borderRadius: 7,
								background: step.block === 0 ? C.indigo : C.amber,
								color: "#FFFFFF",
								fontSize: 11.5,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								transform: `translateY(${flyP * 28}px)`,
								boxShadow: "0 4px 10px rgba(15,23,42,0.18)",
							}}
						>
							主存 Block {step.block} ↓
						</div>
					</div>
				</div>

				{/* Bottom: 8-Line Cache Table */}
				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${C.border}`,
						borderRadius: 10,
						padding: "10px 12px",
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
						<span
							style={{
								fontSize: 12.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							Direct-Mapped Cache（共 8 行，每行 64 B）
						</span>
						<Badge
							text="Lines 1~7 全程空闲 (V=0)"
							color={C.amber}
							bg={C.amberBg}
						/>
					</div>

					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 6,
						}}
					>
						{Array.from({ length: 8 }).map((_, i) => {
							const isLine0 = i === 0;
							let borderCol: string = C.border;
							let bgCol: string = C.card;
							if (isLine0) {
								borderCol = missFlash > 0.2 ? C.rose : C.indigo;
								bgCol =
									missFlash > 0.2
										? C.roseBg
										: line0Block === 0
											? C.indigoBg
											: line0Block === 8
												? C.amberBg
												: C.card;
							}
							return (
								<div
									key={i}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "6px 10px",
										borderRadius: 7,
										border: `1.5px solid ${borderCol}`,
										background: bgCol,
										fontFamily: FONT_MONO,
										fontSize: 11.5,
									}}
								>
									<span
										style={{
											fontWeight: 800,
											color: isLine0 ? C.textPrimary : C.textMuted,
										}}
									>
										Line {i} ({i.toString(2).padStart(3, "0")})
									</span>
									<span
										style={{
											color: isLine0 ? C.indigoDark : C.textMuted,
											fontWeight: 700,
										}}
									>
										V={isLine0 ? line0Valid : 0}
									</span>
									<span
										style={{
											color: isLine0 ? C.textPrimary : C.textMuted,
											fontWeight: 700,
										}}
									>
										Tag:{isLine0 ? line0Tag : "--"}
									</span>
									<span
										style={{
											fontWeight: 800,
											color: isLine0
												? line0Block === 0
													? C.indigo
													: line0Block === 8
														? C.amber
														: C.textMuted
												: C.textMuted,
										}}
									>
										{isLine0 && line0Block !== null
											? `Block ${line0Block}`
											: "Empty"}
									</span>
								</div>
							);
						})}
					</div>
				</div>
			</div>

			{/* RIGHT PANEL: Thrashing Trace & Stats */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				{/* Live Hit/Miss Stats */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 10,
							display: "flex",
							justifyContent: "space-between",
						}}
					>
						<span>实时命中统计</span>
						<Badge text="抖动警报 Thrashing" color={C.rose} bg={C.roseBg} />
					</div>
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr 1fr",
							gap: 8,
						}}
					>
						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 8,
								padding: "8px 10px",
								textAlign: "center",
							}}
						>
							<div style={{ fontSize: 11, color: C.textMuted }}>命中 Hits</div>
							<div
								style={{
									fontSize: 22,
									fontWeight: 800,
									color: C.emerald,
									fontFamily: FONT_MONO,
								}}
							>
								0
							</div>
						</div>
						<div
							style={{
								background: C.roseBg,
								border: `1px solid ${C.rose}50`,
								borderRadius: 8,
								padding: "8px 10px",
								textAlign: "center",
							}}
						>
							<div style={{ fontSize: 11, color: C.rose }}>缺失 Misses</div>
							<div
								style={{
									fontSize: 22,
									fontWeight: 800,
									color: C.rose,
									fontFamily: FONT_MONO,
								}}
							>
								{missesSoFar}
							</div>
						</div>
						<div
							style={{
								background: C.bg,
								border: `1px solid ${C.border}`,
								borderRadius: 8,
								padding: "8px 10px",
								textAlign: "center",
							}}
						>
							<div style={{ fontSize: 11, color: C.textMuted }}>命中率</div>
							<div
								style={{
									fontSize: 22,
									fontWeight: 800,
									color: C.rose,
									fontFamily: FONT_MONO,
								}}
							>
								0%
							</div>
						</div>
					</div>
				</div>

				{/* Access Trace Log */}
				<div
					style={{
						flex: 1,
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 8,
						}}
					>
						访问序列追踪：0 → 8 → 0 → 8
					</div>
					<div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
						{DIRECT_STEPS.map((s, idx) => {
							const reached = idx <= stepIdx;
							const current = idx === stepIdx;
							let borderCol: string = C.border;
							let bgCol: string = C.bg;
							if (current) {
								borderCol = C.rose;
								bgCol = C.roseBg;
							} else if (reached) {
								bgCol = C.cardAlt;
							}
							return (
								<div
									key={idx}
									style={{
										opacity: reached ? 1 : 0.38,
										border: `1.5px solid ${borderCol}`,
										background: bgCol,
										borderRadius: 8,
										padding: "7px 10px",
									}}
								>
									<div
										style={{
											display: "flex",
											justifyContent: "space-between",
											alignItems: "center",
										}}
									>
										<span
											style={{
												fontSize: 12,
												fontWeight: 800,
												color: C.textPrimary,
												fontFamily: FONT_MONO,
											}}
										>
											#{idx + 1} Block {s.block} (Tag {s.tagHex}, L0)
										</span>
										<Badge
											text={s.status}
											color={C.rose}
											bg={C.bg}
										/>
									</div>
									<div
										style={{
											fontSize: 11.5,
											color: C.textSecondary,
											marginTop: 3,
										}}
									>
										{s.detail}
									</div>
								</div>
							);
						})}
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 03: FULLY ASSOCIATIVE & 8 PARALLEL COMPARATORS (570 - 840, dur 270)
// ============================================================================
const Chapter03FullyAssoc: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	// Sub-phases:
	// 0..85: Load Block 0 -> Line 0, Block 8 -> Line 1 (no conflict!)
	// 85..185: CPU queries Block 8 (Tag 0x008) -> Broadcast to all 8 comparators in parallel
	// 185..270: CMP 1 matches (HIT!) -> OR gate fires -> Return data
	const phase = localFrame < 85 ? 0 : localFrame < 185 ? 1 : 2;
	const loadB8 = localFrame >= 40;
	const broadcastP = fadeProgress(localFrame, 92, 26);
	const hitGlow = phase === 2 ? fadeProgress(localFrame, 185, 18) : 0;

	const lines = [
		{ idx: 0, v: 1, tag: "0x000", block: "Block 0" },
		{ idx: 1, v: loadB8 ? 1 : 0, tag: loadB8 ? "0x008" : "---", block: loadB8 ? "Block 8" : "Empty" },
		{ idx: 2, v: 0, tag: "---", block: "Empty" },
		{ idx: 3, v: 0, tag: "---", block: "Empty" },
		{ idx: 4, v: 0, tag: "---", block: "Empty" },
		{ idx: 5, v: 0, tag: "---", block: "Empty" },
		{ idx: 6, v: 0, tag: "---", block: "Empty" },
		{ idx: 7, v: 0, tag: "---", block: "Empty" },
	];

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE: 10-bit Tag Broadcast + 8 Parallel Comparators */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				{/* Address Bar */}
				<div>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: 6,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Badge
								text={
									phase === 0
										? "阶段 1：自由放置"
										: phase === 1
											? "阶段 2：并行广播"
											: "阶段 3：并行命中！"
								}
								color={phase === 2 ? C.emerald : C.sky}
								bg={phase === 2 ? C.emeraldBg : C.skyBg}
							/>
							<span
								style={{
									fontSize: 13.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								{phase === 0
									? "Block 0 → Line 0，Block 8 → Line 1（零冲突共存）"
									: "CPU 查找 Block 8 (Tag = 0x008) → 8 路比较器同时比对"}
							</span>
						</div>
					</div>

					<div style={{ display: "flex", gap: 5 }}>
						<BitSegment
							label={phase === 0 ? "Tag = 0x000 / 0x008" : "Tag = 0x008"}
							bits="10b"
							sub={phase === 0 ? "任意空闲行均可存放" : "0000001000₂ (广播至 8 个比较器)"}
							widthPct={62.5}
							color={C.sky}
							bg={C.skyBg}
							highlight
							height={44}
						/>
						<BitSegment
							label="Offset"
							bits="6b"
							sub="5..0 (块内偏移)"
							widthPct={37.5}
							color={C.amber}
							bg={C.amberBg}
							height={44}
						/>
					</div>
				</div>

				{/* 8 Parallel Comparators + Cache Lines Grid */}
				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${C.border}`,
						borderRadius: 10,
						padding: "10px 14px",
					}}
				>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: 8,
						}}
					>
						<span
							style={{
								fontSize: 12.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							8 × 10-bit CAM 并行比较器阵列（全相联相联存储器）
						</span>
						<Badge
							text={phase === 2 ? "OR 门输出: HIT = 1" : "8 路同时比较"}
							color={phase === 2 ? C.emerald : C.sky}
							bg={phase === 2 ? C.emeraldBg : C.skyBg}
							mono
						/>
					</div>

					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr",
							gap: 7,
						}}
					>
						{lines.map((ln) => {
							const isMatch = phase >= 1 && ln.idx === 1 && broadcastP > 0.6;
							const isChecked = phase >= 1 && broadcastP > 0.4;
							let rowBorder: string = C.border;
							let rowBg: string = C.card;
							if (isMatch && phase === 2) {
								rowBorder = C.emerald;
								rowBg = C.emeraldBg;
							} else if (ln.v === 1) {
								rowBorder = C.sky;
								rowBg = C.skyBg;
							}
							return (
								<div
									key={ln.idx}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										padding: "6px 10px",
										borderRadius: 8,
										border: `1.5px solid ${rowBorder}`,
										background: rowBg,
										fontFamily: FONT_MONO,
										fontSize: 11.5,
										boxShadow:
											isMatch && phase === 2
												? `0 0 0 3px ${C.emerald}28`
												: "none",
									}}
								>
									<span style={{ fontWeight: 800, color: C.textPrimary }}>
										L{ln.idx}
									</span>
									<span
										style={{
											color: ln.v ? C.sky : C.textMuted,
											fontWeight: 700,
										}}
									>
										V={ln.v}
									</span>
									<span style={{ fontWeight: 700, color: C.textPrimary }}>
										{ln.tag}
									</span>
									<span
										style={{
											padding: "2px 6px",
											borderRadius: 5,
											fontSize: 10.5,
											fontWeight: 800,
											background:
												isMatch && phase === 2
													? C.emerald
													: isChecked
														? C.cardAlt
														: C.bg,
											color:
												isMatch && phase === 2
													? "#FFFFFF"
													: isChecked
														? C.textSecondary
														: C.textMuted,
											border: `1px solid ${
												isMatch && phase === 2 ? C.emerald : C.borderStrong
											}`,
										}}
									>
										CMP{ln.idx}:{" "}
										{!isChecked
											? "--"
											: isMatch
												? "✓ 1"
												: "✗ 0"}
									</span>
									<span
										style={{
											fontWeight: 700,
											color: ln.v ? C.textPrimary : C.textMuted,
											minWidth: 52,
											textAlign: "right",
										}}
									>
										{ln.block}
									</span>
								</div>
							);
						})}
					</div>
				</div>

				{/* OR Gate Summary Bar */}
				<div
					style={{
						background: phase === 2 ? C.emeraldBg : C.cardAlt,
						border: `1.5px solid ${phase === 2 ? C.emerald : C.border}`,
						borderRadius: 9,
						padding: "8px 14px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						fontFamily: FONT_MONO,
						fontSize: 12,
						fontWeight: 700,
						color: phase === 2 ? C.emerald : C.textSecondary,
					}}
				>
					<span>
						Hit = (V₀∧CMP₀) ∨ (V₁∧CMP₁) ∨ … ∨ (V₇∧CMP₇)
					</span>
					<span style={{ opacity: phase === 2 ? hitGlow : 0.7 }}>
						{phase === 2
							? "→ Line 1 命中！读出 Block 8"
							: "等待并行比对输出..."}
					</span>
				</div>
			</div>

			{/* RIGHT PANEL: Trade-off & Hardware Cost */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 10,
							display: "flex",
							justifyContent: "space-between",
						}}
					>
						<span>全相联优缺点解剖</span>
						<Badge text="0 冲突缺失" color={C.emerald} bg={C.emeraldBg} />
					</div>

					<div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
						<div
							style={{
								background: C.emeraldBg,
								border: `1px solid ${C.emerald}40`,
								borderRadius: 8,
								padding: "9px 11px",
							}}
						>
							<div
								style={{
									fontSize: 12,
									fontWeight: 800,
									color: C.emerald,
								}}
							>
								✓ 优点：彻底消除冲突抖动
							</div>
							<div
								style={{
									fontSize: 11.5,
									color: C.textSecondary,
									marginTop: 2,
									lineHeight: 1.45,
								}}
							>
								Block 0 与 Block 8 无需抢占 Line 0，只要 Cache
								还有空闲行就不会发生淘汰，空间利用率 100%。
							</div>
						</div>

						<div
							style={{
								background: C.roseBg,
								border: `1px solid ${C.rose}40`,
								borderRadius: 8,
								padding: "9px 11px",
							}}
						>
							<div style={{ fontSize: 12, fontWeight: 800, color: C.rose }}>
								✗ 缺点：硬件代价与功耗极高
							</div>
							<div
								style={{
									fontSize: 11.5,
									color: C.textSecondary,
									marginTop: 2,
									lineHeight: 1.45,
								}}
							>
								需要 8 个 10-bit 并行比较器 (CAM) 与复杂全局 LRU
								电路；大容量 Cache (如数 MB) 无法承受。
							</div>
						</div>
					</div>
				</div>

				<div
					style={{
						flex: 1,
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div
						style={{
							fontSize: 13.5,
							fontWeight: 800,
							color: C.textPrimary,
						}}
					>
						408 典型应用场景
					</div>
					<div
						style={{
							background: C.bg,
							border: `1px solid ${C.border}`,
							borderRadius: 9,
							padding: "10px 12px",
							fontSize: 12,
							color: C.textSecondary,
							lineHeight: 1.6,
						}}
					>
						<div>
							• <strong style={{ color: C.sky }}>快表 TLB</strong>
							：条目少（16~128 项），常采用<strong>全相联</strong>或高相联度。
						</div>
						<div style={{ marginTop: 6 }}>
							• <strong style={{ color: C.indigo }}>L1/L2/L3 Cache</strong>
							：行数成千上万，全相联比较器面积过大 → 实际 CPU 普遍采用{" "}
							<strong>组相联映射</strong>！
						</div>
					</div>
					<div
						style={{
							background: C.skyBg,
							border: `1px solid ${C.sky}40`,
							borderRadius: 8,
							padding: "8px 12px",
							fontSize: 11.5,
							color: C.sky,
							fontWeight: 700,
							fontFamily: FONT_MONO,
						}}
					>
						比较器总位数：直接 7b vs 全相联 8×10b = 80b (11.4×)
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 04: 2-WAY SET ASSOCIATIVE + LRU & WRITE-BACK / DIRTY BIT (840 - 1200)
// ============================================================================
interface TwoWayStep {
	title: string;
	op: string;
	block: number;
	tagHex: string;
	tagBin: string;
	outcome: string;
	outcomeColor: string;
	outcomeBg: string;
	desc: string;
	way0: { v: number; d: number; lru: number; tag: string; block: string };
	way1: { v: number; d: number; lru: number; tag: string; block: string };
	writeBack: boolean;
}

const TWO_WAY_STEPS: TwoWayStep[] = [
	{
		title: "① 写 Block 0（缺失装入 + 置脏位 D=1）",
		op: "WRITE B0",
		block: 0,
		tagHex: "0x00",
		tagBin: "00000000",
		outcome: "MISS → 装入 Way 0",
		outcomeColor: C.amber,
		outcomeBg: C.amberBg,
		desc: "0 mod 4 = Set 0。装入 Way 0，回写法修改数据置 D=1，标记为最近使用 LRU=0。",
		way0: { v: 1, d: 1, lru: 0, tag: "0x00", block: "Block 0" },
		way1: { v: 0, d: 0, lru: 0, tag: "--", block: "Empty" },
		writeBack: false,
	},
	{
		title: "② 读 Block 8（装入 Way 1，与块 0 共存！）",
		op: "READ B8",
		block: 8,
		tagHex: "0x02",
		tagBin: "00000010",
		outcome: "MISS → 装入 Way 1",
		outcomeColor: C.sky,
		outcomeBg: C.skyBg,
		desc: "8 mod 4 = Set 0。Way 1 空闲，装入 Block 8 (LRU=0)，Way 0 老化为 LRU=1。零冲突共存！",
		way0: { v: 1, d: 1, lru: 1, tag: "0x00", block: "Block 0" },
		way1: { v: 1, d: 0, lru: 0, tag: "0x02", block: "Block 8" },
		writeBack: false,
	},
	{
		title: "③ 读 Block 8（Set 0 双路并行命中！）",
		op: "READ B8",
		block: 8,
		tagHex: "0x02",
		tagBin: "00000010",
		outcome: "HIT! (Way 1)",
		outcomeColor: C.emerald,
		outcomeBg: C.emeraldBg,
		desc: "2 个 8b 比较器并行比对 Set 0 两路：Way 1 匹配 Tag 0x02 命中！Way 0 仍为 LRU=1 (最久未用)。",
		way0: { v: 1, d: 1, lru: 1, tag: "0x00", block: "Block 0" },
		way1: { v: 1, d: 0, lru: 0, tag: "0x02", block: "Block 8" },
		writeBack: false,
	},
	{
		title: "④ 读 Block 4（LRU 淘汰块 0 + 脏块写回！）",
		op: "READ B4",
		block: 4,
		tagHex: "0x01",
		tagBin: "00000001",
		outcome: "EVICT + 写回主存",
		outcomeColor: C.rose,
		outcomeBg: C.roseBg,
		desc: "4 mod 4 = Set 0 已满！淘汰 LRU=1 的 Way 0 (Block 0)；因 D=1 必须先写回主存，再装入 Block 4。",
		way0: { v: 1, d: 0, lru: 0, tag: "0x01", block: "Block 4" },
		way1: { v: 1, d: 0, lru: 1, tag: "0x02", block: "Block 8" },
		writeBack: true,
	},
];

const Chapter04TwoWayLru: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const stepDuration = 90;
	const stepIdx = Math.min(3, Math.floor(localFrame / stepDuration));
	const stepFrame = localFrame - stepIdx * stepDuration;
	const step = TWO_WAY_STEPS[stepIdx];

	// In step 3 (eviction), show write-back animation in frames 18..52, then load Block 4 at frame >= 52
	const wbActive = step.writeBack && stepFrame >= 16 && stepFrame < 54;
	const postEvict = !step.writeBack || stepFrame >= 52;

	const displayWay0 = postEvict ? step.way0 : TWO_WAY_STEPS[2].way0;
	const displayWay1 = postEvict ? step.way1 : TWO_WAY_STEPS[2].way1;

	const wbPulse = wbActive
		? Math.sin(((stepFrame - 16) / 38) * Math.PI)
		: 0;

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE: Address Split + 2 Comparators + 4 Sets × 2 Ways Grid */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "14px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				{/* Address Split */}
				<div>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: 6,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Badge
								text={step.op}
								color={step.outcomeColor}
								bg={step.outcomeBg}
								mono
							/>
							<span
								style={{
									fontSize: 13.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								{step.title}
							</span>
						</div>
						<span
							style={{
								fontSize: 11.5,
								fontFamily: FONT_MONO,
								fontWeight: 700,
								color: C.indigo,
							}}
						>
							{step.block} mod 4 = Set 0 (00₂)
						</span>
					</div>

					<div style={{ display: "flex", gap: 5 }}>
						<BitSegment
							label={`Tag = ${step.tagHex}`}
							bits="8b"
							sub={step.tagBin}
							widthPct={50}
							color={C.emerald}
							bg={C.emeraldBg}
							highlight
							height={44}
						/>
						<BitSegment
							label="Set=0"
							bits="2b"
							sub="00"
							widthPct={12.5}
							color={C.indigo}
							bg={C.indigoBg}
							highlight
							height={44}
						/>
						<BitSegment
							label="Offset"
							bits="6b"
							sub="5..0"
							widthPct={37.5}
							color={C.amber}
							bg={C.amberBg}
							height={44}
						/>
					</div>
				</div>

				{/* 2 Parallel Comparators + Write-Back Banner */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 10,
						background: wbActive ? C.roseBg : C.bg,
						border: `1.5px solid ${wbActive ? C.rose : C.border}`,
						borderRadius: 10,
						padding: "8px 14px",
						boxShadow: wbActive ? `0 0 0 3px ${C.rose}25` : "none",
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<Badge
							text="2× 8b 比较器"
							color={C.emerald}
							bg={C.emeraldBg}
							mono
						/>
						<span
							style={{
								fontSize: 12,
								fontFamily: FONT_MONO,
								fontWeight: 700,
								color: C.textPrimary,
							}}
						>
							Way 0 ({displayWay0.tag}) | Way 1 ({displayWay1.tag})
						</span>
					</div>
					{wbActive ? (
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 6,
								color: C.rose,
								fontWeight: 800,
								fontSize: 12,
								transform: `scale(${1 + wbPulse * 0.04})`,
							}}
						>
							<span>⚠ D=1 脏块写回主存 (Block 0 → Main Memory)</span>
						</div>
					) : (
						<Badge
							text={step.outcome}
							color={step.outcomeColor}
							bg={step.outcomeBg}
							mono
						/>
					)}
				</div>

				{/* 4 Sets × 2 Ways Cache Matrix */}
				<div
					style={{
						background: C.bg,
						border: `1.5px solid ${C.border}`,
						borderRadius: 10,
						padding: "10px 12px",
						display: "flex",
						flexDirection: "column",
						gap: 7,
					}}
				>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
						}}
					>
						<span
							style={{
								fontSize: 12.5,
								fontWeight: 800,
								color: C.textPrimary,
							}}
						>
							2-Way Set Associative Cache（4 Sets × 2 Ways = 8 Lines）
						</span>
						<span
							style={{
								fontSize: 11,
								fontFamily: FONT_MONO,
								color: C.textMuted,
								fontWeight: 600,
							}}
						>
							LRU=0 最近用 (MRU) · LRU=1 最久未用 (待淘汰)
						</span>
					</div>

					{/* Set 0 (Active, Expanded) */}
					<div
						style={{
							border: `2px solid ${wbActive ? C.rose : C.emerald}`,
							background: wbActive ? `${C.rose}0A` : `${C.emerald}08`,
							borderRadius: 9,
							padding: "8px 10px",
						}}
					>
						<div
							style={{
								fontSize: 11.5,
								fontWeight: 800,
								color: wbActive ? C.rose : C.emerald,
								fontFamily: FONT_MONO,
								marginBottom: 6,
							}}
						>
							Set 0 (00₂) — 当前活动组
						</div>
						<div
							style={{
								display: "grid",
								gridTemplateColumns: "1fr 1fr",
								gap: 8,
							}}
						>
							{[
								{ label: "Way 0", data: displayWay0, isWay0: true },
								{ label: "Way 1", data: displayWay1, isWay0: false },
							].map((w) => {
								const isHitWay = stepIdx === 2 && !w.isWay0;
								const isEvictWay = wbActive && w.isWay0;
								let cardBorder: string = C.borderStrong;
								let cardBg: string = C.bg;
								if (isEvictWay) {
									cardBorder = C.rose;
									cardBg = C.roseBg;
								} else if (isHitWay) {
									cardBorder = C.emerald;
									cardBg = C.emeraldBg;
								} else if (w.data.v === 1) {
									cardBorder = C.indigo;
									cardBg = C.bg;
								}
								return (
									<div
										key={w.label}
										style={{
											border: `1.5px solid ${cardBorder}`,
											background: cardBg,
											borderRadius: 8,
											padding: "8px 10px",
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
											<span
												style={{
													fontSize: 12,
													fontWeight: 800,
													color: C.textPrimary,
													fontFamily: FONT_MONO,
												}}
											>
												{w.label} · {w.data.block}
											</span>
											<span
												style={{
													fontSize: 11.5,
													fontWeight: 800,
													fontFamily: FONT_MONO,
													color: C.indigoDark,
												}}
											>
												Tag:{w.data.tag}
											</span>
										</div>
										<div style={{ display: "flex", gap: 5 }}>
											<Badge
												text={`V=${w.data.v}`}
												color={w.data.v ? C.emerald : C.textMuted}
												bg={w.data.v ? C.emeraldBg : C.cardAlt}
												mono
											/>
											<Badge
												text={`D=${w.data.d}${w.data.d ? " 脏" : ""}`}
												color={w.data.d ? C.rose : C.textMuted}
												bg={w.data.d ? C.roseBg : C.cardAlt}
												mono
											/>
											<Badge
												text={
													w.data.v === 0
														? "LRU=-"
														: w.data.lru === 1
															? "LRU=1 旧"
															: "LRU=0 新"
												}
												color={
													w.data.v === 0
														? C.textMuted
														: w.data.lru === 1
															? C.amber
															: C.sky
												}
												bg={
													w.data.v === 0
														? C.cardAlt
														: w.data.lru === 1
															? C.amberBg
															: C.skyBg
												}
												mono
											/>
										</div>
									</div>
								);
							})}
						</div>
					</div>

					{/* Sets 1, 2, 3 (Compact Idle Rows) */}
					<div
						style={{
							display: "grid",
							gridTemplateColumns: "1fr 1fr 1fr",
							gap: 7,
						}}
					>
						{[1, 2, 3].map((s) => (
							<div
								key={s}
								style={{
									background: C.card,
									border: `1px solid ${C.border}`,
									borderRadius: 7,
									padding: "6px 10px",
									fontFamily: FONT_MONO,
									fontSize: 11,
									color: C.textMuted,
									display: "flex",
									justifyContent: "space-between",
								}}
							>
								<span style={{ fontWeight: 700 }}>
									Set {s} ({s.toString(2).padStart(2, "0")})
								</span>
								<span>Way 0/1: V=0</span>
							</div>
						))}
					</div>
				</div>
			</div>

			{/* RIGHT PANEL: 4-Step Trace & Bit Legend */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 11,
				}}
			>
				{/* Control Bits Legend */}
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "12px 15px",
					}}
				>
					<div
						style={{
							fontSize: 13,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 8,
						}}
					>
						控制位含义（每行元数据）
					</div>
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: 5,
							fontSize: 11.5,
							color: C.textSecondary,
						}}
					>
						<div>
							<Badge text="V (Valid)" color={C.emerald} bg={C.emeraldBg} mono />{" "}
							有效位：1=数据有效，0=冷启动空闲
						</div>
						<div>
							<Badge text="D (Dirty)" color={C.rose} bg={C.roseBg} mono />{" "}
							脏位（回写法）：1=已修改，淘汰前必写回主存
						</div>
						<div>
							<Badge text="LRU (1b)" color={C.amber} bg={C.amberBg} mono />{" "}
							替换位：0=最近访问，1=最久未用（优先淘汰）
						</div>
					</div>
				</div>

				{/* 4-Step Execution Log */}
				<div
					style={{
						flex: 1,
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "12px 15px",
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div
						style={{
							fontSize: 13,
							fontWeight: 800,
							color: C.textPrimary,
							marginBottom: 6,
						}}
					>
						Set 0 执行轨迹（共存 → 命中 → 淘汰写回）
					</div>
					<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
						{TWO_WAY_STEPS.map((s, idx) => {
							const active = idx === stepIdx;
							const reached = idx <= stepIdx;
							let bCol: string = C.border;
							let bgCol: string = C.bg;
							if (active) {
								bCol = s.outcomeColor;
								bgCol = s.outcomeBg;
							} else if (reached) {
								bgCol = C.cardAlt;
							}
							return (
								<div
									key={idx}
									style={{
										opacity: reached ? 1 : 0.36,
										border: `1.5px solid ${bCol}`,
										background: bgCol,
										borderRadius: 8,
										padding: "6px 9px",
									}}
								>
									<div
										style={{
											display: "flex",
											justifyContent: "space-between",
											alignItems: "center",
										}}
									>
										<span
											style={{
												fontSize: 11.5,
												fontWeight: 800,
												color: C.textPrimary,
												fontFamily: FONT_MONO,
											}}
										>
											{s.op} (Tag {s.tagHex})
										</span>
										<Badge
											text={s.outcome}
											color={s.outcomeColor}
											bg={C.bg}
										/>
									</div>
									<div
										style={{
											fontSize: 11,
											color: C.textSecondary,
											marginTop: 2,
											lineHeight: 1.38,
										}}
									>
										{s.desc}
									</div>
								</div>
							);
						})}
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// CHAPTER 05: TOTAL BIT CAPACITY CALCULATION & 408 EXAM POINTS (1200 - 1470)
// ============================================================================
const Chapter05Capacity: React.FC<{ localFrame: number }> = ({
	localFrame,
}) => {
	const bar1P = fadeProgress(localFrame, 15, 25);
	const bar2P = fadeProgress(localFrame, 55, 25);
	const bar3P = fadeProgress(localFrame, 95, 25);
	const tipsP = fadeProgress(localFrame, 140, 26);

	const rows = [
		{
			name: "直接映射 (1路)",
			tag: 7,
			v: 1,
			d: 1,
			lru: 0,
			ctrlPerLine: 9,
			totalPerLine: 521,
			totalBits: 4168,
			color: C.rose,
			bg: C.roseBg,
			prog: bar1P,
		},
		{
			name: "2路组相联 (4组×2路)",
			tag: 8,
			v: 1,
			d: 1,
			lru: 1,
			ctrlPerLine: 11,
			totalPerLine: 523,
			totalBits: 4184,
			color: C.emerald,
			bg: C.emeraldBg,
			prog: bar2P,
		},
		{
			name: "全相联 (8路)",
			tag: 10,
			v: 1,
			d: 1,
			lru: 3,
			ctrlPerLine: 15,
			totalPerLine: 527,
			totalBits: 4216,
			color: C.sky,
			bg: C.skyBg,
			prog: bar3P,
		},
	];

	return (
		<div style={{ display: "flex", gap: 14, width: "100%", height: "100%" }}>
			{/* LEFT STAGE: Bit-Level Breakdown of a Cache Line & Total Capacity */}
			<div
				style={{
					flex: "0 0 760px",
					background: C.card,
					border: `1.5px solid ${C.border}`,
					borderRadius: 14,
					padding: "15px 18px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					boxSizing: "border-box",
				}}
			>
				<div>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: 8,
						}}
					>
						<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Badge text="408 必考公式" color={C.amber} bg={C.amberBg} />
							<span
								style={{
									fontSize: 14,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								单行位宽构成与 Cache 总容量（写回法 + LRU）
							</span>
						</div>
						<span
							style={{
								fontSize: 12,
								fontFamily: FONT_MONO,
								color: C.textSecondary,
								fontWeight: 700,
							}}
						>
							数据区 = 8 × 64B × 8 = 4096 bits
						</span>
					</div>

					{/* Master Formula Banner */}
					<div
						style={{
							background: C.amberBg,
							border: `1.5px solid ${C.amber}`,
							borderRadius: 9,
							padding: "9px 14px",
							fontFamily: FONT_MONO,
							fontSize: 13,
							fontWeight: 800,
							color: C.textPrimary,
							textAlign: "center",
						}}
					>
						Cache 总位数 = 行数(8) × [ 数据位(512b) + Tag + Valid(1b) +
						Dirty(1b) + LRU ]
					</div>
				</div>

				{/* 3 Stacked Bit Breakdown Cards */}
				<div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
					{rows.map((r) => (
						<div
							key={r.name}
							style={{
								opacity: r.prog,
								transform: `translateY(${(1 - r.prog) * 14}px)`,
								background: C.bg,
								border: `1.5px solid ${r.color}70`,
								borderRadius: 10,
								padding: "10px 14px",
							}}
						>
							<div
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									marginBottom: 7,
								}}
							>
								<span
									style={{
										fontSize: 13,
										fontWeight: 800,
										color: r.color,
									}}
								>
									{r.name}
								</span>
								<span
									style={{
										fontSize: 12.5,
										fontFamily: FONT_MONO,
										fontWeight: 800,
										color: C.textPrimary,
									}}
								>
									8 × (512 + {r.ctrlPerLine}) ={" "}
									<span style={{ color: r.color }}>{r.totalBits} bits</span>
								</span>
							</div>

							{/* Visual Bit Strip (Proportional + Readable) */}
							<div style={{ display: "flex", gap: 4, height: 34 }}>
								<div
									style={{
										flex: 5.5,
										background: C.indigoBg,
										border: `1.5px solid ${C.indigo}`,
										borderRadius: 6,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: FONT_MONO,
										fontSize: 11.5,
										fontWeight: 800,
										color: C.indigoDark,
									}}
								>
									Data: 64B = 512 bits
								</div>
								<div
									style={{
										flex: 1.4 + r.tag * 0.08,
										background: r.bg,
										border: `1.5px solid ${r.color}`,
										borderRadius: 6,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: FONT_MONO,
										fontSize: 11,
										fontWeight: 800,
										color: r.color,
									}}
								>
									Tag {r.tag}b
								</div>
								<div
									style={{
										flex: 0.75,
										background: C.emeraldBg,
										border: `1.5px solid ${C.emerald}`,
										borderRadius: 6,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: FONT_MONO,
										fontSize: 11,
										fontWeight: 800,
										color: C.emerald,
									}}
								>
									V 1b
								</div>
								<div
									style={{
										flex: 0.75,
										background: C.roseBg,
										border: `1.5px solid ${C.rose}`,
										borderRadius: 6,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: FONT_MONO,
										fontSize: 11,
										fontWeight: 800,
										color: C.rose,
									}}
								>
									D 1b
								</div>
								<div
									style={{
										flex: r.lru > 0 ? 1.15 : 0.95,
										background: r.lru > 0 ? C.amberBg : C.cardAlt,
										border: `1.5px solid ${r.lru > 0 ? C.amber : C.borderStrong}`,
										borderRadius: 6,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontFamily: FONT_MONO,
										fontSize: 11,
										fontWeight: 800,
										color: r.lru > 0 ? C.amber : C.textMuted,
									}}
								>
									LRU {r.lru}b
								</div>
							</div>
						</div>
					))}
				</div>

				{/* Control Overhead Note */}
				<div
					style={{
						background: C.cardAlt,
						borderRadius: 8,
						padding: "8px 14px",
						fontSize: 12,
						fontWeight: 700,
						color: C.textSecondary,
						display: "flex",
						justifyContent: "space-between",
						fontFamily: FONT_MONO,
					}}
				>
					<span>控制位总计：直接 72b · 2路 88b · 全相联 120b</span>
					<span style={{ color: C.indigoDark }}>
						标称容量均为 512 B (4096 b)
					</span>
				</div>
			</div>

			{/* RIGHT PANEL: 408 Exam Pitfall Checklist */}
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					gap: 12,
				}}
			>
				<div
					style={{
						background: C.card,
						border: `1.5px solid ${C.border}`,
						borderRadius: 14,
						padding: "14px 16px",
						flex: 1,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
						opacity: 0.4 + 0.6 * tipsP,
					}}
				>
					<div>
						<div
							style={{
								fontSize: 13.5,
								fontWeight: 800,
								color: C.textPrimary,
								marginBottom: 10,
								display: "flex",
								justifyContent: "space-between",
								alignItems: "center",
							}}
						>
							<span>408 真题高频易错点</span>
							<Badge text="必背 4 条" color={C.amber} bg={C.amberBg} />
						</div>

						<div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
							{[
								{
									num: "01",
									title: "标称容量 ≠ 总容量",
									body: "题目给“Cache 容量 512B”仅指数据区；求“总容量/总位数”必须加上 Tag 与所有控制位。",
									c: C.indigo,
									bg: C.indigoBg,
								},
								{
									num: "02",
									title: "写回法才有脏位 Dirty",
									body: "Write-Back 回写法每行 +1b 脏位 D；若题干为 Write-Through 全写法，则 D = 0！",
									c: C.rose,
									bg: C.roseBg,
								},
								{
									num: "03",
									title: "LRU 替换位按相联度定",
									body: "直接映射无需替换 (LRU=0)；k 路组相联一般每行 log₂k 位（2路=1b，全相联8行=3b）。",
									c: C.emerald,
									bg: C.emeraldBg,
								},
								{
									num: "04",
									title: "审题确认是否含有效位 V",
									body: "408 默认每行必含 1 位有效位 V；若题干明确忽略替换位或脏位，严格按题干要求增减。",
									c: C.amber,
									bg: C.amberBg,
								},
							].map((tip) => (
								<div
									key={tip.num}
									style={{
										background: C.bg,
										border: `1.5px solid ${C.border}`,
										borderLeft: `4px solid ${tip.c}`,
										borderRadius: 8,
										padding: "8px 11px",
									}}
								>
									<div
										style={{
											fontSize: 12.5,
											fontWeight: 800,
											color: tip.c,
											marginBottom: 2,
										}}
									>
										{tip.num} · {tip.title}
									</div>
									<div
										style={{
											fontSize: 11.5,
											color: C.textSecondary,
											lineHeight: 1.42,
										}}
									>
										{tip.body}
									</div>
								</div>
							))}
						</div>
					</div>

					<div
						style={{
							marginTop: 8,
							background: C.indigoBg,
							border: `1px solid ${C.indigo}40`,
							borderRadius: 8,
							padding: "8px 12px",
							fontSize: 12,
							fontWeight: 700,
							color: C.indigoDark,
							textAlign: "center",
						}}
					>
						口诀：先算块内偏移 → 再定组号行号 → 剩余全给 Tag → 别漏 V/D/LRU
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION: 4-BAND AQUA BLOG 408 LAYOUT (1280×720)
// ============================================================================
export const CoCacheMappingLesson: React.FC<CoCacheMappingLessonProps> = ({
	lessonTitle = "Cache 映射方式、LRU 替换与总容量计算",
}) => {
	const frame = useCurrentFrame();

	// Determine active chapter
	let chapterIdx = 0;
	for (let i = 0; i < CHAPTERS.length; i++) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
		}
	}
	const chapter = CHAPTERS[chapterIdx];
	const localFrame = frame - chapter.frame;
	const overallProgress = clamp01(frame / DURATION_IN_FRAMES);

	const stageFade = fadeProgress(localFrame, 0, 12);

	return (
		<AbsoluteFill
			style={{
				width: VIDEO_WIDTH,
				height: VIDEO_HEIGHT,
				background: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
				boxSizing: "border-box",
			}}
		>
			{/* Top 3px Progress Bar */}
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

			{/* BAND 1: TOP HEADER BAR (64px) */}
			<div
				style={{
					height: 64,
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
						408 计组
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
									padding: "4px 9px",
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

			{/* BAND 2: DYNAMIC EXPLANATION & FORMULA CARD (72px) */}
			<div
				style={{
					height: 72,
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

			{/* BAND 3: DUAL-VIEW MAIN STAGE (flex: 1, ~536px) */}
			<div
				style={{
					flex: 1,
					padding: "12px 24px",
					opacity: stageFade,
					boxSizing: "border-box",
					minHeight: 0,
				}}
			>
				{chapterIdx === 0 && <Chapter01Overview localFrame={localFrame} />}
				{chapterIdx === 1 && <Chapter02DirectMapped localFrame={localFrame} />}
				{chapterIdx === 2 && <Chapter03FullyAssoc localFrame={localFrame} />}
				{chapterIdx === 3 && <Chapter04TwoWayLru localFrame={localFrame} />}
				{chapterIdx === 4 && <Chapter05Capacity localFrame={localFrame} />}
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
					<Badge text="408 考点助记" color={chapter.accent} bg={chapter.accentBg} />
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
					Aqua Blog · 408 Cache Mapping
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CoCacheMappingLesson;
