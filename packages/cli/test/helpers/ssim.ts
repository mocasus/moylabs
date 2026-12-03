import type { Page } from 'playwright';

export async function ssim(page: Page, a: Buffer, b: Buffer): Promise<number> {
  const aUrl = `data:image/png;base64,${a.toString('base64')}`;
  const bUrl = `data:image/png;base64,${b.toString('base64')}`;
  return page.evaluate(
    async ([aSource, bSource]) => {
      const load = (source: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('image load failed'));
          image.src = source;
        });

      const [imageA, imageB] = await Promise.all([load(aSource), load(bSource)]);
      if (imageA.width !== imageB.width || imageA.height !== imageB.height) {
        throw new Error('image size mismatch');
      }

      const width = imageA.width;
      const height = imageA.height;
      const pixels = (image: HTMLImageElement) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('no 2d context');
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, width, height).data;
      };

      const dataA = pixels(imageA);
      const dataB = pixels(imageB);
      const count = width * height;
      const grayA = new Float64Array(count);
      const grayB = new Float64Array(count);
      for (let i = 0; i < count; i++) {
        const offset = i * 4;
        grayA[i] = 0.299 * dataA[offset] + 0.587 * dataA[offset + 1] + 0.114 * dataA[offset + 2];
        grayB[i] = 0.299 * dataB[offset] + 0.587 * dataB[offset + 1] + 0.114 * dataB[offset + 2];
      }

      const C1 = (0.01 * 255) ** 2;
      const C2 = (0.03 * 255) ** 2;
      const block = 8;
      let total = 0;
      let blocks = 0;

      for (let y = 0; y + block <= height; y += block) {
        for (let x = 0; x + block <= width; x += block) {
          let meanA = 0;
          let meanB = 0;
          for (let ky = 0; ky < block; ky++) {
            for (let kx = 0; kx < block; kx++) {
              const index = (y + ky) * width + (x + kx);
              meanA += grayA[index];
              meanB += grayB[index];
            }
          }
          const size = block * block;
          meanA /= size;
          meanB /= size;

          let varianceA = 0;
          let varianceB = 0;
          let covariance = 0;
          for (let ky = 0; ky < block; ky++) {
            for (let kx = 0; kx < block; kx++) {
              const index = (y + ky) * width + (x + kx);
              const deltaA = grayA[index] - meanA;
              const deltaB = grayB[index] - meanB;
              varianceA += deltaA * deltaA;
              varianceB += deltaB * deltaB;
              covariance += deltaA * deltaB;
            }
          }
          varianceA /= size;
          varianceB /= size;
          covariance /= size;

          total +=
            ((2 * meanA * meanB + C1) * (2 * covariance + C2)) /
            ((meanA * meanA + meanB * meanB + C1) * (varianceA + varianceB + C2));
          blocks++;
        }
      }

      return total / blocks;
    },
    [aUrl, bUrl] as const
  );
}
