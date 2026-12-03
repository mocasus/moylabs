export class OddCanvasError extends Error {
  constructor(public readonly width: number, public readonly height: number) {
    super(`Canvas must have even width and height, got ${width}x${height}`);
    this.name = 'OddCanvasError';
  }
}

export class SceneLoadTimeoutError extends Error {
  constructor(public readonly url: string) {
    super(`Scene did not become ready in time: ${url}`);
    this.name = 'SceneLoadTimeoutError';
  }
}

export class FrameRenderError extends Error {
  constructor(public readonly frame: number, public readonly detail: string) {
    super(`renderAt failed at frame ${frame}: ${detail}`);
    this.name = 'FrameRenderError';
  }
}

export class MissingBinaryError extends Error {
  constructor(public readonly binary: string, public readonly hint: string) {
    super(`${binary} not found. ${hint}`);
    this.name = 'MissingBinaryError';
  }
}

export class UnsupportedCodecError extends Error {
  constructor(public readonly codec: string) {
    super(`This browser cannot encode ${codec}. Try --codec h264.`);
    this.name = 'UnsupportedCodecError';
  }
}
