export type RoleMode = 'super_admin' | 'station_manager' | 'courier' | 'member';

export type OrderStatus =
  | 'pending_dispatch'
  | 'dispatched'
  | 'accepted'
  | 'delivering'
  | 'completed'
  | 'exception'
  | 'cancelled';

export type ExceptionType =
  | 'timeout_unaccepted'
  | 'no_answer'
  | 'customer_reschedule'
  | 'address_error'
  | 'damaged_barrel'
  | 'amount_mismatch'
  | 'rejected';

export interface Station {
  id: string;
  name: string;
  code: string;
  address: string;
  managerName: string;
  managerPhone: string;
  zones: string[];
  monthlyTargetBarrels: number;
  wecomBotName: string;
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  spec: string;
  category: 'spring' | 'purified' | 'alkaline' | 'dispenser';
  retailPrice: number;
  ticketPrice: number;
  corporatePrice: number;
  costPrice: number;
  depositPerBarrel: number;
  imageUrl: string;
  isBarrel: boolean;
  /** stationId -> stock info */
  stockByStation: Record<string, { fullBarrels: number; emptyBarrels: number; safetyThreshold: number }>;
}

export interface Member {
  id: string;
  stationId: string;
  name: string;
  phone: string;
  address: string;
  zone: string;
  type: 'personal' | 'corporate';
  companyName?: string;
  taxId?: string;
  companyBank?: string;
  companyAccount?: string;
  companyAddress?: string;
  creditCycle?: string;
  preferredProductId: string;
  remainingTickets: number;
  balance: number;
  points: number;
  barrelDepositCount: number;
  owedBarrels: number;
  totalOrders: number;
  totalBarrels: number;
  lastOrderAt: string;
  createdAt: string;
  notes?: string;
  couponIds: string[];
}

export interface Courier {
  id: string;
  stationId: string;
  name: string;
  phone: string;
  wecomUserId: string;
  zones: string[];
  status: 'online' | 'busy' | 'offline';
  commissionPerBarrel: number;
  todayDelivered: number;
  activeOrderCount: number;
  rating: number;
  isBackup?: boolean;
}

export interface OrderTimelineEvent {
  time: string;
  actor: string;
  action: string;
  channel: 'system' | 'phone' | 'wecom' | 'miniprogram' | 'sms' | 'manager' | 'courier';
}

export interface Order {
  id: string;
  orderNo: string;
  stationId: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  memberType: 'personal' | 'corporate';
  companyName?: string;
  address: string;
  zone: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  couponCode?: string;
  totalAmount: number;
  costAmount?: number;
  paymentMethod: 'ticket' | 'balance' | 'wechat_pay' | 'alipay' | 'qr_manual' | 'corporate_credit' | 'cod';
  paymentStatus: 'paid' | 'pending_settlement' | 'cod_pending';
  transactionId?: string;
  source: 'phone' | 'miniprogram' | 'auto_recurring' | 'manager';
  status: OrderStatus;
  dispatchMode: 'auto' | 'manual';
  courierId?: string;
  courierName?: string;
  emptyBarrelsReturned: number;
  barrelDebtDelta?: number;
  cashCollected: number;
  receiptNote?: string;
  receiptPhotoLabel?: string;
  exceptionType?: ExceptionType;
  exceptionReason?: string;
  exceptionResolved?: boolean;
  cancelReason?: string;
  reconciled: boolean;
  invoiceId?: string;
  createdAt: string;
  dispatchedAt?: string;
  reminderSentAt?: string;
  acceptedAt?: string;
  deliveredAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  timeline: OrderTimelineEvent[];
}

export interface WeComLog {
  id: string;
  stationId: string;
  orderNo: string;
  courierName: string;
  wecomUserId: string;
  messageType: 'dispatch_card' | 'timeout_reminder' | 'escalation_notice' | 'test_ping';
  title: string;
  summary: string;
  webhookMode: 'real_webhook' | 'sandbox';
  status: 'sent' | 'accepted' | 'failed';
  createdAt: string;
  payloadPreview: string;
}

