import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface KmpHandCalcLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

const PATTERN = ["a", "a", "b", "c", "a", "a", "a", "b"] as const;
const PM_VALUES = [0, 1, 0, 0, 1, 2, 2, 3] as const;
const NEXT0_VALUES = [-1, 0, 1, 0, 0, 1, 2, 2] as const;
const NEXT1_VALUES = [0, 1, 2, 1, 1, 2, 3, 3] as const;
const NEXTVAL_VALUES = [0, 0, 2, 1, 0, 0, 3, 2] as const;

const IRIS = {
	bg: "#0B0A14",
	bgElevated: "#121122",
	bgCard: "#18162C",
	bgSubtle: "rgba(110, 106, 222, 0.08)",
	border: "rgba(165, 180, 252, 0.14)",
	borderStrong: "rgba(129, 140, 248, 0.45)",
	iris: "#6E6ADE",
	irisBright: "#818CF8",
	irisSoft: "#A78BFA",
	irisGlow: "rgba(110, 106, 222, 0.24)",
	text: "#F4F3FF",
	textMuted: "#B0ACD4",
	textDim: "#726E9A",
	cyan: "#38BDF8",
	cyanSoft: "rgba(56, 189, 248, 0.16)",
	mint: "#34D399",
	mintSoft: "rgba(52, 211, 153, 0.16)",
	rose: "#FB7185",
	roseSoft: "rgba(251, 113, 133, 0.16)",
	amber: "#FBBF24",
	amberSoft: "rgba(251, 191, 36, 0.16)",
} as const;

type PhaseKind = "intro" | "pm" | "next0" | "next1" | "nextval" | "summary";
type RowKey = "pm" | "next0" | "next1" | "nextval";
type ToneKind = "cyan" | "iris" | "amber" | "mint" | "rose";

interface CellRef {
	row: RowKey;
	col: number;
	tag: string;
	tone: ToneKind;
}

interface TableConnector {
	fromRow: RowKey;
	fromCol: number;
	toRow: RowKey;
	toCol: number;
	label: string;
	tone: ToneKind;
}

interface AddCalcSpec {
	fromRow: RowKey;
	fromCol: number;
	baseVal: number;
	delta: number;
	tone: ToneKind;
}

interface StepSpec {
	id: string;
	phase: PhaseKind;
	chapterTitle: string;
	badge: string;
	pauseSec: number;
	actionSec: number;
	headline: string;
	reason: string;
	formula: string;
	arrow1Col?: number;
	arrow1Label?: string;
	arrow2Col?: number;
	arrow2Label?: string;
	arrowBridge?: string;
	targetCell?: { row: RowKey; col: number };
	sourceCells?: CellRef[];
	connector?: TableConnector;
	/** 从来源格复制数字移入目标格 -> (+X 运算) -> 过渡成最终值 */
	addCalc?: AddCalcSpec;
	relation?: "match" | "mismatch" | "fallback" | "shift" | "plus1" | "chain" | "rule";
	prefixRange?: [number, number];
	suffixRange?: [number, number];
	revealedPm: number;
	revealedNext0: number;
	revealedNext1: number;
	revealedNextval: number;
}

function buildNext0Steps(): StepSpec[] {
	const steps: StepSpec[] = [
		{
			id: "next0-1",
			phase: "next0",
			chapterTitle: "03 逐位求 0 起点 next₀",
			badge: "next₀[0] · 边界 -1",
			pauseSec: 1.2,
			actionSec: 0.7,
			targetCell: { row: "next0", col: 1 },
			relation: "shift",
			headline: "求 next₀[0]（第 1 位）：0 起点规定首位固定填入 -1",
			reason: "不需要对比字符：当模式串在最开头 j=0 失配时，约定用 -1 标记主串与模式串同时右移 1 位。",
			formula: "边界定义：next₀[0] = -1（之后每位只需直接抄左上方 PM 值）",
			revealedPm: 8,
			revealedNext0: 1,
			revealedNext1: 0,
			revealedNextval: 0,
		},
	];

	for (let j = 2; j <= 8; j++) {
		const pmPrev = PM_VALUES[j - 2];
		const isLast = j === 8;
		steps.push({
			id: `next0-${j}`,
			phase: "next0",
			chapterTitle: "03 逐位求 0 起点 next₀",
			badge: `next₀[${j - 1}] · 右移填入`,
			pauseSec: isLast ? 1.1 : 0.9,
			actionSec: 0.9,
			targetCell: { row: "next0", col: j },
			sourceCells: [
				{
					row: "pm",
					col: j - 1,
					tag: `右移抄 ${pmPrev}`,
					tone: "cyan",
				},
			],
			connector: {
				fromRow: "pm",
				fromCol: j - 1,
				toRow: "next0",
				toCol: j,
				label: "右移",
				tone: "cyan",
			},
			addCalc: {
				fromRow: "pm",
				fromCol: j - 1,
				baseVal: pmPrev,
				delta: 0,
				tone: "cyan",
			},
			relation: "shift",
			headline: isLast
				? `求 next₀[7]（第 8 位）：复制左上方 PM[7]=${pmPrev} 移入（PM[8]=3 舍去）`
				: `求 next₀[${j - 1}]（第 ${j} 位）：将左上方 PM[${j - 1}]=${pmPrev} 复制右移过来`,
			reason: isLast
				? `无需双指针比较字符：第 8 位直接抄前一项 PM[7] = ${pmPrev}；表末尾多出的 PM[8]=3 右移出界后不再使用。`
				: `无需对比字符，只看上方 PM 表：第 ${j} 位直接抄左上方 PM[${j - 1}] = ${pmPrev}。`,
			formula: `next₀[${j - 1}] = PM[${j - 1}] = ${pmPrev}`,
			revealedPm: 8,
			revealedNext0: j,
			revealedNext1: 0,
			revealedNextval: 0,
		});
	}
	return steps;
}

function buildNext1Steps(): StepSpec[] {
	const steps: StepSpec[] = [
		{
			id: "next1-1",
			phase: "next1",
			chapterTitle: "04 逐位求 1 起点 next₁",
			badge: "next₁[1] · 边界 0",
			pauseSec: 1.2,
			actionSec: 1.5,
			targetCell: { row: "next1", col: 1 },
			sourceCells: [
				{
					row: "next0",
					col: 1,
					tag: "-1 + 1",
					tone: "iris",
				},
			],
			connector: {
				fromRow: "next0",
				fromCol: 1,
				toRow: "next1",
				toCol: 1,
				label: "+1",
				tone: "iris",
			},
			addCalc: {
				fromRow: "next0",
				fromCol: 1,
				baseVal: -1,
				delta: 1,
				tone: "iris",
			},
			relation: "plus1",
			headline: "求 next₁[1]：复制上方 -1 移入并加 1，过渡得到 0",
			reason: "1 起点模式下，第 1 位失配后记作 next₁[1] = 0，相当于把上方 next₀ 的 -1 下移并 +1。",
			formula: "next₁[1] = next₀[0] + 1 = -1 + 1 = 0",
			revealedPm: 8,
			revealedNext0: 8,
			revealedNext1: 1,
			revealedNextval: 0,
		},
	];

	for (let j = 2; j <= 8; j++) {
		const pmPrev = PM_VALUES[j - 2];
		const n0 = NEXT0_VALUES[j - 1];
		const n1 = NEXT1_VALUES[j - 1];
		steps.push({
			id: `next1-${j}`,
			phase: "next1",
			chapterTitle: "04 逐位求 1 起点 next₁",
			badge: `next₁[${j}] · +1 转换`,
			pauseSec: 0.9,
			actionSec: 1.5,
			targetCell: { row: "next1", col: j },
			sourceCells: [
				{
					row: "next0",
					col: j,
					tag: `${n0} + 1`,
					tone: "iris",
				},
			],
			connector: {
				fromRow: "next0",
				fromCol: j,
				toRow: "next1",
				toCol: j,
				label: "+1",
				tone: "iris",
			},
			addCalc: {
				fromRow: "next0",
				fromCol: j,
				baseVal: n0,
				delta: 1,
				tone: "iris",
			},
			relation: "plus1",
			headline: `求 next₁[${j}]：复制上方 next₀ 值 ${n0} 并 +1 得 ${n1}`,
			reason: `无需双指针比较字符：先将正上方 next₀ 的 ${n0} 复制下移，再 +1 得到 ${n1}（等价 PM[${j - 1}]=${pmPrev} 加 1）。`,
			formula: `next₁[${j}] = next₀[${j - 1}] + 1 = ${n0} + 1 = ${n1}`,
			revealedPm: 8,
			revealedNext0: 8,
			revealedNext1: j,
			revealedNextval: 0,
		});
	}
	return steps;
}

