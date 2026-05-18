export class FraudScoreResponse {
  approved: boolean;
  fraud_score: number;

  constructor(approved: boolean, fraud_score: number) {
    this.approved = approved;
    this.fraud_score = fraud_score;
  }
}

export type FraudScoreResponseType = {
  approved: boolean;
  fraud_score: number;
}
