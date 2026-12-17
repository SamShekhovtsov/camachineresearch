const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");

test("published site includes the GPU scripts, styles and both investor PDFs", () => {
  const dist = join(__dirname, "..", "dist");
  const html = readFileSync(join(dist, "index.html"), "utf8");
  for (const file of ["styles.css", "legend.js", "app.js"]) {
    assert.ok(html.includes(`"./${file}"`));
    assert.ok(readFileSync(join(dist, file)).length);
  }
  for (const name of ["Brief", "Pitch-Expanded"]) {
    const file = `docs/CA-Machines-Investor-${name}.pdf`;
    assert.ok(html.includes(`href="./${file}" target="_blank"`));
    const pdf = readFileSync(join(dist, file));
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    assert.deepEqual(pdf, readFileSync(join(__dirname, "..", "public", file)));
  }
});
