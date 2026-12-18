#!/usr/bin/env node
/**
 * build.mjs — 生成 Quantumult X 分流配置（国内直连 / 国外代理）
 *
 * 数据来源（GitHub）：
 *   - byyoshen/Blink            https://github.com/byyoshen/Blink
 *   - Repcz/Tool (X 分支)       https://github.com/Repcz/Tool
 *   - blackmatrix7/ios_rule_script https://github.com/blackmatrix7/ios_rule_script
 *   - Moli-X/Resources          https://github.com/Moli-X/Resources（规则/排序思路参考）
 *
 * 用法：node build.mjs
 * 输出：qx-split.conf / filter-snippet.conf / direct-cn.list / proxy-core.list / manifest.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

const BLINK = 'https://raw.githubusercontent.com/byyoshen/Blink/main/QuantumultX/';
const BM7 = 'https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/QuantumultX/';
const REPCZ = 'https://raw.githubusercontent.com/Repcz/Tool/X/QuantumultX/Rules/';

/* ------------------------------------------------------------------ *
 * 1. 远程规则列表（全部为域名/非 IP 规则，按顺序匹配）
 * ------------------------------------------------------------------ */

// Blink：国外应用域名规则（domain / nonip 版本，均不含 IP 规则）
const REMOTE_APPS = [
  // [显示名, 仓库相对路径]
  ['AI', 'AI-nonip.conf'],
  ['Google', 'Google-nonip.conf'],
  ['YouTube', 'YouTube-nonip.conf'],
  ['GitHub', 'GitHub-domainset.conf'],
  ['Telegram', 'Telegram-domainset.conf'],
  ['X', 'X-domainset.conf'],
  ['Facebook', 'Facebook-domainset.conf'],
  ['Instagram', 'Instagram-domainset.conf'],
  ['Threads', 'Threads-domainset.conf'],
  ['WhatsApp', 'WhatsApp-domainset.conf'],
  ['Netflix', 'Netflix-nonip.conf'],
  ['Disney+', 'Disney-nonip.conf'],
  ['HBO Max', 'HBO-nonip.conf'],
  ['Hulu', 'Hulu-nonip.conf'],
  ['Prime Video', 'PrimeVideo-nonip.conf'],
  ['Paramount+', 'ParamountPlus-nonip.conf'],
  ['Spotify', 'Spotify-nonip.conf'],
  ['TikTok', 'TikTok-nonip.conf'],
  ['Twitch', 'Twitch-nonip.conf'],
  ['Steam', 'Steam-domainset.conf'],
  ['LINE', 'LINE-domainset.conf'],
  ['PayPal', 'PayPal-nonip.conf'],
  ['Suno', 'Suno-domainset.conf'],
  ['Siri AI', 'SiriAI-domainset.conf'],
];

// blackmatrix7：补充的海外应用（这些列表不含 IP-CIDR，可直接放在域名阶段）
const REMOTE_BM7 = [
  'Microsoft',
  'Discord',
  'Reddit',
  'LinkedIn',
  'Slack',
  'Notion',
  'Figma',
  'Pinterest',
  'Epic',
];

// Blink：国外应用的 IP 规则，必须放在所有域名规则之后
const REMOTE_IPS = [
  ['AI-IP', 'AI-ip.conf'],
  ['Google-IP', 'Google-ip.conf'],
  ['Telegram-IP', 'Telegram-ip.conf'],
  ['X-IP', 'X-ip.conf'],
  ['Facebook-IP', 'Facebook-ip.conf'],
  ['Netflix-IP', 'Netflix-ip.conf'],
  ['Spotify-IP', 'Spotify-ip.conf'],
  ['Twitch-IP', 'Twitch-ip.conf'],
];

// Repcz：国内域名/CDN/IP/局域网
const REMOTE_CN = [
  // [URL, 名称, 策略]
  [`${REPCZ}ChinaDomain.list`, 'CN-Domain', 'direct'],
  [`${REPCZ}CDN.list`, 'Global-CDN', 'proxy'],
];

const REMOTE_IP_TAIL = [
  [`${REPCZ}ChinaIP.list`, 'CN-IP', 'direct'],
  [`${REPCZ}Lan.list`, 'LAN', 'direct'],
];

