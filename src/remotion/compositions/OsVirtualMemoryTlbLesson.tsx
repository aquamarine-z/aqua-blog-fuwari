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

export interface OsVirtualMemoryTlbLessonProps extends Record<string, unknown> {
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

const easeInOutCubic = Easing.inOut(Easing.cubic);

// ============================================================================
// 5 CHAPTERS — 1440 FRAMES TOTAL (48.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "va-split",
		num: "01",
		label: "01 逻辑地址拆分",
		frame: 0,
		duration: 240,
		description:
			"32位逻辑地址按 4KB 页面拆分为 20位虚页号 (VPN) 与 12位页内偏移 (Offset)，Offset 变换前后不变",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "32b VA = VPN (20b) | Offset (12b)  ·  Page = 2¹² = 4 KB",
		mnemonic:
			"页大小 4KB = 2¹²B ⇒ 低 12 位为页内偏移 Offset（直通物理地址），高 20 位为虚页号 VPN",
	},
	{
		id: "path-a-tlb-hit",
		num: "02",
		label: "02 路径 A：TLB 命中直达",
		frame: 240,
		duration: 270,
		description:
			"VPN 0x00003 并行匹配快表 TLB 命中，直接读出页框 0x0000A 与 Offset 拼接，仅需 1 次主存访问",
		accent: C.emerald,
		accentBg: C.emeraldBg,
		formula: "EAT(串行) = t_TLB + (2 - α)·t_M = 10 + 1.1×100 = 120 ns",
		mnemonic:
			"TLB 命中无需访问主存页表，仅访存 1 次（取目标数据）；命中率 α 越高，EAT 越接近 t_M",
	},
	{
		id: "path-b-pt-hit",
		num: "03",
		label: "03 路径 B：TLB 缺→页表命中",
		frame: 510,
		duration: 300,
		description:
			"VPN 0x00005 未命中 TLB，转查主存页表发现有效位 V=1 得页框 0x0001C，回填 TLB 后再取数（共 2 次访存）",
		accent: C.amber,
		accentBg: C.amberBg,
		formula: "TLB 缺失(页表命中) = t_TLB + 2·t_M = 10 + 200 = 210 ns",
		mnemonic:
			"慢表命中共访存 2 次（1 次查页表 + 1 次读数据），并按局部性原理将新映射回填至 TLB",
	},
	{
		id: "path-c-page-fault",
		num: "04",
		label: "04 路径 C：缺页中断调页",
		frame: 810,
		duration: 330,
		description:
			"VPN 0x00007 页表有效位 V=0 触发缺页中断，OS 从磁盘 Disk#42 换入页框 0x0002E，更新页表与 TLB 后重执原指令",
		accent: C.rose,
		accentBg: C.roseBg,
		formula: "缺页中断属内中断(故障 Fault) · 磁盘 I/O (~ms) ≫ 主存 (~100ns)",
		mnemonic:
			"缺页中断由硬件陷入 OS 内核，调页更新页表后必须「重新执行」引发缺页的同一条指令",
	},
	{
		id: "cache-and-408",
		num: "05",
		label: "05 Cache 联动与 408 考点",
		frame: 1140,
		duration: 300,
		description:
			"32位物理地址按 Tag(20b)|Index(6b)|Offset(6b) 查 Cache；牢记 TLB 命中⇒页表必中、Cache 命中⇒页表必中",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "32b PA = Tag (20b) | Index (6b) | Offset (6b)  ·  64B × 64组",
		mnemonic:
			"408 铁律：TLB 命中⇒页表必命中；Cache 命中⇒页表必命中；缺页时 Cache 绝不可能命中！",
	},
];

// ============================================================================
// SVG POLYLINE GEOMETRY & PACKET ANIMATION HELPERS
// ============================================================================
type Point = [number, number];

function clamp01(v: number): number {
	return Math.max(0, Math.min(1, v));
}

function progressIn(frame: number, start: number, end: number): number {
	if (end <= start) return frame >= start ? 1 : 0;
	return interpolate(frame, [start, end], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: easeInOutCubic,
	});
}

function pointAlongPolyline(points: Point[], t: number): Point {
	if (points.length === 0) return [0, 0];
	if (points.length === 1) return points[0];
	const clamped = clamp01(t);
	const lengths: number[] = [];
	let total = 0;
	for (let i = 0; i < points.length - 1; i++) {
		const dx = points[i + 1][0] - points[i][0];
		const dy = points[i + 1][1] - points[i][1];
		const len = Math.hypot(dx, dy);
		lengths.push(len);
		total += len;
	}
	if (total === 0) return points[0];
	let target = clamped * total;
	for (let i = 0; i < lengths.length; i++) {
		if (target <= lengths[i] || i === lengths.length - 1) {
			const segT = lengths[i] === 0 ? 0 : target / lengths[i];
			return [
				points[i][0] + (points[i + 1][0] - points[i][0]) * segT,
				points[i][1] + (points[i + 1][1] - points[i][1]) * segT,
			];
		}
		target -= lengths[i];
	}
	return points[points.length - 1];
}

function pointsToPath(points: Point[]): string {
	return points
		.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p[0]} ${p[1]}`)
		.join(" ");
}

// ============================================================================
// DATAPATH WIRES (Clean orthogonal gutters inside 760 × 510 viewBox)
// ============================================================================
const WIRES = {
	cpuToVa: [
		[130, 42],
		[162, 42],
	] as Point[],
	vpnToTlb: [
		[254, 70],
		[254, 92],
		[130, 92],
		[130, 118],
	] as Point[],
	offsetBypass: [
		[438, 70],
		[438, 92],
		[550, 92],
		[550, 282],
		[316, 282],
		[316, 318],
	] as Point[],
	tlbToPa: [
		[128, 268],
		[128, 318],
	] as Point[],
	tlbToPt: [
		[246, 178],
		[276, 178],
	] as Point[],
	ptRefillTlb: [
		[276, 218],
		[246, 218],
	] as Point[],
	ptToPa: [
		[350, 268],
		[350, 298],
		[176, 298],
		[176, 318],
	] as Point[],
	ptToDisk: [
		[534, 174],
		[566, 174],
	] as Point[],
	diskToPt: [
		[566, 218],
		[534, 218],
	] as Point[],
	paToCache: [
		[386, 348],
		[420, 348],
	] as Point[],
	paToMem: [
		[156, 380],
		[156, 418],
	] as Point[],
	cacheToMem: [
		[420, 456],
		[386, 456],
	] as Point[],
};

// ============================================================================
// 408 CLASSIC COMBINATION TABLE DATA
// ============================================================================
interface ComboRow {
	id: string;
	tlb: "hit" | "miss" | "any";
	page: "hit" | "miss";
	cache: "hit" | "miss" | "any";
	possible: boolean;
	reason: string;
}

const COMBO_ROWS: ComboRow[] = [
	{
		id: "all-hit",
		tlb: "hit",
		page: "hit",
		cache: "hit",
		possible: true,
		reason: "最快路径：快表直达 + Cache 命中",
	},
	{
		id: "tlb-miss-hit",
		tlb: "miss",
		page: "hit",
		cache: "hit",
		possible: true,
		reason: "慢表查页框 + 物理地址命中 Cache",
	},
	{
		id: "all-miss",
		tlb: "miss",
		page: "miss",
		cache: "miss",
		possible: true,
		reason: "缺页中断：磁盘换入后重执指令",
	},
	{
		id: "impossible-tlb",
		tlb: "hit",
		page: "miss",
		cache: "any",
		possible: false,
		reason: "TLB 命中 ⇒ 页必在主存（页表必中）",
	},
	{
		id: "impossible-cache",
		tlb: "any",
		page: "miss",
		cache: "hit",
		possible: false,
		reason: "Cache 命中 ⇒ 页必在主存（不可缺页）",
	},
];

// ============================================================================
// SUB-COMPONENTS FOR SVG DIAGRAM
// ============================================================================
const GlowingPacket: React.FC<{
	points: Point[];
	progress: number;
	color: string;
	label?: string;
}> = ({ points, progress, color, label }) => {
	if (progress <= 0.01 || progress >= 0.99) return null;
	const [x, y] = pointAlongPolyline(points, progress);
	return (
		<g>
			<circle cx={x} cy={y} r={11} fill={color} opacity={0.22} />
			<circle
				cx={x}
				cy={y}
				r={5.5}
				fill={color}
				stroke="#FFFFFF"
				strokeWidth={1.8}
			/>
			{label ? (
				<g transform={`translate(${x}, ${y - 16})`}>
					<rect
						x={-30}
						y={-9}
						width={60}
						height={17}
						rx={8.5}
						fill={color}
					/>
					<text
						x={0}
						y={3}
						textAnchor="middle"
						fill="#FFFFFF"
						fontSize={9.5}
						fontWeight={700}
						fontFamily={FONT_MONO}
					>
						{label}
					</text>
				</g>
			) : null}
		</g>
	);
};

const WirePath: React.FC<{
	points: Point[];
	active: boolean;
	color: string;
	dashed?: boolean;
	markerId?: string;
}> = ({ points, active, color, dashed = false, markerId }) => {
	return (
		<path
			d={pointsToPath(points)}
			fill="none"
			stroke={active ? color : "#CBD5E1"}
			strokeWidth={active ? 2.8 : 1.7}
			strokeDasharray={dashed ? "5 4" : undefined}
			strokeLinecap="round"
			strokeLinejoin="round"
			markerEnd={markerId ? `url(#${markerId})` : undefined}
		/>
	);
};

