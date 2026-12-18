"use strict";

const GRID = 512;
const BYTES_PER_PIXEL = 4;
const TEXTURE_BYTES = GRID * GRID * BYTES_PER_PIXEL;
const VIEW_RULE_OUTPUT = 4;
const FORMAT_VERSION = "ca-machines-gpu-state-v1";

const canvas = document.getElementById("field") as HTMLCanvasElement;
const backendLabel = document.getElementById("backendLabel");
const modelSelect = document.getElementById("modelSelect") as HTMLSelectElement;
const matrixSelect = document.getElementById("matrixSelect") as HTMLSelectElement;
const toggleRun = document.getElementById("toggleRun");
const stepOnce = document.getElementById("stepOnce");
const seedRule = document.getElementById("seedRule");
const clearMatrix = document.getElementById("clearMatrix") as HTMLButtonElement;
const randomMatrix = document.getElementById("randomMatrix") as HTMLButtonElement;
const saveState = document.getElementById("saveState");
const loadState = document.getElementById("loadState");
const loadStateInput = document.getElementById("loadStateInput") as HTMLInputElement;
const speed = document.getElementById("speed") as HTMLInputElement;
const rates = [0.25, 0.5, 1, 2, 3, 4, 5, 8, 12, 20, 30, 40, 50, 60, 75, 100];
speed.max = String(rates.length - 1);
const brushRadius = document.getElementById("brushRadius") as HTMLInputElement;
const speedLabel = document.getElementById("speedLabel");
const brushLabel = document.getElementById("brushLabel");
const generationLabel = document.getElementById("generation");
const fpsLabel = document.getElementById("fps");
const surviveInput = document.getElementById("surviveInput") as HTMLInputElement;
const birthInput = document.getElementById("birthInput") as HTMLInputElement;
const lifeRules = document.getElementById("lifeRules");
const statusLine = document.getElementById("statusLine");

const models = [
  { name: "Custom Life", file: "custom-life", rate: 2 },
  { name: "Primitive Diffusion", file: "primitive-diffusion", rate: 50 },
  { name: "Reversible Parity", file: "reversible-parity", rate: 8 },
  { name: "Greenberg-Hastings Waves", file: "waves", rate: 5 },
  { name: "Surface Tension", file: "surface-tension", rate: 1 },
  { name: "Banks Computer", file: "banks", rate: 4 },
  { name: "Heat Diffusion", file: "heat", rate: 12 },
  { name: "GM Gas", file: "gm-gas", rate: 100 },
  { name: "Dendrite Growth", file: "dendrites", rate: 100 }
];
const MODEL_NAMES = models.map(model => model.name);

let runner = null;
let requestId = 0;
let ready = false;
let nextStep = 0;
let running = true;
let pointerDown = false;
let generation = 0;
let frameCount = 0;
let fpsTime = performance.now();
let mode = 0;
let viewPlane = VIEW_RULE_OUTPUT;
let birthMask = parseRuleMask(birthInput.value);
let surviveMask = parseRuleMask(surviveInput.value);
let editSeed = 1;

const legendController = window.CAMachinesLegend.createLegendController({
  document,
  modelNames: MODEL_NAMES,
  getMode: () => mode,
  getLifeRules: () => ({
    survive: surviveInput.value,
    birth: birthInput.value
  }),
  elements: {
    button: document.getElementById("legendButton"),
    modal: document.getElementById("legendModal"),
    close: document.getElementById("legendClose"),
    title: document.getElementById("legendTitle"),
    subtitle: document.getElementById("legendSubtitle"),
    body: document.getElementById("legendBody")
  }
});

