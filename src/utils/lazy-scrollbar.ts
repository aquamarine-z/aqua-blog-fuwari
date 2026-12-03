import overlayScrollbarsCssUrl from "overlayscrollbars/overlayscrollbars.css?url";
export { OverlayScrollbars } from "overlayscrollbars";

let cssLoaded = false;

export async function loadOverlayScrollbars() {
	if (!cssLoaded && typeof document !== "undefined") {
		cssLoaded = true;
		await new Promise<void>((resolve) => {
			const link = document.createElement("link");
			link.rel = "stylesheet";
			link.href = overlayScrollbarsCssUrl;
			link.onload = () => resolve();
			link.onerror = () => resolve();
			document.head.appendChild(link);
		});
	}
	const { OverlayScrollbars } = await import("overlayscrollbars");
	return OverlayScrollbars;
}
