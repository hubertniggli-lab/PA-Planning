import katex from 'katex';

export interface FormulaVariable {
  symbol: string;
  meaning: string;
  unit?: string;
}

export interface FormulaItem {
  id: string;
  title?: string;
  latex: string;
  number?: string | number;
  note?: string;
  variables?: FormulaVariable[];
}

export interface FormulaFile {
  page?: string;
  formulas: FormulaItem[];
}

export interface ResolvedFormula {
  formula: FormulaItem;
  index: number;
  equationNumber: string;
  renderedLatex: string;
  renderedVariables: Array<{
    symbolHtml: string;
    meaning: string;
    unitHtml?: string;
  }>;
}

const formulaModules = import.meta.glob<FormulaFile>('../data/formulas/*.json', {
  eager: true,
  import: 'default',
});

const formulaRegistry = new Map<string, FormulaFile>();

for (const [filePath, data] of Object.entries(formulaModules)) {
  const match = filePath.match(/\/([^/]+)\.json$/);
  if (match) {
    formulaRegistry.set(match[1], data);
  }
}

export function renderMath(latex: string, displayMode = false): string {
  return katex.renderToString(latex, {
    displayMode,
    throwOnError: false,
    strict: false,
  });
}

export function getFormula(
  fileKey: string,
  formulaId: string,
  numberOverride?: string | number,
): ResolvedFormula {
  const fileData = formulaRegistry.get(fileKey);
  if (!fileData) {
    const available = Array.from(formulaRegistry.keys()).join(', ') || '(none)';
    throw new Error(
      `[Formula] Could not find formula file "src/data/formulas/${fileKey}.json". Available files: ${available}`,
    );
  }

  const index = fileData.formulas.findIndex((item) => item.id === formulaId);
  if (index === -1) {
    const availableIds = fileData.formulas.map((f) => f.id).join(', ') || '(none)';
    throw new Error(
      `[Formula] Could not find formula id "${formulaId}" in "src/data/formulas/${fileKey}.json". Available IDs: ${availableIds}`,
    );
  }

  const formula = fileData.formulas[index];
  const equationNumber = String(numberOverride ?? formula.number ?? index + 1);
  const renderedLatex = renderMath(formula.latex, true);
  const renderedVariables = (formula.variables ?? []).map((v) => ({
    symbolHtml: renderMath(v.symbol, false),
    meaning: v.meaning,
    unitHtml: v.unit ? renderMath(v.unit, false) : undefined,
  }));

  return {
    formula,
    index,
    equationNumber,
    renderedLatex,
    renderedVariables,
  };
}
