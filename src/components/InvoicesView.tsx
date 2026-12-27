import { useState } from 'react';
import { Plus, Printer, Receipt } from 'lucide-react';
import type { AppStateData, Invoice } from '../types';
import { fmtDateTime, fmtMoney } from '../utils/format';
import { MemberSearchSelect } from './MemberSearchSelect';

interface InvoicesViewProps {
  data: AppStateData;
  stationId: string;
  onCreateInvoice: (payload: {
    stationId: string;
    memberId: string;
    orderNos: string[];
    type: 'ordinary_electronic' | 'vat_special';
    buyerName: string;
    taxId?: string;
    bankInfo?: string;
    addressPhone?: string;
    itemName: string;
    quantity: number;
    totalAmount: number;
  }) => Promise<Invoice | null>;
  onPrintInvoice: (invoice: Invoice) => void;
}

export function InvoicesView({ data, stationId, onCreateInvoice, onPrintInvoice }: InvoicesViewProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [invType, setInvType] = useState<'ordinary_electronic' | 'vat_special'>('vat_special');
  const [memberId, setMemberId] = useState(
    data.members.find((m) => m.type === 'corporate')?.id || data.members[0]?.id || ''
  );
  const [buyerName, setBuyerName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [bankInfo, setBankInfo] = useState('');
  const [addressPhone, setAddressPhone] = useState('');
  const [amount, setAmount] = useState(108);
  const [quantity, setQuantity] = useState(8);

  const scopedInvoices = stationId === 'all' ? data.invoices : data.invoices.filter((i) => i.stationId === stationId);

  const handlePickMember = (id: string) => {
    setMemberId(id);
    const m = data.members.find((x) => x.id === id);
    if (m) {
      setInvType(m.type === 'corporate' ? 'vat_special' : 'ordinary_electronic');
      setBuyerName(m.companyName || m.name);
      setTaxId(m.taxId || '');
      setBankInfo(m.companyBank ? `${m.companyBank} ${m.companyAccount || ''}`.trim() : '');
      setAddressPhone(m.companyAddress || m.address);
    }
  };

  const openModal = () => {
    handlePickMember(memberId);
    setShowCreate(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0C1826]">个人与企业电子发票中心</h1>
          <p className="text-xs text-[#64748B] mt-1">
            支持个人会员一键开具电子普通发票（3% 征收率），以及企业对公客户自动带出税号/开户行开具增值税专用发票（13% 税率）。
          </p>
        </div>
        <button
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          开具新电子发票
        </button>
      </div>

      {/* Invoice Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {scopedInvoices.map((inv) => (
          <div key={inv.id} className="pro-card p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#0B6E8E]">
                  <Receipt className="h-3.5 w-3.5" />
                  {inv.type === 'vat_special' ? '增值税电子专用发票' : '电子普通发票'}
                </div>
                <div className="mt-1 font-mono text-xs text-[#64748B]">发票号码：{inv.invoiceNo}</div>
              </div>
              <button
                onClick={() => onPrintInvoice(inv)}
                className="inline-flex items-center gap-1 rounded border border-[#DCE3EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap transition-colors"
              >
                <Printer className="h-3.5 w-3.5 text-[#64748B]" />
                预览 / 打印 PDF
              </button>
            </div>

            <div className="border-t border-b border-[#DCE3EB] py-3 space-y-1 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-[#64748B]">购买方</span>
                <span className="font-semibold text-[#0C1826] text-right">{inv.buyerName}</span>
              </div>
              {inv.taxId && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#64748B]">税号</span>
                  <span className="font-mono text-[#475569]">{inv.taxId}</span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-[#64748B]">关联订单</span>
                <span className="font-mono text-[#475569]">{inv.orderNos.join(', ')}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#64748B]">税率 / 税额</span>
                <span className="font-mono tabular-nums text-[#475569]">
                  {Math.round(inv.taxRate * 100)}% · {fmtMoney(inv.taxAmount)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#64748B] tabular-nums">{fmtDateTime(inv.issuedAt)}</span>
              <span className="text-base font-mono font-bold tabular-nums text-[#0C1826]">
                {fmtMoney(inv.totalAmount)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Create Invoice Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="pro-card w-full max-w-lg p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#0C1826]">开具电子发票</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#475569] mb-1">选择开票会员</label>
                <MemberSearchSelect
                  members={data.members}
                  value={memberId}
                  onChange={handlePickMember}
                  variant="combobox"
                  placeholder="搜尾号/姓名/企业抬头"
                  renderMeta={(m) => (m.type === 'corporate' ? '企业' : '个人')}
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">发票类型</label>
                <select
                  value={invType}
                  onChange={(e) => setInvType(e.target.value as 'ordinary_electronic' | 'vat_special')}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                >
                  <option value="ordinary_electronic">电子普通发票（个人/小规模）</option>
                  <option value="vat_special">增值税电子专用发票（企业对公）</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#475569] mb-1">发票抬头 *</label>
                <input
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                />
              </div>
              {invType === 'vat_special' && (
                <>
                  <div className="sm:col-span-2">
                    <label className="block text-[#475569] mb-1">纳税人识别号 *</label>
                    <input
                      value={taxId}
                      onChange={(e) => setTaxId(e.target.value)}
                      className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[#475569] mb-1">开户行及账号</label>
                    <input
                      value={bankInfo}
                      onChange={(e) => setBankInfo(e.target.value)}
                      className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[#475569] mb-1">注册地址及电话</label>
                    <input
                      value={addressPhone}
                      onChange={(e) => setAddressPhone(e.target.value)}
                      className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                    />
                  </div>
                </>
              )}
              <div>
                <label className="block text-[#475569] mb-1">含税金额（元）</label>
                <input
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">对应桶数</label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowCreate(false)} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569] hover:bg-[#F2F5F8]">取消</button>
              <button
                disabled={!buyerName.trim() || (invType === 'vat_special' && !taxId.trim()) || amount <= 0}
                onClick={async () => {
                  const inv = await onCreateInvoice({
                    stationId: stationId === 'all' ? data.stations[0].id : stationId,
                    memberId,
                    orderNos: [`月结账单_${new Date().toISOString().slice(0, 7)}`],
                    type: invType,
                    buyerName: buyerName.trim(),
                    taxId: taxId.trim() || undefined,
                    bankInfo: bankInfo.trim() || undefined,
                    addressPhone: addressPhone.trim() || undefined,
                    itemName: '*非酒精饮料* 桶装饮用水 18.9L',
                    quantity: Math.max(1, quantity || 1),
                    totalAmount: Math.max(1, amount || 1),
                  });
                  if (inv) {
                    setShowCreate(false);
                    onPrintInvoice(inv);
                  }
                }}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] disabled:opacity-50"
              >
                立即开票并预览
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
