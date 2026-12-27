import { useMemo, useState } from 'react';
import { Download, Printer, Search, Send } from 'lucide-react';
import type { AppStateData, Order, OrderStatus } from '../types';
import {
  exportToExcel,
  fmtMoney,
  fmtTimeShort,
  ORDER_STATUS_META,
  PAYMENT_LABEL,
  SOURCE_LABEL,
} from '../utils/format';

interface OrdersViewProps {
  data: AppStateData;
  stationId: string;
  onDispatchOrder: (orderId: string, courierId?: string) => Promise<void>;
  onAcceptOrder: (orderId: string) => Promise<void>;
  onDeliverOrder: (orderId: string) => Promise<void>;
  onReceiptOrder: (orderId: string, emptyBarrels: number, cashCollected: number, note: string) => Promise<void>;
  onOpenOrderDetail: (order: Order) => void;
  onPrintSlip: (order: Order) => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onVerifyQr: (orderId: string) => Promise<void>;
  onQuickCreate: () => void;
}

const FILTER_TABS: { id: 'all' | OrderStatus; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'pending_dispatch', label: '待派单' },
  { id: 'dispatched', label: '已派单待接' },
  { id: 'accepted', label: '已接单' },
  { id: 'delivering', label: '配送中' },
  { id: 'completed', label: '已完成回单' },
  { id: 'exception', label: '异常挂起' },
  { id: 'cancelled', label: '已取消退回' },
];

