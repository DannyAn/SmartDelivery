import * as XLSX from 'xlsx';
import type { ExceptionType, OrderStatus } from '../types';

export function fmtMoney(val: number): string {
  return `¥${Number(val || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtTimeShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  if (diffMin < 1440) return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fmtDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; textClass: string; dotClass: string }> = {
  pending_dispatch: { label: '待派单', textClass: 'text-amber-700', dotClass: 'bg-amber-500' },
  dispatched: { label: '已派单待接', textClass: 'text-[#0B6E8E]', dotClass: 'bg-[#0B6E8E]' },
  accepted: { label: '已接单', textClass: 'text-sky-700', dotClass: 'bg-sky-600' },
  delivering: { label: '配送中', textClass: 'text-indigo-700', dotClass: 'bg-indigo-600' },
  completed: { label: '已完成回单', textClass: 'text-emerald-700', dotClass: 'bg-emerald-600' },
  exception: { label: '异常挂起', textClass: 'text-rose-700', dotClass: 'bg-rose-600' },
  cancelled: { label: '已取消退回', textClass: 'text-slate-500', dotClass: 'bg-slate-400' },
};

export const EXCEPTION_LABEL: Record<ExceptionType, string> = {
  timeout_unaccepted: '超时未接单',
  no_answer: '无人接听',
  customer_reschedule: '客户改期',
  address_error: '地址有误',
  damaged_barrel: '桶身破损渗水',
  amount_mismatch: '账实/空桶不符',
  rejected: '客户拒收',
};

export const PAYMENT_LABEL: Record<string, string> = {
  ticket: '水票抵扣',
  balance: '储值余额',
  wechat_pay: '微信支付',
  alipay: '支付宝',
  qr_manual: '收款码转账（待核销）',
  corporate_credit: '企业月结挂账',
  cod: '货到付款',
};

export const SOURCE_LABEL: Record<string, string> = {
  phone: '电话叫水',
  miniprogram: '微信小程序',
  auto_recurring: '周期自动单',
  manager: '站长手工单',
};

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, unknown>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function downloadMemberImportTemplate() {
  const sample = [
    {
      姓名: '周文涛',
      手机号: '13800138901',
      地址: '天府二街 199 号吉瑞中心 3 栋 1201',
      片区: '天府二街',
      客户类型: '个人',
      企业名称: '',
      税号: '',
      剩余水票: 10,
      储值余额: 200,
      积分: 300,
      押桶数量: 2,
    },
    {
      姓名: '青云创投行政（李娜）',
      手机号: '13900139902',
      地址: '软件园 A 区 8 号楼 15 层',
      片区: '软件园A区',
      客户类型: '企业',
      企业名称: '成都青云创投管理有限公司',
      税号: '91510100MA68Y7723K',
      剩余水票: 40,
      储值余额: 1500,
      积分: 1200,
      押桶数量: 10,
    },
  ];
  exportToExcel('清泉智送_历史会员导入模板.xlsx', '会员导入模板', sample);
}
