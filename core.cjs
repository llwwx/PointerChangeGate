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
        d[key].every(
          (p) =>
            typeof p === "string" && (p === "" || p.startsWith("/")) && !/~(?:[^01]|$)/.test(p),
        ),
      "Invalid JSON pointer",
    );
  const diff = [],
    under = (p, rule) => rule === "" || p === rule || p.startsWith(rule + "/"),
    escKey = (k) => k.replaceAll("~", "~0").replaceAll("/", "~1"),
    obj = (x) => x !== null && typeof x === "object";
  function put(path, kind, a, b) {
    need(diff.length < 20000, "Diff limit");
    const status = d.ignore.some((t) => under(path, t))
      ? "ignored"
      : d.allowed.some((t) => under(path, t))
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

if (typeof module !== "undefined") module.exports = { analyze, render };
