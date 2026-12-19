// Builds and packs the package, installs the tarball into each fixture app,
// then runs the fixture tests against all three.
import { execSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });

run('npm run build');
for (const f of readdirSync(root)) if (/^jxyeverfight-data-table-.*\.tgz$/.test(f)) rmSync(join(root, f));
const tarball = execSync('npm pack --silent', { cwd: root }).toString().trim().split('\n').pop();
const tarPath = join(root, tarball);

for (const name of ['plain', 'tailwind4', 'mantine7']) {
  const dir = join(root, 'fixtures', name);
  run('npm install --no-audit --no-fund --silent', dir);
  // Install the packed package exactly as an app would, from the tarball.
  run(`npm install --no-audit --no-fund --silent --no-save ${JSON.stringify(tarPath)}`, dir);
}
rmSync(tarPath);
run('npx playwright test --config playwright.fixtures.config.ts');
