// The sea itself: one WebGL2 canvas matching DSH Open Sea's visual language:
// - 5-wave Gerstner swell with analytic normals & iterative height-matched ray intersection
// - 2-layer FBM capillary chop, crisp noise-modulated sun sparkle, crest foam & backlit crest SSS
// - Analytic sky dome with solar disc, warm low-band drifting clouds & crisp horizon blend
// - Slow ambient camera drift around the ocean (`autoRotate` feel from the original)
// - RGBA16F HDR framebuffer + multi-pass bloom (threshold 0.9, strength 0.28) + ACES tone map + IGN dither

/** How the sea looks: the person's `Sea` (`contract.ts`), read here as numbers the shader takes. */
export interface Look {
	readonly sea: number;
	readonly sun: number;
	readonly glass: number;
	readonly cycle: boolean;
	readonly motion: boolean;
}

export interface Sea {
	set(look: Look): void;
	dispose(): void;
}

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
	vUv = aPos * 0.5 + 0.5;
	gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Pass 1: HDR linear ocean + sky scene closely matching DSH open-sea-skin's shared/ocean.js.
const SCENE_FRAGMENT = `#version 300 es
precision highp float;

out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uSea;
uniform float uYaw;
uniform vec3 uSunDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform float uNight;
uniform float uFloatFbo;

#define NW 5
const vec2 WD[NW] = vec2[NW](
	vec2(1.0, 0.0),
	vec2(0.6, 0.8),
	vec2(-0.7, 0.7),
	vec2(0.3, -0.95),
	vec2(-0.35, -0.94)
);
const float WL[NW] = float[NW](60.0, 31.0, 18.0, 9.5, 5.0);
const float WS[NW] = float[NW](0.12, 0.12, 0.09, 0.07, 0.05);

const float GRAV = 9.8;
const float DETAIL_RADIUS = 140.0;
const float CAM_H = 5.5;
// tan(fov/2) for PerspectiveCamera(55)
const float TAN_HALF_FOV = 0.520567;

// Compact-range gradient noise (avoids precision banding on integrated GPUs).
vec2 hash2(vec2 p) {
	vec2 q = p - floor(p / 289.0) * 289.0;
	float a = sin(dot(q, vec2(127.1, 311.7))) * 43758.5453;
	float b = sin(dot(q, vec2(269.5, 183.3))) * 43758.5453;
	return vec2(fract(a) * 2.0 - 1.0, fract(b) * 2.0 - 1.0);
}

float gradNoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	float n00 = dot(hash2(i), f);
	float n10 = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
	float n01 = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
	float n11 = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
	return mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y);
}

float fbm(vec2 p) {
	float o1 = gradNoise(p);
	float o2 = gradNoise(p * 2.04 + vec2(17.3, 9.1)) * 0.5;
	float o3 = gradNoise(p * 4.11 + vec2(42.7, 28.6)) * 0.25;
	return o1 + o2 + o3;
}

float detailHeight(vec2 xz, float time) {
	vec2 driftA = vec2(time * 0.55, time * 0.32);
	vec2 driftB = vec2(time * -0.4, time * 0.5);
	return fbm(xz * 0.85 + driftA) + fbm(xz * 2.1 + driftB) * 0.45;
}

// Five-wave Gerstner swell height (for accurate ray-surface intersection).
float waveHeight(vec2 xz, float time, float sea, float distFade) {
	float y = 0.0;
	for (int i = 0; i < NW; i++) {
		vec2 dir = normalize(WD[i]);
		float k = 6.2831853 / WL[i];
		float c = sqrt(GRAV * k);
		// Gently taper shorter wavelengths with distance to prevent horizon aliasing/stippling.
		float wlFade = (i >= 3) ? (1.0 - smoothstep(0.15, 0.65, distFade)) : (1.0 - smoothstep(0.55, 1.0, distFade));
		float a = (WS[i] / k) * sea * wlFade;
		y += a * sin(k * (dot(dir, xz) - time * c));
	}
	return y;
}

// Five-wave Gerstner swell normal and crest height.
vec4 waveSurface(vec2 xz, float time, float sea, float distFade) {
	vec3 T = vec3(1.0, 0.0, 0.0);
	vec3 B = vec3(0.0, 0.0, 1.0);
	float crest = 0.0;
	for (int i = 0; i < NW; i++) {
		vec2 dir = normalize(WD[i]);
		float k = 6.2831853 / WL[i];
		float c = sqrt(GRAV * k);
		float wlFade = (i >= 3) ? (1.0 - smoothstep(0.15, 0.65, distFade)) : (1.0 - smoothstep(0.45, 0.95, distFade));
		float a = (WS[i] / k) * sea * wlFade;
		float f = k * (dot(dir, xz) - time * c);
		float s = sin(f);
		float co = cos(f);
		float ak = a * k;
		float aks = ak * s;
		float akc = ak * co;
		T.x -= aks * dir.x * dir.x;
		T.y += akc * dir.x;
		T.z -= aks * dir.x * dir.y;
		B.x -= aks * dir.x * dir.y;
		B.y += akc * dir.y;
		B.z -= aks * dir.y * dir.y;
		crest += a * s;
	}
	vec3 normal = normalize(cross(B, T));
	return vec4(normal, crest);
}

// Analytic sky dome matching original open-sea-skin.
vec3 skyColor(vec3 d, float cloudMask) {
	float up = clamp(d.y, 0.0, 1.0);
	vec3 col = mix(uHorizon, uZenith, pow(up, 0.34));

	float s = max(dot(d, uSunDir), 0.0);
	col += uSunColor * pow(s, 10.0) * 0.16;
	col += uSunColor * smoothstep(0.9994, 0.9998, s) * 26.0;

	// Low-band drifting clouds tinted by sun warmth.
	float band = smoothstep(0.02, 0.14, d.y) * smoothstep(0.62, 0.20, d.y);
	if (band * cloudMask > 0.001) {
		vec2 proj = d.xz / (d.y + 0.16) * 0.55;
		float cloudNoise = clamp(fbm(proj + vec2(uTime * 0.006, uTime * 0.003)) * 0.5 + 0.5, 0.0, 1.0);
		float cover = band * smoothstep(0.56, 0.90, cloudNoise);
		vec3 baseCloud = mix(vec3(0.95, 0.93, 0.90), vec3(0.28, 0.34, 0.44), uNight);
		vec3 cloudCol = mix(baseCloud, uSunColor * 0.5, 0.38);
		col = mix(col, cloudCol, cover * (0.64 - 0.28 * uNight));
	}

	return col;
}

void main() {
	vec2 ndc = (gl_FragCoord.xy / uRes) * 2.0 - 1.0;
	float aspect = uRes.x / uRes.y;

	// PerspectiveCamera(55) at (0, 5.5, 17) looking toward (0, 2.2, 0) with very gentle ambient drift.
	float cy = cos(uYaw);
	float sy = sin(uYaw);
	vec3 camPos = vec3(sy * 17.0, CAM_H, cy * 17.0);
	vec3 forward = normalize(vec3(0.0, 2.2, 0.0) - camPos);
	vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
	vec3 upVec = cross(right, forward);
	vec3 dir = normalize(forward + right * (ndc.x * aspect * TAN_HALF_FOV) + upVec * (ndc.y * TAN_HALF_FOV));

	vec3 col;
	vec3 horizonCol = skyColor(normalize(vec3(dir.x, 0.0, dir.z)), 0.0);

	if (dir.y >= -0.004) {
		col = skyColor(dir, 1.0);
	} else {
		// Intersect ray with damped Gerstner height field using bounded refinement.
		float t = min(camPos.y / (-dir.y), 320.0);
		for (int i = 0; i < 4; i++) {
			vec3 at = camPos + dir * t;
			float df = smoothstep(35.0, 240.0, t);
			float h = waveHeight(at.xz, uTime, uSea, df);
			float stepT = clamp((h - at.y) / dir.y * 0.65, -24.0, 24.0);
			t = clamp(t + stepT, 0.5, 320.0);
		}
		vec3 P = camPos + dir * t;
		float dist = length(camPos - P);
		float distFade = smoothstep(35.0, 240.0, dist);

		vec4 surf = waveSurface(P.xz, uTime, uSea, distFade);
		vec3 N = surf.xyz;
		float crest = surf.w;
		vec3 V = normalize(camPos - P);

		vec3 spec = vec3(0.0);
		float foam = 0.0;

		if (dist < DETAIL_RADIUS) {
			// Smoothly fade all FBM capillary detail, sparkle and foam with distance.
			float dMask = 1.0 - smoothstep(DETAIL_RADIUS * 0.28, DETAIL_RADIUS, dist);
			float e = 0.1;
			float h0 = detailHeight(P.xz, uTime);
			float hx = detailHeight(P.xz + vec2(e, 0.0), uTime);
			float hz = detailHeight(P.xz + vec2(0.0, e), uTime);
			float detailScale = 1.3 * (uSea * 0.6 + 0.4) * dMask;
			N = normalize(N + vec3(h0 - hx, 0.0, h0 - hz) * detailScale);

			vec3 H = normalize(uSunDir + V);
			float ndh = max(dot(N, H), 0.0);
			float sparkleNoise = clamp(fbm(P.xz * 0.3 + vec2(uTime * -0.07, uTime * 0.05)) * 0.5 + 0.5, 0.0, 1.0);
			spec = uSunColor * (pow(ndh, 500.0) * mix(0.4, 3.2, sparkleNoise) + pow(ndh, 48.0) * 0.12) * dMask;

			float foamNoise = clamp(fbm(P.xz * 1.1 + vec2(uTime * 0.22, uTime * 0.14)) * 0.5 + 0.5, 0.0, 1.0);
			foam = smoothstep(0.5, 0.95, foamNoise) * smoothstep(1.0, 2.0, crest) * 0.85 * dMask;
		}

		// Base water color + backlit crest subsurface glow.
		col = mix(uDeep, uShallow, clamp(crest * 0.35 + 0.45, 0.0, 1.0));
		float sss = pow(max(dot(V, uSunDir), 0.0), 3.0) * max(crest, 0.0) * 0.18;
		col += uShallow * uSunColor * sss;

		// Sky reflection (cloud FBM only where reflection matters).
		vec3 R = reflect(-V, N);
		R.y = max(R.y, 0.04);
		float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
		col = mix(col, skyColor(normalize(R), fresnel > 0.25 ? 1.0 : 0.0), fresnel);

		col += spec;
		vec3 foamCol = mix(vec3(0.82, 0.88, 0.90), vec3(0.45, 0.54, 0.66), uNight);
		col = mix(col, foamCol, foam);

		// Smoothly dissolve ocean into horizon sky by both distance and view angle (eliminates any horizon stipple/seam).
		float distHaze = smoothstep(115.0, 285.0, dist);
		float angleHaze = smoothstep(-0.07, -0.004, dir.y);
		float horizonFade = max(distHaze, angleHaze);
		col = mix(col, horizonCol, horizonFade);
	}

	// Preserve full HDR range in RGBA16F; use Reinhard packing on RGBA8 fallback.
	vec3 encoded = uFloatFbo > 0.5 ? clamp(col, 0.0, 16.0) : clamp(col / (col + 1.0), 0.0, 0.996);
	outColor = vec4(encoded, 1.0);
}
`;

