"""账单小票的模板清单与可自定义的排版选项。

后台「系统设置 → 小票模板」可以选择三套版式，也可以在版式之上微调抬头、底部留言
与各个信息块是否显示；选项以 JSON 存在 app_settings.receipt_options 里。
"""

import json

# 三套小票版式：id 与 pdf_service 里的渲染函数一一对应。
RECEIPT_TEMPLATES = [
    {"id": "classic", "name": "经典明细", "description": "居中抬头 + 明细表格 + 税额拆分，稳重通用，适合大多数热敏打印机"},
    {"id": "modern", "name": "现代分层", "description": "色块抬头 + 分区小标题 + 金额高亮，层次感最强，适合前台柜台"},
    {"id": "minimal", "name": "极简账目", "description": "无图无装饰的紧凑账目单，字号偏大、点线引导，便于快速核对"},
]
TEMPLATE_IDS = [item["id"] for item in RECEIPT_TEMPLATES]
DEFAULT_TEMPLATE = "classic"

# 排版选项：留空字符串表示「用场馆资料里的默认值」。
DEFAULT_OPTIONS: dict = {
    "header_title": "",
    "header_subtitle": "",
    "footer_note": "",
    "show_logo": True,
    "show_tax": True,
    "show_signature": True,
    "show_member": True,
    "show_footer": True,
    "show_receipt_no": True,
    "show_note": True,
}

BOOL_OPTIONS = [key for key, value in DEFAULT_OPTIONS.items() if isinstance(value, bool)]
TEXT_OPTIONS = [key for key, value in DEFAULT_OPTIONS.items() if isinstance(value, str)]


def _as_bool(value, fallback: bool) -> bool:
    if value is None:
        return fallback
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    text = str(value).strip().lower()
    if text in {"1", "true", "yes", "on", "是"}:
        return True
    if text in {"0", "false", "no", "off", "否"}:
        return False
    return fallback


def normalize_options(raw: object) -> dict:
    """把存库的选项补全成完整字典；非法值退回默认，不影响出票。"""
    options = dict(DEFAULT_OPTIONS)
    if isinstance(raw, str):
        try:
            raw = json.loads(raw or "{}")
        except (TypeError, ValueError):
            raw = {}
    if isinstance(raw, dict):
        for key in BOOL_OPTIONS:
            if key in raw:
                options[key] = _as_bool(raw[key], DEFAULT_OPTIONS[key])
        for key in TEXT_OPTIONS:
            if key in raw:
                options[key] = str(raw[key] or "")
    return options


def normalize_template(value: object) -> str:
    """模板 id 合法性校验：不认识的模板一律回落到经典版。"""
    text = str(value or "").strip()
    return text if text in TEMPLATE_IDS else DEFAULT_TEMPLATE


def receipt_settings(row) -> dict:
    """从 AppSettings 行读出模板与排版选项。"""
    return {
        "template": normalize_template(getattr(row, "receipt_template", "")),
        "options": normalize_options(getattr(row, "receipt_options", "")),
    }
