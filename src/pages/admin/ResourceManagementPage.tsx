import { PageHeader } from "@/components/AdminUI";
import { useLanguage } from "@/context/LanguageContext";
import { CatalogSettings } from "./settings/CatalogSettings";

export function ResourceManagementPage({ kind }: { kind: "rooms" | "teachers" }) {
  const { local } = useLanguage();
  const rooms = kind === "rooms";
  return <div><PageHeader title={local(rooms ? "教室管理" : "教练管理", rooms ? "Room management" : "Instructor management")}/><CatalogSettings kind={kind}/></div>;
}