export interface SmsLog {
  id: string;
  stationId: string;
  orderNo?: string;
  recipientPhone: string;
  recipientName: string;
  templateCode: string;
  trigger: 'order_created' | 'dispatched' | 'delivering' | 'completed' | 'low_ticket' | 'recharge' | 'coupon' | 'exception';
  content: string;
  status: 'delivered' | 'queued' | 'failed';
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  stationId: string;
  memberId: string;
  orderNos: string[];
  type: 'ordinary_electronic' | 'vat_special';
  buyerName: string;
  taxId?: string;
  bankInfo?: string;
  addressPhone?: string;
  itemName: string;
  quantity: number;
  amountExclTax: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  status: 'issued' | 'pending_review';
  issuedAt: string;
  checkCode: string;
}

export interface RechargePackage {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
  bonusBalance: number;
  bonusTickets: number;
  bonusPoints: number;
  forType: 'personal' | 'corporate' | 'all';
}

export interface PointItem {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  stock: number;
  imageUrl: string;
  category: 'service' | 'accessory' | 'beverage';
}

export interface RedemptionRecord {
  id: string;
  memberId: string;
  memberName: string;
  itemTitle: string;
  pointsUsed: number;
  createdAt: string;
  status: 'fulfilled' | 'pending';
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  type: 'fixed' | 'free_delivery' | 'new_member' | 'wakeup';
  value: number;
  minSpend: number;
  validUntil: string;
  issuedCount: number;
  usedCount: number;
  targetSegment: 'all' | 'low_tickets' | 'dormant_14d' | 'corporate';
}

export interface AutomationRule {
  id: string;
  key: 'auto_dispatch' | 'auto_wecom_push' | 'timeout_escalate' | 'exception_gate' | 'low_ticket_wakeup' | 'stock_alert' | 'auto_sms';
  title: string;
  description: string;
  enabled: boolean;
  thresholdLabel: string;
  thresholdValue: number;
  thresholdUnit: string;
  triggeredCount: number;
}

export interface AutomationLog {
  id: string;
  ruleKey: AutomationRule['key'];
  stationId: string;
  orderNo?: string;
  summary: string;
  result: 'auto_completed' | 'escalated_to_manager' | 'notified';
  createdAt: string;
}

export interface IntegrationConfig {
  wecomCorpId: string;
  wecomAgentId: string;
  wecomWebhookUrl: string;
  wecomRealPushEnabled: boolean;
  smsProvider: 'aliyun' | 'tencent' | 'custom_webhook';
  smsSignName: string;
  smsEndpoint: string;
  smsAutoEnabled: boolean;
  miniProgramAppId: string;
  miniProgramServerUrl: string;
  sellerName: string;
  sellerTaxId: string;
  sellerBankAccount: string;
  sellerAddressPhone: string;
}

export interface FlagshipSettings {
  multiStationEnabled: boolean;
  lastBackupAt?: string;
  lastPatrolAt?: string;
  patrolCount: number;
  qrCollectionTip: string;
}

export interface WaterSubscription {
  id: string;
  stationId: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  productId: string;
  productName: string;
  quantity: number;
  intervalDays: number;
  preferredSlot: string;
  paymentMethod: 'ticket' | 'balance' | 'cod' | 'corporate_credit';
  nextDeliveryAt: string;
  lastTriggeredAt?: string;
  active: boolean;
  createdAt: string;
}

export interface AppStateData {
  stations: Station[];
  products: Product[];
  members: Member[];
  couriers: Courier[];
  orders: Order[];
  subscriptions: WaterSubscription[];
  wecomLogs: WeComLog[];
  smsLogs: SmsLog[];
  invoices: Invoice[];
  rechargePackages: RechargePackage[];
  pointItems: PointItem[];
  redemptions: RedemptionRecord[];
  coupons: Coupon[];
  automationRules: AutomationRule[];
  automationLogs: AutomationLog[];
  integrations: IntegrationConfig;
  flagshipSettings: FlagshipSettings;
  inventoryLogs: {
    id: string;
    stationId: string;
    productId: string;
    productName: string;
    type: 'inbound' | 'delivery_out' | 'empty_return' | 'adjust';
    fullDelta: number;
    emptyDelta: number;
    note: string;
    createdAt: string;
  }[];
}
