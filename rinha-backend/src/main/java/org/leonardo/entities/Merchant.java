package org.leonardo.entities;  // Ou mova para org.leonardo.dto

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

// ❌ REMOVA: @Entity, @Id, imports do jakarta.persistence
// ✅ MANTENHA: apenas annotations do Jackson se precisar

@JsonIgnoreProperties(ignoreUnknown = true)
public class Merchant {

    public String id;
    public String mcc;
    public Double avg_amount;  // Use camelCase para combinar com JSON ou use @JsonProperty

    public Merchant() {}  // ← OBRIGATÓRIO para Jackson

    public Merchant(String id, String mcc, Double avg_amount) {
        this.id = id;
        this.mcc = mcc;
        this.avg_amount = avg_amount;
    }
}
