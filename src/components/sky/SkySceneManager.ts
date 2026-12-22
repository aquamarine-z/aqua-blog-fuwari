import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { SKY_MOODS } from "./moods";
import {
	CLOUD_SEA_FRAG,
	CLOUD_SEA_VERT,
	GRASS_FRAG,
	GRASS_VERT,
	PORTAL_CURTAIN_FRAG,
	PORTAL_CURTAIN_VERT,
	SKY_DOME_FRAG,
	SKY_DOME_VERT,
	SOFT_PARTICLE_FRAG,
	SOFT_PARTICLE_VERT,
	WATER_FRAG,
	WATER_VERT,
} from "./shaders";
import type {
	PortalId,
	PortalRuneType,
	SkyMoodId,
	SkyMoodPalette,
	SkyPortalData,
} from "./types";

export interface SkySceneCallbacks {
	onPortalHover: (id: PortalId | null) => void;
	onPortalSelect: (id: PortalId) => void;
	onReady: () => void;
}

interface PortalRuntime {
	data: SkyPortalData;
	index: number;
	group: THREE.Group;
	worldPos: THREE.Vector3;
	lookFront: THREE.Vector3;
	hitbox: THREE.Mesh;
	curtainUniforms: {
		uTime: { value: number };
		uAccent: { value: THREE.Color };
		uSecondary: { value: THREE.Color };
		uHover: { value: number };
		uSelected: { value: number };
	};
	runeGroup: THREE.Group;
	runeMat: THREE.MeshStandardMaterial;
	hoverAmount: number;
	selectAmount: number;
	pulseAmount: number;
}

interface MantaRuntime {
	group: THREE.Group;
	mesh: THREE.Mesh;
	basePositions: Float32Array;
	glowMat: THREE.MeshStandardMaterial;
	orbitRadiusX: number;
	orbitRadiusZ: number;
	baseHeight: number;
	speed: number;
	phase: number;
	scale: number;
	pulse: number;
}

interface BirdRuntime {
	group: THREE.Group;
	leftWing: THREE.Mesh;
	rightWing: THREE.Mesh;
	radius: number;
	height: number;
	speed: number;
	phase: number;
	flapSpeed: number;
}

interface CloudClusterRuntime {
	group: THREE.Group;
	baseAngle: number;
	radius: number;
	height: number;
	driftSpeed: number;
	bobPhase: number;
}

interface CandleFlameRuntime {
	mesh: THREE.Mesh;
	baseY: number;
	baseScale: number;
	phase: number;
}

function getPondCenter(): { x: number; z: number } {
	return { x: 0, z: 3.2 };
}

function clamp(val: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, val));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
	const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
	return t * t * (3 - 2 * t);
}

function pseudoRandom(seed: number): number {
	const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
	return x - Math.floor(x);
}

function getIslandHeight(x: number, z: number): number {
	const r = Math.hypot(x, z);
	const { x: px, z: pz } = getPondCenter();
	const pondDist = Math.hypot(x - px, z - pz);

	// Soft natural rolling meadow
	let h =
		0.45 +
		Math.sin(x * 0.14) * Math.cos(z * 0.13) * 0.24 +
		Math.sin(x * 0.29 + z * 0.22) * 0.08;

	// Rising amphitheater ridge toward the portals at back (z < -4)
	const backRidge =
		smoothstep(-2.5, -14.5, z) * smoothstep(23.5, 11.5, Math.abs(x));
	h += backRidge * 1.95;

	// Gentle level terrace right under the portal arc
	const portalArcDist = Math.hypot(x, z - 1.6);
	const arcPlateau =
		smoothstep(16.4, 13.6, portalArcDist) *
		smoothstep(10.6, 13.2, portalArcDist) *
		smoothstep(0.0, -4.5, z);
	h = h * (1 - arcPlateau * 0.68) + 1.95 * (arcPlateau * 0.68);

	// Soft flanking meadow mounds
	const leftMound = Math.exp(-((x + 14) ** 2 + (z - 2) ** 2) / 38) * 1.45;
	const rightMound = Math.exp(-((x - 14.5) ** 2 + (z - 1) ** 2) / 42) * 1.3;
	h += leftMound + rightMound;

	// Sunken mirror pond basin
	const basinMask = smoothstep(6.2, 4.2, pondDist);
	h = h * (1 - basinMask) + -0.24 * basinMask;

	// Slightly raised central constellation pedestal island
	const daisMask = smoothstep(2.65, 1.9, pondDist);
	h = h * (1 - daisMask) + 0.22 * daisMask;

	// Taper at island outer shoreline
	const rimDrop = smoothstep(18.5, 25.0, r);
	h -= rimDrop * 3.8;

	return h;
}

function getSunDirection(elevation: number, azimuth: number): THREE.Vector3 {
	return new THREE.Vector3(
		Math.cos(elevation) * Math.sin(azimuth),
		Math.sin(elevation),
		Math.cos(elevation) * Math.cos(azimuth),
	).normalize();
}

export class SkySceneManager {
	private container: HTMLElement;
	private callbacks: SkySceneCallbacks;
	private portalsData: SkyPortalData[];
	private reducedMotion: boolean;

	private renderer: THREE.WebGLRenderer;
	private scene: THREE.Scene;
	private camera: THREE.PerspectiveCamera;
	private composer: EffectComposer;
	private bloomPass: UnrealBloomPass;
	private controls: OrbitControls;
	private fog: THREE.FogExp2;

	private ambientLight: THREE.AmbientLight;
	private hemiLight: THREE.HemisphereLight;
	private dirLight: THREE.DirectionalLight;

	private skyUniforms: {
		uZenith: { value: THREE.Color };
		uMid: { value: THREE.Color };
		uHorizon: { value: THREE.Color };
		uSunColor: { value: THREE.Color };
		uSunGlow: { value: THREE.Color };
		uSunDir: { value: THREE.Vector3 };
		uAuroraA: { value: THREE.Color };
		uAuroraB: { value: THREE.Color };
		uTime: { value: number };
		uStarIntensity: { value: number };
		uAuroraIntensity: { value: number };
	};

	private cloudSeaUniforms: {
		uCloudTop: { value: THREE.Color };
		uCloudBottom: { value: THREE.Color };
		uFogColor: { value: THREE.Color };
		uSunColor: { value: THREE.Color };
		uSunDir: { value: THREE.Vector3 };
		uTime: { value: number };
	};

	private waterUniforms: {
		uTime: { value: number };
		uSkyHorizon: { value: THREE.Color };
		uSkyMid: { value: THREE.Color };
		uWaterShallow: { value: THREE.Color };
		uWaterDeep: { value: THREE.Color };
		uSunColor: { value: THREE.Color };
		uSunDir: { value: THREE.Vector3 };
		uRippleOrigin: { value: THREE.Vector2 };
		uRippleTime: { value: number };
	};

	private grassUniforms: {
		uTime: { value: number };
		uPlayerPos: { value: THREE.Vector3 };
		uReducedMotion: { value: number };
		uGrassBase: { value: THREE.Color };
		uGrassTip: { value: THREE.Color };
		uSunColor: { value: THREE.Color };
		uSunDir: { value: THREE.Vector3 };
		uFogColor: { value: THREE.Color };
		uFogDensity: { value: number };
	};

	private particleUniforms: {
		uTime: { value: number };
		uPixelRatio: { value: number };
		uColor: { value: THREE.Color };
		uOpacity: { value: number };
	};

	private stoneMat: THREE.MeshStandardMaterial;
	private cloudMat: THREE.MeshStandardMaterial;
	private daisRings: THREE.Mesh[] = [];
	private portals: PortalRuntime[] = [];
	private mantas: MantaRuntime[] = [];
	private birds: BirdRuntime[] = [];
	private clouds: CloudClusterRuntime[] = [];
	private flames: CandleFlameRuntime[] = [];
	private flowerHeadsMat: THREE.MeshStandardMaterial | null = null;
	private treeFoliageMat: THREE.MeshStandardMaterial | null = null;

	// Controls & Interaction
	private raycaster = new THREE.Raycaster();
	private pointer = new THREE.Vector2(-10, -10);
	private pointerDownPos = new THREE.Vector2();
	private hoveredPortalId: PortalId | null = null;
	private selectedPortalId: PortalId | null = null;

	// Smooth camera transition
	private defaultCamPos = new THREE.Vector3(0.2, 8.8, 25.8);
	private defaultCamTarget = new THREE.Vector3(0, 3.0, -5.2);
	private camGoalPos: THREE.Vector3 | null = null;
	private camGoalTarget: THREE.Vector3 | null = null;
	private camTransitionActive = false;

	// Portal dive transition state
	private diveState: {
		active: boolean;
		elapsed: number;
		duration: number;
		startPos: THREE.Vector3;
		endPos: THREE.Vector3;
		startTarget: THREE.Vector3;
		endTarget: THREE.Vector3;
		startFov: number;
		endFov: number;
		startBloom: number;
		portal: PortalRuntime | null;
	} = {
		active: false,
		elapsed: 0,
		duration: 0.68,
		startPos: new THREE.Vector3(),
		endPos: new THREE.Vector3(),
		startTarget: new THREE.Vector3(),
		endTarget: new THREE.Vector3(),
		startFov: 46,
		endFov: 60,
		startBloom: 0.16,
		portal: null,
	};

