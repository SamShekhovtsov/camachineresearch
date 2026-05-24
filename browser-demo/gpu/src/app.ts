"use strict";

const GRID = 512;
const BYTES_PER_PIXEL = 4;
const TEXTURE_BYTES = GRID * GRID * BYTES_PER_PIXEL;
const VIEW_RULE_OUTPUT = 4;
const FORMAT_VERSION = "ca-machines-gpu-state-v1";

const canvas = document.getElementById("field");
const backendLabel = document.getElementById("backendLabel");
const modelSelect = document.getElementById("modelSelect");
const matrixSelect = document.getElementById("matrixSelect");
const toggleRun = document.getElementById("toggleRun");
const stepOnce = document.getElementById("stepOnce");
const seedRule = document.getElementById("seedRule");
const clearMatrix = document.getElementById("clearMatrix");
const randomMatrix = document.getElementById("randomMatrix");
const saveState = document.getElementById("saveState");
const loadState = document.getElementById("loadState");
const loadStateInput = document.getElementById("loadStateInput");
const stepsPerFrame = document.getElementById("stepsPerFrame");
const brushRadius = document.getElementById("brushRadius");
const stepsLabel = document.getElementById("stepsLabel");
const brushLabel = document.getElementById("brushLabel");
const generationLabel = document.getElementById("generation");
const fpsLabel = document.getElementById("fps");
const surviveInput = document.getElementById("surviveInput");
const birthInput = document.getElementById("birthInput");
const lifeRules = document.getElementById("lifeRules");
const statusLine = document.getElementById("statusLine");
const legendButton = document.getElementById("legendButton");
const legendModal = document.getElementById("legendModal");
const legendClose = document.getElementById("legendClose");
const legendTitle = document.getElementById("legendTitle");
const legendSubtitle = document.getElementById("legendSubtitle");
const legendBody = document.getElementById("legendBody");

const MODEL_NAMES = [
  "Custom Life",
  "Primitive Diffusion",
  "Reversible Parity",
  "Greenberg-Hastings Waves",
  "Surface Tension",
  "Banks Computer",
  "Heat Diffusion"
];

