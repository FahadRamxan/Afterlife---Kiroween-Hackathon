import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const doc = readFileSync(resolve(__dirname, '../docs/kiro-formats.md'), 'utf8');

describe('docs/kiro-formats.md (Prompt 2)', () => {
  it.each([
    'Steering',
    'Specs',
    'Hooks',
    'Custom agents',
    'Kiro Crew',
    'MCP',
    'Powers',
    'Property-based testing',
  ])('has a section for %s', (h) => {
    expect(doc).toMatch(new RegExp(`^## ${h}`, 'm'));
  });

  it.each([
    '.kiro/steering',
    '.kiro/specs',
    '.kiro/hooks',
    '.kiro/agents',
    '.kiro/settings/mcp.json',
    'plugin.json',
  ])('documents the path %s', (p) => {
    expect(doc).toContain(p);
  });

  it('has a Differences from plan.md section', () => {
    expect(doc).toMatch(/^## Differences from plan\.md/m);
  });

  it('every section has a minimal example in a code block', () => {
    // Split on level-2 headings that are outside code fences.
    const sections: string[] = [];
    let inFence = false;
    for (const line of doc.split(/\r?\n/)) {
      if (line.startsWith('```')) inFence = !inFence;
      if (!inFence && line.startsWith('## ')) sections.push('');
      if (sections.length) sections[sections.length - 1] += line.replace(/^## /, '') + '\n';
    }
    const checked = sections.filter(
      (s) => !s.startsWith('Differences') && !s.startsWith('Sources'),
    );
    expect(checked.length).toBe(8);
    for (const s of checked) expect(s, s.slice(0, 30)).toContain('```');
  });
});

const root = resolve(__dirname, '..');
const power = resolve(root, 'powers/afterlife');
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'));

/** The YAML frontmatter of a Markdown file as raw text, or null when it has none. */
function frontmatter(md: string): string | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(md);
  return m ? m[1]! : null;
}

// @spec kiro-power#1 The power's manifest and MCP server.
// @spec kiro-power#1.1 plugin.json, mcp.json and the launcher.
// @spec kiro-power#2 The skill.
// @spec kiro-power#2.1 SKILL.md, the three templates and the README.
describe('the Afterlife power (Prompt 94)', () => {
  it('plugin.json has every required field and a kebab-case name', () => {
    const p = readJson(resolve(power, 'plugin.json'));
    expect(p.$schema).toBe('https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
    expect(p.name).toBe('afterlife');
    expect(p.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(p.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(p.description.length).toBeGreaterThan(20);
    expect(p.author.name).toBe('Matrix AE');
    expect(p.keywords).toEqual(
      expect.arrayContaining(['dos', 'dbf', 'legacy', 'resurrect', 'foxpro', 'clipper']),
    );
  });

  it('mcp.json runs the afterlife-emulator over stdio, from files that exist', () => {
    const servers = readJson(resolve(power, 'mcp.json')).mcpServers;
    const s = servers['afterlife-emulator'];
    expect(s.type).toBe('stdio');
    expect(s.command).toBe('node');
    expect(s.args.length).toBeGreaterThan(0);
    // ${AFTERLIFE_ROOT} is the user's clone of this repo.
    for (const a of s.args as string[]) {
      if (!a.includes('${AFTERLIFE_ROOT}')) continue;
      expect(existsSync(a.replace('${AFTERLIFE_ROOT}', root)), a).toBe(true);
    }
    // The launcher starts the same server as the workspace config.
    const launcher = readFileSync(
      resolve(root, 'packages/mcp-emulator/bin/afterlife-emulator.mjs'),
      'utf8',
    );
    const ws = readJson(resolve(root, '.kiro/settings/mcp.json')).mcpServers['afterlife-emulator'];
    expect(ws.args.at(-1)).toBe('packages/mcp-emulator/src/main.ts');
    expect(launcher).toContain("import('../src/main.ts')");
  });

  it('every SKILL.md has name and description frontmatter, and the name is its folder', () => {
    const skills = readdirSync(resolve(power, 'skills'));
    expect(skills).toContain('resurrect-legacy-app');
    for (const s of skills) {
      const fm = frontmatter(readFileSync(resolve(power, 'skills', s, 'SKILL.md'), 'utf8'));
      expect(fm, s).not.toBeNull();
      expect(fm).toMatch(new RegExp(`^name: ${s}$`, 'm'));
      expect(fm).toMatch(/^description: .{20,}$/m);
    }
  });

  it('the skill names every emulator tool and ships the three spec templates', () => {
    const dir = resolve(power, 'skills/resurrect-legacy-app');
    const skill = readFileSync(resolve(dir, 'SKILL.md'), 'utf8');
    for (const t of [
      'list_apps',
      'boot_app',
      'read_screen',
      'send_keys',
      'snapshot_data',
      'diff_data',
      'read_table',
      'reset',
    ])
      expect(skill).toContain(`\`${t}\``);
    const ref = (f: string) => readFileSync(resolve(dir, 'references', f), 'utf8');
    expect(ref('requirements-template.md')).toMatch(/^# Requirements Document/m);
    expect(ref('requirements-template.md')).toMatch(/WHEN .+ SHALL/);
    expect(ref('design-template.md')).toMatch(/^## Correctness Properties/m);
    expect(ref('tasks-template.md')).toMatch(/^## Task Dependency Graph/m);
  });

  it('the README has the quick start and an example chat', () => {
    const readme = readFileSync(resolve(power, 'README.md'), 'utf8');
    expect(readme).toContain('Add Custom Power');
    expect(readme).toMatch(/^## Quick start/m);
    expect(readme).toMatch(/^## Example chat/m);
  });
});

// @spec kiro-power#3 The custom agent.
// @spec kiro-power#3.1 proof-reviewer.md and its format.
describe('the proof-reviewer custom agent (Prompt 94)', () => {
  const md = readFileSync(resolve(root, '.kiro/agents/proof-reviewer.md'), 'utf8');
  const fm = frontmatter(md)!;

  it('has name, description, tools and the steering resource', () => {
    expect(fm).toMatch(/^name: proof-reviewer$/m);
    expect(fm).toMatch(/^description: .{20,}$/m);
    expect(fm).toMatch(/^tools: \[.*'read'.*\]$/m);
    expect(fm).toContain('file://.kiro/steering/**/*.md');
  });

  it('cannot write: its tools are read and the emulator only', () => {
    expect(fm).not.toMatch(/'(write|shell|\*)'/);
  });

  it('its body is the prompt, and covers case, rule and ghost', () => {
    const body = md.slice(md.indexOf('---', 3) + 3);
    for (const w of ['counterexample', 'actionId', 'findings', 'ghost']) expect(body).toContain(w);
  });
});

// Kiro CLI loads JSON agents only, so the same agent has a JSON form for `kiro-cli chat --agent proof-reviewer`.
// It keeps its instructions in proof-reviewer.md (loaded as a resource), so the prompt lives in one place.
describe('the proof-reviewer agent for Kiro CLI', () => {
  const cfg = JSON.parse(
    readFileSync(resolve(root, '.kiro/agents/proof-reviewer.json'), 'utf8'),
  ) as {
    name: string;
    tools: string[];
    allowedTools: string[];
    resources: string[];
  };

  it('is the same agent, reading its instructions from proof-reviewer.md and the steering', () => {
    expect(cfg.name).toBe('proof-reviewer');
    expect(cfg.resources).toContain('file://.kiro/agents/proof-reviewer.md');
    expect(cfg.resources).toContain('file://.kiro/steering/**/*.md');
  });

  it('cannot write: read and the emulator only, and only read runs without asking', () => {
    expect([...cfg.tools].sort()).toEqual(['@afterlife-emulator', 'read']);
    expect(cfg.allowedTools).toEqual(['read']);
  });
});

describe('Kiro Crew Apps (review fix)', () => {
  it('documents the Crew App Kit, not "no SDK page"', () => {
    expect(doc).not.toMatch(/no .Crew App SDK. page/i);
    for (const s of ['kiro.dev/docs/crew/apps', 'app.json', 'kirocrew app dev', 'registry'])
      expect(doc).toContain(s);
  });
});