// Pass 2: Extract highlights above threshold into a quarter-resolution bloom buffer.
const BRIGHT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform float uThreshold;
uniform float uFloatFbo;

void main() {
	vec3 raw = texture(uTex, vUv).rgb;
	vec3 hdr = uFloatFbo > 0.5 ? raw : raw / max(1.0 - raw, vec3(0.004));
	float luma = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
	float soft = smoothstep(uThreshold * 0.8, uThreshold * 1.4, luma);
	vec3 bloom = hdr * soft;
	vec3 encoded = uFloatFbo > 0.5 ? clamp(bloom, 0.0, 16.0) : clamp(bloom / (bloom + 1.0), 0.0, 0.996);
	outColor = vec4(encoded, 1.0);
}
`;

// Pass 3 & 4: Separable 9-tap Gaussian blur for silky bloom halo.
const BLUR_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uDir;

void main() {
	vec3 sum = texture(uTex, vUv).rgb * 0.227027;
	vec2 o1 = uDir * 1.3846153846;
	vec2 o2 = uDir * 3.2307692308;
	sum += texture(uTex, vUv + o1).rgb * 0.3162162162;
	sum += texture(uTex, vUv - o1).rgb * 0.3162162162;
	sum += texture(uTex, vUv + o2).rgb * 0.0702702703;
	sum += texture(uTex, vUv - o2).rgb * 0.0702702703;
	outColor = vec4(sum, 1.0);
}
`;

