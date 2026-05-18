package org.leonardo.dto;

import org.leonardo.entities.Transaction;
import org.leonardo.entities.Customer;
import org.leonardo.entities.Merchant;
import org.leonardo.entities.Terminal;
import org.leonardo.entities.LastTransaction;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties; // ← Opcional, mas útil

@JsonIgnoreProperties(ignoreUnknown = true)  // ← Ignora campos extras do JSON
public class FraudScoreRequest {

    public String id;
    public Transaction transaction;
    public Customer customer;
    public Merchant merchant;
    public Terminal terminal;
    public LastTransaction lastTransaction;

    // ← CONSTRUTOR SEM ARGUMENTOS (OBRIGATÓRIO PARA JACKSON)
    public FraudScoreRequest() {}

    public FraudScoreRequest(String id, Transaction transaction, Customer customer,
                           Merchant merchant, Terminal terminal, LastTransaction lastTransaction) {
        this.id = id;
        this.transaction = transaction;
        this.customer = customer;
        this.merchant = merchant;
        this.terminal = terminal;
        this.lastTransaction = lastTransaction;
    }

    // ← Opcional: toString para o println mostrar algo útil
    @Override
    public String toString() {
        return "FraudScoreRequest{id='" + id + "', customer=" + customer + "}";
    }
}
