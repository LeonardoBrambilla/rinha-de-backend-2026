package org.leonardo.entities;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public class LastTransaction {

    public String timestamp;
    public Double kmFromCurrent;  // Use Double em vez de double para null-safety com JPA

    public LastTransaction() {}

    public LastTransaction(String timestamp, Double kmFromCurrent) {
        this.timestamp = timestamp;
        this.kmFromCurrent = kmFromCurrent;
    }
}
