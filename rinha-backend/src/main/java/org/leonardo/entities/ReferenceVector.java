package org.leonardo.entities;  // ← DEVE bater com a pasta!

public record ReferenceVector(float[] vector, boolean isFraud) {
    // Pronto! vector() e isFraud() já existem automaticamente
}
