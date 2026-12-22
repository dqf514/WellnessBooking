import { Icon } from "@/components/UI";
import type { MKey } from "@/lib/mobileI18n";
import { useMobile } from "./MobileContext";
import type { MobileTab, SubPageKey } from "./shared";

/** 顶部标题：tab 页显示自己的名字，二级页显示二级页的名字并带返回箭头。 */
const TITLES: Record<MobileTab | SubPageKey, MKey> = {
  home: "nav_home",
  schedule: "nav_schedule",
  me: "nav_me",
  settings: "nav_settings",
  login: "nav_login",
  code: "nav_code",
  cards: "nav_cards",
  guides: "nav_guides",
  usage: "nav_usage",
};

export function MobileNavBar() {
  const { mt, top, pop, tab } = useMobile();
  return <header className="m-navbar">
    {top && <button className="m-navbar-back" type="button" onClick={pop} aria-label={mt("back")}><Icon name="chevron" size={22}/></button>}
    <h1 className="m-navbar-title">{mt(TITLES[top ? top.key : tab])}</h1>
  </header>;
}
