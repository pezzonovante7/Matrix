import React, { useState, useEffect } from 'react';
import { Cpu, Zap, Eye, RefreshCw, BarChart2, Layers, BookOpen, Sun, Moon } from 'lucide-react';
import Visualizer from './components/Visualizer';
import CodeViewer from './components/CodeViewer';
import RooflineModel from './components/RooflineModel';
import ArchitectureGuide from './components/ArchitectureGuide';
import BenchmarkPanel from './components/BenchmarkPanel';

const algorithms = [
  {
    id: 'seq_naive',
    name: 'Sequential Naive',
    complexity: 'O(N³)',
    platform: 'CPU Single-Core',
    color: 'var(--primary)',
    icon: Cpu,
    summary: 'The basic row-by-column triple loop. Every step down Matrix B columns results in a cache miss, throttling execution to off-chip memory speed.'
  },
  {
    id: 'seq_transpose',
    name: 'Transpose Cache-Friendly',
    complexity: 'O(N³)',
    platform: 'CPU Cache Optimized',
    color: 'var(--accent-rose)',
    icon: RefreshCw,
    summary: 'Transposes B beforehand to convert column-sweeps into sequential row-sweeps. Leverages CPU spatial locality (cache line reads).'
  },
  {
    id: 'cpu_tiled',
    name: 'CPU Tiled / Blocked',
    complexity: 'O(N³)',
    platform: 'CPU Cache Blocking',
    color: 'var(--accent-amber)',
    icon: Layers,
    summary: 'Divides matrices into smaller sub-matrix blocks (tiles) sized to fit in L1/L2 caches. Drastically reduces DRAM loads by reusing tiles.'
  },
  {
    id: 'simd_vector',
    name: 'SIMD Vectorized (AVX)',
    complexity: 'O(N³ / 8)',
    platform: 'CPU Vector Engine',
    color: 'var(--accent-cyan)',
    icon: Zap,
    summary: 'Broadcasts a scalar of A and loads 8 contiguous elements of B into 256-bit AVX registers. Executes 8 floating-point ops in one cycle.'
  },
  {
    id: 'cuda_naive',
    name: 'CUDA Naive Grid',
    complexity: 'O(N)',
    platform: 'GPU Parallel Core',
    color: 'var(--accent-rose)',
    icon: Eye,
    summary: 'Spawns one GPU thread per output cell C(i,j). Executes thousands of threads in parallel, but global memory access is uncoalesced.'
  },
  {
    id: 'cuda_tiled',
    name: 'CUDA Tiled + Shared Mem',
    complexity: 'O(N)',
    platform: 'GPU Shared Memory',
    color: 'var(--accent-emerald)',
    icon: BarChart2,
    summary: 'Threads cooperatively load tiles into fast, on-chip Shared Memory. Threads synchronize, then compute from SRAM, avoiding memory limits.'
  }
];

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [activeAlgo, setActiveAlgo] = useState('seq_naive');
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(600);
  const [activeHighlight, setActiveHighlight] = useState(null);
  const [totalSteps, setTotalSteps] = useState(1);

  const [matrixA, setMatrixA] = useState([
    [2, 1, 4, 3, 1, 5, 2, 3],
    [1, 3, 2, 5, 4, 2, 1, 6],
    [4, 2, 1, 3, 5, 1, 6, 2],
    [3, 5, 3, 2, 1, 4, 3, 1],
    [1, 4, 5, 1, 3, 2, 5, 4],
    [5, 2, 1, 4, 2, 3, 1, 5],
    [2, 1, 6, 3, 5, 1, 4, 2],
    [3, 6, 2, 1, 4, 5, 2, 3]
  ]);
  const [matrixB, setMatrixB] = useState([
    [1, 4, 2, 5, 3, 1, 6, 2],
    [3, 2, 5, 1, 4, 6, 2, 3],
    [2, 5, 1, 3, 6, 2, 4, 5],
    [4, 1, 3, 6, 2, 5, 3, 1],
    [5, 3, 6, 2, 1, 4, 5, 6],
    [2, 6, 4, 5, 3, 1, 2, 4],
    [6, 2, 1, 4, 5, 3, 6, 1],
    [1, 5, 3, 2, 6, 4, 1, 5]
  ]);

  const randomizeMatrices = () => {
    setMatrixA(Array(8).fill(0).map(() => Array(8).fill(0).map(() => Math.floor(Math.random() * 8) + 1)));
    setMatrixB(Array(8).fill(0).map(() => Array(8).fill(0).map(() => Math.floor(Math.random() * 8) + 1)));
    setStepIndex(0);
    setIsPlaying(false);
  };

  useEffect(() => {
    document.body.className = theme === 'dark' ? 'theme-dark-cyber' : 'theme-light-cyber';
  }, [theme]);

  const selectedAlgo = algorithms.find(a => a.id === activeAlgo) || algorithms[0];

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '48px 24px', display: 'flex', flexDirection: 'column', gap: '48px' }}>
      
      <div className="scanlines"></div>

      <header style={{ display: 'flex', flexDirection: 'column', gap: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ border: '1px solid var(--border-color)', padding: '8px', color: 'var(--text-primary)', background: 'var(--bg-secondary)' }}>
              <Zap size={28} className="pulse-glow" />
            </div>
            <h1 style={{ fontSize: '26px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '1px' }}>
              GEMM_CORE_OPTIMIZATION <span className="blink-cursor"></span>
            </h1>
          </div>

          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="glow-btn"
            style={{ fontSize: '12px', padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            <span>SYS_THEME: {theme === 'dark' ? 'DARK_CYBER' : 'LIGHT_CYBER'}</span>
          </button>
        </div>
        
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: '1.7', maxWidth: '1000px', borderLeft: '3px solid var(--border-color)', paddingLeft: '16px' }}>
          CRITICAL INSTRUCTION: General Matrix Multiplication (GEMM) drives deep neural network training. To prevent ALU pipeline stalls, access strides must match L1 cache hierarchies. Study the algorithm segments below to analyze operational bottlenecks.
        </p>
      </header>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        {algorithms.map(algo => {
          const Icon = algo.icon;
          const isActive = algo.id === activeAlgo;
          return (
            <button
              key={algo.id}
              onClick={() => {
                setActiveAlgo(algo.id);
                setStepIndex(0);
                setIsPlaying(false);
              }}
              className="glass-panel"
              style={{
                padding: '20px 24px',
                textAlign: 'left',
                border: '1px solid',
                borderColor: isActive ? algo.color : 'var(--border-color)',
                borderStyle: isActive ? 'solid' : 'dashed',
                background: isActive ? 'var(--primary-glow)' : 'var(--bg-card)',
                cursor: 'pointer',
                display: 'flex',
                gap: '16px',
                transition: 'all 0.2s ease',
                outline: 'none',
                color: 'inherit'
              }}
            >
              <div style={{ color: isActive ? algo.color : 'var(--text-secondary)', marginTop: '4px' }}>
                <Icon size={20} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', color: isActive ? '#fff' : 'var(--text-primary)' }}>
                  [{algo.name}]
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    {algo.complexity}
                  </span>
                  <span style={{ fontSize: '10px', color: algo.color, fontWeight: '700', textTransform: 'uppercase' }}>
                    {algo.platform}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      <div className="glass-panel" style={{ display: 'flex', gap: '20px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '20px 24px' }}>
        <div style={{ color: selectedAlgo.color }}><BookOpen size={18} /></div>
        <div style={{ fontSize: '12px', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
          <strong>[SYS_DESCRIP]:</strong> {selectedAlgo.summary}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '32px', alignItems: 'stretch' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <Visualizer
            algorithmId={activeAlgo}
            stepIndex={stepIndex}
            setStepIndex={setStepIndex}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            speed={speed}
            activeHighlight={activeHighlight}
            setActiveHighlight={setActiveHighlight}
            matrixA={matrixA}
            matrixB={matrixB}
            randomizeMatrices={randomizeMatrices}
            setTotalSteps={setTotalSteps}
          />

          <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px', flexWrap: 'wrap', padding: '20px 24px', backgroundColor: 'var(--bg-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>SYS_FREQ:</span>
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                style={{
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-color)',
                  padding: '6px 12px',
                  borderRadius: '0px',
                  outline: 'none',
                  cursor: 'pointer',
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)'
                }}
              >
                <option value={1200}>SLOW_CLOCK (1.2s)</option>
                <option value={600}>MED_CLOCK (0.6s)</option>
                <option value={250}>FAST_CLOCK (0.25s)</option>
              </select>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                [FRAME: {stepIndex + 1} / {totalSteps}]
              </span>
            </div>
          </div>
        </div>

        <div>
          <CodeViewer algorithmId={activeAlgo} activeHighlight={activeHighlight} />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', marginTop: '32px' }}>
        <RooflineModel />
        <ArchitectureGuide />
        <BenchmarkPanel />
      </div>

      <footer style={{ borderTop: '1px dashed var(--border-color)', padding: '24px 0', marginTop: '48px', display: 'flex', flexDirection: 'column', gap: '12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '11px' }}>
        <div>
          SYS_TERMINAL_V1.0 • SIMULATOR REGISTER TRACE • CRT DECAY ACTIVE
        </div>
        <div>
          FLOPS RATE IS PHYSICALLY CONSTRAINED BY OPERATIONAL DENSITY (FLOP/BYTE). CACHING CORES DECREASE DRAM PRESSURE.
        </div>
      </footer>

    </div>
  );
}