// Pass 5: Composite ocean scene + bloom, ACES filmic tone map, sRGB gamma & IGN dither.
const COMPOSITE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomStrength;
uniform float uFloatFbo;

float ign(vec2 p) {
	return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
	vec3 rawScene = texture(uScene, vUv).rgb;
	vec3 rawBloom = texture(uBloom, vUv).rgb;
	vec3 hdr = uFloatFbo > 0.5 ? rawScene : rawScene / max(1.0 - rawScene, vec3(0.004));
	vec3 bloom = uFloatFbo > 0.5 ? rawBloom : rawBloom / max(1.0 - rawBloom, vec3(0.004));
	vec3 col = hdr + bloom * uBloomStrength;
	col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
	col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
	float dither = (ign(gl_FragCoord.xy) - 0.5) / 255.0;
	outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}
`;

type Rgb = readonly [number, number, number];

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (value: number, low: number, high: number): number => (value < low ? low : value > high ? high : value);
const smoothstep01 = (a: number, b: number, x: number): number => {
	const t = clamp((x - a) / (b - a), 0, 1);
	return t * t * (3 - 2 * t);
};
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Exact linear RGB palettes from DSH open-sea-skin/shared/ocean.js (+ moonlit night variant for Pi dark mode).
const DAY = {
	zenith: [0.07, 0.2, 0.42] as Rgb,
	horizon: [0.52, 0.68, 0.82] as Rgb,
	sun: [1.0, 0.93, 0.8] as Rgb,
	sunIntensity: 1.6,
	deep: [0.015, 0.09, 0.11] as Rgb,
	shallow: [0.06, 0.32, 0.36] as Rgb,
};

const DUSK = {
	zenith: [0.03, 0.05, 0.16] as Rgb,
	horizon: [0.85, 0.36, 0.16] as Rgb,
	sun: [1.0, 0.42, 0.14] as Rgb,
	sunIntensity: 2.6,
	deep: [0.02, 0.045, 0.075] as Rgb,
	shallow: [0.09, 0.15, 0.2] as Rgb,
};

const NIGHT = {
	zenith: [0.008, 0.015, 0.045] as Rgb,
	horizon: [0.025, 0.055, 0.11] as Rgb,
	moon: [0.72, 0.8, 1.0] as Rgb,
	deep: [0.004, 0.014, 0.028] as Rgb,
	shallow: [0.018, 0.065, 0.09] as Rgb,
};

function palette(
	sun: number,
	dark: boolean,
): {
	zenith: Rgb;
	horizon: Rgb;
	sunColor: Rgb;
	deep: Rgb;
	shallow: Rgb;
	sunDir: readonly [number, number, number];
	night: number;
	bloomStrength: number;
} {
	const t = clamp(sun / 100, 0, 1);
	// Keep the sun slightly closer to the front horizon arc so its glow and water reflection path stay visible on screen.
	const elevation = lerp(-0.02, 0.52, t);
	const azimuth = lerp(-0.55, 0.55, t);
	const ce = Math.cos(elevation);
	const se = Math.sin(elevation);
	const sunDir: readonly [number, number, number] = [ce * Math.sin(azimuth), se, -ce * Math.cos(azimuth)];

	const daylight = smoothstep01(0.0, 0.42, elevation);

	if (dark) {
		const duskHint = (1 - daylight) * 0.48;
		const sunCol = mixRgb(NIGHT.moon, DUSK.sun, duskHint);
		const intensity = lerp(1.6, 1.2, daylight);
		return {
			zenith: mixRgb(NIGHT.zenith, DUSK.zenith, duskHint),
			horizon: mixRgb(NIGHT.horizon, DUSK.horizon, duskHint * 0.72),
			sunColor: [sunCol[0] * intensity, sunCol[1] * intensity, sunCol[2] * intensity],
			deep: NIGHT.deep,
			shallow: mixRgb(NIGHT.shallow, DUSK.shallow, duskHint * 0.5),
			sunDir,
			night: 1,
			bloomStrength: 0.3,
		};
	}

	const intensity = lerp(DUSK.sunIntensity, DAY.sunIntensity, daylight);
	const rawSun = mixRgb(DUSK.sun, DAY.sun, daylight);
	return {
		zenith: mixRgb(DUSK.zenith, DAY.zenith, daylight),
		horizon: mixRgb(DUSK.horizon, DAY.horizon, daylight),
		sunColor: [rawSun[0] * intensity, rawSun[1] * intensity, rawSun[2] * intensity],
		deep: mixRgb(DUSK.deep, DAY.deep, daylight),
		shallow: mixRgb(DUSK.shallow, DAY.shallow, daylight),
		sunDir,
		night: 0,
		bloomStrength: 0.28,
	};
}

const reduceMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

function isDark(): boolean {
	const chosen = document.documentElement.dataset.colorScheme;
	if (chosen === "dark") return true;
	if (chosen === "light") return false;
	return matchMedia("(prefers-color-scheme: dark)").matches;
}

function compile(gl: WebGL2RenderingContext, kind: number, source: string): WebGLShader {
	const shader = gl.createShader(kind);
	if (shader === null) throw new Error("no shader");
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		const log = gl.getShaderInfoLog(shader) ?? "no log";
		gl.deleteShader(shader);
		throw new Error(`the sea's shader did not compile: ${log}`);
	}
	return shader;
}

