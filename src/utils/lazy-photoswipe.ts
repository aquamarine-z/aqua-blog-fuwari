import photoswipeCssUrl from "photoswipe/style.css?url";
import PhotoSwipeLightbox from "photoswipe/lightbox";

let cssLoaded = false;

export async function loadPhotoSwipeModules() {
	if (!cssLoaded && typeof document !== "undefined") {
		cssLoaded = true;
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = photoswipeCssUrl;
		document.head.appendChild(link);
	}
	return Promise.all([Promise.resolve(PhotoSwipeLightbox), import("photoswipe")]);
}
