import { formatMs } from "../format";
import type { MockStats } from "../mock";
import type { RunStats } from "../types";

/** Muted chips under an AI reply; skips missing token fields. */
export function StatsChips({ stats }: { stats: RunStats | MockStats }) {
  return (
    <div className="stats-row">
      <span className="stat-chip">first {formatMs(stats.ttftMs)}</span>
      <span className="stat-chip">total {formatMs(stats.totalMs)}</span>
      {stats.inputTokens != null && (
        <span className="stat-chip">{stats.inputTokens} in</span>
      )}
      {stats.outputTokens != null && (
        <span className="stat-chip">{stats.outputTokens} out</span>
      )}
    </div>
  );
}
