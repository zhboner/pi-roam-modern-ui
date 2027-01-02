# Modern UI

[English](README.md) · 简体中文

[Pi Roam](https://github.com/earendil-works/pi) 的界面插件。窗口带一层淡淡的底色，侧栏铺在底色上，对话铺在旁边的纸色上，只有输入框浮起来，颜色由你来选，亮色和暗色都有。

![Modern UI，陶土，亮色](screenshots/clay-light.png)

## 安装

```sh
pi-roam plugin install git:github.com/zhboner/pi-roam-modern-ui
```

适用于 Pi Roam 1.12。以后要更新，运行 `pi-roam plugin update`。

## 配色

在**偏好设置 → 外观 → 主色**里选。亮色和暗色跟随 Roam 自己的**主题**设置。

### 陶土 · Clay

默认配色。象牙白底，近黑的字，陶土色只用在能点的地方。

| 亮色 | 暗色 |
| --- | --- |
| ![陶土，亮色](screenshots/clay-light.png) | ![陶土，暗色](screenshots/clay-dark.png) |

### 麦浪青野 · Wheat field

亚麻底色，配草绿和麦黄。

| 亮色 | 暗色 |
| --- | --- |
| ![麦浪青野，亮色](screenshots/wheat-light.png) | ![麦浪青野，暗色](screenshots/wheat-dark.png) |

### 靛紫 · Indigo

八个单色色块之一。另外七个色块，以及滑块上的任意色相，都用同样的方式给窗口上色。

| 亮色 | 暗色 |
| --- | --- |
| ![靛紫，亮色](screenshots/indigo-light.png) | ![靛紫，暗色](screenshots/indigo-dark.png) |

### 薄荷森林 · Mint forest

奶油底色，配深绿和薄荷绿。

| 亮色 | 暗色 |
| --- | --- |
| ![薄荷森林，亮色](screenshots/mint-light.png) | ![薄荷森林，暗色](screenshots/mint-dark.png) |

### 自己选颜色

![偏好设置：主色选择器有八个色块、三套配色和一条色相滑块，下面是对话字号输入框](screenshots/accent.png)

## 字号

在**偏好设置 → 外观 → 对话字号**里，可以把消息、回答和输入框调到 10 到 20 px，标题、代码和周围的按钮会跟着变。默认 15 px。在 iPhone 上，输入框不会小于 16 px，否则 Safari 会放大整个页面。

## 设置页

设置项按组放进卡片，图标用主色。

![陶土配色的设置页，各行按组放进卡片](screenshots/settings.png)

## 手机上

![手机宽度下的陶土、靛紫和薄荷森林](screenshots/phones.png)

## 改了什么

- 对话区是整块纸色，侧栏只靠底色和它分开。
- 标签栏显示会话名。账户和插件状态在侧栏底部，手机上也一样；没有侧栏的页面仍放在右上角。
- 输入框是圆角卡片。模型和思考强度看得出是按钮，圆环显示上下文用了多少。
- 邀请按钮放在输入框下方，工作位置的左边。
- 你发的消息是彩色气泡，时间放在气泡下面。“复制回答”和“引用”是看得清的按钮。
- 回答完成后，中间说明、思考和工具调用收成一行，点一下可以展开。图片、文件和卡片照常显示，中途停止或出错的那一轮也不收起。可以在**偏好设置 → 外观 → 收起已完成的过程**里关闭。
- 手机上，长代码可以横向滚动，复制按钮始终够得着。
- 侧栏里每个项目的文件夹图标有自己的固定颜色。滚动时项目名停在顶部。搜索是 New 旁边的圆按钮。
- 需要你处理的会话会从项目移到侧栏顶部的「需要处理」分组，依次是等你回答的、失败的和有未读回答的。从分组里打开的会话会留在原位，
  等你切到别的会话才离开。「清除」会清空分组，8 秒内可以撤销。被清除的请求不会被拒绝，仍在收件箱里。
- 一天没有动静的会话会移到「未活跃」分组，各个项目的都在里面。未读、运行中、失败和置顶的会话留在原处。「未活跃」和
  「归档」固定在侧栏底部，展开时向上抬起，一次只展开一个。
- 输入框平时只占一行，点进去或开始输入后展开，发送或离开后收回一行。
- 手机上向下浏览对话时，标题、标签和输入框一起收起，往回滚或到底部时再出现。
- 设置和插件页以居中弹窗打开。手机上仍占满整页，和 Roam 一样。
- 归档会话后有 8 秒可以撤销。
- 侧栏平滑收放，发出的消息升到位，按钮按下有反馈。系统开启“减弱动态效果”后只保留淡入淡出。
- 英文用 Allo，代码用 Maple Mono，中文用 MiSans。字体随插件附带，浏览器只加载页面用到的部分。Allo 没有的字母用 Inter 显示，少数生僻汉字用系统字体显示。

## 实现方式

- `theme.module.css` 给 Roam 的设计 token 换上新值，Roam 里用到这些 token 的地方都会跟着变。
- `tab-bar.tsx`、`screen-title.tsx` 和 `composer-footer.tsx` 通过 Roam 的组件 token 替换了三个部件。
- `scroll-keep.ts` 在打开或关闭侧边面板时保住对话的阅读位置，Roam 自己会丢掉它。
- `fold-work-view.tsx` 替换 Roam 的答案页脚组件，在答案完成时收起这一轮的过程。`fold-work.ts` 按 Roam 的行 key 判断收起哪些行，Roam 更新后要检查。
- `share-button.tsx` 代替 Roam 的邀请按钮，点它等于点原来的那个。
- `palettes.module.css` 是三套配色，`accent.ts` 计算每个色相对应的外观，`text-size.ts` 管字号。
- `misans.module.css` 列出 MiSans 的各个切片。
- `island.module.css` 负责窗口和各部件的布局。它靠 `data-` 属性和 Elanor 的类名找到元素，而 Roam 不保证这些名字不变。Roam 更新后请先检查这个文件：选择器失效的地方会变回 Roam 原来的样子。
- `surfaces.module.css` 统一各页面共用的弹窗和列表：搜索和选择器、文件、终端、Changes、收件箱。哪个列表或弹窗显得不协调，在这里改，不必逐页改。
- `third-party.module.css` 让第三方插件贴合主题，每个插件一段：Browser、Quote，以及 rcarmo 的 Office、Scheduler 和图标。更新某个插件后，检查它那一段。插件用了、Roam 却没有的 token 名，在 `theme.module.css` 的 token 末尾统一映射。
- `npm run check:plugins` 检查本机 Pi 的插件哪里没跟随主题：Roam 没有的 token 名、写死的颜色和尺寸、手写控件，以及 `third-party.module.css` 里已经对不上插件的规则。安装或更新插件后运行。默认只列出上次 `npm run check:plugins -- --accept` 之后新增的问题；`-- --all` 列出全部，`-- <插件名>` 只查一个插件，关闭的也能查。它不会改动任何插件。
- `markdown.module.css` 是对话以外的 Markdown 排版：文件、文档、插件说明和改动评论。尺寸和间距取自 Obsidian 的 [Minimal](https://github.com/kepano/obsidian-minimal) 主题（MIT 许可，见 `licences/obsidian-minimal.txt`）。
- `settings.module.css` 是设置页和个人设置弹窗的样式。它用同样的方式找元素，Roam 更新后也要检查。
- `motion.module.css` 是全部动效，也用同样的方式找元素。
- `archive-notice.tsx` 在侧栏加上归档提示和撤销。它靠菜单项的 `data-coding-action` 认出归档操作。
- `project-mark.tsx` 给折叠的项目加未读标记，用的是 Roam 为侧栏行提供的注册表。只有「需要处理」分组无法显示时才会出现，
  例如无权列出会话的访客。
- `composer-line.ts` 判断输入框何时展开。桌面端 Roam 会自动聚焦输入框，所以只有手机上聚焦就展开。
- `transcript-dock.tsx` 负责输入框所在的底部区域，手机上随滚动隐藏。间距照抄自 Roam，Roam 更新后要对照检查。
- `modal-page.tsx` 把设置和插件页显示为弹窗，后面衬着侧栏。
- `inactive-rows.tsx` 按需挂载「未活跃」列表中的可见行，并保留焦点所在行。`row-window.ts` 计算渲染范围与占位高度。浏览器的页内查找只能找到已挂载的行。
- `rail-view.tsx` 代替 Roam 自己的侧栏视图，加上「未活跃」分组和固定的底部。`inactive.ts` 判断哪些会话算未活跃，
  服务端通过 `rail-sessions.ts` 列出会话。`rail-dock.tsx` 让底部一次只展开一个分组，
  并负责高度动画。`rail-new.tsx` 照抄 Roam 的「新建」按钮，因为 Roam 没有单独提供它，
  Roam 更新后要对照检查。
- `attention-rows.tsx` 绘制「需要处理」分组和「清除」。`attention.ts` 判断哪些会话需要处理以及先后顺序，`asks.ts` 读取收件箱，
  `attention-marks.ts` 记录看过的失败和清除过的请求。Roam 不记录失败时间，所以没有新消息的重试再次失败时不会重新进组。
- `list-motion.ts` 让侧栏列表在任何变化后都从原位置滑到新位置。它只比较位置，不认识具体的分组，
  所以新增分组或行时不用单独处理。会话换到别的分组时，靠 id 认出是同一行。
  被移除的行会以 `inert` 状态留在页面里，直到退场结束。项目的折叠也由它负责。
- `tree-motion.ts` 负责文件树的展开与收起。文件树用 `aria-level` 区分同级元素的层次。
- `rail-slide.tsx` 在侧栏开始滑动时就给每一栏定好最终宽度，文字只换行一次。

## 开发

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:browser  # Chrome / Chromium
```

想试用自己的副本，运行 `pi-roam plugin install <文件夹>`。改完后运行 `pi-roam apply` 生效。

## 许可证

插件自己的代码采用 [MIT 许可证](LICENSE)。`fonts/` 里的字体不在其中，各有各的许可证。

Allo、Inter 和 Maple Mono 采用 SIL Open Font License（`fonts/*-OFL.txt`）。

本插件使用了小米的 MiSans 字体。它适用小米自己的[许可协议](fonts/misans/MiSans-License.pdf)，协议禁止改编字体，也禁止单独分发字体。字体文件原样取自 npm 包 [misans](https://github.com/dsrkafuu/misans) 5.0.0，切片由该包完成（`fonts/misans/npm-misans-LICENSE.txt`）。
