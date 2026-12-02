"""后台主题色板：7 套配色，随登录账号保存。

前端镜像在 `src/lib/theme.ts`，两边的键名必须保持一致。
"""

from __future__ import annotations

DEFAULT_THEME = "pine"

# 键名 -> (中文名, 英文名, 色块主色)
THEMES: dict[str, tuple[str, str, str]] = {
    "pine": ("松墨绿", "Pine", "#173f35"),
    "mist": ("雾霭蓝", "Mist blue", "#1d3d55"),
    "clay": ("暖陶棕", "Clay", "#4a3025"),
    "dusk": ("暮山紫", "Dusk violet", "#342949"),
    "slate": ("墨岩灰", "Slate", "#2a3135"),
    "sunrise": ("晨曦橙", "Sunrise orange", "#a8480f"),
    "sakura": ("樱花粉", "Sakura pink", "#b23c66"),
}


def theme_choices() -> list[dict]:
    """给前端下拉用的色板清单。"""
    return [{"id": key, "label": zh, "label_en": en, "swatch": swatch} for key, (zh, en, swatch) in THEMES.items()]


def normalize_theme(value: object) -> str | None:
    """校验客户端传来的主题键；不合法返回 None。"""
    key = str(value or "").strip().lower()
    return key if key in THEMES else None
