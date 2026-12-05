import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface KmpMatchLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

const MAIN_STR = ["c", "a", "c", "a", "a", "b", "c", "a", "a", "a", "a", "b", "c", "a", "a", "a", "b"] as const;
const PATTERN = ["a", "a", "b", "c", "a", "a", "a", "b"] as const;
// 1-based tables (index 0 unused -> access by 1..8)
const NEXT1 = [0, 0, 1, 2, 1, 1, 2, 3, 3] as const;
const NEXTVAL1 = [0, 0, 0, 2, 1, 0, 0, 3, 2] as const;
// 0-based counterparts (for index j0 = 0..7)
const NEXT0 = [-1, 0, 1, 0, 0, 1, 2, 2] as const;
const NEXTVAL0 = [-1, -1, 1, 0, -1, -1, 2, 1] as const;

const IRIS = {
	bg: "#FFFFFF",
	bgCard: "#FAFAFC",
	bgSubtle: "rgba(139, 124, 246, 0.05)",
	border: "rgba(0, 0, 0, 0.08)",
	borderStrong: "rgba(139, 124, 246, 0.42)",
	iris: "#7C6AE6",
	irisBright: "#8B7CF6",
	irisSoft: "#9587F2",
	irisGlow: "rgba(139, 124, 246, 0.08)",
	text: "#1F2328",
	textMuted: "#525866",
	textDim: "#8C93A0",
	cyan: "#0284C7",
	cyanSoft: "rgba(2, 132, 199, 0.08)",
	mint: "#059669",
	mintSoft: "rgba(5, 150, 105, 0.08)",
	rose: "#E11D48",
	roseSoft: "rgba(225, 29, 72, 0.08)",
	amber: "#D97706",
	amberSoft: "rgba(217, 119, 6, 0.1)",
} as const;

type PhaseKind = "intro" | "next1" | "nextval" | "summary";
type ToneKind = "iris" | "cyan" | "mint" | "rose" | "amber";
type BranchKind = "match" | "boundary" | "fallback" | "redundant" | "accelerate" | "success" | "rule";

interface PointerSnap {
	i: number;
	j: number; // 0 represents j===0 boundary transition
	alignStart: number; // 1-based S column under P[1]
	cmpCount: number;
	matchedStart?: number; // matched prefix start in S
	matchedEnd?: number; // matched prefix end in S
}

interface MatchStepSpec {
	id: string;
	phase: PhaseKind;
	chapterTitle: string;
	badge: string;
	pauseSec: number;
	actionSec: number;
	holdSec: number;
	tone: ToneKind;
	branch: BranchKind;
	activeTable: "both" | "next1" | "nextval";
	lookupRow?: number; // 1-based j highlighted in right reference table
	headline: string;
	reason: string;
	ruleFormula: string;
	codeActive: "init" | "match" | "boundary" | "fallback" | "done";
	before: PointerSnap;
	after: PointerSnap;
	/** Optional char-by-char rapid match span inside action phase */
	scanSpan?: { fromI: number; fromJ: number; count: number; fromCmp: number };
	slideDelta?: number;
	compareNoteTitle: string;
	compareNoteBody: string;
	prefixProof?: string;
}

