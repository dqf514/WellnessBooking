import { useState } from "react";
import { PageHeader } from "@/components/AdminUI";
import { useLanguage } from "@/context/LanguageContext";
import { GeneralSettings } from "./settings/GeneralSettings";
import { CarouselSettings } from "./settings/CarouselSettings";
import { ReceiptSettings } from "./settings/ReceiptSettings";
import { CategoryDictionarySettings } from "./settings/CategoryDictionarySettings";
import { PaymentMethodSettings } from "./settings/PaymentMethodSettings";
import { UsersSettings } from "./settings/UsersSettings";
import { SmsSettingsPanel } from "./settings/SmsSettingsPanel";
import { DataSettings } from "./settings/DataSettings";
import { LegacyImportPanel } from "./settings/LegacyImportPanel";
import { WipeSettings } from "./settings/WipeSettings";
import { LogsSettings } from "./settings/LogsSettings";
import { ApiKeysSettings } from "./settings/ApiKeysSettings";
import { RecycleBinSettings } from "./settings/RecycleBinSettings";
import { ChangelogSettings } from "./settings/ChangelogSettings";

const tabs = [{ key: "general", label: "场馆与预约" }, { key: "carousel", label: "小程序轮播图" }, { key: "receipt", label: "小票模板" }, { key: "categories", label: "类别词典" }, { key: "payments", label: "支付方式" }, { key: "users", label: "账号权限" }, { key: "api-keys", label: "API 密钥" }, { key: "sms", label: "短信通知" }, { key: "data", label: "数据维护" }, { key: "import", label: "历史数据导入" }, { key: "wipe", label: "数据清除" }, { key: "recycle", label: "回收站" }, { key: "logs", label: "操作日志" }, { key: "changelog", label: "更新日志" }];

export function SettingsPage() {
  const { admin: a, local } = useLanguage();
  const [tab, setTab] = useState("general");
  return <div><PageHeader title={a("系统设置")}/><div className="sub-tabs settings-tabs">{tabs.map((item) => <button key={item.key} type="button" className={tab === item.key ? "active" : ""} onClick={() => setTab(item.key)}>{item.key === "api-keys" ? local("API 密钥", "API Keys") : a(item.label)}</button>)}</div>{tab === "general" && <GeneralSettings/>}{tab === "carousel" && <CarouselSettings/>}{tab === "receipt" && <ReceiptSettings/>}{tab === "categories" && <CategoryDictionarySettings/>}{tab === "payments" && <PaymentMethodSettings/>}{tab === "users" && <UsersSettings/>}{tab === "api-keys" && <ApiKeysSettings/>}{tab === "sms" && <SmsSettingsPanel/>}{tab === "data" && <DataSettings/>}{tab === "import" && <LegacyImportPanel/>}{tab === "wipe" && <WipeSettings/>}{tab === "recycle" && <RecycleBinSettings/>}{tab === "logs" && <LogsSettings/>}{tab === "changelog" && <ChangelogSettings/>}</div>;
}
