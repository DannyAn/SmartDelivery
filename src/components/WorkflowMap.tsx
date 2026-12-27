import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  PhoneCall,
  Receipt,
  Smartphone,
  Truck,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import type { NavTab } from './Sidebar';

interface FlowStep {
  num: string;
  title: string;
  role: string;
  summary: string;
  whenToUse: string;
  icon: typeof PhoneCall;
  tab?: NavTab;
  action?: 'quick_order' | 'manager_mobile';
  actionLabel: string;
  accent?: 'teal' | 'navy' | 'emerald' | 'amber';
}

const MAIN_FLOW: FlowStep[] = [
  {
    num: '1',
    title: '客户要水',
    role: '定水会员',
    summary: '客户打电话、发微信或自己打开小程序点“叫水”。',
    whenToUse: '老客户常用水种和地址都会记住',
    icon: Smartphone,
    tab: 'miniprogram',
    actionLabel: '看小程序',
    accent: 'teal',
  },
  {
    num: '2',
    title: '快速接单',
    role: '站长',
    summary: '接电话后输入手机后 4 位，核对姓名和地址后点确认。',
    whenToUse: '新客户也能一边下单一边建档',
    icon: PhoneCall,
    action: 'quick_order',
    actionLabel: '试一下录单',
    accent: 'navy',
  },
  {
    num: '3',
    title: '自动派单',
    role: '系统自动',
    summary: '系统按片区自动找最闲的送水工，并推送企业微信提醒。',
    whenToUse: '不用站长自己在微信群里喊人',
    icon: Zap,
    tab: 'autopilot',
    actionLabel: '看自动派单',
    accent: 'teal',
  },
  {
    num: '4',
    title: '接单送水',
    role: '送水工',
    summary: '送水工手机点「接单」和「出发」，客户自动收到短信。',
    whenToUse: '10 分钟没人接单会自动转给别人',
    icon: Truck,
    tab: 'courier',
    actionLabel: '看送水工端',
    accent: 'navy',
  },
  {
    num: '5',
    title: '回单记桶',
    role: '送水工',
    summary: '水送到后点「回单」，填收回几个空桶，欠桶自动记在客户名下。',
    whenToUse: '库存满桶自动减，空桶自动加',
    icon: ClipboardCheck,
    tab: 'courier',
    actionLabel: '去回单操作',
    accent: 'emerald',
  },
  {
    num: '6',
    title: '对账开票',
    role: '站长',
    summary: '每天自动算好送水工提成、毛利和收款，月底一键开电子发票。',
    whenToUse: '账本清清楚楚，不用半夜翻本子',
    icon: Receipt,
    tab: 'finance',
    actionLabel: '看对账中心',
    accent: 'emerald',
  },
];

const ONBOARD_FLOW: FlowStep[] = [
  {
    num: '1',
    title: '导入老客户',
    role: '站长（仅一次）',
    summary: '把以前记在 Excel 或本子上的会员名单、水票数批量导入系统。',
    whenToUse: '搬进系统后，以后来电都能秒查到',
    icon: FileSpreadsheet,
    tab: 'members',
    actionLabel: '去导入会员',
    accent: 'teal',
  },
  {
    num: '2',
    title: '绑定送水工',
    role: '站长（仅一次）',
    summary: '把送水工手机号和负责的片区登记好，关联企业微信即可接单。',
    whenToUse: '新员工入职随时加进来，离职随时停用',
    icon: Users,
    tab: 'integrations',
    actionLabel: '去管理员工',
    accent: 'navy',
  },
  {
    num: '3',
    title: '发水票锁客',
    role: '站长',
    summary: '给老客户办充值套餐或水票，平时余额少时系统发优惠券提醒复购。',
    whenToUse: '客户手里有票，下次叫水自然还找你',
    icon: Wallet,
    tab: 'marketing',
    actionLabel: '看充值营销',
    accent: 'emerald',
  },
];

const EXCEPTION_FLOW: FlowStep[] = [
  {
    num: '1',
    title: '遇到特殊情况',
    role: '送水工 / 客户',
    summary: '如客户不在家、桶破漏水、或者客户扫收款码转了账等待核对。',
    whenToUse: '送水工点「报异常」并写一句原因',
    icon: AlertTriangle,
    tab: 'courier',
    actionLabel: '看异常上报',
    accent: 'amber',
  },
  {
    num: '2',
    title: '自动推送提醒',
    role: '系统自动',
    summary: '普通单照常流转，只有需要站长拍板的单子才推到手机待办里。',
    whenToUse: '站长在外面溜达也能第一时间知道',
    icon: Smartphone,
    action: 'manager_mobile',
    actionLabel: '开掌上极速台',
    accent: 'teal',
  },
  {
    num: '3',
    title: '点一下就处理',
    role: '站长',
    summary: '手机上点「确认已到账」「核销闭环」或「取消退回」，当场搞定。',
    whenToUse: '不用匆忙赶回店里开电脑',
    icon: CheckCircle2,
    action: 'manager_mobile',
    actionLabel: '立即演练',
    accent: 'emerald',
  },
];