const RAW_STEPS: StepSpec[] = [
	{
		id: "intro-problem",
		phase: "intro",
		chapterTitle: "01 题干与手算列式",
		badge: "考场五行列式",
		pauseSec: 1.4,
		actionSec: 1.6,
		relation: "rule",
		headline: "为什么选 P = \"a a b c a a a b\" 作为 408 全能手算样例？",
		reason: "8 个字符完整覆盖全部高频考法：首位边界、零重叠、前后缀递增、非零部分回退、nextval 相等归零、不等保留、链式继承与非零跳转。",
		formula: "手算列式顺序：字符 P[j] -> PM(最长相等真前后缀) -> next₀(0起点) -> next₁(1起点) -> nextval",
		revealedPm: 0,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-1",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[1] · 首字符边界",
		pauseSec: 1.1,
		actionSec: 0.7,
		arrow2Col: 1,
		arrow2Label: "当前 j=1",
		targetCell: { row: "pm", col: 1 },
		relation: "rule",
		headline: "算 PM[1]：前 1 个字符 \"a\" 不存在真前后缀",
		reason: "真前后缀长度必须严格小于当前子串长度，单字符 \"a\" 的真前后缀集合为空，因此 PM[1] 必为 0。",
		formula: "P[1..1] = \"a\"，无真前后缀  =>  PM[1] = 0",
		revealedPm: 1,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-2",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[2] · 首次重合",
		pauseSec: 1.2,
		actionSec: 1.5,
		arrow1Col: 1,
		arrow1Label: "对比 k=1",
		arrow2Col: 2,
		arrow2Label: "当前 j=2",
		arrowBridge: "P[1]='a' == P[2]='a'",
		targetCell: { row: "pm", col: 2 },
		sourceCells: [{ row: "pm", col: 1, tag: "0 + 1", tone: "mint" }],
		addCalc: {
			fromRow: "pm",
			fromCol: 1,
			baseVal: 0,
			delta: 1,
			tone: "mint",
		},
		relation: "match",
		prefixRange: [1, 1],
		suffixRange: [2, 2],
		headline: "算 PM[2]：对比 P[1]=='a' 与 P[2]=='a' 相等，在 PM[1]=0 基础上 +1",
		reason: "前一位 PM[1]=0，对比 P[1]='a' == P[2]='a' 命中，将前一位值 0 复制过来并 +1 得到 1。",
		formula: "P[1]='a' == P[2]='a'  =>  PM[2] = PM[1] + 1 = 0 + 1 = 1",
		revealedPm: 2,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-3",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[3] · 失配归零",
		pauseSec: 1.2,
		actionSec: 0.7,
		arrow1Col: 2,
		arrow1Label: "试接 k=2",
		arrow2Col: 3,
		arrow2Label: "当前 j=3",
		arrowBridge: "P[2]='a' ≠ P[3]='b'",
		targetCell: { row: "pm", col: 3 },
		sourceCells: [{ row: "pm", col: 2, tag: "试接失败", tone: "rose" }],
		relation: "mismatch",
		headline: "算 PM[3]：查看 P[1..3] = \"aab\"，尝试续接失败",
		reason: "上步 PM[2]=1，试对比第 2 位 P[2]='a' 与 P[3]='b' 不等；回退到长度 0 再比 P[1]='a' 仍不等，重合归零。",
		formula: "P[3]='b' ≠ P[2]='a' 且 ≠ P[1]='a'  =>  PM[3] = 0",
		revealedPm: 3,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-4",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[4] · 新字符零重叠",
		pauseSec: 1.0,
		actionSec: 0.6,
		arrow1Col: 1,
		arrow1Label: "对比 k=1",
		arrow2Col: 4,
		arrow2Label: "当前 j=4",
		arrowBridge: "P[1]='a' ≠ P[4]='c'",
		targetCell: { row: "pm", col: 4 },
		sourceCells: [{ row: "pm", col: 3, tag: "PM[3]=0", tone: "rose" }],
		relation: "mismatch",
		headline: "算 PM[4]：查看 P[1..4] = \"aabc\"，新字符 'c' 零重合",
		reason: "由于 PM[3]=0，直接对比首位 P[1]='a' 与 P[4]='c' 不等，不存在相等真前后缀。",
		formula: "P[4]='c' ≠ P[1]='a'  =>  PM[4] = 0",
		revealedPm: 4,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-5",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[5] · 重新起步",
		pauseSec: 1.1,
		actionSec: 1.5,
		arrow1Col: 1,
		arrow1Label: "对比 k=1",
		arrow2Col: 5,
		arrow2Label: "当前 j=5",
		arrowBridge: "P[1]='a' == P[5]='a'",
		targetCell: { row: "pm", col: 5 },
		sourceCells: [{ row: "pm", col: 4, tag: "0 + 1", tone: "mint" }],
		addCalc: {
			fromRow: "pm",
			fromCol: 4,
			baseVal: 0,
			delta: 1,
			tone: "mint",
		},
		relation: "match",
		prefixRange: [1, 1],
		suffixRange: [5, 5],
		headline: "算 PM[5]：P[1]=='a' 与 P[5]=='a' 命中，在 PM[4]=0 基础上 +1",
		reason: "因为 PM[4]=0，对比 P[1]='a' 与 P[5]='a' 相等，将 PM[4]=0 移过来并 +1，重合长度为 1。",
		formula: "P[1]='a' == P[5]='a'  =>  PM[5] = PM[4] + 1 = 0 + 1 = 1",
		revealedPm: 5,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-6",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[6] · 连续递增",
		pauseSec: 1.2,
		actionSec: 1.5,
		arrow1Col: 2,
		arrow1Label: "试接 k=2",
		arrow2Col: 6,
		arrow2Label: "当前 j=6",
		arrowBridge: "P[2]='a' == P[6]='a'",
		targetCell: { row: "pm", col: 6 },
		sourceCells: [{ row: "pm", col: 5, tag: "1 + 1", tone: "mint" }],
		addCalc: {
			fromRow: "pm",
			fromCol: 5,
			baseVal: 1,
			delta: 1,
			tone: "mint",
		},
		relation: "match",
		prefixRange: [1, 2],
		suffixRange: [5, 6],
		headline: "算 PM[6]：续接 P[2]=='a' 与 P[6]=='a' 成功，由 PM[5]=1 加 1 得 2",
		reason: "继承 PM[5]=1，比第 2 位 P[2]='a' == P[6]='a'！将 PM[5]=1 复制过来并 +1 得到 2。",
		formula: "P[2]='a' == P[6]='a'  =>  PM[6] = PM[5] + 1 = 1 + 1 = 2",
		revealedPm: 6,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-7-mismatch",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[7] · 难点：部分回退",
		pauseSec: 1.5,
		actionSec: 0.7,
		arrow1Col: 3,
		arrow1Label: "试接 k=3",
		arrow2Col: 7,
		arrow2Label: "当前 j=7",
		arrowBridge: "P[3]='b' ≠ P[7]='a'",
		targetCell: { row: "pm", col: 7 },
		sourceCells: [
			{ row: "pm", col: 6, tag: "长为 2", tone: "rose" },
			{ row: "pm", col: 2, tag: "查PM[2]", tone: "amber" },
		],
		relation: "mismatch",
		headline: "关键难点 PM[7]（第一步）：试接第 3 位失败，不能直接归 0！",
		reason: "PM[6]=2，试比第 3 位 P[3]='b' ≠ P[7]='a'！必须缩短前缀，查阅 PM[2] = 1 找更短次长前后缀。",
		formula: "k = PM[6] = 2，P[3]='b' ≠ P[7]='a'  =>  回退查 k' = PM[2] = 1",
		revealedPm: 6,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-7-match",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[7] · 非零回退命中",
		pauseSec: 1.4,
		actionSec: 1.5,
		arrow1Col: 2,
		arrow1Label: "回退比 k=2",
		arrow2Col: 7,
		arrow2Label: "当前 j=7",
		arrowBridge: "P[2]='a' == P[7]='a'",
		targetCell: { row: "pm", col: 7 },
		sourceCells: [{ row: "pm", col: 2, tag: "1 + 1", tone: "mint" }],
		addCalc: {
			fromRow: "pm",
			fromCol: 2,
			baseVal: 1,
			delta: 1,
			tone: "mint",
		},
		relation: "fallback",
		prefixRange: [1, 2],
		suffixRange: [6, 7],
		headline: "关键难点 PM[7]（第二步）：回退到 PM[2]=1 后命中，1 + 1 得 2！",
		reason: "用长度 k'=PM[2]=1 的前缀 \"a\" 接第 2 位：P[2]='a' == P[7]='a'！把 PM[2]=1 复制过来并 +1 得到 2。",
		formula: "P[2]='a' == P[7]='a'  =>  PM[7] = PM[2] + 1 = 1 + 1 = 2",
		revealedPm: 7,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	{
		id: "pm-8",
		phase: "pm",
		chapterTitle: "02 逐位手算 PM 值",
		badge: "PM[8] · 峰值 3",
		pauseSec: 1.2,
		actionSec: 1.5,
		arrow1Col: 3,
		arrow1Label: "试接 k=3",
		arrow2Col: 8,
		arrow2Label: "当前 j=8",
		arrowBridge: "P[3]='b' == P[8]='b'",
		targetCell: { row: "pm", col: 8 },
		sourceCells: [{ row: "pm", col: 7, tag: "2 + 1", tone: "mint" }],
		addCalc: {
			fromRow: "pm",
			fromCol: 7,
			baseVal: 2,
			delta: 1,
			tone: "mint",
		},
		relation: "match",
		prefixRange: [1, 3],
		suffixRange: [6, 8],
		headline: "算 PM[8]：P[3]=='b' 与 P[8]=='b' 命中，由 PM[7]=2 加 1 得 3",
		reason: "比较第 2+1 = 3 位 P[3]='b' 与 P[8]='b' 相等，将 PM[7]=2 复制过来并 +1，达到峰值长度 3。",
		formula: "P[3]='b' == P[8]='b'  =>  PM[8] = PM[7] + 1 = 2 + 1 = 3",
		revealedPm: 8,
		revealedNext0: 0,
		revealedNext1: 0,
		revealedNextval: 0,
	},
	...buildNext0Steps(),
	...buildNext1Steps(),
	{
		id: "nv-1",
		phase: "nextval",
		chapterTitle: "05 逐位递推 nextval",
		badge: "nextval[1] · 边界固定",
		pauseSec: 1.1,
		actionSec: 0.9,
		arrow2Col: 1,
		arrow2Label: "首位 j=1",
		targetCell: { row: "nextval", col: 1 },
		sourceCells: [{ row: "next1", col: 1, tag: "沿用 0", tone: "iris" }],
		connector: {
			fromRow: "next1",
			fromCol: 1,
			toRow: "nextval",
			toCol: 1,
			label: "固定 0",
			tone: "iris",
		},
		addCalc: {
			fromRow: "next1",
			fromCol: 1,
			baseVal: 0,
			delta: 0,
			tone: "iris",
		},
		relation: "rule",
		headline: "算 nextval[1]：第 1 位没有可回退的左位，恒等于 0",
		reason: "无论模式串首字符是什么，408 教材中 1 起点的 nextval[1] 固定与 next₁[1] 一致，直接抄下 0。",
		formula: "规则起点：nextval[1] = 0（后面每位先查 k = next₁[j]，再比 P[j] 与 P[k]）",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 1,
	},
	{
		id: "nv-2",
		phase: "nextval",
		chapterTitle: "05 逐位递推 nextval",
		badge: "nextval[2] · 相等归 0",
		pauseSec: 1.3,
		actionSec: 0.9,
		arrow1Col: 1,
		arrow1Label: "对比 k=1",
		arrow2Col: 2,
		arrow2Label: "当前 j=2",
		arrowBridge: "P[2]='a' == P[1]='a'",
		targetCell: { row: "nextval", col: 2 },
		sourceCells: [
			{ row: "next1", col: 2, tag: "查 k=1", tone: "iris" },
			{ row: "nextval", col: 1, tag: "沿用 0", tone: "amber" },
		],
		connector: {
			fromRow: "nextval",
			fromCol: 1,
			toRow: "nextval",
			toCol: 2,
			label: "沿用",
			tone: "amber",
		},
		addCalc: {
			fromRow: "nextval",
			fromCol: 1,
			baseVal: 0,
			delta: 0,
			tone: "amber",
		},
		relation: "match",
		headline: "算 nextval[2]：先查 next₁[2] 得 k=1，对比 P[2] 与 P[1]",
		reason: "P[2]='a' 与 P[1]='a' 相等！退回到 1 后还是用 'a' 去比主串会再次失配，所以直接继承 nextval[1] = 0。",
		formula: "k = next₁[2] = 1，因 P[2]=='a' == P[1]  =>  nextval[2] = nextval[1] = 0",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 2,
	},
	{
		id: "nv-3",
		phase: "nextval",
		chapterTitle: "05 逐位递推 nextval",
		badge: "nextval[3] · 不等保留",
		pauseSec: 1.3,
		actionSec: 0.9,
		arrow1Col: 2,
		arrow1Label: "对比 k=2",
		arrow2Col: 3,
		arrow2Label: "当前 j=3",
		arrowBridge: "P[3]='b' ≠ P[2]='a'",
		targetCell: { row: "nextval", col: 3 },
		sourceCells: [{ row: "next1", col: 3, tag: "保留 2", tone: "mint" }],
		connector: {
			fromRow: "next1",
			fromCol: 3,
			toRow: "nextval",
			toCol: 3,
			label: "保留",
			tone: "mint",
		},
		addCalc: {
			fromRow: "next1",
			fromCol: 3,
			baseVal: 2,
			delta: 0,
			tone: "mint",
		},
		relation: "mismatch",
		headline: "算 nextval[3]：先查 next₁[3] 得 k=2，对比 P[3] 与 P[2]",
		reason: "P[3]='b' ≠ P[2]='a'！退到第 2 位改用不同字符 'a' 可能匹配主串，不能跳过，直接保留 next₁[3] = 2。",
		formula: "k = next₁[3] = 2，因 P[3]='b' ≠ P[2]='a'  =>  nextval[3] = next₁[3] = 2",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 3,
	},
	{
		id: "nv-4",
		phase: "nextval",
		chapterTitle: "05 逐位递推 nextval",
		badge: "nextval[4] · 不等保留 1",
		pauseSec: 1.1,
		actionSec: 0.9,
		arrow1Col: 1,
		arrow1Label: "对比 k=1",
		arrow2Col: 4,
		arrow2Label: "当前 j=4",
		arrowBridge: "P[4]='c' ≠ P[1]='a'",
		targetCell: { row: "nextval", col: 4 },
		sourceCells: [{ row: "next1", col: 4, tag: "保留 1", tone: "mint" }],
		connector: {
			fromRow: "next1",
			fromCol: 4,
			toRow: "nextval",
			toCol: 4,
			label: "保留",
			tone: "mint",
		},
		addCalc: {
			fromRow: "next1",
			fromCol: 4,
			baseVal: 1,
			delta: 0,
			tone: "mint",
		},
		relation: "mismatch",
		headline: "算 nextval[4]：先查 next₁[4] 得 k=1，对比 P[4] 与 P[1]",
		reason: "P[4]='c' ≠ P[1]='a'，退回首位有机会匹配，保留原来的 next₁[4] = 1。",
		formula: "k = next₁[4] = 1，因 P[4]='c' ≠ P[1]='a'  =>  nextval[4] = next₁[4] = 1",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 4,
	},
	{
		id: "nv-5",
		phase: "nextval",
		chapterTitle: "05 逐位递推 nextval",
		badge: "nextval[5] · 相等归 0",
		pauseSec: 1.2,
		actionSec: 0.9,
		arrow1Col: 1,
		arrow1Label: "对比 k=1",
		arrow2Col: 5,
		arrow2Label: "当前 j=5",
		arrowBridge: "P[5]='a' == P[1]='a'",
		targetCell: { row: "nextval", col: 5 },
		sourceCells: [
			{ row: "next1", col: 5, tag: "查 k=1", tone: "iris" },
			{ row: "nextval", col: 1, tag: "沿用 0", tone: "amber" },
		],
		connector: {
			fromRow: "nextval",
			fromCol: 1,
			toRow: "nextval",
			toCol: 5,
			label: "沿用",
			tone: "amber",
		},
		addCalc: {
			fromRow: "nextval",
			fromCol: 1,
			baseVal: 0,
			delta: 0,
			tone: "amber",
		},
		relation: "match",
		headline: "算 nextval[5]：先查 next₁[5] 得 k=1，对比 P[5] 与 P[1]",
		reason: "P[5]='a' 与 P[1]='a' 相等，同样属于无效比较，沿用 nextval[1] = 0。",
		formula: "k = next₁[5] = 1，因 P[5]='a' == P[1]='a'  =>  nextval[5] = nextval[1] = 0",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 5,
	},
	{
		id: "nv-6",
		phase: "nextval",
		chapterTitle: "05 逐位递推 nextval",
		badge: "nextval[6] · 必考链式继承",
		pauseSec: 1.7,
		actionSec: 1.0,
		arrow1Col: 2,
		arrow1Label: "对比 k=2",
		arrow2Col: 6,
		arrow2Label: "当前 j=6",
		arrowBridge: "P[6]='a' == P[2]='a'",
		targetCell: { row: "nextval", col: 6 },
		sourceCells: [
			{ row: "next1", col: 6, tag: "查 k=2", tone: "iris" },
			{ row: "nextval", col: 2, tag: "查此格=0", tone: "amber" },
		],
		connector: {
			fromRow: "nextval",
			fromCol: 2,
			toRow: "nextval",
			toCol: 6,
			label: "继承 0",
			tone: "amber",
		},
		addCalc: {
			fromRow: "nextval",
			fromCol: 2,
			baseVal: 0,
			delta: 0,
			tone: "amber",
		},
		relation: "chain",
		headline: "高频坑点 nextval[6]：看的是 nextval[2]，不是 next₁[2]！",
		reason: "k = next₁[6] = 2 且 P[6]='a' == P[2]='a'。此时第 2 位已被优化成 nextval[2] = 0，必须递推沿用 nextval[2] = 0（切忌误写成 1）。",
		formula: "P[6]='a' == P[2]='a'  =>  nextval[6] = nextval[2] = 0",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 6,
	},
	{
		id: "nv-7",
		phase: "nextval",
		chapterTitle: "05 逐位递推 nextval",
		badge: "nextval[7] · 不等保留 3",
		pauseSec: 1.3,
		actionSec: 0.9,
		arrow1Col: 3,
		arrow1Label: "对比 k=3",
		arrow2Col: 7,
		arrow2Label: "当前 j=7",
		arrowBridge: "P[7]='a' ≠ P[3]='b'",
		targetCell: { row: "nextval", col: 7 },
		sourceCells: [{ row: "next1", col: 7, tag: "保留 3", tone: "mint" }],
		connector: {
			fromRow: "next1",
			fromCol: 7,
			toRow: "nextval",
			toCol: 7,
			label: "保留",
			tone: "mint",
		},
		addCalc: {
			fromRow: "next1",
			fromCol: 7,
			baseVal: 3,
			delta: 0,
			tone: "mint",
		},
		relation: "mismatch",
		headline: "算 nextval[7]：先查 next₁[7] 得 k=3，对比 P[7] 与 P[3]",
		reason: "P[7]='a' 与 P[3]='b' 不同，回退到位置 3 会换用 'b' 匹配，保留 next₁[7] = 3。",
		formula: "k = next₁[7] = 3，因 P[7]='a' ≠ P[3]='b'  =>  nextval[7] = next₁[7] = 3",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 7,
	},
	{
		id: "nv-8",
		phase: "nextval",
		chapterTitle: "05 逐位递推 nextval",
		badge: "nextval[8] · 非零跳转",
		pauseSec: 1.7,
		actionSec: 1.0,
		arrow1Col: 3,
		arrow1Label: "对比 k=3",
		arrow2Col: 8,
		arrow2Label: "当前 j=8",
		arrowBridge: "P[8]='b' == P[3]='b'",
		targetCell: { row: "nextval", col: 8 },
		sourceCells: [
			{ row: "next1", col: 8, tag: "查 k=3", tone: "iris" },
			{ row: "nextval", col: 3, tag: "沿用 2", tone: "amber" },
		],
		connector: {
			fromRow: "nextval",
			fromCol: 3,
			toRow: "nextval",
			toCol: 8,
			label: "继承 2",
			tone: "amber",
		},
		addCalc: {
			fromRow: "nextval",
			fromCol: 3,
			baseVal: 2,
			delta: 0,
			tone: "amber",
		},
		relation: "chain",
		headline: "收官考法 nextval[8]：相等时也会跳到非零位置！",
		reason: "k = next₁[8] = 3 且 P[8]='b' == P[3]='b'，因此沿用 nextval[3] —— 而 nextval[3] 恰好等于 2，所以跳到 2 而不是 0。",
		formula: "P[8]='b' == P[3]='b'  =>  nextval[8] = nextval[3] = 2（非零跳转）",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 8,
	},
	{
		id: "summary",
		phase: "summary",
		chapterTitle: "06 考场速记口诀",
		badge: "五行列式全貌",
		pauseSec: 0.8,
		actionSec: 3.6,
		relation: "rule",
		headline: "408 考场 KMP 手算三步闭环总结",
		reason: "① 算 PM（遇失配向前回退，不可直接清 0）-> ② 右移补 -1 得 next₀，全体 +1 得 408 标准 next₁ -> ③ 逐位比 P[j] 与 P[next₁[j]]：相等取 nextval[k]，不等留 next₁[j]。",
		formula: "若题干要求 0 起点 nextval₀：将 nextval₁ 全体 -1，即得 [ -1, -1, 1, 0, -1, -1, 2, 1 ]",
		revealedPm: 8,
		revealedNext0: 8,
		revealedNext1: 8,
		revealedNextval: 8,
	},
];

interface BuiltStep extends StepSpec {
	startFrame: number;
	actionStartFrame: number;
	endFrame: number;
}

function buildTimeline(fps: number): {
	steps: BuiltStep[];
	totalFrames: number;
} {
	const steps: BuiltStep[] = [];
	let cursor = 0;
	for (const spec of RAW_STEPS) {
		const pauseFrames = Math.round(spec.pauseSec * fps);
		const actionFrames = Math.round(spec.actionSec * fps);
		const startFrame = cursor;
		const actionStartFrame = cursor + pauseFrames;
		const endFrame = actionStartFrame + actionFrames;
		steps.push({ ...spec, startFrame, actionStartFrame, endFrame });
		cursor = endFrame;
	}
	return { steps, totalFrames: cursor };
}

function getToneColors(tone: ToneKind) {
	switch (tone) {
		case "cyan":
			return { fg: IRIS.cyan, bg: IRIS.cyanSoft };
		case "amber":
			return { fg: IRIS.amber, bg: IRIS.amberSoft };
		case "mint":
			return { fg: IRIS.mint, bg: IRIS.mintSoft };
		case "rose":
			return { fg: IRIS.rose, bg: IRIS.roseSoft };
		default:
			return { fg: IRIS.irisBright, bg: IRIS.irisGlow };
	}
}

function getRelationPalette(relation?: StepSpec["relation"]) {
	switch (relation) {
		case "match":
		case "fallback":
			return {
				fg: IRIS.mint,
				bg: IRIS.mintSoft,
				label: relation === "fallback" ? "回退匹配成功" : "字符相等 / 命中",
			};
		case "mismatch":
			return {
				fg: IRIS.rose,
				bg: IRIS.roseSoft,
				label: "不等 / 保留",
			};
		case "chain":
			return {
				fg: IRIS.amber,
				bg: IRIS.amberSoft,
				label: "相等查 nextval[k]",
			};
		case "shift":
		case "plus1":
			return {
				fg: IRIS.cyan,
				bg: IRIS.cyanSoft,
				label: relation === "shift" ? "右移复制完成" : "加 1 转换完成",
			};
		default:
			return {
				fg: IRIS.irisBright,
				bg: IRIS.irisGlow,
				label: "边界 / 列式规则",
			};
	}
}

const HeaderBar: React.FC<{
	lessonTitle: string;
	currentStep: BuiltStep;
	totalFrames: number;
}> = ({ lessonTitle, currentStep, totalFrames }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	return (
		<div
			style={{
				display: "flex",
				alignItems: "center",
				justifyContent: "space-between",
				opacity: interpolate(frame, [0, 0.4 * fps], [0, 1], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
					easing: Easing.bezier(0.22, 1, 0.36, 1),
				}),
			}}
		>
			<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
				<div
					style={{
						width: 8,
						height: 36,
						borderRadius: 6,
						background: `linear-gradient(180deg, ${IRIS.irisSoft}, ${IRIS.iris})`,
						boxShadow: `0 0 18px ${IRIS.irisGlow}`,
					}}
				/>
				<div>
					<div
						style={{
							fontSize: 26,
							fontWeight: 800,
							letterSpacing: -0.4,
							color: IRIS.text,
						}}
					>
						{lessonTitle}
					</div>
					<div style={{ fontSize: 14, color: IRIS.textMuted, marginTop: 1 }}>
						408 数据结构 · 第四章 串 · 样例 P = &quot;aabcaaab&quot;
					</div>
				</div>
			</div>

			<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
				<div
					style={{
						padding: "6px 14px",
						borderRadius: 999,
						backgroundColor: IRIS.bgSubtle,
						border: `1px solid ${IRIS.borderStrong}`,
						fontSize: 14,
						fontWeight: 700,
						color: IRIS.irisSoft,
					}}
				>
					{currentStep.chapterTitle}
				</div>
				<div
					style={{
						padding: "6px 12px",
						borderRadius: 999,
						backgroundColor: IRIS.bgCard,
						border: `1px solid ${IRIS.border}`,
						fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
						fontSize: 13,
						color: IRIS.textMuted,
					}}
				>
					{Math.round(frame)}/{totalFrames}f
				</div>
			</div>
		</div>
	);
};

