import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const MiB = 1024 ** 2;
const warningBytes = 5 * MiB;
const blockBytes = 25 * MiB;
const aggregateBytes = 50 * MiB;
const exceptionPath = "config/artifact-exceptions.json";
const outputRoots = ["output", "tmp", ".playwright-mcp", "reports/_local"];
const knownBinary = /\.(?:7z|aif|aiff|avif|blend|bmp|bz2|dmg|docx|flac|gif|gz|heic|ico|jpe?g|m4a|m4v|mkv|mov|mp[34]|ogg|otf|pdf|png|pptx|ps[bd]|rar|tar|tiff?|ttf|wav|web[mp]|woff2?|xlsx|xz|zip)$/i;
const oidPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const decoder = new TextDecoder("utf-8", { fatal: true });
const external = "Use an external QA destination (BROEY_QA_OUTPUT_ROOT) or the appropriate external creative storage.";

function git(args, input) {
  try {
    return execFileSync("git", args, {
      input, maxBuffer: 64 * MiB, stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_NO_REPLACE_OBJECTS: "1" },
    });
  } catch (error) {
    throw new Error("git " + args[0] + " failed: " + String(error.stderr || error.message).trim());
  }
}

function nulRecords(buffer) {
  const records = decoder.decode(buffer).split("\0");
  if (records.pop() !== "") throw new Error("Incomplete NUL-delimited Git output.");
  return records;
}

function verifiedCommit(sha, label) {
  if (typeof sha !== "string" || !oidPattern.test(sha)) throw new Error("Invalid " + label + " SHA in CI event.");
  try {
    return decoder.decode(git(["rev-parse", "--verify", sha + "^{commit}"])).trim();
  } catch {
    throw new Error("Cannot resolve " + label + " commit " + sha + ". Fetch both event endpoints and full history.");
  }
}

function comparison(ci) {
  if (!ci) return { args: ["--cached"], label: "staged index" };
  const { GITHUB_EVENT_NAME: eventName, GITHUB_EVENT_PATH: eventPath } = process.env;
  if (!eventPath) throw new Error("CI comparison requires GITHUB_EVENT_PATH.");
  const event = JSON.parse(readFileSync(eventPath, "utf8"));
  if (eventName === "pull_request") {
    const head = verifiedCommit(event.pull_request?.head?.sha, "pull request head");
    const base = verifiedCommit(event.pull_request?.base?.sha, "pull request base");
    const mergeBases = decoder.decode(git(["merge-base", "--all", base, head])).trim().split(/\s+/);
    if (mergeBases.length !== 1 || !oidPattern.test(mergeBases[0])) {
      throw new Error("Pull request endpoints do not have a uniquely resolvable merge base.");
    }
    return { args: [mergeBases[0], head], tip: head, label: "pull request merge base " + mergeBases[0] + " to " + head };
  }
  if (eventName === "push") {
    const head = verifiedCommit(event.after, "push tip");
    if (typeof event.before !== "string" || !oidPattern.test(event.before)) throw new Error("Invalid push previous SHA.");
    const base = /^0+$/.test(event.before)
      ? decoder.decode(git(["hash-object", "-t", "tree", "--stdin"], "")).trim()
      : verifiedCommit(event.before, "push previous");
    return { args: [base, head], tip: head, label: "push " + base + " to " + head };
  }
  throw new Error("Unsupported CI event: " + eventName);
}

function readExceptions(tip) {
  const present = tip
    ? git(["ls-tree", "-z", tip, "--", exceptionPath])
    : git(["ls-files", "--stage", "-z", "--", exceptionPath]);
  if (!present.length) return [];
  const policy = JSON.parse(decoder.decode(git(["show", (tip || "") + ":" + exceptionPath])));
  if (!policy || !Array.isArray(policy.exceptions)) throw new Error("Expected an exceptions array in " + exceptionPath);
  const keys = new Set();
  for (const entry of policy.exceptions) {
    if (!entry || typeof entry.path !== "string" || entry.path.includes("\\") ||
        entry.path.split("/").some((part) => !part || part === "." || part === "..") ||
        typeof entry.blob !== "string" || !oidPattern.test(entry.blob) ||
        !Number.isSafeInteger(entry.bytes) || entry.bytes < blockBytes ||
        !["owner", "reason", "requirement"].every((field) => typeof entry[field] === "string" && entry[field].trim())) {
      throw new Error("Invalid exception in " + exceptionPath + ". Supply exact path, blob, bytes, owner, reason and requirement.");
    }
    const key = JSON.stringify([entry.path, entry.blob]);
    if (keys.has(key)) throw new Error("Duplicate path and blob in " + exceptionPath + ".");
    keys.add(key);
  }
  return policy.exceptions;
}