const MODEL_LEGENDS = [
  {
    subtitle: "A configurable Life-like cellular automaton using the classic birth/survival notation.",
    model: [
      "This model is the familiar Conway-style starting point: a two-state grid where every cell is either empty or active, and the future is decided only by the local neighborhood. It is useful because extremely small rules create stable objects, oscillators, gliders, collisions, and computation-like signal behavior.",
      "The browser demo keeps the Life rule editable. The default values are Survive 2,3 and Birth 3, which is Conway's standard B3/S23 rule. Changing those two text boxes turns the same engine into a broader family of Life-like automata for exploring morphology, stability, and emergent complexity.",
      "Physically, this is not a direct material simulation. Its value is educational and conceptual: it shows how local interactions, synchronous time, and finite information can produce macroscopic order, persistence, transport, and logical structures."
    ],
    rule: [
      "For every cell, the shader counts the eight Moore-neighborhood cells around Matrix 0: north, south, east, west, and the four diagonals. The center cell itself is not included in the count.",
      "If the current Matrix 0 cell is alive, it survives only when the count is present in the Survive mask. With the default setting, a live cell survives at neighbor counts 2 or 3.",
      "If the current Matrix 0 cell is dead, it is born only when the count is present in the Birth mask. With the default setting, a dead cell becomes alive at neighbor count 3.",
      "All other Matrix 0 cells become zero. Matrices 1, 2, and 3 are copied through unchanged so they can be used as editable side planes or future metadata without affecting the Life rule output."
    ],
    matrices: [
      ["Matrix 0", "The active binary field. A value above 0.5 is treated as alive; zero is dead. This is the only matrix used by the Life rule."],
      ["Matrix 1", "Spare persistent plane. The Life shader preserves it, so it can hold annotations, masks, or experiment data while Matrix 0 evolves."],
      ["Matrix 2", "Spare persistent plane. Preserved by the rule and shown only when selected directly."],
      ["Matrix 3", "Spare persistent plane. Preserved by the rule and available for manual editing or saved state experiments."]
    ],
    applications: [
      "Classroom demonstrations of emergence, pattern formation, and algorithmic complexity.",
      "Interactive exploration of Life-like rule spaces by changing B/S masks.",
      "Generative art and pattern search, especially because the state can be saved and reloaded.",
      "A foundation for explaining cellular automata as discrete models before moving into diffusion, reversible rules, and excitable media."
    ],
    references: [
      ["LifeWiki: Conway's Game of Life", "https://conwaylife.com/wiki/Conway%27s_Game_of_Life"],
      ["LifeWiki: Rulestring notation", "https://conwaylife.com/wiki/Rulestring"],
      ["Stanford Encyclopedia: Cellular Automata", "https://plato.stanford.edu/archives/spr2018/entries/cellular-automata/index.html"]
    ]
  },
  {
    subtitle: "A small transport-and-scattering rule based on the original Primitive Diffusion mode.",
    model: [
      "Primitive Diffusion is a deliberately compact diffusion emulator from the original CA Machines code. Its localized description says that cells diffuse along horizontal lines. In the GPU port, the model keeps that spirit: Matrix 0 is transported from one neighbor or left in place, while Matrix 1 supplies scattering bits and Matrix 2 alternates the transport phase.",
      "The result is closer to a lattice transport toy than to the heat equation. It is useful for showing how diffusion-like spreading can arise from discrete particle movement, local collisions, and alternating phases. When Matrix 1 contains random noise, Matrix 0 material breaks into streams, mixes, and redistributes.",
      "This model is a bridge between simple binary cellular automata and lattice-gas thinking. It gives learners a concrete way to see that diffusion can be produced by microscopic update rules rather than by drawing a blur directly."
    ],
    rule: [
      "For each cell, Matrix 2 is read as a phase bit. If the phase is zero, the rule samples Matrix 0 and Matrix 1 from one horizontal neighbor; if the phase is one, it samples the opposite horizontal neighbor. This alternating phase prevents the transport from being permanently biased in one direction.",
      "The next Matrix 1 collision/scattering bit is computed as: (south.Matrix1 AND east.Matrix1) XOR west.Matrix1 XOR north.Matrix1 XOR center.Matrix1. This is a local Boolean mixer that continually reshapes the scattering field.",
      "The movement decision is center.Matrix1 XOR sampledNeighbor.Matrix1. If that XOR is one, the next Matrix 0 value is copied from the sampled Matrix 0 neighbor. If it is zero, Matrix 0 keeps the center value.",
      "The next Matrix 2 value is the phase flip, 1 - current phase. Matrix 3 is preserved. The rule therefore couples material, scattering, and phase while still using only local reads."
    ],
    matrices: [
      ["Matrix 0", "The transported material or particle occupancy. This is the visible substance whose distribution diffuses or streams."],
      ["Matrix 1", "The collision/scattering hash plane. Randomizing this matrix is the most useful way to create mixing behavior."],
      ["Matrix 2", "The phase/direction plane. It flips every step and selects which horizontal neighbor is sampled."],
      ["Matrix 3", "Reserved plane. The current GPU rule preserves it and does not use it for Primitive Diffusion."]
    ],
    applications: [
      "Teaching random walks, transport, and the difference between microscopic movement and macroscopic diffusion.",
      "Visualizing the idea behind lattice gases, where local Boolean state can create fluid-like aggregate behavior.",
      "Experimenting with scatter masks by editing Matrix 1 while watching Matrix 0 respond.",
      "Fast browser demonstrations of particle mixing without solving a floating-point PDE."
    ],
    references: [
      ["Britannica: Diffusion", "https://www.britannica.com/science/diffusion"],
      ["Lattice gas automaton", "https://en.wikipedia.org/wiki/Lattice_gas_automaton"],
      ["Toffoli and Margolus: Cellular Automata Machines context", "https://cell-auto.com/bbm/2d/index.html"]
    ]
  },
  {
    subtitle: "A second-order parity rule showing how the previous generation can make a CA time reversible.",
    model: [
      "Reversible Parity demonstrates the link between past and future. The original project description calls it a simple example of reversibility: the next state depends on the current center cell, its four direct neighbors, and the center cell from the previous generation.",
      "The important idea is second-order time. Instead of storing only the present, the rule stores the present and previous state. Because XOR is its own inverse, the same information can be used to reconstruct the past from the future. This is why the model is relevant to reversible computation, digital physics, and low-dissipation logical systems.",
      "Visually, random starts often produce crisp interference-like textures. These should be read as parity waves in a discrete binary field rather than as quantum amplitudes. The educational value is that it makes reversibility visible, inspectable, and editable."
    ],
    rule: [
      "For each cell, the shader reads Matrix 0 at the center and four von Neumann neighbors: north, south, west, and east. It computes parity = center XOR north XOR south XOR west XOR east.",
      "The next Matrix 0 value is previous XOR parity, where previous is Matrix 1 at the same cell. In compact form: next = Matrix1 XOR Matrix0(center) XOR Matrix0(north) XOR Matrix0(south) XOR Matrix0(west) XOR Matrix0(east).",
      "The next Matrix 1 value becomes the old Matrix 0 center value. This shifts the current generation into the history plane.",
      "The rule is reversible because old Matrix 1 can be recovered by XORing the new Matrix 0 with the same parity computed from the old Matrix 0. Matrices 2 and 3 are preserved."
    ],
    matrices: [
      ["Matrix 0", "Current binary state. This is the present generation used for the parity stencil."],
      ["Matrix 1", "Previous binary state. This one-step memory is essential; clearing it changes the time history and changes the evolution."],
      ["Matrix 2", "Reserved plane. Preserved by the rule and available for inspection or experiments."],
      ["Matrix 3", "Reserved plane. Preserved by the rule."]
    ],
    applications: [
      "Explaining reversible cellular automata and second-order dynamics.",
      "Demonstrating why memory/history can be required for microscopic reversibility.",
      "Introducing themes behind reversible computing, conservative logic, and digital physics.",
      "Contrasting reversible dynamics with dissipative models such as Surface Tension and Heat Diffusion."
    ],
    references: [
      ["Reversible cellular automaton", "https://en.wikipedia.org/wiki/Reversible_cellular_automaton"],
      ["Toffoli: Computation and construction universality of reversible cellular automata", "https://dblp.dagstuhl.de/rec/journals/jcss/Toffoli77.html"],
      ["Cell-auto: Designing reversible cellular automata", "https://cell-auto.com/design/"]
    ]
  },
  {
    subtitle: "A two-plane excitable-media automaton for traveling waves, refractory tails, and spiral behavior.",
    model: [
      "The Greenberg-Hastings model is a classic cellular automaton for excitable media. The original project notes that it allows the study of wave behavior at different frequencies. The GPU version implements a compact three-state cycle using two matrices: resting, active, and refractory.",
      "This is useful for explaining systems that are quiet until stimulated, fire once, then need recovery time before firing again. That structure appears in nerve pulses, cardiac tissue, chemical reaction waves, epidemic-like fronts, and other excitable systems.",
      "The most interesting demonstrations come from seeding small active patches into mostly resting space. Waves expand outward; collisions annihilate because cells behind the wave are refractory; broken wave fronts can produce rotating spiral structures."
    ],
    rule: [
      "A cell is resting only when Matrix 0 is zero and Matrix 1 is zero. Matrix 0 represents active/excited cells; Matrix 1 represents refractory cells.",
      "If the cell is resting, the next Matrix 0 value is one when any active von Neumann neighbor exists: center, north, south, west, or east in Matrix 0. Because a truly resting center has Matrix 0 zero, the center term only keeps the expression aligned with the original code and does not self-excite resting cells.",
      "If the cell is currently active or refractory, the next Matrix 0 value is zero. The next Matrix 1 value is always the old Matrix 0 value, so active cells become refractory for one step.",
      "This creates the cycle resting -> active -> refractory -> resting. Matrices 2 and 3 are preserved."
    ],
    matrices: [
      ["Matrix 0", "Active/excited cells. These are the visible wave fronts and the source of excitation for neighboring resting cells."],
      ["Matrix 1", "Refractory/history cells. This stores the previous active front and prevents immediate re-excitation."],
      ["Matrix 2", "Reserved plane. Not used by this Greenberg-Hastings implementation."],
      ["Matrix 3", "Reserved plane. Preserved by the rule."]
    ],
    applications: [
      "Teaching excitable media, wave propagation, refractory periods, and spiral wave formation.",
      "Qualitative demonstrations for cardiac arrhythmia, neuron firing waves, Belousov-Zhabotinsky-style chemical media, and epidemic front intuition.",
      "Showing how local blocking/recovery rules produce global wave annihilation and self-organized structure.",
      "A strong education demo because the matrix panes map naturally to active and recovery phases."
    ],
    references: [
      ["SIAM: Spatial Patterns for Discrete Models of Diffusion in Excitable Media", "https://epubs.siam.org/doi/10.1137/0134040"],
      ["Greenberg-Hastings cellular automaton", "https://en.wikipedia.org/wiki/Greenberg%E2%80%93Hastings_cellular_automaton"],
      ["Excitable medium", "https://en.wikipedia.org/wiki/Excitable_medium"]
    ]
  },
  {
    subtitle: "A Vichniac-style voting rule that smooths domains and behaves like discrete surface tension.",
    model: [
      "Surface Tension is the browser version of the original Vishniac/Vichniac voting option. The localized project description says it is based on cell voting and can model continuum-like surface-tension phenomena.",
      "The model starts from a binary mixture and repeatedly lets each cell adopt a local vote from its Moore neighborhood. Small islands shrink, jagged edges round off, and large regions coarsen into smoother domains. This is why voting cellular automata are often used as simple discrete analogues for annealing, phase separation, and curvature-driven boundary motion.",
      "The exact threshold in this project is not a plain majority rule. It uses the same count cases from the original source: counts greater than five become one, and count four also becomes one. Count five becomes zero, which gives the rule its particular edge behavior."
    ],
    rule: [
      "For every cell, the shader counts the nine-cell Moore block in Matrix 0: the center, the four direct neighbors, and the four diagonals.",
      "If the count is greater than five, the next Matrix 0 value is one. If the count is exactly four, the next Matrix 0 value is also one.",
      "For counts zero, one, two, three, or five, the next Matrix 0 value is zero. This nonstandard treatment of count five is intentional because it matches the implemented source rule.",
      "Matrices 1, 2, and 3 are copied through unchanged. The visible rule output uses Matrix 0."
    ],
    matrices: [
      ["Matrix 0", "Binary phase field. Ones and zeros represent two competing phases or materials."],
      ["Matrix 1", "Reserved persistent plane. Preserved by the rule."],
      ["Matrix 2", "Reserved persistent plane. Preserved by the rule."],
      ["Matrix 3", "Reserved persistent plane. Preserved by the rule."]
    ],
    applications: [
      "Visualizing surface-tension-like smoothing, annealing, and curvature-driven cleanup of noisy domains.",
      "Explaining majority/voting rules and how local consensus can create large-scale separation.",
      "Image-processing intuition for denoising binary masks and removing isolated defects.",
      "A useful qualitative model for phase ordering, not a calibrated continuum solver."
    ],
    references: [
      ["Fourmilab Cellab manual: Vote and surface tension discussion", "https://www.fourmilab.ch/cellab/classic/manual/chap4.html"],
      ["LibreTexts: Majority rule cellular automata", "https://math.libretexts.org/Bookshelves/Scientific_Computing_Simulations_and_Modeling/Introduction_to_the_Modeling_and_Analysis_of_Complex_Systems_%28Sayama%29/11%3A_Cellular_Automata_I__Modeling/11.02%3A_Examples_of_Simple_Binary_Cellular_Automata_Rules"],
      ["Vichniac: Simulating physics with cellular automata", "https://cir.nii.ac.jp/crid/1360025436158596736"]
    ]
  },
  {
    subtitle: "A one-plane computation-oriented CA inspired by Banks, von Neumann, and Codd traditions.",
    model: [
      "Banks Computer is the GPU implementation of the original BenksComp mode. The localized source text describes it as a simple Banks approach suitable for building computation circuits of arbitrary complexity, and places it in the lineage of von Neumann, Banks, and E. F. Codd.",
      "This particular browser rule is much smaller than Banks' full universal construction. Treat it as an experimental computation medium: the local configuration of four direct neighbors controls whether a cell is preserved, erased, or created. Patterns can therefore carry, block, and transform binary structure.",
      "The original C# mode also collected demographic counters for active cells and erased events. The GPU demo focuses on the spatial rule itself and leaves those counters out so it can run at high frame rate."
    ],
    rule: [
      "For every cell, the shader counts only the four von Neumann neighbors in Matrix 0: north, south, west, and east. Diagonals and the center are not included in the count.",
      "If the neighbor count is less than two, the next value keeps the current center value.",
      "If the neighbor count is exactly two and east equals west, the next value also keeps the current center value. If the neighbor count is exactly two and east differs from west, the next value becomes zero.",
      "If the neighbor count is greater than two, the next value becomes one. Matrices 1, 2, and 3 are preserved."
    ],
    matrices: [
      ["Matrix 0", "The active binary computation field. Ones can be read as signals, material, or occupied logic sites."],
      ["Matrix 1", "Reserved persistent plane. The current GPU rule does not use it, but saved states keep it."],
      ["Matrix 2", "Reserved persistent plane. Preserved by the rule."],
      ["Matrix 3", "Reserved persistent plane. Preserved by the rule."]
    ],
    applications: [
      "Demonstrating computation as local spatial dynamics rather than as sequential code.",
      "Discussing cellular automata universality, self-reproduction history, and signal-based computation.",
      "A sandbox for students to search for stable wires, collisions, gates, and population trends.",
      "A research prompt for adding diagrams and demographic charts back into the browser demo."
    ],
    references: [
      ["Banks thesis: Information Processing and Transmission in Cellular Automata", "https://www.bitsavers.org/pdf/mit/lcs/tr/MIT-LCS-TR-0081.pdf"],
      ["Codd's cellular automaton and Banks context", "https://en.wikipedia.org/wiki/Codd%27s_cellular_automaton"],
      ["Stanford Encyclopedia: Cellular Automata", "https://plato.stanford.edu/archives/spr2018/entries/cellular-automata/index.html"]
    ]
  },
  {
    subtitle: "A continuous scalar diffusion rule for heat-like smoothing and density equalization.",
    model: [
      "Heat Diffusion uses Matrix 0 as a continuous value between zero and one instead of a binary alive/dead state. Every step replaces each value with a weighted average of itself and the four direct neighbors. Random initial hot cells rapidly smooth into broader gradients.",
      "This is the most PDE-like model in the current GPU demo. It is a simple explicit finite-difference stencil for diffusion: local averaging causes sharp peaks to flatten, cold regions to warm, and the field to approach spatial equilibrium.",
      "It is useful for explaining thermal conduction, concentration diffusion, image blur, and relaxation processes. It is intentionally simple and qualitative; it is not yet calibrated with physical units, boundary conditions, or material-specific diffusion coefficients."
    ],
    rule: [
      "For every cell, the shader reads Matrix 0 at the center plus north, south, west, and east.",
      "The next Matrix 0 value is (4 * center + north + south + west + east) / 8. The center is weighted four times more strongly than any one neighbor, which makes the smoothing stable and gradual.",
      "The rule is continuous: values between zero and one are meaningful. Brush painting writes one, clearing writes zero, and random matrix fill writes binary seeds that quickly become gradients.",
      "Matrices 1, 2, and 3 are preserved unchanged."
    ],
    matrices: [
      ["Matrix 0", "Scalar heat, concentration, or density field. Zero is cold/empty; one is hot/full; intermediate values are meaningful."],
      ["Matrix 1", "Reserved persistent plane. Not used in the current heat stencil."],
      ["Matrix 2", "Reserved persistent plane. Preserved by the rule."],
      ["Matrix 3", "Reserved persistent plane. Preserved by the rule."]
    ],
    applications: [
      "Teaching diffusion equations through a direct grid-based update.",
      "Visualizing heat conduction, pollutant concentration smoothing, and relaxation toward equilibrium.",
      "Explaining finite-difference numerical methods before introducing full PDE solvers.",
      "Fast GPU demonstrations of scalar fields where matrix editing creates heat sources and sinks."
    ],
    references: [
      ["Physics LibreTexts: Heat Equation", "https://phys.libretexts.org/Bookshelves/Mathematical_Physics_and_Pedagogy/Mathematical_Methods/Heat_Equation"],
      ["Chemistry LibreTexts: Molecular Diffusion", "https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Mathematical_Methods_in_Chemistry_%28Levitus%29/12%3A_Partial_Differential_Equations/12.04%3A_Molecular_Diffusion"],
      ["Britannica: Fick's law of diffusion", "https://www.britannica.com/science/Ficks-law-of-diffusion"]
    ]
  }
];

