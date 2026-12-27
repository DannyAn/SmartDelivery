import { ArrowRight, BookOpen, HelpCircle, X } from 'lucide-react';
import type { NavTab } from './Sidebar';

interface PageHelpInfo {
  title: string;
  oneLine: string;
  steps: string[];
  activeFlowStep: number; // 1..6 matching daily flow
}

const PAGE_HELP: Record<NavTab, PageHelpInfo> = {
  dashboard: {
    title: '经营数据看板',
    oneLine: '每天打开电脑看一眼：送了多少桶、赚了多少钱、有没有急事要管。',
    steps: [
      '看上面 4 个大数字：今日送水量、营业额、净毛利、待结账单与欠空桶。',
      '看下面的「卖水 6 步流程图」，点任意一步就能直接跳过去干活。',
      '下班前点右上角「打印日结单」或「导出 Excel 日报」留底。',
    ],
    activeFlowStep: 6,
  },
  autopilot: {
    title: '自动派单引擎',
    oneLine: '把“接单找人”交给电脑自动干，站长不用再一直盯着微信群。',
    steps: [
      '保持下面的自动化规则处于“开启”状态，常规订单会自动派给本片区送水工。',
      '想试效果？右上角选一个客户，点「一键触发来电自动流转」看它怎么秒派单。',
      '如果送水工超时没接，系统会自动催办并转派别人，不用您人工介入。',
    ],
    activeFlowStep: 3,
  },
  orders: {
    title: '订单与派单管理',
    oneLine: '所有电话单、小程序单都在这里，想查哪一单、改派谁一眼看清。',
    steps: [
      '在上方筛选状态（比如只看“异常”或“配送中”）。',
      '点任意一行订单，可以查看详情、打印送水单、或者取消退回。',
      '遇到临时情况点「改派」就能把单子转给其他送水工。',
    ],
    activeFlowStep: 3,
  },
  members: {
    title: '会员档案与批量导入',
    oneLine: '这是您的客户通讯录，谁家剩多少水票、欠几个空桶全记在这里。',
    steps: [
      '第一次用：点「Excel 批量导入」，把原来的老客户名单一次性导进来。',
      '客户欠了空桶会在列表标红/标黄，下次收回来点「收欠桶」就清零。',
      '点客户右侧「来电下单」，直接带出地址和水票帮他下单。',
    ],
    activeFlowStep: 2,
  },
  inventory: {
    title: '桶装水库存与空桶台账',
    oneLine: '管好仓库里的满桶和空桶，避免水卖断货或者空桶对不上。',
    steps: [
      '满桶数少于安全线会提醒，水厂送来新水后点「补货/盘点」加上去。',
      '送水工每次回单，系统自动扣减满桶、增加空桶，不用您手工加减。',
      '发现坏桶漏水，在这里登记报损，账面数量和仓库实物随时一致。',
    ],
    activeFlowStep: 5,
  },
  manager_mobile: {
    title: '站长掌上极速台',
    oneLine: '站长出门在外时用手机看这里，只处理真正要您拍板的急事。',
    steps: [
      '「待处理」只放收款码待确认、异常单和超时单；空着说明店里一切正常。',
      '「极速录单」能直接把客户微信里发的一句话粘贴进来，自动识别下单。',
      '点击「复制企微链接」贴到企业微信里，手机点开就能用。',
    ],
    activeFlowStep: 2,
  },
  courier: {
    title: '送水工工作台',
    oneLine: '这是送水工手机看到的页面，大按钮操作，年纪大也能很快学会。',
    steps: [
      '收到新单点「立即接单」，出门点「出发配送」，客户自动收到短信。',
      '送到后点「回单确认」，填收回几个空桶就行，系统自动算提成。',
      '遇到没人接或破桶，点「报异常」写一句原因，订单会自动转给站长处理。',
    ],
    activeFlowStep: 4,
  },
  miniprogram: {
    title: '会员小程序端',
    oneLine: '老客户在微信里自己点叫水、查余票、充值和申请发票，省得天天打电话。',
    steps: [
      '左上角可以切换不同会员，或者点「新会员注册」体验新客户进店。',
      '选好水种和桶数点下单，会立刻进入系统并自动派给送水工。',
      '也能给老客户设「周期送水」（比如每周三自动送 2 桶），客户更省心。',
    ],
    activeFlowStep: 1,
  },
  finance: {
    title: '异常统计与财务对账',
    oneLine: '查清今天收了多少钱、哪笔单子还没收款、每个送水工该发多少提成。',
    steps: [
      '有收款码转账的单子，核对微信/支付宝到账后点「确认到账」。',
      '异常订单处理完毕后点「核销闭环」，统计里会同步更新。',
      '月底点导出 Excel，直接交给会计或发工资。',
    ],
    activeFlowStep: 6,
  },
  invoices: {
    title: '电子发票管理',
    oneLine: '企业大客户要发票不用愁，在这里录入抬头就能预览和打印电子票。',
    steps: [
      '点「开具电子发票」，输入手机尾号或企业名称选好客户。',
      '普通客户选电子普票，公司对公报销选增值税专票并填好税号。',
      '开好后点「预览/打印」即可导出 PDF 发给客户。',
    ],
    activeFlowStep: 6,
  },
  marketing: {
    title: '充值优惠与积分营销',
    oneLine: '卖水票、送积分、发优惠券，让老客户一直留在您店里买水。',
    steps: [
      '顶部先搜索选中要操作的会员（支持输入手机尾号）。',
      '点充值套餐帮客户办储值，赠金和水票马上到账。',
      '想做活动时新建一张优惠券，一键发给全部老客户或快没水的客户。',
    ],
    activeFlowStep: 6,
  },
  stations: {
    title: '分站与门店管理',
    oneLine: '现在先跑顺总店，以后生意大了想开分店，直接在这里加门店就行。',
    steps: [
      '每个分站的数据、送水工和利润都能分开核算，互不串账。',
      '暂时只有 1 家店不用折腾这里，放心把「高新旗舰总站」运转好即可。',
    ],
    activeFlowStep: 6,
  },
  integrations: {
    title: '系统集成与数据备份',
    oneLine: '设置企业微信提醒、短信通知、Windows 电脑安装和数据备份。',
    steps: [
      '配置好企业微信机器人地址后，点「发送测试消息」确认手机能收到提醒。',
      '建议每周点一次「导出数据备份」，把账本存一份在自己电脑里更安心。',
      '可在这里下载 Windows 安装脚本和微信小程序源码包。',
    ],
    activeFlowStep: 3,
  },
  help: {
    title: '操作帮助中心',
    oneLine: '这里汇总了全流程示意图、三种角色的使用手册和常见问题解答。',
    steps: [
      '先看最上面的「卖水 6 步流程图」，点每一步都能直接跳过去试试。',
      '按「会员 / 送水工 / 站长」切换，看各自最常用的操作步骤。',
    ],
    activeFlowStep: 1,
  },
};