const webgpuComputeShader = `
struct Params {
  width: u32,
  height: u32,
  mode: u32,
  birthMask: u32,
  surviveMask: u32,
  viewPlane: u32,
  editMode: u32,
  editPlane: u32,
  mouseX: u32,
  mouseY: u32,
  brushRadius: u32,
  brushValue: u32,
  seed: u32,
  pad0: u32,
  pad1: u32,
  pad2: u32,
}

@group(0) @binding(0) var stateIn: texture_2d<f32>;
@group(0) @binding(1) var stateOut: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(2) var<uniform> params: Params;

fn wrapCoord(v: i32, size: u32) -> i32 {
  return (v + i32(size)) % i32(size);
}

fn loadState(x: i32, y: i32) -> vec4f {
  return textureLoad(stateIn, vec2i(wrapCoord(x, params.width), wrapCoord(y, params.height)), 0);
}

fn alive(v: f32) -> u32 {
  if (v > 0.5) {
    return 1u;
  }
  return 0u;
}

fn bitToFloat(v: u32) -> f32 {
  if (v == 0u) {
    return 0.0;
  }
  return 1.0;
}

fn quadPhase(v: f32) -> u32 {
  return min(u32(floor(v * 3.0 + 0.5)), 3u);
}

fn quadPhaseToFloat(v: u32) -> f32 {
  return f32(v) / 3.0;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= params.width || id.y >= params.height) {
    return;
  }

  let x = i32(id.x);
  let y = i32(id.y);
  let center = loadState(x, y);
  let north = loadState(x, y - 1);
  let south = loadState(x, y + 1);
  let west = loadState(x - 1, y);
  let east = loadState(x + 1, y);
  let nw = loadState(x - 1, y - 1);
  let ne = loadState(x + 1, y - 1);
  let sw = loadState(x - 1, y + 1);
  let se = loadState(x + 1, y + 1);

  if (params.mode == 1u) {
    let phase = alive(center.b);
    let neighborA = select(west.r, east.r, phase == 0u);
    let neighborB = select(west.g, east.g, phase == 0u);
    let collisionBits = (alive(south.g) & alive(east.g)) ^ alive(west.g) ^ alive(north.g) ^ alive(center.g);
    let moved = alive(center.g) ^ alive(neighborB);
    let nextA = select(center.r, neighborA, moved == 1u);
    textureStore(stateOut, vec2i(x, y), vec4f(nextA, bitToFloat(collisionBits), bitToFloat(1u - phase), center.a));
    return;
  }

  if (params.mode == 2u) {
    let parity = alive(center.r) ^ alive(north.r) ^ alive(south.r) ^ alive(west.r) ^ alive(east.r);
    let nextValue = alive(center.g) ^ parity;
    textureStore(stateOut, vec2i(x, y), vec4f(bitToFloat(nextValue), center.r, center.b, center.a));
    return;
  }

  if (params.mode == 3u) {
    let occupied = alive(center.r) | alive(center.g);
    let excitedNeighbors = alive(center.r) | alive(north.r) | alive(south.r) | alive(west.r) | alive(east.r);
    let nextActive = select(0u, excitedNeighbors, occupied == 0u);
    textureStore(stateOut, vec2i(x, y), vec4f(bitToFloat(nextActive), center.r, center.b, center.a));
    return;
  }

  if (params.mode == 4u) {
    let count =
      alive(center.r) + alive(north.r) + alive(south.r) + alive(west.r) + alive(east.r) +
      alive(nw.r) + alive(ne.r) + alive(sw.r) + alive(se.r);
    let nextValue = (count > 5u) || (count == 4u);
    textureStore(stateOut, vec2i(x, y), vec4f(select(0.0, 1.0, nextValue), center.g, center.b, center.a));
    return;
  }

  if (params.mode == 5u) {
    let n = alive(north.r) + alive(south.r) + alive(west.r) + alive(east.r);
    var nextValue = center.r;
    if (n == 2u && alive(east.r) != alive(west.r)) {
      nextValue = 0.0;
    } else if (n > 2u) {
      nextValue = 1.0;
    }
    textureStore(stateOut, vec2i(x, y), vec4f(nextValue, center.g, center.b, center.a));
    return;
  }

  if (params.mode == 6u) {
    // Average in byte space with explicit half-up rounding on both backends.
    let sum = 4u * u32(round(center.r * 255.0)) + u32(round(north.r * 255.0)) +
      u32(round(south.r * 255.0)) + u32(round(west.r * 255.0)) + u32(round(east.r * 255.0));
    let value = f32((sum + 4u) / 8u) / 255.0;
    textureStore(stateOut, vec2i(x, y), vec4f(value, center.g, center.b, center.a));
    return;
  }

  if (params.mode == 7u || params.mode == 8u) {
    let phase = quadPhase(center.b);
    // GM_GAS.Test uses j = row (y), k = column (x). Each block rotates as a unit.
    var cw = east;
    var ccw = south;
    var opp = se;
    if (phase == 1u) {
      cw = south;
      ccw = west;
      opp = sw;
    } else if (phase == 2u) {
      cw = north;
      ccw = east;
      opp = ne;
    } else if (phase == 3u) {
      cw = west;
      ccw = north;
      opp = nw;
    }
    let touchesSolid = (alive(center.a) | alive(cw.a) | alive(ccw.a) | alive(opp.a)) != 0u;
    let collision = (alive(center.r) == alive(opp.r)) &&
      (alive(cw.r) == alive(ccw.r)) && (alive(center.r) != alive(cw.r));
    let nextScatter = (alive(opp.g) & alive(ccw.g)) ^ alive(cw.g) ^ alive(center.g);
    let selector = alive(center.g) ^ alive(cw.g) ^ alive(ccw.g) ^ alive(opp.g);
    var nextA = select(cw.r, ccw.r, selector == 0u);
    var solid = center.a;
    if (params.mode == 8u) {
      // Dendrit.Test transfers mobile material to the solid at its current site.
      if (touchesSolid) {
        solid = max(center.r, center.a);
        nextA = 0.0;
      }
    } else if (touchesSolid || collision) {
      nextA = center.r;
    }

    textureStore(stateOut, vec2i(x, y), vec4f(nextA, bitToFloat(nextScatter), quadPhaseToFloat(3u - phase), solid));
    return;
  }

  let n =
    alive(nw.r) + alive(north.r) + alive(ne.r) +
    alive(west.r) + alive(east.r) +
    alive(sw.r) + alive(south.r) + alive(se.r);
  let bit = 1u << n;
  let live = alive(center.r) == 1u;
  var nextValue = (params.birthMask & bit) != 0u;
  if (live) {
    nextValue = (params.surviveMask & bit) != 0u;
  }
  textureStore(stateOut, vec2i(x, y), vec4f(select(0.0, 1.0, nextValue), center.g, center.b, center.a));
}
`;

const webgpuEditShader = `
struct Params {
  width: u32,
  height: u32,
  mode: u32,
  birthMask: u32,
  surviveMask: u32,
  viewPlane: u32,
  editMode: u32,
  editPlane: u32,
  mouseX: u32,
  mouseY: u32,
  brushRadius: u32,
  brushValue: u32,
  seed: u32,
  pad0: u32,
  pad1: u32,
  pad2: u32,
}

@group(0) @binding(0) var stateIn: texture_2d<f32>;
@group(0) @binding(1) var stateOut: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(2) var<uniform> params: Params;

fn hash(p: vec2u, seed: u32) -> f32 {
  var x = p.x * 1973u + p.y * 9277u + seed * 26699u + 911u;
  x = (x ^ (x >> 13u)) * 1274126177u;
  x = x ^ (x >> 16u);
  return f32(x & 16777215u) / 16777215.0;
}

fn setPlane(v: vec4f, plane: u32, value: f32) -> vec4f {
  var outValue = v;
  if (plane == 0u) {
    outValue.r = value;
  } else if (plane == 1u) {
    outValue.g = value;
  } else if (plane == 2u) {
    outValue.b = value;
  } else {
    outValue.a = value;
  }
  return outValue;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= params.width || id.y >= params.height) {
    return;
  }

  let xy = vec2i(i32(id.x), i32(id.y));
  let state = textureLoad(stateIn, xy, 0);
  var value = state;

  if (params.editMode == 1u) {
    value = setPlane(state, params.editPlane, 0.0);
  } else if (params.editMode == 2u) {
    let noise = select(0.0, 1.0, hash(id.xy, params.seed) > 0.5);
    value = setPlane(state, params.editPlane, noise);
  } else if (params.editMode == 3u) {
    let dx = i32(id.x) - i32(params.mouseX);
    let dy = i32(id.y) - i32(params.mouseY);
    let rr = i32(params.brushRadius) * i32(params.brushRadius);
    if (dx * dx + dy * dy <= rr) {
      value = setPlane(state, params.editPlane, f32(params.brushValue));
    }
  }

  textureStore(stateOut, xy, value);
}
`;