let runner = null;
let running = true;
let pointerDown = false;
let generation = 0;
let frames = 0;
let fpsTime = performance.now();
let mode = 0;
let viewPlane = VIEW_RULE_OUTPUT;
let birthMask = parseRuleMask(birthInput.value);
let surviveMask = parseRuleMask(surviveInput.value);
let editSeed = 1;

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
    let value = (center.r * 4.0 + north.r + south.r + west.r + east.r) / 8.0;
    textureStore(stateOut, vec2i(x, y), vec4f(value, center.g, center.b, center.a));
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
    if (s.r > 0.5 && s.g > 0.5) {
      return vec4f(0.98, 0.76, 0.28, 1.0);
    }
    if (s.r > 0.5) {
      return vec4f(0.36, 0.84, 0.56, 1.0);
    }
    if (s.g > 0.5) {
      return vec4f(0.37, 0.65, 0.96, 1.0);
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
    float value = (center.r * 4.0 + north.r + south.r + west.r + east.r) / 8.0;
    outState = vec4(value, center.g, center.b, center.a);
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
  vec4 s = texelFetch(uState, ivec2(gl_FragCoord.xy), 0);

  if (uViewPlane < 4) {
    outColor = matrixColor(s, uViewPlane);
    return;
  }

  if (uMode == 1) {
    if (s.r > 0.5 && s.g > 0.5) {
      outColor = vec4(0.98, 0.76, 0.28, 1.0);
    } else if (s.r > 0.5) {
      outColor = vec4(0.36, 0.84, 0.56, 1.0);
    } else if (s.g > 0.5) {
      outColor = vec4(0.37, 0.65, 0.96, 1.0);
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

  outColor = s.r > 0.5 ? vec4(0.36, 0.84, 0.56, 1.0) : vec4(0.02, 0.025, 0.024, 1.0);
}
`;

class WebGpuRunner {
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
  constructor(canvasEl) {
    this.label = "WebGL2 ping-pong textures";
    const gl = canvasEl.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: false });
    if (!gl) {
      throw new Error("WebGL2 is not available");
    }
    this.gl = gl;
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
    gl.uniform1i(gl.getUniformLocation(this.editProgram, "uMouseY"), GRID - 1 - y);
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

function makeInitialState() {
  const data = new Uint8Array(TEXTURE_BYTES);
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const i = (y * GRID + x) * BYTES_PER_PIXEL;
      const r = Math.random();
      if (mode === 1) {
        data[i] = r > 0.72 ? 255 : 0;
        data[i + 1] = Math.random() > 0.5 ? 255 : 0;
        data[i + 2] = ((x + y) & 1) ? 255 : 0;
        data[i + 3] = 0;
      } else if (mode === 2) {
        data[i] = r > 0.72 ? 255 : 0;
        data[i + 1] = Math.random() > 0.72 ? 255 : 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
      } else if (mode === 3) {
        data[i] = r > 0.985 ? 255 : 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
      } else if (mode === 4) {
        data[i] = r > 0.52 ? 255 : 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
      } else if (mode === 6) {
        data[i] = r > 0.82 ? Math.floor(120 + Math.random() * 135) : 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
      } else {
        data[i] = r > 0.72 ? 255 : 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 0;
      }
    }
  }
  return data;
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
  mode = Number.parseInt(modelSelect.value, 10);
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

function appendParagraphs(parent, paragraphs) {
  for (const text of paragraphs) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    parent.appendChild(paragraph);
  }
}

function appendLegendSection(parent, title, paragraphs) {
  const section = document.createElement("section");
  section.className = "legend-section";
  const heading = document.createElement("h3");
  heading.textContent = title;
  section.appendChild(heading);
  appendParagraphs(section, paragraphs);
  parent.appendChild(section);
}

function appendLegendList(parent, title, items) {
  const section = document.createElement("section");
  section.className = "legend-section";
  const heading = document.createElement("h3");
  heading.textContent = title;
  const list = document.createElement("ul");
  list.className = "legend-list";
  for (const item of items) {
    const row = document.createElement("li");
    row.textContent = item;
    list.appendChild(row);
  }
  section.appendChild(heading);
  section.appendChild(list);
  parent.appendChild(section);
}

function appendMatrixRoles(parent, matrices) {
  const section = document.createElement("section");
  section.className = "legend-section";
  const heading = document.createElement("h3");
  heading.textContent = "3. Matrix Pane Roles";
  const table = document.createElement("dl");
  table.className = "matrix-table";
  for (const [name, description] of matrices) {
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = name;
    detail.textContent = description;
    table.appendChild(term);
    table.appendChild(detail);
  }
  section.appendChild(heading);
  section.appendChild(table);
  parent.appendChild(section);
}

function appendReferences(parent, references) {
  const section = document.createElement("section");
  section.className = "legend-section";
  const heading = document.createElement("h3");
  heading.textContent = "References";
  const links = document.createElement("div");
  links.className = "legend-links";
  for (const [label, url] of references) {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = label;
    links.appendChild(link);
  }
  section.appendChild(heading);
  section.appendChild(links);
  parent.appendChild(section);
}

function renderLegend() {
  const legend = MODEL_LEGENDS[mode] ?? MODEL_LEGENDS[0];
  const ruleParagraphs = mode === 0
    ? [...legend.rule, `Current browser settings: Survive ${surviveInput.value || "(empty)"}, Birth ${birthInput.value || "(empty)"}.`]
    : legend.rule;
  legendTitle.textContent = MODEL_NAMES[mode] ?? "Model";
  legendSubtitle.textContent = legend.subtitle;
  legendBody.replaceChildren();
  appendLegendSection(legendBody, "1. Model And Physical Meaning", legend.model);
  appendLegendSection(legendBody, "2. Core Cell Rule", ruleParagraphs);
  appendMatrixRoles(legendBody, legend.matrices);
  appendLegendList(legendBody, "Physical, Research, And Teaching Uses", legend.applications);
  appendReferences(legendBody, legend.references);
}

function openLegend() {
  renderLegend();
  legendModal.hidden = false;
  document.body.classList.add("modal-open");
  legendClose.focus();
}

function closeLegend() {
  legendModal.hidden = true;
  document.body.classList.remove("modal-open");
  legendButton.focus();
}

function renderLegendIfOpen() {
  if (!legendModal.hidden) {
    renderLegend();
  }
}

function seedRuleState() {
  generation = 0;
  syncParams();
  if (runner) {
    runner.upload(makeInitialState());
    renderCurrent();
  }
  updateGeneration();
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
  if (!runner || plane < 0) {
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
  if (runner && running) {
    const steps = Number.parseInt(stepsPerFrame.value, 10);
    runner.frame(steps);
    generation += steps;
    updateGeneration();
  }
  frames++;
  if (now - fpsTime >= 500) {
    fpsLabel.textContent = Math.round((frames * 1000) / (now - fpsTime)).toString();
    frames = 0;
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
  if (!runner) {
    return;
  }
  syncParams();
  const state = await runner.download();
  const payload = {
    format: FORMAT_VERSION,
    grid: GRID,
    generation,
    mode,
    modelName: MODEL_NAMES[mode],
    viewPlane,
    stepsPerFrame: Number.parseInt(stepsPerFrame.value, 10),
    brushRadius: Number.parseInt(brushRadius.value, 10),
    rules: {
      survive: surviveInput.value,
      birth: birthInput.value,
      surviveMask,
      birthMask
    },
    matrices: uint8ToBase64(state)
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
  const text = await file.text();
  const payload = JSON.parse(text);
  if (payload.format !== FORMAT_VERSION || payload.grid !== GRID || typeof payload.matrices !== "string") {
    throw new Error("Unsupported machine state file.");
  }
  const data = base64ToUint8(payload.matrices);
  if (data.length !== TEXTURE_BYTES) {
    throw new Error("Machine state matrix data has an unexpected size.");
  }
  modelSelect.value = String(payload.mode ?? 0);
  matrixSelect.value = String(payload.viewPlane ?? VIEW_RULE_OUTPUT);
  surviveInput.value = payload.rules?.survive ?? "2,3";
  birthInput.value = payload.rules?.birth ?? "3";
  stepsPerFrame.value = String(payload.stepsPerFrame ?? stepsPerFrame.value);
  brushRadius.value = String(payload.brushRadius ?? brushRadius.value);
  stepsLabel.textContent = stepsPerFrame.value;
  brushLabel.textContent = brushRadius.value;
  generation = payload.generation ?? 0;
  syncParams();
  runner.upload(data);
  renderCurrent();
  renderLegendIfOpen();
  updateGeneration();
  statusLine.textContent = "Machine state loaded.";
}

modelSelect.addEventListener("change", () => {
  syncParams();
  renderLegendIfOpen();
  renderCurrent();
});

matrixSelect.addEventListener("change", () => {
  syncParams();
  renderCurrent();
});

legendButton.addEventListener("click", openLegend);

legendClose.addEventListener("click", closeLegend);

legendModal.addEventListener("click", (event) => {
  if (event.target === legendModal) {
    closeLegend();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !legendModal.hidden) {
    closeLegend();
  }
});

seedRule.addEventListener("click", seedRuleState);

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
  running = !running;
  toggleRun.textContent = running ? "Pause" : "Run";
});

stepOnce.addEventListener("click", () => {
  if (!runner) {
    return;
  }
  syncParams();
  runner.frame(1);
  generation++;
  updateGeneration();
});

stepsPerFrame.addEventListener("input", () => {
  stepsLabel.textContent = stepsPerFrame.value;
});

brushRadius.addEventListener("input", () => {
  brushLabel.textContent = brushRadius.value;
});

surviveInput.addEventListener("input", () => {
  syncParams();
  renderLegendIfOpen();
});

birthInput.addEventListener("input", () => {
  syncParams();
  renderLegendIfOpen();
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
    syncParams();
    seedRuleState();
    requestAnimationFrame(animationLoop);
  })
  .catch((error) => {
    backendLabel.textContent = error instanceof Error ? error.message : "GPU initialization failed";
  });
