import { useState } from 'react';
import { ArrowRight, CheckCircle2, PhoneIncoming, ShieldAlert, SlidersHorizontal, Zap } from 'lucide-react';
import type { AppStateData, AutomationRule, Order } from '../types';
import { EXCEPTION_LABEL, fmtTimeShort } from '../utils/format';
import { MemberSearchSelect } from './MemberSearchSelect';

interface AutoDispatchViewProps {
  data: AppStateData;
  stationId: string;
  onToggleRule: (rule: AutomationRule, enabled: boolean) => Promise<void>;
  onUpdateThreshold: (rule: AutomationRule, value: number) => Promise<void>;
  onSimulateCall: (memberId?: string) => Promise<Order | null>;
  onEscalateOrder: (orderId: string) => Promise<void>;
  onResolveException: (orderId: string, note: string) => Promise<void>;
  onOpenOrderDetail: (order: Order) => void;
}

export function AutoDispatchView({
  data,
  stationId,
  onToggleRule,
  onUpdateThreshold,
  onSimulateCall,
  onEscalateOrder,
  onResolveException,
  onOpenOrderDetail,
}: AutoDispatchViewProps) {
  const [simulating, setSimulating] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState(data.members[0]?.id || '');
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  const scopedOrders = stationId === 'all' ? data.orders : data.orders.filter((o) => o.stationId === stationId);
  const exceptionQueue = scopedOrders.filter((o) => o.status === 'exception' && !o.exceptionResolved);
  const waitingAccept = scopedOrders.filter((o) => o.status === 'dispatched');
  const autoCompletedCount = data.automationLogs.filter((l) => l.result === 'auto_completed').length;
  const scopedLogs = stationId === 'all' ? data.automationLogs : data.automationLogs.filter((l) => l.stationId === stationId);

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      const ord = await onSimulateCall(selectedMemberId || undefined);
      if (ord) setLastOrder(ord);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Core pain-point header */}
      <div className="pro-card p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-xl font-bold text-[#0C1826]">无人值守全自动流转中心</h1>
            <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">
              彻底消除站长长期盯屏、人工核单及手动在企业微信找人派单的痛点。服务端已启用每 30 秒真实后台巡检（已累计巡检 <span className="font-mono font-semibold text-[#0C1826] tabular-nums">{data.flagshipSettings?.patrolCount || 0}</span> 次，最近巡检：{fmtTimeShort(data.flagshipSettings?.lastPatrolAt)}），超时自动催办并转派备选员工。
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <MemberSearchSelect
              members={data.members}
              value={selectedMemberId}
              onChange={setSelectedMemberId}
              variant="combobox"
              align="right"
              triggerPrefix="来电："
              placeholder="搜尾号/姓名/片区"
              renderMeta={(m) => m.zone}
              className="min-w-[210px]"
            />
            <button
              onClick={handleSimulate}
              disabled={simulating}
              className="flex items-center justify-center gap-2 rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
            >
              <PhoneIncoming className="h-3.5 w-3.5" />
              {simulating ? '正在自动派单...' : '一键触发来电自动流转'}
            </button>
          </div>
        </div>

        {/* 4-stage pipeline summary */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-3 pt-5 border-t border-[#DCE3EB]">
          {[
            { step: '01. 自动进单识别', desc: '来电号码/微信小程序自动识别地址与默认水种', stat: `${scopedOrders.length} 笔已入流` },
            { step: '02. 智能匹配送水工', desc: '按配送片区 → 在岗状态 → 当前在途最少秒级派单', stat: `${autoCompletedCount} 次自动闭环` },
            { step: '03. 企微推送与超时转派', desc: '自动推送企业微信卡片，超时未接自动转派备选员工', stat: `${waitingAccept.length} 笔待接单` },
            { step: '04. 异常分级人工介入', desc: '仅拦截无人接听、破损换桶、欠款异常，解放站长 90% 时间', stat: `${exceptionQueue.length} 笔待处理` },
          ].map((s, idx) => (
            <div key={s.step} className="relative flex flex-col justify-between rounded-md bg-[#F6F8FA] p-4 border border-[#DCE3EB]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0C1826]">{s.step}</span>
                  {idx < 3 && <ArrowRight className="hidden md:block h-3.5 w-3.5 text-[#94A3B8] shrink-0" />}
                </div>
                <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">{s.desc}</p>
              </div>
              <div className="mt-3 text-xs font-mono tabular-nums font-semibold text-[#0B6E8E]">{s.stat}</div>
            </div>
          ))}
        </div>

        {lastOrder && (
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-md bg-[#EDF6F9] px-4 py-3 text-xs text-[#0B6E8E]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                全自动闭环运行成功：订单 <span className="font-mono font-semibold">{lastOrder.orderNo}</span> 已自动识别「{lastOrder.memberName}」，派给「{lastOrder.courierName}」并完成企业微信卡片推送与短信通知。
              </span>
            </div>
            <button
              onClick={() => onOpenOrderDetail(lastOrder)}
              className="font-semibold underline whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              查看完整时间轴
            </button>
          </div>
        )}
      </div>

      {/* Main split: Exception intervention queue + Automation Rules */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#DCE3EB]">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#0B6E8E]" />
              <h2 className="text-sm font-semibold text-[#0C1826]">自动化业务流规则配置</h2>
            </div>
            <span className="text-xs text-[#64748B]">实时生效 · 无需重启</span>
          </div>
          <div className="divide-y divide-[#DCE3EB]">
            {data.automationRules.map((rule) => (
              <div key={rule.id} className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-medium text-[#0C1826]">{rule.title}</h3>
                    <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
                      累计触发 {rule.triggeredCount} 次
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] leading-relaxed">{rule.description}</p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="flex items-center gap-1.5 text-xs text-[#475569]">
                    <span className="whitespace-nowrap">{rule.thresholdLabel}</span>
                    <input
                      key={`${rule.id}-${rule.thresholdValue}`}
                      type="number"
                      min={1}
                      defaultValue={rule.thresholdValue}
                      onBlur={(e) => {
                        const val = Math.max(1, Number(e.target.value) || 1);
                        if (val !== rule.thresholdValue) onUpdateThreshold(rule, val);
                      }}
                      className="w-16 rounded border border-[#DCE3EB] px-2 py-1 text-center font-mono tabular-nums text-xs text-[#0C1826] focus:border-[#0B6E8E] focus:outline-none"
                    />
                    <span className="whitespace-nowrap text-[#64748B]">{rule.thresholdUnit}</span>
                  </div>

                  <button
                    onClick={() => onToggleRule(rule, !rule.enabled)}
                    role="switch"
                    aria-checked={rule.enabled}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                      rule.enabled ? 'bg-[#0B6E8E]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        rule.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right column: Station Manager exception queue + timeout escalation simulator */}
        <div className="space-y-6">
          <div className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#DCE3EB]">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                <h2 className="text-sm font-semibold text-[#0C1826]">站长人工干预队列</h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-rose-700 font-medium">{exceptionQueue.length} 笔</span>
            </div>
            <div className="divide-y divide-[#DCE3EB]">
              {exceptionQueue.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64748B]">
                  当前无异常订单，全站业务正在全自动运转。
                </div>
              ) : (
                exceptionQueue.map((o) => (
                  <div key={o.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-[#0C1826]">{o.orderNo}</span>
                      <span className="text-[11px] font-medium text-rose-700">
                        {o.exceptionType ? EXCEPTION_LABEL[o.exceptionType] : '异常'}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">{o.exceptionReason}</p>
                    <div className="text-[11px] text-[#64748B]">
                      {o.memberName} · {o.courierName || '未分配'} · {fmtTimeShort(o.createdAt)}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => onResolveException(o.id, '站长已电话核实并核销处理')}
                        className="rounded-md bg-[#0C1826] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#13283D] whitespace-nowrap"
                      >
                        标记已处理
                      </button>
                      <button
                        onClick={() => onOpenOrderDetail(o)}
                        className="rounded-md border border-[#DCE3EB] px-3 py-1.5 text-xs text-[#475569] hover:bg-[#F2F5F8] whitespace-nowrap"
                      >
                        查看详情
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#DCE3EB]">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600" />
                <h2 className="text-sm font-semibold text-[#0C1826]">待接单超时演练</h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#64748B]">{waitingAccept.length} 笔</span>
            </div>
            <div className="divide-y divide-[#DCE3EB]">
              {waitingAccept.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64748B]">当前所有派单均已被送水工接单响应。</div>
              ) : (
                waitingAccept.map((o) => (
                  <div key={o.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-[#0C1826]">{o.orderNo}</span>
                      <span className="text-[11px] text-[#64748B]">{o.courierName} 待接</span>
                    </div>
                    <div className="text-xs text-[#64748B]">{o.memberName} · {o.zone}</div>
                    <button
                      onClick={() => onEscalateOrder(o.id)}
                      className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                    >
                      模拟超时 · 自动转派备用送水工
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live execution logs */}
      <div className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE3EB]">
          <h2 className="text-sm font-semibold text-[#0C1826]">自动化引擎执行记录</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
              <tr>
                <th className="px-5 py-2.5 font-medium">时间</th>
                <th className="px-4 py-2.5 font-medium">关联单号</th>
                <th className="px-4 py-2.5 font-medium">自动执行摘要</th>
                <th className="px-5 py-2.5 font-medium text-right">结果</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3EB]">
              {scopedLogs.slice(0, 10).map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3 font-mono tabular-nums text-[#64748B] whitespace-nowrap">{fmtTimeShort(log.createdAt)}</td>
                  <td className="px-4 py-3 font-mono text-[#0C1826] whitespace-nowrap">{log.orderNo || '系统巡检'}</td>
                  <td className="px-4 py-3 text-[#475569]">{log.summary}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap font-medium">
                    {log.result === 'auto_completed' ? (
                      <span className="text-emerald-700">全自动完成</span>
                    ) : log.result === 'escalated_to_manager' ? (
                      <span className="text-rose-700">转站长介入</span>
                    ) : (
                      <span className="text-[#0B6E8E]">已自动提醒</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
