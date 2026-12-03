import { runCli } from '@moylabs/cli';

try {
  const code = await runCli(process.argv.slice(2), { out: console.log, err: console.error });
  process.exitCode = code;
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
