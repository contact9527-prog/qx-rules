#!/usr/bin/env node
/**
 * validate.mjs — 校验生成的 QX 分流配置与远程规则源
 *
 * 用法：
 *   node validate.mjs                     # 使用系统网络（或继承 HTTPS_PROXY/HTTP_PROXY 供 curl 使用）
 *   QX_VALIDATE_PROXY=http://127.0.0.1:7897 node validate.mjs   # 显式指定下载代理
 * 输出：validation-report.json，并在控制台给出 PASS/FAIL 汇总。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(ROOT, '_src', 'validation');
fs.mkdirSync(CACHE, { recursive: true });

const PROXY = process.env.QX_VALIDATE_PROXY || process.env.HTTPS_PROXY || process.env.https_proxy || '';
const ALLOWED_TYPES = new Set([
  'HOST', 'HOST-SUFFIX', 'HOST-KEYWORD', 'HOST-WILDCARD', 'USER-AGENT',
  'IP-CIDR', 'IP6-CIDR', 'IP-ASN', 'GEOIP', 'FINAL',
]);
const IP_TYPES = new Set(['IP-CIDR', 'IP6-CIDR', 'IP-ASN', 'GEOIP']);

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function parseSections(text) {
  const sections = new Map();
  let current = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith(';') || line.startsWith('//')) continue;
    const m = line.match(/^\[([A-Za-z0-9_]+)\]$/);
    if (m) {
      current = m[1];
      if (!sections.has(current)) sections.set(current, []);
      continue;
    }
    if (current) sections.get(current).push(line);
  }
  return sections;
}

function parseRemote(line) {
  const parts = line.split(',').map(s => s.trim());
  const url = parts[0];
  const opts = {};
  for (const p of parts.slice(1)) {
    const eq = p.indexOf('=');
    if (eq > 0) opts[p.slice(0, eq).trim()] = p.slice(eq + 1).trim();
  }
  return { url, tag: opts.tag || '', policy: opts['force-policy'] || '', enabled: opts.enabled !== 'false', raw: line };
}

function cacheName(url) {
  return url.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9._-]+/g, '_');
}

async function download(url) {
  const dest = path.join(CACHE, cacheName(url));
  const args = ['-sS', '-L', '--max-time', '60', '-o', dest, '-w', '%{http_code}'];
  if (PROXY) args.unshift('-x', PROXY);
  args.push(url);
  let lastErr = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const code = execFileSync('curl', args, { encoding: 'utf8', timeout: 90000 }).trim();
      if (code === '200') return { ok: true, file: dest };
      lastErr = `HTTP ${code}`;
    } catch (e) {
      lastErr = String(e.message || e).slice(0, 200);
    }
    await new Promise(r => setTimeout(r, 800 * attempt));
  }
  return { ok: false, error: lastErr };
}

function analyzeList(text, fileLabel) {
  const lines = text.split(/\r?\n/);
  const counts = {};
  const errors = [];
  let rules = 0;
  let firstIpIndex = -1;
  let lastDomainIndex = -1;
  let bodySeen = false;
  lines.forEach((raw, idx) => {
    const line = raw.replace(/^\uFEFF/, '').trim();
    if (!line || line.startsWith('#') || line.startsWith(';') || line.startsWith('//')) return;
    // Repcz/Blink 注释头之外，规则应为逗号分隔
    const type = line.split(',')[0].trim().toUpperCase();
    if (!ALLOWED_TYPES.has(type)) {
      errors.push(`${fileLabel}:${idx + 1} 未知规则类型 ${type}`);
      return;
    }
    counts[type] = (counts[type] || 0) + 1;
    rules++;
    if (IP_TYPES.has(type)) {
      if (firstIpIndex < 0) firstIpIndex = idx + 1;
      if (rules > 1 && lastDomainIndex > 0) bodySeen = true;
    } else {
      lastDomainIndex = idx + 1;
    }
    // 去掉行内注释后检查字段数
    const noComment = line.replace(/\s+#.*$/, '');
    const fields = noComment.split(',').map(s => s.trim());
    if (fields.length < 3) errors.push(`${fileLabel}:${idx + 1} 字段少于 3 个: ${line.slice(0, 80)}`);
    if (type !== 'FINAL' && !fields[1]) errors.push(`${fileLabel}:${idx + 1} 匹配内容为空`);
    if (type === 'USER-AGENT' && !fields[1].includes('*') && !fields[1].includes('?')) {
      // 仅提示，不视为错误（部分列表允许精确 UA）
    }
  });
  const ipCount = Object.entries(counts).filter(([k]) => IP_TYPES.has(k)).reduce((s, [, v]) => s + v, 0);
  return {
    rules,
    counts,
    ipCount,
    nonIpCount: rules - ipCount,
    firstIpLine: firstIpIndex,
    ipAfterDomain: bodySeen,
    errors,
  };
}

async function main() {
  const report = { generatedAt: new Date().toISOString(), proxyUsed: PROXY || '(none)', checks: [], remotes: [], summary: {} };
  const fail = (name, detail) => report.checks.push({ name, status: 'FAIL', detail });
  const pass = (name, detail) => report.checks.push({ name, status: 'PASS', detail });

  // 1. 本地文件存在性与基本结构
  const required = ['qx-split.conf', 'filter-snippet.conf', 'direct-cn.list', 'proxy-core.list', 'manifest.json', 'build.mjs'];
  for (const f of required) {
    if (fs.existsSync(path.join(ROOT, f))) pass(`file:${f}`, '存在');
    else fail(`file:${f}`, '缺失');
  }
  const fullText = read('qx-split.conf');
  const snippetText = read('filter-snippet.conf');
  const full = parseSections(fullText);
  const snippet = parseSections(snippetText);

  for (const sec of ['general', 'dns', 'policy', 'filter_remote', 'filter_local', 'rewrite_local', 'rewrite_remote', 'server_remote', 'server_local', 'task_local', 'http_backend', 'mitm']) {
    if (full.has(sec)) pass(`section:${sec}`, `${full.get(sec).length} 行`);
    else fail(`section:${sec}`, '缺少配置段');
  }
  for (const sec of ['filter_remote', 'filter_local']) {
    if (snippet.has(sec)) pass(`snippet-section:${sec}`, `${snippet.get(sec).length} 行`);
    else fail(`snippet-section:${sec}`, '缺少配置段');
  }

  // 2. filter_local 校验
  const localRules = full.get('filter_local') || [];
  const finals = localRules.filter(l => /^final\s*,/i.test(l));
  if (finals.length === 1) pass('filter_local:final', finals[0]);
  else fail('filter_local:final', `final 数量异常: ${finals.length}`);
  if (/^final\s*,/i.test(localRules[localRules.length - 1] || '')) pass('filter_local:final-position', 'final 位于本段末尾');
  else fail('filter_local:final-position', 'final 不在 filter_local 末尾');

  const localSeen = new Map();
  const localErrors = [];
  const localPolicyCounts = {};
  const localDomainPolicies = new Map();
  for (const line of localRules) {
    const fields = line.split(',').map(s => s.trim());
    const type = fields[0].toLowerCase();
    const policy = fields[2];
    localPolicyCounts[policy] = (localPolicyCounts[policy] || 0) + 1;
    const key = `${type}:${fields[1].toLowerCase()}`;
    if (localSeen.has(key)) localErrors.push(`本地规则重复: ${key}`);
    localSeen.set(key, line);
    if (type === 'host-suffix') {
      if (localDomainPolicies.has(fields[1].toLowerCase())) {
        localErrors.push(`同一后缀出现多个策略: ${fields[1]}`);
      }
      localDomainPolicies.set(fields[1].toLowerCase(), policy);
      if (!/^[a-z0-9.-]+$/.test(fields[1])) localErrors.push(`域名格式异常: ${fields[1]}`);
    }
    if (type === 'host-suffix' && !/^[a-z0-9.-]+$/.test(fields[1])) localErrors.push(`非法字符: ${fields[1]}`);
    if (type !== 'final' && !['direct', 'proxy', 'reject'].includes(policy)) localErrors.push(`内置策略之外的值: ${line}`);
  }
  if (localErrors.length === 0) pass('filter_local:rules', `${localRules.length} 行，无重复/格式问题`);
  else fail('filter_local:rules', localErrors.slice(0, 20).join(' | '));

  // 前缀冲突：同一个域名后缀不能同时直连和代理（本地）
  const suffixPolicies = [...localDomainPolicies.entries()];
  const directSet = new Set(suffixPolicies.filter(([, p]) => p === 'direct').map(([d]) => d));
  const proxySet = new Set(suffixPolicies.filter(([, p]) => p === 'proxy').map(([d]) => d));
  const conflicts = [];
  for (const d of directSet) {
    for (const p of proxySet) {
      if (d === p || d.endsWith(`.${p}`) || p.endsWith(`.${d}`)) conflicts.push(`${d}(direct) ↔ ${p}(proxy)`);
    }
  }
  if (conflicts.length === 0) pass('filter_local:policy-conflicts', '无直连/代理后缀包含关系冲突');
  else fail('filter_local:policy-conflicts', conflicts.join(' | '));

  // 3. 远程条目与下载校验
  const remotes = (snippet.get('filter_remote') || []).map(parseRemote);
  if (JSON.stringify(remotes.map(r => r.raw)) === JSON.stringify((full.get('filter_remote') || []).map(parseRemote).map(r => r.raw))) {
    pass('filter_remote:sync', '完整配置与片段中的远程条目一致');
  } else {
    fail('filter_remote:sync', '完整配置与片段中的远程条目不一致');
  }
  if (JSON.stringify(full.get('filter_local')) === JSON.stringify(snippet.get('filter_local'))) {
    pass('filter_local:sync', '完整配置与片段中的本地规则一致');
  } else {
    fail('filter_local:sync', '完整配置与片段中的本地规则不一致');
  }

  const conc = 6;
  let cursor = 0;
  const results = new Array(remotes.length);
  async function worker() {
    while (cursor < remotes.length) {
      const i = cursor++;
      const r = remotes[i];
      const entry = { index: i + 1, tag: r.tag, policy: r.policy, url: r.url, enabled: r.enabled };
      if (!/^https:\/\//.test(r.url)) entry.error = '非 https URL';
      if (!r.tag) entry.error = '缺少 tag';
      if (!['proxy', 'direct', 'reject'].includes(r.policy)) entry.error = `force-policy 异常: ${r.policy}`;
      const dl = await download(r.url);
      if (!dl.ok) {
        entry.error = dl.error || '下载失败';
      } else {
        const text = fs.readFileSync(dl.file, 'utf8');
        const info = analyzeList(text, r.tag);
        Object.assign(entry, {
          bytes: Buffer.byteLength(text),
          rules: info.rules,
          counts: info.counts,
          ipCount: info.ipCount,
          nonIpCount: info.nonIpCount,
          firstIpLine: info.firstIpLine,
          errors: info.errors,
        });
        if (text.trimStart().startsWith('404: Not Found')) entry.error = '内容为 404';
        if (info.rules === 0) entry.error = '空规则列表';
      }
      results[i] = entry;
    }
  }
  await Promise.all(Array.from({ length: Math.min(conc, remotes.length) }, worker));
  report.remotes = results;

  for (const e of results) {
    if (e.error) fail(`remote:${e.tag}`, e.error);
    else if (e.errors && e.errors.length) fail(`remote:${e.tag}`, e.errors.slice(0, 5).join(' | '));
    else pass(`remote:${e.tag}`, `${e.rules} 条（IP ${e.ipCount} / 非 IP ${e.nonIpCount}），${e.bytes} 字节`);
  }

  // 4. 分区合规校验：域名应用列表不得含 IP 规则
  const domainOnlyRequired = remotes.filter(r => r.policy === 'proxy' && !/IP$/.test(r.tag));
  const domainBad = results.filter((e, i) => domainOnlyRequired.some(r => r.raw === remotes[i].raw) && e.ipCount > 0);
  if (domainBad.length === 0) pass('ordering:domain-lists-no-ip', `${domainOnlyRequired.length} 个域名/应用远程列表均不含 IP 规则`);
  else fail('ordering:domain-lists-no-ip', domainBad.map(e => `${e.tag}(IP=${e.ipCount})`).join(' | '));

  // 远程顺序：纯 IP 规则列表必须位于所有非 IP 应用列表之后
  const firstPureIp = results.findIndex(e => e.rules > 0 && e.ipCount === e.rules);
  const lastDomainApp = results.reduce((acc, e, i) => (e.rules > 0 && e.ipCount === 0 && e.policy === 'proxy' && !/CDN/.test(e.tag) ? i : acc), -1);
  if (firstPureIp === -1 || lastDomainApp === -1 || lastDomainApp < firstPureIp) {
    pass('ordering:ip-after-domains', `最后一个纯域名代理列表 #${lastDomainApp + 1} 在第一个纯 IP 列表 #${firstPureIp + 1} 之前`);
  } else {
    fail('ordering:ip-after-domains', `顺序不符: lastDomainApp=#${lastDomainApp + 1}, firstPureIp=#${firstPureIp + 1}`);
  }
  // 中国域名列表在应用列表之后、纯 IP 列表之前
  const cnDomainIndex = results.findIndex(e => e.tag === 'CN-Domain');
  const okCnDomainOrder = cnDomainIndex > lastDomainApp && cnDomainIndex < firstPureIp;
  if (okCnDomainOrder) pass('ordering:cn-domain-position', `CN-Domain 位于 #${cnDomainIndex + 1}（域名应用之后、IP 列表之前）`);
  else fail('ordering:cn-domain-position', `CN-Domain 位置异常: #${cnDomainIndex + 1}`);
  const lastFlexibleIndex = results.reduce((acc, e, i) => (e.tag === 'CN-Domain' || e.tag === 'Global-CDN' ? i : acc), -1);
  const chinaIpIndex = results.findIndex(e => e.tag === 'CN-IP');
  if (lastFlexibleIndex < chinaIpIndex) pass('ordering:cn-ip-position', `CN-IP 位于 #${chinaIpIndex + 1}（CDN 之后）`);
  else fail('ordering:cn-ip-position', 'CN-IP 位置异常');

  // 5. manifest 交叉核对
  try {
    const manifest = JSON.parse(read('manifest.json'));
    report.summary = manifest.counts;
    const PRIVATE_SUFFIXES = new Set(['local', 'lan', 'localdomain', 'home.arpa', 'intranet']);
    const localCnCount = [...localDomainPolicies.entries()].filter(([d, p]) => p === 'direct' && !PRIVATE_SUFFIXES.has(d)).length;
    const localProxyCount = [...localDomainPolicies.values()].filter(p => p === 'proxy').length;
    if (manifest.counts.localCnDomains === localCnCount && manifest.counts.localForeignDomains === localProxyCount) {
      pass('manifest:counts', `localCN=${localCnCount}, localProxy=${localProxyCount}`);
    } else {
      fail('manifest:counts', `本地计数不一致: manifest CN=${manifest.counts.localCnDomains}/proxy=${manifest.counts.localForeignDomains}, 实际 CN=${localCnCount}/proxy=${localProxyCount}`);
    }
    if (manifest.overlapCnForeign.length === 0) pass('manifest:overlap', '本地直连/代理无重叠');
    else fail('manifest:overlap', manifest.overlapCnForeign.join(', '));
    const remoteTotal = manifest.remoteApps.length + manifest.remoteBm7.length + manifest.remoteCn.length + manifest.remoteIps.length + manifest.remoteIpsTail.length;
    if (remoteTotal === remotes.length) pass('manifest:remote-total', `${remoteTotal} 条`);
    else fail('manifest:remote-total', `manifest=${remoteTotal}, 配置=${remotes.length}`);
  } catch (e) {
    fail('manifest:parse', String(e.message || e));
  }

  const failed = report.checks.filter(c => c.status === 'FAIL');
  report.summary.pass = report.checks.filter(c => c.status === 'PASS').length;
  report.summary.fail = failed.length;
  report.summary.remoteTotal = remotes.length;
  report.summary.remoteRules = results.reduce((s, e) => s + (e.rules || 0), 0);
  report.summary.localRules = localRules.length;
  report.summary.remoteWithIp = results.filter(e => e.ipCount > 0).map(e => ({ tag: e.tag, ipCount: e.ipCount }));

  fs.writeFileSync(path.join(ROOT, 'validation-report.json'), JSON.stringify(report, null, 2), 'utf8');

  console.log(`校验完成：PASS=${report.summary.pass} FAIL=${report.summary.fail}`);
  console.log(`远程列表 ${report.summary.remoteTotal} 个，规则合计 ${report.summary.remoteRules} 条；本地规则 ${report.summary.localRules} 行`);
  if (failed.length) {
    console.log('失败项：');
    for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
    process.exitCode = 1;
  } else {
    console.log('全部检查通过。报告：validation-report.json');
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
