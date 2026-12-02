"""后台主题色板：7 套配色，随登录账号保存。

前端镜像在 `src/lib/theme.ts`，两边的键名必须保持一致。
"""

from __future__ import annotations

DEFAULT_THEME = "pine"

# 键名 -> (中文名, 英文名, 色块主色)
THEMES: dict[str, tuple[str, str, str]] = {
    "pine": ("松墨绿", "Pine", "#173f35"),
    "mist": ("雾霭蓝", "Mist blue", "#1d3d55"),
    "wine": ("醇酒红", "Wine red", "#5a1f2d"),
    "dusk": ("暮山紫", "Dusk violet", "#342949"),
    "klein": ("克莱因蓝", "Klein blue", "#1e3f9e"),
    "sunrise": ("晨曦橙", "Sunrise orange", "#a8480f"),
    "sakura": ("樱花粉", "Sakura pink", "#b23c66"),
}

# 旧色板键名 -> 当前键名（2026-12-02 暖陶棕改为醇酒红、墨岩灰改为克莱因蓝）。
# 老账号里存的还是旧键名，读取与保存时都要认。
LEGACY_THEME_ALIASES: dict[str, str] = {"clay": "wine", "slate": "klein"}


def theme_choices() -> list[dict]:
    """给前端下拉用的色板清单。"""
    return [{"id": key, "label": zh, "label_en": en, "swatch": swatch} for key, (zh, en, swatch) in THEMES.items()]


def normalize_theme(value: object) -> str | None:
    """校验客户端传来的主题键；不合法返回 None。旧键名自动换成新键名。"""
    key = str(value or "").strip().lower()
    key = LEGACY_THEME_ALIASES.get(key, key)
    return key if key in THEMES else None


def resolve_theme(value: object) -> str:
    """把库里存的键名解析成当前有效的色板键；不认识的一律回默认色。"""
    key = normalize_theme(value)
    return key or DEFAULT_THEME
