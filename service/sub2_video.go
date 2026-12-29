package service

import (
	"fmt"
	"regexp"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/pkg/cachex"
	"github.com/gin-gonic/gin"
	"github.com/samber/hot"
)

// The provider scopes files to its own API key, which is shared by many New API tokens.
// Keep only the routing receipt, never the uploaded media or either API key.
type Sub2Video struct {
	ChannelID int
	Model     string
}

const sub2VideoTTL = 15 * time.Minute

var stagedVideoID = regexp.MustCompile("^file-[0-9a-f]{32}$")
var sub2Videos = sync.OnceValue(func() *cachex.HybridCache[Sub2Video] {
	return cachex.NewHybridCache(cachex.HybridCacheConfig[Sub2Video]{
		Namespace: "sub2-video:v1", Redis: common.RDB, RedisEnabled: func() bool { return common.RedisEnabled && common.RDB != nil },
		RedisCodec: cachex.JSONCodec[Sub2Video]{},
		Memory: func() *hot.HotCache[string, Sub2Video] {
			return hot.NewHotCache[string, Sub2Video](hot.LRU, 4096).WithTTL(sub2VideoTTL).WithJanitor().Build()
		},
	})
})

func sub2VideoKey(c *gin.Context, id string) string {
	uid := common.GetContextKeyInt(c, constant.ContextKeyUserId)
	token := common.GetContextKeyInt(c, constant.ContextKeyTokenId)
	if uid <= 0 || token <= 0 || !stagedVideoID.MatchString(id) {
		return ""
	}
	return fmt.Sprintf("%d:%d:%s", uid, token, id)
}

func RememberSub2Video(c *gin.Context, id string, expires int64, video Sub2Video) error {
	key := sub2VideoKey(c, id)
	ttl := min(time.Until(time.Unix(expires, 0)), sub2VideoTTL)
	if key == "" || ttl <= 0 || video.ChannelID <= 0 {
		return fmt.Errorf("invalid staged video receipt")
	}
	return sub2Videos().SetWithTTL(key, video, ttl)
}

func LookupSub2Video(c *gin.Context, id string) (Sub2Video, bool, error) {
	key := sub2VideoKey(c, id)
	if key == "" {
		return Sub2Video{}, false, nil
	}
	return sub2Videos().Get(key)
}

func ForgetSub2Video(c *gin.Context, id string) error {
	_, err := sub2Videos().DeleteMany([]string{sub2VideoKey(c, id)})
	return err
}
