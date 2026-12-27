App({
  globalData: {
    member: null,
    // 生产上线时替换为你的 HTTPS 域名（需在微信公众平台配置 request 合法域名）
    apiBaseUrl: 'http://127.0.0.1:3000/api'
  },
  onLaunch() {
    const cached = wx.getStorageSync('qq_member');
    if (cached) {
      this.globalData.member = cached;
    }
  },
  setMember(member) {
    this.globalData.member = member;
    if (member) {
      wx.setStorageSync('qq_member', member);
    } else {
      wx.removeStorageSync('qq_member');
    }
  }
});
