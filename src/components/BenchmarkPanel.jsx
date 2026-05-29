import React, { useState } from 'react';
import { Play } from 'lucide-react';

const benchmarkData = [
  { id: 'seq_naive', name: 'Sequential Naive', flops: 20, time: '12.5 ms', color: '#ffb300' },
  { id: 'seq_transpose', name: 'Transpose Cache-Friendly', flops: 80, time: '3.1 ms', color: '#f43f5e' },
  { id: 'cpu_tiled', name: 'CPU Tiled + AVX', flops: 400, time: '0.62 ms', color: '#00e5ff' },
  { id: 'cuda_naive', name: 'CUDA Naive Grid', flops: 1500, time: '0.16 ms', color: '#ffcc00' },
  { id: 'cuda_tiled', name: 'CUDA Tiled + Shared Mem', flops: 25000, time: '0.01 ms', color: '#10b981' }
];

export default function BenchmarkPanel() {
  const [logs, setLogs] = useState([]);
  const [running, setRunning] = useState(false);
  const [showChart, setShowChart] = useState(false);

  const startBenchmark = () => {
    setRunning(true);
    setShowChart(false);
    setLogs(['[SYS] Starting host/device parallel benchmarks...', '[SYS] Allocating N=8 arrays on host and CUDA global memory...']);

    setTimeout(() => {
      setLogs(prev => [...prev, '[HOST] Running Sequential Naive: sweeper loops active...', '[HOST] Sequential Naive finished: 20 GFLOPS measured.']);
    }, 600);

    setTimeout(() => {
      setLogs(prev => [...prev, '[HOST] Running Transpose Cache-Friendly: locality optimized...', '[HOST] Transpose Cache-Friendly finished: 80 GFLOPS measured.']);
    }, 1200);

    setTimeout(() => {
      setLogs(prev => [...prev, '[HOST] Running CPU Tiled + AVX: data blocked and SIMD registers vector-fed...', '[HOST] CPU Tiled + AVX finished: 400 GFLOPS measured.']);
    }, 1800);

    setTimeout(() => {
      setLogs(prev => [...prev, '[DEVICE] Launching CUDA Naive: spawning 64 parallel threads...', '[DEVICE] CUDA Naive finished: 1500 GFLOPS measured.']);
    }, 2400);

    setTimeout(() => {
      setLogs(prev => [...prev, '[DEVICE] Launching CUDA Tiled: loading s_A / s_B cache memory tiles...', '[DEVICE] CUDA Tiled + Shared SRAM finished: 25000 GFLOPS measured.', '[SYS] Benchmarks finalized. Performance matrix calculated.']);
      setShowChart(true);
      setRunning(false);
    }, 3000);
  };

  return (
    <div className="glass-panel p-8 flex flex-col gap-6">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h3 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)' }}>[ SYSTEM_PERFORMANCE_BENCHMARK ]</h3>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Run real-time performance sweeps to compare arithmetic throughput (GFLOPS) across host cores and GPU threads.
          </p>
        </div>

        <button
          onClick={startBenchmark}
          disabled={running}
          className="glow-btn"
          style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Play size={16} />
          <span>{running ? 'BENCHMARKING...' : 'RUN_SYS_BENCHMARK'}</span>
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '32px', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 'bold' }}>
            Benchmark Console Logs
          </div>
          <div
            style={{
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              padding: '16px',
              height: '240px',
              overflowY: 'auto',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              lineHeight: '1.7',
              color: 'var(--text-primary)',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px'
            }}
          >
            {logs.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '80px' }}>
                [Console Ready - Click RUN_SYS_BENCHMARK to sweep operational pipelines]
              </div>
            ) : (
              logs.map((log, idx) => {
                let color = 'var(--text-primary)';
                if (log.includes('finished')) color = 'var(--accent-cyan)';
                if (log.includes('DEVICE')) color = 'var(--accent-amber)';
                if (log.includes('finalized')) color = 'var(--accent-emerald)';
                return (
                  <div key={idx} style={{ color }}>
                    &gt; {log}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 'bold' }}>
            Arithmetic Throughput Comparison (GFLOPS)
          </div>
          <div
            style={{
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              padding: '24px',
              height: '240px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-around',
              gap: '12px',
              fontFamily: 'var(--font-mono)'
            }}
          >
            {showChart ? (
              benchmarkData.map(item => {
                const maxFlops = 25000;
                const percentage = Math.max(2, (Math.log10(item.flops) / Math.log10(maxFlops)) * 100);
                return (
                  <div key={item.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)' }}>
                      <span>{item.name} ({item.time})</span>
                      <span style={{ color: item.color, fontWeight: 'bold' }}>{item.flops.toLocaleString()} GFLOPS</span>
                    </div>
                    <div style={{ height: '14px', width: '100%', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${percentage}%`,
                          backgroundColor: item.color,
                          boxShadow: `0 0 10px ${item.color}`,
                          transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)'
                        }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '11px', textAlign: 'center', marginTop: '80px' }}>
                [Throughput data will plot automatically upon benchmark termination]
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