	// Mood interpolation
	private currentMood: SkyMoodPalette;
	private targetMood: SkyMoodPalette;
	private moodLerp = 1.0;
	private startMoodColors = {
		zenith: new THREE.Color(),
		mid: new THREE.Color(),
		horizon: new THREE.Color(),
		sunColor: new THREE.Color(),
		sunGlow: new THREE.Color(),
		auroraA: new THREE.Color(),
		auroraB: new THREE.Color(),
		fog: new THREE.Color(),
		ambient: new THREE.Color(),
		hemiSky: new THREE.Color(),
		hemiGround: new THREE.Color(),
		dir: new THREE.Color(),
		cloudTop: new THREE.Color(),
		cloudBottom: new THREE.Color(),
		grassBase: new THREE.Color(),
		grassTip: new THREE.Color(),
		waterShallow: new THREE.Color(),
		waterDeep: new THREE.Color(),
		stone: new THREE.Color(),
		elevation: 0.42,
		azimuth: 2.68,
		star: 0,
		aurora: 0,
		fogDensity: 0.0058,
		ambientI: 0.65,
		hemiI: 1.05,
		dirI: 1.85,
		bloomS: 0.36,
		bloomT: 0.8,
		exposure: 1.04,
	};

	// Loop & timing
	private rafId: number | null = null;
	private lastFrameTime = performance.now();
	private elapsedTime = 0;
	private readyFired = false;
	private disposed = false;

	constructor(
		container: HTMLElement,
		portalsData: SkyPortalData[],
		initialMood: SkyMoodId,
		callbacks: SkySceneCallbacks,
	) {
		this.container = container;
		this.portalsData = portalsData;
		this.callbacks = callbacks;
		this.reducedMotion = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;

		this.currentMood = SKY_MOODS[initialMood];
		this.targetMood = SKY_MOODS[initialMood];

		const width = container.clientWidth || window.innerWidth;
		const height = container.clientHeight || window.innerHeight;
		const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

		this.renderer = new THREE.WebGLRenderer({
			antialias: true,
			powerPreference: "high-performance",
			alpha: false,
		});
		this.renderer.setSize(width, height);
		this.renderer.setPixelRatio(pixelRatio);
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = this.currentMood.exposure;
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFShadowMap;
		container.appendChild(this.renderer.domElement);

		this.scene = new THREE.Scene();
		this.fog = new THREE.FogExp2(
			this.currentMood.fogColor,
			this.currentMood.fogDensity,
		);
		this.scene.fog = this.fog;

		this.camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 420);
		this.camera.position.copy(this.defaultCamPos);

		this.controls = new OrbitControls(this.camera, this.renderer.domElement);
		this.controls.target.copy(this.defaultCamTarget);
		this.controls.enableDamping = true;
		this.controls.dampingFactor = 0.055;
		this.controls.minDistance = 8.5;
		this.controls.maxDistance = 42;
		this.controls.minPolarAngle = 0.24;
		this.controls.maxPolarAngle = Math.PI * 0.49;
		this.controls.enablePan = false;
		this.controls.addEventListener("start", () => {
			if (this.mode === "orbit") {
				this.camTransitionActive = false;
			}
		});
		this.controls.update();

		// Post-processing
		this.composer = new EffectComposer(this.renderer);
		const renderPass = new RenderPass(this.scene, this.camera);
		this.composer.addPass(renderPass);

		this.bloomPass = new UnrealBloomPass(
			new THREE.Vector2(width, height),
			this.currentMood.bloomStrength,
			0.55,
			this.currentMood.bloomThreshold,
		);
		this.composer.addPass(this.bloomPass);
		this.composer.addPass(new OutputPass());

		// Lighting
		this.ambientLight = new THREE.AmbientLight(
			this.currentMood.ambientColor,
			this.currentMood.ambientIntensity,
		);
		this.scene.add(this.ambientLight);

		this.hemiLight = new THREE.HemisphereLight(
			this.currentMood.hemiSky,
			this.currentMood.hemiGround,
			this.currentMood.hemiIntensity,
		);
		this.scene.add(this.hemiLight);

		const sunDir = getSunDirection(
			this.currentMood.sunElevation,
			this.currentMood.sunAzimuth,
		);
		this.dirLight = new THREE.DirectionalLight(
			this.currentMood.dirColor,
			this.currentMood.dirIntensity,
		);
		this.dirLight.position.copy(sunDir).multiplyScalar(58);
		this.dirLight.castShadow = true;
		this.dirLight.shadow.mapSize.set(2048, 2048);
		this.dirLight.shadow.camera.near = 10;
		this.dirLight.shadow.camera.far = 140;
		const shadowExtent = 32;
		this.dirLight.shadow.camera.left = -shadowExtent;
		this.dirLight.shadow.camera.right = shadowExtent;
		this.dirLight.shadow.camera.top = shadowExtent;
		this.dirLight.shadow.camera.bottom = -shadowExtent;
		this.dirLight.shadow.bias = -0.0005;
		this.dirLight.shadow.normalBias = 0.04;
		this.scene.add(this.dirLight);

		// Shared Uniforms
		this.skyUniforms = {
			uZenith: { value: new THREE.Color(this.currentMood.skyZenith) },
			uMid: { value: new THREE.Color(this.currentMood.skyMid) },
			uHorizon: { value: new THREE.Color(this.currentMood.skyHorizon) },
			uSunColor: { value: new THREE.Color(this.currentMood.sunColor) },
			uSunGlow: { value: new THREE.Color(this.currentMood.sunGlow) },
			uSunDir: { value: sunDir.clone() },
			uAuroraA: { value: new THREE.Color(this.currentMood.auroraColorA) },
			uAuroraB: { value: new THREE.Color(this.currentMood.auroraColorB) },
			uTime: { value: 0 },
			uStarIntensity: { value: this.currentMood.starIntensity },
			uAuroraIntensity: { value: this.currentMood.auroraIntensity },
		};

		this.cloudSeaUniforms = {
			uCloudTop: { value: new THREE.Color(this.currentMood.cloudTop) },
			uCloudBottom: { value: new THREE.Color(this.currentMood.cloudBottom) },
			uFogColor: { value: new THREE.Color(this.currentMood.fogColor) },
			uSunColor: { value: new THREE.Color(this.currentMood.sunColor) },
			uSunDir: { value: sunDir.clone() },
			uTime: { value: 0 },
		};

		this.waterUniforms = {
			uTime: { value: 0 },
			uSkyHorizon: { value: new THREE.Color(this.currentMood.skyHorizon) },
			uSkyMid: { value: new THREE.Color(this.currentMood.skyMid) },
			uWaterShallow: { value: new THREE.Color(this.currentMood.waterShallow) },
			uWaterDeep: { value: new THREE.Color(this.currentMood.waterDeep) },
			uSunColor: { value: new THREE.Color(this.currentMood.sunColor) },
			uSunDir: { value: sunDir.clone() },
			uRippleOrigin: { value: new THREE.Vector2(0, 3.2) },
			uRippleTime: { value: -10 },
		};

		this.grassUniforms = {
			uTime: { value: 0 },
			uPlayerPos: { value: new THREE.Vector3(0, -99, 0) },
			uReducedMotion: { value: this.reducedMotion ? 1 : 0 },
			uGrassBase: { value: new THREE.Color(this.currentMood.grassBase) },
			uGrassTip: { value: new THREE.Color(this.currentMood.grassTip) },
			uSunColor: { value: new THREE.Color(this.currentMood.sunColor) },
			uSunDir: { value: sunDir.clone() },
			uFogColor: { value: new THREE.Color(this.currentMood.fogColor) },
			uFogDensity: { value: this.currentMood.fogDensity },
		};

		this.particleUniforms = {
			uTime: { value: 0 },
			uPixelRatio: { value: pixelRatio },
			uColor: { value: new THREE.Color(this.currentMood.sunColor) },
			uOpacity: { value: 0.72 },
		};

		this.stoneMat = new THREE.MeshStandardMaterial({
			color: new THREE.Color(this.currentMood.stoneColor),
			roughness: 0.88,
			metalness: 0.04,
		});

		this.cloudMat = new THREE.MeshStandardMaterial({
			color: new THREE.Color(this.currentMood.cloudTop),
			emissive: new THREE.Color(this.currentMood.cloudBottom),
			emissiveIntensity: 0.34,
			roughness: 0.94,
			metalness: 0.0,
		});

		// Build World
		this.buildSkyDome();
		this.buildCloudSea();
		this.buildMainIsland();
		this.buildMirrorPond();
		this.buildConstellationPedestal();
		this.buildPortals();
		this.buildSteppingStones();
		this.buildSatelliteIslets();
		this.buildClouds();
		this.buildGrassAndFlowers();
		this.buildCandles();
		this.buildMantas();
		this.buildBirds();
		this.buildStardust();

