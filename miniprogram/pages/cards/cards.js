const { request, getToken } = require("../../utils/api");
const format = require("../../utils/format");
const i18n = require("../../utils/i18n");
const subscriptions = require("../../utils/subscriptions");

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    t: {},
    products: [],
    loading: true,
    error: "",
    busy: false,
    subscriptionItems: [],
  },

  onShow() {
    this.setData({ t: i18n.dict() });
    i18n.applyChrome("nav_cards");
    this.load();
  },

  async load() {
    this.setData({ loading: true, error: "" });
    try {
      const [boot, subscriptionItems] = await Promise.all([
        request({ url: "/api/public/bootstrap" }),
        getToken() ? subscriptions.loadOptions() : Promise.resolve([]),
      ]);
      this.setData({ subscriptionItems });
      const products = (boot.products || []).map((row) => ({
        ...row,
        productName: i18n.pick(row.name, row.name_en),
        descriptionLabel: i18n.pick(row.description, row.description_en),
        priceLabel: format.money(row.price),
        originalLabel: row.original_price ? format.money(row.original_price) : "",
        sessionLabel: row.total_sessions ? `${row.total_sessions} ${i18n.t("unitSession")}` : "",
        daysLabel: row.validity_days ? `${row.validity_days} ${i18n.t("unitDay")}` : "",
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
  async reserve(event) {
    if (!getToken()) {
      wx.navigateTo({ url: "/pages/login/login?redirect=pages/cards/cards" });
      return;
    }
    const id = Number(event.currentTarget.dataset.id);
    const product = this.data.products.find((row) => row.id === id);
    if (!product) return;
    if (!product.online_sale || product.price > 5000) {
      wx.showModal({ title: this.data.t.cardsCallFront, content: this.data.t.cardsCallFrontBody, showCancel: false });
      return;
    }
    const confirmed = await new Promise((resolve) => {
      wx.showModal({
        title: this.data.t.cardsSubmit,
        content: `${product.productName}\n${product.priceLabel}\n${this.data.t.cardsSubmitBody}`,
        success: (res) => resolve(res.confirm),
      });
    });
    if (!confirmed) return;
    if (this.data.busy) return;
    this.setData({ busy: true, error: "" });
    try {
      await subscriptions.authorize(this.data.subscriptionItems, ["card_expiry"]);
      const order = await request({ url: "/api/public/orders", method: "POST", data: { product_id: id }, auth: true });
      wx.showModal({
        title: this.data.t.cardsSubmitted,
        content: `${this.data.t.meCode} ${order.redemption_code}\n${this.data.t.cardsSubmittedBody}`,
        showCancel: false,
      });
    } catch (err) {
      wx.showModal({ title: this.data.t.cardsSubmitFailed, content: err.message, showCancel: false });
    } finally {
      this.setData({ busy: false });
    }
  },
});
