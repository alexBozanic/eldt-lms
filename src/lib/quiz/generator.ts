export type QuizQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
};

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h << 5) - h + input.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function extractFacts(content: string): string[] {
  const facts: string[] = [];
  const takeaways = content.match(/\*\*Key takeaways:\*\*\s*([^\n]+(?:\n(?!\*\*|##|---)[^\n]+)*)/i);
  if (takeaways?.[1]) {
    takeaways[1]
      .split(/[;.]\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 20)
      .forEach((s) => facts.push(s));
  }

  const boldLines = content.match(/\*\*([^*]+)\*\*[^.]*\./g) ?? [];
  for (const line of boldLines.slice(0, 8)) {
    const cleaned = line.replace(/\*\*/g, "").trim();
    if (cleaned.length > 25 && cleaned.length < 200) facts.push(cleaned);
  }

  const sentences = content
    .replace(/^#+\s.*$/gm, "")
    .replace(/\*Federal units:.*\*/g, "")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/\*\*/g, "").trim())
    .filter((s) => s.length > 40 && s.length < 220 && !s.startsWith(">"));

  facts.push(...sentences.slice(0, 6));
  return [...new Set(facts)].slice(0, 8);
}

function makeDistractors(fact: string, pool: string[], count: number): string[] {
  const distractors = pool
    .filter((p) => p !== fact && !fact.includes(p.slice(0, 20)))
    .slice(0, count);
  while (distractors.length < count) {
    distractors.push("This statement is not supported by the lesson material.");
  }
  return distractors;
}

export function generatePracticeQuestions(
  lessonCode: string,
  lessonTitle: string,
  content: string,
  count = 5,
): QuizQuestion[] {
  const facts = extractFacts(content);
  if (facts.length === 0) {
    return [
      {
        id: `${lessonCode}-q1`,
        prompt: `Which topic is covered in "${lessonTitle}"?`,
        options: [lessonTitle, "Unrelated passenger endorsement rules", "School bus loading only", "HazMat placarding only"],
        correctIndex: 0,
        explanation: "This lesson focuses on the stated topic.",
      },
    ];
  }

  const questions: QuizQuestion[] = [];
  for (let i = 0; i < Math.min(count, facts.length); i++) {
    const fact = facts[i];
    const seed = hashSeed(`${lessonCode}-${i}`);
    const distractors = makeDistractors(fact, facts, 3);
    const options = shuffleWithSeed([fact, ...distractors], seed);
    const correctIndex = options.indexOf(fact);
    questions.push({
      id: `${lessonCode}-p${i + 1}`,
      prompt: `According to this lesson, which statement is correct?`,
      options,
      correctIndex,
      explanation: fact,
    });
  }
  return questions;
}

export function generateGradedQuestions(
  moduleCode: string,
  moduleTitle: string,
  lessonContents: { code: string; title: string; content: string }[],
  count = 10,
): QuizQuestion[] {
  const allFacts: { fact: string; source: string }[] = [];
  for (const lesson of lessonContents) {
    for (const fact of extractFacts(lesson.content)) {
      allFacts.push({ fact, source: lesson.code });
    }
  }

  if (allFacts.length === 0) {
    return [
      {
        id: `${moduleCode}-g1`,
        prompt: `What module area does "${moduleTitle}" assess?`,
        options: [moduleTitle, "Passenger loading only", "HazMat routing only", "School bus evacuation only"],
        correctIndex: 0,
      },
    ];
  }

  const questions: QuizQuestion[] = [];
  const pool = allFacts.map((f) => f.fact);
  for (let i = 0; i < Math.min(count, allFacts.length); i++) {
    const { fact, source } = allFacts[i];
    const seed = hashSeed(`${moduleCode}-g-${source}-${i}`);
    const distractors = makeDistractors(fact, pool, 3);
    const options = shuffleWithSeed([fact, ...distractors], seed);
    questions.push({
      id: `${moduleCode}-g${i + 1}`,
      prompt: `Module ${moduleCode}: Which statement is supported by the curriculum?`,
      options,
      correctIndex: options.indexOf(fact),
      explanation: fact,
    });
  }
  return questions;
}

export function scoreQuiz(
  questions: QuizQuestion[],
  answers: Record<string, number>,
): { score: number; passed: boolean; results: { questionId: string; correct: boolean }[] } {
  let correct = 0;
  const results = questions.map((q) => {
    const selected = answers[q.id];
    const isCorrect = selected === q.correctIndex;
    if (isCorrect) correct++;
    return { questionId: q.id, correct: isCorrect };
  });
  const score = questions.length ? (correct / questions.length) * 100 : 0;
  return { score, passed: score >= 80, results };
}