function linkProgram(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string): WebGLProgram {
	const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
	const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
	const program = gl.createProgram() as WebGLProgram;
	gl.attachShader(program, vertex);
	gl.attachShader(program, fragment);
	gl.linkProgram(program);
	gl.deleteShader(vertex);
	gl.deleteShader(fragment);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(`the sea did not link: ${gl.getProgramInfoLog(program) ?? ""}`);
	}
	return program;
}

interface Target {
	fbo: WebGLFramebuffer;
	tex: WebGLTexture;
	width: number;
	height: number;
}

function createTarget(gl: WebGL2RenderingContext, width: number, height: number, floatFbo: boolean): Target {
	const tex = gl.createTexture() as WebGLTexture;
	gl.bindTexture(gl.TEXTURE_2D, tex);
	if (floatFbo) {
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
	} else {
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
	}
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

	const fbo = gl.createFramebuffer() as WebGLFramebuffer;
	gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	return { fbo, tex, width, height };
}

function deleteTarget(gl: WebGL2RenderingContext, target: Target | null): void {
	if (target === null) return;
	gl.deleteFramebuffer(target.fbo);
	gl.deleteTexture(target.tex);
}

export function startSea(canvas: HTMLCanvasElement, look: Look): Sea | null {
	const gl = canvas.getContext("webgl2", {
		alpha: false,
		antialias: false,
		depth: false,
		powerPreference: "low-power",
		preserveDrawingBuffer: false,
	});
	if (gl === null) return null;

	const hasFloatFbo = gl.getExtension("EXT_color_buffer_float") !== null;
	if (hasFloatFbo) gl.getExtension("OES_texture_float_linear");

	let sceneProgram: WebGLProgram;
	let brightProgram: WebGLProgram;
	let blurProgram: WebGLProgram;
	let compositeProgram: WebGLProgram;
	let vao: WebGLVertexArrayObject | null;
	let buffer: WebGLBuffer | null;

	try {
		sceneProgram = linkProgram(gl, VERTEX, SCENE_FRAGMENT);
		brightProgram = linkProgram(gl, VERTEX, BRIGHT_FRAGMENT);
		blurProgram = linkProgram(gl, VERTEX, BLUR_FRAGMENT);
		compositeProgram = linkProgram(gl, VERTEX, COMPOSITE_FRAGMENT);
		vao = gl.createVertexArray();
		gl.bindVertexArray(vao);
		buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
		const at = gl.getAttribLocation(sceneProgram, "aPos");
		gl.enableVertexAttribArray(at);
		gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
	} catch (error) {
		report(error);
		return null;
	}

	const atScene = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(sceneProgram, name);
	const uRes = atScene("uRes");
	const uTime = atScene("uTime");
	const uSea = atScene("uSea");
	const uYaw = atScene("uYaw");
	const uSunDir = atScene("uSunDir");
	const uZenith = atScene("uZenith");
	const uHorizon = atScene("uHorizon");
	const uSunColor = atScene("uSunColor");
	const uDeep = atScene("uDeep");
	const uShallow = atScene("uShallow");
	const uNight = atScene("uNight");
	const uSceneFloat = atScene("uFloatFbo");

	const uBrightTex = gl.getUniformLocation(brightProgram, "uTex");
	const uBrightThreshold = gl.getUniformLocation(brightProgram, "uThreshold");
	const uBrightFloat = gl.getUniformLocation(brightProgram, "uFloatFbo");
	const uBlurTex = gl.getUniformLocation(blurProgram, "uTex");
	const uBlurDir = gl.getUniformLocation(blurProgram, "uDir");
	const uCompScene = gl.getUniformLocation(compositeProgram, "uScene");
	const uCompBloom = gl.getUniformLocation(compositeProgram, "uBloom");
	const uCompBloomStrength = gl.getUniformLocation(compositeProgram, "uBloomStrength");
	const uCompFloat = gl.getUniformLocation(compositeProgram, "uFloatFbo");

	let sceneTarget: Target | null = null;
	let bloomA: Target | null = null;
	let bloomB: Target | null = null;
	let floatEnabled = hasFloatFbo;

	let current = look;
	let scale = Math.min(window.devicePixelRatio || 1, 1.35);
	let cap = 40;
	let slow = 0;
	let last = 0;
	let average = 16;
	let clock = 12;
	let yaw = 0;
	let day = clamp(look.sun / 100, 0, 1);

	const ensureTargets = (width: number, height: number) => {
		const bw = Math.max(1, Math.round(width * 0.25));
		const bh = Math.max(1, Math.round(height * 0.25));
		if (
			sceneTarget !== null &&
			sceneTarget.width === width &&
			sceneTarget.height === height &&
			bloomA !== null &&
			bloomA.width === bw &&
			bloomA.height === bh
		) {
			return;
		}
		deleteTarget(gl, sceneTarget);
		deleteTarget(gl, bloomA);
		deleteTarget(gl, bloomB);
		sceneTarget = createTarget(gl, width, height, floatEnabled);
		bloomA = createTarget(gl, bw, bh, floatEnabled);
		bloomB = createTarget(gl, bw, bh, floatEnabled);
		if (floatEnabled) {
			gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTarget.fbo);
			const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			if (!complete) {
				floatEnabled = false;
				deleteTarget(gl, sceneTarget);
				deleteTarget(gl, bloomA);
				deleteTarget(gl, bloomB);
				sceneTarget = createTarget(gl, width, height, false);
				bloomA = createTarget(gl, bw, bh, false);
				bloomB = createTarget(gl, bw, bh, false);
			}
		}
	};

	const resize = () => {
		const width = Math.max(1, Math.round((canvas.clientWidth || window.innerWidth) * scale));
		const height = Math.max(1, Math.round((canvas.clientHeight || window.innerHeight) * scale));
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		ensureTargets(canvas.width, canvas.height);
	};

	const paint = (now: number) => {
		const delta = last === 0 ? 16 : Math.min(now - last, 250);
		last = now;
		average = average * 0.85 + delta * 0.15;
		if (average > 60 && scale > 0.5) {
			scale *= 0.88;
			slow += 1;
			if (slow > 6 && cap > 20) cap = 20;
		} else if (average < 20 && scale < Math.min(window.devicePixelRatio || 1, 1.5) && slow === 0) {
			scale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), scale * 1.06);
		}
		resize();
		if (sceneTarget === null || bloomA === null || bloomB === null) return;

		const moves = current.motion && !reduceMotion();
		if (moves) {
			const dt = delta / 1000;
			clock += dt;
			// Match original OrbitControls autoRotateSpeed=0.12 (very slow ambient drift).
			yaw = Math.sin(clock * 0.028) * 0.35;
		}
		if (current.cycle) {
			// Match original 12-minute full day/night cycle.
			day = 0.5 + 0.5 * Math.sin((clock / 720) * Math.PI * 2);
		} else {
			day = clamp(current.sun / 100, 0, 1);
		}

		const colours = palette(day * 100, isDark());

		// 1. Scene pass -> sceneTarget
		gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTarget.fbo);
		gl.viewport(0, 0, sceneTarget.width, sceneTarget.height);
		// biome-ignore lint/correctness/useHookAtTopLevel: WebGL method, not a React hook.
		gl.useProgram(sceneProgram);
		gl.uniform2f(uRes, sceneTarget.width, sceneTarget.height);
		gl.uniform1f(uTime, clock);
		gl.uniform1f(uSea, 0.25 + (current.sea / 100) * 1.5);
		gl.uniform1f(uYaw, yaw);
		gl.uniform3f(uSunDir, colours.sunDir[0], colours.sunDir[1], colours.sunDir[2]);
		gl.uniform3f(uZenith, colours.zenith[0], colours.zenith[1], colours.zenith[2]);
		gl.uniform3f(uHorizon, colours.horizon[0], colours.horizon[1], colours.horizon[2]);
		gl.uniform3f(uSunColor, colours.sunColor[0], colours.sunColor[1], colours.sunColor[2]);
		gl.uniform3f(uDeep, colours.deep[0], colours.deep[1], colours.deep[2]);
		gl.uniform3f(uShallow, colours.shallow[0], colours.shallow[1], colours.shallow[2]);
		gl.uniform1f(uNight, colours.night);
		gl.uniform1f(uSceneFloat, floatEnabled ? 1.0 : 0.0);
		gl.drawArrays(gl.TRIANGLES, 0, 3);

		// 2. Bright pass -> bloomA (threshold matches original 0.9)
		gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fbo);
		gl.viewport(0, 0, bloomA.width, bloomA.height);
		// biome-ignore lint/correctness/useHookAtTopLevel: WebGL method, not a React hook.
		gl.useProgram(brightProgram);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, sceneTarget.tex);
		gl.uniform1i(uBrightTex, 0);
		gl.uniform1f(uBrightThreshold, colours.night ? 0.75 : 1.15);
		gl.uniform1f(uBrightFloat, floatEnabled ? 1.0 : 0.0);
		gl.drawArrays(gl.TRIANGLES, 0, 3);

		// 3. Separable Gaussian blur (2 rounds ping-pong)
		// biome-ignore lint/correctness/useHookAtTopLevel: WebGL method, not a React hook.
		gl.useProgram(blurProgram);
		gl.uniform1i(uBlurTex, 0);
		for (let i = 0; i < 2; i++) {
			gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB.fbo);
			gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
			gl.uniform2f(uBlurDir, (1.4 + i) / bloomA.width, 0);
			gl.drawArrays(gl.TRIANGLES, 0, 3);

			gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fbo);
			gl.bindTexture(gl.TEXTURE_2D, bloomB.tex);
			gl.uniform2f(uBlurDir, 0, (1.4 + i) / bloomA.height);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}

		// 4. Composite scene + bloom with ACES filmic tone map & dither
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, canvas.width, canvas.height);
		// biome-ignore lint/correctness/useHookAtTopLevel: WebGL method, not a React hook.
		gl.useProgram(compositeProgram);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, sceneTarget.tex);
		gl.uniform1i(uCompScene, 0);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
		gl.uniform1i(uCompBloom, 1);
		gl.uniform1f(uCompBloomStrength, colours.bloomStrength);
		gl.uniform1f(uCompFloat, floatEnabled ? 1.0 : 0.0);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};

	let handle = 0;
	const frame = (now: number) => {
		handle = requestAnimationFrame(frame);
		if (document.visibilityState === "hidden") return;
		if (now - last < 1000 / cap) return;
		paint(now);
	};

	resize();
	paint(performance.now());
	last = 0;
	handle = requestAnimationFrame(frame);

	return {
		set(next: Look): void {
			if (next.sun !== current.sun && !next.cycle) day = clamp(next.sun / 100, 0, 1);
			if (next.cycle && !current.cycle) day = clamp(next.sun / 100, 0, 1);
			current = next;
		},
		dispose(): void {
			cancelAnimationFrame(handle);
			deleteTarget(gl, sceneTarget);
			deleteTarget(gl, bloomA);
			deleteTarget(gl, bloomB);
			gl.getExtension("WEBGL_lose_context")?.loseContext();
		},
	};
}

function report(error: unknown): void {
	console.warn("open sea: the sea could not be painted", error);
}
