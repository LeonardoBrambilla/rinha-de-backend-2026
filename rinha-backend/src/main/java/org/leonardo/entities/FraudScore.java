package org.leonardo.entities;

// ← Apenas imports que serão usados
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.ManyToOne;  // ← ou @OneToOne, se for realmente 1:1
import jakarta.persistence.JoinColumn;
import org.leonardo.entities.Transaction;
import org.leonardo.entities.Customer;
import org.leonardo.entities.Merchant;
import org.leonardo.entities.Terminal;
import org.leonardo.entities.LastTransaction;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public class FraudScore {

    public Long id;

    public Transaction transaction;

    public Customer customer;

    public Merchant merchant;

    public Terminal terminal;

    public LastTransaction lastTransaction;

    public FraudScore() {}

    public FraudScore(Transaction transaction,
                      Customer customer, Merchant merchant,
                      Terminal terminal, LastTransaction lastTransaction) {
        this.transaction = transaction;
        this.customer = customer;
        this.merchant = merchant;
        this.terminal = terminal;
        this.lastTransaction = lastTransaction;
    }
}
