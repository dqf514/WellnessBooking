const { request, getToken } = require("../../utils/api");
const format = require("../../utils/format");

Page({
  data: {
    products: [],
    loading: true,
    error: "",
    busy: false,
  },

  onShow() {
    this.load();
  },

  async load() {
    this.setData({ loading: true, error: "" });
    try {
      const boot = await request({ url: "/api/public/bootstrap" });
      const products = (boot.products || []).map((row) => ({
        ...row,
        priceLabel: format.money(row.price),
        originalLabel: row.original_price ? format.money(row.original_price) : "",
        sessionLabel: row.total_sessions ? `${row.total_sessions} 次` : "",
        daysLabel: row.validity_days ? `${row.validity_days} 天` : "",
        benefitList: (row.benefits || []).map((item) => (typeof item === "string" ? item : item.label || item.name || "")),
      }));
      this.setData({ products });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  /** 线上只收 5000 元以内的卡，超过的提示联系前台。 */
  async buy(event) {
    if (!getToken()) {
      wx.navigateTo({ url: "/pages/login/login?redirect=pages/cards/cards" });
      return;
    }
    const id = Number(event.currentTarget.dataset.id);
    const product = this.data.products.find((row) => row.id === id);
    if (!product) return;
    if (!product.online_sale || product.price > 5000) {
      wx.showModal({ title: "请联前台购买", content: "该产品需要到店办理，可致电前台咨询。", showCancel: false });
      return;
    }
    const confirmed = await new Promise((resolve) => {
      wx.showModal({
        title: "提交购卡申请",
        content: `${product.name}\n${product.priceLabel}\n提交后到店核验付款并开卡。`,
        success: (res) => resolve(res.confirm),
      });
    });
    if (!confirmed) return;
    if (this.data.busy) return;
    this.setData({ busy: true, error: "" });
    try {
      const order = await request({ url: "/api/public/orders", method: "POST", data: { product_id: id }, auth: true });
      wx.showModal({
        title: "申请已提交",
        content: `电子码 ${order.redemption_code}\n请到店核验付款后开卡，也可在「我的 · 购卡申请」里查看。`,
        showCancel: false,
      });
    } catch (err) {
      wx.showModal({ title: "提交失败", content: err.message, showCancel: false });
    } finally {
      this.setData({ busy: false });
    }
  },
});
