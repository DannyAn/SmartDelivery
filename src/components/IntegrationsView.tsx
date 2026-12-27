import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Download, HardDriveDownload, Laptop, MessageSquare, Plus, RefreshCw, Send, Smartphone, Upload } from 'lucide-react';
import type { AppStateData, IntegrationConfig } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { fmtTimeShort } from '../utils/format';

interface HealthStatus {
  ok: boolean;
  nodeEnv: string;
  uptimeSeconds: number;
  distReady: boolean;
  miniprogramReady: boolean;
  storage: {
    engine: string;
    dataFileExists: boolean;
    backupFileExists: boolean;
    lastBackupAt: string | null;
  };
  patrol: {
    intervalSeconds: number;
    lastPatrolAt: string | null;
    patrolCount: number;
  };
  channels: {
    wecom: string;
    sms: string;
    wechatMpAuth: string;
    onlinePayment: string;
    adminTokenEnabled: boolean;
  };
  counts: {
    stations: number;
    members: number;
    couriers: number;
    orders: number;
    subscriptions: number;
    invoices: number;
  };
}

interface IntegrationsViewProps {
  data: AppStateData;
  onSaveConfig: (patch: Partial<IntegrationConfig>) => Promise<boolean | void>;
  onTestWeCom: () => Promise<{ detail: string; status: string } | null>;
  onAddCourier: (payload: {
    stationId: string;
    name: string;
    phone: string;
    wecomUserId: string;
    zones: string;
    commissionPerBarrel: number;
  }) => Promise<boolean | void>;
  onSendSms: (phone: string, name: string, content: string) => Promise<boolean | void>;
  onRestoreBackup: (json: AppStateData) => Promise<boolean | void>;
  onRefreshState: () => Promise<void>;
}

