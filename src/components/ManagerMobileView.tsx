import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Phone,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import type { AppStateData, Member, Order } from '../types';
import { fmtMoney, fmtTimeShort, ORDER_STATUS_META } from '../utils/format';
import { parseQuickOrderText } from '../utils/quickParse';

interface ManagerMobileViewProps {
  data: AppStateData;
  standalone?: boolean;
  modal?: boolean;
  onExitStandalone?: () => void;
  onCloseModal?: () => void;
  onOpenStandalone?: () => void;
  onBackToDashboard?: () => void;
  onQuickOrder: (payload: {
    stationId: string;
    memberId?: string;
    memberName?: string;
    memberPhone?: string;
    address?: string;
    zone?: string;
    productId: string;
    quantity: number;
    paymentMethod: Order['paymentMethod'];
    source: 'phone' | 'manager';
    createNewMember?: boolean;
  }) => Promise<Order | null>;
  onVerifyQr: (orderId: string) => Promise<boolean | void>;
  onResolveException: (orderId: string, note: string) => Promise<boolean | void>;
  onEscalateOrder: (orderId: string) => Promise<boolean | void>;
  onCancelOrder: (orderId: string) => Promise<boolean | void>;
}

type MobileTab = 'todo' | 'order' | 'summary';

export function ManagerMobileView({
  data,
  standalone = false,
  modal = false,
  onExitStandalone,
  onCloseModal,
  onOpenStandalone,
  onBackToDashboard,
  onQuickOrder,
  onVerifyQr,
  onResolveException,
  onEscalateOrder,
  onCancelOrder,
}: ManagerMobileViewProps) {
  const [tab, setTab] = useState<MobileTab>('todo');
  const [search, setSearch] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddr, setNewAddr] = useState('');
  const [newQty, setNewQty] = useState(2);
  const [newProductId, setNewProductId] = useState(data.products.find((p) => p.isBarrel)?.id || data.products[0]?.id || '');

  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const station = data.stations[0];
  const mobileUrl = typeof window !== 'undefined' ? `${window.location.origin}/?mode=mobile` : '/?mode=mobile';

  // Only surface things that truly need manager attention
  const pendingQrOrders = useMemo(
    () =>
      data.orders.filter(
        (o) => o.paymentMethod === 'qr_manual' && o.paymentStatus === 'cod_pending' && o.status !== 'cancelled'
      ),
    [data.orders]
  );

  const exceptionOrders = useMemo(
    () => data.orders.filter((o) => o.status === 'exception' && !o.exceptionResolved),
    [data.orders]
  );

  const waitingAcceptOrders = useMemo(
    () => data.orders.filter((o) => o.status === 'dispatched'),
    [data.orders]
  );

  const todoCount = pendingQrOrders.length + exceptionOrders.length + waitingAcceptOrders.length;

  // Quick member search (phone tail 4 or name)
  const matchedMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.members.slice(0, 4);
    return data.members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        (m.companyName && m.companyName.toLowerCase().includes(q)) ||
        m.address.toLowerCase().includes(q)
    );
  }, [data.members, search]);

  const parsed = useMemo(
    () => parseQuickOrderText(pasteText, data.members, data.products),
    [pasteText, data.members, data.products]
  );

  // Today brief stats
  const brief = useMemo(() => {
    const activeOrders = data.orders.filter((o) => o.status !== 'cancelled');
    const revenue = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
    const completed = activeOrders.filter((o) => o.status === 'completed');
    const grossProfit = completed.reduce((s, o) => {
      const prod = data.products.find((p) => p.id === o.productId);
      const cost = o.costAmount ?? (prod?.costPrice || 0) * o.quantity;
      const courier = data.couriers.find((c) => c.id === o.courierId);
      return s + (o.totalAmount - cost - (courier?.commissionPerBarrel || 3.5) * o.quantity);
    }, 0);
    const inFlight = activeOrders.filter((o) => ['pending_dispatch', 'dispatched', 'accepted', 'delivering'].includes(o.status)).length;
    return { count: activeOrders.length, revenue, grossProfit, inFlight };
  }, [data.orders, data.products, data.couriers]);

  const copyWorkbenchUrl = async () => {
    try {
      await navigator.clipboard.writeText(mobileUrl);
      showNotice('已复制链接，可粘贴到企业微信工作台或手机桌面');
    } catch {
      showNotice(`链接：${mobileUrl}`);
    }
  };

  const handleRepeatOrder = async (member: Member) => {
    setBusyId(member.id);
    const prod = data.products.find((p) => p.id === member.preferredProductId) || data.products[0];
    const qty = member.type === 'corporate' ? 4 : 2;
    const pay: Order['paymentMethod'] =
      member.type === 'corporate' ? 'corporate_credit' : member.remainingTickets >= qty ? 'ticket' : 'qr_manual';
    const ord = await onQuickOrder({
      stationId: member.stationId,
      memberId: member.id,
      productId: prod.id,
      quantity: qty,
      paymentMethod: pay,
      source: 'phone',
    });
    setBusyId(null);
    if (ord) {
      showNotice(`已派单 ${ord.orderNo} → ${ord.courierName || '待定'}`);
    }
  };

  const handleParsedSubmit = async () => {
    if (!parsed) return;
    if (parsed.matchedMember) {
      setBusyId('parsed');
      const m = parsed.matchedMember;
      const pay: Order['paymentMethod'] =
        m.type === 'corporate'
          ? 'corporate_credit'
          : m.remainingTickets >= parsed.quantity
          ? 'ticket'
          : 'qr_manual';
      const ord = await onQuickOrder({
        stationId: m.stationId,
        memberId: m.id,
        productId: parsed.product.id,
        quantity: parsed.quantity,
        paymentMethod: pay,
        source: 'phone',
      });
      setBusyId(null);
      if (ord) {
        setPasteText('');
        showNotice(`已极速派单 ${ord.orderNo} → ${ord.courierName || '待定'}`);
      }
      return;
    }

    // Partial or new caller: prefill inline form so manager confirms in 1 tap
    setNewPhone(parsed.phone || '');
    setNewName(parsed.guessedName || '');
    setNewAddr(parsed.guessedAddress || '');
    setNewQty(parsed.quantity);
    setNewProductId(parsed.product.id);
    showNotice('未匹配到老会员，已为你填好新客建档表，补全地址即可派单');
  };

  const shellContent = (
    <div
      className={`flex flex-col bg-[#F2F5F8] ${
        standalone
          ? 'min-h-screen'
          : modal
          ? 'h-[min(740px,calc(100vh-32px))] rounded-[24px] border-[6px] border-[#0C1826] overflow-hidden shadow-2xl'
          : 'min-h-[680px] max-h-[780px] rounded-[28px] border-[8px] border-[#0C1826] overflow-hidden shadow-md'
      }`}
    >
      {/* Executive navy top bar */}
      <div className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[#0C1826] px-3.5 py-3 text-white border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          {standalone && onExitStandalone && (
            <button
              onClick={onExitStandalone}
              className="inline-flex items-center gap-1 rounded-md border border-white/25 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/20 whitespace-nowrap shrink-0"
              aria-label="返回桌面后台"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回后台
            </button>
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">站长掌上极速台</div>
            <div className="text-[11px] opacity-85 truncate">{station?.name || '高新旗舰总站'}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={copyWorkbenchUrl}
            className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1.5 text-[11px] font-medium hover:bg-white/25 whitespace-nowrap shrink-0"
          >
            <Copy className="h-3 w-3" />
            {modal ? '复制链接' : '复制企微链接'}
          </button>
          {modal && onCloseModal && (
            <button
              onClick={onCloseModal}
              className="inline-flex items-center gap-1 rounded-md border border-white/30 bg-white/10 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-white/25 whitespace-nowrap shrink-0"
              aria-label="关闭站长掌上极速台"
              title="关闭 (Esc)"
            >
              <X className="h-3.5 w-3.5" />
              关闭
            </button>
          )}
        </div>
      </div>

      {/* Inline instant feedback */}
      {notice && (
        <div className="mx-3 mt-3 flex items-center gap-2 rounded-md bg-[#0C1826] px-3.5 py-2.5 text-xs text-white shadow-sm">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Main scrollable content */}
      <div className="flex-1 overflow-y-auto p-3.5 pb-20 space-y-3.5">
        {tab === 'todo' && (
          <>
            {todoCount === 0 ? (
              <div className="pro-card px-5 py-14 text-center space-y-2">
                <CheckCircle2 className="h-9 w-9 text-emerald-600 mx-auto" />
                <div className="text-sm font-bold text-[#0C1826]">暂无待办，全部自动运转中</div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  收款码已核销、无异常挂起单，安心逛公园就好。
                </p>
                <button
                  onClick={() => setTab('order')}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-4 py-2.5 text-xs font-medium text-white"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  临时来电录一单
                </button>
              </div>
            ) : (
              <>
                {pendingQrOrders.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0C1826]">
                      <Wallet className="h-3.5 w-3.5 text-emerald-700" />
                      待核销收款码（{pendingQrOrders.length}）
                    </div>
                    {pendingQrOrders.map((o) => (
                      <div key={o.id} className="pro-card p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#0C1826] truncate">{o.memberName}</div>
                            <div className="text-xs text-[#64748B] mt-0.5">
                              {o.orderNo} · {fmtTimeShort(o.createdAt)}
                            </div>
                          </div>
                          <div className="text-base font-mono font-semibold text-[#0B6E8E] tabular-nums shrink-0">
                            {fmtMoney(o.totalAmount)}
                          </div>
                        </div>
                        <div className="text-xs text-[#475569]">
                          {o.productName.replace(/（.*?）/g, '')} × {o.quantity} · {o.address}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            disabled={busyId === o.id}
                            onClick={async () => {
                              setBusyId(o.id);
                              const ok = await onVerifyQr(o.id);
                              setBusyId(null);
                              if (ok !== false) showNotice(`已确认 ${o.memberName} 收款到账`);
                            }}
                            className="rounded-md bg-emerald-600 py-2.5 text-xs font-medium text-white active:bg-emerald-700"
                          >
                            确认已到账
                          </button>
                          <a
                            href={`tel:${o.memberPhone}`}
                            className="inline-flex items-center justify-center gap-1 rounded-md border border-[#DCE3EB] bg-white py-2.5 text-xs font-medium text-[#0C1826]"
                          >
                            <Phone className="h-3.5 w-3.5 text-[#0B6E8E]" />
                            电话联系
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {exceptionOrders.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      异常挂起单（{exceptionOrders.length}）
                    </div>
                    {exceptionOrders.map((o) => (
                      <div key={o.id} className="rounded-lg border border-rose-200 bg-white p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-[#0C1826]">{o.memberName}</div>
                            <div className="text-xs text-rose-700 mt-0.5">{o.exceptionReason || '配送异常待处理'}</div>
                          </div>
                          <span className="text-[11px] font-mono text-[#64748B] shrink-0">{fmtTimeShort(o.createdAt)}</span>
                        </div>
                        <div className="text-xs text-[#64748B]">
                          {o.address} · 负责：{o.courierName || '未派单'}
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <a
                            href={`tel:${o.memberPhone}`}
                            className="inline-flex items-center justify-center gap-1 rounded-md border border-[#DCE3EB] py-2.5 text-xs font-medium text-[#0C1826]"
                          >
                            <Phone className="h-3 w-3 text-[#0B6E8E]" />
                            回拨
                          </a>
                          <button
                            onClick={async () => {
                              const ok = await onResolveException(o.id, '站长掌上核销闭环');
                              if (ok !== false) showNotice(`异常单 ${o.orderNo} 已闭环`);
                            }}
                            className="rounded-md bg-[#0B6E8E] py-2.5 text-xs font-medium text-white"
                          >
                            核销闭环
                          </button>
                          <button
                            onClick={async () => {
                              const ok = await onCancelOrder(o.id);
                              if (ok !== false) showNotice(`已取消 ${o.orderNo} 并退回原账户`);
                            }}
                            className="rounded-md border border-rose-200 bg-rose-50 py-2.5 text-xs font-medium text-rose-700"
                          >
                            取消退回
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {waitingAcceptOrders.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0C1826]">
                      <RefreshCw className="h-3.5 w-3.5 text-[#0B6E8E]" />
                      已派单待接（{waitingAcceptOrders.length}）
                    </div>
                    {waitingAcceptOrders.map((o) => (
                      <div key={o.id} className="rounded-lg border border-[#DCE3EB] bg-white p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-medium text-[#0C1826] truncate">
                            {o.memberName} · {o.quantity} 桶
                          </div>
                          <span className="text-[11px] text-[#0B6E8E] font-medium shrink-0">
                            {ORDER_STATUS_META[o.status].label}
                          </span>
                        </div>
                        <div className="text-xs text-[#64748B]">
                          已派给「{o.courierName}」· {fmtTimeShort(o.dispatchedAt || o.createdAt)}
                        </div>
                        <button
                          onClick={async () => {
                            const ok = await onEscalateOrder(o.id);
                            if (ok !== false) showNotice(`已将 ${o.orderNo} 自动转派备用送水工`);
                          }}
                          className="w-full rounded-md border border-[#0B6E8E] bg-[#EDF6F9] py-2 text-xs font-medium text-[#0B6E8E]"
                        >
                          等太久了？一键转派备用送水工
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {tab === 'order' && (
          <div className="space-y-3.5">
            {/* Smart paste WeChat text */}
            <div className="rounded-lg border border-[#DCE3EB] bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0C1826]">
                  <Sparkles className="h-3.5 w-3.5 text-[#0B6E8E]" />
                  粘贴微信一句话智能建单
                </div>
                <button
                  onClick={async () => {
                    try {
                      const t = await navigator.clipboard.readText();
                      if (t) setPasteText(t);
                    } catch {
                      showNotice('请长按输入框手动粘贴');
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0B6E8E]"
                >
                  <ClipboardPaste className="h-3 w-3" />
                  读取剪贴板
                </button>
              </div>
              <textarea
                rows={2}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="例如：张敏 来2桶山泉水 / 13808012345 4桶弱碱"
                className="w-full rounded-md border border-[#DCE3EB] px-3 py-2 text-xs text-[#0C1826] focus:border-[#0B6E8E] focus:outline-none"
              />
              {parsed && (
                <div className="rounded-md bg-[#EDF6F9] border border-[#0B6E8E]/20 p-3 space-y-2 text-xs">
                  <div className="font-medium text-[#0C1826]">
                    {parsed.matchedMember
                      ? `识别为老会员：${parsed.matchedMember.name}（余票 ${parsed.matchedMember.remainingTickets}）`
                      : parsed.phone
                      ? `识别为新客来电：${parsed.phone}`
                      : '未找到会员，请补充手机号或直接从下方选择'}
                  </div>
                  <div className="text-[#475569]">
                    {parsed.product.name.replace(/（.*?）/g, '')} × {parsed.quantity} 桶
                    {parsed.matchedMember ? ` · ${parsed.matchedMember.address}` : parsed.guessedAddress ? ` · ${parsed.guessedAddress}` : ''}
                  </div>
                  <button
                    disabled={busyId === 'parsed'}
                    onClick={handleParsedSubmit}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0B6E8E] py-2.5 text-xs font-medium text-white"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {parsed.matchedMember ? '立即下单并推企微派单' : '填入下方新客建档'}
                  </button>
                </div>
              )}
            </div>

            {/* Search existing member by phone last 4 or name */}
            <div className="rounded-lg border border-[#DCE3EB] bg-white p-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#0C1826]">老会员一键复购（搜姓名或手机后4位）</div>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="输入姓名或后 4 位如 2345"
                  className="w-full rounded-md border border-[#DCE3EB] pl-8 pr-8 py-2 text-xs focus:border-[#0B6E8E] focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[11px] text-[#64748B] hover:text-[#0C1826]"
                  >
                    清空
                  </button>
                )}
              </div>
              <div className="divide-y divide-[#DCE3EB]">
                {matchedMembers.length === 0 ? (
                  <div className="py-4 text-center space-y-2 text-xs text-[#64748B]">
                    <div>未找到匹配“{search.trim()}”的老会员</div>
                    <button
                      type="button"
                      onClick={() => {
                        const q = search.trim();
                        if (/^\d+$/.test(q)) setNewPhone(q);
                        else setNewName(q);
                        showNotice('已带入下方「陌生来电」建档表，补全后即可派单');
                      }}
                      className="rounded-md bg-[#EDF6F9] border border-[#0B6E8E]/30 px-3 py-1.5 text-[11px] font-medium text-[#0B6E8E]"
                    >
                      填入下方新客建档
                    </button>
                  </div>
                ) : (
                  matchedMembers.slice(0, 5).map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#0C1826] truncate">
                          {m.name}
                          <span className="ml-1.5 font-semibold text-[#0B6E8E] font-mono">
                            尾号 {m.phone.slice(-4)}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate">
                          {m.zone} · 余票 {m.remainingTickets} · 欠桶 {m.owedBarrels || 0}
                        </div>
                      </div>
                      <button
                        disabled={busyId === m.id}
                        onClick={() => handleRepeatOrder(m)}
                        className="rounded-md bg-[#0B6E8E] px-3 py-2 text-[11px] font-medium text-white whitespace-nowrap shrink-0"
                      >
                        再来 {m.type === 'corporate' ? 4 : 2} 桶
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Minimal new caller form */}
            <div className="rounded-lg border border-[#DCE3EB] bg-white p-4 space-y-2.5 text-xs">
              <div className="font-semibold text-[#0C1826]">陌生来电 · 极简建档派单</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="手机号 *"
                  className="rounded border border-[#DCE3EB] px-2.5 py-2 font-mono"
                />
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="称呼/姓名 *"
                  className="rounded border border-[#DCE3EB] px-2.5 py-2"
                />
              </div>
              <input
                value={newAddr}
                onChange={(e) => setNewAddr(e.target.value)}
                placeholder="送水详细地址 *"
                className="w-full rounded border border-[#DCE3EB] px-2.5 py-2"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newProductId}
                  onChange={(e) => setNewProductId(e.target.value)}
                  className="flex-1 min-w-0 rounded border border-[#DCE3EB] px-2 py-2"
                >
                  {data.products.filter((p) => p.isBarrel).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name.replace(/（.*?）/g, '')}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={newQty}
                  onChange={(e) => setNewQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-16 rounded border border-[#DCE3EB] px-2 py-2 text-center font-mono"
                />
              </div>
              <button
                onClick={async () => {
                  if (!newPhone.trim() || !newName.trim() || !newAddr.trim()) {
                    showNotice('请填全手机号、姓名与送水地址');
                    return;
                  }
                  const ord = await onQuickOrder({
                    stationId: station?.id || 'st-gaoxin',
                    memberPhone: newPhone.trim(),
                    memberName: newName.trim(),
                    address: newAddr.trim(),
                    zone: station?.zones[0] || '天府二街',
                    productId: newProductId,
                    quantity: newQty,
                    paymentMethod: 'qr_manual',
                    source: 'phone',
                    createNewMember: true,
                  });
                  if (ord) {
                    setNewPhone('');
                    setNewName('');
                    setNewAddr('');
                    showNotice(`新客已建档并派单 ${ord.orderNo} → ${ord.courierName || '待定'}`);
                  }
                }}
                className="w-full rounded-md bg-[#0C1826] py-2.5 font-semibold text-white hover:bg-[#13283D]"
              >
                建档并自动派给企微送水工
              </button>
            </div>
          </div>
        )}

        {tab === 'summary' && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#DCE3EB] bg-white p-4">
                <div className="text-[11px] text-[#64748B]">有效订单</div>
                <div className="mt-1 text-2xl font-mono font-semibold text-[#0C1826] tabular-nums">{brief.count}</div>
              </div>
              <div className="rounded-lg border border-[#DCE3EB] bg-white p-4">
                <div className="text-[11px] text-[#64748B]">在途配送</div>
                <div className="mt-1 text-2xl font-mono font-semibold text-[#0B6E8E] tabular-nums">{brief.inFlight}</div>
              </div>
              <div className="rounded-lg border border-[#DCE3EB] bg-white p-4">
                <div className="text-[11px] text-[#64748B]">有效营业额</div>
                <div className="mt-1 text-xl font-mono font-semibold text-[#0C1826] tabular-nums">{fmtMoney(brief.revenue)}</div>
              </div>
              <div className="rounded-lg border border-[#DCE3EB] bg-white p-4">
                <div className="text-[11px] text-[#64748B]">已回单净毛利</div>
                <div className="mt-1 text-xl font-mono font-semibold text-emerald-700 tabular-nums">{fmtMoney(brief.grossProfit)}</div>
              </div>
            </div>

            <div className="rounded-lg border border-[#DCE3EB] bg-white p-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#0C1826]">在岗送水工一键联系</div>
              <div className="divide-y divide-[#DCE3EB]">
                {data.couriers.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-medium text-[#0C1826]">
                        {c.name}
                        <span className="ml-1.5 text-[11px] text-[#64748B]">在途 {c.activeOrderCount} 单</span>
                      </div>
                      <div className="text-[11px] text-[#64748B]">{c.zones.join(' / ')}</div>
                    </div>
                    <a
                      href={`tel:${c.phone}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#DCE3EB] px-3 py-1.5 text-[11px] font-medium text-[#0B6E8E]"
                    >
                      <Phone className="h-3 w-3" />
                      拨打
                    </a>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-[#DCE3EB] bg-white p-4 space-y-2 text-xs text-[#64748B] leading-relaxed">
              <div className="font-semibold text-[#0C1826]">挂到企业微信工作台方法</div>
              <div>
                复制下方独立地址，在企业微信管理后台「应用管理 → 自建应用 → 应用主页」填入即可，点开就是无侧边栏的纯手机界面：
              </div>
              <div className="rounded bg-[#F6F8FA] border border-[#DCE3EB] px-2.5 py-2 font-mono text-[11px] text-[#0B6E8E] break-all">
                {mobileUrl}
              </div>
              <button
                onClick={copyWorkbenchUrl}
                className="w-full rounded-md border border-[#0B6E8E] bg-[#EDF6F9] py-2 font-medium text-[#0B6E8E]"
              >
                复制企微工作台链接
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom thumb navigation */}
      <div className={`${standalone ? 'fixed bottom-0 inset-x-0' : ''} grid grid-cols-3 border-t border-[#DCE3EB] bg-white text-xs`}>
        {[
          { id: 'todo' as const, label: todoCount > 0 ? `待处理 (${todoCount})` : '待处理', icon: AlertTriangle },
          { id: 'order' as const, label: '极速录单', icon: PhoneCall },
          { id: 'summary' as const, label: '今日简报', icon: CheckCircle2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-1 py-2.5 ${active ? 'text-[#0B6E8E] font-semibold' : 'text-[#64748B]'}`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (standalone) {
    return (
      <div className="relative min-h-screen bg-[#F2F5F8]">
        {onExitStandalone && (
          <button
            onClick={onExitStandalone}
            className="hidden md:inline-flex fixed top-4 right-5 z-40 items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 text-xs font-medium text-[#0C1826] shadow-sm hover:bg-[#F6F8FA]"
          >
            <X className="h-3.5 w-3.5" />
            退出手机预览（Esc）
          </button>
        )}
        <div className="mx-auto max-w-md min-h-screen bg-[#F2F5F8] md:border-x md:border-[#DCE3EB] md:shadow-sm">
          {shellContent}
        </div>
      </div>
    );
  }

  if (modal) {
    return <div className="w-full max-w-[400px] mx-auto">{shellContent}</div>;
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-5 mx-auto w-full max-w-[390px]">{shellContent}</div>
      <div className="xl:col-span-7 space-y-4">
        <div className="pro-card p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-[#0C1826]">出门在公园，3 秒处理完关键事</h2>
            {onBackToDashboard && (
              <button
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1 rounded-md border border-[#DCE3EB] bg-white px-3 py-1.5 text-xs font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                返回经营看板
              </button>
            )}
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            这是一个专为站长手机单手操作设计的极简 H5 工作台，不依赖微信小程序审核，直接挂到企业微信自建应用或手机主屏幕就能用。常规订单由系统全自动派单，站长只在收到待办时花 3 秒点一下。
          </p>
          <div className="rounded-md bg-[#F6F8FA] border border-[#DCE3EB] p-4 space-y-2 text-xs">
            <div className="text-[#64748B]">独立移动端入口地址（无侧边栏）</div>
            <div className="font-mono text-[#0B6E8E] break-all">{mobileUrl}</div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={copyWorkbenchUrl}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-3.5 py-2 font-medium text-white hover:bg-[#08546D]"
              >
                <Copy className="h-3.5 w-3.5" />
                复制链接
              </button>
              {onOpenStandalone ? (
                <button
                  onClick={onOpenStandalone}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 font-medium text-[#0C1826] hover:bg-[#F2F5F8]"
                >
                  全屏预览手机端
                </button>
              ) : (
                <a
                  href={mobileUrl}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EB] bg-white px-3.5 py-2 font-medium text-[#0C1826] hover:bg-[#F2F5F8]"
                >
                  全屏预览手机端
                </a>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
            <div className="rounded-md bg-[#F6F8FA] p-3.5 space-y-1">
              <div className="font-semibold text-[#0C1826]">待处理极简收口</div>
              <div className="text-[#64748B] leading-relaxed">只放待核销收款码、异常挂起单与超时待接单，平时空屏代表一切正常。</div>
            </div>
            <div className="rounded-md bg-[#F6F8FA] p-3.5 space-y-1">
              <div className="font-semibold text-[#0C1826]">粘贴微信一句话建单</div>
              <div className="text-[#64748B] leading-relaxed">复制客户微信原话（如“张敏来2桶山泉水”），本地即时识别并一键推企微派单。</div>
            </div>
            <div className="rounded-md bg-[#F6F8FA] p-3.5 space-y-1">
              <div className="font-semibold text-[#0C1826]">企微消息直链直达</div>
              <div className="text-[#64748B] leading-relaxed">异常与待核销推送里自动附带此手机链接，点开直接处理无需翻菜单。</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
