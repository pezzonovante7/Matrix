import React from 'react';

const codeSnippets = {
  seq_naive: {
    title: 'Naive Sequential Matrix Multiplication',
    lang: 'cpp',
    lines: [
      { text: 'void matmul_naive(float* A, float* B, float* C, int N) {', highlight: false },
      { text: '    for (int i = 0; i < N; i++) {', highlight: 'loop_i' },
      { text: '        for (int j = 0; j < N; j++) {', highlight: 'loop_j' },
      { text: '            C[i*N + j] = 0.0f;', highlight: 'init' },
      { text: '            for (int k = 0; k < N; k++) {', highlight: 'loop_k' },
      { text: '                C[i*N + j] += A[i*N + k] * B[k*N + j];', highlight: 'madd' },
      { text: '            }', highlight: false },
      { text: '        }', highlight: false },
      { text: '    }', highlight: false },
      { text: '}', highlight: false }
    ]
  },
  seq_transpose: {
    title: 'Transpose (Cache-Friendly Sequential)',
    lang: 'cpp',
    lines: [
      { text: 'void matmul_transpose(float* A, float* B, float* C, int N) {', highlight: false },
      { text: '    float* B_T = new float[N * N];', highlight: 'alloc' },
      { text: '    for (int i = 0; i < N; i++)', highlight: 'trans_i' },
      { text: '        for (int j = 0; j < N; j++)', highlight: 'trans_j' },
      { text: '            B_T[j*N + i] = B[i*N + j];', highlight: 'trans_op' },
      { text: '    for (int i = 0; i < N; i++) {', highlight: 'loop_i' },
      { text: '        for (int j = 0; j < N; j++) {', highlight: 'loop_j' },
      { text: '            float sum = 0.0f;', highlight: 'init' },
      { text: '            for (int k = 0; k < N; k++) {', highlight: 'loop_k' },
      { text: '                sum += A[i*N + k] * B_T[j*N + k];', highlight: 'madd' },
      { text: '            }', highlight: 'store' },
      { text: '            C[i*N + j] = sum;', highlight: 'store' },
      { text: '        }', highlight: false },
      { text: '    }', highlight: false },
      { text: '    delete[] B_T;', highlight: 'cleanup' },
      { text: '}', highlight: false }
    ]
  },
  cpu_tiled: {
    title: 'Cache-Blocked (Tiled) CPU Multiplication',
    lang: 'cpp',
    lines: [
      { text: 'void matmul_tiled(float* A, float* B, float* C, int N, int BLOCK) {', highlight: false },
      { text: '    for (int sj = 0; sj < N; sj += BLOCK) {', highlight: 'tile_j' },
      { text: '        for (int sk = 0; sk < N; sk += BLOCK) {', highlight: 'tile_k' },
      { text: '            for (int i = 0; i < N; i++) {', highlight: 'loop_i' },
      { text: '                for (int j = sj; j < sj + BLOCK; j++) {', highlight: 'loop_j' },
      { text: '                    float sum = C[i*N + j];', highlight: 'init' },
      { text: '                    for (int k = sk; k < sk + BLOCK; k++) {', highlight: 'loop_k' },
      { text: '                        sum += A[i*N + k] * B[k*N + j];', highlight: 'madd' },
      { text: '                    }', highlight: 'store' },
      { text: '                    C[i*N + j] = sum;', highlight: 'store' },
      { text: '                }', highlight: false },
      { text: '            }', highlight: false },
      { text: '        }', highlight: false },
      { text: '    }', highlight: false },
      { text: '}', highlight: false }
    ]
  },
  simd_vector: {
    title: 'SIMD Vectorized Matmul (AVX2)',
    lang: 'cpp',
    lines: [
      { text: '#include <immintrin.h>', highlight: false },
      { text: 'void matmul_simd(float* A, float* B, float* C, int N) {', highlight: false },
      { text: '    for (int i = 0; i < N; i++) {', highlight: 'loop_i' },
      { text: '        for (int j = 0; j < N; j += 8) {', highlight: 'loop_j' },
      { text: '            __m256 c_vec = _mm256_setzero_ps();', highlight: 'init_v' },
      { text: '            for (int k = 0; k < N; k++) {', highlight: 'loop_k' },
      { text: '                __m256 a_val = _mm256_set1_ps(A[i*N + k]);', highlight: 'broadcast' },
      { text: '                __m256 b_row = _mm256_loadu_ps(&B[k*N + j]);', highlight: 'load_v' },
      { text: '                c_vec = _mm256_fmadd_ps(a_val, b_row, c_vec);', highlight: 'fma' },
      { text: '            }', highlight: 'store_v' },
      { text: '            _mm256_storeu_ps(&C[i*N + j], c_vec);', highlight: 'store_v' },
      { text: '        }', highlight: false },
      { text: '    }', highlight: false },
      { text: '}', highlight: false }
    ]
  },
  cuda_naive: {
    title: 'CUDA Naive Kernel (1 Thread per Output)',
    lang: 'cuda',
    lines: [
      { text: '__global__ void matmul_cuda_naive(float* A, float* B, float* C, int N) {', highlight: false },
      { text: '    int row = blockIdx.y * blockDim.y + threadIdx.y;', highlight: 'row_calc' },
      { text: '    int col = blockIdx.x * blockDim.x + threadIdx.x;', highlight: 'col_calc' },
      { text: '    if (row < N && col < N) {', highlight: 'bounds' },
      { text: '        float sum = 0.0f;', highlight: 'init' },
      { text: '        for (int k = 0; k < N; ++k) {', highlight: 'loop_k' },
      { text: '            sum += A[row * N + k] * B[k * N + col];', highlight: 'madd' },
      { text: '        }', highlight: 'store' },
      { text: '        C[row * N + col] = sum;', highlight: 'store' },
      { text: '    }', highlight: false },
      { text: '}', highlight: false }
    ]
  },
  cuda_tiled: {
    title: 'CUDA Shared Memory Tiled Kernel',
    lang: 'cuda',
    lines: [
      { text: 'template <int BLOCK_SIZE>', highlight: false },
      { text: '__global__ void matmul_cuda_tiled(float* A, float* B, float* C, int N) {', highlight: false },
      { text: '    __shared__ float s_A[BLOCK_SIZE][BLOCK_SIZE];', highlight: 'shmem_decl' },
      { text: '    __shared__ float s_B[BLOCK_SIZE][BLOCK_SIZE];', highlight: 'shmem_decl' },
      { text: '    int tx = threadIdx.x; int ty = threadIdx.y;', highlight: 'thread_ids' },
      { text: '    int row = blockIdx.y * BLOCK_SIZE + ty;', highlight: 'row_col_calc' },
      { text: '    int col = blockIdx.x * BLOCK_SIZE + tx;', highlight: 'row_col_calc' },
      { text: '    float sum = 0.0f;', highlight: 'init' },
      { text: '    for (int m = 0; m < N / BLOCK_SIZE; ++m) {', highlight: 'loop_m' },
      { text: '        s_A[ty][tx] = A[row * N + m * BLOCK_SIZE + tx];', highlight: 'load_shmem' },
      { text: '        s_B[ty][tx] = B[(m * BLOCK_SIZE + ty) * N + col];', highlight: 'load_shmem' },
      { text: '        __syncthreads();', highlight: 'sync1' },
      { text: '        for (int k = 0; k < BLOCK_SIZE; ++k) {', highlight: 'loop_k' },
      { text: '            sum += s_A[ty][k] * s_B[k][tx];', highlight: 'madd' },
      { text: '        }', highlight: 'madd' },
      { text: '        __syncthreads();', highlight: 'sync2' },
      { text: '    }', highlight: false },
      { text: '    C[row * N + col] = sum;', highlight: 'store' },
      { text: '}', highlight: false }
    ]
  }
};

