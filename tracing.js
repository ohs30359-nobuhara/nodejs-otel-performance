function initTracing() {
  const mode = process.env.TRACE_MODE || 'http';

  if (mode === 'none') {
    console.log('OpenTelemetry disabled (mode=none)');
    return;
  }

  const { NodeSDK } = require('@opentelemetry/sdk-node');
  const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
  const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');

  const isCustom = mode === 'custom';

  // 送信先エンドポイントの指定
  const exporter = new OTLPTraceExporter({
    // url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318/v1/traces',
    url: 'http://otel-collector:4318/v1/traces',
  });

  const sdk = new NodeSDK({
    traceExporter: exporter,
    instrumentations: [getNodeAutoInstrumentations({
      // ファイルシステムへの監視を無効化することで、I/O負荷の影響を除外
      '@opentelemetry/instrumentation-fs': { enabled: false },
      // DNSの監視を無効化することで、I/O負荷の影響を除外
      '@opentelemetry/instrumentation-dns': { enabled: false },
      // ネットワーク低レイヤーの監視を無効化することで、I/O負荷の影響を除外
      '@opentelemetry/instrumentation-net': { enabled: false },

      // HTTPとExpressの監視は有効化
      '@opentelemetry/instrumentation-http': {
        enabled: true,
        detailedHttpTiming: isCustom,
      },
      '@opentelemetry/instrumentation-express': { enabled: true },
    })],
  });
  sdk.start();

  console.log(`OpenTelemetry SDK initialized (mode=${mode})`);

  process.on('SIGTERM', () => {
    sdk.shutdown()
      .then(() => console.log('Tracing terminated'))
      .catch((error) => console.log('Error terminating tracing', error))
      .finally(() => process.exit(0));
  });
}

initTracing();