package billingexpr

import (
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/relaykit/dto"

	"github.com/MoeForge/moego/ojson"
	"github.com/expr-lang/expr"
	"github.com/expr-lang/expr/vm"
)

// RunExpr compiles (with cache) and executes an expression string.
// The environment exposes:
//   - p, c             — prompt / completion tokens (auto-excluding separately-priced sub-categories)
//   - len              — total input context length for tier conditions (never reduced by sub-category exclusion)
//   - cr, cc, cc1h, cc12h — cache read / creation / creation-1h / creation-12h tokens
//   - tier(name, value) — trace callback that records which tier matched
//   - max, min, abs, ceil, floor — standard math helpers
//
// Returns the resulting float64 quota (before group ratio) and a TraceResult
// with side-channel info captured by tier() during execution.
func RunExpr(exprStr string, params TokenParams) (float64, TraceResult, error) {
	return RunExprWithRequest(exprStr, params, RequestInput{})
}

func RunExprWithRequest(exprStr string, params TokenParams, request RequestInput) (float64, TraceResult, error) {
	entry, err := compileEntryFromCacheByHash(exprStr, ExprHashString(exprStr))
	if err != nil {
		return 0, TraceResult{}, err
	}
	return runProgram(entry.prog, entry.requestRules, entry.usedVars, params, request)
}

// RunExprByHash is like RunExpr but accepts a pre-computed hash for the cache
// lookup, avoiding a redundant SHA-256 computation when the caller already
// holds BillingSnapshot.ExprHash.
func RunExprByHash(exprStr, hash string, params TokenParams) (float64, TraceResult, error) {
	return RunExprByHashWithRequest(exprStr, hash, params, RequestInput{})
}

func RunExprByHashWithRequest(exprStr, hash string, params TokenParams, request RequestInput) (float64, TraceResult, error) {
	entry, err := compileEntryFromCacheByHash(exprStr, hash)
	if err != nil {
		return 0, TraceResult{}, err
	}
	return runProgram(entry.prog, entry.requestRules, entry.usedVars, params, request)
}

