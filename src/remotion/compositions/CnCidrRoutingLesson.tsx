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
export const DURATION_IN_FRAMES = 1860;

export interface CnCidrRoutingLessonProps extends Record<string, unknown> {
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
		label: "01 CIDR 无分类编址与地址块大小",
		frame: 0,
		duration: 330,
		description: "32 位 IPv4 网络前缀 /n 与主机号切分、地址块大小 2^(32-n) 与可用主机数 2^(32-n)-2",
		mnemonic:
			"408 CIDR 基础 · 总 IP 数 = 2^(32-n)，可用主机数 = 2^(32-n) - 2（减全 0 网络号与全 1 广播地址）",
	},
	{
		label: "02 VLSM 草稿纸划位笔算",
		frame: 330,
		duration: 390,
		description: "192.168.1.0/24 考场草稿纸划位笔算：降序定 h → 8 位标尺划竖线 → 步长累加得 /25 /26 /27",
		mnemonic:
			"408 VLSM 草稿纸铁律 · 先按主机数从大到小定 h，再按 128·64·32·16·8·4·2·1 划竖线、步长顺次累加",
	},
	{
		label: "03 VLSM 堵水流法（二叉树封口）",
		frame: 720,
		duration: 420,
		description: "考场防重叠神技：把 /24 当总水源向下分 0/1 支流，分出去的节点直接「堵口封死」，活水沿未封支路继续分叉",
		mnemonic:
			"408 堵水流法口诀 · 左0右1逐层减半，分完立刻封死水口（绝不重叠），从根到叶读 0/1 路径补 0 即得网络号",
	},
	{
		label: "04 路由聚合（超网求最长公共前缀）",
		frame: 1140,
		duration: 360,
		description: "206.1.0.0/17 + .128.0/17 → /16，以及 172.16.4~7.0/24 → 172.16.4.0/22 二进制公共前缀",
		mnemonic:
			"408 路由聚合 · 将变化字节展开为 8 位二进制，找最长公共前缀位数 n，主机位全置 0 得超网",
	},
	{
		label: "05 最长前缀匹配查表与 408 考点",
		frame: 1500,
		duration: 360,
		description: "目的 IP 192.168.1.135 逐条按位与查表：匹配 /0、/24、/25、/26（胜出）并排除 /26(.192)",
		mnemonic:
			"408 查表口诀 · 目的 IP 与掩码逐条按位与，多个匹配选前缀最长者（/26 胜出），0.0.0.0/0 永远兜底",
	},
];

// ============================================================================
// AQUA BLOG 408 LIGHT ACADEMIC THEME & 5 SEMANTIC HUES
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

const toBin8 = (n: number): string => (n & 0xff).toString(2).padStart(8, "0");

// ============================================================================
// VERIFIED 408 CONCRETE DATA MODELS
// ============================================================================
interface PrefixPreset {
	prefix: number;
	maskLast: number;
	totalIps: number;
	usableHosts: number;
	netAddr: string;
	bcastAddr: string;
	range: string;
}

const CH1_PRESETS: PrefixPreset[] = [
	{
		prefix: 24,
		maskLast: 0,
		totalIps: 256,
		usableHosts: 254,
		netAddr: "192.168.1.0",
		bcastAddr: "192.168.1.255",
		range: ".1 ~ .254",
	},
	{
		prefix: 25,
		maskLast: 128,
		totalIps: 128,
		usableHosts: 126,
		netAddr: "192.168.1.128",
		bcastAddr: "192.168.1.255",
		range: ".129 ~ .254",
	},
	{
		prefix: 26,
		maskLast: 192,
		totalIps: 64,
		usableHosts: 62,
		netAddr: "192.168.1.128",
		bcastAddr: "192.168.1.191",
		range: ".129 ~ .190",
	},
	{
		prefix: 27,
		maskLast: 224,
		totalIps: 32,
		usableHosts: 30,
		netAddr: "192.168.1.128",
		bcastAddr: "192.168.1.159",
		range: ".129 ~ .158",
	},
];

interface VlsmDept {
	name: string;
	need: number;
	cidr: string;
	prefix: number;
	size: number;
	start: number;
	end: number;
	usable: string;
	bcast: string;
	binPrefix: string;
	color: string;
	bg: string;
	border: string;
}

const VLSM_DEPTS: VlsmDept[] = [
	{
		name: "Dept A",
		need: 100,
		cidr: "192.168.1.0/25",
		prefix: 25,
		size: 128,
		start: 0,
		end: 127,
		usable: ".1 ~ .126",
		bcast: ".127",
		binPrefix: "0xxxxxxx",
		color: THEME.indigo,
		bg: THEME.indigoBg,
		border: THEME.indigoBorder,
	},
	{
		name: "Dept B",
		need: 50,
		cidr: "192.168.1.128/26",
		prefix: 26,
		size: 64,
		start: 128,
		end: 191,
		usable: ".129 ~ .190",
		bcast: ".191",
		binPrefix: "10xxxxxx",
		color: THEME.sky,
		bg: THEME.skyBg,
		border: THEME.skyBorder,
	},
	{
		name: "Dept C",
		need: 25,
		cidr: "192.168.1.192/27",
		prefix: 27,
		size: 32,
		start: 192,
		end: 223,
		usable: ".193 ~ .222",
		bcast: ".223",
		binPrefix: "110xxxxx",
		color: THEME.emerald,
		bg: THEME.emeraldBg,
		border: THEME.emeraldBorder,
	},
];

interface LpmEntry {
	idx: number;
	destNet: string;
	prefixLen: number;
	maskStr: string;
	maskLastOctet: number;
	netLastOctet: number;
	nextHop: string;
	isMatch: boolean;
	isWinner: boolean;
	note: string;
	bitPattern: string; // 8-char pattern for 4th octet (0, 1, or *)
}

// Destination IP: 192.168.1.135 -> 4th octet = 135 = 10000111
const LPM_DEST_IP = "192.168.1.135";
const LPM_DEST_LAST = 135;
const LPM_DEST_BIN = toBin8(LPM_DEST_LAST); // "10000111"

const LPM_TABLE: LpmEntry[] = [
	{
		idx: 0,
		destNet: "0.0.0.0/0",
		prefixLen: 0,
		maskStr: "0.0.0.0",
		maskLastOctet: 0,
		netLastOctet: 0,
		nextHop: "默认出口 R0",
		isMatch: true,
		isWinner: false,
		note: "默认路由 (匹配 0 位)",
		bitPattern: "********",
	},
	{
		idx: 1,
		destNet: "192.168.1.0/24",
		prefixLen: 24,
		maskStr: "255.255.255.0",
		maskLastOctet: 0,
		netLastOctet: 0,
		nextHop: "接口 eth0",
		isMatch: true,
		isWinner: false,
		note: "前 24 位匹配 (len=24)",
		bitPattern: "********",
	},
	{
		idx: 2,
		destNet: "192.168.1.128/25",
		prefixLen: 25,
		maskStr: "255.255.255.128",
		maskLastOctet: 128,
		netLastOctet: 128,
		nextHop: "接口 eth1",
		isMatch: true,
		isWinner: false,
		note: "前 25 位匹配 (len=25)",
		bitPattern: "1*******",
	},
	{
		idx: 3,
		destNet: "192.168.1.128/26",
		prefixLen: 26,
		maskStr: "255.255.255.192",
		maskLastOctet: 192,
		netLastOctet: 128,
		nextHop: "接口 eth2",
		isMatch: true,
		isWinner: true,
		note: "最长前缀胜出 (len=26)",
		bitPattern: "10******",
	},
	{
		idx: 4,
		destNet: "192.168.1.192/26",
		prefixLen: 26,
		maskStr: "255.255.255.192",
		maskLastOctet: 192,
		netLastOctet: 192,
		nextHop: "接口 eth3",
		isMatch: false,
		isWinner: false,
		note: "第 26 位失配 (0 ≠ 1)",
		bitPattern: "11******",
	},
];

