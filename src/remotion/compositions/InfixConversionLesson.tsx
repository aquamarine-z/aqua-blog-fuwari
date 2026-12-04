import React from "react";
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface InfixConversionLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

const TOKENS = [
	"a",
	"*",
	"(",
	"b",
	"+",
	"c",
	")",
	"-",
	"d",
	"/",
	"e",
	"+",
	"f",
] as const;

const PRECEDENCE: Record<string, string> = {
	"+": "1",
	"-": "1",
	"*": "2",
	"/": "2",
	"(": "界",
	")": "界",
};

const FINAL_POSTFIX = ["a", "b", "c", "+", "*", "d", "e", "/", "-", "f", "+"] as const;
const FINAL_PREFIX_RAW = ["f", "e", "d", "/", "c", "b", "+", "a", "*", "-", "+"] as const;
const FINAL_PREFIX = ["+", "-", "*", "a", "+", "b", "c", "/", "d", "e", "f"] as const;

const IRIS = {
	bg: "#FFFFFF",
	bgElevated: "#FFFFFF",
	bgSubtle: "rgba(139, 124, 246, 0.05)",
	border: "rgba(0, 0, 0, 0.08)",
	iris: "#7C6AE6",
	irisBright: "#8B7CF6",
	irisSoft: "#9587F2",
	irisGlow: "rgba(139, 124, 246, 0.07)",
	text: "#1F2328",
	textMuted: "#525866",
	textDim: "#8C93A0",
	cyan: "#0284C7",
	cyanSoft: "rgba(2, 132, 199, 0.06)",
	mint: "#059669",
	mintSoft: "rgba(5, 150, 105, 0.06)",
	rose: "#E11D48",
	roseSoft: "rgba(225, 29, 72, 0.06)",
	amber: "#D97706",
	amberSoft: "rgba(217, 119, 6, 0.07)",
} as const;

type ModeKind = "intro" | "postfix" | "prefix" | "summary";
type ActionKind =
	| "overview"
	| "operand-out"
	| "push"
	| "pop-out"
	| "pop-bracket"
	| "flush"
	| "reverse";
type ToneKind = "iris" | "mint" | "amber" | "rose" | "cyan";

interface FlightSpec {
	token: string;
	kind: "token-to-out" | "token-to-stack" | "stack-to-out" | "discard-paren";
	fromTokenIdx?: number;
	tone: ToneKind;
}

interface ConvStepSpec {
	id: string;
	mode: ModeKind;
	chapterTitle: string;
	badge: string;
	pauseSec: number;
	actionSec: number;
	holdSec?: number;
	scanIdx?: number; // 0..12
	scanDir?: "ltr" | "rtl";
	actionKind: ActionKind;
	tone: ToneKind;
	headline: string;
	reason: string;
	ruleFormula: string;
	/** 动作前的符号栈（停顿阅读期显示此状态，底->顶） */
	stackBefore: string[];
	/** 动作完成后的符号栈 */
	stackAfter: string[];
	/** 动作前的输出序列（停顿期已固定下来的字符） */
	outBefore: string[];
	/** 动作完成后的输出序列 */
	outAfter: string[];
	/** 若有栈顶被对比，标出栈顶符号高亮 */
	highlightTop?: boolean;
	/** 纯字符飞行移动动画描述 */
	flight?: FlightSpec;
}

function getTone(tone: ToneKind) {
	switch (tone) {
		case "mint":
			return { fg: IRIS.mint, bg: IRIS.mintSoft };
		case "amber":
			return { fg: IRIS.amber, bg: IRIS.amberSoft };
		case "rose":
			return { fg: IRIS.rose, bg: IRIS.roseSoft };
		case "cyan":
			return { fg: IRIS.cyan, bg: IRIS.cyanSoft };
		default:
			return { fg: IRIS.iris, bg: IRIS.irisGlow };
	}
}

function getActionStatusText(
	step: ConvStepSpec,
	isInPause: boolean,
	actionProgress: number,
): string {
	if (isInPause) return "先看规则 · 思考中";
	if (actionProgress < 0.92) {
		switch (step.actionKind) {
			case "operand-out":
				return "操作数直出中";
			case "push":
				return "符号压栈中";
			case "pop-out":
				return "栈顶弹栈输出";
			case "pop-bracket":
				return "括弧配对消去";
			case "flush":
				return "清空符号栈中";
			case "reverse":
				return "序列反转成前缀";
			default:
				return "流程说明中";
		}
	}
	return "已完成本步";
}

