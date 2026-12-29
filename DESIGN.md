# 模型价格页

API 使用者在 /pricing 按分组比较模型费用。先确认分组和模型，再看价格、计费单位与缓存费用，最后打开模型详情核对计费条件。

## 组件和布局

- 沿用 web/components.json 的 shadcn base-nova 和现有价格卡片、表格单元格。颜色、圆角、字体取自 web/src/styles/theme.css 和 theme-presets.css，通过 index.css 加载。
- 参考 [Carbon 间距](https://carbondesignsystem.com/elements/spacing/overview/)，区分控件内距和卡片间距。卡片网格默认 gap-3，从 sm 起使用 gap-4。
- 参考 [Ant Design 布局](https://ant.design/docs/spec/layout)，宽屏固定筛选栏宽度，结果区随窗口伸缩。卡片默认单列，md 起两列，xl 起三列，xl 起左侧筛选栏宽 280 CSS px。

## 验收路径

在 /pricing 切换全部分组与指定分组，对照卡片、列表和详情的价格及单位。全部分组按供应商可用分组核价，指定分组核对相应表达式。检查图片档位和节假日条件。

在手机、桌面和 sm、md、xl 两侧检查长模型名、价格换行、遮挡及键盘焦点。复验深浅主题和减少动态效果设置。
