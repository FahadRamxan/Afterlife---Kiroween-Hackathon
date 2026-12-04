// Refusal rules without a model (Prompts 81, 82). The old app refuses some numbers as they are
// typed: Shifa says "ONLY 5 IN STOCK" when a line asks for more than the medicine's stock, and saves
// the bill without that line. Nothing is written, so the effect rules never see it. Here each
// number typed at a field of an action is an attempt, with the record it points at (the medicine
// whose code was typed just before, as it stood then), the numbers typed before it in the same
// record, and whether the old app took it: a save that writes it took it; a message and a save that
// leaves it out (or no save at all) refused it; a message on a value the save still writes is only
// a warning. A refusal rule compares the number with a numeric field of the linked record, with a
// number typed before it in the same record (`slip.tare < slip.gross`), or with one sum
// (`party.balance + ledger.amount <= party.limit`), and is kept only when every attempt agrees.
// When the attempts cannot decide, the boundary is probed in the old app.
import Decimal from 'decimal.js';
import type { DbfValue, SnapshotDiff } from '@afterlife/dbf';
import { macroFields, type Entity, type Rule, type Soul } from '@afterlife/soul';
import { ruleName } from './hypotheses';
type ScreenSide = {
  text?: string[];
  model?: {
    fields?: { label: string | null; focused: boolean; value?: string }[];
    messages?: { text: string }[];
  } | null;
};
/** One step of the old app: the keys, the screens before and after, what it wrote. */
export type AttemptStep = {
  id: string;
  keys: string;
  screenBefore: ScreenSide;
  screenAfter: ScreenSide;
  dbfDiff: SnapshotDiff;
  /** The first step after the old app was booted again: its records are the data files' again. */
  fresh?: boolean;
};
export type LineAttempt = {
  action: string;
  /** The record's entity (bill-item, slip) and the field typed (QTY, TARE). */
  entity: string;
  field: string;
  value: string;
  /** The entity the record points at (medicine), and its record as it was when this was typed. */
  linkedEntity: string | null;
  linked: { values: Record<string, DbfValue> } | null;
  /** The numbers typed before it in the same record (GROSS before TARE). */
  same?: Record<string, string>;
  accepted: boolean;
  /** The step that typed it. */
  observation: string;
};
type Draft = Pick<Soul, 'entities' | 'actions'>;
type Tables = Record<string, { values: Record<string, DbfValue> }[]>;
const words = (s: string): string[] => s.toUpperCase().match(/[A-Z0-9]+/g) ?? [];
const text = (v: DbfValue | undefined) => (v === null || v === undefined ? '' : String(v).trim());
const isNumber = (s: string) => /^-?\d+(\.\d+)?$/.test(s);
/** The text typed in one step: "80{Enter}" is 80; anything else is not a typed value. */
const typed = (keys: string) => /^([^{}]+)\{(Enter|Tab)\}$/.exec(keys)?.[1]?.trim() ?? null;
/** The macro field the step typed into: the focused field's label names it ("Qty" is QTY). */
function fieldOf(step: AttemptStep, fields: string[]): string | null {
  // The field being typed is the focused one: the screen reader labels every field and keeps the
  // focus through a cursor blink (Prompt 82).
  const label = step.screenBefore.model?.fields?.find((x) => x.focused)?.label;
  if (!label) return null;
  const w = words(label);
  return (
    fields.find((f) => w.join('_') === f) ??
    fields.find((f) => w.includes(f)) ??
    fields.find((f) => f.split('_').some((p) => p.length > 1 && w.includes(p))) ??
    null
  );
}
const messagesOf = (s: ScreenSide) => (s.model?.messages ?? []).map((m) => m.text.trim());
/** A message on the screen after the step that was not there before it. */
const newMessage = (step: AttemptStep) => {
  const before = new Set(messagesOf(step.screenBefore));
  return messagesOf(step.screenAfter).some((m) => m && !before.has(m));
};
function applyDiff(
  state: Map<string, Record<string, DbfValue>[]>,
  d: SnapshotDiff,
  keys: Map<string, string>,
) {
  for (const [file, t] of Object.entries(d.tables)) {
    const key = keys.get(file.toUpperCase());
    const rows = state.get(file.toUpperCase());
    if (!rows || !key) continue;
    for (const u of t.updated) {
      const r = rows.find((x) => text(x[key]) === text(u.key));
      if (r) for (const c of u.changes) r[c.field] = c.after;
    }
    for (const i of t.inserted) rows.push({ ...i.values });
  }
}
type Scope = {
  action: Soul['actions'][number];
  entity: Entity;
  fields: string[];
  link: Entity['foreignKeys'][number] | null;
};
/** Each action's typed records: its own record's fields, and its lines' (each with its link). */
function scopesOf(draft: Draft): Scope[] {
  const byId = new Map(draft.entities.map((e) => [e.id, e]));
  return draft.actions.flatMap((a) => {
    const { record, line } = macroFields(a.keys);
    const inserted = a.effects
      .filter((e) => e.kind === 'insert')
      .map((e) => byId.get(e.entity))
      .filter((e): e is Entity => !!e);
    const out: Scope[] = [];
    for (const fields of [line, record]) {
      if (!fields.length) continue;
      const entity = inserted.find((e) => fields.every((f) => e.fields.some((x) => x.name === f)));
      if (!entity || out.some((s) => s.entity.id === entity.id)) continue;
      const link =
        entity.foreignKeys.find((fk) => fk.fields.length === 1 && fields.includes(fk.fields[0]!)) ??
        null;
      out.push({ action: a, entity, fields, link });
    }
    return out;
  });
}
/** Each number typed at an action's field, with the records it points at and the old app's answer. */
export function lineAttempts(steps: AttemptStep[], draft: Draft, tables: Tables): LineAttempt[] {
  const byId = new Map(draft.entities.map((e) => [e.id, e]));
  const keys = new Map(draft.entities.map((e) => [e.file.toUpperCase(), e.key[0] ?? '']));
  const boot = () =>
    new Map(
      Object.entries(tables).map(([f, rows]) => [
        f.toUpperCase(),
        rows.map((r) => ({ ...r.values })),
      ]),
    );
  const out: { a: LineAttempt; at: number }[] = [];
  for (const sc of scopesOf(draft)) {
    const numeric = new Set(sc.entity.fields.filter((f) => f.type === 'N').map((f) => f.name));
    const linkField = sc.link?.fields[0] ?? null;
    const target = sc.link ? byId.get(sc.link.references.entity) : undefined;
    let state = boot();
    let linked: Record<string, DbfValue> | null = null;
    let same: Record<string, string> = {};
    let pending: { a: LineAttempt; warned: boolean; at: number }[] = [];
    const close = () => {
      // No save took them: those with a message were refused, the others are not known.
      for (const p of pending) if (p.warned) out.push({ a: { ...p.a, accepted: false }, at: p.at });
      pending = [];
      same = {};
    };
    steps.forEach((step, at) => {
      if (step.fresh) {
        close();
        state = boot();
        linked = null;
      }
      const field = fieldOf(step, sc.fields);
      const value = typed(step.keys);
      if (field && value !== null) {
        if (field === linkField) {
          const rows = target ? state.get(target.file.toUpperCase()) : undefined;
          const key = sc.link!.references.fields[0]!;
          const r = rows?.find((x) => text(x[key]).toUpperCase() === value.toUpperCase());
          linked = r ? { ...r } : null;
          // A new line starts with its code: what the line before it typed is not this one's.
          if (sc.fields.indexOf(field) === 0) same = {};
        } else if (numeric.has(field) && isNumber(value)) {
          pending.push({
            a: {
              action: sc.action.id,
              entity: sc.entity.id,
              field,
              value,
              linkedEntity: target?.id ?? null,
              linked: linked ? { values: linked } : null,
              same: { ...same },
              accepted: true,
              observation: step.id,
            },
            warned: newMessage(step),
            at,
          });
          same[field] = value;
        }
      }
      const written =
        step.dbfDiff.tables[sc.entity.file] ?? step.dbfDiff.tables[sc.entity.file.toUpperCase()];
      if (written?.inserted.length) {
        // The save: a value typed is taken when a record with it (and its link) was written.
        for (const p of pending) {
          const hit = written.inserted.some(
            (r) =>
              new Decimal(text(r.values[p.a.field]) || 'NaN').eq(p.a.value) &&
              (!linkField ||
                !p.a.linked ||
                text(r.values[linkField]).toUpperCase() ===
                  text(p.a.linked.values[sc.link!.references.fields[0]!]).toUpperCase()),
          );
          if (hit) out.push({ a: p.a, at: p.at });
          else if (p.warned) out.push({ a: { ...p.a, accepted: false }, at: p.at });
        }
        pending = [];
        same = {};
        linked = null;
      } else if (/\{Esc\}/.test(step.keys)) close();
      applyDiff(state, step.dbfDiff, keys);
    });
    close();
  }
  return out.sort((x, y) => x.at - y.at).map((x) => x.a);
}
const OPS = ['<=', '<'] as const;
type Op = (typeof OPS)[number];
const holds = (op: Op, a: Decimal, b: Decimal) => (op === '<=' ? a.lte(b) : a.lt(b));
/** A comparison a typed number can be checked against: its right-hand side for one attempt. */
type Bound = {
  /** The rule language's text of the right-hand side ("medicine.qty"), and of a sum's left part. */
  right: string;
  plus?: string;
  /** What it is for one attempt, or null when the attempt does not have it. */
  value: (a: LineAttempt) => Decimal | null;
  /** Fewer is simpler: a field of the linked record, then one typed before, then a sum. */
  rank: number;
};
function boundsFor(group: LineAttempt[], byId: Map<string, Entity>): Bound[] {
  const [first] = group;
  const out: Bound[] = [];
  const num = (v: DbfValue | string | undefined) => {
    const s = text(v as DbfValue);
    return isNumber(s) ? new Decimal(s) : null;
  };
  const target = first!.linkedEntity ? byId.get(first!.linkedEntity) : undefined;
  const linkedNumeric = target?.fields.filter((x) => x.type === 'N') ?? [];
  const tName = target ? ruleName(target.id) : '';
  const own = ruleName(first!.entity);
  for (const f of linkedNumeric)
    out.push({
      right: `${tName}.${f.name.toLowerCase()}`,
      value: (a) => num(a.linked?.values[f.name]),
      rank: 0,
    });
  const typedBefore = new Set(group.flatMap((a) => Object.keys(a.same ?? {})));
  for (const g of typedBefore)
    if (g !== first!.field)
      out.push({
        right: `${own}.${g.toLowerCase()}`,
        value: (a) => num(a.same?.[g]),
        rank: 1,
      });
  // One sum: what the linked record holds already, plus the number typed, within another of its
  // fields (Barkat's credit limit: balance + amount <= limit).
  for (const held of linkedNumeric)
    for (const lim of linkedNumeric)
      if (held.name !== lim.name)
        out.push({
          right: `${tName}.${lim.name.toLowerCase()}`,
          plus: `${tName}.${held.name.toLowerCase()}`,
          value: (a) => {
            const l = num(a.linked?.values[lim.name]);
            const h = num(a.linked?.values[held.name]);
            return l && h ? l.minus(h) : null;
          },
          rank: 2,
        });
  return out;
}
export type Undecided = {
  action: string;
  entity: string;
  field: string;
  linkedEntity: string;
  linkedField: string;
  expressions: string[];
};
/**
 * The refusal rules the attempts support, per typed field: the simplest comparison true of every
 * taken attempt and false of every refused one, with at least one of each. When `<=` and `<` both
 * fit (no attempt at exactly the boundary) it is undecided, for the probes.
 */
