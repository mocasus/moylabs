import type { StudioStore } from '../../src/studio-store';

export {};

declare global {
  interface Window {
    __moylabsModel?: {
      preload(model: unknown): Promise<void>;
      render(model: unknown, t: number): void | Promise<void>;
    };
    __moylabsStudio?: StudioStore;
  }
}
