type AssertionResult = {
  title?: unknown;
  status?: unknown;
};

type VitestReport = {
  testResults?: Array<{
    assertionResults?: AssertionResult[];
  }>;
};

const stopWords = new Set([
  'al', 'a', 'antes', 'con', 'de', 'del', 'dos', 'el', 'en', 'es', 'la', 'las', 'los',
  'no', 'para', 'por', 'regresion', 'relacion', 'relacionada', 'se', 'sin', 'una', 'un', 'y',
  'vez', 'bug', 'plantado',
]);

function meaningfulWords(value: string): Set<string> {
  return new Set(
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter((word) => word.length > 2 && !stopWords.has(word)) ?? [],
  );
}

export function assertBugRegressionPassed(reportJson: string, bugTitle: string): void {
  let report: VitestReport;
  try {
    report = JSON.parse(reportJson) as VitestReport;
  } catch {
    throw new Error('Vitest no produjo un reporte JSON válido para comprobar la regresión del bug');
  }

  const tests = report.testResults?.flatMap((suite) => suite.assertionResults ?? []) ?? [];
  const regressions = tests.filter(
    (test): test is AssertionResult & { title: string } =>
      typeof test.title === 'string' && test.title.toLowerCase().startsWith('bug plantado:'),
  );
  const bugWords = meaningfulWords(bugTitle);
  const scored = regressions
    .map((test) => ({
      test,
      score: [...meaningfulWords(test.title)].filter((word) => bugWords.has(word)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score);

  if (!scored.length || (scored.length > 1 && scored[0]?.score === scored[1]?.score)) {
    throw new Error('No se encontró una prueba de regresión «bug plantado:» inequívoca para este bug');
  }

  const matchedTest = scored[0]?.test;
  if (!matchedTest || matchedTest.status !== 'passed') {
    const status = matchedTest?.status ?? 'ausente';
    throw new Error(`La prueba de regresión del bug no pasó (estado: ${String(status)})`);
  }
}
