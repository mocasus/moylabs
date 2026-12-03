export async function mapConcurrent<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const size = Math.max(1, Math.floor(limit));
  const results = new Array<R>(items.length);
  let next = 0;
  let firstError: unknown;
  async function worker(): Promise<void> {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      try {
        results[index] = await fn(items[index], index);
      } catch (error) {
        if (firstError === undefined) firstError = error;
        return;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, () => worker()));
  if (firstError !== undefined) throw firstError;
  return results;
}
