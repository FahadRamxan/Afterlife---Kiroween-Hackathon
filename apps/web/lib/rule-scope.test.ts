// @spec blind-test#3.3 An action rule says which actions it holds for, on the Soul tab (Prompt 82).
import { describe, expect, it } from 'vitest';
import { ruleScope } from './rule-scope';

const ACTIONS = [
  { id: 'sale-on-credit', name: 'Sale on credit' },
  { id: 'payment-received', name: 'Payment received' },
];
describe('ruleScope', () => {
  it('names the actions a rule holds for, or nothing for a rule of every action', () => {
    expect(ruleScope({ actions: ['sale-on-credit'] }, ACTIONS)).toBe('Sale on credit');
    expect(ruleScope({ actions: ['payment-received', 'sale-on-credit'] }, ACTIONS)).toBe(
      'Payment received, Sale on credit',
    );
    expect(ruleScope({}, ACTIONS)).toBeNull();
  });
  it('an action the Soul no longer has is named by its id', () => {
    expect(ruleScope({ actions: ['add-party'] }, ACTIONS)).toBe('add-party');
  });
});
