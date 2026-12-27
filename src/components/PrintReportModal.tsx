import { Printer, X } from 'lucide-react';
import type { AppStateData, Invoice, Order } from '../types';
import { fmtDateTime, fmtMoney, PAYMENT_LABEL } from '../utils/format';

export type PrintPayload =
  | { kind: 'slip'; order: Order }
  | { kind: 'invoice'; invoice: Invoice }
  | { kind: 'daily'; stationId: string };

interface PrintReportModalProps {
  data: AppStateData;
  payload: PrintPayload;
  onClose: () => void;
}

export function PrintReportModal({ data, payload, onClose }: PrintReportModalProps) {
  const stationOrders =
    payload.kind === 'daily'
      ? payload.stationId === 'all'
        ? data.orders
        : data.orders.filter((o) => o.stationId === payload.stationId)
      : [];
  const validDailyOrders = stationOrders.filter((o) => o.status !== 'cancelled');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/55 p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div className="w-full max-w-3xl rounded-lg bg-white border border-[#DCE3EB] overflow-hidden print-sheet shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCE3EB] no-print">
          <h3 className="text-sm font-bold text-[#0C1826]">
            {payload.kind === 'invoice' ? '电子发票预览与打印' : payload.kind === 'slip' ? '送水配送单打印预览' : '日结对账汇总报表'}
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#08546D]"
            >
              <Printer className="h-3.5 w-3.5" />
              打印 / 导出 PDF
            </button>
            <button onClick={onClose} className="rounded p-1.5 text-[#64748B] hover:bg-[#F2F5F8]">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-8 bg-white text-[#0C1826]">
          {payload.kind === 'invoice' && (
            <div className="relative border-2 border-[#B91C1C]/70 p-6 space-y-5">
              <div className="text-center">
                <h2 className="text-xl font-semibold tracking-wider text-[#B91C1C]">
                  {payload.invoice.type === 'vat_special' ? '增值税电子专用发票' : '电子普通发票'}
                </h2>
                <div className="mt-1 text-xs font-mono text-[#475569]">
                  发票号码：{payload.invoice.invoiceNo} · 开票日期：{fmtDateTime(payload.invoice.issuedAt)}
                </div>
              </div>

              <div className="grid grid-cols-2 border border-[#B91C1C]/40 text-xs divide-x divide-[#B91C1C]/40">
                <div className="p-3 space-y-1">
                  <div className="font-semibold text-[#B91C1C]">购买方信息</div>
                  <div>名称：{payload.invoice.buyerName}</div>
                  {payload.invoice.taxId && <div className="font-mono">税号：{payload.invoice.taxId}</div>}
                  {payload.invoice.addressPhone && <div>地址电话：{payload.invoice.addressPhone}</div>}
                  {payload.invoice.bankInfo && <div>开户行及账号：{payload.invoice.bankInfo}</div>}
                </div>
                <div className="p-3 space-y-1">
                  <div className="font-semibold text-[#B91C1C]">销售方信息</div>
                  <div>名称：{data.integrations.sellerName}</div>
                  <div className="font-mono">税号：{data.integrations.sellerTaxId}</div>
                  <div>地址电话：{data.integrations.sellerAddressPhone}</div>
                  <div>开户行及账号：{data.integrations.sellerBankAccount}</div>
                </div>
              </div>

              <table className="w-full border border-[#B91C1C]/40 text-xs text-left">
                <thead className="border-b border-[#B91C1C]/40 bg-[#FEF2F2]">
                  <tr>
                    <th className="p-2">项目名称</th>
                    <th className="p-2 text-right">数量</th>
                    <th className="p-2 text-right">不含税金额</th>
                    <th className="p-2 text-right">税率</th>
                    <th className="p-2 text-right">税额</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-3">{payload.invoice.itemName}</td>
                    <td className="p-3 text-right font-mono">{payload.invoice.quantity}</td>
                    <td className="p-3 text-right font-mono">{fmtMoney(payload.invoice.amountExclTax)}</td>
                    <td className="p-3 text-right font-mono">{Math.round(payload.invoice.taxRate * 100)}%</td>
                    <td className="p-3 text-right font-mono">{fmtMoney(payload.invoice.taxAmount)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="flex items-end justify-between pt-2">
                <div className="text-xs text-[#64748B] font-mono">校验码：{payload.invoice.checkCode}</div>
                <div className="text-right">
                  <div className="text-xs text-[#475569]">价税合计（小写）</div>
                  <div className="text-xl font-mono font-semibold text-[#B91C1C] tabular-nums">
                    {fmtMoney(payload.invoice.totalAmount)}
                  </div>
                </div>
              </div>

              {/* Realistic oval red invoice stamp SVG */}
              <svg
                viewBox="0 0 180 110"
                className="w-36 h-24 absolute right-8 bottom-6 opacity-80 pointer-events-none select-none"
              >
                <ellipse cx="90" cy="55" rx="82" ry="46" fill="none" stroke="#DC2626" strokeWidth="3.5" />
                <text x="90" y="38" textAnchor="middle" fill="#DC2626" fontSize="11" fontWeight="600">
                  清泉智送供应链管理
                </text>
                <text x="90" y="58" textAnchor="middle" fill="#DC2626" fontSize="11" fontFamily="monospace">
                  {data.integrations.sellerTaxId.slice(0, 12)}
                </text>
                <text x="90" y="78" textAnchor="middle" fill="#DC2626" fontSize="13" fontWeight="700">
                  发票专用章
                </text>
              </svg>
            </div>
          )}

          {payload.kind === 'slip' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#0C1826] pb-3">
                <div>
                  <h2 className="text-lg font-bold">清泉智送 · 桶装水配送回执单</h2>
                  <div className="text-xs text-[#64748B]">分站：{data.stations.find((s) => s.id === payload.order.stationId)?.name}</div>
                </div>
                <div className="text-right font-mono text-xs">
                  <div>单号：{payload.order.orderNo}</div>
                  <div>{fmtDateTime(payload.order.createdAt)}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>客户姓名：{payload.order.memberName}</div>
                <div>联系电话：<span className="font-mono">{payload.order.memberPhone}</span></div>
                <div className="col-span-2">配送地址：{payload.order.zone} · {payload.order.address}</div>
                <div>商品明细：{payload.order.productName} × {payload.order.quantity} 桶</div>
                <div>结算方式：{PAYMENT_LABEL[payload.order.paymentMethod]}（{fmtMoney(payload.order.totalAmount)}）</div>
                <div>送水工：{payload.order.courierName || '待派单'}</div>
                <div>应收/实收空桶：{payload.order.quantity} / {payload.order.emptyBarrelsReturned} 个</div>
              </div>
              <div className="pt-8 border-t border-dashed border-[#CBD5E1] grid grid-cols-2 text-xs text-[#64748B]">
                <div>客户签字：__________________</div>
                <div className="text-right">送水工确认：__________________</div>
              </div>
            </div>
          )}

          {payload.kind === 'daily' && (
            <div className="space-y-4">
              <div className="border-b border-[#0C1826] pb-3 flex items-end justify-between">
                <div>
                  <h2 className="text-lg font-bold">清泉智送 · 日结对账与送水报表</h2>
                  <div className="text-xs text-[#64748B]">
                    范围：{payload.stationId === 'all' ? '全部水站汇总' : data.stations.find((s) => s.id === payload.stationId)?.name}（合计已剔除取消单）
                  </div>
                </div>
                <div className="text-xs font-mono text-[#64748B]">打印时间：{fmtDateTime(new Date().toISOString())}</div>
              </div>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#0C1826]">
                    <th className="py-2">单号</th>
                    <th className="py-2">会员</th>
                    <th className="py-2">方式</th>
                    <th className="py-2 text-right">桶数</th>
                    <th className="py-2 text-right">金额</th>
                    <th className="py-2 text-right">回桶</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EB]">
                  {stationOrders.map((o) => {
                    const cancelled = o.status === 'cancelled';
                    return (
                      <tr key={o.id} className={cancelled ? 'text-[#94A3B8] line-through' : ''}>
                        <td className="py-2 font-mono">{o.orderNo}</td>
                        <td className="py-2">{o.memberName}{cancelled ? '（已取消）' : ''}</td>
                        <td className="py-2">{PAYMENT_LABEL[o.paymentMethod]}</td>
                        <td className="py-2 text-right font-mono">{o.quantity}</td>
                        <td className="py-2 text-right font-mono">{fmtMoney(o.totalAmount)}</td>
                        <td className="py-2 text-right font-mono">{o.emptyBarrelsReturned}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#0C1826] font-bold">
                    <td colSpan={3} className="py-2">有效合计（{validDailyOrders.length} 单）</td>
                    <td className="py-2 text-right font-mono">{validDailyOrders.reduce((s, o) => s + o.quantity, 0)}</td>
                    <td className="py-2 text-right font-mono">{fmtMoney(validDailyOrders.reduce((s, o) => s + o.totalAmount, 0))}</td>
                    <td className="py-2 text-right font-mono">{validDailyOrders.reduce((s, o) => s + o.emptyBarrelsReturned, 0)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
