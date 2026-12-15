import { useState } from "react";
import { Icon } from "@/components/UI";
import type { Teacher } from "@/types";
import { useMobile } from "./MobileContext";
import { GuideDetailSheet } from "./MobileSheets";
import { splitSpecialties } from "./shared";

/** 引导者列表：每行头像 + 姓名 + 专长标签 + 「详情」，简介在底部弹层里看。 */
export function MobileGuides() {
  const { mt, mpick, bootstrap } = useMobile();
  const [current, setCurrent] = useState<Teacher | null>(null);
  const teachers = bootstrap?.teachers ?? [];
  return <div className="m-wrap">
    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("guidesTitle")}</strong><span className="m-card-sub">{teachers.length} {mt("guidesCountUnit")}</span></div>
      {!teachers.length ? <p className="m-empty">{mt("guidesEmpty")}</p> : teachers.map((teacher) => {
        const name = mpick(teacher.name, teacher.name_en);
        const specialties = splitSpecialties(mpick(teacher.specialties, teacher.specialties_en));
        return <button type="button" className="m-teacher" key={teacher.id} onClick={() => setCurrent(teacher)}>
          {teacher.image_url ? <img className="m-teacher-photo" src={teacher.image_url} alt=""/> : <span className="m-teacher-photo m-teacher-photo-empty">{name}</span>}
          <span className="m-teacher-main"><span className="m-teacher-name">{name}</span>{specialties.length > 0 && <span className="m-teacher-tags">{specialties.map((item) => <span className="m-tag" key={item}>{item}</span>)}</span>}</span>
          <span className="m-teacher-side"><span className="m-btn m-btn-outline m-btn-sm m-teacher-detail"><Icon name="arrow" size={13}/>{mt("guidesDetail")}</span></span>
        </button>;
      })}
    </section>
    <GuideDetailSheet teacher={current} onClose={() => setCurrent(null)}/>
  </div>;
}
