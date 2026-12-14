[![Luau Refactor • Codex skill by onyssis. Check scripts, rewrite code and verify the diff.](refactor.png)](https://github.com/onyssis/luau-refactor/releases/latest/download/luau-refactor.zip)

# Luau Refactor

**[Download the skill](https://github.com/onyssis/luau-refactor/releases/latest/download/luau-refactor.zip)** · [Install](#install) · [Read SKILL.md](SKILL.md) · [Inspect the checker](scripts/analyze.cjs)

Give your coding agent a Luau file or folder. It checks the original code, reviews callers, makes targeted edits and checks the result. The included [Luau Code Analyzer](https://github.com/onyssis/luau-code-analyzer) runs locally without a browser.

## Install

Use Node.js 22 or newer. To install in Codex, download the ZIP and extract the entire `luau-refactor` folder into `~/.codex/skills/`. Alternatively, clone this repository directly into your skills directory.

~~~sh
git clone https://github.com/onyssis/luau-refactor.git ~/.codex/skills/luau-refactor
~~~

Open a new Codex session in your project. Replace the example path with your script.

~~~text
$luau-refactor src/Inventory.luau
Fix type errors and look for repeated work in loops.
Keep the public API. Run the tests and show the before/after report.
~~~

## What changes?

For example, a numeric lookup inside a loop can replace a full scan of a price table for every item. The agent must check missing keys, repeated IDs and table semantics before making that change. A clean report alone cannot prove that code is faster.

| Stage | Evidence |
| --- | --- |
| Before editing | Original errors, warnings and expected behavior |
| After editing | New and resolved findings, including repeated messages |
| Verification | Relevant tests, remaining risks and any performance measurements |

## Check without editing

From this repository, replace `path/to/src` with your own folder. Use the same file set and working directory for both scans.

~~~sh
node scripts/analyze.cjs path/to/src > before.json
# Make your changes, then run the comparison.
node scripts/analyze.cjs --compare before.json path/to/src
~~~

Exit code `0` means no checker errors, `1` means errors were reported, and `2` means the scan was incomplete. Run `node test.mjs` to test the runner. No npm install is needed.

The checker reads scripts without executing them. Your agent controls edits, test runs and what it sends to its model provider. Standalone Luau 0.750 checks one file at a time. Confirm Roblox globals, Studio types and project imports in your own environment.

[MIT](LICENSE) · [Luau license](assets/LUAU-LICENSE.txt) · [Report an issue](https://github.com/onyssis/luau-refactor/issues/new)
