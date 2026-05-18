package org.leonardo.service;

import java.util.Arrays;
import java.util.concurrent.ThreadLocalRandom;

/**
 * VP-Tree para k-NN exato em vetores float de 14 dimensões.
 * Complexidade de busca: O(log N) amortizado vs O(N) brute-force.
 */
public class VpTree {

    private static final int LEAF_SIZE = 32;
    private static final int DIMS      = 14;
    private static final int K         = 5;

    private final float[]   vecs;
    private final boolean[] labels;
    private final int       n;

    // Estrutura do tree (arrays paralelos por nodeId)
    private int   nodeCount = 0;
    private int[] vpIdxArr;     // índice do vantage point (-1 = folha)
    private float[] muArr;      // distância mediana do VP aos filhos
    private int[] leftArr;      // nodeId do filho esquerdo
    private int[] rightArr;     // nodeId do filho direito
    private int[] leafStart;    // início em `indices[]` para folhas
    private int[] leafEnd;      // fim em `indices[]` para folhas
    private int[] indices;      // pontos permutados durante build; serve como storage de folhas

    private final int rootId;

    // Buffers por thread — zero alocação por request
    private static final ThreadLocal<float[]> TL_DIST =
        ThreadLocal.withInitial(() -> new float[K]);
    private static final ThreadLocal<int[]> TL_IDX =
        ThreadLocal.withInitial(() -> new int[K]);

    public VpTree(float[] vecs, boolean[] labels, int n) {
        this.vecs   = vecs;
        this.labels = labels;
        this.n      = n;

        int maxNodes = 4 * (n / LEAF_SIZE + 4);
        vpIdxArr  = new int[maxNodes];
        muArr     = new float[maxNodes];
        leftArr   = new int[maxNodes];
        rightArr  = new int[maxNodes];
        leafStart = new int[maxNodes];
        leafEnd   = new int[maxNodes];
        Arrays.fill(leftArr,  -1);
        Arrays.fill(rightArr, -1);

        indices = new int[n];
        for (int i = 0; i < n; i++) indices[i] = i;

        long t0 = System.currentTimeMillis();
        rootId = build(0, n);
        System.out.printf("✅ VP-Tree: %d nós para %d vetores em %dms%n",
            nodeCount, n, System.currentTimeMillis() - t0);
    }

    // ─── Build ────────────────────────────────────────────────────────────────

    private int build(int lo, int hi) {
        if (lo >= hi) return -1;
        int id   = nodeCount++;
        int size = hi - lo;

        if (size <= LEAF_SIZE) {
            vpIdxArr[id]  = -1;
            leafStart[id] = lo;
            leafEnd[id]   = hi;
            return id;
        }

        // Vantage point aleatório
        int r = lo + ThreadLocalRandom.current().nextInt(size);
        swap(lo, r);
        int vp = indices[lo];
        vpIdxArr[id] = vp;

        // Distâncias do VP para [lo+1, hi)
        int cnt = size - 1;
        float[] dists = new float[cnt];
        for (int i = 0; i < cnt; i++)
            dists[i] = euclidean(vp, indices[lo + 1 + i]);

        // Partição pela mediana (quickselect — mantém indices[] sincronizado)
        int medPos = cnt / 2;
        muArr[id] = nthElement(dists, lo + 1, cnt, medPos);

        int split    = lo + 1 + medPos;
        leftArr[id]  = build(lo + 1, split);
        rightArr[id] = build(split,  hi);
        return id;
    }

    /** Quickselect in-place: particiona dists[0..len) e indices[base..base+len) pelo nth. */
    private float nthElement(float[] dists, int base, int len, int nth) {
        int lo = 0, hi = len - 1;
        while (lo < hi) {
            float pivot = dists[lo + (hi - lo) / 2];
            int i = lo, j = hi;
            while (i <= j) {
                while (dists[i] < pivot) i++;
                while (dists[j] > pivot) j--;
                if (i <= j) {
                    float td = dists[i]; dists[i] = dists[j]; dists[j] = td;
                    int   ti = indices[base+i]; indices[base+i] = indices[base+j]; indices[base+j] = ti;
                    i++; j--;
                }
            }
            if      (nth < i) hi = j;
            else if (nth > j) lo = i;
            else break;
        }
        return dists[nth];
    }

