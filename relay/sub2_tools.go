package relay

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"strconv"
	"strings"
	"unicode"

	"github.com/MoeForge/moego/ojson"
	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/pkg/billingexpr"
	"github.com/QuantumNous/new-api/relay/channel"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/relay/requestplugin"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
)

// Existing HK OpenAI-compatible channels point at the private Sub2API service.
// Other OpenAI providers must never receive these extra routes.
func isSub2Channel(kind int, base string) bool {
	return kind == constant.ChannelTypeSub2API || kind == constant.ChannelTypeOpenAI && strings.TrimRight(base, "/") == "http://sub2api:8080"
}

func IsSub2Request(c *gin.Context) bool {
	return isSub2Channel(common.GetContextKeyInt(c, constant.ContextKeyChannelType), common.GetContextKeyString(c, constant.ContextKeyChannelBaseUrl))
}

// Select the native tool pipeline before parsing Chat or Responses DTOs.
// Sub2API accepts query/url without messages/input and returns tool JSON even for stream=true.
func IsSub2ToolAlias(c *gin.Context) bool {
	if !IsSub2Request(c) {
		return false
	}
	model := common.GetContextKeyString(c, constant.ContextKeyOriginalModel)
	switch c.Request.URL.Path {
	case "/v1/chat/completions", "/v1/responses":
		return model == constant.DeepSeekSearchModel || model == constant.DeepSeekFetchModel
	case "/v1/audio/speech":
		return model == constant.DeepSeekTTSModel
	case "/v1/audio/transcriptions":
		return model == constant.DeepSeekASRModel
	}
	return false
}

func reserveSub2ToolUsage(c *gin.Context, info *relaycommon.RelayInfo) error {
	var meter billingexpr.ToolUsage
	switch info.OriginModelName {
	case constant.DeepSeekASRModel, constant.DeepSeekOCRModel:
		form, err := common.ParseMultipartFormReusable(c)
		if err != nil {
			return err
		}
		defer form.RemoveAll()
		files := form.File["file"]
		if len(files) != 1 || len(form.File) != 1 || files[0].Size <= 0 {
			return errors.New("exactly one nonempty file is required")
		}
		if info.OriginModelName == constant.DeepSeekOCRModel {
			if files[0].Size > 100<<20 {
				return common.ErrRequestBodyTooLarge
			}
			meter = billingexpr.ToolUsage{Unit: "page", Quantity: 1000}
		} else {
			if files[0].Size > 8<<20 {
				return common.ErrRequestBodyTooLarge
			}
			meter = billingexpr.ToolUsage{Unit: "second", Quantity: 120}
		}
	case constant.DeepSeekTTSModel:
		field := "text"
		if c.Request.URL.Path == "/v1/audio/speech" {
			field = "input"
		}
		req, ok := info.Request.(*dto.DeepSeekToolsRequest)
		if !ok {
			return errors.New("invalid speech request")
		}
		text := ojson.GetBytes(req.RawBody, field)
		if text.Type != ojson.String || strings.TrimSpace(text.String()) == "" {
			return fmt.Errorf("%s must be a nonempty string", field)
		}
		meter.Unit = "character"
		for _, r := range text.String() {
			meter.Quantity++
			if unicode.Is(unicode.Han, r) {
				meter.Quantity++
			}
		}
		if meter.PriceQuantity() == 0 {
			return errors.New("DeepSeek speech exceeds 10000 billable characters")
		}
	default:
		return nil
	}
	info.BillingRequestInput = &billingexpr.RequestInput{ToolUsage: &meter}
	return nil
}

// Sub2API's text-only transcription response omits duration_ms. Request JSON
// upstream and produce text only after metering the same operation.
func sub2TranscriptionBody(c *gin.Context) (*bytes.Buffer, bool, error) {
	form, err := common.ParseMultipartFormReusable(c)
	if err != nil {
		return nil, false, err
	}
	defer form.RemoveAll()
	for k, v := range form.Value {
		if len(v) != 1 || k != "model" && k != "response_format" {
			return nil, false, errors.New("unsupported DeepSeek transcription option")
		}
	}
	format := form.Value["response_format"]
	if len(format) == 0 || format[0] == "json" || format[0] == "" {
		return nil, false, nil
	}
	if format[0] != "text" {
		return nil, false, errors.New("response_format must be json or text")
	}
	if len(form.File["file"]) != 1 {
		return nil, false, errors.New("expected one audio file")
	}
	file := form.File["file"][0]
	src, err := file.Open()
	if err != nil {
		return nil, false, err
	}
	defer src.Close()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	if err = w.WriteField("model", constant.DeepSeekASRModel); err != nil {
		return nil, false, err
	}
	part, err := w.CreateFormFile("file", file.Filename)
	if err != nil {
		return nil, false, err
	}
	if _, err = io.Copy(part, src); err != nil {
		return nil, false, err
	}
	if err = w.Close(); err != nil {
		return nil, false, err
	}
	c.Request.Header.Set("Content-Type", w.FormDataContentType())
	return &buf, true, nil
}

