import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import qa from "../scripts/lib/qa-output.cjs";
import { fixture } from "./helpers/artifact-fixture.mjs";

const file = (name) => fileURLToPath(new URL("../scripts/" + name, import.meta.url));

test("external output accepts linked-worktree context and rejects checkout paths and aliases", (t) => {
  const repo = fixture(t);
  repo.write("tracked", "fixture\n");
  repo.add("tracked");
  repo.commit("fixture");
  const linked = path.join(repo.root, "linked checkout");
  repo.git("worktree", "add", "-qb", "linked-fixture", linked);
  const external = path.join(repo.root, "evidence");
  const options = { repoRoot: linked, cwd: linked, env: { BROEY_QA_OUTPUT_ROOT: external } };
  assert.throws(() => qa.createRun("test", "output", options), /registered worktree/);
  assert.throws(() => qa.createRun("test", path.join(repo.repo, "missing", "deep"), options), /registered worktree/);
  assert.throws(() => qa.createRun("test", undefined, { ...options, env: { BROEY_QA_OUTPUT_ROOT: repo.root } }), /registered worktree/);
  assert.equal(qa.createRun("test", repo.root, options), repo.root);
  assert.throws(() => qa.outputFile(path.join(repo.root, "linked checkout", "future.png"), options), /registered worktree/);
  const run = qa.createRun("test", undefined, options);
  assert.equal(path.dirname(run), external);
  assert.notEqual(qa.createRun("test", undefined, options), run);
  assert.equal(qa.createRun("test", external, options), external);
  assert.ok(fs.existsSync(path.join(run, qa.markerName)));

  const alias = path.join(external, "linked alias");
  fs.symlinkSync(linked, alias, process.platform === "win32" ? "junction" : "dir");
  assert.throws(() => qa.outputFile(path.join(alias, "future.png"), options), /registered worktree/);
  if (process.platform === "win32") {
    assert.throws(() => qa.outputFile(path.join(linked.toUpperCase(), "future.png"), options), /registered worktree/);
  }
  if (process.platform === "win32") {
    const link = path.join(external, "file-symlink");
    try {
      fs.symlinkSync(path.join(repo.repo, "tracked"), link, "file");
      assert.throws(() => qa.outputFile(link, options), /registered worktree/);
    } catch (error) {
      if (error.code !== "EPERM") throw error;
      t.diagnostic("Windows file symlinks need Developer Mode or administrator permissions. Junction coverage passed.");
    }
  }
  const outsideHardlink = path.join(external, "linked-file");
  fs.linkSync(path.join(repo.repo, "tracked"), outsideHardlink);
  assert.throws(() => qa.outputFile(outsideHardlink, options), /hard links/);
});

test("inventory remains read-only and excludes protected, unmarked, and linked entries", (t) => {
  const repo = fixture(t);
  repo.write("scripts/qa-artifact-inventory.cjs", fs.readFileSync(file("qa-artifact-inventory.cjs")));
  repo.write("scripts/lib/qa-output.cjs", fs.readFileSync(file("lib/qa-output.cjs")));
  const external = path.join(repo.root, "evidence");
  const env = { BROEY_QA_OUTPUT_ROOT: external };
  const options = { repoRoot: repo.repo, env };
  const recent = qa.createRun("browser", undefined, options);
  const oldDate = new Date(Date.now() - 35 * 86400000);
  const oldRun = (tool) => {
    const createdAt = oldDate.toISOString();
    const run = path.join(external, tool + "-" + createdAt.replace(/[:.]/g, "-") + "-sample");
    fs.mkdirSync(run);
    const marker = path.join(run, qa.markerName);
    const image = path.join(run, "capture.png");
    fs.writeFileSync(marker, JSON.stringify({ version: 1, tool, createdAt }));
    fs.writeFileSync(image, Buffer.alloc(103));
    for (const target of [marker, image, run]) fs.utimesSync(target, oldDate, oldDate);
    return run;
  };
  const old = oldRun("screenshots");
  const protectedRun = oldRun("exports");
  const protectedPath = path.join(protectedRun, "creative-masters");
  fs.mkdirSync(protectedPath);
  fs.writeFileSync(path.join(protectedPath, "approved-package.zip"), Buffer.alloc(4000));
  fs.writeFileSync(path.join(protectedRun, ".env.local"), "fixture");
  fs.symlinkSync(repo.repo, path.join(protectedRun, "alias"), process.platform === "win32" ? "junction" : "dir");
  fs.mkdirSync(path.join(external, "unmarked"));
  const result = repo.run(path.join(repo.repo, "scripts/qa-artifact-inventory.cjs"), ["--json"], env);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout, /creative-masters|approved-package|\.env\.local|unmarked|linked checkout/);
  const report = JSON.parse(result.stdout);
  assert.equal(report.runs.length, 3);
  const oldReport = report.runs.find((item) => item.path === old);
  assert.equal(oldReport.status, "older-than-30-days");
  assert.equal(report.potentialSavingsBytes, 103 + fs.statSync(path.join(old, qa.markerName)).size);
  assert.equal(report.runs.find((item) => item.path === recent).status, "retain");
  const excluded = report.runs.find((item) => item.path === protectedRun);
  assert.equal(excluded.status, "manual-review");
  assert.equal(excluded.excludedEntries, 3);
  assert.ok(fs.existsSync(path.join(old, "capture.png")));
  assert.equal(fs.statSync(old).mtimeMs, oldDate.valueOf());
});

test("small report promotion is deliberate, leaves the index intact, and preserves local edits", (t) => {
  const repo = fixture(t);
  const report = "reports/phase-5-rendered-content-audit.json";
  const script = "scripts/promote-qa-report.cjs";
  repo.write(script, fs.readFileSync(file("promote-qa-report.cjs")));
  repo.write("scripts/lib/qa-output.cjs", fs.readFileSync(file("lib/qa-output.cjs")));
  const reportPath = repo.write(report, "{}\n");
  const historic = repo.write("reports/historical.md", "historical\n");
  repo.add(".");
  repo.commit("tracked reports");
  const source = path.join(repo.root, "reviewed report.json");
  fs.writeFileSync(source, '{"reviewed":true}\n');
  const promote = (target, candidate) => repo.run(path.join(repo.repo, script), [target, candidate]);
  assert.equal(promote("reports/historical.md", source).status, 1);
  assert.equal(promote(report, reportPath).status, 1);
  const result = promote(report, source);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(reportPath, "utf8"), '{"reviewed":true}\n');
  assert.equal(repo.git("diff", "--cached", "--name-only"), "");
  assert.equal(promote(report, source).status, 1);
  assert.equal(fs.readFileSync(historic, "utf8"), "historical\n");
});
