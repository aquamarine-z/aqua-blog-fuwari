import React from "react";
import {
	AbsoluteFill,
	interpolate,
	Sequence,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export interface D3DataJoinLessonProps extends Record<string, unknown> {
	lessonTitle?: string;
}

const INITIAL_DATA = [
	{ id: "A", value: 24, next: 42 },
	{ id: "B", value: 48, next: 22 },
	{ id: "C", value: 36, next: 56 },
	{ id: "D", value: 30, next: null },
] as const;

const PALETTE = {
	bg: "#0f172a",
	cardBg: "#1e293b",
	innerBg: "rgba(15, 23, 42, 0.55)",
	codeBg: "#0b1120",
	border: "rgba(148, 163, 184, 0.2)",
	textPrimary: "#f1f5f9",
	textMuted: "#94a3b8",
	gridLine: "rgba(148, 163, 184, 0.08)",
	accent: "#38bdf8",
	accentSoft: "rgba(56, 189, 248, 0.18)",
	danger: "#ef4444",
	dangerSoft: "rgba(239, 68, 68, 0.16)",
} as const;

export default function D3DataJoinLesson({
	lessonTitle = "D3.js Data Join 核心机制",
}: D3DataJoinLessonProps) {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();

	const {
		bg,
		cardBg,
		innerBg,
		codeBg,
		border,
		textPrimary,
		textMuted,
		gridLine,
		accent,
		accentSoft,
		danger,
		dangerSoft,
	} = PALETTE;

	const phase: 1 | 2 | 3 = frame < 95 ? 1 : frame < 195 ? 2 : 3;
	const enterProgress = spring({
		frame: Math.max(0, frame - 95),
		fps,
		config: { damping: 14, stiffness: 110 },
	});
	const updateProgress = spring({
		frame: Math.max(0, frame - 195),
		fps,
		config: { damping: 14, stiffness: 100 },
	});

	const headerOpacity = interpolate(frame, [0, 18], [0, 1], {
		extrapolateRight: "clamp",
	});

	const phaseTag =
		phase === 1
			? "01 · 准备数据数组"
			: phase === 2
				? "02 · .data().enter() 绑定创建"
				: "03 · update() 与 exit() 过渡";

	const codeSnippet =
		phase === 1
			? `const data = [24, 48, 36, 30];\nconst svg = d3.select("#stage");`
			: phase === 2
				? `svg.selectAll("rect")\n  .data(data).enter()\n  .append("rect").attr("height", d => d * 4);`
				: `bars.data([42, 22, 56])\n  .transition().attr("height", d => d * 4)\n  .exit().style("opacity", 0).remove();`;

	return (
		<AbsoluteFill
			style={{
				backgroundColor: bg,
				color: textPrimary,
				fontFamily:
					"'Roboto', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
				padding: 48,
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				backgroundImage: `radial-gradient(${gridLine} 1.5px, transparent 1.5px)`,
				backgroundSize: "28px 28px",
			}}
		>
			{/* Top Bar */}
			<div
				style={{
					opacity: headerOpacity,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 16 }}>
					<div
						style={{
							width: 14,
							height: 44,
							borderRadius: 7,
							background: accent,
						}}
					/>
					<div>
						<div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -0.5 }}>
							{lessonTitle}
						</div>
						<div style={{ fontSize: 18, color: textMuted, marginTop: 2 }}>
							Remotion 交互教学动画示例 · 30 fps
						</div>
					</div>
				</div>

				<div
					style={{
						padding: "10px 20px",
						borderRadius: 999,
						backgroundColor: cardBg,
						border: `1.5px solid ${border}`,
						fontSize: 20,
						fontWeight: 700,
						color: accent,
					}}
				>
					{phaseTag}
				</div>
			</div>

			{/* Main Stage */}
			<div
				style={{
					display: "grid",
					gridTemplateColumns: "0.95fr 1.25fr",
					gap: 32,
					alignItems: "stretch",
					flex: 1,
					marginTop: 28,
					marginBottom: 24,
				}}
			>
				{/* Left: Data Array & Code */}
				<div
					style={{
						backgroundColor: cardBg,
						border: `1.5px solid ${border}`,
						borderRadius: 24,
						padding: 28,
						display: "flex",
						flexDirection: "column",
						justifyContent: "space-between",
					}}
				>
					<div>
						<div
							style={{
								fontSize: 18,
								fontWeight: 700,
								color: textMuted,
								marginBottom: 18,
								textTransform: "uppercase",
								letterSpacing: 1,
							}}
						>
							Data Array (JS)
						</div>
						<div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
							{INITIAL_DATA.map((item, idx) => {
								const appear = spring({
									frame: Math.max(0, frame - idx * 8),
									fps,
									config: { damping: 14, stiffness: 130 },
								});
								const isExiting = phase === 3 && item.next === null;
								const exitFade = isExiting
									? interpolate(updateProgress, [0, 1], [1, 0.28])
									: 1;
								const displayedVal =
									phase === 3 && item.next !== null
										? Math.round(
												interpolate(
													updateProgress,
													[0, 1],
													[item.value, item.next],
												),
											)
										: item.value;

								return (
									<div
										key={item.id}
										style={{
											transform: `translateY(${(1 - appear) * 18}px)`,
											opacity: appear * exitFade,
											display: "flex",
											alignItems: "center",
											justifyContent: "space-between",
											padding: "12px 18px",
											borderRadius: 14,
											border: `1.5px solid ${
												isExiting
													? danger
													: phase >= 2
														? accent
														: border
											}`,
											backgroundColor: innerBg,
										}}
									>
										<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
											<span
												style={{
													width: 32,
													height: 32,
													borderRadius: 10,
													display: "inline-flex",
													alignItems: "center",
													justifyContent: "center",
													fontWeight: 800,
													fontSize: 16,
													backgroundColor: isExiting ? dangerSoft : accentSoft,
													color: isExiting ? danger : accent,
												}}
											>
												{item.id}
											</span>
											<span style={{ fontSize: 19, fontWeight: 600 }}>
												{isExiting ? "exit (移除)" : `datum[${idx}]`}
											</span>
										</div>
										<span
											style={{
												fontFamily: "monospace",
												fontSize: 22,
												fontWeight: 800,
											}}
										>
											{displayedVal}
										</span>
									</div>
								);
							})}
						</div>
					</div>

					{/* Synced Code Box */}
					<div
						style={{
							marginTop: 18,
							padding: "16px 18px",
							borderRadius: 16,
							backgroundColor: codeBg,
							color: "#e2e8f0",
							fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
							fontSize: 16,
							lineHeight: 1.55,
							whiteSpace: "pre",
							border: `1px solid ${border}`,
						}}
					>
						{codeSnippet}
					</div>
				</div>

				{/* Right: SVG Stage */}
				<div
					style={{
						backgroundColor: cardBg,
						border: `1.5px solid ${border}`,
						borderRadius: 24,
						padding: 28,
						display: "flex",
						flexDirection: "column",
					}}
				>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: 16,
						}}
					>
						<span
							style={{
								fontSize: 18,
								fontWeight: 700,
								color: textMuted,
								textTransform: "uppercase",
								letterSpacing: 1,
							}}
						>
							SVG DOM 映射输出
						</span>
						<span style={{ fontSize: 16, color: textMuted }}>
							{phase === 1
								? "等待 .enter() 创建节点"
								: phase === 2
									? "已生成 4 个 <rect>"
									: "3 个更新 · 1 个退出"}
						</span>
					</div>

					<div
						style={{
							flex: 1,
							display: "flex",
							alignItems: "flex-end",
							justifyContent: "space-around",
							padding: "24px 16px 16px",
							borderRadius: 18,
							backgroundColor: innerBg,
							position: "relative",
						}}
					>
						{INITIAL_DATA.map((item) => {
							const barAppear =
								phase === 1
									? 0
									: spring({
											frame: Math.max(0, frame - 95),
											fps,
											config: { damping: 13, stiffness: 110 },
										});
							const isExiting = phase === 3 && item.next === null;
							const currentVal =
								phase === 3 && item.next !== null
									? interpolate(
											updateProgress,
											[0, 1],
											[item.value, item.next],
										)
									: item.value;

							const maxBarPx = 280;
							const targetHeight = (currentVal / 60) * maxBarPx * barAppear;
							const exitOpacity = isExiting
								? interpolate(updateProgress, [0, 0.85], [1, 0], {
										extrapolateRight: "clamp",
									})
								: 1;
							const exitShift = isExiting
								? interpolate(updateProgress, [0, 1], [0, 36])
								: 0;

							return (
								<div
									key={item.id}
									style={{
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										gap: 12,
										opacity: (phase === 1 ? 0.16 : 1) * exitOpacity,
										transform: `translateY(${exitShift}px)`,
									}}
								>
									<span
										style={{
											fontFamily: "monospace",
											fontSize: 20,
											fontWeight: 700,
											color: textPrimary,
										}}
									>
										{phase === 1 ? "--" : Math.round(currentVal)}
									</span>
									<div
										style={{
											width: 82,
											height: Math.max(12, targetHeight),
											borderRadius: "14px 14px 6px 6px",
											background: isExiting ? danger : accent,
											opacity: phase === 1 ? 0.25 : 0.9,
										}}
									/>
									<span
										style={{
											fontSize: 18,
											fontWeight: 700,
											color: textMuted,
										}}
									>
										rect[{item.id}]
									</span>
								</div>
							);
						})}

						<Sequence from={0} durationInFrames={95}>
							<div
								style={{
									position: "absolute",
									inset: 0,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									pointerEvents: "none",
								}}
							>
								<div
									style={{
										padding: "12px 24px",
										borderRadius: 14,
										backgroundColor: cardBg,
										border: `1.5px solid ${border}`,
										fontSize: 20,
										fontWeight: 700,
										color: textMuted,
									}}
								>
									SVG 画布已就绪，等待数据绑定...
								</div>
							</div>
						</Sequence>
					</div>
				</div>
			</div>

			{/* Footer step bar */}
			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					alignItems: "center",
					fontSize: 16,
					color: textMuted,
				}}
			>
				<span>Fuwari · Remotion Player 教学组件</span>
				<span>
					Frame {Math.round(frame)} / 300 · EnterProgress {Math.round(enterProgress * 100)}%
				</span>
			</div>
		</AbsoluteFill>
	);
}
