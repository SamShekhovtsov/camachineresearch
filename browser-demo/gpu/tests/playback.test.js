const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const dist = path.join(__dirname, "../dist");
const names = ["custom-life", "primitive-diffusion", "reversible-parity", "waves",
  "surface-tension", "banks", "heat", "gm-gas", "dendrites"];
const read = name => fs.readFileSync(path.join(dist, "states", name + ".bin"));

// Exercise the shipped controls with a deterministic clock and a recording GPU.
async function demo() {
  const elements = {};
  const calls = [];
  let now = 0, tick;
  const renderer = {
    setParams(params) { this.params = params; },
    upload(data) { this.data = Buffer.from(data); },
    frame(n) { calls.push(n); }
  };
  const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
  for (const [, id, attrs] of html.matchAll(/id="([^"]+)"([^>]*)>/g)) {
    elements[id] = {
      value: attrs.match(/value="([^"]+)"/)?.[1] ?? "0", style: {},
      addEventListener(event, handler) { this[event] = handler; },
      setAttribute(key, value) { this[key] = value; }
    };
  }
  const env = {
    document: { getElementById: id => elements[id] },
    window: { CAMachinesLegend: {
      MODEL_LEGENDS: require("../dist/legend.js").MODEL_LEGENDS,
      createLegendController: () => ({ renderIfOpen() {} })
    } },
    performance: { now: () => now },
    requestAnimationFrame(callback) { tick = callback; },
    fetch: async url => ({ok: true, arrayBuffer: async () => fs.readFileSync(path.join(dist, url))}),
    renderer
  };
  const source = fs.readFileSync(path.join(dist, "app.js"), "utf8");
  vm.runInNewContext(source.replace(/createRunner\(\)\s*\.then/, "Promise.resolve(renderer).then"), env);
  await new Promise(resolve => setImmediate(resolve));
  return { elements, renderer, calls, env, frame(time) { now = time; tick(now); } };
}

test("each model replaces every matrix, resets the view, and starts from its own file", async () => {
  const {elements: ui, renderer, frame} = await demo();
  assert.deepEqual(renderer.data, read(names[0]));
  const defaults = [2, 50, 8, 5, 1, 4, 12, 100, 100];
  let now = 0;
  for (const [index, name] of names.entries()) {
    ui.speed.value = "0";
    ui.speed.input();
    ui.matrixSelect.value = "1";
    ui.matrixSelect.change();
    renderer.data.fill(99);
    ui.modelSelect.value = String(index);
    await ui.modelSelect.change();
    assert.equal(renderer.params.mode, index);
    assert.equal(ui.statusLine.textContent, require("../dist/legend.js").MODEL_LEGENDS[index].experiment[0]);
    assert.equal(renderer.params.viewPlane, 4);
    assert.equal(ui.generation.textContent, "0");
    assert.equal(renderer.data.length, 512 * 512 * 4);
    assert.deepEqual(renderer.data, read(name));
    assert.equal(ui.speedLabel.textContent, String(defaults[index]));
    now += 1000 / defaults[index];
    frame(now - 1);
    assert.equal(ui.generation.textContent, "0");
    frame(now);
    assert.equal(ui.generation.textContent, "1");
  }
  ui.toggleRun.click();
  ui.speed.value = "1";
  ui.speed.input();
  renderer.data.fill(0);
  await ui.seedRule.click();
  assert.equal(ui.speedLabel.textContent, "0.5");
  assert.deepEqual(renderer.data, read("dendrites"));
  assert.equal(ui.toggleRun.textContent, "Run");
});

test("100 generations per second works across display rates without replaying time spent away", async () => {
  for (const fps of [20, 30, 60, 120]) {
    const {elements: ui, frame, calls} = await demo();
    ui.speed.value = ui.speed.max;
    ui.speed.input();
    assert.equal(ui.speedLabel.textContent, "100");
    for (let i = 1; i <= fps * 3; i++) frame(i * 1000 / fps);
    assert.equal(ui.generation.textContent, "300");
    assert.equal(calls.reduce((a, b) => a + b, 0), 300);
    frame(60000);
    assert.equal(ui.generation.textContent, "301");
    ui.stepOnce.click();
    frame(61000);
    assert.equal(ui.generation.textContent, "302");
  }
});

