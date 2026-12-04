import type { ComponentType } from "react";

export interface RemotionChapter {
	label: string;
	frame: number;
	description?: string;
}

export interface RemotionCompositionMeta<
	TProps extends Record<string, unknown> = Record<string, unknown>,
> {
	id: string;
	title: string;
	subtitle?: string;
	badge?: string;
	stageBg?: string;
	stageAccent?: string;
	durationInFrames: number;
	fps: number;
	width: number;
	height: number;
	defaultProps?: TProps;
	chapters?: RemotionChapter[];
}

export interface RemotionRegistryEntry<
	TProps extends Record<string, unknown> = Record<string, unknown>,
> extends RemotionCompositionMeta<TProps> {
	loader: () => Promise<{ default: ComponentType<TProps> }>;
}