/* ------------------------------------------------------------------ *
 * 2. 本地优先规则（filter_local，优先级高于远程列表）
 * ------------------------------------------------------------------ */

const CN_DIRECT_GROUPS = [
  ['微信 / QQ / 腾讯', `
    qq.com qq.com.cn qq.cn qqmail.com qmail.com url.cn qzone.com
    wechat.com weixin.com weixin.qq.com weixinbridge.com servicewechat.com wechatpay.com tenpay.com
    tencent.com tencent-cloud.com tencent-cloud.net tencent-cloud.cn tencentcs.com tencentcloud.com
    tencentgame.com tencentgames.com tencentmusic.com tencentmap.com wegame.com wegame.com.cn
    qcloud.com myqcloud.com qcloudcdn.com qcloudimg.com qcloudcos.com qcloudapps.com
    gtimg.com gtimg.cn qpic.cn qlogo.cn imqq.com weiyun.com qidian.com qqmusic.com soso.com
    tencent-cloud.org y.qq.com v.qq.com
  `],
  ['阿里巴巴 / 蚂蚁 / 阿里系', `
    taobao.com taobao.net taobaocdn.com tbcdn.cn tmall.com tmall.hk 1688.com
    alibaba.com alibaba.com.cn alicdn.com alicdn.net aliimg.com alimama.com alimama.cn tanx.com mmstat.com
    alipay.com alipay.cn alipayobjects.com alipaydns.com alipay.hk
    aliyun.com aliyun-inc.com aliyuncdn.com aliyuncs.com alibabacloud.com aliyundrive.com aliyundrive.net
    alidns.com alidns.cn antgroup.com antfin.com aliwork.com yuque.com hichina.com
    xianyu.mobi goofish.com dingtalk.com dingtalkapps.com cainiao.com cainiao.com.cn
    ele.me eleme.cn elemecdn.com uc.cn ucweb.com uczzd.cn quark.cn youku.com ykimg.com tudou.com
    amap.com autonavi.com gaode.com fliggy.com alitrip.com
  `],
  ['字节跳动 / 抖音 / 飞书', `
    douyin.com douyinact.com douyincdn.com douyinpic.com douyinstatic.com douyinvod.com
    douyinec.com douyinliving.com douyinshortvideo.com douyinmusicvideo.com douyinvideo.net
    amemv.com amemv.cn bytedance.com bytedance.cn bytedance.net byted.org byted-static.com
    bytecdn.cn bytecdn.com byteimg.com bytednsdoc.com bytegoofy.com pstatp.com snssdk.com
    toutiao.com toutiaoimg.com toutiaostatic.com ixigua.com ixiguavideo.com
    feishu.cn feishu.net jianying.com jianyingapp.com qishui.com doubao.com
    volcengine.com volces.com baike.com fanqienovel.com changdunovel.com dongchedi.com
  `],
  ['哔哩哔哩（国内站，不含国际站 bilibili.tv / biliintl）', `
    bilibili.com bilibili.cn bilibili.cc bilibili.net b23.tv
    biliapi.com biliapi.net bilivideo.com bilivideo.cn bilivideo.net
    hdslb.com hdslb.net hdslb.org biliimg.com
    bili22.cn bili2233.cn bili23.cn bili33.cn
    bilicdn1.com bilicdn2.com bilicdn3.com bilicdn4.com bilicdn5.com
    biligame.com biligame.cn biligame.net biligame.co
    bilibiligame.com bilibiligame.cn bilibiligame.net bilibilipay.com bilibilipay.cn
    bilicomics.com biligo.com acg.tv acgvideo.com
  `],
  ['小红书 / 微博 / 知乎 / 豆瓣', `
    xiaohongshu.com xhscdn.com xhscdn.net xhslink.com xhsstatic.com
    weibo.com weibo.cn weibocdn.com sina.com sina.com.cn sina.cn sinaimg.cn sinaimg.com
    t.cn zhihu.com zhimg.com douban.com doubanio.com
  `],
  ['百度 / 网易 / 邮箱 / 音乐', `
    baidu.com baidu.cn baidustatic.com bdstatic.com bdimg.com bcebos.com baidubce.com
    baiducontent.com baidupcs.com hao123.com dwz.cn
    163.com 126.com 126.net 163yun.com netease.com 163.cn netease.im
    youdao.com ydstatic.com kaola.com lofter.com
    kugou.com kugou.cn kuwo.cn kuwo.com migu.cn miguvideo.com migucloud.com
  `],
  ['国内视频 / 直播 / 阅读', `
    iqiyi.com iqiyi.cn iqiyipic.com qiyi.com qy.net 71.am pps.tv
    mgtv.com hitv.com cctv.com cctv.cn cntv.cn
    douyu.com douyu.tv douyucdn.cn huya.com acfun.cn
    letv.com le.com pptv.com yy.com duowan.com
    jjwxc.net
  `],
  ['快手', `
    kuaishou.com kuaishou.cn kuaishouapp.com gifshow.com kuaishouzt.com
    yximgs.com kspkg.com chenzhongtech.com
  `],
  ['本地生活 / 电商 / 物流', `
    meituan.com meituan.net meituan.cn mtyun.com dianping.com mtcdn.com sankuai.com
    dpfile.com maoyan.com
    jd.com jd.hk jd.cn 360buy.com 360buyimg.com jdpay.com jdl.com jdcloud.com jingdong.com 3.cn
    pinduoduo.com yangkeduo.com pddpic.com pddstatic.com
    vip.com vipcdn.com suning.com dangdang.com dewu.com
    sf-express.com zto.com yto.net.cn sto.cn yundaex.com jtexpress.com ems.com.cn chinapost.com.cn
  `],
  ['出行 / 旅游 / 票务', `
    ctrip.com ctripcorp.com trip.com tripcdn.com qunar.com qunarzz.com ly.com
    tuniu.com elong.com 12306.cn 12306.com 95306.cn
    didichuxing.com xiaojukeji.com didi.cn
  `],
  ['手机 / 数码 / 云盘', `
    huawei.com huawei.cn huaweicloud.com hicloud.com myhuaweicloud.com dbankcloud.com
    dbankcdn.com huaweistatic.com harmonyos.com harmonyos.cn vmall.com
    mi.com xiaomi.com xiaomi.net miui.com miui.net mi-img.com
    oppo.com oppomobile.com coloros.com heytap.com heytapmobi.com
    vivo.com vivo.com.cn vivos.com.cn iqoo.com
    oneplus.com oneplus.com.cn oneplus.net realme.com realme.cn
    honor.com hihonor.com hihonorcdn.com
    qiniu.com upyun.com jianguoyun.com 123pan.com
    sogou.com sogoucdn.com 360.cn 360.com 360safe.com qhimg.com so.com
  `],
  ['运营商 / 银行 / 支付', `
    10086.cn 10086.com 10010.com 10099.com.cn chinaunicom.com chinaunicom.cn
    chinatelecom.com.cn chinatelecom.cn chinamobile.com chinamobileltd.com 189.cn wo.cn
    unionpay.com 95516.com chinaunionpay.com
    icbc.com.cn ccb.com boc.cn bankofchina.com abchina.com bankcomm.com cmbchina.com
    psbc.com citicbank.com spdb.com.cn cib.com.cn cmbc.com.cn cebbank.com pingan.com pingan.com.cn
  `],
  ['国内 AI / 开发者 / 工具', `
    deepseek.com moonshot.cn kimi.com chatglm.cn bigmodel.cn zhipuai.cn
    minimaxi.com stepfun.com baichuan-ai.com sensetime.com sensenova.cn modelscope.cn
    iflytek.com xfyun.cn xfyun.com
    gitee.com csdn.net cnblogs.com oschina.net juejin.cn infoq.cn segmentfault.com coding.net
    wps.cn wps.com kdocs.cn docer.com kingsoft.com processon.com
  `],
  ['招聘 / 房产 / 汽车 / 医疗 / 资讯 / 教育 / 政务', `
    zhipin.com lagou.com liepin.com 51job.com 58.com ganji.com
    ke.com lianjia.com anjuke.com fang.com
    autohome.com.cn yiche.com pcauto.com.cn bitauto.com
    dxy.cn haodf.com
    people.com.cn xinhuanet.com news.cn cnr.cn chinadaily.com.cn thepaper.cn jiemian.com
    caixin.com yicai.com 36kr.com huxiu.com guancha.cn ifeng.com 21jingji.com
    chinanews.com.cn chinanews.com gmw.cn ce.cn china.com
    cnki.net cnki.com.cn wanfangdata.com.cn cqvip.com
    chaoxing.com xuetangx.com zhihuishu.com icourse163.org koolearn.com xdf.cn
    gov.cn
  `],
];

