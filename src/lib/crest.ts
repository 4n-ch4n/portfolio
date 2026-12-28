/**
 * The moving light on the crest behind the hero mesh.
 *
 * The crest is a flat ink drawing (src/assets/crest/lines.webp). Its lines are
 * raised into relief here and shaded like white enamel, so the highlights can
 * follow the pointer and the mesh in front can throw its shadow and its blue
 * light on them. HeroCrest.astro shows a picture of the same thing until this is
 * ready, and keeps it wherever this would be slow.
 */
import linesUrl from "../assets/crest/lines.webp?url";
import { points } from "./hero-points";

type XY = [number, number];

/** The drawing's own units: 1060 across, plus a margin so no glint is cut off. */
const FRAME = 1166;

// The mesh's nodes, in the order of hero-points.ts.
const SIZE = [20, 46, 36, 30, 30, 30, 30, 16, 16, 16, 16];
const LIT = [0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0];
const LETTERS = [0, 7, 4, 4, 8, 6, 8, 7, 6, 8, 6];
const NODES = SIZE.length;

/** Points of light: six that flare, then the small ones. */
const FLARES = 6;
// prettier-ignore
const GLINTS: XY[] = [
  [307, 93], [787, 467], [523, 259], [1015, 201], [239, 1004], [1053, 839],
  [779, 727], [450, 803], [778, 549], [183, 597], [448, 409], [940, 405],
  [439, 502], [406, 617], [804, 319], [675, 425], [988, 302], [449, 1001],
  [274, 651], [316, 824], [993, 645], [264, 383], [856, 437], [361, 303],
];

// ---------------------------------------------------------------- shaders

const FULL = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSide;
uniform float uSigma;
out vec4 o;
void main() {
  int reach = int(ceil(uSigma * 3.0));
  vec4 sum = vec4(0.0);
  float n = 0.0;
  for (int i = -reach; i <= reach; i++) {
    float w = exp(-float(i * i) / (2.0 * uSigma * uSigma));
    sum += w * texture(uTex, (gl_FragCoord.xy + float(i) * uStep) / uSide);
    n += w;
  }
  o = sum / n;
}`;

// Lines stand up as rounded beads, and all that is inside the outline rises a
// little with them. Red is ink, alpha is everything the outline covers.
const RAISE = `#version 300 es
precision highp float;
uniform sampler2D uLines;
uniform sampler2D uFine;
uniform sampler2D uMid;
uniform sampler2D uWide;
uniform float uUnit;
layout(location = 0) out vec4 oRelief;
layout(location = 1) out vec4 oInk;
float height(ivec2 p) {
  p = clamp(p, ivec2(0), textureSize(uFine, 0) - 1);
  return 2.5 * texelFetch(uFine, p, 0).r + 2.9 * texelFetch(uMid, p, 0).r
    + 3.2 * texelFetch(uWide, p, 0).a;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 slope = 0.5 * uUnit * vec2(
    height(p + ivec2(1, 0)) - height(p - ivec2(1, 0)),
    height(p + ivec2(0, 1)) - height(p - ivec2(0, 1)));
  float ink = texture(uLines, gl_FragCoord.xy / vec2(textureSize(uFine, 0))).r;
  oRelief = vec4(slope, ink, texelFetch(uWide, p, 0).a);
  oInk = texelFetch(uMid, p, 0);
}`;

const SHADE = `#version 300 es
precision highp float;
uniform sampler2D uRelief;
uniform sampler2D uInk;
uniform float uSide;           // the crest's side in css px
uniform float uPx;             // canvas pixels per css px
uniform vec2 uLight;
uniform float uFollow;         // 0 at rest, toward 1 behind the pointer
uniform float uMesh;
uniform vec4 uNodes[${NODES}]; // x, y, size, lit
uniform vec2 uCast[${NODES}];  // where each one's shadow falls
uniform vec3 uTags[${NODES}];  // x, y, half the width of each label
out vec4 o;