func runProgram(prog *vm.Program, requestRules []RequestRuleTrace, usedVars map[string]bool, params TokenParams, request RequestInput) (float64, TraceResult, error) {
	trace := TraceResult{
		BillingUnit:  BillingUnitToken,
		RequestRules: append([]RequestRuleTrace(nil), requestRules...),
	}
	headers := normalizeHeaders(request.Headers)
	imageCount := 1
	if usedVars["image_count"] {
		if request.ImageCount != nil {
			imageCount = *request.ImageCount
		}
		if imageCount < 1 || imageCount > dto.MaxImageN {
			return 0, trace, fmt.Errorf("image_count must be between 1 and %d", dto.MaxImageN)
		}
		trace.ImageCount = &imageCount
	}

	// All calendar and clock predicates in this evaluation see the same instant.
	now := time.Now()
	env := map[string]any{
		"billing_group": request.BillingGroup,
		"image_tier":    request.ImageTier,
		"image_count":   float64(imageCount),
		"p":             params.P,
		"c":             params.C,
		"len":           params.Len,
		"cr":            params.CR,
		"cc":            params.CC,
		"cc1h":          params.CC1h,
		"cc12h":         params.CC12h,
		"img":           params.Img,
		"img_cr":        params.ImgCR,
		"img_o":         params.ImgO,
		"ai":            params.AI,
		"ao":            params.AO,
		"tier": func(name string, value float64) float64 {
			trace.MatchedTier = name
			trace.Cost = value
			return value
		},
		"fixed": func(amount float64) float64 {
			trace.BillingUnit = BillingUnitRequest
			trace.FixedPrice = &amount
			return amount * 1_000_000
		},
		requestRuleTraceFunction: func(ruleIndex int, matched bool, multiplier float64) float64 {
			if matched && ruleIndex >= 0 && ruleIndex < len(trace.RequestRules) {
				trace.RequestRules[ruleIndex].Matched = true
			}
			if matched {
				return multiplier
			}
			return 1
		},
		requestRuleTraceIntFunction: func(ruleIndex int, matched bool, multiplier int) int {
			if matched && ruleIndex >= 0 && ruleIndex < len(trace.RequestRules) {
				trace.RequestRules[ruleIndex].Matched = true
			}
			if matched {
				return multiplier
			}
			return 1
		},
		"header": func(key string) string {
			return headers[strings.ToLower(strings.TrimSpace(key))]
		},
		"param": func(path string) any {
			path = strings.TrimSpace(path)
			if path == "" || len(request.Body) == 0 {
				return nil
			}
			result := ojson.GetBytes(request.Body, path)
			if !result.Exists() {
				return nil
			}
			value := result.Value()
			if tier, ok := value.(string); ok && path == "service_tier" {
				return strings.ToLower(strings.TrimSpace(tier))
			}
			return value
		},
		"u": func(name string) any {
			if request.Usage == nil {
				return nil
			}
			return request.Usage[strings.TrimSpace(name)]
		},
		"has": func(source any, substr string) bool {
			if source == nil || substr == "" {
				return false
			}
			return strings.Contains(fmt.Sprint(source), substr)
		},
		"hour":    func(tz string) int { return timeInZone(now, tz).Hour() },
		"minute":  func(tz string) int { return timeInZone(now, tz).Minute() },
		"weekday": func(tz string) int { return int(timeInZone(now, tz).Weekday()) },
		"month":   func(tz string) int { return int(timeInZone(now, tz).Month()) },
		"day":     func(tz string) int { return timeInZone(now, tz).Day() },
		"holiday": func(region string) bool { return region == "CN" && chinaHoliday(now) },
		"max":     math.Max,
		"min":     math.Min,
		"abs":     math.Abs,
		"ceil":    math.Ceil,
		"floor":   math.Floor,
	}

	out, err := expr.Run(prog, env)
	if err != nil {
		return 0, trace, fmt.Errorf("expr run error: %w", err)
	}
	f, ok := out.(float64)
	if !ok {
		return 0, trace, fmt.Errorf("expr result is %T, want float64", out)
	}
	if u := request.ToolUsage; u != nil {
		denominator := u.PriceQuantity()
		if denominator == 0 || trace.BillingUnit != BillingUnitRequest {
			return 0, trace, fmt.Errorf("invalid tool quantity or missing fixed unit price")
		}
		f = f * float64(u.Quantity) / float64(denominator)
	}
	return f, trace, nil
}

func timeInZone(now time.Time, tz string) time.Time {
	tz = strings.TrimSpace(tz)
	if tz == "" {
		return now.UTC()
	}
	if tz == "Asia/Shanghai" {
		return now.In(shanghai)
	}
	loc, err := time.LoadLocation(tz)
	if err != nil {
		return now.UTC()
	}
	return now.In(loc)
}

// ImageSizeTier classifies the longest edge. Missing or malformed output
// metadata leaves the original tier in place.
func ImageSizeTier(size string) string {
	size = strings.ToLower(strings.TrimSpace(size))
	switch size {
	case "1k", "2k", "4k", "8k":
		return strings.ToUpper(size)
	}
	w, h, ok := strings.Cut(strings.Replace(size, "×", "x", 1), "x")
	if !ok {
		return ""
	}
	width, errW := strconv.ParseUint(strings.TrimSpace(w), 10, 32)
	height, errH := strconv.ParseUint(strings.TrimSpace(h), 10, 32)
	if errW != nil || errH != nil || width == 0 || height == 0 {
		return ""
	}
	switch edge := max(width, height); {
	case edge <= 1024:
		return "1K"
	case edge <= 2048:
		return "2K"
	case edge <= 4096:
		return "4K"
	default:
		return "8K"
	}
}

func normalizeHeaders(headers map[string]string) map[string]string {
	if len(headers) == 0 {
		return map[string]string{}
	}
	normalized := make(map[string]string, len(headers))
	for key, value := range headers {
		k := strings.ToLower(strings.TrimSpace(key))
		v := strings.TrimSpace(value)
		if k == "" || v == "" {
			continue
		}
		normalized[k] = v
	}
	return normalized
}