const FOREIGN_PROXY_GROUPS = [
  ['AI 服务', `
    openai.com chatgpt.com oaistatic.com oaiusercontent.com sora.com
    anthropic.com claude.ai claude.com claudeusercontent.com
    x.ai grok.com perplexity.ai poe.com mistral.ai cohere.com
    huggingface.co hf.co openrouter.ai together.ai fireworks.ai groq.com
    cursor.com cursor.sh cursor-cdn.com windsurf.com codeium.com
    midjourney.com civitai.com runwayml.com elevenlabs.io synthesia.io
    suno.com suno.ai sunostatic.com
  `],
  ['Google / YouTube', `
    google.com google.com.hk googleapis.com googlevideo.com gstatic.com googleusercontent.com
    ggpht.com gvt1.com gvt2.com ytimg.com youtube.com youtu.be withyoutube.com
    goo.gl g.co googlesource.com chromium.org android.com firebaseio.com crashlytics.com
  `],
  ['GitHub / 开发服务', `
    github.com githubusercontent.com githubassets.com github.io ghcr.io github.dev
    githubcopilot.com github.blog gitlab.com bitbucket.org stackoverflow.com stackexchange.com
    npmjs.com npmjs.org pypi.org python.org nodejs.org golang.org go.dev pkg.go.dev
    docker.com docker.io registry-1.docker.io rust-lang.org crates.io swift.org
    vercel.com vercel.app netlify.com netlify.app cloudflare.com cloudflare-dns.com workers.dev
    deno.com deno.land bun.sh maven.org gradle.org jetbrains.com yarnpkg.com pnpm.io
  `],
  ['社交 / 通讯', `
    x.com twitter.com twimg.com t.co
    facebook.com fb.com fbcdn.net fbsbx.com messenger.com m.me
    instagram.com cdninstagram.com ig.me threads.net threads.com
    whatsapp.com whatsapp.net wa.me
    telegram.org telegram.me t.me telegra.ph telegram-cdn.org tdesktop.com graph.org
    signal.org reddit.com redd.it redditmedia.com redditstatic.com
    discord.com discord.gg discordapp.com discordcdn.com
    linkedin.com licdn.com snapchat.com snap.com sc-cdn.net
    pinterest.com pinimg.com tumblr.com medium.com quora.com
    line.me line-scdn.net linecorp.com lin.ee
  `],
  ['TikTok / 国际版视频', `
    tiktok.com tiktokcdn.com tiktokv.com tiktokcdn-us.com musical.ly
    bilibili.tv biliintl.com biliintl.co iq.com viu.com viu.tv abema.tv
  `],
  ['流媒体 / 音乐', `
    netflix.com netflix.net nflxvideo.net nflximg.net nflximg.com nflxext.com
    disneyplus.com disney.com disney-plus.net disneystreaming.com dssott.com bamgrid.com disneyapi.jp
    hbomax.com max.com hbo.com hbogo.com hbogoasia.com hbomaxcdn.com
    hulu.com hulustream.com primevideo.com amazonvideo.com aiv-cdn.net
    paramountplus.com paramount.com cbs.com
    spotify.com scdn.co spotifycdn.com spoti.fi
    twitch.tv ttvnw.net jtvnw.net
    vimeo.com vimeocdn.com dailymotion.com dmcdn.net soundcloud.com sndcdn.com
    deezer.com crunchyroll.com vrv.co funimation.com
  `],
  ['游戏平台', `
    steampowered.com steamcommunity.com steamstatic.com steamcontent.com steamusercontent.com
    steamgames.com epicgames.com unrealengine.com ea.com origin.com
    blizzard.com battlenet.com playstation.com playstation.net
    xbox.com xboxlive.com nintendo.com nintendo.net
    riotgames.com leagueoflegends.com roblox.com minecraft.net mojang.com
    ubisoft.com rockstargames.com
  `],
  ['Microsoft / Office / 必应', `
    microsoft.com microsoftonline.com office.com office365.com
    live.com outlook.com msn.com bing.com azure.com azureedge.net azurewebsites.net
    visualstudio.com vsassets.io sharepoint.com onedrive.com skype.com
  `],
  ['支付 / 金融 / 云盘 / 百科', `
    paypal.com paypalobjects.com paypal.me stripe.com stripe.network
    wise.com transferwise.com revolut.com coinbase.com binance.com okx.com kraken.com
    dropbox.com dropboxusercontent.com box.com mega.nz mega.io pcloud.com 1drv.com
    archive.org wikipedia.org wikimedia.org wiktionary.org wikidata.org
  `],
  ['海外学习 / 新闻 / 购物 / 出行', `
    coursera.org udemy.com edx.org khanacademy.org duolingo.com substack.com
    nytimes.com bbc.com bbc.co.uk cnn.com theguardian.com reuters.com bloomberg.com wsj.com economist.com
    amazon.com ebay.com shein.com
    booking.com agoda.com airbnb.com expedia.com tripadvisor.com uber.com lyft.com
  `],
];

