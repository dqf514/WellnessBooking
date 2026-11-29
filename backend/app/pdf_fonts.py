"""PDF 中文字体：找一款可嵌入的中文 TTF，保证小票打印不缺字。

reportlab 自带的 STSong-Light 是 CID 字体，生成的 PDF 里没有 /FontFile，
没有 Adobe-GB1 替代字体的热敏打印机就会漏字（打印出来是缺笔画，不是没墨）。
这里在运行时按优先级找系统里可嵌入的中文 TTF 并注册，找不到再退回 STSong-Light。

优先级：环境变量 WELLNESS_PDF_FONT → 仓库 backend/assets/fonts 下的字体 → 系统字体。
"""

import os
from pathlib import Path

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.pdfbase.ttfonts import TTFont

# 注册后使用的字体名。
CJK_FONT_NAME = "WellnessCJK"
FALLBACK_FONT_NAME = "STSong-Light"

# 系统里常见的中文字体（路径, ttc 子字体序号）。
SYSTEM_FONTS: list[tuple[str, int]] = [
    ("C:/Windows/Fonts/msyh.ttc", 0),  # 微软雅黑
    ("C:/Windows/Fonts/msyhl.ttc", 0),  # 微软雅黑 Light
    ("C:/Windows/Fonts/simhei.ttf", 0),  # 黑体
    ("C:/Windows/Fonts/simsun.ttc", 0),  # 宋体
    ("/System/Library/Fonts/PingFang.ttc", 0),
    ("/System/Library/Fonts/STHeiti Light.ttc", 0),
    ("/System/Library/Fonts/Supplemental/Songti.ttc", 0),
    ("/Library/Fonts/Arial Unicode.ttf", 0),
    ("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", 0),
    ("/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc", 0),
    ("/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc", 0),
    ("/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc", 0),
    ("/usr/share/fonts/truetype/wqy/wqy-microhei.ttc", 0),
    ("/usr/share/fonts/truetype/arphic/uming.ttc", 0),
]

_resolved: str | None = None


def _asset_fonts() -> list[tuple[str, int]]:
    assets = Path(__file__).resolve().parent.parent / "assets" / "fonts"
    if not assets.is_dir():
        return []
    return [(str(item), 0) for item in sorted(assets.glob("*.tt[fc]"))]


def _candidates() -> list[tuple[str, int]]:
    candidates: list[tuple[str, int]] = []
    env_path = os.environ.get("WELLNESS_PDF_FONT", "").strip()
    if env_path:
        candidates.append((env_path, 0))
    candidates.extend(_asset_fonts())
    candidates.extend(SYSTEM_FONTS)
    return candidates


def register_cjk_font() -> str:
    """注册可嵌入的中文字体并返回字体名；失败时退回 STSong-Light。"""
    global _resolved
    if _resolved:
        return _resolved
    for path, index in _candidates():
        if not Path(path).exists():
            continue
        try:
            pdfmetrics.registerFont(TTFont(CJK_FONT_NAME, path, subfontIndex=index))
            _resolved = CJK_FONT_NAME
            return _resolved
        except Exception:
            # 某些字体文件 reportlab 解析不了，继续试下一个。
            continue
    try:
        pdfmetrics.registerFont(UnicodeCIDFont(FALLBACK_FONT_NAME))
    except Exception:
        pass
    _resolved = FALLBACK_FONT_NAME
    return _resolved
