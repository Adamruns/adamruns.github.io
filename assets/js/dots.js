"use strict";

/*
 * One set of dots draws every shape on the homepage. Each dot is a spring on the
 * CPU, drawn as a WebGL point. The loop stops once everything has settled.
 */

const WHITE = 0;
const YELLOW = 1;
const PALE = 2;
const FULL_TURN = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
// Each dot stores x, y, z, size, color, and when it leaves the previous shape (0 to 1).
const STRIDE = 6;
const RASTER_SIZE = 900;
// Idle movement has to end within five seconds because it has no pause button.
const IDLE_SECONDS = 4.6;
const TITLE_SECONDS = 1.35;
const STACKED_LAYOUT = matchMedia(
  "(max-width: 560px), (max-width: 820px) and (orientation: portrait)",
);
const STILL = matchMedia("(prefers-reduced-motion: reduce)");
const PLACES = [
  { name: "Aruba", latitude: 12.5, longitude: -70 },
  { name: "Mexico", latitude: 23.6, longitude: -102.5, labelLeft: true },
  { name: "Kenya", latitude: 0.3, longitude: 37.9 },
  { name: "Brazil", latitude: -10, longitude: -53 },
  { name: "Argentina", latitude: -35, longitude: -65, labelLeft: true },
].map((place) => ({ ...place, at: onSphere(place.latitude, place.longitude) }));
const GLOBE_FROM = -0.5;
const GLOBE_TO = 1.12;
/* 240 x 120 land mask, one bit per 1.5 degree cell. Natural Earth, public domain. */
const LAND_MASK = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAfwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPj/z////3EAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/++f///w8AAPADgAEAAOADAAAAAAAAAAAAAAAg3N4f/v///wcAAB8AAAAAAAA4AAAAAAAAAAAAAAADAOAH/P///wcAAA4AAAAAAAAwAAAAAAAAAAAAAAC8cQwBAP///wcAAAAAAIAHAMD/DwDwAAAAAAAAAOAAAAAAAPz//wMAAAAAAGAAAPz/AQAAAAAAAAAAAOBdc/MDAPj//wEAAAAAABjAwP///z9gAAAAA4AAAED8A/P/AOD//wEAAAAAADjg/v///z//HwCAAPj/A0/8X4PwB/D//wAAAOA/AADh/v///////wM+A/7///8Pw56BB+D/DwAAAPz/Y+zf/f//////////N/D///////+Bf/D/AQAAAP7/x////v//////////GP7//////7/wJ+AfAH4AAD9++P//////////////AOD//////88GH8AfAAwAwJ////////////////9/APz//////wNxDIAPAAAA8M///////////////98/APzf/////wHwAwAGAAAA+M///////////////+ADAPAB+P///wHwMwAAAAAA8A//////////////ZBgAAIACgP///wPgfwAAAAAQAAf///////////8fAA4AACAAAP///z/gfwAAAAAwYMf///////////8PAB8AAAQAAP7////5/wMAAABoQOj///////////8DAA8AAAAAgPz////5/wcAAADs+P////////////9/AAcAAAAAAPj////7/wMAAADg+f////////////9/AAEAAAAAAPj/////zwAAAAAw/v////////////+/AAAAAAAAAPD/////Gw4AAACg//////////////8fAAAAAAAAAOD/////HxAAAADA//////////////8fAAAAAAAAAOD//////wAAAACA//9P/vj///////8PAAAAAAAAAOD/////EwAAAACA//wHfPz////////HAAAAAAAAAOD/////AQAAAAD8g/EH8Pj////////gAAAAAAAAAOD/////AAAAAAD8Aebn+fH//////z8AAAAAAAAAAOD///9/AAAAAAD8AGT8//H//////xpgAAAAAAAAAMD///8/AAAAAAD8AMT8//H/////fzggAAAAAAAAAID///8fAAAAAABwdAD8/////////zE4AAAAAAAAAID///8fAAAAAACwfwBD/////////zA/AAAAAAAAAAD+//8PAAAAAAD4fwAA/////////wAHAAAAAAAAAAD8//8DAAAAAAD8/2OA/////////4EAAAAAAAAAAADo//8DAAAAAAD8/+///////////wEAAAAAAAAAAADo/wkCAAAAAAD+//////z//////wEAAAAAAAAAAADYfwACAAAAAID///8///n//////wEAAAAAAAAAAACgfwAWAAAAAMD///9//+H//////wAAAAAAAAAAAAAgfwAAAAAAAMD///9//jPg////fwAAAAAAAAAAAAAAfgAAAAAAAOD//////H/A////PwEAAAAAAAAAAAAAfAAIAAAAAOD//////f/A/+f/BwAAAAAAAAAAAAAAfDBwAAAAAOD/////+X8A/sN/AAAAAAAAAAAAAAAA+DgAAwAAAOD/////+T8A/oB/AwAAAAAAAAAAAAAA4B8AAAAAAOD/////8x8AfoB/AAMAAAAAAAAAAAAAgPwAAAAAAOD/////8wcAPoD+AAEAAAAAAAAAAAAAAPgBAAAAAOD/////7wEAHAD+AQEAAAAAAAAAAAAAAMAAAAAAAOD/////PwAAHAD8AQQAAAAAAAAAAAAAAICAAgAAAMD/////HwMAGADgAAoAAAAAAAAAAAAAAADBfgAAAID//////wMAGABAAAAAAAAAAAAAAAAAAADy/wAAAID//////wEAIAAGAAwAAAAAAAAAAAAAAADw/wEAAAD//////wEAIAAIAAgAAAAAAAAAAAAAAADw/x8AAAD8+P///wAAAAAZYAAAAAAAAAAAAAAAAADg/z8AAAAAwP///wAAAAAbMAAAAAAAAAAAAAAAAADw/z8AAAAAwP//fwAAAAAWfAAAAAAAAAAAAAAAAAD4/38AAAAAwP//HwAAAAAcficAAAAAAAAAAAAAAAD8//8BAAAAwP//DwAAAAAYPiABAAAAAAAAAAAAAAD8//8DAAAAwP//BwAAAAA4vgEaAAAAAAAAAAAAAAD8//8/AAAAgP//BwAAAABwEBL+AAAAAAAAAAAAAAD8////AAAAAP//AwAAAABgAADwAQAAAAAAAAAAAAD8////AQAAAP//AwAAAADABADyAwEAAAAAAAAAAAD4////AQAAAP7/AwAAAAAAHADwBgQAAAAAAAAAAADw////AAAAAP7/BwAAAAAAAAQADAAAAAAAAAAAAADw//9/AAAAAP7/BwAAAAAAAAAAAAAAAAAAAAAAAADg//9/AAAAAP7/BwAAAAAAAICHAAAAAAAAAAAAAADg//8/AAAAAP//BwEAAAAAANDHAAAAAAAAAAAAAADA//8/AAAAAP//hwMAAAAAAPjHAQAAAAAAAAAAAAAA//8/AAAAAP//4QEAAAAAAPzfAQAAAAAAAAAAAAAA/v8/AAAAAP//4AEAAAAAAP7/AwAAAAAAAAAAAAAA/v8fAAAAAP5/wAAAAAAAgP//ByAAAAAAAAAAAAAA/v8fAAAAAP7/4AAAAAAA4P//D0AAAAAAAAAAAAAA/v8HAAAAAPz/4AAAAAAA8P//HwAAAAAAAAAAAAAA/v8AAAAAAPx/YAAAAAAA8P//PwAAAAAAAAAAAAAA/v8AAAAAAPw/AAAAAAAA8P//PwAAAAAAAAAAAAAA/v8AAAAAAPw/AAAAAAAA8P//PwAAAAAAAAAAAAAA/38AAAAAAPgfAAAAAAAA4P//PwAAAAAAAAAAAAAA/z8AAAAAAPAPAAAAAAAA4P//PwAAAAAAAAAAAAAA/x8AAAAAAPAHAAAAAAAA4B/+PwAAAAAAAAAAAAAA/w8AAAAAAPABAAAAAAAA4Af0HwAAAAAAAAAAAAAA/wMAAAAAAAAAAAAAAAAAAADwDwAIAAAAAAAAAACA/wMAAAAAAAAAAAAAAAAAAADgDwAQAAAAAAAAAACA/wEAAAAAAAAAAAAAAAAAAADAAgBwAAAAAAAAAACAfwAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAACAHwAAAAAAAAAAAAAAAAAAAAAABgAQAAAAAAAAAACAHwAAAAAAAAAAAAAAAAAAAAAABgAMAAAAAAAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAADABwAAAAAAAAAAAAAAAAAAAAAAAIADAAAAAAAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAgwEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAADwAAAR4Pv4HAAAAAAAAAAAAAAAACAAAAAAAAAAA4P8/4P//////BwAAAAAAAAAAAAAAPwAAAAAAAADg//8//P///////wMAAAAAAAAAAACAewAAAADI/v////8///////////8BAAAAAAAAABAAeAAAAID///////////////////8DAAAAAAAe4P//fwAAAMD//////////////////38AAADA////////BwAAAPz//////////////////x8AAEDz//////8/AAAA8P///////////////////x8AABj///////8PAIAH/////////////////////38AAADA//////8/gPAD4P///////////////////wcAAAD+////////P4Dx/////////////////////w8AAAD8//////////////////////////////////8A/wMA/v//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////";

