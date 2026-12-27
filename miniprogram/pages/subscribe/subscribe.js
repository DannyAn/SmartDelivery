const api = require('../../utils/api');

Page({
  data: {
    member: null,
    subscriptions: [],
    products: [],
    productIndex: 0,
    intervalDays: 7,
    quantity: 2,
    preferredSlot: '上午 09:00-11:00'
  },
  onShow() {
    this.loadData();
  },
  async loadData() {
    const app = getApp();
    const member = app.globalData.member;
    if (!member) {
      this.setData({ member: null, subscriptions: [] });
      return;
    }
    const [state, subRes] = await Promise.all([
      api.getBootstrap(),
      api.listSubscriptions(member.id)
    ]);
    const barrels = (state.products || []).filter((p) => p.isBarrel);
    this.setData({
      member,
      products: barrels,
      subscriptions: subRes.subscriptions || []
    });
  },
  onInterval(e) {
    this.setData({ intervalDays: Number(e.currentTarget.dataset.days) });
  },
  onQty(e) {
    this.setData({ quantity: Math.max(1, this.data.quantity + Number(e.currentTarget.dataset.delta)) });
  },
  async onCreate() {
    const { member, products, productIndex, intervalDays, quantity, preferredSlot } = this.data;
    if (!member || !products[productIndex]) return;
    await api.createSubscription({
      memberId: member.id,
      productId: products[productIndex].id,
      intervalDays,
      quantity,
      preferredSlot,
      paymentMethod: member.type === 'corporate' ? 'corporate_credit' : 'ticket'
    });
    wx.showToast({ title: '已开启周期自动送水', icon: 'success' });
    this.loadData();
  },
  async onToggle(e) {
    const id = e.currentTarget.dataset.id;
    const active = !e.currentTarget.dataset.active;
    await api.updateSubscription(id, { active });
    this.loadData();
  },
  async onDelete(e) {
    await api.deleteSubscription(e.currentTarget.dataset.id);
    this.loadData();
  }
});
