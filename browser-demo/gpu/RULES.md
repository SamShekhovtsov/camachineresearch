# Browser rule audit

The C# rules in `CA.Modes` agree between `master` (a02d60d) and `dev` (5104bee).
Neither tree contains C++ source. The desktop UI calls the model's `Test` method
in `CA.UI/Visualization/TransitionsLogic.cs`. Compare one generation per call.

## GM Gas

In `GM_GAS.cs`, j is the row and k is the column. The earlier shaders transposed
the neighborhood and the initial lattice. The two mistakes partly cancelled each
other on generated fields but gave wrong results for desktop-oriented matrices.
The WebGL display also inverted the rows relative to the saved data. Row zero
is now the top row on both backends, including during painting.

| Phase | Clockwise | Counterclockwise | Opposite |
| --- | --- | --- | --- |
| 0 | East | South | Southeast |
| 1 | South | West | Southwest |
| 2 | North | East | Northeast |
| 3 | West | North | Northwest |

The two rows of each initial 2×2 block are 0,1 and 2,3, as in
`CellFieldUI.KvadroReshotka`. Edges wrap. All four cells hold their occupancy
if the block contains any wall or exactly two diagonally opposite particles.
Otherwise even scattering parity selects the counterclockwise input, odd
parity the clockwise input. Scattering evolves even in blocked cells by
`(opposite & counterclockwise) ^ clockwise ^ center`. Each phase becomes
`3 - phase`. Walls persist. Rendering gives occupied cells priority over walls.
GPU output textures serve as the desktop's temporary matrices 4–6.

The desktop inserts a chamber on the first call, with walls at columns 300
and 400 on rows 401–600 and a floor on row 600. The 512-grid preset translates
this chamber 94 columns left and 188 rows up so it fits without resizing or
changing phase alignment. The chamber is part of the file and can be edited.
The dense left strip and scattering bits are a reproducible demonstration
chosen for the browser. The C# rule does not specify those initial particles.

## Other models

| Model | Desktop source and comparison |
| --- | --- |
| Primitive Diffusion | `Primitiv_Deffusion.cs` uses horizontal transport and a five-input scattering update. The snapshot follows `BinarReshotca` by alternating phase by column only. |
| Greenberg-Hastings Waves | `GreenbergEndGastings.cs` uses orthogonal excitation, with previous activity copied to the refractory plane. |
| Custom Life | `UserOptions.cs` describes eight neighbors excluding the center. The preset uses B3/S23. |
| Reversible Parity | `ParityFlip.cs` describes XOR of center, four orthogonal neighbors and history. History receives the prior center. |
| Surface Tension | `VishnaksOptions.cs` counts the center and eight neighbors. Counts of 4 or 6–9 produce a live cell. |
| Banks Computer | `BenksComp.cs` uses four neighbors. With two active neighbors, a corner clears and an opposite pair holds. The browser omits demographic counters. |
| Heat Diffusion | Browser-only weighted average. Explicit byte rounding makes half-way values consistent across GPUs. No direct desktop reference was found. |

The desktop updates for Life, Parity, Surface Tension and Banks are commented
out. Their comparisons are against the formulas in those comments.

## Verification

All eight snapshots were run through the compiled WGSL and GLSL ES compute
rules using Dawn and desktop OpenGL with GLSL ES support. All four matrix
bytes agreed at every cell for generations 1–100. For GM Gas, Primitive
Diffusion and Waves the same comparisons also matched executed C# output.
These checks exercise the supplied starting states, not every possible input.

For the optional hardware check, build the demo, install `webgpu@0.6.2`
locally with `npm install --no-save --package-lock=false webgpu@0.6.2`,
then run `node tools/verify-webgpu.mjs`. No GPU package is needed on Render.

To regenerate the desktop reference, compile `tools/DesktopReference.cs`
with the .NET Framework compiler, `/unsafe /platform:x86` and references to
`CA.Modes.dll` and `CA.DynamicModels.dll`. Put the executable beside those
libraries and run it from this directory with `gm-gas`, `primitive-diffusion`
or `waves`. The harness consumes the one-time wall setup with zero iterations
before loading the saved matrices. Each line gives the generation and SHA-256
of its row-major RGBA bytes. Regenerate the expected hashes only after reviewing
intentional changes to the snapshots or reference implementation.
