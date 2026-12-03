import { execFileSync } from 'node:child_process';
import { findChromePath } from '@moylabs/engine';
import type { CliIO } from '../cli';

export interface DoctorReport {
  node: { ok: boolean; version: string };
  chrome: { ok: boolean; path: string };
  ffmpeg: { ok: boolean; version: string };
  ffprobe: { ok: boolean; version: string };
}

export interface DoctorDeps {
  version(): Promise<string>;
  findChrome(): Promise<string>;
  which(binary: string): Promise<string>;
}

function realDeps(): DoctorDeps {
  return {
    version: async () => process.version,
    findChrome: async () => findChromePath() ?? '',
    which: async (binary) => {
      try {
        const out = execFileSync(binary, ['-version'], { encoding: 'utf8' });
        return out.split(/\r?\n/)[0].trim();
      } catch {
        return '';
      }
    }
  };
}

export async function doctorCommand(io: CliIO, deps: DoctorDeps = realDeps()): Promise<DoctorReport> {
  const version = await deps.version();
  const chrome = await deps.findChrome();
  const ffmpeg = await deps.which('ffmpeg');
  const ffprobe = await deps.which('ffprobe');
  const major = Number(String(version).replace(/^v/, '').split('.')[0]);
  const report: DoctorReport = {
    node: { ok: Number.isFinite(major) && major >= 24, version },
    chrome: { ok: Boolean(chrome), path: chrome },
    ffmpeg: { ok: Boolean(ffmpeg), version: ffmpeg },
    ffprobe: { ok: Boolean(ffprobe), version: ffprobe }
  };
  io.out(`node    ${report.node.ok ? 'ok' : 'missing'} ${report.node.version}`);
  io.out(`chrome  ${report.chrome.ok ? 'ok' : 'missing'} ${report.chrome.path}`);
  io.out(`ffmpeg  ${report.ffmpeg.ok ? 'ok' : 'missing'} ${report.ffmpeg.version}`);
  io.out(`ffprobe ${report.ffprobe.ok ? 'ok' : 'missing'} ${report.ffprobe.version}`);
  return report;
}
