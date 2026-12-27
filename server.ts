import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createSeedData } from './server-seed.ts';
import type {
  AppStateData,
  Courier,
  ExceptionType,
  Invoice,
  Member,
  Order,
  SmsLog,
  WaterSubscription,
  WeComLog,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Works identically under `tsx server.ts` (dev) and `node dist-server/server.mjs` (prod)
const ROOT_DIR = fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'))
  ? __dirname
  : fs.existsSync(path.resolve(__dirname, '..', 'dist', 'index.html'))
  ? path.resolve(__dirname, '..')
  : fs.existsSync(path.resolve(__dirname, 'package.json'))
  ? __dirname
  : path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(ROOT_DIR, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');
const DB_BACKUP_FILE = path.resolve(DATA_DIR, 'db.backup.json');
const DB_TEMP_FILE = path.resolve(DATA_DIR, 'db.json.tmp');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const MINIPROGRAM_DIR = path.resolve(ROOT_DIR, 'miniprogram');

const BOOTED_AT = new Date().toISOString();

function loadState(): AppStateData {
  const tryRead = (file: string): AppStateData | null => {
    try {
      if (!fs.existsSync(file)) return null;
      const raw = fs.readFileSync(file, 'utf-8');
      const parsed = JSON.parse(raw) as AppStateData;
      if (parsed && Array.isArray(parsed.stations) && parsed.flagshipSettings) {
        if (!Array.isArray(parsed.subscriptions)) {
          parsed.subscriptions = createSeedData().subscriptions;
        }
        return parsed;
      }
    } catch (err) {
      console.error(`Failed to read ${path.basename(file)}:`, err);
    }
    return null;
  };

  const primary = tryRead(DB_FILE);
  if (primary) return primary;

  const backup = tryRead(DB_BACKUP_FILE);
  if (backup) {
    console.warn('Recovered state from rolling backup db.backup.json');
    saveState(backup);
    return backup;
  }

  const fresh = createSeedData();
  saveState(fresh);
  return fresh;
}

function saveState(state: AppStateData): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const serialized = JSON.stringify(state, null, 2);
    // Atomic write-then-rename prevents 0-byte corruption on sudden power loss
    fs.writeFileSync(DB_TEMP_FILE, serialized, 'utf-8');
    if (fs.existsSync(DB_FILE)) {
      fs.copyFileSync(DB_FILE, DB_BACKUP_FILE);
    }
    fs.renameSync(DB_TEMP_FILE, DB_FILE);
  } catch (err) {
    console.error('Failed to persist db.json:', err);
  }
}

let db: AppStateData = loadState();
let orderSeqCounter = 0;

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeOrderNo(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  orderSeqCounter += 1;
  const maxExisting = db.orders.reduce((max, o) => {
    const m = o.orderNo.startsWith(`QQ${ymd}`) ? Number(o.orderNo.slice(10, 14)) : 0;
    return Number.isFinite(m) && m > max ? m : max;
  }, 100);
  const seq = String(Math.max(maxExisting + 1, 100 + orderSeqCounter)).padStart(3, '0');
  const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
  const candidate = `QQ${ymd}${seq}`;
  return db.orders.some((o) => o.orderNo === candidate) ? `${candidate}${suffix}` : candidate;
}

function makeInvoiceNo(): string {
  return `26512000${String(Math.floor(100000000 + Math.random() * 899999999))}`;
}

function getRule(key: AppStateData['automationRules'][number]['key']) {
  return db.automationRules.find((r) => r.key === key);
}

function addAutoLog(
  ruleKey: AppStateData['automationRules'][number]['key'],
  stationId: string,
  summary: string,
  result: 'auto_completed' | 'escalated_to_manager' | 'notified',
  orderNo?: string
) {
  const rule = getRule(ruleKey);
  if (rule) rule.triggeredCount += 1;
  db.automationLogs.unshift({
    id: makeId('al'),
    ruleKey,
    stationId,
    orderNo,
    summary,
    result,
    createdAt: nowIso(),
  });
}

function sendSmsRecord(params: {
  stationId: string;
  orderNo?: string;
  recipientPhone: string;
  recipientName: string;
  trigger: SmsLog['trigger'];
  content: string;
  templateCode: string;
}) {
  const autoSmsRule = getRule('auto_sms');
  if (!db.integrations.smsAutoEnabled && autoSmsRule && !autoSmsRule.enabled) return null;
  const log: SmsLog = {
    id: makeId('sms'),
    stationId: params.stationId,
    orderNo: params.orderNo,
    recipientPhone: params.recipientPhone,
    recipientName: params.recipientName,
    templateCode: params.templateCode,
    trigger: params.trigger,
    content: params.content,
    status: 'delivered',
    createdAt: nowIso(),
  };
  db.smsLogs.unshift(log);
  return log;
}

async function sendWeComDispatch(
  order: Order,
  courier: Courier,
  messageType: WeComLog['messageType'] = 'dispatch_card',
  titleOverride?: string,
  summaryOverride?: string
): Promise<WeComLog> {
  const member = db.members.find((m) => m.id === order.memberId);
  const owedNote =
    member && member.owedBarrels > 0 ? ` | ⚠ 历史欠空桶 ${member.owedBarrels} 个，本次请一并收回` : '';

  const title =
    titleOverride ||
    `${order.memberType === 'corporate' ? '【企业单】' : '【新派单】'}${owedNote ? '【欠桶提醒】' : ''}${order.zone} · ${order.quantity}桶${order.productName.replace(/ 18\.9L.*/, '')}`;
  const summary =
    summaryOverride ||
    `${order.memberName} (${order.memberPhone}) | ${order.address} | ${
      order.paymentMethod === 'ticket'
        ? `水票已扣${order.quantity}张`
        : order.paymentStatus === 'paid'
        ? `已在线支付 ¥${order.totalAmount}`
        : `待收款 ¥${order.totalAmount}`
    }${owedNote}`;

  const payload = {
    msgtype: 'markdown',
    markdown: {
      content: `### ${title}\n> 单号：${order.orderNo}\n> 客户：${order.memberName} (${order.memberPhone})\n> 地址：${order.address}\n> 商品：${order.productName} × ${order.quantity}${owedNote ? `\n> **${owedNote.replace(/^ \| /, '')}**` : ''}\n> 派送员工：<@${courier.wecomUserId}> ${courier.name}`,
    },
  };

  let webhookMode: WeComLog['webhookMode'] = 'sandbox';
  let status: WeComLog['status'] = 'sent';

  const webhookUrl = (db.integrations.wecomWebhookUrl || process.env.WECOM_WEBHOOK_URL || '').trim();
  const realAllowed = Boolean(webhookUrl) && isValidWeComWebhookUrl(webhookUrl);
  if ((db.integrations.wecomRealPushEnabled || Boolean(process.env.WECOM_WEBHOOK_URL)) && realAllowed) {
    webhookMode = 'real_webhook';
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      if (!resp.ok) status = 'failed';
    } catch {
      status = 'failed';
    }
  }

  const entry: WeComLog = {
    id: makeId('wc'),
    stationId: order.stationId,
    orderNo: order.orderNo,
    courierName: courier.name,
    wecomUserId: courier.wecomUserId,
    messageType,
    title,
    summary,
    webhookMode,
    status,
    createdAt: nowIso(),
    payloadPreview: JSON.stringify(payload, null, 2),
  };
  db.wecomLogs.unshift(entry);
  return entry;
}

function selectBestCourier(stationId: string, zone: string, excludeCourierId?: string): Courier | undefined {
  const candidates = db.couriers.filter(
    (c) => c.stationId === stationId && c.id !== excludeCourierId && c.status !== 'offline'
  );
  if (candidates.length === 0) return undefined;
  const zoneMatches = candidates.filter((c) => c.zones.includes(zone));
  const pool = zoneMatches.length > 0 ? zoneMatches : candidates;
  return pool.sort((a, b) => {
    const statusWeight = (s: Courier['status']) => (s === 'online' ? 0 : 1);
    const diff = statusWeight(a.status) - statusWeight(b.status);
    if (diff !== 0) return diff;
    return a.activeOrderCount - b.activeOrderCount;
  })[0];
}

function sanitizeUrl(url: string): boolean {
  if (!url) return true;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidWeComWebhookUrl(url: string): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'qyapi.weixin.qq.com' && u.pathname.startsWith('/cgi-bin/webhook/send');
  } catch {
    return false;
  }
}

