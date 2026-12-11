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
export const DURATION_IN_FRAMES = 3600;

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
// 5 CHAPTERS — 3600 FRAMES TOTAL (120.0s @ 30fps)
// ============================================================================
export const CHAPTERS: ChapterMeta[] = [
	{
		id: "va-split",
		num: "01",
		label: "01 逻辑地址拆分",
		frame: 0,
		duration: 600,
		description:
			"32位逻辑地址按 4KB 页面拆分为 20位虚页号 (VPN) 与 12位页内偏移 (Offset)，Offset 变换前后不变",
		accent: C.indigo,
		accentBg: C.indigoBg,
		formula: "32b VA = VPN (20b) | Offset (12b) · Page = 2¹² = 4 KB",
		mnemonic:
			"页大小 4KB = 2¹²B ⇒ 低 12 位为页内偏移 Offset（直通物理地址），高 20 位为虚页号 VPN",
	},
	{
		id: "path-a-tlb-hit",
		num: "02",
		label: "02 路径 A：TLB 命中直达",
		frame: 600,
		duration: 720,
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
		frame: 1320,
		duration: 720,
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
		frame: 2040,
		duration: 780,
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
		frame: 2820,
		duration: 780,
		description:
			"32位物理地址按 Tag(20b)|Index(6b)|Offset(6b) 查 Cache；牢记 TLB 命中⇒页表必中、Cache 命中⇒页表必中",
		accent: C.sky,
		accentBg: C.skyBg,
		formula: "32b PA = Tag (20b) | Index (6b) | Offset (6b) · 64B × 64组",
		mnemonic:
			"408 铁律：TLB 命中⇒页表必命中；Cache 命中⇒页表必命中；缺页时 Cache 绝不可能命中！",
	},
];

// ============================================================================
// 3-BEAT PEDAGOGICAL SUB-STEP DEFINITIONS
// Each sub-step enforces:
//   Beat 1 (0%–35%):  "① 先读要点（停顿）" — Plain Chinese intro + pulsing focus ring
//   Beat 2 (35%–75%): "② 路径演示" — Smooth signal flow & hardware state update
//   Beat 3 (75%–100%):"③ 状态确认" — Hold completed state + clear conclusion
// ============================================================================
type HardwareModuleId =
	| "cpu"
	| "va"
	| "tlb"
	| "pt"
	| "disk"
	| "pa"
	| "mem"
	| "cache";

type BeatPhase = "read" | "animate" | "confirm";

interface SubStepDef {
	start: number; // local frame start inside chapter
	end: number; // local frame end inside chapter
	focusModules: HardwareModuleId[];
	readText: string;
	animateText: string;
	confirmText: string;
}

