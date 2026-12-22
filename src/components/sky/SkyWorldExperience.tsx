import {
	ArrowLeft,
	ArrowRight,
	BookOpen,
	CloudSun,
	Compass,
	Feather,
	MoonStar,
	Sparkles,
	Sun,
	Sunrise,
	Users,
	Volume2,
	VolumeX,
	X,
} from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SkyAudioEngine } from "./audio";
import { SKY_MOOD_ORDER, SKY_MOODS } from "./moods";
import { SkySceneManager } from "./SkySceneManager";
import type {
	PortalId,
	SkyMoodId,
	SkyMoodPalette,
	SkyPortalData,
	SkyWorldData,
} from "./types";

const SKY_TRANSITION_STORAGE_KEY = "aqua-sky-transition";

interface VeilPalette {
	veilBg: string;
	veilGlow: string;
	inkColor: string;
}

interface TransitionVeilState extends VeilPalette {
	visible: boolean;
	label: string;
}

function getVeilPalette(
	mood: SkyMoodPalette,
	portal: SkyPortalData | null,
): VeilPalette {
	if (mood.id === "sunset") {
		return {
			veilBg: "#fce8d5",
			veilGlow: portal?.secondaryHex || "#ffcf85",
			inkColor: "#382520",
		};
	}
	if (mood.id === "dawn") {
		return {
			veilBg: "#f5edf2",
			veilGlow: portal?.secondaryHex || "#fae0cc",
			inkColor: "#2d2838",
		};
	}
	if (mood.id === "starlight") {
		return {
			veilBg: "#162544",
			veilGlow: "#355a8a",
			inkColor: "#eef5ff",
		};
	}
	return {
		veilBg: "#fbf6ea",
		veilGlow: portal?.secondaryHex || "#ffe7b3",
		inkColor: "#263340",
	};
}

interface SkyWorldExperienceProps {
	data: SkyWorldData;
}

const MOOD_ICONS: Record<SkyMoodId, React.ReactNode> = {
	prairie: <Sun className="h-3.5 w-3.5" />,
	sunset: <Sunrise className="h-3.5 w-3.5" />,
	dawn: <CloudSun className="h-3.5 w-3.5" />,
	starlight: <MoonStar className="h-3.5 w-3.5" />,
};

const PORTAL_ICONS: Record<PortalId, React.ReactNode> = {
	blog: <Feather className="h-3.5 w-3.5" />,
	docs: <BookOpen className="h-3.5 w-3.5" />,
	archive: <Compass className="h-3.5 w-3.5" />,
	friends: <Users className="h-3.5 w-3.5" />,
	about: <Sparkles className="h-3.5 w-3.5" />,
};

function SkyStarLoader({
	color,
	reducedMotion = false,
}: {
	color: string;
	reducedMotion?: boolean;
}): React.ReactElement {
	return (
		<svg
			width="56"
			height="56"
			viewBox="0 0 56 56"
			fill="none"
			aria-hidden="true"
			style={{ overflow: "visible" }}
		>
			<g opacity="0.45">
				<circle
					cx="28"
					cy="28"
					r="24"
					stroke={color}
					strokeWidth="1.2"
					strokeLinecap="round"
					strokeDasharray="46 105"
				/>
				{!reducedMotion && (
					<animateTransform
						attributeName="transform"
						type="rotate"
						from="0 28 28"
						to="360 28 28"
						dur="3.4s"
						repeatCount="indefinite"
					/>
				)}
			</g>
			<g opacity="0.78">
				<circle
					cx="28"
					cy="28"
					r="17"
					stroke={color}
					strokeWidth="1.1"
					strokeLinecap="round"
					strokeDasharray="28 79"
				/>
				<circle cx="28" cy="11" r="1.8" fill={color} />
				{!reducedMotion && (
					<animateTransform
						attributeName="transform"
						type="rotate"
						from="360 28 28"
						to="0 28 28"
						dur="2.3s"
						repeatCount="indefinite"
					/>
				)}
			</g>
			<path
				d="M28 17 L30.8 25.2 L39 28 L30.8 30.8 L28 39 L25.2 30.8 L17 28 L25.2 25.2 Z"
				fill={color}
				opacity="0.88"
			>
				{!reducedMotion && (
					<animate
						attributeName="opacity"
						values="0.58;1;0.58"
						dur="1.8s"
						repeatCount="indefinite"
					/>
				)}
			</path>
		</svg>
	);
}