function getSafeHostUrl(req: express.Request): string {
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const proto = rawProto === 'https' ? 'https' : 'http';
  const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`).split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.:-]+$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

function isAdminAuthorized(req: express.Request): boolean {
  const expected = process.env.ADMIN_API_TOKEN?.trim();
  if (!expected) return true;
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : String(req.headers['x-admin-token'] || '').trim();
  if (!token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function collectDirFiles(baseDir: string, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fs.existsSync(baseDir)) return out;
  const entries = fs.readdirSync(baseDir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(baseDir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      Object.assign(out, collectDirFiles(full, rel));
    } else if (entry.isFile() && /\.(json|js|wxml|wxss|md)$/.test(entry.name)) {
      out[rel] = fs.readFileSync(full, 'utf-8');
    }
  }
  return out;
}

async function escalateOrderByTimeout(order: Order, reasonPrefix = '超时未接单') {
  const oldCourier = order.courierName || '原送水工';
  const backup = selectBestCourier(order.stationId, order.zone, order.courierId);
  if (!backup) {
    order.status = 'exception';
    order.exceptionType = 'timeout_unaccepted';
    order.exceptionReason = `${oldCourier}${reasonPrefix}，且无可用备用送水工`;
    order.exceptionResolved = false;
    addAutoLog('timeout_escalate', order.stationId, `${order.orderNo} 自动转派失败，已推入站长人工队列`, 'escalated_to_manager', order.orderNo);
    return;
  }
  const prevObj = db.couriers.find((c) => c.id === order.courierId);
  if (prevObj) prevObj.activeOrderCount = Math.max(0, prevObj.activeOrderCount - 1);
  order.courierId = backup.id;
  order.courierName = backup.name;
  order.status = 'dispatched';
  order.dispatchedAt = nowIso();
  order.reminderSentAt = undefined;
  backup.activeOrderCount += 1;
  await sendWeComDispatch(
    order,
    backup,
    'escalation_notice',
    `【超时转派】${order.zone} · ${order.quantity}桶`,
    `${oldCourier}${reasonPrefix}，系统已自动转派给您，请尽快响应！`
  );
  order.timeline.push({
    time: nowIso(),
    actor: '后台巡检 · 超时转派',
    action: `原送水工「${oldCourier}」${reasonPrefix}，系统已自动转派给备用送水工「${backup.name}」`,
    channel: 'wecom',
  });
  addAutoLog('timeout_escalate', order.stationId, `${order.orderNo} 由「${oldCourier}」超时自动转派至「${backup.name}」`, 'auto_completed', order.orderNo);
}

// Real background timeout patrol & recurring subscription loop (every 30s)
let triggerDueSubscriptionsRef: (() => Promise<boolean>) | null = null;

async function runBackgroundPatrol() {
  db.flagshipSettings.lastPatrolAt = nowIso();
  db.flagshipSettings.patrolCount += 1;

  const remindRule = getRule('auto_wecom_push');
  const escalateRule = getRule('timeout_escalate');
  const remindMs = Math.max(1, remindRule?.thresholdValue ?? 5) * 60 * 1000;
  const escalateMs = Math.max(2, escalateRule?.thresholdValue ?? 10) * 60 * 1000;
  const now = Date.now();
  let changed = false;

  for (const order of db.orders) {
    if (order.status !== 'dispatched' || !order.dispatchedAt) continue;
    const elapsed = now - new Date(order.dispatchedAt).getTime();

    if (escalateRule?.enabled && elapsed >= escalateMs) {
      await escalateOrderByTimeout(order, `超 ${escalateRule.thresholdValue} 分钟未接单`);
      changed = true;
    } else if (remindRule?.enabled && elapsed >= remindMs && !order.reminderSentAt) {
      const courier = db.couriers.find((c) => c.id === order.courierId);
      if (courier) {
        order.reminderSentAt = nowIso();
        await sendWeComDispatch(
          order,
          courier,
          'timeout_reminder',
          `【催单提醒】订单 ${order.orderNo} 已超 ${remindRule.thresholdValue} 分钟未接单`,
          `${order.memberName} · ${order.address}，再不接单将自动转派备用送水工`
        );
        order.timeline.push({
          time: nowIso(),
          actor: '后台定时巡检',
          action: `检测到超 ${remindRule.thresholdValue} 分钟未接单，已自动推送企微催办提醒`,
          channel: 'wecom',
        });
        addAutoLog('auto_wecom_push', order.stationId, `${order.orderNo} 超 ${remindRule.thresholdValue} 分钟未接单，已自动催办「${courier.name}」`, 'notified', order.orderNo);
        changed = true;
      }
    }
  }

  if (triggerDueSubscriptionsRef) {
    const subChanged = await triggerDueSubscriptionsRef();
    if (subChanged) changed = true;
  }

  if (changed) saveState(db);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  // Start real 30-second patrol scheduler
  const patrolTimer = setInterval(() => {
    runBackgroundPatrol().catch((e) => console.error('Patrol error:', e));
  }, 30000);

  // Public health / deployment readiness probe
  app.get('/api/health', (_req, res) => {
    const effectiveWebhook = (db.integrations.wecomWebhookUrl || process.env.WECOM_WEBHOOK_URL || '').trim();
    const wecomLive =
      (db.integrations.wecomRealPushEnabled || Boolean(process.env.WECOM_WEBHOOK_URL)) &&
      isValidWeComWebhookUrl(effectiveWebhook);
    const smsLive = Boolean(process.env.SMS_ACCESS_KEY_ID && process.env.SMS_ACCESS_KEY_SECRET);
    const mpLive = Boolean(process.env.WECHAT_MP_APPID && process.env.WECHAT_MP_SECRET);
    res.json({
      ok: true,
      bootedAt: BOOTED_AT,
      uptimeSeconds: Math.floor(process.uptime()),
      nodeEnv: process.env.NODE_ENV || 'development',
      port: PORT,
      distReady: fs.existsSync(path.join(DIST_DIR, 'index.html')),
      miniprogramReady: fs.existsSync(path.join(MINIPROGRAM_DIR, 'project.config.json')),
      storage: {
        engine: 'json_atomic_with_rolling_backup',
        dataFileExists: fs.existsSync(DB_FILE),
        backupFileExists: fs.existsSync(DB_BACKUP_FILE),
        lastBackupAt: db.flagshipSettings.lastBackupAt || null,
      },
      patrol: {
        intervalSeconds: 30,
        lastPatrolAt: db.flagshipSettings.lastPatrolAt || null,
        patrolCount: db.flagshipSettings.patrolCount,
      },
      channels: {
        wecom: wecomLive ? 'real_webhook' : 'sandbox',
        sms: smsLive ? 'configured' : 'sandbox',
        wechatMpAuth: mpLive ? 'configured' : 'phone_lookup_sandbox',
        onlinePayment: 'qr_manual_and_sandbox',
        adminTokenEnabled: Boolean(process.env.ADMIN_API_TOKEN?.trim()),
      },
      counts: {
        stations: db.stations.length,
        members: db.members.length,
        couriers: db.couriers.length,
        orders: db.orders.length,
        subscriptions: db.subscriptions.length,
        invoices: db.invoices.length,
      },
    });
  });

  // Optional ADMIN_API_TOKEN guard for sensitive admin routes when configured in production
  const PUBLIC_API_PREFIXES = ['/health', '/bootstrap', '/mp/', '/invoices', '/recharge', '/points/', '/subscriptions', '/download/'];
  const isPublicOrderCreate = (req: express.Request) => req.method === 'POST' && req.path === '/orders';
  app.use('/api', (req, res, next) => {
    if (!process.env.ADMIN_API_TOKEN?.trim()) {
      next();
      return;
    }
    const isPublic =
      (req.method === 'GET' && req.path === '/health') ||
      isPublicOrderCreate(req) ||
      PUBLIC_API_PREFIXES.some((p) => req.path.startsWith(p));
    if (isPublic || isAdminAuthorized(req)) {
      next();
      return;
    }
    res.status(401).json({ error: '需要管理员访问令牌（Authorization: Bearer <ADMIN_API_TOKEN>）' });
  });

  app.get('/api/bootstrap', (_req, res) => {
    res.json(db);
  });

  app.post('/api/reset-demo', (_req, res) => {
    db = createSeedData();
    saveState(db);
    res.json(db);
  });

  app.patch('/api/settings', (req, res) => {
    const allowed: Partial<AppStateData['flagshipSettings']> = {};
    if (typeof req.body.multiStationEnabled === 'boolean') allowed.multiStationEnabled = req.body.multiStationEnabled;
    if (typeof req.body.qrCollectionTip === 'string') allowed.qrCollectionTip = req.body.qrCollectionTip.trim().slice(0, 200);
    db.flagshipSettings = {
      ...db.flagshipSettings,
      ...allowed,
    };
    saveState(db);
    res.json({ settings: db.flagshipSettings, state: db });
  });

  // ---- Backup & Restore (for single-station Windows PC safety) ----
  app.get('/api/backup/export', (_req, res) => {
    db.flagshipSettings.lastBackupAt = nowIso();
    saveState(db);
    const filename = `qingquan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(db, null, 2));
  });

  app.post('/api/backup/restore', (req, res) => {
    const incoming = req.body as Partial<AppStateData>;
    if (
      !incoming ||
      !Array.isArray(incoming.stations) ||
      incoming.stations.length === 0 ||
      !Array.isArray(incoming.orders) ||
      !Array.isArray(incoming.members) ||
      !Array.isArray(incoming.products) ||
      !Array.isArray(incoming.couriers)
    ) {
      res.status(400).json({ error: '备份文件格式无效，请选择本系统导出的完整 JSON 备份文件' });
      return;
    }
    if (incoming.integrations?.wecomWebhookUrl && !isValidWeComWebhookUrl(incoming.integrations.wecomWebhookUrl)) {
      incoming.integrations.wecomWebhookUrl = '';
      incoming.integrations.wecomRealPushEnabled = false;
    }
    const defaults = createSeedData();
    db = {
      ...defaults,
      ...(incoming as AppStateData),
      subscriptions: Array.isArray(incoming.subscriptions) ? incoming.subscriptions : defaults.subscriptions,
      flagshipSettings: incoming.flagshipSettings || {
        multiStationEnabled: incoming.stations.length > 1,
        patrolCount: 0,
        qrCollectionTip: '微信/支付宝扫码支付后请备注手机号，站长核销确认即到账。',
      },
    };
    saveState(db);
    res.json({ state: db });
  });

  // ---- Stations ----
  app.post('/api/stations', (req, res) => {
    const { name, code, address, managerName, managerPhone, zones, monthlyTargetBarrels } = req.body;
    if (!name || !managerName) {
      res.status(400).json({ error: '分站名称和站长姓名必填' });
      return;
    }
    const id = makeId('st');
    const station = {
      id,
      name: String(name).trim(),
      code: String(code || `FS-${db.stations.length + 1}`).trim(),
      address: String(address || '').trim(),
      managerName: String(managerName).trim(),
      managerPhone: String(managerPhone || '').trim(),
      zones: Array.isArray(zones)
        ? zones.map(String).filter(Boolean)
        : String(zones || '默认片区')
            .split(/[，,]/)
            .map((s) => s.trim())
            .filter(Boolean),
      monthlyTargetBarrels: Number(monthlyTargetBarrels) || 2000,
      wecomBotName: `${String(name).trim()}派单机器人`,
      isActive: true,
    };
    db.stations.push(station);
    db.flagshipSettings.multiStationEnabled = true;
    for (const p of db.products) {
      p.stockByStation[id] = { fullBarrels: p.isBarrel ? 60 : 10, emptyBarrels: p.isBarrel ? 20 : 0, safetyThreshold: p.isBarrel ? 25 : 5 };
    }
    saveState(db);
    res.json({ station, state: db });
  });

  // ---- Members ----
  app.post('/api/members', (req, res) => {
    const b = req.body;
    if (!b.name || !b.phone || !b.address) {
      res.status(400).json({ error: '姓名、手机号和地址为必填项' });
      return;
    }
    const member: Member = {
      id: makeId('m'),
      stationId: String(b.stationId || db.stations[0].id),
      name: String(b.name).trim(),
      phone: String(b.phone).trim(),
      address: String(b.address).trim(),
      zone: String(b.zone || db.stations[0].zones[0] || '天府二街').trim(),
      type: b.type === 'corporate' ? 'corporate' : 'personal',
      companyName: b.companyName ? String(b.companyName).trim() : undefined,
      taxId: b.taxId ? String(b.taxId).trim() : undefined,
      companyBank: b.companyBank ? String(b.companyBank).trim() : undefined,
      companyAccount: b.companyAccount ? String(b.companyAccount).trim() : undefined,
      companyAddress: b.companyAddress ? String(b.companyAddress).trim() : undefined,
      creditCycle: b.creditCycle ? String(b.creditCycle).trim() : b.type === 'corporate' ? '月结30天' : undefined,
      preferredProductId: String(b.preferredProductId || db.products[0].id),
      remainingTickets: Math.max(0, Number(b.remainingTickets) || 0),
      balance: Math.max(0, Number(b.balance) || 0),
      points: Math.max(0, Number(b.points) || 0),
      barrelDepositCount: Math.max(0, Number(b.barrelDepositCount) || 1),
      owedBarrels: Math.max(0, Number(b.owedBarrels) || 0),
      totalOrders: 0,
      totalBarrels: 0,
      lastOrderAt: nowIso(),
      createdAt: nowIso(),
      notes: b.notes ? String(b.notes).trim() : undefined,
      couponIds: ['cp-01'],
    };
    db.members.unshift(member);
    saveState(db);
    res.json({ member, state: db });
  });

  // Settle / recover owed empty barrels
  app.patch('/api/members/:id/barrels', (req, res) => {
    const member = db.members.find((m) => m.id === req.params.id);
    if (!member) {
      res.status(404).json({ error: '未找到会员' });
      return;
    }
    const returned = Math.max(1, Number(req.body.returnedCount) || 1);
    const actual = Math.min(member.owedBarrels, returned);
    member.owedBarrels = Math.max(0, member.owedBarrels - actual);
    const prod = db.products.find((p) => p.id === member.preferredProductId) || db.products[0];
    if (prod.stockByStation[member.stationId]) {
      prod.stockByStation[member.stationId].emptyBarrels += actual;
    }
    db.inventoryLogs.unshift({
      id: makeId('il'),
      stationId: member.stationId,
      productId: prod.id,
      productName: prod.name,
      type: 'empty_return',
      fullDelta: 0,
      emptyDelta: actual,
      note: `会员「${member.name}」补还欠桶 ${actual} 个（现欠 ${member.owedBarrels} 个）`,
      createdAt: nowIso(),
    });
    saveState(db);
    res.json({ member, state: db });
  });

  app.post('/api/members/import', (req, res) => {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const defaultStationId = String(req.body.stationId || db.stations[0].id);
    if (rows.length === 0) {
      res.status(400).json({ error: '没有可导入的会员记录' });
      return;
    }
    const existingPhones = new Set(db.members.map((m) => m.phone));
    let imported = 0;
    let skipped = 0;
    for (const r of rows) {
      const phone = String(r.phone || '').trim();
      const name = String(r.name || '').trim();
      const address = String(r.address || '').trim();
      if (!phone || !name || !address || existingPhones.has(phone)) {
        skipped += 1;
        continue;
      }
      existingPhones.add(phone);
      const isCorp = String(r.type || '').includes('企业') || r.type === 'corporate' || Boolean(r.companyName);
      db.members.unshift({
        id: makeId('m'),
        stationId: String(r.stationId || defaultStationId),
        name,
        phone,
        address,
        zone: String(r.zone || db.stations[0].zones[0] || '天府二街').trim(),
        type: isCorp ? 'corporate' : 'personal',
        companyName: r.companyName ? String(r.companyName).trim() : undefined,
        taxId: r.taxId ? String(r.taxId).trim() : undefined,
        creditCycle: isCorp ? '月结30天' : undefined,
        preferredProductId: db.products[0].id,
        remainingTickets: Math.max(0, Number(r.remainingTickets) || 0),
        balance: Math.max(0, Number(r.balance) || 0),
        points: Math.max(0, Number(r.points) || 0),
        barrelDepositCount: Math.max(0, Number(r.barrelDepositCount) || 1),
        owedBarrels: Math.max(0, Number(r.owedBarrels) || 0),
        totalOrders: Math.max(0, Number(r.totalOrders) || 0),
        totalBarrels: Math.max(0, Number(r.totalBarrels) || 0),
        lastOrderAt: nowIso(),
        createdAt: nowIso(),
        notes: 'Excel 批量导入历史会员',
        couponIds: ['cp-01'],
      });
      imported += 1;
    }
    saveState(db);
    res.json({ imported, skipped, state: db });
  });

  app.delete('/api/members/:id', (req, res) => {
    db.members = db.members.filter((m) => m.id !== req.params.id);
    saveState(db);
    res.json({ state: db });
  });

  // ---- Couriers ----
  app.post('/api/couriers', (req, res) => {
    const b = req.body;
    if (!b.name || !b.phone || !b.wecomUserId) {
      res.status(400).json({ error: '送水工姓名、电话及企业微信 UserID 必填' });
      return;
    }
    const courier: Courier = {
      id: makeId('c'),
      stationId: String(b.stationId || db.stations[0].id),
      name: String(b.name).trim(),
      phone: String(b.phone).trim(),
      wecomUserId: String(b.wecomUserId).trim(),
      zones: Array.isArray(b.zones)
        ? b.zones
        : String(b.zones || '默认片区')
            .split(/[，,]/)
            .map((s) => s.trim())
            .filter(Boolean),
      status: 'online',
      commissionPerBarrel: Number(b.commissionPerBarrel) || 3.5,
      todayDelivered: 0,
      activeOrderCount: 0,
      rating: 5.0,
      isBackup: Boolean(b.isBackup),
    };
    db.couriers.push(courier);
    saveState(db);
    res.json({ courier, state: db });
  });

  app.patch('/api/couriers/:id/status', (req, res) => {
    const c = db.couriers.find((x) => x.id === req.params.id);
    if (!c) {
      res.status(404).json({ error: '未找到送水工' });
      return;
    }
    if (['online', 'busy', 'offline'].includes(req.body.status)) {
      c.status = req.body.status;
    }
    saveState(db);
    res.json({ courier: c, state: db });
  });

  // ---- Orders & Auto-Dispatch Pipeline (supports new caller auto-registration!) ----
  async function createOrderInternal(payload: {
    stationId?: string;
    memberId?: string;
    memberName?: string;
    memberPhone?: string;
    memberType?: 'personal' | 'corporate';
    address?: string;
    zone?: string;
    productId: string;
    quantity: number;
    paymentMethod: Order['paymentMethod'];
    source: Order['source'];
    couponCode?: string;
    manualCourierId?: string;
    createNewMember?: boolean;
  }): Promise<Order> {
    let member = db.members.find(
      (m) => (payload.memberId && m.id === payload.memberId) || (payload.memberPhone && m.phone === payload.memberPhone)
    );
    const product = db.products.find((p) => p.id === payload.productId) || db.products[0];
    const stationId = payload.stationId || member?.stationId || db.stations[0].id;
    const zone = payload.zone || member?.zone || db.stations.find((s) => s.id === stationId)?.zones[0] || '天府二街';

    // Auto-register brand-new walk-in / first-time caller inline
    if (!member && payload.createNewMember && payload.memberName && payload.memberPhone && payload.address) {
      member = {
        id: makeId('m'),
        stationId,
        name: String(payload.memberName).trim(),
        phone: String(payload.memberPhone).trim(),
        address: String(payload.address).trim(),
        zone,
        type: payload.memberType === 'corporate' ? 'corporate' : 'personal',
        preferredProductId: product.id,
        remainingTickets: 0,
        balance: 0,
        points: 0,
        barrelDepositCount: 0,
        owedBarrels: 0,
        totalOrders: 0,
        totalBarrels: 0,
        lastOrderAt: nowIso(),
        createdAt: nowIso(),
        notes: '陌生来电录单自动建档',
        couponIds: ['cp-01'],
      };
      db.members.unshift(member);
    }

    const qty = Math.max(1, Math.min(200, Number(payload.quantity) || 1));

    const unitPrice =
      member?.type === 'corporate'
        ? product.corporatePrice
        : payload.paymentMethod === 'ticket'
        ? product.ticketPrice
        : product.retailPrice;

    let discountAmount = 0;
    let appliedCode: string | undefined;
    if (payload.couponCode) {
      const cp = db.coupons.find((c) => c.code === payload.couponCode);
      if (cp && unitPrice * qty >= cp.minSpend) {
        discountAmount = cp.value;
        cp.usedCount += 1;
        appliedCode = cp.code;
      }
    }

    const totalAmount = Math.max(0, Number((unitPrice * qty - discountAmount).toFixed(2)));
    const costAmount = Number(((product.costPrice || 0) * qty).toFixed(2));
    let paymentMethod = payload.paymentMethod;
    let paymentStatus: Order['paymentStatus'] =
      paymentMethod === 'corporate_credit'
        ? 'pending_settlement'
        : paymentMethod === 'cod' || paymentMethod === 'qr_manual'
        ? 'cod_pending'
        : 'paid';

    if (member) {
      if (paymentMethod === 'ticket') {
        if (member.remainingTickets >= qty) {
          member.remainingTickets -= qty;
        } else {
          paymentMethod = 'cod';
          paymentStatus = 'cod_pending';
        }
      } else if (paymentMethod === 'balance') {
        if (member.balance >= totalAmount) {
          member.balance = Number((member.balance - totalAmount).toFixed(2));
        } else {
          paymentMethod = 'cod';
          paymentStatus = 'cod_pending';
        }
      }
      member.totalOrders += 1;
      member.totalBarrels += qty;
      member.points += qty * 10;
      member.lastOrderAt = nowIso();
    }

    const orderNo = makeOrderNo();
    const order: Order = {
      id: makeId('ord'),
      orderNo,
      stationId,
      memberId: member?.id || 'guest',
      memberName: member?.name || String(payload.memberName || '来电客户'),
      memberPhone: member?.phone || String(payload.memberPhone || ''),
      memberType: member?.type || 'personal',
      companyName: member?.companyName,
      address: member?.address || String(payload.address || ''),
      zone,
      productId: product.id,
      productName: product.name,
      quantity: qty,
      unitPrice,
      costAmount,
      discountAmount,
      couponCode: appliedCode,
      totalAmount,
      paymentMethod,
      paymentStatus,
      transactionId:
        paymentMethod === 'wechat_pay'
          ? `WX${Date.now()}`
          : paymentMethod === 'alipay'
          ? `ALI${Date.now()}`
          : undefined,
      source: payload.source,
      status: 'pending_dispatch',
      dispatchMode: 'auto',
      emptyBarrelsReturned: 0,
      cashCollected: 0,
      reconciled: false,
      createdAt: nowIso(),
      timeline: [
        {
          time: nowIso(),
          actor:
            payload.source === 'miniprogram'
              ? '微信小程序'
              : payload.source === 'phone'
              ? payload.createNewMember
                ? '陌生来电（自动建档）'
                : '来电识别系统'
              : payload.source === 'auto_recurring'
              ? '周期计划引擎'
              : '站长工作台',
          action: `创建订单：${product.name} × ${qty}（${paymentMethod === 'ticket' ? '水票抵扣' : paymentMethod === 'qr_manual' ? `收款码待核销 ¥${totalAmount}` : `¥${totalAmount}`}）`,
          channel: payload.source === 'miniprogram' ? 'miniprogram' : payload.source === 'phone' ? 'phone' : 'manager',
        },
      ],
    };

    if (order.memberPhone) {
      sendSmsRecord({
        stationId,
        orderNo,
        recipientPhone: order.memberPhone,
        recipientName: order.memberName,
        trigger: 'order_created',
        templateCode: 'SMS_ORDER_NEW_01',
        content: `【清泉智送】您的订单 ${orderNo}（${product.name}×${qty}）已受理，系统正在为您智能匹配最近送水工。`,
      });
    }

    const lowTicketRule = getRule('low_ticket_wakeup');
    if (member && member.totalOrders > 1 && lowTicketRule?.enabled && member.remainingTickets <= lowTicketRule.thresholdValue) {
      sendSmsRecord({
        stationId,
        recipientPhone: member.phone,
        recipientName: member.name,
        trigger: 'low_ticket',
        templateCode: 'SMS_LOW_TICKET_05',
        content: `【清泉智送】温馨提示：您当前剩余水票 ${member.remainingTickets} 张，在微信小程序充值满500送50元并赠2桶水。`,
      });
      addAutoLog('low_ticket_wakeup', stationId, `会员「${member.name}」水票余量仅 ${member.remainingTickets} 张，已自动发送续费唤醒短信`, 'notified', orderNo);
    }

    const autoDispatchRule = getRule('auto_dispatch');
    const shouldAuto = Boolean(payload.manualCourierId) || Boolean(autoDispatchRule?.enabled);
    if (shouldAuto) {
      const targetCourier = payload.manualCourierId
        ? db.couriers.find((c) => c.id === payload.manualCourierId)
        : selectBestCourier(stationId, zone);
      if (targetCourier) {
        order.status = 'dispatched';
        order.dispatchMode = payload.manualCourierId ? 'manual' : 'auto';
        order.courierId = targetCourier.id;
        order.courierName = targetCourier.name;
        order.dispatchedAt = nowIso();
        targetCourier.activeOrderCount += 1;

        const wcLog = await sendWeComDispatch(order, targetCourier);
        order.timeline.push({
          time: nowIso(),
          actor: payload.manualCourierId ? '站长手动派单' : '全自动派单引擎',
          action: `${payload.manualCourierId ? '指定' : '按片区负载自动匹配'}「${targetCourier.name}」，已推送企业微信卡片（${wcLog.webhookMode === 'real_webhook' ? '真实Webhook' : '联调沙箱'}）${member && member.owedBarrels > 0 ? ` · 附带欠桶 ${member.owedBarrels} 个提醒` : ''}`,
          channel: 'wecom',
        });

        addAutoLog(
          'auto_dispatch',
          stationId,
          `${order.orderNo} 自动匹配「${targetCourier.name}」（片区 ${zone} · 在途 ${targetCourier.activeOrderCount} 单）并推送企微卡片`,
          'auto_completed',
          orderNo
        );

        if (order.memberPhone) {
          sendSmsRecord({
            stationId,
            orderNo,
            recipientPhone: order.memberPhone,
            recipientName: order.memberName,
            trigger: 'dispatched',
            templateCode: 'SMS_DISPATCH_02',
            content: `【清泉智送】订单 ${orderNo} 已派送水工 ${targetCourier.name}(${targetCourier.phone})，正在为您加紧备水送出。`,
          });
        }
      }
    }

    db.orders.unshift(order);
    saveState(db);
    return order;
  }

  app.post('/api/orders', async (req, res) => {
    try {
      const order = await createOrderInternal({
        stationId: req.body.stationId,
        memberId: req.body.memberId,
        memberName: req.body.memberName,
        memberPhone: req.body.memberPhone,
        memberType: req.body.memberType,
        address: req.body.address,
        zone: req.body.zone,
        productId: req.body.productId || db.products[0].id,
        quantity: Number(req.body.quantity) || 1,
        paymentMethod: req.body.paymentMethod || 'ticket',
        source: req.body.source || 'phone',
        couponCode: req.body.couponCode,
        manualCourierId: req.body.manualCourierId,
        createNewMember: Boolean(req.body.createNewMember),
      });
      res.json({ order, state: db });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // ---- WeChat Mini Program self-registration / phone login ----
  app.post('/api/mp/register', (req, res) => {
    const phone = String(req.body.phone || '').trim();
    const name = String(req.body.name || '').trim();
    const address = String(req.body.address || '').trim();
    if (!/^1\d{10}$/.test(phone)) {
      res.status(400).json({ error: '请输入有效的 11 位手机号' });
      return;
    }
    const existing = db.members.find((m) => m.phone === phone);
    if (existing) {
      res.json({ member: existing, isNew: false, state: db });
      return;
    }
    if (!name || !address) {
      res.status(400).json({ error: '首次注册请填写姓名与送水地址' });
      return;
    }
    const stationId = String(req.body.stationId || db.stations[0].id);
    const station = db.stations.find((s) => s.id === stationId) || db.stations[0];
    const isCorp = req.body.type === 'corporate';
    const member: Member = {
      id: makeId('m'),
      stationId: station.id,
      name,
      phone,
      address,
      zone: String(req.body.zone || station.zones[0] || '天府二街').trim(),
      type: isCorp ? 'corporate' : 'personal',
      companyName: isCorp && req.body.companyName ? String(req.body.companyName).trim() : undefined,
      taxId: isCorp && req.body.taxId ? String(req.body.taxId).trim() : undefined,
      creditCycle: isCorp ? '月结30天' : undefined,
      preferredProductId: String(req.body.preferredProductId || db.products[0].id),
      remainingTickets: 0,
      balance: 0,
      points: 50,
      barrelDepositCount: 0,
      owedBarrels: 0,
      totalOrders: 0,
      totalBarrels: 0,
      lastOrderAt: nowIso(),
      createdAt: nowIso(),
      notes: '微信小程序自主注册会员（赠新人券 + 50 积分）',
      couponIds: ['cp-01'],
    };
    db.members.unshift(member);
    sendSmsRecord({
      stationId: station.id,
      recipientPhone: member.phone,
      recipientName: member.name,
      trigger: 'coupon',
      templateCode: 'SMS_MP_WELCOME_01',
      content: `【清泉智送】欢迎注册成为会员！已为您发放新人首单立减 ¥5 券（WELCOME5）及 50 积分，随时在小程序一键订水或开启周期送水订阅。`,
    });
    saveState(db);
    res.json({ member, isNew: true, state: db });
  });

  // ---- Recurring Water Delivery Subscriptions ----
  async function executeSubscription(sub: WaterSubscription, triggerLabel: string): Promise<Order> {
    const order = await createOrderInternal({
      stationId: sub.stationId,
      memberId: sub.memberId,
      productId: sub.productId,
      quantity: sub.quantity,
      paymentMethod: sub.paymentMethod,
      source: 'auto_recurring',
    });
    sub.lastTriggeredAt = nowIso();
    sub.nextDeliveryAt = new Date(Date.now() + Math.max(1, sub.intervalDays) * 86400 * 1000).toISOString();
    order.timeline.push({
      time: nowIso(),
      actor: triggerLabel,
      action: `周期订阅「每 ${sub.intervalDays} 天送 ${sub.quantity} 桶 · ${sub.preferredSlot}」自动生成订单`,
      channel: 'system',
    });
    return order;
  }

  triggerDueSubscriptionsRef = async () => {
    const now = Date.now();
    let fired = false;
    for (const sub of db.subscriptions) {
      if (!sub.active) continue;
      const dueAt = new Date(sub.nextDeliveryAt).getTime();
      if (!Number.isNaN(dueAt) && dueAt <= now) {
        await executeSubscription(sub, '周期订阅后台自动触发');
        fired = true;
      }
    }
    return fired;
  };

  app.get('/api/subscriptions', (req, res) => {
    const memberId = typeof req.query.memberId === 'string' ? req.query.memberId : undefined;
    const list = memberId ? db.subscriptions.filter((s) => s.memberId === memberId) : db.subscriptions;
    res.json({ subscriptions: list });
  });

  app.post('/api/subscriptions', (req, res) => {
    const b = req.body;
    const member = db.members.find((m) => m.id === b.memberId);
    const product = db.products.find((p) => p.id === b.productId) || db.products.find((p) => p.isBarrel) || db.products[0];
    if (!member) {
      res.status(404).json({ error: '未找到会员档案，请先登录或注册' });
      return;
    }
    const intervalDays = Math.max(1, Math.min(60, Number(b.intervalDays) || 7));
    const sub: WaterSubscription = {
      id: makeId('sub'),
      stationId: member.stationId,
      memberId: member.id,
      memberName: member.name,
      memberPhone: member.phone,
      productId: product.id,
      productName: product.name,
      quantity: Math.max(1, Math.min(50, Number(b.quantity) || 2)),
      intervalDays,
      preferredSlot: String(b.preferredSlot || '上午 09:00-11:00').trim(),
      paymentMethod: ['ticket', 'balance', 'cod', 'corporate_credit'].includes(b.paymentMethod)
        ? b.paymentMethod
        : member.type === 'corporate'
        ? 'corporate_credit'
        : 'ticket',
      nextDeliveryAt: b.nextDeliveryAt
        ? new Date(String(b.nextDeliveryAt)).toISOString()
        : new Date(Date.now() + intervalDays * 86400 * 1000).toISOString(),
      active: true,
      createdAt: nowIso(),
    };
    db.subscriptions.unshift(sub);
    saveState(db);
    res.json({ subscription: sub, state: db });
  });

  app.patch('/api/subscriptions/:id', (req, res) => {
    const sub = db.subscriptions.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: '订阅计划不存在' });
      return;
    }
    if (typeof req.body.active === 'boolean') sub.active = req.body.active;
    if (req.body.intervalDays !== undefined) sub.intervalDays = Math.max(1, Math.min(60, Number(req.body.intervalDays) || sub.intervalDays));
    if (req.body.quantity !== undefined) sub.quantity = Math.max(1, Math.min(50, Number(req.body.quantity) || sub.quantity));
    if (typeof req.body.preferredSlot === 'string') sub.preferredSlot = req.body.preferredSlot.trim();
    saveState(db);
    res.json({ subscription: sub, state: db });
  });

  app.delete('/api/subscriptions/:id', (req, res) => {
    db.subscriptions = db.subscriptions.filter((s) => s.id !== req.params.id);
    saveState(db);
    res.json({ state: db });
  });

  app.post('/api/subscriptions/:id/trigger', async (req, res) => {
    const sub = db.subscriptions.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: '订阅计划不存在' });
      return;
    }
    const order = await executeSubscription(sub, '站长/联调手动触发订阅');
    saveState(db);
    res.json({ order, subscription: sub, state: db });
  });

  // Confirm Day-1 static QR manual payment
  app.post('/api/orders/:id/verify-qr', (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    if (order.paymentMethod !== 'qr_manual') {
      res.status(400).json({ error: '仅支持收款码转账订单核销' });
      return;
    }
    order.paymentStatus = 'paid';
    order.reconciled = true;
    order.cashCollected = order.totalAmount;
    order.transactionId = `QR${Date.now()}`;
    order.timeline.push({
      time: nowIso(),
      actor: '站长确认收款码到账',
      action: `已核销静态收款码转账 ¥${order.totalAmount}，自动标记为已付清并对账完成`,
      channel: 'manager',
    });
    if (order.memberPhone) {
      sendSmsRecord({
        stationId: order.stationId,
        orderNo: order.orderNo,
        recipientPhone: order.memberPhone,
        recipientName: order.memberName,
        trigger: 'recharge',
        templateCode: 'SMS_QR_PAID_04',
        content: `【清泉智送】您的订单 ${order.orderNo} 转账 ¥${order.totalAmount} 已确认到账，感谢支持！`,
      });
    }
    saveState(db);
    res.json({ order, state: db });
  });

  app.post('/api/orders/simulate-call', async (req, res) => {
    const member =
      db.members.find((m) => m.id === req.body.memberId) ||
      db.members.find((m) => m.stationId === (req.body.stationId || db.stations[0].id)) ||
      db.members[0];
    const order = await createOrderInternal({
      stationId: member.stationId,
      memberId: member.id,
      productId: member.preferredProductId,
      quantity: member.type === 'corporate' ? 4 : 2,
      paymentMethod: member.remainingTickets >= 2 ? 'ticket' : 'cod',
      source: 'phone',
    });
    res.json({ order, state: db });
  });

  // Order Cancel + automatic ticket/balance/points refund + WeCom recall
  app.patch('/api/orders/:id/cancel', async (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    if (order.status === 'completed' || order.status === 'cancelled') {
      res.status(400).json({ error: '已完成或已取消的订单不能再次取消' });
      return;
    }
    const reason = String(req.body.reason || '客户临时来电取消').trim();
    const member = db.members.find((m) => m.id === order.memberId);
    const refundNotes: string[] = [];

    if (member) {
      if (order.paymentMethod === 'ticket') {
        member.remainingTickets += order.quantity;
        refundNotes.push(`退回水票 ${order.quantity} 张`);
      } else if (order.paymentMethod === 'balance') {
        member.balance = Number((member.balance + order.totalAmount).toFixed(2));
        refundNotes.push(`退回余额 ¥${order.totalAmount}`);
      }
      member.totalOrders = Math.max(0, member.totalOrders - 1);
      member.totalBarrels = Math.max(0, member.totalBarrels - order.quantity);
      member.points = Math.max(0, member.points - order.quantity * 10);
    }

    if (order.courierId) {
      const courier = db.couriers.find((c) => c.id === order.courierId);
      if (courier) {
        courier.activeOrderCount = Math.max(0, courier.activeOrderCount - 1);
        await sendWeComDispatch(
          order,
          courier,
          'escalation_notice',
          `【订单撤回】${order.orderNo} 已取消配送`,
          `原因：${reason}，请勿出库或联系客户。`
        );
      }
    }

    order.status = 'cancelled';
    order.cancelReason = reason;
    order.cancelledAt = nowIso();
    order.reconciled = true;
    order.timeline.push({
      time: nowIso(),
      actor: '站长取消并自动退回',
      action: `订单已取消（原因：${reason}）${refundNotes.length ? `，${refundNotes.join('、')}` : ''}，并已推送企微撤单通知`,
      channel: 'manager',
    });

    if (order.memberPhone) {
      sendSmsRecord({
        stationId: order.stationId,
        orderNo: order.orderNo,
        recipientPhone: order.memberPhone,
        recipientName: order.memberName,
        trigger: 'exception',
        templateCode: 'SMS_CANCEL_08',
        content: `【清泉智送】您的订单 ${order.orderNo} 已取消（${reason}）${refundNotes.length ? `，${refundNotes.join('、')}` : ''}。`,
      });
    }

    saveState(db);
    res.json({ order, state: db });
  });

  app.patch('/api/orders/:id/dispatch', async (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    const courier =
      db.couriers.find((c) => c.id === req.body.courierId) ||
      selectBestCourier(order.stationId, order.zone);
    if (!courier) {
      res.status(400).json({ error: '当前分站暂无可用送水工' });
      return;
    }
    order.courierId = courier.id;
    order.courierName = courier.name;
    order.status = 'dispatched';
    order.dispatchMode = req.body.courierId ? 'manual' : 'auto';
    order.dispatchedAt = nowIso();
    order.reminderSentAt = undefined;
    courier.activeOrderCount += 1;
    await sendWeComDispatch(order, courier);
    order.timeline.push({
      time: nowIso(),
      actor: req.body.courierId ? '站长指派' : '全自动派单引擎',
      action: `已向送水工「${courier.name}」企业微信发送派单卡片`,
      channel: 'wecom',
    });
    saveState(db);
    res.json({ order, state: db });
  });

  app.post('/api/orders/:id/escalate', async (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    await escalateOrderByTimeout(order, '超时未接单（手动触发巡检）');
    saveState(db);
    res.json({ order, state: db });
  });

  app.patch('/api/orders/:id/accept', (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    order.status = 'accepted';
    order.acceptedAt = nowIso();
    order.timeline.push({
      time: nowIso(),
      actor: `${order.courierName || '送水工'}（企业微信）`,
      action: '点击卡片接单成功，准备出库装车',
      channel: 'courier',
    });
    const wc = db.wecomLogs.find((w) => w.orderNo === order.orderNo);
    if (wc) wc.status = 'accepted';
    saveState(db);
    res.json({ order, state: db });
  });

  app.patch('/api/orders/:id/deliver', (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    order.status = 'delivering';
    order.deliveredAt = nowIso();
    order.timeline.push({
      time: nowIso(),
      actor: `${order.courierName || '送水工'}（企业微信）`,
      action: '已出发配送，并自动触发客户短信提醒',
      channel: 'sms',
    });
    if (order.memberPhone) {
      sendSmsRecord({
        stationId: order.stationId,
        orderNo: order.orderNo,
        recipientPhone: order.memberPhone,
        recipientName: order.memberName,
        trigger: 'delivering',
        templateCode: 'SMS_DELIVERING_02',
        content: `【清泉智送】您的订单 ${order.orderNo} 正在由 ${order.courierName || '送水工'} 配送途中，预计 20 分钟内送达。`,
      });
    }
    saveState(db);
    res.json({ order, state: db });
  });

  app.patch('/api/orders/:id/receipt', (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    const emptyReturned = Math.max(0, Number(req.body.emptyBarrelsReturned ?? order.quantity));
    const cashCollected = Math.max(0, Number(req.body.cashCollected ?? (order.paymentMethod === 'cod' ? order.totalAmount : 0)));
    order.status = 'completed';
    order.emptyBarrelsReturned = emptyReturned;
    order.cashCollected = cashCollected;
    if ((order.paymentMethod === 'cod' || order.paymentMethod === 'qr_manual') && cashCollected >= order.totalAmount) {
      order.paymentStatus = 'paid';
    }
    order.receiptNote = String(req.body.receiptNote || '送达客户门口并签收').trim();
    order.receiptPhotoLabel = String(req.body.receiptPhotoLabel || '已上传送达确认凭证').trim();
    order.completedAt = nowIso();

    const courier = db.couriers.find((c) => c.id === order.courierId);
    if (courier) {
      courier.todayDelivered += order.quantity;
      courier.activeOrderCount = Math.max(0, courier.activeOrderCount - 1);
    }

    const product = db.products.find((p) => p.id === order.productId);
    let debtMsg = '';
    if (product && product.isBarrel) {
      const debtDelta = order.quantity - emptyReturned;
      order.barrelDebtDelta = debtDelta;
      const member = db.members.find((m) => m.id === order.memberId);
      if (member) {
        member.owedBarrels = Math.max(0, (member.owedBarrels || 0) + debtDelta);
        debtMsg =
          debtDelta > 0
            ? `，客户新增欠桶 +${debtDelta}（现欠 ${member.owedBarrels}）`
            : debtDelta < 0
            ? `，收回历史欠桶 ${Math.abs(debtDelta)}（现欠 ${member.owedBarrels}）`
            : '';
      }
    }

    if (product && product.stockByStation[order.stationId]) {
      const slot = product.stockByStation[order.stationId];
      slot.fullBarrels = Math.max(0, slot.fullBarrels - order.quantity);
      if (product.isBarrel) slot.emptyBarrels += emptyReturned;
      db.inventoryLogs.unshift({
        id: makeId('il'),
        stationId: order.stationId,
        productId: product.id,
        productName: product.name,
        type: 'delivery_out',
        fullDelta: -order.quantity,
        emptyDelta: product.isBarrel ? emptyReturned : 0,
        note: `订单 ${order.orderNo} 回单确认${debtMsg}`,
        createdAt: nowIso(),
      });
      if (slot.fullBarrels <= slot.safetyThreshold) {
        addAutoLog('stock_alert', order.stationId, `「${product.name}」满桶库存剩余 ${slot.fullBarrels} 桶，已低于安全线 ${slot.safetyThreshold} 桶`, 'notified', order.orderNo);
      }
    }

    order.timeline.push({
      time: nowIso(),
      actor: `${order.courierName || '送水工'}（回单确认）`,
      action: `完成送达回单，回收空桶 ${emptyReturned} 个${cashCollected > 0 ? `，实收 ¥${cashCollected}` : ''}${debtMsg}`,
      channel: 'courier',
    });

    if (order.memberPhone) {
      sendSmsRecord({
        stationId: order.stationId,
        orderNo: order.orderNo,
        recipientPhone: order.memberPhone,
        recipientName: order.memberName,
        trigger: 'completed',
        templateCode: 'SMS_DONE_03',
        content: `【清泉智送】您的订单 ${order.orderNo} 已完成配送并回单确认，回收空桶 ${emptyReturned} 个。感谢支持！`,
      });
    }

    saveState(db);
    res.json({ order, state: db });
  });

  app.patch('/api/orders/:id/exception', async (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    if (req.body.resolve) {
      order.exceptionResolved = true;
      order.status = req.body.resumeStatus || 'completed';
      order.timeline.push({
        time: nowIso(),
        actor: '站长复核',
        action: `异常已核销处理：${req.body.note || '已完成闭环确认'}`,
        channel: 'manager',
      });
    } else {
      order.status = 'exception';
      order.exceptionType = (req.body.exceptionType as ExceptionType) || 'no_answer';
      order.exceptionReason = String(req.body.exceptionReason || '配送过程中出现异常待核实');
      order.exceptionResolved = false;
      order.timeline.push({
        time: nowIso(),
        actor: `${order.courierName || '送水工'}`,
        action: `上报异常：${order.exceptionReason}`,
        channel: 'courier',
      });
      const mobileEntry = `${getSafeHostUrl(req)}/?mode=mobile`;
      addAutoLog(
        'exception_gate',
        order.stationId,
        `${order.orderNo} 上报异常，已推入站长掌上极速台（${mobileEntry}）`,
        'escalated_to_manager',
        order.orderNo
      );
      const managerTarget = db.couriers.find((c) => c.id === order.courierId) || db.couriers[0];
      if (managerTarget) {
        await sendWeComDispatch(
          order,
          managerTarget,
          'escalation_notice',
          `【站长待办 · 异常】${order.orderNo} ${order.memberName}`,
          `${order.exceptionReason} | 手机 3 秒处理：${mobileEntry}`
        );
      }
    }
    saveState(db);
    res.json({ order, state: db });
  });

  // ---- Finance reconciliation ----
  app.patch('/api/orders/:id/reconcile', (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: '订单不存在' });
      return;
    }
    order.reconciled = true;
    order.paymentStatus = 'paid';
    saveState(db);
    res.json({ order, state: db });
  });

  app.post('/api/finance/reconcile-batch', (req, res) => {
    const ids = Array.isArray(req.body.orderIds) ? req.body.orderIds : [];
    for (const o of db.orders) {
      if (ids.includes(o.id)) {
        o.reconciled = true;
        o.paymentStatus = 'paid';
      }
    }
    saveState(db);
    res.json({ state: db });
  });

  // ---- Invoices ----
  app.post('/api/invoices', (req, res) => {
    const b = req.body;
    const totalAmount = Math.max(0.01, Number(b.totalAmount) || 0);
    const taxRate = b.type === 'vat_special' ? 0.13 : 0.03;
    const amountExclTax = Number((totalAmount / (1 + taxRate)).toFixed(2));
    const taxAmount = Number((totalAmount - amountExclTax).toFixed(2));

    const invoice: Invoice = {
      id: makeId('inv'),
      invoiceNo: makeInvoiceNo(),
      stationId: String(b.stationId || db.stations[0].id),
      memberId: String(b.memberId || ''),
      orderNos: Array.isArray(b.orderNos) ? b.orderNos : [String(b.orderNos || '汇总账单')],
      type: b.type === 'vat_special' ? 'vat_special' : 'ordinary_electronic',
      buyerName: String(b.buyerName || '个人').trim(),
      taxId: b.taxId ? String(b.taxId).trim() : undefined,
      bankInfo: b.bankInfo ? String(b.bankInfo).trim() : undefined,
      addressPhone: b.addressPhone ? String(b.addressPhone).trim() : undefined,
      itemName: String(b.itemName || '*非酒精饮料* 桶装饮用水'),
      quantity: Math.max(1, Number(b.quantity) || 1),
      amountExclTax,
      taxRate,
      taxAmount,
      totalAmount,
      status: 'issued',
      issuedAt: nowIso(),
      checkCode: `${Math.floor(10000 + Math.random() * 89999)} ${Math.floor(10000 + Math.random() * 89999)} ${Math.floor(10000 + Math.random() * 89999)} ${Math.floor(10000 + Math.random() * 89999)}`,
    };
    db.invoices.unshift(invoice);

    for (const o of db.orders) {
      if (invoice.orderNos.includes(o.orderNo)) {
        o.invoiceId = invoice.id;
      }
    }
    saveState(db);
    res.json({ invoice, state: db });
  });

  // ---- Inventory ----
  app.patch('/api/inventory/:productId', (req, res) => {
    const product = db.products.find((p) => p.id === req.params.productId);
    if (!product) {
      res.status(404).json({ error: '商品不存在' });
      return;
    }
    const stationId = String(req.body.stationId || db.stations[0].id);
    const fullDelta = Number(req.body.fullDelta) || 0;
    const emptyDelta = Number(req.body.emptyDelta) || 0;
    const slot = product.stockByStation[stationId] || { fullBarrels: 0, emptyBarrels: 0, safetyThreshold: 30 };
    slot.fullBarrels = Math.max(0, slot.fullBarrels + fullDelta);
    slot.emptyBarrels = Math.max(0, slot.emptyBarrels + emptyDelta);
    if (req.body.safetyThreshold !== undefined) {
      slot.safetyThreshold = Math.max(5, Number(req.body.safetyThreshold) || 30);
    }
    product.stockByStation[stationId] = slot;

    db.inventoryLogs.unshift({
      id: makeId('il'),
      stationId,
      productId: product.id,
      productName: product.name,
      type: fullDelta > 0 ? 'inbound' : 'adjust',
      fullDelta,
      emptyDelta,
      note: String(req.body.note || '站长库存调整'),
      createdAt: nowIso(),
    });
    saveState(db);
    res.json({ product, state: db });
  });

  // ---- Marketing: Recharge, Points Mall, Coupons ----
  app.post('/api/recharge', (req, res) => {
    const member = db.members.find((m) => m.id === req.body.memberId);
    const pkg = db.rechargePackages.find((p) => p.id === req.body.packageId);
    if (!member || !pkg) {
      res.status(404).json({ error: '会员或充值套餐不存在' });
      return;
    }
    member.balance = Number((member.balance + pkg.amount + pkg.bonusBalance).toFixed(2));
    member.remainingTickets += pkg.bonusTickets;
    member.points += pkg.bonusPoints;
    sendSmsRecord({
      stationId: member.stationId,
      recipientPhone: member.phone,
      recipientName: member.name,
      trigger: 'recharge',
      templateCode: 'SMS_RECHARGE_06',
      content: `【清泉智送】您已成功充值「${pkg.title}」¥${pkg.amount}，赠送 ¥${pkg.bonusBalance}、水票 ${pkg.bonusTickets} 张及 ${pkg.bonusPoints} 积分已到账！`,
    });
    saveState(db);
    res.json({ member, state: db });
  });

  app.post('/api/points/redeem', (req, res) => {
    const member = db.members.find((m) => m.id === req.body.memberId);
    const item = db.pointItems.find((i) => i.id === req.body.itemId);
    if (!member || !item) {
      res.status(404).json({ error: '会员或商品不存在' });
      return;
    }
    if (member.points < item.pointsCost) {
      res.status(400).json({ error: '积分余额不足' });
      return;
    }
    if (item.stock <= 0) {
      res.status(400).json({ error: '库存不足' });
      return;
    }
    member.points -= item.pointsCost;
    item.stock -= 1;
    if (item.category === 'beverage') {
      member.remainingTickets += 1;
    }
    db.redemptions.unshift({
      id: makeId('rd'),
      memberId: member.id,
      memberName: member.name,
      itemTitle: item.title,
      pointsUsed: item.pointsCost,
      createdAt: nowIso(),
      status: item.category === 'beverage' ? 'fulfilled' : 'pending',
    });
    saveState(db);
    res.json({ member, state: db });
  });

  app.post('/api/coupons', (req, res) => {
    const b = req.body;
    if (!b.title || !b.code) {
      res.status(400).json({ error: '优惠券名称和代码必填' });
      return;
    }
    const coupon = {
      id: makeId('cp'),
      code: String(b.code).trim().toUpperCase(),
      title: String(b.title).trim(),
      type: b.type || 'fixed',
      value: Math.max(1, Number(b.value) || 5),
      minSpend: Math.max(0, Number(b.minSpend) || 0),
      validUntil: String(b.validUntil || '2027-06-30'),
      issuedCount: 0,
      usedCount: 0,
      targetSegment: b.targetSegment || 'all',
    };
    db.coupons.unshift(coupon);
    saveState(db);
    res.json({ coupon, state: db });
  });

  app.post('/api/coupons/:id/issue', (req, res) => {
    const cp = db.coupons.find((c) => c.id === req.params.id);
    if (!cp) {
      res.status(404).json({ error: '优惠券不存在' });
      return;
    }
    const seg = req.body.targetSegment || cp.targetSegment;
    const targets = db.members.filter((m) => {
      if (seg === 'low_tickets') return m.remainingTickets <= 2;
      if (seg === 'corporate') return m.type === 'corporate';
      if (seg === 'dormant_14d') return Date.now() - new Date(m.lastOrderAt).getTime() >= 14 * 86400 * 1000;
      return true;
    });
    for (const m of targets) {
      if (!m.couponIds.includes(cp.id)) m.couponIds.push(cp.id);
      sendSmsRecord({
        stationId: m.stationId,
        recipientPhone: m.phone,
        recipientName: m.name,
        trigger: 'coupon',
        templateCode: 'SMS_COUPON_07',
        content: `【清泉智送】专属福利已发放：「${cp.title}」（券码 ${cp.code}），在微信小程序下单立享优惠！`,
      });
    }
    cp.issuedCount += targets.length;
    saveState(db);
    res.json({ issuedTo: targets.length, state: db });
  });

  // ---- Automation & Integrations ----
  app.patch('/api/automation/:id', (req, res) => {
    const rule = db.automationRules.find((r) => r.id === req.params.id);
    if (!rule) {
      res.status(404).json({ error: '规则不存在' });
      return;
    }
    if (typeof req.body.enabled === 'boolean') rule.enabled = req.body.enabled;
    if (req.body.thresholdValue !== undefined) rule.thresholdValue = Math.max(1, Number(req.body.thresholdValue) || 1);
    saveState(db);
    res.json({ rule, state: db });
  });

  app.patch('/api/integrations', (req, res) => {
    const b = req.body;
    if (b.wecomWebhookUrl && !isValidWeComWebhookUrl(String(b.wecomWebhookUrl).trim())) {
      res.status(400).json({ error: '仅支持官方企业微信 Webhook 地址（https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...）' });
      return;
    }
    if (b.miniProgramServerUrl && !sanitizeUrl(String(b.miniProgramServerUrl).trim())) {
      res.status(400).json({ error: '小程序接口地址格式无效' });
      return;
    }
    db.integrations = {
      ...db.integrations,
      ...b,
    };
    saveState(db);
    res.json({ integrations: db.integrations, state: db });
  });

  app.post('/api/wecom/test-webhook', async (_req, res) => {
    const url = (db.integrations.wecomWebhookUrl || process.env.WECOM_WEBHOOK_URL || '').trim();
    const payload = {
      msgtype: 'text',
      text: {
        content: '【清泉智送】企业微信派单通道连通性测试成功！新订单将自动推送到此群或对应送水工。',
      },
    };
    let mode: WeComLog['webhookMode'] = 'sandbox';
    let status: WeComLog['status'] = 'sent';
    let detail = '已通过沙箱模式完成消息模板验证（填入真实企微机器人 Webhook URL 后可真实推送到微信群）。';
    if (url && isValidWeComWebhookUrl(url)) {
      mode = 'real_webhook';
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(5000),
        });
        status = resp.ok ? 'sent' : 'failed';
        detail = resp.ok ? '已成功向真实企业微信 Webhook 推送测试消息' : `企微接口返回 HTTP ${resp.status}`;
      } catch (e) {
        status = 'failed';
        detail = `网络请求失败：${String(e)}`;
      }
    }
    db.wecomLogs.unshift({
      id: makeId('wc'),
      stationId: db.stations[0].id,
      orderNo: 'TEST-PING',
      courierName: '全体在岗送水工',
      wecomUserId: '@all',
      messageType: 'test_ping',
      title: '企业微信派单通道测试',
      summary: detail,
      webhookMode: mode,
      status,
      createdAt: nowIso(),
      payloadPreview: JSON.stringify(payload, null, 2),
    });
    saveState(db);
    res.json({ status, detail, mode, state: db });
  });

  app.post('/api/sms/send', (req, res) => {
    const { recipientPhone, recipientName, content, stationId } = req.body;
    if (!recipientPhone || !content) {
      res.status(400).json({ error: '手机号与短信内容必填' });
      return;
    }
    const log = sendSmsRecord({
      stationId: stationId || db.stations[0].id,
      recipientPhone: String(recipientPhone),
      recipientName: String(recipientName || '会员'),
      trigger: 'coupon',
      templateCode: 'SMS_CUSTOM_09',
      content: String(content),
    });
    saveState(db);
    res.json({ log, state: db });
  });

  // ---- Downloadable Windows PC Desktop Launcher (.bat) ----
  app.get('/api/download/windows-launcher', (req, res) => {
    const hostUrl = getSafeHostUrl(req);
    const bat = [
      '@echo off',
      'chcp 65001 >nul',
      'title 清泉智送 - Windows 桌面端安装器',
      'echo ======================================================',
      'echo   清泉智送 — 桶装水水站会员管理系统 Windows 客户端',
      'echo ======================================================',
      `set APP_URL=${hostUrl}`,
      'set DESKTOP=%USERPROFILE%\\Desktop',
      'set SHORTCUT=%DESKTOP%\\清泉智送水站工作台.lnk',
      '',
      'echo [1/2] 正在检测系统 Edge / Chrome 运行环境...',
      'set BROWSER=',
      'if exist "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" set BROWSER=C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'if exist "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe" set BROWSER=C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'if "%BROWSER%"=="" if exist "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" set BROWSER=C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      '',
      'if "%BROWSER%"=="" (',
      '  start "" "%APP_URL%"',
      '  exit /b',
      ')',
      '',
      'echo [2/2] 正在桌面创建「清泉智送水站工作台」独立窗口快捷方式...',
      'powershell -NoProfile -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut(\'%SHORTCUT%\');$s.TargetPath=\'%BROWSER%\';$s.Arguments=\'--app=%APP_URL% --window-size=1440,900\';$s.Description=\'清泉智送水站会员管理系统\';$s.Save()"',
      '',
      'echo 安装完成！正在以独立桌面软件窗口启动...',
      'start "" "%BROWSER%" --app=%APP_URL% --window-size=1440,900',
      'pause',
    ].join('\r\n');
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="Qingquan-Windows-Installer.bat"');
    res.send(bat);
  });

  // ---- Downloadable WeChat Mini Program source package (bundled from real /miniprogram dir) ----
  app.get('/api/download/miniprogram-template', (req, res) => {
    const hostUrl = getSafeHostUrl(req);
    const files = collectDirFiles(MINIPROGRAM_DIR);
    if (files['utils/api.js']) {
      files['utils/api.js'] = files['utils/api.js'].replace('__BASE_URL__', `${hostUrl}/api`);
    }
    const bundle = {
      projectname: 'qingquan-water-miniprogram',
      appid: db.integrations.miniProgramAppId || 'wx9b4d1234a8f0c712',
      apiBaseUrl: `${hostUrl}/api`,
      usage: '本文件包含仓库 /miniprogram 目录下的完整微信小程序源码。也可直接用微信开发者工具打开项目根目录的 miniprogram 文件夹，详细步骤见 DEVELOPER.md。',
      files,
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="qingquan-wechat-miniprogram-template.json"');
    res.send(JSON.stringify(bundle, null, 2));
  });

  // Unknown /api/* routes always return JSON 404 instead of SPA index.html
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API 接口不存在，请检查路径或参考 DEVELOPER.md' });
  });

  if (process.env.NODE_ENV === 'production') {
    if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
      console.error(`Production build missing at ${DIST_DIR}. Please run "npm run build" first.`);
      process.exit(1);
    }
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Qingquan Flagship Water Station server [${process.env.NODE_ENV || 'development'}] listening on http://localhost:${PORT} (data: ${DB_FILE})`
    );
  });

  const gracefulShutdown = (signal: string) => {
    console.log(`Received ${signal}, flushing state and shutting down...`);
    clearInterval(patrolTimer);
    saveState(db);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
