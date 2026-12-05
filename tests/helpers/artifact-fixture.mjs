import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import qaOutput from "../../scripts/lib/qa-output.cjs";

export function fixture(t) {
  const prefix = qaOutput.validatedPath(path.join(os.tmpdir(), "broey-artifact-fixture-"), { directory: true });
  const root = fs.mkdtempSync(prefix);
  t.after(() => {
    assert.equal(path.dirname(fs.realpathSync.native(root)), path.dirname(prefix));
    assert.match(path.basename(root), /^broey-artifact-fixture-[a-z0-9]{6}$/i);
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });
  const repo = path.join(root, "primary checkout");
  fs.mkdirSync(repo);
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: "pipe" }).trim();
  git("init", "-q", "-b", "main");
  git("config", "--local", "user.email", "fixture@example.invalid");
  git("config", "--local", "user.name", "Artifact Fixture");
  git("config", "--local", "core.autocrlf", "false");
  git("config", "--local", "commit.gpgSign", "false");
  const write = (name, data) => {
    const target = path.join(repo, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
    return target;
  };
  const add = (...names) => git("add", "--", ...names);
  const commit = (message) => {
    git("-c", "core.hooksPath=" + path.join(root, "empty-hooks"), "commit", "-qm", message);
    return git("rev-parse", "HEAD");
  };
  const run = (script, args = [], env = {}) => spawnSync(process.execPath, [script, ...args], {
    cwd: repo, encoding: "utf8", env: { ...process.env, ...env },
  });
  return { root, repo, git, write, add, commit, run };
}