    private void swap(int i, int j) {
        int t = indices[i];
        indices[i] = indices[j];
        indices[j] = t;
    }

    // ─── Search ───────────────────────────────────────────────────────────────

    /**
     * Retorna fraud_score = fração dos k=5 vizinhos mais próximos que são fraude.
     * Threshold 0.6 (= 3/5) replica EXATAMENTE o gabarito da Rinha.
     */
    public double fraudScore(float[] query) {
        float[] topDist = TL_DIST.get();
        int[]   topIdx  = TL_IDX.get();
        Arrays.fill(topDist, Float.MAX_VALUE);
        Arrays.fill(topIdx,  -1);

        searchNode(query, rootId, topDist, topIdx);

        int frauds = 0;
        for (int idx : topIdx) if (idx >= 0 && labels[idx]) frauds++;
        return frauds / (double) K;
    }

    private void searchNode(float[] q, int id, float[] topDist, int[] topIdx) {
        if (id == -1) return;

        // Folha: brute-force
        if (vpIdxArr[id] == -1) {
            for (int i = leafStart[id]; i < leafEnd[id]; i++) {
                int   pt = indices[i];
                float d  = euclideanQ(q, pt);
                if (d < topDist[0]) { topDist[0] = d; topIdx[0] = pt; heapDown(topDist, topIdx); }
            }
            return;
        }

        // Nó interno
        int   vp  = vpIdxArr[id];
        float d   = euclideanQ(q, vp);
        float tau = topDist[0];

        if (d < tau) { topDist[0] = d; topIdx[0] = vp; heapDown(topDist, topIdx); tau = topDist[0]; }

        float mu = muArr[id];

        if (d < mu) {
            // q dentro da bola → visita esquerda primeiro
            searchNode(q, leftArr[id], topDist, topIdx);
            tau = topDist[0];
            if (d + tau >= mu)                // direita pode ter vizinhos mais próximos
                searchNode(q, rightArr[id], topDist, topIdx);
        } else {
            // q fora da bola → visita direita primeiro
            searchNode(q, rightArr[id], topDist, topIdx);
            tau = topDist[0];
            if (d - tau < mu)                 // esquerda pode ter vizinhos mais próximos
                searchNode(q, leftArr[id], topDist, topIdx);
        }
    }

    // ─── Distâncias ───────────────────────────────────────────────────────────

    private float euclidean(int a, int b) {
        float s = 0; int ba = a * DIMS, bb = b * DIMS;
        for (int d = 0; d < DIMS; d++) { float x = vecs[ba+d] - vecs[bb+d]; s += x*x; }
        return (float) s;
    }

    // Em VpTree.java, substitua euclideanQ por:
    private float euclideanQ(float[] q, int b) {
        float s = 0; int bb = b * DIMS;
        for (int d = 0; d < DIMS; d++) {
            float qv = q[d];
            float rv = vecs[bb + d];

            // Se AMBOS são sentinel (-1), ignore a dimensão
            if (qv == -1f && rv == -1f) continue;
            // Se APENAS UM é sentinel, use distância máxima (1.0)
            if (qv == -1f || rv == -1f) {
                s += 1.0f;  // Distância máxima para essa dimensão
                continue;
            }
            float x = qv - rv;
            s += x * x;
        }
        return s;
    }

    // E atualize searchNode para usar esta nova função:
    // Substitua: float d = euclideanQ(q, vp);
    // Por: float d = euclideanQWithSentinel(q, vp);
    // E na folha: float d = euclideanQWithSentinel(q, pt);
    // ─── Max-heap de tamanho K ────────────────────────────────────────────────

    /** Sift-down: mantém max-heap (topDist[0] = maior distância entre os K vizinhos). */
    private static void heapDown(float[] dist, int[] idx) {
        int pos = 0;
        while (true) {
            int biggest = pos, l = 2*pos+1, r = 2*pos+2;
            if (l < K && dist[l] > dist[biggest]) biggest = l;
            if (r < K && dist[r] > dist[biggest]) biggest = r;
            if (biggest == pos) break;
            float td = dist[pos];
            dist[pos] = dist[biggest];
            dist[biggest] = td;
            int   ti = idx[pos];
            idx[pos]  = idx[biggest];  idx[biggest]  = ti;
            pos = biggest;
        }
    }
}
