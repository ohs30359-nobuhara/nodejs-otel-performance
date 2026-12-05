const express = require('express');
const client = require('prom-client');
const { trace } = require('@opentelemetry/api');

const app = express();
const port = 3000;

const stubHost = process.env.STUB_SHOT || 'stab';
const stubPort = process.env.STUB_PORT || '8080';
const stubBaseUrl = `http://${stubHost}:${stubPort}`;
const traceMode = process.env.TRACE_MODE || 'http';
const tracer = trace.getTracer('stub-caller');

const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics({ prefix: 'node_' });

// 単発のスタブ呼び出し（customモード時は独自Spanを付与）
async function callStubOnce(id) {
  const url = `${stubBaseUrl}/api/${encodeURIComponent(id)}`;

  const executeFetch = async () => {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Stub error: ${res.status}`);
    }
    return res.json();
  };

  if (traceMode === 'custom') {
    return tracer.startActiveSpan('stub.call', async (span) => {
      span.setAttribute('stub.id', String(id));
      try {
        return await executeFetch();
      } catch (err) {
        span.recordException(err);
        throw err;
      } finally {
        span.end();
      }
    });
  }

  return executeFetch();
}

// 汎用関数: totalCount 回呼び出し、同時並列数を concurrency に制限
async function callStubWithConcurrency(totalCount, concurrency = 5, prefix = 'req') {
  const results = new Array(totalCount);
  let nextIndex = 0;

  const workerCount = Math.min(Math.max(1, concurrency), totalCount);
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const current = nextIndex++;
      if (current >= totalCount) break;
      results[current] = await callStubOnce(`${prefix}-${current + 1}`);
    }
  });

  await Promise.all(workers);
  return results;
}

app.get('/', (req, res) => {
  res.send(`Hello Baseline App (TRACE_MODE=${traceMode})`);
});

// light: 5回呼び出し（例: 並列数 5）
app.get('/light', async (req, res) => {
  try {
    const concurrency = Number(req.query.concurrency) || 5;
    const data = await callStubWithConcurrency(5, concurrency, 'light');
    res.status(200).json({ count: data.length, concurrency, mode: traceMode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// heavy: 30回呼び出し（例: 並列数 10）
app.get('/heavy', async (req, res) => {
  try {
    const concurrency = Number(req.query.concurrency) || 10;
    const data = await callStubWithConcurrency(30, concurrency, 'heavy');
    res.status(200).json({ count: data.length, concurrency, mode: traceMode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
  } catch (ex) {
    res.status(500).end(ex);
  }
});

app.listen(port, () => {
  console.log(`App listening at http://localhost:${port}`);
});