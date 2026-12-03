import type { Layer, SceneModel } from './model';
import type { Cue } from './srt';

export interface CaptionOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  color?: string;
  background?: string;
  margin?: number;
  fontFamily?: string;
}

function cleanLines(text: string): string[] {
  return text
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/<[^>]*>/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function positiveEven(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0 || value % 2 !== 0) {
    throw new Error(`${name} must be a positive even integer`);
  }
  return value;
}

export function captionsModel(cues: Cue[], options: CaptionOptions = {}): SceneModel {
  const width = positiveEven(options.width ?? 1920, 'width');
  const height = positiveEven(options.height ?? 1080, 'height');
  const fontSize = options.fontSize ?? 56;
  if (!Number.isFinite(fontSize) || fontSize <= 0) throw new Error('fontSize must be a positive number');
  const margin = options.margin ?? Math.round(height * 0.1);
  if (!Number.isFinite(margin) || margin < 0) throw new Error('margin must be a non-negative number');
  const lineHeight = Math.round(fontSize * 1.25);
  const duration = Math.max(0.1, ...cues.map((cue) => cue.end));

  const layers: Layer[] = [];
  cues.forEach((cue, cueIndex) => {
    const lines = cleanLines(cue.text);
    lines.forEach((line, lineIndex) => {
      layers.push({
        id: `caption-${cueIndex + 1}-${lineIndex + 1}`,
        type: 'text',
        x: width / 2,
        y: height - margin - (lines.length - 1 - lineIndex) * lineHeight,
        text: line,
        font: `700 ${fontSize}px ${options.fontFamily ?? 'sans-serif'}`,
        color: options.color ?? '#ffffff',
        align: 'center',
        timing: { in: cue.start, out: cue.end }
      });
    });
  });

  return {
    version: 1,
    canvas: { width, height },
    duration,
    background: options.background ?? '#000000',
    layers
  };
}
