const { staffRequest, getStaffUser } = require("../../utils/api");
const staff = require("../../utils/staff");

function fixed(value) {
  return Number(value || 0).toFixed(2);
}

function saleView(sale) {
  return Object.assign({}, sale, {
    amountText: fixed(sale.amount),
    grossAmountText: fixed(sale.gross_amount),
    discountAmountText: fixed(sale.discount_amount),
    items: (sale.items || []).map((item) => Object.assign({}, item, { receivedAmountText: fixed(item.received_amount) })),
  });
}

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    tab: "shop",
    keyword: "",
    allProducts: [],
    products: [],
    cart: {},
    cartItems: [],
    cartCount: 0,
    cartTotal: "0.00",
    canWrite: false,
    loading: true,
    busy: false,
    error: "",
    message: "",
    checkoutOpen: false,
    discount: "0",
    received: "0.00",
    note: "",
    taxRate: 13,
    paymentMethods: [],
    paymentMethod: "cash",
    memberKeyword: "",
    memberResults: [],
    memberId: 0,
    memberName: "",
    saleResult: null,
    sales: [],
    saleDetail: null,
    stockProduct: null,
    stockKind: "inbound",
    stockQuantity: "1",
    stockCost: "0",
    stockNote: "",
  },

  onShow() {
    if (!staff.requireStaff()) return;
    const user = getStaffUser();
    this.setData({ canWrite: staff.can(user, "retail.write") });
    this.load();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
  },

  async load() {
    this.setData({ loading: true, error: "" });
    try {
      const [productResult, taxResult, methodResult, salesResult] = await Promise.all([
        staffRequest({ url: "/api/admin/retail/products" }),
        staffRequest({ url: "/api/admin/retail/categories/retail-tax" }),
        staffRequest({ url: "/api/admin/payment-methods" }),
        staffRequest({ url: "/api/admin/retail/sales" }),
      ]);
      const allProducts = (productResult.items || []).map((item) => Object.assign({}, item, { priceText: fixed(item.price) }));
      this.setData({
        allProducts,
        taxRate: Number(taxResult.tax_rate || 13),
        paymentMethods: (methodResult.items || []).filter((item) => item.active),
        sales: (salesResult.items || []).slice(0, 50).map(saleView),
      });
      this.applyProductFilter();
      this.syncCart(this.data.cart);
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  switchTab(event) {
    this.setData({ tab: event.currentTarget.dataset.tab, error: "", message: "" });
  },

  onKeyword(event) {
    this.setData({ keyword: event.detail.value });
    this.applyProductFilter();
  },

  applyProductFilter() {
    const keyword = this.data.keyword.trim().toLowerCase();
    const products = this.data.allProducts.filter((item) => item.active && (!keyword || `${item.name} ${item.name_en || ""} ${item.code} ${item.supplier || ""}`.toLowerCase().includes(keyword)));
    this.setData({ products });
  },

  syncCart(cart) {
    const cartItems = Object.keys(cart).map((id) => {
      const product = this.data.allProducts.find((item) => item.id === Number(id));
      if (!product) return null;
      const entry = cart[id];
      return Object.assign({}, product, { quantity: entry.quantity, is_5d: !!entry.is_5d, subtotal: (product.price * entry.quantity).toFixed(2) });
    }).filter(Boolean);
    const total = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    this.setData({ cart, cartItems, cartCount: cartItems.reduce((sum, item) => sum + item.quantity, 0), cartTotal: total.toFixed(2) });
    return total;
  },

  addProduct(event) {
    if (!this.data.canWrite) return;
    const id = Number(event.currentTarget.dataset.id);
    const product = this.data.allProducts.find((item) => item.id === id);
    const current = (this.data.cart[id] || { quantity: 0, is_5d: false }).quantity;
    if (!product || current >= product.stock) {
      wx.showToast({ title: "已超过当前库存", icon: "none" });
      return;
    }
    const cart = Object.assign({}, this.data.cart, { [id]: { quantity: current + 1, is_5d: !!(this.data.cart[id] || {}).is_5d } });
    this.syncCart(cart);
  },

  decreaseProduct(event) {
    const id = Number(event.currentTarget.dataset.id);
    const entry = this.data.cart[id];
    if (!entry) return;
    const cart = Object.assign({}, this.data.cart);
    if (entry.quantity <= 1) delete cart[id];
    else cart[id] = { quantity: entry.quantity - 1, is_5d: entry.is_5d };
    this.syncCart(cart);
  },

  toggleFiveD(event) {
    const id = Number(event.currentTarget.dataset.id);
    const entry = this.data.cart[id];
    if (!entry) return;
    const cart = Object.assign({}, this.data.cart, { [id]: { quantity: entry.quantity, is_5d: !entry.is_5d } });
    this.syncCart(cart);
  },

  openCheckout() {
    if (!this.data.cartItems.length) return;
    this.setData({ checkoutOpen: true, discount: "0", received: this.data.cartTotal, note: "", memberKeyword: "", memberResults: [], memberId: 0, memberName: "", saleResult: null, error: "" });
  },

  closeCheckout() {
    this.setData({ checkoutOpen: false });
  },

  onDiscount(event) {
    const discount = event.detail.value;
    const received = Math.max(0, Number(this.data.cartTotal) - (Number(discount) || 0)).toFixed(2);
    this.setData({ discount, received });
  },

  onReceived(event) {
    this.setData({ received: event.detail.value });
  },

  onNote(event) {
    this.setData({ note: event.detail.value });
  },

  onPaymentMethod(event) {
    this.setData({ paymentMethod: this.data.paymentMethods[Number(event.detail.value)].code });
  },

  onMemberKeyword(event) {
    this.setData({ memberKeyword: event.detail.value });
  },

  async searchMember() {
    this.setData({ busy: true, error: "" });
    try {
      const result = await staffRequest({ url: `/api/staff/members?q=${encodeURIComponent(this.data.memberKeyword.trim())}` });
      this.setData({ memberResults: result.items || [] });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  selectMember(event) {
    const id = Number(event.currentTarget.dataset.id);
    const member = this.data.memberResults.find((item) => item.id === id);
    this.setData({ memberId: id, memberName: member ? member.name : "" });
  },

  clearMember() {
    this.setData({ memberId: 0, memberName: "", memberResults: [] });
  },

  async checkout() {
    if (this.data.busy || !this.data.cartItems.length) return;
    const discount = Number(this.data.discount || 0);
    const received = Number(this.data.received);
    if (discount < 0 || discount > Number(this.data.cartTotal) || received < 0 || Number.isNaN(received)) {
      this.setData({ error: "请检查折扣与实收金额" });
      return;
    }
    if (!(await staff.modalConfirm("确认零售结算？", `共 ${this.data.cartCount} 件商品\n实收 ¥${received.toFixed(2)}\n\n结算后立即扣减库存并生成财务流水。`, "确认结算"))) return;
    this.setData({ busy: true, error: "" });
    try {
      const result = await staffRequest({ url: "/api/admin/retail/checkout", method: "POST", data: {
        items: this.data.cartItems.map((item) => ({ product_id: item.id, quantity: item.quantity, unit_price: item.price, is_5d: item.is_5d })),
        member_id: this.data.memberId || undefined,
        payment_method: this.data.paymentMethod,
        discount_amount: discount,
        amount: received,
        tax_rate: this.data.taxRate,
        note: this.data.note,
      } });
      this.setData({ checkoutOpen: false, cart: {}, cartItems: [], cartCount: 0, saleResult: saleView(result), message: `结算成功 ${result.code}` });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  closeSaleResult() {
    this.setData({ saleResult: null });
  },

  openSale(event) {
    const sale = this.data.sales.find((item) => item.id === Number(event.currentTarget.dataset.id));
    this.setData({ saleDetail: sale || null });
  },

  closeSale() {
    this.setData({ saleDetail: null });
  },

  async cancelSale() {
    const sale = this.data.saleDetail;
    if (!sale || sale.status !== "paid") return;
    if (!(await staff.modalConfirm("撤销这笔零售结算？", "将退回本单商品库存，相关流水会置为已取消，不再计入现金实收。", "确认撤销"))) return;
    this.setData({ busy: true, error: "" });
    try {
      await staffRequest({ url: `/api/admin/retail/sales/${sale.id}/cancel`, method: "POST" });
      this.setData({ saleDetail: null, message: "消费记录已撤销，库存已退回" });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  openStock(event) {
    const product = this.data.allProducts.find((item) => item.id === Number(event.currentTarget.dataset.id));
    if (!product) return;
    this.setData({ stockProduct: product, stockKind: "inbound", stockQuantity: "1", stockCost: String(product.cost_price || 0), stockNote: "", error: "" });
  },

  closeStock() {
    this.setData({ stockProduct: null });
  },

  onStockKind(event) {
    this.setData({ stockKind: ["inbound", "outbound", "loss"][Number(event.detail.value)] });
  },

  onStockQuantity(event) {
    const stockQuantity = event.detail.value;
    const cost = this.data.stockProduct ? Number(this.data.stockProduct.cost_price || 0) * (Number(stockQuantity) || 0) : 0;
    this.setData({ stockQuantity, stockCost: cost.toFixed(2) });
  },

  onStockCost(event) {
    this.setData({ stockCost: event.detail.value });
  },

  onStockNote(event) {
    this.setData({ stockNote: event.detail.value });
  },

  async saveStock() {
    const product = this.data.stockProduct;
    const quantity = Number(this.data.stockQuantity);
    if (!product || !Number.isInteger(quantity) || quantity <= 0) {
      this.setData({ error: "出入库数量必须为正整数" });
      return;
    }
    this.setData({ busy: true, error: "" });
    try {
      await staffRequest({ url: `/api/admin/retail/products/${product.id}/stock-moves`, method: "POST", data: { kind: this.data.stockKind, quantity, total_cost: Number(this.data.stockCost || 0), note: this.data.stockNote } });
      this.setData({ stockProduct: null, message: "库存已更新" });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  noop() {},
});
