package org.leonardo.entities;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public class Transaction {

    public Float amount;
    public Integer installments;
    public String requested_at;

    public Transaction() {}

    public Transaction(Float amount, Integer installments, String requested_at) {
        this.amount = amount;
        this.installments = installments;
        this.requested_at = requested_at;
    }
}
