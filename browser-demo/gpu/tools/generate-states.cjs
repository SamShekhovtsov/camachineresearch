// Offline only. The browser loads the committed bytes, never a random recipe.
const fs = require("node:fs");
const path = require("node:path");
const dir = path.join(__dirname, "../states");
fs.mkdirSync(dir, { recursive: true });
const size = 512;

function write(name, fill) {
  const state = Buffer.alloc(size * size * 4);
  let seed = 0x4d474153;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      state.set(fill(x, y, random), 4 * (y * size + x));
    }
  }
  fs.writeFileSync(path.join(dir, name + ".bin"), state);
}

const bit = condition => condition ? 255 : 0;
const disk = (x, y, radius) => x*x + y*y <= radius*radius;

// Period-three Life pulsars, with room for each oscillator's largest phase.
write("custom-life", (x, y) => {
  const dx = x - 256, dy = y - 256;
  const col = Math.round(dx / 17), row = Math.round(dy / 17);
  const radius2 = col*col + row*row;
  if (radius2 > 100 || (radius2 > 0 && radius2 < 13)) return [0];
  const a = Math.abs(dx - col * 17), b = Math.abs(dy - row * 17);
  const arm = (u, v) => (u === 1 || u === 6) && v >= 2 && v <= 4;
  return [bit(arm(a, b) || arm(b, a))];
});

// A vertical dye column can broaden horizontally but cannot leave its rows.
write("primitive-diffusion", (x, y, r) => [
  bit(x >= 223 && x < 289 && y >= 128 && y < 384), bit(r() < 0.5), bit(x & 1)
]);

// Equal current and previous planes cancel the uniform interior on the first tick.
write("reversible-parity", (x, y) => [
  bit(disk(x-256, y-256, 78)), bit(disk(x-256, y-256, 78))
]);
write("waves", (x, y) => [bit(disk(x-184, y-256, 48) || disk(x-328, y-256, 48))]);
write("surface-tension", (x, y, r) => {
  const solid = disk(x-164, y-256, 68);
  const porous = disk(x-348, y-256, 68) && r() < 0.7;
  return [bit(solid || porous)];
});
write("banks", (x, y) => {
  const square = Math.max(Math.abs(x-160), Math.abs(y-256)) <= 56;
  const diamond = Math.abs(x-352) + Math.abs(y-256) <= 80;
  return [bit(square || diamond)];
});
write("heat", (x, y) => {
  const radius = Math.hypot(x-256, y-256);
  if (radius <= 48) return [255];
  if (radius >= 54 && radius <= 70) return [160];
  if (radius >= 76 && radius <= 90) return [96];
  return [0];
});
const quadrant = (x, y) => ((y & 1) * 2 + (x & 1)) * 85;
// The visible 42×63 tracer mask in the reference frame, at grid origin (231, 326).
const cloud = fs.readFileSync(path.join(__dirname, "gm-cloud.txt"), "utf8").trim().split(/\r?\n/);
write("gm-gas", (x, y, r) => {
  const wall = (y === 412 && x >= 206 && x <= 306) ||
    ((x === 206 || x === 306) && y >= 213 && y <= 412);
  const particle = cloud[y - 326]?.[x - 231] === "#";
  return [bit(particle), bit(r() < 0.5), quadrant(x, y), bit(wall)];
});

// Randomly sampled offsets, spaced at least 127 cells apart so the branches
// develop separately before competing. Keep them fixed for repeatable resets.
const nuclei = [[96, -86], [-88, 68], [41, 34], [-118, -91], [16, 159]];
write("dendrites", (x, y, r) => {
  const dx = x - 256, dy = y - 256;
  const seed = nuclei.some(([x0, y0]) => disk(dx - x0, dy - y0, 3));
  const mobile = !seed && disk(dx, dy, 218) && r() < 0.15;
  return [bit(mobile), bit(r() < 0.5), quadrant(x, y), bit(seed)];
});
