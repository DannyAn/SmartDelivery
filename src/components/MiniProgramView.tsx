import { useState } from 'react';
import { CalendarClock, CheckCircle2, Code2, Download, Gift, Receipt, ShoppingBag, UserPlus } from 'lucide-react';
import type { AppStateData, Member, Order, WaterSubscription } from '../types';
import { fmtMoney, fmtTimeShort, ORDER_STATUS_META } from '../utils/format';
import { MemberSearchSelect } from './MemberSearchSelect';

interface MiniProgramViewProps {
  data: AppStateData;
  onPlaceOrder: (payload: {
    memberId: string;
    productId: string;
    quantity: number;
    paymentMethod: Order['paymentMethod'];
    source: 'miniprogram';
    couponCode?: string;
  }) => Promise<Order | null>;
  onMpRegister: (payload: {
    phone: string;
    name: string;
    address: string;
    zone: string;
    type: 'personal' | 'corporate';
    companyName?: string;
  }) => Promise<{ member: Member; isNew: boolean } | null>;
  onCreateSubscription: (payload: {
    memberId: string;
    productId: string;
    quantity: number;
    intervalDays: number;
    preferredSlot: string;
    paymentMethod: WaterSubscription['paymentMethod'];
  }) => Promise<boolean | void>;
  onToggleSubscription: (id: string, active: boolean) => Promise<void>;
  onDeleteSubscription: (id: string) => Promise<void>;
  onTriggerSubscription: (id: string) => Promise<Order | null>;
  onRecharge: (memberId: string, packageId: string) => Promise<boolean | void>;
  onRedeem: (memberId: string, itemId: string) => Promise<boolean | void>;
  onRequestInvoice: (payload: {
    stationId: string;
    memberId: string;
    orderNos: string[];
    type: 'ordinary_electronic' | 'vat_special';
    buyerName: string;
    taxId?: string;
    totalAmount: number;
    quantity: number;
  }) => Promise<boolean | void>;
}

