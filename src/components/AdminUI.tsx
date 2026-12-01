import type { ReactNode } from "react";
import { useLanguage } from "@/context/LanguageContext";

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return <header className="page-header"><div><h1>{title}</h1></div>{actions && <div className="page-actions">{actions}</div>}</header>;
}

export function Field({ label, children, hint, className = "", multi = false }: { label: string; children: ReactNode; hint?: string; className?: string; multi?: boolean }) {
  // multi：同一个单元格里放多个输入框时不能包在 <label> 里（label 只能关联一个控件），改用 div。
  if (multi) return <div className={`field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</div>;
  return <label className={`field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Notice({ message, error = false }: { message: string; error?: boolean }) {
  const { admin } = useLanguage();
  return <div className={`notice ${error ? "notice-error" : ""}`} role={error ? "alert" : "status"}>{admin(message)}</div>;
}
