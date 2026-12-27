import { Printer, X } from 'lucide-react';
import type { Order } from '../types';
import { fmtDateTime, fmtMoney, ORDER_STATUS_META, PAYMENT_LABEL, SOURCE_LABEL } from '../utils/format';

interface OrderDetailDrawerProps {
  order: Order;
  onClose: () => void;
  onPrintSlip: (order: Order) => void;
  onCancelOrder: (orderId: string) => Promise<void>;
}

export function OrderDetailDrawer({ order, onClose, onPrintSlip, onCancelOrder }: OrderDetailDrawerProps) {
  const st = ORDER_STATUS_META[order.status];
  const canCancel = order.status !== 'completed' && order.status !== 'cancelled';
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0C1826]/45"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white h-full border-l border-[#DCE3EB] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCE3EB]">
          <div>
            <div className="font-mono text-sm font-semibold text-[#0C1826]">{order.orderNo}</div>
            <div className={`text-xs font-medium mt-0.5 ${st.textClass}`}>
              {st.label} · {SOURCE_LABEL[order.source]}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canCancel && (
              <button
                onClick={async () => {
                  await onCancelOrder(order.id);
                }}
                className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 whitespace-nowrap"
              >
                取消并退回
              </button>
            )}
            <button
              onClick={() => onPrintSlip(order)}
              className="inline-flex items-center gap-1 rounded border border-[#DCE3EB] px-2.5 py-1.5 text-xs text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              打印配送单
            </button>
            <button onClick={onClose} className="rounded p-1.5 text-[#64748B] hover:bg-slate-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-[#64748B]">会员名称</div>
              <div className="mt-1 font-medium text-[#0C1826]">{order.memberName}</div>
            </div>
            <div>
              <div className="text-[#64748B]">联系电话</div>
              <div className="mt-1 font-mono text-[#0C1826]">{order.memberPhone}</div>
            </div>
            <div className="col-span-2">
              <div className="text-[#64748B]">配送地址</div>
              <div className="mt-1 text-[#0C1826]">{order.zone} · {order.address}</div>
            </div>
            <div>
              <div className="text-[#64748B]">订购商品</div>
              <div className="mt-1 font-medium text-[#0C1826]">{order.productName} × {order.quantity}</div>
            </div>
            <div>
              <div className="text-[#64748B]">金额与结算</div>
              <div className="mt-1 font-mono font-medium text-[#0C1826]">
                {fmtMoney(order.totalAmount)} · {PAYMENT_LABEL[order.paymentMethod]}
              </div>
            </div>
            <div>
              <div className="text-[#64748B]">派单送水工</div>
              <div className="mt-1 text-[#0C1826]">{order.courierName || '待匹配'}</div>
            </div>
            <div>
              <div className="text-[#64748B]">回收空桶 / 欠桶变动</div>
              <div className="mt-1 font-mono text-[#0C1826]">
                {order.emptyBarrelsReturned} / {order.quantity} 个
                {typeof order.barrelDebtDelta === 'number' && order.barrelDebtDelta > 0 && (
                  <span className="ml-1.5 text-amber-700 font-medium">（欠桶 +{order.barrelDebtDelta}）</span>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#DCE3EB]">
            <h4 className="text-xs font-semibold text-[#0C1826] mb-4">全链路自动化流转时间轴</h4>
            <div className="space-y-4">
              {order.timeline.map((ev, idx) => (
                <div key={idx} className="flex gap-3 text-xs">
                  <div className="w-28 shrink-0 font-mono tabular-nums text-[11px] text-[#64748B] pt-0.5">
                    {fmtDateTime(ev.time).slice(5)}
                  </div>
                  <div className="flex-1 pb-3 border-b border-[#DCE3EB]/70">
                    <div className="font-medium text-[#0C1826]">{ev.actor}</div>
                    <div className="mt-0.5 text-[#475569] leading-relaxed">{ev.action}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