		this.bindEvents();
		this.animate();
	}

	private buildSkyDome(): void {
		const geo = new THREE.SphereGeometry(220, 48, 32);
		const mat = new THREE.ShaderMaterial({
			vertexShader: SKY_DOME_VERT,
			fragmentShader: SKY_DOME_FRAG,
			uniforms: this.skyUniforms,
			side: THREE.BackSide,
			depthWrite: false,
		});
		const dome = new THREE.Mesh(geo, mat);
		this.scene.add(dome);
	}

	private buildCloudSea(): void {
		const geo = new THREE.PlaneGeometry(310, 310, 96, 96);
		const mat = new THREE.ShaderMaterial({
			vertexShader: CLOUD_SEA_VERT,
			fragmentShader: CLOUD_SEA_FRAG,
			uniforms: this.cloudSeaUniforms,
			transparent: true,
			depthWrite: false,
		});
		const sea = new THREE.Mesh(geo, mat);
		sea.rotation.x = -Math.PI / 2;
		sea.position.y = -4.2;
		this.scene.add(sea);
	}

	private buildMainIsland(): void {
		const segs = 76;
		const geo = new THREE.CircleGeometry(25.2, segs);
		// Build high-res polar disc with inner rings for smooth sculpting
		const planeGeo = new THREE.PlaneGeometry(51, 51, 92, 92);
		planeGeo.rotateX(-Math.PI / 2);

		const posAttr = planeGeo.attributes.position as THREE.BufferAttribute;
		const colors: number[] = [];
		const colShore = new THREE.Color("#ded5c4");
		const colGrassLow = new THREE.Color("#4fa67a");
		const colGrassHigh = new THREE.Color("#8fd175");
		const colRock = new THREE.Color("#b8b2aa");
		const tempColor = new THREE.Color();

		for (let i = 0; i < posAttr.count; i++) {
			const x = posAttr.getX(i);
			const z = posAttr.getZ(i);
			const r = Math.hypot(x, z);
			const h = getIslandHeight(x, z);
			const y = r > 24.4 ? h - (r - 24.4) * 1.1 : h;
			posAttr.setY(i, y);

			const shoreMix = smoothstep(-0.35, 0.35, y);
			const highMix = smoothstep(0.6, 2.2, y);
			const edgeRock = smoothstep(18.0, 23.0, r);

			tempColor.copy(colShore).lerp(colGrassLow, shoreMix);
			tempColor.lerp(colGrassHigh, highMix * 0.55);
			tempColor.lerp(colRock, edgeRock * 0.85);
			colors.push(tempColor.r, tempColor.g, tempColor.b);
		}

		planeGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
		planeGeo.computeVertexNormals();

		const terrainMat = new THREE.MeshStandardMaterial({
			vertexColors: true,
			roughness: 0.9,
			metalness: 0.02,
		});
		const terrain = new THREE.Mesh(planeGeo, terrainMat);
		terrain.receiveShadow = true;
		terrain.castShadow = true;
		this.scene.add(terrain);

		// Floating rocky underside skirt hovering above the cloud sea
		const underGeo = new THREE.ConeGeometry(23.5, 16.5, 22, 5);
		underGeo.rotateX(Math.PI);
		const uPos = underGeo.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < uPos.count; i++) {
			const vx = uPos.getX(i);
			const vy = uPos.getY(i);
			const vz = uPos.getZ(i);
			const noise =
				Math.sin(vx * 0.25 + vy * 0.3) * 0.9 + Math.cos(vz * 0.22) * 0.85;
			const radialScale = vy < 0 ? 1 + noise * 0.08 : 1;
			uPos.setX(i, vx * radialScale);
			uPos.setZ(i, vz * radialScale);
		}
		underGeo.computeVertexNormals();
		const underMat = new THREE.MeshStandardMaterial({
			color: "#a7a6b2",
			roughness: 0.95,
			metalness: 0.02,
		});
		const underside = new THREE.Mesh(underGeo, underMat);
		underside.position.y = -9.6;
		this.scene.add(underside);

		geo.dispose();
	}

	private buildMirrorPond(): void {
		const { x, z } = getPondCenter();
		const geo = new THREE.PlaneGeometry(12.2, 12.2, 1, 1);
		const mat = new THREE.ShaderMaterial({
			vertexShader: WATER_VERT,
			fragmentShader: WATER_FRAG,
			uniforms: this.waterUniforms,
			transparent: true,
			depthWrite: false,
		});
		const pond = new THREE.Mesh(geo, mat);
		pond.rotation.x = -Math.PI / 2;
		pond.position.set(x, 0.05, z);
		this.scene.add(pond);
	}

	private buildConstellationPedestal(): void {
		const { x, z } = getPondCenter();
		const group = new THREE.Group();
		group.position.set(x, 0.14, z);

		const baseGeo = new THREE.CylinderGeometry(2.15, 2.5, 0.32, 32);
		const base = new THREE.Mesh(baseGeo, this.stoneMat);
		base.receiveShadow = true;
		base.castShadow = true;
		group.add(base);

		const topStepGeo = new THREE.CylinderGeometry(1.72, 1.9, 0.18, 32);
		const topStep = new THREE.Mesh(topStepGeo, this.stoneMat);
		topStep.position.y = 0.2;
		topStep.receiveShadow = true;
		group.add(topStep);

		const goldMat = new THREE.MeshStandardMaterial({
			color: "#ffd98c",
			emissive: "#ffcf70",
			emissiveIntensity: 0.72,
			roughness: 0.25,
			metalness: 0.6,
		});

		const ring1 = new THREE.Mesh(
			new THREE.TorusGeometry(1.38, 0.032, 10, 48),
			goldMat,
		);
		ring1.rotation.x = -Math.PI / 2;
		ring1.position.y = 0.3;
		group.add(ring1);
		this.daisRings.push(ring1);

		const ring2 = new THREE.Mesh(
			new THREE.TorusGeometry(0.92, 0.024, 10, 36),
			goldMat,
		);
		ring2.rotation.x = -Math.PI / 2;
		ring2.position.y = 0.31;
		group.add(ring2);
		this.daisRings.push(ring2);

		// 6 inlaid star points around the outer ring
		const starGeo = new THREE.OctahedronGeometry(0.09, 0);
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * Math.PI * 2;
			const star = new THREE.Mesh(starGeo, goldMat);
			star.position.set(Math.cos(a) * 1.38, 0.33, Math.sin(a) * 1.38);
			star.scale.set(1, 0.45, 1);
			group.add(star);
		}

		// Central compass core glow
		const coreGeo = new THREE.CircleGeometry(0.32, 24);
		const core = new THREE.Mesh(coreGeo, goldMat);
		core.rotation.x = -Math.PI / 2;
		core.position.y = 0.3;
		group.add(core);

		this.scene.add(group);
	}

	private createRuneGeometry(type: PortalRuneType): THREE.Group {
		const g = new THREE.Group();
		const mat = new THREE.MeshStandardMaterial({
			color: "#fff8e8",
			emissive: "#ffe49e",
			emissiveIntensity: 1.05,
			roughness: 0.2,
			metalness: 0.25,
		});

		if (type === "lantern") {
			const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mat);
			body.scale.set(0.82, 1.32, 0.82);
			g.add(body);
		} else if (type === "prism") {
			const prism = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.86, 4), mat);
			g.add(prism);
			const mirror = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.45, 4), mat);
			mirror.rotation.x = Math.PI;
			mirror.position.y = -0.6;
			g.add(mirror);
		} else if (type === "ring") {
			const r1 = new THREE.Mesh(
				new THREE.TorusGeometry(0.42, 0.06, 12, 28),
				mat,
			);
			g.add(r1);
			const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mat);
			g.add(core);
		} else if (type === "stars") {
			const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), mat);
			g.add(main);
			for (let i = 0; i < 3; i++) {
				const a = (i / 3) * Math.PI * 2;
				const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mat);
				orb.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.24, 0);
				g.add(orb);
			}
		} else {
			// compass
			const outer = new THREE.Mesh(
				new THREE.TorusGeometry(0.38, 0.05, 10, 24),
				mat,
			);
			outer.rotation.x = Math.PI * 0.35;
			g.add(outer);
			const needle = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat);
			needle.scale.set(0.45, 1.55, 0.45);
			g.add(needle);
		}

		g.userData.runeMat = mat;
		return g;
	}

	private buildPortals(): void {
		const arcCenterZ = 1.6;
		const arcRadius = 13.6;

		this.portalsData.forEach((data, index) => {
			const x = Math.sin(data.angleRad) * arcRadius;
			const z = arcCenterZ - Math.cos(data.angleRad) * arcRadius;
			const y = getIslandHeight(x, z);

			const group = new THREE.Group();
			group.position.set(x, y + 0.06, z);

			// Face toward central pedestal
			const { x: px, z: pz } = getPondCenter();
			const lookAngle = Math.atan2(px - x, pz - z);
			group.rotation.y = lookAngle;

			// Stepped stone plinth
			const plinth1 = new THREE.Mesh(
				new THREE.BoxGeometry(4.4, 0.46, 2.35),
				this.stoneMat,
			);
			plinth1.position.y = 0.23;
			plinth1.receiveShadow = true;
			plinth1.castShadow = true;
			group.add(plinth1);

			const plinth2 = new THREE.Mesh(
				new THREE.BoxGeometry(3.85, 0.26, 1.85),
				this.stoneMat,
			);
			plinth2.position.y = 0.56;
			plinth2.receiveShadow = true;
			group.add(plinth2);

			// Twin tapered pillars with carved collar rings
			[-1.28, 1.28].forEach((sideX) => {
				const pillar = new THREE.Mesh(
					new THREE.CylinderGeometry(0.32, 0.42, 4.15, 10),
					this.stoneMat,
				);
				pillar.position.set(sideX, 2.65, 0);
				pillar.castShadow = true;
				pillar.receiveShadow = true;
				group.add(pillar);

				[1.35, 3.35, 4.45].forEach((ry) => {
					const collar = new THREE.Mesh(
						new THREE.BoxGeometry(0.86, 0.2, 0.86),
						this.stoneMat,
					);
					collar.position.set(sideX, ry, 0);
					collar.castShadow = true;
					group.add(collar);
				});

				// Flanking candle pedestal
				const ped = new THREE.Mesh(
					new THREE.CylinderGeometry(0.22, 0.28, 0.72, 8),
					this.stoneMat,
				);
				ped.position.set(sideX * 1.48, 0.55, 0.78);
				ped.castShadow = true;
				group.add(ped);

				this.addCandleMesh(
					group,
					sideX * 1.48,
					0.91,
					0.78,
					0.26,
					index + sideX,
				);
			});

			// Segmented curved arch lintel
			const archRadius = 1.28;
			const archSegs = 9;
			for (let s = 0; s < archSegs; s++) {
				const t = (s / (archSegs - 1)) * Math.PI;
				const ax = Math.cos(t) * archRadius;
				const ay = 4.55 + Math.sin(t) * 1.38;
				const stone = new THREE.Mesh(
					new THREE.BoxGeometry(0.68, 0.52, 0.82),
					this.stoneMat,
				);
				stone.position.set(ax, ay, 0);
				stone.rotation.z = t - Math.PI / 2;
				stone.castShadow = true;
				stone.receiveShadow = true;
				group.add(stone);
			}

			// Keystone crown accent
			const keystone = new THREE.Mesh(
				new THREE.BoxGeometry(0.84, 0.72, 0.96),
				this.stoneMat,
			);
			keystone.position.set(0, 6.08, 0);
			keystone.castShadow = true;
			group.add(keystone);

			// Shimmering portal veil curtain
			const curtainUniforms = {
				uTime: { value: 0 },
				uAccent: { value: new THREE.Color(data.accentHex) },
				uSecondary: { value: new THREE.Color(data.secondaryHex) },
				uHover: { value: 0 },
				uSelected: { value: 0 },
			};
			const curtainMat = new THREE.ShaderMaterial({
				vertexShader: PORTAL_CURTAIN_VERT,
				fragmentShader: PORTAL_CURTAIN_FRAG,
				uniforms: curtainUniforms,
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
			});
			const curtain = new THREE.Mesh(
				new THREE.PlaneGeometry(2.2, 4.95, 1, 1),
				curtainMat,
			);
			curtain.position.set(0, 3.05, 0);
			group.add(curtain);

			// Floating rune icon above the arch
			const runeGroup = this.createRuneGeometry(data.runeType);
			const runeMat = runeGroup.userData.runeMat as THREE.MeshStandardMaterial;
			runeMat.color.set(data.accentHex).lerp(new THREE.Color("#ffffff"), 0.5);
			runeMat.emissive.set(data.accentHex);
			runeMat.emissiveIntensity = 1.05;
			runeGroup.position.set(0, 7.25, 0);
			group.add(runeGroup);

			// Generous invisible raycast hitbox
			const hitbox = new THREE.Mesh(
				new THREE.BoxGeometry(3.8, 7.8, 1.8),
				new THREE.MeshBasicMaterial({ visible: false }),
			);
			hitbox.position.set(0, 3.9, 0);
			hitbox.userData.portalId = data.id;
			group.add(hitbox);

			this.scene.add(group);

			const worldPos = new THREE.Vector3(x, y, z);
			const lookFront = new THREE.Vector3(
				Math.sin(lookAngle),
				0,
				Math.cos(lookAngle),
			).normalize();

			this.portals.push({
				data,
				index,
				group,
				worldPos,
				lookFront,
				hitbox,
				curtainUniforms,
				runeGroup,
				runeMat,
				hoverAmount: 0,
				selectAmount: 0,
				pulseAmount: 0,
			});
		});
	}

	private buildSteppingStones(): void {
		const { x: px, z: pz } = getPondCenter();
		const stoneGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.16, 7);

		// Bridge stones heading north from the pedestal across the pond
		for (let i = 1; i <= 5; i++) {
			const sz = pz - 2.3 - i * 1.15;
			const sx = Math.sin(i * 0.6) * 0.35;
			const sy = Math.max(0.06, getIslandHeight(sx, sz) + 0.05);
			const s = new THREE.Mesh(stoneGeo, this.stoneMat);
			s.position.set(sx, sy, sz);
			s.scale.set(1.15, 1, 0.88);
			s.rotation.y = i * 0.9;
			s.receiveShadow = true;
			s.castShadow = true;
			this.scene.add(s);
		}

		// Curved path fanning out to each portal arch
		this.portals.forEach((portal, idx) => {
			for (let t = 0.25; t <= 0.78; t += 0.24) {
				const sx = THREE.MathUtils.lerp(px, portal.worldPos.x, t);
				const sz = THREE.MathUtils.lerp(pz - 5.2, portal.worldPos.z + 1.6, t);
				const sy = getIslandHeight(sx, sz) + 0.04;
				const s = new THREE.Mesh(stoneGeo, this.stoneMat);
				s.position.set(sx, sy, sz);
				s.scale.set(0.95, 0.9, 0.76);
				s.rotation.y = idx * 1.3 + t * 4;
				s.receiveShadow = true;
				this.scene.add(s);
			}
		});
	}

	private buildSatelliteIslets(): void {
		const foliageMat = new THREE.MeshStandardMaterial({
			color: "#4a8f7a",
			roughness: 0.88,
			metalness: 0.02,
		});
		this.treeFoliageMat = foliageMat;

		const configs = [
			{ x: -31, y: 2.8, z: -20, r: 7.2, trees: 3, arch: true },
			{ x: 33, y: 4.5, z: -15, r: 8.4, trees: 4, arch: false },
			{ x: -27, y: -0.6, z: 18, r: 5.5, trees: 2, arch: false },
			{ x: 25, y: 0.8, z: 17, r: 4.8, trees: 2, arch: true },
		];

		configs.forEach((cfg, idx) => {
			const g = new THREE.Group();
			g.position.set(cfg.x, cfg.y, cfg.z);

			const top = new THREE.Mesh(
				new THREE.CylinderGeometry(cfg.r, cfg.r * 0.82, 1.8, 12),
				foliageMat,
			);
			top.position.y = -0.3;
			top.receiveShadow = true;
			g.add(top);

			const cone = new THREE.Mesh(
				new THREE.ConeGeometry(cfg.r * 0.84, cfg.r * 1.35, 10),
				new THREE.MeshStandardMaterial({
					color: "#9fa3b2",
					roughness: 0.95,
				}),
			);
			cone.rotation.x = Math.PI;
			cone.position.y = -1.2 - cfg.r * 0.67;
			g.add(cone);

			// Stylized layered Sky cypress / pine silhouettes
			const trunkMat = new THREE.MeshStandardMaterial({
				color: "#7e6e67",
				roughness: 0.92,
			});
			for (let t = 0; t < cfg.trees; t++) {
				const a = (t / cfg.trees) * Math.PI * 2 + idx;
				const tx = Math.cos(a) * cfg.r * 0.44;
				const tz = Math.sin(a) * cfg.r * 0.44;
				const scale = 0.78 + pseudoRandom(idx * 17 + t * 5) * 0.55;

				const trunk = new THREE.Mesh(
					new THREE.CylinderGeometry(
						0.14 * scale,
						0.22 * scale,
						1.8 * scale,
						6,
					),
					trunkMat,
				);
				trunk.position.set(tx, 1.1 * scale, tz);
				g.add(trunk);

				for (let l = 0; l < 3; l++) {
					const foliage = new THREE.Mesh(
						new THREE.ConeGeometry(
							(1.35 - l * 0.3) * scale,
							(2.2 - l * 0.28) * scale,
							7,
						),
						foliageMat,
					);
					foliage.position.set(tx, (2.2 + l * 1.15) * scale, tz);
					g.add(foliage);
				}
			}

			// Optional distant broken ruin arch
			if (cfg.arch) {
				const p1 = new THREE.Mesh(
					new THREE.BoxGeometry(0.7, 3.8, 0.7),
					this.stoneMat,
				);
				p1.position.set(-1.3, 2.3, 0);
				g.add(p1);
				const p2 = new THREE.Mesh(
					new THREE.BoxGeometry(0.7, 2.6, 0.7),
					this.stoneMat,
				);
				p2.position.set(1.3, 1.7, 0);
				g.add(p2);
				const lintel = new THREE.Mesh(
					new THREE.BoxGeometry(3.4, 0.65, 0.75),
					this.stoneMat,
				);
				lintel.position.set(-0.2, 4.15, 0);
				lintel.rotation.z = -0.14;
				g.add(lintel);
			}

			this.scene.add(g);
		});
	}

	private buildClouds(): void {
		const puffGeo = new THREE.IcosahedronGeometry(1, 2);

		for (let i = 0; i < 16; i++) {
			const group = new THREE.Group();
			const baseAngle = (i / 16) * Math.PI * 2 + pseudoRandom(i * 3.1) * 0.28;
			const radius = 34 + pseudoRandom(i * 7.7) * 38;
			const height = -1.2 + pseudoRandom(i * 11.3) * 14;

			const puffs = 4 + Math.floor(pseudoRandom(i * 19.1) * 4);
			for (let p = 0; p < puffs; p++) {
				const puff = new THREE.Mesh(puffGeo, this.cloudMat);
				const sx = 3.2 + pseudoRandom(i * 31 + p * 7) * 4.5;
				const sy = 1.4 + pseudoRandom(i * 41 + p * 5) * 1.9;
				const sz = 2.6 + pseudoRandom(i * 53 + p * 3) * 3.4;
				puff.scale.set(sx, sy, sz);
				puff.position.set(
					(p - puffs * 0.5) * 2.8,
					(pseudoRandom(i * 61 + p * 9) - 0.35) * 1.4,
					(pseudoRandom(i * 71 + p * 11) - 0.5) * 2.8,
				);
				group.add(puff);
			}

			group.position.set(
				Math.cos(baseAngle) * radius,
				height,
				Math.sin(baseAngle) * radius,
			);
			group.lookAt(0, height, 0);
			this.scene.add(group);

			this.clouds.push({
				group,
				baseAngle,
				radius,
				height,
				driftSpeed: 0.012 + pseudoRandom(i * 9.7) * 0.018,
				bobPhase: pseudoRandom(i * 5.3) * Math.PI * 2,
			});
		}
	}

	private buildGrassAndFlowers(): void {
		// Tapered 3-segment curved blade geometry
		const bladeGeo = new THREE.BufferGeometry();
		const positions = new Float32Array([
			-0.055, 0.0, 0.0, 0.055, 0.0, 0.0, -0.042, 0.28, 0.02, 0.042, 0.28, 0.02,
			-0.022, 0.56, 0.06, 0.022, 0.56, 0.06, 0.0, 0.84, 0.12,
		]);
		const uvs = new Float32Array([
			0, 0, 1, 0, 0, 0.35, 1, 0.35, 0, 0.72, 1, 0.72, 0.5, 1,
		]);
		const indices = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6];
		bladeGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
		bladeGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
		bladeGeo.setIndex(indices);
		bladeGeo.computeVertexNormals();

		const count = 3400;
		const phases = new Float32Array(count);
		const heightScales = new Float32Array(count);
		const colorMixes = new Float32Array(count);

		const grassMat = new THREE.ShaderMaterial({
			vertexShader: GRASS_VERT,
			fragmentShader: GRASS_FRAG,
			uniforms: this.grassUniforms,
			side: THREE.DoubleSide,
		});

		const instanced = new THREE.InstancedMesh(bladeGeo, grassMat, count);
		const dummy = new THREE.Object3D();
		const { x: px, z: pz } = getPondCenter();

		let placed = 0;
		let attempts = 0;
		while (placed < count && attempts < 22000) {
			attempts++;
			const angle = pseudoRandom(attempts * 1.37) * Math.PI * 2;
			const rad = 5.4 + Math.sqrt(pseudoRandom(attempts * 2.91)) * 16.2;
			const gx = Math.cos(angle) * rad;
			const gz = Math.sin(angle) * rad;

			const gy = getIslandHeight(gx, gz);
			if (gy < 0.28 || Math.hypot(gx - px, gz - pz) < 6.8) continue;

			// Keep portal plinths, curtains, front approach, and sightline behind each arch clear of grass
			let nearPortal = false;
			for (const p of this.portals) {
				const dx = gx - p.worldPos.x;
				const dz = gz - p.worldPos.z;
				const dist = Math.hypot(dx, dz);
				if (dist < 4.5) {
					nearPortal = true;
					break;
				}
				// Clear a modest corridor directly behind the translucent portal veil
				const backDot = -(dx * p.lookFront.x + dz * p.lookFront.z);
				const perp = Math.abs(dx * -p.lookFront.z + dz * p.lookFront.x);
				if (backDot > 0 && backDot < 7.5 && perp < 2.2) {
					nearPortal = true;
					break;
				}
			}
			if (nearPortal) continue;

			// Keep central stepping stone path clear
			if (Math.abs(gx) < 1.35 && gz < pz - 1.5 && gz > pz - 9.0) continue;

			dummy.position.set(gx, gy - 0.03, gz);
			dummy.rotation.set(
				(pseudoRandom(attempts * 4.1) - 0.5) * 0.16,
				pseudoRandom(attempts * 5.7) * Math.PI * 2,
				(pseudoRandom(attempts * 6.3) - 0.5) * 0.16,
			);
			const wScale = 0.85 + pseudoRandom(attempts * 7.9) * 0.75;
			dummy.scale.set(wScale, 1, wScale);
			dummy.updateMatrix();
			instanced.setMatrixAt(placed, dummy.matrix);

			phases[placed] = pseudoRandom(attempts * 8.3) * Math.PI * 2;
			heightScales[placed] = 0.65 + pseudoRandom(attempts * 9.1) * 0.95;
			colorMixes[placed] = pseudoRandom(attempts * 10.7);
			placed++;
		}

		instanced.count = placed;
		bladeGeo.setAttribute(
			"aPhase",
			new THREE.InstancedBufferAttribute(phases, 1),
		);
		bladeGeo.setAttribute(
			"aHeightScale",
			new THREE.InstancedBufferAttribute(heightScales, 1),
		);
		bladeGeo.setAttribute(
			"aColorMix",
			new THREE.InstancedBufferAttribute(colorMixes, 1),
		);
		instanced.instanceMatrix.needsUpdate = true;
		this.scene.add(instanced);

		// Tiny luminous meadow wildflowers
		const flowerCount = 110;
		const flowerGeo = new THREE.OctahedronGeometry(0.085, 0);
		this.flowerHeadsMat = new THREE.MeshStandardMaterial({
			color: "#fff8de",
			emissive: "#ffeaa8",
			emissiveIntensity: 0.75,
			roughness: 0.4,
		});
		const flowerInst = new THREE.InstancedMesh(
			flowerGeo,
			this.flowerHeadsMat,
			flowerCount,
		);
		let fPlaced = 0;
		let fAttempts = 0;
		while (fPlaced < flowerCount && fAttempts < 4000) {
			fAttempts++;
			const a = pseudoRandom(fAttempts * 3.13 + 77) * Math.PI * 2;
			const r = 6.5 + Math.sqrt(pseudoRandom(fAttempts * 4.71 + 13)) * 13.8;
			const fx = Math.cos(a) * r;
			const fz = Math.sin(a) * r;
			const fy = getIslandHeight(fx, fz);
			if (fy < 0.35 || Math.hypot(fx - px, fz - pz) < 6.4) continue;
			dummy.position.set(fx, fy + 0.34, fz);
			dummy.rotation.set(0, fAttempts, 0);
			const sc = 0.75 + pseudoRandom(fAttempts * 11.2) * 0.65;
			dummy.scale.set(sc, sc * 0.68, sc);
			dummy.updateMatrix();
			flowerInst.setMatrixAt(fPlaced, dummy.matrix);
			fPlaced++;
		}
		flowerInst.count = fPlaced;
		flowerInst.instanceMatrix.needsUpdate = true;
		this.scene.add(flowerInst);
	}

	private addCandleMesh(
		parent: THREE.Object3D,
		x: number,
		y: number,
		z: number,
		height: number,
		phase: number,
	): void {
		const wax = new THREE.Mesh(
			new THREE.CylinderGeometry(0.085, 0.1, height, 8),
			new THREE.MeshStandardMaterial({
				color: "#e6856c",
				roughness: 0.75,
			}),
		);
		wax.position.set(x, y + height * 0.5, z);
		parent.add(wax);

		const flame = new THREE.Mesh(
			new THREE.OctahedronGeometry(0.075, 0),
			new THREE.MeshStandardMaterial({
				color: "#fff8db",
				emissive: "#ffbe5c",
				emissiveIntensity: 1.9,
				roughness: 0.1,
			}),
		);
		flame.scale.set(0.68, 1.45, 0.68);
		flame.position.set(x, y + height + 0.12, z);
		parent.add(flame);

		this.flames.push({
			mesh: flame,
			baseY: y + height + 0.12,
			baseScale: 1,
			phase,
		});
	}

	private buildCandles(): void {
		const { x: px, z: pz } = getPondCenter();
		// Soft ring of ceremonial candles around the pond shoreline
		for (let i = 0; i < 14; i++) {
			const a = (i / 14) * Math.PI * 2 + 0.2;
			if (Math.abs(Math.sin(a)) < 0.22 && Math.cos(a) < 0) continue; // Keep front step path open
			const r = 5.95 + pseudoRandom(i * 4.3) * 0.55;
			const cx = px + Math.sin(a) * r;
			const cz = pz + Math.cos(a) * r;
			const cy = getIslandHeight(cx, cz);
			if (cy < 0.04) continue;
			this.addCandleMesh(
				this.scene,
				cx,
				cy,
				cz,
				0.26 + pseudoRandom(i * 7.1) * 0.28,
				i * 1.4,
			);
		}
	}

	private buildMantas(): void {
		const configs = [
			{ rx: 22, rz: 15, h: 12.2, speed: 0.18, phase: 0.2, scale: 1.35 },
			{ rx: 28, rz: 20, h: 16.5, speed: -0.14, phase: 2.5, scale: 1.05 },
			{ rx: 17, rz: 12, h: 9.8, speed: 0.22, phase: 4.3, scale: 0.85 },
		];

		configs.forEach((cfg) => {
			const group = new THREE.Group();
			const geo = new THREE.PlaneGeometry(5.6, 3.8, 18, 10);
			geo.rotateX(-Math.PI / 2);

			const posAttr = geo.attributes.position as THREE.BufferAttribute;
			for (let i = 0; i < posAttr.count; i++) {
				const x = posAttr.getX(i);
				const z = posAttr.getZ(i);
				const absX = Math.abs(x);
				// Sculpt graceful swept manta silhouette
				const sweepZ = absX * 0.42;
				const bodyThickness = Math.max(
					0.12,
					1.35 - Math.abs(x) * 0.4 - Math.abs(z - sweepZ) * 0.45,
				);
				posAttr.setZ(i, z * bodyThickness * 0.72 + sweepZ * 0.55);
				// Gentle arched spine
				posAttr.setY(i, Math.exp(-x * x * 0.22) * 0.28);
			}
			geo.computeVertexNormals();

			const glowMat = new THREE.MeshStandardMaterial({
				color: "#fffcf5",
				emissive: "#ffe4b0",
				emissiveIntensity: 0.72,
				roughness: 0.35,
				side: THREE.DoubleSide,
			});

			const mesh = new THREE.Mesh(geo, glowMat);
			group.add(mesh);

			// Twin luminous tail ribbons
			const tailGeo = new THREE.PlaneGeometry(0.14, 2.8, 1, 6);
			tailGeo.rotateX(-Math.PI / 2);
			[-0.28, 0.28].forEach((tx) => {
				const tail = new THREE.Mesh(tailGeo, glowMat);
				tail.position.set(tx, 0, 2.4);
				group.add(tail);
			});

			group.scale.setScalar(cfg.scale);
			this.scene.add(group);

			this.mantas.push({
				group,
				mesh,
				basePositions: Float32Array.from(posAttr.array),
				glowMat,
				orbitRadiusX: cfg.rx,
				orbitRadiusZ: cfg.rz,
				baseHeight: cfg.h,
				speed: cfg.speed,
				phase: cfg.phase,
				scale: cfg.scale,
				pulse: 0,
			});
		});
	}

	private buildBirds(): void {
		const wingGeo = new THREE.BufferGeometry();
		const verts = new Float32Array([0, 0, -0.22, 0.48, 0, 0.08, 0, 0, 0.22]);
		wingGeo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
		wingGeo.computeVertexNormals();

		const birdMat = new THREE.MeshBasicMaterial({
			color: "#fffdf4",
			side: THREE.DoubleSide,
		});

		for (let i = 0; i < 24; i++) {
			const group = new THREE.Group();
			const left = new THREE.Mesh(wingGeo, birdMat);
			left.scale.x = -1;
			const right = new THREE.Mesh(wingGeo, birdMat);
			group.add(left, right);
			this.scene.add(group);

			this.birds.push({
				group,
				leftWing: left,
				rightWing: right,
				radius: 10 + pseudoRandom(i * 3.9) * 22,
				height: 8.5 + pseudoRandom(i * 7.3) * 11,
				speed: 0.24 + pseudoRandom(i * 11.1) * 0.22,
				phase: pseudoRandom(i * 5.7) * Math.PI * 2,
				flapSpeed: 5.5 + pseudoRandom(i * 9.3) * 3.2,
			});
		}
	}

	private buildStardust(): void {
		const count = 550;
		const positions = new Float32Array(count * 3);
		const sizes = new Float32Array(count);
		const phases = new Float32Array(count);

		for (let i = 0; i < count; i++) {
			const a = pseudoRandom(i * 2.13) * Math.PI * 2;
			const r = Math.sqrt(pseudoRandom(i * 4.57)) * 34;
			positions[i * 3] = Math.cos(a) * r;
			positions[i * 3 + 1] = pseudoRandom(i * 6.91) * 18;
			positions[i * 3 + 2] = Math.sin(a) * r;
			sizes[i] = 0.55 + pseudoRandom(i * 8.17) * 1.4;
			phases[i] = pseudoRandom(i * 9.43);
		}

		const geo = new THREE.BufferGeometry();
		geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
		geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
		geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

		const mat = new THREE.ShaderMaterial({
			vertexShader: SOFT_PARTICLE_VERT,
			fragmentShader: SOFT_PARTICLE_FRAG,
			uniforms: this.particleUniforms,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
		});

		const points = new THREE.Points(geo, mat);
		this.scene.add(points);
	}

	public setMood(moodId: SkyMoodId): void {
		const next = SKY_MOODS[moodId];
		if (!next || next.id === this.targetMood.id) return;

		this.startMoodColors = {
			zenith: this.skyUniforms.uZenith.value.clone(),
			mid: this.skyUniforms.uMid.value.clone(),
			horizon: this.skyUniforms.uHorizon.value.clone(),
			sunColor: this.skyUniforms.uSunColor.value.clone(),
			sunGlow: this.skyUniforms.uSunGlow.value.clone(),
			auroraA: this.skyUniforms.uAuroraA.value.clone(),
			auroraB: this.skyUniforms.uAuroraB.value.clone(),
			fog: this.fog.color.clone(),
			ambient: this.ambientLight.color.clone(),
			hemiSky: this.hemiLight.color.clone(),
			hemiGround: this.hemiLight.groundColor.clone(),
			dir: this.dirLight.color.clone(),
			cloudTop: this.cloudSeaUniforms.uCloudTop.value.clone(),
			cloudBottom: this.cloudSeaUniforms.uCloudBottom.value.clone(),
			grassBase: this.grassUniforms.uGrassBase.value.clone(),
			grassTip: this.grassUniforms.uGrassTip.value.clone(),
			waterShallow: this.waterUniforms.uWaterShallow.value.clone(),
			waterDeep: this.waterUniforms.uWaterDeep.value.clone(),
			stone: this.stoneMat.color.clone(),
			elevation: this.currentMood.sunElevation,
			azimuth: this.currentMood.sunAzimuth,
			star: this.skyUniforms.uStarIntensity.value,
			aurora: this.skyUniforms.uAuroraIntensity.value,
			fogDensity: this.fog.density,
			ambientI: this.ambientLight.intensity,
			hemiI: this.hemiLight.intensity,
			dirI: this.dirLight.intensity,
			bloomS: this.bloomPass.strength,
			bloomT: this.bloomPass.threshold,
			exposure: this.renderer.toneMappingExposure,
		};

		this.targetMood = next;
		this.moodLerp = 0;
	}

	public focusPortal(id: PortalId | null): void {
		this.selectedPortalId = id;
		if (!id) {
			this.resetCamera();
			return;
		}
		const portal = this.portals.find((p) => p.data.id === id);
		if (!portal) return;

		portal.pulseAmount = 0.85;
		const target = portal.worldPos.clone().add(new THREE.Vector3(0, 3.85, 0));
		const camPos = target
			.clone()
			.addScaledVector(portal.lookFront, 12.8)
			.add(new THREE.Vector3(0, 1.15, 0));
		this.camGoalTarget = target;
		this.camGoalPos = camPos;
		this.camTransitionActive = true;
	}

	public resetCamera(): void {
		this.selectedPortalId = null;
		this.camGoalPos = this.defaultCamPos.clone();
		this.camGoalTarget = this.defaultCamTarget.clone();
		this.camTransitionActive = true;
	}

	public diveIntoPortal(portalId: PortalId | null): void {
		this.controls.enabled = false;
		this.camTransitionActive = false;

		const startPos = this.camera.position.clone();
		const startTarget = this.controls.target.clone();

		const portal = portalId
			? this.portals.find((p) => p.data.id === portalId) || null
			: null;

		let endPos: THREE.Vector3;
		let endTarget: THREE.Vector3;

		if (portal) {
			portal.pulseAmount = 2.0;
			endPos = portal.worldPos
				.clone()
				.add(new THREE.Vector3(0, 3.05, 0))
				.addScaledVector(portal.lookFront, -1.6);
			endTarget = portal.worldPos
				.clone()
				.add(new THREE.Vector3(0, 3.05, 0))
				.addScaledVector(portal.lookFront, -11.0);
		} else {
			endPos = startPos.clone().add(new THREE.Vector3(0, 2.2, -9.5));
			endTarget = new THREE.Vector3(0, 5.2, -16);
		}

		this.diveState = {
			active: true,
			elapsed: 0,
			duration: this.reducedMotion ? 0.22 : 0.68,
			startPos,
			endPos,
			startTarget,
			endTarget,
			startFov: this.camera.fov,
			endFov: 60,
			startBloom: this.bloomPass.strength,
			portal,
		};
	}

	public cancelPortalDive(): void {
		this.diveState.active = false;
		this.diveState.portal = null;
		this.camera.fov = 46;
		this.camera.updateProjectionMatrix();
		this.bloomPass.strength = this.currentMood.bloomStrength;
		this.controls.enabled = true;
		this.resetCamera();
	}

	private updateMood(dt: number): void {
		if (this.moodLerp >= 1) return;
		this.moodLerp = Math.min(1, this.moodLerp + dt / 1.35);
		const t = 1 - (1 - this.moodLerp) ** 3;
		const s = this.startMoodColors;
		const dst = this.targetMood;

		this.skyUniforms.uZenith.value
			.copy(s.zenith)
			.lerp(new THREE.Color(dst.skyZenith), t);
		this.skyUniforms.uMid.value
			.copy(s.mid)
			.lerp(new THREE.Color(dst.skyMid), t);
		this.skyUniforms.uHorizon.value
			.copy(s.horizon)
			.lerp(new THREE.Color(dst.skyHorizon), t);
		this.skyUniforms.uSunColor.value
			.copy(s.sunColor)
			.lerp(new THREE.Color(dst.sunColor), t);
		this.skyUniforms.uSunGlow.value
			.copy(s.sunGlow)
			.lerp(new THREE.Color(dst.sunGlow), t);
		this.skyUniforms.uAuroraA.value
			.copy(s.auroraA)
			.lerp(new THREE.Color(dst.auroraColorA), t);
		this.skyUniforms.uAuroraB.value
			.copy(s.auroraB)
			.lerp(new THREE.Color(dst.auroraColorB), t);

		const elev = THREE.MathUtils.lerp(s.elevation, dst.sunElevation, t);
		const azim = THREE.MathUtils.lerp(s.azimuth, dst.sunAzimuth, t);
		const sunDir = getSunDirection(elev, azim);
		this.skyUniforms.uSunDir.value.copy(sunDir);
		this.cloudSeaUniforms.uSunDir.value.copy(sunDir);
		this.waterUniforms.uSunDir.value.copy(sunDir);
		this.grassUniforms.uSunDir.value.copy(sunDir);
		this.dirLight.position.copy(sunDir).multiplyScalar(58);

		this.skyUniforms.uStarIntensity.value = THREE.MathUtils.lerp(
			s.star,
			dst.starIntensity,
			t,
		);
		this.skyUniforms.uAuroraIntensity.value = THREE.MathUtils.lerp(
			s.aurora,
			dst.auroraIntensity,
			t,
		);

		this.fog.color.copy(s.fog).lerp(new THREE.Color(dst.fogColor), t);
		this.fog.density = THREE.MathUtils.lerp(s.fogDensity, dst.fogDensity, t);
		this.cloudSeaUniforms.uFogColor.value.copy(this.fog.color);
		this.grassUniforms.uFogColor.value.copy(this.fog.color);
		this.grassUniforms.uFogDensity.value = this.fog.density;

		this.ambientLight.color
			.copy(s.ambient)
			.lerp(new THREE.Color(dst.ambientColor), t);
		this.ambientLight.intensity = THREE.MathUtils.lerp(
			s.ambientI,
			dst.ambientIntensity,
			t,
		);
		this.hemiLight.color.copy(s.hemiSky).lerp(new THREE.Color(dst.hemiSky), t);
		this.hemiLight.groundColor
			.copy(s.hemiGround)
			.lerp(new THREE.Color(dst.hemiGround), t);
		this.hemiLight.intensity = THREE.MathUtils.lerp(
			s.hemiI,
			dst.hemiIntensity,
			t,
		);
		this.dirLight.color.copy(s.dir).lerp(new THREE.Color(dst.dirColor), t);
		this.dirLight.intensity = THREE.MathUtils.lerp(s.dirI, dst.dirIntensity, t);

		this.cloudSeaUniforms.uCloudTop.value
			.copy(s.cloudTop)
			.lerp(new THREE.Color(dst.cloudTop), t);
		this.cloudSeaUniforms.uCloudBottom.value
			.copy(s.cloudBottom)
			.lerp(new THREE.Color(dst.cloudBottom), t);
		this.cloudSeaUniforms.uSunColor.value.copy(
			this.skyUniforms.uSunColor.value,
		);
		this.cloudMat.color.copy(this.cloudSeaUniforms.uCloudTop.value);
		this.cloudMat.emissive.copy(this.cloudSeaUniforms.uCloudBottom.value);
		this.cloudMat.emissiveIntensity = dst.isDark ? 0.48 : 0.3;

		this.grassUniforms.uGrassBase.value
			.copy(s.grassBase)
			.lerp(new THREE.Color(dst.grassBase), t);
		this.grassUniforms.uGrassTip.value
			.copy(s.grassTip)
			.lerp(new THREE.Color(dst.grassTip), t);
		this.grassUniforms.uSunColor.value.copy(this.skyUniforms.uSunColor.value);

		if (this.treeFoliageMat) {
			this.treeFoliageMat.color.copy(this.grassUniforms.uGrassBase.value);
		}
		if (this.flowerHeadsMat) {
			this.flowerHeadsMat.emissiveIntensity = dst.isDark ? 1.55 : 0.72;
		}

		this.waterUniforms.uSkyHorizon.value.copy(this.skyUniforms.uHorizon.value);
		this.waterUniforms.uSkyMid.value.copy(this.skyUniforms.uMid.value);
		this.waterUniforms.uWaterShallow.value
			.copy(s.waterShallow)
			.lerp(new THREE.Color(dst.waterShallow), t);
		this.waterUniforms.uWaterDeep.value
			.copy(s.waterDeep)
			.lerp(new THREE.Color(dst.waterDeep), t);
		this.waterUniforms.uSunColor.value.copy(this.skyUniforms.uSunColor.value);

		this.stoneMat.color.copy(s.stone).lerp(new THREE.Color(dst.stoneColor), t);
		this.particleUniforms.uColor.value.copy(this.skyUniforms.uSunColor.value);
		this.particleUniforms.uOpacity.value = dst.isDark ? 0.92 : 0.62;

		this.bloomPass.strength = THREE.MathUtils.lerp(
			s.bloomS,
			dst.bloomStrength,
			t,
		);
		this.bloomPass.threshold = THREE.MathUtils.lerp(
			s.bloomT,
			dst.bloomThreshold,
			t,
		);
		this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
			s.exposure,
			dst.exposure,
			t,
		);

		if (this.moodLerp >= 1) {
			this.currentMood = dst;
		}
	}

	private handlePointerMove = (e: PointerEvent): void => {
		const rect = this.renderer.domElement.getBoundingClientRect();
		this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
		this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

		this.raycaster.setFromCamera(this.pointer, this.camera);
		const hits = this.raycaster.intersectObjects(
			this.portals.map((p) => p.hitbox),
			false,
		);
		const nextId =
			hits.length > 0 ? (hits[0].object.userData.portalId as PortalId) : null;

		if (nextId !== this.hoveredPortalId) {
			this.hoveredPortalId = nextId;
			this.renderer.domElement.style.cursor = nextId ? "pointer" : "grab";
			this.callbacks.onPortalHover(nextId);
		}
	};

	private handlePointerDown = (e: PointerEvent): void => {
		this.pointerDownPos.set(e.clientX, e.clientY);
	};

	private handlePointerUp = (e: PointerEvent): void => {
		const moved = this.pointerDownPos.distanceTo(
			new THREE.Vector2(e.clientX, e.clientY),
		);
		if (moved > 6) return; // Ignore drags

		const rect = this.renderer.domElement.getBoundingClientRect();
		this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
		this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

		this.raycaster.setFromCamera(this.pointer, this.camera);
		const hits = this.raycaster.intersectObjects(
			this.portals.map((p) => p.hitbox),
			false,
		);
		if (hits.length > 0) {
			const id = hits[0].object.userData.portalId as PortalId;
			this.focusPortal(id);
			this.callbacks.onPortalSelect(id);
		}
	};

	private handleResize = (): void => {
		if (this.disposed) return;
		const w = this.container.clientWidth || window.innerWidth;
		const h = this.container.clientHeight || window.innerHeight;
		const pr = Math.min(window.devicePixelRatio || 1, 2);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
		this.renderer.setSize(w, h);
		this.renderer.setPixelRatio(pr);
		this.composer.setSize(w, h);
		this.bloomPass.resolution.set(w, h);
		this.particleUniforms.uPixelRatio.value = pr;
	};

	private bindEvents(): void {
		const dom = this.renderer.domElement;
		dom.addEventListener("pointermove", this.handlePointerMove);
		dom.addEventListener("pointerdown", this.handlePointerDown);
		dom.addEventListener("pointerup", this.handlePointerUp);
		window.addEventListener("resize", this.handleResize);
	}

	private animate = (): void => {
		if (this.disposed) return;
		this.rafId = requestAnimationFrame(this.animate);

		const now = performance.now();
		const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
		this.lastFrameTime = now;
		this.elapsedTime += dt;

		const timeScale = this.reducedMotion ? 0.25 : 1.0;
		const t = this.elapsedTime * timeScale;

		// Update shader uniforms
		this.skyUniforms.uTime.value = t;
		this.cloudSeaUniforms.uTime.value = t;
		this.waterUniforms.uTime.value = this.elapsedTime;
		this.grassUniforms.uTime.value = t;
		this.particleUniforms.uTime.value = t;

		this.updateMood(dt);

		// Constellation pedestal rings counter-rotate
		if (this.daisRings[0]) this.daisRings[0].rotation.z = t * 0.14;
		if (this.daisRings[1]) this.daisRings[1].rotation.z = -t * 0.22;

		// Portal curtains, hover boost & rune spin
		for (const p of this.portals) {
			p.curtainUniforms.uTime.value = t;
			const targetHover = this.hoveredPortalId === p.data.id ? 1 : 0;
			const targetSelect = this.selectedPortalId === p.data.id ? 1 : 0;
			p.hoverAmount = THREE.MathUtils.lerp(
				p.hoverAmount,
				targetHover,
				Math.min(1, dt * 8),
			);
			p.selectAmount = THREE.MathUtils.lerp(
				p.selectAmount,
				targetSelect,
				Math.min(1, dt * 6),
			);
			p.pulseAmount = Math.max(0, p.pulseAmount - dt * 0.85);

			p.curtainUniforms.uHover.value = p.hoverAmount + p.pulseAmount * 0.9;
			p.curtainUniforms.uSelected.value = p.selectAmount;

			p.runeGroup.rotation.y +=
				dt * (0.65 + p.hoverAmount * 1.4 + p.selectAmount * 1.1);
			p.runeGroup.position.y =
				7.25 +
				Math.sin(t * 1.8 + p.index * 1.3) * 0.22 +
				p.hoverAmount * 0.35 +
				p.selectAmount * 0.28;
			p.runeMat.emissiveIntensity =
				1.05 +
				p.hoverAmount * 0.65 +
				p.selectAmount * 0.8 +
				p.pulseAmount * 1.2;
		}

		// Drifting 3D clouds
		for (const c of this.clouds) {
			const angle = c.baseAngle + t * c.driftSpeed;
			c.group.position.set(
				Math.cos(angle) * c.radius,
				c.height + Math.sin(t * 0.45 + c.bobPhase) * 0.65,
				Math.sin(angle) * c.radius,
			);
			c.group.lookAt(0, c.height, 0);
		}

		// Candle flames flicker
		for (const f of this.flames) {
			const flick =
				1 +
				Math.sin(this.elapsedTime * 8.5 + f.phase) * 0.14 +
				Math.cos(this.elapsedTime * 13.2 + f.phase * 1.7) * 0.08;
			f.mesh.scale.set(0.68, 1.45 * flick, 0.68);
			f.mesh.position.y = f.baseY + (flick - 1) * 0.05;
		}

		// Sky Mantas glide and undulate wings
		for (const m of this.mantas) {
			const a = t * m.speed + m.phase;
			const mx = Math.cos(a) * m.orbitRadiusX;
			const mz = Math.sin(a) * m.orbitRadiusZ - 2.0;
			const my =
				m.baseHeight + Math.sin(a * 2.0 + m.phase) * 1.8 + m.pulse * 1.1;

			const nextA = a + 0.04 * Math.sign(m.speed);
			const nx = Math.cos(nextA) * m.orbitRadiusX;
			const nz = Math.sin(nextA) * m.orbitRadiusZ - 2.0;
			const ny = m.baseHeight + Math.sin(nextA * 2.0 + m.phase) * 1.8;

			m.group.position.set(mx, my, mz);
			m.group.lookAt(nx, ny, nz);

			const posAttr = m.mesh.geometry.attributes
				.position as THREE.BufferAttribute;
			for (let i = 0; i < posAttr.count; i++) {
				const bx = m.basePositions[i * 3];
				const by = m.basePositions[i * 3 + 1];
				const bz = m.basePositions[i * 3 + 2];
				const wingFactor = Math.abs(bx) / 2.8;
				const wave =
					Math.sin(t * 2.8 + m.phase - Math.abs(bx) * 0.9 - bz * 0.4) *
					0.72 *
					wingFactor;
				posAttr.setY(i, by + wave);
			}
			posAttr.needsUpdate = true;

			m.pulse = Math.max(0, m.pulse - dt * 0.65);
			m.glowMat.emissiveIntensity = 0.68 + m.pulse * 1.15;
		}

		// Light birds soar overhead
		for (const b of this.birds) {
			const a = t * b.speed + b.phase;
			const bx = Math.cos(a) * b.radius;
			const bz = Math.sin(a) * b.radius - 4.0;
			const by = b.height + Math.sin(t * 0.9 + b.phase) * 0.9;
			b.group.position.set(bx, by, bz);
			b.group.lookAt(
				Math.cos(a + 0.05) * b.radius,
				by,
				Math.sin(a + 0.05) * b.radius - 4.0,
			);
			const flap = Math.sin(t * b.flapSpeed + b.phase) * 0.55;
			b.leftWing.rotation.z = -flap;
			b.rightWing.rotation.z = flap;
		}

		// Camera motion: portal dive overrides orbit/roam smoothly
		if (this.diveState.active) {
			this.diveState.elapsed += dt;
			const p = Math.min(1, this.diveState.elapsed / this.diveState.duration);
			const eased = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
			this.camera.position.lerpVectors(
				this.diveState.startPos,
				this.diveState.endPos,
				eased,
			);
			const lookAtTarget = new THREE.Vector3().lerpVectors(
				this.diveState.startTarget,
				this.diveState.endTarget,
				eased,
			);
			this.camera.lookAt(lookAtTarget);
			this.camera.fov = THREE.MathUtils.lerp(
				this.diveState.startFov,
				this.diveState.endFov,
				eased,
			);
			this.camera.updateProjectionMatrix();
			this.bloomPass.strength = this.diveState.startBloom + p * p * 0.38;
			if (this.diveState.portal) {
				this.diveState.portal.pulseAmount = Math.max(
					this.diveState.portal.pulseAmount,
					1.2 + p * 1.4,
				);
			}
		} else if (
			this.camTransitionActive &&
			this.camGoalPos &&
			this.camGoalTarget
		) {
			const alpha = Math.min(1, dt * 4.2);
			this.camera.position.lerp(this.camGoalPos, alpha);
			this.controls.target.lerp(this.camGoalTarget, alpha);
			if (
				this.camera.position.distanceTo(this.camGoalPos) < 0.08 &&
				this.controls.target.distanceTo(this.camGoalTarget) < 0.08
			) {
				this.camTransitionActive = false;
			}
		}

		if (!this.diveState.active) {
			this.controls.update();
		}

		this.composer.render();

		if (!this.readyFired) {
			this.readyFired = true;
			this.callbacks.onReady();
		}
	};

	public dispose(): void {
		this.disposed = true;
		if (this.rafId !== null) {
			cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}
		const dom = this.renderer.domElement;
		dom.removeEventListener("pointermove", this.handlePointerMove);
		dom.removeEventListener("pointerdown", this.handlePointerDown);
		dom.removeEventListener("pointerup", this.handlePointerUp);
		window.removeEventListener("resize", this.handleResize);

		this.controls.dispose();
		this.scene.traverse((obj) => {
			if (
				obj instanceof THREE.Mesh ||
				obj instanceof THREE.Points ||
				obj instanceof THREE.InstancedMesh
			) {
				obj.geometry?.dispose();
				if (Array.isArray(obj.material)) {
					for (const m of obj.material) m.dispose();
				} else {
					obj.material?.dispose();
				}
			}
		});
		this.composer.dispose();
		this.renderer.dispose();
		if (dom.parentElement === this.container) {
			this.container.removeChild(dom);
		}
	}
}
