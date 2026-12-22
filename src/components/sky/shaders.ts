export const SKY_DOME_VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
	vec4 worldPos = modelMatrix * vec4(position, 1.0);
	vWorldDir = normalize(position);
	gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const SKY_DOME_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec3 uSunGlow;
uniform vec3 uSunDir;
uniform vec3 uAuroraA;
uniform vec3 uAuroraB;
uniform float uTime;
uniform float uStarIntensity;
uniform float uAuroraIntensity;

varying vec3 vWorldDir;

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

void main() {
	vec3 dir = normalize(vWorldDir);
	float h = clamp(dir.y, -0.25, 1.0);

	// 3-stop smooth sky gradient
	float tMid = smoothstep(-0.08, 0.28, h);
	float tZen = smoothstep(0.22, 0.92, h);
	vec3 col = mix(uHorizon, uMid, tMid);
	col = mix(col, uZenith, tZen);

	// Warm horizon glow veil
	float horizonBand = exp(-abs(h - 0.01) * 6.5);
	col = mix(col, uHorizon * 1.02, horizonBand * 0.28);

	// Sun / Moon disc & Mie atmospheric halo
	vec3 sunDir = normalize(uSunDir);
	float sunDot = max(dot(dir, sunDir), 0.0);
	float wideHalo = pow(sunDot, 7.0) * 0.22;
	float midHalo = pow(sunDot, 36.0) * 0.34;
	float disc = smoothstep(0.9968, 0.9988, sunDot);
	col += uSunGlow * (wideHalo + midHalo) * smoothstep(-0.1, 0.08, h);
	col = mix(col, uSunColor * 1.12, disc * smoothstep(-0.05, 0.05, h));

	// Procedural twinkling starfield (visible in dawn/sunset/starlight)
	if (uStarIntensity > 0.01 && h > 0.0) {
		vec2 skyUv = dir.xz / (h + 0.16);
		vec2 gv1 = fract(skyUv * 26.0) - 0.5;
		vec2 id1 = floor(skyUv * 26.0);
		float n1 = hash21(id1);
		if (n1 > 0.90) {
			float twinkle = 0.6 + 0.4 * sin(uTime * (1.8 + fract(n1 * 17.0) * 2.2) + n1 * 62.8);
			float star = smoothstep(0.11, 0.01, length(gv1));
			col += vec3(0.92, 0.96, 1.0) * star * twinkle * uStarIntensity * smoothstep(0.02, 0.32, h) * 1.25;
		}
		vec2 gv2 = fract(skyUv * 54.0) - 0.5;
		vec2 id2 = floor(skyUv * 54.0);
		float n2 = hash21(id2 + 19.7);
		if (n2 > 0.94) {
			float twinkle2 = 0.5 + 0.5 * sin(uTime * 1.4 + n2 * 40.0);
			float star2 = smoothstep(0.10, 0.015, length(gv2));
			col += vec3(0.85, 0.92, 1.0) * star2 * twinkle2 * uStarIntensity * smoothstep(0.05, 0.38, h) * 0.8;
		}
	}

	// Flowing sine-layered aurora curtains
	if (uAuroraIntensity > 0.01 && h > 0.02) {
		float wave1 = sin(dir.x * 5.0 + dir.z * 2.1 + uTime * 0.22) * 0.09;
		float wave2 = sin(dir.x * 8.2 - dir.z * 2.8 - uTime * 0.16) * 0.05;
		float ribbonY = h - 0.20 - wave1 - wave2;
		float curtain = exp(-ribbonY * ribbonY * 32.0);
		float shimmer = 0.62 + 0.38 * sin(dir.x * 16.0 + dir.z * 9.0 + uTime * 0.45);
		float bandMask = smoothstep(0.02, 0.12, h) * smoothstep(0.75, 0.36, h);
		vec3 auroraCol = mix(uAuroraA, uAuroraB, 0.5 + 0.5 * sin(dir.x * 3.0 - uTime * 0.18));
		col += auroraCol * curtain * shimmer * bandMask * uAuroraIntensity * 0.78;

		// Secondary sweeping upper ribbon
		float ribbonY2 = h - 0.34 + sin(dir.x * 3.8 - dir.z * 3.2 + uTime * 0.19) * 0.08;
		float curtain2 = exp(-ribbonY2 * ribbonY2 * 48.0);
		col += mix(uAuroraB, uAuroraA, 0.45) * curtain2 * bandMask * uAuroraIntensity * 0.44;
	}

	gl_FragColor = vec4(col, 1.0);
}
`;

export const CLOUD_SEA_VERT = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vHeight;
varying float vDist;

float wave(vec2 p) {
	float n = sin(p.x * 0.06 + uTime * 0.12) * cos(p.y * 0.055 - uTime * 0.09);
	n += 0.5 * sin(p.x * 0.12 - p.y * 0.11 + uTime * 0.18);
	n += 0.28 * cos(p.x * 0.21 + p.y * 0.17 - uTime * 0.21);
	return n;
}

void main() {
	vUv = uv;
	vec3 pos = position;
	vec4 worldPos = modelMatrix * vec4(pos, 1.0);
	float d = length(worldPos.xz);
	vDist = d;
	float h = wave(worldPos.xz);
	// Lower slightly right underneath the floating island
	float centerDip = smoothstep(26.0, 10.0, d) * 1.4;
	pos.z += h * 1.9 - centerDip;
	vHeight = h;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const CLOUD_SEA_FRAG = /* glsl */ `
