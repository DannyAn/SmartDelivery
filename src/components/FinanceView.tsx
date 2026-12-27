import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCheck, Download, Printer } from 'lucide-react';
import type { AppStateData, ExceptionType } from '../types';
import { EXCEPTION_LABEL, exportToExcel, fmtMoney, ORDER_STATUS_META, PAYMENT_LABEL } from '../utils/format';

interface FinanceViewProps {
  data: AppStateData;
  stationId: string;
  onReconcileOne: (orderId: string) => Promise<void>;
  onReconcileBatch: (orderIds: string[]) => Promise<void>;
  onPrintReconciliation: () => void;
}

export function FinanceView({
  data,
  stationId,
  onReconcileOne,
  onReconcileBatch,
  onPrintReconciliation,
}: FinanceViewProps) {
  const [filter, setFilter] = useState<'all' | 'unreconciled' | 'corporate' | 'exception'>('all');

  const scopedOrders = useMemo(
    () => (stationId === 'all' ? data.orders : data.orders.filter((o) => o.stationId === stationId)),
    [data.orders, stationId]
  );

  const filtered = useMemo(
    () =>
      scopedOrders.filter((o) => {
        if (filter === 'unreconciled') return !o.reconciled;
        if (filter === 'corporate') return o.memberType === 'corporate';
        if (filter === 'exception') return Boolean(o.exceptionType);
        return true;
      }),
    [scopedOrders, filter]
  );

  const stats = useMemo(() => {
    const valid = scopedOrders.filter((o) => o.status !== 'cancelled');
    const total = valid.reduce((s, o) => s + o.totalAmount, 0);
    const reconciled = valid.filter((o) => o.reconciled).reduce((s, o) => s + o.totalAmount, 0);
    const corporateCredit = valid
      .filter((o) => o.paymentMethod === 'corporate_credit' && !o.reconciled)
      .reduce((s, o) => s + o.totalAmount, 0);
    const exceptionCount = valid.filter((o) => Boolean(o.exceptionType)).length;
    const completed = valid.filter((o) => o.status === 'completed');
    const commission = completed.reduce((s, o) => {
      const c = data.couriers.find((x) => x.id === o.courierId);
      return s + o.quantity * (c?.commissionPerBarrel || 3.5);
    }, 0);
    const waterCost = completed.reduce((s, o) => {
      const p = data.products.find((x) => x.id === o.productId);
      return s + (o.costAmount ?? (p?.costPrice || 7) * o.quantity);
    }, 0);
    const completedRev = completed.reduce((s, o) => s + o.totalAmount, 0);
    const grossProfit = Math.max(0, completedRev - waterCost - commission);
    return { total, reconciled, pending: total - reconciled, corporateCredit, exceptionCount, commission, waterCost, grossProfit };
  }, [scopedOrders, data.couriers, data.products]);

  const exceptionChart = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of scopedOrders) {
      if (o.exceptionType) {
        const label = EXCEPTION_LABEL[o.exceptionType as ExceptionType];
        counts.set(label, (counts.get(label) || 0) + 1);
      }
    }
    if (counts.size === 0) return [{ name: '暂无异常', count: 0 }];
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [scopedOrders]);

  const unreconciledIds = filtered.filter((o) => !o.reconciled && o.status !== 'cancelled').map((o) => o.id);

  const handleExport = () => {
    exportToExcel(
      '清泉智送_财务对账与异常统计表.xlsx',
      '财务对账',
      filtered.map((o) => ({
        订单号: o.orderNo,
        会员名称: o.memberName,
        客户类型: o.memberType === 'corporate' ? '企业对公' : '个人',
        支付方式: PAYMENT_LABEL[o.paymentMethod],
        订单金额: o.totalAmount,
        进水成本: o.costAmount || 0,
        现场实收: o.cashCollected,
        回空桶数: o.emptyBarrelsReturned,
        异常类型: o.exceptionType ? EXCEPTION_LABEL[o.exceptionType] : '正常',
        对账状态: o.reconciled ? '已对账' : '待核销',
      }))
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="pro-card grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DCE3EB]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">有效账单总额</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0C1826]">{fmtMoney(stats.total)}</div>
          <div className="mt-1 text-xs text-[#64748B]">已核销 {fmtMoney(stats.reconciled)}</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">待核销 / 企业月结应收</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">{fmtMoney(stats.pending)}</div>
          <div className="mt-1 text-xs text-[#64748B]">企业挂账 {fmtMoney(stats.corporateCredit)}</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">已回单进水成本 + 提成</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#334155]">
            {fmtMoney(stats.waterCost + stats.commission)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">拿货 {fmtMoney(stats.waterCost)} · 提成 {fmtMoney(stats.commission)}</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">已回单净毛利</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700">{fmtMoney(stats.grossProfit)}</div>
          <div className="mt-1 text-xs text-[#64748B]">异常单 {stats.exceptionCount} 笔</div>
        </div>
      </div>

      {/* Exception Stats + Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="pro-card p-5">
          <h2 className="text-sm font-bold text-[#0C1826]">异常原因分布统计</h2>
          <p className="text-xs text-[#64748B] mt-0.5 mb-4">帮助站长识别破桶、拒收与账实不符</p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={exceptionChart} layout="vertical" margin={{ left: 16, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6ECF2" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F2F5F8' }}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #DCE3EB',
                    boxShadow: '0 4px 12px rgba(12, 24, 38, 0.08)',
                    fontSize: 12,
                    fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
                  }}
                />
                <Bar dataKey="count" name="异常笔数" fill="#0B6E8E" radius={[0, 4, 4, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-2 pro-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#0C1826]">对账与结算操作台</h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              核对微信支付、支付宝、水票抵扣、现金代收与企业对公月结账款，支持一键批量核销、Excel 多维报表导出与打印对账单。
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-md bg-[#E6ECF2] p-1 text-xs">
              {[
                { id: 'all', label: '全部流水' },
                { id: 'unreconciled', label: '待对账' },
                { id: 'corporate', label: '企业对公' },
                { id: 'exception', label: '异常单' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setFilter(t.id as typeof filter)}
                  className={`rounded px-3 py-1.5 font-medium whitespace-nowrap transition-colors ${
                    filter === t.id ? 'bg-white text-[#0C1826] shadow-xs font-semibold' : 'text-[#475569] hover:text-[#0C1826]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unreconciledIds.length > 0 && (
                <button
                  onClick={() => onReconcileBatch(unreconciledIds)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#08546D] whitespace-nowrap transition-colors"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  一键核销当前 ({unreconciledIds.length})
                </button>
              )}
              <button
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap transition-colors"
              >
                <Download className="h-3.5 w-3.5 text-[#64748B]" />
                导出对账 Excel
              </button>
              <button
                onClick={onPrintReconciliation}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap transition-colors"
              >
                <Printer className="h-3.5 w-3.5 text-[#64748B]" />
                打印对账单
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reconciliation Table */}
      <div className="pro-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
              <tr>
                <th className="px-5 py-3 font-semibold">订单号</th>
                <th className="px-4 py-3 font-semibold">会员 / 类型</th>
                <th className="px-4 py-3 font-semibold">支付方式</th>
                <th className="px-4 py-3 font-semibold text-right">应收总额</th>
                <th className="px-4 py-3 font-semibold text-right">回空桶</th>
                <th className="px-4 py-3 font-semibold">订单/异常状态</th>
                <th className="px-4 py-3 font-semibold">对账状态</th>
                <th className="px-5 py-3 font-semibold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECF2]">
              {filtered.map((o) => {
                const st = ORDER_STATUS_META[o.status];
                return (
                  <tr key={o.id} className="hover:bg-[#F6F8FA] transition-colors">
                    <td className="px-5 py-3 font-mono font-semibold text-[#0C1826] whitespace-nowrap">{o.orderNo}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0C1826]">{o.memberName}</div>
                      <div className="text-[11px] text-[#64748B]">{o.memberType === 'corporate' ? '企业对公' : '个人'}</div>
                    </td>
                    <td className="px-4 py-3 text-[#475569] whitespace-nowrap">{PAYMENT_LABEL[o.paymentMethod]}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0C1826]">{fmtMoney(o.totalAmount)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">{o.emptyBarrelsReturned} / {o.quantity}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {o.exceptionType ? (
                        <span className="text-rose-700 font-semibold">{EXCEPTION_LABEL[o.exceptionType]}</span>
                      ) : (
                        <span className={st.textClass}>{st.label}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-semibold">
                      {o.reconciled ? <span className="text-emerald-700">已对账</span> : <span className="text-amber-700">待核销</span>}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {!o.reconciled && (
                        <button
                          onClick={() => onReconcileOne(o.id)}
                          className="rounded border border-[#DCE3EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B6E8E] hover:bg-[#EDF6F9] transition-colors"
                        >
                          确认核销
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
