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

// 非同期処理の多重呼び出し (複数本APIを呼ぶような機能の再現)
app.get('/heavy', async (req, res) => {
    const result = await Promise.all([
        new Promise(resolve => setTimeout(resolve, delayMs)),
        new Promise(resolve => setTimeout(resolve, delayMs)),
        new Promise(resolve => setTimeout(resolve, delayMs)),
    ]);
    const sum = result.reduce((acc, val) => acc + val, 0);
    res.status(200).send(`ok ${sum}`);
});

// 軽量な非同期処理の呼び出し (単一APIの呼び出しの再現)
app.get('/light', async (req, res) => {
    // 擬似的な非同期ウェイト（I/O待ちのシミュレーション）
    await new Promise(resolve => setTimeout(resolve, delayMs));  
        
    // 実際のファイル読み込み（I/O負荷）
    await fs.readFile(__filename);  
        
    res.status(200).send("ok");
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