<div align="center">

<img src="assets/banner.zh-CN.svg" width="100%" alt="PointerChangeGate · 哪一处变更漏过了规则？">

[English](README.md) · **简体中文** · [下载 ZIP](https://github.com/llwwx/PointerChangeGate/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/PointerChangeGate/actions/workflows/ci.yml) · [反馈问题](https://github.com/llwwx/PointerChangeGate/issues)

**按 JSON Pointer 对比配置，找出未获允许的改动、闲置规则和被忽略策略遮蔽的路径。**

</div>

> **1 分钟上手** · [下载并解压](https://github.com/llwwx/PointerChangeGate/archive/refs/heads/main.zip)，双击 [index.html](index.html)，选择 **Example A · Policy checks**。全程离线。
>
> 比较两份 JSON 配置。示例 A 中温度、时间戳规则各命中一次，`limit` 从 12 变为 6，留下 **1 项意外变更**。将 `/limit` 加到 `allowed` 后重新运行，意外变更数变为 0。

规则按完整指针段匹配当前快照，数组按下标比较。 [查看输入](examples/fixture.json) · [核对结果](examples/rule-coverage.json)

<a href="assets/demo.png"><img src="assets/demo.png" alt="温度变动已允许，时间戳被忽略，仍需审查上限变动。" width="100%"></a>

<div align="center">

[使用场景](#使用场景) · [快速开始](#快速开始) · [计算方法](#计算方法) · [输入与输出](#输入与输出) · [适用边界](#适用边界) · [开发验证](#开发验证) · [许可](#许可)

</div>

## 使用场景

修改配置时常伴有例行时间戳更新。示例 A 区分了预期的参数调整，以及从 12 降至 6 的限额变化。

- 简单的字符串前缀匹配容易让 `/a` 误覆盖 `/abc`。
- 键名里的斜杠和嵌套层级的分隔符含义不同。
- 如果把已允许的记录删掉，复核时就无法追踪原始变更。

<img src="assets/concept.zh-CN.svg" alt="允许 /model/temperature 变更后，/limit 仍须审阅。" width="960">

## 快速开始

1. [下载并解压 ZIP](https://github.com/llwwx/PointerChangeGate/archive/refs/heads/main.zip)，在解压目录内双击 [index.html](index.html)。页面可独立离线运行，无需安装 Node.js、注册账号或启动服务器。
2. 选择 **Unexpected only**。**Example A** 留下 `/limit`。**Example B** 用 `/a~1b` 忽略字面键 `a/b`，嵌套路径 `/a/b` 仍然可见。
3. 用 **Open JSON** 载入本地 JSON，也可直接修改输入框。点击 **Analyze**，再用 **Download report** 保存 `report.json`。

**读图提示** · 沿各条路径核对新旧值，再用规则明细检查已忽略的路径是否也命中了允许规则。

[示例 A](examples/fixture.json) · [示例 B](examples/variant.json) · [浏览器截图](assets/demo.png)

<img src="assets/demo.zh-CN.svg" alt="Node.js · fixture.json · 意外变更 · 示例 A" width="960">

### 逐条核对规则命中情况

在 **Example A** 下点击 **Save rule-coverage.json**，即可单独下载[示例明细](examples/rule-coverage.json)。**Download report** 仍导出原版 v1 报告。

`matched` 统计规则本身及其下级路径的变更。`active` 排除被 `ignore` 遮蔽的放行项。同优先级的规则可重复命中同一变更。`duplicate` 标记同一列表内的重复项。整体增删的子树只按报告中的父路径计数。本次未使用的规则在其他比较中仍可能有用。

用 Node.js 22 或更高版本在仓库根目录调用 `ruleCoverage`，核对示例 A 的 `rules[1].active`，预期输出 `1`。

```sh
node -p "require('./core.cjs').ruleCoverage(require('./examples/fixture.json')).rules[1].active"
```

## 计算方法

按排序后的键遍历，按索引比较数组，产生 `add`、`remove` 或 `replace`。整棵子树新增或删除只在其根路径产生一条记录。每段路径中将 `~` 编为 `~0`、`/` 编为 `~1`。

规则覆盖指定路径及其后代。`ignore` 优先于 `allowed`，未匹配的变更标为意外变更。空指针匹配整份文档，`/` 指向空键名。

在仓库根目录使用 Node.js 22 或以上版本运行以下命令。

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), 'all').summary)"
```

可把以下代码保存为仓库根目录的 `check.cjs`，运行 `node check.cjs` 接入 CI。断言针对示例 A，换数据时应相应调整。

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, 'all');
console.log(r.summary);
if (r.summary.unexpected !== 1 || r.details.all[0].path !== "/limit") process.exitCode = 1;
```

## 输入与输出

| 字段 | 约束 |
| --- | --- |
| `before / after` | 两份 JSON 值。即使值为 `null`，两个键都必须提供。 |
| `ignore` | 从意外变更中排除的指针数组。 |
| `allowed` | 允许变更的指针前缀数组。未允许任何路径时用 `[]`。 |

**Review scope** · `all` · `unexpected`. 网页初始值为 `'all'`，API 默认值为 `'all'`。

示例 A 是完整的输入对象。调用 `analyze` 时把控件值作为第二个参数传入。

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

[预期报告](examples/fixture.report.json) 的版本为 `schema_version: 1`，包含 `summary`、`details` 和 `artifact`。`details.all` 保留所有记录，包括忽略项的值。`details.visible` 按所选规则筛选，浏览器预览前 80 项。严格检查时可在 `summary.unexpected > 0` 时判为失败。此工具只导出报告，`artifact` 为 `null`。

## 适用边界

递归比较深度超过 80 或变更超过 20,000 条时中止。数组移动按索引差异处理。忽略路径不会从报告中移除其值。

示例使用合成数据。浏览器打开的文件上限为 3,000,000 字节。输入在当前标签页内处理，导出的报告可能包含输入值。请使用唯一的 JSON 键和有限数值。编辑器使用 JavaScript 的 `JSON.parse`，重复键只保留最后一个值。

## 开发验证

<img src="assets/badges.zh-CN.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) 覆盖 Linux、Windows、macOS 及 Node.js 22、24，无需安装第三方包。

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

修改 [core.cjs](core.cjs) 或 [src](src/) 后，重新生成并一同提交 [index.html](index.html)。在干净的检出目录运行上述检查，可发现生成页与源码不同步的问题。反馈问题时请附最小合成示例。

[测试](tests/) · [贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md)

## 许可

[0BSD](LICENSE)