export function inferRefusals(
  attempts: LineAttempt[],
  draft: Pick<Soul, 'entities' | 'actions'>,
): { rules: Rule[]; undecided: Undecided[] } {
  const byId = new Map(draft.entities.map((e) => [e.id, e]));
  const rules: Rule[] = [];
  const undecided: Undecided[] = [];
  const groups = new Map<string, LineAttempt[]>();
  for (const a of attempts) {
    const k = `${a.action}|${a.entity}|${a.field}`;
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  for (const group of groups.values()) {
    if (!group.some((a) => !a.accepted) || !group.some((a) => a.accepted)) continue;
    const [first] = group;
    const left = `${ruleName(first!.entity)}.${first!.field.toLowerCase()}`;
    const fitting: { b: Bound; ops: Op[] }[] = [];
    for (const b of boundsFor(group, byId)) {
      const ops = OPS.filter((op) =>
        group.every((a) => {
          const v = b.value(a);
          return v !== null && holds(op, new Decimal(a.value), v) === a.accepted;
        }),
      );
      if (ops.length) fitting.push({ b, ops });
    }
    if (!fitting.length) continue;
    const best = Math.min(...fitting.map((x) => x.b.rank));
    const simplest = fitting.filter((x) => x.b.rank === best);
    const [pick] = simplest;
    const exprOf = (op: Op) =>
      pick!.b.plus
        ? `${pick!.b.plus} + ${left} ${op} ${pick!.b.right}`
        : `${left} ${op} ${pick!.b.right}`;
    if (pick!.ops.length > 1 || simplest.length > 1) {
      undecided.push({
        action: first!.action,
        entity: first!.entity,
        field: first!.field,
        linkedEntity: first!.linkedEntity ?? first!.entity,
        linkedField: pick!.b.right.split('.')[1]!.toUpperCase(),
        expressions: simplest.flatMap((s) =>
          s.ops.map((op) =>
            s.b.plus ? `${s.b.plus} + ${left} ${op} ${s.b.right}` : `${left} ${op} ${s.b.right}`,
          ),
        ),
      });
      continue;
    }
    const op = pick!.ops[0]!;
    const sp = (id: string) => id.replace(/[-_.]/g, ' ');
    const en = pick!.b.plus
      ? `A ${sp(first!.entity)} ${first!.field.toLowerCase()} that takes the ${sp(pick!.b.plus)} over the ${sp(pick!.b.right)}${op === '<' ? ' or to it' : ''} is refused when it is typed.`
      : `A ${sp(first!.entity)} ${first!.field.toLowerCase()} larger than the ${sp(pick!.b.right)}${op === '<' ? ' or equal to it' : ''} is refused when it is typed.`;
    rules.push({
      id: freshRuleId(
        `${first!.entity}-${first!.field.toLowerCase()}-within-${pick!.b.right.replace('.', '-').replace(/_/g, '-')}`,
        rules,
      ),
      kind: 'validate',
      en,
      ur: '',
      expression: exprOf(op),
      evidence: group.map((a) => a.observation),
      confidence: 1,
      actions: [first!.action],
    } as Rule);
  }
  return { rules, undecided };
}
/**
 * A rule id the Soul accepts (at most 48 characters) that none of `taken` has yet. The same refusal
 * can be learned on two actions (Barkat's sale and payment, with a model), so the second gets -2.
 */
export function freshRuleId(base: string, taken: { id: string }[]): string {
  const fit = (tail: string) => `${base.slice(0, 48 - tail.length).replace(/-+$/, '')}${tail}`;
  let id = fit('');
  for (let n = 2; taken.some((r) => r.id === id); n++) id = fit(`-${n}`);
  return id;
}
export type RefusalProbe = {
  actionId: string;
  why: string;
  inputs: { values: Record<string, string>; lines: Record<string, string>[] };
};
/** At most this many probe bills per round: each boots the old app. */
export const MAX_REFUSAL_PROBES = 4;
/**
 * The bills that decide the refusal rules: for each typed number linked to a record with a numeric
 * field the attempts cannot decide, one at exactly the field's value and one over it, on a record
 * the old app already took (so nothing else refuses it). The app boots fresh for each, so the
 * values are the ones in its data files.
 */
export function refusalProbes(
  draft: Draft,
  attempts: LineAttempt[],
  tables: Tables,
): RefusalProbe[] {
  const byId = new Map(draft.entities.map((e) => [e.id, e]));
  const { rules } = inferRefusals(attempts, draft);
  const decided = new Set(rules.map((r) => `${r.actions?.[0]}|${r.expression.split(' ')[0]}`));
  const out: RefusalProbe[] = [];
  for (const sc of scopesOf(draft)) {
    const { record, line } = macroFields(sc.action.keys);
    const inLine =
      sc.fields === line || (line.length > 0 && sc.fields.every((f) => line.includes(f)));
    const mine = attempts.filter((x) => x.action === sc.action.id && x.entity === sc.entity.id);
    const taken = mine.find((x) => x.accepted && x.linked);
    if (!taken || !taken.linkedEntity) continue;
    const left = `${ruleName(taken.entity)}.${taken.field.toLowerCase()}`;
    if (decided.has(`${sc.action.id}|${left}`)) continue;
    const target = byId.get(taken.linkedEntity)!;
    const linkKey = target.key[0]!;
    const code = text(taken.linked!.values[linkKey]);
    const fresh = (tables[target.file] ?? tables[target.file.toUpperCase()] ?? []).find(
      (r) => text(r.values[linkKey]) === code,
    );
    if (!fresh) continue;
    const linkField = sc.link?.fields[0];
    for (const f of target.fields.filter((x) => x.type === 'N')) {
      const v = text(fresh.values[f.name]);
      // Only a whole number above zero is a value to type at the boundary.
      if (!/^\d+(\.0+)?$/.test(v) || new Decimal(v).lte(0)) continue;
      const at = new Decimal(v).toFixed(0);
      const right = `${ruleName(target.id)}.${f.name.toLowerCase()}`;
      for (const q of [at, new Decimal(at).plus(1).toFixed(0)]) {
        const values = Object.fromEntries(
          record.map((r) => [
            r,
            !inLine && r === linkField ? code : !inLine && r === taken.field ? q : '',
          ]),
        );
        const lines = inLine
          ? [
              Object.fromEntries(
                line.map((l) => [l, l === linkField ? code : l === taken.field ? q : '']),
              ),
            ]
          : [];
        out.push({
          actionId: sc.action.id,
          why: `${left} against ${right}`,
          inputs: { values, lines },
        });
      }
    }
  }
  return out.slice(0, MAX_REFUSAL_PROBES);
}
