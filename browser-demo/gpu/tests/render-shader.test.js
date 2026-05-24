"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const appSource = fs.readFileSync(path.join(__dirname, "..", "src", "app.ts"), "utf8");

function extractBetween(source, start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  assert.notEqual(startIndex, -1, `Missing start marker: ${start}`);
  assert.notEqual(endIndex, -1, `Missing end marker: ${end}`);
  return source.slice(startIndex, endIndex);
}

function extractModeBlock(shader, marker, nextMarker) {
  const startIndex = shader.indexOf(marker);
  const endIndex = shader.indexOf(nextMarker, startIndex + marker.length);
  assert.notEqual(startIndex, -1, `Missing mode marker: ${marker}`);
  assert.notEqual(endIndex, -1, `Missing next mode marker: ${nextMarker}`);
  return shader.slice(startIndex, endIndex);
}

test("Primitive Diffusion rule output render ignores the scattering matrix", () => {
  const webgpuRenderShader = extractBetween(appSource, "const webgpuRenderShader = `", "const webglVertexShader");
  const webglRenderShader = extractBetween(appSource, "const webglRenderShader = `", "class WebGpuRunner");

  const webgpuPrimitiveOutput = extractModeBlock(webgpuRenderShader, "if (params.mode == 1u)", "if (params.mode == 2u)");
  const webglPrimitiveOutput = extractModeBlock(webglRenderShader, "if (uMode == 1)", "if (uMode == 2)");

  assert.match(webgpuPrimitiveOutput, /s\.r > 0\.5/);
  assert.doesNotMatch(webgpuPrimitiveOutput, /s\.g/);
  assert.match(webglPrimitiveOutput, /s\.r > 0\.5/);
  assert.doesNotMatch(webglPrimitiveOutput, /s\.g/);
});
