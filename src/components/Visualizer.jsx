import React, { useMemo } from 'react';
import { Play, Pause, SkipForward, SkipBack, RotateCcw } from 'lucide-react';

const MATRIX_SIZE = 8;
const BLOCK_SIZE = 4;

const generateSteps = (algo, matrixA, matrixB) => {
  const steps = [];
  
  const cVals = Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill(0));
  for (let i = 0; i < MATRIX_SIZE; i++) {
    for (let j = 0; j < MATRIX_SIZE; j++) {
      let sum = 0;
      for (let k = 0; k < MATRIX_SIZE; k++) {
        sum += matrixA[i][k] * matrixB[k][j];
      }
      cVals[i][j] = sum;
    }
  }

  if (algo === 'seq_naive') {
    let cache = [];
    let reads = 0;
    let hits = 0;
    let misses = 0;
    const accessRow = (tag) => {
      const idx = cache.indexOf(tag);
      if (idx !== -1) {
        cache.splice(idx, 1);
        cache.push(tag);
        return true;
      } else {
        if (cache.length >= 4) {
          cache.shift();
        }
        cache.push(tag);
        return false;
      }
    };
    const getCacheLines = () => {
      const lines = Array(4).fill(null).map(() => Array(8).fill(null));
      for (let lIdx = 0; lIdx < 4; lIdx++) {
        if (lIdx < cache.length) {
          const tag = cache[lIdx];
          if (tag.startsWith('A_')) {
            const r = tag.split('_')[1];
            for (let x = 0; x < 8; x++) lines[lIdx][x] = `A[${r}][${x}]`;
          } else if (tag.startsWith('B_')) {
            const r = tag.split('_')[1];
            for (let x = 0; x < 8; x++) lines[lIdx][x] = `B[${r}][${x}]`;
          }
        }
      }
      return lines;
    };
    steps.push({
      label: 'Initialize Matrix C with zeros. Sweep row-by-column sequentially.',
      codeHighlight: 'init',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads: 0,
      hits: 0,
      misses: 0,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/cpu_dbg] Initializing thread environment...',
        '[/dev/cpu_dbg] Cache L1 status: Cleared',
        '[/dev/cpu_dbg] ALU status: Idle'
      ]
    });
    let currentC = Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill(''));
    for (let i = 0; i < MATRIX_SIZE; i++) {
      for (let j = 0; j < MATRIX_SIZE; j++) {
        let cellC = JSON.parse(JSON.stringify(currentC));
        for (let k = 0; k < MATRIX_SIZE; k++) {
          reads++;
          let aHit = accessRow(`A_${i}`);
          if (aHit) hits++; else misses++;
          reads++;
          let bHit = accessRow(`B_${k}`);
          if (bHit) hits++; else misses++;
          const aVal = matrixA[i][k];
          const bVal = matrixB[k][j];
          const partial = (k === 0 ? '' : cellC[i][j] + ' + ') + `${aVal}×${bVal}`;
          cellC[i][j] = partial;
          steps.push({
            label: `Compute C[${i},${j}] step ${k+1}: Multiply A[${i},${k}] (${aVal}) and B[${k},${j}] (${bVal}).`,
            codeHighlight: 'madd',
            highlightedA: [{ r: i, c: k }],
            highlightedB: [{ r: k, c: j }],
            highlightedC: [{ r: i, c: j }],
            cState: JSON.parse(JSON.stringify(cellC)),
            reads,
            hits,
            misses,
            cacheLines: getCacheLines(),
            logs: [
              `[CPU_CORE_0] MEM_REQ: Read A[${i}][${k}]`,
              aHit ? `[CPU_CORE_0] L1_HIT: A[${i}][${k}] inside cache` : `[CPU_CORE_0] L1_MISS: Loaded row line A[${i}][0..7]`,
              `[CPU_CORE_0] MEM_REQ: Read B[${k}][${j}]`,
              bHit ? `[CPU_CORE_0] L1_HIT: B[${k}][${j}] inside cache` : `[CPU_CORE_0] L1_MISS: Stride col read B[${k}][0..7] evicts lines`
            ]
          });
        }
        currentC[i][j] = cVals[i][j];
        steps.push({
          label: `Store accumulated sum to C[${i},${j}] (${cVals[i][j]}).`,
          codeHighlight: 'store',
          highlightedA: [],
          highlightedB: [],
          highlightedC: [{ r: i, c: j }],
          cState: JSON.parse(JSON.stringify(currentC)),
          reads,
          hits,
          misses,
          cacheLines: getCacheLines(),
          logs: [
            `[CPU_CORE_0] Store register accumulator to C[${i}][${j}]`
          ]
        });
      }
    }
    steps.push({
      label: 'Sequential baseline execution finished. CPU memory stall cycles are high due to column-strided reads on B.',
      codeHighlight: 'loop_i',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: cVals,
      reads,
      hits,
      misses,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/cpu_dbg] GEMM sequential loops ended.',
        `[/dev/cpu_dbg] Total Hits: ${hits}, Total Misses: ${misses} (${((hits / (hits + misses)) * 100).toFixed(1)}% Cache efficiency).`
      ]
    });;
  } 
  
  else if (algo === 'seq_transpose') {
    let cache = [];
    let reads = 0;
    let hits = 0;
    let misses = 0;
    const accessRow = (tag) => {
      const idx = cache.indexOf(tag);
      if (idx !== -1) {
        cache.splice(idx, 1);
        cache.push(tag);
        return true;
      } else {
        if (cache.length >= 4) {
          cache.shift();
        }
        cache.push(tag);
        return false;
      }
    };
    const getCacheLines = () => {
      const lines = Array(4).fill(null).map(() => Array(8).fill(null));
      for (let lIdx = 0; lIdx < 4; lIdx++) {
        if (lIdx < cache.length) {
          const tag = cache[lIdx];
          if (tag.startsWith('B_src_')) {
            const r = tag.split('_')[2];
            for (let x = 0; x < 8; x++) lines[lIdx][x] = `B[${r}][${x}]`;
          } else if (tag.startsWith('A_')) {
            const r = tag.split('_')[1];
            for (let x = 0; x < 8; x++) lines[lIdx][x] = `A[${r}][${x}]`;
          } else if (tag.startsWith('B_T_')) {
            const r = tag.split('_')[2];
            for (let x = 0; x < 8; x++) lines[lIdx][x] = `B_T[${r}][${x}]`;
          }
        }
      }
      return lines;
    };
    steps.push({
      label: 'Transpose Matrix B to B_T before multiplying. Transposing rows of B into columns of B_T.',
      codeHighlight: 'alloc',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads: 0,
      hits: 0,
      misses: 0,
      showTranspose: true,
      showTransposePhase: true,
      transState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/cpu_dbg] Allocating contiguous memory buffer for B_T...',
        '[/dev/cpu_dbg] Target address: 0x7fffb308',
        '[/dev/cpu_dbg] Starting element-wise transpose sweeps...'
      ]
    });
    let transState = Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill(''));
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        reads++;
        if (accessRow(`B_src_${i}`)) {
          hits++;
        } else {
          misses++;
        }
        transState[j][i] = matrixB[i][j];
      }
      steps.push({
        label: `Copy row B[${i}, 0..7] to column B_T[0..7, ${i}].`,
        codeHighlight: 'trans_op',
        highlightedA: [],
        highlightedBSource: Array(8).fill(0).map((_, idx) => ({ r: i, c: idx })),
        highlightedB: Array(8).fill(0).map((_, idx) => ({ r: idx, c: i })),
        highlightedC: [],
        cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
        reads,
        hits,
        misses,
        showTranspose: true,
        showTransposePhase: true,
        transState: JSON.parse(JSON.stringify(transState)),
        cacheLines: getCacheLines(),
        logs: [
          `[CPU_CORE_0] Load row line B[${i}][0..7] -> register bank`,
          `[CPU_CORE_0] Write values to column address offsets in B_T`
        ]
      });
    }
    const fullTrans = Array(MATRIX_SIZE).fill(0).map((_, r) => Array(MATRIX_SIZE).fill(0).map((_, c) => matrixB[c][r]));
    steps.push({
      label: 'Matrix B fully transposed to B_T. Now, sweep both A and B_T row-by-row.',
      codeHighlight: 'loop_i',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads,
      hits,
      misses,
      showTranspose: true,
      showTransposePhase: false,
      transState: fullTrans,
      cacheLines: getCacheLines(),
      logs: [
        '[/dev/cpu_dbg] Transposition process completed.',
        '[/dev/cpu_dbg] Initiating row-by-row multiplication passes...'
      ]
    });
    let currentC = Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill(''));
    for (let i = 0; i < MATRIX_SIZE; i++) {
      for (let j = 0; j < MATRIX_SIZE; j++) {
        let cellC = JSON.parse(JSON.stringify(currentC));
        for (let k = 0; k < MATRIX_SIZE; k++) {
          reads++;
          let aHit = accessRow(`A_${i}`);
          if (aHit) hits++; else misses++;
          reads++;
          let bHit = accessRow(`B_T_${j}`);
          if (bHit) hits++; else misses++;
          const aVal = matrixA[i][k];
          const bVal = fullTrans[j][k];
          const partial = (k === 0 ? '' : cellC[i][j] + ' + ') + `${aVal}×${bVal}`;
          cellC[i][j] = partial;
          steps.push({
            label: `Compute C[${i},${j}] step ${k+1}: Multiply A[${i},${k}] (${aVal}) and B_T[${j},${k}] (${bVal}).`,
            codeHighlight: 'madd',
            highlightedA: [{ r: i, c: k }],
            highlightedB: [{ r: j, c: k }],
            highlightedC: [{ r: i, c: j }],
            cState: JSON.parse(JSON.stringify(cellC)),
            reads,
            hits,
            misses,
            showTranspose: true,
            showTransposePhase: false,
            transState: fullTrans,
            cacheLines: getCacheLines(),
            logs: [
              `[CPU_CORE_0] MEM_REQ: Read A[${i}][${k}]`,
              aHit ? `[CPU_CORE_0] L1_HIT: A[${i}][${k}] in L1 Cache` : `[CPU_CORE_0] L1_MISS: Loaded row line A[${i}][0..7]`,
              `[CPU_CORE_0] MEM_REQ: Read B_T[${j}][${k}]`,
              bHit ? `[CPU_CORE_0] L1_HIT: B_T[${j}][${k}] in L1 Cache` : `[CPU_CORE_0] L1_MISS: Loaded row line B_T[${j}][0..7]`
            ]
          });
        }
        currentC[i][j] = cVals[i][j];
        steps.push({
          label: `Store accumulated sum to C[${i},${j}] (${cVals[i][j]}).`,
          codeHighlight: 'store',
          highlightedA: [],
          highlightedB: [],
          highlightedC: [{ r: i, c: j }],
          cState: JSON.parse(JSON.stringify(currentC)),
          reads,
          hits,
          misses,
          showTranspose: true,
          showTransposePhase: false,
          transState: fullTrans,
          cacheLines: getCacheLines(),
          logs: [
            `[CPU_CORE_0] Store register accumulator to C[${i}][${j}]`
          ]
        });
      }
    }
    steps.push({
      label: 'Transposed sequential multiplication finished. Spatial cache locality utilized successfully.',
      codeHighlight: 'cleanup',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: cVals,
      reads,
      hits,
      misses,
      showTranspose: false,
      showTransposePhase: false,
      transState: null,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/cpu_dbg] GEMM transposed loop finished.',
        `[/dev/cpu_dbg] Total Hits: ${hits}, Total Misses: ${misses} (${((hits / (hits + misses)) * 100).toFixed(1)}% Cache efficiency).`,
        '[/dev/cpu_dbg] Transpose buffer deallocated. Context closed.'
      ]
    });
  } 
  
  else if (algo === 'cpu_tiled') {
    steps.push({
      label: 'Matrix partitioned into 4x4 Blocks to guarantee all tile rows fit into CPU L1/L2 caches.',
      codeHighlight: 'tile_j',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads: 0,
      hits: 0,
      misses: 0,
      showTiles: true,
      tile_sj: 0,
      tile_sk: 0,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/cpu_dbg] Partitioning matrix layers into 4x4 sub-matrices...',
        '[/dev/cpu_dbg] Setting block pointer loops...'
      ]
    });
    let currentC = Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill(''));
    let reads = 0;
    let hits = 0;
    let misses = 0;
    for (let sj = 0; sj < MATRIX_SIZE; sj += BLOCK_SIZE) {
      for (let sk = 0; sk < MATRIX_SIZE; sk += BLOCK_SIZE) {
        const blockA = [];
        const blockB = [];
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            blockA.push({ r: r, c: sk + c });
            blockB.push({ r: sk + r, c: sj + c });
          }
        }
        reads += 32;
        misses += 8;
        hits += 24;
        const cLines = Array(4).fill(null).map(() => Array(8).fill(null));
        for (let x = 0; x < 4; x++) {
          cLines[0][x] = `A[0][${sk + x}]`;
          cLines[1][x] = `B[${sk + x}][${sj}]`;
        }
        steps.push({
          label: `Load block tiles: A[0..3, ${sk}..${sk+3}] and B[${sk}..${sk+3}, ${sj}..${sj+3}] into CPU Cache.`,
          codeHighlight: 'tile_k',
          highlightedA: blockA,
          highlightedB: blockB,
          highlightedC: [],
          cState: JSON.parse(JSON.stringify(currentC)),
          reads,
          hits,
          misses,
          showTiles: true,
          tile_sj: sj,
          tile_sk: sk,
          cacheLines: cLines,
          logs: [
            `[CPU_CORE_0] Load block tile combinations: sj=${sj}, sk=${sk}`,
            `[CPU_CORE_0] Sub-matrix tiles pulled into fast L1 Cache`
          ]
        });
        for (let i = 0; i < MATRIX_SIZE; i++) {
          for (let j = sj; j < sj + 4; j++) {
            let cellC = JSON.parse(JSON.stringify(currentC));
            let isNewRow = i >= 4;
            for (let k = sk; k < sk + 4; k++) {
              reads += 2;
              if (isNewRow && k === sk && j === sj) {
                misses += 1;
                hits += 1;
              } else {
                hits += 2;
              }
              const aVal = matrixA[i][k];
              const bVal = matrixB[k][j];
              const partial = (k === sk && sk === 0 ? '' : cellC[i][j] === '' ? '' : cellC[i][j] + ' + ') + `${aVal}×${bVal}`;
              cellC[i][j] = partial;
              const activeLines = Array(4).fill(null).map(() => Array(8).fill(null));
              for (let x = 0; x < 4; x++) {
                activeLines[0][x] = `A[${i}][${sk + x}]`;
                activeLines[1][x] = `B[${sk + x}][${j}]`;
              }
              steps.push({
                label: `Compute C[${i},${j}] partial: Multiply cached A[${i},${k}] (${aVal}) and B[${k},${j}] (${bVal}).`,
                codeHighlight: 'madd',
                highlightedA: [{ r: i, c: k }],
                highlightedB: [{ r: k, c: j }],
                highlightedC: [{ r: i, c: j }],
                cState: JSON.parse(JSON.stringify(cellC)),
                reads,
                hits,
                misses,
                showTiles: true,
                tile_sj: sj,
                tile_sk: sk,
                cacheLines: activeLines,
                logs: [
                  `[CPU_CORE_0] L1_HIT: Read A[${i}][${k}] from cached tile`,
                  `[CPU_CORE_0] L1_HIT: Read B[${k}][${j}] from cached tile`,
                  `[ALU_0] FMA: ${aVal * bVal}`
                ]
              });
            }
            let cellSum = 0;
            for (let k = sk; k < sk + 4; k++) {
              cellSum += matrixA[i][k] * matrixB[k][j];
            }
            if (sk === 0) {
              currentC[i][j] = cellSum;
            } else {
              currentC[i][j] = cVals[i][j];
            }
            steps.push({
              label: `Store accumulated block sum for C[${i},${j}].`,
              codeHighlight: 'store',
              highlightedA: [],
              highlightedB: [],
              highlightedC: [{ r: i, c: j }],
              cState: JSON.parse(JSON.stringify(currentC)),
              reads,
              hits,
              misses,
              showTiles: true,
              tile_sj: sj,
              tile_sk: sk,
              cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
              logs: [
                `[CPU_CORE_0] Store register block sum to C[${i}][${j}]`
              ]
            });
          }
        }
      }
    }
    steps.push({
      label: 'Tiled computation completed. Sub-matrix blocking yields high hit rates and minimizes DRAM reads.',
      codeHighlight: 'store',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: cVals,
      reads,
      hits,
      misses,
      showTiles: true,
      tile_sj: 4,
      tile_sk: 4,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/cpu_dbg] Tiled cache blocked GEMM terminated.',
        `[/dev/cpu_dbg] Total Hits: ${hits}, Total Misses: ${misses} (${((hits / (hits + misses)) * 100).toFixed(1)}% Cache efficiency).`,
        '[/dev/cpu_dbg] DRAM access pressure minimized by block size factor of 4. Caching cores optimized.'
      ]
    });
  } 
  
  else if (algo === 'simd_vector') {
    steps.push({
      label: 'SIMD Vectorization processes 8 elements in parallel. Initialize 256-bit vector accumulator (ymm0) to zeros.',
      codeHighlight: 'init_v',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads: 0,
      hits: 0,
      misses: 0,
      showSIMD: true,
      simdState: {
        ymm_A: 'Empty',
        ymm_B: 'Empty',
        ymm_C: '[0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]'
      },
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/cpu_dbg] Initializing SIMD AVX registers...',
        '[/dev/cpu_dbg] ymm0 register cleared.'
      ]
    });

    let currentC = Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill(''));
    let reads = 0;
    let hits = 0;
    let misses = 0;

    for (let rowIdx = 0; rowIdx < MATRIX_SIZE; rowIdx++) {
      let accVec = Array(8).fill(0);
      for (let k = 0; k < 8; k++) {
        reads += 9; 
        const aScalar = matrixA[rowIdx][k];
        const bRow = matrixB[k].slice(0, 8);
        
        if (k === 0) {
          misses += 8;
        } else {
          hits += 8;
        }

        const cLines = Array(4).fill(null).map(() => Array(8).fill(null));
        for (let x = 0; x < 8; x++) {
          cLines[0][x] = `B[${k}][${x}]`;
        }
        cLines[1][0] = `A[${rowIdx}][${k}]`;

        steps.push({
          label: `Row ${rowIdx}, Step ${k+1}: Broadcast A[${rowIdx},${k}] (${aScalar}) across 8 slots of AVX register ymm1.`,
          codeHighlight: 'broadcast',
          highlightedA: [{ r: rowIdx, c: k }],
          highlightedB: [],
          highlightedC: [],
          cState: JSON.parse(JSON.stringify(currentC)),
          reads,
          hits,
          misses,
          showSIMD: true,
          simdState: {
            ymm_A: `[${Array(8).fill(aScalar).map(v => v.toFixed(1)).join(', ')}]`,
            ymm_B: 'Empty',
            ymm_C: `[${accVec.map(v => v.toFixed(1)).join(', ')}]`
          },
          cacheLines: cLines,
          logs: [
            `[AVX_UNIT] Broadcast scalar A[${rowIdx}][${k}] to ymm1`,
            `[AVX_UNIT] Load vector B[${k}][0..7] to ymm2`
          ]
        });

        for (let x = 0; x < 8; x++) {
          accVec[x] += aScalar * bRow[x];
        }

        steps.push({
          label: `Row ${rowIdx}, Step ${k+1}: Execute Fused Multiply-Add (FMA): ymm0 += ymm1 * ymm2.`,
          codeHighlight: 'fma',
          highlightedA: [{ r: rowIdx, c: k }],
          highlightedB: Array(8).fill(0).map((_, c) => ({ r: k, c })),
          highlightedC: Array(8).fill(0).map((_, c) => ({ r: rowIdx, c })),
          cState: JSON.parse(JSON.stringify(currentC)),
          reads,
          hits,
          misses,
          showSIMD: true,
          simdState: {
            ymm_A: `[${Array(8).fill(aScalar).map(v => v.toFixed(1)).join(', ')}]`,
            ymm_B: `[${bRow.map(v => v.toFixed(1)).join(', ')}]`,
            ymm_C: `[${accVec.map(v => v.toFixed(1)).join(', ')}]`
          },
          cacheLines: cLines,
          logs: [
            `[AVX_UNIT] INSTRUCTION: vfmadd231ps ymm0, ymm1, ymm2`,
            `[AVX_UNIT] Completed 8 parallel multiply-adds in 1 cycle`
          ]
        });
      }

      currentC[rowIdx] = cVals[rowIdx];
      steps.push({
        label: `Store computed vector register ymm0 directly into output matrix row C[${rowIdx}, 0..7].`,
        codeHighlight: 'store_v',
        highlightedA: [],
        highlightedB: [],
        highlightedC: Array(8).fill(0).map((_, c) => ({ r: rowIdx, c })),
        cState: JSON.parse(JSON.stringify(currentC)),
        reads: reads + 8,
        hits: hits + 8,
        misses,
        showSIMD: true,
        simdState: {
          ymm_A: 'Cleared',
          ymm_B: 'Cleared',
          ymm_C: 'Stored'
        },
        cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
        logs: [
          `[AVX_UNIT] Vector store ymm0 registers into C[${rowIdx}][0..7]`,
          `[CPU_CORE_0] Contiguous memory block written successfully`
        ]
      });
    }

    steps.push({
      label: 'SIMD execution completed. Single Instruction Multiple Data vectorization boosts operational speed by 8x.',
      codeHighlight: 'store_v',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: cVals,
      reads: reads + 8,
      hits: hits + 8,
      misses,
      showSIMD: false,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/cpu_dbg] SIMD execution finished.',
        '[/dev/cpu_dbg] 8x throughput scale achieved with AVX2 instruction pipelines.'
      ]
    });
  } 
  
  else if (algo === 'cuda_naive') {
    steps.push({
      label: 'PCIe Bus Transfer: Copying input matrices A and B from Host DRAM to Device HBM memory over PCIe...',
      codeHighlight: 'bounds',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads: 0,
      hits: 0,
      misses: 0,
      showPCIeCopy: true,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[PCIe] Initiating DMA Host-to-Device (h2d) copy transactions...',
        '[PCIe] Copying Matrix A (64 floats) to DRAM offset 0x7f0000',
        '[PCIe] Copying Matrix B (64 floats) to DRAM offset 0x7f2000',
        '[PCIe] PCIe lanes active. Host transfer complete.'
      ]
    });

    steps.push({
      label: 'CUDA GPU Core: Spawns 64 threads in parallel (1 thread per output cell).',
      codeHighlight: 'bounds',
      highlightedA: [],
      highlightedB: [],
      highlightedC: Array(64).fill(0).map((_, i) => ({ r: Math.floor(i/8), c: i%8 })),
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads: 0,
      hits: 0,
      misses: 0,
      showCUDAThreads: true,
      cudaActiveThread: null,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/gpu_dbg] Allocating GPU global threads...',
        '[/dev/gpu_dbg] Grid launch config: Block(8,8) -> 64 threads spawned concurrently',
        '[/dev/gpu_dbg] Thread registers ready.'
      ]
    });

    let currentC = Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill(''));
    for (let k = 0; k < 8; k++) {
      for (let r = 0; r < MATRIX_SIZE; r++) {
        for (let c = 0; c < MATRIX_SIZE; c++) {
          currentC[r][c] = (k === 0 ? '' : currentC[r][c] + ' + ') + `${matrixA[r][k]}×${matrixB[k][c]}`;
        }
      }

      steps.push({
        label: `Parallel Step k=${k}: All 64 threads simultaneously accumulate A[row, k=${k}] * B[k=${k}, col].`,
        codeHighlight: 'madd',
        highlightedA: Array(64).fill(0).map((_, i) => ({ r: Math.floor(i/8), c: k })),
        highlightedB: Array(64).fill(0).map((_, i) => ({ r: k, c: i%8 })),
        highlightedC: Array(64).fill(0).map((_, i) => ({ r: Math.floor(i/8), c: i%8 })),
        cState: JSON.parse(JSON.stringify(currentC)),
        reads: (k + 1) * 128,
        hits: 0,
        misses: (k + 1) * 128,
        showCUDAThreads: true,
        cudaActiveThread: null,
        cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
        logs: [
          `[GPU_WARP_0] Step k=${k}: Fetching A[0..7][${k}] and B[${k}][0..7]`,
          `[GPU_MEM_CTRL] DRAM READS: High-bandwidth global memory bus saturated.`
        ]
      });
    }

    steps.push({
      label: 'Threads run 8 loop iterations. Highly parallel but uncoalesced memory calls saturate HBM bandwidth.',
      codeHighlight: 'store',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: cVals,
      reads: 1024,
      hits: 0,
      misses: 1024,
      showCUDAThreads: false,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/gpu_dbg] Loop sweeps finished across grid array.',
        '[/dev/gpu_dbg] Thread registers written to global address offsets C.',
        '[/dev/gpu_dbg] Performance bound by memory bandwidth latency (1500 GFLOPS limit).'
      ]
    });
  } 
  
  else if (algo === 'cuda_tiled') {
    steps.push({
      label: 'PCIe Bus Transfer: Copying input matrices A and B from Host DRAM to Device HBM memory over PCIe...',
      codeHighlight: 'shmem_decl',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads: 0,
      hits: 0,
      misses: 0,
      showPCIeCopy: true,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[PCIe] Initiating DMA Host-to-Device (h2d) copy transactions...',
        '[PCIe] Copying Matrix A (64 floats) to DRAM offset 0x7f0000',
        '[PCIe] Copying Matrix B (64 floats) to DRAM offset 0x7f2000',
        '[PCIe] VRAM copy complete. HBM global registers populated.'
      ]
    });

    steps.push({
      label: 'CUDA Tiled: Threads are grouped into 4x4 blocks. Each block allocates fast shared SRAM memory (s_A, s_B).',
      codeHighlight: 'shmem_decl',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill('')),
      reads: 0,
      hits: 0,
      misses: 0,
      showCUDAShared: true,
      shmem_A: Array(BLOCK_SIZE).fill(0).map(() => Array(BLOCK_SIZE).fill('')),
      shmem_B: Array(BLOCK_SIZE).fill(0).map(() => Array(BLOCK_SIZE).fill('')),
      activeBlock: { r: 0, c: 0 },
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/gpu_dbg] Initiating CUDA Shared Memory tiled kernel...',
        '[/dev/gpu_dbg] Allocating s_A [4][4] and s_B [4][4] in SM Shared SRAM',
        '[/dev/gpu_dbg] Allocations mapped to fast local banks'
      ]
    });

    let currentC = Array(MATRIX_SIZE).fill(0).map(() => Array(MATRIX_SIZE).fill(''));
    let reads = 0;
    let hits = 0;
    let misses = 0;

    const blockLayouts = [
      { br: 0, bc: 0 },
      { br: 0, bc: 4 },
      { br: 4, bc: 0 },
      { br: 4, bc: 4 }
    ];

    blockLayouts.forEach((block, bIdx) => {
      const sh_A_0 = Array(BLOCK_SIZE).fill(0).map(() => Array(BLOCK_SIZE).fill(''));
      const sh_B_0 = Array(BLOCK_SIZE).fill(0).map(() => Array(BLOCK_SIZE).fill(''));
      const blockA_coords_0 = [];
      const blockB_coords_0 = [];

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          blockA_coords_0.push({ r: block.br + r, c: c });
          blockB_coords_0.push({ r: r, c: block.bc + c });
          sh_A_0[r][c] = matrixA[block.br + r][c];
          sh_B_0[r][c] = matrixB[r][block.bc + c];
        }
      }

      reads += 32;
      misses += 32;

      steps.push({
        label: `Block(${block.br/4},${block.bc/4}) cooperative load: Threads load sub-tile A(0) and B(0) from global HBM to Shared Memory.`,
        codeHighlight: 'load_shmem',
        highlightedA: blockA_coords_0,
        highlightedB: blockB_coords_0,
        highlightedC: [],
        cState: JSON.parse(JSON.stringify(currentC)),
        reads,
        hits,
        misses,
        showCUDAShared: true,
        shmem_A: sh_A_0,
        shmem_B: sh_B_0,
        activeBlock: { r: block.br/4, c: block.bc/4 },
        cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
        logs: [
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Cooperative Load phase 1 starting...`,
          `[GPU_MEM_CTRL] COALESCED: Converted 32 DRAM fetches into 2 transactions.`
        ]
      });

      steps.push({
        label: `Call __syncthreads() to ensure all block threads have loaded the sub-tile.`,
        codeHighlight: 'sync1',
        highlightedA: [],
        highlightedB: [],
        highlightedC: [],
        cState: JSON.parse(JSON.stringify(currentC)),
        reads,
        hits,
        misses,
        showCUDAShared: true,
        shmem_A: sh_A_0,
        shmem_B: sh_B_0,
        activeBlock: { r: block.br/4, c: block.bc/4 },
        isSynced: true,
        cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
        logs: [
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Call: __syncthreads() barrier`,
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Sync barrier cleared. SRAM block ready.`
        ]
      });

      let cellC = JSON.parse(JSON.stringify(currentC));
      for (let k = 0; k < 4; k++) {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const aVal = sh_A_0[r][k];
            const bVal = sh_B_0[k][c];
            cellC[block.br + r][block.bc + c] = (k === 0 ? '' : cellC[block.br + r][block.bc + c] + ' + ') + `${aVal}×${bVal}`;
            hits += 2;
          }
        }
        steps.push({
          label: `Block(${block.br/4},${block.bc/4}) - Step k=${k}: Multiply shared memory elements in parallel.`,
          codeHighlight: 'madd',
          highlightedA: Array(4).fill(0).map((_, r) => ({ r: block.br + r, c: k })),
          highlightedB: Array(4).fill(0).map((_, c) => ({ r: k, c: block.bc + c })),
          highlightedC: Array(16).fill(0).map((_, idx) => ({ r: block.br + Math.floor(idx/4), c: block.bc + idx%4 })),
          cState: JSON.parse(JSON.stringify(cellC)),
          reads,
          hits,
          misses,
          showCUDAShared: true,
          shmem_A: sh_A_0,
          shmem_B: sh_B_0,
          activeBlock: { r: block.br/4, c: block.bc/4 },
          cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
          logs: [
            `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Loop k=${k}: Accessing s_A[0..3][${k}] and s_B[${k}][0..3] from Shared Memory`,
            `[GPU_BLOCK_${block.br/4}_${block.bc/4}] 16 parallel threads computing Fused Multiply-Add`
          ]
        });
      }

      const sh_A_1 = Array(BLOCK_SIZE).fill(0).map(() => Array(BLOCK_SIZE).fill(''));
      const sh_B_1 = Array(BLOCK_SIZE).fill(0).map(() => Array(BLOCK_SIZE).fill(''));
      const blockA_coords_1 = [];
      const blockB_coords_1 = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          blockA_coords_1.push({ r: block.br + r, c: c + 4 });
          blockB_coords_1.push({ r: r + 4, c: block.bc + c });
          sh_A_1[r][c] = matrixA[block.br + r][c + 4];
          sh_B_1[r][c] = matrixB[r + 4][block.bc + c];
        }
      }

      reads += 32;
      misses += 32;

      steps.push({
        label: `Cooperative Load Phase 2: Load sub-tile A(1) and B(1) from DRAM into Shared Memory.`,
        codeHighlight: 'load_shmem',
        highlightedA: blockA_coords_1,
        highlightedB: blockB_coords_1,
        highlightedC: [],
        cState: JSON.parse(JSON.stringify(cellC)),
        reads,
        hits,
        misses,
        showCUDAShared: true,
        shmem_A: sh_A_1,
        shmem_B: sh_B_1,
        activeBlock: { r: block.br/4, c: block.bc/4 },
        cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
        logs: [
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Cooperative Load phase 2 active: m = 1`,
          `[GPU_MEM_CTRL] DRAM READS: High-bandwidth HBM coalesced transfer executed.`
        ]
      });

      steps.push({
        label: `Call __syncthreads() to ensure final sub-tiles are loaded.`,
        codeHighlight: 'sync1',
        highlightedA: [],
        highlightedB: [],
        highlightedC: [],
        cState: JSON.parse(JSON.stringify(cellC)),
        reads,
        hits,
        misses,
        showCUDAShared: true,
        shmem_A: sh_A_1,
        shmem_B: sh_B_1,
        activeBlock: { r: block.br/4, c: block.bc/4 },
        isSynced: true,
        cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
        logs: [
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Call: __syncthreads() barrier`,
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Final accumulations ready.`
        ]
      });

      for (let k = 0; k < 4; k++) {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const aVal = sh_A_1[r][k];
            const bVal = sh_B_1[k][c];
            cellC[block.br + r][block.bc + c] = cellC[block.br + r][block.bc + c] + ' + ' + `${aVal}×${bVal}`;
            hits += 2;
          }
        }
        steps.push({
          label: `Block(${block.br/4},${block.bc/4}) - Step k=${k+4}: Multiply shared memory elements in parallel.`,
          codeHighlight: 'madd',
          highlightedA: Array(4).fill(0).map((_, r) => ({ r: block.br + r, c: k + 4 })),
          highlightedB: Array(4).fill(0).map((_, c) => ({ r: k + 4, c: block.bc + c })),
          highlightedC: Array(16).fill(0).map((_, idx) => ({ r: block.br + Math.floor(idx/4), c: block.bc + idx%4 })),
          cState: JSON.parse(JSON.stringify(cellC)),
          reads,
          hits,
          misses,
          showCUDAShared: true,
          shmem_A: sh_A_1,
          shmem_B: sh_B_1,
          activeBlock: { r: block.br/4, c: block.bc/4 },
          cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
          logs: [
            `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Loop k=${k+4}: Accessing s_A[0..3][${k}] and s_B[${k}][0..3] from Shared Memory`,
            `[GPU_BLOCK_${block.br/4}_${block.bc/4}] 16 parallel threads computing Fused Multiply-Add`
          ]
        });
      }

      steps.push({
        label: `Call __syncthreads() again. Complete final accumulation.`,
        codeHighlight: 'sync2',
        highlightedA: [],
        highlightedB: [],
        highlightedC: [],
        cState: JSON.parse(JSON.stringify(cellC)),
        reads,
        hits,
        misses,
        showCUDAShared: true,
        shmem_A: sh_A_1,
        shmem_B: sh_B_1,
        activeBlock: { r: block.br/4, c: block.bc/4 },
        isSynced: true,
        cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
        logs: [
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Call: __syncthreads() barrier`,
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Final accumulations ready.`
        ]
      });

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          currentC[block.br + r][block.bc + c] = cVals[block.br + r][block.bc + c];
        }
      }

      steps.push({
        label: `Write Block(${block.br/4},${block.bc/4}) outputs to Matrix C in Global DRAM memory.`,
        codeHighlight: 'store',
        highlightedA: [],
        highlightedB: [],
        highlightedC: Array(16).fill(0).map((_, idx) => ({ r: block.br + Math.floor(idx/4), c: block.bc + idx%4 })),
        cState: JSON.parse(JSON.stringify(currentC)),
        reads,
        hits,
        misses,
        showCUDAShared: true,
        shmem_A: sh_A_1,
        shmem_B: sh_B_1,
        activeBlock: { r: block.br/4, c: block.bc/4 },
        cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
        logs: [
          `[GPU_BLOCK_${block.br/4}_${block.bc/4}] Writing thread register accumulators to DRAM C...`,
          `[GPU_MEM_CTRL] COALESCED WRITE: Converted 16 element writes into single transaction.`
        ]
      });
    });

    steps.push({
      label: 'CUDA Tiled execution completed. DRAM requests minimized by block reuse, unlocking full GPU throughput.',
      codeHighlight: 'store',
      highlightedA: [],
      highlightedB: [],
      highlightedC: [],
      cState: cVals,
      reads,
      hits,
      misses,
      showCUDAShared: false,
      cacheLines: Array(4).fill(null).map(() => Array(8).fill(null)),
      logs: [
        '[/dev/gpu_dbg] Tiled Shared memory GEMM execution terminated.',
        `[/dev/gpu_dbg] Cache Hit rate: ${((hits / (hits + misses)) * 100).toFixed(1)}%`,
        '[/dev/gpu_dbg] DRAM access pressure minimized by block size factor of 4. Peak compute GFLOPS reached.'
      ]
    });
  }

  return steps;
};