uniform vec3 uCloudTop;
uniform vec3 uCloudBottom;
uniform vec3 uFogColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uTime;

varying vec2 vUv;
varying float vHeight;
varying float vDist;

void main() {
	float softBillow = smoothstep(-1.4, 1.4, vHeight);
	float micro = 0.5 + 0.5 * sin(vUv.x * 38.0 + uTime * 0.14) * cos(vUv.y * 34.0 - uTime * 0.11);
	float shade = clamp(softBillow * 0.85 + micro * 0.15, 0.0, 1.0);
	vec3 col = mix(uCloudBottom, uCloudTop, shade);

	// Soft golden rim highlight
	col += uSunColor * pow(shade, 3.0) * 0.16;

	// Blend seamlessly into atmospheric horizon fog
	float fogFactor = smoothstep(38.0, 128.0, vDist);
	col = mix(col, uFogColor, fogFactor * 0.88);

	float alpha = (1.0 - smoothstep(100.0, 148.0, vDist)) * 0.94;
	gl_FragColor = vec4(col, alpha);
}
`;

export const WATER_VERT = /* glsl */ `
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
	vUv = uv;
	vec4 worldPos = modelMatrix * vec4(position, 1.0);
	vWorldPos = worldPos.xyz;
	gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const WATER_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyMid;
uniform vec3 uWaterShallow;
uniform vec3 uWaterDeep;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec2 uRippleOrigin;
uniform float uRippleTime;

varying vec3 vWorldPos;
varying vec2 vUv;

