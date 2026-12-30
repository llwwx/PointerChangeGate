<div align="center">

<img src="assets/banner.svg" width="100%" alt="PointerChangeGate · Which change escaped the policy?">

**English** · [简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/llwwx/PointerChangeGate/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/PointerChangeGate/actions/workflows/ci.yml) · [Issues](https://github.com/llwwx/PointerChangeGate/issues)

**Compare JSON configurations by path. See which edits slip past the rules and which ignore rules mask an allowance.**

</div>

> **One-minute demo** · [Download and extract the ZIP](https://github.com/llwwx/PointerChangeGate/archive/refs/heads/main.zip), open [index.html](index.html) and select **Example A · Policy checks**. Everything runs offline.
>
> Review two JSON snapshots. In Example A, changing `limit` from 12 to 6 leaves **1 unexpected change** after the temperature and timestamp rules match. Add `/limit` to `allowed` and run again to see zero unexpected changes.

Rules match whole pointer segments in the supplied snapshots. Arrays are compared by index. [See the input](examples/fixture.json) · [Check the result](examples/rule-coverage.json)

<a href="assets/demo.png"><img src="assets/demo.png" alt="The temperature is allowed and the timestamp is ignored. The limit still needs review." width="100%"></a>

<div align="center">

[Why it helps](#why-it-helps) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Input and output](#input-and-output) · [Limits](#limits) · [Development](#development) · [License](#license)

</div>

## Why it helps

A small configuration change can arrive alongside routine timestamps. Example A separates an expected tuning change from a limit that drops from 12 to 6.

- A substring match for `/a` can swallow `/abc`.
- A key containing a slash differs from two nested keys.
- Hiding accepted changes can erase review evidence.

<img src="assets/concept.svg" alt="The rule for /model/temperature leaves /limit visible for review." width="960">

## Quick start

1. [Download and extract the ZIP](https://github.com/llwwx/PointerChangeGate/archive/refs/heads/main.zip). Open [index.html](index.html) **from the extracted folder**. The single page runs offline without Node.js, an account or a server.
2. Select **Unexpected only**. **Example A** keeps `/limit`. In **Example B**, the literal key `a/b` is ignored as `/a~1b`, while the nested `/a/b` still appears.
3. Use **Open JSON** or edit the JSON directly, then click **Analyze**. **Download report** saves `report.json`.

**Reading the view** · Follow each path from its old value to the new one. Use the policy details to check whether an ignored path also matched an allowance.

[Example A](examples/fixture.json) · [Example B](examples/variant.json) · [Browser screenshot](assets/demo.png)

<img src="assets/demo.svg" alt="Node.js · fixture.json · Unexpected changes · Example A" width="960">

### Which rules actually match?

On **Example A**, click **Save rule-coverage.json** for the [separate diagnostic file](examples/rule-coverage.json). **Download report** still exports the original v1 report.

`matched` includes every changed path equal to or below a rule. `active` excludes matches masked by `ignore`. Rules at the same priority may count a change more than once. `duplicate` marks repeated entries in the same list. Newly added or removed subtrees count at the reported parent only. An unused rule may still be important in a different review.

From the project root with Node.js 22 or newer, check `rules[1].active` for Example A using `ruleCoverage`. Expected output is `1`.

```sh
node -p "require('./core.cjs').ruleCoverage(require('./examples/fixture.json')).rules[1].active"
```

## How it works

The walk sorts keys, compares arrays by index and emits `add`, `remove` or `replace`. A new or removed subtree produces one change at its root. Encode `~` as `~0` and `/` as `~1` in each pointer token.

A rule matches its own path and descendants. `ignore` takes precedence over `allowed`. Other paths are unexpected. The empty pointer matches the whole document, while `/` identifies an empty key.

Run the following from the repository root using Node.js 22 or newer.

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 'all').summary)"
```

A small CI check for Example A can use the same analyzer. Save this as `check.cjs` in the repository root and run `node check.cjs`. The condition is specific to this example.

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 'all');
console.log(r.summary);
if (r.summary.unexpected !== 1 || r.details.all[0].path !== "/limit") process.exitCode = 1;
```

## Input and output

| Field | Contract |
| --- | --- |
| `before / after` | Two JSON values. Both keys are required, including when a value is `null`. |
| `ignore` | Array of pointers to exclude from unexpected changes. |
| `allowed` | Array of approved pointer prefixes. Use `[]` when no paths are approved. |

**Review scope** · `all` · `unexpected`. The browser starts at `'all'`. The API default is `'all'`.

Example A is a complete input object. Pass the control value as the second argument to `analyze`.

```json
{
  "before": {
    "model": {
      "name": "base",
      "temperature": 0.5
    },
    "runtime": {
      "timestamp": "old"
    },
    "limit": 12
  },
  "after": {
    "model": {
      "name": "base",
      "temperature": 0.7
    },
    "runtime": {
      "timestamp": "new"
    },
    "limit": 6
  },
  "ignore": [
    "/runtime/timestamp"
  ],
  "allowed": [
    "/model/temperature"
  ]
}
```

The [expected report](examples/fixture.report.json) uses `schema_version: 1` and contains `summary`, `details` and `artifact`. `details.all` retains all changes including ignored values. `details.visible` follows the selected filter. The browser table previews 80 changes. For a strict gate, fail whenever `summary.unexpected > 0`. This tool exports the report only (`artifact: null`).

## Limits

The recursive walk stops beyond depth 80 or 20,000 changes. Array moves are not detected. Ignoring a path does not redact its values from the report.

The examples are synthetic. Files opened in the browser are limited to 3,000,000 bytes. Data stays in the tab until you save a report. Reports may contain your input values. Use distinct JSON keys and finite numbers. The editor uses JavaScript `JSON.parse` and duplicate keys keep the last value.

## Development

<img src="assets/badges.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) covers Node.js 22 and 24 on Linux, Windows and macOS. No packages are required.

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

Edit [core.cjs](core.cjs) or [src](src/) and rebuild before committing [index.html](index.html). The diff check detects a stale generated page on a clean checkout. Include a minimal synthetic example in a bug report.

[Tests](tests/) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

[0BSD](LICENSE)
