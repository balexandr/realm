// Source-level guards: suite style rules that are easy to regress.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const root = join(import.meta.dirname, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const files = (dir, re) => readdirSync(join(root, dir)).filter((f) => re.test(f)).map((f) => `${dir}/${f}`);

const codeFiles = [
  ...files('src', /\.(jsx?|css)$/), ...files('src/components', /\.(jsx?|css)$/),
  ...files('src/hooks', /\.js$/), ...files('src/utils', /\.js$/), 'scripts/generate-puzzles.mjs', 'index.html',
];

describe('style guards', () => {
  it('uses no purple/violet/indigo colors in code or CSS', () => {
    const purples = /#(a855f7|8b5cf6|6366f1|7c3aed|9333ea|c084fc|a78bfa|818cf8|4f46e5|a5b4fc)\b|\b(purple|violet|indigo)\b/i;
    for (const f of codeFiles) expect(read(f), f).not.toMatch(purples);
  });

  it('every animation in a CSS module has @keyframes in that same module', () => {
    // CSS Modules renames animation names per file, so a keyframe defined
    // elsewhere (e.g. index.css) never matches.
    for (const f of codeFiles.filter((x) => x.endsWith('.module.css'))) {
      const css = read(f);
      const defined = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
      for (const [, value] of css.matchAll(/animation(?:-name)?\s*:\s*([^;]+);/g)) {
        for (const part of value.split(',')) {
          const name = part.trim().split(/\s+/).find((t) => /^[a-z][\w-]*$/i.test(t) && !/^(linear|ease|ease-in|ease-out|ease-in-out|infinite|both|forwards|backwards|alternate|none)$/.test(t));
          if (name) expect(defined.has(name), `${f}: ${name}`).toBe(true);
        }
      }
    }
  });

  it('has no em-dashes in page meta or UI copy', () => {
    expect(read('index.html')).not.toContain('—');
    for (const f of codeFiles.filter((x) => x.endsWith('.jsx'))) {
      const uiText = read(f).split('\n').filter((l) => !/^\s*(\/\/|\{\/\*|\*)/.test(l)).join('\n');
      expect(uiText, f).not.toContain('—');
    }
  });
});
