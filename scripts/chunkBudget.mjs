// Keep room below Vite's default 500 kB warning threshold.
export const chunkBudgetBytes = 450_000;

export function chunkBudget() {
  return {
    name: 'jira-assistant:chunk-budget',
    apply: 'build',
    generateBundle: {
      order: 'pre',
      handler(_options, bundle) {
        const oversized = Object.values(bundle).filter((entry) =>
          entry.type === 'chunk' && Buffer.byteLength(entry.code, 'utf8') > chunkBudgetBytes,
        );
        if (oversized.length) {
          this.error(
            'JavaScript chunk budget exceeded (450 kB). Split the affected feature or dependency:\n' +
            oversized.map((entry) => `- ${entry.fileName}: ${(Buffer.byteLength(entry.code, 'utf8') / 1000).toFixed(2)} kB`).join('\n'),
          );
        }
      },
    },
  };
}
