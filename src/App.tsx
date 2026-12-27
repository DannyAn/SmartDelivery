import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  AppStateData,
  AutomationRule,
  Coupon,
  Courier,
  ExceptionType,
  IntegrationConfig,
  Invoice,
  Member,
  Order,
  RoleMode,
} from './types';
import { Sidebar, type NavTab } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { AutoDispatchView } from './components/AutoDispatchView';
import { OrdersView } from './components/OrdersView';
import { MembersView } from './components/MembersView';
import { InventoryView } from './components/InventoryView';
import { CourierView } from './components/CourierView';
import { ManagerMobileView } from './components/ManagerMobileView';
import { QuickHelpDrawer } from './components/QuickHelpDrawer';
import { MiniProgramView } from './components/MiniProgramView';
import { FinanceView } from './components/FinanceView';
import { InvoicesView } from './components/InvoicesView';
import { MarketingView } from './components/MarketingView';
import { MultiStationView } from './components/MultiStationView';
import { IntegrationsView } from './components/IntegrationsView';
import { HelpCenterView } from './components/HelpCenterView';
import { OrderDetailDrawer } from './components/OrderDetailDrawer';
import { PrintReportModal, type PrintPayload } from './components/PrintReportModal';
import { QuickOrderModal } from './components/QuickOrderModal';

