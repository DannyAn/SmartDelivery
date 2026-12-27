import { useState } from 'react';
import { AlertCircle, CheckCircle2, MapPin, Phone, Truck } from 'lucide-react';
import type { AppStateData, Courier, ExceptionType, Order } from '../types';
import { EXCEPTION_LABEL, fmtMoney, fmtTimeShort, ORDER_STATUS_META } from '../utils/format';

interface CourierViewProps {
  data: AppStateData;
  stationId: string;
  onAccept: (orderId: string) => Promise<void>;
  onDeliver: (orderId: string) => Promise<void>;
  onReceipt: (orderId: string, emptyBarrels: number, cashCollected: number, note: string) => Promise<void>;
  onReportException: (orderId: string, type: ExceptionType, reason: string) => Promise<void>;
  onToggleCourierStatus: (courierId: string, status: Courier['status']) => Promise<void>;
}

export function CourierView({
  data,
  stationId,
  onAccept,
  onDeliver,
  onReceipt,
  onReportException,
  onToggleCourierStatus,
}: CourierViewProps) {
  const availableCouriers = stationId === 'all' ? data.couriers : data.couriers.filter((c) => c.stationId === stationId);
  const [selectedCourierId, setSelectedCourierId] = useState<string>(availableCouriers[0]?.id || data.couriers[0]?.id || '');
  const courier = data.couriers.find((c) => c.id === selectedCourierId) || availableCouriers[0] || data.couriers[0];

  const [receiptTarget, setReceiptTarget] = useState<Order | null>(null);
  const [emptyBarrels, setEmptyBarrels] = useState(2);
  const [cashCollected, setCashCollected] = useState(0);
  const [receiptNote, setReceiptNote] = useState('已放至客户门口并当面确认');

  const [excTarget, setExcTarget] = useState<Order | null>(null);
  const [excType, setExcType] = useState<ExceptionType>('no_answer');
  const [excReason, setExcReason] = useState('致电客户两次无人接听');

  const myOrders = data.orders.filter((o) => o.courierId === courier?.id);
  const pendingOrders = myOrders.filter((o) => ['dispatched', 'accepted', 'delivering'].includes(o.status));
  const doneOrders = myOrders.filter((o) => o.status === 'completed');
  const myWeComCards = data.wecomLogs.filter((w) => w.wecomUserId === courier?.wecomUserId).slice(0, 5);

  if (!courier) return null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Courier selector & WeCom H5 mobile frame */}
      <div className="xl:col-span-5 space-y-4">
        <div className="rounded-lg border border-[#DCE3EB] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1">切换企业微信员工（送水工）</label>
            <select
              value={courier.id}
              onChange={(e) => setSelectedCourierId(e.target.value)}
              className="rounded border border-[#DCE3EB] bg-[#F6F8FA] px-2.5 py-1.5 text-xs font-medium text-[#0C1826]"
            >
              {availableCouriers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {data.stations.find((s) => s.id === c.stationId)?.name}
                </option>
              ))}
            </select>
          </div>
          <div className="inline-flex rounded-md bg-[#DCE3EB]/60 p-0.5 text-[11px]">
            {(['online', 'busy', 'offline'] as Courier['status'][]).map((st) => (
              <button
                key={st}
                onClick={() => onToggleCourierStatus(courier.id, st)}
                className={`rounded px-2.5 py-1 font-medium ${
                  courier.status === st ? 'bg-white text-[#0C1826] shadow-sm' : 'text-[#475569]'
                }`}
              >
                {st === 'online' ? '接单中' : st === 'busy' ? '忙碌' : '下线'}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile H5 Frame */}
        <div className="mx-auto max-w-[390px] rounded-[28px] border-[8px] border-[#0C1826] bg-[#F4F6F9] overflow-hidden shadow-sm">
          <div className="bg-[#0B6E8E] px-5 py-4 text-white">
            <div className="flex items-center justify-between text-xs opacity-90">
              <span>企业微信工作台</span>
              <span className="font-mono">{courier.wecomUserId}</span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <div>
                <div className="text-lg font-semibold">{courier.name} 师傅</div>
                <div className="text-xs opacity-90 mt-0.5">
                  片区：{courier.zones.join(' / ')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-semibold tabular-nums">{courier.todayDelivered}</div>
                <div className="text-[11px] opacity-90">今日已送(桶)</div>
              </div>
            </div>
          </div>

          <div className="p-4 space-y-3 max-h-[540px] overflow-y-auto">
            <div className="text-xs font-semibold text-[#0C1826]">
              待处理派单（{pendingOrders.length}）
            </div>
            {pendingOrders.length === 0 ? (
              <div className="rounded-lg bg-white border border-[#DCE3EB] p-6 text-center text-xs text-[#64748B]">
                暂无待配送任务，系统自动派单后会第一时间推送到您的企业微信。
              </div>
            ) : (
              pendingOrders.map((o) => {
                const st = ORDER_STATUS_META[o.status];
                return (
                  <div key={o.id} className="rounded-lg bg-white border border-[#DCE3EB] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#0C1826]">{o.orderNo}</span>
                      <span className={`text-[11px] font-semibold ${st.textClass}`}>{st.label}</span>
                    </div>
                    <div className="text-sm font-medium text-[#0C1826]">
                      {o.productName.replace(/（.*?）/g, '')} × {o.quantity} 桶
                    </div>
                    <div className="flex items-start gap-1.5 text-xs text-[#475569]">
                      <MapPin className="h-3.5 w-3.5 text-[#64748B] shrink-0 mt-0.5" />
                      <span>{o.address}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[#475569]">
                      <Phone className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
                      <span>{o.memberName} · <span className="font-mono">{o.memberPhone}</span></span>
                    </div>
                    {(() => {
                      const mem = data.members.find((m) => m.id === o.memberId);
                      return mem && mem.owedBarrels > 0 ? (
                        <div className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                          ⚠ 历史欠空桶 {mem.owedBarrels} 个，本次请一并收回（共应收 {o.quantity + mem.owedBarrels} 个）
                        </div>
                      ) : null;
                    })()}
                    {o.paymentMethod === 'cod' && (
                      <div className="text-xs font-medium text-amber-700">
                        货到付款：需现场代收 {fmtMoney(o.totalAmount)}
                      </div>
                    )}
                    {o.paymentMethod === 'qr_manual' && (
                      <div className="text-xs font-medium text-[#0B6E8E]">
                        收款码转账 {fmtMoney(o.totalAmount)}（请确认客户已扫码付款）
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#DCE3EB]">
                      {o.status === 'dispatched' && (
                        <button
                          onClick={() => onAccept(o.id)}
                          className="flex-1 rounded-md bg-[#0B6E8E] py-2 text-xs font-medium text-white hover:bg-[#08546D]"
                        >
                          立即接单
                        </button>
                      )}
                      {o.status === 'accepted' && (
                        <button
                          onClick={() => onDeliver(o.id)}
                          className="flex-1 rounded-md bg-[#0B6E8E] py-2 text-xs font-medium text-white hover:bg-[#08546D]"
                        >
                          出发配送（自动发短信）
                        </button>
                      )}
                      {(o.status === 'delivering' || o.status === 'accepted') && (
                        <button
                          onClick={() => {
                            setReceiptTarget(o);
                            setEmptyBarrels(o.quantity);
                            setCashCollected(o.paymentMethod === 'cod' ? o.totalAmount : 0);
                            setReceiptNote('已送达门口并当面确认');
                          }}
                          className="flex-1 rounded-md bg-emerald-700 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                        >
                          回单确认
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setExcTarget(o);
                          setExcType('no_answer');
                          setExcReason('连续致电客户无人接听');
                        }}
                        className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                      >
                        报异常
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            <div className="text-xs font-semibold text-[#0C1826] pt-2">
              已完成回单（{doneOrders.length}）
            </div>
            {doneOrders.slice(0, 4).map((o) => (
              <div key={o.id} className="rounded-lg bg-white border border-[#DCE3EB] px-3.5 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium text-[#0C1826]">{o.memberName} · {o.quantity} 桶</div>
                  <div className="text-[11px] text-[#64748B]">回空桶 {o.emptyBarrelsReturned} 个 · {fmtTimeShort(o.completedAt)}</div>
                </div>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Received WeCom push cards & commission summary */}
      <div className="xl:col-span-7 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#DCE3EB] bg-white rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#DCE3EB]">
          <div className="p-5">
            <div className="text-xs text-[#64748B]">每桶配送提成</div>
            <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#0C1826]">
              {fmtMoney(courier.commissionPerBarrel)}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-[#64748B]">今日预计提成收入</div>
            <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#0B6E8E]">
              {fmtMoney(courier.todayDelivered * courier.commissionPerBarrel)}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-[#64748B]">客户服务评分</div>
            <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#0C1826]">
              {courier.rating.toFixed(1)}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#DCE3EB]">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#0B6E8E]" />
              <h2 className="text-sm font-semibold text-[#0C1826]">企业微信收到的派单卡片记录</h2>
            </div>
            <span className="text-xs text-[#64748B]">实时联动派单引擎</span>
          </div>
          <div className="divide-y divide-[#DCE3EB]">
            {myWeComCards.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">暂无推送卡片，请在左侧或自动派单中心触发新订单。</div>
            ) : (
              myWeComCards.map((w) => (
                <div key={w.id} className="p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#0C1826]">{w.title}</span>
                    <span className="text-[11px] font-mono text-[#64748B]">{fmtTimeShort(w.createdAt)}</span>
                  </div>
                  <p className="text-xs text-[#475569]">{w.summary}</p>
                  <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
                    <span>关联单号：{w.orderNo}</span>
                    <span>·</span>
                    <span>通道：{w.webhookMode === 'real_webhook' ? '真实企业微信 Webhook' : '联调沙箱'}</span>
                    <span>·</span>
                    <span className={w.status === 'accepted' ? 'text-emerald-700 font-medium' : 'text-[#0B6E8E] font-medium'}>
                      {w.status === 'accepted' ? '员工已接单' : '已送达企微'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Receipt Confirmation Modal */}
      {receiptTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#0C1826]">送水工回单确认</h3>
            <p className="text-xs text-[#64748B]">
              单号 <span className="font-mono text-[#0C1826]">{receiptTarget.orderNo}</span> · {receiptTarget.memberName}（{receiptTarget.quantity} 桶）
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#475569] mb-1">本次实际收回空桶数量（自动计入分站空桶库存）</label>
                <input
                  type="number"
                  min={0}
                  value={emptyBarrels}
                  onChange={(e) => setEmptyBarrels(Number(e.target.value))}
                  className="w-full rounded border border-[#DCE3EB] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">现场实收金额（元）</label>
                <input
                  type="number"
                  min={0}
                  value={cashCollected}
                  onChange={(e) => setCashCollected(Number(e.target.value))}
                  className="w-full rounded border border-[#DCE3EB] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">送达拍照 / 签收备注</label>
                <input
                  value={receiptNote}
                  onChange={(e) => setReceiptNote(e.target.value)}
                  className="w-full rounded border border-[#DCE3EB] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setReceiptTarget(null)} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569]">取消</button>
              <button
                onClick={async () => {
                  await onReceipt(receiptTarget.id, emptyBarrels, cashCollected, receiptNote);
                  setReceiptTarget(null);
                }}
                className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                确认回单并发送客户短信
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exception Report Modal */}
      {excTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-rose-600" />
              <h3 className="text-base font-semibold text-[#0C1826]">上报配送异常</h3>
            </div>
            <p className="text-xs text-[#64748B]">提交后将自动挂起并推送至站长「人工干预队列」处理。</p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#475569] mb-1">异常类型</label>
                <select
                  value={excType}
                  onChange={(e) => setExcType(e.target.value as ExceptionType)}
                  className="w-full rounded border border-[#DCE3EB] px-3 py-2"
                >
                  {(Object.keys(EXCEPTION_LABEL) as ExceptionType[]).map((k) => (
                    <option key={k} value={k}>{EXCEPTION_LABEL[k]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#475569] mb-1">具体原因说明</label>
                <textarea
                  rows={3}
                  value={excReason}
                  onChange={(e) => setExcReason(e.target.value)}
                  className="w-full rounded border border-[#DCE3EB] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setExcTarget(null)} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569]">取消</button>
              <button
                onClick={async () => {
                  await onReportException(excTarget.id, excType, excReason);
                  setExcTarget(null);
                }}
                className="rounded-md bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
              >
                提交异常给站长
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
