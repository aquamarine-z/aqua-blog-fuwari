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
		durationInFrames: 3369,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "KMP 数组手算全流程（PM · 两种 next · nextval）",
		},
		chapters: [
			{ label: "01 题干列式", frame: 0, description: "五行列式全貌与 8 类考法样例说明" },
			{ label: "02 手算 PM", frame: 117, description: "逐位求最长相等真前后缀，含 j=7 连续回退 k=2→1" },
			{ label: "03 next(0起点)", frame: 993, description: "首位填 -1，其余逐位从左上方 PM[j-1] 右移抄写" },
			{ label: "04 next(1起点)", frame: 1650, description: "逐位演示从 next₀ 复制下移、+1 后过渡到 408 标准 next₁" },
			{ label: "05 nextval", frame: 2451, description: "逐位比 P[j] 与 P[k]，含 j=6 链式继承与 j=8 非零跳" },
			{ label: "06 速记口诀", frame: 3210, description: "全表复盘与 408 考场三步闭环总结" },
		],
		loader: () => import("./compositions/KmpHandCalcLesson"),
	},
	"kmp-match-execution": {
		id: "kmp-match-execution",
		title: "408 KMP 模式匹配全流程（next · nextval · 0/1起点对照）",
		subtitle: "主串 S=\"cacaabcaaaabcaaab\" 对照模式 P=\"aabcaaab\"：演示 i 不回溯滑动、next₁ 冗余对比 vs nextval₁ 加速直达",
		badge: "408 考点精讲",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 1974,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "KMP 模式匹配全流程（next · nextval · 0/1起点对照）",
		},
		chapters: [
			{ label: "01 题干与双表", frame: 0, description: "固定主串 i 不回溯规则与 1/0 起点查询表对照" },
			{ label: "02 next₁ 完整匹配", frame: 135, description: "体验 j=1 边界与 j=2/j=8 两处冗余停顿（共 20 次比对）" },
			{ label: "03 nextval 加速直达", frame: 1158, description: "一步跳过冗余对比直滑目标列（20 次减至 18 次）" },
			{ label: "04 0/1起点对照", frame: 1824, description: "1起点 j=0 与 0起点 j=-1 代码等价公式与时间复杂度总结" },
		],
		loader: () => import("./compositions/KmpMatchLesson"),
	},
	"infix-prefix-postfix": {
		id: "infix-prefix-postfix",
		title: "408 中缀表达式手算转后缀 / 前缀（含符号栈过程）",
		subtitle: "样例 a*(b+c)-d/e+f 演示左扫 ≤ 弹栈与右扫 < 弹栈差异、括号壁垒、同级陷阱与结果反转",
		badge: "408 栈与表达式",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 3234,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "中缀表达式手算转后缀 / 前缀（含符号栈过程）",
		},
		chapters: [
			{ label: "01 题干与规则", frame: 0, description: "对比中缀转后缀与前缀的核心扫描方向及弹栈规则" },
			{ label: "02 转后缀(左扫)", frame: 102, description: "从左向右扫描，遇到 ≤ 栈顶弹栈（含 + 撞 - 同级弹栈陷阱）" },
			{ label: "03 转前缀(右扫)", frame: 1404, description: "从右向左扫描，严格 < 栈顶才弹（同级压栈）并整体反转" },
			{ label: "04 加括号秒杀", frame: 2748, description: "逐步演示单算式加括号 -> 移到左/右括号外 -> 擦掉括号得前缀与后缀" },
		],
		loader: () => import("./compositions/InfixConversionLesson"),
	},
	"aoe-critical-path": {
		id: "aoe-critical-path",
		title: "408 AOE 网关键路径全解（ve · vl · e · l 计算精讲）",
		subtitle: "6 顶点 8 活动 DAG 双视图演练：顺推取 max 算 ve、逆推取 min 算 vl、e/l/d 公式与关键路陷阱",
		badge: "408 图与关键路径",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 1479,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "AOE 网关键路径全解（ve · vl · e · l 计算精讲）",
		},
		chapters: [
			{ label: "01 结构与公式", frame: 0, description: "AOE 顶点事件与有向边活动定义及四大公式总览" },
			{ label: "02 顺推算 ve", frame: 90, description: "从源点 V1=0 按拓扑序逐点顺推，汇合取 max 定总工期" },
			{ label: "03 逆推算 vl", frame: 514, description: "从汇点 V6=8 逆拓扑序逐点回推取 min，回到 V1=0 验算" },
			{ label: "04 e/l 与关键路", frame: 933, description: "逐条边算 e=ve(尾) 与 l=vl(头)−w，锁定 d=0 关键路径" },
		],
		loader: () => import("./compositions/AoeCriticalPathLesson"),
	},
	"btree-ops": {
		id: "btree-ops",
		title: "408 5 阶 B 树全解（定义 · 级联分裂 · 双方案删除与降高）",
		subtitle: "单一 5 阶 B 树贯穿：h=2→h=3 级联裂变、左右借位/前驱后继/左右合并双方案同标及自然降高 h=3→2",
		badge: "408 查找与B树",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 1774,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "5 阶 B 树全解（定义 · 级联分裂 · 双方案删除与降高）",
		},
		chapters: [
			{ label: "01 定义与约束", frame: 0, description: "5 阶 B 树关键字界限 [2, 4] 与同层 n+1 个失败节点 F" },
			{ label: "02 插入与分裂", frame: 174, description: "每次从根逐层比较找位再插入，含 92 级联裂变与 3 层定位 18" },
			{ label: "03 删除与合并", frame: 938, description: "同标左右借位/前驱后继/左右合并双方案及级联降高（h: 3→2）" },
			{ label: "04 公式与总结", frame: 1630, description: "最小/最大高度公式与双方案通则总览" },
		],
		loader: () => import("./compositions/BTreeOpsLesson"),
	},
	"external-sort-loser-tree": {
		id: "external-sort-loser-tree",
		title: "408 外部排序全解（置换-选择 · 败者树 · 最佳归并）",
		subtitle: "详解置换-选择建不等长归并段、4路败者树 log₂k 重构机制，以及虚段配平与 I/O 次数速算",
		badge: "408 外部排序",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 4439,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "外部排序全解（置换-选择 · 败者树 · 最佳归并）",
		},
		chapters: [
			{ label: "01 宏观两阶段", frame: 0, description: "初始化归并段与多路平衡归并总体架构" },
			{ label: "02 置换选择建段", frame: 141, description: "WA移入归并段与FI读入分步拆解，生成 R1/R2/R3" },
			{ label: "03 败者树归并", frame: 2071, description: "4路败者树出队、补入、逐层停顿攀爬与连线标注" },
			{ label: "04 最佳树与I/O", frame: 4031, description: "输入输出缓冲区流转、补虚段 0 公式与 WPL 读写次数" },
		],
		loader: () => import("./compositions/ExternalSortLesson"),
	},
	"heap-sort-ops": {
		id: "heap-sort-ops",
		title: "408 堆排序全解（建堆 · 插入 · 取出归位）",
		subtitle: "完全二叉树与 1 起始数组同步联动：i = ⌊n/2⌋..1 下坠建大堆、尾插 60 上浮及逐轮取出归位排序",
		badge: "408 内部排序",
		stageBg: "#FFFFFF",
		stageAccent: "#8B7CF6",
		durationInFrames: 1300,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "堆排序全解（建堆 · 插入 · 取出归位）",
		},
		chapters: [
			{ label: "01 结构与映射", frame: 0, description: "1 起始数组 A[1..n] 与完全二叉树下标映射关系" },
			{ label: "02 建大根堆", frame: 90, description: "从 ⌊n/2⌋ 到 1 逐节点下坠，含 i=1 连续两层下坠" },
			{ label: "03 插入上浮", frame: 395, description: "新元素 60 放末尾 A[8] 后沿 ⌊i/2⌋ 向上对比交换" },
			{ label: "04 取出与排序", frame: 685, description: "堆顶与堆尾互换、堆规模 −1、下坠重建与 408 考点总结" },
		],
		loader: () => import("./compositions/HeapSortLesson"),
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
