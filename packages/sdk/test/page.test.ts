import { describe, expect, it } from 'vitest';
import { defineScene, rect } from '../src/model';
import { buildModelPage } from '../src/page';

describe('buildModelPage', () => {
  it('embeds the model and the page contract', () => {
    const model = defineScene({
      version: 1,
      canvas: { width: 320, height: 180 },
      duration: 0.5,
      background: '#F4F2ED',
      layers: [rect({ id: 'r', x: 0, y: 0, width: 100, height: 50, fill: '#2C6FE0' })]
    });
    const html = buildModelPage(model);
    expect(html).toContain('window.TOTAL = MODEL.duration');
    expect(html).toContain('window.renderAt');
    expect(html).toContain('320');
    expect(html).toContain('#2C6FE0');
  });
});
