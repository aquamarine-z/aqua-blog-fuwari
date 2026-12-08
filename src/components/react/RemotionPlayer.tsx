import { Player, type PlayerRef } from "@remotion/player";
import {
	ChevronsRight,
	Film,
	Maximize2,
	Minimize2,
	Pause,
	Play,
	RotateCcw,
	RotateCw,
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
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { getRemotionEntry } from "@/remotion/registry";
import type { RemotionChapter } from "@/remotion/types";

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const LONG_PRESS_DELAY_MS = 280;
const DOUBLE_CLICK_WINDOW_MS = 220;
const TOUCH_DOUBLE_TAP_MS = 280;
const POINTER_MOVE_TOLERANCE_PX = 10;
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

interface FullscreenElementWithWebkit extends HTMLElement {
	webkitRequestFullscreen?: () => Promise<void> | void;
}

interface DocumentWithWebkitFullscreen extends Document {
	webkitFullscreenElement?: Element | null;
	webkitFullscreenEnabled?: boolean;
	webkitExitFullscreen?: () => Promise<void> | void;
}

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
	/** 动画舞台主题强调色（未传时默认 #38bdf8） */
	stageAccent?: string;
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
	/** 是否循环播放，默认 false（播放到结尾时停留在末帧讲解处） */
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
	stageAccent,
	durationInFrames,
	fps,
	width,
	height,
	chapters,
	loop = false,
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
		return React.lazy(entry.loader) as ComponentType<TProps>;
	}, [component, entry]);

	const resolvedTitle = title ?? entry?.title;
	const resolvedSubtitle = subtitle ?? entry?.subtitle;
	const resolvedBadge = badge ?? entry?.badge ?? "教学动画";
	const resolvedStageBg = stageBg ?? entry?.stageBg ?? "#0f172a";
	const resolvedStageAccent = stageAccent ?? entry?.stageAccent ?? "#38bdf8";
	const isLightStage = /^#(f|e|d)/i.test(resolvedStageBg.trim());
	const resolvedDuration = Math.max(1, durationInFrames ?? entry?.durationInFrames ?? 300);
	const resolvedFps = Math.max(1, fps ?? entry?.fps ?? 30);
	const resolvedWidth = Math.max(1, width ?? entry?.width ?? 1280);
	const resolvedHeight = Math.max(1, height ?? entry?.height ?? 720);
	const resolvedChapters = chapters ?? entry?.chapters ?? [];
	const maxFrame = Math.max(0, resolvedDuration - 1);

	const shellRef = useRef<HTMLElement | null>(null);
	const scrubberTrackRef = useRef<HTMLDivElement | null>(null);
	const playerRef = useRef<PlayerRef | null>(null);
	const resumeStateRef = useRef<{ frame: number; playing: boolean } | null>(null);
	const isScrubbingRef = useRef(false);
	const wasPlayingBeforeScrubRef = useRef(false);
	const scrubCleanupRef = useRef<(() => void) | null>(null);
	const handlingEndRef = useRef(false);
	const longPressTimerRef = useRef<number | null>(null);
	const singleClickTimerRef = useRef<number | null>(null);
	const isBoostingRef = useRef(false);
	const wasPausedBeforeBoostRef = useRef(false);
	const pointerOriginRef = useRef<{
		x: number;
		y: number;
		active: boolean;
		moved: boolean;
		pointerType: string;
	}>({ x: 0, y: 0, active: false, moved: false, pointerType: "" });
	const lastTouchTapRef = useRef<{ time: number; x: number; y: number }>({
		time: 0,
		x: 0,
		y: 0,
	});
	const suppressClickUntilRef = useRef(0);
	const boostCleanupRef = useRef<(() => void) | null>(null);

	const [playerInstance, setPlayerInstance] = useState<PlayerRef | null>(null);
	const [mounted, setMounted] = useState(false);
	const [isPlaying, setIsPlaying] = useState(autoPlay);
	const [isScrubbing, setIsScrubbing] = useState(false);
	const [longPressBoostRate, setLongPressBoostRate] = useState<number | null>(null);
	const [currentFrame, setCurrentFrame] = useState(0);
	const [isMuted, setIsMuted] = useState(muted);
	const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
	const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
	const [forceLandscape, setForceLandscape] = useState(false);
	const [viewport, setViewport] = useState({ w: 1280, h: 720 });
	const [rate, setRate] = useState(initialPlaybackRate);

	const isFullscreen = isNativeFullscreen || isPseudoFullscreen;

	const handlePlayerRef = useCallback((instance: PlayerRef | null) => {
		playerRef.current = instance;
		setPlayerInstance(instance);
		const snap = resumeStateRef.current;
		if (instance && snap) {
			resumeStateRef.current = null;
			requestAnimationFrame(() => {
				instance.seekTo(snap.frame);
				if (snap.playing) {
					instance.play();
				}
			});
		}
	}, []);

	useEffect(() => {
		setMounted(true);
		if (typeof window !== "undefined") {
			setViewport({ w: window.innerWidth, h: window.innerHeight });
		}
	}, []);

	// Sync native Fullscreen API state (desktop, Android, iPadOS)
	useEffect(() => {
		if (typeof document === "undefined") return;
		const doc = document as DocumentWithWebkitFullscreen;
		const syncNativeFullscreen = () => {
			const fsEl = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
			setIsNativeFullscreen(Boolean(fsEl && shellRef.current && fsEl === shellRef.current));
		};
		document.addEventListener("fullscreenchange", syncNativeFullscreen);
		document.addEventListener("webkitfullscreenchange", syncNativeFullscreen);
		return () => {
			document.removeEventListener("fullscreenchange", syncNativeFullscreen);
			document.removeEventListener("webkitfullscreenchange", syncNativeFullscreen);
		};
	}, []);

	// Track viewport size & lock body scroll during pseudo-fullscreen (iOS Safari fallback)
	useEffect(() => {
		if (!isPseudoFullscreen || typeof window === "undefined") return;
		const updateSize = () => {
			setViewport({ w: window.innerWidth, h: window.innerHeight });
		};
		updateSize();
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		window.addEventListener("resize", updateSize);
		window.addEventListener("orientationchange", updateSize);
		const onEsc = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				resumeStateRef.current = {
					frame: playerRef.current?.getCurrentFrame?.() ?? currentFrame,
					playing: playerRef.current?.isPlaying?.() ?? isPlaying,
				};
				setIsPseudoFullscreen(false);
				setForceLandscape(false);
			}
		};
		window.addEventListener("keydown", onEsc);
		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener("resize", updateSize);
			window.removeEventListener("orientationchange", updateSize);
			window.removeEventListener("keydown", onEsc);
		};
	}, [isPseudoFullscreen, currentFrame, isPlaying]);

	useEffect(() => {
		const player = playerInstance;
		if (!player) return;

		const onFrameUpdate = ({ detail }: { detail: { frame: number } }) => {
			const nextF = Math.round(detail.frame);
			if (!loop && !handlingEndRef.current && player.isPlaying() && nextF >= maxFrame) {
				handlingEndRef.current = true;
				player.pause();
				if (Math.round(player.getCurrentFrame()) < maxFrame) {
					player.seekTo(maxFrame);
				}
				setCurrentFrame(maxFrame);
				setIsPlaying(false);
				queueMicrotask(() => {
					handlingEndRef.current = false;
				});
				return;
			}
			setCurrentFrame(nextF);
		};
		const onPlay = () => setIsPlaying(true);
		const onPause = () => setIsPlaying(false);
		const onEnded = () => {
			if (loop || handlingEndRef.current) return;
			handlingEndRef.current = true;
			setIsPlaying(false);
			setCurrentFrame(maxFrame);
			player.pause();
			if (Math.round(player.getCurrentFrame()) < maxFrame) {
				player.seekTo(maxFrame);
			}
			requestAnimationFrame(() => {
				if (playerRef.current && Math.round(playerRef.current.getCurrentFrame()) < maxFrame) {
					playerRef.current.pause();
					playerRef.current.seekTo(maxFrame);
				}
				setCurrentFrame(maxFrame);
				handlingEndRef.current = false;
			});
		};
		const onMuteChange = ({ detail }: { detail: { isMuted: boolean } }) => {
			setIsMuted(detail.isMuted);
		};
		const onRateChange = ({ detail }: { detail: { playbackRate: number } }) => {
			if (!isBoostingRef.current) {
				setRate(detail.playbackRate);
			}
		};

		player.addEventListener("frameupdate", onFrameUpdate);
		player.addEventListener("play", onPlay);
		player.addEventListener("pause", onPause);
		player.addEventListener("ended", onEnded);
		player.addEventListener("mutechange", onMuteChange);
		player.addEventListener("ratechange", onRateChange);

		return () => {
			player.removeEventListener("frameupdate", onFrameUpdate);
			player.removeEventListener("play", onPlay);
			player.removeEventListener("pause", onPause);
			player.removeEventListener("ended", onEnded);
			player.removeEventListener("mutechange", onMuteChange);
			player.removeEventListener("ratechange", onRateChange);
		};
	}, [playerInstance, loop, maxFrame]);

	const clearLongPressTimer = useCallback(() => {
		if (longPressTimerRef.current !== null && typeof window !== "undefined") {
			window.clearTimeout(longPressTimerRef.current);
		}
		longPressTimerRef.current = null;
	}, []);

	const clearSingleClickTimer = useCallback(() => {
		if (singleClickTimerRef.current !== null && typeof window !== "undefined") {
			window.clearTimeout(singleClickTimerRef.current);
		}
		singleClickTimerRef.current = null;
	}, []);

	const endLongPressBoost = useCallback(() => {
		clearLongPressTimer();
		boostCleanupRef.current?.();
		boostCleanupRef.current = null;
		pointerOriginRef.current.active = false;
		if (!isBoostingRef.current) return;
		isBoostingRef.current = false;
		setLongPressBoostRate(null);
		if (typeof performance !== "undefined") {
			suppressClickUntilRef.current = performance.now() + 200;
		}
		if (wasPausedBeforeBoostRef.current) {
			wasPausedBeforeBoostRef.current = false;
			playerRef.current?.pause();
		}
	}, [clearLongPressTimer]);

	useEffect(() => {
		return () => {
			clearLongPressTimer();
			clearSingleClickTimer();
			boostCleanupRef.current?.();
			scrubCleanupRef.current?.();
			playerRef.current?.pause();
		};
	}, [clearLongPressTimer, clearSingleClickTimer]);

	const mergedInputProps = useMemo(
		() => ({
			...(entry?.defaultProps ?? {}),
			...(inputProps ?? {}),
		}),
		[entry?.defaultProps, inputProps],
	);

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

	const handleTogglePlay = useCallback(
		(e?: React.SyntheticEvent) => {
			const player = playerRef.current;
			if (!player) return;
			if (!player.isPlaying() && Math.round(player.getCurrentFrame()) >= maxFrame) {
				player.seekTo(0);
				setCurrentFrame(0);
				player.play(e);
				return;
			}
			player.toggle(e);
		},
		[maxFrame],
	);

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

	const enterPseudoFullscreen = useCallback(() => {
		const liveFrame = playerRef.current?.getCurrentFrame?.() ?? currentFrame;
		const livePlaying = playerRef.current?.isPlaying?.() ?? isPlaying;
		resumeStateRef.current = { frame: Math.round(liveFrame), playing: livePlaying };
		if (typeof window !== "undefined") {
			const w = window.innerWidth;
			const h = window.innerHeight;
			setViewport({ w, h });
			setForceLandscape(h > w);
		}
		setIsPseudoFullscreen(true);
	}, [currentFrame, isPlaying]);

	const handleToggleFullscreen = useCallback(async () => {
		endLongPressBoost();
		clearSingleClickTimer();
		const doc = document as DocumentWithWebkitFullscreen;

		if (isPseudoFullscreen) {
			const liveFrame = playerRef.current?.getCurrentFrame?.() ?? currentFrame;
			const livePlaying = playerRef.current?.isPlaying?.() ?? isPlaying;
			resumeStateRef.current = { frame: Math.round(liveFrame), playing: livePlaying };
			setIsPseudoFullscreen(false);
			setForceLandscape(false);
			return;
		}

		if (isNativeFullscreen) {
			if (doc.exitFullscreen) {
				await doc.exitFullscreen().catch(() => {});
			} else if (doc.webkitExitFullscreen) {
				doc.webkitExitFullscreen();
			}
			return;
		}

		const target = shellRef.current as FullscreenElementWithWebkit | null;
		const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
		const isIOS =
			/iPhone|iPad|iPod/i.test(ua) ||
			(typeof navigator !== "undefined" &&
				navigator.platform === "MacIntel" &&
				navigator.maxTouchPoints > 1);
		const nativeEnabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? false;

		if (!isIOS && target && nativeEnabled) {
			try {
				if (target.requestFullscreen) {
					await target.requestFullscreen();
					if (doc.fullscreenElement === target) return;
				} else if (target.webkitRequestFullscreen) {
					await target.webkitRequestFullscreen();
					if (doc.webkitFullscreenElement === target) return;
				}
			} catch {
				// Fall through to pseudo-fullscreen when native fullscreen is blocked
			}
		}

		enterPseudoFullscreen();
	}, [
		clearSingleClickTimer,
		currentFrame,
		endLongPressBoost,
		enterPseudoFullscreen,
		isNativeFullscreen,
		isPlaying,
		isPseudoFullscreen,
	]);

	const handleStagePointerDown = useCallback(
		(e: React.PointerEvent<HTMLElement>) => {
			if (e.pointerType === "mouse" && e.button !== 0) return;
			// A fresh pointer press cancels any pending trailing-click suppression from a previous hold/tap
			suppressClickUntilRef.current = 0;
			clearLongPressTimer();
			boostCleanupRef.current?.();
			pointerOriginRef.current = {
				x: e.clientX,
				y: e.clientY,
				active: true,
				moved: false,
				pointerType: e.pointerType,
			};
			if (typeof window === "undefined") return;
			const onGlobalRelease = () => {
				endLongPressBoost();
			};
			window.addEventListener("pointerup", onGlobalRelease);
			window.addEventListener("pointercancel", onGlobalRelease);
			window.addEventListener("blur", onGlobalRelease);
			boostCleanupRef.current = () => {
				window.removeEventListener("pointerup", onGlobalRelease);
				window.removeEventListener("pointercancel", onGlobalRelease);
				window.removeEventListener("blur", onGlobalRelease);
			};

			longPressTimerRef.current = window.setTimeout(() => {
				longPressTimerRef.current = null;
				if (!pointerOriginRef.current.active || pointerOriginRef.current.moved) return;
				const player = playerRef.current;
				if (!player) return;
				const currentlyPlaying = Boolean(player.isPlaying?.() ?? isPlaying);
				const liveFrame = Math.round(player.getCurrentFrame?.() ?? currentFrame);
				if (!currentlyPlaying && liveFrame >= maxFrame) return;

				clearSingleClickTimer();
				wasPausedBeforeBoostRef.current = !currentlyPlaying;
				isBoostingRef.current = true;
				setLongPressBoostRate(rate >= 2 ? 3 : 2);
				if (!currentlyPlaying) {
					player.play();
				}
			}, LONG_PRESS_DELAY_MS);
		},
		[clearLongPressTimer, clearSingleClickTimer, currentFrame, endLongPressBoost, isPlaying, maxFrame, rate],
	);

	const handleStagePointerMove = useCallback(
		(e: React.PointerEvent<HTMLElement>) => {
			if (!pointerOriginRef.current.active || isBoostingRef.current) return;
			const dist = Math.hypot(
				e.clientX - pointerOriginRef.current.x,
				e.clientY - pointerOriginRef.current.y,
			);
			if (dist > POINTER_MOVE_TOLERANCE_PX) {
				pointerOriginRef.current.moved = true;
				clearLongPressTimer();
			}
		},
		[clearLongPressTimer],
	);

	const handleStagePointerUp = useCallback(
		(e: React.PointerEvent<HTMLElement>) => {
			const wasBoosting = isBoostingRef.current;
			const wasMoved = pointerOriginRef.current.moved;
			const isTouchTap = e.pointerType === "touch" && !wasBoosting && !wasMoved;
			endLongPressBoost();
			if (!isTouchTap || typeof performance === "undefined") return;

			const now = performance.now();
			const prev = lastTouchTapRef.current;
			const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
			if (now - prev.time <= TOUCH_DOUBLE_TAP_MS && dist <= 36) {
				lastTouchTapRef.current = { time: 0, x: 0, y: 0 };
				clearSingleClickTimer();
				suppressClickUntilRef.current = now + 450;
				void handleToggleFullscreen();
			} else {
				lastTouchTapRef.current = { time: now, x: e.clientX, y: e.clientY };
			}
		},
		[clearSingleClickTimer, endLongPressBoost, handleToggleFullscreen],
	);

	const handleStagePointerCancel = useCallback(() => {
		endLongPressBoost();
	}, [endLongPressBoost]);

	const handleStageClick = useCallback(
		(e: React.MouseEvent<HTMLElement>) => {
			if (typeof performance !== "undefined" && performance.now() < suppressClickUntilRef.current) {
				return;
			}
			// Keyboard activation or direct DOM .click() toggles immediately without double-click delay
			if (e.detail === 0) {
				clearSingleClickTimer();
				handleTogglePlay(e);
				return;
			}
			if (e.detail >= 2) {
				clearSingleClickTimer();
				return;
			}
			clearSingleClickTimer();
			if (typeof window === "undefined") {
				handleTogglePlay(e);
				return;
			}
			singleClickTimerRef.current = window.setTimeout(() => {
				singleClickTimerRef.current = null;
				handleTogglePlay();
			}, DOUBLE_CLICK_WINDOW_MS);
		},
		[clearSingleClickTimer, handleTogglePlay],
	);

	const handleStageDoubleClick = useCallback(
		(e: React.MouseEvent<HTMLElement>) => {
			e.preventDefault();
			if (typeof performance !== "undefined" && performance.now() < suppressClickUntilRef.current) {
				return;
			}
			clearSingleClickTimer();
			void handleToggleFullscreen();
		},
		[clearSingleClickTimer, handleToggleFullscreen],
	);

	const handleStageContextMenu = useCallback((e: React.MouseEvent<HTMLElement>) => {
		if (isBoostingRef.current || pointerOriginRef.current.pointerType === "touch") {
			e.preventDefault();
		}
	}, []);

	const isPortraitViewport = viewport.h > viewport.w;
	const isRotated90 = isPseudoFullscreen && isPortraitViewport && forceLandscape;

	const finishScrub = useCallback(() => {
		scrubCleanupRef.current?.();
		scrubCleanupRef.current = null;
		if (!isScrubbingRef.current) return;
		isScrubbingRef.current = false;
		setIsScrubbing(false);
		if (wasPlayingBeforeScrubRef.current) {
			wasPlayingBeforeScrubRef.current = false;
			playerRef.current?.play();
		}
	}, []);

	const startScrub = useCallback(() => {
		if (isScrubbingRef.current) return;
		isScrubbingRef.current = true;
		setIsScrubbing(true);
		const currentlyPlaying = Boolean(playerRef.current?.isPlaying?.() ?? isPlaying);
		wasPlayingBeforeScrubRef.current = currentlyPlaying;
		if (currentlyPlaying) {
			playerRef.current?.pause();
		}
		if (typeof window !== "undefined") {
			const handleRelease = () => {
				finishScrub();
			};
			window.addEventListener("pointerup", handleRelease);
			window.addEventListener("pointercancel", handleRelease);
			window.addEventListener("touchend", handleRelease);
			window.addEventListener("touchcancel", handleRelease);
			scrubCleanupRef.current = () => {
				window.removeEventListener("pointerup", handleRelease);
				window.removeEventListener("pointercancel", handleRelease);
				window.removeEventListener("touchend", handleRelease);
				window.removeEventListener("touchcancel", handleRelease);
			};
		}
	}, [finishScrub, isPlaying]);

	// Drag helper when CSS-rotated 90deg on iOS portrait so horizontal scrubbing along rotated bar works cleanly
	const handleRotatedScrub = useCallback(
		(clientY: number) => {
			if (!isRotated90 || !scrubberTrackRef.current || maxFrame <= 0) return;
			const rect = scrubberTrackRef.current.getBoundingClientRect();
			if (rect.height <= 0) return;
			const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
			handleSeek(Math.round(ratio * maxFrame));
		},
		[handleSeek, isRotated90, maxFrame],
	);

	const handleKeyDown = useCallback(
		(e: React.KeyboardEvent<HTMLDivElement>) => {
			if (e.target instanceof HTMLInputElement) return;
			if (e.code === "Space") {
				if (e.target instanceof HTMLButtonElement) return;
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

	const effectiveRate = longPressBoostRate ?? rate;
	const showPausedOverlay =
		mounted && showControls && !nativeControls && !isPlaying && !isScrubbing && longPressBoostRate === null;

	const aspectW = resolvedWidth;
	const aspectH = resolvedHeight;

	const playerContent = (
		<section
			ref={shellRef}
			className={cn(
				"not-prose remotion-player-shell select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]",
				isFullscreen
					? "flex flex-col overflow-hidden bg-[#0B0A14] text-slate-100"
					: "my-6 overflow-hidden rounded-[var(--radius-large)] border border-[var(--line-divider)] bg-[var(--card-bg)] shadow-sm",
				!isFullscreen && className,
			)}
			style={
				isPseudoFullscreen
					? isRotated90
						? {
								position: "fixed",
								top: "50%",
								left: "50%",
								width: `${viewport.h}px`,
								height: `${viewport.w}px`,
								transform: "translate(-50%, -50%) rotate(90deg)",
								zIndex: 100000,
								paddingLeft: "env(safe-area-inset-top)",
								paddingRight: "env(safe-area-inset-bottom)",
							}
						: {
								position: "fixed",
								inset: 0,
								width: "100vw",
								height: "100dvh",
								zIndex: 100000,
								paddingTop: "env(safe-area-inset-top)",
								paddingBottom: "env(safe-area-inset-bottom)",
								paddingLeft: "env(safe-area-inset-left)",
								paddingRight: "env(safe-area-inset-right)",
							}
					: isNativeFullscreen
						? { width: "100vw", height: "100vh" }
						: undefined
			}
			tabIndex={0}
			onKeyDown={handleKeyDown}
			aria-label={resolvedTitle || "Remotion 教学视频播放器"}
		>
			{/* Header (compact in inline mobile; slim top bar in fullscreen) */}
			{(resolvedTitle || resolvedBadge) && (
				<div
					className={cn(
						"flex items-center justify-between gap-2 border-b",
						isFullscreen
							? "border-white/10 px-3 py-1.5"
							: "border-[var(--line-divider)] px-3 py-2.5 sm:px-4 sm:py-3 md:px-5",
					)}
				>
					<div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
						<span
							className={cn(
								"inline-flex shrink-0 items-center justify-center rounded-lg text-[var(--primary)]",
								isFullscreen
									? "h-7 w-7 bg-white/10"
									: "h-7 w-7 bg-[var(--btn-regular-bg)] sm:h-8 sm:w-8",
							)}
						>
							<Film className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
						</span>
						<div className="min-w-0 flex-1">
							{resolvedTitle && (
								<div
									className={cn(
										"truncate text-xs font-bold sm:text-sm md:text-base",
										isFullscreen ? "text-slate-100" : "text-90",
									)}
								>
									{resolvedTitle}
								</div>
							)}
							{resolvedSubtitle && !isFullscreen && (
								<div className="truncate text-[11px] text-50 sm:text-xs">
									{resolvedSubtitle}
								</div>
							)}
						</div>
					</div>
					<div className="flex shrink-0 items-center gap-2">
						<span
							className={cn(
								"whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)] sm:px-2.5 sm:text-xs",
								isFullscreen ? "bg-white/10" : "bg-[var(--btn-regular-bg)]",
							)}
						>
							{resolvedBadge}
						</span>
						<span
							className={cn(
								"hidden font-mono text-xs sm:inline",
								isFullscreen ? "text-slate-400" : "text-50",
							)}
						>
							{formatTimecode(currentFrame, resolvedFps)} /{" "}
							{formatTimecode(resolvedDuration, resolvedFps)}
						</span>
					</div>
				</div>
			)}

			{/* Video Stage */}
			<div
				className={cn(
					isFullscreen
						? "flex min-h-0 flex-1 items-center justify-center bg-[#07060d]"
						: "w-full",
				)}
				style={isFullscreen ? { containerType: "size" } : undefined}
			>
				<div
					className="remotion-stage relative select-none overflow-hidden"
					style={
						isFullscreen
							? {
									width: `min(100cqw, calc(100cqh * ${aspectW} / ${aspectH}))`,
									height: `min(100cqh, calc(100cqw * ${aspectH} / ${aspectW}))`,
									backgroundColor: resolvedStageBg,
									colorScheme: isLightStage ? "light" : "dark",
									userSelect: "none",
									WebkitUserSelect: "none",
									["--primary" as string]: resolvedStageAccent,
								}
							: {
									width: "100%",
									aspectRatio: `${aspectW} / ${aspectH}`,
									backgroundColor: resolvedStageBg,
									colorScheme: isLightStage ? "light" : "dark",
									userSelect: "none",
									WebkitUserSelect: "none",
									["--primary" as string]: resolvedStageAccent,
								}
					}
				>
					{mounted ? (
						<PlayerErrorBoundary>
							<Suspense
								fallback={
									<div
										className="flex h-full w-full items-center justify-center text-sm"
										style={{ color: isLightStage ? "#525866" : "rgba(255,255,255,0.75)" }}
									>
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
									initiallyMuted={isMuted}
									playbackRate={effectiveRate}
									controls={nativeControls}
									clickToPlay={nativeControls}
									doubleClickToFullscreen={false}
									allowFullscreen={false}
									spaceKeyToPlayOrPause={false}
									style={PLAYER_STYLE}
									renderLoading={renderPlayerLoading}
									errorFallback={renderPlayerError}
								/>
							</Suspense>
						</PlayerErrorBoundary>
					) : (
						<div
							className="flex h-full w-full flex-col items-center justify-center gap-3"
							style={{ color: isLightStage ? "#525866" : "rgba(255,255,255,0.75)" }}
						>
							<div
								className="flex h-12 w-12 items-center justify-center rounded-full"
								style={{
									backgroundColor: isLightStage
										? "rgba(139,124,246,0.10)"
										: "rgba(255,255,255,0.1)",
								}}
							>
								<Play className="ml-0.5 h-5 w-5" />
							</div>
							<span className="text-xs">教学动画准备中...</span>
						</div>
					)}

					{/* Unified stage gesture & pause overlay: click play/pause, long-press speed boost, double-click fullscreen */}
					{mounted && showControls && !nativeControls && (
						<button
							type="button"
							onPointerDown={handleStagePointerDown}
							onPointerMove={handleStagePointerMove}
							onPointerUp={handleStagePointerUp}
							onPointerCancel={handleStagePointerCancel}
							onClick={handleStageClick}
							onDoubleClick={handleStageDoubleClick}
							onContextMenu={handleStageContextMenu}
							aria-label={isPlaying ? "暂停教学视频" : "播放教学视频"}
							style={{
								touchAction: isFullscreen ? "manipulation" : "pan-y",
								WebkitTouchCallout: "none",
							}}
							className={cn(
								"group absolute inset-0 z-10 flex cursor-pointer items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--primary)]",
								showPausedOverlay
									? isLightStage
										? "bg-black/[0.025] hover:bg-black/[0.05]"
										: "bg-black/15 hover:bg-black/25"
									: "bg-transparent",
							)}
						>
							{showPausedOverlay && (
								<span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--primary)]/90 text-white shadow-md transition-transform group-hover:scale-105 sm:h-14 sm:w-14">
									<Play className="ml-0.5 h-5 w-5 fill-current sm:h-6 sm:w-6" />
								</span>
							)}
						</button>
					)}

					{/* Long-press speed boost status pill */}
					{mounted && !nativeControls && longPressBoostRate !== null && (
						<div
							role="status"
							aria-live="polite"
							className={cn(
								"pointer-events-none absolute left-1/2 top-3 z-20 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-md backdrop-blur-sm",
								isLightStage
									? "border border-black/10 bg-slate-900/85 text-white"
									: "border border-white/15 bg-black/75 text-white",
							)}
						>
							<ChevronsRight className="h-3.5 w-3.5 text-[var(--primary)]" />
							<span className="tabular-nums">{longPressBoostRate}x 快进中</span>
						</div>
					)}
				</div>
			</div>

			{/* Custom Teaching Controls */}
			{showControls && !nativeControls && (
				<div
					className={cn(
						"border-t px-3 py-2 md:px-4",
						isFullscreen
							? "border-white/10 bg-[#0B0A14]/95 text-slate-200"
							: "border-[var(--line-divider)]",
					)}
				>
					{/* Timeline Scrubber: z-index layered so thumb always sits above chapter divider ticks */}
					<div className="mb-1.5 flex items-center gap-2.5 sm:mb-2">
						<div
							ref={scrubberTrackRef}
							className="relative flex h-6 flex-1 items-center"
							onPointerDown={(e) => {
								startScrub();
								if (isRotated90) {
									e.currentTarget.setPointerCapture?.(e.pointerId);
									handleRotatedScrub(e.clientY);
								}
							}}
							onTouchStart={() => {
								startScrub();
							}}
							onPointerMove={(e) => {
								if (isRotated90 && e.buttons > 0) {
									handleRotatedScrub(e.clientY);
								}
							}}
						>
							{/* Visual Track Background (z-0) */}
							<div
								className={cn(
									"pointer-events-none absolute inset-x-0 top-1/2 z-0 h-2 -translate-y-1/2 overflow-hidden rounded-full",
									isFullscreen ? "bg-white/15" : "bg-black/10 dark:bg-white/15",
								)}
							>
								<div
									className="h-full rounded-full"
									style={{
										width: `${progressPct}%`,
										backgroundColor: "var(--primary)",
									}}
								/>
							</div>

							{/* Chapter Divider Ticks (z-[2], strictly below z-10 scrubber thumb) */}
							{maxFrame > 0 &&
								resolvedChapters.map((ch) => {
									if (ch.frame <= 0) return null;
									const leftPct = Math.min(100, Math.max(0, (ch.frame / maxFrame) * 100));
									return (
										<span
											key={ch.label}
											title={`${ch.label} (第 ${ch.frame} 帧)`}
											className={cn(
												"pointer-events-none absolute top-1/2 z-[2] h-2 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full",
												isFullscreen
													? "bg-[#0B0A14]/75"
													: "bg-white/85 dark:bg-slate-900/90",
											)}
											style={{ left: `${leftPct}%` }}
										/>
									);
								})}

							{/* Interactive Range Slider & Circular Thumb (z-10, always above ticks) */}
							<input
								type="range"
								min={0}
								max={maxFrame}
								step={1}
								value={currentFrame}
								onChange={(e) => handleSeek(Number(e.currentTarget.value))}
								aria-label="视频进度条"
								style={isRotated90 ? { pointerEvents: "none" } : undefined}
								className="remotion-scrubber relative z-10 h-6 w-full cursor-pointer touch-none bg-transparent"
							/>
						</div>

						{/* Mobile inline timecode next to scrubber so Action Row never wraps awkwardly */}
						<span
							className={cn(
								"shrink-0 font-mono text-[11px] tabular-nums sm:hidden",
								isFullscreen ? "text-slate-300" : "text-50",
							)}
						>
							{formatTimecode(currentFrame, resolvedFps)}/{formatTimecode(resolvedDuration, resolvedFps)}
						</span>
					</div>

					{/* Action Row: Always single balanced horizontal bar on mobile & desktop */}
					<div className="flex items-center justify-between gap-1">
						<div className="flex items-center gap-0.5 sm:gap-1">
							<button
								type="button"
								onClick={handleTogglePlay}
								aria-label={isPlaying ? "暂停" : "播放"}
								title={isPlaying ? "暂停 (Space)" : "播放 (Space)"}
								className={cn(
									"inline-flex h-8 w-8 items-center justify-center rounded-lg active:scale-95 sm:h-9 sm:w-9",
									isFullscreen
										? "text-slate-200 hover:bg-white/10 hover:text-[var(--primary)]"
										: "btn-plain text-75 hover:text-[var(--primary)]",
								)}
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
								className={cn(
									"inline-flex h-8 w-8 items-center justify-center rounded-lg active:scale-95 sm:h-9 sm:w-9",
									isFullscreen
										? "text-slate-200 hover:bg-white/10 hover:text-[var(--primary)]"
										: "btn-plain text-75 hover:text-[var(--primary)]",
								)}
							>
								<SkipBack className="h-4 w-4" />
							</button>

							<button
								type="button"
								onClick={() => handleSeek(currentFrame + resolvedFps)}
								aria-label="前进 1 秒"
								title="前进 1 秒 (→)"
								className={cn(
									"inline-flex h-8 w-8 items-center justify-center rounded-lg active:scale-95 sm:h-9 sm:w-9",
									isFullscreen
										? "text-slate-200 hover:bg-white/10 hover:text-[var(--primary)]"
										: "btn-plain text-75 hover:text-[var(--primary)]",
								)}
							>
								<SkipForward className="h-4 w-4" />
							</button>

							<button
								type="button"
								onClick={handleRestart}
								aria-label="重新播放"
								title="从头播放"
								className={cn(
									"inline-flex h-8 w-8 items-center justify-center rounded-lg active:scale-95 sm:h-9 sm:w-9",
									isFullscreen
										? "text-slate-200 hover:bg-white/10 hover:text-[var(--primary)]"
										: "btn-plain text-75 hover:text-[var(--primary)]",
								)}
							>
								<RotateCcw className="h-4 w-4" />
							</button>

							<span
								className={cn(
									"ml-1.5 hidden font-mono text-xs tabular-nums sm:inline",
									isFullscreen ? "text-slate-400" : "text-50",
								)}
							>
								{formatTimecode(currentFrame, resolvedFps)} /{" "}
								{formatTimecode(resolvedDuration, resolvedFps)} · {currentFrame}/
								{resolvedDuration}f
							</span>
						</div>

						<div className="flex items-center gap-0.5 sm:gap-1">
							<button
								type="button"
								onClick={handleCycleRate}
								title="切换播放倍速"
								className={cn(
									"inline-flex h-8 min-w-[2.5rem] items-center justify-center rounded-lg px-1.5 font-mono text-xs font-semibold active:scale-95 sm:h-9 sm:min-w-[3rem] sm:px-2",
									isFullscreen
										? "text-slate-200 hover:bg-white/10 hover:text-[var(--primary)]"
										: "btn-plain text-75 hover:text-[var(--primary)]",
									longPressBoostRate !== null && "text-[var(--primary)]",
								)}
							>
								{effectiveRate}x
							</button>

							<button
								type="button"
								onClick={handleToggleMute}
								aria-label={isMuted ? "取消静音" : "静音"}
								title={isMuted ? "取消静音" : "静音"}
								className={cn(
									"inline-flex h-8 w-8 items-center justify-center rounded-lg active:scale-95 sm:h-9 sm:w-9",
									isFullscreen
										? "text-slate-200 hover:bg-white/10 hover:text-[var(--primary)]"
										: "btn-plain text-75 hover:text-[var(--primary)]",
								)}
							>
								{isMuted ? (
									<VolumeX className="h-4 w-4" />
								) : (
									<Volume2 className="h-4 w-4" />
								)}
							</button>

							{isPseudoFullscreen && isPortraitViewport && (
								<button
									type="button"
									onClick={() => setForceLandscape((v) => !v)}
									aria-label={forceLandscape ? "切换为竖屏全屏" : "切换为横屏全屏"}
									title={forceLandscape ? "切换为竖屏全屏" : "切换为横屏全屏"}
									className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 hover:text-[var(--primary)] active:scale-95 sm:h-9 sm:w-9"
								>
									<RotateCw className="h-4 w-4" />
								</button>
							)}

							<button
								type="button"
								onClick={handleToggleFullscreen}
								aria-label={isFullscreen ? "退出全屏" : "全屏播放"}
								title={isFullscreen ? "退出全屏" : "全屏播放"}
								className={cn(
									"inline-flex h-8 w-8 items-center justify-center rounded-lg active:scale-95 sm:h-9 sm:w-9",
									isFullscreen
										? "text-slate-200 hover:bg-white/10 hover:text-[var(--primary)]"
										: "btn-plain text-75 hover:text-[var(--primary)]",
								)}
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

			{/* Chapter Quick-Jump Chips (Label strictly on its own row; chips symmetrically aligned below) */}
			{showChapters && resolvedChapters.length > 0 && (
				<div
					className={cn(
						"border-t px-3 py-2.5 sm:px-4 md:px-5",
						isFullscreen
							? "border-white/10 bg-[#0B0A14]/95"
							: "border-[var(--line-divider)]",
					)}
				>
					{!isFullscreen && (
						<div className="mb-2 flex items-center justify-between text-[11px] sm:text-xs">
							<span className="remotion-chapters-heading font-semibold text-50">章节跳转</span>
							<span className="font-mono text-50">
								{Math.max(1, activeChapterIdx + 1)} / {resolvedChapters.length}
							</span>
						</div>
					)}
					<div
						className={cn(
							isFullscreen
								? "flex flex-nowrap items-center gap-1.5 overflow-x-auto"
								: cn(
										"grid gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2",
										resolvedChapters.length === 3 ? "grid-cols-3" : "grid-cols-2",
									),
						)}
					>
						{isFullscreen && (
							<span className="shrink-0 text-[11px] font-semibold text-slate-400 sm:text-xs">
								章节跳转
							</span>
						)}
						{resolvedChapters.map((ch, idx) => {
							const active = idx === activeChapterIdx;
							return (
								<button
									key={ch.label}
									type="button"
									onClick={() => handleSeek(ch.frame)}
									title={ch.description || ch.label}
									className={cn(
										"truncate rounded-lg px-2.5 py-1.5 text-center text-[11.5px] font-medium transition-colors sm:w-auto sm:shrink-0 sm:py-1 sm:text-left sm:text-xs",
										active
											? "bg-[var(--primary)] text-white shadow-xs"
											: isFullscreen
												? "shrink-0 bg-white/10 text-slate-200 hover:text-[var(--primary)]"
												: "bg-[var(--btn-regular-bg)] text-75 hover:text-[var(--primary)]",
									)}
								>
									{ch.label}
								</button>
							);
						})}
					</div>
				</div>
			)}

			<style>{`
				/* Custom scrubber thumb guaranteed above divider ticks */
				.remotion-scrubber {
					-webkit-appearance: none;
					appearance: none;
					background: transparent;
					outline: none;
					margin: 0;
				}
				.remotion-scrubber:focus {
					outline: none;
				}
				.remotion-scrubber::-webkit-slider-runnable-track {
					height: 8px;
					background: transparent;
					border: none;
				}
				.remotion-scrubber::-webkit-slider-thumb {
					-webkit-appearance: none;
					appearance: none;
					width: 16px;
					height: 16px;
					border-radius: 9999px;
					background: var(--primary);
					border: 2.5px solid #ffffff;
					box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
					margin-top: -4px;
					cursor: pointer;
				}
				.remotion-scrubber::-moz-range-track {
					height: 8px;
					background: transparent;
					border: none;
				}
				.remotion-scrubber::-moz-range-thumb {
					width: 16px;
					height: 16px;
					border-radius: 9999px;
					background: var(--primary);
					border: 2.5px solid #ffffff;
					box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
					cursor: pointer;
				}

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

	if (isPseudoFullscreen && mounted && typeof document !== "undefined") {
		return (
			<>
				{/* Reserve inline layout height while portaled to document.body */}
				<div
					aria-hidden="true"
					className={cn(
						"my-6 rounded-[var(--radius-large)] border border-[var(--line-divider)] bg-[var(--card-bg)]/50",
						className,
					)}
					style={{ aspectRatio: `${aspectW} / ${aspectH}` }}
				/>
				{createPortal(
					<div
						className="fixed inset-0 z-[99999] bg-[#07060d]"
						style={{ touchAction: "none" }}
					>
						{playerContent}
					</div>,
					document.body,
				)}
			</>
		);
	}

	return playerContent;
}

export default RemotionPlayer;
