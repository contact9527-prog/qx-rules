# Quantumult X 分流规则：国内直连 · 国外代理

依据 GitHub 上维护活跃的 Quantumult X 规则源整理生成：

- 国外常用应用/服务 → `proxy`（代理）
- 国内常用应用/服务、国内 IP、局域网、私有域名 → `direct`（直连）
- 未命中任何规则的流量 → `final, proxy`（兜底代理）
- 另附 `proxy-foreign.list`：国外常用服务**独立代理规则列表**（34 个分组、3,595 条，全部固定 `proxy`），可直接作为 QX 远程分流资源引用

规则只使用 QX 内置策略 `proxy` / `direct` / `reject`，不绑定任何节点名或订阅；不含去广告、不含重写、不含 MITM，导入后按需选择自己的节点即可使用。

生成/校验日期：**2026-12-18**（远程规则会持续更新，本文档中的条数为当日快照）。

---

## 1. 文件清单

| 文件 | 作用 |
| --- | --- |
| `qx-split.conf` | 独立可用的完整 QX 配置：含最小 `[general]`、`[dns]`、`[filter_remote]`、`[filter_local]` 及空的节点/重写段。导入后补上自己的节点订阅即可。 |
| `filter-snippet.conf` | 仅含 `[filter_remote]` 与 `[filter_local]` 两段。**推荐**把这两段合并进你现有的 QX 配置，保留原有的节点、DNS、策略组等设置。 |
| `direct-cn.list` | 本地国内直连域名列表（454 条 `HOST-SUFFIX`，不含 IP），对应配置里的本地直连段，可用于参考或单独引用。 |
| `proxy-core.list` | 本地国外核心代理域名列表（287 条 `HOST-SUFFIX`，不含 IP），对应配置里的本地代理段。 |
| `proxy-foreign.list` | **独立的国外常用服务代理规则列表**（34 个分组、3,595 条：3,463 条域名/UA + 132 条 IP/ASN，全部为 `proxy`）：YouTube、Telegram、Instagram、Google、GitHub、Spotify、X、Facebook、WhatsApp、Netflix、Disney+、OpenAI、Claude、Microsoft、PayPal 等；可直接作为 QX 远程分流资源引用，用法见方式 D。 |
| `build.mjs` | 生成脚本：修改其中的分组或远程列表后运行 `node build.mjs`，会重新生成上述配置与 `manifest.json`。 |
| `manifest.json` | 生成清单：本地/远程条数、分组内容、本地直连与代理的重叠检查结果。 |
| `validate.mjs` | 校验脚本：实际下载 45 个远程规则源，检查 HTTP 状态、规则语法、规则类型、顺序和本地冲突，并输出 `validation-report.json`。 |
| `validation-report.json` | 最近一次校验报告（78 项 PASS / 0 项 FAIL）。 |
| `_src/` | 生成/校验过程中使用的缓存与探测文件，可整体删除，不影响使用。 |

### 规则规模（2026-12-18 校验结果）

| 层级 | 内容 | 数量 |
| --- | --- | --- |
| 本地优先 · 国内直连 | 微信/QQ、阿里、字节、B 站、小红书/微博/知乎、百度/网易、国内视频音乐、电商/生活、出行、手机数码、银行/运营商、国内 AI 与工具等 | 454 条域名 |
| 本地优先 · 国外代理 | AI、Google/YouTube、GitHub、社交/通讯、流媒体、游戏平台、微软、支付/云盘/百科等核心域名 | 287 条域名 |
| 远程 · 国外应用域名 | Blink 24 个应用列表 + blackmatrix7 9 个应用列表 | 33 个列表，2,458 条 |
| 远程 · 国内域名 | Repcz `ChinaDomain.list`（含 14,276 条域名/UA + 329 条 IP） | 14,605 条 |
| 远程 · 全球 CDN | Repcz `CDN.list`（沿用 Blink 方案走代理） | 4,783 条域名 |
| 远程 · 国外应用 IP | Blink 的 AI/Google/Telegram/X/Facebook/Netflix/Spotify/Twitch IP 列表 | 8 个列表，510 条 IP |
| 远程 · 国内 IP / 局域网 | Repcz `ChinaIP.list` + `Lan.list` | 5,145 + 14 条 |
| **合计** | 远程 45 个列表 + 本地规则段 758 行 | **27,515 条远程规则** |

