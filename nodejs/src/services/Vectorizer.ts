import { FraudScoreRequestType } from "../dto/FraudScoreRequest";

export type Vector14 = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

const MCC_RISK: Record<string, number> = {
  "5411": 0.15,
  "5812": 0.3,
  "5912": 0.2,
  "5944": 0.45,
  "7801": 0.8,
  "7802": 0.75,
  "7995": 0.85,
  "4511": 0.35,
  "5311": 0.25,
  "5999": 0.5,
};

// Vectorizer.ts — troca Array.includes por Set O(1)
// Vectorizer.ts
const clamp = (x: number) => (!isFinite(x) ? 0 : x < 0 ? 0 : x > 1 ? 1 : x);

export function Vectorizer() {
  return {
    toVector(req: FraudScoreRequestType): number[] {
      const { transaction: tx, customer, merchant, terminal, last_transaction: lt } = req;
      const jsDay = new Date(tx.requested_at).getUTCDay();
      const knownSet = new Set(customer.known_merchants ?? []);
      return [
        clamp(tx.amount / 10000),
        clamp((tx.installments || 0) / 12),
        clamp((tx.amount / (customer.avg_amount > 0 ? customer.avg_amount : 1)) / 10),
        Number(tx.requested_at.slice(11, 13)) / 23,
        (jsDay === 0 ? 6 : jsDay - 1) / 6,
        lt ? clamp((Date.parse(tx.requested_at) - Date.parse(lt.timestamp)) / 86_400_000) : -1,
        lt ? clamp((lt.km_from_current || 0) / 1000) : -1,
        clamp((terminal.km_from_home || 0) / 1000),
        clamp((customer.tx_count_24h || 0) / 20),
        terminal.is_online ? 1 : 0,
        terminal.card_present ? 1 : 0,
        knownSet.has(merchant.id) ? 0 : 1,
        MCC_RISK[merchant.mcc] ?? 0.5,
        clamp((merchant.avg_amount || 1) / 10000),
      ];
    }
  };
}