const CHAPTER_STEPS: SubStepDef[][] = [
	// Chapter 01 (0..600): 2 sub-steps × 300f (10.0s each)
	[
		{
			start: 0,
			end: 300,
			focusModules: ["cpu", "va"],
			readText:
				"CPU 访存时发出 32 位逻辑地址 0x000031A4；因页大小 4KB = 2¹²B，硬件自动把它切成高 20 位虚页号 VPN 和低 12 位页内偏移 Offset。",
			animateText:
				"正在将 0x000031A4 送入逻辑地址寄存器，并拆分为高 20 位 VPN = 0x00003（第 3 号虚页）与低 12 位 Offset = 0x1A4。",
			confirmText:
				"拆分完成：高 20 位 VPN = 0x00003 需要查表翻译成物理页框号；低 12 位 Offset = 0x1A4（页内第 420 字节）已直接确定。",
		},
		{
			start: 300,
			end: 600,
			focusModules: ["va", "pa"],
			readText:
				"虚拟页和物理页框大小完全相同（都是 4KB），数据在页内的相对位置不变——所以低 12 位 Offset 会沿右侧通道直接送往物理地址。",
			animateText:
				"正在演示 Offset = 0x1A4 沿右侧蓝色直通线原样送入物理地址 PA 的低 12 位，完全不需要经过任何查表翻译。",
			confirmText:
				"地址变换的本质只是「把 20 位虚页号 VPN 翻译为 20 位物理页框号 PPN」，低 12 位页内偏移 Offset 原样保留不变。",
		},
	],
	// Chapter 02 (0..720): 3 sub-steps × 240f (8.0s each)
	[
		{
			start: 0,
			end: 240,
			focusModules: ["va", "tlb"],
			readText:
				"为避免每次都去慢速主存查页表，MMU 会先拿 VPN = 0x00003 去查 CPU 内部的高速快表 TLB（SRAM 并行比较，约 10 ns）。",
			animateText:
				"VPN = 0x00003 送入 TLB 快表并行匹配，瞬间命中有效表项（V=1），直接读出物理页框号 PPN = 0x0000A！",
			confirmText:
				"TLB 快表命中！直接拿到物理页框号 0x0000A，彻底跳过主存页表，省下了 1 次慢速主存访问。",
		},
		{
			start: 240,
			end: 480,
			focusModules: ["tlb", "pa"],
			readText:
				"拿到页框号 PPN = 0x0000A 后，硬件把它与右侧直通而来的页内偏移 Offset = 0x1A4 拼接，组合成完整的 32 位物理地址。",
			animateText:
				"TLB 命中直达输出 PPN = 0x0000A，与 Offset = 0x1A4 在物理地址寄存器中汇合，拼出 PA = 0x0000A1A4。",
			confirmText:
				"32 位物理地址 PA = 0x0000A1A4 拼接完成（高 20 位页框 0x0000A + 低 12 位偏移 0x1A4），准备访存取数。",
		},
		{
			start: 480,
			end: 720,
			focusModules: ["pa", "mem"],
			readText:
				"现在用拼好的物理地址 0x0000A1A4 直接访问主存 DRAM 的 0x0000A 号页框读取目标数据——全程只需这 1 次主存访问。",
			animateText:
				"物理地址下发至主存 DRAM，定位 0x0000A 号物理页框并完成唯一 1 次主存访问（约 100 ns）。",
			confirmText:
				"路径 A 仅访存 1 次（总耗时约 10 + 100 = 110 ns）。TLB 命中率 α 越高，有效访存时间 EAT 越接近单次主存时间。",
		},
	],
	// Chapter 03 (0..720): 3 sub-steps × 240f (8.0s each)
	[
		{
			start: 0,
			end: 240,
			focusModules: ["tlb", "pt"],
			readText:
				"本次访问逻辑地址 0x000052C8（VPN = 0x00005）。硬件先查 TLB 快表，如果快表里没有记录（MISS），就必须转去查主存页表。",
			animateText:
				"VPN = 0x00005 在 TLB 中未命中（MISS 缺），硬件随即发起第 1 次主存访问，按「页表基址 + 页号」查询主存页表。",
			confirmText:
				"TLB 容量有限导致本次未命中，转查主存中的慢表已消耗第 1 次主存访问（100 ns）。",
		},
		{
			start: 240,
			end: 480,
			focusModules: ["pt", "tlb"],
			readText:
				"在主存页表中查到 VPN 0x00005 的有效位 V=1（说明页已在主存），得到页框号 0x0001C；按局部性原理，同时把该映射回填进 TLB。",
			animateText:
				"主存页表 V=1 命中！读出页框 0x0001C 的同时，沿虚线通道把「0x00005 → 0x0001C」回填写入 TLB 快表。",
			confirmText:
				"慢表命中并完成 TLB 回填！以后再访问第 5 号虚页时，就能直接走路径 A 在快表中瞬间命中。",
		},
		{
			start: 480,
			end: 720,
			focusModules: ["pa", "mem"],
			readText:
				"把页表查到的页框号 0x0001C 与直通偏移 0x2C8 拼成物理地址 0x0001C2C8，再发起第 2 次主存访问读取目标数据。",
			animateText:
				"PPN = 0x0001C 与 Offset = 0x2C8 拼得 PA = 0x0001C2C8，随即下发至主存 DRAM 0x0001C 号页框执行第 2 次访存。",
			confirmText:
				"路径 B 共需 2 次主存访问（1 次查页表 + 1 次读数据），串行总耗时 = 10 + 2×100 = 210 ns。",
		},
	],
	// Chapter 04 (0..780): 3 sub-steps × 260f (8.67s each)
	[
		{
			start: 0,
			end: 260,
			focusModules: ["tlb", "pt"],
			readText:
				"本次访问逻辑地址 0x000073F0（VPN = 0x00007）。先查 TLB 缺失，再查主存页表时发现有效位 V=0——该页根本还没调入主存！",
			animateText:
				"VPN = 0x00007 先在 TLB 缺失，转查主存页表看到 V=0、位置在 Disk#42，硬件立刻触发「缺页中断」！",
			confirmText:
				"缺页中断属于内中断（故障 Fault）：CPU 立即暂停当前指令并保存现场，陷入操作系统内核执行缺页处理程序。",
		},
		{
			start: 260,
			end: 520,
			focusModules: ["pt", "disk"],
			readText:
				"OS 缺页处理程序按页表给出的外存地址 Disk#42 发起磁盘 I/O（毫秒级，极慢），将该页换入主存空闲页框 0x0002E 并修改页表。",
			animateText:
				"OS 从外存 Disk#42 读取第 7 号页调入主存页框 0x0002E，并将主存页表对应表项修改为 V=1、PPN=0x0002E。",
			confirmText:
				"调页完成！主存页表已更新为 V=1（页框 0x0002E），接下来 OS 同步更新 TLB 并返回用户态。",
		},
		{
			start: 520,
			end: 780,
			focusModules: ["tlb", "pa", "mem"],
			readText:
				"408 必考细节：缺页中断返回后，CPU 不会跳过当前指令，而是「重新执行」刚才引发缺页的那条指令，重新翻译地址并取数！",
			animateText:
				"新映射同步写入 TLB 后重执原指令，TLB 直接命中输出 0x0002E，与偏移 0x3F0 拼得 PA = 0x0002E3F0 并访问主存。",
			confirmText:
				"重执指令成功！牢记：缺页中断是内中断（故障），必须重执原指令，且磁盘 I/O (~ms) 远慢于主存 (~100ns)。",
		},
	],
	// Chapter 05 (0..780): 3 sub-steps × 260f (8.67s each)
	[
		{
			start: 0,
			end: 260,
			focusModules: ["pa", "cache"],
			readText:
				"拼出物理地址 PA = 0x0000A1A4 后，访存前先查高速缓冲 Cache！按 64 组 × 64B 块拆分为 Tag(20b)=0x0000A、Index(6b)=0x06、偏移=0x24。",
			animateText:
				"PA 送入 Cache：先用组号 Index = 0x06 选中对应组，再比较标记 Tag (0x0000A == 0x0000A) 且 V=1，Cache 命中！",
			confirmText:
				"Cache 命中！直接按块内偏移 +0x24 取出目标字返给 CPU，连主存 DRAM 都无需访问（仅约 11 ns）。",
		},
		{
			start: 260,
			end: 520,
			focusModules: ["cache", "mem"],
			readText:
				"如果 Set 0x06 中存放的 Tag 与物理地址不符（或 V=0），就会发生 Cache 缺失（Miss），此时必须去主存 DRAM 按块调入。",
			animateText:
				"Set 0x06 比较发现 Tag 0x00019 ≠ 0x0000A（MISS 补块），硬件按物理地址向主存 DRAM 读取整个 64B 数据块回填 Cache。",
			confirmText:
				"Cache 缺失时从主存补入 64B 块再返 CPU；因为已经拿到了有效物理页框号，此时页面必然在主存中（未缺页）。",
		},
		{
			start: 520,
			end: 780,
			focusModules: ["tlb", "pt", "cache"],
			readText:
				"408 压轴高频真题！请看右侧底部「TLB / 页表 / Cache 组合判定表」：哪两种命中/缺失组合在硬件原理上绝对不可能出现？",
			animateText:
				"右侧判定表高亮显示两种非法组合：① TLB 命中 + 页表缺失（✗不能）；② 页表缺失 + Cache 命中（✗不能）。",
			confirmText:
				"408 铁律：① TLB 是页表子集 ⇒ TLB 命中则页表必中；② Cache 是主存子集 ⇒ Cache 命中则页必在主存，绝不可能缺页！",
		},
	],
];

// Hardware module bounding boxes inside 776 × 510 SVG viewBox (for FocusHalo)
const MODULE_BOXES: Record<
	HardwareModuleId,
	{ x: number; y: number; w: number; h: number }
