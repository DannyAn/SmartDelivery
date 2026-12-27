// 清泉智送微信小程序 API 封装
// 打包导出时会自动替换 __BASE_URL__；本地开发请修改 app.js 的 globalData.apiBaseUrl
const DEFAULT_BASE_URL = '__BASE_URL__';

function getBaseUrl() {
  const app = getApp();
  if (app && app.globalData && app.globalData.apiBaseUrl) {
    return app.globalData.apiBaseUrl;
  }
  return DEFAULT_BASE_URL.startsWith('http') ? DEFAULT_BASE_URL : 'http://127.0.0.1:3000/api';
}

function request(path, method = 'GET', data) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: getBaseUrl() + path,
      method,
      data,
      header: { 'Content-Type': 'application/json' },
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          reject(new Error((res.data && res.data.error) || '请求失败'));
        }
      },
      fail(err) {
        reject(err);
      }
    });
  });
}

module.exports = {
  getBootstrap: () => request('/bootstrap'),
  registerOrLogin: (payload) => request('/mp/register', 'POST', payload),
  createOrder: (payload) => request('/orders', 'POST', { ...payload, source: 'miniprogram' }),
  listSubscriptions: (memberId) => request('/subscriptions?memberId=' + encodeURIComponent(memberId)),
  createSubscription: (payload) => request('/subscriptions', 'POST', payload),
  updateSubscription: (id, patch) => request('/subscriptions/' + id, 'PATCH', patch),
  deleteSubscription: (id) => request('/subscriptions/' + id, 'DELETE'),
  recharge: (memberId, packageId) => request('/recharge', 'POST', { memberId, packageId }),
  requestInvoice: (payload) => request('/invoices', 'POST', payload)
};
