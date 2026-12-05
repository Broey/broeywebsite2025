const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { parseArgs } = require("node:util");

const repo = path.resolve(__dirname, "../..");
const markerName = ".broey-qa-run.json";
const toolName = /^[a-z0-9][a-z0-9-]{0,63}$/;

function canonicalPath(target) {
  try {
    fs.lstatSync(target);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const parent = path.dirname(target);
    if (parent === target) throw error;
    return path.join(canonicalPath(parent), path.basename(target));
  }
  return fs.realpathSync.native(target);
}

function contains(root, target) {
  const relative = path.relative(root, target);
  return relative === "" || (!path.isAbsolute(relative) &&
    relative !== ".." && !relative.startsWith(".." + path.sep));
}

function validatedPath(input, { repoRoot = repo, cwd = process.cwd(), directory = false } = {}) {
  if (typeof input !== "string" || !input.trim()) throw new Error("Specify a QA output path.");
  const absolute = path.resolve(cwd, input);
  if (process.platform === "win32") {
    const root = path.parse(absolute).root;
    if (root.startsWith("\\\\?\\") || root.startsWith("\\\\.\\") ||
        absolute.slice(root.length).split(path.sep).some((part) => /[. ]$/.test(part) || part.includes(":"))) {
      throw new Error("Specify a Windows drive or UNC path without device syntax, streams, or trailing dots or spaces.");
    }
  }
  const resolved = canonicalPath(absolute);
  const records = execFileSync("git", ["worktree", "list", "--porcelain", "-z"], {
    cwd: repoRoot, encoding: "utf8", env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
  });
  const worktrees = records.split("\0").filter((record) => record.startsWith("worktree "))
    .map((record) => path.resolve(record.slice("worktree ".length)));
  if (!worktrees.some((worktree) => path.relative(canonicalPath(repoRoot), canonicalPath(worktree)) === "")) {
    throw new Error("Could not verify registered Git worktree paths for the website repository.");
  }
  for (const worktree of worktrees) {
    for (const root of new Set([worktree, canonicalPath(worktree)])) {
      if ([absolute, resolved].some((candidate) => contains(root, candidate) ||
          (directory && contains(candidate, root)))) {
        throw new Error("QA output overlaps a registered worktree: " + absolute +
          " (resolved: " + resolved + "; worktree: " + root + "). " +
          "Choose an external location with BROEY_QA_OUTPUT_ROOT or the script's output override.");
      }
    }
  }
  return resolved;
}

function outputDirectory(input, options = {}) {
  const validation = { directory: true, ...options };
  const resolved = validatedPath(input, validation);
  fs.mkdirSync(resolved, { recursive: true });
  return validatedPath(resolved, validation);
}

function outputFile(input, options = {}) {
  const resolved = validatedPath(input, options);
  const existing = fs.lstatSync(resolved, { throwIfNoEntry: false });
  if (existing && (!existing.isFile() || existing.nlink !== 1)) {
    throw new Error("QA output must be a regular file with no hard links: " + resolved);
  }
  return resolved;
}

function managedRoot(env = process.env) {
  return env.BROEY_QA_OUTPUT_ROOT || path.join(os.tmpdir(), "broey-qa");
}

function createRun(tool, override, options = {}) {
  if (typeof tool !== "string" || !toolName.test(tool)) throw new Error("Use a lowercase QA tool name with letters, digits and hyphens.");
  if (override) return outputDirectory(override, { ...options, directory: false });
  const root = outputDirectory(managedRoot(options.env), options);
  const createdAt = new Date().toISOString();
  const prefix = tool + "-" + createdAt.replace(/[:.]/g, "-") + "-";
  const run = validatedPath(fs.mkdtempSync(path.join(root, prefix)), { ...options, directory: true });
  fs.writeFileSync(outputFile(path.join(run, markerName), options),
    JSON.stringify({ version: 1, tool, createdAt }) + "\n", { flag: "wx" });
  return run;
}

function openRun(tool, override, { browser = false } = {}) {
  const directory = createRun(tool, override);
  if (browser) {
    // Playwright uses the current process's temporary directory for its disposable profile.
    Object.assign(process.env, { TMPDIR: directory, TEMP: directory, TMP: directory });
  }
  console.log("QA output directory: " + directory);
  return {
    file: (name) => outputFile(path.join(directory, name)),
    directory,
    finish: () => console.log("QA output complete: " + directory),
  };
}

function renderedAuditOutput(tool, filename, args = process.argv.slice(2)) {
  const { values, positionals } = parseArgs({
    args, options: { output: { type: "string" } }, allowPositionals: true,
  });
  if (positionals.length > 1) throw new Error("Usage: [base-url] [--output external-file.json]");
  const baseUrl = new URL(positionals[0] ?? "http://127.0.0.1:3000");
  if (!values.output) {
    const run = openRun(tool);
    return { baseUrl, file: () => run.file(filename), finish: run.finish };
  }
  const output = outputFile(values.output);
  outputDirectory(path.dirname(output), { directory: false });
  console.log("QA output file: " + output);
  return { baseUrl, file: () => outputFile(output), finish: () => console.log("QA output complete: " + output) };
}

module.exports = {
  canonicalPath, contains, createRun, managedRoot, markerName, openRun, outputFile,
  renderedAuditOutput, repo, toolName, validatedPath,
};
