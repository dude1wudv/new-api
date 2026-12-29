package constant

import "github.com/QuantumNous/new-api/relaykit/types"

// EndpointType moved to types with the conversion kit; aliases keep host
// code compiling unchanged.
type EndpointType = types.EndpointType

const (
	EndpointTypeOpenAI                = types.EndpointTypeOpenAI
	EndpointTypeOpenAIResponse        = types.EndpointTypeOpenAIResponse
	EndpointTypeOpenAIResponseCompact = types.EndpointTypeOpenAIResponseCompact
	EndpointTypeOpenAIAlphaSearch     = types.EndpointTypeOpenAIAlphaSearch
	EndpointTypeDeepSeekToolsSearch   = types.EndpointTypeDeepSeekToolsSearch
	EndpointTypeDeepSeekToolsFetch    = types.EndpointTypeDeepSeekToolsFetch
	EndpointTypeDeepSeekToolsOCR      = types.EndpointTypeDeepSeekToolsOCR
	EndpointTypeDeepSeekToolsASR      = types.EndpointTypeDeepSeekToolsASR
	EndpointTypeDeepSeekToolsTTS      = types.EndpointTypeDeepSeekToolsTTS
	EndpointTypeAnthropic             = types.EndpointTypeAnthropic
	EndpointTypeGemini                = types.EndpointTypeGemini
	EndpointTypeJinaRerank            = types.EndpointTypeJinaRerank
	EndpointTypeImageGeneration       = types.EndpointTypeImageGeneration
	EndpointTypeEmbeddings            = types.EndpointTypeEmbeddings
	EndpointTypeOpenAIVideo           = types.EndpointTypeOpenAIVideo
)

// Model names the distributor assigns to /v1/tools/*,
// whose bodies carry no model. Channels serve the endpoints by listing them.
const (
	DeepSeekSearchModel = "deepseek-search"
	DeepSeekFetchModel  = "deepseek-fetch"
	DeepSeekOCRModel    = "deepseek-ocr"
	DeepSeekASRModel    = "deepseek-asr"
	DeepSeekTTSModel    = "deepseek-tts"
)

// DeepSeekToolModel also fixes the billing identity for model-less uploads.
func DeepSeekToolModel(path string) string {
	switch path {
	case "/v1/tools/search":
		return DeepSeekSearchModel
	case "/v1/tools/fetch":
		return DeepSeekFetchModel
	case "/v1/tools/ocr":
		return DeepSeekOCRModel
	case "/v1/tools/asr":
		return DeepSeekASRModel
	case "/v1/tools/tts":
		return DeepSeekTTSModel
	}
	return ""
}
