import React, { useState } from 'react';

const algorithmPoints = [
  {
    id: 'seq_naive',
    name: 'Sequential Naive',
    shortName: 'Seq Naive',
    intensity: 0.125,
    flops: 20,
    regime: 'Memory Bound (Severe)',
    desc: 'Fetches elements from off-chip DRAM for every multiplication. The CPU waits endlessly for cache-missed elements.'
  },
  {
    id: 'seq_transpose',
    name: 'Transpose Cache-Friendly',
    shortName: 'Transpose',
    intensity: 0.5,
    flops: 80,
    regime: 'Memory Bound',
    desc: 'Sequential column-read replaced with sequential row-read. Better spatial locality utilizes CPU cache lines.'
  },
  {
    id: 'cpu_tiled',
    name: 'CPU Tiled + SIMD',
    shortName: 'CPU Tiled',
    intensity: 4.0,
    flops: 400,
    regime: 'Compute Bound (CPU)',
    desc: 'Data blocking matches cache capacity. AVX instructions process 8 values per cycle, reaching close to CPU peak.'
  },
  {
    id: 'cuda_naive',
    name: 'CUDA Naive',
    shortName: 'CUDA Naive',
    intensity: 0.5,
    flops: 1500,
    regime: 'Memory Bound (GPU Bandwidth Limit)',
    desc: 'Spawns thousands of threads, but each thread makes individual global memory requests, saturating the GPU HBM/GDDR bus.'
  },
  {
    id: 'cuda_tiled',
    name: 'CUDA Tiled + Shared Mem',
    shortName: 'CUDA Tiled',
    intensity: 16.0,
    flops: 25000,
    regime: 'Compute Bound (GPU Compute Roof)',
    desc: 'Threads cooperatively load tiles into on-chip Shared Memory. Minimizes HBM reads, driving the GPU to peak TFLOPS.'
  }
];

