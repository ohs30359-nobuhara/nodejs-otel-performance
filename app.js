const express = require('express');
const client = require('prom-client');
const fs = require('fs').promises;

const app = express();
const port = 3000;
const delayMs = 300;

const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics({ prefix: 'node_' });

app.get('/', (req, res) => {
  res.send('Hello Baseline App');
});

app.get('/test', async (req, res) => {
    try {
        // 擬似的な非同期ウェイト（I/O待ちのシミュレーション）
        await new Promise(resolve => setTimeout(resolve, delayMs));  
        
        // 実際のファイル読み込み（I/O負荷）
        await fs.readFile(__filename);  
        
        res.status(200).send("ok");
    } catch (err) {
        res.status(500).send(err.message);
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