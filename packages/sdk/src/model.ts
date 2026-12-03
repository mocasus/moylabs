import { z } from 'zod';

export type EaseName = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
export type Ease = EaseName | [number, number, number, number];

export interface Keyframe {
  t: number;
  value: number;
  ease?: Ease;
}

export interface Timing {
  in?: number;
  out?: number;
}

export type LayerType = 'rect' | 'ellipse' | 'text' | 'image' | 'group';

export interface Layer {
  id: string;
  type: LayerType;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  scale?: number;
  rotation?: number;
  opacity?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  text?: string;
  font?: string;
  color?: string;
  align?: 'left' | 'center' | 'right';
  src?: string;
  timing?: Timing;
  keyframes?: Record<string, Keyframe[]>;
  children?: Layer[];
}

export interface SceneModel {
  version: 1;
  canvas: { width: number; height: number };
  duration: number;
  background?: string;
  layers: Layer[];
}

const EaseSchema = z.union([
  z.enum(['linear', 'easeIn', 'easeOut', 'easeInOut']),
  z.tuple([z.number(), z.number(), z.number(), z.number()])
]);

const KeyframeSchema = z.object({
  t: z.number().min(0),
  value: z.number(),
  ease: EaseSchema.optional()
});

const TimingSchema = z.object({
  in: z.number().min(0).optional(),
  out: z.number().min(0).optional()
});

const LayerSchema: z.ZodType<Layer> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    type: z.enum(['rect', 'ellipse', 'text', 'image', 'group']),
    x: z.number().optional(),
    y: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    scale: z.number().optional(),
    rotation: z.number().optional(),
    opacity: z.number().optional(),
    fill: z.string().optional(),
    stroke: z.string().optional(),
    strokeWidth: z.number().optional(),
    radius: z.number().optional(),
    text: z.string().optional(),
    font: z.string().optional(),
    color: z.string().optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    src: z.string().optional(),
    timing: TimingSchema.optional(),
    keyframes: z.record(z.string(), z.array(KeyframeSchema)).optional(),
    children: z.array(LayerSchema).optional()
  })
);

export const SceneModelSchema = z.object({
  version: z.literal(1).default(1),
  canvas: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }),
  duration: z.number().positive(),
  background: z.string().optional(),
  layers: z.array(LayerSchema).default([])
});

export function defineScene(model: SceneModel): SceneModel {
  return SceneModelSchema.parse(model);
}

export function parseSceneModel(input: unknown): SceneModel {
  return SceneModelSchema.parse(input);
}

export const rect = (layer: Omit<Layer, 'type'>): Layer => ({ type: 'rect', ...layer });
export const ellipse = (layer: Omit<Layer, 'type'>): Layer => ({ type: 'ellipse', ...layer });
export const text = (layer: Omit<Layer, 'type'>): Layer => ({ type: 'text', ...layer });
export const image = (layer: Omit<Layer, 'type'>): Layer => ({ type: 'image', ...layer });
export const group = (layer: Omit<Layer, 'type'>): Layer => ({ type: 'group', ...layer });
export const kf = (t: number, value: number, ease?: Ease): Keyframe => ({ t, value, ease });
