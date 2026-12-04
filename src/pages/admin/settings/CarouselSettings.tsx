import { useEffect, useState } from "react";
import { Notice } from "@/components/AdminUI";
import { Empty, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { useCan } from "@/lib/permissions";

export interface CarouselItem { id: string; url: string; caption: string }

const MAX_ITEMS = 8;

/** 小程序首页轮播图：上传后由服务器裁成 1080×576 的 JPEG，这里只管顺序与说明。 */
export function CarouselSettings() {
  const { admin: a, local } = useLanguage();
  const canWrite = useCan("settings.write");
  const [items, setItems] = useState<CarouselItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const result = await apiFetch<{ carousel?: CarouselItem[] }>("/api/admin/settings");
      setItems(result.carousel ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : local("加载失败", "Loading failed")); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(""); setMessage("");
    try {
      let result: { items: CarouselItem[] } | null = null;
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append("file", file);
        result = await apiFetch<{ items: CarouselItem[] }>("/api/admin/settings/carousel", { method: "POST", body });
      }
      if (result) setItems(result.items);
      setMessage(local("轮播图已上传并压缩", "Carousel images uploaded and compressed"));
    } catch (err) { setError(err instanceof Error ? err.message : local("上传失败", "Upload failed")); }
    finally { setBusy(false); }
  }

  /** 顺序与说明文字一次性提交：把当前顺序与文字发给服务器。 */
  async function save(next: CarouselItem[]) {
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await apiFetch<{ items: CarouselItem[] }>("/api/admin/settings/carousel", { method: "PUT", json: { items: next.map((item) => ({ id: item.id, caption: item.caption })) } });
      setItems(result.items);
      setMessage(local("已保存", "Saved"));
    } catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }

  async function remove(item: CarouselItem) {
    if (!window.confirm(local(`确定删除这张轮播图？`, `Delete this carousel image?`))) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await apiFetch<{ items: CarouselItem[] }>(`/api/admin/settings/carousel/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      setItems(result.items);
      setMessage(local("已删除", "Deleted"));
    } catch (err) { setError(err instanceof Error ? err.message : local("删除失败", "Delete failed")); }
    finally { setBusy(false); }
  }

  function move(index: number, delta: number) {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void save(next);
  }

  if (loading) return <Spinner/>;
  return <section className="panel settings-panel">
    <header>
      <h2>{a("小程序轮播图", "Mini program carousel")}</h2>
      <p>{a("显示在会员端小程序首页最上方，轮播展示、不跳转。上传后服务器会自动裁成 1080×576 的 JPEG（几十到一百多 KB），会员手机加载更快；最多 8 张。", "Shown at the very top of the member mini program home page, rotating with no link. Each upload is cropped to a 1080×576 JPEG on the server (tens to ~150 KB) so it loads fast on member phones; up to 8 images.")}</p>
    </header>
    {items.length ? <div className="carousel-admin-list">
      {items.map((item, index) => <article className="carousel-admin-item" key={item.id}>
        <img src={item.url} alt={item.caption || a("轮播图", "Carousel image")}/>
        <div className="carousel-admin-copy">
          <input defaultValue={item.caption} maxLength={40} placeholder={a("图片说明（可留空）", "Caption (optional)")} onBlur={(event) => { if (event.target.value !== item.caption) void save(items.map((row) => (row.id === item.id ? { ...row, caption: event.target.value } : row))); }}/>
          <div className="carousel-admin-actions">
            <button className="text-button" type="button" disabled={busy || index === 0} onClick={() => move(index, -1)}>{a("上移", "Up")}</button>
            <button className="text-button" type="button" disabled={busy || index === items.length - 1} onClick={() => move(index, 1)}>{a("下移", "Down")}</button>
            <button className="text-button" type="button" disabled={busy} onClick={() => void remove(item)}>{a("删除", "Delete")}</button>
          </div>
        </div>
      </article>)}
    </div> : <Empty>{a("还没有轮播图，上传几张场馆照片吧", "No carousel images yet — upload a few photos of the venue")}</Empty>}
    {canWrite && <label className="file-button carousel-admin-upload"><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || items.length >= MAX_ITEMS} onChange={(event) => { void upload(event.target.files); event.target.value = ""; }}/>{a(items.length >= MAX_ITEMS ? `最多 ${MAX_ITEMS} 张` : "上传轮播图（可多选）", items.length >= MAX_ITEMS ? `Up to ${MAX_ITEMS} images` : "Upload images (multiple)")}</label>}
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>}
  </section>;
}
