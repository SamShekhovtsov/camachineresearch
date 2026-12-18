"use strict";

declare const module: { exports: unknown };
interface Window {
  CAMachinesLegend: {
    MODEL_LEGENDS: { experiment: string[] }[];
    createLegendController(options: object): { renderIfOpen(): void };
  };
}

(function initLegendModule(root) {
const MODEL_LEGENDS = [
  {
    subtitle: "A configurable Life-like cellular automaton using the classic birth/survival notation.",
    experiment: [
      "Watch the small green shape in the center. It repeats every three steps.",
      "The ring is made of copies of the same oscillator, called a pulsar. With the default Life rules, each one cycles through three shapes while staying in place. Pause and press Step three times to see the whole ring return to its starting shape."
    ],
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
    experiment: [
      "Watch the green dye spread sideways. Its top and bottom stay level.",
      "Each row through the stripe starts with the same amount of dye. Particles can trade places only with a neighbor in the same row. The edges become fuzzy as the dye spreads left and right, but each row keeps its original particle count. At the starting speed of 50 generations per second, watch the stripe widen over ten seconds."
    ],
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
      ["Matrix 0", "The transported material or particle occupancy. This is the visible substance whose distribution diffuses or streams, and it is the only plane shown in the CA rule output view."],
      ["Matrix 1", "The collision/scattering hash plane. Randomizing this matrix is the most useful way to create mixing behavior. It is hidden from CA rule output and appears only when Matrix 1 is selected directly."],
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
    experiment: [
      "Watch the blue disk break into ripples. Purple shows the previous generation.",
      "The current disk and its memory start out identical. After one step the uniform center cancels out, leaving activity along the rim. Blue marks current cells, purple marks cells active only on the previous step, and cyan marks overlap. Switch between Matrix 0 and Matrix 1 while paused to compare the two moments."
    ],
    model: [
      "Reversible Parity demonstrates the link between past and future. The original project description calls it a simple example of reversibility: the next state depends on the current center cell, its four direct neighbors, and the center cell from the previous generation.",
      "The important idea is second-order time. Instead of storing only the present, the rule stores the present and previous state. Because XOR is its own inverse, the same information can be used to reconstruct the past from the future. This is why the model is relevant to reversible computation, digital physics, and low-dissipation logical systems.",
      "A single starting disk reveals how local changes at a boundary generate a larger, symmetric pattern."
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
    experiment: [
      "Watch two gold waves meet. The fronts disappear where they touch.",
      "Two disks fire together. Gold marks newly excited cells. The gray band behind each front is recovering and cannot fire immediately. Around generation 24 the inner fronts meet and stop, while the outer fronts keep spreading. Try Reset model and Step to see why each center goes dark."
    ],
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
    experiment: [
      "Compare the two green drops. The right one starts full of small holes.",
      "Both drops have the same radius. The solid drop on the left is a reference. On the right, the neighbors around an isolated gap usually fill it in, while larger holes can survive. Pause, reset and take a few steps to see the difference before most of the gaps close."
    ],
    model: [
      "Surface Tension is the browser version of the original Vishniac/Vichniac voting option. The localized project description says it is based on cell voting and can model continuum-like surface-tension phenomena.",
      "Each cell votes with its eight neighbors. Isolated specks and holes can disappear as larger regions settle into smoother shapes. This is why voting cellular automata are often used as simple discrete analogues for annealing, phase separation, and curvature-driven boundary motion.",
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
    experiment: [
      "Which shape loses its solid center first, the square or the diamond?",
      "The two shapes start with nearly equal areas. The square has four exposed corners. The diamond presents a staircase of corners along every edge. Each corner cell with two adjacent neighbors switches off, so the diamond shrinks faster and leaves a thin cross. Compare the outlines after 25 steps."
    ],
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
    experiment: [
      "Watch the dark gaps between the hot disk and its two rings warm up.",
      "Gold is hot and dark blue is cold. The center starts hottest, the inner ring is cooler and the outer ring is coolest. Each step shares heat with neighboring cells. As the bright edges cool, the gaps brighten and the separate rings start to blend. At 12 generations per second, watch the gaps brighten over the first few seconds."
    ],
    model: [
      "Heat Diffusion uses Matrix 0 as a continuous value between zero and one instead of a binary alive/dead state. Every step replaces each value with a weighted average of itself and the four direct neighbors. The temperature is stored in 256 levels, so very small changes can round away.",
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
  },
  {
    subtitle: "A dense lattice-gas model with colored-particle collisions, scattering bits, phase rotation, and walls.",
    experiment: [
      "Watch the small cloud of green gas spread inside the red cup and gradually escape through the open top.",
      "Imagine two gases. The green cells mark the gas we are tracking. Dark space represents the surrounding, invisible gas. The model tracks one color per site, so the background needs no separate particle layer. The red lines are solid walls.",
      "The 749 marked particles start together near the bottom of the cup. First the cloud widens until it reaches the side walls. Give it a few thousand generations to reach the opening. The green specks become more widely spaced, but their total number stays the same. Reset model brings them back together."
    ],
    model: [
      "GM Gas represents a dense gas with two colors. Each site outside the walls holds either a marked or an unmarked particle. The colors let you follow mixing even when the total density stays constant.",
      "Particles exchange places within small blocks. Wall contact and diagonal collisions keep the colors in place for a step. Repeated exchanges across shifting blocks produce diffusion."
    ],
    rule: [
      "Each cell reads Matrix 2 as a four-state quadrant phase: 0, 1, 2, or 3. The phase selects a rotated triplet of incoming neighbor samples: clockwise, counterclockwise, and opposite.",
      "Read the three neighbors in clockwise, counterclockwise, opposite order. Phase 0 reads E, S, SE. Phase 1 reads S, W, SW. Phase 2 reads N, E, NE. Phase 3 reads W, N, NW. The top row is north and the edges wrap.",
      "The wall test is true if the current wall cell, the clockwise wall, the counterclockwise wall, or the opposite wall is set in Matrix 3. The collision test is true when center.Matrix0 equals opposite.Matrix0, clockwise.Matrix0 equals counterclockwise.Matrix0, and the center differs from the clockwise value.",
      "Matrix 1 evolves by next.Matrix1 = (opposite.Matrix1 AND counterclockwise.Matrix1) XOR clockwise.Matrix1 XOR center.Matrix1. Matrix 2 evolves by next.Matrix2 = 3 - currentPhase, rotating the lattice orientation.",
      "If the wall test or collision test is true, Matrix 0 keeps the center particle value. Otherwise the rule chooses either the counterclockwise or clockwise incoming particle: if center.Matrix1 XOR clockwise.Matrix1 XOR counterclockwise.Matrix1 XOR opposite.Matrix1 is zero, choose counterclockwise; otherwise choose clockwise."
    ],
    matrices: [
      ["Matrix 0", "Green marks the tracked gas (1). Dark cells outside the walls represent the surrounding gas (0)."],
      ["Matrix 1", "Scattering bits evolve across the entire grid and choose the direction of each exchange. Reset model restores the initial pattern."],
      ["Matrix 2", "Every 2×2 block starts with phases 0, 1 across the top and 2, 3 below. Each step replaces phase p with 3 − p, shifting the block boundaries. Reset model restores this pattern."],
      ["Matrix 3", "Wall and obstacle plane. Particles are blocked when the current local collision neighborhood touches this plane."]
    ],
    applications: [
      "Qualitative demonstrations of dense-gas diffusion and mixing from local particle rules.",
      "Teaching lattice-gas automata before discussing lattice-Boltzmann and continuum fluid methods.",
      "Exploring wall interactions, chamber geometry, and equilibration by editing Matrix 3 and Matrix 1.",
      "Showing how hidden collision/scattering planes can influence material transport without being part of the direct CA rule output."
    ],
    references: [
      ["Lattice gas automaton", "https://en.wikipedia.org/wiki/Lattice_gas_automaton"],
      ["Toffoli and Margolus: Cellular Automata Machines context", "https://cell-auto.com/bbm/2d/index.html"],
      ["Britannica: Diffusion", "https://www.britannica.com/science/diffusion"]
    ]
  },
  {
    subtitle: "Diffusion-limited aggregation around five scattered seeds.",
    experiment: [
      "Watch five gold crystals compete for blue particles as their branches grow toward one another.",
      "Each gold dot is a seed. Blue particles drift until they stick to a seed or branch. Every new attachment gives other particles another place to stick.",
      "At 100 generations per second, compare the five clusters after five seconds and again after thirty. Look for gaps where neighboring branches have used up the particles between them. Select Matrix 3 to see only the crystals. Reset model restores the same five starting positions."
    ],
    model: [
      "A dendrite is a branching structure. The cluster grows by capturing nearby particles as they diffuse. Growth slows as the surrounding material runs out.",
      "Try adding a sixth seed. Pause, select Matrix 3 and paint a small dot between two clusters. Return to CA rule output and press Run. How much space does the new crystal have to grow?"
    ],
    rule: [
      "Each step partitions the grid into 2×2 blocks. In a block without gold, the four scattering bits choose which way the mobile particles rotate. Even parity takes the counterclockwise neighbor and odd parity takes the clockwise neighbor.",
      "If any site in the block is solid, every mobile particle in that block sticks at its current position. The existing solid remains in place. This includes diagonal contact.",
      "The scattering bits evolve in both cases. Each new bit is the opposite bit AND the counterclockwise bit, then XOR with the clockwise and center bits. The phase changes from p to 3 − p so the next step groups different neighbors. Edges wrap."
    ],
    matrices: [
      ["Matrix 0", "Mobile particles, drawn in blue. This plane empties as the crystal grows."],
      ["Matrix 1", "Scattering bits control the direction of motion throughout the field."],
      ["Matrix 2", "Four quadrant phases place each cell in its current 2×2 block. Reset model restores the regular lattice."],
      ["Matrix 3", "The five gold seeds and all attached particles. Paint here to add growth centers."]
    ],
    applications: [
      "Compare branching from one seed with growth from several competing seeds.",
      "Explore how the supply of mobile particles affects the space between branches."
    ],
    references: [
      ["CA Machines desktop rule · Dendrit.cs", "https://github.com/SamShekhovtsov/camachineresearch/blob/browserPerformance/CA.Modes/Dendrit.cs"]
    ]
  }
];

function buildRuleParagraphs(legend, mode, lifeRules) {
  if (mode !== 0) {
    return legend.rule;
  }
  const survive = lifeRules.survive || "(empty)";
  const birth = lifeRules.birth || "(empty)";
  return [...legend.rule, `Current browser settings: Survive ${survive}, Birth ${birth}.`];
}

function appendParagraphs(documentRef, parent, paragraphs) {
  for (const text of paragraphs) {
    const paragraph = documentRef.createElement("p");
    paragraph.textContent = text;
    parent.appendChild(paragraph);
  }
}

function appendLegendSection(documentRef, parent, title, paragraphs) {
  const section = documentRef.createElement("section");
  section.className = "legend-section";
  const heading = documentRef.createElement("h3");
  heading.textContent = title;
  section.appendChild(heading);
  appendParagraphs(documentRef, section, paragraphs);
  parent.appendChild(section);
}

function appendLegendList(documentRef, parent, title, items) {
  const section = documentRef.createElement("section");
  section.className = "legend-section";
  const heading = documentRef.createElement("h3");
  heading.textContent = title;
  const list = documentRef.createElement("ul");
  list.className = "legend-list";
  for (const item of items) {
    const row = documentRef.createElement("li");
    row.textContent = item;
    list.appendChild(row);
  }
  section.appendChild(heading);
  section.appendChild(list);
  parent.appendChild(section);
}

function appendMatrixRoles(documentRef, parent, matrices) {
  const section = documentRef.createElement("section");
  section.className = "legend-section";
  const heading = documentRef.createElement("h3");
  heading.textContent = "3. Matrix Pane Roles";
  const table = documentRef.createElement("dl");
  table.className = "matrix-table";
  for (const [name, description] of matrices) {
    const term = documentRef.createElement("dt");
    const detail = documentRef.createElement("dd");
    term.textContent = name;
    detail.textContent = description;
    table.appendChild(term);
    table.appendChild(detail);
  }
  section.appendChild(heading);
  section.appendChild(table);
  parent.appendChild(section);
}

function appendReferences(documentRef, parent, references) {
  const section = documentRef.createElement("section");
  section.className = "legend-section";
  const heading = documentRef.createElement("h3");
  heading.textContent = "References";
  const links = documentRef.createElement("div");
  links.className = "legend-links";
  for (const [label, url] of references) {
    const link = documentRef.createElement("a");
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

function createLegendController(options) {
  const documentRef = options.document;
  const modelNames = options.modelNames;
  const getMode = options.getMode;
  const getLifeRules = options.getLifeRules;
  const elements = options.elements;
  const button = elements.button;
  const modal = elements.modal;
  const close = elements.close;
  const title = elements.title;
  const subtitle = elements.subtitle;
  const body = elements.body;

  function render() {
    const mode = getMode();
    const legend = MODEL_LEGENDS[mode] || MODEL_LEGENDS[0];
    title.textContent = modelNames[mode] || "Model";
    subtitle.textContent = legend.subtitle;
    body.replaceChildren();
    body.scrollTop = 0;
    appendLegendSection(documentRef, body, "What to watch", legend.experiment);
    appendLegendSection(documentRef, body, "1. Model And Physical Meaning", legend.model);
    appendLegendSection(documentRef, body, "2. Core Cell Rule", buildRuleParagraphs(legend, mode, getLifeRules()));
    appendMatrixRoles(documentRef, body, legend.matrices);
    appendLegendList(documentRef, body, "Physical, Research, And Teaching Uses", legend.applications);
    appendReferences(documentRef, body, legend.references);
  }

  function open() {
    render();
    modal.hidden = false;
    documentRef.body.classList.add("modal-open");
    close.focus();
  }

  function closeModal() {
    modal.hidden = true;
    documentRef.body.classList.remove("modal-open");
    button.focus();
  }

  function renderIfOpen() {
    if (!modal.hidden) {
      render();
    }
  }

  function handleBackdropClick(event) {
    if (event.target === modal) {
      closeModal();
    }
  }

  function handleKeydown(event) {
    if (event.key === "Escape" && !modal.hidden) {
      closeModal();
    }
  }

  button.addEventListener("click", open);
  close.addEventListener("click", closeModal);
  modal.addEventListener("click", handleBackdropClick);
  documentRef.addEventListener("keydown", handleKeydown);

  return {
    render,
    open,
    close: closeModal,
    renderIfOpen,
    destroy() {
      button.removeEventListener("click", open);
      close.removeEventListener("click", closeModal);
      modal.removeEventListener("click", handleBackdropClick);
      documentRef.removeEventListener("keydown", handleKeydown);
    }
  };
}

const api = {
  MODEL_LEGENDS,
  buildRuleParagraphs,
  createLegendController
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = api;
}
root.CAMachinesLegend = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