本地 `[filter_local]` 行数构成：454 国内域名 + 287 国外域名 + 5 私有域名 + 8 条 IPv4 私有/保留段 + 3 条 IPv6 私有/回环段 + 1 条 `final, proxy` = 758 行。

---

## 2. 快速使用

> 先备份你现有的 Quantumult X 配置。远程规则从 `raw.githubusercontent.com` 拉取，QX 内更新远程资源时需要能访问这些地址；访问不稳定时见第 6 节。

### 方式 A：直接用 `qx-split.conf` 作为独立配置（适合新配置）

1. 把 `qx-split.conf` 保存到 iOS“文件”/iCloud Drive。
2. Quantumult X → 右下角“配置” → 点击右上角“…”/导入 → 选择该文件（或新建配置后粘贴全文）。
3. 打开 QX 首页，确认已选中一个节点；`proxy` 策略始终跟随首页当前选中的节点/策略。
4. 在“配置 → 节点”中导入你自己的订阅链接（本配置的 `[server_remote]` 为空），然后回到配置页点“资源解析器/更新”或重新选中该配置，触发远程过滤规则下载。
5. 在“配置 → 过滤”中确认 `filter_remote` 的 45 个条目已启用；在策略/分流测试里验证：`baidu.com` 应命中 `direct`，`google.com` 应命中 `proxy`。

注意：`qx-split.conf` 的 `[general]` 和 `[dns]` 只给了最小默认值（DNS 仅 `no-ipv6`），不含你的机场订阅、自定义 DNS、复写、MitM 等。已有成熟配置时优先用方式 B。

### 方式 B：合并 `filter-snippet.conf` 到现有配置（推荐）

1. 打开 `filter-snippet.conf`，复制其中 `[filter_remote]` 与 `[filter_local]` 两段。
2. 打开现有 QX 配置，找到原有的 `[filter_remote]` 和 `[filter_local]` 段，**整体替换**为片段中的两段（保留你的 `[general]`、`[dns]`、`[policy]`、`[server_remote]`、`[server_local]`、`[rewrite_*]`、`[task_*]`、`[mitm]` 等全部其他段）。
3. 同一个配置里每个段名只保留一份，避免出现两个 `[filter_remote]` 或 `[filter_local]`。
4. 如果你原有 `[filter_local]` 里还有自定义规则，把自定义规则放到 `final, proxy` 之前；如果自定义规则与本地直连/代理段里的域名存在后缀包含关系，保留更具体的那条即可。
5. 保存配置并更新远程资源；确认节点已选中。

### 方式 C：只采用远程规则

在现有配置的 `[filter_remote]` 顶部，按 `filter-snippet.conf` 中的顺序粘贴 45 行远程规则；在 `[filter_local]` 末尾保留 `final, proxy`，可按需追加 `filter-snippet.conf` 中 `final` 之前的本地规则。只采用远程规则时，国内直连完全由 `CN-Domain.list` 负责，国外应用由 Blink / blackmatrix7 列表负责。

### 方式 D：单独使用国外分流规则（`proxy-foreign.list`）

`proxy-foreign.list` 把国外常用服务单独整理成一份纯规则列表，共 **34 个分组、3,595 条规则**（3,463 条域名/UA + 132 条 IP/ASN），每条规则第三列固定为 `proxy`，不依赖任何自定义策略组或节点名。

远程分流资源链接（任选其一）：

- raw：`https://raw.githubusercontent.com/contact9527-prog/qx-rules/main/proxy-foreign.list`
- jsDelivr：`https://cdn.jsdelivr.net/gh/contact9527-prog/qx-rules@main/proxy-foreign.list`

用法：

1. **加入现有配置（推荐，保留原有国内直连与兜底）**：在 `[filter_remote]` 的**最前面**（至少排在国内直连列表 `CN-Domain` 之前）加入下面一行，然后保存并更新远程资源：

   ```
   https://raw.githubusercontent.com/contact9527-prog/qx-rules/main/proxy-foreign.list, tag=Foreign-Proxy, force-policy=proxy, update-interval=86400, opt-parser=false, enabled=true
   ```

