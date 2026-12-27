import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileSpreadsheet, Plus, Search, Upload, X } from 'lucide-react';
import type { AppStateData, Member } from '../types';
import { downloadMemberImportTemplate, exportToExcel, fmtMoney, fmtTimeShort } from '../utils/format';

interface MembersViewProps {
  data: AppStateData;
  stationId: string;
  onAddMember: (payload: Partial<Member>) => Promise<boolean | void>;
  onImportMembers: (rows: Partial<Member>[], stationId: string) => Promise<{ imported: number; skipped: number }>;
  onQuickOrderForMember: (member: Member) => void;
  onRecoverBarrels: (memberId: string, count: number) => Promise<void>;
}

export function MembersView({
  data,
  stationId,
  onAddMember,
  onImportMembers,
  onQuickOrderForMember,
  onRecoverBarrels,
}: MembersViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'personal' | 'corporate'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importRows, setImportRows] = useState<Partial<Member>[]>([]);
  const [importResult, setImportResult] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const defaultSt = stationId === 'all' ? data.stations[0]?.id || 'st-gaoxin' : stationId;
  const [form, setForm] = useState<Partial<Member>>({
    stationId: defaultSt,
    type: 'personal',
    name: '',
    phone: '',
    address: '',
    zone: '天府二街',
    remainingTickets: 10,
    balance: 0,
    barrelDepositCount: 2,
    companyName: '',
    taxId: '',
    companyBank: '',
    companyAccount: '',
    creditCycle: '月结30天',
  });

  const scopedMembers = useMemo(() => {
    const base = stationId === 'all' ? data.members : data.members.filter((m) => m.stationId === stationId);
    return base.filter((m) => {
      if (typeFilter !== 'all' && m.type !== typeFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          m.name.toLowerCase().includes(q) ||
          m.phone.includes(q) ||
          m.address.toLowerCase().includes(q) ||
          (m.companyName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.members, stationId, typeFilter, search]);

  const handleFileChange = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);
      const parsed: Partial<Member>[] = json.map((r) => ({
        name: String(r['姓名'] || r['name'] || '').trim(),
        phone: String(r['手机号'] || r['电话'] || r['phone'] || '').trim(),
        address: String(r['地址'] || r['address'] || '').trim(),
        zone: String(r['片区'] || r['zone'] || '天府二街').trim(),
        type: String(r['客户类型'] || r['type'] || '').includes('企') || r['企业名称'] ? 'corporate' : 'personal',
        companyName: String(r['企业名称'] || r['companyName'] || '').trim() || undefined,
        taxId: String(r['税号'] || r['taxId'] || '').trim() || undefined,
        remainingTickets: Number(r['剩余水票'] ?? r['remainingTickets'] ?? 0) || 0,
        balance: Number(r['储值余额'] ?? r['balance'] ?? 0) || 0,
        points: Number(r['积分'] ?? r['points'] ?? 0) || 0,
        barrelDepositCount: Number(r['押桶数量'] ?? r['barrelDepositCount'] ?? 1) || 1,
      }));
      const valid = parsed.filter((p) => p.name || p.phone);
      setImportRows(valid);
      setImportResult(valid.length === 0 ? '未识别到有效会员行，请确认列名符合模板要求。' : null);
    } catch {
      setImportRows([]);
      setImportResult('文件解析失败，请确认上传的是有效的 .xlsx / .xls / .csv 文件。');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleConfirmImport = async () => {
    const res = await onImportMembers(importRows, defaultSt);
    setImportResult(`已成功导入 ${res.imported} 位历史会员，自动跳过重复或字段不全记录 ${res.skipped} 条。`);
    setImportRows([]);
  };

  const handleExport = () => {
    exportToExcel(
      '清泉智送_会员档案导出.xlsx',
      '会员档案',
      scopedMembers.map((m) => ({
        姓名: m.name,
        手机号: m.phone,
        类型: m.type === 'corporate' ? '企业客户' : '个人会员',
        企业名称: m.companyName || '',
        税号: m.taxId || '',
        所属水站: data.stations.find((s) => s.id === m.stationId)?.name || '',
        片区: m.zone,
        详细地址: m.address,
        剩余水票: m.remainingTickets,
        储值余额: m.balance,
        积分: m.points,
        押桶数: m.barrelDepositCount,
        欠桶数: m.owedBarrels || 0,
        累计订桶: m.totalBarrels,
      }))
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索姓名、手机号、企业名或地址"
              className="w-full rounded-md border border-[#DCE3EB] bg-white pl-9 pr-3 py-2 text-xs text-[#0C1826] focus:border-[#0B6E8E] focus:outline-none"
            />
          </div>
          <div className="inline-flex items-center gap-1 rounded-md bg-[#E6ECF2] p-1 self-start">
            {[
              { id: 'all', label: '全部会员' },
              { id: 'personal', label: '个人家庭' },
              { id: 'corporate', label: '企业大客户' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTypeFilter(t.id as typeof typeFilter)}
                className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  typeFilter === t.id ? 'bg-white text-[#0C1826] font-semibold shadow-xs' : 'text-[#475569]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => {
              setImportResult(null);
              setShowImport(true);
            }}
            className="flex items-center gap-1.5 rounded-md border border-[#0B6E8E] bg-[#EDF6F9] px-3.5 py-2 text-xs font-semibold text-[#0B6E8E] hover:bg-[#dceef5] whitespace-nowrap transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            Excel 批量导入历史会员
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-[#64748B]" />
            导出 Excel
          </button>
          <button
            onClick={() => {
              setForm({
                stationId: defaultSt,
                type: 'personal',
                name: '',
                phone: '',
                address: '',
                zone: data.stations[0]?.zones[0] || '天府二街',
                remainingTickets: 10,
                balance: 0,
                barrelDepositCount: 2,
                companyName: '',
                taxId: '',
                companyBank: '',
                companyAccount: '',
                creditCycle: '月结30天',
              });
              setShowAdd(true);
            }}
            className="flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#08546D] whitespace-nowrap transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            手工录入会员
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="pro-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
              <tr>
                <th className="px-5 py-3 font-semibold">会员 / 类型</th>
                <th className="px-4 py-3 font-semibold">电话</th>
                <th className="px-4 py-3 font-semibold">片区 / 送水地址</th>
                <th className="px-4 py-3 font-semibold text-right">剩余水票</th>
                <th className="px-4 py-3 font-semibold text-right">储值余额</th>
                <th className="px-4 py-3 font-semibold text-right">积分 / 押桶 / 欠桶</th>
                <th className="px-4 py-3 font-semibold">最近订水</th>
                <th className="px-5 py-3 font-semibold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECF2]">
              {scopedMembers.map((m) => (
                <tr key={m.id} className="hover:bg-[#F6F8FA] transition-colors">
                  <td className="px-5 py-3">
                    <div className="font-medium text-[#0C1826]">{m.name}</div>
                    <div className="text-[11px] text-[#64748B]">
                      {m.type === 'corporate' ? `企业 · ${m.creditCycle || '对公结算'}` : '个人会员'}
                      {m.companyName ? ` · ${m.companyName}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-[#0C1826] whitespace-nowrap">{m.phone}</td>
                  <td className="px-4 py-3 max-w-[260px]">
                    <div className="text-[#0C1826]">{m.zone}</div>
                    <div className="text-[11px] text-[#64748B] truncate">{m.address}</div>
                  </td>
                  <td className={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${m.remainingTickets <= 2 ? 'text-rose-700' : 'text-[#0B6E8E]'}`}>
                    {m.remainingTickets} 张
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0C1826]">{fmtMoney(m.balance)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                    {m.points} 分 · 押 {m.barrelDepositCount}
                    {m.owedBarrels > 0 ? (
                      <span className="ml-1.5 font-semibold text-amber-700">· 欠 {m.owedBarrels} 桶</span>
                    ) : (
                      <span className="ml-1.5 text-emerald-700">· 无欠桶</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#64748B] whitespace-nowrap tabular-nums">{fmtTimeShort(m.lastOrderAt)}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {m.owedBarrels > 0 && (
                        <button
                          onClick={() => onRecoverBarrels(m.id, m.owedBarrels)}
                          className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                        >
                          收欠桶平账
                        </button>
                      )}
                      <button
                        onClick={() => onQuickOrderForMember(m)}
                        className="rounded border border-[#DCE3EB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0B6E8E] hover:bg-[#EDF6F9]"
                      >
                        一键叫水
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Member Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0C1826]">手工录入新会员</h3>
              <button onClick={() => setShowAdd(false)} className="text-[#64748B] hover:text-[#0C1826]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#475569] mb-1">会员类型</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as 'personal' | 'corporate' })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                >
                  <option value="personal">个人/家庭会员</option>
                  <option value="corporate">企业大客户（对公/专票）</option>
                </select>
              </div>
              <div>
                <label className="block text-[#475569] mb-1">所属水站</label>
                <select
                  value={form.stationId}
                  onChange={(e) => setForm({ ...form, stationId: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                >
                  {data.stations.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#475569] mb-1">联系人姓名 *</label>
                <input
                  value={form.name || ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                  placeholder="例如：李先生"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">手机号（来电自动识别）*</label>
                <input
                  value={form.phone || ''}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                  placeholder="13800138000"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#475569] mb-1">配送地址 *</label>
                <input
                  value={form.address || ''}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                  placeholder="小区/楼栋/门牌号"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">配送片区（用于自动派单）</label>
                <input
                  value={form.zone || ''}
                  onChange={(e) => setForm({ ...form, zone: e.target.value })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block text-[#475569] mb-1">初始水票（张）</label>
                <input
                  type="number"
                  min={0}
                  value={form.remainingTickets ?? 0}
                  onChange={(e) => setForm({ ...form, remainingTickets: Number(e.target.value) })}
                  className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
              </div>
              {form.type === 'corporate' && (
                <>
                  <div className="sm:col-span-2">
                    <label className="block text-[#475569] mb-1">企业全称</label>
                    <input
                      value={form.companyName || ''}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[#475569] mb-1">纳税人识别号（税号）</label>
                    <input
                      value={form.taxId || ''}
                      onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                      className="w-full rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[#475569] mb-1">结算周期</label>
                    <select
                      value={form.creditCycle || '月结30天'}
                      onChange={(e) => setForm({ ...form, creditCycle: e.target.value })}
                      className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
                    >
                      <option value="月结30天">月结30天</option>
                      <option value="月结15天">月结15天</option>
                      <option value="周结">周结</option>
                      <option value="现结">现结</option>
                    </select>
                  </div>
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowAdd(false)}
                className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569] hover:bg-[#F2F5F8]"
              >
                取消
              </button>
              <button
                disabled={!form.name?.trim() || !form.phone?.trim() || !form.address?.trim()}
                onClick={async () => {
                  if (!form.name?.trim() || !form.phone?.trim() || !form.address?.trim()) return;
                  const ok = await onAddMember({
                    ...form,
                    name: form.name.trim(),
                    phone: form.phone.trim(),
                    address: form.address.trim(),
                  });
                  if (ok !== false) setShowAdd(false);
                }}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D] disabled:opacity-50"
              >
                保存会员档案
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real Excel Batch Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/45 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg bg-white border border-[#DCE3EB] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[#0B6E8E]" />
                <h3 className="text-base font-semibold text-[#0C1826]">Excel 批量导入历史会员</h3>
              </div>
              <button onClick={() => setShowImport(false)} className="text-[#64748B] hover:text-[#0C1826]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-[#F6F8FA] p-4 border border-[#DCE3EB]">
              <div className="text-xs text-[#475569]">
                支持上传 <span className="font-mono font-medium">.xlsx / .xls / .csv</span> 文件，系统自动校验重复手机号并入库。
              </div>
              <button
                onClick={downloadMemberImportTemplate}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B6E8E] hover:underline whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                下载标准导入模板 (.xlsx)
              </button>
            </div>

            <div
              onClick={() => fileRef.current?.click()}
              className="cursor-pointer rounded-lg border-2 border-dashed border-[#CBD5E1] bg-white p-8 text-center hover:border-[#0B6E8E] transition-colors"
            >
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileChange(file);
                }}
              />
              <Upload className="mx-auto h-7 w-7 text-[#64748B]" />
              <div className="mt-2 text-sm font-medium text-[#0C1826]">点击选择 Excel 文件上传</div>
              <div className="mt-1 text-xs text-[#64748B]">自动识别列：姓名、手机号、地址、片区、客户类型、企业名称、税号、剩余水票、储值余额</div>
            </div>

            <div className="flex items-center justify-between">
              <button
                onClick={() => {
                  setImportRows([
                    { name: '陈思远', phone: '13899001122', address: '天府二街 88 号 1 栋 502', zone: '天府二街', type: 'personal', remainingTickets: 12, balance: 180, points: 240, barrelDepositCount: 2 },
                    { name: '蜀味轩行政部（赵婷）', phone: '13999003344', address: '软件园 A 区 4 号楼 2 层', zone: '软件园A区', type: 'corporate', companyName: '成都蜀味轩餐饮有限公司', taxId: '91510100MA69W1108T', remainingTickets: 50, balance: 1200, points: 900, barrelDepositCount: 12 },
                  ]);
                  setImportResult(null);
                }}
                className="text-xs font-medium text-[#0B6E8E] hover:underline"
              >
                或载入 2 条示例历史数据直接预览
              </button>
            </div>

            {importResult && (
              <div className="rounded-md bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800">
                {importResult}
              </div>
            )}

            {importRows.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-medium text-[#0C1826]">解析预览（共 {importRows.length} 条）</div>
                <div className="max-h-52 overflow-auto rounded border border-[#DCE3EB]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F8FA] text-[#64748B] border-b border-[#DCE3EB]">
                      <tr>
                        <th className="px-3 py-2">姓名</th>
                        <th className="px-3 py-2">手机号</th>
                        <th className="px-3 py-2">片区</th>
                        <th className="px-3 py-2">类型</th>
                        <th className="px-3 py-2 text-right">水票</th>
                        <th className="px-3 py-2 text-right">余额</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE3EB]">
                      {importRows.map((r, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2 font-medium text-[#0C1826]">{r.name}</td>
                          <td className="px-3 py-2 font-mono">{r.phone}</td>
                          <td className="px-3 py-2">{r.zone}</td>
                          <td className="px-3 py-2">{r.type === 'corporate' ? '企业' : '个人'}</td>
                          <td className="px-3 py-2 text-right font-mono">{r.remainingTickets}</td>
                          <td className="px-3 py-2 text-right font-mono">¥{r.balance}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setImportRows([])}
                    className="rounded-md border border-[#DCE3EB] px-4 py-2 text-xs text-[#475569]"
                  >
                    清空
                  </button>
                  <button
                    onClick={handleConfirmImport}
                    className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-medium text-white hover:bg-[#08546D]"
                  >
                    确认批量入库
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
