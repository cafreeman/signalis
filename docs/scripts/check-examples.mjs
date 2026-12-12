// Type-checks the `@example` blocks in the TSDoc comments of the public API, so an example can't
// drift from the signatures it documents. Each block is written to `.examples/` (git-ignored) with
// imports added for whichever Signalis exports it uses, then compiled with `tsc`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, '.examples');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);

const sources = ['../packages/core/src', '../packages/react/src'];
const names = {
  '@signalis/core': [
    ...readFileSync(join(root, '../packages/core/src/index.ts'), 'utf8').matchAll(
      /\b(\w+)\b(?=[ ,}])/g,
    ),
  ]
    .map((m) => m[1])
    .filter((n) => /^[a-z]/.test(n) && !['export', 'from', 'type'].includes(n)),
  '@signalis/react': ['reactor', 'useDerived', 'useSignal', 'useSignalEffect'],
};

let count = 0;
for (const dir of sources) {
  for (const file of readdirSync(join(root, dir)).filter((f) => f.endsWith('.ts'))) {
    const text = readFileSync(join(root, dir, file), 'utf8');
    for (const comment of text.match(/\/\*\*[\s\S]*?\*\//g) ?? []) {
      const lines = comment.split('\n').map((l) => l.replace(/^\s*\/?\*+\/?\s?/, ''));
      const body = lines.join('\n');
      for (const [, lang, code] of body.matchAll(/```(tsx?)\n([\s\S]*?)```/g)) {
        if (!body.slice(0, body.indexOf(code)).includes('@example')) continue;
        let prelude = '';
        if (!/^import /m.test(code)) {
          for (const [pkg, list] of Object.entries(names)) {
            const used = [...new Set(list)].filter((n) => new RegExp(`\\b${n}\\b`).test(code));
            if (used.length) prelude += `import { ${used.join(', ')} } from '${pkg}';\n`;
          }
        }
        const ext = lang === 'tsx' ? 'tsx' : 'ts';
        writeFileSync(join(out, `${file}-${count++}.${ext}`), `${prelude}export {};\n${code}`);
      }
    }
  }
}

console.log(`Checking ${count} doc comment examples`);
try {
  execFileSync('npx', ['tsc', '-p', 'tsconfig.examples.json'], { cwd: root, stdio: 'inherit' });
} catch {
  process.exit(1);
}