const webgpuRenderShader = `
struct Params {
  width: u32,
  height: u32,
  mode: u32,
  birthMask: u32,
  surviveMask: u32,
  viewPlane: u32,
  editMode: u32,
  editPlane: u32,
  mouseX: u32,
  mouseY: u32,
  brushRadius: u32,
  brushValue: u32,
  seed: u32,
  pad0: u32,
  pad1: u32,
  pad2: u32,
}

@group(0) @binding(0) var stateTex: texture_2d<f32>;
@group(0) @binding(1) var<uniform> params: Params;

struct VertexOut {
  @builtin(position) pos: vec4f,
}

@vertex
fn vs(@builtin(vertex_index) index: u32) -> VertexOut {
  var positions = array<vec2f, 3>(
    vec2f(-1.0, -1.0),
    vec2f(3.0, -1.0),
    vec2f(-1.0, 3.0)
  );
  var out: VertexOut;
  out.pos = vec4f(positions[index], 0.0, 1.0);
  return out;
}

fn planeValue(s: vec4f, plane: u32) -> f32 {
  if (plane == 0u) {
    return s.r;
  }
  if (plane == 1u) {
    return s.g;
  }
  if (plane == 2u) {
    return s.b;
  }
  return s.a;
}

fn matrixColor(s: vec4f, plane: u32) -> vec4f {
  let value = planeValue(s, plane);
  if (plane == 0u) {
    return vec4f(0.05 + value * 0.31, 0.06 + value * 0.78, 0.05 + value * 0.42, 1.0);
  }
  if (plane == 1u) {
    return vec4f(0.05 + value * 0.32, 0.07 + value * 0.54, 0.10 + value * 0.90, 1.0);
  }
  if (plane == 2u) {
    return vec4f(0.08 + value * 0.92, 0.07 + value * 0.70, 0.04 + value * 0.18, 1.0);
  }
  return vec4f(0.09 + value * 0.86, 0.04 + value * 0.30, 0.05 + value * 0.28, 1.0);
}

@fragment
fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let xy = vec2i(i32(pos.x), i32(pos.y));
  let s = textureLoad(stateTex, xy, 0);

  if (params.viewPlane < 4u) {
    return matrixColor(s, params.viewPlane);
  }

  if (params.mode == 1u) {
    if (s.r > 0.5) {
      return vec4f(0.36, 0.84, 0.56, 1.0);
    }
    return vec4f(0.02, 0.025, 0.024, 1.0);
  }

  if (params.mode == 2u) {
    if (s.r > 0.5 && s.g > 0.5) {
      return vec4f(0.36, 0.78, 1.0, 1.0);
    }
    if (s.r > 0.5) {
      return vec4f(0.37, 0.65, 0.96, 1.0);
    }
    if (s.g > 0.5) {
      return vec4f(0.28, 0.23, 0.36, 1.0);
    }
    return vec4f(0.02, 0.025, 0.024, 1.0);
  }

  if (params.mode == 3u) {
    if (s.r > 0.5) {
      return vec4f(0.98, 0.76, 0.28, 1.0);
    }
    if (s.g > 0.5) {
      return vec4f(0.36, 0.39, 0.45, 1.0);
    }
    return vec4f(0.02, 0.025, 0.024, 1.0);
  }

  if (params.mode == 6u) {
    let low = vec3f(0.06, 0.16, 0.22);
    let high = vec3f(0.98, 0.76, 0.28);
    return vec4f(mix(low, high, s.r), 1.0);
  }

  if (params.mode == 8u) {
    if (s.a > 0.5) {
      return vec4f(1.0, 0.79, 0.32, 1.0);
    }
    return vec4f(mix(vec3f(0.015, 0.025, 0.04), vec3f(0.13, 0.30, 0.42), s.r), 1.0);
  }

  if (params.mode == 7u) {
    if (s.r > 0.5) {
      return vec4f(0.36, 0.84, 0.56, 1.0);
    }
    if (s.a > 0.5) {
      return vec4f(0.86, 0.24, 0.22, 1.0);
    }
    return vec4f(0.02, 0.025, 0.024, 1.0);
  }

  if (s.r > 0.5) {
    return vec4f(0.36, 0.84, 0.56, 1.0);
  }
  return vec4f(0.02, 0.025, 0.024, 1.0);
}
`;

const webglVertexShader = `#version 300 es
precision highp float;
const vec2 positions[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2(3.0, -1.0),
  vec2(-1.0, 3.0)
);
void main() {
  gl_Position = vec4(positions[gl_VertexID], 0.0, 1.0);
}
`;

const webglComputeShader = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uState;
uniform int uMode;
uniform int uBirthMask;
uniform int uSurviveMask;
out vec4 outState;

ivec2 wrapCoord(ivec2 p) {
  return ivec2((p.x + ${GRID}) % ${GRID}, (p.y + ${GRID}) % ${GRID});
}

vec4 loadState(ivec2 p) {
  return texelFetch(uState, wrapCoord(p), 0);
}

int alive(float v) {
  return v > 0.5 ? 1 : 0;
}

float bitToFloat(int v) {
  return v == 0 ? 0.0 : 1.0;
}

int quadPhase(float v) {
  return min(int(floor(v * 3.0 + 0.5)), 3);
}

