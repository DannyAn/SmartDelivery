import { useState } from 'react';
import { ArrowRight, BookOpen, HelpCircle, Search } from 'lucide-react';
import type { NavTab } from './Sidebar';
import { WorkflowMap } from './WorkflowMap';

interface GuideItem {
  role: 'member' | 'courier' | 'manager';
  title: string;
  steps: string[];
  tip: string;
  targetTab?: NavTab;
  action?: 'quick_order' | 'manager_mobile';
  actionLabel: string;
}

const GUIDES: GuideItem[] = [
  {
    role: 'member',
    title: '客户怎么用微信自己叫水、查余票？',
    steps: [
      '打开「清泉智送」小程序，输手机号登录就能看到自己还剩多少水票和余额。',
      '选好要喝的桶装水和桶数，点下单（支持用票抵扣、微信转账或公司月结）。',
      '系统马上自动找送水工，送水工出发后客户手机会收到短信提醒。',
    ],
    tip: '老客户还能设置「每隔几天自动送水」，到点自动来单，不用每次打电话。',
    targetTab: 'miniprogram',
    actionLabel: '打开小程序演示',
  },
  {
    role: 'member',
    title: '客户怎么充值办票、换礼品、要发票？',
    steps: [
      '在小程序「充值/积分」里选套餐，办完后水票和赠金马上到账。',
      '每买 1 桶水送 10 积分，积分能换抽水器、清洗券或免费水。',
      '公司报销想开发票，点已完成订单旁边的「一键开票」就能预览打印。',
    ],
    tip: '水票快用完（剩 2 张以内）时，系统会自动发短信和优惠券提醒复购。',
    targetTab: 'marketing',
    actionLabel: '看充值与优惠券',
  },
  {
    role: 'courier',
    title: '送水工怎么接单、怎么出发？',
    steps: [
      '新订单进来后，送水工企业微信会弹出卡片，写清楚客户电话、地址和几桶水。',
      '送水工只需要点一个大按钮「立即接单」，出门再点一下「出发配送」。',
      '超过 10 分钟没接单，系统会自动转给同片区另一位送水工，不耽误送水。',
    ],
    tip: '按钮做得又大又清楚，不用打字，年纪大的师傅用两天就熟了。',
    targetTab: 'courier',
    actionLabel: '看送水工工作台',
  },
  {
    role: 'courier',
    title: '送到以后怎么回单、记空桶、报异常？',
    steps: [
      '把水送到客户门口后，点「回单确认」，填一下这次收回几个空桶。',
      '少收的空桶系统会自动记成「欠桶」，下次派单时会提醒师傅顺手带回来。',
      '遇到没人接电话、桶破了漏水，点「报异常」选个原因，自动交给站长处理。',
    ],
    tip: '每完成一次回单，提成就自动记在师傅名下，月底发工资不用对着本子数。',
    targetTab: 'courier',
    actionLabel: '去演练回单操作',
  },
  {
    role: 'manager',
    title: '站长接电话怎么 3 秒录单、导入老客户？',
    steps: [
      '接到老客户电话，点右上角「来电一键录单」，直接输入手机后 4 位。',
      '和客户核对一下姓名和地址，点击确认后点「下单并自动推送企微」就行。',
      '第一次使用前，在「会员档案」下载表格模板，把旧账本里的老客户一次导入。',
    ],
    tip: '导入时一定要把「片区」写清楚，这样系统才知道该自动派给哪个送水工。',
    action: 'quick_order',
    actionLabel: '马上试试尾号录单',
  },
  {
    role: 'manager',
    title: '站长平时怎么管仓库、对账、防数据丢失？',
    steps: [
      '平时不用盯电脑，只有收款码待确认、异常挂起单才会提醒到「掌上极速台」。',
      '仓库满桶和空桶每次回单会自动加减；水厂补货后点「补货/盘点」更新即可。',
      '下班前在「财务对账」核销今日收款，每周在「系统集成」点一次数据备份。',
    ],
    tip: '如果出门在外没带电脑，用手机打开「站长掌上极速台」就能处理所有急事。',
    action: 'manager_mobile',
    actionLabel: '打开掌上极速台',
  },
];

