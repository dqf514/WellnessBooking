import { useLanguage } from "@/context/LanguageContext";

export function SiteFooterMeta({ className = "" }: { className?: string }) {
  const { local } = useLanguage();
  return <div className={className}>
    <span>{local("微信小程序搜索", "Search WeChat for")}<strong>“音昱Wellness”</strong>{local("，预约与签到更便捷。", "for easier bookings and check-in.")}</span>
    <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">沪ICP备2025143734号-2</a>
  </div>;
}