void main() {
	vec2 centered = (vUv - 0.5) * 2.0;
	float radial = length(centered);
	if (radial > 1.0) discard;

	vec3 viewDir = normalize(cameraPosition - vWorldPos);
	vec2 wp = vWorldPos.xz;

	// Subtle layered capillary ripples
	float r1 = sin(wp.x * 2.2 + uTime * 1.15) * cos(wp.y * 2.0 - uTime * 0.95);
	float r2 = sin(wp.x * 3.8 - wp.y * 2.9 + uTime * 1.55);
	float rippleN = (r1 * 0.6 + r2 * 0.4) * 0.032;

	// Interactive expanding call/step ripple
	float ringHighlight = 0.0;
	float elapsed = uTime - uRippleTime;
	if (elapsed >= 0.0 && elapsed < 2.8) {
		float distR = length(wp - uRippleOrigin);
		float radius = elapsed * 3.1;
		float waveMask = exp(-pow((distR - radius) * 3.2, 2.0));
		float fade = 1.0 - elapsed / 2.8;
		ringHighlight = waveMask * fade * 0.65;
		rippleN += waveMask * sin((distR - radius) * 14.0) * fade * 0.08;
	}

	vec3 normal = normalize(vec3(rippleN, 1.0, rippleN * 0.8));
	float fresnel = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 2.4);

	// Mirror-like sky reflection
	vec3 skyRefl = mix(uSkyMid, uSkyHorizon, clamp(0.3 + fresnel * 0.4, 0.0, 0.72));
	vec3 baseCol = mix(uWaterShallow, uWaterDeep, smoothstep(0.95, 0.15, radial));
	vec3 col = mix(baseCol, skyRefl, clamp(0.38 + fresnel * 0.36, 0.0, 0.76));

	// Soft sun specular sparkle (avoid blowing out pond glare)
	vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
	float spec = pow(max(dot(normal, halfVec), 0.0), 84.0);
	float glint = pow(max(dot(normal, halfVec), 0.0), 18.0) * 0.09;
	col += uSunColor * (spec * 0.42 + glint);

	// Expanding ripple shimmer
	col += uSunColor * ringHighlight * 0.78;

	// Delicate shoreline edge feathering
	float edgeAlpha = smoothstep(0.98, 0.58, radial);
	float shimmerEdge = smoothstep(0.88, 0.66, radial) * 0.06;
	col += uSkyHorizon * shimmerEdge;

	gl_FragColor = vec4(col, edgeAlpha * 0.84);
}
`;

export const GRASS_VERT = /* glsl */ `
attribute float aPhase;
attribute float aHeightScale;
attribute float aColorMix;

uniform float uTime;
uniform vec3 uPlayerPos;
uniform float uReducedMotion;

varying float vHeight;
varying float vColorMix;
varying float vFogDepth;
varying vec3 vWorldPos;

void main() {
	vHeight = uv.y;
	vColorMix = aColorMix;

	vec3 pos = position;
	pos.y *= aHeightScale;

	vec4 instPos = instanceMatrix * vec4(pos, 1.0);
	vec4 worldOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);

	float bendFactor = uv.y * uv.y;
	float motion = mix(1.0, 0.15, uReducedMotion);
	float wind = sin(uTime * 1.45 + worldOrigin.x * 0.36 + worldOrigin.z * 0.28 + aPhase);
	float gust = sin(uTime * 0.65 + worldOrigin.x * 0.14 - worldOrigin.z * 0.18) * 0.55;
	instPos.x += (wind * 0.18 + gust * 0.12) * bendFactor * motion;
	instPos.z += (cos(uTime * 1.1 + worldOrigin.z * 0.4 + aPhase) * 0.11) * bendFactor * motion;

	// Gentle interactive parting around the Spirit Child
	vec2 toGrass = instPos.xz - uPlayerPos.xz;
	float distP = length(toGrass);
	if (distP < 1.35 && distP > 0.001) {
		float push = (1.0 - distP / 1.35) * 0.48 * bendFactor;
		instPos.xz += normalize(toGrass) * push;
		instPos.y -= push * 0.32;
	}

	vWorldPos = instPos.xyz;
	vec4 mvPosition = viewMatrix * instPos;
	vFogDepth = -mvPosition.z;
	gl_Position = projectionMatrix * mvPosition;
}
`;

export const GRASS_FRAG = /* glsl */ `
uniform vec3 uGrassBase;
uniform vec3 uGrassTip;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform float uFogDensity;

varying float vHeight;
varying float vColorMix;
varying float vFogDepth;
varying vec3 vWorldPos;

