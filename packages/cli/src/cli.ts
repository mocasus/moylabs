import { createRequire } from 'node:module';
import { exec } from 'node:child_process';
import { statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { startViewer } from '@moylabs/app';
import { videoCommand } from './commands/video';
import { stillsCommand } from './commands/stills';
import { eventsCommand } from './commands/events';
import { beatsCommand } from './commands/beats';
import { captionsCommand } from './commands/captions';
import { cutCommand } from './commands/cut';
import { setupCommand, uninstallCommand, updateCommand } from './commands/setup';
import { depthCommand, matteCommand, trackCommand } from './commands/tool';
import { benchCommand } from './commands/bench';
import { renderCommand } from './commands/render';
import { newCommand } from './commands/new';
import { doctorCommand } from './commands/doctor';
import { importCommand } from './commands/import';
import { workingCommand } from './commands/working';
import { dialogueCheck, dialogueImport, dialogueSync } from './commands/dialogue';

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
  beats  <audio> <out.json>    detect beats and bpm in an audio file
  captions <srt> <out.model.json>  build a caption scene from an SRT
  cut    <srt> <out.json>      remove pauses between cues
  start  [project] [--port 4173]      run the review viewer
  edit   [project] [--scene n]        open a project at scene n in the viewer
  working [project] [text] [--done]   publish or clear a working status
  dialogue import <project> --audio <file> --timing <srt|json>
  dialogue sync <project> [--apply]   build the scene timeline
  dialogue check <project>            verify audio and scene durations
  studio [project] [--port 4173]      edit model scenes in the visual studio
  import <project> [dest]      import a freeform project (validates, optionally copies)
  new    <folder>              create a sample project
  setup  [--dir .claude/skills]  install the agent skill
  update                        print the upgrade command
  uninstall [--dir .claude/skills]  remove the installed skill
  bench                         render a small benchmark
  depth  <in> <out.png> [--cmd] run a depth tool on an image
  matte  <in> <out.png> [--cmd] run a matte tool on an image
  track  <in> <out.json> [--cmd] run a tracking tool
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
  '--only',
  '--port',
  '--max-gap',
  '--retimed',
  '--width',
  '--height',
  '--font-size',
  '--dir',
  '--cmd',
  '--frames',
  '--scene',
  '--audio',
  '--timing',
  '--storyboard',
  '--padding'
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

function openBrowser(url: string): void {
  const command =
    process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(command, () => {});
}

export function viewerUrl(url: string, scene?: number): string {
  if (scene === undefined || !Number.isFinite(scene)) return url;
  return `${url}?scene=${Math.max(0, Math.floor(scene) - 1)}`;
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
  if (cmd === 'beats') {
    const [audio, out] = positionals(argv.slice(1));
    if (!audio || !out) {
      io.err('usage: moylabs beats <audio> <out.json>');
      return 1;
    }
    try {
      await beatsCommand({ audio, out }, io);
      return 0;
    } catch (error) {
      io.err(`moylabs beats: ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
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
  if (cmd === 'captions') {
    const [srt, out] = positionals(argv.slice(1));
    if (!srt || !out) {
      io.err('usage: moylabs captions <srt> <out.model.json> [--width n] [--height n] [--font-size n]');
      return 1;
    }
    const width = flag(argv, '--width');
    const height = flag(argv, '--height');
    const fontSize = flag(argv, '--font-size');
    try {
      await captionsCommand(
        {
          srt,
          out,
          width: width ? Number(width) : undefined,
          height: height ? Number(height) : undefined,
          fontSize: fontSize ? Number(fontSize) : undefined
        },
        io
      );
      return 0;
    } catch (error) {
      io.err(`moylabs captions: ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
  }
  if (cmd === 'cut') {
    const [srt, out] = positionals(argv.slice(1));
    if (!srt || !out) {
      io.err('usage: moylabs cut <srt> <out.json> [--max-gap n] [--retimed out.srt]');
      return 1;
    }
    const gap = flag(argv, '--max-gap');
    try {
      await cutCommand({ srt, out, maxGap: gap ? Number(gap) : undefined, retimed: flag(argv, '--retimed') }, io);
      return 0;
    } catch (error) {
      io.err(`moylabs cut: ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
  }
  if (cmd === 'import') {
    const [source, dest] = positionals(argv.slice(1));
    if (!source) {
      io.err('usage: moylabs import <project> [dest]');
      return 1;
    }
    const report = await importCommand({ source, dest }, io);
    return report.compatible ? 0 : 1;
  }
  if (cmd === 'setup') {
    try {
      await setupCommand({ dir: flag(argv, '--dir') }, io);
      return 0;
    } catch (error) {
      io.err(`moylabs setup: ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
  }
  if (cmd === 'uninstall') {
    try {
      await uninstallCommand({ dir: flag(argv, '--dir') }, io);
      return 0;
    } catch (error) {
      io.err(`moylabs uninstall: ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
  }
  if (cmd === 'update') {
    await updateCommand(io);
    return 0;
  }
  if (cmd === 'bench') {
    const width = flag(argv, '--width');
    const height = flag(argv, '--height');
    const frames = flag(argv, '--frames');
    try {
      await benchCommand(
        {
          width: width ? Number(width) : undefined,
          height: height ? Number(height) : undefined,
          frames: frames ? Number(frames) : undefined
        },
        io
      );
      return 0;
    } catch (error) {
      io.err(`moylabs bench: ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
  }
  if (cmd === 'depth' || cmd === 'matte' || cmd === 'track') {
    const [input, out] = positionals(argv.slice(1));
    if (!input || !out) {
      io.err(`usage: moylabs ${cmd} <input> <output> [--cmd "...{in}...{out}..."]`);
      return 1;
    }
    const run = cmd === 'depth' ? depthCommand : cmd === 'matte' ? matteCommand : trackCommand;
    try {
      await run({ input, out, cmd: flag(argv, '--cmd') }, io);
      return 0;
    } catch (error) {
      io.err(`moylabs ${cmd}: ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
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
  if (cmd === 'working') {
    const [project, ...words] = positionals(argv.slice(1));
    if (!project) {
      io.err('usage: moylabs working [project] [text] [--done]');
      return 1;
    }
    await workingCommand({ project, text: words.join(' '), done: argv.includes('--done') }, io);
    return 0;
  }
  if (cmd === 'dialogue') {
    const [action, project] = positionals(argv.slice(1));
    if (!action || !project) {
      io.err('usage: moylabs dialogue <import|sync|check> <project>');
      return 1;
    }
    try {
      if (action === 'import') {
        const audio = flag(argv, '--audio');
        if (!audio) {
          io.err('usage: moylabs dialogue import <project> --audio <file> --timing <srt|json>');
          return 1;
        }
        await dialogueImport(
          {
            project,
            audio,
            timing: flag(argv, '--timing'),
            storyboard: flag(argv, '--storyboard')
          },
          io
        );
        return 0;
      }
      if (action === 'sync') {
        const padding = flag(argv, '--padding');
        await dialogueSync(
          {
            project,
            storyboard: flag(argv, '--storyboard'),
            apply: argv.includes('--apply'),
            padding: padding === undefined ? undefined : Number(padding)
          },
          io
        );
        return 0;
      }
      if (action === 'check') {
        const result = dialogueCheck({ project, storyboard: flag(argv, '--storyboard') });
        for (const issue of result.issues) io.err(issue);
        if (result.ok) io.out('dialogue ok');
        return result.ok ? 0 : 1;
      }
      io.err(`unknown dialogue action: ${action}`);
      return 1;
    } catch (error) {
      io.err(`moylabs dialogue: ${error instanceof Error ? error.message : String(error)}`);
      return 1;
    }
  }
  if (cmd === 'studio') {
    const [projectArg] = positionals(argv.slice(1));
    const projectPath = resolve(projectArg ?? '.');
    const projectDir = statSync(projectPath).isDirectory() ? projectPath : dirname(projectPath);
    const port = Number(flag(argv, '--port') ?? 4173);
    const viewer = await startViewer({
      projectDir,
      port,
      render: async () => (await renderCommand({ project: projectPath, scale: 2 }, io)).out
    });
    io.out(`moylabs studio: ${viewer.url}/studio`);
    io.out('Press Ctrl+C to stop.');
    openBrowser(`${viewer.url}/studio`);
    return 0;
  }
  if (cmd === 'start' || cmd === 'edit') {
    const [projectArg] = positionals(argv.slice(1));
    const project = projectArg ?? '.';
    const projectPath = resolve(project);
    const projectDir = statSync(projectPath).isDirectory() ? projectPath : dirname(projectPath);
    const port = Number(flag(argv, '--port') ?? 4173);
    const viewer = await startViewer({
      projectDir,
      port,
      render: async () => (await renderCommand({ project: projectPath, scale: 2 }, io)).out
    });
    const scene = flag(argv, '--scene') === undefined ? undefined : Number(flag(argv, '--scene'));
    const url = viewerUrl(viewer.url, scene);
    io.out(`moylabs viewer: ${url}`);
    io.out('Press Ctrl+C to stop.');
    if (cmd === 'edit') openBrowser(url);
    return 0;
  }
  io.err(`Unknown command: ${cmd}`);
  return 1;
}