const StatusCell: React.FC<{ val: "hit" | "miss" | "any" }> = ({ val }) => {
	if (val === "hit") {
		return (
			<span
				style={{
					display: "inline-block",
					padding: "1px 6px",
					borderRadius: 999,
					backgroundColor: C.emeraldBg,
					color: C.emerald,
					fontWeight: 700,
					fontSize: 10.5,
				}}
			>
				命中
			</span>
		);
	}
	if (val === "miss") {
		return (
			<span
				style={{
					display: "inline-block",
					padding: "1px 6px",
					borderRadius: 999,
					backgroundColor: C.roseBg,
					color: C.rose,
					fontWeight: 700,
					fontSize: 10.5,
				}}
			>
				缺失
			</span>
		);
	}
	return (
		<span
			style={{
				display: "inline-block",
				padding: "1px 6px",
				borderRadius: 999,
				backgroundColor: C.cardAlt,
				color: C.textSecondary,
				fontWeight: 600,
				fontSize: 10.5,
			}}
		>
			任意
		</span>
	);
};

// ============================================================================
// MAIN COMPOSITION
// ============================================================================
export const OsVirtualMemoryTlbLesson: React.FC<
	OsVirtualMemoryTlbLessonProps
> = ({
	lessonTitle = "虚拟地址转换全链路：TLB 快表 · 页表 · 缺页中断 · Cache",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	// Determine active chapter (0..4)
	let chIdx = 0;
	for (let i = CHAPTERS.length - 1; i >= 0; i--) {
		if (frame >= CHAPTERS[i].frame) {
			chIdx = i;
			break;
		}
	}
	const ch = CHAPTERS[chIdx];
	const lf = frame - ch.frame; // local frame inside current chapter

	// Entrance spring for chapter switch
	const chPop = spring({
		frame: lf,
		fps,
		config: { damping: 18, stiffness: 160, mass: 0.7 },
	});

	// --------------------------------------------------------------------------
	// CHAPTER-SPECIFIC STATE & CONCRETE ADDRESS DATA (100% BIT-VERIFIED)
	// --------------------------------------------------------------------------
	// Ch 01 & Ch 02 & Ch 05: VA 0x000031A4 -> VPN 0x00003, Offset 0x1A4 -> PPN 0x0000A -> PA 0x0000A1A4
	//   Cache split of 0x0000A1A4: Tag 0x0000A (20b) | Index 0x06 (6b) | BlockOff 0x24 (6b)
	// Ch 03: VA 0x000052C8 -> VPN 0x00005, Offset 0x2C8 -> PPN 0x0001C -> PA 0x0001C2C8
	// Ch 04: VA 0x000073F0 -> VPN 0x00007, Offset 0x3F0 -> Disk#42 -> PPN 0x0002E -> PA 0x0002E3F0

	const activeExample =
		chIdx === 2
			? {
					va: "0x000052C8",
					vpn: "0x00005",
					vpnDec: "5",
					offset: "0x2C8",
					offsetDec: "712",
					ppn: "0x0001C",
					ppnDec: "28",
					pa: "0x0001C2C8",
					tag: "0x0001C",
					indexHex: "0x0B",
					indexDec: "11",
					blockOffHex: "0x08",
					blockOffDec: "8",
				}
			: chIdx === 3
				? {
						va: "0x000073F0",
						vpn: "0x00007",
						vpnDec: "7",
						offset: "0x3F0",
						offsetDec: "1008",
						ppn: "0x0002E",
						ppnDec: "46",
						pa: "0x0002E3F0",
						tag: "0x0002E",
						indexHex: "0x0F",
						indexDec: "15",
						blockOffHex: "0x30",
						blockOffDec: "48",
					}
				: {
						va: "0x000031A4",
						vpn: "0x00003",
						vpnDec: "3",
						offset: "0x1A4",
						offsetDec: "420",
						ppn: "0x0000A",
						ppnDec: "10",
						pa: "0x0000A1A4",
						tag: "0x0000A",
						indexHex: "0x06",
						indexDec: "6",
						blockOffHex: "0x24",
						blockOffDec: "36",
					};

	// Dynamic sub-step states per chapter
	// Ch 01 (0..239): CPU -> VA -> split VPN/Offset -> Offset bypass preview
	const ch1CpuPkt = chIdx === 0 ? progressIn(lf, 18, 65) : 0;
	const ch1SplitGlow = chIdx === 0 ? progressIn(lf, 70, 120) : 1;
	const ch1OffsetPkt = chIdx === 0 ? progressIn(lf, 130, 210) : 0;

	// Ch 02 (240..509): Path A - TLB Hit
	const ch2VpnToTlb = chIdx === 1 ? progressIn(lf, 15, 70) : 0;
	const ch2TlbHit = chIdx === 1 && lf >= 75;
	const ch2TlbToPa = chIdx === 1 ? progressIn(lf, 90, 150) : 0;
	const ch2OffsetPkt = chIdx === 1 ? progressIn(lf, 90, 155) : 0;
	const ch2PaReady = chIdx === 1 && lf >= 155;
	const ch2PaToMem = chIdx === 1 ? progressIn(lf, 170, 230) : 0;

	// Ch 03 (510..809): Path B - TLB Miss -> PT Hit -> TLB Refill -> PA -> Mem
	const ch3VpnToTlb = chIdx === 2 ? progressIn(lf, 12, 55) : 0;
	const ch3TlbMiss = chIdx === 2 && lf >= 58 && lf < 185;
	const ch3TlbToPt = chIdx === 2 ? progressIn(lf, 68, 110) : 0;
	const ch3PtHit = chIdx === 2 && lf >= 115;
	const ch3PtRefill = chIdx === 2 ? progressIn(lf, 135, 182) : 0;
	const ch3TlbRefilled = chIdx === 2 && lf >= 182;
	const ch3PtToPa = chIdx === 2 ? progressIn(lf, 145, 208) : 0;
	const ch3OffsetPkt = chIdx === 2 ? progressIn(lf, 145, 208) : 0;
	const ch3PaReady = chIdx === 2 && lf >= 208;
	const ch3PaToMem = chIdx === 2 ? progressIn(lf, 222, 275) : 0;

	// Ch 04 (810..1139): Path C - Page Fault -> Disk Swap -> Update PT & TLB -> Restart
	const ch4VpnToTlb = chIdx === 3 ? progressIn(lf, 10, 42) : 0;
	const ch4TlbToPt = chIdx === 3 ? progressIn(lf, 48, 82) : 0;
	const ch4PageFault = chIdx === 3 && lf >= 85 && lf < 205;
	const ch4PtToDisk = chIdx === 3 ? progressIn(lf, 95, 138) : 0;
	const ch4DiskActive = chIdx === 3 && lf >= 135 && lf < 215;
	const ch4DiskToPt = chIdx === 3 ? progressIn(lf, 158, 205) : 0;
	const ch4PtUpdated = chIdx === 3 && lf >= 205;
	const ch4PtRefill = chIdx === 3 ? progressIn(lf, 212, 248) : 0;
	const ch4TlbUpdated = chIdx === 3 && lf >= 248;
	const ch4RestartToPa = chIdx === 3 ? progressIn(lf, 255, 298) : 0;
	const ch4OffsetPkt = chIdx === 3 ? progressIn(lf, 255, 298) : 0;
	const ch4PaReady = chIdx === 3 && lf >= 295;

	// Ch 05 (1140..1439): Cache Lookup (Hit then Miss demo) + 408 Combo Table
	const ch5PaToCache = chIdx === 4 ? progressIn(lf, 18, 72) : 0;
	const ch5CacheHitPhase = chIdx === 4 && lf >= 72 && lf < 175;
	const ch5CacheMissPhase = chIdx === 4 && lf >= 175;
	const ch5CacheToMem = chIdx === 4 ? progressIn(lf, 188, 245) : 0;

	// Determine whether PA box currently shows resolved PPN
	const paResolved =
		ch2PaReady ||
		ch3PaReady ||
		ch4PaReady ||
		chIdx === 4;

	// Dynamic TLB entries reflecting state across chapters
	const tlbRows = [
		{ vpn: "0x00001", valid: "1", ppn: "0x00004", highlight: "none" as const },
		{
			vpn: "0x00003",
			valid: "1",
			ppn: "0x0000A",
			highlight:
				ch2TlbHit || chIdx === 4 ? ("hit" as const) : ("none" as const),
		},
		{ vpn: "0x00004", valid: "1", ppn: "0x00012", highlight: "none" as const },
		ch3TlbRefilled
			? {
					vpn: "0x00005",
					valid: "1",
					ppn: "0x0001C",
					highlight: "refill" as const,
				}
			: ch4TlbUpdated
				? {
						vpn: "0x00007",
						valid: "1",
						ppn: "0x0002E",
						highlight: "refill" as const,
					}
				: {
						vpn: "0x00009",
						valid: "1",
						ppn: "0x00018",
						highlight: "none" as const,
					},
	];

	// Dynamic Page Table entries
	const ptRows = [
		{
			vpn: "0x00003",
			valid: "1",
			target: "0x0000A",
			highlight: "none" as const,
		},
		{
			vpn: "0x00005",
			valid: "1",
			target: "0x0001C",
			highlight: ch3PtHit ? ("hit" as const) : ("none" as const),
		},
		{
			vpn: "0x00007",
			valid: ch4PtUpdated ? "1" : "0",
			target: ch4PtUpdated ? "0x0002E" : "Disk#42",
			highlight: ch4PageFault
				? ("fault" as const)
				: ch4PtUpdated
					? ("hit" as const)
					: ("none" as const),
		},
		{
			vpn: "0x00009",
			valid: "1",
			target: "0x00018",
			highlight: "none" as const,
		},
	];

	// Memory Access Tracker metrics
	const tracker =
		chIdx === 0
			? {
					memCount: "0 次",
					memColor: C.indigo,
					pathLabel: "地址拆分",
					latency: "0 ns",
					steps: [
						{ text: "CPU 发出 32b 逻辑地址", done: lf >= 20 },
						{ text: "高 20b → VPN 0x00003", done: lf >= 75 },
						{ text: "低 12b → Offset 0x1A4", done: lf >= 130 },
					],
				}
			: chIdx === 1
				? {
						memCount: "1 次主存",
						memColor: C.emerald,
						pathLabel: "路径 A · TLB 命中",
						latency: "110 ns",
						steps: [
							{ text: "查 TLB 快表 (10ns)", done: lf >= 45 },
							{ text: "命中得 PPN 0x0000A", done: lf >= 75 },
							{ text: "拼接 PA 访存取数 (100ns)", done: lf >= 175 },
						],
					}
				: chIdx === 2
					? {
							memCount: "2 次主存",
							memColor: C.amber,
							pathLabel: "路径 B · 慢表命中",
							latency: "210 ns",
							steps: [
								{ text: "TLB 未命中 (10ns)", done: lf >= 58 },
								{ text: "第1次访存查页表 → V=1", done: lf >= 115 },
								{ text: "回填 TLB + 第2次访存取数", done: lf >= 215 },
							],
						}
					: chIdx === 3
						? {
								memCount: "磁盘 I/O + 重执",
								memColor: C.rose,
								pathLabel: "路径 C · 缺页中断",
								latency: "~8 ms",
								steps: [
									{ text: "页表 V=0 触发缺页中断", done: lf >= 85 },
									{ text: "Disk#42 换入页框 0x0002E", done: lf >= 165 },
									{ text: "更新页表/TLB 并重执指令", done: lf >= 250 },
								],
							}
						: {
								memCount: ch5CacheMissPhase ? "1 次主存(补块)" : "0 次主存",
								memColor: ch5CacheMissPhase ? C.amber : C.sky,
								pathLabel: ch5CacheMissPhase
									? "Cache 缺失 → 读主存"
									: "Cache 命中直返",
								latency: ch5CacheMissPhase ? "~111 ns" : "~11 ns",
								steps: [
									{ text: "PA 拆 Tag/Index/Offset", done: lf >= 25 },
									{ text: "Set 0x06 Tag 比较命中", done: lf >= 75 },
									{ text: "缺失则按 64B 块补入", done: lf >= 185 },
								],
							};

	// Dynamic explanation line that reflects live sub-step
	const dynamicDetail =
		chIdx === 0
			? lf < 115
				? "CPU 发出 32 位逻辑地址 0x000031A4，按 4KB 页面（2¹²B）自动划分为 20 位虚页号 VPN 与 12 位页内偏移 Offset。"
				: "页内偏移 Offset = 0x1A4 在地址变换中保持原样，直接送入物理地址低 12 位，只需翻译高 20 位 VPN。"
			: chIdx === 1
				? lf < 90
					? "将 VPN = 0x00003 送入全相联高速快表 TLB 并行比较，瞬间命中有效表项，读出物理页框号 PPN = 0x0000A。"
					: "无需访问主存页表！PPN 0x0000A 与 Offset 0x1A4 拼得物理地址 0x0000A1A4，仅需 1 次主存访问读取数据。"
				: chIdx === 2
					? lf < 115
						? "VPN = 0x00005 在 TLB 中未命中（Miss），硬件转而执行第 1 次主存访问，按页表基址+页号查询主存页表。"
						: "主存页表有效位 V=1 命中，得到页框 0x0001C；立即回填 TLB（替换旧项），再拼出 0x0001C2C8 进行第 2 次访存。"
					: chIdx === 3
						? lf < 155
							? "VPN = 0x00007 既不在 TLB，主存页表有效位也为 V=0！CPU 触发缺页中断（内中断），暂停当前指令并陷入操作系统。"
							: lf < 245
								? "缺页处理程序定位外存 Disk#42，将页面调入空闲页框 0x0002E，并将页表项修改为 V=1、PPN=0x0002E。"
								: "更新页表与 TLB 后返回用户态，重新执行引发缺页的那条指令，顺利拼出物理地址 0x0002E3F0。"
						: lf < 175
							? "得到物理地址 0x0000A1A4 后按 Cache 结构拆分：Tag=0x0000A、Set Index=0x06、块内偏移=0x24，命中 Cache 直接返 CPU！"
							: "若 Cache 未命中（Tag 不符或 V=0），则按物理地址访问主存 DRAM 调入 64B 块；注意缺页时 Cache 绝不可能命中。";

	// Which combo row to highlight
	const activeComboIds: string[] =
		chIdx === 1
			? ["all-hit"]
			: chIdx === 2
				? ["tlb-miss-hit"]
				: chIdx === 3
					? ["all-miss"]
					: chIdx === 4
						? lf < 150
							? ["all-hit"]
							: ["impossible-tlb", "impossible-cache"]
						: [];

	const currentSec = (frame / VIDEO_FPS).toFixed(1).padStart(4, "0");

	return (
		<AbsoluteFill
			style={{
				backgroundColor: C.bg,
				fontFamily: FONT_SANS,
				color: C.textPrimary,
				padding: "16px 22px 14px 22px",
				display: "flex",
				flexDirection: "column",
				gap: 10,
				boxSizing: "border-box",
				overflow: "hidden",
			}}
		>
			{/* ==================================================================
			    BAND 1: TOP BAR
			    ================================================================== */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					height: 48,
					flexShrink: 0,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div
						style={{
							width: 5,
							height: 38,
							borderRadius: 4,
							backgroundColor: C.indigo,
						}}
					/>
					<div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
						<div
							style={{
								fontSize: 20,
								fontWeight: 800,
								letterSpacing: "-0.01em",
								lineHeight: 1.2,
								color: C.textPrimary,
							}}
						>
							{lessonTitle}
						</div>
						<div
							style={{
								fontSize: 12,
								fontWeight: 500,
								color: C.textSecondary,
								lineHeight: 1.2,
							}}
						>
							408 操作系统 + 计算机组成原理 · 32位分页虚存、TLB 快表与 Cache
							协同访存流水线
						</div>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					{/* 5-Chapter Progress Dots */}
					<div style={{ display: "flex", alignItems: "center", gap: 5 }}>
						{CHAPTERS.map((item, idx) => {
							const isActive = idx === chIdx;
							const isPast = idx < chIdx;
							return (
								<div
									key={item.id}
									style={{
										width: isActive ? 22 : 8,
										height: 8,
										borderRadius: 999,
										backgroundColor: isActive
											? item.accent
											: isPast
												? "#94A3B8"
												: C.border,
									}}
								/>
							);
						})}
					</div>

					{/* Active Chapter Pill */}
					<div
						style={{
							padding: "5px 12px",
							borderRadius: 999,
							backgroundColor: ch.accentBg,
							border: `1.5px solid ${ch.accent}`,
							color: ch.accent,
							fontSize: 12.5,
							fontWeight: 700,
							transform: `scale(${interpolate(chPop, [0, 1], [0.94, 1])})`,
							whiteSpace: "nowrap",
						}}
					>
						{ch.label}
					</div>

					{/* Frame Counter */}
					<div
						style={{
							padding: "5px 10px",
							borderRadius: 8,
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 600,
							color: C.textSecondary,
							whiteSpace: "nowrap",
						}}
					>
						{String(frame).padStart(4, "0")}/{DURATION_IN_FRAMES} · {currentSec}
						s
					</div>
				</div>
			</div>

			{/* ==================================================================
			    BAND 2: DYNAMIC EXPLANATION & FORMULA CARD
			    ================================================================== */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: 14,
					padding: "9px 14px",
					borderRadius: 10,
					backgroundColor: C.card,
					border: `1px solid ${C.border}`,
					borderLeft: `4px solid ${ch.accent}`,
					height: 54,
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 10,
						flex: 1,
						minWidth: 0,
					}}
				>
					<span
						style={{
							padding: "2px 8px",
							borderRadius: 6,
							backgroundColor: ch.accent,
							color: "#FFFFFF",
							fontSize: 11,
							fontWeight: 700,
							flexShrink: 0,
						}}
					>
						STEP {ch.num}
					</span>
					<div
						style={{
							fontSize: 13,
							fontWeight: 600,
							color: C.textPrimary,
							lineHeight: 1.35,
						}}
					>
						{dynamicDetail}
					</div>
				</div>

				<div
					style={{
						padding: "6px 12px",
						borderRadius: 8,
						backgroundColor: C.bg,
						border: `1px solid ${C.border}`,
						fontFamily: FONT_MONO,
						fontSize: 11.5,
						fontWeight: 700,
						color: ch.accent,
						whiteSpace: "nowrap",
						flexShrink: 0,
					}}
				>
					{ch.formula}
				</div>
			</div>

			{/* ==================================================================
			    BAND 3: DUAL-VIEW CORE AREA (flex: 1)
			    ================================================================== */}
			<div
				style={{
					flex: 1,
					minHeight: 0,
					display: "flex",
					gap: 12,
				}}
			>
				{/* --------------------------------------------------------------
				    LEFT PANE: SVG ARCHITECTURAL DATAPATH DIAGRAM
				    -------------------------------------------------------------- */}
				<div
					style={{
						flex: 1.54,
						minWidth: 0,
						backgroundColor: C.card,
						border: `1px solid ${C.border}`,
						borderRadius: 12,
						padding: "8px 10px",
						display: "flex",
						flexDirection: "column",
						position: "relative",
						boxSizing: "border-box",
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							marginBottom: 4,
							padding: "0 4px",
							flexShrink: 0,
						}}
					>
						<div
							style={{
								fontSize: 12.5,
								fontWeight: 700,
								color: C.textPrimary,
								display: "flex",
								alignItems: "center",
								gap: 6,
							}}
						>
							<span
								style={{
									width: 8,
									height: 8,
									borderRadius: 999,
									backgroundColor: ch.accent,
									display: "inline-block",
								}}
							/>
							硬件数据通路：CPU → VA → TLB / 页表 / 磁盘 → PA → Cache / 主存
						</div>
						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 11,
								color: C.textMuted,
							}}
						>
							32-bit VA/PA · 4KB Page · 64B Cache Line
						</div>
					</div>

					<div style={{ flex: 1, minHeight: 0 }}>
						<svg
							viewBox="0 0 760 510"
							width="100%"
							height="100%"
							preserveAspectRatio="xMidYMid meet"
							style={{ display: "block" }}
						>
							<defs>
								{[
									{ id: "arrow-muted", color: "#94A3B8" },
									{ id: "arrow-indigo", color: C.indigo },
									{ id: "arrow-emerald", color: C.emerald },
									{ id: "arrow-amber", color: C.amber },
									{ id: "arrow-rose", color: C.rose },
									{ id: "arrow-sky", color: C.sky },
								].map((m) => (
									<marker
										key={m.id}
										id={m.id}
										viewBox="0 0 10 10"
										refX="8.5"
										refY="5"
										markerWidth="5.5"
										markerHeight="5.5"
										orient="auto-start-reverse"
									>
										<path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={m.color} />
									</marker>
								))}
							</defs>

							{/* ==================== STATIC & ACTIVE WIRES ==================== */}
							{/* CPU -> VA */}
							<WirePath
								points={WIRES.cpuToVa}
								active={chIdx === 0 || chIdx === 1 || chIdx === 2 || chIdx === 3}
								color={C.indigo}
								markerId="arrow-indigo"
							/>

							{/* VA.VPN -> TLB */}
							<WirePath
								points={WIRES.vpnToTlb}
								active={chIdx >= 1 && chIdx <= 3}
								color={C.indigo}
								markerId={chIdx >= 1 && chIdx <= 3 ? "arrow-indigo" : "arrow-muted"}
							/>

							{/* VA.Offset -> PA.Offset direct bypass */}
							<WirePath
								points={WIRES.offsetBypass}
								active={chIdx >= 0 && chIdx <= 3}
								color={C.sky}
								markerId="arrow-sky"
							/>
							<text
								x={556}
								y={246}
								fill={C.sky}
								fontSize={9.5}
								fontWeight={700}
								fontFamily={FONT_SANS}
								transform="rotate(-90 556 246)"
							>
								Offset 12b 直通
							</text>

							{/* TLB -> PA (Path A Hit) */}
							<WirePath
								points={WIRES.tlbToPa}
								active={ch2TlbHit || (chIdx === 3 && ch4TlbUpdated) || chIdx === 4}
								color={C.emerald}
								markerId={
									ch2TlbHit || (chIdx === 3 && ch4TlbUpdated) || chIdx === 4
										? "arrow-emerald"
										: "arrow-muted"
								}
							/>
							<text
								x={120}
								y={296}
								textAnchor="end"
								fill={ch2TlbHit ? C.emerald : C.textMuted}
								fontSize={9.5}
								fontWeight={700}
								fontFamily={FONT_SANS}
							>
								命中直达
							</text>

							{/* TLB -> PT (Miss) */}
							<WirePath
								points={WIRES.tlbToPt}
								active={chIdx === 2 || chIdx === 3}
								color={chIdx === 3 ? C.rose : C.amber}
								markerId={
									chIdx === 3
										? "arrow-rose"
										: chIdx === 2
											? "arrow-amber"
											: "arrow-muted"
								}
							/>
							<text
								x={261}
								y={170}
								textAnchor="middle"
								fill={chIdx === 2 || chIdx === 3 ? C.amber : C.textMuted}
								fontSize={9}
								fontWeight={700}
							>
								缺失
							</text>

							{/* PT -> TLB (Refill) */}
							<WirePath
								points={WIRES.ptRefillTlb}
								active={ch3TlbRefilled || ch4TlbUpdated || ch3PtRefill > 0 || ch4PtRefill > 0}
								color={C.indigo}
								dashed
								markerId={
									ch3TlbRefilled || ch4TlbUpdated || ch3PtRefill > 0 || ch4PtRefill > 0
										? "arrow-indigo"
										: "arrow-muted"
								}
							/>
							<text
								x={261}
								y={232}
								textAnchor="middle"
								fill={
									ch3TlbRefilled || ch4TlbUpdated ? C.indigo : C.textMuted
								}
								fontSize={9}
								fontWeight={700}
							>
								回填
							</text>

							{/* PT -> PA (Path B Hit) */}
							<WirePath
								points={WIRES.ptToPa}
								active={ch3PtHit}
								color={C.amber}
								markerId={ch3PtHit ? "arrow-amber" : "arrow-muted"}
							/>

							{/* PT -> Disk (Page Fault) */}
							<WirePath
								points={WIRES.ptToDisk}
								active={chIdx === 3 && lf >= 85}
								color={C.rose}
								markerId={chIdx === 3 && lf >= 85 ? "arrow-rose" : "arrow-muted"}
							/>
							<text
								x={550}
								y={166}
								textAnchor="middle"
								fill={chIdx === 3 && lf >= 85 ? C.rose : C.textMuted}
								fontSize={9}
								fontWeight={700}
							>
								缺页
							</text>

							{/* Disk -> PT (Swap In) */}
							<WirePath
								points={WIRES.diskToPt}
								active={chIdx === 3 && lf >= 158}
								color={C.emerald}
								dashed
								markerId={
									chIdx === 3 && lf >= 158 ? "arrow-emerald" : "arrow-muted"
								}
							/>
							<text
								x={550}
								y={232}
								textAnchor="middle"
								fill={chIdx === 3 && lf >= 158 ? C.emerald : C.textMuted}
								fontSize={9}
								fontWeight={700}
							>
								调页
							</text>

							{/* PA -> Cache */}
							<WirePath
								points={WIRES.paToCache}
								active={chIdx === 4}
								color={C.sky}
								markerId={chIdx === 4 ? "arrow-sky" : "arrow-muted"}
							/>

							{/* PA -> Main Memory */}
							<WirePath
								points={WIRES.paToMem}
								active={ch2PaReady || ch3PaReady || ch4PaReady}
								color={ch.accent}
								markerId={
									ch2PaReady
										? "arrow-emerald"
										: ch3PaReady
											? "arrow-amber"
											: ch4PaReady
												? "arrow-rose"
												: "arrow-muted"
								}
							/>

							{/* Cache -> Main Memory (Cache Miss Fill) */}
							<WirePath
								points={WIRES.cacheToMem}
								active={ch5CacheMissPhase}
								color={C.amber}
								dashed
								markerId={ch5CacheMissPhase ? "arrow-amber" : "arrow-muted"}
							/>
							<text
								x={403}
								y={448}
								textAnchor="middle"
								fill={ch5CacheMissPhase ? C.amber : C.textMuted}
								fontSize={8.5}
								fontWeight={700}
							>
								补块
							</text>

							{/* ==================== 1. CPU BOX ==================== */}
							<g>
								<rect
									x={16}
									y={14}
									width={114}
									height={56}
									rx={10}
									fill="#FFFFFF"
									stroke={C.indigo}
									strokeWidth={2}
								/>
								<text
									x={73}
									y={36}
									textAnchor="middle"
									fill={C.indigoDark}
									fontSize={14}
									fontWeight={800}
								>
									CPU
								</text>
								<text
									x={73}
									y={54}
									textAnchor="middle"
									fill={C.textSecondary}
									fontSize={10}
									fontWeight={600}
								>
									发出 32位虚地址
								</text>
							</g>

							{/* ==================== 2. VIRTUAL ADDRESS REGISTER ==================== */}
							<g>
								<rect
									x={162}
									y={10}
									width={356}
									height={60}
									rx={10}
									fill="#FFFFFF"
									stroke={chIdx === 0 ? C.indigo : C.border}
									strokeWidth={chIdx === 0 ? 2.2 : 1.5}
								/>
								<text
									x={174}
									y={27}
									fill={C.textSecondary}
									fontSize={10.5}
									fontWeight={700}
								>
									逻辑地址 (VA) · 32 bit
								</text>
								<text
									x={506}
									y={27}
									textAnchor="end"
									fill={C.indigoDark}
									fontSize={11}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									{activeExample.va}
								</text>
								{/* VPN 20b field */}
								<rect
									x={172}
									y={34}
									width={196}
									height={28}
									rx={6}
									fill={C.indigoBg}
									stroke={C.indigo}
									strokeWidth={1.5}
									opacity={0.45 + 0.55 * ch1SplitGlow}
								/>
								<text
									x={270}
									y={52}
									textAnchor="middle"
									fill={C.indigoDark}
									fontSize={11.5}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									VPN (20b): {activeExample.vpn}
								</text>
								{/* Offset 12b field */}
								<rect
									x={374}
									y={34}
									width={134}
									height={28}
									rx={6}
									fill={C.skyBg}
									stroke={C.sky}
									strokeWidth={1.5}
									opacity={0.45 + 0.55 * ch1SplitGlow}
								/>
								<text
									x={441}
									y={52}
									textAnchor="middle"
									fill={C.sky}
									fontSize={11.5}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									Off (12b): {activeExample.offset}
								</text>
							</g>

							{/* Top-right 4KB Page Legend Badge */}
							<g>
								<rect
									x={566}
									y={12}
									width={178}
									height={56}
									rx={10}
									fill={C.cardAlt}
									stroke={C.border}
									strokeWidth={1.2}
								/>
								<text
									x={655}
									y={34}
									textAnchor="middle"
									fill={C.textPrimary}
									fontSize={11.5}
									fontWeight={700}
								>
									分页参数（408 标准）
								</text>
								<text
									x={655}
									y={53}
									textAnchor="middle"
									fill={C.textSecondary}
									fontSize={10.5}
									fontFamily={FONT_MONO}
									fontWeight={600}
								>
									Page=4KB · 2²⁰ 页
								</text>
							</g>

							{/* ==================== 3. TLB FAST TABLE ==================== */}
							<g>
								<rect
									x={16}
									y={118}
									width={230}
									height={150}
									rx={10}
									fill="#FFFFFF"
									stroke={
										ch2TlbHit
											? C.emerald
											: ch3TlbMiss || (chIdx === 3 && lf >= 42 && lf < 248)
												? C.amber
												: ch3TlbRefilled || ch4TlbUpdated
													? C.indigo
													: C.border
									}
									strokeWidth={
										ch2TlbHit || ch3TlbMiss || ch3TlbRefilled || ch4TlbUpdated
											? 2.2
											: 1.5
									}
								/>
								{/* Header */}
								<rect
									x={16}
									y={118}
									width={230}
									height={28}
									rx={10}
									fill={C.indigoBg}
								/>
								<rect
									x={16}
									y={136}
									width={230}
									height={10}
									fill={C.indigoBg}
								/>
								<text
									x={26}
									y={136}
									fill={C.indigoDark}
									fontSize={11.5}
									fontWeight={800}
								>
									TLB 快表 (SRAM)
								</text>
								{/* Status pill */}
								{ch2TlbHit ? (
									<g>
										<rect
											x={178}
											y={123}
											width={58}
											height={18}
											rx={9}
											fill={C.emerald}
										/>
										<text
											x={207}
											y={135}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											HIT 命中
										</text>
									</g>
								) : ch3TlbMiss || (chIdx === 3 && lf >= 42 && lf < 248) ? (
									<g>
										<rect
											x={176}
											y={123}
											width={60}
											height={18}
											rx={9}
											fill={C.amber}
										/>
										<text
											x={206}
											y={135}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											MISS 缺
										</text>
									</g>
								) : ch3TlbRefilled || ch4TlbUpdated ? (
									<g>
										<rect
											x={176}
											y={123}
											width={60}
											height={18}
											rx={9}
											fill={C.indigo}
										/>
										<text
											x={206}
											y={135}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											已回填
										</text>
									</g>
								) : null}

								{/* Column headers */}
								<text
									x={30}
									y={160}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									VPN
								</text>
								<text
									x={116}
									y={160}
									textAnchor="middle"
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									V
								</text>
								<text
									x={160}
									y={160}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									PPN 页框
								</text>
								<line
									x1={24}
									y1={165}
									x2={238}
									y2={165}
									stroke={C.border}
									strokeWidth={1}
								/>

								{/* Rows */}
								{tlbRows.map((row, rIdx) => {
									const ry = 170 + rIdx * 23;
									const bg =
										row.highlight === "hit"
											? C.emeraldBg
											: row.highlight === "refill"
												? C.indigoBg
												: rIdx % 2 === 1
													? C.card
													: "transparent";
									const txtColor =
										row.highlight === "hit"
											? C.emerald
											: row.highlight === "refill"
												? C.indigoDark
												: C.textPrimary;
									return (
										<g key={`${row.vpn}-${rIdx}`}>
											<rect
												x={22}
												y={ry}
												width={218}
												height={21}
												rx={4}
												fill={bg}
											/>
											<text
												x={30}
												y={ry + 14}
												fill={txtColor}
												fontSize={10.5}
												fontWeight={row.highlight !== "none" ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{row.vpn}
											</text>
											<text
												x={116}
												y={ry + 14}
												textAnchor="middle"
												fill={C.emerald}
												fontSize={10.5}
												fontWeight={700}
												fontFamily={FONT_MONO}
											>
												{row.valid}
											</text>
											<text
												x={160}
												y={ry + 14}
												fill={txtColor}
												fontSize={10.5}
												fontWeight={row.highlight !== "none" ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{row.ppn}
											</text>
										</g>
									);
								})}
							</g>

							{/* ==================== 4. PAGE TABLE (DRAM) ==================== */}
							<g>
								<rect
									x={276}
									y={118}
									width={258}
									height={150}
									rx={10}
									fill="#FFFFFF"
									stroke={
										ch4PageFault
											? C.rose
											: ch3PtHit || ch4PtUpdated
												? C.emerald
												: C.border
									}
									strokeWidth={
										ch4PageFault || ch3PtHit || ch4PtUpdated ? 2.2 : 1.5
									}
								/>
								<rect
									x={276}
									y={118}
									width={258}
									height={28}
									rx={10}
									fill={C.amberBg}
								/>
								<rect
									x={276}
									y={136}
									width={258}
									height={10}
									fill={C.amberBg}
								/>
								<text
									x={286}
									y={136}
									fill={C.amber}
									fontSize={11.5}
									fontWeight={800}
								>
									主存页表 (Page Table)
								</text>
								{ch3PtHit ? (
									<g>
										<rect
											x={466}
											y={123}
											width={60}
											height={18}
											rx={9}
											fill={C.emerald}
										/>
										<text
											x={496}
											y={135}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											V=1 命中
										</text>
									</g>
								) : ch4PageFault ? (
									<g>
										<rect
											x={458}
											y={123}
											width={68}
											height={18}
											rx={9}
											fill={C.rose}
										/>
										<text
											x={492}
											y={135}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											V=0 缺页!
										</text>
									</g>
								) : ch4PtUpdated ? (
									<g>
										<rect
											x={462}
											y={123}
											width={64}
											height={18}
											rx={9}
											fill={C.emerald}
										/>
										<text
											x={494}
											y={135}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											已置 V=1
										</text>
									</g>
								) : null}

								<text
									x={290}
									y={160}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									VPN
								</text>
								<text
									x={380}
									y={160}
									textAnchor="middle"
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									有效位V
								</text>
								<text
									x={430}
									y={160}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									页框 / 辅存
								</text>
								<line
									x1={284}
									y1={165}
									x2={526}
									y2={165}
									stroke={C.border}
									strokeWidth={1}
								/>

								{ptRows.map((row, rIdx) => {
									const ry = 170 + rIdx * 23;
									const bg =
										row.highlight === "fault"
											? C.roseBg
											: row.highlight === "hit"
												? C.emeraldBg
												: rIdx % 2 === 1
													? C.card
													: "transparent";
									const txtColor =
										row.highlight === "fault"
											? C.rose
											: row.highlight === "hit"
												? C.emerald
												: C.textPrimary;
									return (
										<g key={row.vpn}>
											<rect
												x={282}
												y={ry}
												width={246}
												height={21}
												rx={4}
												fill={bg}
											/>
											<text
												x={290}
												y={ry + 14}
												fill={txtColor}
												fontSize={10.5}
												fontWeight={row.highlight !== "none" ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{row.vpn}
											</text>
											<text
												x={380}
												y={ry + 14}
												textAnchor="middle"
												fill={row.valid === "1" ? C.emerald : C.rose}
												fontSize={10.5}
												fontWeight={800}
												fontFamily={FONT_MONO}
											>
												{row.valid}
											</text>
											<text
												x={430}
												y={ry + 14}
												fill={txtColor}
												fontSize={10.5}
												fontWeight={row.highlight !== "none" ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{row.target}
											</text>
										</g>
									);
								})}
							</g>

							{/* ==================== 5. DISK / SWAP SPACE ==================== */}
							<g>
								<rect
									x={566}
									y={118}
									width={178}
									height={150}
									rx={10}
									fill="#FFFFFF"
									stroke={
										ch4DiskActive
											? C.rose
											: ch4PtUpdated
												? C.emerald
												: C.border
									}
									strokeWidth={ch4DiskActive || ch4PtUpdated ? 2.2 : 1.5}
								/>
								<rect
									x={566}
									y={118}
									width={178}
									height={28}
									rx={10}
									fill={C.roseBg}
								/>
								<rect
									x={566}
									y={136}
									width={178}
									height={10}
									fill={C.roseBg}
								/>
								<text
									x={578}
									y={136}
									fill={C.rose}
									fontSize={11.5}
									fontWeight={800}
								>
									外存 / 磁盘对换区
								</text>

								{/* Disk Platter Icon */}
								<ellipse
									cx={655}
									cy={170}
									rx={44}
									ry={10}
									fill={ch4DiskActive ? C.roseBg : C.cardAlt}
									stroke={ch4DiskActive ? C.rose : "#94A3B8"}
									strokeWidth={1.5}
								/>
								<path
									d="M 611 170 L 611 196 A 44 10 0 0 0 699 196 L 699 170"
									fill={ch4DiskActive ? "#FFF1F2" : C.card}
									stroke={ch4DiskActive ? C.rose : "#94A3B8"}
									strokeWidth={1.5}
								/>
								<text
									x={655}
									y={192}
									textAnchor="middle"
									fill={ch4DiskActive ? C.rose : C.textPrimary}
									fontSize={10.5}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									Disk#42
								</text>

								<text
									x={655}
									y={224}
									textAnchor="middle"
									fill={C.textSecondary}
									fontSize={10}
									fontWeight={600}
								>
									存放页 VPN 0x00007
								</text>

								<rect
									x={582}
									y={235}
									width={146}
									height={22}
									rx={6}
									fill={
										ch4DiskActive
											? C.roseBg
											: ch4PtUpdated
												? C.emeraldBg
												: C.cardAlt
									}
								/>
								<text
									x={655}
									y={250}
									textAnchor="middle"
									fill={
										ch4DiskActive
											? C.rose
											: ch4PtUpdated
												? C.emerald
												: C.textMuted
									}
									fontSize={10}
									fontWeight={700}
								>
									{ch4DiskActive
										? "OS 缺页调入页框 0x0002E"
										: ch4PtUpdated
											? "已换入主存 · 待重执"
											: "空闲待命（无缺页）"}
								</text>
							</g>

							{/* ==================== 6. PHYSICAL ADDRESS REGISTER ==================== */}
							<g>
								<rect
									x={16}
									y={318}
									width={370}
									height={62}
									rx={10}
									fill="#FFFFFF"
									stroke={paResolved ? ch.accent : C.border}
									strokeWidth={paResolved ? 2.2 : 1.5}
								/>
								<text
									x={28}
									y={335}
									fill={C.textSecondary}
									fontSize={10.5}
									fontWeight={700}
								>
									物理地址 (PA) · 32 bit
								</text>
								<text
									x={374}
									y={335}
									textAnchor="end"
									fill={paResolved ? ch.accent : C.textMuted}
									fontSize={11}
									fontWeight={800}
									fontFamily={FONT_MONO}
								>
									{paResolved ? activeExample.pa : "等待页框号拼接..."}
								</text>

								{chIdx === 4 ? (
									/* Chapter 05: Cache 3-way split view of PA */
									<g>
										<rect
											x={26}
											y={343}
											width={168}
											height={28}
											rx={6}
											fill={C.indigoBg}
											stroke={C.indigo}
											strokeWidth={1.4}
										/>
										<text
											x={110}
											y={361}
											textAnchor="middle"
											fill={C.indigoDark}
											fontSize={10.5}
											fontWeight={800}
											fontFamily={FONT_MONO}
										>
											Tag(20b): {activeExample.tag}
										</text>

										<rect
											x={198}
											y={343}
											width={88}
											height={28}
											rx={6}
											fill={C.skyBg}
											stroke={C.sky}
											strokeWidth={1.4}
										/>
										<text
											x={242}
											y={361}
											textAnchor="middle"
											fill={C.sky}
											fontSize={10.5}
											fontWeight={800}
											fontFamily={FONT_MONO}
										>
											Idx(6b):{activeExample.indexHex}
										</text>

										<rect
											x={290}
											y={343}
											width={86}
											height={28}
											rx={6}
											fill={C.emeraldBg}
											stroke={C.emerald}
											strokeWidth={1.4}
										/>
										<text
											x={333}
											y={361}
											textAnchor="middle"
											fill={C.emerald}
											fontSize={10.5}
											fontWeight={800}
											fontFamily={FONT_MONO}
										>
											Off(6b):{activeExample.blockOffHex}
										</text>
									</g>
								) : (
									/* Chapters 01–04: PPN (20b) | Offset (12b) */
									<g>
										<rect
											x={26}
											y={343}
											width={202}
											height={28}
											rx={6}
											fill={paResolved ? C.emeraldBg : C.cardAlt}
											stroke={paResolved ? C.emerald : C.border}
											strokeWidth={1.4}
										/>
										<text
											x={127}
											y={361}
											textAnchor="middle"
											fill={paResolved ? C.emerald : C.textMuted}
											fontSize={11.5}
											fontWeight={800}
											fontFamily={FONT_MONO}
										>
											PPN (20b): {paResolved ? activeExample.ppn : "?????"}
										</text>

										<rect
											x={234}
											y={343}
											width={142}
											height={28}
											rx={6}
											fill={C.skyBg}
											stroke={C.sky}
											strokeWidth={1.4}
										/>
										<text
											x={305}
											y={361}
											textAnchor="middle"
											fill={C.sky}
											fontSize={11.5}
											fontWeight={800}
											fontFamily={FONT_MONO}
										>
											Off (12b): {activeExample.offset}
										</text>
									</g>
								)}
							</g>

							{/* ==================== 7. MAIN MEMORY DRAM ==================== */}
							<g>
								<rect
									x={16}
									y={418}
									width={370}
									height={76}
									rx={10}
									fill="#FFFFFF"
									stroke={
										ch2PaReady || ch3PaReady || ch5CacheMissPhase
											? ch.accent
											: C.border
									}
									strokeWidth={
										ch2PaReady || ch3PaReady || ch5CacheMissPhase ? 2 : 1.5
									}
								/>
								<text
									x={28}
									y={436}
									fill={C.textPrimary}
									fontSize={11}
									fontWeight={800}
								>
									主存物理页框 (DRAM · ~100ns)
								</text>
								<text
									x={374}
									y={436}
									textAnchor="end"
									fill={C.textMuted}
									fontSize={10}
									fontFamily={FONT_MONO}
								>
									按 PA 读取字/块
								</text>

								{[
									{
										frameId: "0x0000A",
										vpn: "VPN 3",
										active: ch2PaReady || ch5CacheMissPhase,
										color: C.emerald,
										bg: C.emeraldBg,
									},
									{
										frameId: "0x0001C",
										vpn: "VPN 5",
										active: ch3PaReady,
										color: C.amber,
										bg: C.amberBg,
									},
									{
										frameId: "0x0002E",
										vpn: ch4PtUpdated ? "VPN 7(新)" : "空闲页框",
										active: ch4PtUpdated,
										color: C.rose,
										bg: C.roseBg,
									},
								].map((blk, bIdx) => {
									const bx = 26 + bIdx * 118;
									return (
										<g key={blk.frameId}>
											<rect
												x={bx}
												y={445}
												width={110}
												height={38}
												rx={7}
												fill={blk.active ? blk.bg : C.card}
												stroke={blk.active ? blk.color : C.border}
												strokeWidth={blk.active ? 1.8 : 1.2}
											/>
											<text
												x={bx + 55}
												y={461}
												textAnchor="middle"
												fill={blk.active ? blk.color : C.textPrimary}
												fontSize={10.5}
												fontWeight={800}
												fontFamily={FONT_MONO}
											>
												{blk.frameId}
											</text>
											<text
												x={bx + 55}
												y={476}
												textAnchor="middle"
												fill={blk.active ? blk.color : C.textSecondary}
												fontSize={9.5}
												fontWeight={600}
											>
												{blk.vpn}
											</text>
										</g>
									);
								})}
							</g>

							{/* ==================== 8. CACHE (SRAM) ==================== */}
							<g>
								<rect
									x={420}
									y={304}
									width={324}
									height={190}
									rx={10}
									fill="#FFFFFF"
									stroke={
										ch5CacheHitPhase
											? C.emerald
											: ch5CacheMissPhase
												? C.amber
												: C.border
									}
									strokeWidth={chIdx === 4 ? 2.2 : 1.5}
								/>
								<rect
									x={420}
									y={304}
									width={324}
									height={28}
									rx={10}
									fill={C.skyBg}
								/>
								<rect
									x={420}
									y={322}
									width={324}
									height={10}
									fill={C.skyBg}
								/>
								<text
									x={432}
									y={322}
									fill={C.sky}
									fontSize={11.5}
									fontWeight={800}
								>
									Cache 高速缓冲 (64组 · 64B块)
								</text>
								{ch5CacheHitPhase ? (
									<g>
										<rect
											x={664}
											y={309}
											width={70}
											height={18}
											rx={9}
											fill={C.emerald}
										/>
										<text
											x={699}
											y={321}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											CACHE 命中
										</text>
									</g>
								) : ch5CacheMissPhase ? (
									<g>
										<rect
											x={662}
											y={309}
											width={72}
											height={18}
											rx={9}
											fill={C.amber}
										/>
										<text
											x={698}
											y={321}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											MISS 补块
										</text>
									</g>
								) : null}

								{/* Cache Table Headers */}
								<text
									x={434}
									y={347}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									Set
								</text>
								<text
									x={482}
									y={347}
									textAnchor="middle"
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									V
								</text>
								<text
									x={512}
									y={347}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									Tag (20b)
								</text>
								<text
									x={612}
									y={347}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									64B Data Block
								</text>
								<line
									x1={428}
									y1={352}
									x2={736}
									y2={352}
									stroke={C.border}
									strokeWidth={1}
								/>

								{[
									{ set: "0x05", v: "1", tag: "0x00004", data: "Block[0x00004140]" },
									{
										set: "0x06",
										v: "1",
										tag: ch5CacheMissPhase ? "0x00019" : "0x0000A",
										data: ch5CacheMissPhase
											? "Tag 不符 → 读主存"
											: "Word @ +0x24 ✓",
										isTarget: true,
									},
									{ set: "0x0B", v: "1", tag: "0x0001C", data: "Block[0x0001C2C0]" },
									{ set: "0x0F", v: "0", tag: "-------", data: "(Empty Line)" },
								].map((cRow, cIdx) => {
									const cy = 357 + cIdx * 23;
									const isHitRow = cRow.isTarget && ch5CacheHitPhase;
									const isMissRow = cRow.isTarget && ch5CacheMissPhase;
									const rowBg = isHitRow
										? C.emeraldBg
										: isMissRow
											? C.amberBg
											: cIdx % 2 === 1
												? C.card
												: "transparent";
									const rowColor = isHitRow
										? C.emerald
										: isMissRow
											? C.amber
											: C.textPrimary;
									return (
										<g key={cRow.set}>
											<rect
												x={428}
												y={cy}
												width={308}
												height={21}
												rx={4}
												fill={rowBg}
											/>
											<text
												x={434}
												y={cy + 14}
												fill={rowColor}
												fontSize={10}
												fontWeight={cRow.isTarget && chIdx === 4 ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{cRow.set}
											</text>
											<text
												x={482}
												y={cy + 14}
												textAnchor="middle"
												fill={cRow.v === "1" ? C.emerald : C.textMuted}
												fontSize={10}
												fontWeight={700}
												fontFamily={FONT_MONO}
											>
												{cRow.v}
											</text>
											<text
												x={512}
												y={cy + 14}
												fill={rowColor}
												fontSize={10}
												fontWeight={cRow.isTarget && chIdx === 4 ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{cRow.tag}
											</text>
											<text
												x={612}
												y={cy + 14}
												fill={rowColor}
												fontSize={9.5}
												fontWeight={cRow.isTarget && chIdx === 4 ? 700 : 500}
												fontFamily={FONT_MONO}
											>
												{cRow.data}
											</text>
										</g>
									);
								})}

								{/* Tag Comparator Box */}
								<rect
									x={430}
									y={456}
									width={304}
									height={28}
									rx={7}
									fill={
										ch5CacheHitPhase
											? C.emeraldBg
											: ch5CacheMissPhase
												? C.amberBg
												: C.cardAlt
									}
									stroke={
										ch5CacheHitPhase
											? C.emerald
											: ch5CacheMissPhase
												? C.amber
												: C.border
									}
									strokeWidth={1.3}
								/>
								<text
									x={582}
									y={474}
									textAnchor="middle"
									fill={
										ch5CacheHitPhase
											? C.emerald
											: ch5CacheMissPhase
												? C.amber
												: C.textSecondary
									}
									fontSize={10.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									{ch5CacheHitPhase
										? "Tag 比较: 0x0000A == 0x0000A & V=1 → 命中返 CPU!"
										: ch5CacheMissPhase
											? "Tag 比较: 0x0000A != 0x00019 → 缺失, 从主存补 64B"
											: "物理地址 PA 送入 Cache：先按 Index 选组，再比 Tag"}
								</text>
							</g>

							{/* ==================== ANIMATED GLOWING PACKETS ==================== */}
							{/* Ch 01 Packets */}
							<GlowingPacket
								points={WIRES.cpuToVa}
								progress={ch1CpuPkt}
								color={C.indigo}
								label="VA"
							/>
							<GlowingPacket
								points={WIRES.offsetBypass}
								progress={ch1OffsetPkt}
								color={C.sky}
								label="0x1A4"
							/>

							{/* Ch 02 Packets (Path A: TLB Hit) */}
							<GlowingPacket
								points={WIRES.vpnToTlb}
								progress={ch2VpnToTlb}
								color={C.indigo}
								label="0x00003"
							/>
							<GlowingPacket
								points={WIRES.tlbToPa}
								progress={ch2TlbToPa}
								color={C.emerald}
								label="0x0000A"
							/>
							<GlowingPacket
								points={WIRES.offsetBypass}
								progress={ch2OffsetPkt}
								color={C.sky}
								label="0x1A4"
							/>
							<GlowingPacket
								points={WIRES.paToMem}
								progress={ch2PaToMem}
								color={C.emerald}
								label="1次访存"
							/>

							{/* Ch 03 Packets (Path B: TLB Miss -> PT Hit -> Refill) */}
							<GlowingPacket
								points={WIRES.vpnToTlb}
								progress={ch3VpnToTlb}
								color={C.indigo}
								label="0x00005"
							/>
							<GlowingPacket
								points={WIRES.tlbToPt}
								progress={ch3TlbToPt}
								color={C.amber}
								label="查页表"
							/>
							<GlowingPacket
								points={WIRES.ptRefillTlb}
								progress={ch3PtRefill}
								color={C.indigo}
								label="回填TLB"
							/>
							<GlowingPacket
								points={WIRES.ptToPa}
								progress={ch3PtToPa}
								color={C.amber}
								label="0x0001C"
							/>
							<GlowingPacket
								points={WIRES.offsetBypass}
								progress={ch3OffsetPkt}
								color={C.sky}
								label="0x2C8"
							/>
							<GlowingPacket
								points={WIRES.paToMem}
								progress={ch3PaToMem}
								color={C.amber}
								label="第2次访存"
							/>

							{/* Ch 04 Packets (Path C: Page Fault -> Disk -> Update -> Restart) */}
							<GlowingPacket
								points={WIRES.vpnToTlb}
								progress={ch4VpnToTlb}
								color={C.indigo}
								label="0x00007"
							/>
							<GlowingPacket
								points={WIRES.tlbToPt}
								progress={ch4TlbToPt}
								color={C.rose}
								label="查页表"
							/>
							<GlowingPacket
								points={WIRES.ptToDisk}
								progress={ch4PtToDisk}
								color={C.rose}
								label="缺页中断"
							/>
							<GlowingPacket
								points={WIRES.diskToPt}
								progress={ch4DiskToPt}
								color={C.emerald}
								label="换入0x2E"
							/>
							<GlowingPacket
								points={WIRES.ptRefillTlb}
								progress={ch4PtRefill}
								color={C.indigo}
								label="更新TLB"
							/>
							<GlowingPacket
								points={WIRES.tlbToPa}
								progress={ch4RestartToPa}
								color={C.emerald}
								label="重执命中"
							/>
							<GlowingPacket
								points={WIRES.offsetBypass}
								progress={ch4OffsetPkt}
								color={C.sky}
								label="0x3F0"
							/>

							{/* Ch 05 Packets (Cache Lookup & Miss Fill) */}
							<GlowingPacket
								points={WIRES.paToCache}
								progress={ch5PaToCache}
								color={C.sky}
								label="查Cache"
							/>
							<GlowingPacket
								points={WIRES.cacheToMem}
								progress={ch5CacheToMem}
								color={C.amber}
								label="补64B块"
							/>
						</svg>
					</div>
				</div>

				{/* --------------------------------------------------------------
				    RIGHT PANE: LIVE STATE CARDS + 408 COMBINATION TABLE
				    -------------------------------------------------------------- */}
				<div
					style={{
						flex: 1,
						minWidth: 0,
						display: "flex",
						flexDirection: "column",
						gap: 10,
					}}
				>
					{/* CARD 1: LIVE BIT BREAKDOWN */}
					<div
						style={{
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							borderRadius: 12,
							padding: "10px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 7,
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
								实时地址位拆分（32-bit）
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 11.5,
									fontWeight: 700,
									color: C.indigoDark,
									backgroundColor: C.indigoBg,
									padding: "1px 7px",
									borderRadius: 6,
								}}
							>
								VA {activeExample.va}
							</span>
						</div>

						{/* Visual proportional bit bar */}
						<div style={{ display: "flex", gap: 4, height: 34 }}>
							<div
								style={{
									flex: 20,
									backgroundColor: C.indigoBg,
									border: `1.5px solid ${C.indigo}`,
									borderRadius: 7,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
									lineHeight: 1.15,
								}}
							>
								<span
									style={{
										fontSize: 9.5,
										fontWeight: 700,
										color: C.indigo,
									}}
								>
									{chIdx === 4 ? "Tag (20b)" : "VPN (20b)"}
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 11.5,
										fontWeight: 800,
										color: C.indigoDark,
									}}
								>
									{chIdx === 4 ? activeExample.tag : activeExample.vpn}
								</span>
							</div>

							{chIdx === 4 ? (
								<>
									<div
										style={{
											flex: 6,
											backgroundColor: C.skyBg,
											border: `1.5px solid ${C.sky}`,
											borderRadius: 7,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
											lineHeight: 1.15,
										}}
									>
										<span
											style={{ fontSize: 9, fontWeight: 700, color: C.sky }}
										>
											Idx(6b)
										</span>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 11,
												fontWeight: 800,
												color: C.sky,
											}}
										>
											{activeExample.indexHex}
										</span>
									</div>
									<div
										style={{
											flex: 6,
											backgroundColor: C.emeraldBg,
											border: `1.5px solid ${C.emerald}`,
											borderRadius: 7,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
											lineHeight: 1.15,
										}}
									>
										<span
											style={{
												fontSize: 9,
												fontWeight: 700,
												color: C.emerald,
											}}
										>
											Off(6b)
										</span>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 11,
												fontWeight: 800,
												color: C.emerald,
											}}
										>
											{activeExample.blockOffHex}
										</span>
									</div>
								</>
							) : (
								<div
									style={{
										flex: 12,
										backgroundColor: C.skyBg,
										border: `1.5px solid ${C.sky}`,
										borderRadius: 7,
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										justifyContent: "center",
										lineHeight: 1.15,
									}}
								>
									<span
										style={{ fontSize: 9.5, fontWeight: 700, color: C.sky }}
									>
										Offset (12b)
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 11.5,
											fontWeight: 800,
											color: C.sky,
										}}
									>
										{activeExample.offset}
									</span>
								</div>
							)}
						</div>

						{/* Concise mapping line */}
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								fontSize: 11,
								color: C.textSecondary,
								fontFamily: FONT_MONO,
							}}
						>
							<span>
								页号 #{activeExample.vpnDec} · 偏移 {activeExample.offsetDec}B
							</span>
							<span
								style={{
									fontWeight: 700,
									color: paResolved ? C.emerald : C.textMuted,
								}}
							>
								PA: {paResolved ? activeExample.pa : "待映射"}
							</span>
						</div>
					</div>

					{/* CARD 2: MEMORY ACCESS & LATENCY TRACKER */}
					<div
						style={{
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							borderRadius: 12,
							padding: "10px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 8,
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
								访存次数与流水线状态
							</span>
							<span
								style={{
									fontSize: 11,
									fontWeight: 700,
									color: tracker.memColor,
								}}
							>
								{tracker.pathLabel}
							</span>
						</div>

						{/* 3 KPI tiles */}
						<div style={{ display: "flex", gap: 6 }}>
							<div
								style={{
									flex: 1.2,
									backgroundColor: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 8,
									padding: "5px 8px",
								}}
							>
								<div style={{ fontSize: 10, color: C.textMuted }}>
									主存访问次数
								</div>
								<div
									style={{
										fontSize: 13.5,
										fontWeight: 800,
										color: tracker.memColor,
										fontFamily: FONT_MONO,
									}}
								>
									{tracker.memCount}
								</div>
							</div>
							<div
								style={{
									flex: 1,
									backgroundColor: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 8,
									padding: "5px 8px",
								}}
							>
								<div style={{ fontSize: 10, color: C.textMuted }}>
									典型耗时
								</div>
								<div
									style={{
										fontSize: 13.5,
										fontWeight: 800,
										color: C.textPrimary,
										fontFamily: FONT_MONO,
									}}
								>
									{tracker.latency}
								</div>
							</div>
							<div
								style={{
									flex: 1,
									backgroundColor: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 8,
									padding: "5px 8px",
								}}
							>
								<div style={{ fontSize: 10, color: C.textMuted }}>
									页框号 PPN
								</div>
								<div
									style={{
										fontSize: 13.5,
										fontWeight: 800,
										color: paResolved ? C.emerald : C.textMuted,
										fontFamily: FONT_MONO,
									}}
								>
									{paResolved ? activeExample.ppn : "--"}
								</div>
							</div>
						</div>

						{/* 3 Micro-steps checklist */}
						<div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
							{tracker.steps.map((st, sIdx) => (
								<div
									key={st.text}
									style={{
										display: "flex",
										alignItems: "center",
										gap: 7,
										fontSize: 11.5,
										fontWeight: st.done ? 700 : 500,
										color: st.done ? C.textPrimary : C.textMuted,
									}}
								>
									<span
										style={{
											width: 15,
											height: 15,
											borderRadius: 999,
											backgroundColor: st.done ? ch.accent : C.cardAlt,
											color: st.done ? "#FFFFFF" : C.textMuted,
											fontSize: 9.5,
											fontWeight: 800,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											flexShrink: 0,
										}}
									>
										{st.done ? "✓" : sIdx + 1}
									</span>
									<span>{st.text}</span>
								</div>
							))}
						</div>
					</div>

					{/* CARD 3: 408 CLASSIC TLB / PAGE / CACHE COMBINATION TABLE */}
					<div
						style={{
							flex: 1,
							minHeight: 0,
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							borderRadius: 12,
							padding: "10px 12px",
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
							<span
								style={{
									fontSize: 12.5,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								408 高频真题：TLB / 页表 / Cache 组合判定
							</span>
							<span
								style={{
									fontSize: 10.5,
									fontWeight: 700,
									color: C.rose,
									backgroundColor: C.roseBg,
									padding: "1px 6px",
									borderRadius: 6,
								}}
							>
								必考判定
							</span>
						</div>

						<div
							style={{
								display: "grid",
								gridTemplateColumns: "46px 46px 46px 52px 1fr",
								alignItems: "center",
								gap: 4,
								padding: "3px 6px",
								fontSize: 10,
								fontWeight: 700,
								color: C.textMuted,
								borderBottom: `1px solid ${C.border}`,
							}}
						>
							<span style={{ textAlign: "center" }}>TLB</span>
							<span style={{ textAlign: "center" }}>页表</span>
							<span style={{ textAlign: "center" }}>Cache</span>
							<span style={{ textAlign: "center" }}>组合</span>
							<span>408 核心解析</span>
						</div>

						<div
							style={{
								display: "flex",
								flexDirection: "column",
								gap: 4,
								flex: 1,
								justifyContent: "space-between",
							}}
						>
							{COMBO_ROWS.map((row) => {
								const isHighlighted = activeComboIds.includes(row.id);
								const borderColor = isHighlighted
									? row.possible
										? C.emerald
										: C.rose
									: "transparent";
								const bgColor = isHighlighted
									? row.possible
										? C.emeraldBg
										: C.roseBg
									: C.bg;

								return (
									<div
										key={row.id}
										style={{
											display: "grid",
											gridTemplateColumns: "46px 46px 46px 52px 1fr",
											alignItems: "center",
											gap: 4,
											padding: "4px 6px",
											borderRadius: 7,
											backgroundColor: bgColor,
											border: `1.5px solid ${borderColor}`,
										}}
									>
										<div style={{ textAlign: "center" }}>
											<StatusCell val={row.tlb} />
										</div>
										<div style={{ textAlign: "center" }}>
											<StatusCell val={row.page} />
										</div>
										<div style={{ textAlign: "center" }}>
											<StatusCell val={row.cache} />
										</div>
										<div
											style={{
												textAlign: "center",
												fontSize: 10.5,
												fontWeight: 800,
												color: row.possible ? C.emerald : C.rose,
											}}
										>
											{row.possible ? "✓ 可能" : "✗ 不能"}
										</div>
										<div
											style={{
												fontSize: 10.5,
												fontWeight: isHighlighted ? 700 : 500,
												color: isHighlighted ? C.textPrimary : C.textSecondary,
												lineHeight: 1.2,
											}}
										>
											{row.reason}
										</div>
									</div>
								);
							})}
						</div>
					</div>
				</div>
			</div>

			{/* ==================================================================
			    BAND 4: BOTTOM 408 MNEMONIC FOOTER
			    ================================================================== */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					padding: "6px 14px",
					borderRadius: 8,
					backgroundColor: C.card,
					border: `1px solid ${C.border}`,
					height: 32,
					flexShrink: 0,
					boxSizing: "border-box",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span
						style={{
							padding: "2px 7px",
							borderRadius: 5,
							backgroundColor: C.indigoBg,
							color: C.indigoDark,
							fontSize: 10.5,
							fontWeight: 800,
							flexShrink: 0,
						}}
					>
						408 考点口诀
					</span>
					<span
						style={{
							fontSize: 12,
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
					Aqua Blog · 408 Virtual Memory &amp; TLB
				</div>
			</div>
		</AbsoluteFill>
	);
};

export default OsVirtualMemoryTlbLesson;
