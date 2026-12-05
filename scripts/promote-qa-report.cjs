const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { canonicalPath, outputFile, repo } = require("./lib/qa-output.cjs");

const reportPaths = new Set([
  "reports/phase-4-structured-data-rendered-audit.json",
  "reports/phase-5-rendered-content-audit.json",
]);

function promote(reportPath, sourcePath) {
  if (!reportPaths.has(reportPath) || !sourcePath) {
    throw new Error("Usage: npm run qa:promote-report -- <approved tracked rendered audit path> <reviewed external JSON>");
  }
  const source = outputFile(sourcePath);
  const stats = fs.statSync(source);
  if (!stats.isFile() || stats.size >= 5 * 1024 ** 2) {
    throw new Error("Promote a reviewed, regular JSON file smaller than 5 MiB.");
  }
  const report = fs.readFileSync(source);
  const parsed = JSON.parse(report);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON report object.");
  }

  const git = (...args) => execFileSync("git", args, {
    cwd: repo, encoding: "utf8", env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
  });
  git("ls-files", "--error-unmatch", "--", reportPath);
  if (git("status", "--porcelain", "--", reportPath)) {
    throw new Error("The tracked report has local changes. Preserve them before promoting a replacement.");
  }
  const expected = path.join(canonicalPath(repo), reportPath);
  const existing = fs.lstatSync(expected);
  if (path.relative(expected, canonicalPath(expected)) || !existing.isFile() || existing.nlink !== 1) {
    throw new Error("The tracked report must be a regular file at its original path.");
  }
  fs.writeFileSync(expected, report);
  console.log("Promoted " + reportPath + " from " + source + ". Review the diff before staging.");
}

try {
  if (process.argv.length !== 4) throw new Error("Specify a tracked report path and its reviewed external JSON.");
  promote(process.argv[2], process.argv[3]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
