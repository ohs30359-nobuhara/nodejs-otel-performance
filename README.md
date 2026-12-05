# Node.js OTel Performance

This application is designed to verify methods for resolving performance degradation issues that occur when introducing OpenTelemetry (OTel) into Node.js applications.

## Why Does Performance Degrade?

Unlike languages such as Go or Java, which handle concurrent workloads across multiple threads, Node.js uses an execution model centered on a **single-threaded event loop** to process asynchronous I/O, callbacks, and Promises.

With span instrumentation, context propagation (e.g., via `AsyncLocalStorage`), span object creation, attribute assignment, and serialization/exporting occur on every request and I/O operation. Under high-frequency, high-concurrency workloads, these small JavaScript executions and memory allocations **lengthen each turn of the event loop (increasing Event Loop Lag)**, directly impacting response latency for other concurrent requests and increasing garbage collection (GC) pressure.

In this project, we reproduce this degradation using **HTTP requests** (outbound calls to a Go stub service) and compare the impact of different instrumentation approaches.

## Verification Overview

Targeting calls from a Node.js + Express application to a Go stub service (`stab`) at `GET /api/{id}`, we compare latency and resource usage across the following three modes:

* **1. Off (`TRACE_MODE=off`)**: OTel instrumentation disabled (baseline).
* **2. Auto (`TRACE_MODE=auto`)**: HTTP and Express auto-instrumentation enabled.
* **3. Express + custom span (`TRACE_MODE=custom`)**: HTTP auto-instrumentation disabled while keeping Express instrumentation and creating custom spans around downstream calls (HTTP server spans are not recorded).

A generic helper function with configurable concurrency is used to invoke the stub 5 times for `/light` and 30 times for `/heavy`.

## How to Use

```bash
docker compose up --build

# Switch tracing mode if needed (off / auto / custom)
TRACE_MODE=off docker compose up --build
TRACE_MODE=auto docker compose up --build
TRACE_MODE=custom docker compose up --build
```

### Endpoints

* **App**: http://localhost:3000/ (`/light`, `/heavy`, `/metrics`, etc.)
* **Prometheus**: http://localhost:9090/query

### Load Testing

```bash
npx autocannon -c 30 -d 60 http://localhost:3000/light
npx autocannon -c 30 -d 60 http://localhost:3000/heavy
```

### PromQL Examples

Monitor heap memory usage, CPU usage rate, and event loop lag with the following metrics:

```promql
# Memory
node_nodejs_heap_size_used_bytes{job="node-app"}

# CPU
rate(node_process_cpu_seconds_total{job="node-app"}[1m])

# Event Loop Lag
node_nodejs_eventloop_lag_seconds{job="node-app"}
```

[Quick link to view all three graphs in Prometheus](
http://localhost:9090/query?g0.expr=node_nodejs_heap_size_used_bytes%7Bjob%3D%22node-app%22%7D&g0.show_tree=0&g0.tab=graph&g0.range_input=1h&g0.res_type=auto&g0.res_density=medium&g0.display_mode=lines&g0.show_exemplars=0&g1.expr=rate%28node_process_cpu_seconds_total%7Bjob%3D%22node-app%22%7D%5B1m%5D%29&g1.show_tree=0&g1.tab=graph&g1.range_input=1h&g1.res_type=auto&g1.res_density=medium&g1.display_mode=lines&g1.show_exemplars=0&g2.expr=node_nodejs_eventloop_lag_seconds%7Bjob%3D%22node-app%22%7D&g2.show_tree=0&g2.tab=graph&g2.range_input=1h&g2.res_type=auto&g2.res_density=medium&g2.display_mode=lines&g2.show_exemplars=0)

## Benchmark Results

The comparison used the following tracing modes:

1. **Instrumentation off (`TRACE_MODE=off`)**
2. **HTTP and Express auto-instrumentation (`TRACE_MODE=auto`)**
3. **Express auto-instrumentation with a custom downstream span (`TRACE_MODE=custom`)**: HTTP auto-instrumentation is disabled and `app.js` creates a downstream request span (HTTP server spans are not recorded).

| Category | Measurement | 1. Off | 2. Auto | 3. Express + custom span | Change (2 -> 3) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Latency | Average | 5.45 ms | 11.02 ms (+102%) | 7.57 ms (+38%) | -3.45 ms |
| Latency | Median (p50) | 5 ms | 11 ms | 7 ms | -4 ms |
| Latency | p97.5 | 8 ms | 16 ms | 11 ms | -5 ms |
| Latency | p99 | 8 ms | 17 ms (2.1x) | 13 ms (1.6x) | -4 ms |
| Latency | Maximum | 56 ms | 96 ms | 63 ms | -33 ms |
| Latency | Standard deviation | 1.28 ms | 2.44 ms | 1.86 ms | -0.58 ms |
| Resources | Heap | 65 MB | 75 MB (+10 MB) | 70 MB (+5 MB) | -5 MB |
| Resources | CPU | 0.55 | 0.60 | 0.60 | Same reported value |
| Resources | Event loop delay | 2.4 ms | 4.5 ms | 3.25 ms | -1.25 ms |
| Resources | Major GC count | 8 | 9 | 6.5 | -2.5 |

Switching from mode 2 to mode 3 reduced average latency by 3.45 ms (a 31.3% reduction in total latency). Relative to the 5.57 ms average-latency increase above the baseline (`Off` -> `Auto`), mode 3 cut that added overhead by 61.9% (the reported CPU unit and specific benchmark-run parameters were not included with these results).

## Takeaways & Mitigations

* **Limit auto-instrumentation to prevent event loop blocking**: Enabling auto-instrumentation across all HTTP/I/O operations increases per-request span creation and context tracking, leading to higher event loop lag (`4.5 ms` -> `3.25 ms`) and latency degradation. Disable unnecessary auto-instrumentations.
* **Use targeted custom spans to reduce heap allocations and GC pressure**: Creating custom spans only for critical operations (such as key downstream service calls) minimizes unnecessary object allocations, improving heap usage (`75 MB` -> `70 MB`), Major GC frequency (`9` -> `6.5`), and tail latency (p99: `17 ms` -> `13 ms`).
* **Combine with trace sampling**: Under high load, pair selective instrumentation with Collector-side trace sampling to further reduce event loop, serialization, and network overhead.
