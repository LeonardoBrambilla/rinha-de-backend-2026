package org.leonardo;

import jakarta.inject.Inject;              // ← FALTAVA!
import jakarta.ws.rs.Consumes;             // ← FALTAVA!
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;                 // ← FALTAVA!
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
// No topo de GreetingResource.java, após os imports existentes:
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.leonardo.dto.FraudScoreResponse;  // ← Note: dto em minúsculo
import org.leonardo.dto.FraudScoreRequest;
import org.leonardo.service.FraudDetectionService;

@Path("/")
public class GreetingResource {  // ← Renomeie para evitar confusão com Greeting

    @Inject
    FraudDetectionService fraudService;

    @GET
    @Path("/ready")
    @Produces(MediaType.TEXT_PLAIN)
    public String ready() {
        return "ready";
    }

    @POST
    @Path("/fraud-score")
    public FraudScoreResponse fraudScore(FraudScoreRequest req) {
        long start = System.nanoTime();
        try {
            var result = fraudService.calculateScore(req);
            long durationMs = (System.nanoTime() - start) / 1_000_000;
            if (durationMs > 500) {
            }
            return result;
        } catch (Exception e) {
            long durationMs = (System.nanoTime() - start) / 1_000_000;

            // 🔥 LOG O ERRO PARA DIAGNÓSTICO
            System.err.println("❌ ERRO em fraudScore after " + durationMs + "ms:");
            System.err.println("   Tipo: " + e.getClass().getSimpleName());
            System.err.println("   Mensagem: " + e.getMessage());
            e.printStackTrace();  // ← Mostra stack trace completo nos logs

            // Fallback conservador (mas agora você sabe que houve erro)
            return new FraudScoreResponse(true, 0.0);
        }
    }

    @GET
    @Path("/debug-sample")
    @Produces(MediaType.APPLICATION_JSON)
    public List<Map<String, Object>> debugSample() {
        // ✅ Use fraudService, não dataset direto
        int total = fraudService.getDatasetSize();
        if (total == 0) {
            System.err.println("⚠️ Dataset size is 0 - not loaded yet?");
            System.err.flush();
        }

        List<Map<String, Object>> result = new ArrayList<>();
        int limit = Math.min(20, total);

        for (int i = 0; i < limit; i++) {
            Map<String, Object> entry = new HashMap<>();
            entry.put("idx", i);
            entry.put("label", fraudService.getLabelAt(i) ? "fraud" : "legit");
            float[] sample = fraudService.getVectorSample(i, 3);
            entry.put("vector_start", Arrays.toString(sample));
            result.add(entry);
        }

        Map<String, Object> summary = new HashMap<>();
        summary.put("total", total);
        long sampleFrauds = fraudService.countFraudsInSample(10000);
        int sampleSize = Math.min(10000, total);
        summary.put("sample_fraud_pct", sampleSize > 0
            ? String.format("%.1f%%", sampleFrauds * 100.0 / sampleSize)
            : "N/A");

        result.add(0, summary);
        return result;
    }
    @GET
    @Path("/debug-size")
    @Produces(MediaType.TEXT_PLAIN)
    public String debugSize() {
        int size = fraudService.getDatasetSize();
        System.err.println("🔍 debug-size called: dataset.size() = " + size);
        System.err.flush();
        return String.valueOf(size);
    }
}