float quadPhaseToFloat(int v) {
  return float(v) / 3.0;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 center = loadState(p);
  vec4 north = loadState(p + ivec2(0, -1));
  vec4 south = loadState(p + ivec2(0, 1));
  vec4 west = loadState(p + ivec2(-1, 0));
  vec4 east = loadState(p + ivec2(1, 0));
  vec4 nw = loadState(p + ivec2(-1, -1));
  vec4 ne = loadState(p + ivec2(1, -1));
  vec4 sw = loadState(p + ivec2(-1, 1));
  vec4 se = loadState(p + ivec2(1, 1));

  if (uMode == 1) {
    int phase = alive(center.b);
    float neighborA = phase == 0 ? east.r : west.r;
    float neighborB = phase == 0 ? east.g : west.g;
    int collisionBits = (alive(south.g) & alive(east.g)) ^ alive(west.g) ^ alive(north.g) ^ alive(center.g);
    int moved = alive(center.g) ^ alive(neighborB);
    float nextA = moved == 1 ? neighborA : center.r;
    outState = vec4(nextA, bitToFloat(collisionBits), bitToFloat(1 - phase), center.a);
    return;
  }

  if (uMode == 2) {
    int parity = alive(center.r) ^ alive(north.r) ^ alive(south.r) ^ alive(west.r) ^ alive(east.r);
    int nextValue = alive(center.g) ^ parity;
    outState = vec4(bitToFloat(nextValue), center.r, center.b, center.a);
    return;
  }

  if (uMode == 3) {
    int occupied = alive(center.r) | alive(center.g);
    int excitedNeighbors = alive(center.r) | alive(north.r) | alive(south.r) | alive(west.r) | alive(east.r);
    int nextActive = occupied == 0 ? excitedNeighbors : 0;
    outState = vec4(bitToFloat(nextActive), center.r, center.b, center.a);
    return;
  }

  if (uMode == 4) {
    int count =
      alive(center.r) + alive(north.r) + alive(south.r) + alive(west.r) + alive(east.r) +
      alive(nw.r) + alive(ne.r) + alive(sw.r) + alive(se.r);
    outState = vec4((count > 5 || count == 4) ? 1.0 : 0.0, center.g, center.b, center.a);
    return;
  }

  if (uMode == 5) {
    int n = alive(north.r) + alive(south.r) + alive(west.r) + alive(east.r);
    float nextValue = center.r;
    if (n == 2 && alive(east.r) != alive(west.r)) {
      nextValue = 0.0;
    } else if (n > 2) {
      nextValue = 1.0;
    }
    outState = vec4(nextValue, center.g, center.b, center.a);
    return;
  }

  if (uMode == 6) {
    int sum = 4 * int(round(center.r * 255.0)) + int(round(north.r * 255.0)) +
      int(round(south.r * 255.0)) + int(round(west.r * 255.0)) + int(round(east.r * 255.0));
    float value = float((sum + 4) / 8) / 255.0;
    outState = vec4(value, center.g, center.b, center.a);
    return;
  }

  if (uMode == 7 || uMode == 8) {
    int phase = quadPhase(center.b);
    // GM_GAS.Test uses j = row (y), k = column (x). Each block rotates as a unit.
    vec4 cw = east;
    vec4 ccw = south;
    vec4 opp = se;
    if (phase == 1) {
      cw = south;
      ccw = west;
      opp = sw;
    } else if (phase == 2) {
      cw = north;
      ccw = east;
      opp = ne;
    } else if (phase == 3) {
      cw = west;
      ccw = north;
      opp = nw;
    }
    bool touchesSolid = (alive(center.a) | alive(cw.a) | alive(ccw.a) | alive(opp.a)) != 0;
    bool collision = (alive(center.r) == alive(opp.r)) &&
      (alive(cw.r) == alive(ccw.r)) && (alive(center.r) != alive(cw.r));
    int nextScatter = (alive(opp.g) & alive(ccw.g)) ^ alive(cw.g) ^ alive(center.g);
    int selector = alive(center.g) ^ alive(cw.g) ^ alive(ccw.g) ^ alive(opp.g);
    float nextA = selector == 0 ? ccw.r : cw.r;
    float solid = center.a;
    if (uMode == 8) {
      if (touchesSolid) {
        solid = max(center.r, center.a);
        nextA = 0.0;
      }
    } else if (touchesSolid || collision) {
      nextA = center.r;
    }

    outState = vec4(nextA, bitToFloat(nextScatter), quadPhaseToFloat(3 - phase), solid);
    return;
  }

  int n =
    alive(nw.r) + alive(north.r) + alive(ne.r) +
    alive(west.r) + alive(east.r) +
    alive(sw.r) + alive(south.r) + alive(se.r);
  int bit = 1 << n;
  bool live = alive(center.r) == 1;
  bool nextValue = live ? ((uSurviveMask & bit) != 0) : ((uBirthMask & bit) != 0);
  outState = vec4(nextValue ? 1.0 : 0.0, center.g, center.b, center.a);
}
`;

const webglEditShader = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uState;
uniform int uEditMode;
uniform int uEditPlane;
uniform int uMouseX;
uniform int uMouseY;
uniform int uBrushRadius;
uniform int uBrushValue;
uniform int uSeed;
out vec4 outState;

float hash(vec2 p) {
  return fract(sin(dot(p + float(uSeed), vec2(12.9898, 78.233))) * 43758.5453123);
}

vec4 setPlane(vec4 v, int plane, float value) {
  if (plane == 0) {
    v.r = value;
  } else if (plane == 1) {
    v.g = value;
  } else if (plane == 2) {
    v.b = value;
  } else {
    v.a = value;
  }
  return v;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 state = texelFetch(uState, p, 0);
  vec4 value = state;

  if (uEditMode == 1) {
    value = setPlane(state, uEditPlane, 0.0);
  } else if (uEditMode == 2) {
    value = setPlane(state, uEditPlane, hash(vec2(p)) > 0.5 ? 1.0 : 0.0);
  } else if (uEditMode == 3) {
    int dx = p.x - uMouseX;
    int dy = p.y - uMouseY;
    int rr = uBrushRadius * uBrushRadius;
    if (dx * dx + dy * dy <= rr) {
      value = setPlane(state, uEditPlane, float(uBrushValue));
    }
  }

  outState = value;
}
`;

const webglRenderShader = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform int uMode;
uniform int uViewPlane;
out vec4 outColor;

float planeValue(vec4 s, int plane) {
  if (plane == 0) {
    return s.r;
  }
  if (plane == 1) {
    return s.g;
  }
  if (plane == 2) {
    return s.b;
  }
  return s.a;
}