export default function Visualizer({
  algorithmId,
  stepIndex,
  setStepIndex,
  isPlaying,
  setIsPlaying,
  speed,
  activeHighlight,
  setActiveHighlight,
  matrixA,
  matrixB,
  randomizeMatrices,
  setTotalSteps
}) {
  const steps = useMemo(() => generateSteps(algorithmId, matrixA, matrixB), [algorithmId, matrixA, matrixB]);
  const currentStep = steps[stepIndex] || steps[0];

  const containerRef = React.useRef(null);
  const cellRefs = React.useRef({});
  const [linePaths, setLinePaths] = React.useState([]);
  const [latencyPenalty, setLatencyPenalty] = React.useState(15);

  const getThreadState = (r, c) => {
    if (algorithmId === 'cuda_naive') {
      if (currentStep.codeHighlight === 'store') return 'completed';
      return 'active';
    }
    if (algorithmId === 'cuda_tiled') {
      const activeBlock = currentStep.activeBlock;
      if (!activeBlock) return 'inactive';
      const blockRow = Math.floor(r / 4);
      const blockCol = Math.floor(c / 4);
      const currentBlockRow = activeBlock.r;
      const currentBlockCol = activeBlock.c;
      if (blockRow === currentBlockRow && blockCol === currentBlockCol) {
        return 'active';
      }
      const currentIdx = currentBlockRow * 2 + currentBlockCol;
      const cellIdx = blockRow * 2 + blockCol;
      if (cellIdx < currentIdx) {
        return 'completed';
      }
      return 'inactive';
    }
    return 'inactive';
  };

  const prevStep = stepIndex > 0 ? steps[stepIndex - 1] : null;
  const isEvicted = (l, e) => {
    if (!prevStep) return false;
    const prevVal = prevStep.cacheLines?.[l]?.[e];
    const currVal = currentStep.cacheLines?.[l]?.[e];
    return prevVal !== null && currVal === null;
  };

  React.useLayoutEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const activeA = currentStep?.highlightedA?.[0];
    const activeB = currentStep?.highlightedB?.[0] || currentStep?.highlightedBSource?.[0];
    const activeC = currentStep?.highlightedC?.[0];

    if (!activeA || !activeB || !activeC || currentStep?.highlightedC?.length > 1) {
      setLinePaths([]);
      return;
    }

    const nameB = currentStep.highlightedBSource ? 'B_src' : 'B';
    const keyA = `A-${activeA.r}-${activeA.c}`;
    const keyB = `${nameB}-${activeB.r}-${activeB.c}`;
    const keyC = `C-${activeC.r}-${activeC.c}`;

    const elA = cellRefs.current[keyA];
    const elB = cellRefs.current[keyB];
    const elC = cellRefs.current[keyC];

    if (!elA || !elB || !elC) {
      setLinePaths([]);
      return;
    }

    const rectParent = parent.getBoundingClientRect();
    const rectA = elA.getBoundingClientRect();
    const rectB = elB.getBoundingClientRect();
    const rectC = elC.getBoundingClientRect();

    const xA = rectA.left - rectParent.left + rectA.width / 2;
    const yA = rectA.top - rectParent.top + rectA.height / 2;

    const xB = rectB.left - rectParent.left + rectB.width / 2;
    const yB = rectB.top - rectParent.top + rectB.height / 2;

    const xC = rectC.left - rectParent.left + rectC.width / 2;
    const yC = rectC.top - rectParent.top + rectC.height / 2;

    const controlXA = (xA + xC) / 2 - 40;
    const controlYA = (yA + yC) / 2;
    const pathA = `M ${xA} ${yA} Q ${controlXA} ${controlYA} ${xC} ${yC}`;

    const controlXB = (xB + xC) / 2 + 40;
    const controlYB = (yB + yC) / 2;
    const pathB = `M ${xB} ${yB} Q ${controlXB} ${controlYB} ${xC} ${yC}`;

    setLinePaths([
      { d: pathA, color: '#06b6d4' },
      { d: pathB, color: '#ffb300' }
    ]);
  }, [stepIndex, currentStep]);



  React.useEffect(() => {
    if (setTotalSteps) {
      setTotalSteps(steps.length);
    }
  }, [steps.length, setTotalSteps]);

  React.useEffect(() => {
    if (currentStep) {
      setActiveHighlight(currentStep.codeHighlight);
    }
  }, [stepIndex, currentStep, setActiveHighlight]);

  React.useEffect(() => {
    setStepIndex(0);
  }, [algorithmId, setStepIndex]);

  React.useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setStepIndex(prev => {
        if (prev < steps.length - 1) {
          return prev + 1;
        }
        setIsPlaying(false);
        return prev;
      });
    }, speed);
    return () => clearInterval(interval);
  }, [isPlaying, steps.length, speed, setIsPlaying, setStepIndex]);

  const isHighlighted = (matrix, r, c) => {
    if (matrix === 'A') {
      return currentStep.highlightedA?.some(coord => coord.r === r && coord.c === c);
    }
    if (matrix === 'B') {
      return currentStep.highlightedB?.some(coord => coord.r === r && coord.c === c);
    }
    if (matrix === 'B_src') {
      return currentStep.highlightedBSource?.some(coord => coord.r === r && coord.c === c);
    }
    if (matrix === 'C') {
      return currentStep.highlightedC?.some(coord => coord.r === r && coord.c === c);
    }
    return false;
  };

  const getTileBorderClass = (r, c) => {
    let classes = '';
    if (currentStep.showTiles || currentStep.showCUDAShared) {
      if (r === BLOCK_SIZE - 1) classes += ' border-b-2';
      if (c === BLOCK_SIZE - 1) classes += ' border-r-2';
    }
    return classes;
  };

  const renderMatrix = (matrixName, data, highlighterName) => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
        <div style={{ fontWeight: 'bold', color: 'var(--text-secondary)', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Matrix {matrixName}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${MATRIX_SIZE}, 24px)`,
            gap: '2px',
            backgroundColor: 'var(--bg-secondary)',
            padding: '3px',
            borderRadius: '0px',
            border: '1px solid var(--border-color)'
          }}
        >
          {data.map((row, r) =>
            row.map((val, c) => {
              const active = isHighlighted(highlighterName, r, c);
              const customBorder = getTileBorderClass(r, c);

              let cellBg = 'var(--bg-primary)';
              let borderCol = 'var(--border-glow)';
              let textCol = 'var(--text-primary)';

              if (active) {
                if (highlighterName === 'A') {
                  cellBg = 'rgba(6, 182, 212, 0.25)';
                  borderCol = '#06b6d4';
                  textCol = '#fff';
                } else if (highlighterName === 'B' || highlighterName === 'B_src') {
                  cellBg = 'rgba(255, 179, 0, 0.25)';
                  borderCol = '#ffb300';
                  textCol = '#fff';
                } else if (highlighterName === 'C') {
                  cellBg = 'rgba(16, 185, 129, 0.25)';
                  borderCol = '#10b981';
                  textCol = '#fff';
                }
              }

              if (currentStep.showTranspose && highlighterName === 'B' && !active) {
                cellBg = 'rgba(244, 63, 94, 0.1)';
                borderCol = 'rgba(244, 63, 94, 0.3)';
              }

              if (!active && currentStep.showTiles && currentStep.tile_sj !== undefined && currentStep.tile_sk !== undefined) {
                if (highlighterName === 'A' && c >= currentStep.tile_sk && c < currentStep.tile_sk + 4) {
                  cellBg = 'rgba(6, 182, 212, 0.08)';
                  borderCol = 'rgba(6, 182, 212, 0.2)';
                } else if (highlighterName === 'B' && r >= currentStep.tile_sk && r < currentStep.tile_sk + 4 && c >= currentStep.tile_sj && c < currentStep.tile_sj + 4) {
                  cellBg = 'rgba(255, 179, 0, 0.08)';
                  borderCol = 'rgba(255, 179, 0, 0.2)';
                } else if (highlighterName === 'C' && c >= currentStep.tile_sj && c < currentStep.tile_sj + 4) {
                  cellBg = 'rgba(16, 185, 129, 0.06)';
                  borderCol = 'rgba(16, 185, 129, 0.15)';
                }
              }

              const cellClasses = `grid-cell ${customBorder} ${
                highlighterName === 'C' && active ? 'cell-glow-update glint-effect' : ''
              }`;

              return (
                <div
                  key={`${r}-${c}`}
                  ref={el => { cellRefs.current[`${highlighterName}-${r}-${c}`] = el; }}
                  className={cellClasses}
                  style={{
                    position: 'relative',
                    width: '24px',
                    height: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: cellBg,
                    border: `1px solid ${borderCol}`,
                    borderRadius: '0px',
                    fontSize: '10px',
                    color: textCol,
                    fontWeight: active ? '700' : '400',
                    transition: 'all 0.15s ease',
                    boxShadow: active ? '0 0 8px rgba(255,255,255,0.1)' : 'none',
                    borderBottom: customBorder.includes('border-b-2') ? '2px solid var(--border-color)' : undefined,
                    borderRight: customBorder.includes('border-r-2') ? '2px solid var(--border-color)' : undefined
                  }}
                  title={`[${r},${c}]: ${val}`}
                >
                  {typeof val === 'number' ? val : val !== '' ? '...' : ''}
                  <span style={{ position: 'absolute', bottom: '0px', right: '1px', fontSize: '5px', color: 'var(--text-muted)', opacity: 0.35, pointerEvents: 'none', userSelect: 'none' }}>
                    {r}{c}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  const hasCacheValues = currentStep.cacheLines?.some(line => line.some(el => el !== null));

  return (
    <div ref={containerRef} className="glass-panel p-6 flex flex-col gap-5" style={{ position: 'relative' }}>
      <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }}>
        <defs>
          <filter id="laser-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {linePaths.map((p, pIdx) => (
          <React.Fragment key={pIdx}>
            <path
              d={p.d}
              fill="none"
              stroke={p.color}
              strokeWidth="5"
              filter="url(#laser-glow)"
              style={{
                opacity: 0.35,
                transition: 'all 0.2s ease'
              }}
            />
            <path
              d={p.d}
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeDasharray="5 5"
              style={{
                animation: 'dash 1s linear infinite',
                opacity: 0.95
              }}
            />
          </React.Fragment>
        ))}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '24px' }}>
        <div style={{ flex: 1, minWidth: '300px' }}>
          <h3 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)' }}>[ SYS_EXECUTION_CANVAS ]</h3>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '6px', minHeight: '44px', lineHeight: '1.6' }}>
            {currentStep.label}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '130px', marginRight: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
              <span>DRAM_LATENCY:</span>
              <span style={{ color: 'var(--accent-rose)', fontWeight: 'bold' }}>{latencyPenalty} CLK</span>
            </div>
            <input
              type="range"
              min="5"
              max="100"
              step="5"
              value={latencyPenalty}
              onChange={(e) => setLatencyPenalty(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-rose)', cursor: 'pointer', height: '4px' }}
            />
          </div>

          <button
            className="sec-btn"
            onClick={randomizeMatrices}
            style={{ padding: '8px 12px', fontSize: '11px' }}
          >
            [RANDOM_INPUTS]
          </button>
          <button
            className="sec-btn"
            onClick={() => setStepIndex(prev => Math.max(0, prev - 1))}
            disabled={stepIndex === 0}
            style={{ padding: '8px 12px' }}
          >
            <SkipBack size={16} />
          </button>
          <button
            className="glow-btn"
            onClick={() => setIsPlaying(!isPlaying)}
            style={{ padding: '8px 16px' }}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            <span style={{ fontSize: '13px' }}>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            className="sec-btn"
            onClick={() => setStepIndex(prev => Math.min(steps.length - 1, prev + 1))}
            disabled={stepIndex === steps.length - 1}
            style={{ padding: '8px 12px' }}
          >
            <SkipForward size={16} />
          </button>
          <button
            className="sec-btn"
            onClick={() => {
              setStepIndex(0);
              setIsPlaying(false);
            }}
            style={{ padding: '8px 12px' }}
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', margin: '16px 0', width: '100%' }}>
        {currentStep.showPCIeCopy ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', width: '100%', maxWidth: '800px', margin: '20px 0' }}>
            <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
              <div className="glass-panel p-6" style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'var(--bg-secondary)', borderStyle: 'solid' }}>
                <div style={{ fontSize: '13px', fontWeight: '800', color: 'var(--accent-cyan)', letterSpacing: '0.05em' }}>[ HOST_CPU_DRAM ]</div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px', fontFamily: 'var(--font-mono)' }}>ADDR_OFFSET: 0x1000</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 15px)', gap: '4px', marginTop: '16px' }}>
                  {Array(16).fill(0).map((_, i) => (
                    <div key={i} className="glint-effect" style={{ width: '15px', height: '15px', background: i % 2 === 0 ? 'rgba(6, 182, 212, 0.45)' : 'rgba(255, 179, 0, 0.45)', border: '1px solid var(--border-color)' }} />
                  ))}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '12px' }}>Buffers Ready to Send</div>
              </div>
              <div style={{ flex: '2 1 250px', height: '100px', position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontSize: '10px', textAlign: 'center', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', marginBottom: '12px' }}>
                  PCIe Gen 5 x16 (64 GB/s DMA Transfer)
                </div>
                <div style={{ height: '2px', background: 'var(--border-color)', position: 'relative', width: '100%' }}>
                  <div className="pcie-particle" style={{ animationDelay: '0s', color: 'var(--accent-cyan)' }}></div>
                  <div className="pcie-particle" style={{ animationDelay: '0.3s', color: 'var(--accent-amber)' }}></div>
                  <div className="pcie-particle" style={{ animationDelay: '0.6s', color: 'var(--accent-cyan)' }}></div>
                  <div className="pcie-particle" style={{ animationDelay: '0.9s', color: 'var(--accent-amber)' }}></div>
                  <div className="pcie-particle" style={{ animationDelay: '1.2s', color: 'var(--accent-cyan)' }}></div>
                </div>
                <div style={{ height: '2px', background: 'var(--border-color)', position: 'relative', width: '100%', marginTop: '20px' }}>
                  <div className="pcie-particle" style={{ animationDelay: '0.15s', color: 'var(--accent-amber)' }}></div>
                  <div className="pcie-particle" style={{ animationDelay: '0.45s', color: 'var(--accent-cyan)' }}></div>
                  <div className="pcie-particle" style={{ animationDelay: '0.75s', color: 'var(--accent-amber)' }}></div>
                  <div className="pcie-particle" style={{ animationDelay: '1.05s', color: 'var(--accent-cyan)' }}></div>
                  <div className="pcie-particle" style={{ animationDelay: '1.35s', color: 'var(--accent-amber)' }}></div>
                </div>
              </div>
              <div className="glass-panel p-6" style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'var(--bg-secondary)', borderStyle: 'solid' }}>
                <div style={{ fontSize: '13px', fontWeight: '800', color: 'var(--accent-emerald)', letterSpacing: '0.05em' }}>[ DEVICE_GPU_HBM ]</div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px', fontFamily: 'var(--font-mono)' }}>ADDR_OFFSET: 0x7f00</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 15px)', gap: '4px', marginTop: '16px' }}>
                  {Array(16).fill(0).map((_, i) => (
                    <div key={i} style={{ width: '15px', height: '15px', background: 'rgba(255,255,255,0.01)', border: '1px dashed var(--border-color)', animation: 'ring-pulse 2s infinite ease-out', animationDelay: `${i * 0.1}s` }} />
                  ))}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '12px' }}>Allocating VRAM Tiles...</div>
              </div>
            </div>
          </div>
        ) : currentStep.showTransposePhase ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', justifyContent: 'center', flexWrap: 'wrap', width: '100%' }}>
            {renderMatrix('B (Source)', matrixB, 'B_src')}
            <div style={{ fontSize: '20px', color: 'var(--accent-rose)', fontWeight: 'bold', fontFamily: 'var(--font-mono)' }}>➔</div>
            {renderMatrix('B_T (Transposed)', currentStep.transState, 'B')}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', justifyContent: 'center', flexWrap: 'wrap', width: '100%' }}>
            {renderMatrix('A', matrixA, 'A')}
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--text-muted)' }}>×</div>
            {currentStep.showTranspose && currentStep.transState ? (
              renderMatrix('B_T (Transposed)', currentStep.transState, 'B')
            ) : (
              renderMatrix('B', matrixB, 'B')
            )}
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--text-muted)' }}>=</div>
            {renderMatrix('C (Accumulator)', currentStep.cState, 'C')}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '28px', borderTop: '1px dashed var(--border-color)', paddingTop: '28px' }}>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 'bold' }}>
            [ HARDWARE_TRACE_STREAM ]
          </div>
          <div
            style={{
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              padding: '16px',
              height: '180px',
              overflowY: 'auto',
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              lineHeight: '1.7',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              color: 'var(--text-primary)'
            }}
          >
            {currentStep.logs?.map((log, lIdx) => {
              const isErr = log.includes('MISS') || log.includes('saturated') || log.includes('latency');
              const isOk = log.includes('HIT') || log.includes('coalesced') || log.includes('Calculated') || log.includes('Synced');
              let lCol = 'var(--text-primary)';
              if (isErr) lCol = 'var(--accent-rose)';
              else if (isOk) lCol = 'var(--accent-emerald)';
              return (
                <div key={lIdx} style={{ color: lCol }}>
                  &gt; {log}
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 'bold' }}>
            [ L1_CACHE_LINE_ALLOCATION ]
          </div>
          <div
            style={{
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              padding: '16px',
              height: '180px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-around',
              gap: '8px'
            }}
          >
            {currentStep.cacheLines?.map((line, lIdx) => (
              <div key={lIdx} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '10px', width: '48px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>LINE_{lIdx}:</span>
                <div style={{ display: 'flex', flex: 1, gap: '4px' }}>
                  {line.map((el, eIdx) => {
                    const evicted = isEvicted(lIdx, eIdx);
                    let cellBg = 'rgba(255,255,255,0.01)';
                    let borderCol = 'rgba(255,255,255,0.03)';
                    let textCol = 'transparent';

                    if (evicted) {
                      cellBg = 'rgba(244, 63, 94, 0.2)';
                      borderCol = 'var(--accent-rose)';
                      textCol = 'var(--accent-rose)';
                    } else if (el) {
                      cellBg = 'var(--primary-glow)';
                      borderCol = 'var(--border-color)';
                      textCol = 'var(--text-primary)';
                    }

                    return (
                      <div
                        key={eIdx}
                        className={evicted ? 'cache-evicted' : ''}
                        style={{
                          flex: 1,
                          height: '22px',
                          background: cellBg,
                          border: `1px solid ${borderCol}`,
                          fontSize: '9px',
                          fontFamily: 'var(--font-mono)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: textCol,
                          textOverflow: 'ellipsis',
                          overflow: 'hidden',
                          whiteSpace: 'nowrap',
                          transition: 'all 0.15s ease'
                        }}
                        title={evicted ? 'Evicted' : el || 'Empty'}
                      >
                        {evicted ? 'EVICT' : el ? 'cached' : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {!hasCacheValues && (
              <div style={{ textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                [Cache Inactive or Flushed]
              </div>
            )}
          </div>
        </div>

      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '24px', borderTop: '1px dashed var(--border-color)', paddingTop: '28px' }}>
        <div className="glass-panel p-6" style={{ backgroundColor: 'var(--bg-secondary)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '11px', textTransform: 'uppercase' }}>[ MEMORY_ACCESS_STATS ]</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '13px' }}>
            <span>Total Loads:</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold' }}>{currentStep.reads}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '13px' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Cache Hits:</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold', color: 'var(--text-secondary)' }}>{currentStep.hits}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '13px' }}>
            <span style={{ color: 'var(--accent-rose)' }}>Cache Misses:</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold', color: 'var(--accent-rose)' }}>{currentStep.misses}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-color)', fontSize: '13px' }}>
            <span>Hit Rate:</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold', color: 'var(--accent-cyan)' }}>
              {currentStep.reads > 0 ? `${((currentStep.hits / (currentStep.hits + currentStep.misses)) * 100).toFixed(1)}%` : '0.0%'}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '13px' }}>
            <span style={{ color: 'var(--text-secondary)' }}>ALU Eff %:</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold', color: (currentStep.reads > 0 ? (currentStep.hits / (currentStep.hits + currentStep.misses * latencyPenalty)) * 100 : 100) > 75 ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
              {(currentStep.reads > 0 ? (currentStep.hits / (currentStep.hits + currentStep.misses * latencyPenalty)) * 100 : 100).toFixed(1)}%
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '13px' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Wait Stalls:</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 'bold', color: currentStep.misses * latencyPenalty > 0 ? 'var(--accent-rose)' : 'var(--text-muted)' }}>
              {(currentStep.misses * latencyPenalty).toLocaleString()} CLK
            </span>
          </div>
        </div>

        {['cuda_naive', 'cuda_tiled'].includes(algorithmId) && (
          <div className="glass-panel p-6" style={{ borderLeft: '3px solid var(--accent-cyan)', backgroundColor: 'var(--bg-secondary)' }}>
            <div style={{ color: 'var(--accent-cyan)', fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold' }}>[ HBM_COALESCENCE_PROFILE ]</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                Access Type: <span style={{ fontWeight: 'bold', color: algorithmId === 'cuda_tiled' ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
                  {algorithmId === 'cuda_tiled' 
                    ? (currentStep.codeHighlight === 'load_shmem' || currentStep.codeHighlight === 'store' ? 'COALESCED (1 Trans)' : 'IDLE')
                    : (currentStep.codeHighlight === 'madd' ? 'UNCOALESCED (16 Trans)' : 'IDLE')}
                </span>
              </div>
              <svg viewBox="0 0 200 90" style={{ width: '100%', height: '80px', backgroundColor: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-glow)' }}>
                <rect x="80" y="5" width="40" height="12" fill="var(--bg-secondary)" stroke="var(--border-color)" strokeWidth="0.5" />
                <text x="100" y="13" fill="var(--text-primary)" fontSize="6" textAnchor="middle" fontFamily="var(--font-mono)">WARP_CORE</text>

                {Array(8).fill(0).map((_, idx) => {
                  const blockWidth = 18;
                  const xPos = 10 + idx * 22;
                  const isTarget = algorithmId === 'cuda_tiled' 
                    ? (idx === 3 && (currentStep.codeHighlight === 'load_shmem' || currentStep.codeHighlight === 'store'))
                    : ((currentStep.codeHighlight === 'madd') && (idx % 2 === 0 || idx === 1 || idx === 5));
                  
                  return (
                    <g key={idx}>
                      <rect 
                        x={xPos} 
                        y={70} 
                        width={blockWidth} 
                        height={12} 
                        fill={isTarget ? (algorithmId === 'cuda_tiled' ? 'rgba(0, 229, 255, 0.2)' : 'rgba(255, 0, 85, 0.2)') : 'var(--bg-secondary)'} 
                        stroke={isTarget ? (algorithmId === 'cuda_tiled' ? 'var(--accent-cyan)' : 'var(--accent-rose)') : 'rgba(255,255,255,0.1)'} 
                        strokeWidth="0.5" 
                      />
                      <text x={xPos + 9} y={78} fill="var(--text-muted)" fontSize="5" textAnchor="middle" fontFamily="var(--font-mono)">{`0x${(idx * 32).toString(16).toUpperCase()}`}</text>
                    </g>
                  );
                })}

                {algorithmId === 'cuda_tiled' && (currentStep.codeHighlight === 'load_shmem' || currentStep.codeHighlight === 'store') && (
                  <path 
                    d="M 100 17 L 76 70" 
                    fill="none" 
                    stroke="var(--accent-cyan)" 
                    strokeWidth="2.5" 
                    strokeDasharray="3 3" 
                    style={{ animation: 'dash 0.8s linear infinite' }} 
                  />
                )}

                {algorithmId === 'cuda_naive' && currentStep.codeHighlight === 'madd' && (
                  <g>
                    <path d="M 100 17 L 19 70" fill="none" stroke="var(--accent-rose)" strokeWidth="0.8" strokeDasharray="3 3" style={{ animation: 'dash 1.2s linear infinite' }} />
                    <path d="M 100 17 L 41 70" fill="none" stroke="var(--accent-rose)" strokeWidth="0.8" strokeDasharray="3 3" style={{ animation: 'dash 1.2s linear infinite' }} />
                    <path d="M 100 17 L 107 70" fill="none" stroke="var(--accent-rose)" strokeWidth="0.8" strokeDasharray="3 3" style={{ animation: 'dash 1.2s linear infinite' }} />
                    <path d="M 100 17 L 129 70" fill="none" stroke="var(--accent-rose)" strokeWidth="0.8" strokeDasharray="3 3" style={{ animation: 'dash 1.2s linear infinite' }} />
                    <path d="M 100 17 L 151 70" fill="none" stroke="var(--accent-rose)" strokeWidth="0.8" strokeDasharray="3 3" style={{ animation: 'dash 1.2s linear infinite' }} />
                  </g>
                )}
              </svg>
              <div style={{ fontSize: '9px', color: 'var(--text-muted)', lineHeight: '1.3' }}>
                {algorithmId === 'cuda_tiled' 
                  ? 'Coalescing merges thread requests to contiguous segments in one transaction.'
                  : 'Threads request strided columns, creating serialized requests across banks.'}
              </div>
            </div>
          </div>
        )}

        {currentStep.showSIMD && (
          <div className="glass-panel p-6" style={{ borderLeft: '3px solid var(--accent-cyan)' }}>
            <div style={{ color: 'var(--accent-cyan)', fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold' }}>[ SIMD_REGISTER_STATE ]</div>
            <div style={{ fontSize: '11px', display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px', fontFamily: 'var(--font-mono)' }}>
              <div><span style={{ color: 'var(--text-secondary)' }}>ymm1 (A broadcast):</span> <span style={{ color: 'var(--text-primary)' }}>{currentStep.simdState?.ymm_A}</span></div>
              <div><span style={{ color: 'var(--text-secondary)' }}>ymm2 (B load):</span> <span style={{ color: 'var(--text-primary)' }}>{currentStep.simdState?.ymm_B}</span></div>
              <div><span style={{ color: 'var(--accent-emerald)' }}>ymm0 (C accumulator):</span> <span style={{ color: 'var(--accent-emerald)' }}>{currentStep.simdState?.ymm_C}</span></div>
            </div>
          </div>
        )}

        {currentStep.showCUDAShared && (
          <div className="glass-panel p-6" style={{ borderLeft: '3px solid var(--secondary)' }}>
            <div style={{ color: 'var(--secondary)', fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold' }}>[ GPU_SRAM_TILES ]</div>
            <div style={{ display: 'flex', gap: '16px', marginTop: '8px' }}>
              <div>
                <div style={{ fontSize: '9px', color: 'var(--text-secondary)', textAlign: 'center' }}>s_A (tile)</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 15px)', gap: '1px', marginTop: '2px' }}>
                  {currentStep.shmem_A?.map((row, r) => row.map((val, c) => (
                    <div key={`${r}-${c}`} style={{ width: '15px', height: '15px', background: val !== '' ? 'var(--primary-glow)' : 'var(--bg-primary)', border: '1px solid var(--border-color)', fontSize: '7px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)' }}>
                      {val !== '' ? 'x' : ''}
                    </div>
                  )))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '9px', color: 'var(--text-secondary)', textAlign: 'center' }}>s_B (tile)</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 15px)', gap: '1px', marginTop: '2px' }}>
                  {currentStep.shmem_B?.map((row, r) => row.map((val, c) => (
                    <div key={`${r}-${c}`} style={{ width: '15px', height: '15px', background: val !== '' ? 'var(--primary-glow)' : 'var(--bg-primary)', border: '1px solid var(--border-color)', fontSize: '7px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)' }}>
                      {val !== '' ? 'x' : ''}
                    </div>
                  )))}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontSize: '10px', color: currentStep.isSynced ? 'var(--accent-emerald)' : 'var(--text-secondary)', fontWeight: 'bold' }}>
                  {currentStep.isSynced ? '✓ Synced' : 'Sync Waiting'}
                </div>
              </div>
            </div>
          </div>
        )}

        {(currentStep.showCUDAThreads || currentStep.showCUDAShared) && (
          <div className="glass-panel p-6" style={{ borderLeft: '3px solid var(--accent-emerald)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <div style={{ color: 'var(--accent-emerald)', fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold' }}>[ GPU_WARP_GRID ]</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px', lineHeight: '1.4' }}>
                <div>Active Threads: <span style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>64 (Grid 8x8)</span></div>
                {currentStep.cudaActiveThread ? (
                  <div>Focused Thread: <span style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>T_id({currentStep.cudaActiveThread.r}, {currentStep.cudaActiveThread.c})</span></div>
                ) : (
                  <div>All block threads active</div>
                )}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>GPU SM Core Thread Occupancy Grid</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 12px)', gap: '2px' }}>
                {Array(8).fill(0).map((_, r) =>
                  Array(8).fill(0).map((_, c) => {
                    const state = getThreadState(r, c);
                    let bg = 'rgba(255,255,255,0.02)';
                    let border = '1px solid rgba(255,255,255,0.06)';
                    let shadow = 'none';

                    if (state === 'active') {
                      bg = 'var(--accent-cyan)';
                      border = '1px solid #00e5ff';
                      shadow = '0 0 8px rgba(0, 229, 255, 0.6)';
                    } else if (state === 'completed') {
                      bg = 'var(--accent-emerald)';
                      border = '1px solid #10b981';
                    }

                    return (
                      <div
                        key={`${r}-${c}`}
                        style={{
                          width: '12px',
                          height: '12px',
                          backgroundColor: bg,
                          border: border,
                          boxShadow: shadow,
                          transition: 'all 0.2s ease'
                        }}
                        title={`Thread (${r}, ${c}) - ${state.toUpperCase()}`}
                      />
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