function changedPaths(args) {
  const diff = (format) => nulRecords(git([
    "diff", format, "-z", "--no-abbrev", "--no-ext-diff", "--no-textconv",
    "--find-renames", "--diff-filter=ACMRT", ...args, "--",
  ]));
  const raw = diff("--raw");
  const entries = [];
  for (let index = 0; index < raw.length;) {
    const match = /^:[0-7]{6} ([0-7]{6}) ([0-9a-f]+) ([0-9a-f]+) ([ACMRT]\d*)$/.exec(raw[index++]);
    if (!match) throw new Error("Unexpected Git raw diff entry.");
    const [, mode, previous, blob, status] = match;
    const oldPath = raw[index++];
    const name = /^[RC]/.test(status) ? raw[index++] : oldPath;
    if (!name) throw new Error("Missing path in Git raw diff.");
    entries.push({ path: name, newPath: /^[ARC]/.test(status), previous, blob, isBlob: mode !== "160000" });
  }

  const binary = new Set();
  const stats = diff("--numstat");
  for (let index = 0; index < stats.length;) {
    const match = /^(\d+|-)\t(\d+|-)\t([\s\S]*)$/.exec(stats[index++]);
    if (!match) throw new Error("Unexpected Git numstat entry.");
    const [, added, removed, name] = match;
    if (!name) index++;
    const destination = name || stats[index++];
    if (!destination) throw new Error("Missing path in Git numstat.");
    if (added === "-" && removed === "-") binary.add(destination);
  }
  return entries.filter(({ newPath, previous, blob }) => newPath || previous !== blob)
    .map((entry) => ({ ...entry, binary: binary.has(entry.path) || knownBinary.test(entry.path) }));
}

function stagedSizes(entries) {
  const ids = [...new Set(entries.filter(({ isBlob }) => isBlob).map(({ blob }) => blob))];
  if (!ids.length) return new Map();
  const output = decoder.decode(git(["cat-file", "--batch-check=%(objectname) %(objecttype) %(objectsize)"], ids.join("\n") + "\n"));
  const rows = output.trim().split("\n");
  if (rows.length !== ids.length) throw new Error("Incomplete Git blob metadata.");
  return new Map(rows.map((row, index) => {
    const [oid, type, size] = row.split(" ");
    const bytes = Number(size);
    if (oid !== ids[index] || type !== "blob" || !Number.isSafeInteger(bytes) || bytes < 0) {
      throw new Error("Could not read staged blob metadata for " + ids[index] + ".");
    }
    return [oid, bytes];
  }));
}

function evaluate(entries, exceptions) {
  const sizes = stagedSizes(entries);
  const findings = [];
  const aggregate = new Map();
  const add = (level, detail) => findings.push({ level, detail });
  for (const entry of entries) {
    const name = entry.path;
    const display = JSON.stringify(name);
    const bytes = sizes.get(entry.blob);
    const label = display + (bytes === undefined ? " (Git link)" : " (" + bytes + " bytes)");
    const lower = name.toLowerCase();
    if (entry.newPath && outputRoots.some((root) => lower === root || lower.startsWith(root + "/"))) {
      add("block", label + " uses a prohibited root development-output path.");
    }
    if (bytes === undefined) continue;
    const exception = exceptions.find((approved) => approved.path === name && approved.blob === entry.blob && approved.bytes === bytes);
    if (bytes >= blockBytes && !exception) {
      add("block", label + " meets the 25 MiB blob limit without an exact exception. Blob " + entry.blob + ".");
    } else if (bytes >= warningBytes) {
      add("warn", label + " meets the 5 MiB warning threshold." + (exception ? " Exact per-blob exception applies." : ""));
    }
    if (entry.binary && entry.blob !== entry.previous && !aggregate.has(entry.blob)) {
      aggregate.set(entry.blob, { bytes, display });
    }
  }
  const total = [...aggregate.values()].reduce((sum, { bytes }) => sum + bytes, 0);
  if (total >= aggregateBytes) {
    const contributors = [...aggregate.values()].map(({ bytes, display }) => display + " (" + bytes + " bytes)");
    add("block", "Unique changed binary blobs total " + total + " bytes (50 MiB limit):\n  " + contributors.join("\n  "));
  }
  return { findings, total, binaries: aggregate.size };
}

try {
  const { values } = parseArgs({ options: { ci: { type: "boolean" }, "report-only": { type: "boolean" } } });
  const reportOnly = values["report-only"];
  const scope = comparison(values.ci);
  console.log("Artifact guard " + (reportOnly ? "REPORT-ONLY (policy findings do not fail this run)" : "ENFORCING") + " | " + scope.label);
  const entries = changedPaths(scope.args);
  const { findings, total, binaries } = evaluate(entries, readExceptions(scope.tip));
  for (const { level, detail } of findings) {
    const severity = level === "warn" ? "WARN" : reportOnly ? "WOULD BLOCK" : "BLOCK";
    console.log(severity + " " + detail + "\n  " + external);
  }
  const blocked = findings.filter(({ level }) => level === "block").length;
  console.log("Checked " + entries.length + " changed paths and " + binaries + " unique changed binary blobs (" + total + " bytes). " +
    blocked + (reportOnly ? " would block." : " blocking findings."));
  if (blocked && !reportOnly) process.exitCode = 1;
} catch (error) {
  console.error("Artifact guard could not complete: " + error.message);
  process.exitCode = 2;
}
