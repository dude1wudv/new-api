package billingexpr

import (
	"math"

	"github.com/QuantumNous/new-api/common"
	"github.com/shopspring/decimal"
)

// ApplyGroupRatio keeps decimal half-unit prices on the rounding boundary.
// Leave saturation, non-finite inputs and final rounding to common quota math.
func ApplyGroupRatio(quota, ratio float64) float64 {
	product := quota * ratio
	if ratio == 1 || math.IsNaN(product) || math.IsInf(product, 0) {
		return product
	}
	return decimal.NewFromFloat(quota).Mul(decimal.NewFromFloat(ratio)).InexactFloat64()
}

// QuotaRound converts a float64 quota value to int using half-away-from-zero
// rounding with int32 saturation. Every tiered billing path (pre-consume,
// settlement, breakdown validation, log fields) MUST use this function to
// avoid +-1 discrepancies.
//
// It delegates to common.QuotaRound so all quota rounding/conversion shares
// one saturation + logging policy (see common/quota_math.go).
func QuotaRound(f float64) int {
	return common.QuotaRound(f)
}

// QuotaRoundStrict rejects an unrepresentable pre-consume estimate.
func QuotaRoundStrict(f float64) (int, error) {
	return common.QuotaRoundStrict(f)
}