const RAW_STEPS: ConvStepSpec[] = [
	{
		id: "intro",
		mode: "intro",
		chapterTitle: "01 题干与双法核心",
		badge: "考场全能样例",
		pauseSec: 2.0,
		actionSec: 1.4,
		actionKind: "overview",
		tone: "iris",
		headline: "中缀 a * ( b + c ) - d / e + f ：双法一套样例讲透",
		reason: "包含括号嵌套、乘除优先、减加连续碰撞。转后缀从左向右遇『≤ 栈顶』就弹；转前缀从右向左遇『< 栈顶』才弹（同级直接压栈）最后整体反转。",
		ruleFormula: "后缀: 左->右 优先级 ≤ 栈顶弹栈   |   前缀: 右->左 优先级 < 栈顶才弹 + 结果反转",
		stackBefore: [],
		stackAfter: [],
		outBefore: [],
		outAfter: [],
	},

	// ============ 02 中缀 -> 后缀（左扫 >= 弹栈） ============
	{
		id: "post-1",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 a · 操作数",
		pauseSec: 1.6,
		actionSec: 0.6,
		scanIdx: 0,
		scanDir: "ltr",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 a：操作数从不进符号栈，直接输出到后缀序列",
		reason: "所有字母/数字（操作数）在中缀、后缀、前缀中的相对先后顺序都不变，遇操作数一律直接写入结果。",
		ruleFormula: "规则：操作数 -> 直接进入后缀输出序列",
		stackBefore: [],
		stackAfter: [],
		outBefore: [],
		outAfter: ["a"],
		flight: { token: "a", kind: "token-to-out", fromTokenIdx: 0, tone: "mint" },
	},
	{
		id: "post-2",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 * · 空栈压入",
		pauseSec: 1.8,
		actionSec: 0.7,
		scanIdx: 1,
		scanDir: "ltr",
		actionKind: "push",
		tone: "iris",
		headline: "读到运算符 *：当前符号栈为空，直接压入符号栈",
		reason: "右边的括号 (b+c) 还没算完，* 还不知道右操作数是什么，先压入符号栈等待。",
		ruleFormula: "规则：栈空 -> * 直接入栈（优先级 2）",
		stackBefore: [],
		stackAfter: ["*"],
		outBefore: ["a"],
		outAfter: ["a"],
		flight: { token: "*", kind: "token-to-stack", fromTokenIdx: 1, tone: "iris" },
	},
	{
		id: "post-3",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 ( · 左括号",
		pauseSec: 1.8,
		actionSec: 0.7,
		scanIdx: 2,
		scanDir: "ltr",
		actionKind: "push",
		tone: "cyan",
		headline: "读到左括号 '('：无论栈顶是什么，左括号无条件直接入栈",
		reason: "'(' 进栈后相当于筑起一堵『优先级围墙』，保护括号内部的运算不被外面 * 提前弹出。",
		ruleFormula: "规则：左括号 '(' -> 不比优先级，无条件直接压栈",
		stackBefore: ["*"],
		stackAfter: ["*", "("],
		outBefore: ["a"],
		outAfter: ["a"],
		highlightTop: true,
		flight: { token: "(", kind: "token-to-stack", fromTokenIdx: 2, tone: "cyan" },
	},
	{
		id: "post-4",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 b · 操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 3,
		scanDir: "ltr",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 b：直接进入后缀输出序列",
		reason: "括号内部扫描到操作数 b，继续直接写入输出区。",
		ruleFormula: "规则：操作数 b -> 直接输出",
		stackBefore: ["*", "("],
		stackAfter: ["*", "("],
		outBefore: ["a"],
		outAfter: ["a", "b"],
		flight: { token: "b", kind: "token-to-out", fromTokenIdx: 3, tone: "mint" },
	},
	{
		id: "post-5",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 + · 遇围墙入栈",
		pauseSec: 1.9,
		actionSec: 0.7,
		scanIdx: 4,
		scanDir: "ltr",
		actionKind: "push",
		tone: "iris",
		headline: "读到运算符 +：栈顶是 '(' 围墙，直接将 + 压入栈顶",
		reason: "注意！虽然栈里底层还有更高的 *，但遇到 '(' 就停止比较，+ 不会弹出 '(' 下方的 *。",
		ruleFormula: "规则：栈顶为 '(' -> + 直接入栈",
		stackBefore: ["*", "("],
		stackAfter: ["*", "(", "+"],
		outBefore: ["a", "b"],
		outAfter: ["a", "b"],
		highlightTop: true,
		flight: { token: "+", kind: "token-to-stack", fromTokenIdx: 4, tone: "iris" },
	},
	{
		id: "post-6",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 c · 操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 5,
		scanDir: "ltr",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 c：直接输出，至此 (b + c) 两操作数已就位",
		reason: "操作数 c 进入结果序列，当前输出为 a b c。",
		ruleFormula: "规则：操作数 c -> 直接输出",
		stackBefore: ["*", "(", "+"],
		stackAfter: ["*", "(", "+"],
		outBefore: ["a", "b"],
		outAfter: ["a", "b", "c"],
		flight: { token: "c", kind: "token-to-out", fromTokenIdx: 5, tone: "mint" },
	},
	{
		id: "post-7a",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 ) · 弹栈直到 (",
		pauseSec: 2.0,
		actionSec: 0.7,
		scanIdx: 6,
		scanDir: "ltr",
		actionKind: "pop-out",
		tone: "amber",
		headline: "读到右括号 ')'（第一步）：把 '(' 上方的运算符依次弹出输出",
		reason: "右括号说明括号内子表达式已全部结束，先将栈顶 + 弹出并写入结果序列。",
		ruleFormula: "规则：遇 ')' -> 弹出栈顶 + 输出，直到撞见 '('",
		stackBefore: ["*", "(", "+"],
		stackAfter: ["*", "("],
		outBefore: ["a", "b", "c"],
		outAfter: ["a", "b", "c", "+"],
		highlightTop: true,
		flight: { token: "+", kind: "stack-to-out", tone: "amber" },
	},
	{
		id: "post-7b",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 ) · 消去括号",
		pauseSec: 1.7,
		actionSec: 0.6,
		scanIdx: 6,
		scanDir: "ltr",
		actionKind: "pop-bracket",
		tone: "rose",
		headline: "读到右括号 ')'（第二步）：弹出匹配的 '(' 一起丢弃，绝不输出",
		reason: "后缀表达式天然用顺序表示优先级，不需要任何括号，匹配的 '(' 与 ')' 直接销毁。",
		ruleFormula: "规则：'(' 出栈消去（不写入输出序列），栈顶暴露出 *",
		stackBefore: ["*", "("],
		stackAfter: ["*"],
		outBefore: ["a", "b", "c", "+"],
		outAfter: ["a", "b", "c", "+"],
		highlightTop: true,
		flight: { token: "(", kind: "discard-paren", tone: "rose" },
	},
	{
		id: "post-8a",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 - · 低于栈顶弹 *",
		pauseSec: 2.1,
		actionSec: 0.7,
		scanIdx: 7,
		scanDir: "ltr",
		actionKind: "pop-out",
		tone: "amber",
		headline: "读到 '-'（优先级 1）：低于栈顶 '*'（优先级 2），先弹 '*'",
		reason: "栈顶 '*' 的运算已经集齐左操作数 a 与右操作数 (b+c)，优先级高于 '-'，必须先弹出输出！",
		ruleFormula: "对比：当前 '-'(级1) ≤ 栈顶 '*'(级2)  =>  弹出 '*' 到结果",
		stackBefore: ["*"],
		stackAfter: [],
		outBefore: ["a", "b", "c", "+"],
		outAfter: ["a", "b", "c", "+", "*"],
		highlightTop: true,
		flight: { token: "*", kind: "stack-to-out", tone: "amber" },
	},
	{
		id: "post-8b",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 - · 压入栈",
		pauseSec: 1.6,
		actionSec: 0.6,
		scanIdx: 7,
		scanDir: "ltr",
		actionKind: "push",
		tone: "iris",
		headline: "栈已弹空，将当前运算符 '-' 压入符号栈",
		reason: "'*' 出栈后符号栈为空，'-' 等待右边的 d/e 子式算完再处理。",
		ruleFormula: "规则：栈空 -> '-' 压入符号栈",
		stackBefore: [],
		stackAfter: ["-"],
		outBefore: ["a", "b", "c", "+", "*"],
		outAfter: ["a", "b", "c", "+", "*"],
		flight: { token: "-", kind: "token-to-stack", fromTokenIdx: 7, tone: "iris" },
	},
	{
		id: "post-9",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 d · 操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 8,
		scanDir: "ltr",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 d：直接进入后缀输出序列",
		reason: "操作数 d 直接写入结果。",
		ruleFormula: "规则：操作数 d -> 直接输出",
		stackBefore: ["-"],
		stackAfter: ["-"],
		outBefore: ["a", "b", "c", "+", "*"],
		outAfter: ["a", "b", "c", "+", "*", "d"],
		flight: { token: "d", kind: "token-to-out", fromTokenIdx: 8, tone: "mint" },
	},
	{
		id: "post-10",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 / · 高于栈顶入栈",
		pauseSec: 2.0,
		actionSec: 0.7,
		scanIdx: 9,
		scanDir: "ltr",
		actionKind: "push",
		tone: "iris",
		headline: "读到 '/'（优先级 2）：严格高于栈顶 '-'（优先级 1），直接入栈",
		reason: "因为 '/' 要先于 '-' 计算（先算 d/e），所以 '-' 不能弹出，'/' 直接压在 '-' 上面。",
		ruleFormula: "对比：当前 '/'(级2) > 栈顶 '-'(级1)  =>  '/' 压入栈顶",
		stackBefore: ["-"],
		stackAfter: ["-", "/"],
		outBefore: ["a", "b", "c", "+", "*", "d"],
		outAfter: ["a", "b", "c", "+", "*", "d"],
		highlightTop: true,
		flight: { token: "/", kind: "token-to-stack", fromTokenIdx: 9, tone: "iris" },
	},
	{
		id: "post-11",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 e · 操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 10,
		scanDir: "ltr",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 e：直接写入后缀输出序列",
		reason: "操作数 e 进入输出，'/' 已收集到左右操作数 d 与 e。",
		ruleFormula: "规则：操作数 e -> 直接输出",
		stackBefore: ["-", "/"],
		stackAfter: ["-", "/"],
		outBefore: ["a", "b", "c", "+", "*", "d"],
		outAfter: ["a", "b", "c", "+", "*", "d", "e"],
		flight: { token: "e", kind: "token-to-out", fromTokenIdx: 10, tone: "mint" },
	},
	{
		id: "post-12a",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 + · 第 1 次弹 /",
		pauseSec: 2.0,
		actionSec: 0.7,
		scanIdx: 11,
		scanDir: "ltr",
		actionKind: "pop-out",
		tone: "amber",
		headline: "读到 '+'（优先级 1）：低于栈顶 '/'（级 2），先弹出 '/'",
		reason: "按照循环弹出规则，只要当前优先级 ≤ 栈顶优先级就要弹栈，先弹出高优先级的 '/'。",
		ruleFormula: "对比：当前 '+'(级1) ≤ 栈顶 '/'(级2)  =>  '/' 弹出输出",
		stackBefore: ["-", "/"],
		stackAfter: ["-"],
		outBefore: ["a", "b", "c", "+", "*", "d", "e"],
		outAfter: ["a", "b", "c", "+", "*", "d", "e", "/"],
		highlightTop: true,
		flight: { token: "/", kind: "stack-to-out", tone: "amber" },
	},
	{
		id: "post-12b",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "考点陷阱 · 同级也弹 -",
		pauseSec: 2.4,
		actionSec: 0.7,
		scanIdx: 11,
		scanDir: "ltr",
		actionKind: "pop-out",
		tone: "rose",
		headline: "408 高频坑点：当前 '+' 与栈顶 '-' 同级（级 1 == 级 1），也必须弹出 '-'！",
		reason: "后缀扫描满足『左结合』：左边的 '-' 必须先于右边的 '+' 执行！因此转后缀只要优先级『≤ 栈顶』都弹栈！",
		ruleFormula: "对比：当前 '+'(级1) ≤ 栈顶 '-'(级1)（同级也弹！） =>  弹出 '-'",
		stackBefore: ["-"],
		stackAfter: [],
		outBefore: ["a", "b", "c", "+", "*", "d", "e", "/"],
		outAfter: ["a", "b", "c", "+", "*", "d", "e", "/", "-"],
		highlightTop: true,
		flight: { token: "-", kind: "stack-to-out", tone: "rose" },
	},
	{
		id: "post-12c",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 + · 入栈",
		pauseSec: 1.6,
		actionSec: 0.6,
		scanIdx: 11,
		scanDir: "ltr",
		actionKind: "push",
		tone: "iris",
		headline: "栈空后，将 '+' 压入符号栈",
		reason: "此前积压的所有运算符已按优先级顺序全部输出完毕，'+' 入栈等待 f。",
		ruleFormula: "规则：栈空 -> '+' 压入栈底",
		stackBefore: [],
		stackAfter: ["+"],
		outBefore: ["a", "b", "c", "+", "*", "d", "e", "/", "-"],
		outAfter: ["a", "b", "c", "+", "*", "d", "e", "/", "-"],
		flight: { token: "+", kind: "token-to-stack", fromTokenIdx: 11, tone: "iris" },
	},
	{
		id: "post-13",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "扫 f · 末位操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 12,
		scanDir: "ltr",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到最后一个操作数 f：直接写入后缀输出序列",
		reason: "扫描抵达表达式最右端。",
		ruleFormula: "规则：操作数 f -> 直接输出",
		stackBefore: ["+"],
		stackAfter: ["+"],
		outBefore: ["a", "b", "c", "+", "*", "d", "e", "/", "-"],
		outAfter: ["a", "b", "c", "+", "*", "d", "e", "/", "-", "f"],
		flight: { token: "f", kind: "token-to-out", fromTokenIdx: 12, tone: "mint" },
	},
	{
		id: "post-flush",
		mode: "postfix",
		chapterTitle: "02 中缀转后缀（左扫 ≤ 弹栈）",
		badge: "收尾清栈 · 后缀完成",
		pauseSec: 2.0,
		actionSec: 0.9,
		scanDir: "ltr",
		actionKind: "flush",
		tone: "mint",
		headline: "中缀全部扫完！将栈内剩余 '+' 弹出输出，即得最终后缀表达式",
		reason: "从左到右扫描不用反转！最终后缀序列：a b c + * d e / - f +。",
		ruleFormula: "最终后缀表达式：a  b  c  +  *  d  e  /  -  f  +",
		stackBefore: ["+"],
		stackAfter: [],
		outBefore: ["a", "b", "c", "+", "*", "d", "e", "/", "-", "f"],
		outAfter: [...FINAL_POSTFIX],
		highlightTop: true,
		flight: { token: "+", kind: "stack-to-out", tone: "mint" },
	},

	// ============ 03 中缀 -> 前缀（右扫 < 弹栈 + 反转） ============
	{
		id: "pre-0",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "切换前缀模式",
		pauseSec: 2.3,
		actionSec: 0.8,
		scanIdx: 12,
		scanDir: "rtl",
		actionKind: "overview",
		tone: "iris",
		headline: "切换到前缀算法：改为【从右向左扫描】，且仅当当前 < 栈顶才弹！",
		reason: "三个核心变化：① 从最右 f 向左扫到 a；② 先遇 ')' 入栈，遇 '(' 弹直到 ')'；③ 遇同级运算符时不弹栈、直接压栈！最后整体反转。",
		ruleFormula: "前缀铁律：右扫 <- ，当前优先级严格 < 栈顶才弹（同级保留在栈中！）",
		stackBefore: [],
		stackAfter: [],
		outBefore: [],
		outAfter: [],
	},
	{
		id: "pre-1",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 f · 操作数",
		pauseSec: 1.6,
		actionSec: 0.5,
		scanIdx: 12,
		scanDir: "rtl",
		actionKind: "operand-out",
		tone: "mint",
		headline: "从右向左读第 1 个操作数 f：直接放入临时输出序列",
		reason: "注意现在输出的序列最终会被整体反转，因此 f 会跑到最终前缀表达式的最末尾。",
		ruleFormula: "规则：操作数 f -> 直接进入临时输出",
		stackBefore: [],
		stackAfter: [],
		outBefore: [],
		outAfter: ["f"],
		flight: { token: "f", kind: "token-to-out", fromTokenIdx: 12, tone: "mint" },
	},
	{
		id: "pre-2",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 + · 空栈压入",
		pauseSec: 1.7,
		actionSec: 0.6,
		scanIdx: 11,
		scanDir: "rtl",
		actionKind: "push",
		tone: "iris",
		headline: "读到 '+'：栈空，将 '+' 压入符号栈底部",
		reason: "这个 '+' 是整条表达式最后一步才算的总加法，将留在栈底等到收尾才弹出。",
		ruleFormula: "规则：栈空 -> '+' 入栈（级 1）",
		stackBefore: [],
		stackAfter: ["+"],
		outBefore: ["f"],
		outAfter: ["f"],
		flight: { token: "+", kind: "token-to-stack", fromTokenIdx: 11, tone: "iris" },
	},
	{
		id: "pre-3",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 e · 操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 10,
		scanDir: "rtl",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 e：直接写入临时输出",
		reason: "当前临时输出序列为 f e。",
		ruleFormula: "规则：操作数 e -> 直接输出",
		stackBefore: ["+"],
		stackAfter: ["+"],
		outBefore: ["f"],
		outAfter: ["f", "e"],
		flight: { token: "e", kind: "token-to-out", fromTokenIdx: 10, tone: "mint" },
	},
	{
		id: "pre-4",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 / · 高于栈顶入栈",
		pauseSec: 1.9,
		actionSec: 0.7,
		scanIdx: 9,
		scanDir: "rtl",
		actionKind: "push",
		tone: "iris",
		headline: "读到 '/'（级 2）：高于栈顶 '+'（级 1），直接压入栈顶",
		reason: "乘除优先级高于加减，当前 '/' (级2) >= '+' (级1) 不弹栈，压入栈顶。",
		ruleFormula: "对比：当前 '/'(级2) ≥ 栈顶 '+'(级1)  =>  '/' 压栈",
		stackBefore: ["+"],
		stackAfter: ["+", "/"],
		outBefore: ["f", "e"],
		outAfter: ["f", "e"],
		highlightTop: true,
		flight: { token: "/", kind: "token-to-stack", fromTokenIdx: 9, tone: "iris" },
	},
	{
		id: "pre-5",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 d · 操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 8,
		scanDir: "rtl",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 d：写入临时输出",
		reason: "至此 d / e 的两个操作数 f e d 已就绪。",
		ruleFormula: "规则：操作数 d -> 直接输出",
		stackBefore: ["+", "/"],
		stackAfter: ["+", "/"],
		outBefore: ["f", "e"],
		outAfter: ["f", "e", "d"],
		flight: { token: "d", kind: "token-to-out", fromTokenIdx: 8, tone: "mint" },
	},
	{
		id: "pre-6a",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 - · 小于栈顶弹 /",
		pauseSec: 2.0,
		actionSec: 0.7,
		scanIdx: 7,
		scanDir: "rtl",
		actionKind: "pop-out",
		tone: "amber",
		headline: "读到 '-'（级 1）：严格低于栈顶 '/'（级 2），先弹出 '/'",
		reason: "'-'(级1) < '/'(级2) 满足弹出条件，弹出 '/' 输出在 e d 之后。",
		ruleFormula: "对比：当前 '-'(级1) < 栈顶 '/'(级2)  =>  弹出 '/'",
		stackBefore: ["+", "/"],
		stackAfter: ["+"],
		outBefore: ["f", "e", "d"],
		outAfter: ["f", "e", "d", "/"],
		highlightTop: true,
		flight: { token: "/", kind: "stack-to-out", tone: "amber" },
	},
	{
		id: "pre-6b",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "核心考点 · 同级不弹！",
		pauseSec: 2.5,
		actionSec: 0.7,
		scanIdx: 7,
		scanDir: "rtl",
		actionKind: "push",
		tone: "cyan",
		headline: "关键差异：'-' 与栈顶 '+' 同级（1 == 1），转前缀绝对不弹，直接压栈！",
		reason: "如果这里把 '+' 弹了，反转后会变成先算 +f 再算 -！为了让左边的 '-' 先于右边的 '+' 算，前缀同级必须留在栈顶后出（反转后才在更内层）！",
		ruleFormula: "对比：当前 '-'(级1) == 栈顶 '+'(级1)  =>  同级不弹！直接压 '-' 叠在 '+' 上",
		stackBefore: ["+"],
		stackAfter: ["+", "-"],
		outBefore: ["f", "e", "d", "/"],
		outAfter: ["f", "e", "d", "/"],
		highlightTop: true,
		flight: { token: "-", kind: "token-to-stack", fromTokenIdx: 7, tone: "cyan" },
	},
	{
		id: "pre-7",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 ) · 右括号入栈",
		pauseSec: 1.8,
		actionSec: 0.6,
		scanIdx: 6,
		scanDir: "rtl",
		actionKind: "push",
		tone: "cyan",
		headline: "从右向左先碰到 ')'：直接把 ')' 压入栈中充当围墙",
		reason: "从右向左扫描时，')' 是最先进入括号的边界，无条件入栈！",
		ruleFormula: "规则（右扫）：')' -> 无条件直接入栈",
		stackBefore: ["+", "-"],
		stackAfter: ["+", "-", ")"],
		outBefore: ["f", "e", "d", "/"],
		outAfter: ["f", "e", "d", "/"],
		highlightTop: true,
		flight: { token: ")", kind: "token-to-stack", fromTokenIdx: 6, tone: "cyan" },
	},
	{
		id: "pre-8",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 c · 操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 5,
		scanDir: "rtl",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 c：直接进入临时输出",
		reason: "括号内的操作数 c 写入输出。",
		ruleFormula: "规则：操作数 c -> 直接输出",
		stackBefore: ["+", "-", ")"],
		stackAfter: ["+", "-", ")"],
		outBefore: ["f", "e", "d", "/"],
		outAfter: ["f", "e", "d", "/", "c"],
		flight: { token: "c", kind: "token-to-out", fromTokenIdx: 5, tone: "mint" },
	},
	{
		id: "pre-9",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 + · 遇 ) 压栈",
		pauseSec: 1.8,
		actionSec: 0.6,
		scanIdx: 4,
		scanDir: "rtl",
		actionKind: "push",
		tone: "iris",
		headline: "读到 '+'：栈顶是 ')' 围墙，直接压入 '+'",
		reason: "遇到 ')' 就不再向下比较优先级，'+' 安全压入栈顶。",
		ruleFormula: "规则：栈顶为 ')' -> '+' 直接入栈",
		stackBefore: ["+", "-", ")"],
		stackAfter: ["+", "-", ")", "+"],
		outBefore: ["f", "e", "d", "/", "c"],
		outAfter: ["f", "e", "d", "/", "c"],
		highlightTop: true,
		flight: { token: "+", kind: "token-to-stack", fromTokenIdx: 4, tone: "iris" },
	},
	{
		id: "pre-10",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 b · 操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 3,
		scanDir: "rtl",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到操作数 b：直接输出",
		reason: "b 进入临时输出。",
		ruleFormula: "规则：操作数 b -> 直接输出",
		stackBefore: ["+", "-", ")", "+"],
		stackAfter: ["+", "-", ")", "+"],
		outBefore: ["f", "e", "d", "/", "c"],
		outAfter: ["f", "e", "d", "/", "c", "b"],
		flight: { token: "b", kind: "token-to-out", fromTokenIdx: 3, tone: "mint" },
	},
	{
		id: "pre-11a",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 ( · 弹出 +",
		pauseSec: 1.9,
		actionSec: 0.7,
		scanIdx: 2,
		scanDir: "rtl",
		actionKind: "pop-out",
		tone: "amber",
		headline: "碰到左括号 '('（第一步）：弹出 ')' 上方的 '+' 输出",
		reason: "从右扫到 '(' 表示该对括号完毕，依次弹出运算符 '+' 写入输出序列。",
		ruleFormula: "规则（右扫）：遇 '(' -> 弹出栈顶 + 直到遇 ')'",
		stackBefore: ["+", "-", ")", "+"],
		stackAfter: ["+", "-", ")"],
		outBefore: ["f", "e", "d", "/", "c", "b"],
		outAfter: ["f", "e", "d", "/", "c", "b", "+"],
		highlightTop: true,
		flight: { token: "+", kind: "stack-to-out", tone: "amber" },
	},
	{
		id: "pre-11b",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 ( · 消去 )",
		pauseSec: 1.7,
		actionSec: 0.6,
		scanIdx: 2,
		scanDir: "rtl",
		actionKind: "pop-bracket",
		tone: "rose",
		headline: "碰到左括号 '('（第二步）：弹出并销毁配对的 ')'",
		reason: "消除一对括号后，栈顶重新露出外层的 '-'。",
		ruleFormula: "规则：')' 与 '(' 配对消去，栈恢复为 [ +, - ]",
		stackBefore: ["+", "-", ")"],
		stackAfter: ["+", "-"],
		outBefore: ["f", "e", "d", "/", "c", "b", "+"],
		outAfter: ["f", "e", "d", "/", "c", "b", "+"],
		highlightTop: true,
		flight: { token: ")", kind: "discard-paren", tone: "rose" },
	},
	{
		id: "pre-12",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 * · 压栈",
		pauseSec: 1.9,
		actionSec: 0.7,
		scanIdx: 1,
		scanDir: "rtl",
		actionKind: "push",
		tone: "iris",
		headline: "读到 '*'（级 2）：高于栈顶 '-'（级 1），直接压在 '-' 上方",
		reason: "'*' (级2) >= '-' (级1)，直接入栈，现在栈里从底到顶是 [ +, -, * ]。",
		ruleFormula: "对比：当前 '*'(级2) ≥ 栈顶 '-'(级1)  =>  '*' 入栈",
		stackBefore: ["+", "-"],
		stackAfter: ["+", "-", "*"],
		outBefore: ["f", "e", "d", "/", "c", "b", "+"],
		outAfter: ["f", "e", "d", "/", "c", "b", "+"],
		highlightTop: true,
		flight: { token: "*", kind: "token-to-stack", fromTokenIdx: 1, tone: "iris" },
	},
	{
		id: "pre-13",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "右扫 a · 最左操作数",
		pauseSec: 1.5,
		actionSec: 0.5,
		scanIdx: 0,
		scanDir: "rtl",
		actionKind: "operand-out",
		tone: "mint",
		headline: "读到最左端操作数 a：直接放入临时输出序列",
		reason: "全部 13 个符号从右向左扫描完毕！",
		ruleFormula: "规则：操作数 a -> 直接输出",
		stackBefore: ["+", "-", "*"],
		stackAfter: ["+", "-", "*"],
		outBefore: ["f", "e", "d", "/", "c", "b", "+"],
		outAfter: ["f", "e", "d", "/", "c", "b", "+", "a"],
		flight: { token: "a", kind: "token-to-out", fromTokenIdx: 0, tone: "mint" },
	},
	{
		id: "pre-flush",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "清空符号栈",
		pauseSec: 2.0,
		actionSec: 1.0,
		scanDir: "rtl",
		actionKind: "flush",
		tone: "amber",
		headline: "扫描结束：将栈内 [ +, -, * ] 按后进先出依次弹出（* -> - -> +）",
		reason: "依次把栈顶 *、-、+ 追加入临时序列末尾，得到逆序结果：f e d / c b + a * - +。",
		ruleFormula: "清栈后（未反转前）：f  e  d  /  c  b  +  a  *  -  +",
		stackBefore: ["+", "-", "*"],
		stackAfter: [],
		outBefore: ["f", "e", "d", "/", "c", "b", "+", "a"],
		outAfter: [...FINAL_PREFIX_RAW],
		highlightTop: true,
	},
	{
		id: "pre-reverse",
		mode: "prefix",
		chapterTitle: "03 中缀转前缀（右扫 < 弹栈）",
		badge: "最终一步 · 整体反转",
		pauseSec: 2.0,
		actionSec: 1.5,
		scanDir: "rtl",
		actionKind: "reverse",
		tone: "iris",
		headline: "将临时序列整体前后反转（首尾对调），即得最终前缀表达式！",
		reason: "因为刚才自右向左输出时把主运算符留到了最后、右操作数放到了最前，整体反转后即还原正确的前缀波兰式！",
		ruleFormula: "整体反转：f e d / c b + a * - +  ==>  + - * a + b c / d e f",
		stackBefore: [],
		stackAfter: [],
		outBefore: [...FINAL_PREFIX_RAW],
		outAfter: [...FINAL_PREFIX],
	},

	// ============ 04 考场加括号秒杀法：单算式动态演进 ============
	{
		id: "summary-bracket",
		mode: "summary",
		chapterTitle: "04 加括号秒杀法（前缀 / 后缀）",
		badge: "第 1 步 · 算式动态加括号",
		pauseSec: 2.2,
		actionSec: 2.8,
		actionKind: "overview",
		tone: "iris",
		headline: "加括号法（第 1 步）：按优先级在原算式上逐层补出全部括号",
		reason: "先括乘除（×、/），再按同级从左往右先括减（-），最后括最外层加（+）；每个运算符都有专属的一对括号。",
		ruleFormula: "逐步添括号：a*(b+c)-d/e+f  ==>  ( ( ( a * ( b + c ) ) - ( d / e ) ) + f )",
		stackBefore: [],
		stackAfter: [],
		outBefore: [...FINAL_POSTFIX],
		outAfter: [...FINAL_POSTFIX],
	},
	{
		id: "summary-prefix",
		mode: "summary",
		chapterTitle: "04 加括号秒杀法（前缀 / 后缀）",
		badge: "第 2 步 · 算符左移 + 去括号 -> 前缀",
		pauseSec: 2.2,
		actionSec: 3.4,
		actionKind: "overview",
		tone: "iris",
		headline: "秒杀【前缀】：5 个运算符弧线移到所属『(』左边，再擦掉全部括号",
		reason: "紧盯下方单个算式：先把所有二元运算符跳移到它所属左括号 '(' 外侧，随后所有括号同步消失收拢，即得前缀答案！",
		ruleFormula: "算符移至 '(' 左外侧 → 擦掉括号并收拢  ==>  + - * a + b c / d e f",
		stackBefore: [],
		stackAfter: [],
		outBefore: [...FINAL_PREFIX],
		outAfter: [...FINAL_PREFIX],
	},
	{
		id: "summary-postfix",
		mode: "summary",
		chapterTitle: "04 加括号秒杀法（前缀 / 后缀）",
		badge: "第 3 步 · 算符右移 + 去括号 -> 后缀",
		pauseSec: 2.2,
		actionSec: 3.4,
		actionKind: "overview",
		tone: "mint",
		headline: "秒杀【后缀】：5 个运算符弧线移到所属『)』右边，再擦掉全部括号",
		reason: "同样在原括号式上演示：把所有运算符向右弧线移到对应右括号 ')' 外侧，随后擦去所有括号直接收拢成后缀答案！",
		ruleFormula: "算符移至 ')' 右外侧 → 擦掉括号并收拢  ==>  a b c + * d e / - f +",
		stackBefore: [],
		stackAfter: [],
		outBefore: [...FINAL_POSTFIX],
		outAfter: [...FINAL_POSTFIX],
	},
];