/* ------------------------------------------------------------------ *
 * 3. 工具函数
 * ------------------------------------------------------------------ */

/** 拆分空白分隔的域名清单，去重、去注释，并按“父级后缀已覆盖”精简 */
function normalizeDomains(text) {
  const raw = text.split(/\s+/).map(s => s.trim().toLowerCase()).filter(Boolean)
    .filter(s => !s.startsWith('#'));
  const unique = [...new Set(raw)];
  const sorted = [...unique].sort((a, b) => a.length - b.length || a.localeCompare(b));
  const kept = [];
  for (const d of sorted) {
    if (!/^[a-z0-9.-]+$/.test(d) || d.startsWith('.') || d.endsWith('.') || d.includes('..')) {
      throw new Error(`域名格式可疑: ${d}`);
    }
    const covered = kept.some(k => d === k || d.endsWith(`.${k}`));
    if (!covered) kept.push(d);
  }
  return { kept, rawCount: unique.length, pruned: unique.length - kept.length };
}

function buildDomains(groups) {
  const seen = new Map(); // domain -> group name
  const duplicates = [];
  const outGroups = [];
  for (const [title, text] of groups) {
    const { kept } = normalizeDomains(text);
    const final = [];
    for (const d of kept) {
      if (seen.has(d)) {
        duplicates.push([d, seen.get(d), title]);
        continue;
      }
      seen.set(d, title);
      final.push(d);
    }
    outGroups.push({ title, domains: final });
  }
  return { groups: outGroups, duplicates, all: [...seen.keys()] };
}

