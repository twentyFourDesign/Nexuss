// Runs every *.test.mjs in this folder in its own process.
import { execFileSync } from 'child_process';
import fs from 'fs';
const here = new URL('.', import.meta.url).pathname;
let bad = 0;
for (const f of fs.readdirSync(here).filter((f) => f.endsWith('.test.mjs')).sort()) {
  console.log(`\n# ${f}`);
  const keep = (t) => (t ?? '').split('\n').filter((l) => /^(ok|FAIL|all passed|\d+ failed)/.test(l)).join('\n') + '\n';
  try { process.stdout.write(keep(execFileSync('node', [here + f], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))); }
  catch (e) { process.stdout.write(keep(e.stdout)); console.log('CRASH', String(e.stderr).match(/error: .*/)?.[0] ?? 'see output'); bad++; }
}
process.exit(bad ? 1 : 0);