export default function CodeViewer({ algorithmId, activeHighlight }) {
  const snippet = codeSnippets[algorithmId] || codeSnippets.seq_naive;
  const activeLineRef = React.useRef(null);

  React.useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }
  }, [activeHighlight]);

  const highlightCodeLine = (text) => {
    if (text.trim().startsWith('//') || text.trim().startsWith('#')) {
      return <span style={{ color: 'var(--text-muted)' }}>{text}</span>;
    }
    
    const keywords = ['for', 'if', 'new', 'delete', 'template', 'return', 'class', 'typename'];
    const types = ['void', 'int', 'float', '__global__', '__shared__', '__m256'];
    const functions = ['_mm256_setzero_ps', '_mm256_set1_ps', '_mm256_loadu_ps', '_mm256_fmadd_ps', '_mm256_storeu_ps', '__syncthreads'];

    const parts = text.split(/(\b\w+\b|[0-9.]+\w*|[{}()[\],;+\-*\/=<>!&|#]+)/);
    return (
      <>
        {parts.map((part, pIdx) => {
          if (keywords.includes(part)) {
            return <span key={pIdx} style={{ color: 'var(--accent-cyan)', fontWeight: 'bold' }}>{part}</span>;
          }
          if (types.includes(part)) {
            return <span key={pIdx} style={{ color: 'var(--accent-emerald)' }}>{part}</span>;
          }
          if (functions.includes(part)) {
            return <span key={pIdx} style={{ color: 'var(--accent-amber)' }}>{part}</span>;
          }
          if (/^[0-9.f]+$/.test(part)) {
            return <span key={pIdx} style={{ color: 'var(--accent-rose)' }}>{part}</span>;
          }
          return <span key={pIdx}>{part}</span>;
        })}
      </>
    );
  };

  return (
    <div className="glass-panel p-8 flex flex-col gap-6" style={{ height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h4 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--text-primary)' }}>
          {snippet.title}
        </h4>
        <span
          style={{
            fontSize: '11px',
            textTransform: 'uppercase',
            backgroundColor: 'var(--bg-secondary)',
            padding: '3px 8px',
            borderRadius: '0px',
            color: 'var(--text-secondary)',
            border: '1px dashed var(--border-color)'
          }}
        >
          {snippet.lang}
        </span>
      </div>

      <div
        style={{
          backgroundColor: 'var(--bg-primary)',
          borderRadius: '0px',
          padding: '24px',
          overflowX: 'auto',
          fontSize: '13px',
          lineHeight: '1.8',
          fontFamily: 'var(--font-mono)',
          flex: 1,
          border: '1px solid var(--border-color)'
        }}
      >
        {snippet.lines.map((line, idx) => {
          const isHighlighted = line.highlight === activeHighlight;
          return (
            <div
              key={idx}
              ref={isHighlighted ? activeLineRef : null}
              style={{
                display: 'flex',
                background: isHighlighted ? 'var(--primary-glow)' : 'transparent',
                borderLeft: isHighlighted ? '3px solid var(--primary)' : '3px solid transparent',
                paddingLeft: isHighlighted ? '5px' : '8px',
                transition: 'all 0.15s ease',
                color: isHighlighted ? 'var(--text-primary)' : 'var(--text-secondary)'
              }}
            >
              <span
                style={{
                  width: '24px',
                  color: isHighlighted ? 'var(--primary)' : 'var(--text-muted)',
                  userSelect: 'none',
                  textAlign: 'right',
                  marginRight: '12px'
                }}
              >
                {idx + 1}
              </span>
              <span
                style={{
                  whiteSpace: 'pre',
                  color: isHighlighted ? 'var(--text-primary)' : undefined
                }}
              >
                {highlightCodeLine(line.text)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
