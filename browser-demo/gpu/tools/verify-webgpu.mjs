// Optional hardware test. Run in the GPU demo directory after npm run build.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { create, globals } from "webgpu";

// SHA-256 of the concatenated 100 lowercase hex digests from DesktopReference.cs.
const cases = [
  [7, "gm-gas", "7bcb431ca030b340761d14f6c032d4d5d837c35ae2f206cf82624123d6e7b088"],
  [1, "primitive-diffusion", "c351ff1babd76078db93e229d24058eac49f215ab38601900c8fa9c6d1c44210"],
  [3, "waves", "9b567e0f8e8bf0170575ede9e736b31e375cf5a4d11c72cc860830704d791303"]
];

// Use the same compiled compute/render pipelines with an offscreen render target.
const source = readFileSync("dist/app.js", "utf8");
const start = source.indexOf("const webgpuComputeShader");
const end = source.indexOf("function makeParams");
assert.ok(start >= 0 && end > start);
const Runner = vm.runInNewContext(source.slice(start, end) + "\nWebGpuRunner", {
  ...globals, navigator: { gpu: create([]) }, GRID: 512, BYTES_PER_PIXEL: 4, TEXTURE_BYTES: 512 * 512 * 4
});
let surface;
const runner = await Runner.create({
  getContext() {
    return {
      configure({device, format}) {
        surface = device.createTexture({
          size: [512, 512], format, usage: globals.GPUTextureUsage.RENDER_ATTACHMENT
        });
      },
      getCurrentTexture() { return surface; }
    };
  }
});
try {
  for (const [mode, name, expected] of cases) {
    runner.setParams({mode, viewPlane: 4});
    runner.upload(readFileSync("dist/states/" + name + ".bin"));
    const digest = createHash("sha256");
    for (let t = 1; t <= 100; t++) {
      runner.frame(1);
      digest.update(createHash("sha256").update(await runner.download()).digest("hex"));
    }
    assert.equal(digest.digest("hex"), expected, name);
    console.log(name, "matches desktop generations 1–100");
  }
} finally {
  runner.device.destroy();
}
