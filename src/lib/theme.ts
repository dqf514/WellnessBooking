/** 后台主题色板：7 套配色，选择结果跟随登录账号保存。
 *  键名与后端 `backend/app/themes.py` 保持一致。 */

export interface ThemeDef { id: string; label: string; labelEn: string; swatch: string }

export const THEMES: ThemeDef[] = [
  { id: "pine", label: "松墨绿", labelEn: "Pine", swatch: "#173f35" },
  { id: "mist", label: "雾霭蓝", labelEn: "Mist blue", swatch: "#1d3d55" },
  { id: "clay", label: "暖陶棕", labelEn: "Clay", swatch: "#4a3025" },
  { id: "dusk", label: "暮山紫", labelEn: "Dusk violet", swatch: "#342949" },
  { id: "slate", label: "墨岩灰", labelEn: "Slate", swatch: "#2a3135" },
  { id: "sunrise", label: "晨曦橙", labelEn: "Sunrise orange", swatch: "#a8480f" },
  { id: "sakura", label: "樱花粉", labelEn: "Sakura pink", swatch: "#b23c66" },
];

export const DEFAULT_THEME = "pine";
const THEME_KEY = "wellness_theme";

export function themeById(id?: string | null): ThemeDef {
  return THEMES.find((item) => item.id === id) ?? THEMES[0];
}

/** 应用主题色：写 data-theme 属性并缓存到本地；传空值表示回到默认配色。 */
export function applyTheme(id?: string | null): ThemeDef {
  const theme = id ? THEMES.find((item) => item.id === id) : undefined;
  if (!theme) {
    document.documentElement.removeAttribute("data-theme");
    window.localStorage.removeItem(THEME_KEY);
    return themeById(DEFAULT_THEME);
  }
  document.documentElement.setAttribute("data-theme", theme.id);
  window.localStorage.setItem(THEME_KEY, theme.id);
  return theme;
}

/** 本地缓存的主题色：刷新页面时先用它上色，等账号信息回来再按账号覆盖。 */
export function storedTheme(): string | null {
  return window.localStorage.getItem(THEME_KEY);
}
