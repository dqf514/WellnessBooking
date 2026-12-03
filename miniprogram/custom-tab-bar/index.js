const i18n = require("../utils/i18n");

/**
 * 自定义底部导航：图标与文字都在这里画。
 * 之所以不用微信原生标签栏，是因为原生那一栏的标签文字紧贴屏幕边缘，
 * 换手机（没有手势条）时几乎粘在屏幕上；自己画就能留出一点缝隙，
 * 顺便让底部图标和其它页面的线条图标是同一套画法。
 */
Component({
  options: { styleIsolation: "apply-shared" },

  data: {
    selected: 0,
    t: {},
    list: i18n.TAB_BAR.map((item) => ({ path: "/" + item.pagePath, icon: item.icon, key: item.key })),
  },

  lifetimes: {
    attached() {
      this.setData({ t: i18n.dict() });
    },
  },

  methods: {
    /** 点标签：切到对应的标签页。 */
    switchTab(event) {
      const index = Number(event.currentTarget.dataset.index);
      if (index === this.data.selected) return;
      wx.switchTab({ url: this.data.list[index].path });
    },
  },
});