export function OrdersView({
  data,
  stationId,
  onDispatchOrder,
  onOpenOrderDetail,
  onPrintSlip,
  onCancelOrder,
  onVerifyQr,
  onQuickCreate,
}: OrdersViewProps) {
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [search, setSearch] = useState('');
  const [dispatchingOrder, setDispatchingOrder] = useState<Order | null>(null);
  const [pickedCourierId, setPickedCourierId] = useState('');

  const scopedOrders = useMemo(() => {
    const base = stationId === 'all' ? data.orders : data.orders.filter((o) => o.stationId === stationId);
    return base.filter((o) => {
      if (filter !== 'all' && o.status !== filter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          o.orderNo.toLowerCase().includes(q) ||
          o.memberName.toLowerCase().includes(q) ||
          o.memberPhone.includes(q) ||
          o.zone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.orders, stationId, filter, search]);

  const handleExport = () => {
    exportToExcel(
      '清泉智送_订单派单明细.xlsx',
      '订单明细',
      scopedOrders.map((o) => ({
        订单号: o.orderNo,
        分站: data.stations.find((s) => s.id === o.stationId)?.name || '',
        下单渠道: SOURCE_LABEL[o.source],
        会员姓名: o.memberName,
        联系电话: o.memberPhone,
        片区: o.zone,
        地址: o.address,
        商品: o.productName,
        数量: o.quantity,
        总金额: o.totalAmount,
        支付方式: PAYMENT_LABEL[o.paymentMethod],
        派单方式: o.dispatchMode === 'auto' ? '自动派单' : '手动指派',
        送水工: o.courierName || '',
        回桶数: o.emptyBarrelsReturned,
        状态: ORDER_STATUS_META[o.status].label,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索单号、会员姓名、电话或片区"
            className="w-full rounded-md border border-[#DCE3EB] bg-white pl-9 pr-3 py-2 text-xs text-[#0C1826] focus:border-[#0B6E8E] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-[#64748B]" />
            导出 Excel
          </button>
          <button
            onClick={onQuickCreate}
            className="rounded-md bg-[#0B6E8E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#08546D] whitespace-nowrap transition-colors"
          >
            新建来电订单
          </button>
        </div>
      </div>

      {/* Interactive segmented filter tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#E6ECF2] p-1">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-white text-[#0C1826] font-semibold shadow-xs' : 'font-medium text-[#475569] hover:text-[#0C1826]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Orders table */}
      <div className="pro-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
              <tr>
                <th className="px-5 py-3 font-semibold">订单号 / 渠道</th>
                <th className="px-4 py-3 font-semibold">会员 / 地址</th>
                <th className="px-4 py-3 font-semibold">订购内容</th>
                <th className="px-4 py-3 font-semibold">支付方式</th>
                <th className="px-4 py-3 font-semibold">送水工 / 方式</th>
                <th className="px-4 py-3 font-semibold text-right">金额 / 回桶</th>
                <th className="px-4 py-3 font-semibold">状态</th>
                <th className="px-5 py-3 font-semibold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECF2]">
              {scopedOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-[#64748B]">
                    当前筛选条件下暂无订单记录
                  </td>
                </tr>
              ) : (
                scopedOrders.map((o) => {
                  const st = ORDER_STATUS_META[o.status];
                  return (
                    <tr key={o.id} className="hover:bg-[#F6F8FA] transition-colors">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <button
                          onClick={() => onOpenOrderDetail(o)}
                          className="font-mono font-semibold text-[#0B6E8E] hover:underline tabular-nums"
                        >
                          {o.orderNo}
                        </button>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          {SOURCE_LABEL[o.source]} · {fmtTimeShort(o.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 min-w-[200px]">
                        <div className="font-semibold text-[#0C1826]">
                          {o.memberName}
                          {o.memberType === 'corporate' && (
                            <span className="ml-1.5 text-[11px] text-[#0B6E8E] font-medium">企业</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate max-w-[240px]">
                          {o.zone} · {o.address}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#475569] whitespace-nowrap">
                        {o.productName.replace(/（.*?）/g, '')} × <span className="font-bold text-[#0C1826] tabular-nums">{o.quantity}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-[#0C1826] font-medium">{PAYMENT_LABEL[o.paymentMethod]}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {o.paymentStatus === 'paid' ? '已付清' : o.paymentStatus === 'pending_settlement' ? '待月结' : '待收款'}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-[#0C1826] font-medium">{o.courierName || '待派单'}</div>
                        <div className="text-[11px] text-[#64748B]">{o.dispatchMode === 'auto' ? '自动企微派单' : '人工指定'}</div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-semibold text-[#0C1826]">{fmtMoney(o.totalAmount)}</div>
                        <div className="text-[11px] text-[#64748B] tabular-nums">回桶 {o.emptyBarrelsReturned} 个</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`font-semibold ${st.textClass}`}>{st.label}</span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {(o.status === 'pending_dispatch' || o.status === 'dispatched') && (
                            <button
                              onClick={() => {
                                setDispatchingOrder(o);
                                setPickedCourierId(o.courierId || '');
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[#DCE3EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0C1826] hover:bg-[#F2F5F8] transition-colors"
                            >
                              <Send className="h-3 w-3 text-[#0B6E8E]" />
                              {o.status === 'pending_dispatch' ? '企微派单' : '改派'}
                            </button>
                          )}
                          {o.paymentMethod === 'qr_manual' && o.paymentStatus === 'cod_pending' && o.status !== 'cancelled' && (
                            <button
                              onClick={() => onVerifyQr(o.id)}
                              className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                            >
                              核销收款码
                            </button>
                          )}
                          {o.status !== 'completed' && o.status !== 'cancelled' && (
                            <button
                              onClick={() => onCancelOrder(o.id)}
                              className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                            >
                              取消
                            </button>
                          )}
                          <button
                            onClick={() => onPrintSlip(o)}
                            className="rounded border border-[#DCE3EB] bg-white p-1.5 text-[#475569] hover:bg-[#F2F5F8] transition-colors"
                            title="打印配送单"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* WeCom manual dispatch modal */}
      {dispatchingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#0C1826]">企业微信派单确认</h3>
            <p className="text-xs text-[#64748B]">
              订单 <span className="font-mono text-[#0C1826]">{dispatchingOrder.orderNo}</span> · {dispatchingOrder.memberName}（{dispatchingOrder.zone}，{dispatchingOrder.quantity} 桶）
            </p>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">选择本分站已加入企业微信的送水工</label>
              <select
                value={pickedCourierId}
                onChange={(e) => setPickedCourierId(e.target.value)}
                className="w-full rounded-md border border-[#DCE3EB] px-3 py-2 text-sm text-[#0C1826] focus:border-[#0B6E8E] focus:outline-none"
              >
                <option value="">智能自动选择当前最空闲员工</option>
                {data.couriers
                  .filter((c) => c.stationId === dispatchingOrder.stationId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}（{c.wecomUserId}）· 负责 {c.zones.join('/')} · 在途 {c.activeOrderCount} 单
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDispatchingOrder(null)}
                className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs font-medium text-[#475569] hover:bg-[#F2F5F8]"
              >
                取消
              </button>
              <button
                onClick={async () => {
                  await onDispatchOrder(dispatchingOrder.id, pickedCourierId || undefined);
                  setDispatchingOrder(null);
                }}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-medium text-white hover:bg-[#08546D]"
              >
                立即推送企业微信派单卡片
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
