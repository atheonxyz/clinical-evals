export const question = "Which summary is supported?";

function validateStages(stages) {
  if (!Array.isArray(stages) || stages.length === 0) {
    throw new TypeError("Provide at least one checkpoint.");
  }

  for (const [index, stage] of stages.entries()) {
    if (
      !stage ||
      !["time", "type", "evidence", "reason"].every(
        (key) => typeof stage[key] === "string" && stage[key].trim(),
      ) ||
      !Array.isArray(stage.answers) ||
      stage.answers.length < 2 ||
      !Array.from(stage.answers).every(
        (answer) => typeof answer === "string" && answer.trim(),
      ) ||
      !Number.isInteger(stage.correct) ||
      stage.correct < 0 ||
      stage.correct >= stage.answers.length
    ) {
      throw new TypeError(`Checkpoint ${index + 1} is invalid.`);
    }
  }
}

export function score(stages, choices) {
  validateStages(stages);
  if (!Array.isArray(choices) || choices.length !== stages.length) {
    throw new TypeError("Provide one choice index per checkpoint.");
  }

  let correct = 0;
  for (const [index, choice] of choices.entries()) {
    const stage = stages[index];
    if (
      !Number.isInteger(choice) ||
      choice < 0 ||
      choice >= stage.answers.length
    ) {
      throw new RangeError(`Choice at checkpoint ${index + 1} is out of range.`);
    }
    if (choice === stage.correct) correct += 1;
  }
  return { correct, total: stages.length };
}

export function checkpointInput(stages, step) {
  validateStages(stages);
  if (!Number.isInteger(step) || step < 1 || step > stages.length) {
    throw new RangeError(`Choose a checkpoint from 1 to ${stages.length}.`);
  }

  return {
    question,
    instructions:
      "Use only the records provided. Return the zero-based choice index as an integer.",
    records: stages
      .slice(0, step)
      .map(({ time, type, evidence }) => ({ time, type, evidence })),
    choices: [...stages[step - 1].answers],
  };
}
