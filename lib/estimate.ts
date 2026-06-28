export function estimateCampaignMs(
  recipientCount: number,
  delaySeconds: number,
  batchSize: number,
  batchPauseSeconds: number,
): number {
  if (recipientCount <= 1) return 0;
  const transitions = recipientCount - 1;
  // Average randomized jitter adds 25% over base delay and 1.5x batch pause.
  const avgDelayMs = delaySeconds * 1000 * 1.25;
  const batchPauses = batchSize > 0 ? Math.floor(transitions / batchSize) : 0;
  const avgBatchPauseMs = batchPauseSeconds * 1000 * 1.5;
  return Math.round(transitions * avgDelayMs + batchPauses * avgBatchPauseMs);
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(Math.round(ms / 1000), 0);
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.round(totalSec / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
}