vec4 matrixColor(vec4 s, int plane) {
  float value = planeValue(s, plane);
  if (plane == 0) {
    return vec4(0.05 + value * 0.31, 0.06 + value * 0.78, 0.05 + value * 0.42, 1.0);
  }
  if (plane == 1) {
    return vec4(0.05 + value * 0.32, 0.07 + value * 0.54, 0.10 + value * 0.90, 1.0);
  }
  if (plane == 2) {
    return vec4(0.08 + value * 0.92, 0.07 + value * 0.70, 0.04 + value * 0.18, 1.0);
  }
  return vec4(0.09 + value * 0.86, 0.04 + value * 0.30, 0.05 + value * 0.28, 1.0);
}

void main() {
  // Compute, files and pointer input all use row zero at the top.
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uState, ivec2(pixel.x, textureSize(uState, 0).y - 1 - pixel.y), 0);

  if (uViewPlane < 4) {
    outColor = matrixColor(s, uViewPlane);
    return;
  }

  if (uMode == 1) {
    if (s.r > 0.5) {
      outColor = vec4(0.36, 0.84, 0.56, 1.0);
    } else {
      outColor = vec4(0.02, 0.025, 0.024, 1.0);
    }
    return;
  }

  if (uMode == 2) {
    if (s.r > 0.5 && s.g > 0.5) {
      outColor = vec4(0.36, 0.78, 1.0, 1.0);
    } else if (s.r > 0.5) {
      outColor = vec4(0.37, 0.65, 0.96, 1.0);
    } else if (s.g > 0.5) {
      outColor = vec4(0.28, 0.23, 0.36, 1.0);
    } else {
      outColor = vec4(0.02, 0.025, 0.024, 1.0);
    }
    return;
  }

  if (uMode == 3) {
    if (s.r > 0.5) {
      outColor = vec4(0.98, 0.76, 0.28, 1.0);
    } else if (s.g > 0.5) {
      outColor = vec4(0.36, 0.39, 0.45, 1.0);
    } else {
      outColor = vec4(0.02, 0.025, 0.024, 1.0);
    }
    return;
  }

  if (uMode == 6) {
    vec3 low = vec3(0.06, 0.16, 0.22);
    vec3 high = vec3(0.98, 0.76, 0.28);
    outColor = vec4(mix(low, high, s.r), 1.0);
    return;
  }

  if (uMode == 8) {
    outColor = s.a > 0.5 ? vec4(1.0, 0.79, 0.32, 1.0)
      : vec4(mix(vec3(0.015, 0.025, 0.04), vec3(0.13, 0.30, 0.42), s.r), 1.0);
    return;
  }

  if (uMode == 7) {
    if (s.r > 0.5) {
      outColor = vec4(0.36, 0.84, 0.56, 1.0);
    } else if (s.a > 0.5) {
      outColor = vec4(0.86, 0.24, 0.22, 1.0);
    } else {
      outColor = vec4(0.02, 0.025, 0.024, 1.0);
    }
    return;
  }

  outColor = s.r > 0.5 ? vec4(0.36, 0.84, 0.56, 1.0) : vec4(0.02, 0.025, 0.024, 1.0);
}
`;

class WebGpuRunner {
  label: string;
  device: GPUDevice;
  context: GPUCanvasContext;
  computePipeline: GPUComputePipeline;
  editPipeline: GPUComputePipeline;
  renderPipeline: GPURenderPipeline;
  paramsBuffer: GPUBuffer;
  textures: GPUTexture[];
  computeBindGroups: GPUBindGroup[];
  editBindGroups: GPUBindGroup[];
  renderBindGroups: GPUBindGroup[];
  currentIndex: number;
  params: Uint32Array<ArrayBuffer>;

  constructor(device, context, computePipeline, editPipeline, renderPipeline, paramsBuffer) {
    this.label = "WebGPU ping-pong textures";
    this.device = device;
    this.context = context;
    this.computePipeline = computePipeline;
    this.editPipeline = editPipeline;
    this.renderPipeline = renderPipeline;
    this.paramsBuffer = paramsBuffer;
    this.textures = [];
    this.computeBindGroups = [];
    this.editBindGroups = [];
    this.renderBindGroups = [];
    this.currentIndex = 0;
    this.params = new Uint32Array(16);
    this.createTexturesAndBindings();
  }

  static async create(canvasEl) {
    if (!("gpu" in navigator)) {
      throw new Error("WebGPU is not available");
    }
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) {
      throw new Error("No WebGPU adapter");
    }
    const device = await adapter.requestDevice();
    const context = canvasEl.getContext("webgpu");
    if (!context) {
      throw new Error("No WebGPU canvas context");
    }
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format, alphaMode: "opaque" });

    const computePipeline = device.createComputePipeline({
      layout: "auto",
      compute: {
        module: device.createShaderModule({ code: webgpuComputeShader }),
        entryPoint: "main"
      }
    });

    const editPipeline = device.createComputePipeline({
      layout: "auto",
      compute: {
        module: device.createShaderModule({ code: webgpuEditShader }),
        entryPoint: "main"
      }
    });

    const renderPipeline = device.createRenderPipeline({
      layout: "auto",
      vertex: {
        module: device.createShaderModule({ code: webgpuRenderShader }),
        entryPoint: "vs"
      },
      fragment: {
        module: device.createShaderModule({ code: webgpuRenderShader }),
        entryPoint: "fs",
        targets: [{ format }]
      },
      primitive: { topology: "triangle-list" }
    });

    const paramsBuffer = device.createBuffer({
      size: 64,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    });

    return new WebGpuRunner(device, context, computePipeline, editPipeline, renderPipeline, paramsBuffer);
  }

  setParams(params) {
    writeParamsArray(this.params, params);
    this.device.queue.writeBuffer(this.paramsBuffer, 0, this.params);
  }

  upload(data) {
    for (const texture of this.textures) {
      this.device.queue.writeTexture(
        { texture },
        data,
        { bytesPerRow: GRID * BYTES_PER_PIXEL, rowsPerImage: GRID },
        { width: GRID, height: GRID }
      );
    }
    this.currentIndex = 0;
  }

  edit(editMode, plane, x, y, radius, value, seed) {
    this.setParams(makeParams({ editMode, editPlane: plane, mouseX: x, mouseY: y, brushRadius: radius, brushValue: value, seed }));
    const encoder = this.device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(this.editPipeline);
    pass.setBindGroup(0, this.editBindGroups[this.currentIndex]);
    pass.dispatchWorkgroups(GRID / 8, GRID / 8);
    pass.end();
    this.currentIndex = 1 - this.currentIndex;
    this.device.queue.submit([encoder.finish()]);
    this.setParams(makeParams());
  }

  frame(steps) {
    const encoder = this.device.createCommandEncoder();
    for (let i = 0; i < steps; i++) {
      const pass = encoder.beginComputePass();
      pass.setPipeline(this.computePipeline);
      pass.setBindGroup(0, this.computeBindGroups[this.currentIndex]);
      pass.dispatchWorkgroups(GRID / 8, GRID / 8);
      pass.end();
      this.currentIndex = 1 - this.currentIndex;
    }

    const view = this.context.getCurrentTexture().createView();
    const renderPass = encoder.beginRenderPass({
      colorAttachments: [{
        view,
        loadOp: "clear",
        storeOp: "store",
        clearValue: { r: 0.02, g: 0.025, b: 0.024, a: 1 }
      }]
    });
    renderPass.setPipeline(this.renderPipeline);
    renderPass.setBindGroup(0, this.renderBindGroups[this.currentIndex]);
    renderPass.draw(3);
    renderPass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  async download() {
    const buffer = this.device.createBuffer({
      size: TEXTURE_BYTES,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
    });
    const encoder = this.device.createCommandEncoder();
    encoder.copyTextureToBuffer(
      { texture: this.textures[this.currentIndex] },
      { buffer, bytesPerRow: GRID * BYTES_PER_PIXEL, rowsPerImage: GRID },
      { width: GRID, height: GRID }
    );
    this.device.queue.submit([encoder.finish()]);
    await buffer.mapAsync(GPUMapMode.READ);
    const copy = new Uint8Array(buffer.getMappedRange()).slice();
    buffer.unmap();
    if (typeof buffer.destroy === "function") {
      buffer.destroy();
    }
    return copy;
  }

  createTexturesAndBindings() {
    this.textures = [0, 1].map(() => this.device.createTexture({
      size: { width: GRID, height: GRID },
      format: "rgba8unorm",
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC
    }));

    this.computeBindGroups = this.createReadWriteBindGroups(this.computePipeline);
    this.editBindGroups = this.createReadWriteBindGroups(this.editPipeline);
    this.renderBindGroups = [
      this.device.createBindGroup({
        layout: this.renderPipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.textures[0].createView() },
          { binding: 1, resource: { buffer: this.paramsBuffer } }
        ]
      }),
      this.device.createBindGroup({
        layout: this.renderPipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.textures[1].createView() },
          { binding: 1, resource: { buffer: this.paramsBuffer } }
        ]
      })
    ];
  }

  createReadWriteBindGroups(pipeline) {
    return [
      this.device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.textures[0].createView() },
          { binding: 1, resource: this.textures[1].createView() },
          { binding: 2, resource: { buffer: this.paramsBuffer } }
        ]
      }),
      this.device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.textures[1].createView() },
          { binding: 1, resource: this.textures[0].createView() },
          { binding: 2, resource: { buffer: this.paramsBuffer } }
        ]
      })
    ];
  }
}

class WebGlRunner {
  label: string;
  gl: WebGL2RenderingContext;
  textures: WebGLTexture[];
  currentIndex: number;
  params: ReturnType<typeof makeParams>;
  framebuffer: WebGLFramebuffer;
  computeProgram: WebGLProgram;
  editProgram: WebGLProgram;
  renderProgram: WebGLProgram;

  constructor(canvasEl) {
    this.label = "WebGL2 ping-pong textures";
    const gl = canvasEl.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: false });
    if (!gl) {
      throw new Error("WebGL2 is not available");
    }
    this.gl = gl;
    gl.disable(gl.DITHER);
    this.textures = [];
    this.currentIndex = 0;
    this.params = makeParams();
    this.framebuffer = gl.createFramebuffer();
    this.computeProgram = this.createProgram(webglVertexShader, webglComputeShader);
    this.editProgram = this.createProgram(webglVertexShader, webglEditShader);
    this.renderProgram = this.createProgram(webglVertexShader, webglRenderShader);
    this.textures = [this.createTexture(), this.createTexture()];
    gl.viewport(0, 0, GRID, GRID);
  }

  setParams(params) {
    this.params = params;
  }

  upload(data) {
    const gl = this.gl;
    for (const texture of this.textures) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID, GRID, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
    this.currentIndex = 0;
  }

  edit(editMode, plane, x, y, radius, value, seed) {
    const gl = this.gl;
    const nextIndex = 1 - this.currentIndex;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textures[nextIndex], 0);
    gl.viewport(0, 0, GRID, GRID);
    gl.useProgram(this.editProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[this.currentIndex]);
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uState"), 0);
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uEditMode"), editMode);
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uEditPlane"), plane);
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uMouseX"), x);
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uMouseY"), y);
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uBrushRadius"), radius);
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uBrushValue"), value);
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uSeed"), seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.currentIndex = nextIndex;
  }

  frame(steps) {
    const gl = this.gl;
    for (let i = 0; i < steps; i++) {
      const nextIndex = 1 - this.currentIndex;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textures[nextIndex], 0);
      gl.viewport(0, 0, GRID, GRID);
      gl.useProgram(this.computeProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[this.currentIndex]);
      this.setComputeUniforms(this.computeProgram);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.currentIndex = nextIndex;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, GRID, GRID);
    gl.useProgram(this.renderProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[this.currentIndex]);
    gl.uniform1i(gl.getUniformLocation(this.renderProgram, "uState"), 0);
    gl.uniform1i(gl.getUniformLocation(this.renderProgram, "uMode"), this.params.mode);
    gl.uniform1i(gl.getUniformLocation(this.renderProgram, "uViewPlane"), this.params.viewPlane);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  async download() {
    const gl = this.gl;
    const out = new Uint8Array(TEXTURE_BYTES);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textures[this.currentIndex], 0);
    gl.readPixels(0, 0, GRID, GRID, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return out;
  }

  setComputeUniforms(program) {
    const gl = this.gl;
    gl.uniform1i(gl.getUniformLocation(program, "uState"), 0);
    gl.uniform1i(gl.getUniformLocation(program, "uMode"), this.params.mode);
    gl.uniform1i(gl.getUniformLocation(program, "uBirthMask"), this.params.birthMask);
    gl.uniform1i(gl.getUniformLocation(program, "uSurviveMask"), this.params.surviveMask);
  }

  createTexture() {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, GRID, GRID, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return texture;
  }

  createProgram(vertexSource, fragmentSource) {
    const gl = this.gl;
    const vertex = this.createShader(gl.VERTEX_SHADER, vertexSource);
    const fragment = this.createShader(gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "WebGL program link failed");
    }
    return program;
  }

  createShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || "WebGL shader compile failed");
    }
    return shader;
  }
}

function writeParamsArray(out, params) {
  out[0] = GRID;
  out[1] = GRID;
  out[2] = params.mode >>> 0;
  out[3] = params.birthMask >>> 0;
  out[4] = params.surviveMask >>> 0;
  out[5] = params.viewPlane >>> 0;
  out[6] = params.editMode >>> 0;
  out[7] = params.editPlane >>> 0;
  out[8] = params.mouseX >>> 0;
  out[9] = params.mouseY >>> 0;
  out[10] = params.brushRadius >>> 0;
  out[11] = params.brushValue >>> 0;
  out[12] = params.seed >>> 0;
  out[13] = 0;
  out[14] = 0;
  out[15] = 0;
}

function makeParams(overrides = {}) {
  return {
    mode,
    birthMask,
    surviveMask,
    viewPlane,
    editMode: 0,
    editPlane: 0,
    mouseX: 0,
    mouseY: 0,
    brushRadius: Number.parseInt(brushRadius.value, 10),
    brushValue: 1,
    seed: editSeed,
    ...overrides
  };
}

function parseRuleMask(value) {
  let mask = 0;
  for (const part of value.split(",")) {
    const trimmed = part.trim();
    if (trimmed.includes("-")) {
      const [a, b] = trimmed.split("-").map((n) => Number.parseInt(n.trim(), 10));
      if (Number.isFinite(a) && Number.isFinite(b)) {
        for (let i = Math.max(0, a); i <= Math.min(8, b); i++) {
          mask |= 1 << i;
        }
      }
    } else {
      const n = Number.parseInt(trimmed, 10);
      if (n >= 0 && n <= 8) {
        mask |= 1 << n;
      }
    }
  }
  return mask;
}

function setRunning(value: boolean) {
  running = value;
  toggleRun.textContent = running ? "Pause" : "Run";
  nextStep = performance.now() + 1000 / rates[Number(speed.value)];
}

function updateSpeed() {
  const rate = rates[Number(speed.value)];
  speedLabel.textContent = String(rate);
  speed.setAttribute("aria-valuetext", rate + " generations per second");
  nextStep = performance.now() + 1000 / rate;
}

async function createRunner() {
  try {
    return await WebGpuRunner.create(canvas);
  } catch (error) {
    console.warn(error);
    return new WebGlRunner(canvas);
  }
}

function syncParams() {
  viewPlane = Number.parseInt(matrixSelect.value, 10);
  birthMask = parseRuleMask(birthInput.value);
  surviveMask = parseRuleMask(surviveInput.value);
  lifeRules.style.display = mode === 0 ? "grid" : "none";
  if (runner) {
    runner.setParams(makeParams());
  }
  syncMatrixControls();
}

function syncMatrixControls() {
  const plane = selectedPlane();
  const hasPlane = plane >= 0;
  clearMatrix.disabled = !hasPlane;
  randomMatrix.disabled = !hasPlane;
  if (hasPlane) {
    statusLine.textContent = `Matrix ${plane} is selected. Left-drag paints ones; right-drag erases to zero.`;
  } else {
    statusLine.textContent = `${MODEL_NAMES[mode]} rule output is displayed. Select Matrix 0-3 to inspect or edit a raw plane.`;
  }
}

function selectedPlane() {
  return viewPlane < 4 ? viewPlane : -1;
}

async function seedRuleState(autoplay = false) {
  if (!runner) return;
  const id = ++requestId;
  const selected = Number(modelSelect.value);
  ready = false;
  pointerDown = false;
  canvas.hidden = true;
  statusLine.textContent = "Loading " + MODEL_NAMES[selected] + "…";
  try {
    const response = await fetch("./states/" + models[selected].file + ".bin");
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = new Uint8Array(await response.arrayBuffer());
    if (id !== requestId) return;
    if (data.length !== TEXTURE_BYTES) throw new Error("Invalid matrix size");
    runner.upload(data);
    if (autoplay || mode !== selected) {
      speed.value = String(rates.indexOf(models[selected].rate));
      updateSpeed();
    }
    mode = selected;
    matrixSelect.value = String(VIEW_RULE_OUTPUT);
    if (mode === 0 && autoplay) {
      surviveInput.value = "2,3";
      birthInput.value = "3";
    }
    generation = 0;
    syncParams();
    statusLine.textContent = window.CAMachinesLegend.MODEL_LEGENDS[mode].experiment[0];
    canvas.hidden = false;
    renderCurrent();
    updateGeneration();
    legendController.renderIfOpen();
    ready = true;
    setRunning(autoplay || running);
  } catch (error) {
    if (id !== requestId) return;
    setRunning(false);
    statusLine.textContent = "Could not load " + MODEL_NAMES[selected] +
      ". Click Reset model to retry. " + error.message;
  }
}

function renderCurrent() {
  if (runner) {
    runner.frame(0);
  }
}

function updateGeneration() {
  generationLabel.textContent = generation.toString();
}

function applyMatrixEdit(editMode, x = 0, y = 0, value = 1) {
  const plane = selectedPlane();
  if (!ready || plane < 0) {
    return;
  }
  editSeed = (editSeed + 1) >>> 0;
  runner.edit(editMode, plane, x, y, Number.parseInt(brushRadius.value, 10), value, editSeed);
  renderCurrent();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.max(0, Math.min(GRID - 1, Math.floor(((event.clientX - rect.left) / rect.width) * GRID)));
  const y = Math.max(0, Math.min(GRID - 1, Math.floor(((event.clientY - rect.top) / rect.height) * GRID)));
  return { x, y };
}

function animationLoop(now) {
  if (ready && running && now >= nextStep) {
    // Run consecutive GPU updates before drawing, keeping fractional time between frames.
    // Drop the backlog after a stall or a suspended tab.
    const interval = 1000 / rates[Number(speed.value)];
    const due = 1 + Math.floor((now - nextStep) / interval);
    const stalled = now - nextStep >= 100;
    const steps = stalled ? 1 : due;
    nextStep = stalled ? now + interval : nextStep + steps * interval;
    runner.frame(steps);
    generation += steps;
    updateGeneration();
  }
  frameCount++;
  if (now - fpsTime >= 500) {
    fpsLabel.textContent = Math.round((frameCount * 1000) / (now - fpsTime)).toString();
    frameCount = 0;
    fpsTime = now;
  }
  requestAnimationFrame(animationLoop);
}

function uint8ToBase64(data) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < data.length; i += chunk) {
    binary += String.fromCharCode(...data.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(value) {
  const binary = atob(value);
  const data = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    data[i] = binary.charCodeAt(i);
  }
  return data;
}

async function saveMachineState() {
  if (!ready) return;
  syncParams();
  const payload = {
    format: FORMAT_VERSION,
    grid: GRID,
    generation,
    mode,
    modelName: MODEL_NAMES[mode],
    viewPlane,
    generationsPerSecond: rates[Number(speed.value)],
    brushRadius: Number.parseInt(brushRadius.value, 10),
    rules: {
      survive: surviveInput.value,
      birth: birthInput.value,
      surviveMask,
      birthMask
    },
    matrices: uint8ToBase64(await runner.download())
  };
  const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ca-machine-gpu-${Date.now()}.camgpu`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  statusLine.textContent = "Machine state saved.";
}