interface WorkflowMapProps {
  onNavigate: (tab: NavTab) => void;
  onQuickPhoneOrder: () => void;
  onOpenManagerMobile: () => void;
}

const ACCENT_STYLES: Record<string, { num: string; role: string; border: string }> = {
  teal: { num: 'bg-[#0B6E8E] text-white', role: 'text-[#0B6E8E]', border: 'border-[#DCE3EB]' },
  navy: { num: 'bg-[#0C1826] text-white', role: 'text-[#0C1826]', border: 'border-[#DCE3EB]' },
  emerald: { num: 'bg-emerald-700 text-white', role: 'text-emerald-700', border: 'border-[#DCE3EB]' },
  amber: { num: 'bg-amber-600 text-white', role: 'text-amber-700', border: 'border-amber-200' },
};

export function WorkflowMap({ onNavigate, onQuickPhoneOrder, onOpenManagerMobile }: WorkflowMapProps) {
  const [flowId, setFlowId] = useState<'main' | 'onboard' | 'exception'>('main');

  const steps = flowId === 'main' ? MAIN_FLOW : flowId === 'onboard' ? ONBOARD_FLOW : EXCEPTION_FLOW;

  const triggerStep = (s: FlowStep) => {
    if (s.action === 'quick_order') {
      onQuickPhoneOrder();
    } else if (s.action === 'manager_mobile') {
      onOpenManagerMobile();
    } else if (s.tab) {
      onNavigate(s.tab);
    }
  };

  return (
    <div className="pro-card p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0C1826]">一图看懂核心业务流程（点击每一步可直接操作）</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            不用记复杂菜单，按数字 1 → 2 → 3 顺着走一遍，就能把整个水站的生意转起来。
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-[#E6ECF2] p-1 text-xs self-start shrink-0">
          {[
            { id: 'main', label: '日常卖水 6 步图' },
            { id: 'onboard', label: '第一次开业 3 步' },
            { id: 'exception', label: '异常与收款核销' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setFlowId(t.id as typeof flowId)}
              className={`rounded-md px-3 py-1.5 font-medium whitespace-nowrap transition-colors ${
                flowId === t.id ? 'bg-white text-[#0C1826] font-semibold shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Flowchart Grid with Visual Connectors */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${flowId === 'main' ? 'xl:grid-cols-6' : 'lg:grid-cols-3'} gap-3`}>
        {steps.map((s, idx) => {
          const Icon = s.icon;
          const style = ACCENT_STYLES[s.accent || 'teal'];
          const isLast = idx === steps.length - 1;
          return (
            <div key={s.num + s.title} className="relative flex flex-col">
              <button
                type="button"
                onClick={() => triggerStep(s)}
                className={`group flex-1 text-left rounded-lg border ${style.border} bg-[#F6F8FA] p-4 hover:bg-white hover:border-[#0B6E8E] hover:shadow-sm transition-all flex flex-col justify-between gap-3`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold tabular-nums shrink-0 ${style.num}`}>
                      {s.num}
                    </span>
                    <Icon className={`h-4 w-4 shrink-0 ${style.role}`} />
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-[#64748B]">谁来做：{s.role}</div>
                    <div className="mt-0.5 text-sm font-bold text-[#0C1826] group-hover:text-[#0B6E8E] transition-colors">
                      {s.title}
                    </div>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">{s.summary}</p>
                </div>

                <div className="pt-2.5 border-t border-[#DCE3EB] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#64748B] truncate">{s.whenToUse}</span>
                </div>

                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B6E8E]">
                  {s.actionLabel}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>

              {!isLast && (
                <div
                  aria-hidden="true"
                  className={`hidden ${flowId === 'main' ? 'xl:flex' : 'lg:flex'} items-center justify-center absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 h-5 w-5 rounded-full bg-white border border-[#DCE3EB] text-[#0B6E8E] shadow-xs`}
                >
                  <ArrowRight className="h-3 w-3" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Plain-language exception detour callout on main flow */}
      {flowId === 'main' && (
        <div className="rounded-md border border-amber-200 bg-amber-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
          <div className="flex items-start sm:items-center gap-2 text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <span className="font-semibold">遇到意外怎么办？</span>
              送水工 10 分钟没接单会自动转派别人；遇到没人接电话、桶破了或要核对转账，系统会直接推到「站长掌上极速台」，点一下就处理好。
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFlowId('exception')}
            className="text-amber-800 font-semibold hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            查看异常处理流程图 →
          </button>
        </div>
      )}
    </div>
  );
}