func relaySub2Tool(c *gin.Context, info *relaycommon.RelayInfo) *types.NewAPIError {
	storage, err := common.GetBodyStorage(c)
	if err != nil {
		return types.NewError(err, types.ErrorCodeReadRequestBodyFailed)
	}
	if apiErr := requestplugin.PassThrough(c, info, storage); apiErr != nil {
		return apiErr
	}
	adaptor := GetAdaptor(info.ApiType)
	if adaptor == nil {
		return types.NewError(errors.New("missing channel adaptor"), types.ErrorCodeInvalidApiType)
	}
	adaptor.Init(info)
	// Only send the registered endpoint. In particular, never forward a client key in the query string.
	info.RequestURLPath = c.Request.URL.Path
	var body io.Reader = common.NewReplayableBodyReader(storage)
	textOnly := false
	if c.Request.URL.Path == "/v1/audio/transcriptions" {
		replacement, text, err := sub2TranscriptionBody(c)
		if err != nil {
			return types.NewErrorWithStatusCode(err, types.ErrorCodeInvalidRequest, 400)
		}
		if text {
			body = replacement
			textOnly = true
		}
	}
	var resp *http.Response
	if c.ContentType() == gin.MIMEMultipartPOSTForm {
		resp, err = channel.DoFormRequest(adaptor, c, info, body)
	} else {
		resp, err = channel.DoApiRequest(adaptor, c, info, body)
	}
	if err != nil {
		return types.NewErrorWithStatusCode(err, types.ErrorCodeDoRequestFailed, 502)
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		apiErr := service.RelayErrorHandler(c.Request.Context(), resp, false)
		service.ResetStatusCode(apiErr, c.GetString("status_code_mapping"))
		return apiErr
	}
	if info.OriginModelName == constant.DeepSeekTTSModel {
		media := resp.Header.Get("Content-Type")
		if !strings.HasPrefix(media, "audio/") && media != "application/octet-stream" {
			return invalidToolResponse()
		}
		c.Header("Content-Type", media)
		c.Header("X-DeepSeek-Operation-ID", resp.Header.Get("X-DeepSeek-Operation-ID"))
		n, copyErr := io.Copy(c.Writer, resp.Body)
		if copyErr != nil || n == 0 || resp.ContentLength >= 0 && n != resp.ContentLength {
			if !c.Writer.Written() {
				return invalidToolResponse()
			}
			logger.LogWarn(c, "incomplete Sub2API speech response")
			if info.Billing != nil {
				info.Billing.Refund(c)
			}
			return nil
		}
		service.PostTextConsumeQuota(c, info, &dto.Usage{}, nil)
		return nil
	}
	const maxReply = 32 << 20
	raw, err := io.ReadAll(io.LimitReader(resp.Body, maxReply+1))
	if err != nil || len(raw) > maxReply || !common.Valid(raw) || !ojson.ParseBytes(raw).IsObject() || ojson.GetBytes(raw, "error").Exists() {
		return invalidToolResponse()
	}
	billable := false
	switch info.OriginModelName {
	case constant.DeepSeekSearchModel:
		results := ojson.GetBytes(raw, "results")
		if !results.IsArray() {
			return invalidToolResponse()
		}
		billable = len(results.Array()) > 0
	case constant.DeepSeekFetchModel:
		content := ojson.GetBytes(raw, "content")
		if content.Type != ojson.String {
			return invalidToolResponse()
		}
		billable = strings.TrimSpace(content.String()) != ""
	case constant.DeepSeekASRModel, constant.DeepSeekOCRModel:
		if info.BillingRequestInput == nil || info.BillingRequestInput.ToolUsage == nil {
			return invalidToolResponse()
		}
		meter := info.BillingRequestInput.ToolUsage
		fields := []string{"usage.pages", "usage.page_count", "page_count", "pages_count"}
		if meter.Unit == "second" {
			fields = []string{"duration_ms"}
		}
		for _, field := range fields {
			v := ojson.GetBytes(raw, field)
			if !v.Exists() {
				continue
			}
			q, err := strconv.Atoi(v.Raw)
			if err != nil || q < 0 || v.Type != ojson.Number {
				return invalidToolResponse()
			}
			if meter.Unit == "second" {
				if q <= 0 || q > 120000 {
					return invalidToolResponse()
				}
				q = (q + 999) / 1000
			}
			if q > meter.Quantity {
				return invalidToolResponse()
			}
			meter.Quantity = q
			billable = q > 0
			break
		}
		if !billable {
			logger.LogWarn(c, "Sub2API returned no billable tool usage")
		}
	default:
		return invalidToolResponse()
	}
	if textOnly {
		text := ojson.GetBytes(raw, "text")
		if text.Type != ojson.String {
			return invalidToolResponse()
		}
		raw = []byte(text.String())
		resp.Header.Set("Content-Type", "text/plain; charset=utf-8")
	}
	service.IOCopyBytesGracefully(c, resp, raw)
	if billable {
		service.PostTextConsumeQuota(c, info, &dto.Usage{}, nil)
	} else if info.Billing != nil {
		info.Billing.Refund(c)
	}
	return nil
}

func invalidToolResponse() *types.NewAPIError {
	return types.NewErrorWithStatusCode(errors.New("invalid Sub2API tool response"), types.ErrorCodeBadResponse, http.StatusBadGateway, types.ErrOptionWithSkipRetry())
}
