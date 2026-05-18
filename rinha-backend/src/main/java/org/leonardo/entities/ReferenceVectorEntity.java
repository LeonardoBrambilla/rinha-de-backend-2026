package org.leonardo.model;  // ou org.leonardo.entities, se preferir

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
// ❌ REMOVA: import io.agroal.api.jdbcurlresolver.PostgreSQLJdbcUrlResolver;

public class ReferenceVectorEntity extends PanacheEntity {

    // Vector de 14 dimensões para pgvector
    @Column(columnDefinition = "vector(14)")
    public float[] vector;

    public boolean isFraud;

    // Construtores
    public ReferenceVectorEntity() {}

    public ReferenceVectorEntity(float[] vector, boolean isFraud) {
        this.vector = vector;
        this.isFraud = isFraud;
    }

    // Getters (se não usar campos públicos)
    public float[] getVector() { return vector; }
    public boolean isFraud() { return isFraud; }
}