const FAQS = [
  {
    q: '我不太会用电脑，每天要一直盯着屏幕吗？',
    a: '不用。开启自动派单后，接单、派单、发短信都是系统自己跑。您只需要在出门或有空时看看有没有异常提醒，点一下就行。',
  },
  {
    q: '送水工年纪大，手机操作会不会太复杂？',
    a: '一点不复杂。平时他们只需要点三个大按钮：「立即接单」→「出发配送」→「回单确认（填收了几个空桶）」。',
  },
  {
    q: '客户家里没空桶、欠了桶怎么办？',
    a: '回单时填实际收回几个桶就行，差的数量系统会自动记成「欠桶」，下次这个客户再叫水时，会专门提醒送水工记得把欠桶收回来。',
  },
  {
    q: '我临时出门逛公园，店里突然来了急单怎么办？',
    a: '用手机打开「站长掌上极速台」（可挂在企业微信里），把客户微信里发的一句话粘进去就能秒下单派单，还能核销收款码和处理异常单。',
  },
  {
    q: '以后电脑坏了或者换新电脑，客户账本会丢吗？',
    a: '在「系统集成与数据备份」里随时可以一键把全部会员、水票和订单导出存盘，换新电脑导入一下就能原样恢复。',
  },
];

interface HelpCenterViewProps {
  onNavigate: (tab: NavTab) => void;
  onQuickPhoneOrder: () => void;
  onOpenManagerMobile: () => void;
}

export function HelpCenterView({ onNavigate, onQuickPhoneOrder, onOpenManagerMobile }: HelpCenterViewProps) {
  const [role, setRole] = useState<'all' | 'member' | 'courier' | 'manager'>('all');
  const [q, setQ] = useState('');

  const list = GUIDES.filter((g) => {
    if (role !== 'all' && g.role !== role) return false;
    if (q.trim()) {
      const k = q.trim().toLowerCase();
      return (
        g.title.toLowerCase().includes(k) ||
        g.steps.some((s) => s.toLowerCase().includes(k)) ||
        g.tip.toLowerCase().includes(k)
      );
    }
    return true;
  });

  const ROLE_NAME: Record<string, string> = {
    member: '定水会员怎么用',
    courier: '送水工怎么操作',
    manager: '站长平时怎么管',
  };

  return (
    <div className="space-y-6">
      {/* Top Hero Interactive Visual Flowchart */}
      <WorkflowMap
        onNavigate={onNavigate}
        onQuickPhoneOrder={onQuickPhoneOrder}
        onOpenManagerMobile={onOpenManagerMobile}
      />

      {/* Filter & Search bar for role-by-role plain-language guides */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
        <div className="inline-flex rounded-lg bg-[#E6ECF2] p-1 text-xs self-start flex-wrap">
          {[
            { id: 'all', label: '全部操作手册' },
            { id: 'manager', label: '站长怎么管' },
            { id: 'courier', label: '送水工怎么送' },
            { id: 'member', label: '客户怎么买' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setRole(t.id as typeof role)}
              className={`rounded-md px-3 py-1.5 font-medium whitespace-nowrap transition-colors ${
                role === t.id ? 'bg-white text-[#0C1826] font-semibold shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜关键词，如：回单、欠桶、尾号、备份"
            className="w-full rounded-md border border-[#DCE3EB] bg-white pl-9 pr-3 py-2 text-xs text-[#0C1826] focus:border-[#0B6E8E] focus:outline-none"
          />
        </div>
      </div>

      {/* Role-by-role plain-language cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {list.length === 0 ? (
          <div className="lg:col-span-2 pro-card p-12 text-center text-xs text-[#64748B]">
            未找到匹配的操作指南，请尝试搜索“回单”、“欠桶”或“发票”。
          </div>
        ) : (
          list.map((g, idx) => (
            <div key={idx} className="pro-card p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#0B6E8E] font-semibold">
                    <BookOpen className="h-3.5 w-3.5" />
                    {ROLE_NAME[g.role]}
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-[#0C1826]">{g.title}</h3>
                </div>
                <ol className="space-y-2.5">
                  {g.steps.map((s, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs text-[#334155] leading-relaxed">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#0C1826] text-[11px] font-bold text-white shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
                <div className="rounded-md bg-[#F6F8FA] border border-[#DCE3EB] px-3.5 py-2.5 text-xs text-[#475569] leading-relaxed">
                  <span className="font-semibold text-[#0C1826]">小贴士：</span>
                  {g.tip}
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6ECF2]">
                <button
                  type="button"
                  onClick={() => {
                    if (g.action === 'quick_order') onQuickPhoneOrder();
                    else if (g.action === 'manager_mobile') onOpenManagerMobile();
                    else if (g.targetTab) onNavigate(g.targetTab);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B6E8E] hover:underline"
                >
                  {g.actionLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Plain-language FAQ */}
      <div className="pro-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-[#0B6E8E]" />
          <h2 className="text-base font-bold text-[#0C1826]">新手最常问的 5 个问题</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FAQS.map((item) => (
            <div key={item.q} className="rounded-md border border-[#DCE3EB] bg-[#F6F8FA] p-4 space-y-1.5">
              <div className="text-xs font-bold text-[#0C1826]">问：{item.q}</div>
              <p className="text-xs text-[#475569] leading-relaxed">答：{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