async function loadMachineState(file) {
  if (!runner) {
    return;
  }
  const previousRequest = requestId;
  const text = await file.text();
  if (previousRequest !== requestId) return;
  const payload = JSON.parse(text);
  if (payload.format !== FORMAT_VERSION || payload.grid !== GRID || typeof payload.matrices !== "string") {
    throw new Error("Unsupported machine state file.");
  }
  const data = base64ToUint8(payload.matrices);
  if (data.length !== TEXTURE_BYTES) {
    throw new Error("Machine state matrix data has an unexpected size.");
  }
  if (!Number.isInteger(payload.mode) || !models[payload.mode]) {
    throw new Error("Unknown model.");
  }
  ++requestId;
  mode = payload.mode;
  modelSelect.value = String(mode);
  matrixSelect.value = String(payload.viewPlane ?? VIEW_RULE_OUTPUT);
  surviveInput.value = payload.rules?.survive ?? "2,3";
  birthInput.value = payload.rules?.birth ?? "3";
  const rateIndex = rates.indexOf(payload.generationsPerSecond);
  speed.value = String(rateIndex === -1 ? rates.indexOf(models[mode].rate) : rateIndex);
  brushRadius.value = String(payload.brushRadius ?? brushRadius.value);
  updateSpeed();
  brushLabel.textContent = brushRadius.value;
  generation = payload.generation ?? 0;
  syncParams();
  runner.upload(data);
  renderCurrent();
  legendController.renderIfOpen();
  updateGeneration();
  ready = true;
  canvas.hidden = false;
  statusLine.textContent = "Machine state loaded.";
}