export default function RooflineModel() {
  const [selectedPoint, setSelectedPoint] = useState(algorithmPoints[4]);
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [coreSpeed, setCoreSpeed] = useState(25000);
  const [bandwidth, setBandwidth] = useState(1500);

  const getDynamicFlops = (p) => {
    const peakPossible = Math.min(coreSpeed, p.intensity * bandwidth);
    return Math.min(p.flops, peakPossible);
  };

  const getDynamicRegime = (p) => {
    const I_knee = coreSpeed / bandwidth;
    const isMemoryBound = p.intensity < I_knee;
    if (isMemoryBound) {
      if (p.intensity <= 0.25) return 'Memory Bound (Severe)';
      return 'Memory Bound';
    }
    return 'Compute Bound';
  };

  const getRooflinePath = () => {
    const I_knee = coreSpeed / bandwidth;
    const y0 = Math.max(25, 245 - Math.log10((0.125 * bandwidth) / 10) * 56.77);
    const y1 = Math.max(25, 245 - Math.log10((16.0 * bandwidth) / 10) * 56.77);
    const yCompute = Math.max(25, 245 - Math.log10(coreSpeed / 10) * 56.77);

    if (I_knee < 0.125) {
      return `M 75 ${yCompute} L 515 ${yCompute}`;
    } else if (I_knee > 16.0) {
      return `M 75 ${y0} L 515 ${y1}`;
    } else {
      const xKnee = 75 + Math.log2(I_knee / 0.125) * 60;
      return `M 75 ${y0} L ${xKnee} ${yCompute} L 515 ${yCompute}`;
    }
  };

  const dPath = getRooflinePath();
  const yCompute = Math.max(25, 245 - Math.log10(coreSpeed / 10) * 56.77);
  const ySlopeLabel = Math.max(yCompute + 10, 245 - Math.log10((0.5 * bandwidth) / 10) * 56.77);

  return (
    <div className="glass-panel p-8 flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h3 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)' }}>[ ROOFLINE_MODEL_SANDBOX ]</h3>
        <p className="text-sm text-gray-400">
          Tune the peak compute capability and memory bandwidth slider settings to simulate pipeline behavior on different processor targets (e.g. CPU vs H100 GPU).
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '32px' }}>
        <div style={{ flex: '1.4 1 400px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ position: 'relative', width: '100%', aspectRatio: '1.6' }}>
            <svg
              viewBox="0 0 540 320"
              style={{
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(255,255,255,0.01)',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.05)'
              }}
            >
              <line x1="75" y1="245" x2="515" y2="245" stroke="#4b5563" strokeWidth="1" />
              <line x1="75" y1="25" x2="75" y2="245" stroke="#4b5563" strokeWidth="1" />

              <line x1="75" y1="245" x2="75" y2="250" stroke="#4b5563" strokeWidth="1" />
              <line x1="195" y1="245" x2="195" y2="250" stroke="#4b5563" strokeWidth="1" />
              <line x1="315" y1="245" x2="315" y2="250" stroke="#4b5563" strokeWidth="1" />
              <line x1="435" y1="245" x2="435" y2="250" stroke="#4b5563" strokeWidth="1" />
              <line x1="495" y1="245" x2="495" y2="250" stroke="#4b5563" strokeWidth="1" />

              <text x="75" y="262" fill="#9ca3af" fontSize="8" textAnchor="middle">0.125</text>
              <text x="195" y="262" fill="#9ca3af" fontSize="8" textAnchor="middle">0.5</text>
              <text x="315" y="262" fill="#9ca3af" fontSize="8" textAnchor="middle">2.0</text>
              <text x="435" y="262" fill="#9ca3af" fontSize="8" textAnchor="middle">8.0</text>
              <text x="495" y="262" fill="#9ca3af" fontSize="8" textAnchor="middle">16.0</text>

              <line x1="70" y1="245" x2="75" y2="245" stroke="#4b5563" strokeWidth="1" />
              <line x1="70" y1="188.2" x2="75" y2="188.2" stroke="#4b5563" strokeWidth="1" />
              <line x1="70" y1="131.5" x2="75" y2="131.5" stroke="#4b5563" strokeWidth="1" />
              <line x1="70" y1="74.7" x2="75" y2="74.7" stroke="#4b5563" strokeWidth="1" />
              <line x1="70" y1="35" x2="75" y2="35" stroke="#4b5563" strokeWidth="1" />

              <text x="65" y="248" fill="#9ca3af" fontSize="8" textAnchor="end">10</text>
              <text x="65" y="191" fill="#9ca3af" fontSize="8" textAnchor="end">100</text>
              <text x="65" y="134" fill="#9ca3af" fontSize="8" textAnchor="end">1K</text>
              <text x="65" y="78" fill="#9ca3af" fontSize="8" textAnchor="end">10K</text>
              <text x="65" y="38" fill="#9ca3af" fontSize="8" textAnchor="end">50K</text>

              <text x="295" y="295" fill="#9ca3af" fontSize="11" textAnchor="middle">
                Arithmetic Intensity (FLOPs / Byte) (Log Scale)
              </text>
              <text
                x="22"
                y="135"
                fill="#9ca3af"
                fontSize="11"
                textAnchor="middle"
                transform="rotate(-90 22 135)"
              >
                Performance (GFLOPS) (Log Scale)
              </text>

              <path
                d={dPath}
                fill="none"
                stroke="#00e5ff"
                strokeWidth="3"
                strokeLinecap="round"
                style={{ transition: 'd 0.2s ease-out' }}
              />

              <text x="360" y={Math.max(32, yCompute - 8)} fill="#00e5ff" fontSize="10" fontWeight="bold">
                Compute Roof (Peak FLOPS)
              </text>
              <text x="170" y={ySlopeLabel} fill="#00e5ff" fontSize="10" fontWeight="bold" transform={`rotate(-30 170 ${ySlopeLabel})`} style={{ transition: 'all 0.2s ease-out' }}>
                Memory Roof (Bandwidth Limit)
              </text>

              {algorithmPoints.map(p => {
                const currentFlops = getDynamicFlops(p);
                const xCoord = 75 + Math.log2(p.intensity / 0.125) * 60;
                const yCoord = 245 - Math.log10(currentFlops / 10) * 56.77;
                const isSelected = p.id === selectedPoint.id;

                let textAnchor = "middle";
                let labelX = xCoord;
                let labelY = yCoord - 12;
                if (p.id === 'seq_naive') {
                  textAnchor = "start";
                  labelX = xCoord + 10;
                  labelY = yCoord + 3;
                } else if (p.id === 'cuda_tiled') {
                  textAnchor = "end";
                  labelX = xCoord - 12;
                  labelY = yCoord + 3;
                }

                return (
                  <g
                    key={p.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedPoint(p)}
                    onMouseEnter={() => setHoveredPoint(p)}
                    onMouseLeave={() => setHoveredPoint(null)}
                  >
                    {isSelected && (
                      <>
                        <line
                          x1="75"
                          y1={yCoord}
                          x2={xCoord}
                          y2={yCoord}
                          stroke="#ffcc00"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                          style={{
                            animation: 'dash 1.2s linear infinite',
                            opacity: 0.7
                          }}
                        />
                        <line
                          x1={xCoord}
                          y1={yCoord}
                          x2={xCoord}
                          y2={245}
                          stroke="#ffcc00"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                          style={{
                            animation: 'dash 1.2s linear infinite',
                            opacity: 0.7
                          }}
                        />
                        <circle
                          cx={xCoord}
                          cy={yCoord}
                          r="14"
                          fill="none"
                          stroke="#ffcc00"
                          strokeWidth="1"
                          style={{
                            transformOrigin: `${xCoord}px ${yCoord}px`,
                            animation: 'ring-pulse 2s infinite ease-out'
                          }}
                        />
                        <circle
                          cx={xCoord}
                          cy={yCoord}
                          r="14"
                          fill="none"
                          stroke="#ffcc00"
                          strokeWidth="0.5"
                          style={{
                            transformOrigin: `${xCoord}px ${yCoord}px`,
                            animation: 'ring-pulse 2s infinite ease-out',
                            animationDelay: '0.8s'
                          }}
                        />
                      </>
                    )}
                    <circle
                      cx={xCoord}
                      cy={yCoord}
                      r={isSelected ? 8 : 6}
                      fill={isSelected ? '#ffcc00' : '#06b6d4'}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      style={{ transition: 'all 0.2s ease-out' }}
                    />
                    <text
                      x={labelX}
                      y={labelY}
                      fill={isSelected ? '#fff' : '#9ca3af'}
                      fontSize="9"
                      fontWeight={isSelected ? 'bold' : 'normal'}
                      textAnchor={textAnchor}
                      style={{ transition: 'all 0.2s ease-out' }}
                    >
                      {p.shortName}
                    </text>
                  </g>
                );
              })}

              {hoveredPoint && (
                <g
                  transform={`translate(${75 + Math.log2(hoveredPoint.intensity / 0.125) * 60}, ${245 - Math.log10(getDynamicFlops(hoveredPoint) / 10) * 56.77 - 45})`}
                  style={{ pointerEvents: 'none', transition: 'transform 0.15s ease-out' }}
                >
                  <rect
                    x="-75"
                    y="-32"
                    width="150"
                    height="46"
                    rx="4"
                    fill="#08080f"
                    stroke="var(--accent-cyan)"
                    strokeWidth="1"
                    style={{ filter: 'drop-shadow(0px 0px 8px var(--border-glow))' }}
                  />
                  <polygon
                    points="-6,14 6,14 0,20"
                    fill="#08080f"
                    stroke="var(--accent-cyan)"
                    strokeWidth="1"
                  />
                  <line x1="-5" y1="14" x2="5" y2="14" stroke="#08080f" strokeWidth="2" />
                  <text x="0" y="-18" fill="#ffffff" fontSize="9" fontWeight="bold" textAnchor="middle">
                    {hoveredPoint.name}
                  </text>
                  <text x="0" y="-6" fill="var(--accent-amber)" fontSize="8" textAnchor="middle">
                    {getDynamicFlops(hoveredPoint).toLocaleString()} GFLOPS | {hoveredPoint.intensity} FLOP/B
                  </text>
                </g>
              )}
            </svg>
          </div>

          <div style={{ display: 'flex', gap: '24px', background: 'var(--bg-secondary)', padding: '16px 20px', border: '1px solid var(--border-color)' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>SYS_PEAK_COMPUTE:</span>
                <span style={{ color: 'var(--accent-amber)', fontWeight: 'bold' }}>{coreSpeed.toLocaleString()} GFLOPS</span>
              </div>
              <input
                type="range"
                min="100"
                max="50000"
                step="100"
                value={coreSpeed}
                onChange={(e) => setCoreSpeed(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent-amber)', cursor: 'pointer' }}
              />
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>SYS_MEM_BANDWIDTH:</span>
                <span style={{ color: 'var(--accent-cyan)', fontWeight: 'bold' }}>{bandwidth.toLocaleString()} GB/s</span>
              </div>
              <input
                type="range"
                min="50"
                max="2500"
                step="50"
                value={bandwidth}
                onChange={(e) => setBandwidth(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent-cyan)', cursor: 'pointer' }}
              />
            </div>
          </div>
        </div>

        <div style={{ flex: '1 1 250px', display: 'flex', flexDirection: 'column', gap: '24px', background: 'rgba(255, 255, 255, 0.02)', padding: '32px', borderRadius: '8px' }}>
          <div>
            <div style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Selected Algorithm
            </div>
            <h4 style={{ fontSize: '18px', fontWeight: '700', color: '#fff', marginTop: '4px' }}>
              {selectedPoint.name}
            </h4>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '16px', borderRadius: '6px' }}>
              <div style={{ color: '#9ca3af', fontSize: '11px' }}>Intensity</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#06b6d4', marginTop: '2px' }}>
                {selectedPoint.intensity} FLOP/B
              </div>
            </div>
            <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '16px', borderRadius: '6px' }}>
              <div style={{ color: '#9ca3af', fontSize: '11px' }}>Est. GFLOPS</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#ffcc00', marginTop: '2px' }}>
                {getDynamicFlops(selectedPoint).toLocaleString()}
              </div>
            </div>
          </div>

          <div>
            <div style={{ color: '#9ca3af', fontSize: '11px' }}>Regime Bottleneck</div>
            <div
              style={{
                fontSize: '14px',
                fontWeight: '600',
                color: getDynamicRegime(selectedPoint).includes('Compute') ? '#10b981' : '#f43f5e',
                marginTop: '2px'
              }}
            >
              {getDynamicRegime(selectedPoint)}
            </div>
          </div>

          <div>
            <div style={{ color: '#9ca3af', fontSize: '11px' }}>Bottleneck Explanation</div>
            <p style={{ fontSize: '13px', color: '#d1d5db', lineHeight: '1.5', marginTop: '4px' }}>
              {getDynamicRegime(selectedPoint).includes('Compute')
                ? `Throughput is restricted strictly by the execution pipeline clock speed (${coreSpeed.toLocaleString()} GFLOPS maximum ceiling). Off-chip memory reads are completely hidden by registers and local L1 cache blocking.`
                : `Operational GFLOPS are bound by HBM/GDDR transfer rates. The cores stall waiting for off-chip matrix inputs. Double the memory bandwidth (${bandwidth.toLocaleString()} GB/s ceiling) to reduce DRAM pressure.`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
