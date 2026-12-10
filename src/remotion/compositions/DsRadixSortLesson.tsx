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
export const DURATION_IN_FRAMES = 1440;

export interface DsRadixSortLessonProps extends Record<string, unknown> {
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
		label: "01 基数排序核心思想（LSD 不基于比较）",
		frame: 0,
		duration: 270,
		description: "不进行关键字两两比较，按最低位优先 (LSD) 执行 d 趟「分配 + 收集」突破 O(n log n)",
		mnemonic:
			"408 核心特征 · 基数排序不基于比较！LSD 从低位到高位执行 d 趟，每趟 n 次分配 + r 次收集",
	},
	{
		label: "02 第 1 趟：按个位分配与收集",
		frame: 270,
		duration: 390,
		description: "7 个三位数按个位入 0..9 队列，FIFO 收集保证 457 仍在 657 之前（稳定性）",
		mnemonic:
			"408 稳定性关键 · 同桶元素严格按队列先进先出 (FIFO)：457 先入 7 号桶必先收集，保相对次序",
	},
	{
		label: "03 第 2 趟：按十位分配与收集",
		frame: 660,
		duration: 390,
		description: "承接第 1 趟结果按十位分配入 2、3、5 号桶，收集后十位与个位整体局部有序",
		mnemonic:
			"408 递推原理 · 第 2 趟结束时后两位 (十位+个位) 已完全有序，全靠队列 FIFO 继承上趟次序",
	},
	{
		label: "04 第 3 趟：按百位收官与 408 复杂度总结",
		frame: 1050,
		duration: 390,
		description: "按百位完成最终分配与收集得完全有序序列，汇总 O(d(n+r)) 时间与 O(r) 空间复杂度",
		mnemonic:
			"408 必背复杂度 · 时间 O(d(n+r))（最好=最坏=平均），链式基数排序空间 O(r)，稳定排序！",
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

// ============================================================================
// PRECOMPUTED VERIFIED LSD RADIX SORT DATA (n=7, d=3, r=10)
// ============================================================================
const INITIAL_ARRAY: number[] = [329, 457, 657, 839, 436, 720, 355];

interface PassItemPlan {
	value: number;
	startIdx: number; // index in top array before pass
	digit: number; // 0..9
	bucketSlot: number; // 0..2 position inside that digit's FIFO queue
	endIdx: number; // index in top array after collection
	collectOrder: number; // 0..6 order in which it flies out of buckets
}

interface PassData {
	passNum: 1 | 2 | 3;
	digitIndex: 0 | 1 | 2; // 2=ones, 1=tens, 0=hundreds
	digitLabel: string;
	inputArray: number[];
	outputArray: number[];
	items: PassItemPlan[];
	bucketsSummary: Array<{ digit: number; values: number[] }>;
}

const getDigit = (val: number, digitIndex: 0 | 1 | 2): number => {
	if (digitIndex === 2) return val % 10;
	if (digitIndex === 1) return Math.floor(val / 10) % 10;
	return Math.floor(val / 100) % 10;
};

const buildPass = (
	passNum: 1 | 2 | 3,
	digitIndex: 0 | 1 | 2,
	digitLabel: string,
	inputArray: number[],
): PassData => {
	const buckets: Array<Array<{ value: number; startIdx: number }>> = Array.from(
		{ length: 10 },
		() => [],
	);
	inputArray.forEach((value, startIdx) => {
		const d = getDigit(value, digitIndex);
		buckets[d].push({ value, startIdx });
	});

	const outputArray: number[] = [];
	const items: PassItemPlan[] = [];
	const bucketsSummary: Array<{ digit: number; values: number[] }> = [];

	let collectOrder = 0;
	for (let d = 0; d < 10; d++) {
		if (buckets[d].length > 0) {
			bucketsSummary.push({
				digit: d,
				values: buckets[d].map((x) => x.value),
			});
		}
		buckets[d].forEach((entry, slot) => {
			const endIdx = outputArray.length;
			outputArray.push(entry.value);
			items.push({
				value: entry.value,
				startIdx: entry.startIdx,
				digit: d,
				bucketSlot: slot,
				endIdx,
				collectOrder,
			});
			collectOrder += 1;
		});
	}

	return {
		passNum,
		digitIndex,
		digitLabel,
		inputArray,
		outputArray,
		items,
		bucketsSummary,
	};
};

const PASS_1 = buildPass(1, 2, "个位 (LSD)", INITIAL_ARRAY);
const PASS_2 = buildPass(2, 1, "十位", PASS_1.outputArray);
const PASS_3 = buildPass(3, 0, "百位 (MSD)", PASS_2.outputArray);

// ============================================================================
// NUMBER DIGIT RENDERER (HIGHLIGHTS ACTIVE DIGIT IN AMBER/ROSE)
// ============================================================================
const DigitHighlightedNumber: React.FC<{
	value: number;
	activeDigitIndex: 0 | 1 | 2 | -1;
	isSorted?: boolean;
	isSpecialPair?: boolean;
	fontSize?: number;
}> = ({
	value,
	activeDigitIndex,
	isSorted = false,
	isSpecialPair = false,
	fontSize = 18,
}) => {
	const digits = String(value).padStart(3, "0").split("");
	return (
		<span
			style={{
				display: "inline-flex",
				alignItems: "center",
				fontFamily: FONT_MONO,
				fontSize,
				fontWeight: 800,
				letterSpacing: 0.5,
			}}
		>
			{digits.map((ch, idx) => {
				const isActive = idx === activeDigitIndex;
				let fg: string = isSorted ? THEME.emerald : THEME.ink;
				let bg: string = "transparent";
				let bd: string = "transparent";
				if (isActive) {
					fg = isSpecialPair ? THEME.rose : THEME.amber;
					bg = isSpecialPair ? THEME.roseBg : THEME.amberBg;
					bd = isSpecialPair ? THEME.roseBorder : THEME.amberBorder;
				}
				return (
					<span
						key={idx}
						style={{
							color: fg,
							background: bg,
							border: isActive ? `1.2px solid ${bd}` : "none",
							borderRadius: isActive ? 4 : 0,
							padding: isActive ? "0 2px" : "0 0.5px",
							lineHeight: 1.15,
						}}
					>
						{ch}
					</span>
				);
			})}
		</span>
	);
};

// ============================================================================
// LEFT STAGE: ARRAY + 10 BUCKET QUEUES + CURVED FLYING TILES
// ============================================================================
interface RadixStageProps {
	mode: "intro" | "pass";
	passData: PassData;
	localFrame: number;
	isFinalPass?: boolean;
}

const RadixStage: React.FC<RadixStageProps> = ({
	mode,
	passData,
	localFrame,
	isFinalPass = false,
}) => {
	const STAGE_W = 732;
	const STAGE_H = 420;

	// Top array geometry (7 slots)
	const arrY = 38;
	const arrTileW = 78;
	const arrTileH = 44;
	const arrStartX = 48;
	const arrGap = 94;
	const getArrPos = (idx: number) => ({
		x: arrStartX + idx * arrGap + arrTileW / 2,
		y: arrY + arrTileH / 2,
	});

	// Bottom 10 bucket queues geometry (0..9)
	const bucketTopY = 152;
	const bucketW = 66;
	const bucketH = 252;
	const bucketGap = 72;
	const bucketStartX = 11;
	const getBucketSlotPos = (digit: number, slot: number) => ({
		x: bucketStartX + digit * bucketGap + bucketW / 2,
		y: bucketTopY + 56 + slot * 58,
	});

	// Pass timing (total 390 frames per pass):
	// 0..18: Highlight active digit in top array
	// 18..198: Distribution (7 items staggered by 21 frames, 36 frames flight each)
	// 198..218: Pause to inspect FIFO buckets
	// 218..365: Collection (7 items staggered by 17 frames, 32 frames flight each)
	// 365..390: Completed pass hold
	const distStart = 18;
	const distStagger = 21;
	const distDur = 36;
	const collStart = 218;
	const collStagger = 17;
	const collDur = 32;

	const isCollecting = mode === "pass" && localFrame >= collStart - 4;
	const isPassDone =
		mode === "pass" && localFrame >= collStart + 6 * collStagger + collDur;

	// Intro digit sweep (highlights 2 -> 1 -> 0 -> 2)
	const introDigitIdx: 0 | 1 | 2 =
		localFrame < 80 ? 2 : localFrame < 155 ? 1 : localFrame < 225 ? 0 : 2;
	const activeDigitIndex: 0 | 1 | 2 =
		mode === "intro" ? introDigitIdx : passData.digitIndex;

	// Compute live tile states
	const tileStates = passData.items.map((item) => {
		const pArrStart = getArrPos(item.startIdx);
		const pBucket = getBucketSlotPos(item.digit, item.bucketSlot);
		const pArrEnd = getArrPos(item.endIdx);

		if (mode === "intro") {
			return {
				item,
				x: pArrStart.x,
				y: pArrStart.y,
				inFlight: false,
				inBucket: false,
				flightArc: null as null | {
					x0: number;
					y0: number;
					cx: number;
					cy: number;
					x1: number;
					y1: number;
					color: string;
				},
				scale: 1,
				isSorted: false,
			};
		}

		const dStart = distStart + item.startIdx * distStagger;
		const dEnd = dStart + distDur;
		const cStart = collStart + item.collectOrder * collStagger;
		const cEnd = cStart + collDur;

		if (localFrame < dStart) {
			return {
				item,
				x: pArrStart.x,
				y: pArrStart.y,
				inFlight: false,
				inBucket: false,
				flightArc: null,
				scale: 1,
				isSorted: false,
			};
		}

		if (localFrame <= dEnd) {
			const t = interpolate(localFrame, [dStart, dEnd], [0, 1], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.inOut(Easing.cubic),
			});
			const cx = (pArrStart.x + pBucket.x) / 2 + (pBucket.x > pArrStart.x ? 26 : -26);
			const cy = Math.min(pArrStart.y, pBucket.y) + 42;
			const omt = 1 - t;
			const x = omt * omt * pArrStart.x + 2 * omt * t * cx + t * t * pBucket.x;
			const y = omt * omt * pArrStart.y + 2 * omt * t * cy + t * t * pBucket.y;
			const scale = 1 + 0.12 * Math.sin(Math.PI * t);
			return {
				item,
				x,
				y,
				inFlight: true,
				inBucket: false,
				flightArc: {
					x0: pArrStart.x,
					y0: pArrStart.y,
					cx,
					cy,
					x1: pBucket.x,
					y1: pBucket.y,
					color: THEME.amber,
				},
				scale,
				isSorted: false,
			};
		}

		if (localFrame < cStart) {
			return {
				item,
				x: pBucket.x,
				y: pBucket.y,
				inFlight: false,
				inBucket: true,
				flightArc: null,
				scale: 1,
				isSorted: false,
			};
		}

		if (localFrame <= cEnd) {
			const t = interpolate(localFrame, [cStart, cEnd], [0, 1], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.inOut(Easing.cubic),
			});
			const cx = (pBucket.x + pArrEnd.x) / 2 + (pArrEnd.x >= pBucket.x ? -24 : 24);
			const cy = Math.min(pBucket.y, pArrEnd.y) + 36;
			const omt = 1 - t;
			const x = omt * omt * pBucket.x + 2 * omt * t * cx + t * t * pArrEnd.x;
			const y = omt * omt * pBucket.y + 2 * omt * t * cy + t * t * pArrEnd.y;
			const scale = 1 + 0.12 * Math.sin(Math.PI * t);
			return {
				item,
				x,
				y,
				inFlight: true,
				inBucket: false,
				flightArc: {
					x0: pBucket.x,
					y0: pBucket.y,
					cx,
					cy,
					x1: pArrEnd.x,
					y1: pArrEnd.y,
					color: THEME.emerald,
				},
				scale,
				isSorted: false,
			};
		}

		return {
			item,
			x: pArrEnd.x,
			y: pArrEnd.y,
			inFlight: false,
			inBucket: false,
			flightArc: null,
			scale: 1,
			isSorted: isFinalPass && isPassDone,
		};
	});

	// Active bucket highlight check
	const activeBuckets = new Set<number>();
	tileStates.forEach((ts) => {
		if (ts.inBucket || ts.inFlight) {
			activeBuckets.add(ts.item.digit);
		}
	});

	// Phase pill text
	let phaseText: string = "LSD 最低位优先：个位 → 十位 → 百位（全程 0 次关键字比较）";
	let phaseColor: string = THEME.indigo;
	let phaseBg: string = THEME.indigoBg;
	if (mode === "pass") {
		if (isPassDone) {
			phaseText = isFinalPass
				? "第 3 趟收集完成！全部 7 个元素已严格升序排列 ✓"
				: `第 ${passData.passNum} 趟收集完成！准备进入下一趟`;
			phaseColor = THEME.emerald;
			phaseBg = THEME.emeraldBg;
		} else if (isCollecting) {
			phaseText = `② 收集 (Collection)：按 0 → 9 桶顺序 FIFO 头删回填数组`;
			phaseColor = THEME.emerald;
			phaseBg = THEME.emeraldBg;
		} else {
			phaseText = `① 分配 (Distribution)：按【${passData.digitLabel}】依次尾插进入 0..9 桶队列`;
			phaseColor = THEME.amber;
			phaseBg = THEME.amberBg;
		}
	}

	return (
		<div
			style={{
				position: "relative",
				width: STAGE_W,
				height: STAGE_H,
				background: "#FFFFFF",
				border: `1px solid ${THEME.border}`,
				borderRadius: 10,
				overflow: "hidden",
			}}
		>
			{/* Top Array Slot Placeholders */}
			<div
				style={{
					position: "absolute",
					left: 14,
					top: 10,
					fontSize: 11,
					fontWeight: 800,
					color: THEME.muted,
				}}
			>
				待排数组 A[0..6]
			</div>
			{Array.from({ length: 7 }).map((_, idx) => (
				<div
					key={idx}
					style={{
						position: "absolute",
						left: arrStartX + idx * arrGap,
						top: arrY,
						width: arrTileW,
						height: arrTileH,
						borderRadius: 8,
						background: THEME.surface,
						border: `1.5px dashed ${THEME.borderStrong}`,
						display: "flex",
						alignItems: "flex-end",
						justifyContent: "center",
						paddingBottom: 2,
					}}
				>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 9.5,
							fontWeight: 700,
							color: THEME.subtle,
						}}
					>
						[{idx}]
					</span>
				</div>
			))}

			{/* Middle Phase Banner */}
			<div
				style={{
					position: "absolute",
					left: 14,
					right: 14,
					top: 102,
					height: 32,
					borderRadius: 8,
					background: phaseBg,
					border: `1px solid ${phaseColor}45`,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				<span
					style={{
						fontSize: 12,
						fontWeight: 800,
						color: phaseColor,
					}}
				>
					{phaseText}
				</span>
			</div>

			{/* 10 Bucket Queues (0..9) */}
			{Array.from({ length: 10 }).map((_, d) => {
				const isHot = activeBuckets.has(d);
				let headerBg: string = isHot ? THEME.indigoBg : THEME.surface;
				let headerFg: string = isHot ? THEME.indigo : THEME.muted;
				let boxBd: string = isHot ? THEME.indigoBorder : THEME.border;

				return (
					<div
						key={d}
						style={{
							position: "absolute",
							left: bucketStartX + d * bucketGap,
							top: bucketTopY,
							width: bucketW,
							height: bucketH,
							borderRadius: 9,
							background: isHot ? "#FAFCFF" : THEME.card,
							border: `1.5px solid ${boxBd}`,
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							overflow: "hidden",
						}}
					>
						{/* Bucket index header */}
						<div
							style={{
								width: "100%",
								height: 28,
								background: headerBg,
								borderBottom: `1px solid ${boxBd}`,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								fontFamily: FONT_MONO,
								fontSize: 13,
								fontWeight: 800,
								color: headerFg,
							}}
						>
							{d}
						</div>

						{/* Queue FIFO direction indicator */}
						<div
							style={{
								marginTop: 4,
								fontFamily: FONT_MONO,
								fontSize: 8.5,
								fontWeight: 700,
								color: THEME.subtle,
							}}
						>
							队头 ↑
						</div>

						{/* Empty queue dashed slots */}
						<div
							style={{
								marginTop: "auto",
								marginBottom: 6,
								fontFamily: FONT_MONO,
								fontSize: 8.5,
								fontWeight: 700,
								color: THEME.subtle,
							}}
						>
							队尾 ↓
						</div>
					</div>
				);
			})}

			{/* SVG Overlay for Curved Flight Trajectory Arcs */}
			<svg
				width={STAGE_W}
				height={STAGE_H}
				style={{
					position: "absolute",
					left: 0,
					top: 0,
					pointerEvents: "none",
				}}
			>
				{tileStates.map((ts) => {
					if (!ts.flightArc) return null;
					const { x0, y0, cx, cy, x1, y1, color } = ts.flightArc;
					return (
						<path
							key={ts.item.value}
							d={`M ${x0} ${y0} Q ${cx} ${cy} ${x1} ${y1}`}
							fill="none"
							stroke={color}
							strokeWidth={2.2}
							strokeDasharray="5 4"
							opacity={0.75}
						/>
					);
				})}
			</svg>

			{/* Animated Flying Number Tiles */}
			{tileStates.map((ts) => {
				const isPair = ts.item.value === 457 || ts.item.value === 657;
				const tileW = ts.inBucket ? 58 : 74;
				const tileH = ts.inBucket ? 42 : 42;

				let bg: string = "#FFFFFF";
				let bd: string = THEME.borderStrong;
				if (ts.isSorted) {
					bg = THEME.emeraldBg;
					bd = THEME.emerald;
				} else if (ts.inFlight) {
					bg = isCollecting ? THEME.emeraldBg : THEME.amberBg;
					bd = isCollecting ? THEME.emerald : THEME.amber;
				} else if (isPair) {
					bg = THEME.roseBg;
					bd = THEME.roseBorder;
				}

				return (
					<div
						key={ts.item.value}
						style={{
							position: "absolute",
							left: ts.x - tileW / 2,
							top: ts.y - tileH / 2,
							width: tileW,
							height: tileH,
							borderRadius: 8,
							background: bg,
							border: `2px solid ${bd}`,
							boxShadow: ts.inFlight
								? "0 6px 16px rgba(15, 23, 42, 0.14)"
								: "0 1px 3px rgba(15, 23, 42, 0.06)",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							transform: `scale(${ts.scale})`,
							zIndex: ts.inFlight ? 20 : 10,
						}}
					>
						<DigitHighlightedNumber
							value={ts.item.value}
							activeDigitIndex={ts.isSorted ? -1 : activeDigitIndex}
							isSorted={ts.isSorted}
							isSpecialPair={isPair}
							fontSize={ts.inBucket ? 15.5 : 17.5}
						/>
					</div>
				);
			})}
		</div>
	);
};

