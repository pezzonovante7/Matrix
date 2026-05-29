import React, { useState } from 'react';
import { Database, Zap, Cpu, HardDrive } from 'lucide-react';

const memoryLevels = [
  {
    id: 'registers',
    name: 'Registers',
    latency: '1 cycle (instant)',
    bandwidth: '> 100 TB/s',
    size: 'KB range',
    description: 'Closest to the ALU. Fast registers are used to store intermediate matrix values (thread-local accumulators) during dot products.',
    color: '#06b6d4',
    icon: Zap
  },
  {
    id: 'shared_l1',
    name: 'Shared Memory / L1 Cache (SRAM)',
    latency: '15 - 30 cycles',
    bandwidth: '10 - 20 TB/s',
    size: '96 KB - 128 KB per core/SM',
    description: 'On-chip memory shared within a GPU Block (or CPU core). Crucial for loading sub-matrix tiles so that multiple threads can reuse data multiple times without reaching back to global memory.',
    color: '#10b981',
    icon: Cpu
  },
  {
    id: 'l2_cache',
    name: 'L2 Cache',
    latency: '60 - 90 cycles',
    bandwidth: '3 - 5 TB/s',
    size: '4 MB - 96 MB shared',
    description: 'Larger on-chip cache shared across all GPU SMs or CPU cores. Acts as a buffer to catch global memory requests that spill over.',
    color: '#ffcc00',
    icon: Database
  },
  {
    id: 'global_mem',
    name: 'Global Memory (HBM / GDDR)',
    latency: '200 - 400 cycles (slow)',
    bandwidth: '1.5 - 3.5 TB/s',
    size: '16 GB - 80 GB off-chip',
    description: 'High-bandwidth off-chip RAM. Stores the complete matrices A, B, and C. Sequential algorithms read directly from here, causing bandwidth saturation (memory-bound bottleneck).',
    color: '#f43f5e',
    icon: HardDrive
  }
];

export default function ArchitectureGuide() {
  const [activeLevel, setActiveLevel] = useState('shared_l1');

  const selected = memoryLevels.find(l => l.id === activeLevel) || memoryLevels[1];

  return (
    <div className="glass-panel p-8 flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h3 className="text-xl font-semibold text-gray-100">GPU Memory Hierarchy & Optimization</h3>
        <p className="text-sm text-gray-400">
          Matrix multiplication algorithms are highly constrained by memory access speeds. Selecting layers below reveals how hardware efficiency changes.
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '32px' }}>
        <div style={{ flex: '1.2 1 300px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {memoryLevels.map(level => {
            const Icon = level.icon;
            const isActive = level.id === activeLevel;
            return (
              <button
                key={level.id}
                onClick={() => setActiveLevel(level.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '20px',
                  padding: '20px',
                  borderRadius: '10px',
                  border: '1px solid',
                  borderColor: isActive ? level.color : 'rgba(255, 255, 255, 0.08)',
                  background: isActive ? `linear-gradient(90deg, rgba(255,255,255,0.02) 0%, ${level.color}0a 100%)` : 'transparent',
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  width: '100%'
                }}
              >
                <div
                  style={{
                    backgroundColor: isActive ? level.color : 'rgba(255,255,255,0.05)',
                    padding: '8px',
                    borderRadius: '8px',
                    color: isActive ? '#000' : '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Icon size={20} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: '600', color: isActive ? '#fff' : '#d1d5db', fontSize: '15px' }}>
                    {level.name}
                  </div>
                  <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '2px' }}>
                    Latency: {level.latency}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div
          style={{
            flex: '1 1 250px',
            borderLeft: `3px solid ${selected.color}`,
            backgroundColor: 'rgba(255, 255, 255, 0.02)',
            padding: '32px',
            borderRadius: '0 8px 8px 0',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                backgroundColor: selected.color
              }}
            />
            <h4 style={{ fontSize: '18px', fontWeight: '700', color: '#fff' }}>{selected.name}</h4>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '14px' }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '6px' }}>
              <div style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase' }}>Latency</div>
              <div style={{ fontWeight: '600', color: selected.color, fontSize: '15px', marginTop: '2px' }}>
                {selected.latency}
              </div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '6px' }}>
              <div style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase' }}>Bandwidth</div>
              <div style={{ fontWeight: '600', color: selected.color, fontSize: '15px', marginTop: '2px' }}>
                {selected.bandwidth}
              </div>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '6px', fontSize: '14px' }}>
            <div style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase' }}>Typical Capacity</div>
            <div style={{ fontWeight: '600', color: '#fff', fontSize: '14px', marginTop: '2px' }}>
              {selected.size}
            </div>
          </div>

          <div style={{ fontSize: '14px', lineHeight: '1.5', color: '#d1d5db' }}>
            {selected.description}
          </div>
        </div>
      </div>
    </div>
  );
}
