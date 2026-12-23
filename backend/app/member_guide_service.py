"""会员手机端操作指南 PDF：给会员的图文步骤说明（可直接发给会员）。"""
from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Flowable, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .pdf_fonts import register_cjk_font

# 与小票一致：用可嵌入的中文 TTF，避免打印机缺字。
FONT = register_cjk_font()
PINE = colors.HexColor("#173f35")
PINE_SOFT = colors.HexColor("#e8efe9")
GOLD = colors.HexColor("#b89b5e")
CREAM = colors.HexColor("#f7f5ef")
INK = colors.HexColor("#243b33")
MUTED = colors.HexColor("#66776f")
LINE = colors.HexColor("#d9e1da")
WHITE = colors.white

# 指南的八个步骤：标题、示意图（手机屏幕上的元素）、操作步骤与提示。
GUIDE_SECTIONS: list[dict] = [
    {
        "title": "一、微信扫码、浮窗与收藏",
        "screen": [("title", "音昱 Wellness"), ("text", "微信扫码打开会员网页"), ("button", "右上角 ··· → 浮窗"), ("button", "右上角 ··· → 收藏"), ("note", "微信 → 我 → 收藏")],
        "steps": [
            "用微信「扫一扫」扫描电脑会员端右上角的二维码，打开的是会员手机网页，不是微信小程序。",
            "临时离开：点网页右上角「···」→「浮窗」。再次打开时，回到微信聊天列表，点左上角浮窗入口（通常为「··」）；部分版本也可在聊天列表页向右滑动打开浮窗。",
            "长期使用：点网页右上角「···」→「收藏」。以后在微信「我」→「收藏」里选择「音昱 Wellness」网页即可。",
            "找不到入口时，也可以重新扫描电脑会员端右上角的二维码。浮窗适合暂时离开，建议同时收藏网页。",
        ],
        "tip": "浮窗与收藏只针对微信扫码打开的会员网页，不是小程序。",
    },
    {
        "title": "二、会员登录",
        "screen": [("title", "我的"), ("note", "还没有登录"), ("button", "登录"), ("text", "手机号 + 短信验证码")],
        "steps": [
            "点屏幕底部的「我的」，再点页面中间的「登录」。",
            "输入 11 位手机号，点「获取验证码」，再填写收到的短信验证码。",
            "点「登录」进入会员中心。第一次登录会自动建立会员档案，之后可查看自己的预约和会员卡。",
        ],
        "tip": "验证码 5 分钟内有效；收不到短信时，请核对手机号或联系前台协助。",
    },
    {
        "title": "三、预约团课",
        "screen": [("title", "课表"), ("tab", "日 / 周 / 月"), ("text", "09:00 流瑜伽  剩余 3"), ("button", "预约"), ("text", "14:00 普拉提  已约满")],
        "steps": [
            "点屏幕底部第二个「课表」，或点首页四宫格里的「预约」。",
            "用顶部日期条或日历选择日期；网页也可以切换「日 / 周 / 月」，左右滑动切换日期。",
            "找到想上的课，看右侧显示的剩余席位，点「预约」。",
            "核对课程、日期和时间后点「确认预约」，名额会为您保留；预约只占席位，签到时才扣减权益。",
        ],
        "tip": "席位显示「已满员」表示这一节不能再约，可以换一节或联系前台。",
    },
    {
        "title": "四、取消已预约的团课",
        "screen": [("title", "我的 · 我的预约"), ("text", "流瑜伽  12/03 09:00"), ("button", "取消"), ("text", "阴瑜伽  12/05 19:00  已签到")],
        "steps": [
            "点屏幕底部「我的」，进入页面后点上面的「我的预约」标签。",
            "在「待上课程」里找到要取消的课程，点右侧的「取消」。",
            "在确认框里再次确认，取消后名额立即释放。预约阶段尚未扣课，因此不涉及返还卡次数。",
            "如果按钮显示「不可取消」，说明已进入场馆设定的取消时限，请联系前台协助。",
        ],
        "tip": "需要在开课前取消；已签到或临近开课的记录请联系前台。",
    },
    {
        "title": "五、查看课程介绍",
        "screen": [("title", "课程介绍"), ("text", "流瑜伽 · 60 分钟"), ("text", "课程介绍：循序渐进…"), ("text", "老师：林老师 · 教室 A"), ("button", "预约")],
        "steps": [
            "在首页或课表里点课程名称（不要点右侧的「预约」按钮），会从底部弹出课程介绍。",
            "详情里可以看到课程介绍、授课老师、教室、日期时间与课程时长。",
            "可以先了解课程和老师，再决定要不要预约。",
            "看完点右上角关闭；需要预约时返回课程行，点「预约」并确认。",
        ],
        "tip": "课程安排以「首页 / 课表」实时显示为准。",
    },
    {
        "title": "六、查看引导者资料",
        "screen": [("title", "引导者"), ("text", "林老师 · 瑜伽 / 普拉提"), ("text", "从业 10 年，专注…"), ("text", "周老师 · 私教 / 功能训练")],
        "steps": [
            "点首页四宫格里的「引导者」，可以看到全部引导者的照片、姓名与擅长方向。",
            "点任意一位引导者，会从屏幕底部弹出完整介绍。",
            "在课程介绍里，也能看到该节课引导者的姓名与资料。",
        ],
        "tip": "想指定引导者上课时，可以预约对应课程或联系前台咨询。",
    },
    {
        "title": "七、查看会员卡、预约与到店签到",
        "screen": [("title", "我的"), ("tab", "预约 / 我的卡 / 卡预约"), ("text", "团课十次卡  剩余 6 次"), ("text", "2026-12-31 到期"), ("button", "到店签到")],
        "steps": [
            "点屏幕底部「我的」，进入后用顶部的「个人信息 / 我的预约 / 我的卡 / 卡预约」标签切换。",
            "点「我的卡」：查看当前有效、未激活或请假 / 停卡中的会员卡，以及剩余次数、有效期和权益。",
            "点「我的预约」：查看待上课程与历史记录，需要时在这里取消；历史较多时点「加载更多」按页读取，不必一次下载全部记录。",
            "到店时点首页或「我的」里的「到店签到」，开课前 30 分钟至课程结束可出示动态码给前台扫描，也可以点「扫课程码签到」扫描前台或教练展示的课程码。",
        ],
        "tip": "如对卡内次数有疑问，请到店找前台核对，签到记录可以在「我的预约」里查看。",
    },
    {
        "title": "八、卡预约核销与微信通知",
        "screen": [("title", "卡预约 / 业务确认"), ("text", "团课十次卡  待到店支付"), ("button", "出示核销码"), ("button", "允许订阅通知")],
        "steps": [
            "在「我的 → 卡预约」找到待到店支付的订单，点「出示核销码」。前台会先核对会员、卡产品和金额，确认现场收款后再开卡，扫码本身不会直接开卡。",
            "同一电子码只能核销一次；已开卡或已取消的订单不能再次使用。如扫码不便，也可以把页面上的文字电子码报给前台查询。",
            "确认预约、取消预约或预约购卡时，微信会按业务场景弹出订阅消息授权，按需允许即可。之后可在小程序右上角「…」→「设置」→「订阅消息」管理接收方式。",
            "一次授权可发送一次同类通知。微信通知需要场馆先配置模板；未配置、未授权或发送失败时，原有短信通知和预约、签到流程都不受影响。",
        ],
        "tip": "员工工作台仅供前台、教练和管理人员使用，需要另外验证员工账号，不会变更会员登录状态。",
    },
]


