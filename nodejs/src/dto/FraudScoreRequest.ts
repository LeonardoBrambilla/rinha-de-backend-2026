class Transaction {
  public amount: number;
  public installments: number;
  public requested_at: string;

  constructor(amount: number, installments: number, requested_at: string) {
    this.amount = amount;
    this.installments = installments;
    this.requested_at = requested_at;
  }
}

class Customer {
  public avg_amount: number;
  public tx_count_24h: number;
  public known_merchants: string[];

  constructor(number: number, tx_count_24h: number, known_merchants: string[]) {
    this.avg_amount = number;
    this.tx_count_24h = tx_count_24h;
    this.known_merchants = known_merchants;
  }
}

class Merchant {
  public id: string;
  public mcc: string;
  public avg_amount: number;


  constructor(id: string, mcc: string, avg_amount: number) {
    this.id = id;
    this.mcc = mcc;
    this.avg_amount = avg_amount;
  }
}

class Terminal {
  public is_online: boolean;
  public card_present: boolean;
  public km_from_home: number;

  constructor(is_online: boolean, card_present: boolean, km_from_home: number) {
    this.is_online = is_online;
    this.card_present = card_present;
    this.km_from_home = km_from_home;
  }
}

class LastTransaction {
  public timestamp: string;
  public km_from_current: number;

  constructor(timestamp: string, km_from_current: number) {
    this.timestamp = timestamp;
    this.km_from_current = km_from_current;
  }
}

export class FraudScoreRequest {
  id: string;
  transaction: Transaction;
  customer: Customer;
  merchant: Merchant;
  terminal: Terminal;
  last_transaction: LastTransaction;

  constructor(id: string, transaction: Transaction, customer: Customer, merchant: Merchant, terminal: Terminal, last_transaction: LastTransaction) {
    this.id = id;
    this.transaction = transaction;
    this.customer = customer;
    this.merchant = merchant;
    this.terminal = terminal;
    this.last_transaction = last_transaction;
  }
}
export type FraudScoreRequestType = {
  id: string;
  transaction: Transaction;
  customer: Customer;
  merchant: Merchant;
  terminal: Terminal;
  last_transaction: LastTransaction;
};
