// A constant text field per action (Prompt 82): every save of an action writes the same text into
// a field no key types (Barkat's KIND is "S" on every sale and "P" on every payment). One save
// agrees with any constant, so an action needs two saves that agree. When every action that writes
// the field writes the same text, it is one rule for all of them.
import type { DbfValue } from '@afterlife/dbf';
import type { Entity, Rule } from '@afterlife/soul';
import { ruleName, type EffectObservation } from './hypotheses';

/** Saves of one action that agree on a constant, at least. */
export const MIN_CONSTANT_SAVES = 2;

const text = (v: DbfValue | undefined) => (v === null || v === undefined ? '' : String(v).trim());
/** A DSL string literal: single quotes, with \ and ' escaped. */
export const dslString = (s: string) => `'${s.replace(/[\\']/g, (c) => `\\${c}`)}'`;

type Seen = { values: Set<string>; evidence: string[] };

/** What the saves of each action wrote into each text field no key types. */
function seenTexts(observations: EffectObservation[], entities: Entity[], typed: Set<string>) {
  // entity.FIELD, then action: what its saves wrote.
  const seen = new Map<string, { entity: Entity; field: string; by: Map<string, Seen> }>();
  for (const o of observations) {
    if (!o.action) continue;
    for (const [file, t] of Object.entries(o.dbfDiff.tables)) {
      const e = entities.find((x) => x.file.toUpperCase() === file.toUpperCase());
      if (!e || !t.inserted.length) continue;
      const skip = new Set([
        ...e.key,
        ...e.counters.map((c) => c.field),
        ...e.foreignKeys.flatMap((fk) => fk.fields),
      ]);
      for (const f of e.fields) {
        if (f.type !== 'C' || skip.has(f.name) || typed.has(`${e.id}.${f.name}`)) continue;
        const k = `${e.id}.${f.name}`;
        const s = seen.get(k) ?? { entity: e, field: f.name, by: new Map<string, Seen>() };
        seen.set(k, s);
        const b = s.by.get(o.action) ?? { values: new Set<string>(), evidence: [] };
        s.by.set(o.action, b);
        for (const r of t.inserted) b.values.add(text(r.values[f.name]));
        if (!b.evidence.includes(o.id)) b.evidence.push(o.id);
      }
    }
  }
  return seen;
}

/**
 * The constants seen on one save of an action only (Prompt 82): another save of it would tell.
 */
export function constantsToConfirm(
  observations: EffectObservation[],
  entities: Entity[],
  typed: Set<string> = new Set(),
): { action: string; target: string }[] {
  const out: { action: string; target: string }[] = [];
  for (const { entity, field, by } of seenTexts(observations, entities, typed).values())
    for (const [action, b] of by)
      if (b.values.size === 1 && [...b.values][0] !== '' && b.evidence.length < MIN_CONSTANT_SAVES)
        out.push({ action, target: `${ruleName(entity.id)}.${field.toLowerCase()}` });
  return out;
}

export function constantRules(
  observations: EffectObservation[],
  entities: Entity[],
  /** Fields the actions' keys type ("ledger.NOTE"): the owner's input. */
  typed: Set<string> = new Set(),
): Rule[] {
  const out: Rule[] = [];
  for (const { entity, field, by } of seenTexts(observations, entities, typed).values()) {
    const ok = [...by].filter(
      ([, b]) =>
        b.values.size === 1 && [...b.values][0] !== '' && b.evidence.length >= MIN_CONSTANT_SAVES,
    );
    if (!ok.length) continue;
    const target = `${ruleName(entity.id)}.${field.toLowerCase()}`;
    const rule = (value: string, evidence: string[], actions?: string[]): Rule => ({
      id: `${entity.id}-${field.toLowerCase()}${actions ? `-${actions[0]}` : ''}`
        .replace(/[^a-z0-9-]/g, '-')
        .slice(0, 48),
      kind: 'compute',
      target,
      en: `The ${field} of every ${entity.name.toLowerCase()} ${actions ? `written by ${actions[0]} ` : ''}is "${value}".`.slice(
        0,
        500,
      ),
      ur: '',
      expression: dslString(value),
      evidence: evidence.slice(0, 200),
      confidence: Math.round((evidence.length / (evidence.length + 2)) * 100) / 100,
      ...(actions ? { actions } : {}),
    });
    const values = new Set(ok.map(([, b]) => [...b.values][0]!));
    if (ok.length === by.size && values.size === 1)
      out.push(
        rule(
          [...values][0]!,
          ok.flatMap(([, b]) => b.evidence),
        ),
      );
    else for (const [a, b] of ok) out.push(rule([...b.values][0]!, b.evidence, [a]));
  }
  return out;
}
