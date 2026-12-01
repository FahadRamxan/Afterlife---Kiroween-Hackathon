/**
 * The actions an action rule holds for, by name (Prompt 82): Barkat's KIND is "S" on a sale only.
 * Null for a rule of every action.
 */
export function ruleScope(
  rule: { actions?: string[] | undefined },
  actions: { id: string; name: string }[],
): string | null {
  if (!rule.actions?.length) return null;
  return rule.actions.map((id) => actions.find((a) => a.id === id)?.name ?? id).join(', ');
}
