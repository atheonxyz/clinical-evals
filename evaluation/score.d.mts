export type Checkpoint = {
  time: string;
  type: string;
  evidence: string;
  answers: readonly string[];
  correct: number;
  reason: string;
};

export const question: string;

export function score(
  stages: readonly Checkpoint[],
  choices: readonly number[],
): { correct: number; total: number };

export function checkpointInput(
  stages: readonly Checkpoint[],
  step: number,
): {
  question: string;
  instructions: string;
  records: Pick<Checkpoint, "time" | "type" | "evidence">[];
  choices: string[];
};
