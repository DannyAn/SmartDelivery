import { useState } from 'react';
import { PhoneCall, X } from 'lucide-react';
import type { AppStateData, Member, Order } from '../types';
import { MemberSearchSelect } from './MemberSearchSelect';

interface QuickOrderModalProps {
  data: AppStateData;
  initialMember?: Member | null;
  onClose: () => void;
  onSubmit: (payload: {
    memberId?: string;
    memberName?: string;
    memberPhone?: string;
    memberType?: 'personal' | 'corporate';
    address?: string;
    zone?: string;
    stationId: string;
    productId: string;
    quantity: number;
    paymentMethod: Order['paymentMethod'];
    source: 'phone';
    manualCourierId?: string;
    createNewMember?: boolean;
  }) => Promise<Order | null>;
}

export function QuickOrderModal({ data, initialMember, onClose, onSubmit }: QuickOrderModalProps) {
  const defaultStation = data.stations[0];
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [selectedMemberId, setSelectedMemberId] = useState(initialMember?.id || '');
  const member = data.members.find((m) => m.id === selectedMemberId);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newZone, setNewZone] = useState(defaultStation?.zones[0] || '天府二街');
  const [newType, setNewType] = useState<'personal' | 'corporate'>('personal');

  const barrelProducts = data.products.filter((p) => p.isBarrel);
  const [productId, setProductId] = useState(
    (member && barrelProducts.some((p) => p.id === member.preferredProductId) ? member.preferredProductId : barrelProducts[0]?.id) ||
      data.products[0]?.id ||
      ''
  );
  const initialQty = member?.type === 'corporate' ? 4 : 2;
  const [quantity, setQuantity] = useState(initialQty);
  const [paymentMethod, setPaymentMethod] = useState<Order['paymentMethod']>(
    member && member.remainingTickets >= initialQty ? 'ticket' : member?.type === 'corporate' ? 'corporate_credit' : 'cod'
  );
  const [manualCourierId, setManualCourierId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeStationId = member?.stationId || defaultStation.id;
  const stationCouriers = data.couriers.filter((c) => c.stationId === activeStationId);

  const handleSelectMember = (id: string) => {
    setSelectedMemberId(id);
    const m = data.members.find((x) => x.id === id);
    if (m) {
      const nextQty = m.type === 'corporate' ? 4 : 2;
      const nextProd = barrelProducts.some((p) => p.id === m.preferredProductId)
        ? m.preferredProductId
        : barrelProducts[0]?.id || productId;
      setProductId(nextProd);
      setQuantity(nextQty);
      setPaymentMethod(m.remainingTickets >= nextQty ? 'ticket' : m.type === 'corporate' ? 'corporate_credit' : 'cod');
    }
  };

  const handleNoMatchCreate = (q: string) => {
    setMode('new');
    if (paymentMethod === 'ticket' || paymentMethod === 'balance') setPaymentMethod('cod');
    if (/^\d+$/.test(q)) {
      setNewPhone(q);
    } else if (q) {
      setNewName(q);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      let created: Order | null = null;
      if (mode === 'new') {
        if (!newName.trim() || !newPhone.trim() || !newAddress.trim()) return;
        created = await onSubmit({
          stationId: defaultStation.id,
          memberName: newName.trim(),
          memberPhone: newPhone.trim(),
          memberType: newType,
          address: newAddress.trim(),
          zone: newZone,
          productId,
          quantity,
          paymentMethod: paymentMethod === 'ticket' || paymentMethod === 'balance' ? 'cod' : paymentMethod,
          source: 'phone',
          manualCourierId: manualCourierId || undefined,
          createNewMember: true,
        });
      } else {
        if (!member) return;
        created = await onSubmit({
          memberId: member.id,
          stationId: member.stationId,
          productId,
          quantity,
          paymentMethod,
          source: 'phone',
          manualCourierId: manualCourierId || undefined,
        });
      }
      if (created) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pro-card w-full max-w-lg p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PhoneCall className="h-4 w-4 text-[#0B6E8E]" />
            <h3 className="text-base font-bold text-[#0C1826]">来电快速录单（自动派单）</h3>
          </div>
          <button onClick={onClose} className="text-[#64748B] hover:text-[#0C1826]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 rounded-md bg-[#E6ECF2] p-1 text-xs">
          <button
            onClick={() => setMode('existing')}
            className={`rounded py-1.5 font-medium transition-colors ${mode === 'existing' ? 'bg-white text-[#0C1826] font-semibold shadow-xs' : 'text-[#475569]'}`}
          >
            已有会员快速核验
          </button>
          <button
            onClick={() => {
              setMode('new');
              if (paymentMethod === 'ticket' || paymentMethod === 'balance') setPaymentMethod('cod');
            }}
            className={`rounded py-1.5 font-medium transition-colors ${mode === 'new' ? 'bg-white text-[#0C1826] font-semibold shadow-xs' : 'text-[#475569]'}`}
          >
            陌生来电 · 边下单边建档
          </button>
        </div>

        <div className="space-y-3 text-xs">
          {mode === 'existing' ? (
            <div>
              <label className="block text-[#475569] mb-1.5 font-medium">
                来电会员快筛（输入手机尾号 / 姓名 / 地址，核对后点击确认）
              </label>
              <MemberSearchSelect
                members={data.members}
                value={selectedMemberId}
                onChange={handleSelectMember}
                variant="inline"
                autoFocus={!initialMember}
                placeholder="输入手机尾号（如 2345）、完整号码、姓名或企业名"
                confirmedLabel="已核对来电会员"
                onNoMatchCreate={handleNoMatchCreate}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 rounded-md bg-[#F6F8FA] border border-[#DCE3EB] p-3">
              <div>
                <label className="block text-[#475569] mb-1">客户姓名 *</label>
                <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="如：王先生" className="w-full rounded border border-[#DCE3EB] bg-white px-2.5 py-1.5" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">来电手机号 *</label>
                <input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="13800138999" className="w-full rounded border border-[#DCE3EB] bg-white px-2.5 py-1.5 font-mono" />
              </div>
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">送水详细地址 *</label>
                <input value={newAddress} onChange={(e) => setNewAddress(e.target.value)} placeholder="小区、楼栋及门牌号" className="w-full rounded border border-[#DCE3EB] bg-white px-2.5 py-1.5" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">所属片区</label>
                <select value={newZone} onChange={(e) => setNewZone(e.target.value)} className="w-full rounded border border-[#DCE3EB] bg-white px-2.5 py-1.5">
                  {(defaultStation?.zones || ['天府二街']).map((z) => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#475569] mb-1">客户类型</label>
                <select value={newType} onChange={(e) => setNewType(e.target.value as 'personal' | 'corporate')} className="w-full rounded border border-[#DCE3EB] bg-white px-2.5 py-1.5">
                  <option value="personal">个人/家庭</option>
                  <option value="corporate">企业客户</option>
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#475569] mb-1">桶装水品类</label>
              <select value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 text-[#0C1826]">
                {barrelProducts.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#475569] mb-1">订购桶数</label>
              <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono" />
            </div>
            <div>
              <label className="block text-[#475569] mb-1">支付/扣款方式</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as Order['paymentMethod'])} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 text-[#0C1826]">
                {mode === 'existing' && <option value="ticket">水票自动抵扣</option>}
                {mode === 'existing' && <option value="balance">储值余额抵扣</option>}
                <option value="cod">货到付款</option>
                <option value="qr_manual">收款码转账（待核销）</option>
                <option value="corporate_credit">企业月结挂账</option>
              </select>
            </div>
            <div>
              <label className="block text-[#475569] mb-1">派单模式</label>
              <select value={manualCourierId} onChange={(e) => setManualCourierId(e.target.value)} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 text-[#0C1826]">
                <option value="">全自动匹配最近送水工（推荐）</option>
                {stationCouriers.map((c) => (
                  <option key={c.id} value={c.id}>手动指定：{c.name}（在途 {c.activeOrderCount}）</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569] hover:bg-[#F2F5F8]">
            取消
          </button>
          <button
            disabled={
              submitting ||
              (mode === 'existing' && !member) ||
              (mode === 'new' && (!newName.trim() || !newPhone.trim() || !newAddress.trim()))
            }
            onClick={handleSubmit}
            className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] disabled:opacity-50"
          >
            {submitting
              ? '正在派单...'
              : mode === 'new'
              ? '自动建档并派单'
              : !member
              ? '请先确认来电会员'
              : '下单并自动推送企微'}
          </button>
        </div>
      </div>
    </div>
  );
}
