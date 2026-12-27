import { useState } from 'react';
import { AlertTriangle, ArrowDownUp, PackagePlus } from 'lucide-react';
import type { AppStateData, Product } from '../types';
import { fmtTimeShort } from '../utils/format';

interface InventoryViewProps {
  data: AppStateData;
  stationId: string;
  onAdjustInventory: (
    productId: string,
    targetStationId: string,
    fullDelta: number,
    emptyDelta: number,
    safetyThreshold: number,
    note: string
  ) => Promise<void>;
}

export function InventoryView({ data, stationId, onAdjustInventory }: InventoryViewProps) {
  const effectiveStationId = stationId === 'all' ? data.stations[0]?.id || 'st-gaoxin' : stationId;
  const [editing, setEditing] = useState<{ product: Product; stId: string } | null>(null);
  const [fullDelta, setFullDelta] = useState(50);
  const [emptyDelta, setEmptyDelta] = useState(-40);
  const [safetyThreshold, setSafetyThreshold] = useState(40);
  const [note, setNote] = useState('水厂补货入库并回收空桶');

  const displayStations = stationId === 'all' ? data.stations : data.stations.filter((s) => s.id === stationId);
  const logs = stationId === 'all' ? data.inventoryLogs : data.inventoryLogs.filter((l) => l.stationId === stationId);

  return (
    <div className="space-y-6">
      {displayStations.map((st) => {
        const lowCount = data.products.filter((p) => {
          const slot = p.stockByStation[st.id];
          return slot && slot.fullBarrels <= slot.safetyThreshold;
        }).length;
        return (
          <div key={st.id} className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#DCE3EB]">
              <div>
                <h2 className="text-sm font-semibold text-[#0C1826]">{st.name} · 库存与空桶周转</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  站长：{st.managerName} · 编号 {st.code}
                </p>
              </div>
              {lowCount > 0 ? (
                <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {lowCount} 个品类低于安全库存线
                </div>
              ) : (
                <span className="text-xs text-emerald-700 font-medium">库存充足</span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">商品 SKU</th>
                    <th className="px-4 py-2.5 font-medium text-right">满桶库存</th>
                    <th className="px-4 py-2.5 font-medium text-right">空桶在站</th>
                    <th className="px-4 py-2.5 font-medium text-right">安全预警线</th>
                    <th className="px-4 py-2.5 font-medium">状态</th>
                    <th className="px-5 py-2.5 font-medium text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EB]">
                  {data.products.map((p) => {
                    const slot = p.stockByStation[st.id] || { fullBarrels: 0, emptyBarrels: 0, safetyThreshold: 30 };
                    const isLow = slot.fullBarrels <= slot.safetyThreshold;
                    return (
                      <tr key={p.id}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="h-10 w-10 rounded object-cover border border-[#DCE3EB] shrink-0 bg-slate-100"
                            />
                            <div>
                              <div className="font-medium text-[#0C1826]">{p.name}</div>
                              <div className="text-[11px] text-[#64748B]">{p.spec} · 押金 ¥{p.depositPerBarrel}</div>
                            </div>
                          </div>
                        </td>
                        <td className={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${isLow ? 'text-amber-700' : 'text-[#0C1826]'}`}>
                          {slot.fullBarrels}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                          {p.isBarrel ? slot.emptyBarrels : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#64748B]">
                          {slot.safetyThreshold}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {isLow ? <span className="text-amber-700">需尽快补货</span> : <span className="text-emerald-700">正常</span>}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => {
                              setEditing({ product: p, stId: st.id });
                              setFullDelta(50);
                              setEmptyDelta(p.isBarrel ? -40 : 0);
                              setSafetyThreshold(slot.safetyThreshold);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#DCE3EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B6E8E] hover:bg-[#EDF6F9]"
                          >
                            <PackagePlus className="h-3.5 w-3.5" />
                            补货 / 盘点
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {/* Movement Log */}
      <div className="rounded-lg border border-[#DCE3EB] bg-white overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-[#DCE3EB]">
          <ArrowDownUp className="h-4 w-4 text-[#0B6E8E]" />
          <h2 className="text-sm font-semibold text-[#0C1826]">最近出入库与回桶流水</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
              <tr>
                <th className="px-5 py-2.5 font-medium">时间</th>
                <th className="px-4 py-2.5 font-medium">分站</th>
                <th className="px-4 py-2.5 font-medium">商品</th>
                <th className="px-4 py-2.5 font-medium text-right">满桶变动</th>
                <th className="px-4 py-2.5 font-medium text-right">空桶变动</th>
                <th className="px-5 py-2.5 font-medium">备注</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3EB]">
              {logs.slice(0, 10).map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-3 font-mono tabular-nums text-[#64748B] whitespace-nowrap">{fmtTimeShort(l.createdAt)}</td>
                  <td className="px-4 py-3 text-[#475569]">{data.stations.find((s) => s.id === l.stationId)?.name || ''}</td>
                  <td className="px-4 py-3 text-[#0C1826]">{l.productName}</td>
                  <td className={`px-4 py-3 text-right font-mono tabular-nums font-medium ${l.fullDelta >= 0 ? 'text-emerald-700' : 'text-[#0C1826]'}`}>
                    {l.fullDelta >= 0 ? `+${l.fullDelta}` : l.fullDelta}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                    {l.emptyDelta >= 0 ? `+${l.emptyDelta}` : l.emptyDelta}
                  </td>
                  <td className="px-5 py-3 text-[#64748B]">{l.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#0C1826]">补货入库与空桶盘点</h3>
            <p className="text-xs text-[#64748B]">
              {data.stations.find((s) => s.id === editing.stId)?.name || effectiveStationId} · {editing.product.name}
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#475569] mb-1">满桶增减（正数入库）</label>
                <input
                  type="number"
                  value={fullDelta}
                  onChange={(e) => setFullDelta(Number(e.target.value))}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">空桶增减（负数退厂）</label>
                <input
                  type="number"
                  value={emptyDelta}
                  onChange={(e) => setEmptyDelta(Number(e.target.value))}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">安全库存预警阈值</label>
                <input
                  type="number"
                  min={5}
                  value={safetyThreshold}
                  onChange={(e) => setSafetyThreshold(Number(e.target.value))}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">操作备注</label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setEditing(null)} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569]">取消</button>
              <button
                onClick={async () => {
                  await onAdjustInventory(editing.product.id, editing.stId, fullDelta, emptyDelta, safetyThreshold, note);
                  setEditing(null);
                }}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-medium text-white hover:bg-[#08546D]"
              >
                确认更新库存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
