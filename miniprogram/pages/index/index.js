const api = require('../../utils/api');

Page({
  data: {
    member: null,
    products: [],
    selectedProductId: '',
    qty: 2,
    payMethod: 'ticket',
    form: { name: '', phone: '', address: '', zone: '天府二街' }
  },
  onShow() {
    this.loadData();
  },
  async loadData() {
    try {
      const app = getApp();
      const state = await api.getBootstrap();
      const barrels = (state.products || []).filter((p) => p.isBarrel);
      let current = app.globalData.member;
      if (current) {
        current = (state.members || []).find((m) => m.id === current.id || m.phone === current.phone) || current;
        app.setMember(current);
      }
      this.setData({
        member: current,
        products: barrels,
        selectedProductId: this.data.selectedProductId || (barrels[0] && barrels[0].id) || ''
      });
    } catch (e) {
      wx.showToast({ title: '请确认后端服务已启动', icon: 'none' });
    }
  },
  onInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: e.detail.value });
  },
  async onRegister() {
    const { name, phone, address, zone } = this.data.form;
    if (!/^1\d{10}$/.test(phone)) {
      wx.showToast({ title: '请输入11位手机号', icon: 'none' });
      return;
    }
    try {
      const res = await api.registerOrLogin({ name, phone, address, zone });
      getApp().setMember(res.member);
      this.setData({ member: res.member });
      wx.showToast({ title: res.isNew ? '注册成功，已赠新人券' : '登录成功', icon: 'success' });
    } catch (e) {
      wx.showToast({ title: e.message || '注册失败', icon: 'none' });
    }
  },
  onLogout() {
    getApp().setMember(null);
    this.setData({ member: null });
  },
  pickProduct(e) {
    this.setData({ selectedProductId: e.currentTarget.dataset.id });
  },
  changeQty(e) {
    const delta = Number(e.currentTarget.dataset.delta);
    this.setData({ qty: Math.max(1, this.data.qty + delta) });
  },
  pickPay(e) {
    this.setData({ payMethod: e.currentTarget.dataset.method });
  },
  async onSubmitOrder() {
    const { member, selectedProductId, qty, payMethod } = this.data;
    if (!member) return;
    try {
      const res = await api.createOrder({
        memberId: member.id,
        productId: selectedProductId,
        quantity: qty,
        paymentMethod: payMethod
      });
      wx.showModal({
        title: '下单成功',
        content: `单号 ${res.order.orderNo} 已自动派单给 ${res.order.courierName || '站长队列'}`,
        showCancel: false
      });
      this.loadData();
    } catch (e) {
      wx.showToast({ title: e.message || '下单失败', icon: 'none' });
    }
  }
});
