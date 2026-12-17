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
write("custom-life", (x, y, r) => [bit(r() < 0.28)]);
write("primitive-diffusion", (x, y, r) => [
  bit(x >= 180 && x < 332 && r() < 0.8), bit(r() < 0.5), bit(x & 1)
]);
write("reversible-parity", (x, y) => [
  bit((x % 128 - 64) ** 2 + (y % 128 - 64) ** 2 < 14 ** 2),
  bit((x % 128 - 64) ** 2 + (y % 128 - 64) ** 2 < 10 ** 2)
]);
write("waves", (x, y) => [bit((x % 96 - 48) ** 2 + (y % 96 - 48) ** 2 < 16)]);
write("surface-tension", (x, y, r) => [bit(r() < 0.48)]);
write("banks", (x, y, r) => [bit(r() < 0.28)]);
write("heat", (x, y, r) => [r() < 0.18 ? Math.floor(120 + 135 * r()) : 0]);
write("gm-gas", (x, y, r) => {
  // Translate the original 700-grid chamber by even offsets to preserve block parity.
  const k = x + 94, j = y + 188;
  const wall = (j === 600 && k >= 300 && k <= 400) ||
    ((k === 300 || k === 400) && j > 400 && j <= 600);
  const particle = !wall && r() < (x < 192 ? 0.64 : 0.18);
  const phase = (y & 1) * 2 + (x & 1);
  return [bit(particle), bit(r() < 0.5), phase * 85, bit(wall)];
});