test("slow playback respects elapsed time, pause, single step and inactive tabs", async () => {
  const {elements: ui, frame, calls} = await demo();
  for (let t = 0; t <= 1000; t += 5) frame(t);
  assert.equal(ui.generation.textContent, "2");
  ui.speed.value = "0";
  ui.speed.input();
  frame(4999);
  assert.equal(ui.generation.textContent, "2");
  frame(5000);
  assert.equal(ui.generation.textContent, "3");
  frame(60000);
  assert.equal(ui.generation.textContent, "4");
  ui.stepOnce.click();
  frame(70000);
  assert.equal(ui.generation.textContent, "5");
  assert.ok(calls.every(n => n === 0 || n === 1));
});

test("late and malformed responses cannot overwrite the selected model", async () => {
  const {elements: ui, env, renderer, frame} = await demo();
  let release;
  const fetch = env.fetch;
  env.fetch = url => new Promise(resolve => { release = () => resolve(fetch(url)); });
  ui.modelSelect.value = "1";
  const waiting = ui.modelSelect.change();
  env.fetch = fetch;
  ui.modelSelect.value = "7";
  await ui.modelSelect.change();
  release();
  await waiting;
  assert.deepEqual(renderer.data, read("gm-gas"));
  env.fetch = async () => ({ok: true, arrayBuffer: async () => new Uint8Array(3)});
  await ui.seedRule.click();
  frame(1000);
  assert.match(ui.statusLine.textContent, /Reset model/);
  assert.equal(ui.generation.textContent, "0");
  env.fetch = fetch;
  await ui.seedRule.click();
  assert.equal(ui.field.hidden, false);
});

test("initial experimental data covers 5–25% of Matrix 0 independently of supporting planes", () => {
  for (const name of names) {
    if (name === "gm-gas") continue; // The reference cloud has its own exact mask below.
    const data = read(name);
    let active = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]) active++;
    const fraction = active / (512 * 512);
    assert.ok(fraction >= 0.05 && fraction <= 0.25, name + " coverage " + fraction);
  }
});

test("GM Gas starts inside the cup with the desktop quadrant lattice and full-field scattering", () => {
  const data = read("gm-gas");
  const mask = fs.readFileSync(path.join(__dirname, "../tools/gm-cloud.txt"), "utf8").trim().split(/\r?\n/);
  let walls = 0, tracer = 0, scattering = 0;
  for (let i = 0; i < data.length; i += 4) {
    const x = i / 4 % 512, y = Math.floor(i / 2048);
    assert.equal(data[i + 2], 85 * (2 * (y % 2) + x % 2));
    const wall = (y === 412 && x >= 206 && x <= 306) ||
      ((x === 206 || x === 306) && y >= 213 && y <= 412);
    assert.equal(data[i + 3], wall ? 255 : 0);
    if (wall) { walls++; assert.equal(data[i], 0); }
    assert.equal(data[i], mask[y - 326]?.[x - 231] === "#" ? 255 : 0);
    assert.ok(data[i + 1] === 0 || data[i + 1] === 255);
    scattering += data[i + 1] / 255;
    if (data[i]) {
      assert.ok(x > 206 && x < 306 && y >= 213 && y < 412);
      tracer++;
    }
  }
  assert.equal(walls, 499);
  assert.equal(tracer, 749);
  assert.ok(Math.abs(scattering - 131072) < 2000);
});

test("dendrite growth starts with separate mobile and solid cells on a regular lattice", () => {
  const data = read("dendrites");
  let mobile = 0, solid = 0;
  for (let i = 0; i < data.length; i += 4) {
    const x = i / 4 % 512, y = Math.floor(i / 2048);
    assert.equal(data[i + 2], 85 * (2 * (y % 2) + x % 2));
    assert.equal(data[i] & data[i + 3], 0);
    mobile += data[i] / 255;
    solid += data[i + 3] / 255;
  }
  assert.equal(mobile, 22295);
  assert.equal(solid, 145);
  // Each solid disk has one topmost cell with no neighbor above or beside it.
  const occupied = (x, y) => data[4 * (512 * y + x) + 3] === 255;
  const tips = [];
  for (let y = 1; y < 511; y++) {
    for (let x = 1; x < 511; x++) {
      if (occupied(x, y) && !occupied(x, y - 1) && !occupied(x - 1, y) && !occupied(x + 1, y)) {
        for (const [a, b] of tips) assert.ok(Math.hypot(x - a, y - b) >= 127);
        tips.push([x, y]);
      }
    }
  }
  assert.equal(tips.length, 5);
});