export function MiniProgramView({
  data,
  onPlaceOrder,
  onMpRegister,
  onCreateSubscription,
  onToggleSubscription,
  onDeleteSubscription,
  onTriggerSubscription,
  onRecharge,
  onRedeem,
  onRequestInvoice,
}: MiniProgramViewProps) {
  const [selectedMemberId, setSelectedMemberId] = useState(data.members[0]?.id || '');
  const member = data.members.find((m) => m.id === selectedMemberId) || data.members[0];

  const [mpTab, setMpTab] = useState<'order' | 'subscribe' | 'recharge' | 'orders'>('order');
  const [pickedProductId, setPickedProductId] = useState(data.products[0]?.id || '');
  const [qty, setQty] = useState(2);
  const [payMethod, setPayMethod] = useState<Order['paymentMethod']>('ticket');
  const [couponCode, setCouponCode] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [showRegister, setShowRegister] = useState(false);
  const [regForm, setRegForm] = useState({
    phone: '',
    name: '',
    address: '',
    zone: data.stations[0]?.zones[0] || '天府二街',
    type: 'personal' as 'personal' | 'corporate',
    companyName: '',
  });
  const [subInterval, setSubInterval] = useState(7);
  const [subQty, setSubQty] = useState(2);
  const [subSlot, setSubSlot] = useState('上午 09:00-11:00');

  const memberOrders = data.orders.filter((o) => o.memberId === member?.id);
  const memberSubs = (data.subscriptions || []).filter((s) => s.memberId === member?.id);
  const selectedProduct = data.products.find((p) => p.id === pickedProductId) || data.products[0];
  const unitPrice =
    member?.type === 'corporate'
      ? selectedProduct.corporatePrice
      : payMethod === 'ticket'
      ? selectedProduct.ticketPrice
      : selectedProduct.retailPrice;
  const matchedCoupon = data.coupons.find((c) => c.code === couponCode);
  const discount = matchedCoupon && unitPrice * qty >= matchedCoupon.minSpend ? matchedCoupon.value : 0;
  const totalPay = Math.max(0, unitPrice * qty - discount);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  if (!member) return null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Realistic WeChat Mini Program Phone Simulator */}
      <div className="xl:col-span-5 space-y-4">
        <div className="pro-card p-4 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <label className="block text-[11px] text-[#64748B] mb-1">切换模拟微信登录会员</label>
            <MemberSearchSelect
              members={data.members}
              value={member.id}
              onChange={(nextId) => {
                setSelectedMemberId(nextId);
                const nextM = data.members.find((m) => m.id === nextId);
                if (nextM && nextM.type !== 'corporate' && payMethod === 'corporate_credit') {
                  setPayMethod(nextM.remainingTickets >= qty ? 'ticket' : 'qr_manual');
                }
              }}
              variant="combobox"
              placeholder="搜尾号/姓名切换微信会员"
              renderMeta={(m) => `${m.type === 'corporate' ? '企业' : '个人'} · 余票 ${m.remainingTickets}`}
            />
          </div>
          <button
            onClick={() => setShowRegister(true)}
            className="mt-4 inline-flex items-center gap-1 rounded-md border border-[#0B6E8E] bg-[#EDF6F9] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B6E8E] hover:bg-[#dceef5] whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-3.5 w-3.5" />
            新会员注册
          </button>
        </div>

        <div className="mx-auto max-w-[390px] rounded-[30px] border-[8px] border-[#0C1826] bg-[#F2F5F8] overflow-hidden shadow-md">
          {/* WeChat mini program top bar */}
          <div className="bg-gradient-to-br from-[#0C1826] via-[#12324A] to-[#0B6E8E] px-5 pt-4 pb-5 text-white">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold tracking-wide">清泉智送</span>
              <span className="rounded-full border border-white/35 bg-white/10 px-2.5 py-0.5 text-[10px]">••• | ◯</span>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <div className="text-xs opacity-85">{member.type === 'corporate' ? member.companyName || member.name : `Hi, ${member.name}`}</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold font-mono tabular-nums">{member.remainingTickets}</span>
                  <span className="text-xs opacity-90">张剩余水票</span>
                </div>
              </div>
              <div className="text-right text-xs opacity-90 space-y-0.5">
                <div className="font-mono tabular-nums">余额 {fmtMoney(member.balance)}</div>
                <div className="font-mono tabular-nums">积分 {member.points}</div>
              </div>
            </div>
          </div>

          {toast && (
            <div className="mx-3 mt-3 flex items-center gap-2 rounded-md bg-emerald-700 px-3 py-2 text-xs text-white">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{toast}</span>
            </div>
          )}

          {/* Body content */}
          <div className="p-3.5 space-y-3 min-h-[430px] max-h-[480px] overflow-y-auto">
            {mpTab === 'order' && (
              <>
                <div className="rounded-lg bg-white border border-[#DCE3EB] p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-[#0C1826]">选择桶装水商品</div>
                  <div className="space-y-2">
                    {data.products.filter((p) => p.isBarrel).map((p) => {
                      const active = pickedProductId === p.id;
                      return (
                        <button
                          key={p.id}
                          onClick={() => setPickedProductId(p.id)}
                          className={`flex w-full items-center gap-3 rounded-md border p-2 text-left transition-colors ${
                            active ? 'border-[#0B6E8E] bg-[#EDF6F9]' : 'border-[#DCE3EB] bg-white'
                          }`}
                        >
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="h-12 w-12 rounded object-cover shrink-0 bg-slate-100"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-[#0C1826] truncate">{p.name}</div>
                            <div className="text-[11px] text-[#64748B] mt-0.5">
                              {member.type === 'corporate' ? `企业价 ¥${p.corporatePrice}` : `水票 ¥${p.ticketPrice} · 零售 ¥${p.retailPrice}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg bg-white border border-[#DCE3EB] p-3.5 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#475569]">订购数量</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="h-6 w-6 rounded border border-[#DCE3EB] text-center"
                      >
                        -
                      </button>
                      <span className="font-mono font-semibold w-6 text-center tabular-nums">{qty}</span>
                      <button
                        onClick={() => setQty((q) => q + 1)}
                        className="h-6 w-6 rounded border border-[#DCE3EB] text-center"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569]">支付方式</span>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as Order['paymentMethod'])}
                      className="rounded border border-[#DCE3EB] px-2 py-1 text-xs"
                    >
                      <option value="ticket">水票抵扣（余 {member.remainingTickets} 张）</option>
                      <option value="qr_manual">收款码转账（首日免商户号）</option>
                      <option value="wechat_pay">微信在线支付</option>
                      <option value="alipay">支付宝支付</option>
                      <option value="balance">储值余额支付</option>
                      {member.type === 'corporate' && <option value="corporate_credit">企业月结对公挂账</option>}
                    </select>
                  </div>
                  {payMethod === 'qr_manual' && (
                    <div className="rounded-md bg-[#EDF6F9] border border-[#0B6E8E]/20 p-2.5 text-[11px] text-[#0B6E8E] leading-relaxed">
                      {data.flagshipSettings?.qrCollectionTip || '请使用微信/支付宝扫码付款并备注手机号，站长确认后自动核销。'}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569]">优惠券</span>
                    <select
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="rounded border border-[#DCE3EB] px-2 py-1 text-xs"
                    >
                      <option value="">不使用优惠券</option>
                      {data.coupons.map((c) => (
                        <option key={c.id} value={c.code}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#DCE3EB]">
                    <span className="font-semibold text-[#0C1826]">应付金额</span>
                    <span className="text-base font-mono font-semibold text-[#0B6E8E] tabular-nums">
                      {payMethod === 'ticket' ? `${qty} 张水票` : fmtMoney(totalPay)}
                    </span>
                  </div>

                  <button
                    onClick={async () => {
                      const ord = await onPlaceOrder({
                        memberId: member.id,
                        productId: selectedProduct.id,
                        quantity: qty,
                        paymentMethod: payMethod,
                        source: 'miniprogram',
                        couponCode: couponCode || undefined,
                      });
                      if (ord) {
                        flash(`下单成功！单号 ${ord.orderNo} 已自动派单至 ${ord.courierName || '站长队列'}。`);
                      }
                    }}
                    className="w-full rounded-md bg-[#0B6E8E] py-2.5 text-xs font-medium text-white hover:bg-[#08546D]"
                  >
                    {payMethod === 'wechat_pay' ? '模拟微信支付并自动派单' : '立即下单（自动派单）'}
                  </button>
                </div>
              </>
            )}

            {mpTab === 'subscribe' && (
              <div className="space-y-3 text-xs">
                <div className="rounded-lg bg-white border border-[#DCE3EB] p-3.5 space-y-2.5">
                  <div className="font-semibold text-[#0C1826]">开启周期自动送水订阅</div>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    到期由后端 30 秒巡检调度器自动生成「周期自动单」并推送企业微信派单给送水工，无需会员反复打电话。
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[3, 7, 14].map((d) => (
                      <button
                        key={d}
                        onClick={() => setSubInterval(d)}
                        className={`rounded border py-1.5 text-[11px] font-medium ${
                          subInterval === d ? 'border-[#0B6E8E] bg-[#EDF6F9] text-[#0B6E8E]' : 'border-[#DCE3EB] text-[#475569]'
                        }`}
                      >
                        每 {d} 天
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569]">每次数量</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setSubQty((q) => Math.max(1, q - 1))} className="h-6 w-6 rounded border border-[#DCE3EB]">-</button>
                      <span className="font-mono font-semibold tabular-nums">{subQty} 桶</span>
                      <button onClick={() => setSubQty((q) => q + 1)} className="h-6 w-6 rounded border border-[#DCE3EB]">+</button>
                    </div>
                  </div>
                  <select
                    value={subSlot}
                    onChange={(e) => setSubSlot(e.target.value)}
                    className="w-full rounded border border-[#DCE3EB] px-2 py-1.5 text-xs"
                  >
                    <option value="上午 09:00-11:00">偏好时段：上午 09:00-11:00</option>
                    <option value="下午 14:00-16:00">偏好时段：下午 14:00-16:00</option>
                    <option value="傍晚 17:00-19:00">偏好时段：傍晚 17:00-19:00</option>
                  </select>
                  <button
                    onClick={async () => {
                      const ok = await onCreateSubscription({
                        memberId: member.id,
                        productId: selectedProduct.id,
                        quantity: subQty,
                        intervalDays: subInterval,
                        preferredSlot: subSlot,
                        paymentMethod: member.type === 'corporate' ? 'corporate_credit' : member.remainingTickets >= subQty ? 'ticket' : 'cod',
                      });
                      if (ok !== false) flash(`已开启「每 ${subInterval} 天送 ${subQty} 桶」自动订阅！`);
                    }}
                    className="w-full rounded-md bg-[#0B6E8E] py-2 font-semibold text-white hover:bg-[#08546D]"
                  >
                    保存周期订阅计划
                  </button>
                </div>

                {memberSubs.length === 0 ? (
                  <div className="rounded-lg bg-white border border-[#DCE3EB] p-4 text-center text-[11px] text-[#64748B]">
                    当前会员暂无生效中的周期订阅
                  </div>
                ) : (
                  memberSubs.map((s) => (
                    <div key={s.id} className="rounded-lg bg-white border border-[#DCE3EB] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0C1826] truncate">
                          {s.productName.replace(/（.*?）/g, '')} × {s.quantity}
                        </span>
                        <span className={`text-[11px] font-medium shrink-0 ${s.active ? 'text-emerald-700' : 'text-[#64748B]'}`}>
                          {s.active ? '生效中' : '已暂停'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        每 {s.intervalDays} 天 · {s.preferredSlot} · 下次 {fmtTimeShort(s.nextDeliveryAt)}
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          onClick={async () => {
                            const ord = await onTriggerSubscription(s.id);
                            if (ord) flash(`订阅已立即触发生成单号 ${ord.orderNo} 并派给 ${ord.courierName || '站长队列'}！`);
                          }}
                          className="flex-1 rounded bg-[#EDF6F9] border border-[#0B6E8E]/30 py-1 text-[11px] font-medium text-[#0B6E8E]"
                        >
                          立即触发一次
                        </button>
                        <button
                          onClick={() => onToggleSubscription(s.id, !s.active)}
                          className="rounded border border-[#DCE3EB] px-2.5 py-1 text-[11px] text-[#475569]"
                        >
                          {s.active ? '暂停' : '恢复'}
                        </button>
                        <button
                          onClick={() => onDeleteSubscription(s.id)}
                          className="rounded border border-rose-200 px-2.5 py-1 text-[11px] text-rose-700"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {mpTab === 'recharge' && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#0C1826]">在线充值优惠</div>
                {data.rechargePackages.map((pk) => (
                  <div key={pk.id} className="rounded-lg bg-white border border-[#DCE3EB] p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#0C1826]">{pk.title}</div>
                      <div className="text-[11px] text-[#0B6E8E] mt-0.5">
                        送 ¥{pk.bonusBalance} + {pk.bonusTickets} 张水票 + {pk.bonusPoints} 积分
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        const ok = await onRecharge(member.id, pk.id);
                        if (ok !== false) flash(`充值成功！¥${pk.amount} 及赠礼已到账。`);
                      }}
                      className="rounded-md bg-[#0B6E8E] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                    >
                      ¥{pk.amount}
                    </button>
                  </div>
                ))}

                <div className="text-xs font-semibold text-[#0C1826] pt-2">积分兑换好礼</div>
                {data.pointItems.slice(0, 3).map((item) => (
                  <div key={item.id} className="rounded-lg bg-white border border-[#DCE3EB] p-3 flex items-center gap-3">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 rounded object-cover shrink-0 bg-slate-100"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[#0C1826] truncate">{item.title}</div>
                      <div className="text-[11px] text-[#64748B] font-mono">{item.pointsCost} 积分</div>
                    </div>
                    <button
                      disabled={member.points < item.pointsCost}
                      onClick={async () => {
                        const ok = await onRedeem(member.id, item.id);
                        if (ok !== false) flash(`已兑换「${item.title}」！`);
                      }}
                      className="rounded border border-[#0B6E8E] px-2.5 py-1 text-[11px] font-semibold text-[#0B6E8E] disabled:opacity-40 shrink-0"
                    >
                      兑换
                    </button>
                  </div>
                ))}
              </div>
            )}

            {mpTab === 'orders' && (
              <div className="space-y-2.5">
                {memberOrders.length === 0 ? (
                  <div className="rounded-lg bg-white border border-[#DCE3EB] p-6 text-center text-xs text-[#64748B]">暂无历史订单</div>
                ) : (
                  memberOrders.map((o) => {
                    const st = ORDER_STATUS_META[o.status];
                    return (
                      <div key={o.id} className="rounded-lg bg-white border border-[#DCE3EB] p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[#0C1826]">{o.orderNo}</span>
                          <span className={`font-medium ${st.textClass}`}>{st.label}</span>
                        </div>
                        <div className="text-[#475569]">
                          {o.productName.replace(/（.*?）/g, '')} × {o.quantity} · {fmtMoney(o.totalAmount)}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                          <span>{o.courierName ? `送水工：${o.courierName}` : '待派单'} · {fmtTimeShort(o.createdAt)}</span>
                          {!o.invoiceId ? (
                            <button
                              onClick={async () => {
                                const ok = await onRequestInvoice({
                                  stationId: o.stationId,
                                  memberId: member.id,
                                  orderNos: [o.orderNo],
                                  type: member.type === 'corporate' ? 'vat_special' : 'ordinary_electronic',
                                  buyerName: member.companyName || member.name,
                                  taxId: member.taxId,
                                  totalAmount: o.totalAmount || 36,
                                  quantity: o.quantity,
                                });
                                if (ok !== false) flash(`电子发票已自动开具（${o.orderNo}）！`);
                              }}
                              className="text-[#0B6E8E] font-semibold hover:underline"
                            >
                              一键开票
                            </button>
                          ) : (
                            <span className="text-emerald-700">已开票</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Mini Program Bottom Tab Bar */}
          <div className="grid grid-cols-4 border-t border-[#DCE3EB] bg-white text-[11px]">
            {[
              { id: 'order', label: '自主订水', icon: ShoppingBag },
              { id: 'subscribe', label: '周期订阅', icon: CalendarClock },
              { id: 'recharge', label: '充值/积分', icon: Gift },
              { id: 'orders', label: '订单/开票', icon: Receipt },
            ].map((t) => {
              const Icon = t.icon;
              const active = mpTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setMpTab(t.id as typeof mpTab)}
                  className={`flex flex-col items-center gap-1 py-2.5 ${active ? 'text-[#0B6E8E] font-medium' : 'text-[#64748B]'}`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Real WeChat Mini Program source template & API documentation */}
      <div className="xl:col-span-7 space-y-6">
        <div className="rounded-lg border border-[#DCE3EB] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[#0B6E8E]" />
                <h2 className="text-sm font-semibold text-[#0C1826]">微信小程序端联调源码包</h2>
              </div>
              <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
                仓库根目录已提供可直接导入微信开发者工具的原生小程序源码 <span className="font-mono text-[#0C1826]">miniprogram/</span>（含手机号注册、自主订水、周期订阅、充值与一键开票 4 个真实页面）。详细上线步骤、域名配置与审核注意事项见 <span className="font-mono text-[#0C1826]">DEVELOPER.md</span>。
              </p>
            </div>
            <a
              href="/api/download/miniprogram-template"
              download
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#08546D] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              导出完整源码包 JSON
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-md bg-[#F6F8FA] border border-[#DCE3EB] p-3.5">
              <div className="text-[#64748B]">当前绑定 AppID</div>
              <div className="mt-1 font-mono font-medium text-[#0C1826]">{data.integrations.miniProgramAppId}</div>
            </div>
            <div className="rounded-md bg-[#F6F8FA] border border-[#DCE3EB] p-3.5">
              <div className="text-[#64748B]">API 网关地址（可直接用于 request 合法域名）</div>
              <div className="mt-1 font-mono text-[#0B6E8E] truncate">{typeof window !== 'undefined' ? `${window.location.origin}/api` : '/api'}</div>
            </div>
          </div>

          <div className="rounded-md bg-slate-950 p-4 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed">
            <pre>{`// miniprogram/ 目录结构（可直接用微信开发者工具打开）
miniprogram/
├── project.config.json       # 替换为真实 AppID
├── app.json / app.js / app.wxss
├── utils/api.js              # 已对接全部真实 REST 接口
└── pages/
    ├── index/                # 手机号注册/登录 + 剩余水票 + 下单
    ├── subscribe/            # 周期自动送水订阅（每 3/7/14 天）
    ├── recharge/             # 充值满赠套餐
    └── orders/               # 订单记录 + 一键开具电子发票`}</pre>
          </div>
        </div>
      </div>

      {showRegister && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#0C1826]">模拟微信小程序 · 会员注册 / 登录</h3>
            <p className="text-xs text-[#64748B]">
              老手机号直接登录；新手机号自动建档并赠送新人首单券（WELCOME5）与 50 积分。
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">11 位手机号 *</label>
                <input
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  placeholder="如：13800138666"
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">姓名 *</label>
                <input
                  value={regForm.name}
                  onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">客户类型</label>
                <select
                  value={regForm.type}
                  onChange={(e) => setRegForm({ ...regForm, type: e.target.value as 'personal' | 'corporate' })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                >
                  <option value="personal">个人家庭</option>
                  <option value="corporate">企业对公</option>
                </select>
              </div>
              {regForm.type === 'corporate' && (
                <div className="col-span-2">
                  <label className="block text-[#475569] mb-1">企业名称</label>
                  <input
                    value={regForm.companyName}
                    onChange={(e) => setRegForm({ ...regForm, companyName: e.target.value })}
                    className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                  />
                </div>
              )}
              <div>
                <label className="block text-[#475569] mb-1">片区</label>
                <input
                  value={regForm.zone}
                  onChange={(e) => setRegForm({ ...regForm, zone: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">送水详细地址 *</label>
                <input
                  value={regForm.address}
                  onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                  placeholder="楼栋、单元、门牌号"
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowRegister(false)} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569] hover:bg-[#F2F5F8]">取消</button>
              <button
                disabled={!regForm.phone.trim() || !regForm.name.trim() || !regForm.address.trim()}
                onClick={async () => {
                  if (!regForm.phone.trim() || !regForm.name.trim() || !regForm.address.trim()) return;
                  const res = await onMpRegister({
                    ...regForm,
                    phone: regForm.phone.trim(),
                    name: regForm.name.trim(),
                    address: regForm.address.trim(),
                  });
                  if (res?.member) {
                    setSelectedMemberId(res.member.id);
                    if (res.member.type !== 'corporate' && payMethod === 'corporate_credit') {
                      setPayMethod('qr_manual');
                    }
                    setShowRegister(false);
                    setRegForm({ ...regForm, phone: '', name: '', address: '', companyName: '' });
                    flash(res.isNew ? `新会员「${res.member.name}」注册成功，已赠新人券与 50 积分！` : `欢迎回来，${res.member.name}！`);
                  }
                }}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] disabled:opacity-50"
              >
                提交并切换为当前会员
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
