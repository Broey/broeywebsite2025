const { createRun } = require("./lib/qa-output.cjs");

try {
  if (process.argv.length !== 3) throw new Error("Usage: node scripts/qa-run-dir.cjs <tool>");
  console.log(createRun(process.argv[2]));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
