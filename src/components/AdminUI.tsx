import type { ReactNode } from "react";
import { useLanguage } from "@/context/LanguageContext";

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return <header className="page-header"><div><h1>{title}</h1></div>{actions && <div className="page-actions">{actions}</div>}</header>;
}

export function Field({ label, children, hint, className = "" }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Notice({ message, error = false }: { message: string; error?: boolean }) {
  const { admin } = useLanguage();
  return <div className={`notice ${error ? "notice-error" : ""}`} role={error ? "alert" : "status"}>{admin(message)}</div>;
}
