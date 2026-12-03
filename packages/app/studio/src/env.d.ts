export {};

declare global {
  interface Window {
    __moylabsModel?: {
      preload(model: unknown): Promise<void>;
      render(model: unknown, t: number): void;
    };
  }
}
