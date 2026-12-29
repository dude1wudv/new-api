package relay

import (
	"bytes"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/relay/helper"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/config"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func sub2Context(t *testing.T, base, model string, req *http.Request) (*gin.Context, *httptest.ResponseRecorder) {
	t.Helper()
	rec := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(rec)
	c.Request = req
	common.SetContextKey(c, constant.ContextKeyOriginalModel, model)
	common.SetContextKey(c, constant.ContextKeyChannelType, constant.ChannelTypeSub2API)
	common.SetContextKey(c, constant.ContextKeyChannelBaseUrl, base)
	common.SetContextKey(c, constant.ContextKeyChannelId, 7)
	common.SetContextKey(c, constant.ContextKeyChannelKey, "test-channel")
	common.SetContextKey(c, constant.ContextKeyTokenId, 11)
	common.SetContextKey(c, constant.ContextKeyUserId, 23)
	common.SetContextKey(c, constant.ContextKeyUsingGroup, "default")
	common.SetContextKey(c, constant.ContextKeyUserGroup, "default")
	t.Cleanup(func() { common.CleanupBodyStorage(c) })
	return c, rec
}

func sub2Multipart(t *testing.T, path, filename, data string, fields map[string]string) *http.Request {
	t.Helper()
	var b bytes.Buffer
	w := multipart.NewWriter(&b)
	for k, v := range fields {
		require.NoError(t, w.WriteField(k, v))
	}
	part, err := w.CreateFormFile("file", filename)
	require.NoError(t, err)
	_, err = io.WriteString(part, data)
	require.NoError(t, err)
	require.NoError(t, w.Close())
	req := httptest.NewRequest(http.MethodPost, path, &b)
	req.Header.Set("Content-Type", w.FormDataContentType())
	return req
}

func TestSub2Tools(t *testing.T) {
	saved := map[string]string{}
	require.NoError(t, config.GlobalConfig.SaveToDB(func(k, v string) error { saved[k] = v; return nil }))
	batch, log := common.BatchUpdateEnabled, common.LogConsumeEnabled
	common.BatchUpdateEnabled, common.LogConsumeEnabled = true, false
	t.Cleanup(func() {
		common.BatchUpdateEnabled, common.LogConsumeEnabled = batch, log
		require.NoError(t, config.GlobalConfig.LoadFromDB(saved))
	})
	require.NoError(t, config.GlobalConfig.LoadFromDB(map[string]string{
		"billing_setting.billing_mode": `{"deepseek-ocr":"tiered_expr","deepseek-asr":"tiered_expr","deepseek-tts":"tiered_expr"}`,
		"billing_setting.billing_expr": `{"deepseek-ocr":"tier(\"request\",fixed(0.0015))","deepseek-asr":"tier(\"request\",fixed(0.78))","deepseek-tts":"tier(\"request\",fixed(3))"}`,
	}))
	for _, tc := range []struct {
		path, model, json, reply string
		want                     int
		bad                      bool
	}{
		{"/v1/tools/search", "deepseek-search", `{"query":"example","count":1}`, `{"results":[{}]}`, 375, false},
		{"/v1/tools/fetch", "deepseek-fetch", `{"url":"https://example.org"}`, `{"content":" "}`, 0, false},
		{"/v1/chat/completions", "deepseek-search", `{"model":"deepseek-search","query":"example","stream":true}`, `{"results":[{}]}`, 375, false},
		{"/v1/responses", "deepseek-fetch", `{"model":"deepseek-fetch","input":"https://example.org"}`, `{"content":"ok"}`, 375, false},
		{"/v1/tools/ocr", "deepseek-ocr", "", `{"usage":{"page_count":3}}`, 2250, false},
		{"/v1/tools/ocr", "deepseek-ocr", "", `{"pages_count":1001}`, 0, true},
		{"/v1/tools/asr", "deepseek-asr", "", `{"text":"voice","duration_ms":1001}`, 217, false},
		{"/v1/tools/asr", "deepseek-asr", "", `{"text":"voice"}`, 0, false},
		{"/v1/tools/asr", "deepseek-asr", "", `{"duration_ms":120001}`, 0, true},
		{"/v1/audio/transcriptions", "deepseek-asr", "", `{"text":"voice","duration_ms":3000}`, 325, false},
		{"/v1/audio/speech", "deepseek-tts", `{"model":"deepseek-tts","input":"你B"}`, "wav", 450, false},
		{"/v1/tools/tts", "deepseek-tts", `{"text":"abc中","filter_markdown":false}`, "wav", 750, false},
	} {
		t.Run(tc.path, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				assert.Equal(t, tc.path, r.URL.Path)
				assert.Empty(t, r.URL.RawQuery)
				assert.Equal(t, "Bearer test-channel", r.Header.Get("Authorization"))
				if tc.json == "" {
					f, _, err := r.FormFile("file")
					if !assert.NoError(t, err) {
						return
					}
					defer f.Close()
					b, err := io.ReadAll(f)
					assert.NoError(t, err)
					assert.Equal(t, "sample", string(b))
					assert.Empty(t, r.FormValue("response_format"))
				} else {
					b, err := io.ReadAll(r.Body)
					assert.NoError(t, err)
					assert.JSONEq(t, tc.json, string(b))
				}
				w.Header().Set("Content-Type", "application/json")
				if tc.reply == "wav" {
					w.Header().Set("Content-Type", "audio/wav")
				}
				w.Header().Set("X-DeepSeek-Operation-ID", "operation-test")
				_, _ = io.WriteString(w, tc.reply)
			}))
			defer server.Close()
			req := httptest.NewRequest("POST", tc.path, strings.NewReader(tc.json))
			req.Header.Set("Content-Type", "application/json")
			if tc.json == "" {
				fields := map[string]string{}
				if tc.path == "/v1/tools/ocr" {
					fields["purpose"] = "text_recognition"
				}
				if tc.path == "/v1/audio/transcriptions" {
					fields["model"] = tc.model
					fields["response_format"] = "text"
				}
				req = sub2Multipart(t, tc.path, "test.bin", "sample", fields)
			}
			c, rec := sub2Context(t, server.URL, tc.model, req)
			if !strings.HasPrefix(tc.path, "/v1/tools/") {
				require.True(t, IsSub2ToolAlias(c))
			}
			request, err := helper.GetAndValidateRequest(c, types.RelayFormatDeepSeekTools)
			require.NoError(t, err)
			info, err := relaycommon.GenRelayInfo(c, types.RelayFormatDeepSeekTools, request, nil)
			require.NoError(t, err)
			require.NoError(t, reserveSub2ToolUsage(c, info))
			tokens, err := service.CountRequestToken(c, request.GetTokenCountMeta(), info)
			require.NoError(t, err)
			assert.Zero(t, tokens)
			price, err := helper.ModelPriceHelper(c, info, 0, request.GetTokenCountMeta())
			require.NoError(t, err)
			assert.GreaterOrEqual(t, price.QuotaToPreConsume, tc.want)
			bill := &recordedSettlement{}
			info.Billing = bill
			apiErr := DeepSeekToolsHelper(c, info)
			if tc.bad {
				require.NotNil(t, apiErr)
				assert.Equal(t, 502, apiErr.StatusCode)
				assert.Empty(t, bill.settled)
				return
			}
			require.Nil(t, apiErr)
			assert.Equal(t, 200, rec.Code)
			assert.Equal(t, "operation-test", rec.Header().Get("X-DeepSeek-Operation-ID"))
			if tc.path == "/v1/audio/transcriptions" {
				assert.Equal(t, "voice", rec.Body.String())
			} else {
				assert.Equal(t, tc.reply, rec.Body.String())
			}
			if tc.want == 0 {
				assert.True(t, bill.refunded)
				assert.Empty(t, bill.settled)
			} else {
				assert.Equal(t, []int{tc.want}, bill.settled)
			}
		})
	}
}

