# QA artifacts and Git safeguards

## Run evidence outside the worktrees

Set `BROEY_QA_OUTPUT_ROOT` to a dedicated external temporary QA folder. The default is `broey-qa` under Node’s OS temporary directory, typically `%LOCALAPPDATA%\Temp\broey-qa` on Windows. Each managed run has a tool name, UTC timestamp and random suffix. The validators print the resolved output at startup and completion. Paths are checked against every registered website worktree, including junction and symlink targets.

Use `node scripts/qa-run-dir.cjs <tool>` to allocate a run folder for other QA. Configure the recorder, Playwright runner, or PDF generator to use that folder before capture. Keep screenshots, recordings, traces, PDF exports, logs, downloads and temporary browser profiles in the run folder. If a browser connector can only save inside a checkout, use an isolated Playwright runner with explicit external paths.

```powershell
$env:BROEY_QA_OUTPUT_ROOT = Join-Path $env:LOCALAPPDATA 'Temp\broey-qa'
$run = node scripts/qa-run-dir.cjs browser-check
node --experimental-strip-types scripts/content-rendered-audit.mjs http://127.0.0.1:3000 --output (Join-Path $run 'content.json')
npm.cmd run qa:inventory -- --json
```

The rendered content and structured-data audits accept the original positional base URL and an optional `--output` external JSON file. With no output flag they use different managed run folders. The discovery validators retain their existing script-specific overrides. Those overrides take precedence and still require external destinations.

| Validator | Override |
| --- | --- |
| Discovery analytics | `DISCOVERY_REPORT_PREFIX` preserves the `-desktop.png`, `-mobile.png` and `-browser.json` suffixes. |
| Phase 2 readiness | `PHASE2_REPORT_DIR` selects an external directory. Private build and baseline sitemap paths still select inputs. |
| Personalized discovery | `DISCOVERY_BROWSER_OUTPUT` selects an external directory. |

Review the rendered report for accuracy, size and sensitive content before replacing an intentionally tracked technical report. The promotion command accepts a JSON object smaller than 5 MiB and a clean tracked destination on its two-path allowlist. It leaves staging to the reviewer.

```powershell
npm run qa:promote-report -- reports/phase-5-rendered-content-audit.json (Join-Path $run 'content.json')
git diff -- reports/phase-5-rendered-content-audit.json
```

## Storage and retention

| What | Where | Retention and review |
| --- | --- | --- |
| Disposable QA captures, traces, PDFs and logs | Dedicated external temporary QA root | Review runs older than 30 days before any cleanup. Keep unfinished or required evidence until signed off. |
| Active creative files, work-in-progress renders and campaign ZIPs | External active project storage, grouped by campaign or release | Keep working versions while needed for production and review. |
| Approved masters, creative deliverables and distribution packages | External creative archive or approved distribution storage | Preserve masters, approved versions, original paths, checksums and distribution requirements under the agreed archive policy. |
| Intentionally tracked production assets | Existing website asset paths or approved hosting | Keep application and public URL dependencies. Review size exceptions for the exact version. |
| Durable technical documentation | `docs/` and intentional small files in `reports/` | Keep reviewed instructions and historical evidence with their references. |

`npm run qa:inventory` reports age, latest modification time and logical bytes for marked runs under the managed external root. Both age and time since the last change must exceed 30 days for a savings estimate. `--include-legacy-discovery` also checks the narrowly named old Phase 3 browser temp folders. Explicit override paths and pre-convention evidence require manual review. The inventory does not follow links, count hard links, inspect credential contents, or descend into protected locations inside a run. A run with protected entries receives manual review and contributes zero estimated savings. Keep creative materials, archives, private Studio data, browser session state and credentials out of the QA root. Savings are estimates for review. The command performs no deletions.

## Staged review and CI

Run `npm run check:staged-artifacts` after staging. It examines Git’s staged paths and object sizes. Warnings start at 5 MiB per blob. A blob of at least 25 MiB requires an exact exception. The sum of unique added or modified binary blobs blocks at 50 MiB. A pure rename does not add binary payload, but its destination still receives path and per-blob review. Git’s binary classification and known media/archive extensions contribute to the aggregate. New paths under `output/`, `tmp/`, `.playwright-mcp/` or `reports/_local/` are blocked, including forced additions. Historical untouched blobs and deletions are outside the check.

To opt in to the tracked hook, first inspect `git config --show-origin --get core.hooksPath` and confirm that the default hook directory does not contain an existing hook you rely on. When both checks are clear, run `git config --local core.hooksPath .githooks`. On POSIX, ensure the hook is executable with `chmod +x .githooks/pre-commit`. Shared Git configuration can affect linked worktrees, so confirm the wrapper exists wherever you enable it. If you already have hooks, keep their configuration and invoke `node scripts/check-artifacts.mjs` from the existing pre-commit hook with the repository root as the working directory.

CI reports `WOULD BLOCK` findings on pull requests to `main` and pushes to `main`. Pull requests compare the unique merge base to the recorded PR head. Pushes compare the recorded previous tip with the new tip, using the empty tree for a new branch. A missing commit, ambiguous comparison, or unreadable policy fails the job. Policy findings are advisory in CI, and no status is required by this implementation. Send fixes through normal PR review and arrange a separate owner decision before enabling enforcement.

Move unintended outputs to a dedicated external run folder and stage only the intended files. If an asset at or above 25 MiB is necessary for runtime or public distribution, request worded approval and add an entry to `config/artifact-exceptions.json` with `path`, `blob`, `bytes`, `owner`, `reason`, and `requirement` (the runtime, public URL or package contract). Use `git rev-parse ':path/to/file'` and `git cat-file -s <blob>` to retrieve the staged values. The guard uses the staged policy locally and the compared head’s policy in CI. A changed path, blob, or byte count requires fresh review. Exceptions apply only to the per-blob block.
