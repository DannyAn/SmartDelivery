const api = require('../../utils/api');

Page({
  data: { member: null, packages: [] },
  async onShow() {
    const member = getApp().globalData.member;
    const state = await api.getBootstrap();
    this.setData({ member, packages: state.rechargePackages || [] });
  },
  async onRecharge(e) {
    const { member } = this.data;
    if (!member) {
      wx.showToast({ title: '请先登录会员', icon: 'none' });
      return;
    }
    const pkgId = e.currentTarget.dataset.id;
    const res = await api.recharge(member.id, pkgId);
    getApp().setMember(res.member);
    this.setData({ member: res.member });
    wx.showToast({ title: '充值及赠礼已到账', icon: 'success' });
  }
});
