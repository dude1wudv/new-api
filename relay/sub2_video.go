package relay

import (
	"bytes"
	"errors"
	"io"
	"net/http"
	"strings"

	"github.com/MoeForge/moego/ojson"
	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/relay/channel"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
)

// Check the final wire representation, including passthrough, before sending
// an input_video_reference to a channel shared by different users.
func checkVideoOwner(c *gin.Context, info *relaycommon.RelayInfo, raw []byte) *types.NewAPIError {
	if !isSub2Channel(info.ChannelType, info.ChannelBaseUrl) || (!bytes.Contains(raw, []byte("input_video_reference")) && !bytes.Contains(raw, []byte("\\u"))) {
		return nil
	}
	var apiErr *types.NewAPIError
	ojson.ParseBytes(raw).ForEach(func(key, input ojson.Result) bool {
		if key.String() != "input" {
			return true
		}
		input.ForEach(func(_, message ojson.Result) bool {
			message.Get("content").ForEach(func(_, part ojson.Result) bool {
				if part.Get("type").String() != "input_video_reference" || part.Get("execution").String() == "client" {
					return true
				}
				video, ok, err := service.LookupSub2Video(c, part.Get("file_id").String())
				if err != nil {
					apiErr = types.NewErrorWithStatusCode(errors.New("video storage unavailable"), types.ErrorCodeBadResponse, 503, types.ErrOptionWithSkipRetry())
				} else if !ok || video.ChannelID != info.ChannelId || info.ChannelIsMultiKey {
					apiErr = types.NewErrorWithStatusCode(errors.New("video file not found"), types.ErrorCodeInvalidRequest, 404, types.ErrOptionWithSkipRetry())
				}
				return apiErr == nil
			})
			return apiErr == nil
		})
		return apiErr == nil
	})
	return apiErr
}

// Only stage temporary MP4s. Sub2API also serves billable document parsing at
// this URL, which must not be reachable via the unpriced video upload path.
func validateVideoUpload(c *gin.Context) error {
	form, err := common.ParseMultipartFormReusable(c)
	if err != nil {
		return err
	}
	defer form.RemoveAll()
	purpose := form.Value["purpose"]
	files := form.File["file"]
	if len(purpose) != 1 || purpose[0] != "user_data" || len(form.Value) != 1 || len(files) != 1 || len(form.File) != 1 {
		return errors.New("expected purpose=user_data and one MP4 file")
	}
	file := files[0]
	if file.Size > 32<<20 {
		return common.ErrRequestBodyTooLarge
	}
	if !strings.HasSuffix(strings.ToLower(file.Filename), ".mp4") && file.Header.Get("Content-Type") != "video/mp4" {
		return errors.New("expected an MP4 file")
	}
	f, err := file.Open()
	if err != nil {
		return err
	}
	defer f.Close()
	var header [12]byte
	if _, err = io.ReadFull(f, header[:]); err != nil || string(header[4:8]) != "ftyp" {
		return errors.New("invalid MP4 header")
	}
	return nil
}

func Sub2VideoFile(c *gin.Context) {
	fail := func(status int, message string) {
		c.AbortWithStatusJSON(status, gin.H{"error": gin.H{"message": message, "type": http.StatusText(status)}})
	}
	info := relaycommon.GenRelayInfoOpenAI(c, nil)
	info.InitChannelMeta(c)
	if !isSub2Channel(info.ChannelType, info.ChannelBaseUrl) || info.ChannelIsMultiKey {
		fail(400, "temporary video files require a single-key Sub2API channel")
		return
	}
	info.RequestURLPath = "/v1/files"
	id := c.Param("id")
	var body io.Reader
	if c.Request.Method == http.MethodPost {
		if err := validateVideoUpload(c); err != nil {
			if errors.Is(err, common.ErrRequestBodyTooLarge) {
				fail(413, "video exceeds 32 MiB")
			} else {
				fail(400, "expected purpose=user_data and one MP4 file")
			}
			return
		}
		storage, err := common.GetBodyStorage(c)
		if err != nil {
			fail(400, "missing upload")
			return
		}
		body = common.NewReplayableBodyReader(storage)
	} else {
		video, found, err := service.LookupSub2Video(c, id)
		if err != nil {
			fail(503, "video storage unavailable")
			return
		}
		if !found || video.ChannelID != info.ChannelId {
			fail(404, "video file not found")
			return
		}
		info.RequestURLPath += "/" + id
	}
	adaptor := GetAdaptor(info.ApiType)
	if adaptor == nil {
		fail(500, "missing channel adaptor")
		return
	}
	adaptor.Init(info)
	resp, err := channel.DoApiRequest(adaptor, c, info, body)
	if err != nil {
		fail(502, "video storage request failed")
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		apiErr := service.RelayErrorHandler(c.Request.Context(), resp, false).ForClient()
		c.JSON(apiErr.StatusCode, gin.H{"error": apiErr.ToOpenAIError(common.UpstreamAddresses(c)...)})
		return
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	if err != nil || !common.Valid(raw) {
		fail(502, "invalid video storage response")
		return
	}
	if c.Request.Method == http.MethodPost {
		video := service.Sub2Video{ChannelID: info.ChannelId, Model: info.OriginModelName}
		err = service.RememberSub2Video(c, ojson.GetBytes(raw, "id").String(), ojson.GetBytes(raw, "expires_at").Int(), video)
		if err != nil {
			fail(502, "unable to register temporary video")
			return
		}
	} else if err = service.ForgetSub2Video(c, id); err != nil {
		logger.LogWarn(c, "failed to expire temporary video receipt")
	}
	service.IOCopyBytesGracefully(c, resp, raw)
}
