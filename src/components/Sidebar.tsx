import {
  Activity,
  BarChart3,
  Building2,
  ClipboardList,
  CreditCard,
  Droplets,
  Gift,
  HelpCircle,
  Layers,
  Receipt,
  Settings,
  Smartphone,
  Truck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { RoleMode, Station } from '../types';

export type NavTab =
  | 'dashboard'
  | 'autopilot'
  | 'orders'
  | 'members'
  | 'inventory'
  | 'courier'
  | 'manager_mobile'
  | 'miniprogram'
  | 'finance'
  | 'invoices'
  | 'marketing'
  | 'stations'
  | 'integrations'
  | 'help';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  role: RoleMode;
  onChangeRole: (role: RoleMode) => void;
  stations: Station[];
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
  exceptionCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_GROUPS: {
  label: string;
  items: { id: NavTab; label: string; icon: typeof BarChart3; badgeKey?: 'exception' }[];
}[] = [
  {
    label: '核心运营',
    items: [
      { id: 'dashboard', label: '经营数据看板', icon: BarChart3 },
      { id: 'autopilot', label: '自动派单引擎', icon: Activity },
      { id: 'orders', label: '订单与派单', icon: ClipboardList, badgeKey: 'exception' },
      { id: 'members', label: '会员与档案导入', icon: Users },
      { id: 'inventory', label: '桶装水库存管理', icon: Layers },
    ],
  },
  {
    label: '多端协同',
    items: [
      { id: 'manager_mobile', label: '站长掌上极速台', icon: Zap },
      { id: 'courier', label: '送水工工作台', icon: Truck },
      { id: 'miniprogram', label: '会员小程序端', icon: Smartphone },
    ],
  },
  {
    label: '财务与增长',
    items: [
      { id: 'finance', label: '异常与财务对账', icon: CreditCard },
      { id: 'invoices', label: '电子发票管理', icon: Receipt },
      { id: 'marketing', label: '充值与积分营销', icon: Gift },
    ],
  },
  {
    label: '系统设置',
    items: [
      { id: 'integrations', label: '系统集成与备份', icon: Settings },
      { id: 'stations', label: '分站与门店管理', icon: Building2 },
      { id: 'help', label: '操作帮助中心', icon: HelpCircle },
    ],
  },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  role,
  onChangeRole,
  stations,
  selectedStationId,
  onSelectStation,
  exceptionCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (id: NavTab) => {
    onSelectTab(id);
    onCloseMobile();
  };
  const isSingleStation = stations.length <= 1;

  const content = (
    <div className="flex h-full w-60 flex-col bg-[#0C1826] text-[#CBD5E1] border-r border-[#1A2B3F]">
      {/* Brand mark */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#1A2B3F]">
        <button
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left focus:outline-none whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0E7C9E] text-white shrink-0">
            <Droplets className="h-4.5 w-4.5" strokeWidth={2.2} />
          </span>
          <span className="text-[17px] font-bold tracking-wide text-white">清泉智送</span>
        </button>
        <button
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#172A3E] lg:hidden"
          aria-label="关闭菜单"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Store & role selector */}
      <div className="px-4 py-4 border-b border-[#1A2B3F] space-y-3">
        <div>
          <label className="block text-[11px] font-medium text-[#7C93AA] mb-1.5">当前操作角色</label>
          <select
            value={role}
            onChange={(e) => {
              const nextRole = e.target.value as RoleMode;
              onChangeRole(nextRole);
              if (nextRole === 'courier') handleSelect('courier');
              else if (nextRole === 'member') handleSelect('miniprogram');
              else if (nextRole === 'station_manager' && selectedStationId === 'all') {
                onSelectStation(stations[0]?.id || 'st-gaoxin');
              }
            }}
            className="w-full rounded-md border border-[#24394F] bg-[#132336] px-2.5 py-2 text-xs font-medium text-white focus:border-[#0E7C9E] focus:outline-none"
          >
            <option value="super_admin">总店超级站长</option>
            {!isSingleStation && <option value="station_manager">分站站长（数据隔离）</option>}
            <option value="courier">送水工工作台</option>
            <option value="member">会员小程序端</option>
          </select>
        </div>

        {isSingleStation ? (
          <div className="rounded-md bg-[#122234] border border-[#1E3349] px-3 py-2 text-xs">
            <div className="font-semibold text-white truncate">{stations[0]?.name || '高新旗舰总站'}</div>
            <div className="text-[11px] text-[#7C93AA] mt-0.5">当前营业门店</div>
          </div>
        ) : (
          <div>
            <label className="block text-[11px] font-medium text-[#7C93AA] mb-1.5">切换门店</label>
            <select
              value={selectedStationId}
              onChange={(e) => onSelectStation(e.target.value)}
              className="w-full rounded-md border border-[#24394F] bg-[#132336] px-2.5 py-2 text-xs font-medium text-white focus:border-[#0E7C9E] focus:outline-none"
            >
              {role === 'super_admin' && <option value="all">全部水站（{stations.length} 家）</option>}
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.code}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-2 text-[11px] font-medium text-[#6C849C]">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const showCount = item.badgeKey === 'exception' && exceptionCount > 0;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-[13px] transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#15344D] text-white font-semibold'
                        : 'text-[#A6B8CA] hover:bg-[#132538] hover:text-white font-normal'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#38BDF8]' : 'text-[#6E869E]'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {showCount && (
                      <span className="text-[11px] font-mono tabular-nums font-bold text-[#FB7185] shrink-0 ml-2">
                        {exceptionCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Quiet commercial footer */}
      <div className="border-t border-[#1A2B3F] px-5 py-3.5 text-[11px] text-[#6C849C]">
        清泉智送 · 水站商业管理系统
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block h-screen sticky top-0 shrink-0 no-print">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-950/60" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
