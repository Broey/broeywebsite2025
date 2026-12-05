import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { fixture } from "./helpers/artifact-fixture.mjs";

const guard = fileURLToPath(new URL("../scripts/check-artifacts.mjs", import.meta.url));
const ignore = new URL("../.gitignore", import.meta.url);
const exceptionPath = "config/artifact-exceptions.json";
const MiB = 1024 ** 2;

function binary(mib, value = 0) {
  const blob = Buffer.alloc(mib * MiB, value);
  blob[0] = 0;
  return blob;
}

function runGuard(repo, expected, args, env) {
  const result = repo.run(guard, args, env);
  const output = result.stdout + result.stderr;
  assert.equal(result.status, expected, output);
  return output;
}

test("staged guard reads the index, handles unusual paths, and leaves the index untouched", (t) => {
  const repo = fixture(t);
  repo.write("ordinary.mjs", "export const demo = true;\n");
  repo.write("-évidence with spaces.txt", "reviewed text\n");
  repo.add("ordinary.mjs", "-évidence with spaces.txt");
  repo.write("ordinary.mjs", binary(26));
  const index = fs.readFileSync(path.join(repo.repo, ".git", "index"));
  assert.match(runGuard(repo, 0), /Checked 2 changed paths/);
  assert.deepEqual(fs.readFileSync(path.join(repo.repo, ".git", "index")), index);
  repo.write("-évidence with spaces.txt", binary(5));
  repo.add("-évidence with spaces.txt");
  const output = runGuard(repo, 0);
  assert.match(output, /WARN "-évidence with spaces\.txt" \(5242880 bytes\)/);
  assert.match(output, /1 unique changed binary blobs/);
});

test("root-only ignores, forced output paths, renames, and deletions", (t) => {
  const repo = fixture(t);
  repo.write(".gitignore", fs.readFileSync(ignore));
  repo.write("reports/historic.md", "keep this report\n");
  repo.write("move-me.txt", "move this fixture\n");
  repo.write("discard-fixture.txt", "remove this fixture\n");
  repo.add(".");
  repo.commit("fixture baseline");
  for (const name of ["output/a", "tmp/a", ".playwright-mcp/a", "reports/_local/a"]) {
    repo.write(name, "x");
    assert.equal(repo.git("check-ignore", "--", name), name);
    repo.git("add", "-f", "--", name);
  }
  repo.write("docs/output/sample.txt", "nested path is allowed\n");
  repo.add("docs/output/sample.txt");
  repo.git("mv", "--", "move-me.txt", "reports/_local/moved item.txt");
  repo.git("mv", "--", "reports/historic.md", "reports/historic renamed.md");
  repo.git("rm", "--", "discard-fixture.txt");
  const output = runGuard(repo, 1);
  assert.equal(output.match(/^BLOCK /gm).length, 5, output);
  assert.match(output, /"reports\/_local\/moved item\.txt"/);
  assert.doesNotMatch(output, /historic|discard-fixture|docs\/output/);
  const advisory = runGuard(repo, 0, ["--report-only"]);
  assert.match(advisory, /REPORT-ONLY/);
  assert.equal(advisory.match(/^WOULD BLOCK /gm).length, 5);
});

test("exact staged exception, payload deduplication, aggregate limit, and content mismatch", (t) => {
  const repo = fixture(t);
  const first = binary(25);
  const second = binary(25, 1);
  repo.write("production.webp", first);
  repo.write("review.webp", first);
  repo.add("production.webp", "review.webp");
  const blob = repo.git("rev-parse", ":production.webp");
  const exceptions = [{
    path: "production.webp", blob, bytes: first.length, owner: "Fixture owner",
    reason: "Approved fixture distribution", requirement: "/production.webp",
  }];
  repo.write(exceptionPath, JSON.stringify({ exceptions }));
  repo.add(exceptionPath);
  const duplicate = runGuard(repo, 1);
  assert.match(duplicate, /WARN "production\.webp".*Exact per-blob exception applies/);
  assert.match(duplicate, /BLOCK "review\.webp"/);
  assert.match(duplicate, /1 unique changed binary blobs \(26214400 bytes\)/);

  repo.write("review.webp", second);
  repo.add("review.webp");
  assert.match(runGuard(repo, 1), /BLOCK Unique changed binary blobs total 52428800 bytes/);

  const newBlob = repo.git("rev-parse", ":review.webp");
  repo.write("production.webp", second);
  repo.write(exceptionPath, JSON.stringify({ exceptions: [{ ...exceptions[0], blob: newBlob, bytes: first.length + 1 }] }));
  repo.add("production.webp");
  assert.match(runGuard(repo, 1), /BLOCK "production\.webp"/);
  repo.add(exceptionPath);
  assert.match(runGuard(repo, 1), /BLOCK "production\.webp"/);
  repo.write(exceptionPath, JSON.stringify({ exceptions: [{ ...exceptions[0], blob: newBlob }] }));
  repo.add(exceptionPath);
  assert.match(runGuard(repo, 1), /WARN "production\.webp".*Exact per-blob exception applies/);
});

test("CI matches staged findings, resolves PR and push endpoints, and fails loudly on missing history", (t) => {
  const repo = fixture(t);
  const name = "ordinary.txt";
  repo.write(name, "fixture\n");
  repo.add(name);
  const base = repo.commit("baseline");
  repo.git("switch", "-q", "-c", "topic");
  repo.write("output/evidence.txt", "generated\n");
  repo.add("output/evidence.txt");
  const staged = runGuard(repo, 1).match(/^BLOCK .+$/m)[0];
  const head = repo.commit("topic");
  repo.git("switch", "-q", "main");
  repo.write("unrelated.txt", "main-only fixture\n");
  repo.add("unrelated.txt");
  const main = repo.commit("advanced main");
  const ci = (name, payload, status = 0, options = ["--ci", "--report-only"]) => {
    const eventPath = path.join(repo.root, "event.json");
    fs.writeFileSync(eventPath, JSON.stringify(payload));
    return runGuard(repo, status, options, { GITHUB_EVENT_NAME: name, GITHUB_EVENT_PATH: eventPath });
  };
  const pull = ci("pull_request", { pull_request: { head: { sha: head }, base: { sha: main } } });
  assert.match(pull, new RegExp("merge base " + base + " to " + head));
  assert.ok(pull.includes("WOULD " + staged));
  assert.ok(ci("push", { before: base, after: head }, 1, ["--ci"]).includes(staged));
  assert.ok(ci("push", { before: "0".repeat(40), after: head }).includes("WOULD " + staged));
  assert.match(ci("push", { before: "1".repeat(40), after: head }, 2), /Cannot resolve push previous commit/);
  assert.match(ci("pull_request", { pull_request: { head: { sha: head }, base: { sha: "2".repeat(40) } } }, 2),
    /Cannot resolve pull request base commit/);
});