// ============================================================================
// MAIN COMPOSITION
// ============================================================================
export const DsRadixSortLesson: React.FC<DsRadixSortLessonProps> = ({
	lessonTitle = "408 数据结构 · 基数排序 (LSD 桶分配与收集)",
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

	const chapterOpacity = interpolate(localFrame, [0, 14], [0.25, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	const currentPass: PassData =
		chapterIdx <= 1 ? PASS_1 : chapterIdx === 2 ? PASS_2 : PASS_3;

	let leftTitle: string = "";
	let leftBadge: string = "";
	let leftBadgeColor: string = THEME.indigo;
	let leftBadgeBg: string = THEME.indigoBg;

	if (chapterIdx === 0) {
		leftTitle = "LSD 最低位优先：7 个三位数与 10 个 FIFO 桶队列";
		leftBadge = "d = 3 位 · r = 10 进制 · n = 7";
		leftBadgeColor = THEME.indigo;
		leftBadgeBg = THEME.indigoBg;
	} else if (chapterIdx === 1) {
		leftTitle = "第 1 趟（按个位）：分配入桶 → FIFO 收集";
		leftBadge = "个位排序 (Ones)";
		leftBadgeColor = THEME.amber;
		leftBadgeBg = THEME.amberBg;
	} else if (chapterIdx === 2) {
		leftTitle = "第 2 趟（按十位）：分配入桶 → FIFO 收集";
		leftBadge = "十位排序 (Tens)";
		leftBadgeColor = THEME.sky;
		leftBadgeBg = THEME.skyBg;
	} else {
		leftTitle = "第 3 趟（按百位）：最终分配与收官排序";
		leftBadge = "百位收官 (Hundreds)";
		leftBadgeColor = THEME.emerald;
		leftBadgeBg = THEME.emeraldBg;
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
						408 数据结构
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

				{/* Semantic Legend */}
				<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
					{[
						{ label: "当前排序位", fg: THEME.amber, bg: THEME.amberBg, bd: THEME.amberBorder },
						{ label: "稳定性追踪 (457/657)", fg: THEME.rose, bg: THEME.roseBg, bd: THEME.roseBorder },
						{ label: "FIFO 收集/有序", fg: THEME.emerald, bg: THEME.emeraldBg, bd: THEME.emeraldBorder },
						{ label: "活跃桶队列", fg: THEME.indigo, bg: THEME.indigoBg, bd: THEME.indigoBorder },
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
				{/* LEFT PANEL: ARRAY + 10 BUCKETS + FLYING TILES */}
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

					<RadixStage
						mode={chapterIdx === 0 ? "intro" : "pass"}
						passData={currentPass}
						localFrame={localFrame}
						isFinalPass={chapterIdx === 3}
					/>

					{/* Bottom Sequence Strip */}
					<div
						style={{
							background: "#FFFFFF",
							border: `1px solid ${THEME.border}`,
							borderRadius: 8,
							padding: "7px 11px",
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							fontFamily: FONT_MONO,
							fontSize: 11.5,
						}}
					>
						<span style={{ fontWeight: 800, color: THEME.muted }}>
							{chapterIdx === 0
								? "初始序列:"
								: `第 ${currentPass.passNum} 趟收集结果:`}
						</span>
						<span
							style={{
								fontWeight: 800,
								color: chapterIdx === 3 ? THEME.emerald : THEME.ink,
							}}
						>
							[
							{(chapterIdx === 0
								? INITIAL_ARRAY
								: currentPass.outputArray
							).join(", ")}
							]
						</span>
					</div>
				</div>

				{/* RIGHT PANEL: PASS TRACKER + STABILITY CALLOUT + 408 COMPLEXITY CARD */}
				<div
					style={{
						flex: 1,
						minWidth: 0,
						display: "flex",
						flexDirection: "column",
						gap: 10,
					}}
				>
					{/* Top Card: Live Pass Tracker & Parameters */}
					<div
						style={{
							background: THEME.card,
							border: `1px solid ${THEME.border}`,
							borderRadius: 11,
							padding: "10px 13px",
							display: "flex",
							flexDirection: "column",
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
								三趟 LSD 执行追踪器
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 11,
									fontWeight: 800,
									color: THEME.indigo,
									background: THEME.indigoBg,
									padding: "2px 7px",
									borderRadius: 5,
								}}
							>
								n=7 · d=3 · r=10
							</span>
						</div>

						<div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
							{[
								{
									num: 1,
									label: "第 1 趟 · 个位",
									res: "[720, 355, 436, 457, 657, 329, 839]",
								},
								{
									num: 2,
									label: "第 2 趟 · 十位",
									res: "[720, 329, 436, 839, 355, 457, 657]",
								},
								{
									num: 3,
									label: "第 3 趟 · 百位",
									res: "[329, 355, 436, 457, 657, 720, 839]",
								},
							].map((p) => {
								const isCur = chapterIdx === p.num;
								const isDone = chapterIdx > p.num || (chapterIdx === 3 && localFrame >= 352);
								let bg: string = "#FFFFFF";
								let bd: string = THEME.border;
								let fg: string = THEME.muted;
								if (isCur) {
									bg = THEME.indigoBg;
									bd = THEME.indigo;
									fg = THEME.indigo;
								} else if (isDone) {
									bg = THEME.emeraldBg;
									bd = THEME.emeraldBorder;
									fg = THEME.emerald;
								}
								return (
									<div
										key={p.num}
										style={{
											background: bg,
											border: `1.2px solid ${bd}`,
											borderRadius: 7,
											padding: "5px 8px",
											display: "flex",
											flexDirection: "column",
											gap: 2,
										}}
									>
										<div
											style={{
												display: "flex",
												justifyContent: "space-between",
												fontSize: 11,
												fontWeight: 800,
												color: fg,
											}}
										>
											<span>{p.label}</span>
											<span>
												{isDone ? "✓ 完成" : isCur ? "▶ 执行中" : "待执行"}
											</span>
										</div>
										<span
											style={{
												fontFamily: FONT_MONO,
												fontSize: 10.5,
												fontWeight: 700,
												color: isDone || isCur ? THEME.ink : THEME.subtle,
											}}
										>
											{isDone || isCur ? p.res : "—"}
										</span>
									</div>
								);
							})}
						</div>
					</div>

					{/* Middle Card: Stability Spotlight (457 vs 657) */}
					<div
						style={{
							background: THEME.roseBg,
							border: `1.5px solid ${THEME.roseBorder}`,
							borderRadius: 11,
							padding: "9px 12px",
							display: "flex",
							flexDirection: "column",
							gap: 4,
						}}
					>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
							}}
						>
							<span style={{ fontSize: 12.5, fontWeight: 800, color: THEME.rose }}>
								稳定性追踪：457 vs 657
							</span>
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 10.5,
									fontWeight: 800,
									color: THEME.rose,
									background: "#FFFFFF",
									padding: "1px 6px",
									borderRadius: 4,
								}}
							>
								FIFO 稳定排序
							</span>
						</div>
						<div style={{ fontSize: 11.3, color: THEME.text, lineHeight: 1.45 }}>
							• 第 1 趟个位均为 <strong>7</strong>，同入 7 号桶 → 队列保证{" "}
							<strong style={{ color: THEME.rose }}>457 在 657 之前</strong>。
							<br />• 第 2 趟十位均为 <strong>5</strong>，同入 5 号桶 → 依然保持{" "}
							<strong>457 → 657</strong>。
							<br />• 若基数排序不稳定，高位排序将破坏低位已排好的相对顺序！
						</div>
					</div>

					{/* Bottom Card: 408 Radix Sort Complexity & Key Facts */}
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
							gap: 6,
						}}
					>
						<span style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
							408 基数排序复杂度与必考结论
						</span>

						<div
							style={{
								display: "grid",
								gridTemplateColumns: "1fr 1fr",
								gap: 6,
							}}
						>
							{[
								{
									k: "时间复杂度 (最好/坏/均)",
									v: "O(d(n + r))",
									color: THEME.indigo,
									bg: THEME.indigoBg,
								},
								{
									k: "空间复杂度 (链式队列)",
									v: "O(r) 辅助指针",
									color: THEME.sky,
									bg: THEME.skyBg,
								},
								{
									k: "单趟基本操作",
									v: "n 次分配 + r 次收集",
									color: THEME.amber,
									bg: THEME.amberBg,
								},
								{
									k: "性质与适用场景",
									v: "稳定 · 非比较排序",
									color: THEME.emerald,
									bg: THEME.emeraldBg,
								},
							].map((item) => (
								<div
									key={item.k}
									style={{
										background: "#FFFFFF",
										border: `1px solid ${THEME.border}`,
										borderRadius: 8,
										padding: "6px 8px",
										display: "flex",
										flexDirection: "column",
										gap: 2,
									}}
								>
									<span style={{ fontSize: 10, fontWeight: 700, color: THEME.muted }}>
										{item.k}
									</span>
									<span
										style={{
											fontFamily: FONT_MONO,
											fontSize: 11.5,
											fontWeight: 800,
											color: item.color,
											background: item.bg,
											padding: "1.5px 5px",
											borderRadius: 4,
											alignSelf: "flex-start",
										}}
									>
										{item.v}
									</span>
								</div>
							))}
						</div>

						<div
							style={{
								background: "#FFFFFF",
								border: `1px solid ${THEME.borderStrong}`,
								borderRadius: 7,
								padding: "6px 9px",
								fontSize: 11,
								color: THEME.text,
								lineHeight: 1.4,
							}}
						>
							<strong style={{ color: THEME.violet }}>408 易错点：</strong>
							时间复杂度与初始序列是否有序<strong>完全无关</strong>；适合{" "}
							<strong>n 很大、d 较小、r 适中</strong>（如学号、日期、扑克牌）的场景。
						</div>
					</div>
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
					Aqua Blog · 408 Radix Sort (LSD)
				</span>
			</div>
		</AbsoluteFill>
	);
};

export default DsRadixSortLesson;
