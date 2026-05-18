// src/main/java/org/leonardo/service/ReferenceDataset.java
package org.leonardo.service;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;

import java.io.InputStream;
import java.util.Arrays;

@ApplicationScoped
public class ReferenceDataset {
    private float[] vectors;
    private boolean[] labels;
    private int count = 0;
    private float[] buf = new float[14];
    private byte[] vectorsByte;
    private VpTree vpTree;
    public VpTree getVpTree() { return vpTree; }

    @PostConstruct
    void load() throws Exception {
        InputStream is = getClass().getResourceAsStream("/references.json.gz");
        boolean isGzipped = (is != null);

        if (!isGzipped) {
            is = getClass().getResourceAsStream("/references.json");
            if (is == null) throw new RuntimeException("🚨 references.json[.gz] não encontrado!");
        }

        int fraudCount = 0;
        // ❌ REMOVA: int count = 0;  ← Esta linha estava sombreado o campo!
        // ✅ Use o campo 'this.count' que já foi declarado na classe

        float[] buf = new float[14];
        vectors = new float[3_000_000 * 14];
        labels = new boolean[3_000_000];
        byte[] vectorsByte = new byte[vectors.length];
        try (JsonParser p = new JsonFactory().createParser(
                isGzipped ? new java.util.zip.GZIPInputStream(is) : is)) {

            p.nextToken(); // START_ARRAY "["
            long lastLog = System.currentTimeMillis();

            while (p.nextToken() != JsonToken.END_ARRAY) {
                boolean isFraud = false;

                while (true) {
                    JsonToken token = p.nextToken();

                    if (token == JsonToken.END_OBJECT) {
                        break;
                    }

                    if (token != JsonToken.FIELD_NAME) {
                        continue;
                    }

                    String key = p.getCurrentName().trim();

                    if ("vector".equals(key)) {
                        p.nextToken(); // START_ARRAY [
                        for (int i = 0; i < 14; i++) {
                            p.nextToken();
                            buf[i] = p.getFloatValue();
                        }
                        p.nextToken(); // ← ✅ CONSOME END_ARRAY ]
                    }
                    else if ("label".equals(key)) {
                        JsonToken labelToken = p.nextToken();
                        if (labelToken == JsonToken.VALUE_STRING) {
                            String raw = p.getText();
                            // 🔥 Ultra-aggressive: remove tudo que não é letra
                            String cleaned = raw.replaceAll("[^a-zA-Z]", "").toLowerCase();

                            if ("fraud".equals(cleaned)) {
                                isFraud = true;
                                fraudCount++;
                            } else if ("legit".equals(cleaned)) {
                                isFraud = false;
                            }
                            // Ignora qualquer outro valor
                        }
                    }
                }

                // ✅ Salva vetor e label - usando o CAMPO this.count
                System.arraycopy(buf, 0, vectors, this.count * 14, 14);
                labels[this.count] = isFraud;
                this.count++;  // ← Incrementa o CAMPO, não uma variável local!

                if (this.count % 500_000 == 0) {
                    long now = System.currentTimeMillis();
                    lastLog = now;
                }
            }
        }
        vectors = Arrays.copyOf(vectors, this.count * 14);
        labels  = Arrays.copyOf(labels,  this.count);

        // ← SEM subsampleBalanced! Usa TODOS os 3M vetores

        // Constrói VP-Tree para busca exata O(log N)
        this.vpTree = new VpTree(vectors, labels, this.count);

        // Libera byte array (não é mais necessário com VP-Tree)
        this.vectorsByte = null;
        System.gc();

        System.out.printf("✅ Dataset: %d vetores, VP-Tree pronta%n", this.count);
    }

    public int size() {
        return this.count;  // ← Explicitamente usa o campo
    }

    public float get(int index, int dim) {
        return vectors[index * 14 + dim];
    }

    public boolean labelAt(int index) {
        return labels[index];
    }

    // Adicione getters:
    public byte[] getVectorsByte() { return this.vectorsByte; }
    public boolean[] getLabels() { return labels; }
}