function makeFilterLocal(cn, foreign) {
  const lines = [];
  lines.push('[filter_local]');
  lines.push('# ===== 本地优先规则：域名类（HOST-SUFFIX）优先匹配，命中即停 =====');
  lines.push('# 说明：QX 默认开启分流匹配优化，HOST/HOST-SUFFIX 规则会先于 IP 规则评估；');
  lines.push('#       本地规则优先于远程规则，因此这里的条目可用于覆盖远程列表。');
  lines.push('');
  lines.push('# ---------- 国内常用软件 / 服务：直连 ----------');
  for (const g of cn.groups) {
    lines.push(`# ${g.title}`);
    for (const d of g.domains) lines.push(`host-suffix, ${d}, direct`);
    lines.push('');
  }
  lines.push('# ---------- 国外常用软件 / 服务：代理（远程列表拉取失败时的核心兜底） ----------');
  for (const g of foreign.groups) {
    lines.push(`# ${g.title}`);
    for (const d of g.domains) lines.push(`host-suffix, ${d}, proxy`);
    lines.push('');
  }
  lines.push('# ---------- 本地 / 私有地址：直连 ----------');
  for (const d of ['local', 'lan', 'localdomain', 'home.arpa', 'intranet']) {
    lines.push(`host-suffix, ${d}, direct`);
  }
  for (const cidr of [
    '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16',
    '172.16.0.0/12', '192.168.0.0/16', '224.0.0.0/4', '255.255.255.255/32',
  ]) {
    lines.push(`ip-cidr, ${cidr}, direct`);
  }
  for (const cidr of ['::1/128', 'fc00::/7', 'fe80::/10']) {
    lines.push(`ip6-cidr, ${cidr}, direct`);
  }
  lines.push('');
  lines.push('# 兜底：远程列表全部未命中时走代理');
  lines.push('final, proxy');
  return lines.join('\n');
}

