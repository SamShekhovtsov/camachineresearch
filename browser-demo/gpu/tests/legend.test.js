"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const legendModule = require("../dist/legend.js");

const MODEL_NAMES = [
  "Custom Life",
  "Primitive Diffusion",
  "Reversible Parity",
  "Greenberg-Hastings Waves",
  "Surface Tension",
  "Banks Computer",
  "Heat Diffusion",
  "GM Gas",
  "Dendrite Growth"
];

class FakeClassList {
  constructor() {
    this.values = new Set();
  }

  add(value) {
    this.values.add(value);
  }

  remove(value) {
    this.values.delete(value);
  }

  contains(value) {
    return this.values.has(value);
  }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.eventListeners = new Map();
    this.classList = new FakeClassList();
    this.className = "";
    this.hidden = false;
    this.href = "";
    this.rel = "";
    this.target = "";
    this.textContent = "";
    this.focusCount = 0;
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  replaceChildren(...children) {
    this.children = children;
  }

  addEventListener(type, handler) {
    const handlers = this.eventListeners.get(type) || [];
    handlers.push(handler);
    this.eventListeners.set(type, handlers);
  }

  removeEventListener(type, handler) {
    const handlers = this.eventListeners.get(type) || [];
    this.eventListeners.set(type, handlers.filter((item) => item !== handler));
  }

  dispatchEvent(event) {
    event.target = event.target || this;
    for (const handler of this.eventListeners.get(event.type) || []) {
      handler(event);
    }
  }

  focus() {
    this.focusCount++;
  }
}

class FakeDocument {
  constructor() {
    this.body = new FakeElement("body");
    this.eventListeners = new Map();
  }

  createElement(tagName) {
    return new FakeElement(tagName);
  }

  addEventListener(type, handler) {
    const handlers = this.eventListeners.get(type) || [];
    handlers.push(handler);
    this.eventListeners.set(type, handlers);
  }

  removeEventListener(type, handler) {
    const handlers = this.eventListeners.get(type) || [];
    this.eventListeners.set(type, handlers.filter((item) => item !== handler));
  }

  dispatchEvent(event) {
    for (const handler of this.eventListeners.get(event.type) || []) {
      handler(event);
    }
  }
}

function collectText(element) {
  return [
    element.textContent,
    ...element.children.map((child) => collectText(child))
  ].filter(Boolean).join(" ");
}

function createElements(documentRef) {
  return {
    button: documentRef.createElement("button"),
    modal: documentRef.createElement("div"),
    close: documentRef.createElement("button"),
    title: documentRef.createElement("h2"),
    subtitle: documentRef.createElement("p"),
    body: documentRef.createElement("div")
  };
}

test("legend metadata covers every browser model", () => {
  assert.equal(legendModule.MODEL_LEGENDS.length, MODEL_NAMES.length);
  for (const legend of legendModule.MODEL_LEGENDS) {
    assert.ok(legend.subtitle.length > 0);
    assert.ok(legend.experiment.length >= 2);
    assert.ok(legend.model.length >= 1);
    assert.ok(legend.rule.length >= 1);
    assert.equal(legend.matrices.length, 4);
    assert.ok(legend.applications.length >= 1);
    assert.ok(legend.references.length >= 1);
  }
});

test("custom Life legend includes the current rule settings", () => {
  const paragraphs = legendModule.buildRuleParagraphs(
    legendModule.MODEL_LEGENDS[0],
    0,
    { survive: "1,2,5", birth: "3,6" }
  );
  assert.match(paragraphs.at(-1), /Survive 1,2,5, Birth 3,6/);
});

test("legend controller opens, rerenders, closes, and unregisters handlers", () => {
  const documentRef = new FakeDocument();
  const elements = createElements(documentRef);
  elements.modal.hidden = true;
  let mode = 0;

  const controller = legendModule.createLegendController({
    document: documentRef,
    modelNames: MODEL_NAMES,
    getMode: () => mode,
    getLifeRules: () => ({ survive: "2,3", birth: "3" }),
    elements
  });

  elements.button.dispatchEvent({ type: "click" });
  assert.equal(elements.modal.hidden, false);
  assert.equal(elements.title.textContent, "Custom Life");
  assert.equal(elements.close.focusCount, 1);
  assert.ok(documentRef.body.classList.contains("modal-open"));
  assert.match(collectText(elements.body), /Core Cell Rule/);
  assert.match(collectText(elements.body), /Matrix Pane Roles/);
  assert.match(collectText(elements.body), /What to watch.*pulsar/);

  mode = 3;
  controller.renderIfOpen();
  assert.equal(elements.title.textContent, "Greenberg-Hastings Waves");
  assert.match(elements.subtitle.textContent, /excitable-media/);

  mode = 7;
  controller.renderIfOpen();
  assert.match(collectText(elements.body), /green gas.*red cup.*invisible gas/);

  mode = 8;
  controller.renderIfOpen();
  assert.equal(elements.title.textContent, "Dendrite Growth");
  assert.match(collectText(elements.body), /five gold crystals.*blue particles.*Matrix 3/);

  documentRef.dispatchEvent({ type: "keydown", key: "Escape" });
  assert.equal(elements.modal.hidden, true);
  assert.equal(elements.button.focusCount, 1);
  assert.equal(documentRef.body.classList.contains("modal-open"), false);

  controller.destroy();
  elements.button.dispatchEvent({ type: "click" });
  assert.equal(elements.modal.hidden, true);
});
