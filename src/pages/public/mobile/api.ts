import { apiFetch, downloadFile } from "@/lib/api";
import type { Booking, Bootstrap, MemberMe, Session, Transaction } from "@/types";

/** 小程序首页轮播图：后台「系统设置 → 小程序轮播图」里维护。 */
export type CarouselItem = { id: string; url: string; caption: string };

/** 手机站会员端的请求封装：全部显式走会员令牌（tokenKind: "member"），登录态失效时由 api.ts 统一派发事件。 */
export const mobileApi = {
  bootstrap: () => apiFetch<Bootstrap>("/api/public/bootstrap", { tokenKind: "member" }),
  carousel: () => apiFetch<{ items: CarouselItem[] }>("/api/public/carousel", { tokenKind: "member" }),
  appConfig: () => apiFetch<{ cancel_cutoff_minutes?: number; booking_notice_zh?: string; booking_notice_en?: string; wechat_login?: boolean }>("/api/public/app-config", { tokenKind: "member" }),
  /** 会员端课表只展示团课，私教与评估由前台人工安排。 */
  sessions: (from: string, to: string) => apiFetch<{ items: Session[] }>(`/api/public/sessions?${new URLSearchParams({ date_from: from, date_to: to, course_type: "group" })}`, { tokenKind: "member" }),
  me: () => apiFetch<MemberMe>("/api/public/me", { tokenKind: "member" }),
  book: (sessionId: number) => apiFetch<Booking>("/api/public/bookings", { method: "POST", json: { session_id: sessionId }, tokenKind: "member" }),
  cancelBooking: (bookingId: number) => apiFetch<Booking>(`/api/public/bookings/${bookingId}`, { method: "DELETE", tokenKind: "member" }),
  calendar: (bookingId: number) => downloadFile(`/api/public/bookings/${bookingId}/calendar.ics`, `booking-${bookingId}.ics`, "member"),
  createOrder: (productId: number) => apiFetch<Transaction>("/api/public/orders", { method: "POST", json: { product_id: productId }, tokenKind: "member" }),
  cancelOrder: (orderId: number) => apiFetch<Transaction>(`/api/public/orders/${orderId}`, { method: "DELETE", tokenKind: "member" }),
  sendCode: (phone: string) => apiFetch<{ dev_mode?: boolean }>("/api/public/auth/send-code", { method: "POST", json: { phone } }),
  login: (phone: string, code: string) => apiFetch<{ access_token: string }>("/api/public/auth/login", { method: "POST", json: { phone, code } }),
  startWechatWeb: () => apiFetch<{ ticket: string; launch_url: string; expires_in: number }>("/api/public/auth/wechat/web/start", { method: "POST" }),
  claimWechatWeb: (ticket: string) => apiFetch<{ status: "pending" | "confirmed"; access_token?: string; member?: { phone?: string } }>(`/api/public/auth/wechat/web/${encodeURIComponent(ticket)}`),
  updateProfile: (name: string, birthDate: string) => apiFetch("/api/public/me/profile", { method: "PATCH", json: { name, birth_date: birthDate }, tokenKind: "member" }),
  uploadPhoto: (file: File) => { const body = new FormData(); body.append("file", file); return apiFetch("/api/public/me/photo", { method: "POST", body, tokenKind: "member" }); },
  deletePhoto: () => apiFetch("/api/public/me/photo", { method: "DELETE", tokenKind: "member" }),
  phoneCode: (phone: string, purpose: "current" | "new") => apiFetch<{ dev_mode?: boolean }>("/api/public/me/phone/code", { method: "POST", json: { phone, purpose }, tokenKind: "member" }),
  changePhone: (newPhone: string, currentCode: string, newCode: string) => apiFetch("/api/public/me/phone", { method: "POST", json: { new_phone: newPhone, current_code: currentCode, new_code: newCode }, tokenKind: "member" }),
};
