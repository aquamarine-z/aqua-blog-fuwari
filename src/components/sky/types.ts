export type SkyMoodId = "prairie" | "sunset" | "dawn" | "starlight";

export type PortalId = "blog" | "docs" | "archive" | "friends" | "about";

export type PortalRuneType = "lantern" | "prism" | "ring" | "stars" | "compass";

export interface SkyMoodPalette {
	id: SkyMoodId;
	label: string;
	sublabel: string;
	isDark: boolean;
	skyZenith: string;
	skyMid: string;
	skyHorizon: string;
	sunColor: string;
	sunGlow: string;
	auroraColorA: string;
	auroraColorB: string;
	sunElevation: number;
	sunAzimuth: number;
	starIntensity: number;
	auroraIntensity: number;
	fogColor: string;
	fogDensity: number;
	ambientColor: string;
	ambientIntensity: number;
	hemiSky: string;
	hemiGround: string;
	hemiIntensity: number;
	dirColor: string;
	dirIntensity: number;
	cloudTop: string;
	cloudBottom: string;
	grassBase: string;
	grassTip: string;
	waterShallow: string;
	waterDeep: string;
	stoneColor: string;
	bloomStrength: number;
	bloomThreshold: number;
	exposure: number;
}

export interface SkyBlogPostPreview {
	title: string;
	date: string;
	description: string;
	category?: string;
	url: string;
}

export interface SkyDocPreview {
	title: string;
	description: string;
	url: string;
}

export interface SkyFriendPreview {
	name: string;
	avatar: string;
	url: string;
	tag?: string;
}

export interface SkyPortalData {
	id: PortalId;
	title: string;
	subtitle: string;
	poeticNote: string;
	href: string;
	ctaLabel: string;
	accentHex: string;
	secondaryHex: string;
	angleRad: number;
	runeType: PortalRuneType;
}

export interface SkyLanguageBadge {
	badge: string;
	label: string;
	level: string;
}

export interface SkyWorldData {
	lang: string;
	siteTitle: string;
	profileName: string;
	avatar: string;
	bio: string;
	subtitle: string;
	aboutDescription: string;
	aboutDescription2: string;
	classicHomeUrl: string;
	musicSrc: string;
	musicTitle: string;
	portals: SkyPortalData[];
	latestPosts: SkyBlogPostPreview[];
	docHighlights: SkyDocPreview[];
	friends: SkyFriendPreview[];
	stats: {
		blogCount: number;
		docsCount: number;
		tagCount: number;
	};
	techStack: string[];
	languages: SkyLanguageBadge[];
}