const ivec2 EDGES[10] = ivec2[10](
  ivec2(0, 1), ivec2(1, 2), ivec2(2, 3), ivec2(2, 4), ivec2(2, 5),
  ivec2(2, 6), ivec2(3, 7), ivec2(4, 8), ivec2(5, 9), ivec2(6, 10));

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 0.001), 0.0, 1.0));
}
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// What white enamel shows for a surface tipped by n toward or away from the key.
vec3 enamel(vec2 n, vec2 key) {
  float l = dot(n, key);
  float side = dot(n, vec2(-key.y, key.x));
  vec3 c = mix(vec3(0.475, 0.530, 0.730), vec3(0.905, 0.922, 0.957),
               smoothstep(-0.80, 0.03, l));
  c = mix(c, vec3(1.0), smoothstep(0.03, 0.34, l));
  // light bounced back up from below
  c += vec3(0.20, 0.19, 0.15) * smoothstep(-0.62, -0.95, l);
  // the horizon in the clear coat: a dark line, then a bright one
  c -= vec3(0.150, 0.130, 0.075) * exp(-pow((l + 0.30) / 0.055, 2.0));
  c += vec3(0.10) * exp(-pow((l + 0.42 + side * 0.10) / 0.045, 2.0));
  return c;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSide * uPx - gl_FragCoord.y) / uPx;
  vec2 uv = p / uSide;
  vec2 art = (uv - 0.5) * 1.1 + 0.5;  // the drawing without its margin

  // the relief lies down under the labels, so they stay readable
  float quiet = 0.0;
  for (int i = 1; i < ${NODES}; i++) {
    vec2 d = (p - uTags[i].xy) / vec2(uTags[i].z + 10.0, 13.0);
    quiet = max(quiet, uMesh * exp(-0.5 * dot(d * d, d * d)));
  }

  vec4 relief = texelFetch(uRelief, ivec2(p * uPx), 0);
  vec2 slope = relief.xy * (1.0 - 0.90 * quiet);
  vec2 n = -slope / sqrt(1.0 + dot(slope, slope));
  float ink = relief.z * (1.0 - 0.90 * quiet);
  float lift = relief.w * (1.0 - 0.70 * quiet);

  // light from the upper left; it leans toward the pointer
  vec2 off = uLight - p;
  float away = length(off);
  vec2 key = normalize(mix(vec2(-0.56, -0.83), off / max(away, 1.0),
                           uFollow * smoothstep(20.0, 220.0, away)));

  // the lines throw a soft shadow
  float shade = 0.0;
  for (int i = 1; i <= 4; i++)
    shade += texture(uInk, uv + key * float(i) * 0.0045).r;
  shade *= 0.25 * (1.0 - 0.86 * quiet);

  vec2 b = art - vec2(0.52, 0.58);
  vec3 c = enamel(n - vec2(0.023 * art.x, 0.09 * (art.y - 0.5)), key)
    * mix(vec3(1.0), vec3(0.905, 0.925, 0.975), exp(-dot(b, b) * 3.2));
  // the ground between the lines sits lower and cooler than their tops
  c *= mix(vec3(1.0), vec3(0.850, 0.872, 0.932), 0.86 * lift * (1.0 - ink));
  c *= mix(vec3(1.0), vec3(0.56, 0.62, 0.83), 0.78 * shade * (1.0 - ink));

  // a long window reflected in the clear coat, broken up by the lines
  float t = dot(art - vec2(0.44, 0.47), vec2(0.80, -0.60)) + dot(n, vec2(0.16, -0.12))
    + 0.26 * uFollow * (uLight.x / uSide - 0.5);
  float pane = smoothstep(0.105, 0.080, abs(t))
    + 0.7 * smoothstep(0.024, 0.012, abs(t - 0.155));
  c = mix(c, vec3(1.0), 0.46 * pane * lift);
  c += 0.060 * exp(-away * away / 60000.0);
  c = mix(c, vec3(0.930, 0.942, 0.968), 0.72 * quiet);

  // the mesh floats in front: its shadow, then its light on the enamel
  float touched = 0.0;
  if (uMesh > 0.0) {
    float dim = 0.0;
    for (int i = 0; i < 10; i++) {
      float d = segment(p, uCast[EDGES[i].x], uCast[EDGES[i].y]);
      dim = max(dim, 0.34 * exp(-d * d / 10.0));
    }
    for (int i = 0; i < ${NODES}; i++) {
      float r = uNodes[i].z * 0.42;
      dim = max(dim, 0.85 * (1.0 - smoothstep(r - 5.0, r + 8.0, distance(p, uCast[i]))));
    }
    dim *= 0.60 * uMesh;
    c *= mix(vec3(1.0), vec3(0.70, 0.76, 0.88), dim);
    touched = dim;
    for (int i = 0; i < ${NODES}; i++) {
      if (uNodes[i].w <= 0.0) continue;
      vec2 d = mix(uNodes[i].xy, uCast[i], 0.25) - p;
      float r2 = dot(d, d);
      float k = uNodes[i].z * 0.95;
      float glow = exp(-r2 / (2.0 * k * k));
      float wall = max(0.0, dot(n, d / sqrt(max(r2, 1.0))));
      float tint = clamp(glow * (0.15 + 1.15 * wall), 0.0, 0.8) * uMesh;
      c = mix(c, c * vec3(0.46, 0.70, 1.04) + vec3(0.0, 0.02, 0.05), tint);
      touched = max(touched, tint);
    }
  }

  // clear wherever nothing happens, so the page shows through around the crest
  float a = max(smoothstep(0.02, 0.30, relief.w), 4.0 * shade);
  a = clamp(max(a, 5.0 * touched), 0.0, 1.0);
  c += (hash(gl_FragCoord.xy * 0.37) - 0.5) / 190.0;
  o = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;

