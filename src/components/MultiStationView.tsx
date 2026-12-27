import { useState } from 'react';
import { Building2, Plus, ShieldCheck } from 'lucide-react';
import type { AppStateData } from '../types';
import { fmtMoney } from '../utils/format';

interface MultiStationViewProps {
  data: AppStateData;
  onAddStation: (payload: {
    name: string;
    code: string;
    address: string;
    managerName: string;
    managerPhone: string;
    zones: string;
    monthlyTargetBarrels: number;
  }) => Promise<boolean | void>;
  onSwitchToStation: (stationId: string) => void;
}

export function MultiStationView({ data, onAddStation, onSwitchToStation }: MultiStationViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: `FS-${String(data.stations.length + 1).padStart(2, '0')}`,
    address: '',
    managerName: '',
    managerPhone: '',
    zones: '新南片区, 和平小区',
    monthlyTargetBarrels: 2500,
  });

  const openAddModal = () => {
    setForm({
      name: '',
      code: `FS-${String(data.stations.length + 1).padStart(2, '0')}`,
      address: '',
      managerName: '',
      managerPhone: '',
      zones: '新南片区, 和平小区',
      monthlyTargetBarrels: 2500,
    });
    setShowAdd(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0C1826]">分站与门店管理</h1>
          <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
            当前经营旗舰总站「{data.stations[0]?.name}」，支持随时扩展新分站；新增后自动初始化商品库存、启用多店权限隔离与独立财务核算。
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          新增分站
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {data.stations.map((s) => {
          const membersCount = data.members.filter((m) => m.stationId === s.id).length;
          const couriersCount = data.couriers.filter((c) => c.stationId === s.id).length;
          const orders = data.orders.filter((o) => o.stationId === s.id && o.status !== 'cancelled');
          const revenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
          const commission = orders.reduce((sum, o) => sum + (o.status === 'completed' ? o.quantity * 3.5 : 0), 0);
          return (
            <div key={s.id} className="pro-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-[#0B6E8E]" />
                      <h3 className="text-base font-bold text-[#0C1826]">{s.name}</h3>
                    </div>
                    <div className="mt-1 text-xs text-[#64748B]">
                      编码 <span className="font-mono text-[#0C1826]">{s.code}</span> · 站长 {s.managerName}（{s.managerPhone}）
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-xs text-[#475569]">{s.address}</p>
                <div className="mt-2 text-[11px] text-[#64748B]">配送片区：{s.zones.join(' / ')}</div>

                <div className="mt-4 pt-4 border-t border-[#DCE3EB] grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-[#64748B]">独立营业额</div>
                    <div className="mt-0.5 text-base font-mono font-bold text-[#0C1826] tabular-nums">{fmtMoney(revenue)}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">配送提成成本</div>
                    <div className="mt-0.5 text-base font-mono font-bold text-[#334155] tabular-nums">{fmtMoney(commission)}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">在册会员</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#0C1826] tabular-nums">{membersCount} 户</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">企微送水工</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#0C1826] tabular-nums">{couriersCount} 人</div>
                  </div>
                </div>
              </div>

              <button
                onClick={() => onSwitchToStation(s.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-[#DCE3EB] bg-[#F6F8FA] py-2 text-xs font-semibold text-[#0B6E8E] hover:bg-[#EDF6F9] transition-colors"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                以该分站站长视角隔离进入
              </button>
            </div>
          );
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="pro-card w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#0C1826]">新增分站 / 独立水站</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">分站名称 *</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2" placeholder="例如：城南天府新区分站" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">分站编码</label>
                <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">月目标销量(桶)</label>
                <input type="number" value={form.monthlyTargetBarrels} onChange={(e) => setForm({ ...form, monthlyTargetBarrels: Number(e.target.value) })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">站长姓名 *</label>
                <input value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2" />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">站长电话</label>
                <input value={form.managerPhone} onChange={(e) => setForm({ ...form, managerPhone: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono" />
              </div>
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">分站地址</label>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2" />
              </div>
              <div className="col-span-2">
                <label className="block text-[#475569] mb-1">覆盖片区（逗号分隔）</label>
                <input value={form.zones} onChange={(e) => setForm({ ...form, zones: e.target.value })} className="w-full rounded border border-[#DCE3EB] px-2.5 py-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowAdd(false)} className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569] hover:bg-[#F2F5F8]">取消</button>
              <button
                disabled={!form.name.trim() || !form.managerName.trim()}
                onClick={async () => {
                  if (!form.name.trim() || !form.managerName.trim()) return;
                  const ok = await onAddStation({ ...form, name: form.name.trim(), managerName: form.managerName.trim() });
                  if (ok !== false) setShowAdd(false);
                }}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] disabled:opacity-50"
              >
                创建分站并初始化库存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