const DOT_VERTEX = `
attribute vec4 dot_;
uniform vec2 view;
uniform float ratio;
varying float tint;
varying float size;
void main() {
  gl_Position = vec4(dot_.x / view.x * 2. - 1., 1. - dot_.y / view.y * 2., 0., 1.);
  size = dot_.z * ratio + 1.;
  gl_PointSize = size;
  tint = dot_.w;
}`;
const DOT_FRAGMENT = `
precision mediump float;
varying float tint;
varying float size;
void main() {
  float reach = length(gl_PointCoord - .5) * size;
  float alpha = 1. - smoothstep(size * .5 - 1., size * .5, reach);
  vec3 yellow = vec3(1., .882, .29);
  vec3 color = tint < 1.
    ? mix(vec3(1.), yellow, tint)
    : mix(yellow, vec3(.663, .765, 1.), tint - 1.);
  gl_FragColor = vec4(color * alpha, alpha);
}`;
const LINE_VERTEX = `
attribute vec2 end;
uniform vec2 view;
void main() {
  gl_Position = vec4(end.x / view.x * 2. - 1., 1. - end.y / view.y * 2., 0., 1.);
}`;
const LINE_FRAGMENT = `
precision mediump float;
uniform float strength;
void main() {
  gl_FragColor = vec4(strength);
}`;

function clamp(value, low = 0, high = 1) {
  return Math.min(high, Math.max(low, value));
}

function smooth(value) {
  const amount = clamp(value);
  return amount * amount * (3 - 2 * amount);
}

