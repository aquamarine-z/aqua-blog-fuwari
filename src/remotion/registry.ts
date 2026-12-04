import type { RemotionCompositionMeta, RemotionRegistryEntry } from "./types";

export const REMOTION_REGISTRY = {
	"d3-data-join": {
		id: "d3-data-join",
		title: "D3.js Data Join 动态图解（enter / update / exit）",
		subtitle: "用可拖拽进度条与章节跳转直观理解 D3 数据绑定生命周期",
		badge: "教学动画",
		durationInFrames: 300,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "D3.js Data Join 核心机制",
		},
		chapters: [
			{ label: "01 数据准备", frame: 0, description: "原始数组与 SVG 画布就绪" },
			{ label: "02 .enter() 创建", frame: 95, description: "将数组映射生成对应 SVG 元素" },
			{ label: "03 .transition() 更新与退出", frame: 195, description: "新数据过渡更新，多余节点 exit() 移除" },
		],
		loader: () => import("./compositions/D3DataJoinLesson"),
	},
	"kmp-next-handcalc": {
		id: "kmp-next-handcalc",
		title: "408 KMP 数组手算全解（PM / 两种 next / nextval）",
		subtitle: "样例 P = \"a a b c a a a b\" 逐位高亮推导依据与来源、双指针箭头非线形丝滑过渡",
		badge: "408 考点精讲",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 4944,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "KMP 数组手算全流程（PM · 两种 next · nextval）",
		},
		chapters: [
			{ label: "01 题干列式", frame: 0, description: "五行列式全貌与 8 类考法样例说明" },
			{ label: "02 手算 PM", frame: 162, description: "逐位求最长相等真前后缀，含 j=7 连续回退 k=2→1" },
			{ label: "03 next(0起点)", frame: 1443, description: "首位填 -1，其余逐位从左上方 PM[j-1] 右移抄写" },
			{ label: "04 next(1起点)", frame: 2460, description: "逐位演示从 next₀ 复制下移、+1 后过渡到 408 标准 next₁" },
			{ label: "05 nextval", frame: 3621, description: "逐位比 P[j] 与 P[k]，含 j=6 链式继承与 j=8 非零跳" },
			{ label: "06 速记口诀", frame: 4740, description: "全表复盘与 408 考场三步闭环总结" },
		],
		loader: () => import("./compositions/KmpHandCalcLesson"),
	},
	"infix-prefix-postfix": {
		id: "infix-prefix-postfix",
		title: "408 中缀表达式手算转后缀 / 前缀（含符号栈过程）",
		subtitle: "样例 a*(b+c)-d/e+f 演示左扫 ≤ 弹栈与右扫 < 弹栈差异、括号壁垒、同级陷阱与结果反转",
		badge: "408 栈与表达式",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 5034,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "中缀表达式手算转后缀 / 前缀（含符号栈过程）",
		},
		chapters: [
			{ label: "01 题干与规则", frame: 0, description: "对比中缀转后缀与前缀的核心扫描方向及弹栈规则" },
			{ label: "02 转后缀(左扫)", frame: 147, description: "从左向右扫描，遇到 ≤ 栈顶弹栈（含 + 撞 - 同级弹栈陷阱）" },
			{ label: "03 转前缀(右扫)", frame: 2259, description: "从右向左扫描，严格 < 栈顶才弹（同级压栈）并整体反转" },
			{ label: "04 加括号秒杀", frame: 4413, description: "逐步演示单算式加括号 -> 移到左/右括号外 -> 擦掉括号得前缀与后缀" },
		],
		loader: () => import("./compositions/InfixConversionLesson"),
	},
	"external-sort-loser-tree": {
		id: "external-sort-loser-tree",
		title: "408 外部排序全解（置换-选择 · 败者树 · 最佳归并）",
		subtitle: "详解置换-选择建不等长归并段、4路败者树 log₂k 重构机制，以及虚段配平与 I/O 次数速算",
		badge: "408 外部排序",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 5654,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "外部排序全解（置换-选择 · 败者树 · 最佳归并）",
		},
		chapters: [
			{ label: "01 宏观两阶段", frame: 0, description: "初始化归并段与多路平衡归并总体架构" },
			{ label: "02 置换选择建段", frame: 186, description: "WA移入归并段与FI读入分步拆解，生成 R1/R2/R3" },
			{ label: "03 败者树归并", frame: 3151, description: "4路败者树出队、补入、逐层停顿攀爬与连线标注" },
			{ label: "04 最佳树与I/O", frame: 5111, description: "输入输出缓冲区流转、补虚段 0 公式与 WPL 读写次数" },
		],
		loader: () => import("./compositions/ExternalSortLesson"),
	},
} satisfies Record<string, RemotionRegistryEntry<any>>;

export type RemotionCompositionId = keyof typeof REMOTION_REGISTRY;

export function getRemotionEntry(id: string): RemotionRegistryEntry | undefined {
	return (REMOTION_REGISTRY as Record<string, RemotionRegistryEntry>)[id];
}

export function getRemotionMeta(id: string): RemotionCompositionMeta | undefined {
	const entry = getRemotionEntry(id);
	if (!entry) return undefined;
	const { loader: _loader, ...meta } = entry;
	return meta;
}