2. **或在 Quantumult X 内添加远程分流资源**：在“配置 → 分流/资源”中新增远程分流，填入上面的 raw 或 jsDelivr 链接，策略选 `proxy`（或保持规则内的 `proxy`），并把该资源移到国内直连规则之前。
3. **只想要“列表内国外服务走代理、其余直连”**：把 `[filter_local]` 的兜底改成 `final, direct`（已有主配置时按原兜底保持不变）。列表未收录的国外网站会继续走兜底，按需补充即可。

分组与条数（括号内为“域名/UA + IP/ASN”）：YouTube 196（193+3）、Telegram 54（26+28）、Instagram 4、Threads 2、Google 719（714+5）、GitHub 72、Spotify 34（32+2）、X (Twitter) 36（28+8）、Facebook 585（547+38）、WhatsApp 11、Discord 29、Reddit 8、LinkedIn 12、Pinterest 23、Slack 11、LINE 37（21+16）、Netflix 39、Disney+ 178、HBO Max 51、Hulu 59、Prime Video 30、TikTok 95、Twitch 49（37+12）、Steam 84（72+12）、Epic Games 15、OpenAI / ChatGPT 35（32+3）、Anthropic / Claude 4、Google Gemini 13、GitHub Copilot 51（47+4）、AI 服务汇总 92（91+1）、Microsoft 712、PayPal 248、Notion 6、Figma 1。合计 **3,595 条**。

顺序与注意事项：

- 每个分组先列域名/UA 规则（`HOST`、`HOST-SUFFIX`、`HOST-KEYWORD`、`HOST-WILDCARD`、`USER-AGENT`），全部 `IP-CIDR`、`IP6-CIDR`、`IP-ASN` 规则按服务分组统一放在文件末尾；QX 会优先评估域名类规则，避免 IP 规则抢先命中。
- 同一服务内部已去重；跨服务重叠的条目保留，方便每个分组单独阅读；所有分组策略一致为 `proxy`，重叠不影响结果。
- Netflix 仅保留 39 条域名规则，未合并其 400+ 条 IP 段，避免规则膨胀和 CDN 误伤；Telegram、Google、Facebook 等保留了来源中的 IP/ASN 段。
- 规则来自 `byyoshen/Blink` 与 `blackmatrix7/ios_rule_script` 的 Quantumult X 规则；来源中的策略占位符已统一改写为 `proxy`。

---

## 3. 分流逻辑与顺序

### 3.1 QX 的匹配过程

1. 先匹配 `[filter_local]` 中 `final` 之前的本地规则，命中即停。
2. 再按出现顺序匹配 `[filter_remote]`，命中即停。
3. 全部未命中时执行 `[filter_local]` 的 `final, proxy`。

因此本地规则天然优先于远程规则，本地段适合放两样东西：**核心流量的离线兜底**（远程列表下载失败或尚未更新时仍能正确分流），以及**需要覆盖远程列表的例外**。

QX 的分流匹配优化会优先评估域名类规则再评估 IP 类规则；本配置仍按保守顺序排布：所有域名/应用规则在前，纯 IP 规则在后，减少 IPv4/IPv6 解析，避免 IP 规则抢先命中应用域名。

### 3.2 本地 `[filter_local]` 的顺序

| 顺序 | 内容 | 策略 |
| --- | --- | --- |
| 1 | 国内常用软件/服务域名（454 条 `host-suffix`，含 `bilibili.com` 等国内 B 站域名；已排除 `bilibili.tv`、`biliintl.com` 国际站） | `direct` |
| 2 | 国外核心软件/服务域名（287 条 `host-suffix`，覆盖 AI、Google/YouTube、GitHub、社交、流媒体、游戏平台、微软、支付/云盘/百科等） | `proxy` |
| 3 | 私有/本地域名：`local`、`lan`、`localdomain`、`home.arpa`、`intranet` | `direct` |
| 4 | 私有/保留 IPv4 段：`10/8`、`100.64/10`、`127/8`、`169.254/16`、`172.16/12`、`192.168/16`、`224/4`、`255.255.255.255/32` | `direct` |
| 5 | IPv6 回环/私有段：`::1/128`、`fc00::/7`、`fe80::/10` | `direct` |
| 6 | `final, proxy` | `proxy` |

本地直连域名与本地代理域名已做重叠检查（包括父子后缀包含关系），结果 0 冲突。

