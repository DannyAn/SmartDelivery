/**
 * 清泉智送 — 端到端真实接口冒烟与生产自检脚本
 * 用法：
 *   node scripts/verify-e2e.mjs
 *   BASE_URL=http://127.0.0.1:3099 npm run verify
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const TOKEN = process.env.ADMIN_API_TOKEN || '';

const headers = (extra = {}) => ({
  'Content-Type': 'application/json',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
  ...extra,
});

async function req(urlPath, options = {}) {
  const res = await fetch(`${BASE}${urlPath}`, {
    ...options,
    headers: headers(options.headers),
  });
  const ct = res.headers.get('content-type') || '';
  const body = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, ct, body };
}

function logOk(label) {
  console.log(`✅ [PASS] ${label}`);
}

async function main() {
  console.log(`开始执行清泉智送端到端自检：${BASE}\n`);

  // 1. Check required files exist locally
  assert.ok(fs.existsSync(path.resolve('miniprogram/project.config.json')), '缺少 miniprogram/project.config.json');
  assert.ok(fs.existsSync(path.resolve('miniprogram/pages/subscribe/subscribe.wxml')), '缺少小程序周期订阅页面');
  assert.ok(fs.existsSync(path.resolve('DEVELOPER.md')), '缺少 DEVELOPER.md');
  logOk('本地目录与小程序源码完整性检查');

  // 2. Health probe
  const health = await req('/api/health');
  assert.equal(health.status, 200, 'GET /api/health 应返回 200');
  assert.equal(health.body.ok, true);
  assert.equal(health.body.miniprogramReady, true);
  logOk(`健康探针通过（mode=${health.body.nodeEnv}, distReady=${health.body.distReady}, wecom=${health.body.channels.wecom}）`);

  // 3. Unknown /api route must return JSON 404 (not SPA HTML)
  const miss = await req('/api/this-route-does-not-exist');
  assert.equal(miss.status, 404, '未知 /api 路由应返回 404');
  assert.ok(miss.ct.includes('application/json'), '未知 /api 路由应返回 JSON');
  logOk('未知 API 路径返回 JSON 404');

  // 4. Snapshot DB so we leave no test pollution
  const snapshotRes = await req('/api/backup/export');
  assert.equal(snapshotRes.status, 200);
  const snapshot = snapshotRes.body;
  assert.ok(Array.isArray(snapshot.stations) && snapshot.stations.length >= 1);
  logOk('导出数据库快照成功');

  try {
    // 5. Mini Program self-registration & repeat login
    const testPhone = '13900009988';
    const reg1 = await req('/api/mp/register', {
      method: 'POST',
      body: JSON.stringify({
        phone: testPhone,
        name: '自检测试会员',
        address: '高新区自检路 1 号',
        zone: '天府二街',
        type: 'personal',
      }),
    });
    assert.equal(reg1.status, 200);
    assert.equal(reg1.body.isNew, true);
    const memberId = reg1.body.member.id;

    const reg2 = await req('/api/mp/register', {
      method: 'POST',
      body: JSON.stringify({ phone: testPhone }),
    });
    assert.equal(reg2.status, 200);
    assert.equal(reg2.body.isNew, false);
    assert.equal(reg2.body.member.id, memberId);
    logOk('小程序会员自主注册 + 老手机号直登通过');

    // 6. Recurring water subscription create + manual trigger
    const subCreate = await req('/api/subscriptions', {
      method: 'POST',
      body: JSON.stringify({
        memberId,
        productId: snapshot.products[0].id,
        quantity: 2,
        intervalDays: 7,
        preferredSlot: '上午 09:00-11:00',
        paymentMethod: 'cod',
      }),
    });
    assert.equal(subCreate.status, 200);
    const subId = subCreate.body.subscription.id;

    const subTrigger = await req(`/api/subscriptions/${subId}/trigger`, { method: 'POST' });
    assert.equal(subTrigger.status, 200);
    assert.equal(subTrigger.body.order.source, 'auto_recurring');
    assert.ok(subTrigger.body.order.courierName, '自动触发订阅单应已完成自动派单');
    logOk(`周期送水订阅创建并触发成功（单号 ${subTrigger.body.order.orderNo} → ${subTrigger.body.order.courierName}）`);

    // 7. Static QR payment order + verify-qr
    const qrOrd = await req('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        memberId,
        productId: snapshot.products[0].id,
        quantity: 2,
        paymentMethod: 'qr_manual',
        source: 'miniprogram',
      }),
    });
    assert.equal(qrOrd.status, 200);
    assert.equal(qrOrd.body.order.paymentStatus, 'cod_pending');

    const verifyQr = await req(`/api/orders/${qrOrd.body.order.id}/verify-qr`, { method: 'POST' });
    assert.equal(verifyQr.status, 200);
    assert.equal(verifyQr.body.order.paymentStatus, 'paid');
    assert.equal(verifyQr.body.order.reconciled, true);
    logOk('首日静态收款码下单 + 核销对账闭环通过');

    // 8. Receipt with barrel debt (+1 owed) & settle barrel debt
    const receiptRes = await req(`/api/orders/${qrOrd.body.order.id}/receipt`, {
      method: 'PATCH',
      body: JSON.stringify({ emptyBarrelsReturned: 1, cashCollected: qrOrd.body.order.totalAmount }),
    });
    assert.equal(receiptRes.status, 200);
    assert.equal(receiptRes.body.order.barrelDebtDelta, 1);

    const settleRes = await req(`/api/members/${memberId}/barrels`, {
      method: 'PATCH',
      body: JSON.stringify({ returnedCount: 1 }),
    });
    assert.equal(settleRes.status, 200);
    assert.equal(settleRes.body.member.owedBarrels, 0);
    logOk('送水工回单记欠桶 (+1) 与收欠桶平账 (0) 通过');

    // 9. Cancel order + rollback
    const cancelRes = await req(`/api/orders/${subTrigger.body.order.id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason: '自检撤单' }),
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.order.status, 'cancelled');
    logOk('订单取消撤回通过');

    // 10. Download endpoints (Mini Program bundle + Windows launcher)
    const mpBundle = await req('/api/download/miniprogram-template');
    assert.equal(mpBundle.status, 200);
    assert.ok(mpBundle.body.files['pages/subscribe/subscribe.wxml'], '小程序导出包应包含真实订阅页');
    const batRes = await req('/api/download/windows-launcher');
    assert.equal(batRes.status, 200);
    assert.ok(String(batRes.body).includes('set APP_URL=http'), 'Windows 脚本应包含合法 APP_URL');
    logOk('小程序源码包导出 & Windows 安装脚本下载通过');

    // 11. Reject SSRF / invalid WeCom webhook URL
    const badHook = await req('/api/integrations', {
      method: 'PATCH',
      body: JSON.stringify({ wecomWebhookUrl: 'http://127.0.0.1:9999/steal' }),
    });
    assert.equal(badHook.status, 400, '非法企微 Webhook URL 应被拒绝');
    logOk('企微 Webhook 地址白名单校验通过');
  } finally {
    // Always restore original state
    const restoreRes = await req('/api/backup/restore', {
      method: 'POST',
      body: JSON.stringify(snapshot),
    });
    assert.equal(restoreRes.status, 200, '恢复原始快照失败');
    logOk('已恢复自检前的完整数据快照（无脏数据残留）');
  }

  console.log('\n🎉 全部 11 项端到端真实链路自检通过！');
}

main().catch((err) => {
  console.error('\n❌ 自检失败：', err);
  process.exit(1);
});