void main() {
	vec3 base = uGrassBase * (0.86 + vColorMix * 0.22);
	vec3 tip = uGrassTip * (0.92 + vColorMix * 0.24);
	vec3 col = mix(base, tip, smoothstep(0.0, 1.0, vHeight));

	// Warm backlit translucency toward the sun
	vec3 viewDir = normalize(vWorldPos - cameraPosition);
	float sss = pow(clamp(dot(viewDir, normalize(uSunDir)), 0.0, 1.0), 3.0);
	col += uSunColor * sss * vHeight * 0.26;

	// Match Three.js FogExp2
	float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
	col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

	gl_FragColor = vec4(col, 1.0);
}
`;

export const PORTAL_CURTAIN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const PORTAL_CURTAIN_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uAccent;
uniform vec3 uSecondary;
uniform float uHover;
uniform float uSelected;

varying vec2 vUv;

void main() {
	vec2 uv = vUv;
	float edgeX = 1.0 - abs(uv.x - 0.5) * 2.0;
	float archTop = 1.0 - smoothstep(0.68, 1.0, uv.y + pow(abs(uv.x - 0.5) * 1.45, 2.0) * 0.45);
	float bottomFade = smoothstep(0.0, 0.14, uv.y);

	// Rising luminous filaments
	float s1 = 0.5 + 0.5 * sin(uv.x * 18.0 + sin(uv.y * 6.0 - uTime * 1.2) * 1.2);
	float s2 = 0.5 + 0.5 * sin(uv.x * 29.0 - uTime * 0.8 + uv.y * 9.0);
	float veil = pow(s1, 3.0) * 0.55 + pow(s2, 4.0) * 0.35;

	float boost = 1.0 + uHover * 0.65 + uSelected * 1.05;
	vec3 col = mix(uAccent, uSecondary, smoothstep(0.0, 1.0, uv.y) * 0.75);
	col = mix(col, vec3(1.0, 0.98, 0.92), veil * 0.42);
	col *= (0.72 + veil * 0.72) * boost;

	float alpha = clamp((0.26 + veil * 0.42 + uHover * 0.2 + uSelected * 0.26) * smoothstep(0.0, 0.22, edgeX) * archTop * bottomFade, 0.0, 0.88);
	gl_FragColor = vec4(col, alpha);
}
`;

export const SOFT_PARTICLE_VERT = /* glsl */ `
attribute float aSize;
attribute float aPhase;
uniform float uTime;
uniform float uPixelRatio;

varying float vAlpha;
varying float vPhase;

void main() {
	vPhase = aPhase;
	vec3 pos = position;
	pos.y += mod(uTime * (0.28 + fract(aPhase * 7.3) * 0.22) + aPhase * 8.0, 18.0) - 9.0;
	pos.x += sin(uTime * 0.4 + aPhase * 12.0) * 0.65;
	pos.z += cos(uTime * 0.35 + aPhase * 9.0) * 0.65;

	float heightFade = smoothstep(-9.0, -5.0, pos.y) * smoothstep(9.0, 4.5, pos.y);
	vAlpha = (0.45 + 0.55 * sin(uTime * 1.6 + aPhase * 24.0)) * heightFade;

	vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
	gl_PointSize = aSize * uPixelRatio * (180.0 / max(-mvPosition.z, 1.0));
	gl_Position = projectionMatrix * mvPosition;
}
`;

export const SOFT_PARTICLE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
varying float vPhase;

void main() {
	float d = length(gl_PointCoord - 0.5) * 2.0;
	float core = smoothstep(1.0, 0.0, d);
	float glow = pow(core, 2.2);
	float alpha = glow * vAlpha * uOpacity;
	if (alpha < 0.01) discard;
	vec3 tint = mix(uColor, vec3(1.0, 0.99, 0.95), pow(core, 3.0) * 0.55);
	gl_FragColor = vec4(tint, alpha);
}
`;