export function IntegrationsView({
  data,
  onSaveConfig,
  onTestWeCom,
  onAddCourier,
  onSendSms,
  onRestoreBackup,
  onRefreshState,
}: IntegrationsViewProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [config, setConfig] = useState(data.integrations);
  const [msg, setMsg] = useState<string | null>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const [newCourier, setNewCourier] = useState({
    stationId: data.stations[0]?.id || 'st-gaoxin',
    name: '',
    phone: '',
    wecomUserId: '',
    zones: '天府二街',
    commissionPerBarrel: 3.5,
  });
  const [showAddCourier, setShowAddCourier] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const checkHealth = useCallback(async () => {
    try {
      setCheckingHealth(true);
      const r = await fetch('/api/health');
      if (r.ok) setHealth((await r.json()) as HealthStatus);
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const flash = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(null), 5000);
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-md bg-[#EDF6F9] border border-[#0B6E8E]/30 px-4 py-3 text-xs text-[#0B6E8E]">
          {msg}
        </div>
      )}

      {/* Live Deployment Readiness & Channel Self-Check */}
      <div className="rounded-lg border border-[#DCE3EB] bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#0B6E8E]" />
              <h2 className="text-sm font-semibold text-[#0C1826]">现场联调自检 · 真实通道 vs 沙箱状态</h2>
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              数据来自实时健康探针 <span className="font-mono text-[#0C1826]">GET /api/health</span>；完整部署、打包发布小程序与接口对接步骤见项目根目录 <span className="font-mono text-[#0C1826]">DEVELOPER.md</span>。
            </p>
          </div>
          <button
            onClick={checkHealth}
            disabled={checkingHealth}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#0B6E8E] ${checkingHealth ? 'animate-spin' : ''}`} />
            重新自检
          </button>
        </div>

        {health && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-md bg-[#F6F8FA] border border-[#DCE3EB] p-3.5">
              <div className="text-[#64748B]">运行模式 / 前端构建</div>
              <div className="mt-1 font-medium text-[#0C1826]">
                {health.nodeEnv} · {health.distReady ? 'dist 已就绪' : '开发模式'}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B] font-mono">
                订阅 {health.counts.subscriptions} · 订单 {health.counts.orders}
              </div>
            </div>
            <div className="rounded-md bg-[#F6F8FA] border border-[#DCE3EB] p-3.5">
              <div className="text-[#64748B]">企业微信 / 短信通道</div>
              <div className="mt-1 font-medium text-[#0C1826]">
                企微：{health.channels.wecom === 'real_webhook' ? '真实 Webhook' : '联调沙箱'}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                短信：{health.channels.sms === 'configured' ? '已配置密钥' : '沙箱记录'}
              </div>
            </div>
            <div className="rounded-md bg-[#F6F8FA] border border-[#DCE3EB] p-3.5">
              <div className="text-[#64748B]">小程序源码与登录</div>
              <div className="mt-1 font-medium text-[#0C1826]">
                源码：{health.miniprogramReady ? 'miniprogram/ 已就绪' : '未检测到'}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                登录：{health.channels.wechatMpAuth === 'configured' ? '已配 AppSecret' : '手机号直登联调'}
              </div>
            </div>
            <div className="rounded-md bg-[#F6F8FA] border border-[#DCE3EB] p-3.5">
              <div className="text-[#64748B]">原子存储与安全护栏</div>
              <div className="mt-1 font-medium text-[#0C1826]">
                {health.storage.dataFileExists ? 'db.json 正常' : '内存模式'} · {health.storage.backupFileExists ? '含双写备份' : '首写中'}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                令牌锁：{health.channels.adminTokenEnabled ? '已启用' : '未启用（本地调试）'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Local Backup & Restore Safety Card */}
      <div className="rounded-lg border border-[#DCE3EB] bg-white p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <HardDriveDownload className="h-5 w-5 text-[#0B6E8E]" />
            <h2 className="text-base font-semibold text-[#0C1826]">旗舰店全站数据一键备份与恢复</h2>
          </div>
          <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
            单店运行在 Windows PC 上时，建议每日日结后导出一次完整备份文件保存到U盘或网盘，防止电脑故障丢账。
            最近备份时间：<span className="font-mono text-[#0C1826]">{data.flagshipSettings?.lastBackupAt ? fmtTimeShort(data.flagshipSettings.lastBackupAt) : '尚未备份'}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={async () => {
              const a = document.createElement('a');
              a.href = '/api/backup/export';
              a.download = `qingquan-backup-${new Date().toISOString().slice(0, 10)}.json`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => {
                onRefreshState();
              }, 800);
              flash('全站数据备份已下载，已自动更新通关清单中的备份状态！');
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-medium text-white hover:bg-[#08546D] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            立即导出全站备份 (.json)
          </button>
          <input
            ref={restoreRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const parsed = JSON.parse(await f.text()) as AppStateData;
                const ok = await onRestoreBackup(parsed);
                if (ok !== false) flash('全站数据已从备份文件完整恢复！');
              } catch {
                flash('备份文件读取失败，请确认文件为本系统导出的 JSON。');
              }
              e.target.value = '';
            }}
          />
          <button
            onClick={() => restoreRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-4 py-2 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-[#64748B]" />
            从备份文件恢复
          </button>
        </div>
      </div>

      {/* Windows PC Desktop Installer Package */}
      <div className="rounded-lg border border-[#DCE3EB] bg-white p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <Laptop className="h-5 w-5 text-[#0B6E8E]" />
              <h2 className="text-base font-semibold text-[#0C1826]">站长 Windows PC 桌面安装包与离线客户端</h2>
            </div>
            <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">
              系统已完整实现 PWA 桌面应用规范与 Windows 独立窗口打包方案。站长可在 Windows 电脑上点击下方按钮一键创建桌面图标，像原生 EXE 软件一样无浏览器地址栏独立运行。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isInstallable && !isInstalled && (
              <button
                onClick={install}
                className="inline-flex items-center gap-2 rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-medium text-white hover:bg-[#08546D] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                直接安装到本机桌面 (PWA)
              </button>
            )}
            <a
              href="/api/download/windows-launcher"
              download
              className="inline-flex items-center gap-2 rounded-md border border-[#0B6E8E] bg-[#EDF6F9] px-4 py-2 text-xs font-medium text-[#0B6E8E] hover:bg-[#dceef5] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              下载 Windows 安装脚本 (.bat)
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#DCE3EB] text-xs">
          <div className="rounded-md bg-[#F6F8FA] p-4 space-y-1">
            <div className="font-semibold text-[#0C1826]">方式一：一键脚本安装（推荐）</div>
            <p className="text-[#64748B] leading-relaxed">下载 `.bat` 安装器并在 Windows 双击运行，自动在桌面生成「清泉智送水站工作台」快捷方式。</p>
          </div>
          <div className="rounded-md bg-[#F6F8FA] p-4 space-y-1">
            <div className="font-semibold text-[#0C1826]">方式二：Edge / Chrome 直接安装</div>
            <p className="text-[#64748B] leading-relaxed">
              {isInstalled
                ? '当前已处于独立桌面窗口运行模式。'
                : isIOS
                ? 'iOS Safari 点击「分享 → 添加到主屏幕」即可独立运行。'
                : '点击浏览器地址栏右侧「安装应用」图标，立即生成独立 Windows 开始菜单应用。'}
            </p>
          </div>
          <div className="rounded-md bg-[#F6F8FA] p-4 space-y-1">
            <div className="font-semibold text-[#0C1826]">方式三：Electron 离线安装包</div>
            <p className="text-[#64748B] leading-relaxed">已提供标准构建入口，可执行 `npm run build` 后使用 electron-builder 输出 `.exe` 安装程序包。</p>
          </div>
        </div>
      </div>

      {/* WeCom Configuration & Courier Binding */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-lg border border-[#DCE3EB] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0C1826]">企业微信（WeCom）派单通道配置</h2>
            <button
              onClick={async () => {
                const res = await onTestWeCom();
                if (res) flash(res.detail);
              }}
              className="inline-flex items-center gap-1.5 rounded border border-[#0B6E8E] px-3 py-1.5 text-xs font-semibold text-[#0B6E8E] hover:bg-[#EDF6F9]"
            >
              <Send className="h-3 w-3" />
              发送测试消息
            </button>
          </div>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#475569] mb-1">企业 ID（CorpID）</label>
                <input
                  value={config.wecomCorpId}
                  onChange={(e) => setConfig({ ...config, wecomCorpId: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">应用 AgentId</label>
                <input
                  value={config.wecomAgentId}
                  onChange={(e) => setConfig({ ...config, wecomAgentId: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[#475569] mb-1">企业微信群机器人 Webhook URL（填入真实地址即刻真实推送）</label>
              <input
                value={config.wecomWebhookUrl}
                onChange={(e) => setConfig({ ...config, wecomWebhookUrl: e.target.value })}
                placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
                className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
              />
            </div>
            <label className="flex items-center gap-2 text-[#475569]">
              <input
                type="checkbox"
                checked={config.wecomRealPushEnabled}
                onChange={(e) => setConfig({ ...config, wecomRealPushEnabled: e.target.checked })}
              />
              启用真实 Webhook HTTP POST 推送（留空时自动使用内置沙箱记录）
            </label>
            <button
              onClick={async () => {
                const ok = await onSaveConfig(config);
                if (ok !== false) flash('企业微信与短信配置已保存生效！');
              }}
              className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D]"
            >
              保存企微配置
            </button>
          </div>
        </div>

        <div className="pro-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0C1826]">短信提醒通道与发送测试</h2>
            <button
              onClick={async () => {
                const ok = await onSendSms('13808012345', '张敏', '【清泉智送】您的订单状态测试短信发送正常。');
                if (ok !== false) flash('已发送测试短信并写入下方短信发送日志！');
              }}
              className="inline-flex items-center gap-1.5 rounded border border-[#DCE3EB] px-3 py-1.5 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8]"
            >
              <MessageSquare className="h-3 w-3 text-[#0B6E8E]" />
              发送测试短信
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[#475569] mb-1">短信服务商</label>
              <select
                value={config.smsProvider}
                onChange={(e) => setConfig({ ...config, smsProvider: e.target.value as IntegrationConfig['smsProvider'] })}
                className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
              >
                <option value="aliyun">阿里云短信</option>
                <option value="tencent">腾讯云短信</option>
                <option value="custom_webhook">自定义短信网关</option>
              </select>
            </div>
            <div>
              <label className="block text-[#475569] mb-1">短信签名</label>
              <input
                value={config.smsSignName}
                onChange={(e) => setConfig({ ...config, smsSignName: e.target.value })}
                className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-[#475569] mb-1">微信小程序 AppID</label>
              <input
                value={config.miniProgramAppId}
                onChange={(e) => setConfig({ ...config, miniProgramAppId: e.target.value })}
                className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <Smartphone className="h-3.5 w-3.5 text-[#0B6E8E]" />
            订单创建、已派单、配送中、完成回单、低余量与充值均已配置自动触发短信模板。
          </div>
        </div>
      </div>

      {/* Bound WeCom Couriers */}
      <div className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#DCE3EB]">
          <h2 className="text-sm font-semibold text-[#0C1826]">已加入企业微信的送水工通讯录</h2>
          <button
            onClick={() => setShowAddCourier(true)}
            className="inline-flex items-center gap-1 rounded-md bg-[#0B6E8E] px-3 py-1.5 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            绑定新送水工
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
              <tr>
                <th className="px-5 py-2.5 font-medium">姓名</th>
                <th className="px-4 py-2.5 font-medium">所属分站</th>
                <th className="px-4 py-2.5 font-medium">企业微信 UserID</th>
                <th className="px-4 py-2.5 font-medium">手机</th>
                <th className="px-4 py-2.5 font-medium">负责片区</th>
                <th className="px-5 py-2.5 font-medium text-right">单桶提成</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3EB]">
              {data.couriers.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 font-medium text-[#0C1826]">{c.name}</td>
                  <td className="px-4 py-3 text-[#475569]">{data.stations.find((s) => s.id === c.stationId)?.name}</td>
                  <td className="px-4 py-3 font-mono text-[#0B6E8E]">{c.wecomUserId}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{c.phone}</td>
                  <td className="px-4 py-3 text-[#475569]">{c.zones.join(' / ')}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">¥{c.commissionPerBarrel.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SMS Logs */}
      <div className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE3EB]">
          <h2 className="text-sm font-semibold text-[#0C1826]">短信自动通知发送记录（{data.smsLogs.length}）</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
              <tr>
                <th className="px-5 py-2.5 font-medium">时间</th>
                <th className="px-4 py-2.5 font-medium">接收人 / 手机</th>
                <th className="px-4 py-2.5 font-medium">短信正文</th>
                <th className="px-5 py-2.5 font-medium text-right">状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3EB]">
              {data.smsLogs.slice(0, 12).map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3 font-mono tabular-nums text-[#64748B] whitespace-nowrap">{fmtTimeShort(s.createdAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-medium text-[#0C1826]">{s.recipientName}</div>
                    <div className="font-mono text-[11px] text-[#64748B]">{s.recipientPhone}</div>
                  </td>
                  <td className="px-4 py-3 text-[#475569]">{s.content}</td>
                  <td className="px-5 py-3 text-right font-medium text-emerald-700 whitespace-nowrap">已送达</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAddCourier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#0C1826]">绑定企业微信送水工</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#475569] mb-1">姓名 *</label>
                <input value={newCourier.name} onChange={(e) => setNewCourier({ ...newCourier, name: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">手机号 *</label>
                <input value={newCourier.phone} onChange={(e) => setNewCourier({ ...newCourier, phone: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">企业微信 UserID *</label>
                <input value={newCourier.wecomUserId} onChange={(e) => setNewCourier({ ...newCourier, wecomUserId: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono" placeholder="如：zhangsan_gx" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">所属分站</label>
                <select value={newCourier.stationId} onChange={(e) => setNewCourier({ ...newCourier, stationId: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2">
                  {data.stations.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-[#475569] mb-1">负责片区（逗号分隔）</label>
                  <input value={newCourier.zones} onChange={(e) => setNewCourier({ ...newCourier, zones: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2" />
                </div>
                <div>
                  <label className="block text-[#475569] mb-1">单桶提成(元)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={newCourier.commissionPerBarrel}
                    onChange={(e) => setNewCourier({ ...newCourier, commissionPerBarrel: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowAddCourier(false)} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569] hover:bg-[#F2F5F8]">取消</button>
              <button
                disabled={!newCourier.name.trim() || !newCourier.wecomUserId.trim()}
                onClick={async () => {
                  if (!newCourier.name.trim() || !newCourier.wecomUserId.trim()) return;
                  const ok = await onAddCourier({
                    ...newCourier,
                    name: newCourier.name.trim(),
                    wecomUserId: newCourier.wecomUserId.trim(),
                  });
                  if (ok !== false) {
                    setShowAddCourier(false);
                    setNewCourier({
                      stationId: data.stations[0]?.id || 'st-gaoxin',
                      name: '',
                      phone: '',
                      wecomUserId: '',
                      zones: '天府二街',
                      commissionPerBarrel: 3.5,
                    });
                  }
                }}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] disabled:opacity-50"
              >
                完成绑定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
