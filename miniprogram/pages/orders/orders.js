const api = require('../../utils/api');

Page({
  data: { member: null, orders: [] },
  async onShow() {
    const member = getApp().globalData.member;
    if (!member) {
      this.setData({ member: null, orders: [] });
      return;
    }
    const state = await api.getBootstrap();
    const list = (state.orders || []).filter((o) => o.memberId === member.id);
    this.setData({ member, orders: list });
  },
  async onInvoice(e) {
    const o = e.currentTarget.dataset.order;
    const { member } = this.data;
    if (!member || !o) return;
    await api.requestInvoice({
      stationId: o.stationId,
      memberId: member.id,
      orderNos: [o.orderNo],
      type: member.type === 'corporate' ? 'vat_special' : 'ordinary_electronic',
      buyerName: member.companyName || member.name,
      taxId: member.taxId,
      totalAmount: o.totalAmount || 36,
      quantity: o.quantity
    });
    wx.showToast({ title: '电子发票已开具', icon: 'success' });
    this.onShow();
  }
});
