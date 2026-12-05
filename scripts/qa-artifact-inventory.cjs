const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseArgs } = require("node:util");
const { managedRoot, markerName, toolName, validatedPath } = require("./lib/qa-output.cjs");

const dayMs = 24 * 60 * 60 * 1000;
const retentionDays = 30;
const managedRun = /^[a-z0-9-]+-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-z0-9]{6}$/i;
const legacyRun = /^broey-phase3-browser-[a-z0-9]{6}$/i;
const protectedName = /(?:^|[._ -])(?:archive|archives|approved|deliverables?|distribution|masters?|creative|studio|private|credentials?|secrets?|sessions?|cookies?|profiles?|tokens?|passwords?|passcodes?|auth)(?:$|[._ -])|^\.env(?:[.]|$)|^\.git$|(?:^|[._ -])storage[-_ ]?state(?:$|[._ -])|\.(?:aep|blend|key|kra|p12|pem|prproj|psb|psd|pfx)$/i;

function entries(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

function runCreated(directory, name, legacy) {
  if (legacy) return fs.statSync(directory).birthtimeMs;
  const marker = path.join(directory, markerName);
  const stats = fs.lstatSync(marker, { throwIfNoEntry: false });
  if (!stats?.isFile() || stats.nlink !== 1 || stats.size > 4096) return undefined;
  const { version, tool, createdAt } = JSON.parse(fs.readFileSync(marker, "utf8"));
  const created = Date.parse(createdAt);
  if (version !== 1 || typeof tool !== "string" || !toolName.test(tool) ||
      !Number.isFinite(created) || !name.startsWith(tool + "-" + createdAt.replace(/[:.]/g, "-") + "-")) {
    return undefined;
  }
  return created;
}

function summarize(directory, name, now, legacy) {
  const created = runCreated(directory, name, legacy);
  if (!Number.isFinite(created) || created <= 0) return null;
  let bytes = 0;
  let lastModified = created;
  let excludedEntries = 0;
  function measure(target) {
    const stats = fs.lstatSync(target);
    lastModified = Math.max(lastModified, stats.mtimeMs);
    if (stats.isDirectory()) {
      for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
        if (protectedName.test(entry.name)) excludedEntries++;
        else measure(path.join(target, entry.name));
      }
    } else if (stats.isFile() && stats.nlink === 1) {
      bytes += stats.size;
    } else {
      excludedEntries++;
    }
  }
  measure(directory);
  const ageDays = (now - created) / dayMs;
  const idleDays = (now - lastModified) / dayMs;
  const eligible = ageDays > retentionDays && idleDays > retentionDays && excludedEntries === 0;
  return {
    path: directory, source: legacy ? "legacy-discovery" : "managed", bytes,
    ageDays: Math.floor(ageDays), idleDays: Math.floor(idleDays),
    createdAt: new Date(created).toISOString(), lastModifiedAt: new Date(lastModified).toISOString(),
    excludedEntries, status: excludedEntries ? "manual-review" : eligible ? "older-than-30-days" : "retain",
    potentialSavingsBytes: eligible ? bytes : 0,
  };
}

try {
  const { values } = parseArgs({ options: { json: { type: "boolean" }, "include-legacy-discovery": { type: "boolean" } } });
  const root = validatedPath(managedRoot(), { directory: true });
  const now = Date.now();
  const runs = [];
  const seen = new Set();
  function addRuns(location, legacy) {
    for (const entry of entries(location)) {
      if (!entry.isDirectory() || (legacy ? !legacyRun.test(entry.name) : !managedRun.test(entry.name) || protectedName.test(entry.name))) continue;
      const candidate = path.join(location, entry.name);
      const run = validatedPath(candidate, { directory: true });
      if (seen.has(run)) continue;
      const summary = summarize(run, entry.name, now, legacy);
      if (summary) {
        seen.add(run);
        runs.push(summary);
      }
    }
  }
  addRuns(root, false);
  // Read only the known old discovery-browser mkdtemp naming pattern.
  if (values["include-legacy-discovery"]) addRuns(validatedPath(os.tmpdir()), true);
  runs.sort((first, second) => first.lastModifiedAt.localeCompare(second.lastModifiedAt));
  const potentialSavingsBytes = runs.reduce((sum, run) => sum + run.potentialSavingsBytes, 0);
  if (values.json) {
    console.log(JSON.stringify({ root, retentionDays, potentialSavingsBytes, runs }, null, 2));
  } else {
    console.log("Read-only QA inventory: " + root);
    for (const run of runs) {
      console.log(run.status + " | " + run.bytes + " bytes | age " + run.ageDays + "d | modified " +
        run.lastModifiedAt + " | excluded entries " + run.excludedEntries + " | " + run.path);
    }
    console.log("Potential savings for reviewed QA runs older than 30 days: " + potentialSavingsBytes + " logical bytes.");
  }
} catch (error) {
  // Do not print paths supplied by nested files or errors in private QA folders.
  console.error("QA inventory could not complete. Check that the external root and QA run markers are readable (" +
    (error.code || error.name) + ").");
  process.exitCode = 1;
}