function onSphere(latitude, longitude) {
  const up = (latitude * Math.PI) / 180;
  const around = (longitude * Math.PI) / 180;
  return [Math.cos(up) * Math.sin(around), -Math.sin(up), Math.cos(up) * Math.cos(around)];
}

// A seeded generator keeps the agent graph the same on every visit.
function randomFrom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/*
 * Give every dot a target. Both shapes are sorted into columns, so neighbors stay
 * neighbors and one shape peels away into the next. Spare dots hide behind others.
 */
function pack(points, count, options = {}) {
  const used = points.slice(0, count).map((point, index) => ({ point, index }));
  const columnCount = Math.max(1, Math.round(Math.sqrt(used.length / 2)));
  used.sort((first, second) => first.point[0] - second.point[0]);
  const ordered = [];
  for (let column = 0; column < columnCount; column++) {
    const from = Math.floor((column * used.length) / columnCount);
    const to = Math.floor(((column + 1) * used.length) / columnCount);
    ordered.push(...used.slice(from, to).sort((a, b) => a.point[1] - b.point[1]));
  }

  const targets = new Float32Array(count * STRIDE);
  const dotOfPoint = new Int32Array(used.length);
  for (let dot = 0; dot < count; dot++) {
    const rank = Math.floor((dot * ordered.length) / count);
    const { point, index } = ordered[rank];
    const first = dot === Math.ceil((rank * count) / ordered.length);
    targets.set(point, dot * STRIDE);
    if (first) dotOfPoint[index] = dot;
    else targets[dot * STRIDE + 3] = 0;
  }
  return { targets, dotOfPoint, reachX: 1, reachY: 1, ...options };
}

function rasterize(lines, fontWeight = 800) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = RASTER_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  for (const { text, baseline, size } of lines) {
    context.font = `${fontWeight} ${size}px "Funnel Display", sans-serif`;
    const fit = Math.min(1, (RASTER_SIZE * 0.98) / context.measureText(text).width);
    context.font = `${fontWeight} ${size * fit}px "Funnel Display", sans-serif`;
    context.fillText(text, RASTER_SIZE / 2, baseline);
  }
  return context.getImageData(0, 0, RASTER_SIZE, RASTER_SIZE).data;
}

function fillWithDots(pixels, spacing, offset = 0) {
  const points = [];
  const rowHeight = spacing * 0.866;
  for (let row = 0, y = offset; y < RASTER_SIZE; row++, y += rowHeight) {
    const start = offset + (row % 2) * spacing * 0.5;
    for (let x = start; x < RASTER_SIZE; x += spacing) {
      if (pixels[(Math.floor(y) * RASTER_SIZE + Math.floor(x)) * 4 + 3] > 127) points.push([x, y]);
    }
  }
  return points;
}

function letteringShape(lines, count, { spacing = 10, colorAt = () => WHITE, ...options } = {}) {
  const pixels = rasterize(lines);
  let step = spacing;
  let filled = fillWithDots(pixels, step);
  while (filled.length > count) filled = fillWithDots(pixels, (step *= 1.06));
  return pack(toUnitBox(filled, step, colorAt), count, options);
}

function toUnitBox(filled, step, colorAt = () => WHITE) {
  return filled.map(([x, y]) => [
    (x / RASTER_SIZE - 0.5) * 2,
    (y / RASTER_SIZE - 0.5) * 2,
    0,
    (step / RASTER_SIZE) * 1.86,
    colorAt(x / RASTER_SIZE, y / RASTER_SIZE),
    x / RASTER_SIZE,
  ]);
}

// Search for the spacing that fills the number with exactly one dot per application.
function exactLetteringShape(lines, total, count, options) {
  const pixels = rasterize(lines);
  let closest = null;
  for (let step = 7; step < 13; step += 0.02) {
    for (const offset of [0, step * 0.25, step * 0.5]) {
      const filled = fillWithDots(pixels, step, offset);
      if (filled.length < total) continue;
      if (!closest || filled.length < closest.filled.length) closest = { filled, step };
      if (filled.length === total) break;
    }
    if (closest?.filled.length === total) break;
  }
  return pack(toUnitBox(closest.filled.slice(0, total), closest.step), count, options);
}

function portraitShape(image, count) {
  const size = 360;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size).data;
  const columns = Math.sqrt(count / 0.92);
  const points = [];
  for (let row = 0; row < columns / 0.866; row++) {
    for (let column = 0; column < columns; column++) {
      const u = (column + (row % 2) * 0.5) / columns;
      const v = (row * 0.866) / columns;
      if (u >= 1 || v >= 1) continue;
      const pixel = (Math.floor(v * size) * size + Math.floor(u * size)) * 4;
      const brightness =
        (pixels[pixel] * 0.34 + pixels[pixel + 1] * 0.5 + pixels[pixel + 2] * 0.16) / 255;
      const light = clamp((brightness * 1.04 - 0.5) * 1.12 + 0.5);
      const fromCenter = Math.hypot(u - 0.5, v - 0.5) * 2;
      const edge = 1 - clamp((fromCenter - 0.86) / 0.2);
      if (edge <= 0) continue;
      // The sky behind Adam is brighter than his face, so hold it back.
      const fromFace = Math.hypot((u - 0.5) / 0.3, (v - 0.56) / 0.42);
      const focus = 1 - 0.5 * clamp((fromFace - 0.85) / 0.35);
      const dotSize = (Math.pow(clamp((light - 0.07) / 0.8), 0.85) * 2.05 * edge * focus) / columns;
      if (dotSize < 0.0025) continue;
      points.push([(u - 0.5) * 2.1, (v - 0.5) * 2.1, (light - 0.5) * 0.18, dotSize, WHITE, u]);
    }
  }
  return pack(points, count, { turn: "sway" });
}

