import { createRequire } from 'node:module';
import { videoCommand } from './commands/video';
import { stillsCommand } from './commands/stills';
import { eventsCommand } from './commands/events';
import { renderCommand } from './commands/render';
import { newCommand } from './commands/new';
import { doctorCommand } from './commands/doctor';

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

const VALUE_FLAGS = new Set([
  '--fps',
  '--scale',
  '--format',
  '--audio',
  '--chrome',
  '--root',
  '--parallel',
  '--codec',
  '--bitrate',
  '--only'
]);

function flag(argv: string[], name: string): string | undefined {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

function positionals(argv: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    if (VALUE_FLAGS.has(argv[i])) {
      i++;
      continue;
    }
    if (argv[i].startsWith('--')) continue;
    out.push(argv[i]);
  }
  return out;
}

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
  if (cmd === 'video') {
    const [page, out] = positionals(argv.slice(1));
    if (!page || !out) {
      io.err('usage: moylabs video <page.html> <out.mp4>');
      return 1;
    }
    await videoCommand(
      {
        page,
        out,
        fps: Number(flag(argv, '--fps') ?? 24),
        scale: Number(flag(argv, '--scale') ?? 2),
        audio: flag(argv, '--audio'),
        chromePath: flag(argv, '--chrome')
      },
      io
    );
    return 0;
  }
  if (cmd === 'stills') {
    const [page, outDir, ...times] = positionals(argv.slice(1));
    if (!page || !outDir || times.length === 0) {
      io.err('usage: moylabs stills <page.html> <outDir> <t...>');
      return 1;
    }
    await stillsCommand(
      {
        page,
        outDir,
        times: times.map(Number),
        format: (flag(argv, '--format') as 'png' | 'jpg') ?? 'png',
        scale: Number(flag(argv, '--scale') ?? 1),
        chromePath: flag(argv, '--chrome')
      },
      io
    );
    return 0;
  }
  if (cmd === 'events') {
    const [page, out] = positionals(argv.slice(1));
    if (!page || !out) {
      io.err('usage: moylabs events <page.html> <out.json>');
      return 1;
    }
    await eventsCommand({ page, out, chromePath: flag(argv, '--chrome') }, io);
    return 0;
  }
  if (cmd === 'render') {
    const [project, out] = positionals(argv.slice(1));
    if (!project) {
      io.err('usage: moylabs render <project> [out.mp4]');
      return 1;
    }
    await renderCommand(
      {
        project,
        out,
        scale: Number(flag(argv, '--scale') ?? 2),
        chromePath: flag(argv, '--chrome'),
        parallel: flag(argv, '--parallel') ? Number(flag(argv, '--parallel')) : undefined,
        codec: flag(argv, '--codec') as 'h264' | 'hevc' | 'prores4444' | 'auto' | undefined,
        bitrate: flag(argv, '--bitrate') ? Number(flag(argv, '--bitrate')) : undefined,
        only: flag(argv, '--only') ? flag(argv, '--only')!.split(',').map((n) => Number(n.trim())) : undefined
      },
      io
    );
    return 0;
  }
  if (cmd === 'new') {
    const [folder] = positionals(argv.slice(1));
    if (!folder) {
      io.err('usage: moylabs new <folder>');
      return 1;
    }
    await newCommand({ folder }, io);
    return 0;
  }
  if (cmd === 'doctor') {
    const report = await doctorCommand(io);
    return report.node.ok && report.chrome.ok && report.ffmpeg.ok && report.ffprobe.ok ? 0 : 1;
  }
  io.err(`Unknown command: ${cmd}`);
  return 1;
}