def _style(size: float = 9, leading: float | None = None, color=INK, align: int = TA_LEFT) -> ParagraphStyle:
    return ParagraphStyle(name=f"guide-{size}-{leading}-{align}-{color}", fontName=FONT, fontSize=size, leading=leading or size * 1.5, textColor=color, alignment=align, wordWrap="CJK", splitLongWords=True)


class PhoneScreen(Flowable):
    """简化的手机界面示意图：用色块表示标题、标签、按钮与文字。"""

    def __init__(self, items: list[tuple[str, str]], width: float = 52 * mm, height: float = 74 * mm):
        super().__init__()
        self.items = items
        self.width = width
        self.height = height

    def draw(self):
        canvas = self.canv
        canvas.setFillColor(PINE)
        canvas.setStrokeColor(PINE)
        canvas.setLineWidth(1)
        canvas.roundRect(0, 0, self.width, self.height, 5 * mm, fill=1, stroke=0)
        canvas.setFillColor(WHITE)
        canvas.roundRect(2.4 * mm, 2.4 * mm, self.width - 4.8 * mm, self.height - 4.8 * mm, 3.4 * mm, fill=1, stroke=0)
        inner_left = 5 * mm
        inner_width = self.width - 10 * mm
        y = self.height - 12 * mm
        canvas.setFont(FONT, 7)
        for kind, text in self.items:
            if kind == "title":
                canvas.setFillColor(PINE_SOFT)
                canvas.roundRect(inner_left, y - 4.6 * mm, inner_width, 6.6 * mm, 1.6 * mm, fill=1, stroke=0)
                canvas.setFillColor(PINE)
                canvas.drawString(inner_left + 2 * mm, y - 2.8 * mm, text[:18])
                y -= 10 * mm
                continue
            if kind == "tab":
                canvas.setFillColor(PINE)
                canvas.roundRect(inner_left, y - 4.4 * mm, inner_width / 2 - 1 * mm, 6.4 * mm, 1.6 * mm, fill=1, stroke=0)
                canvas.setFillColor(PINE_SOFT)
                canvas.roundRect(inner_left + inner_width / 2, y - 4.4 * mm, inner_width / 2, 6.4 * mm, 1.6 * mm, fill=1, stroke=0)
                canvas.setFillColor(WHITE)
                canvas.drawString(inner_left + 3 * mm, y - 2.6 * mm, text[:12])
                canvas.setFillColor(PINE)
                canvas.drawString(inner_left + inner_width / 2 + 3 * mm, y - 2.6 * mm, "更多")
                y -= 10 * mm
                continue
            if kind == "button":
                canvas.setStrokeColor(LINE)
                canvas.setLineWidth(0.5)
                canvas.setFillColor(CREAM)
                canvas.roundRect(inner_left, y - 4.4 * mm, inner_width, 6.4 * mm, 1.6 * mm, fill=1, stroke=1)
                canvas.setFillColor(PINE)
                canvas.drawString(inner_left + 2.4 * mm, y - 2.6 * mm, text[:20])
                y -= 9 * mm
                continue
            if kind == "note":
                canvas.setFillColor(GOLD)
                canvas.roundRect(inner_left, y - 4.4 * mm, inner_width, 6.4 * mm, 1.6 * mm, fill=1, stroke=0)
                canvas.setFillColor(WHITE)
                canvas.drawString(inner_left + 2.4 * mm, y - 2.6 * mm, text[:20])
                y -= 9 * mm
                continue
            canvas.setFillColor(MUTED)
            canvas.setFont(FONT, 6.4)
            canvas.drawString(inner_left + 1 * mm, y - 2.2 * mm, text[:22])
            canvas.setFont(FONT, 7)
            y -= 7 * mm


