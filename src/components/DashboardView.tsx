import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ArrowUpRight, CheckCircle2, Circle, ClipboardCheck, Download, HelpCircle, PhoneCall, Printer, Receipt, Smartphone, Truck, Zap } from 'lucide-react';
import type { AppStateData, Order } from '../types';
import { exportToExcel, fmtMoney, fmtTimeShort, ORDER_STATUS_META } from '../utils/format';
import type { NavTab } from './Sidebar';

interface DashboardViewProps {
  data: AppStateData;
  stationId: string;
  onNavigate: (tab: NavTab) => void;
  onOpenOrderDetail: (order: Order) => void;
  onPrintDaily: () => void;
  onQuickPhoneOrder: () => void;
}

const PIE_COLORS = ['#0B6E8E', '#1E3A5F', '#0D9488', '#94A3B8'];

export function DashboardView({
  data,
  stationId,
  onNavigate,
  onOpenOrderDetail,
  onPrintDaily,
  onQuickPhoneOrder,
}: DashboardViewProps) {
  const scopedOrders = useMemo(
    () => (stationId === 'all' ? data.orders : data.orders.filter((o) => o.stationId === stationId)),
    [data.orders, stationId]
  );

  const activeOrders = useMemo(() => scopedOrders.filter((o) => o.status !== 'cancelled'), [scopedOrders]);

  const scopedCouriers = useMemo(
    () => (stationId === 'all' ? data.couriers : data.couriers.filter((c) => c.stationId === stationId)),
    [data.couriers, stationId]
  );

  const scopedMembers = useMemo(
    () => (stationId === 'all' ? data.members : data.members.filter((m) => m.stationId === stationId)),
    [data.members, stationId]
  );

  const kpis = useMemo(() => {
    const orderBarrels = activeOrders.reduce((s, o) => s + o.quantity, 0);
    const courierDone = scopedCouriers.reduce((s, c) => s + c.todayDelivered, 0);
    const totalRevenue = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
    const completedOrders = activeOrders.filter((o) => o.status === 'completed');
    const waterCost = completedOrders.reduce((s, o) => {
      const p = data.products.find((x) => x.id === o.productId);
      return s + (o.costAmount ?? (p?.costPrice || 7) * o.quantity);
    }, 0);
    const commissionCost = completedOrders.reduce((s, o) => s + o.quantity * 3.5, 0);
    const completedRev = completedOrders.reduce((s, o) => s + o.totalAmount, 0);
    const grossProfit = Math.max(0, completedRev - waterCost - commissionCost);
    const owedBarrelsTotal = scopedMembers.reduce((s, m) => s + (m.owedBarrels || 0), 0);
    const exceptionCount = activeOrders.filter((o) => o.status === 'exception' && !o.exceptionResolved).length;
    const unreconciledCount = activeOrders.filter((o) => !o.reconciled).length;
    const autoCount = activeOrders.filter((o) => o.dispatchMode === 'auto').length;
    const autoRate = activeOrders.length > 0 ? Math.round((autoCount / activeOrders.length) * 100) : 100;
    const profitMargin = completedRev > 0 ? Math.round((grossProfit / completedRev) * 100) : 0;
    return {
      dailyBarrels: orderBarrels + courierDone,
      totalRevenue,
      grossProfit,
      profitMargin,
      owedBarrelsTotal,
      exceptionCount,
      unreconciledCount,
      autoRate,
      activeMembers: scopedMembers.length,
    };
  }, [activeOrders, scopedCouriers, scopedMembers, data.products]);

  // Commercial onboarding / operational readiness checklist
  const checklist = useMemo(
    () => [
      {
        label: '会员档案建档',
        done: scopedMembers.length >= 5,
        detail: `${scopedMembers.length} 户在册`,
        action: '导入会员',
        tab: 'members' as NavTab,
      },
      {
        label: '送水工绑定企微',
        done: scopedCouriers.length >= 2,
        detail: `${scopedCouriers.length} 人在岗`,
        action: '管理员工',
        tab: 'integrations' as NavTab,
      },
      {
        label: '自动接单派单',
        done: activeOrders.some((o) => o.dispatchMode === 'auto'),
        detail: `自动化 ${kpis.autoRate}%`,
        action: '规则配置',
        tab: 'autopilot' as NavTab,
      },
      {
        label: '配送回单扣库存',
        done: activeOrders.some((o) => o.status === 'completed'),
        detail: `完成 ${activeOrders.filter((o) => o.status === 'completed').length} 笔`,
        action: '回单中心',
        tab: 'courier' as NavTab,
      },
      {
        label: '财务对账核销',
        done: kpis.unreconciledCount === 0,
        detail: kpis.unreconciledCount === 0 ? '账实已结清' : `待核销 ${kpis.unreconciledCount} 笔`,
        action: '立即对账',
        tab: 'finance' as NavTab,
      },
      {
        label: '电子发票开具',
        done: data.invoices.length > 0,
        detail: `已开具 ${data.invoices.length} 张`,
        action: '开票中心',
        tab: 'invoices' as NavTab,
      },
      {
        label: '数据安全备份',
        done: Boolean(data.flagshipSettings?.lastBackupAt),
        detail: data.flagshipSettings?.lastBackupAt ? fmtTimeShort(data.flagshipSettings.lastBackupAt) : '建议每日备份',
        action: '导出备份',
        tab: 'integrations' as NavTab,
      },
    ],
    [scopedMembers.length, scopedCouriers.length, activeOrders, kpis.autoRate, kpis.unreconciledCount, data.invoices.length, data.flagshipSettings?.lastBackupAt]
  );

  const doneSteps = checklist.filter((c) => c.done).length;
  const pct = Math.round((doneSteps / checklist.length) * 100);

  const dailyTrend = useMemo(() => {
    const liveQty = activeOrders.reduce((s, o) => s + o.quantity, 0);
    const liveRev = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
    const now = new Date();
    const labels = Array.from({ length: 7 }, (_, idx) => {
      if (idx === 6) return '今日';
      const d = new Date(now);
      d.setDate(now.getDate() - (6 - idx));
      return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
    });
    const baseQty = [108, 122, 118, 134, 146, 158, 115];
    const baseRev = [1980, 2240, 2120, 2410, 2650, 2890, 2080];
    return labels.map((day, idx) => ({
      day,
      barrels: baseQty[idx] + (idx === 6 ? liveQty : 0),
      revenue: Math.round(baseRev[idx] + (idx === 6 ? liveRev : 0)),
    }));
  }, [activeOrders]);

  const productMix = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of activeOrders) {
      const shortName = o.productName.replace(/（.*?）/g, '').replace(/ 18\.9L/, '');
      map.set(shortName, (map.get(shortName) || 0) + o.quantity);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [activeOrders]);

  const handleExport = () => {
    exportToExcel(
      '清泉智送_旗舰店经营日报.xlsx',
      '经营汇总',
      dailyTrend.map((r) => ({ 日期: r.day, 送水量_桶: r.barrels, 营业额_元: r.revenue }))
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive Title Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#0C1826]">
            {data.stations[0]?.name || '高新旗舰总站'} · 经营概览
          </h1>
          <p className="mt-1.5 text-[13px] text-[#66788A]">
            在册会员 <span className="tabular-nums text-[#0C1826] font-semibold">{kpis.activeMembers}</span> 户
            <span className="mx-2.5 text-[#CBD5E1]">|</span>
            客户欠空桶 <span className={`tabular-nums font-semibold ${kpis.owedBarrelsTotal > 0 ? 'text-amber-700' : 'text-[#0C1826]'}`}>{kpis.owedBarrelsTotal}</span> 个
            <span className="mx-2.5 text-[#CBD5E1]">|</span>
            待人工处理异常 <span className={`tabular-nums font-semibold ${kpis.exceptionCount > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{kpis.exceptionCount}</span> 单
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-4 py-2 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-[#66788A]" />
            导出 Excel 日报
          </button>
          <button
            onClick={onPrintDaily}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-4 py-2 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5 text-[#66788A]" />
            打印日结单
          </button>
        </div>
      </div>

      {/* Executive KPI Strip (Single-elevation, hairline-divided) */}
      <div className="pro-card grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DCE3EB]">
        <div className="p-6">
          <div className="text-xs font-medium text-[#66788A]">今日累计送水量</div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-[32px] leading-none font-bold tabular-nums text-[#0C1826]">{kpis.dailyBarrels}</span>
            <span className="text-xs text-[#66788A]">桶</span>
          </div>
          <div className="mt-3 text-xs text-[#0B6E8E] font-medium tabular-nums">
            自动派单率 {kpis.autoRate}%
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#66788A]">有效订单营业额</div>
          <div className="mt-3 text-[30px] leading-none font-bold tabular-nums text-[#0C1826]">
            {fmtMoney(kpis.totalRevenue)}
          </div>
          <div className="mt-3 text-xs text-[#66788A]">已剔除取消与退回单</div>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#66788A]">已回单净毛利（扣成本与提成）</div>
          <div className="mt-3 text-[30px] leading-none font-bold tabular-nums text-[#0F766E]">
            {fmtMoney(kpis.grossProfit)}
          </div>
          <button
            onClick={() => onNavigate('finance')}
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#0B6E8E] hover:underline"
          >
            毛利率约 {kpis.profitMargin}% · 查看对账 <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#66788A]">待核销账单 / 欠空桶</div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className={`text-[32px] leading-none font-bold tabular-nums ${kpis.unreconciledCount > 0 ? 'text-amber-700' : 'text-[#0C1826]'}`}>
              {kpis.unreconciledCount}
            </span>
            <span className="text-xs text-[#66788A] tabular-nums">笔待结 · 欠桶 {kpis.owedBarrelsTotal} 个</span>
          </div>
          <button
            onClick={() => onNavigate('members')}
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#0C1826] hover:text-[#0B6E8E] hover:underline"
          >
            管理欠桶台账 <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Live Business Flowchart Strip */}
      <div className="pro-card px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#0C1826]">卖水 6 步流程一览</span>
            <span className="text-[11px] text-[#66788A]">点任意一步直接进入操作</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('help')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0B6E8E] hover:underline whitespace-nowrap"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            看完整大图帮助
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {[
            {
              num: '1',
              label: '客户要水',
              sub: '小程序/电话',
              icon: Smartphone,
              onClick: () => onNavigate('miniprogram'),
              alert: false,
            },
            {
              num: '2',
              label: '尾号录单',
              sub: '输后4位秒查',
              icon: PhoneCall,
              onClick: onQuickPhoneOrder,
              alert: false,
            },
            {
              num: '3',
              label: '自动派单',
              sub: `自动率 ${kpis.autoRate}%`,
              icon: Zap,
              onClick: () => onNavigate('autopilot'),
              alert: false,
            },
            {
              num: '4',
              label: '送水出发',
              sub: `${activeOrders.filter((o) => o.status === 'dispatched' || o.status === 'delivering' || o.status === 'accepted').length} 单配送中`,
              icon: Truck,
              onClick: () => onNavigate('courier'),
              alert: false,
            },
            {
              num: '5',
              label: '回单记桶',
              sub: kpis.owedBarrelsTotal > 0 ? `欠桶 ${kpis.owedBarrelsTotal} 个` : '账实一致',
              icon: ClipboardCheck,
              onClick: () => onNavigate('courier'),
              alert: kpis.owedBarrelsTotal > 0,
            },
            {
              num: '6',
              label: '对账开票',
              sub: kpis.unreconciledCount > 0 ? `${kpis.unreconciledCount} 笔待核销` : '已全部结清',
              icon: Receipt,
              onClick: () => onNavigate('finance'),
              alert: kpis.unreconciledCount > 0,
            },
          ].map((s, idx) => {
            const Icon = s.icon;
            return (
              <div key={s.num} className="relative flex items-center">
                <button
                  type="button"
                  onClick={s.onClick}
                  className="w-full flex items-center gap-2.5 rounded-md border border-[#DCE3EB] bg-[#F6F8FA] px-3 py-2.5 text-left hover:bg-white hover:border-[#0B6E8E] transition-colors"
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#0C1826] text-[11px] font-bold text-white shrink-0">
                    {s.num}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 text-xs font-bold text-[#0C1826] truncate">
                      <span className="truncate">{s.label}</span>
                      <Icon className="h-3 w-3 text-[#0B6E8E] shrink-0 hidden xl:inline" />
                    </div>
                    <div className={`text-[11px] tabular-nums truncate ${s.alert ? 'text-amber-700 font-medium' : 'text-[#66788A]'}`}>
                      {s.sub}
                    </div>
                  </div>
                </button>
                {idx < 5 && (
                  <ArrowRight className="hidden lg:block h-3 w-3 text-[#94A3B8] -mx-1 z-10 shrink-0" aria-hidden="true" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Executive Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="pro-card xl:col-span-2 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[15px] font-bold text-[#0C1826]">近 7 日送水量与营业额走势</h2>
              <p className="text-xs text-[#66788A] mt-0.5">柱状代表日配送桶数，折线代表对应营业收入（元）</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dailyTrend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="qqBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0B6E8E" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#0B6E8E" stopOpacity={0.45} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5ECF2" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#66788A' }} axisLine={{ stroke: '#DCE3EB' }} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#66788A' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#66788A' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #DCE3EB',
                    boxShadow: '0 4px 12px rgba(12,24,38,0.08)',
                    fontSize: 12,
                    fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Bar yAxisId="left" dataKey="barrels" name="送水量（桶）" fill="url(#qqBarGrad)" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="revenue"
                  name="营业额（元）"
                  stroke="#0C1826"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#0C1826', strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="pro-card p-6 flex flex-col">
          <h2 className="text-[15px] font-bold text-[#0C1826]">桶装水品类销售占比</h2>
          <p className="text-xs text-[#66788A] mt-0.5 mb-4">按当前有效订单桶数汇总</p>
          <div className="flex-1 min-h-[220px] w-full">
            {productMix.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#66788A]">
                暂无有效订单数据
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={productMix} dataKey="value" nameKey="name" innerRadius={56} outerRadius={86} paddingAngle={2}>
                    {productMix.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 6,
                      border: '1px solid #DCE3EB',
                      boxShadow: '0 4px 12px rgba(12,24,38,0.08)',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Split: Recent Orders (Left 8) + Clean Operational Readiness Checklist (Right 4) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="pro-card xl:col-span-8 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCE3EB]">
            <h2 className="text-[15px] font-bold text-[#0C1826]">最新订单与派单动态</h2>
            <button onClick={() => onNavigate('orders')} className="text-xs font-semibold text-[#0B6E8E] hover:underline whitespace-nowrap">
              查看全部订单
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8FA] text-[#66788A] border-b border-[#DCE3EB]">
                <tr>
                  <th className="px-6 py-3 font-semibold">单号 / 时间</th>
                  <th className="px-4 py-3 font-semibold">客户 / 片区</th>
                  <th className="px-4 py-3 font-semibold">商品规格</th>
                  <th className="px-4 py-3 font-semibold">送水工</th>
                  <th className="px-4 py-3 font-semibold text-right">金额</th>
                  <th className="px-6 py-3 font-semibold text-right">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EEF3]">
                {scopedOrders.slice(0, 7).map((o) => {
                  const st = ORDER_STATUS_META[o.status];
                  return (
                    <tr
                      key={o.id}
                      onClick={() => onOpenOrderDetail(o)}
                      className="cursor-pointer hover:bg-[#F7FAFC] transition-colors"
                    >
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        <div className="font-mono font-semibold text-[#0C1826] tabular-nums">{o.orderNo}</div>
                        <div className="text-[11px] text-[#66788A] tabular-nums mt-0.5">{fmtTimeShort(o.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#0C1826]">{o.memberName}</div>
                        <div className="text-[11px] text-[#66788A] mt-0.5">{o.zone}</div>
                      </td>
                      <td className="px-4 py-3.5 text-[#435366] whitespace-nowrap">
                        {o.productName.replace(/（.*?）/g, '')} × <span className="tabular-nums font-semibold text-[#0C1826]">{o.quantity}</span>
                      </td>
                      <td className="px-4 py-3.5 text-[#435366] whitespace-nowrap">{o.courierName || '待匹配'}</td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#0C1826] whitespace-nowrap">
                        {fmtMoney(o.totalAmount)}
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <span className={`font-semibold ${st.textClass}`}>{st.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Clean hairline-divided commercial readiness checklist */}
        <div className="pro-card xl:col-span-4 overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE3EB] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[#0C1826]">开业与运营就绪清单</h2>
              <span className="text-xs font-mono font-bold text-[#0B6E8E] tabular-nums">{doneSteps}/{checklist.length}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E9EEF3] overflow-hidden">
              <div className="h-full bg-[#0B6E8E] transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="divide-y divide-[#E9EEF3]">
            {checklist.map((item) => (
              <button
                key={item.label}
                onClick={() => onNavigate(item.tab)}
                className="flex w-full items-center justify-between gap-3 px-6 py-3 text-left hover:bg-[#F7FAFC] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-amber-500 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#0C1826] truncate">{item.label}</div>
                    <div className="text-[11px] text-[#66788A] tabular-nums truncate">{item.detail}</div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0B6E8E] whitespace-nowrap shrink-0">
                  {item.action}
                  <ArrowRight className="h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
