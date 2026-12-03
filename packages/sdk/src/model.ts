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

export type LayerType = 'rect' | 'ellipse' | 'text' | 'image' | 'sprite' | 'video' | 'group';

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
  frameWidth?: number;
  frameHeight?: number;
  frames?: number;
  frameRate?: number;
  columns?: number;
  start?: number;
  fadeIn?: number;
  fadeOut?: number;
  timing?: Timing;
  keyframes?: Record<string, Keyframe[]>;
  children?: Layer[];
}

export interface Light {
  x?: number;
  y?: number;
  radius?: number;
  color?: string;
  strength?: number;
}

export interface Comp {
  grain?: number;
  light?: Light;
}

export type CameraProp = 'x' | 'y' | 'zoom' | 'rotation';

export interface Camera {
  x?: number;
  y?: number;
  zoom?: number;
  rotation?: number;
  keyframes?: Partial<Record<CameraProp, Keyframe[]>>;
}

export interface SceneModel {
  version: 1;
  canvas: { width: number; height: number };
  duration: number;
  background?: string;
  comp?: Comp;
  camera?: Camera;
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
    type: z.enum(['rect', 'ellipse', 'text', 'image', 'sprite', 'video', 'group']),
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
    frameWidth: z.number().positive().optional(),
    frameHeight: z.number().positive().optional(),
    frames: z.number().int().positive().optional(),
    frameRate: z.number().positive().optional(),
    columns: z.number().int().positive().optional(),
    start: z.number().optional(),
    fadeIn: z.number().min(0).optional(),
    fadeOut: z.number().min(0).optional(),
    timing: TimingSchema.optional(),
    keyframes: z.record(z.string(), z.array(KeyframeSchema)).optional(),
    children: z.array(LayerSchema).optional()
  })
);

const LightSchema = z.object({
  x: z.number().optional(),
  y: z.number().optional(),
  radius: z.number().positive().optional(),
  color: z.string().optional(),
  strength: z.number().min(0).max(1).optional()
});

const CompSchema = z.object({
  grain: z.number().min(0).max(1).optional(),
  light: LightSchema.optional()
});

const CameraKeyframesSchema = z
  .object({
    x: z.array(KeyframeSchema).optional(),
    y: z.array(KeyframeSchema).optional(),
    zoom: z.array(KeyframeSchema).optional(),
    rotation: z.array(KeyframeSchema).optional()
  })
  .superRefine((frames, ctx) => {
    if (frames.zoom?.some((frame) => frame.value <= 0)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'camera zoom keyframes must be positive', path: ['zoom'] });
    }
  });

const CameraSchema = z.object({
  x: z.number().optional(),
  y: z.number().optional(),
  zoom: z.number().positive().optional(),
  rotation: z.number().optional(),
  keyframes: CameraKeyframesSchema.optional()
});

export const SceneModelSchema = z.object({
  version: z.literal(1).default(1),
  canvas: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }),
  duration: z.number().positive(),
  background: z.string().optional(),
  comp: CompSchema.optional(),
  camera: CameraSchema.optional(),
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
export const sprite = (layer: Omit<Layer, 'type'>): Layer => ({ type: 'sprite', ...layer });
export const group = (layer: Omit<Layer, 'type'>): Layer => ({ type: 'group', ...layer });
export const kf = (t: number, value: number, ease?: Ease): Keyframe => ({ t, value, ease });
