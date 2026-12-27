import { HelpCircle, Menu, PhoneCall, Zap } from 'lucide-react';
import type { NavTab } from './Sidebar';

const TAB_TITLES: Record<NavTab, { section: string; title: string }> = {
  dashboard: { section: '核心运营', title: '经营数据看板' },
  autopilot: { section: '核心运营', title: '自动派单引擎' },
  orders: { section: '核心运营', title: '订单与派单管理' },
  members: { section: '核心运营', title: '会员档案与批量导入' },
  inventory: { section: '核心运营', title: '桶装水库存与空桶台账' },
  manager_mobile: { section: '多端协同', title: '站长掌上极速台' },
  courier: { section: '多端协同', title: '送水工工作台' },
  miniprogram: { section: '多端协同', title: '会员小程序端' },
  finance: { section: '财务与增长', title: '异常统计与财务对账' },
  invoices: { section: '财务与增长', title: '电子发票管理' },
  marketing: { section: '财务与增长', title: '充值优惠与积分营销' },
  stations: { section: '系统设置', title: '分站与门店管理' },
  integrations: { section: '系统设置', title: '系统集成与数据备份' },
  help: { section: '系统设置', title: '操作帮助中心' },
};

interface TopBarProps {
  activeTab: NavTab;
  stationLabel: string;
  onOpenMobileMenu: () => void;
  onQuickPhoneOrder: () => void;
  onOpenManagerMobile: () => void;
  onOpenQuickHelp: () => void;
}

export function TopBar({
  activeTab,
  stationLabel,
  onOpenMobileMenu,
  onQuickPhoneOrder,
  onOpenManagerMobile,
  onOpenQuickHelp,
}: TopBarProps) {
  const info = TAB_TITLES[activeTab];
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#DCE3EB] bg-white px-4 sm:px-6 lg:px-8 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="rounded-md p-2 text-[#435366] hover:bg-slate-100 lg:hidden shrink-0"
          aria-label="打开菜单"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2.5 text-sm min-w-0 truncate">
          <span className="hidden sm:inline text-[#66788A] whitespace-nowrap shrink-0">{info.section}</span>
          <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">/</span>
          <span className="font-bold text-[#0C1826] truncate">{info.title}</span>
          <span className="hidden md:inline text-[#CBD5E1]" aria-hidden="true">·</span>
          <span className="hidden md:inline text-xs text-[#66788A] truncate">{stationLabel}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenQuickHelp}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3 py-2 text-xs font-medium text-[#0C1826] transition-colors hover:bg-[#F2F5F8] whitespace-nowrap shrink-0"
          title="查看本页操作向导与业务流程图"
        >
          <HelpCircle className="h-3.5 w-3.5 text-[#0B6E8E]" />
          <span className="hidden sm:inline">使用帮助</span>
        </button>
        <button
          onClick={onOpenManagerMobile}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 text-xs font-medium text-[#0C1826] transition-colors hover:bg-[#F2F5F8] whitespace-nowrap shrink-0"
        >
          <Zap className="h-3.5 w-3.5 text-[#0B6E8E]" />
          掌上极速台
        </button>
        <button
          onClick={onQuickPhoneOrder}
          className="inline-flex items-center gap-2 rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#08546D] whitespace-nowrap shrink-0"
        >
          <PhoneCall className="h-3.5 w-3.5" />
          来电一键录单
        </button>
      </div>
    </header>
  );
}
