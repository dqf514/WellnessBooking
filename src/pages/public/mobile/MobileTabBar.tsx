import { Icon } from "@/components/UI";
import { MOBILE_TAB_BAR } from "@/lib/mobileI18n";
import { useMobile } from "./MobileContext";

/** 底部四个 tab：首页 / 课表 / 我的 / 设置。二级页打开时不显示（与小程序一致）。 */
export function MobileTabBar() {
  const { mt, tab, goTab, top } = useMobile();
  if (top) return null;
  return <nav className="m-tabbar" aria-label={mt("nav_home")}>
    {MOBILE_TAB_BAR.map((item) => <button key={item.tab} type="button" className={`m-tb-item ${tab === item.tab ? "m-tb-on" : ""}`} aria-current={tab === item.tab ? "page" : undefined} onClick={() => goTab(item.tab)}><Icon name={item.icon} size={23}/><span className="m-tb-text">{mt(item.key)}</span></button>)}
  </nav>;
}
