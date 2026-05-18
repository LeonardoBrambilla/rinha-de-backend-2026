package org.leonardo.entities;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public class Terminal {

    public Boolean isOnline;      // Nome em camelCase (padrão Java)
    public Boolean cardPresent;
    public Float kmFromHome;

    public Terminal() {}

    public Terminal(Boolean isOnline, Boolean cardPresent, Float kmFromHome) {
        this.isOnline = isOnline;
        this.cardPresent = cardPresent;
        this.kmFromHome = kmFromHome;
    }
}