// ============================================================================
// SUB-VISUAL 1: 32-BIT CIDR BINARY BIT-GRID (CHAPTER 1)
// ============================================================================
const CidrBitGrid: React.FC<{
	preset: PrefixPreset;
	localFrame: number;
}> = ({ preset, localFrame }) => {
	const octets = [
		{ dec: 192, bits: toBin8(192), startBit: 1 },
		{ dec: 168, bits: toBin8(168), startBit: 9 },
		{ dec: 1, bits: toBin8(1), startBit: 17 },
		{ dec: 135, bits: toBin8(135), startBit: 25 },
	];

	const hostBits = 32 - preset.prefix;
	const pulse = 0.5 + 0.5 * Math.sin(localFrame * 0.18);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 12,
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			{/* IPv4 Address Header Pill */}
			<div
				style={{
					background: "#FFFFFF",
					border: `1px solid ${THEME.border}`,
					borderRadius: 10,
					padding: "10px 14px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
					<span style={{ fontSize: 12, fontWeight: 700, color: THEME.muted }}>
						示例地址
					</span>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 22,
							fontWeight: 800,
							color: THEME.ink,
							letterSpacing: 0.4,
						}}
					>
						192.168.1.135
						<span style={{ color: THEME.indigo }}>/{preset.prefix}</span>
					</span>
				</div>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span
						style={{
							fontSize: 11.5,
							fontWeight: 800,
							color: THEME.indigo,
							background: THEME.indigoBg,
							border: `1px solid ${THEME.indigoBorder}`,
							borderRadius: 6,
							padding: "3px 9px",
							fontFamily: FONT_MONO,
						}}
					>
						网络前缀 {preset.prefix} bit
					</span>
					<span
						style={{
							fontSize: 11.5,
							fontWeight: 800,
							color: THEME.sky,
							background: THEME.skyBg,
							border: `1px solid ${THEME.skyBorder}`,
							borderRadius: 6,
							padding: "3px 9px",
							fontFamily: FONT_MONO,
						}}
					>
						主机号 {hostBits} bit
					</span>
				</div>
			</div>

			{/* 4 Octet Binary Bit Grid */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "repeat(2, 1fr)",
					gap: 10,
				}}
			>
				{octets.map((oct, oIdx) => {
					const isFourth = oIdx === 3;
					return (
						<div
							key={oIdx}
							style={{
								background: "#FFFFFF",
								border: `1.5px solid ${
									isFourth ? THEME.indigo : THEME.border
								}`,
								borderRadius: 10,
								padding: "9px 11px",
								display: "flex",
								flexDirection: "column",
								gap: 6,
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
										fontSize: 11,
										fontWeight: 700,
										color: THEME.muted,
									}}
								>
									第 {oIdx + 1} 字节 (bit {oct.startBit}..{oct.startBit + 7})
								</span>
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 13,
										fontWeight: 800,
										color: isFourth ? THEME.indigo : THEME.ink,
									}}
								>
									{oct.dec}
								</span>
							</div>
							<div style={{ display: "flex", alignItems: "flex-end", paddingTop: 2 }}>
								{oct.bits.split("").map((bit, bIdx) => {
									const globalBit = oct.startBit + bIdx;
									const isNet = globalBit <= preset.prefix;
									const isBoundary = globalBit === preset.prefix;
									const fg: string = isNet ? THEME.indigo : THEME.muted;
									return (
										<div
											key={bIdx}
											style={{
												flex: 1,
												display: "flex",
												flexDirection: "column",
												alignItems: "center",
												justifyContent: "center",
												position: "relative",
											}}
										>
											<span
												style={{
													width: "100%",
													textAlign: "center",
													fontFamily: FONT_MONO,
													fontSize: 17,
													fontWeight: 800,
													lineHeight: 1.25,
													color: fg,
													paddingBottom: 3,
													borderBottom: isNet
														? `2.5px solid ${THEME.indigo}`
														: `1.5px solid ${THEME.border}`,
													borderRight: isBoundary
														? `2px solid ${THEME.indigo}`
														: "none",
												}}
											>
												{bit}
											</span>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 8.5,
													fontWeight: 700,
													color: isNet ? THEME.muted : THEME.subtle,
													marginTop: 3,
												}}
											>
												{128 >> bIdx}
											</span>
										</div>
									);
								})}
							</div>
						</div>
					);
				})}
			</div>

			{/* Subnet Mask + Live Derived Block Metrics */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "1.2fr 1fr 1fr",
					gap: 9,
				}}
			>
				<div
					style={{
						background: THEME.indigoBg,
						border: `1px solid ${THEME.indigoBorder}`,
						borderRadius: 9,
						padding: "9px 11px",
					}}
				>
					<div style={{ fontSize: 10.5, fontWeight: 700, color: THEME.muted }}>
						子网掩码 (前 {preset.prefix} 位为 1)
					</div>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 14.5,
							fontWeight: 800,
							color: THEME.indigo,
							marginTop: 2,
						}}
					>
						255.255.255.{preset.maskLast}
					</div>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 10.5,
							color: THEME.text,
							marginTop: 2,
						}}
					>
						末字节: {toBin8(preset.maskLast)}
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
					<div style={{ fontSize: 10.5, fontWeight: 700, color: THEME.muted }}>
						地址块大小 / 可用主机
					</div>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 15,
							fontWeight: 800,
							color: THEME.emerald,
							marginTop: 2,
						}}
					>
						2^{hostBits} = {preset.totalIps}
					</div>
					<div
						style={{
							fontSize: 11,
							fontWeight: 700,
							color: THEME.text,
							marginTop: 2,
						}}
					>
						可用主机: <strong>{preset.usableHosts}</strong> 台
					</div>
				</div>

				<div
					style={{
						background: THEME.amberBg,
						border: `1px solid ${THEME.amberBorder}`,
						borderRadius: 9,
						padding: "9px 11px",
						boxShadow: `0 0 0 ${1 + pulse}px rgba(217, 119, 6, 0.12)`,
					}}
				>
					<div style={{ fontSize: 10.5, fontWeight: 700, color: THEME.muted }}>
						网络号 → 广播地址
					</div>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 800,
							color: THEME.amber,
							marginTop: 3,
						}}
					>
						网: {preset.netAddr}
					</div>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 800,
							color: THEME.rose,
							marginTop: 2,
						}}
					>
						广: {preset.bcastAddr}
					</div>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// SUB-VISUAL 2: VLSM ADDRESS-SPACE BAR & DRAFT-PAPER SCRATCHPAD (CHAPTER 2)
// ============================================================================
const BIT_WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1] as const;

interface VlsmDraftRow {
	step: string;
	label: string;
	formula: string;
	fixedBits: ("0" | "1")[];
	cidr: string;
	stepCalc: string;
	rangeText: string;
	color: string;
	bg: string;
	border: string;
	isFree?: boolean;
}

const VLSM_DRAFT_ROWS: VlsmDraftRow[] = [
	{
		step: "①",
		label: "Dept A (100台)",
		formula: "2⁷-2=126 ≥ 100 ⇒ h=7, /25, +128",
		fixedBits: ["0"],
		cidr: ".0/25",
		stepCalc: "0 + 128 → .128",
		rangeText: "可用 .1~.126 · 广播 .127",
		color: THEME.indigo,
		bg: THEME.indigoBg,
		border: THEME.indigoBorder,
	},
	{
		step: "②",
		label: "Dept B (50台)",
		formula: "2⁶-2=62 ≥ 50 ⇒ h=6, /26, +64",
		fixedBits: ["1", "0"],
		cidr: ".128/26",
		stepCalc: "128 + 64 → .192",
		rangeText: "可用 .129~.190 · 广播 .191",
		color: THEME.sky,
		bg: THEME.skyBg,
		border: THEME.skyBorder,
	},
	{
		step: "③",
		label: "Dept C (25台)",
		formula: "2⁵-2=30 ≥ 25 ⇒ h=5, /27, +32",
		fixedBits: ["1", "1", "0"],
		cidr: ".192/27",
		stepCalc: "192 + 32 → .224",
		rangeText: "可用 .193~.222 · 广播 .223",
		color: THEME.emerald,
		bg: THEME.emeraldBg,
		border: THEME.emeraldBorder,
	},
	{
		step: "余",
		label: "剩余保留 (32 IP)",
		formula: "32 个地址未分配，后续可继续拆分",
		fixedBits: ["1", "1", "1"],
		cidr: ".224/27",
		stepCalc: "剩余 .224 ~ .255",
		rangeText: "利用率 224/256 (87.5%)",
		color: THEME.muted,
		bg: THEME.surface,
		border: THEME.borderStrong,
		isFree: true,
	},
];

