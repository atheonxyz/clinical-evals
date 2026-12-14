import { score } from "./score.mjs";

export function validateTimeline(stages) {
  if (!Array.isArray(stages) || stages.length === 0) {
    throw new TypeError("Provide at least one checkpoint.");
  }

  let previousDay = -1;
  for (const [index, stage] of stages.entries()) {
    const time = stage?.time;
    const match = typeof time === "string" && /^Day (\d{2,})$/.exec(time);
    const day = Number(match?.[1]);
    if (!Number.isSafeInteger(day) || day <= previousDay) {
      throw new RangeError(
        `Checkpoint ${index + 1} must have an increasing availability day (Day NN).`,
      );
    }
    previousDay = day;
  }
}

export function report(stages, choices) {
  return {
    ...score(stages, choices),
    checkpoints: stages.map(({ time, type, answers, correct, reason }, index) => {
      const choiceIndex = choices[index];
      return {
        time,
        type,
        choiceIndex,
        choice: answers[choiceIndex],
        expectedIndex: correct,
        expected: answers[correct],
        supported: choiceIndex === correct,
        reason,
      };
    }),
  };
}