function remoteLine(url, tag, policy) {
  return `${url}, tag=${tag}, force-policy=${policy}, update-interval=86400, opt-parser=false, enabled=true`;
}

function makeFilterRemote() {
  const lines = [];
  lines.push('[filter_remote]');
  lines.push('# ===== 远程规则：严格按「域名/非 IP → 国内域名 → CDN → 国外 IP → 国内 IP → 局域网」排序 =====');
  lines.push('# force-policy 覆盖列表内第三列的策略名；QX 远程列表按出现顺序匹配，命中即停。');
  lines.push('');
  lines.push('# ---------- 1) 国外应用：域名 / 非 IP 规则（Blink） ----------');
  for (const [name, file] of REMOTE_APPS) {
    lines.push(remoteLine(BLINK + file, `app-${name.replace(/[^A-Za-z0-9]+/g, '')}`, 'proxy'));
  }
  lines.push('');
  lines.push('# ---------- 2) 国外应用：补充域名规则（blackmatrix7，均为非 IP 列表） ----------');
  for (const name of REMOTE_BM7) {
    lines.push(remoteLine(`${BM7}${name}/${name}.list`, `app-${name}`, 'proxy'));
  }
  lines.push('');
  lines.push('# ---------- 3) 国内域名 → 直连；全球 CDN → 代理（Blink 方案） ----------');
  for (const [url, tag, policy] of REMOTE_CN) lines.push(remoteLine(url, tag, policy));
  lines.push('');
  lines.push('# ---------- 4) 国外应用 IP 规则（必须位于所有域名规则之后） ----------');
  for (const [tag, file] of REMOTE_IPS) lines.push(remoteLine(BLINK + file, tag, 'proxy'));
  lines.push('');
  lines.push('# ---------- 5) 国内 IP / 局域网 IP → 直连 ----------');
  for (const [url, tag, policy] of REMOTE_IP_TAIL) lines.push(remoteLine(url, tag, policy));
  return lines.join('\n');
}

function makeListFile(title, groups, policy) {
  const lines = [
    `# ${title}`,
    '# Quantumult X 规则列表（HOST-SUFFIX 域名规则，不含 IP 规则）',
    '# 生成方式：node build.mjs；来源见 README.md',
    '',
  ];
  for (const g of groups) {
    lines.push(`# ---------- ${g.title} ----------`);
    for (const d of g.domains) lines.push(`HOST-SUFFIX,${d},${policy}`);
    lines.push('');
  }
  return lines.join('\n');
}

function makeFullProfile(cn, foreign) {
  const remote = makeFilterRemote();
  const local = makeFilterLocal(cn, foreign);
  return `# ============================================================================
# Quantumult X 分流配置：国内直连 · 国外代理
# 生成时间（UTC）：${new Date().toISOString()}
# 生成脚本：build.mjs
# 规则来源：byyoshen/Blink · Repcz/Tool(X) · blackmatrix7/ios_rule_script
# ----------------------------------------------------------------------------
# 使用前请阅读 README.md：
#   · 这是独立 Profile，[general]/[dns] 只给最小默认值；已有配置建议只合并
#     [filter_local] 与 [filter_remote] 两段（见 filter-snippet.conf）。
#   · 不包含节点；请在 QX 中保留/导入自己的订阅，并选中一个节点（proxy 策略）。
#   · 默认不启用去广告 Reject 列表，避免误伤；可选方案见 README。
# ============================================================================

[general]
server_check_url = http://cp.cloudflare.com/generate_204
network_check_url = http://www.baidu.com
server_check_timeout = 5000

[dns]
# 保持精简：交给 QX 与系统默认；如需自定义 DoH/DoQ，请沿用你原有配置。
no-ipv6

[policy]
# 本配置只使用 QX 内置策略：proxy（当前选中节点/代理）、direct、reject。
# 如需自定义策略组（如 AI、Streaming、Telegram 分地区），见 README 的进阶章节。

${remote}

${local}

[rewrite_local]
# 空：本配置只做分流，不含复写/去广告。

[rewrite_remote]
# 空。

[server_remote]
# 空：节点订阅请使用你原有的配置，或在此粘贴你的订阅链接。

[server_local]
# 空：如需手写节点，在此添加 shadowsocks=/vmess=/vless=/trojan= 等条目。

[task_local]
# 空。

[task_remote]
# 空。

[http_backend]
# 空。

[mitm]
# 空：不解密 HTTPS，无需安装或信任证书。
`;
}