const VlsmSplitVisualizer: React.FC<{
	localFrame: number;
	fps: number;
}> = ({ localFrame, fps }) => {
	// Staged reveal on draft paper:
	// 0..35: Ruler & sorting setup (100 -> 50 -> 25)
	// 35..125: Row 1 -> Dept A (.0/25)
	// 125..215: Row 2 -> Dept B (.128/26)
	// 215..390: Row 3 -> Dept C (.192/27) & Remaining (.224/27)
	const p1 = spring({
		frame: localFrame - 35,
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const p2 = spring({
		frame: localFrame - 125,
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const p3 = spring({
		frame: localFrame - 215,
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const rowProgress = [p1, p2, p3, p3];

	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
			{/* Top: Visual Address-Space Bar (0 .. 255) */}
			<div
				style={{
					background: "#FFFFFF",
					border: `1px solid ${THEME.border}`,
					borderRadius: 10,
					padding: "9px 12px",
				}}
			>
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						marginBottom: 6,
						fontSize: 11.5,
						fontWeight: 800,
						color: THEME.ink,
					}}
				>
					<span>192.168.1.0/24 地址空间切分条 (共 256 个 IP：.0 ~ .255)</span>
					<span style={{ fontFamily: FONT_MONO, color: THEME.indigo }}>
						利用率: {(128 + 64 + 32)}/256 (87.5%)
					</span>
				</div>

				<div
					style={{
						height: 42,
						borderRadius: 8,
						background: THEME.surface,
						border: `1px solid ${THEME.borderStrong}`,
						display: "flex",
						overflow: "hidden",
						position: "relative",
					}}
				>
					{/* Dept A: 128/256 = 50% */}
					<div
						style={{
							width: `${50 * Math.max(0.001, p1)}%`,
							background: THEME.indigoBg,
							borderRight: p1 > 0.2 ? `2px solid ${THEME.indigo}` : "none",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							overflow: "hidden",
							opacity: p1,
						}}
					>
						<span
							style={{
								fontSize: 12,
								fontWeight: 800,
								color: THEME.indigo,
								whiteSpace: "nowrap",
							}}
						>
							Dept A · /25 (128 IP)
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 10,
								fontWeight: 700,
								color: THEME.text,
							}}
						>
							.0 ~ .127
						</span>
					</div>

					{/* Dept B: 64/256 = 25% */}
					<div
						style={{
							width: `${25 * Math.max(0.001, p2)}%`,
							background: THEME.skyBg,
							borderRight: p2 > 0.2 ? `2px solid ${THEME.sky}` : "none",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							overflow: "hidden",
							opacity: p2,
						}}
					>
						<span
							style={{
								fontSize: 11.5,
								fontWeight: 800,
								color: THEME.sky,
								whiteSpace: "nowrap",
							}}
						>
							Dept B · /26
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 9.5,
								fontWeight: 700,
								color: THEME.text,
							}}
						>
							.128~.191
						</span>
					</div>

					{/* Dept C: 32/256 = 12.5% */}
					<div
						style={{
							width: `${12.5 * Math.max(0.001, p3)}%`,
							background: THEME.emeraldBg,
							borderRight: p3 > 0.2 ? `2px solid ${THEME.emerald}` : "none",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							overflow: "hidden",
							opacity: p3,
						}}
					>
						<span
							style={{
								fontSize: 10.5,
								fontWeight: 800,
								color: THEME.emerald,
								whiteSpace: "nowrap",
							}}
						>
							Dept C
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 9,
								fontWeight: 700,
								color: THEME.text,
							}}
						>
							.192/27
						</span>
					</div>

					{/* Free: 32/256 = 12.5% */}
					<div
						style={{
							flex: 1,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							background: THEME.surface,
						}}
					>
						<span
							style={{
								fontSize: 10,
								fontWeight: 700,
								color: THEME.muted,
								whiteSpace: "nowrap",
							}}
						>
							{p3 > 0.5 ? "剩余 /27" : "未分配空间"}
						</span>
						{p3 > 0.5 && (
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 9,
									fontWeight: 700,
									color: THEME.muted,
								}}
							>
								.224~.255
							</span>
						)}
					</div>
				</div>

				{/* Exact percentage-aligned scale ticks */}
				<div
					style={{
						position: "relative",
						height: 15,
						marginTop: 3,
						fontFamily: FONT_MONO,
						fontSize: 10,
						fontWeight: 700,
						color: THEME.muted,
					}}
				>
					<span style={{ position: "absolute", left: "0%" }}>.0</span>
					<span style={{ position: "absolute", left: "50%", transform: "translateX(-50%)" }}>
						.128
					</span>
					<span style={{ position: "absolute", left: "75%", transform: "translateX(-50%)" }}>
						.192
					</span>
					<span style={{ position: "absolute", left: "87.5%", transform: "translateX(-50%)" }}>
						.224
					</span>
					<span style={{ position: "absolute", right: "0%" }}>.255</span>
				</div>
			</div>

			{/* Bottom: 408 Draft-Paper VLSM Bit-Slicing Scratchpad */}
			<div
				style={{
					flex: 1,
					background: "#FFFFFF",
					border: `1px solid ${THEME.border}`,
					borderRadius: 10,
					padding: "10px 12px",
					display: "flex",
					flexDirection: "column",
					gap: 7,
				}}
			>
				{/* Draft-paper header */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						paddingBottom: 6,
						borderBottom: `1px dashed ${THEME.borderStrong}`,
					}}
				>
					<span style={{ fontSize: 12, fontWeight: 800, color: THEME.ink }}>
						考场草稿纸写法 · 写末字节 8 位位权 → 借位画竖线「|」→ 步长顺次累加
					</span>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 10.5,
							fontWeight: 800,
							color: THEME.indigo,
							background: THEME.indigoBg,
							border: `1px solid ${THEME.indigoBorder}`,
							borderRadius: 6,
							padding: "1px 7px",
						}}
					>
						排序: 100 → 50 → 25
					</span>
				</div>

				{/* Column header + 8-bit weight ruler (128 64 32 16 8 4 2 1) */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "188px 274px 1fr",
						gap: 10,
						alignItems: "center",
						padding: "2px 6px",
					}}
				>
					<span style={{ fontSize: 10.5, fontWeight: 800, color: THEME.muted }}>
						① 定主机位 h 与步长 (2ʰ)
					</span>
					<div style={{ display: "flex", alignItems: "center", gap: 4 }}>
						{BIT_WEIGHTS.map((w, idx) => (
							<div
								key={w}
								style={{
									width: 30,
									textAlign: "center",
									fontFamily: FONT_MONO,
									fontSize: 10,
									fontWeight: 800,
									color: idx < 3 ? THEME.indigo : THEME.muted,
									background: idx < 3 ? THEME.indigoBg : THEME.surface,
									borderRadius: 4,
									padding: "1.5px 0",
								}}
							>
								{w}
							</div>
						))}
					</div>
					<span style={{ fontSize: 10.5, fontWeight: 800, color: THEME.muted }}>
						③ 步长累加 → 网络号 / 广播
					</span>
				</div>

				{/* Staged draft-paper calculation rows */}
				<div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
					{VLSM_DRAFT_ROWS.map((row, idx) => {
						const prog = rowProgress[idx];
						const ty = interpolate(prog, [0, 1], [8, 0]);
						const cutIdx = row.fixedBits.length;
						return (
							<div
								key={row.label}
								style={{
									display: "grid",
									gridTemplateColumns: "188px 274px 1fr",
									gap: 10,
									alignItems: "center",
									padding: row.isFree ? "6px 8px" : "7px 8px",
									borderRadius: 8,
									background: row.isFree ? THEME.surface : "#FFFFFF",
									border: row.isFree
										? `1.5px dashed ${row.border}`
										: `1.5px solid ${row.border}`,
									opacity: Math.max(0.08, prog),
									transform: `translateY(${ty}px)`,
								}}
							>
								{/* Col 1: Dept & host-bit derivation */}
								<div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
									<div style={{ display: "flex", alignItems: "center", gap: 5 }}>
										<span
											style={{
												display: "inline-flex",
												alignItems: "center",
												justifyContent: "center",
												width: 17,
												height: 17,
												borderRadius: 5,
												fontSize: 10,
												fontWeight: 800,
												background: row.bg,
												color: row.color,
												border: `1px solid ${row.border}`,
											}}
										>
											{row.step}
										</span>
										<span
											style={{
												fontSize: 11.8,
												fontWeight: 800,
												color: row.isFree ? THEME.muted : THEME.ink,
											}}
										>
											{row.label}
										</span>
									</div>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 9.8,
											fontWeight: 700,
											color: row.isFree ? THEME.muted : row.color,
										}}
									>
										{row.formula}
									</span>
								</div>

								{/* Col 2: 8-bit scratchpad slice with crisp vertical cut bar '|' */}
								<div
									style={{
										display: "flex",
										alignItems: "center",
										gap: 4,
										position: "relative",
									}}
								>
									{BIT_WEIGHTS.map((w, bIdx) => {
										const isFixed = bIdx < cutIdx;
										const isNewBorrow = bIdx === cutIdx - 1;
										const bitVal = isFixed ? row.fixedBits[bIdx] : "x";
										return (
											<React.Fragment key={w}>
												<div
													style={{
														width: 30,
														height: row.isFree ? 24 : 28,
														borderRadius: 5,
														display: "flex",
														alignItems: "center",
														justifyContent: "center",
														fontFamily: FONT_MONO,
														fontSize: 12.5,
														fontWeight: 800,
														background: isFixed
															? isNewBorrow && !row.isFree
																? row.bg
																: "#F1F5F9"
															: THEME.surface,
														color: isFixed
															? isNewBorrow && !row.isFree
																? row.color
																: THEME.ink
															: THEME.muted,
														border: isFixed
															? `1.5px solid ${
																	isNewBorrow && !row.isFree
																		? row.color
																		: THEME.borderStrong
																}`
															: `1px dashed ${THEME.borderStrong}`,
													}}
												>
													{bitVal}
												</div>
												{bIdx === cutIdx - 1 && (
													<div
														style={{
															width: 3,
															height: row.isFree ? 28 : 34,
															borderRadius: 2,
															background: row.isFree ? THEME.muted : row.color,
															margin: "0 -1px",
															flexShrink: 0,
														}}
													/>
												)}
											</React.Fragment>
										);
									})}
								</div>

								{/* Col 3: Step accumulation & range */}
								<div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
									<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 12.5,
												fontWeight: 800,
												color: row.color,
												background: row.bg,
												padding: "0.5px 6px",
												borderRadius: 5,
											}}
										>
											{row.cidr}
										</span>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 10.2,
												fontWeight: 700,
												color: THEME.ink,
											}}
										>
											{row.stepCalc}
										</span>
									</div>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 9.8,
											fontWeight: 600,
											color: THEME.muted,
										}}
									>
										{row.rangeText}
									</span>
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// SUB-VISUAL 2B: VLSM WATER-FLOW PLUGGING TREE ("堵水流法", CHAPTER 3)
// ============================================================================
const VlsmWaterFlowTreeVisualizer: React.FC<{
	localFrame: number;
	fps: number;
}> = ({ localFrame, fps }) => {
	// Staged water flow & valve plugging:
	// 0..35: Root water source 192.168.1.0/24 (256 IP)
	// 35..135: Split 1 -> Left 0 plugged for Dept A (.0/25); Right 1 live water flows to .128/25
	// 135..235: Split 2 -> Left 10 plugged for Dept B (.128/26); Right 11 live water flows to .192/26
	// 235..420: Split 3 -> Left 110 plugged for Dept C (.192/27); Right 111 stays open (.224/27)
	const p1 = spring({
		frame: localFrame - 35,
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const plug1 = spring({
		frame: localFrame - 75,
		fps,
		config: { damping: 14, stiffness: 150 },
	});
	const p2 = spring({
		frame: localFrame - 135,
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const plug2 = spring({
		frame: localFrame - 175,
		fps,
		config: { damping: 14, stiffness: 150 },
	});
	const p3 = spring({
		frame: localFrame - 235,
		fps,
		config: { damping: 16, stiffness: 120 },
	});
	const plug3 = spring({
		frame: localFrame - 275,
		fps,
		config: { damping: 14, stiffness: 150 },
	});

	// Continuous animated water flow dash offset along live branches
	const flowOffset = -(localFrame * 1.6);
	const W = 728;
	const H = 368;

	const renderEdgePill = (cx: number, cy: number, text: string, color: string, bg: string) => (
		<g>
			<rect
				x={cx - 14}
				y={cy - 10}
				width={28}
				height={20}
				rx={6}
				fill={bg}
				stroke={color}
				strokeWidth={1.5}
			/>
			<text
				x={cx}
				y={cy + 4}
				textAnchor="middle"
				fontFamily={FONT_MONO}
				fontSize={11.5}
				fontWeight={900}
				fill={color}
			>
				{text}
			</text>
		</g>
	);

	const renderPlugBadge = (cx: number, cy: number, prog: number) => {
		if (prog <= 0.02) return null;
		const ty = interpolate(prog, [0, 1], [-6, 0]);
		return (
			<g opacity={prog} transform={`translate(0, ${ty})`}>
				<rect
					x={cx - 46}
					y={cy - 9}
					width={92}
					height={18}
					rx={9}
					fill={THEME.rose}
				/>
				<text
					x={cx}
					y={cy + 3.5}
					textAnchor="middle"
					fontFamily={FONT_SANS}
					fontSize={9.5}
					fontWeight={800}
					fill="#FFFFFF"
				>
					⛔ 已分配堵口
				</text>
			</g>
		);
	};

	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 8, height: "100%" }}>
			{/* Top legend strip */}
			<div
				style={{
					background: "#FFFFFF",
					border: `1px solid ${THEME.border}`,
					borderRadius: 10,
					padding: "7px 12px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: 8,
				}}
			>
				<span style={{ fontSize: 11.8, fontWeight: 800, color: THEME.ink }}>
					草稿纸二叉树「堵水流法」：水流每次 0/1 减半分叉，分配出去立刻堵死水口！
				</span>
				<div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
					<span
						style={{
							fontSize: 10.5,
							fontWeight: 800,
							color: THEME.sky,
							background: THEME.skyBg,
							border: `1px solid ${THEME.skyBorder}`,
							borderRadius: 6,
							padding: "1.5px 7px",
						}}
					>
						💧 活水继续分叉
					</span>
					<span
						style={{
							fontSize: 10.5,
							fontWeight: 800,
							color: THEME.rose,
							background: THEME.roseBg,
							border: `1px solid ${THEME.roseBorder}`,
							borderRadius: 6,
							padding: "1.5px 7px",
						}}
					>
						⛔ 堵口禁止再分
					</span>
				</div>
			</div>

			{/* Main Water-Flow Binary Tree SVG */}
			<div
				style={{
					flex: 1,
					background: "#FFFFFF",
					border: `1px solid ${THEME.border}`,
					borderRadius: 10,
					padding: "4px 6px",
					minHeight: 0,
				}}
			>
				<svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
					{/* Root Water Source Node */}
					<rect
						x={234}
						y={10}
						width={260}
						height={48}
						rx={10}
						fill={THEME.skyBg}
						stroke={THEME.sky}
						strokeWidth={2}
					/>
					<text
						x={364}
						y={30}
						textAnchor="middle"
						fontFamily={FONT_MONO}
						fontSize={13.5}
						fontWeight={900}
						fill={THEME.sky}
					>
						💧 总水源 192.168.1.0/24
					</text>
					<text
						x={364}
						y={48}
						textAnchor="middle"
						fontFamily={FONT_SANS}
						fontSize={10.5}
						fontWeight={700}
						fill={THEME.text}
					>
						总水量 256 IP · 向下分叉：左 0 / 右 1 各 128 IP
					</text>

					{/* LEVEL 1: Root -> Dept A (0) & .128/25 (1) */}
					{p1 > 0.02 && (
						<g opacity={p1}>
							{/* Left branch to Dept A */}
							<path
								d="M 304 58 C 260 76, 200 80, 166 102"
								stroke={THEME.indigo}
								strokeWidth={2.6}
								fill="none"
							/>
							{renderEdgePill(228, 79, "0", THEME.indigo, THEME.indigoBg)}

							{/* Right live water branch to .128/25 */}
							<path
								d="M 424 58 C 468 76, 502 80, 526 102"
								stroke={THEME.skyBorder}
								strokeWidth={5}
								fill="none"
							/>
							<path
								d="M 424 58 C 468 76, 502 80, 526 102"
								stroke={THEME.sky}
								strokeWidth={2.6}
								strokeDasharray="7 5"
								strokeDashoffset={flowOffset}
								fill="none"
							/>
							{renderEdgePill(482, 79, "1", THEME.sky, THEME.skyBg)}

							{/* Dept A Leaf (Plugged) */}
							<rect
								x={56}
								y={102}
								width={220}
								height={58}
								rx={10}
								fill={THEME.indigoBg}
								stroke={THEME.indigo}
								strokeWidth={2}
							/>
							<text
								x={166}
								y={122}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={13}
								fontWeight={900}
								fill={THEME.indigo}
							>
								Dept A · 路径 0 → .0/25
							</text>
							<text
								x={166}
								y={139}
								textAnchor="middle"
								fontFamily={FONT_SANS}
								fontSize={10.5}
								fontWeight={700}
								fill={THEME.text}
							>
								128 IP（需 100 台 ≤ 126）· 广播 .127
							</text>
							<text
								x={166}
								y={149}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={9.5}
								fontWeight={700}
								fill={THEME.indigo}
							>
								前缀 0 → 00000000 = .0
							</text>
							{renderPlugBadge(166, 168, plug1)}

							{/* Right Half Live Water Intermediate */}
							<rect
								x={424}
								y={102}
								width={204}
								height={48}
								rx={10}
								fill="#FFFFFF"
								stroke={THEME.sky}
								strokeWidth={1.8}
							/>
							<text
								x={526}
								y={122}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={12.8}
								fontWeight={800}
								fill={THEME.ink}
							>
								💧 192.168.1.128/25
							</text>
							<text
								x={526}
								y={139}
								textAnchor="middle"
								fontFamily={FONT_SANS}
								fontSize={10.2}
								fontWeight={700}
								fill={THEME.sky}
							>
								剩余活水 128 IP · 继续 0/1 分叉
							</text>
						</g>
					)}

					{/* LEVEL 2: .128/25 -> Dept B (10) & .192/26 (11) */}
					{p2 > 0.02 && (
						<g opacity={p2}>
							<path
								d="M 476 150 C 436 168, 368 172, 326 196"
								stroke={THEME.sky}
								strokeWidth={2.6}
								fill="none"
							/>
							{renderEdgePill(396, 173, "0", THEME.sky, THEME.skyBg)}

							<path
								d="M 566 150 C 590 168, 602 174, 610 196"
								stroke={THEME.skyBorder}
								strokeWidth={5}
								fill="none"
							/>
							<path
								d="M 566 150 C 590 168, 602 174, 610 196"
								stroke={THEME.sky}
								strokeWidth={2.6}
								strokeDasharray="7 5"
								strokeDashoffset={flowOffset}
								fill="none"
							/>
							{renderEdgePill(594, 173, "1", THEME.sky, THEME.skyBg)}

							{/* Dept B Leaf (Plugged) */}
							<rect
								x={216}
								y={196}
								width={220}
								height={58}
								rx={10}
								fill={THEME.skyBg}
								stroke={THEME.sky}
								strokeWidth={2}
							/>
							<text
								x={326}
								y={216}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={13}
								fontWeight={900}
								fill={THEME.sky}
							>
								Dept B · 路径 10 → .128/26
							</text>
							<text
								x={326}
								y={233}
								textAnchor="middle"
								fontFamily={FONT_SANS}
								fontSize={10.5}
								fontWeight={700}
								fill={THEME.text}
							>
								64 IP（需 50 台 ≤ 62）· 广播 .191
							</text>
							<text
								x={326}
								y={243}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={9.5}
								fontWeight={700}
								fill={THEME.sky}
							>
								前缀 10 → 10000000 = .128
							</text>
							{renderPlugBadge(326, 262, plug2)}

							{/* Right Quarter Live Water Intermediate */}
							<rect
								x={516}
								y={196}
								width={188}
								height={48}
								rx={10}
								fill="#FFFFFF"
								stroke={THEME.sky}
								strokeWidth={1.8}
							/>
							<text
								x={610}
								y={216}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={12.5}
								fontWeight={800}
								fill={THEME.ink}
							>
								💧 192.168.1.192/26
							</text>
							<text
								x={610}
								y={233}
								textAnchor="middle"
								fontFamily={FONT_SANS}
								fontSize={10}
								fontWeight={700}
								fill={THEME.sky}
							>
								剩余活水 64 IP · 继续 0/1 分叉
							</text>
						</g>
					)}

					{/* LEVEL 3: .192/26 -> Dept C (110) & Remaining Live Water (111) */}
					{p3 > 0.02 && (
						<g opacity={p3}>
							<path
								d="M 566 244 C 520 264, 466 268, 434 292"
								stroke={THEME.emerald}
								strokeWidth={2.6}
								fill="none"
							/>
							{renderEdgePill(494, 268, "0", THEME.emerald, THEME.emeraldBg)}

							<path
								d="M 636 244 L 636 292"
								stroke={THEME.skyBorder}
								strokeWidth={5}
								fill="none"
							/>
							<path
								d="M 636 244 L 636 292"
								stroke={THEME.sky}
								strokeWidth={2.6}
								strokeDasharray="7 5"
								strokeDashoffset={flowOffset}
								fill="none"
							/>
							{renderEdgePill(636, 268, "1", THEME.sky, THEME.skyBg)}

							{/* Dept C Leaf (Plugged) */}
							<rect
								x={324}
								y={292}
								width={220}
								height={58}
								rx={10}
								fill={THEME.emeraldBg}
								stroke={THEME.emerald}
								strokeWidth={2}
							/>
							<text
								x={434}
								y={312}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={12.8}
								fontWeight={900}
								fill={THEME.emerald}
							>
								Dept C · 路径 110 → .192/27
							</text>
							<text
								x={434}
								y={329}
								textAnchor="middle"
								fontFamily={FONT_SANS}
								fontSize={10.5}
								fontWeight={700}
								fill={THEME.text}
							>
								32 IP（需 25 台 ≤ 30）· 广播 .223
							</text>
							<text
								x={434}
								y={339}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={9.5}
								fontWeight={700}
								fill={THEME.emerald}
							>
								前缀 110 → 11000000 = .192
							</text>
							{renderPlugBadge(434, 358, plug3)}

							{/* Remaining Open Live Water Leaf */}
							<rect
								x={558}
								y={292}
								width={156}
								height={58}
								rx={10}
								fill={THEME.skyBg}
								stroke={THEME.sky}
								strokeWidth={1.8}
								strokeDasharray="5 3"
							/>
							<text
								x={636}
								y={313}
								textAnchor="middle"
								fontFamily={FONT_MONO}
								fontSize={12}
								fontWeight={900}
								fill={THEME.sky}
							>
								💧 活水 .224/27
							</text>
							<text
								x={636}
								y={330}
								textAnchor="middle"
								fontFamily={FONT_SANS}
								fontSize={10}
								fontWeight={700}
								fill={THEME.text}
							>
								路径 111 · 保留 32 IP
							</text>
							<text
								x={636}
								y={344}
								textAnchor="middle"
								fontFamily={FONT_SANS}
								fontSize={9.5}
								fontWeight={700}
								fill={THEME.sky}
							>
								未封口 · 后续可继续分
							</text>
						</g>
					)}
				</svg>
			</div>
		</div>
	);
};

// ============================================================================
// SUB-VISUAL 3: ROUTE AGGREGATION BINARY PREFIX MATCHER (CHAPTER 4)
// ============================================================================
interface AggCase {
	title: string;
	fixedPrefix: string;
	commonInOctet: number; // how many bits in 3rd octet are common
	resultCidr: string;
	resultPrefixLen: number;
	entries: Array<{ cidr: string; octetVal: number; bits: string }>;
	explain: string;
}

const AGG_CASE_1: AggCase = {
	title: "案例 1：2 个 /17 子网聚合为 1 个 /16 超网",
	fixedPrefix: "206.1.",
	commonInOctet: 0,
	resultCidr: "206.1.0.0/16",
	resultPrefixLen: 16,
	entries: [
		{ cidr: "206.1.0.0/17", octetVal: 0, bits: "00000000" },
		{ cidr: "206.1.128.0/17", octetVal: 128, bits: "10000000" },
	],
	explain:
		"前 16 位 (206.1) 完全相同，第 17 位起出现分歧 (0 vs 1) → 最长公共前缀为 16 位，主机位全置 0 得 206.1.0.0/16。",
};

const AGG_CASE_2: AggCase = {
	title: "案例 2：4 个连续 /24 子网聚合为 1 个 /22 超网",
	fixedPrefix: "172.16.",
	commonInOctet: 6,
	resultCidr: "172.16.4.0/22",
	resultPrefixLen: 22,
	entries: [
		{ cidr: "172.16.4.0/24", octetVal: 4, bits: "00000100" },
		{ cidr: "172.16.5.0/24", octetVal: 5, bits: "00000101" },
		{ cidr: "172.16.6.0/24", octetVal: 6, bits: "00000110" },
		{ cidr: "172.16.7.0/24", octetVal: 7, bits: "00000111" },
	],
	explain:
		"前 16 位 (172.16) + 第 3 字节前 6 位 (000001) 完全一致 → 共 16 + 6 = 22 位公共前缀，聚合为 172.16.4.0/22！",
};

const RouteAggregationVisualizer: React.FC<{
	aggCase: AggCase;
	phaseFrame: number;
	fps: number;
}> = ({ aggCase, phaseFrame, fps }) => {
	const resultProg = spring({
		frame: phaseFrame - 68,
		fps,
		config: { damping: 16, stiffness: 120 },
	});

	const scanBit = Math.floor(
		interpolate(phaseFrame, [10, 65], [0, 8], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		}),
	);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 10,
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			{/* Header bar */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					background: "#FFFFFF",
					border: `1px solid ${THEME.border}`,
					borderRadius: 9,
					padding: "8px 12px",
				}}
			>
				<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
					{aggCase.title}
				</span>
				<span
					style={{
						fontFamily: FONT_MONO,
						fontSize: 11,
						fontWeight: 800,
						color: THEME.emerald,
						background: THEME.emeraldBg,
						border: `1px solid ${THEME.emeraldBorder}`,
						borderRadius: 6,
						padding: "2px 8px",
					}}
				>
					公共前缀 = {aggCase.resultPrefixLen} bit
				</span>
			</div>

			{/* Binary Bit Alignment Grid */}
			<div
				style={{
					flex: 1,
					background: "#FFFFFF",
					border: `1px solid ${THEME.border}`,
					borderRadius: 10,
					padding: "11px 14px",
					display: "flex",
					flexDirection: "column",
					justifyContent: "center",
					gap: 8,
				}}
			>
				{/* Bit position header */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "152px 88px 1fr 48px",
						alignItems: "center",
						gap: 10,
						fontSize: 10.5,
						fontWeight: 800,
						color: THEME.muted,
						fontFamily: FONT_MONO,
					}}
				>
					<span>待聚合网络号</span>
					<span style={{ textAlign: "center" }}>前 16 位 (相同)</span>
					<div style={{ display: "flex" }}>
						{[17, 18, 19, 20, 21, 22, 23, 24].map((bNum, i) => (
							<div
								key={bNum}
								style={{
									flex: 1,
									textAlign: "center",
									color:
										i < aggCase.commonInOctet
											? THEME.emerald
											: i === aggCase.commonInOctet
												? THEME.rose
												: THEME.muted,
								}}
							>
								b{bNum}
							</div>
						))}
					</div>
					<span style={{ textAlign: "center" }}>末字节</span>
				</div>

				{/* Rows */}
				{aggCase.entries.map((entry, rIdx) => (
					<div
						key={entry.cidr}
						style={{
							display: "grid",
							gridTemplateColumns: "152px 88px 1fr 48px",
							alignItems: "center",
							gap: 10,
							padding: "5px 0",
							borderTop: rIdx > 0 ? `1px dashed ${THEME.border}` : "none",
						}}
					>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12.5,
								fontWeight: 800,
								color: THEME.ink,
							}}
						>
							{entry.cidr}
						</span>

						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 800,
								color: THEME.emerald,
								background: THEME.emeraldBg,
								border: `1px solid ${THEME.emeraldBorder}`,
								borderRadius: 6,
								padding: "5px 6px",
								textAlign: "center",
							}}
						>
							{aggCase.fixedPrefix}
						</span>

						<div style={{ display: "flex", alignItems: "center", position: "relative" }}>
							{entry.bits.split("").map((bit, bIdx) => {
								const isCommon = bIdx < aggCase.commonInOctet;
								const isCommonEnd =
									aggCase.commonInOctet > 0 &&
									bIdx === aggCase.commonInOctet - 1;
								const isDivergeFirst = bIdx === aggCase.commonInOctet;
								const isScanned = bIdx <= scanBit;

								let fg: string = THEME.subtle;
								let underline: string = "2px solid transparent";

								if (isScanned) {
									if (isCommon) {
										fg = THEME.emerald;
										underline = `2.5px solid ${THEME.emerald}`;
									} else if (isDivergeFirst) {
										fg = THEME.rose;
										underline = `2px dashed ${THEME.rose}`;
									} else {
										fg = THEME.muted;
										underline = `1.5px solid ${THEME.border}`;
									}
								}

								return (
									<span
										key={bIdx}
										style={{
											flex: 1,
											textAlign: "center",
											paddingBottom: 3,
											fontFamily: FONT_MONO,
											fontSize: 17,
											fontWeight: 800,
											lineHeight: 1.25,
											color: fg,
											borderBottom: underline,
											borderRight:
												isScanned && isCommonEnd
													? `2px solid ${THEME.emerald}`
													: "none",
										}}
									>
										{bit}
									</span>
								);
							})}
						</div>

						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 700,
								color: THEME.muted,
								textAlign: "center",
							}}
						>
							.0
						</span>
					</div>
				))}

				{/* Aggregated Supernet Result Bar */}
				<div
					style={{
						marginTop: 4,
						background: THEME.emeraldBg,
						border: `2px solid ${THEME.emerald}`,
						borderRadius: 10,
						padding: "10px 14px",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						opacity: resultProg,
						transform: `translateY(${(1 - resultProg) * 8}px)`,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
						<span
							style={{
								background: THEME.emerald,
								color: "#FFFFFF",
								fontSize: 11,
								fontWeight: 800,
								padding: "3px 8px",
								borderRadius: 6,
							}}
						>
							聚合结果 (超网)
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 19,
								fontWeight: 800,
								color: THEME.emerald,
							}}
						>
							{aggCase.resultCidr}
						</span>
					</div>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 700,
							color: THEME.text,
						}}
					>
						剩余 {32 - aggCase.resultPrefixLen} 位全置 0
					</span>
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// SUB-VISUAL 4: LONGEST PREFIX MATCH BITWISE AND SCANNER (CHAPTER 4)
// ============================================================================
const LpmRoutingScanner: React.FC<{
	localFrame: number;
	fps: number;
}> = ({ localFrame, fps }) => {
	// Scan rows 0 -> 4 sequentially over frames 20..220, then highlight winner 220..360
	const scanFloat = interpolate(localFrame, [15, 225], [0, 5.2], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const activeRow = Math.min(4, Math.floor(scanFloat));
	const allScanned = scanFloat >= 4.8;
	const winnerPop = spring({
		frame: localFrame - 220,
		fps,
		config: { damping: 14, stiffness: 130 },
	});

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				gap: 10,
				height: "100%",
				justifyContent: "space-between",
			}}
		>
			{/* Destination IP Binary Banner */}
			<div
				style={{
					background: "#FFFFFF",
					border: `1.5px solid ${THEME.indigo}`,
					borderRadius: 10,
					padding: "9px 12px",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 8 }}>
					<span
						style={{
							background: THEME.indigo,
							color: "#FFFFFF",
							fontSize: 10.5,
							fontWeight: 800,
							padding: "2.5px 7px",
							borderRadius: 5,
						}}
					>
						目的 IP
					</span>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16.5,
							fontWeight: 800,
							color: THEME.ink,
						}}
					>
						{LPM_DEST_IP}
					</span>
				</div>

				{/* 4th octet bare binary digits: 135 = 10000111 */}
				<div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fontWeight: 700,
							color: THEME.muted,
						}}
					>
						末字节 135 =
					</span>
					<span
						style={{
							display: "inline-flex",
							alignItems: "baseline",
							fontFamily: FONT_MONO,
							fontSize: 16.5,
							fontWeight: 800,
							lineHeight: 1.2,
						}}
					>
						{LPM_DEST_BIN.split("").map((b, i) => {
							const isPrefixBit = i === 0 || i === 1;
							const isBoundary = i === 1;
							return (
								<span
									key={i}
									style={{
										width: 14,
										textAlign: "center",
										color: isPrefixBit ? THEME.indigo : THEME.muted,
										paddingBottom: 2,
										borderBottom: isPrefixBit
											? `2.5px solid ${THEME.indigo}`
											: `1.5px solid ${THEME.border}`,
										borderRight: isBoundary
											? `2px solid ${THEME.indigo}`
											: "none",
										marginRight: isBoundary ? 4 : 0,
										paddingRight: isBoundary ? 3 : 0,
									}}
								>
									{b}
								</span>
							);
						})}
					</span>
				</div>
			</div>

			{/* Routing Table with Animated Row-by-Row Bitwise AND Matching */}
			<div
				style={{
					flex: 1,
					background: "#FFFFFF",
					border: `1px solid ${THEME.border}`,
					borderRadius: 10,
					overflow: "hidden",
					display: "flex",
					flexDirection: "column",
				}}
			>
				{/* Table Header */}
				<div
					style={{
						display: "grid",
						gridTemplateColumns: "156px 116px 136px 90px 1fr",
						background: THEME.surface,
						borderBottom: `1px solid ${THEME.border}`,
						padding: "7px 11px",
						fontSize: 11,
						fontWeight: 800,
						color: THEME.muted,
					}}
				>
					<span>路由表目的网络</span>
					<span>末字节前缀比对</span>
					<span>按位与 (IP & Mask)</span>
					<span style={{ textAlign: "center" }}>匹配长度</span>
					<span style={{ textAlign: "right" }}>判定结果</span>
				</div>

				{/* Table Rows */}
				<div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
					{LPM_TABLE.map((entry, idx) => {
						const isRevealed = scanFloat >= idx + 0.15;
						const isScanning = !allScanned && idx === activeRow;
						const isWinnerNow = allScanned && entry.isWinner;

						const andResult = LPM_DEST_LAST & entry.maskLastOctet;
						const andIp =
							entry.prefixLen === 0
								? "0.0.0.0"
								: `192.168.1.${andResult}`;

						let rowBg: string = "#FFFFFF";
						let leftBarColor: string = "transparent";
						if (isWinnerNow) {
							rowBg = THEME.emeraldBg;
							leftBarColor = THEME.emerald;
						} else if (isScanning) {
							rowBg = THEME.indigoBg;
							leftBarColor = THEME.indigo;
						} else if (isRevealed && !entry.isMatch) {
							rowBg = "rgba(255, 228, 230, 0.45)";
							leftBarColor = THEME.rose;
						}

						return (
							<div
								key={entry.destNet}
								style={{
									flex: 1,
									display: "grid",
									gridTemplateColumns: "156px 116px 136px 90px 1fr",
									alignItems: "center",
									padding: "0 11px",
									background: rowBg,
									borderTop: idx > 0 ? `1px solid ${THEME.border}` : "none",
									borderLeft: `4px solid ${leftBarColor}`,
									opacity: isRevealed ? 1 : 0.35,
									transform: isWinnerNow
										? `scale(${1 + 0.008 * winnerPop})`
										: "none",
								}}
							>
								{/* Network CIDR */}
								<div style={{ display: "flex", flexDirection: "column" }}>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 12.5,
											fontWeight: 800,
											color: isWinnerNow
												? THEME.emerald
												: !entry.isMatch && isRevealed
													? THEME.rose
													: THEME.ink,
										}}
									>
										{entry.destNet}
									</span>
									<span style={{ fontSize: 10, color: THEME.muted, fontWeight: 600 }}>
										{entry.nextHop}
									</span>
								</div>

								{/* 4th octet bare bit pattern */}
								<div style={{ display: "inline-flex", alignItems: "baseline" }}>
									{entry.bitPattern.split("").map((ch, bIdx) => {
										const destBit = LPM_DEST_BIN[bIdx];
										const isWild = ch === "*";
										const bitMatch = !isWild && ch === destBit;
										const bitFail = !isWild && ch !== destBit;
										const nextIsWild =
											!isWild &&
											(bIdx === entry.bitPattern.length - 1 ||
												entry.bitPattern[bIdx + 1] === "*");
										let fg: string = THEME.subtle;
										let underline: string = "2px solid transparent";
										if (isRevealed && bitMatch) {
											fg = THEME.emerald;
											underline = `2px solid ${THEME.emerald}`;
										} else if (isRevealed && bitFail) {
											fg = THEME.rose;
											underline = `2px solid ${THEME.rose}`;
										}
										return (
											<span
												key={bIdx}
												style={{
													width: 11.5,
													textAlign: "center",
													color: fg,
													fontFamily: FONT_MONO,
													fontSize: 12.5,
													fontWeight: 800,
													lineHeight: 1.2,
													paddingBottom: 2,
													borderBottom: underline,
													borderRight:
														isRevealed && nextIsWild
															? `1.5px solid ${bitFail ? THEME.rose : THEME.emerald}`
															: "none",
													marginRight: nextIsWild ? 2 : 0,
													paddingRight: nextIsWild ? 1 : 0,
												}}
											>
												{ch}
											</span>
										);
									})}
								</div>

								{/* Bitwise AND result */}
								<span
									style={{
										fontFamily: FONT_MONO,
										fontSize: 11,
										fontWeight: 700,
										color: isRevealed
											? entry.isMatch
												? THEME.text
												: THEME.rose
											: THEME.subtle,
									}}
								>
									{isRevealed ? andIp : "—"}
								</span>

								{/* Match Length Bar */}
								<div
									style={{
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										gap: 3,
									}}
								>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 11.5,
											fontWeight: 800,
											color: !isRevealed
												? THEME.subtle
												: !entry.isMatch
													? THEME.rose
													: isWinnerNow
														? THEME.emerald
														: THEME.indigo,
										}}
									>
										{!isRevealed
											? "—"
											: entry.isMatch
												? `${entry.prefixLen} bit`
												: "失配 ×"}
									</span>
									{isRevealed && entry.isMatch && (
										<div
											style={{
												width: 68,
												height: 5,
												borderRadius: 3,
												background: THEME.border,
												overflow: "hidden",
											}}
										>
											<div
												style={{
													width: `${(entry.prefixLen / 32) * 100}%`,
													height: "100%",
													background: isWinnerNow ? THEME.emerald : THEME.indigo,
												}}
											/>
										</div>
									)}
								</div>

								{/* Status Badge */}
								<div style={{ display: "flex", justifyContent: "flex-end" }}>
									{isRevealed && (
										<span
											style={{
												fontSize: 10.5,
												fontWeight: 800,
												padding: "2.5px 8px",
												borderRadius: 6,
												color: isWinnerNow
													? "#FFFFFF"
													: !entry.isMatch
														? THEME.rose
														: THEME.sky,
												background: isWinnerNow
													? THEME.emerald
													: !entry.isMatch
														? THEME.roseBg
														: THEME.skyBg,
												border: `1px solid ${
													isWinnerNow
														? THEME.emerald
														: !entry.isMatch
															? THEME.roseBorder
															: THEME.skyBorder
												}`,
												whiteSpace: "nowrap",
											}}
										>
											{isWinnerNow
												? "★ 最长匹配胜出 (eth2)"
												: !entry.isMatch
													? "× 第 26 位失配"
													: `✓ 匹配 /${entry.prefixLen}`}
										</span>
									)}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION
