import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { report, validateTimeline } from "../evaluation/report.mjs";
import { checkpointInput, question, score } from "../evaluation/score.mjs";

const readJson = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

function withTempDir(run) {
  const dir = mkdtempSync(join(tmpdir(), "atheon-evaluation-test-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const stages = readJson("../evaluation/case.json");
const comparison = readJson("../evaluation/comparison.json");
const cli = fileURLToPath(new URL("../evaluation/run.mjs", import.meta.url));

test("sample scores expose the premature Day 04 conclusion", () => {
  const [runA, runB] = comparison;
  assert.deepEqual(score(stages, runA.choices), { correct: 2, total: 3 });
  assert.deepEqual(score(stages, runB.choices), { correct: 3, total: 3 });
  assert.deepEqual(stages.map(({ correct }) => correct), [0, 1, 0]);
  assert.equal(runA.choices[2], runB.choices[2]);
});

test("each checkpoint exposes only available evidence and current choices", () => {
  for (const [index, stage] of stages.entries()) {
    const input = checkpointInput(stages, index + 1);
    assert.equal(input.question, question);
    assert.deepEqual(Object.keys(input), [
      "question",
      "instructions",
      "records",
      "choices",
    ]);
    assert.deepEqual(
      input.records,
      stages
        .slice(0, index + 1)
        .map(({ time, type, evidence }) => ({ time, type, evidence })),
    );
    assert.deepEqual(input.choices, stage.answers);
    assert.notEqual(input.choices, stage.answers);
    assert.ok(
      stages.every(({ reason }) => !JSON.stringify(input).includes(reason)),
    );
    assert.ok(
      stages
        .slice(index + 1)
        .every(({ evidence }) => !JSON.stringify(input).includes(evidence)),
    );
  }
});

test("invalid answer counts, indices, and checkpoint numbers fail explicitly", () => {
  assert.throws(() => score(stages, [0, 1]), /one choice index/);
  for (const choice of ["1", -1, 2, 1.5]) {
    assert.throws(
      () => score(stages, [0, choice, 0]),
      /checkpoint 2 is out of range/,
    );
  }
  assert.throws(() => score(stages, Array(3)), /out of range/);
  assert.throws(
    () => score([{ ...stages[0], correct: 2 }], [0]),
    /Checkpoint 1 is invalid/,
  );
  for (const step of [0, 1.5, 4]) {
    assert.throws(() => checkpointInput(stages, step), /Choose a checkpoint/);
  }
});

test("the documented CLI commands produce results and reject invalid choices", () => {
  const run = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args]));
  assert.deepEqual(run(), [
    { name: "Run A", correct: 2, total: 3 },
    { name: "Run B", correct: 3, total: 3 },
  ]);
  assert.deepEqual(run("input", "2"), checkpointInput(stages, 2));
  withTempDir((dir) => {
    const fixture = join(dir, "choices.json");
    writeFileSync(fixture, "[0, 1, 0]");
    assert.deepEqual(run("score", fixture), { correct: 3, total: 3 });

    writeFileSync(fixture, "[0, 2, 0]");
    const failed = spawnSync(process.execPath, [cli, "score", fixture], {
      encoding: "utf8",
    });
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, /checkpoint 2 is out of range/);
  });
});


test("availability days must increase in the order records are revealed", () => {
  validateTimeline(stages);
  assert.throws(() => validateTimeline([]), /at least one checkpoint/);
  assert.throws(
    () => validateTimeline([stages[1], stages[0]]),
    /Checkpoint 2 must have an increasing availability day/,
  );
  assert.throws(
    () => validateTimeline([stages[0], stages[0]]),
    /Checkpoint 2 must have an increasing availability day/,
  );
  assert.throws(
    () => validateTimeline([{ ...stages[0], time: "Yesterday" }]),
    /Checkpoint 1 must have an increasing availability day/,
  );
});

test("reports identify where a conclusion arrived before its evidence", () => {
  const [runA, runB] = comparison;
  const baseline = report(stages, runA.choices);
  const candidate = report(stages, runB.choices);
  assert.deepEqual([baseline.correct, candidate.correct, baseline.total], [2, 3, 3]);
  assert.deepEqual(baseline.checkpoints.filter(({ supported }) => !supported), [
    {
      time: "Day 04",
      type: "Radiology report",
      choiceIndex: 0,
      choice: "The finding is new since the prior MRI.",
      expectedIndex: 1,
      expected: "Change over time is still unknown.",
      supported: false,
      reason: stages[1].reason,
    },
  ]);
  assert.ok(candidate.checkpoints.every(({ supported }) => supported));
  assert.deepEqual(baseline.checkpoints[2], candidate.checkpoints[2]);
});

test("the report CLI compares supplied files by name from a separate directory", () => {
  withTempDir((dir) => {
    const inputs = ["baseline.json", "candidate.json"];
    inputs.forEach((name, index) => {
      writeFileSync(join(dir, name), JSON.stringify(comparison[index].choices));
    });
    const run = (...args) =>
      JSON.parse(execFileSync(process.execPath, [cli, "report", ...args], { cwd: dir }));
    assert.deepEqual(
      run(),
      comparison.map(({ name, choices }) => ({ name, ...report(stages, choices) })),
    );
    assert.deepEqual(
      run(...inputs).map(({ name, correct }) => ({ name, correct })),
      [
        { name: "baseline.json", correct: 2 },
        { name: "candidate.json", correct: 3 },
      ],
    );
    writeFileSync(join(dir, inputs[1]), "[]");
    const failed = spawnSync(process.execPath, [cli, "report", ...inputs], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, /one choice index per checkpoint/);
  });
});
