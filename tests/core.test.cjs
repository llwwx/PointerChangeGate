const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json"),
  variant = require("../examples/variant.json");
const test = require("node:test");
test("domain oracle", () => {
  const r = analyze(fixture);
  assert.equal(r.summary.unexpected, 1);
  assert.equal(r.summary.ignored, 1);
  assert.equal(r.summary.allowed, 1);
  assert.deepEqual(
    analyze(variant, "unexpected").details.visible.map((x) => x.path),
    ["/a/b"],
  );
  assert.equal(
    analyze({ before: { abc: 1 }, after: { abc: 2 }, ignore: ["/a"], allowed: [] }).summary
      .unexpected,
    1,
  );
  assert.equal(
    analyze({ before: [1, 2], after: [1], ignore: [], allowed: [] }).details.all[0].kind,
    "remove",
  );
  assert.throws(() => analyze({ ...fixture, ignore: ["/~2"] }));
});
test("both examples and deterministic output", () => {
  for (const data of [fixture, variant]) {
    const a = analyze(data, "all");
    assert.deepEqual(a, analyze(data, "all"));
    assert.equal(a.schema_version, 1);
    assert.doesNotThrow(() => JSON.stringify(a));
    assert.equal(typeof render(a), "string");
  }
});
test("invalid input", () => {
  assert.throws(() => analyze({}, "all"));
});