export default function App() {
  const [data, setData] = useState<AppStateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [standaloneMobile, setStandaloneMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'mobile';
  });
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [role, setRole] = useState<RoleMode>('super_admin');
  const [selectedStationId, setSelectedStationId] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);
  const [showQuickOrder, setShowQuickOrder] = useState(false);
  const [quickOrderMember, setQuickOrderMember] = useState<Member | null>(null);
  const [showManagerMobileModal, setShowManagerMobileModal] = useState(false);
  const [showQuickHelp, setShowQuickHelp] = useState(false);

  const exitStandaloneMobile = useCallback(() => {
    setStandaloneMobile(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, []);

  const enterStandaloneMobile = useCallback(() => {
    setShowManagerMobileModal(false);
    setStandaloneMobile(true);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', 'mobile');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (printPayload) {
        setPrintPayload(null);
      } else if (showQuickHelp) {
        setShowQuickHelp(false);
      } else if (showQuickOrder) {
        setShowQuickOrder(false);
      } else if (showManagerMobileModal) {
        setShowManagerMobileModal(false);
      } else if (detailOrderId) {
        setDetailOrderId(null);
      } else if (standaloneMobile) {
        exitStandaloneMobile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [printPayload, showQuickHelp, showQuickOrder, showManagerMobileModal, detailOrderId, standaloneMobile, exitStandaloneMobile]);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error(`加载失败 (${res.status})`);
      const json = (await res.json()) as AppStateData;
      setData(json);
      setError(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const apiCall = useCallback(
    async <T extends { state?: AppStateData }>(url: string, method: string, body?: unknown): Promise<T | null> => {
      try {
        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const json = await res.json();
        if (!res.ok) {
          showToast(json?.error || '操作失败，请重试', 'err');
          return null;
        }
        if (json?.state) {
          setData(json.state as AppStateData);
        }
        return json as T;
      } catch (e) {
        showToast(`网络异常：${String(e)}`, 'err');
        return null;
      }
    },
    [showToast]
  );

  if (loading || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F2F5F8] p-6">
        <div className="pro-card w-full max-w-sm p-8 text-center space-y-3">
          <div className="text-lg font-bold tracking-wide text-[#0C1826]">清泉智送</div>
          <div className="text-xs text-[#66788A]">
            {error ? '无法连接后端服务' : '正在加载水站商业工作台...'}
          </div>
          {error ? (
            <>
              <p className="text-xs text-rose-600">{error}</p>
              <button
                onClick={loadBootstrap}
                className="rounded-md bg-[#0B6E8E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#08546D]"
              >
                重新连接
              </button>
            </>
          ) : (
            <div className="mx-auto h-1.5 w-36 overflow-hidden rounded-full bg-[#E5ECF2]">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#0B6E8E]" />
            </div>
          )}
        </div>
      </div>
    );
  }

  const effectiveStationId =
    role === 'station_manager' && selectedStationId === 'all'
      ? data.stations[0]?.id || 'st-gaoxin'
      : selectedStationId;

  const stationLabel =
    effectiveStationId === 'all'
      ? `全部水站（${data.stations.length} 家）`
      : data.stations.find((s) => s.id === effectiveStationId)?.name || '水站';

  const scopedExceptions = (
    effectiveStationId === 'all' ? data.orders : data.orders.filter((o) => o.stationId === effectiveStationId)
  ).filter((o) => o.status === 'exception' && !o.exceptionResolved).length;

  const activeDetailOrder = detailOrderId ? data.orders.find((o) => o.id === detailOrderId) || null : null;

  if (standaloneMobile) {
    return (
      <>
        <ManagerMobileView
          data={data}
          standalone
          onExitStandalone={exitStandaloneMobile}
          onQuickOrder={async (payload) => {
            const res = await apiCall<{ order: Order; state: AppStateData }>('/api/orders', 'POST', payload);
            return res?.order || null;
          }}
          onVerifyQr={async (orderId) => {
            return Boolean(await apiCall(`/api/orders/${orderId}/verify-qr`, 'POST'));
          }}
          onResolveException={async (orderId, note) => {
            return Boolean(await apiCall(`/api/orders/${orderId}/exception`, 'PATCH', { resolve: true, note }));
          }}
          onEscalateOrder={async (orderId) => {
            return Boolean(await apiCall(`/api/orders/${orderId}/escalate`, 'POST'));
          }}
          onCancelOrder={async (orderId) => {
            return Boolean(await apiCall(`/api/orders/${orderId}/cancel`, 'PATCH', { reason: '站长手机端取消并退回' }));
          }}
        />
        {toast && (
          <div
            className={`fixed top-4 inset-x-4 z-50 flex items-center gap-2 rounded-lg px-4 py-3 text-xs font-medium text-white shadow-lg ${
              toast.type === 'err' ? 'bg-rose-700' : 'bg-[#0C1826]'
            }`}
          >
            {toast.type === 'err' ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
            <span>{toast.text}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <>
    <div className={`flex min-h-screen bg-[#F2F5F8] text-[#0C1826] ${printPayload ? 'no-print' : ''}`}>
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        role={role}
        onChangeRole={setRole}
        stations={data.stations}
        selectedStationId={effectiveStationId}
        onSelectStation={setSelectedStationId}
        exceptionCount={scopedExceptions}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          stationLabel={stationLabel}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickPhoneOrder={() => {
            setQuickOrderMember(null);
            setShowQuickOrder(true);
          }}
          onOpenManagerMobile={() => setShowManagerMobileModal(true)}
          onOpenQuickHelp={() => setShowQuickHelp(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              data={data}
              stationId={effectiveStationId}
              onNavigate={setActiveTab}
              onOpenOrderDetail={(o) => setDetailOrderId(o.id)}
              onPrintDaily={() => setPrintPayload({ kind: 'daily', stationId: effectiveStationId })}
              onQuickPhoneOrder={() => {
                setQuickOrderMember(null);
                setShowQuickOrder(true);
              }}
            />
          )}

          {activeTab === 'autopilot' && (
            <AutoDispatchView
              data={data}
              stationId={effectiveStationId}
              onToggleRule={async (rule: AutomationRule, enabled: boolean) => {
                await apiCall(`/api/automation/${rule.id}`, 'PATCH', { enabled });
                showToast(`已${enabled ? '启用' : '暂停'}「${rule.title}」`);
              }}
              onUpdateThreshold={async (rule: AutomationRule, value: number) => {
                await apiCall(`/api/automation/${rule.id}`, 'PATCH', { thresholdValue: value });
              }}
              onSimulateCall={async (memberId?: string) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>('/api/orders/simulate-call', 'POST', {
                  memberId,
                  stationId: effectiveStationId === 'all' ? data.stations[0].id : effectiveStationId,
                });
                if (res?.order) {
                  showToast(`来电单 ${res.order.orderNo} 已自动派给「${res.order.courierName || '待定'}」并推送企业微信！`);
                  return res.order;
                }
                return null;
              }}
              onEscalateOrder={async (orderId: string) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/escalate`, 'POST');
                if (res?.order) {
                  showToast(`超时订单已自动转派给「${res.order.courierName || '站长队列'}」`);
                }
              }}
              onResolveException={async (orderId: string, note: string) => {
                await apiCall(`/api/orders/${orderId}/exception`, 'PATCH', { resolve: true, note });
                showToast('异常订单已核销闭环');
              }}
              onOpenOrderDetail={(o) => setDetailOrderId(o.id)}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersView
              data={data}
              stationId={effectiveStationId}
              onDispatchOrder={async (orderId: string, courierId?: string) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/dispatch`, 'PATCH', { courierId });
                if (res?.order) showToast(`已推送企业微信派单卡片至「${res.order.courierName}」`);
              }}
              onAcceptOrder={async (orderId: string) => {
                await apiCall(`/api/orders/${orderId}/accept`, 'PATCH');
              }}
              onDeliverOrder={async (orderId: string) => {
                await apiCall(`/api/orders/${orderId}/deliver`, 'PATCH');
              }}
              onReceiptOrder={async (orderId: string, emptyBarrels: number, cashCollected: number, note: string) => {
                await apiCall(`/api/orders/${orderId}/receipt`, 'PATCH', {
                  emptyBarrelsReturned: emptyBarrels,
                  cashCollected,
                  receiptNote: note,
                });
              }}
              onCancelOrder={async (orderId: string) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/cancel`, 'PATCH', {
                  reason: '站长取消并退回原账户',
                });
                if (res?.order) showToast(`订单 ${res.order.orderNo} 已取消，水票/余额与企微撤单已完成`);
              }}
              onVerifyQr={async (orderId: string) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/verify-qr`, 'POST');
                if (res?.order) showToast(`收款码订单 ${res.order.orderNo} 已核销到账`);
              }}
              onOpenOrderDetail={(o) => setDetailOrderId(o.id)}
              onPrintSlip={(o) => setPrintPayload({ kind: 'slip', order: o })}
              onQuickCreate={() => {
                setQuickOrderMember(null);
                setShowQuickOrder(true);
              }}
            />
          )}

          {activeTab === 'members' && (
            <MembersView
              data={data}
              stationId={effectiveStationId}
              onAddMember={async (payload) => {
                const res = await apiCall('/api/members', 'POST', payload);
                if (res) {
                  showToast('新会员档案已保存');
                  return true;
                }
                return false;
              }}
              onImportMembers={async (rows, stId) => {
                const res = await apiCall<{ imported: number; skipped: number; state: AppStateData }>('/api/members/import', 'POST', {
                  rows,
                  stationId: stId,
                });
                if (res) {
                  showToast(`批量导入完成：成功 ${res.imported} 条，跳过 ${res.skipped} 条`);
                  return { imported: res.imported, skipped: res.skipped };
                }
                return { imported: 0, skipped: rows.length };
              }}
              onQuickOrderForMember={(m) => {
                setQuickOrderMember(m);
                setShowQuickOrder(true);
              }}
              onRecoverBarrels={async (memberId, count) => {
                const res = await apiCall(`/api/members/${memberId}/barrels`, 'PATCH', { returnedCount: count });
                if (res) showToast(`已登记收回欠桶 ${count} 个，会员空桶账本已平账`);
              }}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              data={data}
              stationId={effectiveStationId}
              onAdjustInventory={async (productId, targetStationId, fullDelta, emptyDelta, safetyThreshold, note) => {
                const res = await apiCall(`/api/inventory/${productId}`, 'PATCH', {
                  stationId: targetStationId,
                  fullDelta,
                  emptyDelta,
                  safetyThreshold,
                  note,
                });
                if (res) showToast('分站库存与空桶台账已更新');
              }}
            />
          )}

          {activeTab === 'courier' && (
            <CourierView
              data={data}
              stationId={effectiveStationId}
              onAccept={async (id) => {
                await apiCall(`/api/orders/${id}/accept`, 'PATCH');
                showToast('接单成功，状态已同步至站长看板');
              }}
              onDeliver={async (id) => {
                await apiCall(`/api/orders/${id}/deliver`, 'PATCH');
                showToast('已标记配送中，并自动发送短信提醒会员');
              }}
              onReceipt={async (id, emptyBarrels, cashCollected, note) => {
                await apiCall(`/api/orders/${id}/receipt`, 'PATCH', {
                  emptyBarrelsReturned: emptyBarrels,
                  cashCollected,
                  receiptNote: note,
                });
                showToast('回单确认完成！库存、空桶及提成已自动更新');
              }}
              onReportException={async (id, type: ExceptionType, reason: string) => {
                await apiCall(`/api/orders/${id}/exception`, 'PATCH', {
                  exceptionType: type,
                  exceptionReason: reason,
                });
                showToast('异常已上报并推送至站长人工干预队列');
              }}
              onToggleCourierStatus={async (id, status: Courier['status']) => {
                await apiCall(`/api/couriers/${id}/status`, 'PATCH', { status });
              }}
            />
          )}

          {activeTab === 'manager_mobile' && (
            <ManagerMobileView
              data={data}
              onBackToDashboard={() => setActiveTab('dashboard')}
              onOpenStandalone={enterStandaloneMobile}
              onQuickOrder={async (payload) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>('/api/orders', 'POST', payload);
                if (res?.order) showToast(`已派单 ${res.order.orderNo} → ${res.order.courierName || '待定'}`);
                return res?.order || null;
              }}
              onVerifyQr={async (orderId) => {
                const res = await apiCall(`/api/orders/${orderId}/verify-qr`, 'POST');
                if (res) {
                  showToast('收款码转账已核销到账');
                  return true;
                }
                return false;
              }}
              onResolveException={async (orderId, note) => {
                const res = await apiCall(`/api/orders/${orderId}/exception`, 'PATCH', { resolve: true, note });
                if (res) {
                  showToast('异常订单已核销闭环');
                  return true;
                }
                return false;
              }}
              onEscalateOrder={async (orderId) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/escalate`, 'POST');
                if (res?.order) {
                  showToast(`超时订单已自动转派给「${res.order.courierName || '站长队列'}」`);
                  return true;
                }
                return false;
              }}
              onCancelOrder={async (orderId) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/cancel`, 'PATCH', {
                  reason: '站长手机端取消并退回',
                });
                if (res?.order) {
                  showToast(`订单 ${res.order.orderNo} 已取消并退回`);
                  return true;
                }
                return false;
              }}
            />
          )}

          {activeTab === 'miniprogram' && (
            <MiniProgramView
              data={data}
              onPlaceOrder={async (payload) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>('/api/orders', 'POST', payload);
                return res?.order || null;
              }}
              onMpRegister={async (payload) => {
                const res = await apiCall<{ member: Member; isNew: boolean; state: AppStateData }>('/api/mp/register', 'POST', payload);
                return res ? { member: res.member, isNew: res.isNew } : null;
              }}
              onCreateSubscription={async (payload) => {
                return Boolean(await apiCall('/api/subscriptions', 'POST', payload));
              }}
              onToggleSubscription={async (id, active) => {
                await apiCall(`/api/subscriptions/${id}`, 'PATCH', { active });
              }}
              onDeleteSubscription={async (id) => {
                await apiCall(`/api/subscriptions/${id}`, 'DELETE');
              }}
              onTriggerSubscription={async (id) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/subscriptions/${id}/trigger`, 'POST');
                return res?.order || null;
              }}
              onRecharge={async (memberId, packageId) => {
                return Boolean(await apiCall('/api/recharge', 'POST', { memberId, packageId }));
              }}
              onRedeem={async (memberId, itemId) => {
                return Boolean(await apiCall('/api/points/redeem', 'POST', { memberId, itemId }));
              }}
              onRequestInvoice={async (payload) => {
                return Boolean(await apiCall('/api/invoices', 'POST', payload));
              }}
            />
          )}

          {activeTab === 'finance' && (
            <FinanceView
              data={data}
              stationId={effectiveStationId}
              onReconcileOne={async (id) => {
                await apiCall(`/api/orders/${id}/reconcile`, 'PATCH');
                showToast('账单核销确认完成');
              }}
              onReconcileBatch={async (ids) => {
                await apiCall('/api/finance/reconcile-batch', 'POST', { orderIds: ids });
                showToast(`已批量核销 ${ids.length} 笔账单`);
              }}
              onPrintReconciliation={() => setPrintPayload({ kind: 'daily', stationId: effectiveStationId })}
            />
          )}

          {activeTab === 'invoices' && (
            <InvoicesView
              data={data}
              stationId={effectiveStationId}
              onCreateInvoice={async (payload) => {
                const res = await apiCall<{ invoice: Invoice; state: AppStateData }>('/api/invoices', 'POST', payload);
                if (res?.invoice) {
                  showToast(`发票 ${res.invoice.invoiceNo} 已开具`);
                  return res.invoice;
                }
                return null;
              }}
              onPrintInvoice={(inv) => setPrintPayload({ kind: 'invoice', invoice: inv })}
            />
          )}

          {activeTab === 'marketing' && (
            <MarketingView
              data={data}
              onRecharge={async (memberId, packageId) => {
                return Boolean(await apiCall('/api/recharge', 'POST', { memberId, packageId }));
              }}
              onRedeem={async (memberId, itemId) => {
                return Boolean(await apiCall('/api/points/redeem', 'POST', { memberId, itemId }));
              }}
              onCreateCoupon={async (cp: Partial<Coupon>) => {
                const res = await apiCall('/api/coupons', 'POST', cp);
                if (res) {
                  showToast('新优惠券活动已创建');
                  return true;
                }
                return false;
              }}
              onIssueCoupon={async (couponId, targetSegment) => {
                const res = await apiCall<{ issuedTo: number; state: AppStateData }>(`/api/coupons/${couponId}/issue`, 'POST', {
                  targetSegment,
                });
                return res?.issuedTo ?? -1;
              }}
            />
          )}

          {activeTab === 'stations' && (
            <MultiStationView
              data={data}
              onAddStation={async (payload) => {
                const res = await apiCall('/api/stations', 'POST', payload);
                if (res) {
                  showToast('新分站创建成功，已初始化默认商品库存');
                  return true;
                }
                return false;
              }}
              onSwitchToStation={(stId) => {
                setRole('station_manager');
                setSelectedStationId(stId);
                setActiveTab('dashboard');
                const stName = data.stations.find((s) => s.id === stId)?.name || '';
                showToast(`已切换至「${stName}」独立数据隔离视角`);
              }}
            />
          )}

          {activeTab === 'integrations' && (
            <IntegrationsView
              data={data}
              onSaveConfig={async (patch: Partial<IntegrationConfig>) => {
                return Boolean(await apiCall('/api/integrations', 'PATCH', patch));
              }}
              onTestWeCom={async () => {
                const res = await apiCall<{ detail: string; status: string; state: AppStateData }>('/api/wecom/test-webhook', 'POST');
                if (!res) return null;
                return { detail: res.detail || '测试完成', status: res.status || 'sent' };
              }}
              onAddCourier={async (payload) => {
                const res = await apiCall('/api/couriers', 'POST', payload);
                if (res) {
                  showToast('送水工已绑定企业微信通讯录并参与自动派单');
                  return true;
                }
                return false;
              }}
              onSendSms={async (phone, name, content) => {
                return Boolean(
                  await apiCall('/api/sms/send', 'POST', {
                    recipientPhone: phone,
                    recipientName: name,
                    content,
                    stationId: effectiveStationId === 'all' ? data.stations[0].id : effectiveStationId,
                  })
                );
              }}
              onRestoreBackup={async (json) => {
                const res = await apiCall('/api/backup/restore', 'POST', json);
                if (res) {
                  showToast('全站备份恢复成功');
                  return true;
                }
                return false;
              }}
              onRefreshState={loadBootstrap}
            />
          )}

          {activeTab === 'help' && (
            <HelpCenterView
              onNavigate={setActiveTab}
              onQuickPhoneOrder={() => {
                setQuickOrderMember(null);
                setShowQuickOrder(true);
              }}
              onOpenManagerMobile={() => setShowManagerMobileModal(true)}
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      {activeDetailOrder && (
        <OrderDetailDrawer
          order={activeDetailOrder}
          onClose={() => setDetailOrderId(null)}
          onPrintSlip={(o) => setPrintPayload({ kind: 'slip', order: o })}
          onCancelOrder={async (orderId) => {
            const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/cancel`, 'PATCH', {
              reason: '站长在详情页取消并退回',
            });
            if (res?.order) showToast(`订单 ${res.order.orderNo} 已取消并退回原账户`);
          }}
        />
      )}

      {showQuickOrder && (
        <QuickOrderModal
          data={data}
          initialMember={quickOrderMember}
          onClose={() => setShowQuickOrder(false)}
          onSubmit={async (payload) => {
            const res = await apiCall<{ order: Order; state: AppStateData }>('/api/orders', 'POST', payload);
            if (res?.order) {
              showToast(`订单 ${res.order.orderNo} 已创建并派给「${res.order.courierName || '待定'}」`);
              return res.order;
            }
            return null;
          }}
        />
      )}

      {showManagerMobileModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1826]/55 p-4 no-print"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowManagerMobileModal(false);
          }}
        >
          <div className="relative w-full max-w-[400px]">
            <ManagerMobileView
              data={data}
              modal
              onCloseModal={() => setShowManagerMobileModal(false)}
              onQuickOrder={async (payload) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>('/api/orders', 'POST', payload);
                if (res?.order) showToast(`已派单 ${res.order.orderNo} → ${res.order.courierName || '待定'}`);
                return res?.order || null;
              }}
              onVerifyQr={async (orderId) => {
                const res = await apiCall(`/api/orders/${orderId}/verify-qr`, 'POST');
                if (res) {
                  showToast('收款码转账已核销到账');
                  return true;
                }
                return false;
              }}
              onResolveException={async (orderId, note) => {
                const res = await apiCall(`/api/orders/${orderId}/exception`, 'PATCH', { resolve: true, note });
                if (res) {
                  showToast('异常订单已核销闭环');
                  return true;
                }
                return false;
              }}
              onEscalateOrder={async (orderId) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/escalate`, 'POST');
                if (res?.order) {
                  showToast(`超时订单已自动转派给「${res.order.courierName || '站长队列'}」`);
                  return true;
                }
                return false;
              }}
              onCancelOrder={async (orderId) => {
                const res = await apiCall<{ order: Order; state: AppStateData }>(`/api/orders/${orderId}/cancel`, 'PATCH', {
                  reason: '站长手机端取消并退回',
                });
                if (res?.order) {
                  showToast(`订单 ${res.order.orderNo} 已取消并退回`);
                  return true;
                }
                return false;
              }}
            />
          </div>
        </div>
      )}

      {showQuickHelp && (
        <QuickHelpDrawer
          activeTab={activeTab}
          onClose={() => setShowQuickHelp(false)}
          onNavigate={setActiveTab}
          onQuickPhoneOrder={() => {
            setQuickOrderMember(null);
            setShowQuickOrder(true);
          }}
        />
      )}

      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg px-4 py-3 text-xs font-medium text-white shadow-lg no-print ${
            toast.type === 'err' ? 'bg-rose-700' : 'bg-[#0C1826]'
          }`}
        >
          {toast.type === 'err' ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>

    {printPayload && (
      <PrintReportModal
        data={data}
        payload={printPayload}
        onClose={() => setPrintPayload(null)}
      />
    )}
    </>
  );
}