const ExplanationBanner: React.FC<{
	step: BuiltStep;
	isInPause: boolean;
	rawActionProgress: number;
	stepSpring: number;
}> = ({ step, isInPause, rawActionProgress, stepSpring }) => {
	const rel = getRelationPalette(step.relation);
	const enterOpacity = interpolate(stepSpring, [0, 1], [0.42, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const enterShiftY = interpolate(stepSpring, [0, 1], [7, 0], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	let statusBadgeText: string = rel.label;
	if (isInPause) {
		statusBadgeText = "先看依据 · 思考中";
	} else if (step.addCalc && step.addCalc.delta > 0) {
		if (rawActionProgress < 0.36) {
			statusBadgeText = "复制原数移入中";
		} else if (rawActionProgress < 0.7) {
			statusBadgeText = `加上 +${step.addCalc.delta} 运算中`;
		} else if (rawActionProgress < 0.94) {
			statusBadgeText = "过渡为最终值";
		}
	} else if (step.addCalc && step.addCalc.delta === 0) {
		if (rawActionProgress < 0.55) {
			statusBadgeText = "复制并移入中";
		} else if (rawActionProgress < 0.9) {
			statusBadgeText = "结果淡入中";
		}
	} else if (rawActionProgress < 0.8) {
		statusBadgeText = "结果淡入中";
	}

	return (
		<div
			style={{
				opacity: enterOpacity,
				translate: `0px ${enterShiftY}px`,
				backgroundColor: IRIS.bgElevated,
				border: `1.5px solid ${isInPause ? IRIS.borderStrong : IRIS.border}`,
				borderRadius: 18,
				padding: "13px 20px",
				display: "flex",
				flexDirection: "column",
				gap: 8,
				boxShadow: isInPause ? `0 0 24px ${IRIS.irisGlow}` : "none",
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: 12,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<span
						style={{
							padding: "3px 11px",
							borderRadius: 999,
							backgroundColor: rel.bg,
							color: rel.fg,
							fontSize: 13,
							fontWeight: 700,
						}}
					>
						{step.badge}
					</span>
					<span
						style={{
							fontSize: 19,
							fontWeight: 800,
							color: IRIS.text,
						}}
					>
						{step.headline}
					</span>
				</div>

				<div
					style={{
						padding: "4px 12px",
						borderRadius: 999,
						fontSize: 12,
						fontWeight: 700,
						backgroundColor: isInPause ? IRIS.irisGlow : IRIS.mintSoft,
						color: isInPause ? IRIS.irisBright : IRIS.mint,
						whiteSpace: "nowrap",
					}}
				>
					{statusBadgeText}
				</div>
			</div>

			<div
				style={{
					fontSize: 15,
					lineHeight: 1.45,
					color: IRIS.textMuted,
				}}
			>
				{step.reason}
			</div>

			<div
				style={{
					padding: "6px 12px",
					borderRadius: 10,
					backgroundColor: "#0E0D1B",
					border: `1px solid ${IRIS.border}`,
					fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
					fontSize: 14,
					fontWeight: 600,
					color: IRIS.irisSoft,
				}}
			>
				{step.formula}
			</div>
		</div>
	);
};

interface TableRowDef {
	key: RowKey;
	label: string;
	subLabel: string;
	values: readonly number[];
	revealedCount: number;
	prevRevealedCount: number;
	accent: string;
}

const HandCalcTable: React.FC<{
	step: BuiltStep;
	prevStep: BuiltStep | undefined;
	isInPause: boolean;
	rawActionProgress: number;
	stepSpring: number;
	pauseProgress: number;
}> = ({ step, prevStep, isInPause, rawActionProgress, stepSpring, pauseProgress }) => {
	const rel = getRelationPalette(step.relation);

	// 像素精确对齐：Table 宽 1200, paddingLeft 24 => 网格内宽 1152
	// 184px (行标签) + 8 * 8px (8 个间隙) + 8 * 113px (8 列) = 1152px
	const colCenterX = (col1Based: number) => 192 + (col1Based - 1) * 121 + 56.5;

	// 各数值行中心纵坐标（相对于 Table 顶部 paddingTop: 12 内的叠加层）
	const rowCenterY = (key: RowKey): number => {
		switch (key) {
			case "pm":
				return 152;
			case "next0":
				return 196;
			case "next1":
				return 240;
			case "nextval":
				return 284;
		}
	};

	const arrow1PrevCol = prevStep?.arrow1Col ?? step.arrow1Col;
	const arrow2PrevCol = prevStep?.arrow2Col ?? step.arrow2Col;
	const hasArrow1 = step.arrow1Col !== undefined;
	const hasArrow2 = step.arrow2Col !== undefined;

	const arrow1X =
		step.arrow1Col !== undefined && arrow1PrevCol !== undefined
			? interpolate(stepSpring, [0, 1], [colCenterX(arrow1PrevCol), colCenterX(step.arrow1Col)], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: step.arrow1Col !== undefined
				? colCenterX(step.arrow1Col)
				: 0;

	const arrow2X =
		step.arrow2Col !== undefined && arrow2PrevCol !== undefined
			? interpolate(stepSpring, [0, 1], [colCenterX(arrow2PrevCol), colCenterX(step.arrow2Col)], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: step.arrow2Col !== undefined
				? colCenterX(step.arrow2Col)
				: 0;

	const arrow1Opacity = hasArrow1
		? prevStep?.arrow1Col !== undefined
			? 1
			: stepSpring
		: 0;
	const arrow2Opacity = hasArrow2
		? prevStep?.arrow2Col !== undefined
			? 1
			: stepSpring
		: 0;

	const areAdjacent =
		step.arrow1Col !== undefined &&
		step.arrow2Col !== undefined &&
		Math.abs(step.arrow1Col - step.arrow2Col) <= 1;

	const arrow1PillY = areAdjacent ? 2 : 6;
	const arrow2PillY = 6;
	const arrow1LabelShift = areAdjacent && step.arrow1Col! < step.arrow2Col! ? -12 : 0;
	const arrow2LabelShift = areAdjacent && step.arrow1Col! < step.arrow2Col! ? 12 : 0;

	const connectorDraw = interpolate(pauseProgress, [0.1, 0.72], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: Easing.bezier(0.22, 1, 0.36, 1),
	});

	// 计算目标单元格最终值何时淡入（如果本步有复制移入/+X 运算，则在运算末尾平滑切换为最终值）
	const finalDigitFade = React.useMemo(() => {
		if (isInPause) return 0;
		if (!step.addCalc) {
			return interpolate(rawActionProgress, [0, 0.7], [0, 1], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.bezier(0.22, 1, 0.36, 1),
			});
		}
		if (step.addCalc.delta > 0) {
			return interpolate(rawActionProgress, [0.68, 0.95], [0, 1], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.bezier(0.22, 1, 0.36, 1),
			});
		}
		return interpolate(rawActionProgress, [0.46, 0.88], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: Easing.bezier(0.22, 1, 0.36, 1),
		});
	}, [isInPause, rawActionProgress, step.addCalc]);

	// 计算“复制原数移过来 -> +X -> 过渡”的浮动胶囊动画参数
	const calcOverlay = React.useMemo(() => {
		if (isInPause || !step.addCalc || !step.targetCell) return null;
		const ac = step.addCalc;
		const fromX = colCenterX(ac.fromCol);
		const fromY = rowCenterY(ac.fromRow);
		const toX = colCenterX(step.targetCell.col);
		const toY = rowCenterY(step.targetCell.row);
		const tone = getToneColors(ac.tone);

		if (ac.delta > 0) {
			// 三段：1) [0..0.36] 复制并移动过去  2) [0.34..0.72] 显示 "+X"  3) [0.66..0.78] 隐去让位给最终值
			const moveT = interpolate(rawActionProgress, [0, 0.36], [0, 1], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.bezier(0.22, 1, 0.36, 1),
			});
			const x = interpolate(moveT, [0, 1], [fromX, toX]);
			const arcY = fromY === toY ? -24 * Math.sin(moveT * Math.PI) : 0;
			const y = interpolate(moveT, [0, 1], [fromY, toY]) + arcY;
			const plusT = interpolate(rawActionProgress, [0.34, 0.50], [0, 1], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.bezier(0.22, 1, 0.36, 1),
			});
			const fadeOut = interpolate(rawActionProgress, [0.64, 0.78], [1, 0], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
				easing: Easing.bezier(0.4, 0, 1, 1),
			});
			const enterOpacity = interpolate(rawActionProgress, [0, 0.08], [0, 1], {
				extrapolateLeft: "clamp",
				extrapolateRight: "clamp",
			});
			const scale =
				fadeOut < 1
					? interpolate(fadeOut, [0, 1], [0.82, 1])
					: 1 + 0.14 * Math.sin(moveT * Math.PI);

			return {
				x,
				y,
				opacity: enterOpacity * fadeOut,
				scale,
				baseVal: ac.baseVal,
				delta: ac.delta,
				plusT,
				tone,
			};
		}

		// delta === 0：纯复制移入过程（[0..0.52] 飞过去，[0.44..0.64] 淡出交给格内最终数字）
		const moveT = interpolate(rawActionProgress, [0, 0.52], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: Easing.bezier(0.22, 1, 0.36, 1),
		});
		const x = interpolate(moveT, [0, 1], [fromX, toX]);
		const arcY = fromY === toY ? -22 * Math.sin(moveT * Math.PI) : 0;
		const y = interpolate(moveT, [0, 1], [fromY, toY]) + arcY;
		const enterOpacity = interpolate(rawActionProgress, [0, 0.1], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		});
		const fadeOut = interpolate(rawActionProgress, [0.44, 0.64], [1, 0], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		});

		return {
			x,
			y,
			opacity: enterOpacity * fadeOut,
			scale: 1 + 0.1 * Math.sin(moveT * Math.PI),
			baseVal: ac.baseVal,
			delta: 0,
			plusT: 0,
			tone,
		};
	}, [isInPause, rawActionProgress, step.addCalc, step.targetCell]);

	const rows: TableRowDef[] = [
		{
			key: "pm",
			label: "PM (部分匹配)",
			subLabel: "真前后缀最大重合",
			values: PM_VALUES,
			revealedCount: step.revealedPm,
			prevRevealedCount: prevStep?.revealedPm ?? 0,
			accent: IRIS.irisBright,
		},
		{
			key: "next0",
			label: "next (0 起点)",
			subLabel: "PM 右移 · 首位 -1",
			values: NEXT0_VALUES,
			revealedCount: step.revealedNext0,
			prevRevealedCount: prevStep?.revealedNext0 ?? 0,
			accent: IRIS.cyan,
		},
		{
			key: "next1",
			label: "next (1 起点)",
			subLabel: "408 标准：next₀ + 1",
			values: NEXT1_VALUES,
			revealedCount: step.revealedNext1,
			prevRevealedCount: prevStep?.revealedNext1 ?? 0,
			accent: IRIS.irisSoft,
		},
		{
			key: "nextval",
			label: "nextval (优化)",
			subLabel: "相等取 nextval[k]",
			values: NEXTVAL_VALUES,
			revealedCount: step.revealedNextval,
			prevRevealedCount: prevStep?.revealedNextval ?? 0,
			accent: IRIS.mint,
		},
	];

	return (
		<div
			style={{
				position: "relative",
				backgroundColor: IRIS.bgElevated,
				border: `1.5px solid ${IRIS.border}`,
				borderRadius: 20,
				padding: "12px 24px 14px",
				display: "flex",
				flexDirection: "column",
				gap: 4,
			}}
		>
			{/* SVG 覆盖层：顶部双箭头 + 表内来源连线 */}
			<svg
				width={1152}
				height={316}
				viewBox="0 0 1152 316"
				style={{
					position: "absolute",
					top: 12,
					left: 24,
					pointerEvents: "none",
					overflow: "visible",
					zIndex: 3,
				}}
			>
				{/* 顶部第一根箭头：对比 / 来源位 k */}
				{hasArrow1 && (
					<g opacity={arrow1Opacity}>
						<g transform={`translate(${arrow1X + arrow1LabelShift}, ${arrow1PillY})`}>
							<rect
								x={-52}
								y={0}
								width={104}
								height={22}
								rx={11}
								fill={IRIS.bg}
								stroke={rel.fg}
								strokeWidth={1.5}
							/>
							<text
								x={0}
								y={15}
								textAnchor="middle"
								fill={rel.fg}
								fontSize={12}
								fontWeight={700}
							>
								{step.arrow1Label}
							</text>
						</g>
						<line
							x1={arrow1X}
							y1={arrow1PillY + 23}
							x2={arrow1X}
							y2={55}
							stroke={rel.fg}
							strokeWidth={2.6}
							strokeLinecap="round"
						/>
						<polygon
							points={`${arrow1X},64 ${arrow1X - 6},53 ${arrow1X + 6},53`}
							fill={rel.fg}
						/>
					</g>
				)}

				{/* 顶部第二根箭头：当前位 j */}
				{hasArrow2 && (
					<g opacity={arrow2Opacity}>
						<g transform={`translate(${arrow2X + arrow2LabelShift}, ${arrow2PillY})`}>
							<rect
								x={-52}
								y={0}
								width={104}
								height={22}
								rx={11}
								fill={IRIS.bg}
								stroke={IRIS.irisSoft}
								strokeWidth={1.6}
							/>
							<text
								x={0}
								y={15}
								textAnchor="middle"
								fill={IRIS.irisSoft}
								fontSize={12}
								fontWeight={700}
							>
								{step.arrow2Label}
							</text>
						</g>
						<line
							x1={arrow2X}
							y1={arrow2PillY + 23}
							x2={arrow2X}
							y2={55}
							stroke={IRIS.irisSoft}
							strokeWidth={2.6}
							strokeLinecap="round"
						/>
						<polygon
							points={`${arrow2X},64 ${arrow2X - 6},53 ${arrow2X + 6},53`}
							fill={IRIS.irisSoft}
						/>
					</g>
				)}

				{/* 双箭头之间的对照说明条 */}
				{hasArrow1 && hasArrow2 && step.arrowBridge && (
					<g opacity={Math.min(arrow1Opacity, arrow2Opacity)}>
						<path
							d={`M ${arrow1X} ${arrow1PillY + 34} Q ${(arrow1X + arrow2X) / 2} ${
								arrow1PillY + 14
							} ${arrow2X} ${arrow2PillY + 34}`}
							fill="none"
							stroke={rel.fg}
							strokeOpacity={0.35}
							strokeWidth={1.5}
							strokeDasharray="4 4"
						/>
						{!areAdjacent && (
							<g transform={`translate(${(arrow1X + arrow2X) / 2}, 18)`}>
								<rect
									x={-70}
									y={0}
									width={140}
									height={20}
									rx={10}
									fill={IRIS.bgCard}
									stroke={rel.fg}
									strokeOpacity={0.6}
									strokeWidth={1.2}
								/>
								<text
									x={0}
									y={14}
									textAnchor="middle"
									fill={IRIS.text}
									fontSize={11.5}
									fontWeight={700}
									fontFamily="'JetBrains Mono Variable', ui-monospace, monospace"
								>
									{step.arrowBridge}
								</text>
							</g>
						)}
					</g>
				)}

				{/* 表内来源连线 */}
				{step.connector && (() => {
					const c = step.connector;
					const x1 = colCenterX(c.fromCol);
					const y1 = rowCenterY(c.fromRow);
					const x2 = colCenterX(c.toCol);
					const y2 = rowCenterY(c.toRow);
					const tone = getToneColors(c.tone);
					const isHorizontal = y1 === y2;
					const pathD = isHorizontal
						? `M ${x1} ${y1 + 14} Q ${(x1 + x2) / 2} ${y1 + 32} ${x2} ${y2 + 14}`
						: x1 === x2
							? `M ${x1} ${y1 + 15} L ${x2} ${y2 - 15}`
							: `M ${x1 + 18} ${y1 + 11} Q ${(x1 + x2) / 2} ${(y1 + y2) / 2} ${x2 - 18} ${y2 - 11}`;

					return (
						<g opacity={connectorDraw}>
							<path
								d={pathD}
								fill="none"
								stroke={tone.fg}
								strokeWidth={2}
								strokeOpacity={0.8}
								strokeDasharray={isHorizontal ? "5 4" : undefined}
								pathLength={100}
								strokeDashoffset={100 * (1 - connectorDraw)}
							/>
							{!isHorizontal && (
								<circle
									cx={x1 === x2 ? x2 : x2 - 18}
									cy={x1 === x2 ? y2 - 15 : y2 - 11}
									r={3.5}
									fill={tone.fg}
								/>
							)}
						</g>
					);
				})()}
			</svg>

			{/* 浮动复制移动 + 加 X 运算胶囊层 */}
			{calcOverlay && calcOverlay.opacity > 0.01 && (
				<div
					style={{
						position: "absolute",
						top: 12,
						left: 24,
						width: 1152,
						height: 316,
						pointerEvents: "none",
						zIndex: 6,
					}}
				>
					<div
						style={{
							position: "absolute",
							left: calcOverlay.x,
							top: calcOverlay.y,
							transform: `translate(-50%, -50%) scale(${calcOverlay.scale})`,
							opacity: calcOverlay.opacity,
							padding: "3px 11px",
							borderRadius: 999,
							backgroundColor: IRIS.bgCard,
							border: `1.8px solid ${calcOverlay.tone.fg}`,
							boxShadow: `0 0 18px ${calcOverlay.tone.bg}`,
							display: "flex",
							alignItems: "center",
							gap: 4,
							fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
							whiteSpace: "nowrap",
						}}
					>
						<span
							style={{
								fontSize: 18,
								fontWeight: 800,
								color: IRIS.text,
							}}
						>
							{calcOverlay.baseVal}
						</span>
						{calcOverlay.delta > 0 && calcOverlay.plusT > 0.01 && (
							<span
								style={{
									opacity: calcOverlay.plusT,
									transform: `translateY(${interpolate(calcOverlay.plusT, [0, 1], [6, 0])}px)`,
									fontSize: 14,
									fontWeight: 800,
									color: calcOverlay.tone.fg,
									backgroundColor: calcOverlay.tone.bg,
									padding: "1px 6px",
									borderRadius: 999,
								}}
							>
								+{calcOverlay.delta}
							</span>
						)}
					</div>
				</div>
			)}

			{/* 顶部双箭头留白区 */}
			<div style={{ height: 60 }} />

			{/* 位序与字符行 */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "184px repeat(8, 113px)",
					gap: 8,
					alignItems: "center",
				}}
			>
				<div style={{ paddingLeft: 4 }}>
					<div style={{ fontSize: 14, fontWeight: 800, color: IRIS.text }}>
						位序 j / 字符 P[j]
					</div>
					<div style={{ fontSize: 11.5, color: IRIS.textDim }}>
						括号内为 0 下标
					</div>
				</div>

				{PATTERN.map((ch, idx) => {
					const j = idx + 1;
					const isArrow2 = step.arrow2Col === j;
					const isArrow1 = step.arrow1Col === j;
					const inPrefix =
						step.prefixRange !== undefined &&
						j >= step.prefixRange[0] &&
						j <= step.prefixRange[1];
					const inSuffix =
						step.suffixRange !== undefined &&
						j >= step.suffixRange[0] &&
						j <= step.suffixRange[1];

					let borderColor: string = IRIS.border;
					let boxBg: string = IRIS.bgCard;
					if (isArrow2) {
						borderColor = IRIS.irisBright;
						boxBg = "rgba(110, 106, 222, 0.24)";
					} else if (isArrow1) {
						borderColor = rel.fg;
						boxBg = rel.bg;
					} else if (inPrefix || inSuffix) {
						borderColor = IRIS.irisSoft;
						boxBg = "rgba(167, 139, 250, 0.13)";
					}

					const charScale = isArrow2
						? interpolate(stepSpring, [0, 1], [1, 1.04], {
								extrapolateLeft: "clamp",
								extrapolateRight: "clamp",
							})
						: 1;

					return (
						<div
							key={j}
							style={{
								height: 60,
								borderRadius: 12,
								border: `1.8px solid ${borderColor}`,
								backgroundColor: boxBg,
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								gap: 1,
								scale: String(charScale),
							}}
						>
							<span
								style={{
									fontSize: 11,
									fontWeight: 700,
									color: isArrow2 ? IRIS.irisBright : IRIS.textMuted,
									fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
								}}
							>
								{j} <span style={{ color: IRIS.textDim }}>({idx})</span>
							</span>
							<span
								style={{
									fontSize: 25,
									fontWeight: 900,
									lineHeight: 1.05,
									color: isArrow1 ? rel.fg : IRIS.text,
									fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
								}}
							>
								{ch}
							</span>
							{(inPrefix || inSuffix) && (
								<span
									style={{
										fontSize: 10,
										fontWeight: 700,
										color: inPrefix ? IRIS.irisSoft : IRIS.cyan,
									}}
								>
									{inPrefix ? "前缀" : "后缀"}
								</span>
							)}
						</div>
					);
				})}
			</div>

			{/* 4 行手算数值：紧凑无框网格 */}
			<div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
				{rows.map((row, rowIdx) => {
					const isActivePhase =
						(step.phase === "pm" && row.key === "pm") ||
						(step.phase === "next0" && row.key === "next0") ||
						(step.phase === "next1" && row.key === "next1") ||
						(step.phase === "nextval" && row.key === "nextval");

					return (
						<div
							key={row.key}
							style={{
								height: 40,
								display: "grid",
								gridTemplateColumns: "184px repeat(8, 113px)",
								gap: 8,
								alignItems: "center",
								borderRadius: 10,
								backgroundColor: isActivePhase
									? "rgba(110, 106, 222, 0.11)"
									: "transparent",
								borderBottom:
									rowIdx < rows.length - 1
										? "1px solid rgba(165, 180, 252, 0.08)"
										: "none",
							}}
						>
							<div
								style={{
									paddingLeft: 8,
									borderLeft: `3px solid ${isActivePhase ? row.accent : "transparent"}`,
								}}
							>
								<div
									style={{
										fontSize: 14,
										fontWeight: 800,
										color: isActivePhase ? row.accent : IRIS.text,
									}}
								>
									{row.label}
								</div>
								<div style={{ fontSize: 11, color: IRIS.textDim }}>
									{row.subLabel}
								</div>
							</div>

							{row.values.map((val, idx) => {
								const j = idx + 1;
								const alreadyShown = j <= row.prevRevealedCount;
								const newlyShown =
									j > row.prevRevealedCount && j <= row.revealedCount;
								const isTargetCell =
									step.targetCell?.row === row.key && step.targetCell?.col === j;
								const sourceInfo = step.sourceCells?.find(
									(s) => s.row === row.key && s.col === j,
								);

								const digitOpacity = alreadyShown
									? 1
									: newlyShown
										? finalDigitFade
										: 0;
								const digitShiftY = newlyShown
									? interpolate(finalDigitFade, [0, 1], [6, 0], {
											extrapolateLeft: "clamp",
											extrapolateRight: "clamp",
										})
									: 0;
								const digitScale = newlyShown
									? interpolate(finalDigitFade, [0, 0.65, 1], [1.14, 1.04, 1], {
											extrapolateLeft: "clamp",
											extrapolateRight: "clamp",
										})
									: 1;

								const newHaloOpacity = newlyShown
									? interpolate(finalDigitFade, [0, 0.35, 1], [0, 0.9, 0.3], {
											extrapolateLeft: "clamp",
											extrapolateRight: "clamp",
										})
									: 0;

								const srcTone = sourceInfo
									? getToneColors(sourceInfo.tone)
									: undefined;

								const isDroppedEndPm =
									step.phase === "next0" && row.key === "pm" && j === 8;

								const showWaitingPlaceholder =
									isTargetCell &&
									digitOpacity <= 0.02 &&
									!(calcOverlay && calcOverlay.opacity > 0.15 && rawActionProgress > 0.25);

								return (
									<div
										key={j}
										style={{
											height: 36,
											display: "flex",
											alignItems: "center",
											justifyContent: "center",
											position: "relative",
											opacity: isDroppedEndPm ? 0.35 : 1,
										}}
									>
										{sourceInfo && srcTone && (
											<div
												style={{
													position: "absolute",
													inset: "3px 6px",
													borderRadius: 999,
													backgroundColor: srcTone.bg,
													border: `1.5px solid ${srcTone.fg}`,
													opacity: interpolate(stepSpring, [0, 1], [0.2, 1], {
														extrapolateLeft: "clamp",
														extrapolateRight: "clamp",
													}),
												}}
											/>
										)}

										{isTargetCell && digitOpacity < 0.08 && (
											<div
												style={{
													position: "absolute",
													inset: "3px 18px",
													borderRadius: 999,
													border: `1.5px dashed ${row.accent}`,
													backgroundColor: "rgba(110, 106, 222, 0.08)",
													opacity: interpolate(
														pauseProgress,
														[0, 0.5, 1],
														[0.45, 0.95, 0.75],
													),
												}}
											/>
										)}

										{newlyShown && newHaloOpacity > 0.02 && (
											<div
												style={{
													position: "absolute",
													inset: "2px 14px",
													borderRadius: 999,
													backgroundColor: IRIS.irisGlow,
													border: `1.5px solid ${row.accent}`,
													opacity: newHaloOpacity,
												}}
											/>
										)}

										{digitOpacity > 0.02 ? (
											<span
												style={{
													position: "relative",
													zIndex: 1,
													fontFamily:
														"'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: 21,
													fontWeight: newlyShown || sourceInfo ? 800 : 700,
													color: sourceInfo
														? srcTone?.fg
														: newlyShown
															? row.accent
															: IRIS.text,
													opacity: digitOpacity,
													translate: `0px ${digitShiftY}px`,
													scale: String(digitScale),
												}}
											>
												{val}
											</span>
										) : (
											<span
												style={{
													fontSize: 15,
													color: isTargetCell ? row.accent : IRIS.textDim,
													opacity: showWaitingPlaceholder ? 0.9 : 0.22,
													fontWeight: isTargetCell ? 700 : 400,
												}}
											>
												{showWaitingPlaceholder ? "?" : "·"}
											</span>
										)}

										{sourceInfo && srcTone && (
											<span
												style={{
													position: "relative",
													zIndex: 2,
													marginLeft: 5,
													fontSize: 10,
													fontWeight: 700,
													color: srcTone.fg,
													whiteSpace: "nowrap",
												}}
											>
												{sourceInfo.tag}
											</span>
										)}
									</div>
								);
							})}
						</div>
					);
				})}
			</div>
		</div>
	);
};

