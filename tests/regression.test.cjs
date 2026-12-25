"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");

test("the default browser control reproduces the complete published example", () => {
  const expected = require("../examples/fixture.report.json");
  const snapshot = structuredClone(fixture);
  assert.deepEqual(analyze(fixture, config.default), expected);
  assert.deepEqual(fixture, snapshot);
  assert.doesNotMatch(render(expected), /\b(?:NaN|Infinity|undefined)\b/);
  for (const data of [fixture, variant]) {
    for (const arg of config.options?.map(([v]) => v) ?? [config.min, config.default, config.max]) {
      const r = analyze(data, arg);
      assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
      assert.equal(render(r), render(analyze(data, arg)));
    }
  }
});
test("a non-object root or missing required field cannot produce a report", () => {
  for (const d of [null, false, 0, [], "text"]) assert.throws(() => analyze(d));
  for (const field of Object.keys(fixture)) {
    const data = structuredClone(fixture);
    delete data[field];
    assert.throws(() => analyze(data), field);
  }
});

test("root, empty key, literal escapes, ancestor rules and ignore precedence", () => {
  const compare = (before, after, ignore = [], allowed = []) =>
    analyze({ before, after, ignore, allowed });
  assert.deepEqual(compare(null, {}, [], [""]).details.all, [
    { path: "", kind: "replace", status: "allowed", before: null, after: {} },
  ]);
  const r = compare(
    { "": 0, "a~b/c": 1, tree: { x: null } },
    { "": 1, "a~b/c": 2, tree: { y: 1 } },
    ["/tree"],
    ["", "/tree/x"],
  );
  assert.deepEqual(
    r.details.all.map((x) => [x.path, x.kind, x.status]),
    [
      ["/", "replace", "allowed"],
      ["/a~0b~1c", "replace", "allowed"],
      ["/tree/x", "remove", "ignored"],
      ["/tree/y", "add", "ignored"],
    ],
  );
  assert.ok(!("after" in r.details.all[2]));
  assert.ok(!("before" in r.details.all[3]));
  assert.deepEqual(compare([1, 2], [1, 2]).details.all, []);
  assert.match(render(compare({}, { x: "<tag>" })), /&lt;tag&gt;/);
});

test("wide additions and removals obey the limit even without shared keys", () => {
  const input = {
    before: {},
    after: Array.from({ length: 20000 }, (_, i) => i),
    ignore: [],
    allowed: [],
  };
  input.before = [];
  assert.equal(analyze(input).summary.changes, 20000);
  input.after.push(20000);
  assert.throws(() => analyze(input), /Diff limit/);
  assert.throws(() => analyze({ ...input, before: input.after, after: [] }), /Diff limit/);
  let value = null;
  for (let n = 0; n < 81; n++) value = [value];
  assert.throws(() => analyze({ ...input, before: value, after: value }), /Diff limit/);
  for (const rule of [true, "path", "/bad~", "/~9"])
    assert.throws(() => analyze({ ...fixture, allowed: [rule] }));
  assert.throws(() => analyze(fixture, "ignored"));
});