function agentShape(sessionCount, fileCount, count) {
  const random = randomFrom(7);
  const sessions = [{ x: 0, y: 0, z: 0, angle: 0, depth: 0 }];
  const links = [];
  while (sessions.length < sessionCount) {
    const parentIndex = Math.floor(Math.pow(random(), 0.7) * sessions.length);
    const parent = sessions[parentIndex];
    const angle = parent.depth ? parent.angle + (random() - 0.5) * 2.6 : random() * FULL_TURN;
    const reach = 0.088 + random() * 0.03;
    const x = parent.x + Math.cos(angle) * reach;
    const y = parent.y + Math.sin(angle) * reach;
    const z = parent.z + (random() - 0.5) * 0.16;
    const crowded = sessions.some((other) => Math.hypot(other.x - x, other.y - y) < 0.083);
    if (Math.hypot(x, y) > 0.95 || crowded) continue;
    links.push([parentIndex, sessions.length]);
    sessions.push({ x, y, z, angle, depth: parent.depth + 1 });
  }
  const deepest = Math.max(...sessions.map((session) => session.depth));
  const points = sessions.map(({ x, y, z, depth }) => [x, y, z, 0.027, YELLOW, depth / deepest]);
  for (let file = 0; file < fileCount; file++) {
    const session = sessions[file % sessionCount];
    const ring = Math.floor(file / sessionCount) + 1;
    const angle = ring * GOLDEN_ANGLE + (file % sessionCount);
    const reach = 0.0095 + 0.0098 * Math.sqrt(ring);
    points.push([
      session.x + Math.cos(angle) * reach,
      session.y + Math.sin(angle) * reach,
      session.z + (random() - 0.5) * 0.05,
      0.0092,
      WHITE,
      session.depth / deepest,
    ]);
  }
  return pack(points, count, { turn: "sway", links });
}

function discShape(groups, count) {
  const total = groups.reduce((sum, group) => sum + group, 0);
  const colors = [YELLOW, PALE, WHITE, WHITE];
  const points = [];
  groups.forEach((size, group) => {
    for (let dot = 0; dot < size; dot++) {
      const index = points.length;
      const reach = Math.sqrt((index + 0.5) / total);
      const angle = index * GOLDEN_ANGLE;
      points.push([
        Math.cos(angle) * reach * 0.98,
        Math.sin(angle) * reach * 0.98,
        0,
        1.49 / Math.sqrt(total),
        colors[group],
        reach,
      ]);
    }
  });
  return pack(points, count);
}

function globeShape(count) {
  const mask = Uint8Array.from(atob(LAND_MASK), (character) => character.charCodeAt(0));
  const total = Math.min(count * 2.35, 46000);
  const spacing = 1.27 * Math.sqrt(44650 / total);
  const points = [];
  for (let index = 0; index < total; index++) {
    const latitude = (Math.asin(1 - (2 * (index + 0.5)) / total) * 180) / Math.PI;
    const longitude = (((index * GOLDEN_ANGLE) % FULL_TURN) / FULL_TURN) * 360 - 180;
    const bit =
      Math.min(119, Math.floor((90 - latitude) / 1.5)) * 240 + Math.floor((longitude + 180) / 1.5);
    if (!((mask[bit >> 3] >> (bit & 7)) & 1)) continue;
    const [x, y, z] = onSphere(latitude, longitude);
    const visited = PLACES.some(({ at }) => at[0] * x + at[1] * y + at[2] * z > 0.9965);
    points.push([
      x * 0.98,
      y * 0.98,
      z * 0.98,
      spacing * (visited ? 0.0145 : 0.0105),
      visited ? YELLOW : WHITE,
      (1 - y) / 2,
    ]);
  }
  return pack(points, count, { turn: "globe", reachX: 1.08 });
}

function linesFor(text) {
  const words = text.split(/\s+/);
  if (text.length < 8 || words.length < 2) return [{ text, baseline: 540, size: 300 }];
  const middle = Math.ceil(words.length / 2);
  return [
    { text: words.slice(0, middle).join(" "), baseline: 420, size: 290 },
    { text: words.slice(middle).join(" "), baseline: 710, size: 290 },
  ];
}

function buildProgram(gl, vertexSource, fragmentSource) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
}