const COMPACT_STEPS = [
  { num: 1, label: '客户要水', tab: 'miniprogram' as NavTab },
  { num: 2, label: '尾号录单', action: 'quick_order' as const },
  { num: 3, label: '自动派单', tab: 'autopilot' as NavTab },
  { num: 4, label: '接单出发', tab: 'courier' as NavTab },
  { num: 5, label: '回单记桶', tab: 'courier' as NavTab },
  { num: 6, label: '对账开票', tab: 'finance' as NavTab },
];

interface QuickHelpDrawerProps {
  activeTab: NavTab;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onQuickPhoneOrder: () => void;
}

export function QuickHelpDrawer({ activeTab, onClose, onNavigate, onQuickPhoneOrder }: QuickHelpDrawerProps) {
  const info = PAGE_HELP[activeTab] || PAGE_HELP.dashboard;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0C1826]/45 no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white h-full border-l border-[#DCE3EB] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#0C1826] text-white shrink-0">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#5EC2DF]" />
            <div>
              <div className="text-sm font-bold">当前页面操作向导</div>
              <div className="text-[11px] text-white/75">{info.title}</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-md border border-white/25 bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20"
            aria-label="关闭帮助"
          >
            <X className="h-3.5 w-3.5" />
            关闭
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Plain-language summary */}
          <div className="rounded-lg bg-[#EDF6F9] border border-[#0B6E8E]/20 p-4 space-y-1.5">
            <div className="text-[11px] font-semibold text-[#0B6E8E]">一句话看懂这一页</div>
            <p className="text-sm font-medium text-[#0C1826] leading-relaxed">{info.oneLine}</p>
          </div>

          {/* 3-step guide */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-[#0C1826]">照着这几步操作就行：</div>
            <ol className="space-y-2.5">
              {info.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 rounded-md border border-[#DCE3EB] bg-[#F6F8FA] p-3 text-xs text-[#334155] leading-relaxed">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#0C1826] text-[11px] font-bold text-white shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Mini Flowchart showing where you are */}
          <div className="space-y-2.5 pt-2 border-t border-[#DCE3EB]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#0C1826]">整站卖水 6 步流程（您目前在第 {info.activeFlowStep} 步）</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {COMPACT_STEPS.map((st) => {
                const isHere = st.num === info.activeFlowStep;
                return (
                  <button
                    key={st.num}
                    type="button"
                    onClick={() => {
                      onClose();
                      if (st.action === 'quick_order') onQuickPhoneOrder();
                      else if (st.tab) onNavigate(st.tab);
                    }}
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                      isHere
                        ? 'border-[#0B6E8E] bg-[#EDF6F9] text-[#0B6E8E] font-bold'
                        : 'border-[#DCE3EB] bg-white text-[#475569] hover:border-[#0B6E8E] hover:text-[#0C1826]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold shrink-0 ${
                        isHere ? 'bg-[#0B6E8E] text-white' : 'bg-[#EEF2F6] text-[#475569]'
                      }`}
                    >
                      {st.num}
                    </span>
                    <span className="truncate">{st.label}</span>
                    {isHere && <span className="ml-auto text-[10px] shrink-0">当前</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#DCE3EB] bg-[#F6F8FA] shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('help');
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0B6E8E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#08546D]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            打开完整帮助中心与大图流程
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
