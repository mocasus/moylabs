import type { SceneModel } from './model';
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

export function captionsModel(cues: Cue[], options: CaptionOptions = {}): SceneModel {
  const width = options.width ?? 1920;
  const height = options.height ?? 1080;
  const fontSize = options.fontSize ?? 56;
  const margin = options.margin ?? Math.round(height * 0.1);
  const duration = Math.max(0.1, ...cues.map((cue) => cue.end));

  return {
    version: 1,
    canvas: { width, height },
    duration,
    background: options.background ?? '#000000',
    layers: cues.map((cue, position) => ({
      id: `caption-${position + 1}`,
      type: 'text' as const,
      x: width / 2,
      y: height - margin,
      text: cue.text,
      font: `700 ${fontSize}px ${options.fontFamily ?? 'sans-serif'}`,
      color: options.color ?? '#ffffff',
      align: 'center' as const,
      timing: { in: cue.start, out: cue.end }
    }))
  };
}
