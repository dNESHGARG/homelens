# HomeLens performance (#85)

0.2.64: compact initial search transport and synthetic MCP benchmark. No
change to discovery, school policy, ranking, source retention, or exact report
content. The consumer projection is selected by `presentation:"consumer"`; the
host contract directs ordinary searches to use it. Compatibility callers may
omit the field or use `full`. Full saved reads, debug archives and exact
revision-bound reports remain accessible. Offline replay accepts both modes.

```sh
npm run benchmark:workspace
# Optional repetitions (2-30), one warm-up per size/mode
HOMELENS_BENCH_REPETITIONS=10 npm run benchmark:workspace
```

In-memory MCP uses synthetic 10/50/100-record captures, disables HTTP and
asserts retained inventory, widget snapshot and exact report digest. Five
measured samples per size/mode on the development environment (not a
statistical SLA):

| Records | Full response bytes | Consumer bytes | Full median/p95 ms | Consumer median/p95 ms |
| --- | ---: | ---: | ---: | ---: |
| 10 | 286897 | 35631 | 45.2 / 74.9 | 17.9 / 24.4 |
| 50 | 1249989 | 70943 | 88.6 / 229.9 | 72.9 / 105.5 |
| 100 | 2456121 | 110523 | 163.7 / 195.4 | 165.5 / 173.2 |

At 50 records the serialized initial result is ~94% smaller, not a proven 94%
wall-clock speedup. Benchmark mode order and JIT/GC can affect timings. The
consumer still returns canonical text with every inventory row, compact identity
index, criteria, counts, favorites, school task availability and exact report
receipt. Full raw observations remain in the saved workspace and exact report.

For local/hosted instrumentation, set `HOMELENS_PERF_LOG=1` before starting the
server. Each lightweight submit logs record count, transport mode, canonical
evaluation duration, time awaiting school enrichment, receipt preparation
duration, and serialized response bytes. No payloads, addresses, source URLs,
or session tokens. Measuring byte size adds serialization overhead; leave off
when not diagnosing. Host discovery, approval prompts, transport latency,
browser paint and narrative generation aren't included.

Next: compare native and HomeLens actual first usable results at matching
scope; profile the synchronous school lookup wait and large widget projection.
Do not silently time out/drop school evidence, weaken coverage, or mutate the
workspace asynchronously behind an already issued revision-bound report.
Design bounded progressive enrichment with an explicit revision lifecycle
before changing the currently automatic school workflow. Host uptake of the
consumer projection and hosted latency remain unverified.