### 3.3 远程 `[filter_remote]` 的顺序

| 顺序 | 列表 | 策略 | 说明 |
| --- | --- | --- | --- |
| 1 | Blink 24 个应用 `-nonip.conf` / `-domainset.conf`（AI、Google、YouTube、GitHub、Telegram、X、Facebook、Instagram、Threads、WhatsApp、Netflix、Disney+、HBO Max、Hulu、Prime Video、Paramount+、Spotify、TikTok、Twitch、Steam、LINE、PayPal、Suno、SiriAI） | `proxy` | 纯域名/非 IP 列表 |
| 2 | blackmatrix7 9 个应用列表（Microsoft、Discord、Reddit、LinkedIn、Slack、Notion、Figma、Pinterest、Epic） | `proxy` | 校验确认 0 条 IP 规则 |
| 3 | Repcz `ChinaDomain.list` | `direct` | 14,605 条，含 329 条 IP；位于所有应用域名之后 |
| 4 | Repcz `CDN.list` | `proxy` | 4,783 条纯域名；沿用 Blink 的 CDN 走代理方案 |
| 5 | Blink 8 个 `-ip.conf`（AI、Google、Telegram、X、Facebook、Netflix、Spotify、Twitch） | `proxy` | 纯 IP 列表，位于域名阶段之后 |
| 6 | Repcz `ChinaIP.list` | `direct` | 5,145 条纯 IP |
| 7 | Repcz `Lan.list` | `direct` | 14 条（11 条 IP + 3 条局域网域名） |

未启用任何 `Reject` 去广告列表；需要时见第 5 节。

本地段已覆盖 741 个常用域名作为兜底；即使某个远程列表更新失败，微信、淘宝、B 站、Google、YouTube、GitHub、Netflix 等核心服务的分流仍生效。

---

## 4. 规则来源（GitHub）

