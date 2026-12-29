// The portable build embeds a table of data URLs before the game module.
export function asset(path: string): string {
  const { frequencyFiles } = globalThis as typeof globalThis & {
    frequencyFiles?: Record<string, string>
  }
  return frequencyFiles?.[path] ?? path
}
