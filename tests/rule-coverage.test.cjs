"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, ruleCoverage, renderRules } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");
test("side report is reproducible, serializable and leaves the input unchanged", () => {
  for (const d of [fixture, variant]) {
    const copy = structuredClone(d);
    const x = ruleCoverage(d, config.default);
    assert.deepEqual(d, copy);
    assert.deepEqual(x, JSON.parse(JSON.stringify(x)));
    assert.deepEqual(x, ruleCoverage(copy, config.default));
    assert.doesNotMatch(renderRules(x), /\b(?:undefined|NaN|Infinity)\b/);
  }
  assert.throws(() => ruleCoverage(null));
});

test("partial, full and unused permissions track literal pointer segments", () => {
  const d = {
    before: { a: { x: 1, y: 2 }, "a/x": 1 },
    after: { a: { x: 2, y: 3 }, "a/x": 2 },
    ignore: ["/a/x"],
    allowed: ["/a", "/a/x", "/a~1x", "/z", "/a"],
  };
  const x = ruleCoverage(d);
  assert.equal(x.unused, 1);
  assert.equal(x.masked, 1);
  assert.deepEqual(
    x.rules.map((r) => [r.active, r.shadowed]),
    [
      [1, 0],
      [1, 1],
      [0, 1],
      [1, 0],
      [0, 0],
      [1, 1],
    ],
  );
  assert.equal(x.rules.at(-1).duplicate, true);
  assert.equal(analyze(d).summary.allowed, 2);
});
test("root changes and empty property names are distinct", () => {
  const x = ruleCoverage({
    before: { "": { c: 1 } },
    after: { "": { c: 2 } },
    ignore: ["/"],
    allowed: ["", "//c"],
  });
  assert.equal(x.masked, 2);
  assert.equal(ruleCoverage({ before: {}, after: [1], ignore: [""], allowed: ["/0"] }).unused, 1);
  assert.throws(() => ruleCoverage({ ...fixture, ignore: Array(1) }));
});
test("a large change set agrees with independent prefix matching", () => {
  const before = {},
    after = Object.fromEntries(Array.from({ length: 900 }, (_, i) => ["a" + i, i]));
  const d = { before, after, ignore: ["/a1", "/a10"], allowed: ["/a100", "", "/a"] };
  const x = ruleCoverage(d);
  assert.deepEqual(
    x.rules.map((r) => r.active),
    [1, 1, 1, 898, 0],
  );
  assert.deepEqual(
    ruleCoverage({ ...d, before: after }).rules.map((r) => r.matched),
    [0, 0, 0, 0, 0],
  );
});

test("documented diagnostic matches the complete standalone export", () => {
  const expected = require("../examples/rule-coverage.json");
  assert.deepEqual(ruleCoverage(fixture, config.default), expected);
});
