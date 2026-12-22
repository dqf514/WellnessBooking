import { createContext, useContext } from "react";
import type { MobileLang } from "@/lib/mobileI18n";
import type { Bootstrap, MemberBooking, MemberMe } from "@/types";
import type { CarouselItem } from "./api";
import type { MobileTab, Mt, Resume, SubPage, SubPageKey } from "./shared";

export type MeSection = "profile" | "bookings" | "cards" | "orders";

export interface MobileValue {
  lang: MobileLang;
  setLang: (value: MobileLang) => void;
  mt: Mt;
  /** 后端返回的中英双份字段：英文界面下优先取 _en，缺英文时回退中文。 */
  mpick: (zh?: string | null, en?: string | null) => string;
  bootstrap: Bootstrap | null;
  carousel: CarouselItem[];
  me: MemberMe | null;
  signedIn: boolean;
  /** 开课前多少分钟内会员端不能自己取消（0 = 不限制）。 */
  cutoff: number;
  bookingNotice: string;
  /** session_id → 仍占着席位的预约（已预约 / 已签到）。 */
  bookingMap: Map<number, MemberBooking>;
  /** 预约 / 取消 / 下单后自增，首页与课表据此重新拉课表。 */
  sessionsVersion: number;
  refreshMe: () => Promise<void>;
  /** 写操作成功后调用：刷新会员资料并让课表重拉。 */
  notifyChanged: () => void;
  tab: MobileTab;
  top: SubPage | null;
  goTab: (tab: MobileTab) => void;
  push: (key: SubPageKey, resume?: Resume) => void;
  pop: () => void;
  meSection: MeSection;
  setMeSection: (section: MeSection) => void;
  /** 未登录时跳登录页并记下要续办的事；已登录返回 true。 */
  requireLogin: (resume?: Resume) => boolean;
  /** 登录成功后调用：回到来源并把被拦下的操作续上。 */
  completeLogin: (resume?: Resume) => Promise<void>;
  signOut: () => void;
  /** 登录后续办下单：卡预约页据此弹出确认框。 */
  pendingOrder: number | null;
  clearPendingOrder: () => void;
  toast: (message: string, tone?: "ok" | "error") => void;
}

export const MobileContext = createContext<MobileValue | null>(null);

export function useMobile() {
  const value = useContext(MobileContext);
  if (!value) throw new Error("useMobile 只能在 MobileSite 内部使用");
  return value;
}