export default function SkyWorldExperience({
	data,
}: SkyWorldExperienceProps): React.ReactElement {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const sceneRef = useRef<SkySceneManager | null>(null);
	const audioRef = useRef<SkyAudioEngine | null>(null);

	const [moodId, setMoodId] = useState<SkyMoodId>("prairie");
	const [soundOn, setSoundOn] = useState(false);
	const [selectedPortalId, setSelectedPortalId] = useState<PortalId | null>(
		null,
	);
	const [hoveredPortalId, setHoveredPortalId] = useState<PortalId | null>(null);
	const [isReady, setIsReady] = useState(false);
	const [webglFailed, setWebglFailed] = useState(false);
	const [isDiving, setIsDiving] = useState(false);
	const [transitionVeil, setTransitionVeil] =
		useState<TransitionVeilState | null>(null);
	const diveTimersRef = useRef<number[]>([]);

	const currentMood = SKY_MOODS[moodId];
	const isDark = currentMood.isDark;

	const selectedPortal = useMemo<SkyPortalData | null>(() => {
		if (!selectedPortalId) return null;
		return data.portals.find((p) => p.id === selectedPortalId) || null;
	}, [data.portals, selectedPortalId]);

	const activePromptPortal = useMemo<SkyPortalData | null>(() => {
		if (selectedPortalId || !hoveredPortalId) return null;
		return data.portals.find((p) => p.id === hoveredPortalId) || null;
	}, [data.portals, hoveredPortalId, selectedPortalId]);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;

		const audio = new SkyAudioEngine();
		audioRef.current = audio;

		let manager: SkySceneManager | null = null;
		try {
			manager = new SkySceneManager(container, data.portals, "prairie", {
				onPortalHover: (id) => {
					setHoveredPortalId(id);
					if (id) {
						const idx = data.portals.findIndex((p) => p.id === id);
						if (idx >= 0) audio.playPortalChime(idx);
					}
				},
				onPortalSelect: (id) => {
					setSelectedPortalId(id);
					const idx = data.portals.findIndex((p) => p.id === id);
					if (idx >= 0) audio.playPortalChime(idx + 2);
				},
				onReady: () => {
					setIsReady(true);
				},
			});
			sceneRef.current = manager;
		} catch {
			setWebglFailed(true);
			setIsReady(true);
		}

		return () => {
			manager?.dispose();
			sceneRef.current = null;
			audio.dispose();
			audioRef.current = null;
		};
	}, [data.portals]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape" && selectedPortalId) {
				setSelectedPortalId(null);
				sceneRef.current?.focusPortal(null);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [selectedPortalId]);

	const handleMoodChange = useCallback((nextMood: SkyMoodId) => {
		setMoodId(nextMood);
		sceneRef.current?.setMood(nextMood);
		audioRef.current?.playPortalChime(SKY_MOOD_ORDER.indexOf(nextMood) + 1);
	}, []);

	const handleSoundToggle = useCallback(() => {
		setSoundOn((prev) => {
			const next = !prev;
			audioRef.current?.setEnabled(next, data.musicSrc);
			return next;
		});
	}, [data.musicSrc]);

	const handlePortalClick = useCallback((id: PortalId, index: number) => {
		setSelectedPortalId((prev) => {
			if (prev === id) {
				sceneRef.current?.focusPortal(null);
				return null;
			}
			sceneRef.current?.focusPortal(id);
			audioRef.current?.playPortalChime(index);
			return id;
		});
	}, []);

	const handleCloseSheet = useCallback(() => {
		setSelectedPortalId(null);
		sceneRef.current?.focusPortal(null);
	}, []);

	const clearDiveTimers = useCallback(() => {
		for (const id of diveTimersRef.current) {
			window.clearTimeout(id);
		}
		diveTimersRef.current = [];
	}, []);

	useEffect(() => {
		const handlePageShow = () => {
			clearDiveTimers();
			setIsDiving(false);
			setTransitionVeil(null);
			sceneRef.current?.cancelPortalDive();
		};
		window.addEventListener("pageshow", handlePageShow);
		return () => {
			window.removeEventListener("pageshow", handlePageShow);
			clearDiveTimers();
		};
	}, [clearDiveTimers]);

	const handlePortalNavigate = useCallback(
		(
			e: React.MouseEvent<HTMLAnchorElement>,
			href: string,
			portalId: PortalId | null,
			label: string,
		) => {
			if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
				return;
			}
			e.preventDefault();
			if (isDiving) return;
			setIsDiving(true);

			const portal = portalId
				? data.portals.find((p) => p.id === portalId) || null
				: null;
			const palette = getVeilPalette(SKY_MOODS[moodId], portal);
			try {
				window.sessionStorage.setItem(
					SKY_TRANSITION_STORAGE_KEY,
					JSON.stringify({ ...palette, label, ts: Date.now() }),
				);
			} catch {
				// Ignore storage failures in strict privacy modes.
			}

			const prefersReduced = window.matchMedia(
				"(prefers-reduced-motion: reduce)",
			).matches;
			if (prefersReduced) {
				setTransitionVeil({ ...palette, visible: true, label });
				const t = window.setTimeout(() => {
					window.location.assign(href);
				}, 180);
				diveTimersRef.current.push(t);
				return;
			}

			sceneRef.current?.diveIntoPortal(portalId);
			audioRef.current?.playPortalDiveChime();

			const showVeilTimer = window.setTimeout(() => {
				setTransitionVeil({ ...palette, visible: true, label });
			}, 200);
			const navTimer = window.setTimeout(() => {
				window.location.assign(href);
			}, 660);
			diveTimersRef.current.push(showVeilTimer, navTimer);
		},
		[data.portals, isDiving, moodId],
	);

	// Translucent Liquid Glass surface system (zero <style> tag leakage)
	const glassPillStyle: React.CSSProperties = isDark
		? {
				background:
					"linear-gradient(135deg, rgba(20, 34, 66, 0.54) 0%, rgba(12, 22, 46, 0.34) 100%)",
				backdropFilter: "blur(22px) saturate(175%)",
				WebkitBackdropFilter: "blur(22px) saturate(175%)",
				border: "1px solid rgba(208, 230, 255, 0.24)",
				boxShadow:
					"inset 0 1px 0 rgba(226, 240, 255, 0.28), 0 10px 28px rgba(4, 10, 26, 0.34)",
				color: "#f2f7ff",
			}
		: {
				background:
					"linear-gradient(135deg, rgba(255, 255, 255, 0.48) 0%, rgba(255, 255, 255, 0.24) 100%)",
				backdropFilter: "blur(22px) saturate(165%)",
				WebkitBackdropFilter: "blur(22px) saturate(165%)",
				border: "1px solid rgba(255, 255, 255, 0.56)",
				boxShadow:
					"inset 0 1px 0 rgba(255, 255, 255, 0.78), 0 8px 24px rgba(24, 42, 66, 0.10)",
				color: "#152332",
			};

	const glassSheetStyle: React.CSSProperties = isDark
		? {
				background:
					"linear-gradient(155deg, rgba(22, 38, 72, 0.44) 0%, rgba(13, 24, 50, 0.28) 100%)",
				backdropFilter: "blur(32px) saturate(190%)",
				WebkitBackdropFilter: "blur(32px) saturate(190%)",
				border: "1px solid rgba(215, 235, 255, 0.26)",
				boxShadow:
					"inset 0 1px 0 rgba(232, 244, 255, 0.34), 0 18px 44px rgba(3, 8, 22, 0.36)",
				color: "#f2f7ff",
			}
		: {
				background:
					"linear-gradient(155deg, rgba(255, 255, 255, 0.56) 0%, rgba(255, 252, 246, 0.30) 100%)",
				backdropFilter: "blur(32px) saturate(185%)",
				WebkitBackdropFilter: "blur(32px) saturate(185%)",
				border: "1px solid rgba(255, 255, 255, 0.62)",
				boxShadow:
					"inset 0 1px 0 rgba(255, 255, 255, 0.88), 0 16px 40px rgba(24, 42, 66, 0.14)",
				color: "#152332",
			};

	const glassRowStyle: React.CSSProperties = isDark
		? {
				background: "rgba(255, 255, 255, 0.06)",
				border: "1px solid rgba(215, 235, 255, 0.14)",
			}
		: {
				background: "rgba(255, 255, 255, 0.32)",
				border: "1px solid rgba(255, 255, 255, 0.48)",
			};

	const hairlineBorderColor = isDark
		? "rgba(255, 255, 255, 0.12)"
		: "rgba(24, 38, 54, 0.09)";

	const editorialRowHoverClass = isDark
		? "hover:bg-white/10"
		: "hover:bg-white/45";

	const glassActiveChipStyle: React.CSSProperties = isDark
		? {
				background: "rgba(218, 236, 255, 0.22)",
				boxShadow: "inset 0 1px 0 rgba(235, 245, 255, 0.34)",
				color: "#ffffff",
			}
		: {
				background: "rgba(255, 255, 255, 0.64)",
				boxShadow:
					"inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 2px 8px rgba(24, 42, 66, 0.08)",
				color: "#0f1b26",
			};

	const subtleTextClass = isDark ? "text-[#cdd8f0]" : "text-[#36495c]";
	const chipIdleClass = isDark
		? "text-[#dbe6fb] hover:bg-white/10 hover:text-white"
		: "text-[#2c3f52] hover:bg-white/40 hover:text-[#0f1b26]";

	return (
		<div
			className="relative h-dvh w-screen overflow-hidden select-none"
			style={{
				fontFamily:
					"'Nunito Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif",
				background: currentMood.skyHorizon,
			}}
		>
			{/* Full-bleed WebGL Canvas */}
			<div ref={containerRef} className="absolute inset-0 h-full w-full" />

			{/* Gentle entrance atmospheric veil (pure star loader, zero text) */}
			<div
				className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center transition-opacity duration-1000"
				style={{
					opacity: isReady ? 0 : 1,
					background:
						"radial-gradient(circle at 50% 48%, #d7ecff 0%, #8ec9f5 52%, #fff1cb 100%)",
				}}
			>
				<SkyStarLoader
					color="#2b4257"
					reducedMotion={
						typeof window !== "undefined" &&
						window.matchMedia("(prefers-reduced-motion: reduce)").matches
					}
				/>
			</div>

			{/* Graceful WebGL fallback */}
			{webglFailed && (
				<div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-gradient-to-b from-[#8ec9f5] to-[#fff1cb] p-6 text-center text-[#1f2933]">
					<h1
						className="text-3xl font-semibold"
						style={{ fontFamily: "'Marcellus', 'Noto Serif SC', serif" }}
					>
						{data.siteTitle} · 云端遇境
					</h1>
					<p className="max-w-md text-sm text-[#3d4d5e]">
						当前浏览器未能启用 WebGL
						三维画面，你依然可以直接前往各处星门，或返回经典主页浏览。
					</p>
					<div className="flex flex-wrap justify-center gap-2.5">
						{data.portals.map((portal) => (
							<a
								key={portal.id}
								href={portal.href}
								data-no-swup
								className="rounded-full border border-[#263340]/20 bg-[#fcfaf5]/90 px-4 py-2 text-sm font-semibold text-[#1f2933] hover:bg-white"
							>
								{portal.title}
							</a>
						))}
						<a
							href={data.classicHomeUrl}
							data-no-swup
							className="rounded-full bg-[#1f2933] px-4 py-2 text-sm font-semibold text-white"
						>
							返回原主页
						</a>
					</div>
				</div>
			)}

			{/* Top-Left Brand Anchor */}
			<header
				className={`pointer-events-none absolute top-4 left-4 z-20 flex flex-col items-start gap-2 transition-opacity duration-300 sm:top-6 sm:left-6 ${
					isDiving ? "opacity-0" : "opacity-100"
				}`}
			>
				<div className="pointer-events-auto flex items-center gap-3">
					<a
						href={data.classicHomeUrl}
						data-no-swup
						onClick={(e) =>
							handlePortalNavigate(e, data.classicHomeUrl, null, "经典主页")
						}
						className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-transform hover:scale-[1.02] active:scale-[0.98]"
						style={glassPillStyle}
					>
						<ArrowLeft className="h-3.5 w-3.5" />
						<span>返回原主页</span>
					</a>
				</div>
				<div className="px-1">
					<h1
						className="text-2xl font-semibold leading-tight tracking-wide sm:text-3xl"
						style={{
							fontFamily: "'Marcellus', 'Noto Serif SC', serif",
							color: isDark ? "#f4f8ff" : "#1d2a38",
							textShadow: isDark
								? "0 2px 16px rgba(10, 18, 40, 0.72)"
								: "0 1px 14px rgba(255, 251, 240, 0.85)",
						}}
					>
						{data.profileName}
					</h1>
					<p
						className="mt-0.5 text-xs font-medium tracking-wide sm:text-sm"
						style={{
							color: isDark ? "#d6e2fa" : "#2f4154",
							textShadow: isDark
								? "0 1px 10px rgba(10, 18, 40, 0.72)"
								: "0 1px 10px rgba(255, 251, 240, 0.88)",
						}}
					>
						{data.bio}
					</p>
				</div>
			</header>

			{/* Top-Right Sanctuary Controls (single sleek horizontal row) */}
			<div
				className={`absolute top-4 right-4 z-20 flex items-center gap-2 transition-opacity duration-300 sm:top-6 sm:right-6 ${
					isDiving ? "pointer-events-none opacity-0" : "opacity-100"
				}`}
			>
				{/* 4-Realm Time-of-Day Switcher */}
				<fieldset
					aria-label="切换天色"
					className="m-0 flex items-center gap-1 rounded-full p-1 transition-all"
					style={glassPillStyle}
				>
					{SKY_MOOD_ORDER.map((id) => {
						const mood = SKY_MOODS[id];
						const active = moodId === id;
						return (
							<button
								key={id}
								type="button"
								aria-pressed={active}
								onClick={() => handleMoodChange(id)}
								className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-all ${
									active ? "" : chipIdleClass
								}`}
								style={active ? glassActiveChipStyle : undefined}
								title={`${mood.label} · ${mood.sublabel}`}
							>
								{MOOD_ICONS[id]}
								<span className="hidden sm:inline">{mood.label}</span>
							</button>
						);
					})}
				</fieldset>

				<button
					type="button"
					onClick={handleSoundToggle}
					aria-label={soundOn ? "关闭环境音乐与琴音" : "开启环境音乐与琴音"}
					title={
						soundOn
							? `正在播放：${data.musicTitle}`
							: `开启音乐：${data.musicTitle}`
					}
					className="inline-flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-[1.04] active:scale-[0.96]"
					style={glassPillStyle}
				>
					{soundOn ? (
						<Volume2 className="h-3.5 w-3.5" />
					) : (
						<VolumeX className="h-3.5 w-3.5" />
					)}
				</button>
			</div>

			{/* Shrine Detail Sheet (Airy Liquid Glass Drawer / Mobile Sheet) */}
			{selectedPortal && (
				<aside
					aria-label={selectedPortal.title}
					className={`fixed right-3 bottom-20 left-3 z-20 flex max-h-[60vh] flex-col overflow-hidden rounded-[22px] p-5 transition-all duration-300 sm:top-24 sm:right-6 sm:bottom-auto sm:left-auto sm:w-[340px] sm:max-h-[calc(100dvh-10.5rem)] ${
						isDiving ? "pointer-events-none scale-95 opacity-0" : "opacity-100"
					}`}
					style={glassSheetStyle}
				>
					{/* Mobile pill handle */}
					<div
						className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full sm:hidden"
						style={{
							backgroundColor: isDark
								? "rgba(255,255,255,0.28)"
								: "rgba(21,35,50,0.2)",
						}}
					/>

					{/* Pinned Header */}
					<div className="flex shrink-0 items-center justify-between gap-3">
						<div className="flex items-center gap-2.5">
							<span
								className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
								style={{
									background: isDark
										? `linear-gradient(135deg, ${selectedPortal.accentHex}38 0%, ${selectedPortal.accentHex}14 100%)`
										: `linear-gradient(135deg, ${selectedPortal.accentHex}42 0%, rgba(255,255,255,0.5) 100%)`,
									border: isDark
										? `1px solid ${selectedPortal.accentHex}40`
										: "1px solid rgba(255,255,255,0.65)",
									color: isDark ? "#f6f9ff" : "#152332",
								}}
							>
								{PORTAL_ICONS[selectedPortal.id]}
							</span>
							<div>
								<h2
									className="text-[17px] font-semibold leading-tight tracking-wide"
									style={{ fontFamily: "'Marcellus', 'Noto Serif SC', serif" }}
								>
									{selectedPortal.title}
								</h2>
								<p className={`mt-0.5 text-[11px] ${subtleTextClass}`}>
									{selectedPortal.subtitle}
								</p>
							</div>
						</div>
						<button
							type="button"
							onClick={handleCloseSheet}
							aria-label="关闭详情"
							className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors ${chipIdleClass}`}
						>
							<X className="h-4 w-4" />
						</button>
					</div>

					<p
						className={`mt-3 shrink-0 text-[13px] leading-relaxed ${subtleTextClass}`}
					>
						{selectedPortal.poeticNote}
					</p>

					{/* Scrollable content area with hidden scrollbar */}
					<div
						className="mt-3.5 min-h-0 flex-1 overflow-y-auto [&::-webkit-scrollbar]:hidden"
						style={{ scrollbarWidth: "none" }}
					>
						{selectedPortal.id === "blog" && (
							<div>
								{data.latestPosts.slice(0, 3).map((post, idx, arr) => (
									<a
										key={post.url}
										href={post.url}
										data-no-swup
										onClick={(e) =>
											handlePortalNavigate(e, post.url, "blog", post.title)
										}
										className={`group -mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors ${editorialRowHoverClass}`}
										style={
											idx < arr.length - 1
												? { borderBottom: `1px solid ${hairlineBorderColor}` }
												: undefined
										}
									>
										<div className="min-w-0">
											<div className="flex items-center gap-2 text-[11px]">
												<span className={subtleTextClass}>{post.date}</span>
												{post.category && (
													<span className="font-medium opacity-75">
														{post.category}
													</span>
												)}
											</div>
											<p className="mt-0.5 truncate text-[13px] font-semibold">
												{post.title}
											</p>
											{post.description && (
												<p
													className={`mt-0.5 line-clamp-1 text-xs ${subtleTextClass}`}
												>
													{post.description}
												</p>
											)}
										</div>
										<ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-40 transition-transform group-hover:translate-x-0.5 group-hover:opacity-90" />
									</a>
								))}
							</div>
						)}

						{selectedPortal.id === "docs" && (
							<div>
								{data.docHighlights.slice(0, 3).map((doc, idx, arr) => (
									<a
										key={doc.url}
										href={doc.url}
										data-no-swup
										onClick={(e) =>
											handlePortalNavigate(e, doc.url, "docs", doc.title)
										}
										className={`group -mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors ${editorialRowHoverClass}`}
										style={
											idx < arr.length - 1
												? { borderBottom: `1px solid ${hairlineBorderColor}` }
												: undefined
										}
									>
										<div className="min-w-0">
											<p className="truncate text-[13px] font-semibold">
												{doc.title}
											</p>
											{doc.description && (
												<p
													className={`mt-0.5 line-clamp-1 text-xs ${subtleTextClass}`}
												>
													{doc.description}
												</p>
											)}
										</div>
										<ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-40 transition-transform group-hover:translate-x-0.5 group-hover:opacity-90" />
									</a>
								))}
							</div>
						)}

						{selectedPortal.id === "archive" && (
							<div
								className="grid grid-cols-3 overflow-hidden rounded-2xl"
								style={{
									background: isDark
										? "rgba(255, 255, 255, 0.06)"
										: "rgba(255, 255, 255, 0.34)",
									border: isDark
										? "1px solid rgba(215, 235, 255, 0.16)"
										: "1px solid rgba(255, 255, 255, 0.56)",
								}}
							>
								<div
									className="p-3.5 text-center"
									style={{ borderRight: `1px solid ${hairlineBorderColor}` }}
								>
									<div
										className="text-xl font-semibold"
										style={{
											fontFamily: "'Marcellus', 'Noto Serif SC', serif",
										}}
									>
										{data.stats.blogCount}
									</div>
									<div className={`mt-0.5 text-[11px] ${subtleTextClass}`}>
										篇随笔
									</div>
								</div>
								<div
									className="p-3.5 text-center"
									style={{ borderRight: `1px solid ${hairlineBorderColor}` }}
								>
									<div
										className="text-xl font-semibold"
										style={{
											fontFamily: "'Marcellus', 'Noto Serif SC', serif",
										}}
									>
										{data.stats.docsCount}
									</div>
									<div className={`mt-0.5 text-[11px] ${subtleTextClass}`}>
										章文档
									</div>
								</div>
								<div className="p-3.5 text-center">
									<div
										className="text-xl font-semibold"
										style={{
											fontFamily: "'Marcellus', 'Noto Serif SC', serif",
										}}
									>
										{data.stats.tagCount}
									</div>
									<div className={`mt-0.5 text-[11px] ${subtleTextClass}`}>
										枚星标
									</div>
								</div>
							</div>
						)}

						{selectedPortal.id === "friends" && (
							<div>
								{data.friends.map((friend, idx, arr) => (
									<a
										key={friend.name}
										href={friend.url}
										target="_blank"
										rel="noopener noreferrer"
										className={`group -mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 transition-colors ${editorialRowHoverClass}`}
										style={
											idx < arr.length - 1
												? { borderBottom: `1px solid ${hairlineBorderColor}` }
												: undefined
										}
									>
										<div className="flex min-w-0 items-center gap-3">
											<img
												src={friend.avatar}
												alt={friend.name}
												className="h-8 w-8 shrink-0 rounded-full object-cover"
											/>
											<div className="min-w-0">
												<p className="truncate text-[13px] font-semibold">
													{friend.name}
												</p>
												{friend.tag && (
													<p
														className={`truncate text-[11px] ${subtleTextClass}`}
													>
														{friend.tag}
													</p>
												)}
											</div>
										</div>
										<ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-40 transition-transform group-hover:translate-x-0.5 group-hover:opacity-90" />
									</a>
								))}
							</div>
						)}

						{selectedPortal.id === "about" && (
							<div className="space-y-3">
								<div className="flex items-center gap-3">
									<img
										src={data.avatar}
										alt={data.profileName}
										className="h-11 w-11 rounded-full object-cover"
									/>
									<div>
										<p className="text-sm font-semibold">{data.profileName}</p>
										<p className={`text-xs ${subtleTextClass}`}>
											{data.subtitle}
										</p>
									</div>
								</div>
								<p className={`text-xs leading-relaxed ${subtleTextClass}`}>
									{data.aboutDescription}
								</p>
								<div className="flex flex-wrap gap-1.5">
									{data.techStack.map((tech) => (
										<span
											key={tech}
											className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
											style={glassRowStyle}
										>
											{tech}
										</span>
									))}
								</div>
							</div>
						)}
					</div>

					{/* Pinned Sleek Liquid-Glass CTA */}
					<a
						href={selectedPortal.href}
						data-no-swup
						onClick={(e) =>
							handlePortalNavigate(
								e,
								selectedPortal.href,
								selectedPortal.id,
								selectedPortal.subtitle,
							)
						}
						className="mt-4 flex shrink-0 w-full items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-all hover:brightness-110 active:scale-[0.98]"
						style={
							isDark
								? {
										background:
											"linear-gradient(135deg, rgba(215, 235, 255, 0.24) 0%, rgba(175, 212, 255, 0.14) 100%)",
										border: "1px solid rgba(225, 240, 255, 0.38)",
										boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.35)",
										color: "#f5f9ff",
									}
								: {
										background:
											"linear-gradient(135deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.44) 100%)",
										border: "1px solid rgba(255, 255, 255, 0.80)",
										boxShadow:
											"inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 4px 14px rgba(24, 42, 66, 0.08)",
										color: "#142230",
									}
						}
					>
						<span>{selectedPortal.ctaLabel}</span>
						<ArrowRight className="h-3.5 w-3.5" />
					</a>
				</aside>
			)}

			{/* Hover / Nearby Floating Prompt */}
			{activePromptPortal && (
				<div className="pointer-events-none fixed bottom-20 left-1/2 z-20 -translate-x-1/2 px-4 sm:bottom-20">
					<div
						className="whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold"
						style={glassPillStyle}
					>
						点击探索「{activePromptPortal.title} · {activePromptPortal.subtitle}
						」
					</div>
				</div>
			)}

			{/* Bottom-Center Liquid Glass Portal Dock */}
			<nav
				aria-label="星门导航"
				className={`fixed right-3 bottom-5 left-3 z-20 flex flex-col items-center gap-2 transition-opacity duration-300 sm:bottom-6 ${
					isDiving ? "pointer-events-none opacity-0" : "opacity-100"
				}`}
			>
				<div
					className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5 transition-all"
					style={glassPillStyle}
				>
					{data.portals.map((portal, index) => {
						const active = selectedPortalId === portal.id;
						return (
							<button
								key={portal.id}
								type="button"
								onClick={() => handlePortalClick(portal.id, index)}
								className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all ${
									active ? "" : chipIdleClass
								}`}
								style={active ? glassActiveChipStyle : undefined}
							>
								<span
									className="h-1.5 w-1.5 rounded-full"
									style={{ backgroundColor: portal.accentHex }}
								/>
								<span>{portal.title}</span>
							</button>
						);
					})}
				</div>
			</nav>

			{/* Luminous Portal Dive Veil (pure star loader, zero text) */}
			{transitionVeil && (
				<div
					aria-hidden="true"
					className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center transition-opacity duration-500 ease-out"
					style={{
						opacity: transitionVeil.visible ? 1 : 0,
						background: `radial-gradient(circle at 50% 48%, ${transitionVeil.veilGlow} 0%, ${transitionVeil.veilBg} 82%)`,
					}}
				>
					<SkyStarLoader
						color={transitionVeil.inkColor}
						reducedMotion={
							typeof window !== "undefined" &&
							window.matchMedia("(prefers-reduced-motion: reduce)").matches
						}
					/>
				</div>
			)}
		</div>
	);
}