const RAW_STEPS: MatchStepSpec[] = [
	{
		id: "intro",
		phase: "intro",
		chapterTitle: "01 题干与双表",
		badge: "已知 next₁ / nextval₁ 如何匹配？",
		pauseSec: 1.5,
		actionSec: 1.8,
		holdSec: 1.2,
		tone: "iris",
		branch: "rule",
		activeTable: "both",
		headline: "已有 next₁ 与 nextval₁ 后：主串指针 i 永不回溯，失配时只靠数组滑移模式串 P",
		reason: "沿用上一节 P = \"aabcaaab\" 的结果，在主串 S（共 17 位）上完整对照「next₁ 基础匹配」与「nextval₁ 加速直达」，同时打通 0/1 起点。",
		ruleFormula: "匹配规则：若 j=0 或 S[i]==P[j] → i++, j++；否则 i 不变，j ← next[j]（或 nextval[j]）",
		codeActive: "init",
		before: { i: 1, j: 1, alignStart: 1, cmpCount: 0 },
		after: { i: 1, j: 1, alignStart: 1, cmpCount: 0 },
		compareNoteTitle: "核心不变量：主串 i 只增不减",
		compareNoteBody: "朴素 BF 算法失配后需把 i 退回起点 +1（本串需 30 次比对）；KMP 直接利用已匹配的真前缀滑动 P，i 原地等待。",
		prefixProof: "右侧已列出 1 起点与 0 起点完整对照表，琥珀色 j=1 为固定记忆位。",
	},
	// ================= Chapter 2: next1 =================
	{
		id: "n1-s1",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第1步 · j=1 边界 0",
		pauseSec: 1.4,
		actionSec: 1.6,
		holdSec: 0.9,
		tone: "cyan",
		branch: "boundary",
		activeTable: "next1",
		lookupRow: 1,
		headline: "i=1, j=1 失配（S[1]='c' ≠ P[1]='a'）：查 next₁[1]=0，触发双指针同步 +1",
		reason: "首位失配后查表得 next₁[1] = 0（0 起点对应 next₀[0] = -1）。当 j 退到 0 时，执行 i++, j++，模式串整段右移 1 格。",
		ruleFormula: "S[1]='c' ≠ P[1]='a'  ⇒  j ← next₁[1]=0  ⇒  触发 i++(2), j++(1)",
		codeActive: "boundary",
		before: { i: 1, j: 1, alignStart: 1, cmpCount: 0 },
		after: { i: 2, j: 1, alignStart: 2, cmpCount: 1 },
		slideDelta: 1,
		compareNoteTitle: "第 1 次比较：首位边界处理",
		compareNoteBody: "j=0 是 KMP 的哨兵信号：表示第 1 个字符就不匹配，S[1] 已彻底淘汰，i 和 j 必须同时前进 1 位。",
		prefixProof: "模式串 P[1..8] 向右整体平移 1 列，对齐 S[2] 重新开始。",
	},
	{
		id: "n1-s2",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第2步 · 字符命中",
		pauseSec: 1.0,
		actionSec: 1.0,
		holdSec: 0.6,
		tone: "mint",
		branch: "match",
		activeTable: "next1",
		headline: "i=2, j=1 匹配成功（S[2]='a' == P[1]='a'）：进入匹配分支，i++, j++",
		reason: "两指针当前所指字符相等，主串与模式串指针同时右移一位，对齐基准列保持在第 2 列不变。",
		ruleFormula: "S[2]='a' == P[1]='a'  ⇒  i++(3), j++(2)（P 不滑动）",
		codeActive: "match",
		before: { i: 2, j: 1, alignStart: 2, cmpCount: 1 },
		after: { i: 3, j: 2, alignStart: 2, cmpCount: 2, matchedStart: 2, matchedEnd: 2 },
		compareNoteTitle: "第 2 次比较：命中推进",
		compareNoteBody: "字符相等时只做 i++、j++，对齐起点 alignStart=2 保持不动。",
		prefixProof: "已匹配前缀：S[2] = P[1] = 'a'（长度 1）。",
	},
	{
		id: "n1-s3",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第3步 · 无效回退①",
		pauseSec: 1.5,
		actionSec: 1.7,
		holdSec: 1.0,
		tone: "amber",
		branch: "redundant",
		activeTable: "next1",
		lookupRow: 2,
		headline: "i=3, j=2 失配（S[3]='c' ≠ P[2]='a'）：next₁[2]=1 让 j 退到 1（i=3 原地不动）",
		reason: "查 next₁[2]=1，于是 P 右滑 1 格让 P[1] 对准 S[3]。注意隐患：P[2]='a' 刚失败，next₁ 又拿同样是 'a' 的 P[1] 来试！",
		ruleFormula: "S[3]='c' ≠ P[2]='a'  ⇒  i=3 不变，j ← next₁[2]=1（即将做无效对比）",
		codeActive: "fallback",
		before: { i: 3, j: 2, alignStart: 2, cmpCount: 2, matchedStart: 2, matchedEnd: 2 },
		after: { i: 3, j: 1, alignStart: 3, cmpCount: 3 },
		slideDelta: 1,
		compareNoteTitle: "第 3 次比较：next₁ 产生冗余停顿",
		compareNoteBody: "我们已知道 S[3] ≠ 'a'，但未优化的 next₁[2]=1 仍会把 P[1]='a' 移过来再白白比一次。",
		prefixProof: "右移 j - next₁[2] = 2 - 1 = 1 格，下一拍将体现冗余比较。",
	},
	{
		id: "n1-s4",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第4步 · 冗余二次失配",
		pauseSec: 1.4,
		actionSec: 1.6,
		holdSec: 0.9,
		tone: "rose",
		branch: "redundant",
		activeTable: "next1",
		lookupRow: 1,
		headline: "果真再次失配！S[3]='c' ≠ P[1]='a' → 查 next₁[1]=0，才终于跳到 i=4, j=1",
		reason: "这第 4 次对比完全多余！若改用 nextval₁[2]=0，上一步就能直接跨 2 格到 i=4, j=1。",
		ruleFormula: "S[3]='c' ≠ P[1]='a'（冗余！）⇒ j ← next₁[1]=0 ⇒ i++(4), j++(1)",
		codeActive: "boundary",
		before: { i: 3, j: 1, alignStart: 3, cmpCount: 3 },
		after: { i: 4, j: 1, alignStart: 4, cmpCount: 4 },
		slideDelta: 1,
		compareNoteTitle: "第 4 次比较：这就是 nextval 要消掉的坑",
		compareNoteBody: "记住这里！第 3 节切换到 nextval₁ 后，第 3~4 步会直接合二为一，省下这 1 次无用对比。",
		prefixProof: "P 从第 3 列再滑到第 4 列，对准 S[4]='a'。",
	},
	{
		id: "n1-s5",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第5~11步 · 连续7位命中",
		pauseSec: 1.0,
		actionSec: 2.3,
		holdSec: 0.8,
		tone: "mint",
		branch: "match",
		activeTable: "next1",
		headline: "连续匹配 S[4..10] 与 P[1..7]（\"aabcaaa\" 7 位全中），推进到关键断点 i=11, j=8",
		reason: "从第 5 次比对到第 11 次比对一路相等（i: 4→11，j: 1→8），累计 7 个字符连续对上。",
		ruleFormula: "S[4..10] == P[1..7] = \"aabcaaa\"  ⇒  连续 7 次 i++, j++ 推进至 (i=11, j=8)",
		codeActive: "match",
		before: { i: 4, j: 1, alignStart: 4, cmpCount: 4 },
		after: { i: 11, j: 8, alignStart: 4, cmpCount: 11, matchedStart: 4, matchedEnd: 10 },
		scanSpan: { fromI: 4, fromJ: 1, count: 7, fromCmp: 4 },
		compareNoteTitle: "第 5~11 次比较：长前缀建立成功",
		compareNoteBody: "注意此刻已有 P[1..7] = S[4..10] 完全相等；接下来第 8 位 j=8 失配时，绝对不能退回 i=5 重扫！",
		prefixProof: "已握有 7 位公共上下文：S[9..10]=\"aa\" 正好匹配 P 末尾结构。",
	},
	{
		id: "n1-s6",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第12步 · 无效回退②",
		pauseSec: 1.6,
		actionSec: 1.8,
		holdSec: 1.1,
		tone: "amber",
		branch: "redundant",
		activeTable: "next1",
		lookupRow: 8,
		headline: "i=11, j=8 失配（S[11]='a' ≠ P[8]='b'）：i 固定 11 不回溯！next₁[8]=3 滑移 5 格",
		reason: "因为前 7 位已匹配 \"aabcaaa\"，其最长真前后缀长为 2（P[1..2]=P[6..7]=\"aa\"），所以 P 右滑 8-3=5 格让 P[3] 对准 S[11]。但 P[3] 也是 'b'！",
		ruleFormula: "S[11]='a' ≠ P[8]='b'  ⇒  i=11 不回溯！j ← next₁[8]=3（右滑 5 格）",
		codeActive: "fallback",
		before: { i: 11, j: 8, alignStart: 4, cmpCount: 11, matchedStart: 4, matchedEnd: 10 },
		after: { i: 11, j: 3, alignStart: 9, cmpCount: 12, matchedStart: 9, matchedEnd: 10 },
		slideDelta: 5,
		compareNoteTitle: "第 12 次比较：i 原地不动 + P[3]='b' 冗余停顿",
		compareNoteBody: "i 死守在 11 不动！P 直接跨过 S[4..8] 5 个字符，把 P[1..2](\"aa\") 垫在 S[9..10] 下方，可惜 next₁ 停在了 P[3]='b'。",
		prefixProof: "P[1..2]=\"aa\" 与 S[9..10]=\"aa\" 自动重合，无需重新扫描比较！",
	},
	{
		id: "n1-s7",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第13步 · 冗余撞墙再退",
		pauseSec: 1.4,
		actionSec: 1.6,
		holdSec: 0.9,
		tone: "rose",
		branch: "redundant",
		activeTable: "next1",
		lookupRow: 3,
		headline: "再次撞墙！S[11]='a' ≠ P[3]='b'（冗余第 13 次），查 next₁[3]=2 再退到 j=2",
		reason: "因为 P[8]='b' 与 P[3]='b' 字符相同，跳到 j=3 必然再次失配！最终还是查 next₁[3]=2，再向右滑 1 格使 P[2]='a' 对准 S[11]。",
		ruleFormula: "S[11]='a' ≠ P[3]='b'（冗余！）⇒ i=11 仍不动，j ← next₁[3]=2（再右滑 1 格）",
		codeActive: "fallback",
		before: { i: 11, j: 3, alignStart: 9, cmpCount: 12, matchedStart: 9, matchedEnd: 10 },
		after: { i: 11, j: 2, alignStart: 10, cmpCount: 13, matchedStart: 10, matchedEnd: 10 },
		slideDelta: 1,
		compareNoteTitle: "第 13 次比较：next₁ 第二处冗余对比",
		compareNoteBody: "第 3 节切到 nextval₁[8]=2 后，将跳过这一步直接从 j=8 一步到位滑到 j=2！",
		prefixProof: "现在 P[1]='a' 对齐 S[10]='a'，待测 P[2]='a' 对齐 S[11]='a'。",
	},
	{
		id: "n1-s8",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第14步 · 回退后命中",
		pauseSec: 1.1,
		actionSec: 1.1,
		holdSec: 0.6,
		tone: "mint",
		branch: "match",
		activeTable: "next1",
		headline: "i=11, j=2 命中！S[11]='a' == P[2]='a' → 继续推进 i=12, j=3",
		reason: "经历两次回退落到 j=2 后，S[11]='a' 终于与 P[2]='a' 相等，主串指针 i 从第 11 位正式继续前进。",
		ruleFormula: "S[11]='a' == P[2]='a'  ⇒  i++(12), j++(3)（P[1..2] 稳定站住 S[10..11]）",
		codeActive: "match",
		before: { i: 11, j: 2, alignStart: 10, cmpCount: 13, matchedStart: 10, matchedEnd: 10 },
		after: { i: 12, j: 3, alignStart: 10, cmpCount: 14, matchedStart: 10, matchedEnd: 11 },
		compareNoteTitle: "第 14 次比较：回退定位成功",
		compareNoteBody: "注意 S[10] 从未回头再读，却因为 P[1]='a' 滑过来复用而直接连成了 P[1..2] 匹配。",
		prefixProof: "当前已稳固匹配：S[10..11] = P[1..2] = \"aa\"。",
	},
	{
		id: "n1-s9",
		phase: "next1",
		chapterTitle: "02 next₁ 完整匹配",
		badge: "next₁ 第15~20步 · 匹配成功",
		pauseSec: 1.0,
		actionSec: 2.0,
		holdSec: 1.2,
		tone: "mint",
		branch: "success",
		activeTable: "next1",
		headline: "连续匹配 S[12..17] 与 P[3..8]（\"bcaaab\"），j=9 > 8 匹配完成！next₁ 共比较 20 次",
		reason: "一路命中到 S[17]='b' == P[8]='b' 后执行 i++(18), j++(9)。因 j > m(8) 跳出循环，起始位置 = i - m = 18 - 8 = 10。",
		ruleFormula: "结束条件：j=9 > 8 ⇒ 成功！起始位 = i - m = 18 - 8 = 10（next₁ 累计 20 次比对）",
		codeActive: "done",
		before: { i: 12, j: 3, alignStart: 10, cmpCount: 14, matchedStart: 10, matchedEnd: 11 },
		after: { i: 18, j: 9, alignStart: 10, cmpCount: 20, matchedStart: 10, matchedEnd: 17 },
		scanSpan: { fromI: 12, fromJ: 3, count: 6, fromCmp: 14 },
		compareNoteTitle: "next₁ 成绩单：20 次字符对比",
		compareNoteBody: "全流程一次主串回溯都没有，但在第 4 次（j=1）与第 13 次（j=3）各浪费了 1 次必然失败的对比。",
		prefixProof: "下面切换 nextval₁ 演示如何把 20 次压减到 18 次！",
	},
	// ================= Chapter 3: nextval1 =================
	{
		id: "nv-s1",
		phase: "nextval",
		chapterTitle: "03 nextval 加速直达",
		badge: "nextval 第1步 · j=1 边界 0",
		pauseSec: 1.1,
		actionSec: 1.3,
		holdSec: 0.5,
		tone: "cyan",
		branch: "boundary",
		activeTable: "nextval",
		lookupRow: 1,
		headline: "换用 nextval₁ 出发：i=1, j=1 失配查 nextval₁[1]=0，触发 i++(2), j++(1)",
		reason: "首位规则与 next₁ 相同：S[1]='c' ≠ P[1]='a'，j 落到 0 后主串与模式串同步右移 1 列。",
		ruleFormula: "cmp#1: S[1]='c' ≠ P[1]='a'  ⇒  j ← nextval₁[1]=0  ⇒  i++(2), j++(1)",
		codeActive: "boundary",
		before: { i: 1, j: 1, alignStart: 1, cmpCount: 0 },
		after: { i: 2, j: 1, alignStart: 2, cmpCount: 1 },
		slideDelta: 1,
		compareNoteTitle: "nextval 第 1 次比较：首位边界",
		compareNoteBody: "模式串滑移对齐 S[2]，下一步单独验证 S[2] 与 P[1]。",
		prefixProof: "对齐列进入第 2 列（i=2, j=1）。",
	},
	{
		id: "nv-s1b",
		phase: "nextval",
		chapterTitle: "03 nextval 加速直达",
		badge: "nextval 第2步 · 字符命中",
		pauseSec: 0.9,
		actionSec: 1.0,
		holdSec: 0.5,
		tone: "mint",
		branch: "match",
		activeTable: "nextval",
		headline: "i=2, j=1 匹配成功（S[2]='a' == P[1]='a'）：推进至 i=3, j=2",
		reason: "S[2] 与 P[1] 相等，i、j 同时 +1，进入下一位对比 (i=3, j=2)。",
		ruleFormula: "cmp#2: S[2]='a' == P[1]='a'  ⇒  i++(3), j++(2)",
		codeActive: "match",
		before: { i: 2, j: 1, alignStart: 2, cmpCount: 1 },
		after: { i: 3, j: 2, alignStart: 2, cmpCount: 2, matchedStart: 2, matchedEnd: 2 },
		compareNoteTitle: "nextval 第 2 次比较：即将进入加速点",
		compareNoteBody: "马上来到第 1 个加速现场（i=3, j=2）：注意看 nextval₁[2]=0 如何一步跨过无效对比！",
		prefixProof: "已匹配前缀：S[2]='a'，即将对比 S[3]='c' 与 P[2]='a'。",
	},
	{
		id: "nv-s2",
		phase: "nextval",
		chapterTitle: "03 nextval 加速直达",
		badge: "nextval 加速① · 一步跨 2 格",
		pauseSec: 1.5,
		actionSec: 1.8,
		holdSec: 1.1,
		tone: "mint",
		branch: "accelerate",
		activeTable: "nextval",
		lookupRow: 2,
		headline: "加速①！i=3, j=2 失配查 nextval₁[2]=0：一步直接跨 2 格到 i=4, j=1（省 1 次对比）",
		reason: "由于求表时已发现 P[2]='a' == P[1]='a'，nextval₁[2] 提前继承了 0！遇到 S[3]='c'≠'a' 直接淘汰 P[1]，连滑 2 列！",
		ruleFormula: "S[3]='c' ≠ P[2]='a'  ⇒  j ← nextval₁[2]=0  ⇒  一步到位 i++(4), j++(1)！",
		codeActive: "boundary",
		before: { i: 3, j: 2, alignStart: 2, cmpCount: 2, matchedStart: 2, matchedEnd: 2 },
		after: { i: 4, j: 1, alignStart: 4, cmpCount: 3 },
		slideDelta: 2,
		compareNoteTitle: "节省第 1 次冗余比较（next₁: 4 次 vs nextval₁: 3 次）",
		compareNoteBody: "next₁ 走到这花了 4 次比较，nextval₁ 仅用 3 次！直接跳过 alignStart=3。",
		prefixProof: "右滑 (2 - 0) = 2 格，P[1] 直接越过已证失配的 S[3]='c' 落到 S[4]。",
	},
	{
		id: "nv-s3",
		phase: "nextval",
		chapterTitle: "03 nextval 加速直达",
		badge: "nextval 第4~10步 · 7位命中",
		pauseSec: 1.0,
		actionSec: 2.0,
		holdSec: 0.7,
		tone: "mint",
		branch: "match",
		activeTable: "nextval",
		headline: "连续命中 S[4..10] 与 P[1..7]（\"aabcaaa\"），仅用 10 次比对抵达 (i=11, j=8)",
		reason: "同一段长前缀匹配，因为前面省下 1 次比较，此时 nextval₁ 只累计了 10 次比较（next₁ 到达此处需 11 次）。",
		ruleFormula: "S[4..10] == P[1..7]  ⇒  推进至 i=11, j=8（当前累计 10 次比对）",
		codeActive: "match",
		before: { i: 4, j: 1, alignStart: 4, cmpCount: 3 },
		after: { i: 11, j: 8, alignStart: 4, cmpCount: 10, matchedStart: 4, matchedEnd: 10 },
		scanSpan: { fromI: 4, fromJ: 1, count: 7, fromCmp: 3 },
		compareNoteTitle: "进度领先：累计 10 次 vs next₁ 11 次",
		compareNoteBody: "马上来到第 2 个高能加速点：j=8 遇到 S[11]='a' ≠ P[8]='b'！",
		prefixProof: "查右表第 8 行：next₁[8]=3，但 nextval₁[8]=2！",
	},
	{
		id: "nv-s4",
		phase: "nextval",
		chapterTitle: "03 nextval 加速直达",
		badge: "nextval 加速② · 直滑 6 格到 j=2",
		pauseSec: 1.6,
		actionSec: 1.8,
		holdSec: 1.1,
		tone: "iris",
		branch: "accelerate",
		activeTable: "nextval",
		lookupRow: 8,
		headline: "加速②！i=11, j=8 失配查 nextval₁[8]=2：跳过 P[3]='b'，P 一次直滑 6 格对准 j=2！",
		reason: "因为 P[8]='b' 与 next₁[8]=3 所指的 P[3]='b' 相同，nextval₁[8] 直接取了 2！i=11 纹丝不动，模式串一步跨 6 列让 P[2]='a' 对上 S[11]='a'！",
		ruleFormula: "S[11]='a' ≠ P[8]='b'  ⇒  i=11 不动，j ← nextval₁[8]=2（一步跳过 j=3！）",
		codeActive: "fallback",
		before: { i: 11, j: 8, alignStart: 4, cmpCount: 10, matchedStart: 4, matchedEnd: 10 },
		after: { i: 11, j: 2, alignStart: 10, cmpCount: 11, matchedStart: 10, matchedEnd: 10 },
		slideDelta: 6,
		compareNoteTitle: "再省 1 次冗余比较！一步跨 6 列",
		compareNoteBody: "next₁ 必须先滑 5 格在 j=3 撞一次墙再滑 1 格；nextval₁ 一步直达 alignStart=10，累计节省第 2 次比对！",
		prefixProof: "S[10]='a' 自动匹配 P[1]='a'，下一步立即用 P[2]='a' 测 S[11]='a'。",
	},
	{
		id: "nv-s5",
		phase: "nextval",
		chapterTitle: "03 nextval 加速直达",
		badge: "nextval 第12~18步 · 全胜收官",
		pauseSec: 1.1,
		actionSec: 2.0,
		holdSec: 1.2,
		tone: "mint",
		branch: "success",
		activeTable: "nextval",
		headline: "S[11..17] 连续 7 位全中至 j=9 > 8！nextval₁ 全程仅 18 次比较完成匹配（起始位 10）",
		reason: "从第 12 次比对 S[11]==P[2] 一路命中至 S[17]==P[8]，最终 i=18, j=9 > 8 匹配成功，比 next₁ 少 2 次比对、比 BF 少 12 次！",
		ruleFormula: "匹配成功：i=18, j=9 > 8  ⇒  起始位置 = i - m = 18 - 8 = 10（仅 18 次比较！）",
		codeActive: "done",
		before: { i: 11, j: 2, alignStart: 10, cmpCount: 11, matchedStart: 10, matchedEnd: 10 },
		after: { i: 18, j: 9, alignStart: 10, cmpCount: 18, matchedStart: 10, matchedEnd: 17 },
		scanSpan: { fromI: 11, fromJ: 2, count: 7, fromCmp: 11 },
		compareNoteTitle: "战绩对比：nextval(18) < next(20) < BF(30)",
		compareNoteBody: "模式串越长、重复前缀越多，nextval 消除连续同字符回退的加速收益越明显！",
		prefixProof: "最后对比 408「1 起点」与代码「0 起点」循环的精确写法差异。",
	},
	// ================= Chapter 4: Summary =================
	{
		id: "summary",
		phase: "summary",
		chapterTitle: "04 0/1起点对照与总结",
		badge: "考场 1起点 vs 代码 0起点",
		pauseSec: 1.4,
		actionSec: 1.8,
		holdSec: 1.8,
		tone: "iris",
		branch: "rule",
		activeTable: "both",
		headline: "一表打通全部 KMP 匹配考法：0/1 起点循环等价公式 · 起始下标 · 效率实测总览",
		reason: "做选择题看清楚题干下标从 0 还是 1 开始！两种写法只是全体下标与数组值统一平移 1，逻辑完全等价。",
		ruleFormula: "1起点(j=0退边界)：return i - m (18-8=10)　｜　0起点(j=-1退边界)：return i - P.length (17-8=9)",
		codeActive: "done",
		before: { i: 18, j: 9, alignStart: 10, cmpCount: 18, matchedStart: 10, matchedEnd: 17 },
		after: { i: 18, j: 9, alignStart: 10, cmpCount: 18, matchedStart: 10, matchedEnd: 17 },
		compareNoteTitle: "408 考场匹配三大铁律",
		compareNoteBody: "① 主串 i 永不回退；② j 落到哨兵(0或-1)才同时 i++,j++；③ 用 nextval 绝对不会错且永远不少于 next 的效率。",
		prefixProof: "S[10..17]（0基下标 9..16）成功命中 \"aabcaaab\"！",
	},
];

