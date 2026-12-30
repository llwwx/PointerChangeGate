"use strict";
const need = (condition, message) => {
  if (!condition) throw Error(message);
};
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const result = (summary, details, artifact = null) => ({
  schema_version: 1,
  summary,
  details,
  artifact,
});
function table(headers, rows, heat = null) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map(
              (v, j) =>
                "<td" +
                (heat && heat[i]?.[j] !== null
                  ? ' style="background:rgba(71,202,180,' +
                    Math.max(0, Math.min(0.75, heat[i][j] * 0.75)) +
                    ')"'
                  : "") +
                ">" +
                esc(v === null ? "—" : v) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}

function analyze(d, scope = "all") {
  need(
    ["all", "unexpected"].includes(scope) && ["before", "after"].every((k) => own(d, k)),
    "Invalid comparison",
  );
  for (const key of ["ignore", "allowed"])
    need(
      Array.isArray(d[key]) &&
        Array.from(d[key]).every(
          (p) =>
            typeof p === "string" && (p === "" || p.startsWith("/")) && !/~(?:[^01]|$)/.test(p),
        ),
      "Invalid JSON pointer",
    );
  const diff = [],
    ignored = new Set(d.ignore),
    allowed = new Set(d.allowed),
    escKey = (k) => k.replaceAll("~", "~0").replaceAll("/", "~1"),
    obj = (x) => x !== null && typeof x === "object";
  function put(path, kind, a, b) {
    need(diff.length < 20000, "Diff limit");
    const levels = ancestors(path);
    const status = levels.some((p) => ignored.has(p))
      ? "ignored"
      : levels.some((p) => allowed.has(p))
        ? "allowed"
        : "unexpected";
    diff.push({
      path,
      kind,
      status,
      ...(kind !== "add" ? { before: a } : {}),
      ...(kind !== "remove" ? { after: b } : {}),
    });
  }
  function walk(a, b, p, depth) {
    need(depth <= 80 && diff.length <= 20000, "Diff limit");
    if (obj(a) && obj(b) && Array.isArray(a) === Array.isArray(b)) {
      for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
        const q = p + "/" + escKey(k);
        if (!own(a, k)) put(q, "add", null, b[k]);
        else if (!own(b, k)) put(q, "remove", a[k], null);
        else walk(a[k], b[k], q, depth + 1);
      }
      return;
    }
    if (!Object.is(a, b)) put(p, "replace", a, b);
  }
  walk(d.before, d.after, "", 0);
  const unexpected = diff.filter((x) => x.status === "unexpected");
  return result(
    {
      changes: diff.length,
      unexpected: unexpected.length,
      ignored: diff.filter((x) => x.status === "ignored").length,
      allowed: diff.filter((x) => x.status === "allowed").length,
    },
    { visible: scope === "all" ? diff : unexpected, all: diff },
  );
}
function render(r) {
  return table(
    ["Pointer", "Operation", "Policy", "Before", "After"],
    r.details.visible
      .slice(0, 80)
      .map((x) => [
        x.path || "(root)",
        x.kind,
        x.status,
        own(x, "before") ? JSON.stringify(x.before) : "—",
        own(x, "after") ? JSON.stringify(x.after) : "—",
      ]),
  );
}

// Slashes inside a key are escaped as ~1 and cannot create ancestors.
function ancestors(path) {
  const keys = [path];
  for (let i = path.lastIndexOf("/"); i >= 0; ) {
    keys.push(path.slice(0, i));
    if (i === 0) break;
    i = path.lastIndexOf("/", i - 1);
  }
  return keys;
}
function ruleCoverage(d) {
  return countRules(d, analyze(d));
}
function countRules(d, report) {
  const changes = report.details.all;
  const counts = new Map();
  for (const change of changes) {
    for (const key of ancestors(change.path)) {
      if (!counts.has(key)) counts.set(key, { matched: 0, ignored: 0 });
      const cell = counts.get(key);
      cell.matched++;
      if (change.status === "ignored") cell.ignored++;
    }
  }
  const rules = [];
  for (const policy of ["ignore", "allowed"]) {
    const seen = new Set();
    for (const pointer of d[policy]) {
      const { matched, ignored } = counts.get(pointer) ?? { matched: 0, ignored: 0 };
      const shadowed = policy === "allowed" ? ignored : 0;
      rules.push({
        policy,
        pointer,
        matched,
        shadowed,
        active: matched - shadowed,
        duplicate: seen.has(pointer),
      });
      seen.add(pointer);
    }
  }
  return {
    unused: rules.filter((r) => !r.matched).length,
    masked: rules.filter((r) => r.matched && !r.active).length,
    rules,
  };
}
function renderRules(x) {
  if (!x.rules.length) return "<p>No exceptions configured. Every change needs review.</p>";
  return (
    '<div class="insight"><strong>' +
    x.unused +
    "</strong> unused · " +
    x.masked +
    " fully shadowed</div>" +
    table(
      ["Policy", "Pointer", "Matches", "Active", "Shadowed"],
      x.rules
        .slice(0, 40)
        .map((r) => [
          r.policy + (r.duplicate ? " (repeat)" : ""),
          r.pointer || "(root)",
          r.matched,
          r.active,
          r.shadowed,
        ]),
    ) +
    '<p class="helper">' +
    (x.rules.length > 40 ? "Showing first 40. " : "") +
    "Ignore takes priority. Overlapping rules can count the same change.</p>"
  );
}

if (typeof module !== "undefined") module.exports = { analyze, render, ruleCoverage, renderRules };
