# CA Machines GPU Browser Demo

This branch contains the performance-oriented browser demo.

The simulation state lives in GPU textures and advances through ping-pong passes:

1. texture A is read as the current CA state,
2. texture B is written as the next CA state,
3. the textures swap,
4. the current texture is rendered directly to the canvas.

The app uses WebGPU when available and falls back to WebGL2.

## Interaction

- Selecting a model restores all four saved matrices at generation zero, shows the composite output and starts playback at the model's default rate.
- Adjust **Generations per second** from 0.25 (one update every four seconds) to 100. Step pauses and advances exactly once. At high rates the GPU can calculate several generations per display frame. The actual rate depends on the device and browser.
- Use `Display / edit matrix` to switch between composite rule output and raw Matrix 0-3 views.
- Select Matrix 0-3 to clear it, randomize it, or paint directly on the canvas.
- Left-drag paints ones into the selected matrix; right-drag erases to zero.
- `Reset model` restores the same starting matrices and keeps the current playback speed and pause state.
- `Save State` exports the active rule, settings, generation, and all four matrices to a `.camgpu` file.
- `Load State` restores a saved `.camgpu` file.

## Starting speeds

| Experiment | Generations per second | What to watch |
| --- | ---: | --- |
| Custom Life | 2 | The pulsar repeats every 1.5 seconds. |
| Primitive Diffusion | 50 | Dye spreads gradually along each row. |
| Reversible Parity | 8 | Ripples move through the disk. |
| Greenberg-Hastings Waves | 5 | The fronts meet after about five seconds. |
| Surface Tension | 1 | Small holes fill within the first few steps. |
| Banks Computer | 4 | Compare the two shapes as their corners recede. |
| Heat Diffusion | 12 | The cool gaps between rings brighten. |
| GM Gas | 100 | A small green cloud expands near the bottom of the cup and gradually escapes. |
| Dendrite Growth | 100 | Five scattered seeds grow branches and compete for blue particles. |

## Starting states

Each file in `states/` stores one complete 512×512 grid in row-major order from
the top left. Four bytes per cell encode matrices 0–3 in RGBA order. Binary
values are 0 or 255. GM Gas and Dendrite Growth phases use 0, 85, 170 and 255. Heat uses scalar bytes.
The files are served alongside the scripts. Run `node tools/generate-states.cjs`
only to deliberately regenerate the snapshots. See [rule audit](RULES.md).

## Run

Use Node.js 22 or 24 and npm to build the site. Serve the output on localhost
for WebGPU support. The example uses Python for local previews.

```powershell
cd browser-demo\gpu
npm ci --include=dev
npm run build
python -m http.server 5174 --directory dist
```

Then open `http://localhost:5174`.

## Deploy a separate Render static site

Choose **New → Static Site**, connect the GitHub repository and enter these settings.

| Setting | Value |
| --- | --- |
| Name | `ca-machines-gpu` |
| Branch | `browserPerformance` |
| Root Directory | `browser-demo/gpu` |
| Build Command | `npm ci --include=dev && npm run build && npm test` |
| Publish Directory | `dist` |
| Environment variable | `SKIP_INSTALL_DEPS=true` |
| Auto-Deploy | On Commit |

Alternatively, create a new Blueprint from this branch's root `render.yaml`.
Use only one setup method. Leave the existing Canvas site on `browserMVP1`.

The build compiles both TypeScript files and copies the contents of `public/`
to the site root. Only put files intended for public access there.
After deployment, check the GPU backend label, generation count, Legend and both
Investor Documents links on the HTTPS site.

- `/docs/CA-Machines-Investor-Brief.pdf`
- `/docs/CA-Machines-Investor-Pitch-Expanded.pdf`

## Test

After building, test the compiled legend, shader source and published assets.

```powershell
npm test
```

## Run With Docker

The container serves the checked-in JavaScript snapshots and public files with Python.
Render compiles fresh JavaScript from TypeScript. GPU work runs in the browser.

```powershell
cd browser-demo\gpu
docker build -t ca-machines-gpu:local .
docker run --rm -p 5174:5174 ca-machines-gpu:local
```

Then open `http://localhost:5174`.

## Run With Docker Compose

```powershell
cd browser-demo\gpu
docker compose up --build
```

Then open `http://localhost:5174`.

Stop it with:

```powershell
docker compose down
```

## Files

- `src/app.ts` is the TypeScript source.
- `src/legend.ts` contains Legend copy, rendering, and modal event wiring.
- `app.js` is the browser-ready JavaScript generated from the TypeScript source.
- `legend.js` is the browser-ready Legend script generated from `src/legend.ts`.
- `tests/legend.test.js` covers Legend metadata and modal behavior.
- `index.html` and `styles.css` provide the UI.
