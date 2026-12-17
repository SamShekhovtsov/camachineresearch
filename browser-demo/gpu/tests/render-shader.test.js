"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const appSource = fs.readFileSync(path.join(__dirname, "..", "dist", "app.js"), "utf8");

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

function extractIfBlock(shader, marker) {
  const startIndex = shader.indexOf(marker);
  assert.notEqual(startIndex, -1, `Missing mode marker: ${marker}`);
  const openIndex = shader.indexOf("{", startIndex);
  assert.notEqual(openIndex, -1, `Missing opening brace for: ${marker}`);
  let depth = 0;
  for (let i = openIndex; i < shader.length; i++) {
    if (shader[i] === "{") {
      depth++;
    } else if (shader[i] === "}") {
      depth--;
      if (depth === 0) {
        return shader.slice(startIndex, i + 1);
      }
    }
  }
  throw new Error(`Missing closing brace for: ${marker}`);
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

test("GM Gas rule output render shows particles and walls without scattering or phase planes", () => {
  const webgpuRenderShader = extractBetween(appSource, "const webgpuRenderShader = `", "const webglVertexShader");
  const webglRenderShader = extractBetween(appSource, "const webglRenderShader = `", "class WebGpuRunner");

  const webgpuGmOutput = extractIfBlock(webgpuRenderShader, "if (params.mode == 7u)");
  const webglGmOutput = extractIfBlock(webglRenderShader, "if (uMode == 7)");

  assert.match(webgpuGmOutput, /s\.r > 0\.5/);
  assert.match(webgpuGmOutput, /s\.a > 0\.5/);
  assert.doesNotMatch(webgpuGmOutput, /s\.g/);
  assert.doesNotMatch(webgpuGmOutput, /s\.b/);
  assert.match(webglGmOutput, /s\.r > 0\.5/);
  assert.match(webglGmOutput, /s\.a > 0\.5/);
  assert.doesNotMatch(webglGmOutput, /s\.g/);
  assert.doesNotMatch(webglGmOutput, /s\.b/);
});
