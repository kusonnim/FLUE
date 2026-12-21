export type Answer = 'yes' | 'no' | 'unknown';
export type Responses = Readonly<Record<string, Answer | undefined>>;
export type RuleSet = {
  version: number;
  scope: string[];
  urgent: string[];
  required: string[];
  candidates: { id: string; label: string; present: string[]; absent: string[] }[];
};

export function symptomLabEnabled(environment: string, flag: string | undefined) {
  return environment === 'development' && flag === 'true';
}

export function evaluateRules(rules: RuleSet, scope: string, answers: Responses) {
  if (rules.urgent.some((question) => answers[question] === 'yes')) return { state: 'interrupt' as const };
  if (!rules.scope.includes(scope)) return { state: 'outside_scope' as const };
  const missing = [...new Set([...rules.urgent, ...rules.required])].filter((question) => answers[question] !== 'yes' && answers[question] !== 'no');
  if (missing.length) return { state: 'insufficient' as const, missing };
  const candidates = rules.candidates.flatMap((rule) => {
    const requiredYes = rule.present.filter((question) => answers[question] === 'yes');
    const requiredNo = rule.absent.filter((question) => answers[question] === 'no');
    if (requiredYes.length !== rule.present.length || requiredNo.length !== rule.absent.length) return [];
    return [{ id: rule.id, label: rule.label, matched: [...requiredYes, ...requiredNo] }];
  }).sort((a, b) => b.matched.length - a.matched.length || a.id.localeCompare(b.id)).slice(0, 5);
  return candidates.length ? { state: 'matches' as const, candidates } : { state: 'insufficient' as const, missing: [] };
}