// Glints: a hard point of light with fine arms, in a cool halo so that it shows
// against white.
const STAR_V = `#version 300 es
uniform float uSide;
uniform float uPx;
in vec4 aStar;
out float vBright;
out float vWide;
void main() {
  vec2 c = aStar.xy / uSide * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  vWide = aStar.z * 2.0;
  gl_PointSize = aStar.w > 0.01 ? max(1.0, vWide * uPx) : 0.0;
  vBright = aStar.w;
}`;
const STAR_F = `#version 300 es
precision highp float;
in float vBright;
in float vWide;
out vec4 o;
void main() {
  vec2 d = abs(gl_PointCoord - 0.5) * vWide;
  float len = vWide * 0.105;
  float arms = exp(-d.y * 1.35 - d.x / len) + exp(-d.x * 1.35 - d.y / len);
  vec2 x = vec2(d.x + d.y, abs(d.x - d.y)) * 0.7071;
  float cross = exp(-x.y * 1.9 - x.x / (len * 0.34));
  float r = length(d);
  float core = exp(-r * r / (vWide * 0.085));
  float halo = 0.30 * exp(-r / (vWide * 0.085));
  float edge = smoothstep(0.5, 0.36, max(d.x, d.y) / vWide);
  float a = clamp((arms + 0.5 * cross + 1.5 * core + halo) * edge, 0.0, 1.0) * vBright;
  float cool = vBright * smoothstep(0.42, 0.10, r / vWide) * (1.0 - a)
    * (0.42 * exp(-r * r / (vWide * vWide * 0.012)) + 0.20 * exp(-r / (vWide * 0.11)));
  o = vec4(vec3(a) + vec3(0.36, 0.47, 0.86) * cool, a + cool);
}`;

// ---------------------------------------------------------------- drawing

export type Scene = {
  /** where the light is, in css px from the crest's corner */
  light: XY;
  follow: number;
  /** drives the twinkle */
  clock: number;
  /** the mesh's box in the same px, and how far it has faded in */
  box: { x: number; y: number; w: number; h: number };
  mesh: number;
};