func TestSub2VideoLifecycle(t *testing.T) {
	const id = "file-0123456789abcdef0123456789abcdef"
	const mp4 = "\x00\x00\x00\x18ftypmp42"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		assert.Equal(t, "Bearer test-channel", r.Header.Get("Authorization"))
		assert.Empty(t, r.URL.RawQuery)
		w.Header().Set("Content-Type", "application/json")
		if r.Method == "POST" {
			assert.Equal(t, "/v1/files", r.URL.Path)
			assert.Equal(t, "user_data", r.FormValue("purpose"))
			_, _ = fmt.Fprintf(w, `{"id":"%s","expires_at":%d}`, id, time.Now().Add(15*time.Minute).Unix())
		} else {
			assert.Equal(t, "/v1/files/"+id, r.URL.Path)
			_, _ = io.WriteString(w, `{"deleted":true}`)
		}
	}))
	defer server.Close()
	const model = "gpt-6-astra"
	upload, rec := sub2Context(t, server.URL, model, sub2Multipart(t, "/v1/files?model="+model, "a.mp4", mp4, map[string]string{"purpose": "user_data"}))
	Sub2VideoFile(upload)
	require.Equal(t, 200, rec.Code, rec.Body.String())
	require.Contains(t, rec.Body.String(), id)
	const raw = `{"model":"gpt-6-astra","tools":[{"type":"video_read","execution":"server"}],"input":[{"role":"user","content":[{"type":"input_video_reference","execution":"server","file_id":"` + id + `"}]}]}`
	prepare := func(token int, pass bool) *types.NewAPIError {
		req := httptest.NewRequest("POST", "/v1/responses", strings.NewReader(raw))
		req.Header.Set("Content-Type", "application/json")
		c, _ := sub2Context(t, server.URL, model, req)
		common.SetContextKey(c, constant.ContextKeyTokenId, token)
		common.SetContextKey(c, constant.ContextKeyChannelSetting, dto.ChannelSettings{PassThroughBodyEnabled: pass})
		request, err := helper.GetAndValidateResponsesRequest(c)
		require.NoError(t, err)
		info := relaycommon.GenRelayInfoResponses(c, request)
		_, body, closeBody, apiErr := PrepareResponsesRequest(c, info, request)
		if apiErr == nil {
			defer closeBody.Close()
			data, err := io.ReadAll(body)
			require.NoError(t, err)
			assert.Contains(t, string(data), id)
			assert.Contains(t, string(data), "video_read")
		}
		return apiErr
	}
	for _, pass := range []bool{false, true} {
		require.Nil(t, prepare(11, pass))
		require.NotNil(t, prepare(12, pass))
	}
	for _, token := range []int{12, 11} {
		c, w := sub2Context(t, server.URL, model, httptest.NewRequest("DELETE", "/v1/files/"+id, nil))
		c.Params = gin.Params{{Key: "id", Value: id}}
		common.SetContextKey(c, constant.ContextKeyTokenId, token)
		Sub2VideoFile(c)
		if token == 12 {
			assert.Equal(t, 404, w.Code)
		} else {
			assert.Equal(t, 200, w.Code, w.Body.String())
		}
	}
	require.NotNil(t, prepare(11, false))
}