modelSelect.addEventListener("change", () => seedRuleState(true));

matrixSelect.addEventListener("change", () => {
  if (!ready) return;
  syncParams();
  renderCurrent();
});

seedRule.addEventListener("click", () => seedRuleState());

clearMatrix.addEventListener("click", () => {
  applyMatrixEdit(1);
});

randomMatrix.addEventListener("click", () => {
  applyMatrixEdit(2);
});

saveState.addEventListener("click", () => {
  saveMachineState().catch((error) => {
    statusLine.textContent = error instanceof Error ? error.message : "Saving failed.";
  });
});

loadState.addEventListener("click", () => {
  loadStateInput.click();
});

loadStateInput.addEventListener("change", () => {
  const file = loadStateInput.files?.[0];
  if (!file) {
    return;
  }
  loadMachineState(file).catch((error) => {
    statusLine.textContent = error instanceof Error ? error.message : "Loading failed.";
  }).finally(() => {
    loadStateInput.value = "";
  });
});

toggleRun.addEventListener("click", () => {
  if (ready) setRunning(!running);
});

stepOnce.addEventListener("click", () => {
  if (!ready) return;
  setRunning(false);
  syncParams();
  runner.frame(1);
  generation++;
  updateGeneration();
});

speed.addEventListener("input", updateSpeed);