/** Draws on the canvas, or gives null when the graphics card can't be used. */
export const createCrest = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("webgl2", {
    antialias: false,
    powerPreference: "low-power",
    // null, rather than a slow context that runs on the processor
    failIfMajorPerformanceCaveat: true,
  });
  if (!context?.getExtension("EXT_color_buffer_float")) return null;
  const gl = context;

  const program = (vert: string, frag: string) => {
    const p = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, frag],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const seen = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      at: (name: string) => {
        if (!seen.has(name)) seen.set(name, gl.getUniformLocation(p, name));
        return seen.get(name)!;
      },
    };
  };
  const blur = program(FULL, BLUR);
  const raise = program(FULL, RAISE);
  const shade = program(FULL, SHADE);
  const star = program(STAR_V, STAR_F);
  if (
    [blur, raise, shade, star].some(
      ({ p }) => !gl.getProgramParameter(p, gl.LINK_STATUS),
    )
  )
    return null;

  const blank = gl.createVertexArray();
  const stars = gl.createVertexArray();
  const starData = new Float32Array(GLINTS.length * 4);
  const starBuffer = gl.createBuffer();
  gl.bindVertexArray(stars);
  gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, starData.byteLength, gl.DYNAMIC_DRAW);
  const slot = gl.getAttribLocation(star.p, "aStar");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 0, 0);

  const texture = (side: number, from?: TexImageSource) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (from)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        from,
      );
    else gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, side, side);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const bind = (...all: WebGLTexture[]) =>
    all.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });

  let relief: WebGLTexture | null = null;
  let ink: WebGLTexture | null = null;

  /** Raises the drawing at the canvas's own size: one texel for each pixel. */
  const press = (lines: TexImageSource, side: number) => {
    canvas.width = canvas.height = side;
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.bindVertexArray(blank);
    gl.viewport(0, 0, side, side);
    gl.disable(gl.BLEND);
    const into = (...out: WebGLTexture[]) => {
      [0, 1].forEach((i) =>
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0 + i,
          gl.TEXTURE_2D,
          out[i] ?? null,
          0,
        ),
      );
      gl.drawBuffers(out.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    };
    const drawing = texture(0, lines);
    const unit = side / FRAME;
    const soft = (units: number) => {
      const [half, whole] = [texture(side), texture(side)];
      gl.useProgram(blur.p);
      gl.uniform1i(blur.at("uTex"), 0);
      gl.uniform1f(blur.at("uSide"), side);
      gl.uniform1f(blur.at("uSigma"), Math.max(1.2, units * unit));
      into(half);
      bind(drawing);
      gl.uniform2f(blur.at("uStep"), 1, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      into(whole);
      bind(half);
      gl.uniform2f(blur.at("uStep"), 0, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteTexture(half);
      return whole;
    };
    const [fine, mid, wide] = [soft(1.05), soft(2.3), soft(10)];

    if (relief) gl.deleteTexture(relief);
    if (ink) gl.deleteTexture(ink);
    relief = texture(side);
    ink = texture(side);
    gl.useProgram(raise.p);
    into(relief, ink);
    bind(drawing, fine, mid, wide);
    ["uLines", "uFine", "uMid", "uWide"].forEach((name, i) =>
      gl.uniform1i(raise.at(name), i),
    );
    gl.uniform1f(raise.at("uUnit"), unit);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    for (const t of [drawing, fine, mid, wide]) gl.deleteTexture(t);
  };

  const nodes = new Float32Array(NODES * 4);
  const cast = new Float32Array(NODES * 2);
  const tags = new Float32Array(NODES * 3);

  const draw = (side: number, { light, follow, clock, box, mesh }: Scene) => {
    if (!relief || !ink) return;
    const s = Math.min(1, box.w / 520);
    for (let i = 0; i < NODES; i++) {
      const x = box.x + points[i * 2] * box.w;
      const y = box.y + points[i * 2 + 1] * box.h;
      nodes.set([x, y, SIZE[i] * s, LIT[i]], i * 4);
      // The resting shadow falls down and to the right. With a pointer over the
      // hero it swings away from the light instead.
      const [dx, dy] = [(x - light[0]) * 0.11, (y - light[1]) * 0.11];
      const far = Math.min(1, 40 / Math.max(1, Math.hypot(dx, dy)));
      cast[i * 2] = x + (13 * (1 - follow) + dx * far * follow) * s;
      cast[i * 2 + 1] = y + (22 * (1 - follow) + dy * far * follow) * s;
      tags.set([x, y + SIZE[i] * s * 0.5 + 8, LETTERS[i] * 3.4], i * 3);
    }

    const px = canvas.width / side;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(shade.p);
    gl.bindVertexArray(blank);
    bind(relief, ink);
    gl.uniform1i(shade.at("uRelief"), 0);
    gl.uniform1i(shade.at("uInk"), 1);
    gl.uniform1f(shade.at("uSide"), side);
    gl.uniform1f(shade.at("uPx"), px);
    gl.uniform2f(shade.at("uLight"), ...light);
    gl.uniform1f(shade.at("uFollow"), follow);
    gl.uniform1f(shade.at("uMesh"), mesh);
    gl.uniform4fv(shade.at("uNodes"), nodes);
    gl.uniform2fv(shade.at("uCast"), cast);
    gl.uniform3fv(shade.at("uTags"), tags);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // glints, which flare as the light swings past them
    const unit = side / FRAME;
    GLINTS.forEach(([gx, gy], i) => {
      const [x, y] = [gx * unit, gy * unit];
      const near = Math.exp(
        -((light[0] - x) ** 2 + (light[1] - y) ** 2) / 42000,
      );
      const beat = i < FLARES ? i * 1.7 : i * 2.4;
      const turn = 0.5 + 0.5 * Math.sin(beat + clock * 0.55 + light[0] / 90);
      const bright =
        i < FLARES
          ? Math.min(1, 0.6 + 0.4 * turn + 0.4 * near)
          : Math.min(1, turn ** 5 * 0.85 + near * 0.5);
      const reach = i < FLARES ? 40 + 34 * bright : 8 + 9 * bright;
      starData.set([x, y, reach * Math.min(1, side / 620), bright], i * 4);
    });
    gl.useProgram(star.p);
    gl.bindVertexArray(stars);
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, starData);
    gl.uniform1f(star.at("uSide"), side);
    gl.uniform1f(star.at("uPx"), px);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, GLINTS.length);
  };

  return { gl, press, draw };
};