def _header(canvas, doc) -> None:
    width, height = A4
    canvas.saveState()
    canvas.setFillColor(PINE)
    canvas.rect(0, height - 26 * mm, width, 26 * mm, fill=1, stroke=0)
    canvas.setFillColor(WHITE)
    canvas.setFont(FONT, 16)
    canvas.drawString(16 * mm, height - 15 * mm, "音昱 Wellness · 会员手机端操作指南")
    canvas.setFont(FONT, 8.5)
    canvas.drawString(16 * mm, height - 20 * mm, "预约团课 · 取消预约 · 查看课程与老师 · 查看会员卡")
    canvas.setFillColor(MUTED)
    canvas.setFont(FONT, 7)
    canvas.drawString(16 * mm, 12 * mm, "音昱 Wellness 会员端操作指南")
    canvas.drawRightString(width - 16 * mm, 12 * mm, f"第 {doc.page} 页")
    canvas.restoreState()


def _section_story(section: dict, index: int) -> list:
    steps = []
    for step_index, text in enumerate(section["steps"], start=1):
        steps.append(Paragraph(f"<b>{step_index}.</b> {text}", _style(9.5, 15)))
        steps.append(Spacer(1, 1.6 * mm))
    tip = Paragraph(f"<b>温馨提醒：</b> {section['tip'].replace('小提示：', '')}", _style(8.5, 13, PINE))
    tip_box = Table([[tip]], colWidths=[104 * mm], hAlign="LEFT")
    tip_box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PINE_SOFT),
        ("BOX", (0, 0), (-1, -1), 0.4, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    heading = Paragraph(section["title"], _style(13, 17, PINE))
    body = Table([[PhoneScreen(section["screen"]), steps]], colWidths=[58 * mm, 104 * mm], hAlign="LEFT")
    body.setStyle(TableStyle([
        ("VALIGN", (0, 0), (0, 0), "TOP"),
        ("VALIGN", (1, 0), (1, 0), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    return [heading, Spacer(1, 2.5 * mm), body, Spacer(1, 3 * mm), tip_box, Spacer(1, 7 * mm)]


def member_guide_pdf() -> bytes:
    """生成会员手机端操作指南 PDF（中文，8 个步骤）。"""
    output = BytesIO()
    doc = SimpleDocTemplate(output, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=34 * mm, bottomMargin=18 * mm, title="会员手机端操作指南", author="音昱 Wellness")
    story: list = []
    intro = Paragraph("第一次使用会员端？这份指南带您一步步完成：微信扫码打开会员网页、使用浮窗与收藏、登录、预约与取消团课、查看课程与引导者资料，以及查看会员卡、双向到店签到、卡预约核销和微信通知。按照顺序看一遍，就能轻松自助预约。", _style(10, 16))
    story.append(intro)
    story.append(Spacer(1, 5 * mm))
    for index, section in enumerate(GUIDE_SECTIONS):
        story.append(KeepTogether(_section_story(section, index)))
    story.append(Paragraph("如有任何疑问，欢迎随时联系前台，我们很乐意帮您完成第一次预约。", _style(9.5, 15, PINE)))
    doc.build(story, onFirstPage=_header, onLaterPages=_header)
    return output.getvalue()
