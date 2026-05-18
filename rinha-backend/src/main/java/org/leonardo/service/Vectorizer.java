package org.leonardo.service;

import jakarta.enterprise.context.ApplicationScoped;
import org.leonardo.dto.FraudScoreRequest;
import java.time.ZonedDateTime;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.List;

@ApplicationScoped
public class Vectorizer {

    // ← Constantes EXATAS do normalization.json
    private static final float MAX_AMOUNT = 10000f;
    private static final float MAX_INSTALLMENTS = 12f;
    private static final float AMOUNT_VS_AVG_RATIO = 10f;
    private static final float MAX_MINUTES = 1440f;      // 24h em minutos
    private static final float MAX_KM = 1000f;
    private static final float MAX_TX_COUNT_24H = 20f;    // ← Atenção: era 100, é 20!
    private static final float MAX_MERCHANT_AVG_AMOUNT = 10000f;

    // ← MCC Risk simplificado (ideal: carregar de mcc_risk.json)
    private static final float DEFAULT_MCC_RISK = 0.5f;

    public float[] toVector(FraudScoreRequest req) {
        float[] v = new float[14];

        // [0] amount: clamp(amount / max_amount)
        v[0] = clamp(req.transaction.amount / MAX_AMOUNT);

        // [1] installments: clamp(installments / max_installments)
        v[1] = clamp((req.transaction.installments != null ? req.transaction.installments : 0) / MAX_INSTALLMENTS);

        // [2] amount_vs_avg: clamp((amount / customer.avg_amount) / amount_vs_avg_ratio)
        double customerAvg = req.customer.avg_amount != null && req.customer.avg_amount > 0
            ? req.customer.avg_amount : 1.0;

        v[2] = customerAvg != 0 ? clamp((req.transaction.amount / customerAvg) / AMOUNT_VS_AVG_RATIO) : 0;

        // [3] hour_of_day: hour(0-23) / 23
        int hour = extractHour(req.transaction.requested_at);
        v[3] = hour / 23.0f;

        // [4] day_of_week: day(0=Mon..6=Sun) / 6
        int dayOfWeek = extractDayOfWeek(req.transaction.requested_at); // 0=Mon, 6=Sun
        v[4] = dayOfWeek / 6.0f;

        // [5] minutes_since_last_tx: clamp(minutes / max_minutes) OU -1 se null
        // [6] km_from_last_tx: clamp(km / max_km) OU -1 se null
        if (req.lastTransaction == null) {
            v[5] = -1f;  // ← Sentinel value para ausência de dado
            v[6] = -1f;
        } else {
            long minutes = calculateMinutesDiff(req.transaction.requested_at, req.lastTransaction.timestamp);
            v[5] = clamp(minutes / MAX_MINUTES);
            v[6] = clamp((req.lastTransaction.kmFromCurrent != null ? req.lastTransaction.kmFromCurrent : 0) / MAX_KM);
        }

        // [7] km_from_home: clamp(km_from_home / max_km)
        v[7] = clamp((req.terminal.kmFromHome != null ? req.terminal.kmFromHome : 0) / MAX_KM);

        // [8] tx_count_24h: clamp(tx_count_24h / max_tx_count_24h)
        v[8] = clamp((req.customer.tx_count_24h != null ? req.customer.tx_count_24h : 0) / MAX_TX_COUNT_24H);

        // [9] is_online: 1 se true, 0 se false
        v[9] = (req.terminal.isOnline != null && req.terminal.isOnline) ? 1.0f : 0.0f;

        // [10] card_present: 1 se true, 0 se false
        v[10] = (req.terminal.cardPresent != null && req.terminal.cardPresent) ? 1.0f : 0.0f;

        // [11] unknown_merchant: 1 se merchant.id NÃO está em known_merchants, 0 caso contrário
        v[11] = isUnknownMerchant(req.merchant.id, req.customer.known_merchants) ? 1.0f : 0.0f;

        // [12] mcc_risk: lookup em mcc_risk.json ou default 0.5
        v[12] = getMccRisk(req.merchant.mcc);

        // [13] merchant_avg_amount: clamp(merchant.avg_amount / max_merchant_avg_amount)
        double merchantAvg = req.merchant.avg_amount != null ? req.merchant.avg_amount : 1.0;
        v[13] = clamp(merchantAvg / MAX_MERCHANT_AVG_AMOUNT);
        for (int i = 0; i < 14; i++) {
            if (i == 5 || i == 6) {
                // Dimensões 5 e 6 podem ser -1 (sentinela)
                if (v[i] != -1f && (v[i] < 0f || v[i] > 1f)) {
                    System.err.println("⚠️ Vetor inválido na dimensão " + i + ": " + v[i]);
                    v[i] = 0f;
                }
            } else {
                // Todas as outras devem estar em [0, 1]
                if (v[i] < 0f || v[i] > 1f || Float.isNaN(v[i]) || Float.isInfinite(v[i])) {
                    System.err.println("⚠️ Vetor inválido na dimensão " + i + ": " + v[i]);
                    v[i] = Math.max(0f, Math.min(1f, v[i])); // Clamp forçado
                }
            }
            if (Float.isNaN(v[i]) || Float.isInfinite(v[i])) {
                v[i] = 0f;
            }
        }
        return v;
    }

    // ← Clamp: mantém valor em [0.0, 1.0]
    private float clamp(double x) {
        if (Double.isNaN(x) || Double.isInfinite(x)) return 0f;
        return (float) Math.max(0.0, Math.min(1.0, x));
    }

    // ← Extrai hora (0-23) de ISO 8601 UTC
    private int extractHour(String iso) {
        try {
            return ZonedDateTime.parse(iso).getHour();
        } catch (Exception e) {
            return 0;
        }
    }

    // ← Extrai dia da semana (0=Mon..6=Sun) de ISO 8601
    private int extractDayOfWeek(String iso) {
        try {
            // Java: 1=Mon..7=Sun → converte para 0=Mon..6=Sun
            int javaDay = ZonedDateTime.parse(iso).getDayOfWeek().getValue();
            return javaDay - 1;
        } catch (Exception e) {
            return 0;
        }
    }

    // ← Calcula diferença em minutos entre dois timestamps ISO 8601
    private long calculateMinutesDiff(String iso1, String iso2) {
        try {
            var t1 = ZonedDateTime.parse(iso1);
            var t2 = ZonedDateTime.parse(iso2);
            return Math.abs(java.time.Duration.between(t2, t1).toMinutes());
        } catch (Exception e) {
            return 0;
        }
    }

    private boolean isUnknownMerchant(String merchantId, List<String> knownMerchants) {
        if (merchantId == null || knownMerchants == null) return true;
        return !knownMerchants.contains(merchantId);
    }

    private float getMccRisk(String mcc) {
        if (mcc == null) return 0.5f;
        return switch (mcc) {
            case "5411" -> 0.15f;
            case "5812" -> 0.30f;
            case "5912" -> 0.20f;
            case "7801" -> 0.80f;
            case "5944" -> 0.45f;
            case "7802" -> 0.75f;
            case "7995" -> 0.85f;
            case "4511" -> 0.35f;
            case "5311" -> 0.25f;
            case "5999" -> 0.50f;
            default -> 0.5f;
        };
    }
}
// {
//   "5411": 0.15,
//   "5812": 0.30,
//   "5912": 0.20,
//   "5944": 0.45,
//   "7801": 0.80,
//   "7802": 0.75,
//   "7995": 0.85,
//   "4511": 0.35,
//   "5311": 0.25,
//   "5999": 0.50
// }