export default function KmpHandCalcLesson({
	lessonTitle = "KMP 数组手算全流程（PM · 两种 next · nextval）",
}: KmpHandCalcLessonProps) {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	const { steps, totalFrames } = React.useMemo(() => buildTimeline(fps), [fps]);

	let stepIndex = steps.length - 1;
	for (let i = 0; i < steps.length; i++) {
		if (frame < steps[i].endFrame) {
			stepIndex = i;
			break;
		}
	}

	const currentStep = steps[stepIndex];
	const prevStep = stepIndex > 0 ? steps[stepIndex - 1] : undefined;
	const isInPause = frame < currentStep.actionStartFrame;

	const stepSpring = spring({
		frame: Math.max(0, frame - currentStep.startFrame),
		fps,
		config: { damping: 18, stiffness: 150, mass: 0.7 },
	});

	const pauseProgress = interpolate(
		frame,
		[currentStep.startFrame, currentStep.actionStartFrame],
		[0, 1],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		},
	);

	const rawActionProgress = interpolate(
		frame,
		[currentStep.actionStartFrame, currentStep.endFrame],
		[0, 1],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		},
	);

	return (
		<AbsoluteFill
			style={{
				backgroundColor: IRIS.bg,
				color: IRIS.text,
				fontFamily:
					"'Roboto', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
				padding: "22px 40px 18px",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				backgroundImage: `
					radial-gradient(circle at 14% 12%, rgba(110, 106, 222, 0.20) 0%, transparent 42%),
					radial-gradient(circle at 86% 88%, rgba(139, 92, 246, 0.16) 0%, transparent 46%),
					radial-gradient(rgba(165, 180, 252, 0.08) 1.2px, transparent 1.2px)
				`,
				backgroundSize: "100% 100%, 100% 100%, 26px 26px",
			}}
		>
			<HeaderBar
				lessonTitle={lessonTitle}
				currentStep={currentStep}
				totalFrames={totalFrames}
			/>

			<ExplanationBanner
				step={currentStep}
				isInPause={isInPause}
				rawActionProgress={rawActionProgress}
				stepSpring={stepSpring}
			/>

			<HandCalcTable
				step={currentStep}
				prevStep={prevStep}
				isInPause={isInPause}
				rawActionProgress={rawActionProgress}
				stepSpring={stepSpring}
				pauseProgress={pauseProgress}
			/>

			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					fontSize: 12.5,
					color: IRIS.textDim,
				}}
			>
				<span>
					公式速记：next₁[j] = PM[j-1] + 1　｜　nextval[j] = (P[j]==P[k]) ? nextval[k] : k
				</span>
				<span style={{ color: IRIS.irisSoft, fontWeight: 600 }}>
					Iris Dark · 408 KMP Hand-Calc
				</span>
			</div>
		</AbsoluteFill>
	);
}
