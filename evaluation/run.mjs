import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import process from "node:process";
import { report, validateTimeline } from "./report.mjs";
import { checkpointInput, score } from "./score.mjs";

const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const readCase = () => readJson(new URL("./case.json", import.meta.url));
const readComparison = () => readJson(new URL("./comparison.json", import.meta.url));
const usage = [
  "Usage: node evaluation/run.mjs [command]",
  "  (no command)                 Print both scripted run scores",
  "  input STEP                   Export one model input (steps start at 1)",
  "  score CHOICES.json           Score one array of choice indices",
  "  report [CHOICES.json ...]    Explain the scripted runs or supplied responses",
].join("\n");

async function run([command, argument, ...extra]) {
  if ((command === "help" || command === "--help") && !argument) {
    process.stdout.write(`${usage}\n`);
    return;
  }

  const stages = await readCase();
  validateTimeline(stages);
  if (command === undefined) {
    return (await readComparison()).map(({ name, choices }) => ({
      name,
      ...score(stages, choices),
    }));
  }
  if (command === "input" && /^[1-9]\d*$/.test(argument ?? "") && !extra.length) {
    return checkpointInput(stages, Number(argument));
  }
  if (command === "score" && argument && !extra.length) {
    return score(stages, await readJson(argument));
  }
  if (command === "report") {
    const runs = argument
      ? await Promise.all(
          [argument, ...extra].map(async (file) => ({
            name: basename(file),
            choices: await readJson(file),
          })),
        )
      : await readComparison();
    return runs.map(({ name, choices }) => ({ name, ...report(stages, choices) }));
  }

  throw new Error(usage);
}

try {
  const result = await run(process.argv.slice(2));
  if (result !== undefined) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
