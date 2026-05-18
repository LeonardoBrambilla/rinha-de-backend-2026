package org.leonardo.entities;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.ElementCollection;
import java.util.List;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public class Customer {

    public Float avg_amount;
    public Integer tx_count_24h;

    // List<String> precisa de @ElementCollection para JPA
    @ElementCollection
    public List<String> known_merchants;

    public Customer() {}

    public Customer(Float avg_amount, Integer tx_count_24h, List<String> known_merchants) {
        this.avg_amount = avg_amount;
        this.tx_count_24h = tx_count_24h;
        this.known_merchants = known_merchants;
    }
}