interface BuiltStep extends MatchStepSpec {
	startFrame: number;
	actionStartFrame: number;
	actionEndFrame: number;
	endFrame: number;
}

export function buildTimeline(fps: number): {
	steps: BuiltStep[];
	totalFrames: number;
	chapters: Array<{ label: string; frame: number }>;
} {
	const steps: BuiltStep[] = [];
	const chapters: Array<{ label: string; frame: number }> = [];
	let cursor = 0;
	let lastPhase = "";

	for (const raw of RAW_STEPS) {
		if (raw.phase !== lastPhase) {
			chapters.push({ label: raw.chapterTitle, frame: cursor });
			lastPhase = raw.phase;
		}
		const pauseFrames = Math.round(raw.pauseSec * fps);
		const actionFrames = Math.round(raw.actionSec * fps);
		const holdFrames = Math.round(raw.holdSec * fps);
		const startFrame = cursor;
		const actionStartFrame = startFrame + pauseFrames;
		const actionEndFrame = actionStartFrame + actionFrames;
		const endFrame = actionEndFrame + holdFrames;
		steps.push({ ...raw, startFrame, actionStartFrame, actionEndFrame, endFrame });
		cursor = endFrame;
	}
	return { steps, totalFrames: cursor, chapters };
}

function getTone(tone: ToneKind) {
	switch (tone) {
		case "cyan":
			return { fg: IRIS.cyan, bg: IRIS.cyanSoft };
		case "mint":
			return { fg: IRIS.mint, bg: IRIS.mintSoft };
		case "rose":
			return { fg: IRIS.rose, bg: IRIS.roseSoft };
		case "amber":
			return { fg: IRIS.amber, bg: IRIS.amberSoft };
		default:
			return { fg: IRIS.iris, bg: IRIS.irisGlow };
	}
}