| 来源 | 用途 | 链接 |
| --- | --- | --- |
| `byyoshen/Blink` | 国外应用域名/非 IP/IP 列表；配置整体结构参考 | [QuantumultX 目录](https://github.com/byyoshen/Blink/tree/main/QuantumultX) |
| `Repcz/Tool`（`X` 分支） | `ChinaDomain.list`、`CDN.list`、`ChinaIP.list`、`Lan.list` | [QuantumultX/Rules](https://github.com/Repcz/Tool/tree/X/QuantumultX/Rules) |
| `blackmatrix7/ios_rule_script` | Microsoft、Discord、Reddit、LinkedIn、Slack、Notion、Figma、Pinterest、Epic 应用列表 | [QuantumultX 规则目录](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/QuantumultX) |
| `Moli-X/Resources` | 项目调研与规则写法参考 | [QuantumultX](https://github.com/Moli-X/Resources/tree/main/QuantumultX) |
| `Semporia/Quantumult-X` | 规则源调研参考 | [GitHub](https://github.com/Semporia/Quantumult-X) |
| `app2smile/rules` | 可选的分应用去广告规则（默认未启用） | [GitHub](https://github.com/app2smile/rules) |
| `NobyDa/Profiles`、`wlaotou/Profiles`、`Koolson/Qure` | 规则与策略组生态参考（默认未启用） | [NobyDa](https://github.com/NobyDa/Profiles)、[wlaotou](https://github.com/wlaotou/Profiles)、[Koolson](https://github.com/Koolson/Qure) |

选源时排除了以下情况：

- Repcz `Proxy.list`（19,563 条、626 KB）为混合域名/IP 的超大列表，国内应用与国外应用混排，容易覆盖后面的国内直连规则，因此没有整包引入，改用应用拆分列表 + 本地兜底 + `ChinaDomain`。
- Repcz `Apple.list` 为混合 IP/UA 列表，`AppleMusic.list` 实测 404；默认未引入 Apple 专门规则，Apple 相关流量按域名/IP 自然落入 `ChinaDomain`、`CDN` 或 `final`。
- blackmatrix7 的 `Advertising.list` 体积很大（约 12.5 MB，下载曾超时），且去广告列表误伤面较广，默认不启用。

各来源规则文件的版权与许可归原仓库所有；本目录仅做筛选、排序与本地兜底整理。

---

## 5. 可选：去广告（默认关闭）

当前规则只做分流。需要去广告时，从以下方案中选一种，不要同时叠加多份大列表：

1. **Repcz `Reject.list`**（实测可下载，7,637 条：`HOST` 1,177、`HOST-SUFFIX` 6,429、`HOST-KEYWORD` 9、`IP-CIDR` 22）  
   在 `[filter_remote]` 最前面加入：
   ```
   https://raw.githubusercontent.com/Repcz/Tool/X/QuantumultX/Rules/Reject.list, tag=Reject, force-policy=reject, update-interval=86400, opt-parser=false, enabled=true
   ```
   说明：列表内含 22 条 `IP-CIDR`，属于混合列表。QX 默认的分流匹配优化会先评估域名规则；若发现顺序异常，把该列表中的 `IP-CIDR` 行剔除或拆分后再使用。
2. **app2smile 分应用去广告列表**：按需勾选 B 站、贴吧、知乎等单个服务的 `*-ad-qx.list`，放在 `[filter_remote]` 最前面，`force-policy=reject`。这类列表较小、误伤面可控；其中 B 站列表当前只包含一条 `HOST,grpc.biliapi.net,REJECT`，启用前先在 QX 日志确认该服务仍可正常使用。
3. **blackmatrix7 `AdvertisingLite`**：比完整版小，但仍有约 1.4 MB；如使用，先确认 QX 远程资源下载正常，再在日志中观察误拦截情况。

去广告列表可能与签到、激励视频、开屏广告回调、部分登录流程冲突；遇到问题时先禁用对应列表，不必调整分流规则。

---

## 6. 常见修改

### 6.1 新增/删除/改策略（推荐改 `build.mjs` 后重建）

1. 新增国内直连域名：在 `build.mjs` 的 `CN_DIRECT_GROUPS` 对应分组里加域名；新增国外代理域名：加到 `FOREIGN_PROXY_GROUPS`。
2. 修改后运行：
   ```
   cd qx-rules
   node build.mjs
   QX_VALIDATE_PROXY=http://127.0.0.1:7897 node validate.mjs
   ```
   （远程源可直接访问时，第二行直接用 `node validate.mjs`。）
3. 不想改脚本时，也可直接在 `[filter_local]` 的 `final, proxy` 之前加一行：
   ```
   host-suffix, example.com, direct
   ```
   或
   ```
   host-suffix, example.com, proxy
   ```
   需要覆盖远程列表时，把更具体的 `host-suffix` 放在其他本地规则之前；同一域名及其子域不要同时写 `direct` 与 `proxy`。
4. 新增远程应用：在 `filter-snippet.conf` 与 `qx-split.conf` 的 `[filter_remote]` 域名阶段（`CN-Domain` 之前）加一行 `URL, tag=..., force-policy=proxy, update-interval=86400, opt-parser=false, enabled=true`。新增的列表应只含域名类规则；含 IP 规则的混合列表需放到 IP 阶段或先拆分。

### 6.2 改单个应用的策略

- 直接改对应远程行的 `force-policy=proxy` / `direct`（`qx-split.conf` 和 `filter-snippet.conf` 两处都改，或重新运行 `build.mjs`）。
- 或保留远程行不动，在本地段顶部加更具体的 `host-suffix, 域名, direct|proxy` 覆盖。QX 本地段先匹配，且更具体的后缀应排在前面。

### 6.3 CDN 想改为直连

`CDN.list` 默认按 Blink 方案走 `proxy`，用于让国内也能访问的全球 CDN 走同一出口、减少部分站点资源加载异常。想节省代理流量时，把 `build.mjs` 中 `REMOTE_CN` 里的 `CDN.list` 策略由 `proxy` 改为 `direct` 并重建（或在 `qx-split.conf`、`filter-snippet.conf` 中把 `tag=Global-CDN` 那一行的 `force-policy=proxy` 改为 `direct`）。校验脚本只检查域名/排序/语法，不评价 CDN 走哪条策略更快，改后请按实际网络体验取舍。

### 6.4 自定义策略组（进阶，可选）

本配置刻意只用内置 `proxy`，避免导入后策略组名对不上。若想按 AI、流媒体、Telegram 分别选节点：

1. 在现有配置的 `[policy]` 中新增自定义策略组（组名不要用 QX 保留的 `Proxy`），例如静态组：
   ```
   static=AI, <节点名A>, <节点名B>
   ```
   或按 QX 的 `url-latency-benchmark` 语法定义测速组。
2. 把需要分组的远程行中的 `force-policy=proxy` 改成 `force-policy=AI` 等组名（本地段对应规则也把第三列 `proxy` 改为组名）。
3. 保存并测试策略命中；组内引用的节点名需与你的订阅节点名一致。

### 6.5 远程源拉取失败时

QX 直接拉取 `raw.githubusercontent.com`，国内网络下可能间歇失败或很慢。处理方式：

- 先确认 QX 当前网络和节点可用，再在配置页手动更新远程资源；
- 或者把 `[filter_remote]` 中的 URL 前缀替换为当前可用的 GitHub raw 加速镜像（替换后逐个确认可下载）；`build.mjs` 里的源同样替换后再重建；
- 或者下载规则文件后放到自己的静态托管，改成本地可访问的 HTTPS 地址。

修改后运行 `node validate.mjs`（必要时设 `QX_VALIDATE_PROXY`）确认 45 个远程源全部 200。

---

## 7. 校验说明

`validate.mjs` 实际执行了以下检查（每次运行都会重新请求远程源并写入 `validation-report.json`）：

- 本地配置必需段是否齐全，`final` 是否唯一且位于 `[filter_local]` 末尾；
- 本地规则是否重复、域名格式是否合规、策略是否为内置 `proxy`/`direct`/`reject`、本地直连与代理之间是否存在后缀包含冲突；
- `qx-split.conf` 与 `filter-snippet.conf` 的 `[filter_local]`、`[filter_remote]` 是否完全一致；
- 45 个远程 URL 是否 HTTPS、HTTP 200、非空、规则类型合法、字段数不少于 3；
- 所有被要求为“域名列表”的应用远程列表是否 0 条 IP 规则；
- 远程顺序是否为：纯域名代理应用列表 → `CN-Domain`（直连）→ `Global-CDN`（代理）→ 纯 IP 列表 → `CN-IP`（直连）；
- `manifest.json` 的本地/远程计数是否与实际配置一致。

最近一次结果：**PASS 78，FAIL 0，45/45 远程列表下载成功，远程规则合计 27,515 条**。详见 `validation-report.json`。

---

## 8. 已知限制

- **仅负责分流**：不含节点、订阅、DNS 自定义、去广告、复写、MITM；独立配置里 `[general]`、`[dns]` 为最小默认值，导入后需自行补上订阅节点并选中节点。
- **兜底策略是代理**：未命中本地与远程规则的流量都会走 `proxy`。这与“国外分流”目标一致；如果改成 `final, direct`，未收录的国外站点会直连。
- **列表有时效性**：远程规则条数与内容会随上游仓库变化；本次快照为 2026-12-18。
- **名单无法覆盖所有情况**：新应用、纯 IP 访问、QUIC/DoH、CDN 动态调度域名可能不在列表中，此时依赖 `final, proxy` 兜底；国内未收录的新域名也可能被兜底带到代理。
- **流媒体解锁与地区解锁**：本配置不区分流媒体节点地区，`proxy` 使用当前选中节点；Netflix、Disney+ 等能否解锁取决于节点与账号地区。
- **IPv6**：完整配置的 `[dns]` 带 `no-ipv6`，仅保留 IPv6 回环/私有段直连规则；需要 IPv6 分流时，在你的现有配置中移除 `no-ipv6` 并补充 IPv6 DNS。
- **默认不含 Apple 专用规则**：`AppleServers`/`AppleMusic` 等专项规则未纳入，Apple 流量按 `CN-Domain`、`Global-CDN`、IP 列表和 `final` 自然分流；需要精细控制时可在 `build.mjs` 中追加对应远程列表（注意避开混合 IP/UA 的超大 Apple 列表和 404 文件）。

---

## 9. 重新生成

```
cd qx-rules
node build.mjs
QX_VALIDATE_PROXY=http://127.0.0.1:7897 node validate.mjs
```

`build.mjs` 无第三方依赖，使用 Node.js 内置模块即可运行。`_src/` 中的探测文件、缓存下载可随时删除；`validate.mjs` 会按需重建 `_src/validation/`。如果修改了远程源，请同步更新本 README 的来源表和校验结果。
