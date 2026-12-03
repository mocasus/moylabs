import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packages = ['@moylabs/core', '@moylabs/sdk', '@moylabs/engine', '@moylabs/app', '@moylabs/cli', 'moylabs'];

for (const name of packages) {
  const dir = join(root, 'packages', name.includes('/') ? name.split('/')[1] : name);
  if (!existsSync(join(dir, 'dist'))) {
    console.error(`Missing dist for ${name}. Run: npm run build`);
    process.exit(1);
  }
}

for (const name of packages) {
  console.log(`\nChecking ${name}`);
  execFileSync('npm', ['pack', '-w', name, '--dry-run'], { cwd: root, stdio: 'inherit', shell: true });
}

console.log('\nAll packages look packable. Publish in this order once the versions match:');
for (const name of packages) console.log(`  npm publish -w ${name}`);
console.log('\n(Actual publishing needs npm credentials; this script never uploads.)');