export default function KmpMatchLesson({
	lessonTitle = "KMP 模式匹配全流程（next · nextval · 0/1起点对照）",
}: KmpMatchLessonProps) {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	const { steps, totalFrames } = React.useMemo(() => buildTimeline(fps), [fps]);

	let stepIdx = steps.length - 1;
	for (let k = 0; k < steps.length; k++) {
		if (frame < steps[k].endFrame) {
			stepIdx = k;
			break;
		}
	}

	const step = steps[stepIdx];
	const isInPause = frame < step.actionStartFrame;
	const rawAction = interpolate(frame, [step.actionStartFrame, step.actionEndFrame], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const smoothT = interpolate(rawAction, [0, 1], [0, 1], {
		easing: Easing.bezier(0.22, 1, 0.36, 1),
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});
	const stepSpring = spring({
		frame: Math.max(0, frame - step.startFrame),
		fps,
		config: { damping: 18, stiffness: 150, mass: 0.7 },
	});

	const tone = getTone(step.tone);

	// Compute live interpolated/stepped pointers with synchronized alignment
	let curI = step.before.i;
	let curIPos = step.before.i;
	let curJ = step.before.j;
	let curAlignStart = step.before.alignStart;
	let curCmpCount = step.before.cmpCount;
	let curMatchedStart = step.before.matchedStart;
	let curMatchedEnd = step.before.matchedEnd;
	let showBoundaryZero = false;

	const isZeroResetStep =
		!step.scanSpan &&
		step.before.i !== step.after.i &&
		step.branch !== "match" &&
		step.branch !== "success";
	const isFixedIFallback =
		!step.scanSpan &&
		step.before.i === step.after.i &&
		step.before.j !== step.after.j;

	if (!isInPause) {
		if (step.scanSpan) {
			const doneFloat = rawAction * step.scanSpan.count;
			const completed = Math.min(step.scanSpan.count, Math.floor(doneFloat));
			curI = step.scanSpan.fromI + completed;
			curIPos = curI;
			curJ = step.scanSpan.fromJ + completed;
			curCmpCount = step.scanSpan.fromCmp + completed;
			curAlignStart = step.after.alignStart;
			curMatchedStart = step.after.matchedStart ?? step.scanSpan.fromI;
			curMatchedEnd = completed > 0 ? step.scanSpan.fromI + completed - 1 : step.before.matchedEnd;
		} else if (isZeroResetStep) {
			curCmpCount = step.after.cmpCount;
			if (rawAction < 0.32) {
				showBoundaryZero = true;
				curJ = 0;
			} else {
				const shiftT = interpolate(rawAction, [0.32, 0.9], [0, 1], {
					easing: Easing.bezier(0.22, 1, 0.36, 1),
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				});
				curAlignStart = interpolate(shiftT, [0, 1], [step.before.alignStart, step.after.alignStart]);
				curIPos = interpolate(shiftT, [0, 1], [step.before.i, step.after.i]);
				curI = step.after.i;
				curJ = step.after.j;
				curMatchedStart = step.after.matchedStart;
				curMatchedEnd = step.after.matchedEnd;
			}
		} else if (isFixedIFallback) {
			curCmpCount = step.after.cmpCount;
			if (rawAction >= 0.24) {
				const shiftT = interpolate(rawAction, [0.24, 0.9], [0, 1], {
					easing: Easing.bezier(0.22, 1, 0.36, 1),
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				});
				curI = step.before.i;
				curIPos = step.before.i;
				curJ = step.after.j;
				curAlignStart = interpolate(shiftT, [0, 1], [step.before.alignStart, step.after.alignStart]);
				curMatchedStart = step.after.matchedStart;
				curMatchedEnd = step.after.matchedEnd;
			}
		} else if (step.branch === "match") {
			curCmpCount = rawAction >= 0.14 ? step.after.cmpCount : step.before.cmpCount;
			if (rawAction < 0.42) {
				curI = step.before.i;
				curIPos = step.before.i;
				curJ = step.before.j;
				curMatchedStart = step.after.matchedStart;
				curMatchedEnd = step.after.matchedEnd;
			} else {
				const advT = interpolate(rawAction, [0.42, 0.88], [0, 1], {
					easing: Easing.bezier(0.22, 1, 0.36, 1),
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				});
				curIPos = interpolate(advT, [0, 1], [step.before.i, step.after.i]);
				curI = step.after.i;
				curJ = step.after.j;
				curMatchedStart = step.after.matchedStart;
				curMatchedEnd = step.after.matchedEnd;
			}
		}
	}

	// Highlighted column of pointer j relative to S (1..18)
	const curJColInS = curJ === 0 ? curIPos : curAlignStart + Math.max(1, curJ) - 1;
	const colWidth = 40;
	const colLeftOffset = 56;
	const colCenterX = (col1Based: number) => colLeftOffset + (col1Based - 1) * colWidth + 19;

	const headerOpacity = interpolate(frame, [0, 0.35 * fps], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	const isSlidingActive = !isInPause && Boolean(step.slideDelta) && rawAction > 0.2;
	const isSlidingMidAir =
		!isInPause &&
		((isZeroResetStep && rawAction >= 0.32 && rawAction < 0.9) ||
			(isFixedIFallback && rawAction >= 0.24 && rawAction < 0.9) ||
			(step.branch === "match" && !step.scanSpan && rawAction >= 0.42 && rawAction < 0.88));

	const pairOutOfBounds = curI > 17 || curJ > 8;
	const activeCharsEqual =
		!pairOutOfBounds && curJ >= 1 && MAIN_STR[curI - 1] === PATTERN[curJ - 1];

	// Strict ground-truth coloring for active pair (S[curI], P[curJ]) and pointers
	const pairColor = showBoundaryZero
		? { fg: IRIS.amber, bg: IRIS.amberSoft }
		: pairOutOfBounds
			? { fg: IRIS.mint, bg: IRIS.mintSoft }
			: isSlidingMidAir
				? { fg: IRIS.iris, bg: IRIS.irisGlow }
				: activeCharsEqual
					? { fg: IRIS.mint, bg: IRIS.mintSoft }
					: { fg: IRIS.rose, bg: IRIS.roseSoft };

	const isSummary = step.phase === "summary";

	return (
		<AbsoluteFill
			style={{
				backgroundColor: IRIS.bg,
				color: IRIS.text,
				userSelect: "none",
				WebkitUserSelect: "none",
				fontFamily: "'Roboto', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
				padding: "20px 44px 16px",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
			}}
		>
			{/* 1. Header Bar */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					opacity: headerOpacity,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div
						style={{
							width: 4,
							height: 30,
							borderRadius: 99,
							backgroundColor: IRIS.irisBright,
						}}
					/>
					<div>
						<div style={{ fontSize: 22, fontWeight: 900, letterSpacing: -0.3, color: IRIS.text }}>
							{lessonTitle}
						</div>
						<div style={{ fontSize: 12.5, color: IRIS.textDim, marginTop: 1 }}>
							408 数据结构 · 第四章 串 · 主串 S=&quot;cacaabcaaaabcaaab&quot; (17位) · 模式 P=&quot;aabcaaab&quot; (8位)
						</div>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
					<span
						style={{
							padding: "3px 10px",
							borderRadius: 999,
							backgroundColor: IRIS.irisGlow,
							border: `1px solid ${IRIS.borderStrong}`,
							fontSize: 12,
							fontWeight: 800,
							color: IRIS.iris,
						}}
					>
						{step.chapterTitle}
					</span>
					<span
						style={{
							fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
							fontSize: 12,
							color: IRIS.textDim,
						}}
					>
						{Math.min(frame, totalFrames)}/{totalFrames}f
					</span>
				</div>
			</div>

			{/* 2. Explanation Banner */}
			<div
				style={{
					borderRadius: 12,
					border: `1px solid ${IRIS.border}`,
					borderLeft: `4px solid ${tone.fg}`,
					backgroundColor: IRIS.bgCard,
					padding: "10px 16px",
					display: "flex",
					flexDirection: "column",
					gap: 4,
				}}
			>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
					<div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
						<span
							style={{
								padding: "2px 9px",
								borderRadius: 999,
								backgroundColor: tone.bg,
								color: tone.fg,
								fontSize: 11.5,
								fontWeight: 800,
								whiteSpace: "nowrap",
							}}
						>
							{step.badge}
						</span>
						<span
							style={{
								fontSize: 15.5,
								fontWeight: 800,
								color: IRIS.text,
								whiteSpace: "nowrap",
								overflow: "hidden",
								textOverflow: "ellipsis",
							}}
						>
							{step.headline}
						</span>
					</div>

					<span
						style={{
							fontSize: 11.5,
							fontWeight: 700,
							color: isInPause ? IRIS.iris : tone.fg,
							whiteSpace: "nowrap",
						}}
					>
						{isInPause ? "先判位置 · 思考中" : `● ${step.activeTable === "next1" ? "next₁ 演示" : step.activeTable === "nextval" ? "nextval₁ 演示" : "规则与对照"}`}
					</span>
				</div>

				<div style={{ fontSize: 12.5, color: IRIS.textMuted, lineHeight: 1.4 }}>{step.reason}</div>
				<div
					style={{
						fontSize: 12,
						fontWeight: 700,
						color: tone.fg,
						fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
					}}
				>
					{step.ruleFormula}
				</div>
			</div>

			{/* 3. Main Interactive Body (Left Sliding Track + Code/Delta | Right Reference Table & Counter) */}
			{isSummary ? (
				<div
					style={{
						height: 468,
						display: "grid",
						gridTemplateColumns: "1.18fr 0.82fr",
						gap: 18,
					}}
				>
					{/* Left Summary Card: 1-Based vs 0-Based Full Equivalence */}
					<div
						style={{
							borderRadius: 14,
							border: `1px solid ${IRIS.border}`,
							backgroundColor: IRIS.bgCard,
							padding: "16px 20px",
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
						}}
					>
						<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
							<span style={{ fontSize: 16, fontWeight: 900, color: IRIS.text }}>
								408 手算「1 起点」 vs 上机代码「0 起点」精确对照
							</span>
							<span
								style={{
									padding: "2px 10px",
									borderRadius: 999,
									backgroundColor: IRIS.mintSoft,
									color: IRIS.mint,
									fontSize: 11.5,
									fontWeight: 800,
								}}
							>
								本质同一算法（整体平移 1）
							</span>
						</div>

						<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
							{/* 1-based */}
							<div
								style={{
									borderRadius: 12,
									border: `1.5px solid ${IRIS.borderStrong}`,
									backgroundColor: "#FFFFFF",
									padding: "12px 14px",
									display: "flex",
									flexDirection: "column",
									gap: 6,
								}}
							>
								<div style={{ fontSize: 13.5, fontWeight: 900, color: IRIS.iris }}>
									1 起点（408 教材 · 考场大题主流）
								</div>
								<pre
									style={{
										margin: 0,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 11.8,
										lineHeight: 1.55,
										color: IRIS.text,
									}}
								>
{`int i = 1, j = 1;
while (i <= n && j <= m) {
  if (j == 0 || S[i] == P[j]) {
    i++; j++;
  } else {
    j = nextval1[j]; // i 绝不回溯!
  }
}
if (j > m) return i - m; // 18-8=10`}
								</pre>
								<div style={{ fontSize: 11.5, color: IRIS.textMuted, fontWeight: 600 }}>
									边界哨兵：<strong style={{ color: IRIS.amber }}>j == 0</strong>（首位 next[1] = 0）
								</div>
							</div>

							{/* 0-based */}
							<div
								style={{
									borderRadius: 12,
									border: `1.5px solid rgba(2, 132, 199, 0.35)`,
									backgroundColor: "#FFFFFF",
									padding: "12px 14px",
									display: "flex",
									flexDirection: "column",
									gap: 6,
								}}
							>
								<div style={{ fontSize: 13.5, fontWeight: 900, color: IRIS.cyan }}>
									0 起点（C / JS / LeetCode 下标）
								</div>
								<pre
									style={{
										margin: 0,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 11.8,
										lineHeight: 1.55,
										color: IRIS.text,
									}}
								>
{`int i = 0, j = 0;
while (i < n && j < m) {
  if (j == -1 || S[i] == P[j]) {
    i++; j++;
  } else {
    j = nextval0[j]; // i 绝不回溯!
  }
}
if (j >= m) return i - m; // 17-8=9`}
								</pre>
								<div style={{ fontSize: 11.5, color: IRIS.textMuted, fontWeight: 600 }}>
									边界哨兵：<strong style={{ color: IRIS.amber }}>j == -1</strong>（首位 next[0] = -1）
								</div>
							</div>
						</div>

						{/* Final Matched Tape Visual */}
						<div
							style={{
								borderRadius: 12,
								border: `1px solid ${IRIS.border}`,
								backgroundColor: "#FFFFFF",
								padding: "10px 14px",
							}}
						>
							<div style={{ fontSize: 12, fontWeight: 800, color: IRIS.mint, marginBottom: 6 }}>
								最终命中位置：S[10..17]（0基 S[9..16]）= &quot;aabcaaab&quot;
							</div>
							<div style={{ display: "flex", gap: 4 }}>
								{MAIN_STR.map((ch, idx) => {
									const col = idx + 1;
									const isHit = col >= 10 && col <= 17;
									return (
										<div
											key={col}
											style={{
												width: 34,
												height: 36,
												borderRadius: 7,
												border: `1.5px solid ${isHit ? IRIS.mint : IRIS.border}`,
												backgroundColor: isHit ? IRIS.mintSoft : IRIS.bgCard,
												display: "flex",
												flexDirection: "column",
												alignItems: "center",
												justifyContent: "center",
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
											}}
										>
											<span style={{ fontSize: 9, color: IRIS.textDim, lineHeight: 1 }}>{col}</span>
											<span style={{ fontSize: 14, fontWeight: 800, color: isHit ? IRIS.mint : IRIS.textMuted }}>{ch}</span>
										</div>
									);
								})}
							</div>
						</div>
					</div>

					{/* Right Summary Card: Comparison Scorecard */}
					<div
						style={{
							borderRadius: 14,
							border: `1px solid ${IRIS.border}`,
							backgroundColor: IRIS.bgCard,
							padding: "16px 18px",
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
						}}
					>
						<div>
							<div style={{ fontSize: 15.5, fontWeight: 900, color: IRIS.text, marginBottom: 10 }}>
								三种算法在同一串上的比较次数实测
							</div>

							{[
								{ name: "朴素模式匹配 (BF)", cmp: 30, desc: "每次失配主串 i 回溯，重复扫前缀", color: IRIS.rose, pct: "100%" },
								{ name: "基础 KMP (next₁)", cmp: 20, desc: "i 不回溯，但 j=2→1 和 j=8→3 多了 2 次无效比", color: IRIS.amber, pct: "67%" },
								{ name: "优化 KMP (nextval₁)", cmp: 18, desc: "一步直达目标态，彻底消除同字符无效回退", color: IRIS.mint, pct: "60%" },
							].map((item) => (
								<div key={item.name} style={{ marginBottom: 12 }}>
									<div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 800 }}>
										<span style={{ color: IRIS.text }}>{item.name}</span>
										<span style={{ color: item.color, fontFamily: "'JetBrains Mono Variable', monospace" }}>{item.cmp} 次</span>
									</div>
									<div style={{ height: 10, borderRadius: 99, backgroundColor: "rgba(0,0,0,0.06)", margin: "4px 0" }}>
										<div style={{ width: item.pct, height: "100%", borderRadius: 99, backgroundColor: item.color }} />
									</div>
									<div style={{ fontSize: 11.2, color: IRIS.textMuted }}>{item.desc}</div>
								</div>
							))}
						</div>

						<div
							style={{
								borderRadius: 10,
								border: `1px solid ${IRIS.borderStrong}`,
								backgroundColor: "#FFFFFF",
								padding: "10px 12px",
								fontSize: 12,
								lineHeight: 1.55,
								color: IRIS.textMuted,
							}}
						>
							<div style={{ fontWeight: 900, color: IRIS.iris, marginBottom: 4 }}>408 高频易错点提醒</div>
							<div>• 问「<strong style={{ color: IRIS.text }}>一共比较多少趟 / 多少次</strong>」：注意 j=0（或 -1）做同步右移的那步<strong>不算字符比较</strong>。</div>
							<div>• 问「<strong style={{ color: IRIS.text }}>若题干给 next[1..m]（含0起点 -1）</strong>」：先确认首位是 0 还是 -1，再去查表套公式！</div>
							<div>• 问「<strong style={{ color: IRIS.text }}>匹配成功时间复杂度</strong>」：预处理 O(m) + 匹配 O(n) = <strong>O(n + m)</strong>（BF 最坏 O(nm)）。</div>
						</div>
					</div>
				</div>
			) : (
				<div
					style={{
						height: 468,
						display: "grid",
						gridTemplateColumns: "822px 350px",
						gap: 20,
					}}
				>
					{/* LEFT COLUMN: Dynamic Sliding Matching Canvas + Code/Proof Strip */}
					<div
						style={{
							borderRadius: 14,
							border: `1px solid ${IRIS.border}`,
							backgroundColor: IRIS.bgCard,
							padding: "14px 18px",
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
						}}
					>
						<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
							<span style={{ fontSize: 13.5, fontWeight: 800, color: IRIS.text, whiteSpace: "nowrap" }}>
								主串 S（固定不动）与模式串 P（失配向右滑移）动态对齐轨迹
							</span>
							<div style={{ display: "flex", alignItems: "center", gap: 6 }}>
								{isSlidingActive && step.slideDelta && (
									<span
										style={{
											padding: "2px 9px",
											borderRadius: 999,
											backgroundColor: step.branch === "accelerate" ? IRIS.mintSoft : IRIS.amberSoft,
											border: `1px solid ${step.branch === "accelerate" ? IRIS.mint : IRIS.amber}`,
											fontSize: 11,
											fontWeight: 800,
											color: step.branch === "accelerate" ? IRIS.mint : IRIS.amber,
											whiteSpace: "nowrap",
										}}
									>
										右滑 +{step.slideDelta} 格（i 不回溯）
									</span>
								)}
								<span
									style={{
										padding: "2px 10px",
										borderRadius: 999,
										backgroundColor: pairColor.bg,
										color: pairColor.fg,
										fontSize: 11.5,
										fontWeight: 800,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										whiteSpace: "nowrap",
									}}
								>
									当前指针：i={curI} , j={showBoundaryZero ? "0 (哨兵→+1)" : curJ}
								</span>
							</div>
						</div>

						{/* Sliding Tape Track */}
						<div
							style={{
								position: "relative",
								width: 786,
								height: 204,
								borderRadius: 12,
								backgroundColor: "#FFFFFF",
								border: `1px solid ${IRIS.border}`,
								overflow: "hidden",
							}}
						>
							{/* Row Labels */}
							<div
								style={{
									position: "absolute",
									left: 8,
									top: 56,
									width: 44,
									fontSize: 11.5,
									fontWeight: 800,
									color: IRIS.text,
									textAlign: "right",
								}}
							>
								主串 S
							</div>
							<div
								style={{
									position: "absolute",
									left: 8,
									top: 112,
									width: 44,
									fontSize: 11.5,
									fontWeight: 800,
									color: IRIS.iris,
									textAlign: "right",
								}}
							>
								模式 P
							</div>

							{/* Fixed-i dashed vertical anchor while sliding on mismatch */}
							{isFixedIFallback && !isInPause && rawAction >= 0.2 && rawAction < 0.94 && (
								<div
									style={{
										position: "absolute",
										left: colCenterX(curI),
										top: 32,
										height: 136,
										borderLeft: `1.5px dashed ${IRIS.irisBright}`,
										opacity: 0.45,
										pointerEvents: "none",
										zIndex: 2,
									}}
								/>
							)}

							{/* Pointer i above S */}
							<div
								style={{
									position: "absolute",
									left: colCenterX(Math.min(18, curIPos)),
									top: 8,
									transform: "translateX(-50%)",
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									zIndex: 8,
								}}
							>
								<div
									style={{
										padding: "1px 8px",
										borderRadius: 999,
										backgroundColor: pairColor.bg,
										border: `1.5px solid ${pairColor.fg}`,
										color: pairColor.fg,
										fontSize: 11,
										fontWeight: 900,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										whiteSpace: "nowrap",
									}}
								>
									i={curI}
								</div>
								<span style={{ fontSize: 11, lineHeight: 0.9, color: pairColor.fg, fontWeight: 900 }}>↓</span>
							</div>

							{/* Fixed S cells (1..17) */}
							{MAIN_STR.map((ch, idx) => {
								const col = idx + 1;
								const isCurI = col === curI;
								const isInMatchedPrefix =
									curMatchedStart !== undefined &&
									curMatchedEnd !== undefined &&
									col >= curMatchedStart &&
									col <= curMatchedEnd;

								const isDoneS = step.branch === "success" && !isInPause && rawAction > 0.85 && col >= 10;

								let boxBorder: string = IRIS.border;
								let boxBg: string = "#FFFFFF";
								let chColor: string = IRIS.text;

								if (isCurI && !isSummary) {
									boxBorder = pairColor.fg;
									boxBg = pairColor.bg;
									chColor = pairColor.fg;
								} else if (isInMatchedPrefix || isDoneS) {
									boxBorder = IRIS.mint;
									boxBg = IRIS.mintSoft;
									chColor = IRIS.mint;
								}

								return (
									<div
										key={col}
										style={{
											position: "absolute",
											left: colLeftOffset + idx * colWidth,
											top: 36,
											width: 38,
											display: "flex",
											flexDirection: "column",
											alignItems: "center",
										}}
									>
										<span
											style={{
												fontSize: 9.5,
												fontWeight: isCurI ? 800 : 600,
												color: isCurI ? pairColor.fg : IRIS.textDim,
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												marginBottom: 2,
											}}
										>
											{col}
										</span>
										<div
											style={{
												width: 38,
												height: 38,
												borderRadius: 8,
												border: `1.6px solid ${boxBorder}`,
												backgroundColor: boxBg,
												display: "flex",
												alignItems: "center",
												justifyContent: "center",
												fontSize: 17,
												fontWeight: 900,
												color: chColor,
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												scale: isCurI ? String(interpolate(stepSpring, [0, 1], [1, 1.04])) : "1",
											}}
										>
											{ch}
										</div>
									</div>
								);
							})}

							{/* End sentinel column 18 for S */}
							{curI >= 18 && (
								<div
									style={{
										position: "absolute",
										left: colLeftOffset + 17 * colWidth + 4,
										top: 47,
										fontSize: 11,
										fontWeight: 800,
										color: IRIS.mint,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
									}}
								>
									越界完成
								</div>
							)}

							{/* Sliding Pattern P container */}
							<div
								style={{
									position: "absolute",
									left: colLeftOffset + (curAlignStart - 1) * colWidth,
									top: 100,
									width: 8 * colWidth,
									height: 54,
								}}
							>
								{PATTERN.map((ch, idx) => {
									const j = idx + 1;
									const isCurJ = !showBoundaryZero && j === curJ;
									const isPrevMatched =
										!showBoundaryZero &&
										curJ > 1 &&
										j < curJ &&
										curMatchedEnd !== undefined;

									let pBorder: string = "rgba(139, 124, 246, 0.35)";
									let pBg: string = "#FFFFFF";
									let pColor: string = IRIS.text;

									if (isCurJ) {
										pBorder = pairColor.fg;
										pBg = pairColor.bg;
										pColor = pairColor.fg;
									} else if (isPrevMatched || (curJ > 8 && step.after.cmpCount >= 18)) {
										pBorder = IRIS.mint;
										pBg = IRIS.mintSoft;
										pColor = IRIS.mint;
									}

									return (
										<div
											key={j}
											style={{
												position: "absolute",
												left: idx * colWidth,
												top: 0,
												width: 38,
												display: "flex",
												flexDirection: "column",
												alignItems: "center",
											}}
										>
											<div
												style={{
													width: 38,
													height: 38,
													borderRadius: 8,
													border: `1.6px solid ${pBorder}`,
													backgroundColor: pBg,
													display: "flex",
													alignItems: "center",
													justifyContent: "center",
													fontSize: 17,
													fontWeight: 900,
													color: pColor,
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												}}
											>
												{ch}
											</div>
											<span
												style={{
													marginTop: 2,
													fontSize: 9.5,
													fontWeight: isCurJ ? 800 : 600,
													color: isCurJ ? pairColor.fg : IRIS.textDim,
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												}}
											>
												{j}
											</span>
										</div>
									);
								})}
							</div>

							{/* Pointer j below P */}
							<div
								style={{
									position: "absolute",
									left: Math.min(736, colCenterX(curJColInS)),
									top: 156,
									transform: "translateX(-50%)",
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									zIndex: 8,
								}}
							>
								<span style={{ fontSize: 11, lineHeight: 0.9, color: pairColor.fg, fontWeight: 900 }}>↑</span>
								<div
									style={{
										padding: "1px 8px",
										borderRadius: 999,
										backgroundColor: pairColor.bg,
										border: `1.5px solid ${pairColor.fg}`,
										color: pairColor.fg,
										fontSize: 11,
										fontWeight: 900,
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										whiteSpace: "nowrap",
									}}
								>
									{showBoundaryZero ? "j=0 → i++,j++" : `j=${curJ}`}
								</div>
							</div>
						</div>

						{/* Bottom 2-Card Proof + Active Code Branch */}
						<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
							{/* Active Code Branch */}
							<div
								style={{
									borderRadius: 10,
									border: `1px solid ${IRIS.border}`,
									backgroundColor: "#FFFFFF",
									padding: "10px 12px",
									display: "flex",
									flexDirection: "column",
									gap: 5,
								}}
							>
								<div style={{ fontSize: 12, fontWeight: 800, color: IRIS.text }}>
									当前命中代码分支（1起点 / 0起点等价）
								</div>
								<div
									style={{
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 11.2,
										lineHeight: 1.55,
										display: "flex",
										flexDirection: "column",
										gap: 3,
									}}
								>
									<div
										style={{
											padding: "3px 7px",
											borderRadius: 6,
											backgroundColor:
												step.codeActive === "match" || step.codeActive === "boundary"
													? IRIS.mintSoft
													: "transparent",
											color:
												step.codeActive === "match" || step.codeActive === "boundary"
													? IRIS.mint
													: IRIS.textDim,
											fontWeight: step.codeActive === "match" || step.codeActive === "boundary" ? 800 : 500,
										}}
									>
										{step.codeActive === "boundary"
											? "▶ if (j==0 || j0==-1) { i++; j++; }"
											: "  if (j==0 || S[i]==P[j]) { i++; j++; }"}
									</div>
									<div
										style={{
											padding: "3px 7px",
											borderRadius: 6,
											backgroundColor: step.codeActive === "fallback" ? tone.bg : "transparent",
											color: step.codeActive === "fallback" ? tone.fg : IRIS.textDim,
											fontWeight: step.codeActive === "fallback" ? 800 : 500,
										}}
									>
										{`  else { j = ${step.activeTable === "next1" ? "next₁[j]" : "nextval₁[j]"}; /* i不变 */ }`}
									</div>
								</div>
							</div>

							{/* Prefix-Suffix / Speedup Proof */}
							<div
								style={{
									borderRadius: 10,
									border: `1px solid ${IRIS.border}`,
									borderLeft: `3.5px solid ${tone.fg}`,
									backgroundColor: "#FFFFFF",
									padding: "10px 12px",
									display: "flex",
									flexDirection: "column",
									justifyContent: "space-between",
								}}
							>
								<div style={{ fontSize: 12.2, fontWeight: 800, color: tone.fg }}>
									{step.compareNoteTitle}
								</div>
								<div style={{ fontSize: 11.5, color: IRIS.textMuted, lineHeight: 1.45 }}>
									{step.compareNoteBody}
								</div>
								{step.prefixProof && (
									<div style={{ fontSize: 11, fontWeight: 700, color: IRIS.iris, marginTop: 2 }}>
										▸ {step.prefixProof}
									</div>
								)}
							</div>
						</div>
					</div>

					{/* RIGHT COLUMN: Lookup Reference Table + Live Comparison Counter */}
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							justifyContent: "space-between",
							gap: 12,
						}}
					>
						{/* 1. Reference Table (j=1..8) */}
						<div
							style={{
								borderRadius: 14,
								border: `1px solid ${IRIS.border}`,
								backgroundColor: IRIS.bgCard,
								padding: "12px 14px",
							}}
						>
							<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
								<span style={{ fontSize: 13.5, fontWeight: 900, color: IRIS.text }}>
									模式串 P 查询表
								</span>
								<span style={{ fontSize: 10.5, fontWeight: 700, color: "#0D9488" }}>
									j=1 青绿为固定记忆位
								</span>
							</div>

							{/* Table Header */}
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "52px 36px 1fr 1fr",
									gap: 4,
									padding: "4px 6px",
									fontSize: 11,
									fontWeight: 800,
									color: IRIS.textDim,
									borderBottom: `1px solid ${IRIS.border}`,
								}}
							>
								<span>j (0基)</span>
								<span style={{ textAlign: "center" }}>P[j]</span>
								<span style={{ textAlign: "center", color: step.activeTable === "next1" ? IRIS.amber : IRIS.textDim }}>
									next₁ (next₀)
								</span>
								<span style={{ textAlign: "center", color: step.activeTable === "nextval" ? IRIS.mint : IRIS.textDim }}>
									nextval₁ (nv₀)
								</span>
							</div>

							{/* Rows 1..8 */}
							<div style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 4 }}>
								{PATTERN.map((ch, idx) => {
									const j = idx + 1;
									const isLookup = step.lookupRow === j;
									const isNextvalDiff = NEXTVAL1[j] !== NEXT1[j];
									const isBoundary = j === 1;

									return (
										<div
											key={j}
											style={{
												display: "grid",
												gridTemplateColumns: "52px 36px 1fr 1fr",
												gap: 4,
												alignItems: "center",
												height: 28,
												padding: "0 6px",
												borderRadius: 7,
												backgroundColor: isLookup ? tone.bg : "#FFFFFF",
												border: isLookup ? `1.5px solid ${tone.fg}` : "1px solid rgba(0,0,0,0.04)",
												fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
												fontSize: 12,
											}}
										>
											<span style={{ fontWeight: isLookup ? 900 : 700, color: isLookup ? tone.fg : IRIS.textMuted }}>
												{j}
												<span style={{ fontSize: 10, color: IRIS.textDim }}>({idx})</span>
											</span>
											<span style={{ textAlign: "center", fontWeight: 900, color: IRIS.text }}>{ch}</span>
											<span
												style={{
													textAlign: "center",
													fontWeight: isLookup && step.activeTable === "next1" ? 900 : 700,
													color:
														isLookup && step.activeTable === "next1"
															? tone.fg
															: isBoundary
																? "#0D9488"
																: IRIS.text,
												}}
											>
												{NEXT1[j]}{" "}
												<span style={{ fontSize: 10, color: IRIS.textDim }}>({NEXT0[idx]})</span>
											</span>
											<span
												style={{
													textAlign: "center",
													fontWeight: isLookup && step.activeTable === "nextval" ? 900 : 700,
													color:
														isLookup && step.activeTable === "nextval"
															? IRIS.mint
															: isNextvalDiff
																? IRIS.mint
																: isBoundary
																	? "#0D9488"
																	: IRIS.text,
												}}
											>
												{NEXTVAL1[j]}{" "}
												<span style={{ fontSize: 10, color: IRIS.textDim }}>({NEXTVAL0[idx]})</span>
											</span>
										</div>
									);
								})}
							</div>
						</div>

						{/* 2. Live Comparison Scorecard */}
						<div
							style={{
								borderRadius: 14,
								border: `1px solid ${IRIS.border}`,
								backgroundColor: IRIS.bgCard,
								padding: "12px 14px",
								display: "flex",
								flexDirection: "column",
								gap: 8,
							}}
						>
							<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
								<span style={{ fontSize: 13, fontWeight: 900, color: IRIS.text }}>实时比较次数监控</span>
								<span
									style={{
										fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 13.5,
										fontWeight: 900,
										color: tone.fg,
									}}
								>
									已比较：{curCmpCount} 次
								</span>
							</div>

							<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
								<div
									style={{
										padding: "6px 8px",
										borderRadius: 8,
										backgroundColor: "#FFFFFF",
										border: `1px solid ${step.activeTable === "next1" ? IRIS.amber : IRIS.border}`,
									}}
								>
									<div style={{ fontSize: 10.5, color: IRIS.textDim }}>next₁ 总计</div>
									<div style={{ fontSize: 14, fontWeight: 900, color: IRIS.amber, fontFamily: "'JetBrains Mono Variable', monospace" }}>
										20 次
									</div>
								</div>
								<div
									style={{
										padding: "6px 8px",
										borderRadius: 8,
										backgroundColor: "#FFFFFF",
										border: `1px solid ${step.activeTable === "nextval" ? IRIS.mint : IRIS.border}`,
									}}
								>
									<div style={{ fontSize: 10.5, color: IRIS.textDim }}>nextval₁ 总计</div>
									<div style={{ fontSize: 14, fontWeight: 900, color: IRIS.mint, fontFamily: "'JetBrains Mono Variable', monospace" }}>
										18 次（省 2 次）
									</div>
								</div>
							</div>

							<div style={{ fontSize: 11, color: IRIS.textMuted }}>
								0起点对照当前下标：i₀={Math.max(0, curI - 1)} , j₀={curJ === 0 ? -1 : curJ - 1}
							</div>
						</div>
					</div>
				</div>
			)}

			{/* 4. Footer */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					paddingTop: 8,
					borderTop: "1px solid rgba(0, 0, 0, 0.06)",
					fontSize: 12,
					color: IRIS.textDim,
				}}
			>
				<span>
					408 匹配口诀：主串 i 永不回头；j=0 / j₀=-1 双双 +1；nextval 跳过同字回退一跳到位
				</span>
				<span style={{ color: IRIS.irisSoft, fontWeight: 600 }}>Aqua Blog · 408 KMP Matching</span>
			</div>
		</AbsoluteFill>
	);
}
