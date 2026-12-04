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
		stageBg: "#0B0A14",
		durationInFrames: 2424,
		fps: 30,
		width: 1280,
		height: 720,
		defaultProps: {
			lessonTitle: "KMP 数组手算全流程（PM · 两种 next · nextval）",
		},
		chapters: [
			{ label: "01 题干列式", frame: 0, description: "五行列式全貌与 8 类考法样例说明" },
			{ label: "02 手算 PM", frame: 90, description: "逐位求最长相等真前后缀，含 j=7 连续回退 k=2→1" },
			{ label: "03 next(0起点)", frame: 723, description: "首位填 -1，其余逐位从左上方 PM[j-1] 右移抄写" },
			{ label: "04 next(1起点)", frame: 1164, description: "逐位演示从 next₀ 复制下移、+1 后过渡到 408 标准 next₁" },
			{ label: "05 nextval", frame: 1749, description: "逐位比 P[j] 与 P[k]，含 j=6 链式继承与 j=8 非零跳" },
			{ label: "06 速记口诀", frame: 2292, description: "全表复盘与 408 考场三步闭环总结" },
		],
		loader: () => import("./compositions/KmpHandCalcLesson"),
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
