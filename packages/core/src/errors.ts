export class ProjectValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super('Invalid project.json:\n' + issues.join('\n'));
    this.name = 'ProjectValidationError';
  }
}

export class SceneNotFoundError extends Error {
  constructor(public readonly scenePath: string) {
    super(`Scene not found: ${scenePath}`);
    this.name = 'SceneNotFoundError';
  }
}

export class MissingAssetError extends Error {
  constructor(public readonly assetPath: string) {
    super(`Missing asset: ${assetPath}`);
    this.name = 'MissingAssetError';
  }
}
