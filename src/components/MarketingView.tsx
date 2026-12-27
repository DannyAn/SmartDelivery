import { useState } from 'react';
import { Gift, Plus, Send, Ticket } from 'lucide-react';
import type { AppStateData, Coupon } from '../types';
import { fmtTimeShort } from '../utils/format';
import { MemberSearchSelect } from './MemberSearchSelect';

interface MarketingViewProps {
  data: AppStateData;
  onRecharge: (memberId: string, packageId: string) => Promise<boolean | void>;
  onRedeem: (memberId: string, itemId: string) => Promise<boolean | void>;
  onCreateCoupon: (payload: Partial<Coupon>) => Promise<boolean | void>;
  onIssueCoupon: (couponId: string, targetSegment: string) => Promise<number>;
}

const SEG_LABEL: Record<string, string> = {
  all: '全部在册会员',
  low_tickets: '余量 ≤ 2 张水票会员',
  dormant_14d: '超过 14 天未订水会员',
  corporate: '企业大客户',
};

export function MarketingView({
  data,
  onRecharge,
  onRedeem,
  onCreateCoupon,
  onIssueCoupon,
}: MarketingViewProps) {
  const [subTab, setSubTab] = useState<'recharge' | 'points' | 'coupons'>('recharge');
  const [pickedMemberId, setPickedMemberId] = useState(data.members[0]?.id || '');
  const [notice, setNotice] = useState<string | null>(null);
  const [showNewCoupon, setShowNewCoupon] = useState(false);
  const [cpForm, setCpForm] = useState<Partial<Coupon>>({
    title: '老客复购满 50 减 8',
    code: 'SPRING8',
    value: 8,
    minSpend: 50,
    targetSegment: 'low_tickets',
    validUntil: '2027-06-30',
  });

  const member = data.members.find((m) => m.id === pickedMemberId) || data.members[0];

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex rounded-lg bg-[#E6ECF2] p-1 text-xs self-start">
          {[
            { id: 'recharge', label: '充值优惠套餐' },
            { id: 'points', label: '积分商城兑换' },
            { id: 'coupons', label: '优惠券与定向营销' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`rounded-md px-3.5 py-1.5 font-medium whitespace-nowrap transition-colors ${
                subTab === t.id ? 'bg-white text-[#0C1826] font-semibold shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#64748B] whitespace-nowrap shrink-0">当前操作会员：</span>
          <MemberSearchSelect
            members={data.members}
            value={pickedMemberId}
            onChange={setPickedMemberId}
            variant="combobox"
            align="right"
            placeholder="搜尾号/姓名筛选会员"
            renderMeta={(m) => `余额 ¥${m.balance} · ${m.points} 积分`}
            className="min-w-[260px]"
          />
        </div>
      </div>

      {notice && (
        <div className="rounded-md bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {subTab === 'recharge' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {data.rechargePackages.map((pk) => (
            <div key={pk.id} className="pro-card p-5 flex flex-col justify-between">
              <div>
                <div className="text-xs text-[#64748B]">
                  {pk.forType === 'corporate' ? '企业专享' : pk.forType === 'personal' ? '家庭推荐' : '通用套餐'}
                </div>
                <h3 className="mt-1 text-base font-bold text-[#0C1826]">{pk.title}</h3>
                <p className="mt-1 text-xs text-[#64748B]">{pk.subtitle}</p>
                <div className="mt-4 text-3xl font-bold font-mono tabular-nums text-[#0C1826]">¥{pk.amount}</div>
                <div className="mt-3 space-y-1 text-xs text-[#0B6E8E]">
                  <div>赠储值金 ¥{pk.bonusBalance}</div>
                  <div>赠水票 {pk.bonusTickets} 张</div>
                  <div>赠积分 {pk.bonusPoints} 分</div>
                </div>
              </div>
              <button
                onClick={async () => {
                  if (!member) return;
                  const ok = await onRecharge(member.id, pk.id);
                  if (ok !== false) {
                    notify(`已为「${member.name}」办理 ${pk.title}，赠送金/水票/积分及短信提醒已发放！`);
                  }
                }}
                className="mt-5 w-full rounded-md bg-[#0B6E8E] py-2 text-xs font-semibold text-white hover:bg-[#08546D] transition-colors"
              >
                办理充值并即时到账
              </button>
            </div>
          ))}
        </div>
      )}

      {subTab === 'points' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {data.pointItems.map((item) => (
              <div key={item.id} className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden flex flex-col">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="aspect-square w-full object-cover bg-slate-100"
                />
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0C1826]">{item.title}</h3>
                    <p className="mt-1 text-xs text-[#64748B]">{item.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#DCE3EB]">
                    <div>
                      <span className="text-sm font-mono font-semibold text-[#0B6E8E] tabular-nums">{item.pointsCost}</span>
                      <span className="text-[11px] text-[#64748B] ml-1">积分 · 余 {item.stock}</span>
                    </div>
                    <button
                      disabled={!member || member.points < item.pointsCost}
                      onClick={async () => {
                        if (!member) return;
                        const ok = await onRedeem(member.id, item.id);
                        if (ok !== false) notify(`「${member.name}」已成功兑换 ${item.title}！`);
                      }}
                      className="rounded border border-[#0B6E8E] px-3 py-1 text-xs font-semibold text-[#0B6E8E] hover:bg-[#EDF6F9] disabled:opacity-40"
                    >
                      兑换
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-[#DCE3EB]">
              <Gift className="h-4 w-4 text-[#0B6E8E]" />
              <h3 className="text-sm font-semibold text-[#0C1826]">近期积分兑换记录</h3>
            </div>
            <div className="divide-y divide-[#DCE3EB] text-xs">
              {data.redemptions.map((r) => (
                <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-medium text-[#0C1826]">{r.memberName}</span>
                    <span className="text-[#64748B] mx-2">兑换</span>
                    <span className="text-[#0C1826]">{r.itemTitle}</span>
                  </div>
                  <div className="flex items-center gap-4 text-[#64748B] tabular-nums">
                    <span className="font-mono text-[#0B6E8E]">-{r.pointsUsed} 分</span>
                    <span>{fmtTimeShort(r.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'coupons' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-[#0C1826]">优惠券活动管理</div>
            <button
              onClick={() => setShowNewCoupon(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#08546D]"
            >
              <Plus className="h-3.5 w-3.5" />
              新建优惠券
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.coupons.map((cp) => (
              <div key={cp.id} className="rounded-lg border border-[#DCE3EB] bg-white p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#0C1826]">
                      <Ticket className="h-4 w-4 text-[#0B6E8E]" />
                      {cp.title}
                    </div>
                    <div className="mt-1 text-xs text-[#64748B]">
                      券码 <span className="font-mono text-[#0C1826]">{cp.code}</span> · 满 ¥{cp.minSpend} 可用 · 有效期至 {cp.validUntil}
                    </div>
                  </div>
                  <span className="text-xl font-mono font-semibold text-[#0B6E8E] tabular-nums">¥{cp.value}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#DCE3EB] text-xs">
                  <span className="text-[#64748B] tabular-nums">
                    已发放 {cp.issuedCount} · 已核销 {cp.usedCount} · 人群：{SEG_LABEL[cp.targetSegment]}
                  </span>
                  <button
                    onClick={async () => {
                      const count = await onIssueCoupon(cp.id, cp.targetSegment);
                      if (count >= 0) {
                        notify(`已向「${SEG_LABEL[cp.targetSegment]}」共 ${count} 位会员精准发放券码 ${cp.code} 并推送短信！`);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#0B6E8E] px-2.5 py-1 text-[11px] font-semibold text-[#0B6E8E] hover:bg-[#EDF6F9]"
                  >
                    <Send className="h-3 w-3" />
                    一键群发并短信通知
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showNewCoupon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#0C1826]">新建营销优惠券</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">优惠券名称</label>
                <input value={cpForm.title || ''} onChange={(e) => setCpForm({ ...cpForm, title: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">券码</label>
                <input value={cpForm.code || ''} onChange={(e) => setCpForm({ ...cpForm, code: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono uppercase" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">面值（元）</label>
                <input type="number" value={cpForm.value ?? 5} onChange={(e) => setCpForm({ ...cpForm, value: Number(e.target.value) })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">使用门槛（满额）</label>
                <input type="number" value={cpForm.minSpend ?? 20} onChange={(e) => setCpForm({ ...cpForm, minSpend: Number(e.target.value) })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">定向人群</label>
                <select value={cpForm.targetSegment} onChange={(e) => setCpForm({ ...cpForm, targetSegment: e.target.value as Coupon['targetSegment'] })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2">
                  {Object.entries(SEG_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowNewCoupon(false)} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569] hover:bg-[#F2F5F8]">取消</button>
              <button
                disabled={!cpForm.title?.trim() || !cpForm.code?.trim()}
                onClick={async () => {
                  const ok = await onCreateCoupon(cpForm);
                  if (ok !== false) setShowNewCoupon(false);
                }}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] disabled:opacity-50"
              >
                创建优惠券
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