> = {
	cpu: { x: 16, y: 14, w: 114, h: 56 },
	va: { x: 162, y: 10, w: 356, h: 60 },
	tlb: { x: 16, y: 118, w: 226, h: 150 },
	pt: { x: 274, y: 118, w: 250, h: 150 },
	disk: { x: 564, y: 118, w: 170, h: 150 },
	pa: { x: 16, y: 318, w: 370, h: 62 },
	mem: { x: 16, y: 420, w: 370, h: 76 },
	cache: { x: 422, y: 312, w: 322, h: 184 },
};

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
// DATAPATH WIRES (Zero-crossing orthogonal gutters inside 776 × 510 viewBox)
// BUG #1 FIX: offsetBypass routes cleanly along the RIGHT of Disk (x=758)
// and across the open horizontal channel (y=290) into PA.Offset (x=326),
// NEVER crossing the Page Table <-> Disk gap (x=524..564)!
// ============================================================================
const WIRES = {
	cpuToVa: [
		[130, 42],
		[162, 42],
	] as Point[],
	vpnToTlb: [
		[254, 70],
		[254, 92],
		[128, 92],
		[128, 118],
	] as Point[],
	offsetBypass: [
		[441, 70],
		[441, 90],
		[758, 90],
		[758, 290],
		[326, 290],
		[326, 318],
	] as Point[],
	tlbToPa: [
		[128, 268],
		[128, 318],
	] as Point[],
	tlbToPt: [
		[242, 178],
		[274, 178],
	] as Point[],
	ptRefillTlb: [
		[274, 218],
		[242, 218],
	] as Point[],
	ptToPa: [
		[296, 268],
		[296, 298],
		[176, 298],
		[176, 318],
	] as Point[],
	ptToDisk: [
		[524, 174],
		[564, 174],
	] as Point[],
	diskToPt: [
		[564, 218],
		[524, 218],
	] as Point[],
	paToCache: [
		[386, 348],
		[422, 348],
	] as Point[],
	paToMem: [
		[156, 380],
		[156, 420],
	] as Point[],
	cacheToMem: [
		[422, 460],
		[386, 460],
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
		reason: "慢表查页框 + PA 命中 Cache",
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
const FocusHalo: React.FC<{
	moduleId: HardwareModuleId;
	color: string;
	frame: number;
	phase: BeatPhase;
}> = ({ moduleId, color, frame, phase }) => {
	const box = MODULE_BOXES[moduleId];
	const pulse = 0.52 + 0.48 * Math.sin(frame * 0.24);
	const isReadBeat = phase === "read";
	const strokeOpacity = isReadBeat ? 0.55 + 0.45 * pulse : 0.45;
	const glowOpacity = isReadBeat ? 0.1 + 0.12 * pulse : 0.08;
	const dashOffset = -(frame * 1.1) % 24;

	return (
		<g style={{ pointerEvents: "none" }}>
			{/* Soft outer glow */}
			<rect
				x={box.x - 5}
				y={box.y - 5}
				width={box.w + 10}
				height={box.h + 10}
				rx={13}
				fill="none"
				stroke={color}
				strokeWidth={isReadBeat ? 7 : 4.5}
				opacity={glowOpacity}
			/>
			{/* Crisp animated dashed highlight ring */}
			<rect
				x={box.x - 4}
				y={box.y - 4}
				width={box.w + 8}
				height={box.h + 8}
				rx={12}
				fill="none"
				stroke={color}
				strokeWidth={isReadBeat ? 2.4 : 1.7}
				strokeDasharray="7 5"
				strokeDashoffset={dashOffset}
				opacity={strokeOpacity}
			/>
		</g>
	);
};

const GlowingPacket: React.FC<{
	points: Point[];
	progress: number;
	color: string;
	label?: string;
	labelPlacement?: "top" | "right" | "bottom";
}> = ({ points, progress, color, label, labelPlacement = "top" }) => {
	if (progress <= 0.01 || progress >= 0.99) return null;
	const [x, y] = pointAlongPolyline(points, progress);

	const pillWidth = label && label.length > 5 ? 64 : 56;
	let lx = x;
	let ly = y - 16;
	if (labelPlacement === "right") {
		lx = x + pillWidth / 2 + 12;
		ly = y;
	} else if (labelPlacement === "bottom") {
		lx = x;
		ly = y + 17;
	}
	// Keep pill strictly inside 776 × 510 viewBox
	lx = Math.max(pillWidth / 2 + 4, Math.min(776 - pillWidth / 2 - 4, lx));
	ly = Math.max(12, Math.min(498, ly));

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
				<g transform={`translate(${lx}, ${ly})`}>
					<rect
						x={-pillWidth / 2}
						y={-8.5}
						width={pillWidth}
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
					fontSize: 10,
					lineHeight: 1.35,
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
					fontSize: 10,
					lineHeight: 1.35,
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
				fontSize: 10,
				lineHeight: 1.35,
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

	// Determine active sub-step & 3-beat phase (Read 35% -> Animate 40% -> Confirm 25%)
	const chSteps = CHAPTER_STEPS[chIdx];
	let stepIdx = 0;
	for (let i = chSteps.length - 1; i >= 0; i--) {
		if (lf >= chSteps[i].start) {
			stepIdx = i;
			break;
		}
	}
	const activeStep = chSteps[stepIdx];
	const stepDur = Math.max(1, activeStep.end - activeStep.start);
	const stepLocal = Math.max(0, Math.min(stepDur, lf - activeStep.start));
	const stepRatio = stepLocal / stepDur;

	const beatPhase: BeatPhase =
		stepRatio < 0.35 ? "read" : stepRatio < 0.75 ? "animate" : "confirm";

	const beatProgress =
		beatPhase === "read"
			? clamp01(stepRatio / 0.35)
			: beatPhase === "animate"
				? clamp01((stepRatio - 0.35) / 0.4)
				: clamp01((stepRatio - 0.75) / 0.25);

	// Entrance spring for chapter switch
	const chPop = spring({
		frame: lf,
		fps,
		config: { damping: 18, stiffness: 160, mass: 0.7 },
	});

	// Subtle pop when entering a new sub-step
	const stepPop = spring({
		frame: stepLocal,
		fps,
		config: { damping: 20, stiffness: 180, mass: 0.6 },
	});

	// Helper to get Beat-2 animation progress (0 during Beat 1, 0..1 during Beat 2, 1 during Beat 3)
	// Allows splitting Beat 2 into sequential sub-ranges [subStart, subEnd] within [0, 1]
	const stepAnim = (
		targetChIdx: number,
		targetStepIdx: number,
		subStart = 0,
		subEnd = 1,
	): number => {
		if (chIdx !== targetChIdx) return 0;
		const st = CHAPTER_STEPS[targetChIdx][targetStepIdx];
		const dur = st.end - st.start;
		const animStart = st.start + dur * 0.35;
		const animEnd = st.start + dur * 0.75;
		const s = animStart + (animEnd - animStart) * subStart;
		const e = animStart + (animEnd - animStart) * subEnd;
		return progressIn(lf, s, e);
	};

	const stepReached = (
		targetChIdx: number,
		targetStepIdx: number,
		ratioInAnim: number,
	): boolean => {
		if (chIdx !== targetChIdx) return false;
		const st = CHAPTER_STEPS[targetChIdx][targetStepIdx];
		const dur = st.end - st.start;
		const threshold = st.start + dur * (0.35 + 0.4 * ratioInAnim);
		return lf >= threshold;
	};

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

	// --------------------------------------------------------------------------
	// 3-BEAT SYNCHRONIZED HARDWARE SIGNALS PER CHAPTER
	// --------------------------------------------------------------------------
	// Ch 01: Step 0 (CPU->VA + split glow), Step 1 (Offset bypass)
	const ch1CpuPkt = stepAnim(0, 0, 0, 0.55);
	const ch1SplitGlow = chIdx === 0 ? stepAnim(0, 0, 0.45, 1) : 1;
	const ch1OffsetPkt = stepAnim(0, 1, 0, 1);

	// Ch 02 (Path A: TLB Hit):
	//   Step 0: VPN->TLB -> TLB Hit
	//   Step 1: TLB->PA + Offset bypass -> PA Ready
	//   Step 2: PA->Mem (1次访存)
	const ch2VpnToTlb = stepAnim(1, 0, 0, 0.8);
	const ch2TlbHit = stepReached(1, 0, 0.78);
	const ch2TlbToPa = stepAnim(1, 1, 0, 0.85);
	const ch2OffsetPkt = stepAnim(1, 1, 0, 0.9);
	const ch2PaReady = stepReached(1, 1, 0.85);
	const ch2PaToMem = stepAnim(1, 2, 0, 0.9);
	const ch2MemDone = stepReached(1, 2, 0.85);

	// Ch 03 (Path B: TLB Miss -> PT Hit -> Refill -> PA -> Mem):
	//   Step 0: VPN->TLB (Miss) -> TLB->PT
	//   Step 1: PT Hit (V=1) -> PT->TLB Refill
	//   Step 2: PT->PA + Offset -> PA Ready -> PA->Mem (第2次访存)
	const ch3VpnToTlb = stepAnim(2, 0, 0, 0.45);
	const ch3TlbMiss = stepReached(2, 0, 0.45) && !stepReached(2, 1, 0.85);
	const ch3TlbToPt = stepAnim(2, 0, 0.52, 1);
	const ch3PtHit = stepReached(2, 1, 0.15);
	const ch3PtRefill = stepAnim(2, 1, 0.25, 0.9);
	const ch3TlbRefilled = stepReached(2, 1, 0.85);
	const ch3PtToPa = stepAnim(2, 2, 0, 0.48);
	const ch3OffsetPkt = stepAnim(2, 2, 0, 0.48);
	const ch3PaReady = stepReached(2, 2, 0.48);
	const ch3PaToMem = stepAnim(2, 2, 0.55, 1);
	const ch3MemDone = stepReached(2, 2, 0.92);

	// Ch 04 (Path C: Page Fault -> Disk Swap -> Update -> Restart):
	//   Step 0: VPN->TLB (Miss) -> TLB->PT -> Page Fault (V=0)
	//   Step 1: PT->Disk -> Disk Active -> Disk->PT -> PT Updated (V=1)
	//   Step 2: PT->TLB Refill -> Restart TLB->PA + Offset -> PA Ready -> PA->Mem
	const ch4VpnToTlb = stepAnim(3, 0, 0, 0.42);
	const ch4TlbMiss = stepReached(3, 0, 0.42) && !stepReached(3, 2, 0.35);
	const ch4TlbToPt = stepAnim(3, 0, 0.48, 0.9);
	const ch4PageFault = stepReached(3, 0, 0.88) && !stepReached(3, 1, 0.92);
	const ch4PtToDisk = stepAnim(3, 1, 0, 0.42);
	const ch4DiskActive = stepReached(3, 1, 0.35) && !stepReached(3, 1, 0.92);
	const ch4DiskToPt = stepAnim(3, 1, 0.52, 0.95);
	const ch4PtUpdated = stepReached(3, 1, 0.92);
	const ch4PtRefill = stepAnim(3, 2, 0, 0.35);
	const ch4TlbUpdated = stepReached(3, 2, 0.35);
	const ch4RestartToPa = stepAnim(3, 2, 0.4, 0.78);
	const ch4OffsetPkt = stepAnim(3, 2, 0.4, 0.78);
	const ch4PaReady = stepReached(3, 2, 0.76);
	const ch4PaToMem = stepAnim(3, 2, 0.78, 1);
	const ch4MemDone = stepReached(3, 2, 0.95);

	// Ch 05 (Cache Lookup Hit -> Cache Miss -> 408 Combo Table):
	//   Step 0: PA->Cache -> Cache Hit
	//   Step 1: Cache Miss -> Cache->Mem (补64B块)
	//   Step 2: 408 Combo Table Impossible Rules Highlight
	const ch5PaToCache = stepAnim(4, 0, 0, 0.78);
	const ch5CacheHitPhase = stepReached(4, 0, 0.75) && stepIdx === 0;
	const ch5CacheMissPhase = chIdx === 4 && stepIdx === 1 && stepReached(4, 1, 0.05);
	const ch5CacheToMem = stepAnim(4, 1, 0.15, 0.92);
	const ch5ComboFocus = chIdx === 4 && stepIdx === 2;

	// Determine whether PA box currently shows resolved PPN
	const paResolved = ch2PaReady || ch3PaReady || ch4PaReady || chIdx === 4;

	// Clean persistent badge on the right side of paToMem arrow (BUG #2 FIX)
	const paToMemBadge =
		chIdx === 1 && (ch2PaToMem > 0.02 || ch2MemDone)
			? { text: "1次访存", color: C.emerald, bg: C.emeraldBg }
			: chIdx === 2 && (ch3PaToMem > 0.02 || ch3MemDone)
				? { text: "第2次访存", color: C.amber, bg: C.amberBg }
				: chIdx === 3 && (ch4PaToMem > 0.02 || ch4MemDone)
					? { text: "重执访存", color: C.rose, bg: C.roseBg }
					: null;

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
						{ text: "CPU 发出 32b 逻辑地址", done: stepReached(0, 0, 0.3) },
						{ text: "高 20b → VPN 0x00003", done: stepReached(0, 0, 0.85) },
						{ text: "低 12b → Offset 0x1A4 直通", done: stepReached(0, 1, 0.85) },
					],
				}
			: chIdx === 1
				? {
						memCount: "1 次主存",
						memColor: C.emerald,
						pathLabel: "路径 A · TLB 命中",
						latency: "110 ns",
						steps: [
							{ text: "查 TLB 快表命中 (10ns)", done: ch2TlbHit },
							{ text: "拼接 PA = 0x0000A1A4", done: ch2PaReady },
							{ text: "仅 1 次主存访存取数 (100ns)", done: ch2MemDone },
						],
					}
				: chIdx === 2
					? {
							memCount: "2 次主存",
							memColor: C.amber,
							pathLabel: "路径 B · 慢表命中",
							latency: "210 ns",
							steps: [
								{ text: "TLB 未命中 (10ns)", done: stepReached(2, 0, 0.45) },
								{ text: "第1次访存查页表 → V=1 & 回填", done: ch3TlbRefilled },
								{ text: "拼接 PA + 第2次访存取数", done: ch3MemDone },
							],
						}
					: chIdx === 3
						? {
								memCount: "磁盘 I/O + 重执",
								memColor: C.rose,
								pathLabel: "路径 C · 缺页中断",
								latency: "~8 ms",
								steps: [
									{ text: "页表 V=0 触发缺页中断", done: stepReached(3, 0, 0.88) },
									{ text: "Disk#42 换入页框 0x0002E", done: ch4PtUpdated },
									{ text: "更新页表/TLB 并重执原指令", done: ch4MemDone },
								],
							}
						: {
								memCount: ch5CacheMissPhase ? "1 次主存(补块)" : "0 次主存",
								memColor: ch5CacheMissPhase ? C.amber : C.sky,
								pathLabel: ch5ComboFocus
									? "408 铁律组合判定"
									: ch5CacheMissPhase
										? "Cache 缺失 → 读主存"
										: "Cache 命中直返",
								latency: ch5CacheMissPhase ? "~111 ns" : "~11 ns",
								steps: [
									{ text: "PA 拆 Tag/Index/Offset 命中", done: stepReached(4, 0, 0.75) },
									{ text: "缺失则按 64B 块从主存补入", done: stepReached(4, 1, 0.85) },
									{ text: "掌握 TLB/页表/Cache 非法组合", done: stepReached(4, 2, 0.3) },
								],
							};

	// Current Beat text & styling for the upgraded Teaching Guide Card
	const guideMeta =
		beatPhase === "read"
			? {
					prefix: "📖 先看这一步：",
					text: activeStep.readText,
					prefixColor: ch.accent,
					cardBg: "#FFFFFF",
				}
			: beatPhase === "animate"
				? {
						prefix: "▶ 正在演示：",
						text: activeStep.animateText,
						prefixColor: ch.accent,
						cardBg: "#FFFFFF",
					}
				: {
						prefix: "✓ 本步结论：",
						text: activeStep.confirmText,
						prefixColor: C.emerald,
						cardBg: "#F8FAFC",
					};

	// Which combo row to highlight
	const activeComboIds: string[] =
		chIdx === 1
			? ["all-hit"]
			: chIdx === 2
				? ["tlb-miss-hit"]
				: chIdx === 3
					? ["all-miss"]
					: chIdx === 4
						? stepIdx === 0
							? ["all-hit"]
							: stepIdx === 1
								? ["tlb-miss-hit"]
								: ["impossible-tlb", "impossible-cache"]
						: [];

	const currentSec = (frame / VIDEO_FPS).toFixed(1).padStart(5, "0");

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
			{/* ==================================================================
			    BAND 1: TOP BAR (42px)
			    ================================================================== */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					height: 42,
					flexShrink: 0,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 11 }}>
					<div
						style={{
							width: 5,
							height: 36,
							borderRadius: 4,
							backgroundColor: ch.accent,
						}}
					/>
					<div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
						<div
							style={{
								fontSize: 19,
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
								fontSize: 11.5,
								fontWeight: 500,
								color: C.textSecondary,
								lineHeight: 1.2,
							}}
						>
							408 操作系统 + 计算机组成原理 · 32位分页虚存、TLB 快表与 Cache
							协同访存流水线（慢速精讲版）
						</div>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 9 }}>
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
							padding: "4px 12px",
							borderRadius: 999,
							backgroundColor: ch.accentBg,
							border: `1.5px solid ${ch.accent}`,
							color: ch.accent,
							fontSize: 12,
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
							padding: "4px 9px",
							borderRadius: 8,
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							fontFamily: FONT_MONO,
							fontSize: 11,
							fontWeight: 600,
							color: C.textSecondary,
							whiteSpace: "nowrap",
						}}
					>
						{String(frame).padStart(4, "0")}/{DURATION_IN_FRAMES} · {currentSec}s
					</div>
				</div>
			</div>

			{/* ==================================================================
			    BAND 2: UPGRADED 教学要点引导卡 (3-Beat Rhythm Banner, 76px)
			    ================================================================== */}
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					gap: 5,
					padding: "8px 14px",
					borderRadius: 11,
					backgroundColor: guideMeta.cardBg,
					border: `1.5px solid ${beatPhase === "read" ? ch.accent : C.border}`,
					borderLeft: `5px solid ${beatPhase === "confirm" ? C.emerald : ch.accent}`,
					height: 82,
					flexShrink: 0,
					boxSizing: "border-box",
					boxShadow:
						beatPhase === "read"
							? `0 2px 10px ${ch.accent}18`
							: "0 1px 3px rgba(15,23,42,0.04)",
				}}
			>
				{/* Top sub-row: Step badge + 3-Beat Phase Indicator + Formula Pill */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: 10,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
						<span
							style={{
								padding: "2px 8px",
								borderRadius: 6,
								backgroundColor: ch.accent,
								color: "#FFFFFF",
								fontSize: 11,
								fontWeight: 800,
								fontFamily: FONT_MONO,
								flexShrink: 0,
							}}
						>
							STEP {ch.num} · {stepIdx + 1}/{chSteps.length}
						</span>

						{/* 3-Beat Rhythm Indicator */}
						<div
							style={{
								display: "flex",
								alignItems: "center",
								gap: 5,
								fontSize: 11,
							}}
						>
							{(
								[
									{ key: "read", label: "① 先读要点（停顿）" },
									{ key: "animate", label: "② 路径演示" },
									{ key: "confirm", label: "③ 状态确认" },
								] as const
							).map((b, bIdx) => {
								const isCur = beatPhase === b.key;
								const isDone =
									(beatPhase === "animate" && b.key === "read") ||
									(beatPhase === "confirm" && b.key !== "confirm");
								const activeColor =
									b.key === "confirm" ? C.emerald : ch.accent;
								return (
									<React.Fragment key={b.key}>
										{bIdx > 0 ? (
											<span style={{ color: C.textMuted, fontWeight: 700 }}>
												→
											</span>
										) : null}
										<span
											style={{
												padding: "2px 8px",
												borderRadius: 999,
												backgroundColor: isCur
													? activeColor
													: isDone
														? C.cardAlt
														: "transparent",
												border: `1px solid ${
													isCur ? activeColor : C.border
												}`,
												color: isCur
													? "#FFFFFF"
													: isDone
														? C.textSecondary
														: C.textMuted,
												fontWeight: isCur ? 800 : 600,
												whiteSpace: "nowrap",
											}}
										>
											{b.label}
										</span>
									</React.Fragment>
								);
							})}

							{/* Subtle Beat Progress Bar */}
							<div
								style={{
									width: 48,
									height: 5,
									borderRadius: 999,
									backgroundColor: C.cardAlt,
									overflow: "hidden",
									marginLeft: 2,
								}}
							>
								<div
									style={{
										width: `${Math.round(beatProgress * 100)}%`,
										height: "100%",
										borderRadius: 999,
										backgroundColor:
											beatPhase === "confirm" ? C.emerald : ch.accent,
									}}
								/>
							</div>
						</div>
					</div>

					{/* Formula Pill */}
					<div
						style={{
							padding: "3px 10px",
							borderRadius: 7,
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							fontFamily: FONT_MONO,
							fontSize: 11,
							fontWeight: 700,
							color: ch.accent,
							whiteSpace: "nowrap",
							flexShrink: 0,
						}}
					>
						{ch.formula}
					</div>
				</div>

				{/* Bottom sub-row: Large, Airy Plain-Language Explanation */}
				<div
					style={{
						fontSize: 13.5,
						fontWeight: 600,
						color: C.textPrimary,
						lineHeight: 1.38,
						opacity: interpolate(stepPop, [0, 1], [0.72, 1]),
					}}
				>
					<span
						style={{
							color: guideMeta.prefixColor,
							fontWeight: 800,
							marginRight: 4,
						}}
					>
						{guideMeta.prefix}
					</span>
					{guideMeta.text}
				</div>
			</div>

			{/* ==================================================================
			    BAND 3: DUAL-VIEW CORE AREA (flex: 1, ~532px)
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
						flex: 1.56,
						minWidth: 0,
						backgroundColor: C.card,
						border: `1px solid ${C.border}`,
						borderRadius: 12,
						padding: "7px 10px",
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
							marginBottom: 3,
							padding: "0 4px",
							flexShrink: 0,
						}}
					>
						<div
							style={{
								fontSize: 12,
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
								fontSize: 10.5,
								color: C.textMuted,
							}}
						>
							32-bit VA/PA · 4KB Page · 64B Cache Line
						</div>
					</div>

					<div style={{ flex: 1, minHeight: 0 }}>
						<svg
							viewBox="0 0 776 510"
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
								active={chIdx >= 0 && chIdx <= 3}
								color={C.indigo}
								markerId="arrow-indigo"
							/>

							{/* VA.VPN -> TLB */}
							<WirePath
								points={WIRES.vpnToTlb}
								active={chIdx >= 1 && chIdx <= 3}
								color={C.indigo}
								markerId={
									chIdx >= 1 && chIdx <= 3 ? "arrow-indigo" : "arrow-muted"
								}
							/>

							{/* VA.Offset -> PA.Offset clean right-margin bypass (BUG #1 FIXED) */}
							<WirePath
								points={WIRES.offsetBypass}
								active={chIdx >= 0 && chIdx <= 3}
								color={C.sky}
								markerId="arrow-sky"
							/>
							{/* Horizontal pill badge in completely open empty channel (y=290, above Cache) */}
							<g>
								<rect
									x={504}
									y={280}
									width={136}
									height={20}
									rx={10}
									fill={chIdx <= 3 ? C.skyBg : C.cardAlt}
									stroke={chIdx <= 3 ? C.sky : C.border}
									strokeWidth={1.3}
								/>
								<text
									x={572}
									y={293.5}
									textAnchor="middle"
									fill={chIdx <= 3 ? C.sky : C.textMuted}
									fontSize={10}
									fontWeight={800}
									fontFamily={FONT_SANS}
								>
									Offset 12b 原样直通
								</text>
							</g>

							{/* TLB -> PA (Path A Hit / Ch4 Restart) */}
							<WirePath
								points={WIRES.tlbToPa}
								active={ch2TlbHit || ch4TlbUpdated || chIdx === 4}
								color={C.emerald}
								markerId={
									ch2TlbHit || ch4TlbUpdated || chIdx === 4
										? "arrow-emerald"
										: "arrow-muted"
								}
							/>
							<text
								x={120}
								y={296}
								textAnchor="end"
								fill={ch2TlbHit || ch4TlbUpdated ? C.emerald : C.textMuted}
								fontSize={9.5}
								fontWeight={700}
								fontFamily={FONT_SANS}
							>
								命中直达
							</text>

							{/* TLB -> PT (Miss) */}
							<WirePath
								points={WIRES.tlbToPt}
								active={
									(chIdx === 2 && (ch3TlbMiss || ch3PtHit)) ||
									(chIdx === 3 && (ch4TlbMiss || ch4PageFault || ch4PtUpdated))
								}
								color={chIdx === 3 ? C.rose : C.amber}
								markerId={
									chIdx === 3 && (ch4TlbMiss || ch4PageFault || ch4PtUpdated)
										? "arrow-rose"
										: chIdx === 2 && (ch3TlbMiss || ch3PtHit)
											? "arrow-amber"
											: "arrow-muted"
								}
							/>
							<text
								x={258}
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
								active={
									ch3TlbRefilled ||
									ch4TlbUpdated ||
									ch3PtRefill > 0 ||
									ch4PtRefill > 0
								}
								color={C.indigo}
								dashed
								markerId={
									ch3TlbRefilled ||
									ch4TlbUpdated ||
									ch3PtRefill > 0 ||
									ch4PtRefill > 0
										? "arrow-indigo"
										: "arrow-muted"
								}
							/>
							<text
								x={258}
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

							{/* PT -> Disk (Page Fault) — completely clear gap x=524..564 */}
							<WirePath
								points={WIRES.ptToDisk}
								active={chIdx === 3 && (ch4PageFault || ch4PtUpdated)}
								color={C.rose}
								markerId={
									chIdx === 3 && (ch4PageFault || ch4PtUpdated)
										? "arrow-rose"
										: "arrow-muted"
								}
							/>
							<text
								x={544}
								y={166}
								textAnchor="middle"
								fill={
									chIdx === 3 && (ch4PageFault || ch4PtUpdated)
										? C.rose
										: C.textMuted
								}
								fontSize={9.5}
								fontWeight={700}
							>
								缺页
							</text>

							{/* Disk -> PT (Swap In) */}
							<WirePath
								points={WIRES.diskToPt}
								active={chIdx === 3 && (ch4DiskToPt > 0 || ch4PtUpdated)}
								color={C.emerald}
								dashed
								markerId={
									chIdx === 3 && (ch4DiskToPt > 0 || ch4PtUpdated)
										? "arrow-emerald"
										: "arrow-muted"
								}
							/>
							<text
								x={544}
								y={233}
								textAnchor="middle"
								fill={
									chIdx === 3 && (ch4DiskToPt > 0 || ch4PtUpdated)
										? C.emerald
										: C.textMuted
								}
								fontSize={9.5}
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
							{/* BUG #2 FIX: Clean pill badge on the RIGHT side of paToMem arrow in open gap (y=390..410) */}
							{paToMemBadge ? (
								<g>
									<rect
										x={172}
										y={390}
										width={78}
										height={20}
										rx={10}
										fill={paToMemBadge.color}
									/>
									<text
										x={211}
										y={403.5}
										textAnchor="middle"
										fill="#FFFFFF"
										fontSize={10}
										fontWeight={800}
										fontFamily={FONT_SANS}
									>
										{paToMemBadge.text}
									</text>
								</g>
							) : null}

							{/* Cache -> Main Memory (Cache Miss Fill) */}
							<WirePath
								points={WIRES.cacheToMem}
								active={ch5CacheMissPhase}
								color={C.amber}
								dashed
								markerId={ch5CacheMissPhase ? "arrow-amber" : "arrow-muted"}
							/>
							<text
								x={404}
								y={452}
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
									x={564}
									y={12}
									width={170}
									height={56}
									rx={10}
									fill={C.cardAlt}
									stroke={C.border}
									strokeWidth={1.2}
								/>
								<text
									x={649}
									y={34}
									textAnchor="middle"
									fill={C.textPrimary}
									fontSize={11.5}
									fontWeight={700}
								>
									分页参数（408 标准）
								</text>
								<text
									x={649}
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
									width={226}
									height={150}
									rx={10}
									fill="#FFFFFF"
									stroke={
										ch2TlbHit
											? C.emerald
											: ch3TlbMiss || ch4TlbMiss
												? C.amber
												: ch3TlbRefilled || ch4TlbUpdated
													? C.indigo
													: C.border
									}
									strokeWidth={
										ch2TlbHit ||
										ch3TlbMiss ||
										ch4TlbMiss ||
										ch3TlbRefilled ||
										ch4TlbUpdated
											? 2.2
											: 1.5
									}
								/>
								{/* Header */}
								<rect
									x={16}
									y={118}
									width={226}
									height={28}
									rx={10}
									fill={C.indigoBg}
								/>
								<rect
									x={16}
									y={136}
									width={226}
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
											x={174}
											y={123}
											width={58}
											height={18}
											rx={9}
											fill={C.emerald}
										/>
										<text
											x={203}
											y={135}
											textAnchor="middle"
											fill="#FFFFFF"
											fontSize={9.5}
											fontWeight={800}
										>
											HIT 命中
										</text>
									</g>
								) : ch3TlbMiss || ch4TlbMiss ? (
									<g>
										<rect
											x={172}
											y={123}
											width={60}
											height={18}
											rx={9}
											fill={C.amber}
										/>
										<text
											x={202}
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
											x={172}
											y={123}
											width={60}
											height={18}
											rx={9}
											fill={C.indigo}
										/>
										<text
											x={202}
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
									x={28}
									y={160}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									VPN
								</text>
								<text
									x={114}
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
									x={156}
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
									x2={234}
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
												width={214}
												height={21}
												rx={4}
												fill={bg}
											/>
											<text
												x={28}
												y={ry + 14}
												fill={txtColor}
												fontSize={10.5}
												fontWeight={row.highlight !== "none" ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{row.vpn}
											</text>
											<text
												x={114}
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
												x={156}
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
									x={274}
									y={118}
									width={250}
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
									x={274}
									y={118}
									width={250}
									height={28}
									rx={10}
									fill={C.amberBg}
								/>
								<rect
									x={274}
									y={136}
									width={250}
									height={10}
									fill={C.amberBg}
								/>
								<text
									x={284}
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
											x={456}
											y={123}
											width={60}
											height={18}
											rx={9}
											fill={C.emerald}
										/>
										<text
											x={486}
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
											x={448}
											y={123}
											width={68}
											height={18}
											rx={9}
											fill={C.rose}
										/>
										<text
											x={482}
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
											x={452}
											y={123}
											width={64}
											height={18}
											rx={9}
											fill={C.emerald}
										/>
										<text
											x={484}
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
									x={286}
									y={160}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									VPN
								</text>
								<text
									x={374}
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
									x={424}
									y={160}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									页框 / 辅存
								</text>
								<line
									x1={282}
									y1={165}
									x2={516}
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
												x={280}
												y={ry}
												width={238}
												height={21}
												rx={4}
												fill={bg}
											/>
											<text
												x={286}
												y={ry + 14}
												fill={txtColor}
												fontSize={10.5}
												fontWeight={row.highlight !== "none" ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{row.vpn}
											</text>
											<text
												x={374}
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
												x={424}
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
									x={564}
									y={118}
									width={170}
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
									x={564}
									y={118}
									width={170}
									height={28}
									rx={10}
									fill={C.roseBg}
								/>
								<rect
									x={564}
									y={136}
									width={170}
									height={10}
									fill={C.roseBg}
								/>
								<text
									x={576}
									y={136}
									fill={C.rose}
									fontSize={11.5}
									fontWeight={800}
								>
									外存 / 磁盘对换区
								</text>

								{/* Disk Platter Icon */}
								<ellipse
									cx={649}
									cy={170}
									rx={42}
									ry={10}
									fill={ch4DiskActive ? C.roseBg : C.cardAlt}
									stroke={ch4DiskActive ? C.rose : "#94A3B8"}
									strokeWidth={1.5}
								/>
								<path
									d="M 607 170 L 607 196 A 42 10 0 0 0 691 196 L 691 170"
									fill={ch4DiskActive ? "#FFF1F2" : C.card}
									stroke={ch4DiskActive ? C.rose : "#94A3B8"}
									strokeWidth={1.5}
								/>
								<text
									x={649}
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
									x={649}
									y={224}
									textAnchor="middle"
									fill={C.textSecondary}
									fontSize={10}
									fontWeight={600}
								>
									存放页 VPN 0x00007
								</text>

								<rect
									x={576}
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
									x={649}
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
									y={420}
									width={370}
									height={76}
									rx={10}
									fill="#FFFFFF"
									stroke={
										ch2MemDone ||
										ch3MemDone ||
										ch4MemDone ||
										ch5CacheMissPhase
											? ch.accent
											: C.border
									}
									strokeWidth={
										ch2MemDone ||
										ch3MemDone ||
										ch4MemDone ||
										ch5CacheMissPhase
											? 2
											: 1.5
									}
								/>
								<text
									x={28}
									y={438}
									fill={C.textPrimary}
									fontSize={11}
									fontWeight={800}
								>
									主存物理页框 (DRAM · ~100ns)
								</text>
								<text
									x={374}
									y={438}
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
										active: ch2MemDone || ch5CacheMissPhase,
										color: C.emerald,
										bg: C.emeraldBg,
									},
									{
										frameId: "0x0001C",
										vpn: "VPN 5",
										active: ch3MemDone,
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
												y={447}
												width={110}
												height={38}
												rx={7}
												fill={blk.active ? blk.bg : C.card}
												stroke={blk.active ? blk.color : C.border}
												strokeWidth={blk.active ? 1.8 : 1.2}
											/>
											<text
												x={bx + 55}
												y={463}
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
												y={478}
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
									x={422}
									y={312}
									width={322}
									height={184}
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
									x={422}
									y={312}
									width={322}
									height={26}
									rx={10}
									fill={C.skyBg}
								/>
								<rect
									x={422}
									y={328}
									width={322}
									height={10}
									fill={C.skyBg}
								/>
								<text
									x={434}
									y={329}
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
											y={316}
											width={70}
											height={18}
											rx={9}
											fill={C.emerald}
										/>
										<text
											x={699}
											y={328}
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
											y={316}
											width={72}
											height={18}
											rx={9}
											fill={C.amber}
										/>
										<text
											x={698}
											y={328}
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
									x={436}
									y={352}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									Set
								</text>
								<text
									x={484}
									y={352}
									textAnchor="middle"
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									V
								</text>
								<text
									x={514}
									y={352}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									Tag (20b)
								</text>
								<text
									x={612}
									y={352}
									fill={C.textMuted}
									fontSize={9.5}
									fontWeight={700}
									fontFamily={FONT_MONO}
								>
									64B Data Block
								</text>
								<line
									x1={430}
									y1={357}
									x2={736}
									y2={357}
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
									const cy = 362 + cIdx * 22;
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
												x={430}
												y={cy}
												width={306}
												height={20}
												rx={4}
												fill={rowBg}
											/>
											<text
												x={436}
												y={cy + 13.5}
												fill={rowColor}
												fontSize={10}
												fontWeight={cRow.isTarget && chIdx === 4 ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{cRow.set}
											</text>
											<text
												x={484}
												y={cy + 13.5}
												textAnchor="middle"
												fill={cRow.v === "1" ? C.emerald : C.textMuted}
												fontSize={10}
												fontWeight={700}
												fontFamily={FONT_MONO}
											>
												{cRow.v}
											</text>
											<text
												x={514}
												y={cy + 13.5}
												fill={rowColor}
												fontSize={10}
												fontWeight={cRow.isTarget && chIdx === 4 ? 800 : 600}
												fontFamily={FONT_MONO}
											>
												{cRow.tag}
											</text>
											<text
												x={612}
												y={cy + 13.5}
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
									x={432}
									y={456}
									width={302}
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
									x={583}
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

							{/* ==================== PULSING DASHED FOCUS HALOS (BEAT 1 & 2) ==================== */}
							{beatPhase !== "confirm"
								? activeStep.focusModules.map((modId) => (
										<FocusHalo
											key={modId}
											moduleId={modId}
											color={ch.accent}
											frame={frame}
											phase={beatPhase}
										/>
									))
								: null}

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
								labelPlacement="right"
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
								labelPlacement="bottom"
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
								labelPlacement="bottom"
							/>
							<GlowingPacket
								points={WIRES.ptRefillTlb}
								progress={ch4PtRefill}
								color={C.indigo}
								label="更新TLB"
								labelPlacement="bottom"
							/>
							<GlowingPacket
								points={WIRES.tlbToPa}
								progress={ch4RestartToPa}
								color={C.emerald}
								label="重执命中"
								labelPlacement="right"
							/>
							<GlowingPacket
								points={WIRES.offsetBypass}
								progress={ch4OffsetPkt}
								color={C.sky}
								label="0x3F0"
							/>
							<GlowingPacket
								points={WIRES.paToMem}
								progress={ch4PaToMem}
								color={C.rose}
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
				    BUG #3 FIX: Compact Cards 1 & 2 so Card 3 has ample height
				    for all 5 rows + >=12px clean bottom padding with ZERO clipping!
				    -------------------------------------------------------------- */}
				<div
					style={{
						flex: 1,
						minWidth: 0,
						display: "flex",
						flexDirection: "column",
						gap: 8,
					}}
				>
					{/* CARD 1: LIVE BIT BREAKDOWN (~86px) */}
					<div
						style={{
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							borderRadius: 11,
							padding: "7px 11px",
							display: "flex",
							flexDirection: "column",
							gap: 5,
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
									fontSize: 12,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								实时地址位拆分（32-bit）
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 11,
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
						<div style={{ display: "flex", gap: 4, height: 30 }}>
							<div
								style={{
									flex: 20,
									backgroundColor: C.indigoBg,
									border: `1.5px solid ${C.indigo}`,
									borderRadius: 6,
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
									lineHeight: 1.12,
								}}
							>
								<span
									style={{
										fontSize: 9,
										fontWeight: 700,
										color: C.indigo,
									}}
								>
									{chIdx === 4 ? "Tag (20b)" : "VPN (20b)"}
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 11,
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
											borderRadius: 6,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
											lineHeight: 1.12,
										}}
									>
										<span
											style={{ fontSize: 8.5, fontWeight: 700, color: C.sky }}
										>
											Idx(6b)
										</span>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 10.5,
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
											borderRadius: 6,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
											lineHeight: 1.12,
										}}
									>
										<span
											style={{
												fontSize: 8.5,
												fontWeight: 700,
												color: C.emerald,
											}}
										>
											Off(6b)
										</span>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 10.5,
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
										borderRadius: 6,
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										justifyContent: "center",
										lineHeight: 1.12,
									}}
								>
									<span
										style={{ fontSize: 9, fontWeight: 700, color: C.sky }}
									>
										Offset (12b)
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 11,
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
								fontSize: 10.5,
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

					{/* CARD 2: MEMORY ACCESS & LATENCY TRACKER (~128px) */}
					<div
						style={{
							backgroundColor: C.card,
							border: `1px solid ${C.border}`,
							borderRadius: 11,
							padding: "7px 11px",
							display: "flex",
							flexDirection: "column",
							gap: 5,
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
									fontSize: 12,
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
									flex: 1.25,
									backgroundColor: C.bg,
									border: `1px solid ${C.border}`,
									borderRadius: 7,
									padding: "4px 7px",
								}}
							>
								<div style={{ fontSize: 9.5, color: C.textMuted }}>
									主存访问次数
								</div>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										color: tracker.memColor,
										fontFamily: FONT_MONO,
										lineHeight: 1.2,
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
									borderRadius: 7,
									padding: "4px 7px",
								}}
							>
								<div style={{ fontSize: 9.5, color: C.textMuted }}>
									典型耗时
								</div>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										color: C.textPrimary,
										fontFamily: FONT_MONO,
										lineHeight: 1.2,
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
									borderRadius: 7,
									padding: "4px 7px",
								}}
							>
								<div style={{ fontSize: 9.5, color: C.textMuted }}>
									页框号 PPN
								</div>
								<div
									style={{
										fontSize: 12.5,
										fontWeight: 800,
										color: paResolved ? C.emerald : C.textMuted,
										fontFamily: FONT_MONO,
										lineHeight: 1.2,
									}}
								>
									{paResolved ? activeExample.ppn : "--"}
								</div>
							</div>
						</div>

						{/* 3 Micro-steps checklist */}
						<div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
							{tracker.steps.map((st, sIdx) => (
								<div
									key={st.text}
									style={{
										display: "flex",
										alignItems: "center",
										gap: 6,
										fontSize: 11,
										lineHeight: 1.25,
										fontWeight: st.done ? 700 : 500,
										color: st.done ? C.textPrimary : C.textMuted,
									}}
								>
									<span
										style={{
											width: 14,
											height: 14,
											borderRadius: 999,
											backgroundColor: st.done ? ch.accent : C.cardAlt,
											color: st.done ? "#FFFFFF" : C.textMuted,
											fontSize: 9,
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

					{/* CARD 3: 408 CLASSIC TLB / PAGE / CACHE COMBINATION TABLE (~296px) */}
					<div
						style={{
							flex: 1,
							minHeight: 0,
							backgroundColor: C.card,
							border: `1.5px solid ${ch5ComboFocus ? C.rose : C.border}`,
							borderRadius: 11,
							padding: "8px 11px 12px 11px",
							display: "flex",
							flexDirection: "column",
							gap: 5,
							boxSizing: "border-box",
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								flexShrink: 0,
							}}
						>
							<span
								style={{
									fontSize: 12,
									fontWeight: 800,
									color: C.textPrimary,
								}}
							>
								408 高频真题：TLB / 页表 / Cache 组合判定
							</span>
							<span
								style={{
									fontSize: 10,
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
								gridTemplateColumns: "42px 42px 42px 48px 1fr",
								alignItems: "center",
								gap: 4,
								padding: "2px 6px 4px 6px",
								fontSize: 9.5,
								fontWeight: 700,
								color: C.textMuted,
								borderBottom: `1px solid ${C.border}`,
								flexShrink: 0,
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
								gap: 5,
								flex: 1,
								minHeight: 0,
								justifyContent: "space-between",
							}}
						>
							{COMBO_ROWS.map((row) => {
								const isHighlighted = activeComboIds.includes(row.id);
								const borderColor = isHighlighted
									? row.possible
										? C.emerald
										: C.rose
									: C.border;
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
											gridTemplateColumns: "42px 42px 42px 48px 1fr",
											alignItems: "center",
											gap: 4,
											padding: "5px 6px",
											borderRadius: 7,
											backgroundColor: bgColor,
											border: `1.5px solid ${borderColor}`,
											flexShrink: 0,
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
												fontSize: 10,
												fontWeight: 800,
												color: row.possible ? C.emerald : C.rose,
												whiteSpace: "nowrap",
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
												whiteSpace: "nowrap",
												overflow: "hidden",
												textOverflow: "ellipsis",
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
			    BAND 4: BOTTOM 408 MNEMONIC FOOTER (30px)
			    ================================================================== */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					padding: "4px 14px",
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
							padding: "2px 7px",
							borderRadius: 5,
							backgroundColor: C.indigoBg,
							color: C.indigoDark,
							fontSize: 10,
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
						fontSize: 11,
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