interface BuiltStep extends ConvStepSpec {
	startFrame: number;
	actionStartFrame: number;
	actionEndFrame: number;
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
		const holdFrames = Math.round((spec.holdSec ?? 1.5) * fps);
		const startFrame = cursor;
		const actionStartFrame = cursor + pauseFrames;
		const actionEndFrame = actionStartFrame + actionFrames;
		const endFrame = actionEndFrame + holdFrames;
		steps.push({ ...spec, startFrame, actionStartFrame, actionEndFrame, endFrame });
		cursor = endFrame;
	}
	return { steps, totalFrames: cursor };
}

export default function InfixConversionLesson({
	lessonTitle = "中缀表达式手算转后缀 / 前缀（含符号栈过程）",
}: InfixConversionLessonProps) {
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

	const rawActionProgress = interpolate(
		frame,
		[currentStep.actionStartFrame, currentStep.actionEndFrame],
		[0, 1],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		},
	);

	const easedAction = interpolate(rawActionProgress, [0, 0.86], [0, 1], {
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
		easing: Easing.bezier(0.22, 1, 0.36, 1),
	});

	const tone = getTone(currentStep.tone);
	const statusText = getActionStatusText(currentStep, isInPause, rawActionProgress);

	// 1168px 开放区域内 13 个 Token 中心纵横坐标 (12 gaps * 4px = 48px => 1120 / 13 = 86.1538px)
	const tokenStripTop = 0;
	const tokenItemW = (1168 - (TOKENS.length - 1) * 4) / TOKENS.length;
	const tokenCenterX = (idx: number) => idx * (tokenItemW + 4) + tokenItemW / 2;

	// 平滑指针箭头跟随当前 scanIdx
	const prevScanIdx = prevStep?.scanIdx ?? currentStep.scanIdx;
	const hasScanPtr = currentStep.scanIdx !== undefined;
	const ptrX =
		currentStep.scanIdx !== undefined && prevScanIdx !== undefined
			? interpolate(stepSpring, [0, 1], [tokenCenterX(prevScanIdx), tokenCenterX(currentStep.scanIdx)], {
					extrapolateLeft: "clamp",
					extrapolateRight: "clamp",
				})
			: 0;

	// 下方开放双栏几何坐标系（相对 lowerSection 左上角，总宽 1168）
	// 左栏 符号栈宽 280px (centerX = 140)，右栏 结果输出宽 840px (left = 328)
	const stackCenterX = 140;
	const stackSlotH = 42;
	const stackInnerFloorY = 221;
	const stackSlotY = (idxFromBottom: number) =>
		stackInnerFloorY - idxFromBottom * stackSlotH - (stackSlotH - 4) / 2;

	const outAreaLeft = 328;
	const outSlotW = 66;
	const outRowY = 66;
	const outSlotX = (idx: number) => outAreaLeft + idx * outSlotW + 27;

	// 当前显示的符号栈：动作过半或结束切为 stackAfter（或停顿期间显示 stackBefore）
	const stackItems = isInPause
		? currentStep.stackBefore
		: currentStep.actionKind === "push"
			? rawActionProgress >= 0.65
				? currentStep.stackAfter
				: currentStep.stackBefore
			: currentStep.actionKind === "pop-out" || currentStep.actionKind === "pop-bracket"
				? rawActionProgress >= 0.25
					? currentStep.stackAfter
					: currentStep.stackBefore
				: rawActionProgress >= 0.72
					? currentStep.stackAfter
					: currentStep.stackBefore;

	// 决定哪个操作数/结果正在淡入或已经固定
	const outSettledCount = isInPause
		? currentStep.outBefore.length
		: currentStep.actionKind === "flush"
			? currentStep.outBefore.length +
				Math.floor(
					easedAction * (currentStep.outAfter.length - currentStep.outBefore.length),
				)
			: currentStep.actionKind === "reverse"
				? currentStep.outBefore.length
				: rawActionProgress >= 0.62
					? currentStep.outAfter.length
					: currentStep.outBefore.length;

	// 飞行纯字符坐标计算（绝对坐标相对 Lower+Token 包裹区 top=0）
	// Token row center Y ~ 52；Lower section starts at top ~ 104
	const lowerOffsetY = 106;
	const flightRender = React.useMemo(() => {
		if (isInPause || !currentStep.flight) return null;
		const f = currentStep.flight;
		const ftone = getTone(f.tone);
		const t = interpolate(rawActionProgress, [0, 0.72], [0, 1], {
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
			easing: Easing.bezier(0.22, 1, 0.36, 1),
		});

		let x1 = 0;
		let y1 = 0;
		let x2 = 0;
		let y2 = 0;

		if (f.kind === "token-to-out" && f.fromTokenIdx !== undefined) {
			x1 = tokenCenterX(f.fromTokenIdx);
			y1 = 61;
			x2 = outSlotX(currentStep.outBefore.length);
			y2 = lowerOffsetY + outRowY;
		} else if (f.kind === "token-to-stack" && f.fromTokenIdx !== undefined) {
			x1 = tokenCenterX(f.fromTokenIdx);
			y1 = 61;
			x2 = stackCenterX;
			y2 = lowerOffsetY + stackSlotY(currentStep.stackBefore.length);
		} else if (f.kind === "stack-to-out") {
			x1 = stackCenterX;
			y1 = lowerOffsetY + stackSlotY(Math.max(0, currentStep.stackBefore.length - 1));
			x2 = outSlotX(currentStep.outBefore.length);
			y2 = lowerOffsetY + outRowY;
		} else if (f.kind === "discard-paren") {
			x1 = stackCenterX;
			y1 = lowerOffsetY + stackSlotY(Math.max(0, currentStep.stackBefore.length - 1));
			x2 = stackCenterX;
			y2 = y1 - 38;
		}

		const curX = interpolate(t, [0, 1], [x1, x2]);
		const arc = f.kind === "stack-to-out" ? -34 * Math.sin(t * Math.PI) : 0;
		const curY = interpolate(t, [0, 1], [y1, y2]) + arc;

		const opacity =
			f.kind === "discard-paren"
				? interpolate(rawActionProgress, [0, 0.2, 0.7], [1, 1, 0], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					})
				: interpolate(rawActionProgress, [0, 0.08, 0.62, 0.78], [0, 1, 1, 0], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					});

		return {
			token: f.token,
			x: curX,
			y: curY,
			opacity,
			scale: 1 + 0.14 * Math.sin(t * Math.PI),
			fg: ftone.fg,
		};
	}, [currentStep, isInPause, rawActionProgress, outRowY]);

	// 反转阶段平滑逐个落入 FINAL_PREFIX
	const reverseRevealCount =
		currentStep.actionKind === "reverse" && !isInPause
			? Math.min(
					FINAL_PREFIX.length,
					Math.floor(
						interpolate(rawActionProgress, [0.1, 0.88], [0, FINAL_PREFIX.length + 0.99], {
							extrapolateLeft: "clamp",
							extrapolateRight: "clamp",
							easing: Easing.bezier(0.22, 1, 0.36, 1),
						}),
					),
				)
			: currentStep.mode === "summary"
				? FINAL_PREFIX.length
				: 0;

	return (
		<AbsoluteFill
			style={{
				backgroundColor: IRIS.bg,
				color: IRIS.text,
				userSelect: "none",
				WebkitUserSelect: "none",
				fontFamily:
					"'Roboto', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
				padding: "24px 56px 20px",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
			}}
		>
			{/* HeaderBar（简洁无多框） */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<div
						style={{
							width: 4,
							height: 28,
							borderRadius: 999,
							backgroundColor: IRIS.irisBright,
						}}
					/>
					<div>
						<div
							style={{
								fontSize: 25,
								fontWeight: 800,
								letterSpacing: -0.4,
								color: IRIS.text,
							}}
						>
							{lessonTitle}
						</div>
						<div style={{ fontSize: 13.5, color: IRIS.textMuted }}>
							408 数据结构 · 第三章 栈与表达式 · 样例 a * ( b + c ) - d / e + f
						</div>
					</div>
				</div>

				<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
					<span style={{ fontSize: 13.5, fontWeight: 700, color: IRIS.iris }}>
						{currentStep.chapterTitle}
					</span>
					<span style={{ color: IRIS.border }}>·</span>
					<span
						style={{
							fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
							fontSize: 13,
							color: IRIS.textDim,
						}}
					>
						{Math.round(frame)}/{totalFrames}f
					</span>
				</div>
			</div>

			{/* ExplanationZone（开放式左竖线结构，无白卡/内框嵌套） */}
			<div
				style={{
					opacity: interpolate(stepSpring, [0, 1], [0.45, 1], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					}),
					translate: `0px ${interpolate(stepSpring, [0, 1], [6, 0], {
						extrapolateLeft: "clamp",
						extrapolateRight: "clamp",
					})}px`,
					borderLeft: `3.5px solid ${isInPause ? IRIS.irisBright : tone.fg}`,
					padding: "2px 0 2px 18px",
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
						gap: 12,
					}}
				>
					<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
						<span
							style={{
								padding: "2px 10px",
								borderRadius: 999,
								backgroundColor: tone.bg,
								color: tone.fg,
								fontSize: 12.5,
								fontWeight: 700,
							}}
						>
							{currentStep.badge}
						</span>
						<span
							style={{
								fontSize: 19.5,
								fontWeight: 800,
								color: IRIS.text,
								letterSpacing: -0.2,
							}}
						>
							{currentStep.headline}
						</span>
					</div>

					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 6,
							fontSize: 13,
							fontWeight: 700,
							color: isInPause ? IRIS.iris : IRIS.mint,
							whiteSpace: "nowrap",
						}}
					>
						<span
							style={{
								width: 7,
								height: 7,
								borderRadius: 999,
								backgroundColor: isInPause ? IRIS.iris : IRIS.mint,
							}}
						/>
						{statusText}
					</div>
				</div>

				<div style={{ fontSize: 15, lineHeight: 1.48, color: IRIS.textMuted }}>
					{currentStep.reason}
				</div>

				<div
					style={{
						fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
						fontSize: 14,
						fontWeight: 700,
						color: IRIS.iris,
					}}
				>
					{currentStep.ruleFormula}
				</div>
			</div>

			{/* 主舞台区域：扫描条 + 符号栈 & 结果区 */}
			<div style={{ position: "relative", width: 1168, height: 348 }}>
				{/* 纯字符飞行层（无任何黑色或白色胶囊边框） */}
				{flightRender && flightRender.opacity > 0.01 && (
					<div
						style={{
							position: "absolute",
							left: flightRender.x,
							top: flightRender.y,
							transform: `translate(-50%, -50%) scale(${flightRender.scale})`,
							opacity: flightRender.opacity,
							fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
							fontSize: 25,
							fontWeight: 900,
							color: flightRender.fg,
							textShadow: "0 2px 10px rgba(255, 255, 255, 0.98)",
							pointerEvents: "none",
							zIndex: 10,
						}}
					>
						{flightRender.token}
					</div>
				)}

				{/* 扫描指针 SVG（指明当前从左到右 -> 或从右到左 <- 的扫描位） */}
				<svg
					width={1168}
					height={86}
					viewBox="0 0 1168 86"
					style={{
						position: "absolute",
						top: tokenStripTop,
						left: 0,
						pointerEvents: "none",
						overflow: "visible",
						zIndex: 4,
					}}
				>
					{hasScanPtr && (
						<g>
							<text
								x={ptrX}
								y={13}
								textAnchor="middle"
								fill={tone.fg}
								fontSize={12}
								fontWeight={800}
							>
								{currentStep.scanDir === "rtl" ? "← 当前扫" : "当前扫 →"}
							</text>
							<line
								x1={ptrX}
								y1={17}
								x2={ptrX}
								y2={28}
								stroke={tone.fg}
								strokeWidth={2.2}
								strokeLinecap="round"
							/>
							<polygon
								points={`${ptrX},35 ${ptrX - 5},26 ${ptrX + 5},26`}
								fill={tone.fg}
							/>
						</g>
					)}
				</svg>

				{/* 13 个中缀 Token 条（无框下划线列式） */}
				<div
					style={{
						position: "absolute",
						top: 34,
						left: 0,
						width: 1168,
						display: "grid",
						gridTemplateColumns: `repeat(${TOKENS.length}, minmax(0, 1fr))`,
						gap: 4,
					}}
				>
					{TOKENS.map((tok, idx) => {
						const isActive = currentStep.scanIdx === idx;
						const alreadyScanned =
							currentStep.scanIdx !== undefined &&
							(currentStep.scanDir === "rtl"
								? idx > currentStep.scanIdx
								: idx < currentStep.scanIdx);
						const precLabel = PRECEDENCE[tok];

						return (
							<div
								key={idx}
								style={{
									height: 54,
									borderRadius: 6,
									borderBottom: `1.5px solid ${
										isActive ? tone.fg : "rgba(0, 0, 0, 0.10)"
									}`,
									backgroundColor: isActive ? tone.bg : "transparent",
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									justifyContent: "center",
									opacity: alreadyScanned ? 0.45 : 1,
									scale: isActive ? "1.06" : "1",
								}}
							>
								<span
									style={{
										fontFamily:
											"'JetBrains Mono Variable', ui-monospace, monospace",
										fontSize: 25,
										fontWeight: 900,
										color: isActive ? tone.fg : IRIS.text,
										lineHeight: 1.05,
									}}
								>
									{tok}
								</span>
								{precLabel && (
									<span
										style={{
											fontSize: 10,
											fontWeight: 700,
											color: isActive ? tone.fg : IRIS.textDim,
											marginTop: 2,
										}}
									>
										{precLabel === "界" ? "界" : `级${precLabel}`}
									</span>
								)}
							</div>
						);
					})}
				</div>

				{/* 下方开放式区域：summary 使用整宽演示加括号秒杀；其余步骤为左符号栈 + 右输出 */}
				<div
					style={{
						position: "absolute",
						top: lowerOffsetY,
						left: 0,
						width: 1168,
						height: 242,
					}}
				>
					{currentStep.mode === "summary" ? (() => {
						const BTOKS = [
							{ ch: "(", kind: "added", layer: 3 },
							{ ch: "(", kind: "added", layer: 2 },
							{ ch: "(", kind: "added", layer: 1 },
							{ ch: "a", kind: "var" },
							{ ch: "*", kind: "op", layer: 1 },
							{ ch: "(", kind: "orig" },
							{ ch: "b", kind: "var" },
							{ ch: "+", kind: "op", layer: 0 },
							{ ch: "c", kind: "var" },
							{ ch: ")", kind: "orig" },
							{ ch: ")", kind: "added", layer: 1 },
							{ ch: "-", kind: "op", layer: 2 },
							{ ch: "(", kind: "added", layer: 1 },
							{ ch: "d", kind: "var" },
							{ ch: "/", kind: "op", layer: 1 },
							{ ch: "e", kind: "var" },
							{ ch: ")", kind: "added", layer: 1 },
							{ ch: ")", kind: "added", layer: 2 },
							{ ch: "+", kind: "op", layer: 3 },
							{ ch: "f", kind: "var" },
							{ ch: ")", kind: "added", layer: 3 },
						] as const;

						if (currentStep.id === "summary-bracket") {
							const w1 = isInPause ? 0 : interpolate(rawActionProgress, [0.05, 0.30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.22, 1, 0.36, 1) });
							const w2 = isInPause ? 0 : interpolate(rawActionProgress, [0.36, 0.62], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.22, 1, 0.36, 1) });
							const w3 = isInPause ? 0 : interpolate(rawActionProgress, [0.68, 0.92], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.22, 1, 0.36, 1) });
							const layerW = (layer?: number) => (layer === 1 ? w1 : layer === 2 ? w2 : layer === 3 ? w3 : 1);

							const baseWidths = BTOKS.map((t) => (t.kind === "added" ? 42 * layerW(t.layer) : 44));
							const totalW = baseWidths.reduce((s, v) => s + v, 0);
							let acc = 584 - totalW / 2;
							const xs = baseWidths.map((w) => {
								const cx = acc + w / 2;
								acc += w;
								return cx;
							});

							const stageLabel =
								isInPause
									? "准备添括号：先找高优先级运算（* 与 /）"
									: w2 < 0.05
										? "① 动态插入高优先级括号：( a * ( b + c ) ) 与 ( d / e )"
										: w3 < 0.05
											? "② 同级从左向右先算减法：插入括号包住 - 两侧"
											: "③ 补全最外层加法括号：5 个算符已各配 1 对括号！";

							return (
								<div style={{ position: "relative", width: 1168, height: 242 }}>
									<div style={{ textAlign: "center", fontSize: 13.5, fontWeight: 700, color: IRIS.iris, marginTop: 14 }}>
										{stageLabel}
									</div>
									<div style={{ position: "relative", width: 1168, height: 118, marginTop: 12 }}>
										{BTOKS.map((t, idx) => {
											const isAdded = t.kind === "added";
											const vis = isAdded ? layerW(t.layer) : 1;
											const col =
												t.kind === "added"
													? t.layer === 1
														? IRIS.mint
														: t.layer === 2
															? IRIS.amber
															: IRIS.iris
													: t.kind === "op"
														? IRIS.iris
														: IRIS.text;

											return (
												<div
													key={idx}
													style={{
														position: "absolute",
														left: xs[idx],
														top: 62,
														transform: `translate(-50%, -50%) scale(${isAdded ? interpolate(vis, [0, 1], [0.45, 1]) : 1})`,
														opacity: vis,
														fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
														fontSize: t.ch === "(" || t.ch === ")" ? 30 : 32,
														fontWeight: t.kind === "var" ? 800 : 900,
														color: col,
														pointerEvents: "none",
													}}
												>
													{t.ch}
												</div>
											);
										})}
									</div>
									<div style={{ display: "flex", justifyContent: "center", gap: 28, fontSize: 13, color: IRIS.textMuted }}>
										<span style={{ opacity: w1 > 0.05 ? 1 : 0.35, color: IRIS.mint, fontWeight: 700 }}>① 先括 * /</span>
										<span style={{ opacity: w2 > 0.05 ? 1 : 0.35, color: IRIS.amber, fontWeight: 700 }}>② 左起先括 -</span>
										<span style={{ opacity: w3 > 0.05 ? 1 : 0.35, color: IRIS.iris, fontWeight: 700 }}>③ 最外层括 +</span>
									</div>
								</div>
							);
						}

						// summary-prefix & summary-postfix: 单算式实时动画（弧线移动运算符 -> 擦除并收拢括号）
						const isPre = currentStep.id === "summary-prefix";
						const ORDER_A = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
						const ORDER_B = isPre
							? [18, 0, 11, 1, 4, 2, 3, 7, 5, 6, 8, 9, 10, 14, 12, 13, 15, 16, 17, 19, 20]
							: [0, 1, 2, 3, 5, 6, 8, 9, 7, 10, 4, 12, 13, 15, 16, 14, 17, 11, 19, 20, 18];
						const ORDER_C = isPre
							? [18, 11, 4, 3, 7, 6, 8, 14, 13, 15, 19]
							: [3, 6, 8, 7, 4, 13, 15, 14, 11, 19, 18];

						const posX_B = (idx: number) => 584 + (ORDER_B.indexOf(idx) - 10) * 44;
						const posX_A = (idx: number) => 584 + (ORDER_A.indexOf(idx) - 10) * 44;
						const posX_C = (idx: number) => {
							const ci = ORDER_C.indexOf(idx);
							return ci >= 0 ? 584 + (ci - 5) * 60 : posX_B(idx);
						};

						const moveP = isInPause
							? 0
							: interpolate(rawActionProgress, [0.02, 0.50], [0, 1], {
									extrapolateLeft: "clamp",
									extrapolateRight: "clamp",
									easing: Easing.bezier(0.22, 1, 0.36, 1),
								});
						const eraseP = isInPause
							? 0
							: interpolate(rawActionProgress, [0.56, 0.92], [0, 1], {
									extrapolateLeft: "clamp",
									extrapolateRight: "clamp",
									easing: Easing.bezier(0.22, 1, 0.36, 1),
								});

						const accentCol = isPre ? IRIS.iris : IRIS.mint;
						const liveCaption =
							isInPause
								? isPre
									? "观察每个运算符对应的『(』：准备将全部算符移到左括号外侧"
									: "观察每个运算符对应的『)』：准备将全部算符移到右括号外侧"
								: rawActionProgress < 0.54
									? isPre
										? "① 动画移位：所有运算符弧线跳过操作数，移到所属『(』左边"
										: "① 动画移位：所有运算符弧线跳过操作数，移到所属『)』右边"
									: isPre
										? "② 擦除所有括号并向左收拢 → 立即得到前缀表达式！"
										: "② 擦除所有括号并整理间距 → 立即得到后缀表达式！";

						return (
							<div style={{ position: "relative", width: 1168, height: 242 }}>
								<div style={{ textAlign: "center", fontSize: 13.5, fontWeight: 700, color: accentCol, marginTop: 14 }}>
									{liveCaption}
								</div>

								<div style={{ position: "relative", width: 1168, height: 126, marginTop: 8 }}>
									{BTOKS.map((t, idx) => {
										const isParen = t.ch === "(" || t.ch === ")";
										const isOp = t.kind === "op";
										const xAB = interpolate(moveP, [0, 1], [posX_A(idx), posX_B(idx)]);
										const curX = isParen ? xAB : interpolate(eraseP, [0, 1], [xAB, posX_C(idx)]);
										const arcY = isOp ? -36 * Math.sin(moveP * Math.PI) : isParen ? -12 * eraseP : 0;
										const opScale = isOp ? 1 + 0.16 * Math.sin(moveP * Math.PI) : isParen ? interpolate(eraseP, [0, 1], [1, 0.55]) : 1;
										const opacity = isParen ? interpolate(eraseP, [0, 0.85], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;

										return (
											<div
												key={idx}
												style={{
													position: "absolute",
													left: curX,
													top: 66 + arcY,
													transform: `translate(-50%, -50%) scale(${opScale})`,
													opacity,
													fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: isParen ? 29 : 32,
													fontWeight: t.kind === "var" ? 800 : 900,
													color: isOp ? accentCol : isParen ? IRIS.textDim : IRIS.text,
													pointerEvents: "none",
												}}
											>
												{t.ch}
											</div>
										);
									})}
								</div>

								<div style={{ display: "flex", justifyContent: "center", gap: 32, fontSize: 13, color: IRIS.textMuted }}>
									<span style={{ opacity: moveP > 0.02 && eraseP < 0.2 ? 1 : 0.45, color: accentCol, fontWeight: 700 }}>
										{isPre ? "① 算符移至 ( 左外侧" : "① 算符移至 ) 右外侧"}
									</span>
									<span>→</span>
									<span style={{ opacity: eraseP > 0.05 ? 1 : 0.4, color: accentCol, fontWeight: 700 }}>
										② 擦掉全部括号
									</span>
									<span>→</span>
									<span style={{ opacity: eraseP > 0.7 ? 1 : 0.4, color: IRIS.text, fontWeight: 800 }}>
										{isPre ? `前缀：${FINAL_PREFIX.join(" ")}` : `后缀：${FINAL_POSTFIX.join(" ")}`}
									</span>
								</div>
							</div>
						);
					})() : (
					<>
					{/* 左栏：U 形开口符号栈（栈底在下、栈顶在上） */}
					<div
						style={{
							position: "absolute",
							top: 0,
							left: 0,
							width: 280,
							height: 242,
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
							<span style={{ fontSize: 14, fontWeight: 800, color: IRIS.text }}>
								符号栈（后进先出 LIFO）
							</span>
							<span
								style={{
									fontSize: 11.5,
									fontWeight: 700,
									color: IRIS.iris,
								}}
							>
								{currentStep.mode === "prefix"
									? "当前 < 栈顶弹"
									: "当前 ≤ 栈顶弹"}
							</span>
						</div>

						{/* U 形开放栈壁 */}
						<div
							style={{
								position: "relative",
								width: 220,
								height: 204,
								margin: "0 auto",
								borderLeft: `1.5px solid rgba(139, 124, 246, 0.40)`,
								borderRight: `1.5px solid rgba(139, 124, 246, 0.40)`,
								borderBottom: `2px solid ${IRIS.irisBright}`,
								borderBottomLeftRadius: 12,
								borderBottomRightRadius: 12,
								backgroundColor: "transparent",
								display: "flex",
								flexDirection: "column-reverse",
								alignItems: "center",
								padding: "8px 14px",
								gap: 4,
							}}
						>
							{stackItems.length === 0 ? (
								<span
									style={{
										margin: "auto",
										fontSize: 13,
										color: IRIS.textDim,
									}}
								>
									（空栈）
								</span>
							) : (
								stackItems.map((op, sIdx) => {
									const isTop = sIdx === stackItems.length - 1;
									const topHighlighted = isTop && currentStep.highlightTop;
									const pTag = PRECEDENCE[op];

									return (
										<div
											key={`${sIdx}-${op}`}
											style={{
												width: "100%",
												height: stackSlotH - 4,
												borderRadius: 6,
												backgroundColor: topHighlighted
													? tone.bg
													: "transparent",
												borderBottom: `1px solid ${
													topHighlighted ? tone.fg : IRIS.border
												}`,
												display: "flex",
												alignItems: "center",
												justifyContent: "space-between",
												padding: "0 14px",
											}}
										>
											<span
												style={{
													fontSize: 11,
													fontWeight: 700,
													color: topHighlighted ? tone.fg : IRIS.textDim,
												}}
											>
												{isTop ? "栈顶" : `#${sIdx + 1}`}
											</span>
											<span
												style={{
													fontFamily:
														"'JetBrains Mono Variable', ui-monospace, monospace",
													fontSize: 22,
													fontWeight: 900,
													color: topHighlighted ? tone.fg : IRIS.text,
												}}
											>
												{op}
											</span>
											<span
												style={{
													fontSize: 11,
													fontWeight: 700,
													color: IRIS.irisSoft,
												}}
											>
												{pTag === "界" ? "边界" : `级${pTag}`}
											</span>
										</div>
									);
								})
							)}
						</div>
					</div>

					{/* 垂直分割微线 */}
					<div
						style={{
							position: "absolute",
							top: 8,
							left: 304,
							width: 1,
							height: 224,
							backgroundColor: "rgba(0, 0, 0, 0.08)",
						}}
					/>

					{/* 右栏：输出表达式序列（与汇总对照） */}
					<div
						style={{
							position: "absolute",
							top: 0,
							left: outAreaLeft,
							width: 840,
							height: 242,
							display: "flex",
							flexDirection: "column",
							justifyContent:
								currentStep.mode === "summary" ? "space-between" : "flex-start",
						}}
					>
						{currentStep.mode === "summary" ? (
							/* 04 考场双重对照 + 加括号秒杀视图 */
							<div
								style={{
									display: "flex",
									flexDirection: "column",
									gap: 14,
									paddingTop: 4,
								}}
							>
								<div
									style={{
										padding: "10px 14px",
										borderBottom: `1.5px solid ${IRIS.border}`,
									}}
								>
									<div
										style={{
											fontSize: 12.5,
											fontWeight: 700,
											color: IRIS.iris,
											marginBottom: 4,
										}}
									>
										① 考场秒杀加括号式（按优先级全部配好括号）
									</div>
									<div
										style={{
											fontFamily:
												"'JetBrains Mono Variable', ui-monospace, monospace",
											fontSize: 21,
											fontWeight: 800,
											color: IRIS.text,
										}}
									>
										( ( a * ( b + c ) ) - ( d / e ) ) + f
									</div>
								</div>

								<div
									style={{
										display: "grid",
										gridTemplateColumns: "1fr 1fr",
										gap: 24,
									}}
								>
									<div
										style={{
											borderLeft: `3px solid ${IRIS.mint}`,
											paddingLeft: 12,
										}}
									>
										<div
											style={{
												fontSize: 13,
												fontWeight: 800,
												color: IRIS.mint,
											}}
										>
											后缀表达式（左扫 ≤ 弹栈 · 不用反转）
										</div>
										<div
											style={{
												fontFamily:
													"'JetBrains Mono Variable', ui-monospace, monospace",
												fontSize: 20,
												fontWeight: 900,
												color: IRIS.text,
												marginTop: 6,
												letterSpacing: 1.5,
											}}
										>
											{FINAL_POSTFIX.join(" ")}
										</div>
									</div>

									<div
										style={{
											borderLeft: `3px solid ${IRIS.iris}`,
											paddingLeft: 12,
										}}
									>
										<div
											style={{
												fontSize: 13,
												fontWeight: 800,
												color: IRIS.iris,
											}}
										>
											前缀表达式（右扫 &lt; 弹栈 · 整体反转）
										</div>
										<div
											style={{
												fontFamily:
													"'JetBrains Mono Variable', ui-monospace, monospace",
												fontSize: 20,
												fontWeight: 900,
												color: IRIS.text,
												marginTop: 6,
												letterSpacing: 1.5,
											}}
										>
											{FINAL_PREFIX.join(" ")}
										</div>
									</div>
								</div>
							</div>
						) : (
							<>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										marginBottom: 18,
									}}
								>
									<span
										style={{ fontSize: 14, fontWeight: 800, color: IRIS.text }}
									>
										{currentStep.mode === "prefix"
											? "① 临时输出序列（从右向左扫得，末步需反转）"
											: "后缀输出序列（左到右扫完即最终答案，无需反转）"}
									</span>
									<span style={{ fontSize: 12, color: IRIS.textDim }}>
										已输出 {outSettledCount} / {FINAL_POSTFIX.length}
									</span>
								</div>

								{/* 输出格列（11 个开放槽位，无繁重盒子） */}
								<div
									style={{
										display: "flex",
										alignItems: "center",
										gap: 12,
										height: 60,
									}}
								>
									{Array.from({ length: FINAL_POSTFIX.length }).map((_, i) => {
										const list =
											currentStep.actionKind === "reverse"
												? currentStep.outBefore
												: currentStep.outAfter;
										const val = i < outSettledCount ? list[i] : undefined;
										const isNew =
											!isInPause &&
											i >= currentStep.outBefore.length &&
											i < outSettledCount;

										return (
											<div
												key={i}
												style={{
													width: outSlotW - 12,
													height: 52,
													borderBottom: `1.5px solid ${
														val ? IRIS.irisBright : "rgba(0, 0, 0, 0.10)"
													}`,
													display: "flex",
													alignItems: "center",
													justifyContent: "center",
													opacity:
														currentStep.actionKind === "reverse" && !isInPause
															? 0.45
															: 1,
												}}
											>
												{val ? (
													<span
														style={{
															fontFamily:
																"'JetBrains Mono Variable', ui-monospace, monospace",
															fontSize: 25,
															fontWeight: 900,
															color: isNew ? tone.fg : IRIS.text,
														}}
													>
														{val}
													</span>
												) : (
													<span
														style={{
															fontSize: 15,
															color: IRIS.textDim,
															opacity: 0.25,
														}}
													>
														·
													</span>
												)}
											</div>
										);
									})}
								</div>

								{/* 若处于前缀模式，下方展示「② 整体反转得最终前缀表达式」 */}
								{currentStep.mode === "prefix" && (
									<div style={{ marginTop: 26 }}>
										<div
											style={{
												fontSize: 13.5,
												fontWeight: 800,
												color:
													reverseRevealCount > 0 ? IRIS.iris : IRIS.textDim,
												marginBottom: 10,
											}}
										>
											{reverseRevealCount > 0
												? "② 整体反转（首尾对调）=> 最终前缀表达式"
												: "② 待扫描清栈结束后，整体前后反转得最终前缀"}
										</div>
										<div
											style={{
												display: "flex",
												alignItems: "center",
												gap: 12,
												height: 52,
											}}
										>
											{FINAL_PREFIX.map((ch, idx) => {
												const shown = idx < reverseRevealCount;
												return (
													<div
														key={idx}
														style={{
															width: outSlotW - 12,
															height: 48,
															borderBottom: `2.5px solid ${
																shown
																	? IRIS.iris
																	: "rgba(99, 91, 214, 0.14)"
															}`,
															backgroundColor: shown
																? IRIS.irisGlow
																: "transparent",
															borderRadius: shown ? 8 : 0,
															display: "flex",
															alignItems: "center",
															justifyContent: "center",
														}}
													>
														{shown ? (
															<span
																style={{
																	fontFamily:
																		"'JetBrains Mono Variable', ui-monospace, monospace",
																	fontSize: 24,
																	fontWeight: 900,
																	color: IRIS.iris,
																}}
															>
																{ch}
															</span>
														) : (
															<span
																style={{
																	fontSize: 14,
																	color: IRIS.textDim,
																	opacity: 0.2,
																}}
															>
																·
															</span>
														)}
													</div>
												);
											})}
										</div>
									</div>
								)}
							</>
						)}
					</div>
					</>
					)}
				</div>
			</div>

			{/* 极简页脚 */}
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					paddingTop: 10,
					borderTop: "1px solid rgba(0, 0, 0, 0.06)",
					fontSize: 12.5,
					color: IRIS.textDim,
				}}
			>
				<span>
					核心区分：后缀「左扫、优先级 ≤ 栈顶弹、不用反转」　｜　前缀「右扫、优先级 &lt; 栈顶才弹、最后反转」
				</span>
				<span style={{ color: IRIS.irisSoft, fontWeight: 600 }}>
					Aqua Blog · 408 Expression Conversion
				</span>
			</div>
		</AbsoluteFill>
	);
}