brushRadius.addEventListener("input", () => {
  brushLabel.textContent = brushRadius.value;
});

surviveInput.addEventListener("input", () => {
  syncParams();
  legendController.renderIfOpen();
});

birthInput.addEventListener("input", () => {
  syncParams();
  legendController.renderIfOpen();
});

canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

canvas.addEventListener("pointerdown", (event) => {
  if (selectedPlane() < 0) {
    return;
  }
  pointerDown = true;
  canvas.setPointerCapture(event.pointerId);
  const point = canvasPoint(event);
  applyMatrixEdit(3, point.x, point.y, event.button === 2 ? 0 : 1);
});

canvas.addEventListener("pointermove", (event) => {
  if (!pointerDown || selectedPlane() < 0) {
    return;
  }
  const point = canvasPoint(event);
  applyMatrixEdit(3, point.x, point.y, event.buttons === 2 ? 0 : 1);
});

canvas.addEventListener("pointerup", (event) => {
  pointerDown = false;
  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }
});

createRunner()
  .then((createdRunner) => {
    runner = createdRunner;
    backendLabel.textContent = createdRunner.label;
    updateSpeed();
    seedRuleState(true);
    requestAnimationFrame(animationLoop);
  })
  .catch((error) => {
    backendLabel.textContent = error instanceof Error ? error.message : "GPU initialization failed";
  });