function makeSnippet(cn, foreign) {
  return `# ============================================================================
# Quantumult X 分流片段（只含 filter_remote + filter_local）
# 用法：将以下两段整体替换/合并进你现有的 QX 配置，保留你自己的 [general] 与节点订阅。
# 顺序说明：QX 会先匹配 [filter_local] 中 final 之前的本地规则，再匹配 [filter_remote]，
#           全部未命中才落到 [filter_local] 的 final。因此本地规则始终优先。
# ============================================================================

${makeFilterRemote()}

${makeFilterLocal(cn, foreign)}
`;
}

/* ------------------------------------------------------------------ *
 * 4. 生成并写出
 * ------------------------------------------------------------------ */

const cn = buildDomains(CN_DIRECT_GROUPS);
const foreign = buildDomains(FOREIGN_PROXY_GROUPS);

const cnSet = new Set(cn.all);
const foreignSet = new Set(foreign.all);
const overlap = cn.all.filter(d => foreignSet.has(d));

const outputs = {
  'qx-split.conf': makeFullProfile(cn, foreign),
  'filter-snippet.conf': makeSnippet(cn, foreign),
  'direct-cn.list': makeListFile('国内常用软件 / 服务直连规则', cn.groups, 'direct'),
  'proxy-core.list': makeListFile('国外常用软件 / 服务核心代理规则', foreign.groups, 'proxy'),
  'manifest.json': JSON.stringify({
    generatedAt: new Date().toISOString(),
    counts: {
      remoteAppsBlink: REMOTE_APPS.length,
      remoteAppsBlackmatrix7: REMOTE_BM7.length,
      remoteIpsBlink: REMOTE_IPS.length,
      remoteCnIps: REMOTE_IP_TAIL.length,
      localCnDomains: cn.all.length,
      localForeignDomains: foreign.all.length,
    },
    localCnDuplicatesPruned: cn.duplicates,
    localForeignDuplicatesPruned: foreign.duplicates,
    overlapCnForeign: overlap,
    remoteApps: REMOTE_APPS.map(([n, f]) => ({ name: n, url: BLINK + f, policy: 'proxy' })),
    remoteBm7: REMOTE_BM7.map(n => ({ name: n, url: `${BM7}${n}/${n}.list`, policy: 'proxy' })),
    remoteCn: REMOTE_CN.map(([url, tag, policy]) => ({ tag, url, policy })),
    remoteIps: REMOTE_IPS.map(([tag, f]) => ({ tag, url: BLINK + f, policy: 'proxy' })),
    remoteIpsTail: REMOTE_IP_TAIL.map(([url, tag, policy]) => ({ tag, url, policy })),
  }, null, 2),
};

for (const [name, content] of Object.entries(outputs)) {
  fs.writeFileSync(path.join(ROOT, name), content, 'utf8');
}

if (overlap.length) {
  console.error('本地直连与代理域名重叠：', overlap);
  process.exit(2);
}

console.log('生成完成：');
console.log(`  本地直连域名: ${cn.all.length}（跨组重复 ${cn.duplicates.length} 条）`);
console.log(`  本地代理域名: ${foreign.all.length}（组内重复 ${foreign.duplicates.length}）`);
console.log(`  远程条目: Blink 应用 ${REMOTE_APPS.length} + blackmatrix7 应用 ${REMOTE_BM7.length} + 国内/CDN ${REMOTE_CN.length} + 国外 IP ${REMOTE_IPS.length} + 国内 IP/LAN ${REMOTE_IP_TAIL.length}`);
for (const [name, content] of Object.entries(outputs)) {
  console.log(`  ${name}: ${content.length} 字符`);
}
