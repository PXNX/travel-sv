# Performance A/B harness

Measure before you optimize, and after, on the same machine.

```bash
# 1. Baseline (clean tree)
bun run build
bun bench/ab.ts record before

# 2. Make a change

# 3. Re-measure
bun run build
bun bench/ab.ts record after

# 4. Compare
bun bench/ab.ts compare before after
```

`record` snapshots:

- **Micro-benchmarks** (median µs/op): `helpers.computeDerivedArrivalTimes`,
  `helpers.computeTotalDuration`, `maps.boundsOf/projectPoints/sparklinePath`,
  `helpers.formatDuration/formatDistance` on large synthetic inputs.
- **Bundle weights** from `.svelte-kit/output`: client JS total/chunks/largest
  chunk, client CSS, server JS, prerendered HTML.

Snapshots are written to `bench/results/<label>.json` and git-ignored - they are
machine-specific. `compare` prints a table sorted by absolute delta; negative
percentages are faster/smaller.

SSR latency of a running server (only pages that render without Postgres/OAuth):

```bash
bun run preview -- --port 4180 &
bun bench/ssr.ts http://localhost:4180/preview http://localhost:4180/changelog
```

Build and test wall times are measured around the command:

```bash
start=$(date +%s%N); bun run build; echo $(( ($(date +%s%N)-start)/1000000 ))ms
```

Run one heavy job at a time (`build`, `check`, `test`) - this host has limited RAM.
