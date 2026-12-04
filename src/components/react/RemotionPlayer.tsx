import { Player, type PlayerRef } from "@remotion/player";
import {
	Film,
	Maximize2,
	Minimize2,
	Pause,
	Play,
	RotateCcw,
	SkipBack,
	SkipForward,
	Volume2,
	VolumeX,
} from "lucide-react";
import React, {
	Component,
	type ComponentType,
	type ErrorInfo,
	type ReactNode,
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { cn } from "@/lib/utils";
import { getRemotionEntry } from "@/remotion/registry";
import type { RemotionChapter } from "@/remotion/types";

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const PLAYER_STYLE: React.CSSProperties = { width: "100%", height: "100%" };
const renderPlayerLoading = () => (
	<div className="flex h-full w-full items-center justify-center text-sm text-white/70">
		准备播放中...
	</div>
);
const renderPlayerError = ({ error }: { error: Error }) => (
	<div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-red-400">
		<span>视频渲染异常：{error.message}</span>
	</div>
);

export interface RemotionPlayerProps<
	TProps extends Record<string, unknown> = Record<string, unknown>,
> {
	/** 注册表中的视频 ID（在 MDX / Astro 跨岛传递时使用） */
	id?: string;
	/** 直接传入的 Remotion 合成组件（在 TSX 内直接组合时使用） */
	component?: ComponentType<TProps>;
	/** 传给 Remotion 合成组件的自定义参数 */
	inputProps?: TProps;
	/** 标题（未传时优先读取注册表配置） */
	title?: string;
	/** 副标题或说明 */
	subtitle?: string;
	/** 顶部角标文案 */
	badge?: string;
	/** 动画舞台隔离底色（未传时默认 #0f172a） */
	stageBg?: string;
	/** 总帧数 */
	durationInFrames?: number;
	/** 帧率 */
	fps?: number;
	/** 合成逻辑宽度 */
	width?: number;
	/** 合成逻辑高度 */
	height?: number;
	/** 教学章节标记 */
	chapters?: RemotionChapter[];
	/** 是否循环播放，默认 true */
	loop?: boolean;
	/** 是否自动播放，默认 false */
	autoPlay?: boolean;
	/** 初始是否静音，默认 true（避免无音频教学动画唤醒 AudioContext 阻塞播放或打断背景音乐） */
	muted?: boolean;
	/** 初始倍速，默认 1 */
	playbackRate?: number;
	/** 是否显示自定义教学控制栏，默认 true */
	showControls?: boolean;
	/** 是否改用 Remotion 原生底部控制条，默认 false */
	nativeControls?: boolean;
	/** 是否显示章节跳转栏，默认 true（有 chapters 时） */
	showChapters?: boolean;
	/** 容器附加类名 */
	className?: string;
}

class PlayerErrorBoundary extends Component<
	{ children: ReactNode },
	{ error: Error | null }
> {
	state: { error: Error | null } = { error: null };

	static getDerivedStateFromError(error: Error) {
		return { error };
	}

	componentDidCatch(error: Error, info: ErrorInfo) {
		console.error("[RemotionPlayer] Render error:", error, info);
	}

	render() {
		if (this.state.error) {
			return (
				<div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-red-500">
					<span className="font-semibold">视频组件加载失败</span>
					<code className="max-w-full overflow-x-auto rounded bg-red-500/10 px-3 py-1 text-xs">
						{this.state.error.message}
					</code>
				</div>
			);
		}
		return this.props.children;
	}
}

function formatTimecode(frame: number, fps: number): string {
	const totalSeconds = Math.max(0, Math.floor(frame / Math.max(1, fps)));
	const mins = Math.floor(totalSeconds / 60);
	const secs = totalSeconds % 60;
	return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function RemotionPlayer<
	TProps extends Record<string, unknown> = Record<string, unknown>,
>({
	id,
	component,
	inputProps,
	title,
	subtitle,
	badge,
	stageBg,
	durationInFrames,
	fps,
	width,
	height,
	chapters,
	loop = true,
	autoPlay = false,
	muted = true,
	playbackRate: initialPlaybackRate = 1,
	showControls = true,
	nativeControls = false,
	showChapters = true,
	className,
}: RemotionPlayerProps<TProps>) {
	const entry = useMemo(() => (id ? getRemotionEntry(id) : undefined), [id]);

	const LazyComponent = useMemo(() => {
		if (component) return component;
		if (!entry) return null;
		return React.lazy(entry.loader);
	}, [component, entry]);

	const resolvedTitle = title ?? entry?.title;
	const resolvedSubtitle = subtitle ?? entry?.subtitle;
	const resolvedBadge = badge ?? entry?.badge ?? "Remotion 动画";
	const resolvedStageBg = stageBg ?? entry?.stageBg ?? "#0f172a";
	const resolvedDuration = Math.max(1, durationInFrames ?? entry?.durationInFrames ?? 300);
	const resolvedFps = Math.max(1, fps ?? entry?.fps ?? 30);
	const resolvedWidth = Math.max(1, width ?? entry?.width ?? 1280);
	const resolvedHeight = Math.max(1, height ?? entry?.height ?? 720);
	const resolvedChapters = chapters ?? entry?.chapters ?? [];

	const playerRef = useRef<PlayerRef | null>(null);
	const [playerInstance, setPlayerInstance] = useState<PlayerRef | null>(null);
	const handlePlayerRef = useCallback((instance: PlayerRef | null) => {
		playerRef.current = instance;
		setPlayerInstance(instance);
	}, []);
	const [mounted, setMounted] = useState(false);
	const [isPlaying, setIsPlaying] = useState(autoPlay);
	const [currentFrame, setCurrentFrame] = useState(0);
	const [isMuted, setIsMuted] = useState(muted);
	const [isFullscreen, setIsFullscreen] = useState(false);
	const [rate, setRate] = useState(initialPlaybackRate);

	useEffect(() => {
		setMounted(true);
	}, []);

	useEffect(() => {
		const player = playerInstance;
		if (!player) return;

		const onFrameUpdate = ({ detail }: { detail: { frame: number } }) => {
			setCurrentFrame(Math.round(detail.frame));
		};
		const onPlay = () => setIsPlaying(true);
		const onPause = () => setIsPlaying(false);
		const onEnded = () => {
			if (!loop) setIsPlaying(false);
		};
		const onMuteChange = ({ detail }: { detail: { isMuted: boolean } }) => {
			setIsMuted(detail.isMuted);
		};
		const onRateChange = ({ detail }: { detail: { playbackRate: number } }) => {
			setRate(detail.playbackRate);
		};
		const onFullscreenChange = ({
			detail,
		}: {
			detail: { isFullscreen: boolean };
		}) => {
			setIsFullscreen(detail.isFullscreen);
		};

		player.addEventListener("frameupdate", onFrameUpdate);
		player.addEventListener("play", onPlay);
		player.addEventListener("pause", onPause);
		player.addEventListener("ended", onEnded);
		player.addEventListener("mutechange", onMuteChange);
		player.addEventListener("ratechange", onRateChange);
		player.addEventListener("fullscreenchange", onFullscreenChange);

		return () => {
			player.removeEventListener("frameupdate", onFrameUpdate);
			player.removeEventListener("play", onPlay);
			player.removeEventListener("pause", onPause);
			player.removeEventListener("ended", onEnded);
			player.removeEventListener("mutechange", onMuteChange);
			player.removeEventListener("ratechange", onRateChange);
			player.removeEventListener("fullscreenchange", onFullscreenChange);
		};
	}, [playerInstance, loop]);

	useEffect(() => {
		return () => {
			playerRef.current?.pause();
		};
	}, []);

	const mergedInputProps = useMemo(
		() => ({
			...(entry?.defaultProps ?? {}),
			...(inputProps ?? {}),
		}),
		[entry?.defaultProps, inputProps],
	);

	const maxFrame = Math.max(0, resolvedDuration - 1);
	const progressPct = maxFrame > 0 ? Math.min(100, (currentFrame / maxFrame) * 100) : 0;

	const activeChapterIdx = useMemo(() => {
		if (resolvedChapters.length === 0) return -1;
		let idx = 0;
		for (let i = 0; i < resolvedChapters.length; i++) {
			if (currentFrame >= resolvedChapters[i].frame) {
				idx = i;
			}
		}
		return idx;
	}, [currentFrame, resolvedChapters]);

	const handleTogglePlay = useCallback((e?: React.SyntheticEvent) => {
		playerRef.current?.toggle(e);
	}, []);

	const handleSeek = useCallback(
		(targetFrame: number) => {
			const clamped = Math.max(0, Math.min(maxFrame, Math.round(targetFrame)));
			setCurrentFrame(clamped);
			playerRef.current?.seekTo(clamped);
		},
		[maxFrame],
	);

	const handleRestart = useCallback(() => {
		handleSeek(0);
		playerRef.current?.play();
	}, [handleSeek]);

	const handleCycleRate = useCallback(() => {
		const idx = PLAYBACK_RATES.indexOf(rate as (typeof PLAYBACK_RATES)[number]);
		const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
		setRate(nextRate);
	}, [rate]);

	const handleToggleMute = useCallback(() => {
		const player = playerRef.current;
		if (!player) return;
		if (player.isMuted()) {
			player.unmute();
		} else {
			player.mute();
		}
	}, []);

	const handleToggleFullscreen = useCallback(() => {
		const player = playerRef.current;
		if (!player) return;
		if (player.isFullscreen()) {
			player.exitFullscreen();
		} else {
			player.requestFullscreen();
		}
	}, []);

	const handleKeyDown = useCallback(
		(e: React.KeyboardEvent<HTMLDivElement>) => {
			if (e.target instanceof HTMLInputElement) return;
			if (e.code === "Space") {
				e.preventDefault();
				handleTogglePlay();
			} else if (e.code === "ArrowLeft") {
				e.preventDefault();
				handleSeek(currentFrame - resolvedFps);
			} else if (e.code === "ArrowRight") {
				e.preventDefault();
				handleSeek(currentFrame + resolvedFps);
			}
		},
		[currentFrame, handleSeek, handleTogglePlay, resolvedFps],
	);

	if (!LazyComponent) {
		return (
			<div
				className={cn(
					"not-prose my-6 rounded-[var(--radius-large)] border border-red-500/30 bg-red-500/5 p-5 text-sm text-red-500",
					className,
				)}
			>
				未找到 Remotion 视频配置{id ? `（id="${id}"）` : ""}，请检查{" "}
				<code>src/remotion/registry.ts</code> 或传入 <code>component</code> 属性。
			</div>
		);
	}

	return (
		<section
			className={cn(
				"not-prose remotion-player-shell my-6 overflow-hidden rounded-[var(--radius-large)] border border-[var(--line-divider)] bg-[var(--card-bg)] shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
				className,
			)}
			tabIndex={0}
			onKeyDown={handleKeyDown}
			aria-label={resolvedTitle || "Remotion 教学视频播放器"}
		>
			{/* Header */}
			{(resolvedTitle || resolvedBadge) && (
				<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-divider)] px-4 py-3 md:px-5">
					<div className="flex min-w-0 items-center gap-2.5">
						<span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--btn-regular-bg)] text-[var(--primary)]">
							<Film className="h-4 w-4" />
						</span>
						<div className="min-w-0">
							{resolvedTitle && (
								<div className="truncate text-sm font-bold text-90 md:text-base">
									{resolvedTitle}
								</div>
							)}
							{resolvedSubtitle && (
								<div className="truncate text-xs text-50">
									{resolvedSubtitle}
								</div>
							)}
						</div>
					</div>
					<div className="flex items-center gap-2">
						<span className="rounded-full bg-[var(--btn-regular-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
							{resolvedBadge}
						</span>
						<span className="hidden font-mono text-xs text-50 sm:inline">
							{formatTimecode(currentFrame, resolvedFps)} /{" "}
							{formatTimecode(resolvedDuration, resolvedFps)}
						</span>
					</div>
				</div>
			)}

			{/* Video Stage */}
			<div
				className="remotion-stage relative w-full overflow-hidden"
				style={{
					aspectRatio: `${resolvedWidth} / ${resolvedHeight}`,
					backgroundColor: resolvedStageBg,
				}}
			>
				{mounted ? (
					<PlayerErrorBoundary>
						<Suspense
							fallback={
								<div className="flex h-full w-full items-center justify-center text-sm text-white/70">
									正在加载教学动画...
								</div>
							}
						>
							<Player
								ref={handlePlayerRef}
								component={LazyComponent}
								inputProps={mergedInputProps}
								durationInFrames={resolvedDuration}
								compositionWidth={resolvedWidth}
								compositionHeight={resolvedHeight}
								fps={resolvedFps}
								loop={loop}
								autoPlay={autoPlay}
								initiallyMuted={muted}
								playbackRate={rate}
								controls={nativeControls}
								clickToPlay={true}
								doubleClickToFullscreen={true}
								allowFullscreen={true}
								spaceKeyToPlayOrPause={false}
								style={PLAYER_STYLE}
								renderLoading={renderPlayerLoading}
								errorFallback={renderPlayerError}
							/>
						</Suspense>
					</PlayerErrorBoundary>
				) : (
					<div className="flex h-full w-full flex-col items-center justify-center gap-3 text-white/75">
						<div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
							<Play className="ml-0.5 h-5 w-5" />
						</div>
						<span className="text-xs">教学动画准备中...</span>
					</div>
				)}

				{/* Subtle unplayed center play prompt (clicks pass through to Player) */}
				{mounted && showControls && !nativeControls && !isPlaying && currentFrame === 0 && (
					<button
						type="button"
						onClick={handleTogglePlay}
						aria-label="播放教学视频"
						className="group absolute inset-0 flex items-center justify-center bg-black/15 transition-colors hover:bg-black/25"
					>
						<span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-lg transition-transform group-hover:scale-105">
							<Play className="ml-0.5 h-6 w-6 fill-current" />
						</span>
					</button>
				)}
			</div>

			{/* Custom Teaching Controls */}
			{showControls && !nativeControls && (
				<div className="border-t border-[var(--line-divider)] px-3 py-2.5 md:px-4">
					{/* Timeline Scrubber */}
					<div className="relative mb-2 flex items-center">
						<input
							type="range"
							min={0}
							max={maxFrame}
							step={1}
							value={currentFrame}
							onChange={(e) => handleSeek(Number(e.currentTarget.value))}
							aria-label="视频进度条"
							className="h-2 w-full cursor-pointer appearance-none rounded-full bg-black/10 accent-[var(--primary)] dark:bg-white/10"
							style={{
								background: `linear-gradient(to right, var(--primary) ${progressPct}%, rgba(128,128,128,0.22) ${progressPct}%)`,
							}}
						/>
						{maxFrame > 0 &&
							resolvedChapters.map((ch) => {
								if (ch.frame <= 0) return null;
								const leftPct = Math.min(100, Math.max(0, (ch.frame / maxFrame) * 100));
								return (
									<span
										key={ch.label}
										title={`${ch.label} (第 ${ch.frame} 帧)`}
										className="pointer-events-none absolute top-1/2 h-2.5 w-1 -translate-y-1/2 rounded-full bg-white/80 dark:bg-slate-900/90"
										style={{ left: `${leftPct}%` }}
									/>
								);
							})}
					</div>

					{/* Action Row */}
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-1">
							<button
								type="button"
								onClick={handleTogglePlay}
								aria-label={isPlaying ? "暂停" : "播放"}
								title={isPlaying ? "暂停 (Space)" : "播放 (Space)"}
								className="btn-plain inline-flex h-9 w-9 items-center justify-center rounded-lg text-75 hover:text-[var(--primary)] active:scale-95"
							>
								{isPlaying ? (
									<Pause className="h-4 w-4" />
								) : (
									<Play className="h-4 w-4" />
								)}
							</button>

							<button
								type="button"
								onClick={() => handleSeek(currentFrame - resolvedFps)}
								aria-label="后退 1 秒"
								title="后退 1 秒 (←)"
								className="btn-plain inline-flex h-9 w-9 items-center justify-center rounded-lg text-75 hover:text-[var(--primary)] active:scale-95"
							>
								<SkipBack className="h-4 w-4" />
							</button>

							<button
								type="button"
								onClick={() => handleSeek(currentFrame + resolvedFps)}
								aria-label="前进 1 秒"
								title="前进 1 秒 (→)"
								className="btn-plain inline-flex h-9 w-9 items-center justify-center rounded-lg text-75 hover:text-[var(--primary)] active:scale-95"
							>
								<SkipForward className="h-4 w-4" />
							</button>

							<button
								type="button"
								onClick={handleRestart}
								aria-label="重新播放"
								title="从头播放"
								className="btn-plain inline-flex h-9 w-9 items-center justify-center rounded-lg text-75 hover:text-[var(--primary)] active:scale-95"
							>
								<RotateCcw className="h-4 w-4" />
							</button>

							<span className="ml-1.5 font-mono text-xs text-50">
								{formatTimecode(currentFrame, resolvedFps)} /{" "}
								{formatTimecode(resolvedDuration, resolvedFps)}
								<span className="hidden sm:inline">
									{" "}
									· {currentFrame}/{resolvedDuration}f
								</span>
							</span>
						</div>

						<div className="flex items-center gap-1">
							<button
								type="button"
								onClick={handleCycleRate}
								title="切换播放倍速"
								className="btn-plain inline-flex h-9 min-w-[3rem] items-center justify-center rounded-lg px-2 font-mono text-xs font-semibold text-75 hover:text-[var(--primary)] active:scale-95"
							>
								{rate}x
							</button>

							<button
								type="button"
								onClick={handleToggleMute}
								aria-label={isMuted ? "取消静音" : "静音"}
								title={isMuted ? "取消静音" : "静音"}
								className="btn-plain inline-flex h-9 w-9 items-center justify-center rounded-lg text-75 hover:text-[var(--primary)] active:scale-95"
							>
								{isMuted ? (
									<VolumeX className="h-4 w-4" />
								) : (
									<Volume2 className="h-4 w-4" />
								)}
							</button>

							<button
								type="button"
								onClick={handleToggleFullscreen}
								aria-label={isFullscreen ? "退出全屏" : "全屏播放"}
								title={isFullscreen ? "退出全屏" : "全屏播放"}
								className="btn-plain inline-flex h-9 w-9 items-center justify-center rounded-lg text-75 hover:text-[var(--primary)] active:scale-95"
							>
								{isFullscreen ? (
									<Minimize2 className="h-4 w-4" />
								) : (
									<Maximize2 className="h-4 w-4" />
								)}
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Chapter Quick-Jump Chips */}
			{showChapters && resolvedChapters.length > 0 && (
				<div className="flex flex-wrap items-center gap-2 border-t border-[var(--line-divider)] px-4 py-2.5 md:px-5">
					<span className="text-xs font-semibold text-50">章节跳转</span>
					{resolvedChapters.map((ch, idx) => {
						const active = idx === activeChapterIdx;
						return (
							<button
								key={ch.label}
								type="button"
								onClick={() => handleSeek(ch.frame)}
								title={ch.description || ch.label}
								className={cn(
									"rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
									active
										? "bg-[var(--primary)] text-white"
										: "bg-[var(--btn-regular-bg)] text-75 hover:text-[var(--primary)]",
								)}
							>
								{ch.label}
							</button>
						);
					})}
				</div>
			)}

			<style>{`
				/* Isolate video canvas from site dark/light CSS tokens and transitions */
				.remotion-stage {
					isolation: isolate;
					color-scheme: dark;
					background-color: #0f172a;
					color: #f1f5f9;
					--primary: #38bdf8;
					--hue: 205;
					--card-bg: #1e293b;
					--btn-regular-bg: #1e293b;
					--btn-plain-bg-hover: #334155;
					--btn-content: #f1f5f9;
					--line-divider: rgba(148, 163, 184, 0.2);
					--codeblock-bg: #0b1120;
				}
				.remotion-stage,
				.remotion-stage * {
					transition: none !important;
				}
			`}</style>
		</section>
	);
}

export default RemotionPlayer;