/** Where the light rests, as fractions of the crest's side. */
export const REST: XY = [0.227, 0.1];

// ---------------------------------------------------------------- on the page

export const lightCrest = async (holder: HTMLElement) => {
  const hero = holder.closest<HTMLElement>("section");
  const mesh = hero?.querySelector<HTMLElement>("[data-hero-mesh]");
  if (!hero || !mesh) return;

  const canvas = document.createElement("canvas");
  const crest = createCrest(canvas);
  if (!crest) return;
  const file = await fetch(linesUrl);
  const lines = await createImageBitmap(await file.blob(), {
    premultiplyAlpha: "premultiply",
    colorSpaceConversion: "none",
  });

  let side = 0;
  let box = { x: 0, y: 0, w: 1, h: 1 };
  let shift: XY = [0, 0];
  const measure = () => {
    const h = holder.getBoundingClientRect();
    const m = mesh.getBoundingClientRect();
    box = {
      x: m.left - h.left + shift[0],
      y: m.top - h.top + shift[1],
      w: m.width,
      h: m.height,
    };
    side = h.width;
    // finer than the screen, so that the thin lines stay clean
    const dpr = window.devicePixelRatio || 1;
    const want = Math.min(1536, Math.round(side * (dpr < 1.5 ? dpr * 2 : dpr)));
    if (Math.abs(want / canvas.width - 1) > 0.03) crest.press(lines, want);
  };
  measure();

  let light: XY = [REST[0] * side, REST[1] * side];
  let aim: XY | null = null;
  let follow = 0;
  let clock = 0;
  let seen = 0;
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const h = holder.getBoundingClientRect();
    aim = [e.clientX - h.left, e.clientY - h.top];
  });
  hero.addEventListener("pointerleave", () => (aim = null));

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let request = 0;
  let last = 0;
  let spent = 0;
  let count = 0;
  let slow = 0;
  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    // about 60 a second is plenty, also on a 240 Hz screen
    if (now - last < 13) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    // where the page keeps falling behind, the picture is the better deal
    spent += dt;
    if (++count === 90) {
      slow = spent / count > 0.028 ? slow + 1 : 0;
      if (slow === 2) return stop();
      spent = count = 0;
    }

    if (!calm.matches) clock += dt;
    const goal = aim ?? [REST[0] * side, REST[1] * side];
    const ease = 1 - 0.0015 ** dt;
    light = [
      light[0] + (goal[0] - light[0]) * ease,
      light[1] + (goal[1] - light[1]) * ease,
    ];
    follow += ((aim ? 0.85 : 0) - follow) * (1 - 0.02 ** dt);
    if (mesh.hasAttribute("data-mesh-ready"))
      seen += (1 - seen) * (1 - 0.05 ** dt);

    // nearer things move more, so the crest gives way to the mesh
    shift = [
      Math.max(-7, Math.min(7, (light[0] / side - 0.35) * -8)) * follow,
      Math.max(-5, Math.min(5, (light[1] / side - 0.5) * -8)) * follow,
    ];
    holder.style.translate = `${shift[0].toFixed(2)}px ${shift[1].toFixed(2)}px`;

    crest.draw(side, {
      light,
      follow,
      clock,
      box: { ...box, x: box.x - shift[0], y: box.y - shift[1] },
      mesh: seen,
    });
  };
  const run = (on: boolean) => {
    cancelAnimationFrame(request);
    if (!on) return;
    last = performance.now();
    request = requestAnimationFrame(frame);
  };
  const stop = () => {
    run(false);
    resize.disconnect();
    watch.disconnect();
    holder.removeAttribute("data-lit");
    // once the picture is back
    setTimeout(() => canvas.remove(), 400);
  };

  let later = 0;
  const resize = new ResizeObserver(() => {
    clearTimeout(later);
    later = window.setTimeout(measure, 160);
  });
  const watch = new IntersectionObserver(([e]) => run(e.isIntersecting));
  canvas.addEventListener("webglcontextlost", stop);

  canvas.addEventListener("animationend", () =>
    holder.setAttribute("data-lit", ""),
  );
  holder.append(canvas);
  resize.observe(holder);
  watch.observe(holder);
};