// ============================================================================
export const CnCidrRoutingLesson: React.FC<CnCidrRoutingLessonProps> = ({
	lessonTitle = "408 计网 · CIDR 子网划分、路由聚合与最长前缀匹配",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	// Active chapter index
	let chapterIdx = 0;
	for (let i = 0; i < CHAPTERS.length; i++) {
		if (frame >= CHAPTERS[i].frame) {
			chapterIdx = i;
		}
	}
	const chapter = CHAPTERS[chapterIdx];
	const localFrame = frame - chapter.frame;

	const chapterOpacity = interpolate(localFrame, [0, 14], [0.25, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: Easing.out(Easing.cubic),
	});

	// Chapter 1: cycle through /24, /25, /26, /27
	const ch1PresetIdx = Math.min(3, Math.floor(localFrame / 82));
	const ch1Preset = CH1_PRESETS[ch1PresetIdx];

	// Chapter 3: Phase A (206.1.0.0/16) vs Phase B (172.16.4.0/22)
	const ch3IsCase2 = localFrame >= 165;
	const ch3PhaseFrame = ch3IsCase2 ? localFrame - 165 : localFrame;
	const activeAggCase = ch3IsCase2 ? AGG_CASE_2 : AGG_CASE_1;

	// Chapter 4: currently scanned row for right-side bitwise AND inspector
	const ch4ScanFloat = interpolate(localFrame, [15, 225], [0, 5.2], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const ch4InspectedIdx =
		ch4ScanFloat >= 4.8 ? 3 : Math.min(4, Math.floor(ch4ScanFloat));
	const ch4Inspected = LPM_TABLE[ch4InspectedIdx];

	// Left card header text by chapter
	let leftTitle: string = "";
	let leftBadge: string = "";
	let leftBadgeColor: string = THEME.indigo;
	let leftBadgeBg: string = THEME.indigoBg;

	if (chapterIdx === 0) {
		leftTitle = "32 位 CIDR 二进制切分图（前缀 vs 主机号）";
		leftBadge = `当前前缀 /${ch1Preset.prefix}`;
		leftBadgeColor = THEME.indigo;
		leftBadgeBg = THEME.indigoBg;
	} else if (chapterIdx === 1) {
		leftTitle = "VLSM 变长子网地址空间条与草稿纸划位笔算";
		leftBadge = "192.168.1.0/24 → 3 部门";
		leftBadgeColor = THEME.sky;
		leftBadgeBg = THEME.skyBg;
	} else if (chapterIdx === 2) {
		leftTitle = "VLSM 堵水流法（二叉树 0/1 分叉 + 分配即封口）";
		leftBadge = "💧 活水分叉 · ⛔ 封口防重叠";
		leftBadgeColor = THEME.sky;
		leftBadgeBg = THEME.skyBg;
	} else if (chapterIdx === 3) {
		leftTitle = "路由聚合 (Supernetting) 二进制公共前缀对齐";
		leftBadge = ch3IsCase2 ? "4×/24 → /22" : "2×/17 → /16";
		leftBadgeColor = THEME.emerald;
		leftBadgeBg = THEME.emeraldBg;
	} else {
		leftTitle = "最长前缀匹配 (LPM) 路由表逐条按位与查表";
		leftBadge = ch4ScanFloat >= 4.8 ? "胜出: /26 (eth2)" : "逐条按位与扫描中";
		leftBadgeColor = ch4ScanFloat >= 4.8 ? THEME.emerald : THEME.amber;
		leftBadgeBg = ch4ScanFloat >= 4.8 ? THEME.emeraldBg : THEME.amberBg;
	}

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
						}}
					>
						408 计网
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

				{/* 5 Semantic Legend Pills */}
				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					{[
						{ label: "网络前缀", fg: THEME.indigo, bg: THEME.indigoBg, bd: THEME.indigoBorder },
						{ label: "主机位", fg: THEME.sky, bg: THEME.skyBg, bd: THEME.skyBorder },
						{ label: "公共/胜出", fg: THEME.emerald, bg: THEME.emeraldBg, bd: THEME.emeraldBorder },
						{ label: "变化位", fg: THEME.amber, bg: THEME.amberBg, bd: THEME.amberBorder },
						{ label: "失配/冲突", fg: THEME.rose, bg: THEME.roseBg, bd: THEME.roseBorder },
					].map((item) => (
						<span
							key={item.label}
							style={{
								fontSize: 10.5,
								fontWeight: 800,
								color: item.fg,
								background: item.bg,
								border: `1px solid ${item.bd}`,
								borderRadius: 6,
								padding: "2px 7px",
							}}
						>
							{item.label}
						</span>
					))}
				</div>
			</div>

			{/* ================================================================ */}
			{/* BAND 2: 4-CHAPTER PROGRESS BAR                                   */}
			{/* ================================================================ */}
			<div
				style={{
					height: 32,
					flexShrink: 0,
					display: "flex",
					alignItems: "center",
					gap: 8,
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
								padding: "0 10px",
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
									fontSize: 11.5,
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
				{/* LEFT PANEL: INTERACTIVE BINARY / TREE / LPM VISUALIZER */}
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
						gap: 10,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
						}}
					>
						<span style={{ fontSize: 14.5, fontWeight: 800, color: THEME.ink }}>
							{leftTitle}
						</span>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 11.5,
								fontWeight: 800,
								color: leftBadgeColor,
								background: leftBadgeBg,
								border: `1px solid ${leftBadgeColor}40`,
								borderRadius: 6,
								padding: "2px 9px",
							}}
						>
							{leftBadge}
						</span>
					</div>

					<div style={{ flex: 1, minHeight: 0 }}>
						{chapterIdx === 0 && (
							<CidrBitGrid preset={ch1Preset} localFrame={localFrame} />
						)}
						{chapterIdx === 1 && (
							<VlsmSplitVisualizer localFrame={localFrame} fps={fps} />
						)}
						{chapterIdx === 2 && (
							<VlsmWaterFlowTreeVisualizer localFrame={localFrame} fps={fps} />
						)}
						{chapterIdx === 3 && (
							<RouteAggregationVisualizer
								aggCase={activeAggCase}
								phaseFrame={ch3PhaseFrame}
								fps={fps}
							/>
						)}
						{chapterIdx === 4 && (
							<LpmRoutingScanner localFrame={localFrame} fps={fps} />
						)}
					</div>
				</div>

				{/* RIGHT PANEL: CONTEXTUAL 408 FORMULAS, TABLES & EXAM TRAPS */}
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
							<div
								style={{
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "11px 13px",
									display: "flex",
									flexDirection: "column",
									gap: 8,
								}}
							>
								<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									408 CIDR 地址块核心公式
								</span>
								<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
									{[
										{
											label: "斜线记法",
											expr: "IP 地址 / n  （n 为网络前缀位数）",
											color: THEME.indigo,
											bg: THEME.indigoBg,
										},
										{
											label: "地址块大小",
											expr: "总 IP 数 = 2^(32 - n)",
											color: THEME.emerald,
											bg: THEME.emeraldBg,
										},
										{
											label: "可用主机数",
											expr: "2^(32 - n) - 2 （去全0网络号、全1广播）",
											color: THEME.amber,
											bg: THEME.amberBg,
										},
									].map((f) => (
										<div
											key={f.label}
											style={{
												background: "#FFFFFF",
												border: `1px solid ${THEME.border}`,
												borderRadius: 8,
												padding: "7px 10px",
												display: "flex",
												justifyContent: "space-between",
												alignItems: "center",
											}}
										>
											<span style={{ fontSize: 11.5, fontWeight: 800, color: f.color }}>
												{f.label}
											</span>
											<span
												style={{
													fontFamily: FONT_MONO,
													fontSize: 11,
													fontWeight: 700,
													color: THEME.ink,
													background: f.bg,
													padding: "2px 6px",
													borderRadius: 5,
												}}
											>
												{f.expr}
											</span>
										</div>
									))}
								</div>
							</div>

							{/* Common Prefix Cheat Table */}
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
									gap: 7,
								}}
							>
								<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									408 必背前缀速查表 (/24 ~ /28)
								</span>
								<div
									style={{
										background: "#FFFFFF",
										border: `1px solid ${THEME.border}`,
										borderRadius: 8,
										overflow: "hidden",
									}}
								>
									<div
										style={{
											display: "grid",
											gridTemplateColumns: "52px 112px 64px 1fr",
											background: THEME.surface,
											padding: "5px 9px",
											fontSize: 10.5,
											fontWeight: 800,
											color: THEME.muted,
											borderBottom: `1px solid ${THEME.border}`,
										}}
									>
										<span>前缀</span>
										<span>子网掩码</span>
										<span>总 IP</span>
										<span style={{ textAlign: "right" }}>可用主机</span>
									</div>
									{[
										{ p: 24, m: "255.255.255.0", t: 256, u: 254 },
										{ p: 25, m: "255.255.255.128", t: 128, u: 126 },
										{ p: 26, m: "255.255.255.192", t: 64, u: 62 },
										{ p: 27, m: "255.255.255.224", t: 32, u: 30 },
										{ p: 28, m: "255.255.255.240", t: 16, u: 14 },
									].map((row, idx) => {
										const isAct = row.p === ch1Preset.prefix;
										return (
											<div
												key={row.p}
												style={{
													display: "grid",
													gridTemplateColumns: "52px 112px 64px 1fr",
													padding: "6px 9px",
													fontFamily: FONT_MONO,
													fontSize: 11.5,
													background: isAct ? THEME.indigoBg : "#FFFFFF",
													borderTop: idx > 0 ? `1px solid ${THEME.border}` : "none",
													fontWeight: isAct ? 800 : 600,
													color: isAct ? THEME.indigo : THEME.text,
												}}
											>
												<span>/{row.p}</span>
												<span>{row.m}</span>
												<span>{row.t}</span>
												<span style={{ textAlign: "right", color: THEME.emerald }}>
													{row.u} 台
												</span>
											</div>
										);
									})}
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
									<strong style={{ color: THEME.rose }}>408 易错点：</strong>
									审题看清问「地址数」还是「可分配主机数」；路由器点对点链路常配{" "}
									<code style={{ fontFamily: FONT_MONO }}>/30</code>（仅 2 个可用主机 IP）。
								</div>
							</div>
						</>
					)}

					{/* CHAPTER 2 RIGHT PANEL */}
					{chapterIdx === 1 && (
						<>
							<div
								style={{
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "11px 13px",
									display: "flex",
									flexDirection: "column",
									gap: 8,
								}}
							>
								<div
									style={{
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
									}}
								>
									<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
										VLSM 子网分配结果明细表
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 10.5,
											fontWeight: 800,
											color: THEME.indigo,
										}}
									>
										由大到小切分
									</span>
								</div>

								<div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
									{VLSM_DEPTS.map((dept) => (
										<div
											key={dept.name}
											style={{
												background: "#FFFFFF",
												border: `1.5px solid ${dept.border}`,
												borderRadius: 9,
												padding: "8px 10px",
												display: "flex",
												flexDirection: "column",
												gap: 4,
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
														color: dept.color,
													}}
												>
													{dept.name}（需 {dept.need} 台）
												</span>
												<span
													style={{
														fontFamily: FONT_MONO,
														fontSize: 12,
														fontWeight: 800,
														color: dept.color,
														background: dept.bg,
														padding: "1.5px 7px",
														borderRadius: 5,
													}}
												>
													{dept.cidr}
												</span>
											</div>
											<div
												style={{
													display: "flex",
													justifyContent: "space-between",
													fontFamily: FONT_MONO,
													fontSize: 10.8,
													color: THEME.text,
													fontWeight: 600,
												}}
											>
												<span>可用: 192.168.1{dept.usable}</span>
												<span style={{ color: THEME.rose }}>
													广播: {dept.bcast}
												</span>
											</div>
										</div>
									))}
								</div>
							</div>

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
									gap: 6,
								}}
							>
								<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									408 大题 VLSM 标准三步法
								</span>
								<div
									style={{
										fontSize: 11.5,
										color: THEME.text,
										lineHeight: 1.55,
									}}
								>
									1. <strong>按主机数降序排列</strong>：100 → 50 → 25（先大后小绝不产生碎片冲突）。
									<br />
									2. <strong>求最小 2^k</strong>：满足{" "}
									<code style={{ fontFamily: FONT_MONO }}>2^k - 2 ≥ 主机数</code>
									（128→/25, 64→/26, 32→/27）。
									<br />
									3. <strong>草稿纸划竖线累加</strong>：末字节写 8 位位权（128~1），左边借位画竖线「|」、右边全 0 得网络号，步长顺次累加（0→128→192→224）。
								</div>
								<div
									style={{
										background: THEME.amberBg,
										border: `1px solid ${THEME.amberBorder}`,
										borderRadius: 7,
										padding: "6px 9px",
										fontSize: 11,
										fontWeight: 700,
										color: THEME.amber,
									}}
								>
									提示：若部门还需 1 个路由器默认网关接口，需计入主机总数（即 N + 1）！
								</div>
							</div>
						</>
					)}

					{/* CHAPTER 3 RIGHT PANEL: WATER-FLOW PLUGGING TREE */}
					{chapterIdx === 2 && (
						<>
							<div
								style={{
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "11px 13px",
									display: "flex",
									flexDirection: "column",
									gap: 8,
								}}
							>
								<div
									style={{
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
									}}
								>
									<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
										堵水流法 · 根→叶路径对照表
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 10.5,
											fontWeight: 800,
											color: THEME.sky,
										}}
									>
										前缀码思想
									</span>
								</div>

								<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
									{[
										{
											name: "Dept A",
											path: "0",
											bin: "0 0000000",
											cidr: ".0/25",
											status: "⛔ 封口",
											color: THEME.indigo,
											bg: THEME.indigoBg,
											border: THEME.indigoBorder,
										},
										{
											name: "Dept B",
											path: "10",
											bin: "10 000000",
											cidr: ".128/26",
											status: "⛔ 封口",
											color: THEME.sky,
											bg: THEME.skyBg,
											border: THEME.skyBorder,
										},
										{
											name: "Dept C",
											path: "110",
											bin: "110 00000",
											cidr: ".192/27",
											status: "⛔ 封口",
											color: THEME.emerald,
											bg: THEME.emeraldBg,
											border: THEME.emeraldBorder,
										},
										{
											name: "剩余保留",
											path: "111",
											bin: "111 00000",
											cidr: ".224/27",
											status: "💧 活水",
											color: THEME.muted,
											bg: THEME.surface,
											border: THEME.borderStrong,
										},
									].map((item) => (
										<div
											key={item.name}
											style={{
												background: "#FFFFFF",
												border: `1.5px solid ${item.border}`,
												borderRadius: 8,
												padding: "7px 10px",
												display: "flex",
												justifyContent: "space-between",
												alignItems: "center",
											}}
										>
											<div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
												<span style={{ fontSize: 12, fontWeight: 800, color: item.color }}>
													{item.name} · 路径 <code style={{ fontFamily: FONT_MONO }}>{item.path}</code>
												</span>
												<span style={{ fontFamily: FONT_MONO, fontSize: 10, color: THEME.muted, fontWeight: 700 }}>
													补0 → {item.bin} = {item.cidr}
												</span>
											</div>
											<span
												style={{
													fontSize: 10.5,
													fontWeight: 800,
													color: item.status.includes("封口") ? THEME.rose : THEME.sky,
													background: item.status.includes("封口") ? THEME.roseBg : THEME.skyBg,
													padding: "2px 7px",
													borderRadius: 6,
												}}
											>
												{item.status}
											</span>
										</div>
									))}
								</div>
							</div>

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
									gap: 6,
								}}
							>
								<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									408 考场「堵水流法」三大神效
								</span>
								<div style={{ fontSize: 11.4, color: THEME.text, lineHeight: 1.55 }}>
									1. <strong>分配即堵口，天然防重叠</strong>：已分配子网必为叶子，上游封口后下游绝不冲突（同哈夫曼前缀码）。
									<br />
									2. <strong>读路径即得网络号</strong>：沿树记下 <code style={{ fontFamily: FONT_MONO }}>0/1</code> 路径，右侧补 0 立刻算出十进制起始地址。
									<br />
									3. <strong>3 秒秒杀合法性选择题</strong>：把选项全挂到树上，若某节点上游已被封口则必重叠非法！
								</div>
								<div
									style={{
										background: THEME.skyBg,
										border: `1px solid ${THEME.skyBorder}`,
										borderRadius: 7,
										padding: "6px 9px",
										fontSize: 11,
										fontWeight: 700,
										color: THEME.sky,
									}}
								>
									配合记忆：草稿纸划竖线算得快，堵水流二叉树查重叠稳！
								</div>
							</div>
						</>
					)}

					{/* CHAPTER 4 RIGHT PANEL */}
					{chapterIdx === 3 && (
						<>
							<div
								style={{
									background: THEME.card,
									border: `1px solid ${THEME.border}`,
									borderRadius: 11,
									padding: "11px 13px",
									display: "flex",
									flexDirection: "column",
									gap: 8,
								}}
							>
								<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									当前案例解析
								</span>
								<div
									style={{
										background: "#FFFFFF",
										border: `1px solid ${THEME.emeraldBorder}`,
										borderRadius: 9,
										padding: "9px 11px",
										fontSize: 12,
										color: THEME.text,
										lineHeight: 1.5,
									}}
								>
									{activeAggCase.explain}
								</div>

								<div
									style={{
										display: "grid",
										gridTemplateColumns: "1fr 1fr",
										gap: 7,
									}}
								>
									<div
										style={{
											background: !ch3IsCase2 ? THEME.emeraldBg : "#FFFFFF",
											border: `1.5px solid ${
												!ch3IsCase2 ? THEME.emerald : THEME.border
											}`,
											borderRadius: 8,
											padding: "7px 9px",
										}}
									>
										<div style={{ fontSize: 10.5, fontWeight: 800, color: THEME.muted }}>
											案例 1 (2 块合并)
										</div>
										<div
											style={{
												fontFamily: FONT_MONO,
												fontSize: 12,
												fontWeight: 800,
												color: THEME.emerald,
												marginTop: 2,
											}}
										>
											206.1.0.0/16
										</div>
									</div>
									<div
										style={{
											background: ch3IsCase2 ? THEME.emeraldBg : "#FFFFFF",
											border: `1.5px solid ${
												ch3IsCase2 ? THEME.emerald : THEME.border
											}`,
											borderRadius: 8,
											padding: "7px 9px",
										}}
									>
										<div style={{ fontSize: 10.5, fontWeight: 800, color: THEME.muted }}>
											案例 2 (4 块合并)
										</div>
										<div
											style={{
												fontFamily: FONT_MONO,
												fontSize: 12,
												fontWeight: 800,
												color: THEME.emerald,
												marginTop: 2,
											}}
										>
											172.16.4.0/22
										</div>
									</div>
								</div>
							</div>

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
									gap: 7,
								}}
							>
								<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									408 超网聚合速算与避坑指南
								</span>
								<div style={{ fontSize: 11.5, color: THEME.text, lineHeight: 1.5 }}>
									• <strong>速算技巧</strong>：只需取<strong>最小 IP</strong> 与{" "}
									<strong>最大 IP</strong> 展开二进制，找最长公共前缀即可！
									<br />• <strong>核心作用</strong>：大幅压缩骨干路由器转发表表项数量，加速查表。
								</div>
								<div
									style={{
										background: THEME.roseBg,
										border: `1px solid ${THEME.roseBorder}`,
										borderRadius: 8,
										padding: "8px 10px",
										fontSize: 11.3,
										color: THEME.text,
										lineHeight: 1.45,
									}}
								>
									<strong style={{ color: THEME.rose }}>408 高频陷阱（对齐校验）：</strong>
									<code style={{ fontFamily: FONT_MONO }}>172.16.4~7.0/24</code> 起始为 4（4 的倍数）可精确聚为{" "}
									<code style={{ fontFamily: FONT_MONO }}>/22</code>；但若为{" "}
									<code style={{ fontFamily: FONT_MONO }}>.5~.8</code>，最小最大前缀仅 20 位，会产生多余黑洞路由！
								</div>
							</div>
						</>
					)}

					{/* CHAPTER 5 RIGHT PANEL */}
					{chapterIdx === 4 && (
						<>
							{/* Live Bitwise AND Inspector */}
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
										justifyContent: "space-between",
										alignItems: "center",
									}}
								>
									<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
										按位与 (Bitwise AND) 实时验证
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 11,
											fontWeight: 800,
											color: ch4Inspected.isWinner
												? THEME.emerald
												: ch4Inspected.isMatch
													? THEME.indigo
													: THEME.rose,
										}}
									>
										{ch4Inspected.destNet}
									</span>
								</div>

								<div
									style={{
										background: "#FFFFFF",
										border: `1px solid ${THEME.border}`,
										borderRadius: 8,
										padding: "8px 10px",
										fontFamily: FONT_MONO,
										fontSize: 11.5,
										display: "flex",
										flexDirection: "column",
										gap: 4,
									}}
								>
									<div style={{ display: "flex", justifyContent: "space-between" }}>
										<span style={{ color: THEME.muted }}>目的 IP 末字节 (135):</span>
										<span style={{ fontWeight: 800, color: THEME.indigo }}>
											{LPM_DEST_BIN}
										</span>
									</div>
									<div style={{ display: "flex", justifyContent: "space-between" }}>
										<span style={{ color: THEME.muted }}>
											子网掩码 (/{ch4Inspected.prefixLen}):
										</span>
										<span style={{ fontWeight: 800, color: THEME.sky }}>
											{toBin8(ch4Inspected.maskLastOctet)}
										</span>
									</div>
									<div
										style={{
											borderTop: `1px solid ${THEME.border}`,
											paddingTop: 4,
											display: "flex",
											justifyContent: "space-between",
										}}
									>
										<span style={{ color: THEME.ink, fontWeight: 700 }}>
											按位与结果:
										</span>
										<span
											style={{
												fontWeight: 800,
												color: ch4Inspected.isMatch ? THEME.emerald : THEME.rose,
											}}
										>
											{toBin8(LPM_DEST_LAST & ch4Inspected.maskLastOctet)} (
											{LPM_DEST_LAST & ch4Inspected.maskLastOctet})
											{ch4Inspected.isMatch
												? ` == ${ch4Inspected.netLastOctet} ✓`
												: ` ≠ ${ch4Inspected.netLastOctet} ×`}
										</span>
									</div>
								</div>
							</div>

							{/* 408 Computer Networks Final Exam Summary */}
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
									gap: 7,
								}}
							>
								<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
									408 计网 CIDR 与查表必考总结
								</span>

								<div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
									{[
										{
											tag: "最长前缀匹配",
											desc: "前缀越长代表地址块越具体，优先级越高（/26 击败 /25、/24、/0）。",
											color: THEME.emerald,
											bg: THEME.emeraldBg,
										},
										{
											tag: "默认路由兜底",
											desc: "0.0.0.0/0 掩码全 0，与任意 IP 相与均匹配，前缀长 0 永远最后生效。",
											color: THEME.sky,
											bg: THEME.skyBg,
										},
										{
											tag: "特定主机路由",
											desc: "掩码为 /32 (255.255.255.255)，前缀最长，优先级全表最高。",
											color: THEME.violet,
											bg: THEME.violetBg,
										},
										{
											tag: "二叉线索加速",
											desc: "实际路由器用 Trie 树 / TCAM 硬件并行查找最长前缀匹配。",
											color: THEME.amber,
											bg: THEME.amberBg,
										},
									].map((item) => (
										<div
											key={item.tag}
											style={{
												background: "#FFFFFF",
												border: `1px solid ${THEME.border}`,
												borderRadius: 8,
												padding: "6px 9px",
												display: "flex",
												alignItems: "flex-start",
												gap: 7,
											}}
										>
											<span
												style={{
													fontSize: 10,
													fontWeight: 800,
													color: item.color,
													background: item.bg,
													borderRadius: 4,
													padding: "2px 6px",
													whiteSpace: "nowrap",
													flexShrink: 0,
													marginTop: 1,
												}}
											>
												{item.tag}
											</span>
											<span
												style={{
													fontSize: 11,
													color: THEME.text,
													fontWeight: 600,
													lineHeight: 1.38,
												}}
											>
												{item.desc}
											</span>
										</div>
									))}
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
					Aqua Blog · 408 CIDR &amp; Longest Prefix Match
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default CnCidrRoutingLesson;
