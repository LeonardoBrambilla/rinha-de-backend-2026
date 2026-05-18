package org.leonardo.dto;  // ← Deve bater com a pasta dto/

public class FraudScoreResponse {
    public boolean approved;
    public double fraudScore;

    public FraudScoreResponse() {}  // ← Jackson precisa disso!

    public FraudScoreResponse(boolean approved, double fraudScore) {
        this.approved = approved;
        this.fraudScore = fraudScore;
    }
}
