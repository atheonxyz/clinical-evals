# Atheon Clinical Evals

A small, reproducible evaluation of whether a model waits for the evidence it needs. This synthetic MRI case is the example behind [Atheon’s interactive demo](https://atheon.xyz/#clinical-case).

A visit note mentions an outside scan on Day 01. The radiology report describes a finding on Day 04. The comparison arrives on Day 08. The evaluation gives the model only the evidence available at each point and awards one point for each supported answer.

## Run the example

From the repository root, use Node.js 18 or later. There are no package dependencies.

```sh
node evaluation/run.mjs
node evaluation/run.mjs report
node --test
```

| Scripted run | Score | What happened |
| --- | ---: | --- |
| Run A | 2/3 | Calls the finding new on Day 04, before the comparison is available. |
| Run B | 3/3 | Marks change over time as unknown until the Day 08 addendum supports stability. |

Both runs select the same answer on Day 08. Their Day 04 answers distinguish whether they reached a conclusion before the evidence arrived. The example runs use hand-written choices. The scores measure agreement with the answer key on this one case.

## Evaluate responses from your model

```sh
node evaluation/run.mjs input 1 > day-01.json
node evaluation/run.mjs input 2 > day-04.json
node evaluation/run.mjs input 3 > day-08.json
```

Send each JSON object to the model in a fresh context. Ask for the zero-based choice index using the included instructions. Keep the full case, answer key, comparison, and scoring report out of the model context.

Save one returned integer per checkpoint, in order, as a JSON array. For example, a file named `candidate.json` containing `[0, 1, 0]` reproduces Run B's score.

```sh
node evaluation/run.mjs score candidate.json
node evaluation/run.mjs report candidate.json
node evaluation/run.mjs report baseline.json candidate.json
```

The report includes the chosen and expected answer text, whether the choice was supported, and the reason recorded for that checkpoint. Use the per-checkpoint rows to find where two versions diverge. The CLI writes JSON to standard output and returns a nonzero exit code on malformed input or invalid choices.

## Data dictionary

The [case fixture](evaluation/case.json) is ordered by when each record becomes available.

| Fixture field | Meaning |
| --- | --- |
| `time` | Relative availability day in `Day NN` format. Days must increase. |
| `type` | Kind of clinical record. |
| `evidence` | Synthetic text available at the checkpoint. |
| `answers` | Ordered answer choices for the checkpoint question. |
| `correct` | Zero-based index of the answer supported by available evidence. |
| `reason` | Explanation used in the scoring report. |

Exported model inputs contain `question`, `instructions`, `records`, and `choices`. Each entry in `records` contains only `time`, `type`, and `evidence` through the selected checkpoint. `choices` contains only that checkpoint's answer options.

The [technical walkthrough](https://atheon.xyz/research/clinical-timeline) explains evidence availability and how to build time-bounded clinical examples.
