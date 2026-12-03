import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkg = require('../package.json') as { version: string };

export interface CliIO {
  out(msg: string): void;
  err(msg: string): void;
}

const HELP = `moylabs ${pkg.version}
Usage: moylabs <command> [options]

Commands:
  render <project> [out.mp4]   render all scenes and audio to one MP4
  video  <page.html> <out.mp4> one page as an MP4
  stills <page.html> <outDir> <t...>  single frames as PNG or JPEG
  events <page.html> <out.json>       the page's window.EVENTS
  new    <folder>              create a sample project
  doctor                       check Node, Chrome, ffmpeg and ffprobe`;

export async function runCli(argv: string[], io: CliIO): Promise<number> {
  const [cmd] = argv;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    io.out(HELP);
    return 0;
  }
  if (cmd === '--version' || cmd === '-v') {
    io.out(pkg.version);
    return 0;
  }
  io.err(`Unknown command: ${cmd}`);
  return 1;
}
