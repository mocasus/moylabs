import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] ?? '.');
const file = join(dir, 'selection.json');

let raw;
try {
  raw = readFileSync(file, 'utf8');
} catch (error) {
  if (error && error.code === 'ENOENT') {
    console.error(`No selection.json in ${dir}. Run \`moylabs edit\` and leave notes first.`);
  } else {
    console.error(`Cannot read ${file}: ${error?.message ?? error}`);
  }
  process.exit(1);
}

let selection;
try {
  selection = JSON.parse(raw);
} catch (error) {
  console.error(`Invalid selection.json in ${dir}: ${error?.message ?? error}`);
  process.exit(1);
}

const marks = Array.isArray(selection.marks) ? selection.marks : [];
if (marks.length === 0) {
  console.log('No notes yet.');
  process.exit(0);
}

for (const [index, mark] of marks.entries()) {
  const time = Number(mark.time ?? 0).toFixed(2);
  console.log(`#${index + 1} ${selection.scene}:${mark.frame} (${time}s) — ${mark.note || '(no note)'}`);
}
