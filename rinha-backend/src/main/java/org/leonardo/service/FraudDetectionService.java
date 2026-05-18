package org.leonardo.service;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.leonardo.dto.FraudScoreRequest;
import org.leonardo.dto.FraudScoreResponse;

@ApplicationScoped
public class FraudDetectionService {

    @Inject ReferenceDataset dataset;
    @Inject Vectorizer vectorizer;

    // 🔥 Buffers reutilizáveis por thread (ZERO alocação por request)
    private static final ThreadLocal<byte[]> TL_QUERY_B = ThreadLocal.withInitial(() -> new byte[14]);
    private static final ThreadLocal<int[]> TL_DIST = ThreadLocal.withInitial(() -> new int[5]);
    private static final ThreadLocal<boolean[]> TL_FRAUD = ThreadLocal.withInitial(() -> new boolean[5]);

    public FraudScoreResponse calculateScore(FraudScoreRequest req) {
        float[] query = vectorizer.toVector(req);

        double score = dataset.getVpTree().fraudScore(query);

        // Threshold = 0.6 = 3/5 → replica EXATAMENTE o gabarito da Rinha
        // (o gabarito usou k=5 com maioria simples: fraude se >= 3 dos 5 são fraude)
        return new FraudScoreResponse(score < 0.6, score);
    }

    public int getDatasetSize() {
        return dataset != null ? dataset.size() : 0;
    }

    // ✅ Método público para acessar label
    public boolean getLabelAt(int index) {
        return dataset != null && index >= 0 && index < dataset.size()
            ? dataset.labelAt(index)
            : false;
    }

    // ✅ Método público para contar fraudes em amostra
    public long countFraudsInSample(int limit) {
        if (dataset == null) return 0;
        long count = 0;
        int n = Math.min(limit, dataset.size());
        for (int i = 0; i < n; i++) {
            if (dataset.labelAt(i)) count++;
        }
        return count;
    }

    // ✅ Método público para sample de vetor
    public float[] getVectorSample(int index, int dims) {
        if (dataset == null) return new float[0];
        float[] sample = new float[Math.min(dims, 14)];
        for (int d = 0; d < sample.length; d++) {
            sample[d] = dataset.get(index, d);
        }
        return sample;
    }
}