function initDots() {
  const root = document.documentElement;
  const layer = document.querySelector(".dots-layer");
  const canvas = layer?.querySelector("canvas");
  const portrait = document.querySelector(".hero .slot img");
  const gl = canvas?.getContext("webgl", { antialias: false, failIfMajorPerformanceCaveat: true });
  if (!gl) {
    root.classList.add("no-dots");
    return;
  }

  const stages = [...document.querySelectorAll("[data-shape]")].map((element) => ({
    element,
    slot: element.querySelector(".slot"),
    copy: element.querySelector(".copy"),
    name: element.dataset.shape,
    counts: (element.dataset.dots ?? "").split(" ").map(Number),
    wide: element.classList.contains("stage-wide"),
    afterSheet: element.previousElementSibling?.classList.contains("sheet"),
    afterWide: element.previousElementSibling?.classList.contains("stage-wide"),
  }));
  const sheets = [...document.querySelectorAll(".sheet")].map((element) => ({ element }));
  const titles = document.querySelector("#experience .titles");
  const labels = PLACES.map(({ name }) => {
    const label = document.createElement("span");
    label.className = "dots-label";
    label.textContent = name;
    layer.append(label);
    return label;
  });

  const count = Math.min(innerWidth, innerHeight) < 600 ? 7600 : 22000;
  const random = randomFrom(11);
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const speedX = new Float32Array(count);
  const speedY = new Float32Array(count);
  const sizes = new Float32Array(count);
  const tints = new Float32Array(count);
  const release = new Float32Array(count);
  const pull = Float32Array.from({ length: count }, () => 0.034 + random() * 0.016);
  const noise = Float32Array.from({ length: count }, () => random());
  const vertices = new Float32Array(count * 4);

  const shapes = new Map();
  let programs = null;
  let width = 0;
  let height = 0;
  let viewHeight = 0;
  let ratio = 1;
  let overscan = 0;
  let stage = null;
  let shape = null;
  let shapeTime = 0;
  let stageTime = 0;
  let anchor = null;
  let clock = 0;
  let lastFrame = 0;
  let frameRequest = 0;
  let titlesPlayed = false;
  let written = "";
  const pointer = { x: 0, y: 0, tiltX: 0, tiltY: 0, movedAt: -Infinity, active: false };
  const tilt = { x: 0, y: 0 };
  const spin = { angle: 0, speed: 0, dragging: false };
  let ripple = null;

  function countsOf(name) {
    return stages.find((candidate) => candidate.name === name).counts;
  }

  const builders = {
    portrait: () => portraitShape(portrait, count),
    engineer: () => titleShape("I"),
    engineerTwo: () => titleShape("II"),
    senior: () =>
      letteringShape(
        [
          { text: "Senior", baseline: 470, size: 300 },
          { text: "Engineer", baseline: 690, size: 210 },
        ],
        count,
        { spacing: letterSpacing(), colorAt: (u, v) => (v < 0.545 ? YELLOW : WHITE), reachY: 0.62 },
      ),
    money: () =>
      exactLetteringShape(
        [{ text: "$119.6M", baseline: 530, size: 300 }],
        countsOf("money")[0],
        count,
        { reachY: 0.3 },
      ),
    agents: () => agentShape(...countsOf("agents"), count),
    github: () => discShape(countsOf("github"), count),
    globe: () => globeShape(count),
    at: () =>
      letteringShape([{ text: "@", baseline: 720, size: 1000 }], count, {
        spacing: letterSpacing() * 1.1,
      }),
  };

  // Below about 3.6 pixels apart, letters blur into a gray wash.
  function letterSpacing() {
    const radius = Math.min(width * (STACKED_LAYOUT.matches ? 0.45 : 0.25), viewHeight * 0.42);
    return Math.max(10, (3.6 * RASTER_SIZE) / 2 / radius);
  }

  function titleShape(level) {
    return letteringShape(
      [
        { text: "Engineer", baseline: 430, size: 210 },
        { text: level, baseline: 690, size: 300 },
      ],
      count,
      { spacing: letterSpacing(), reachY: 0.62 },
    );
  }

  function shapeNamed(name) {
    if (!shapes.has(name)) shapes.set(name, builders[name]());
    return shapes.get(name);
  }

  function buildAhead() {
    const missing = Object.keys(builders).find((name) => !shapes.has(name));
    if (!missing) return;
    const whenIdle = window.requestIdleCallback ?? ((callback) => setTimeout(callback, 60));
    whenIdle(() => {
      shapeNamed(missing);
      buildAhead();
    });
  }

  function setUpDrawing() {
    const dots = buildProgram(gl, DOT_VERTEX, DOT_FRAGMENT);
    const lines = buildProgram(gl, LINE_VERTEX, LINE_FRAGMENT);
    programs = {
      dots,
      lines,
      dot: gl.getAttribLocation(dots, "dot_"),
      end: gl.getAttribLocation(lines, "end"),
      dotView: gl.getUniformLocation(dots, "view"),
      ratio: gl.getUniformLocation(dots, "ratio"),
      lineView: gl.getUniformLocation(lines, "view"),
      strength: gl.getUniformLocation(lines, "strength"),
      dotBuffer: gl.createBuffer(),
      lineBuffer: gl.createBuffer(),
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  function pageOffset(element) {
    return element.getBoundingClientRect().top + scrollY;
  }

  /* Measure once per layout change so frames never have to read the page. */
  function measure() {
    const stacked = STACKED_LAYOUT.matches;
    const nextWidth = root.clientWidth;
    viewHeight = innerHeight;
    // The layer scrolls with the page on phones, so it needs spare room above and below.
    overscan = stacked ? 220 : 0;
    layer.style.position = stacked ? "absolute" : "";
    layer.style.height = stacked ? `calc(100lvh + ${overscan * 2}px)` : "";
    if (!stacked) layer.style.transform = "";
    const nextHeight = canvas.clientHeight;
    const nextRatio = Math.min(devicePixelRatio || 1, 2);
    if (nextWidth !== width || nextHeight !== height || nextRatio !== ratio) {
      if (width && Math.abs(nextWidth - width) > 80) {
        for (const name of ["engineer", "engineerTwo", "senior", "at"]) shapes.delete(name);
      }
      width = nextWidth;
      height = nextHeight;
      ratio = nextRatio;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }

    for (const item of stages) {
      const slotBounds = item.slot.getBoundingClientRect();
      item.top = pageOffset(item.element);
      item.height = item.element.offsetHeight;
      item.centerX = slotBounds.left + slotBounds.width / 2;
      item.slotWidth = slotBounds.width;
      item.slotHeight = slotBounds.height;
      if (item.name === "at" && stacked) {
        item.slotHeight = parseFloat(getComputedStyle(item.slot).paddingTop);
      }
      item.slotTop = slotBounds.top + scrollY;
      item.copyHeight = item.copy.offsetHeight;
      item.slotInCopy = slotBounds.top - item.copy.getBoundingClientRect().top;
    }
    for (const sheet of sheets) {
      sheet.top = pageOffset(sheet.element);
      sheet.bottom = sheet.top + sheet.element.offsetHeight;
    }
    wake();
  }

  function stageAt(position) {
    const stacked = STACKED_LAYOUT.matches;
    let current = stages[0];
    for (const item of stages) {
      let line = stacked ? 0.72 : 0.55;
      if (!stacked && item.afterSheet) line = 0.42;
      if ((stacked ? item.slotTop : item.top) < position + viewHeight * line) current = item;
    }
    return current;
  }

  // Where the shape sits on the canvas, and how big one unit is.
  function placement(item, position) {
    const stacked = STACKED_LAYOUT.matches;
    const room = 0.97;
    if (stacked) {
      return {
        x: item.centerX,
        y: item.slotTop + item.slotHeight / 2 - position + overscan,
        scale: room * Math.min(item.slotWidth / 2 / shape.reachX, item.slotHeight / 2 / shape.reachY),
      };
    }

    if (item.wide) {
      const stuck = clamp(position, item.top, item.top + item.height - item.copyHeight);
      return {
        x: item.centerX,
        y: stuck - position + item.slotInCopy + item.slotHeight / 2,
        scale: room * Math.min(item.slotWidth / 2 / shape.reachX, item.slotHeight / 2 / shape.reachY),
      };
    }

    const contact = item.name === "at";
    const roomBelow = contact ? 0.35 : 0.43;
    // Rise with the copy when the section above uses the full width, and leave with the form.
    const rise = item.afterWide ? Math.max(0, item.top - position) : 0;
    const leave = contact ? Math.max(0, position - (item.top + item.height - viewHeight)) : 0;
    return {
      x: item.centerX,
      y: viewHeight * (contact ? 0.46 : 0.52) + rise - leave,
      scale: Math.min(item.slotWidth / 2 / shape.reachX, (viewHeight * roomBelow) / shape.reachY),
    };
  }

  function shapeNameNow() {
    if (stage.name === "at" && written) return "written";
    if (stage.name !== "senior" || titlesPlayed || STILL.matches) return stage.name;
    const step = Math.floor((clock - stageTime) / TITLE_SECONDS);
    if (step >= 2) titlesPlayed = true;
    return ["engineer", "engineerTwo", "senior"][Math.min(step, 2)];
  }

  function changeShape(next, position) {
    const before = anchor;
    shape = next;
    shapeTime = clock;
    const after = placement(stage, position);
    if (before) {
      // Dots are stored relative to their shape, so carry them over to the new center.
      const shiftX = before.x - after.x;
      const shiftY = before.y - after.y + (position - before.position) * (before.scrolls ? -1 : 0);
      for (let dot = 0; dot < count; dot++) {
        x[dot] += shiftX;
        y[dot] += shiftY;
      }
    }
    for (let dot = 0; dot < count; dot++) {
      release[dot] = shape.targets[dot * STRIDE + 5] * 0.5 + noise[dot] * 0.1;
    }
  }

  function scatterAcrossPage(center) {
    // Start as a plain grid over the whole screen, then gather into the portrait.
    const columns = Math.round(Math.sqrt(count / 2));
    const rows = Math.ceil(count / columns);
    for (let dot = 0; dot < count; dot++) {
      const column = Math.floor(dot / rows);
      x[dot] = ((column + 0.5) / columns) * width - center.x;
      y[dot] = (((dot % rows) + 0.5) / rows) * height - center.y;
      sizes[dot] = dot % 5 ? 0 : 2.4;
    }
  }

  function rotation() {
    const age = clock - shapeTime;
    if (shape.turn === "globe") {
      const travel = smooth((age - 0.5) / (IDLE_SECONDS - 0.7));
      const angle = STILL.matches ? GLOBE_TO : GLOBE_FROM + (GLOBE_TO - GLOBE_FROM) * travel;
      return { y: angle + spin.angle + tilt.x * 0.2, x: -0.12 + tilt.y * 0.15 };
    }

    if (shape.turn === "sway" && !STILL.matches) {
      const fade = 1 - smooth((age - 2.4) / (IDLE_SECONDS - 2.4));
      return { y: Math.sin(age * 1.25) * 0.16 * fade + tilt.x * 0.4, x: tilt.y * 0.22 };
    }

    return { y: tilt.x * 0.16, x: tilt.y * 0.14 };
  }

  function placeLabels(turn, center) {
    const showing = shape.turn === "globe";
    PLACES.forEach(({ at, labelLeft }, index) => {
      const label = labels[index];
      if (!showing) {
        label.style.opacity = 0;
        return;
      }

      const acrossX = at[0] * Math.cos(turn.y) + at[2] * Math.sin(turn.y);
      const acrossZ = at[2] * Math.cos(turn.y) - at[0] * Math.sin(turn.y);
      const depth = acrossZ * Math.cos(turn.x) + at[1] * Math.sin(turn.x);
      const down = at[1] * Math.cos(turn.x) - acrossZ * Math.sin(turn.x);
      const lens = 1 / (1 - depth * 0.16);
      const dotX = center.x + acrossX * center.scale * lens;
      const dotY = center.y + down * center.scale * lens;
      const labelWidth = (label.widthCache ??= label.offsetWidth);
      const left = labelLeft ? dotX - labelWidth - 14 : dotX + 14;
      const settled = clock - shapeTime > 0.7 || STILL.matches;
      label.style.opacity = settled && depth > 0.16 ? 1 : 0;
      label.style.transform =
        `translate(${clamp(left, 8, width - labelWidth - 8)}px, ${dotY}px) translateY(-50%)`;
    });
  }

  function drawFrame(center) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const strength = STILL.matches ? 0.34 : 0.34 * smooth((clock - shapeTime - 0.7) / 0.8);
    if (shape.links && strength > 0) {
      const ends = new Float32Array(shape.links.length * 4);
      shape.links.forEach((pair, link) =>
        pair.forEach((session, end) => {
          const dot = shape.dotOfPoint[session];
          ends[link * 4 + end * 2] = center.x + x[dot];
          ends[link * 4 + end * 2 + 1] = center.y + y[dot];
        }),
      );
      gl.useProgram(programs.lines);
      gl.uniform2f(programs.lineView, width, height);
      gl.uniform1f(programs.strength, strength);
      gl.bindBuffer(gl.ARRAY_BUFFER, programs.lineBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, ends, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(programs.end);
      gl.vertexAttribPointer(programs.end, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, shape.links.length * 2);
    }

    gl.useProgram(programs.dots);
    gl.uniform2f(programs.dotView, width, height);
    gl.uniform1f(programs.ratio, ratio);
    gl.bindBuffer(gl.ARRAY_BUFFER, programs.dotBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(programs.dot);
    gl.vertexAttribPointer(programs.dot, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  /* Move every dot one step and return how fast the quickest one is still going. */
  function moveDots(center, turn, step, pushing) {
    const still = STILL.matches;
    const { targets } = shape;
    const globe = shape.turn === "globe";
    const age = clock - shapeTime;
    const cosY = Math.cos(turn.y);
    const sinY = Math.sin(turn.y);
    const cosX = Math.cos(turn.x);
    const sinX = Math.sin(turn.x);
    const drag = Math.pow(0.765, step);
    const ease = 1 - Math.pow(0.88, step);
    const reach = STACKED_LAYOUT.matches ? 74 : 120;
    const pointerX = pointer.x - center.x;
    const pointerY = pointer.y + overscan - center.y;
    const rippleFront = ripple ? (clock - ripple.time) * 900 : 0;
    let fastest = 0;

    for (let dot = 0; dot < count; dot++) {
      const at = dot * STRIDE;
      const pointX = targets[at];
      const pointY = targets[at + 1];
      const pointZ = targets[at + 2];
      const acrossX = pointX * cosY + pointZ * sinY;
      const acrossZ = pointZ * cosY - pointX * sinY;
      const down = pointY * cosX - acrossZ * sinX;
      const depth = acrossZ * cosX + pointY * sinX;
      const lens = 1 / (1 - depth * 0.16);
      let size = targets[at + 3] * center.scale * 1.12 * lens;
      if (globe) size *= depth < 0 ? 0.2 : 0.45 + 0.55 * Math.min(1, depth / 0.4);
      const targetX = acrossX * center.scale * lens;
      const targetY = down * center.scale * lens;

      if (still) {
        x[dot] = targetX;
        y[dot] = targetY;
        sizes[dot] = size;
        tints[dot] = targets[at + 4];
      } else if (age >= release[dot]) {
        const awayX = targetX - x[dot];
        const awayY = targetY - y[dot];
        const strength = pull[dot] * step;
        // The sideways share makes dots travel in arcs instead of straight lines.
        speedX[dot] += (awayX - awayY * 0.32) * strength;
        speedY[dot] += (awayY + awayX * 0.32) * strength;
        if (pushing) {
          const fromX = x[dot] - pointerX;
          const fromY = y[dot] - pointerY;
          const squared = fromX * fromX + fromY * fromY;
          if (squared < reach * reach) {
            const distance = Math.sqrt(squared) || 1;
            const near = 1 - distance / reach;
            const push = strength * 46 * near * near;
            speedX[dot] += (fromX / distance) * push;
            speedY[dot] += (fromY / distance) * push;
            size *= 1 + near * 0.35;
          }
        }
        if (ripple) {
          const fromX = x[dot] - ripple.x;
          const fromY = y[dot] - ripple.y;
          const distance = Math.sqrt(fromX * fromX + fromY * fromY) || 1;
          const wave = 1 - Math.abs(distance - rippleFront) / 70;
          if (wave > 0) {
            const push = (wave * 4.2 * step) / (1 + distance / 260);
            speedX[dot] += (fromX / distance) * push;
            speedY[dot] += (fromY / distance) * push;
          }
        }
        speedX[dot] *= drag;
        speedY[dot] *= drag;
        x[dot] += speedX[dot] * step;
        y[dot] += speedY[dot] * step;
        const grow = size - sizes[dot];
        sizes[dot] += grow * ease;
        tints[dot] += (targets[at + 4] - tints[dot]) * ease;
        const energy = Math.abs(speedX[dot]) + Math.abs(speedY[dot]) + Math.abs(grow);
        if (energy > fastest) fastest = energy;
      } else {
        fastest = 1;
      }

      const vertex = dot * 4;
      vertices[vertex] = center.x + x[dot];
      vertices[vertex + 1] = center.y + y[dot];
      vertices[vertex + 2] = sizes[dot] < 0.15 ? -1 : sizes[dot];
      vertices[vertex + 3] = tints[dot];
    }
    return fastest;
  }

  function frame(now) {
    frameRequest = 0;
    if (!programs) return;
    const elapsed = Math.min(0.042, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now;
    clock += elapsed;
    const position = scrollY;
    const stacked = STACKED_LAYOUT.matches;
    if (stacked) layer.style.transform = `translateY(${position - overscan}px)`;

    const nextStage = stageAt(position);
    if (nextStage !== stage) {
      stage = nextStage;
      stageTime = clock;
      spin.angle = spin.speed = 0;
    }
    const name = shapeNameNow();
    const nextShape = shapeNamed(name);
    if (nextShape !== shape) changeShape(nextShape, position);
    const titleStep = { engineer: "2", engineerTwo: "1" }[name] ?? "0";
    if (titles.dataset.current !== titleStep) titles.dataset.current = titleStep;

    const center = placement(stage, position);
    anchor = { x: center.x, y: center.y, position, scrolls: stacked || stage.wide };
    const covered = sheets.some(
      ({ top, bottom }) => top <= position && bottom >= position + viewHeight,
    );
    if (covered) return;

    const step = elapsed * 60;
    const pushing = pointer.active && now - pointer.movedAt < 1000;
    if (!STILL.matches) {
      tilt.x += (pointer.tiltX - tilt.x) * 0.06 * step;
      tilt.y += (pointer.tiltY - tilt.y) * 0.06 * step;
    }
    if (!spin.dragging) {
      spin.angle += spin.speed * step;
      spin.speed *= Math.pow(0.95, step);
    }
    if (ripple && clock - ripple.time > 1.1) ripple = null;

    const turn = rotation();
    const fastest = moveDots(center, turn, step, pushing);
    drawFrame(center);
    placeLabels(turn, center);

    if (STILL.matches) return;
    const age = clock - shapeTime;
    const moving =
      fastest > 0.03 ||
      pushing ||
      ripple ||
      age < 1.8 ||
      (shape.turn && age < IDLE_SECONDS) ||
      Math.abs(spin.speed) > 0.0005 ||
      Math.abs(pointer.tiltX - tilt.x) + Math.abs(pointer.tiltY - tilt.y) > 0.002 ||
      name === "engineer" ||
      name === "engineerTwo";
    if (moving) wake();
  }

  function wake() {
    if (frameRequest || !programs || document.hidden || gl.isContextLost()) return;
    frameRequest = requestAnimationFrame(frame);
  }

  function listen() {
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", measure);
    STACKED_LAYOUT.addEventListener("change", measure);
    STILL.addEventListener("change", wake);
    document.addEventListener("visibilitychange", wake);
    new ResizeObserver(measure).observe(document.querySelector("main"));

    addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") return;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.tiltX = event.clientX / width - 0.5;
        pointer.tiltY = event.clientY / viewHeight - 0.5;
        pointer.movedAt = performance.now();
        pointer.active = true;
        wake();
      },
      { passive: true },
    );
    document.addEventListener("pointerleave", () => {
      pointer.active = false;
      pointer.tiltX = pointer.tiltY = 0;
      wake();
    });

    for (const { slot, name } of stages) {
      slot.addEventListener("click", (event) => {
        if (STILL.matches || !anchor || event.target.closest("form")) return;
        ripple = {
          x: event.clientX - anchor.x,
          y: event.clientY + overscan - anchor.y,
          time: clock,
        };
        wake();
      });
      if (name === "globe") listenForSpin(slot);
    }

    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      programs = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      setUpDrawing();
      wake();
    });
  }

  function listenForSpin(slot) {
    let last = null;
    slot.addEventListener("pointerdown", (event) => {
      last = event.clientX;
      spin.dragging = true;
      spin.speed = 0;
      slot.setPointerCapture(event.pointerId);
    });
    slot.addEventListener("pointermove", (event) => {
      if (last === null) return;
      const turned = (event.clientX - last) / (slot.clientWidth * 0.42);
      last = event.clientX;
      spin.angle += turned;
      spin.speed = turned;
      wake();
    });
    for (const type of ["pointerup", "pointercancel"]) {
      slot.addEventListener(type, () => {
        last = null;
        spin.dragging = false;
        wake();
      });
    }
  }

  function listenForWriting() {
    const form = document.querySelector(".writer");
    const input = form.querySelector("input");
    let timer = 0;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      input.blur();
    });
    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        written = input.value.trim();
        if (written) {
          const lettering = letteringShape(linesFor(written), count, { spacing: letterSpacing() });
          shapes.set("written", lettering);
        }
        wake();
      }, 220);
    });
    form.hidden = false;
  }

  // Lettering needs the display font, but a blocked font should not blank the page.
  const font = document.fonts.load('800 80px "Funnel Display"').catch(() => {});
  Promise.all([portrait.decode(), font])
    .then(() => {
      setUpDrawing();
      listenForWriting();
      measure();
      stage = stageAt(scrollY);
      shape = shapeNamed(stage.name);
      titlesPlayed = stage.name !== "portrait";
      scatterAcrossPage(placement(stage, scrollY));
      shape = null;
      listen();
      wake();
      buildAhead();
    })
    .catch(() => root.classList.add("no-dots"));
}

initDots();
