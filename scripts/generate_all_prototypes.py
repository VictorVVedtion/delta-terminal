#!/usr/bin/env python3
"""
批量生成 OpenAlpha MVP 所有功能的高保真 UI 原型图
"""

import numpy as np
from PIL import Image, ImageDraw, ImageFont
import math
import os

# 基础配置
WIDTH = 1920
HEIGHT = 1080
BG_COLOR = (10, 10, 15)  # #0A0A0F
OUTPUT_DIR = "/Users/victor/delta terminal/docs/prototypes"

# 尝试加载字体
try:
    font_title = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 36)
    font_large = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 28)
    font_medium = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 20)
    font_small = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 16)
    font_tiny = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 14)
except:
    font_title = font_large = font_medium = font_small = font_tiny = ImageFont.load_default()

# 颜色定义
COLORS = {
    'primary': (59, 130, 246),      # 蓝色
    'success': (16, 185, 129),       # 绿色
    'warning': (245, 158, 11),       # 橙色
    'danger': (239, 68, 68),         # 红色
    'purple': (139, 92, 246),        # 紫色
    'text': (229, 231, 235),         # 白色文字
    'text_muted': (156, 163, 175),   # 灰色文字
    'card_bg': (26, 26, 46),         # 卡片背景
    'border': (60, 60, 80),          # 边框
}

def draw_card(draw, x, y, width, height, title=None):
    """绘制卡片"""
    draw.rounded_rectangle(
        [x, y, x + width, y + height],
        radius=12,
        fill=COLORS['card_bg'],
        outline=COLORS['border'],
        width=1
    )
    if title:
        draw.text((x + 20, y + 15), title, fill=COLORS['text'], font=font_medium)
    return y + 50 if title else y + 15

def draw_button(draw, x, y, text, color=COLORS['primary'], width=120, height=36):
    """绘制按钮"""
    draw.rounded_rectangle(
        [x, y, x + width, y + height],
        radius=8,
        fill=color,
    )
    bbox = draw.textbbox((0, 0), text, font=font_small)
    text_width = bbox[2] - bbox[0]
    draw.text((x + (width - text_width) // 2, y + 9), text, fill=(255, 255, 255), font=font_small)

def draw_metric_card(draw, x, y, label, value, color=COLORS['primary'], width=200, height=100):
    """绘制指标卡片"""
    draw.rounded_rectangle(
        [x, y, x + width, y + height],
        radius=10,
        fill=COLORS['card_bg'],
        outline=COLORS['border'],
        width=1
    )
    # 顶部装饰线
    draw.line([x, y + 3, x + width, y + 3], fill=color, width=3)
    # 标签
    draw.text((x + 15, y + 20), label, fill=COLORS['text_muted'], font=font_small)
    # 数值
    draw.text((x + 15, y + 45), value, fill=color, font=font_large)


# ====== F1: AI 对话策略创建 ======
def generate_f1_ai_chat():
    img = Image.new('RGB', (WIDTH, HEIGHT), BG_COLOR)
    draw = ImageDraw.Draw(img, 'RGBA')

    # 标题
    draw.text((50, 30), "OpenAlpha F1: AI 对话策略创建", fill=COLORS['text'], font=font_title)

    # 左侧：聊天界面
    chat_x, chat_y = 50, 100
    chat_width, chat_height = 800, 900
    draw_card(draw, chat_x, chat_y, chat_width, chat_height, "AI 策略助手")

    # 聊天消息
    messages = [
        ("user", "我想创建一个 BTC 的网格策略"),
        ("ai", "好的！我来帮你设计一个 BTC 网格策略。\n\n基于当前市场分析，我建议：\n• 价格区间：95,000 - 105,000 USDT\n• 网格数量：10 格\n• 单格投入：100 USDT"),
        ("user", "价格区间可以调整吗？"),
        ("ai", "当然！请使用下方的参数控件调整。"),
    ]

    msg_y = chat_y + 60
    for sender, text in messages:
        if sender == "user":
            # 用户消息 - 右对齐
            msg_width = min(350, len(text) * 15)
            msg_x = chat_x + chat_width - msg_width - 30
            draw.rounded_rectangle(
                [msg_x, msg_y, msg_x + msg_width, msg_y + 60],
                radius=10,
                fill=(59, 130, 246, 180),
            )
            draw.text((msg_x + 15, msg_y + 10), text, fill=COLORS['text'], font=font_small)
            msg_y += 80
        else:
            # AI 消息 - 左对齐
            lines = text.split('\n')
            msg_height = len(lines) * 22 + 20
            draw.rounded_rectangle(
                [chat_x + 20, msg_y, chat_x + 500, msg_y + msg_height],
                radius=10,
                fill=(40, 40, 60, 180),
            )
            for i, line in enumerate(lines):
                draw.text((chat_x + 35, msg_y + 10 + i * 22), line, fill=COLORS['text'], font=font_small)
            msg_y += msg_height + 20

    # 输入框
    input_y = chat_y + chat_height - 80
    draw.rounded_rectangle(
        [chat_x + 20, input_y, chat_x + chat_width - 100, input_y + 50],
        radius=10,
        fill=(30, 30, 50),
        outline=COLORS['border'],
        width=1
    )
    draw.text((chat_x + 35, input_y + 15), "输入消息...", fill=COLORS['text_muted'], font=font_small)
    draw_button(draw, chat_x + chat_width - 70, input_y + 7, "发送", width=60, height=36)

    # 右侧：InsightCard 区域
    insight_x = 880
    insight_y = 100
    insight_width = 990

    draw_card(draw, insight_x, insight_y, insight_width, 550, "策略配置 - InsightCard")

    # 策略卡片
    card_y = insight_y + 70
    draw.rounded_rectangle(
        [insight_x + 20, card_y, insight_x + insight_width - 20, card_y + 450],
        radius=15,
        fill=(30, 30, 50),
        outline=COLORS['primary'],
        width=2
    )

    # 策略标题
    draw.text((insight_x + 40, card_y + 20), "🔷 BTC 网格策略", fill=COLORS['text'], font=font_large)
    draw.text((insight_x + 40, card_y + 55), "根据 AI 分析生成的推荐配置", fill=COLORS['text_muted'], font=font_small)

    # 参数区域
    params = [
        ("价格下限", "95,000", "USDT", 0.3),
        ("价格上限", "105,000", "USDT", 0.7),
        ("网格数量", "10", "格", 0.5),
        ("单格投入", "100", "USDT", 0.4),
    ]

    param_y = card_y + 100
    for label, value, unit, slider_pos in params:
        # 标签
        draw.text((insight_x + 40, param_y), label, fill=COLORS['text_muted'], font=font_small)
        # 数值
        draw.text((insight_x + 180, param_y), value, fill=COLORS['text'], font=font_medium)
        draw.text((insight_x + 280, param_y + 3), unit, fill=COLORS['text_muted'], font=font_tiny)
        # 滑块
        slider_x = insight_x + 400
        slider_width = 500
        draw.rounded_rectangle(
            [slider_x, param_y + 8, slider_x + slider_width, param_y + 14],
            radius=3,
            fill=(60, 60, 80)
        )
        progress = int(slider_width * slider_pos)
        draw.rounded_rectangle(
            [slider_x, param_y + 8, slider_x + progress, param_y + 14],
            radius=3,
            fill=COLORS['primary']
        )
        draw.ellipse(
            [slider_x + progress - 8, param_y + 2, slider_x + progress + 8, param_y + 20],
            fill=COLORS['primary'],
            outline=(255, 255, 255),
            width=2
        )
        param_y += 60

    # 预估收益
    draw.text((insight_x + 40, param_y + 20), "📊 预估收益", fill=COLORS['text'], font=font_medium)
    draw.text((insight_x + 40, param_y + 55), "年化收益率:", fill=COLORS['text_muted'], font=font_small)
    draw.text((insight_x + 160, param_y + 55), "15-25%", fill=COLORS['success'], font=font_medium)
    draw.text((insight_x + 300, param_y + 55), "预计回撤:", fill=COLORS['text_muted'], font=font_small)
    draw.text((insight_x + 410, param_y + 55), "-8%", fill=COLORS['danger'], font=font_medium)

    # 操作按钮
    btn_y = card_y + 380
    draw_button(draw, insight_x + 40, btn_y, "开始回测", COLORS['primary'], 150, 40)
    draw_button(draw, insight_x + 210, btn_y, "模拟交易", COLORS['success'], 150, 40)
    draw_button(draw, insight_x + 380, btn_y, "保存策略", (80, 80, 100), 150, 40)

    # 底部：证据可视化
    evidence_y = 680
    draw_card(draw, insight_x, evidence_y, insight_width, 300, "AI 决策依据")

    # K线图示意
    draw.text((insight_x + 40, evidence_y + 60), "📈 历史回测模拟", fill=COLORS['text'], font=font_small)
    # 简单的K线图
    kline_x = insight_x + 40
    kline_y = evidence_y + 100
    for i in range(30):
        x = kline_x + i * 30
        height = np.random.randint(30, 80)
        y1 = kline_y + 100 - height
        color = COLORS['success'] if np.random.random() > 0.4 else COLORS['danger']
        draw.rectangle([x, y1, x + 15, kline_y + 100], fill=color)

    img.save(f"{OUTPUT_DIR}/f1-ai-chat-strategy.png", 'PNG')
    print("✅ F1: AI 对话策略创建 已生成")


# ====== F2: 模拟交易 (Paper Trading) ======
def generate_f2_paper_trading():
    img = Image.new('RGB', (WIDTH, HEIGHT), BG_COLOR)
    draw = ImageDraw.Draw(img, 'RGBA')

    # 标题
    draw.text((50, 30), "OpenAlpha F2: 模拟交易 (Paper Trading)", fill=COLORS['text'], font=font_title)

    # 顶部指标
    metrics = [
        ("模拟资金", "$50,000.00", COLORS['text']),
        ("持仓价值", "$12,345.67", COLORS['primary']),
        ("今日盈亏", "+$234.56 (+1.9%)", COLORS['success']),
        ("累计收益", "+$3,456.78 (+6.9%)", COLORS['success']),
    ]

    metric_x = 50
    for label, value, color in metrics:
        draw_metric_card(draw, metric_x, 90, label, value, color, 430, 110)
        metric_x += 460

    # 左侧：交易面板
    panel_y = 220
    draw_card(draw, 50, panel_y, 600, 750, "下单面板")

    # 交易对选择
    draw.text((70, panel_y + 60), "交易对", fill=COLORS['text_muted'], font=font_small)
    draw.rounded_rectangle(
        [70, panel_y + 85, 630, panel_y + 125],
        radius=8,
        fill=(30, 30, 50),
        outline=COLORS['border'],
        width=1
    )
    draw.text((90, panel_y + 95), "BTC/USDT", fill=COLORS['text'], font=font_medium)
    draw.text((550, panel_y + 95), "▼", fill=COLORS['text_muted'], font=font_medium)

    # 买卖选项
    draw.rounded_rectangle([70, panel_y + 145, 340, panel_y + 185], radius=8, fill=COLORS['success'])
    draw.text((175, panel_y + 155), "买入", fill=(255, 255, 255), font=font_medium)
    draw.rounded_rectangle([360, panel_y + 145, 630, panel_y + 185], radius=8, fill=(50, 50, 70), outline=COLORS['danger'], width=2)
    draw.text((470, panel_y + 155), "卖出", fill=COLORS['danger'], font=font_medium)

    # 价格和数量输入
    inputs = [("价格", "98,500.00", "USDT"), ("数量", "0.1", "BTC"), ("总额", "9,850.00", "USDT")]
    input_y = panel_y + 210
    for label, value, unit in inputs:
        draw.text((70, input_y), label, fill=COLORS['text_muted'], font=font_small)
        draw.rounded_rectangle(
            [70, input_y + 25, 550, input_y + 65],
            radius=8,
            fill=(30, 30, 50),
            outline=COLORS['border'],
            width=1
        )
        draw.text((90, input_y + 35), value, fill=COLORS['text'], font=font_medium)
        draw.text((560, input_y + 35), unit, fill=COLORS['text_muted'], font=font_small)
        input_y += 90

    # 订单类型
    draw.text((70, input_y + 10), "订单类型", fill=COLORS['text_muted'], font=font_small)
    order_types = ["限价单", "市价单", "止损单"]
    type_x = 70
    for i, otype in enumerate(order_types):
        bg = COLORS['primary'] if i == 0 else (50, 50, 70)
        draw.rounded_rectangle([type_x, input_y + 35, type_x + 170, input_y + 70], radius=8, fill=bg)
        draw.text((type_x + 50, input_y + 43), otype, fill=(255, 255, 255), font=font_small)
        type_x += 190

    # 下单按钮
    draw_button(draw, 70, panel_y + 680, "确认买入 BTC", COLORS['success'], 560, 50)

    # 右侧：持仓和历史
    right_x = 680

    # 当前持仓
    draw_card(draw, right_x, panel_y, 1190, 350, "当前持仓")

    # 持仓表头
    headers = ["币种", "数量", "均价", "现价", "盈亏", "操作"]
    header_x = right_x + 20
    for header in headers:
        draw.text((header_x, panel_y + 60), header, fill=COLORS['text_muted'], font=font_small)
        header_x += 190

    # 持仓数据
    positions = [
        ("BTC", "0.5", "$95,000", "$98,500", "+$1,750 (+3.7%)", COLORS['success']),
        ("ETH", "5.0", "$3,200", "$3,150", "-$250 (-1.6%)", COLORS['danger']),
        ("SOL", "100", "$180", "$195", "+$1,500 (+8.3%)", COLORS['success']),
    ]

    pos_y = panel_y + 95
    for coin, amount, avg, current, pnl, color in positions:
        row_x = right_x + 20
        draw.text((row_x, pos_y), coin, fill=COLORS['text'], font=font_medium)
        draw.text((row_x + 190, pos_y), amount, fill=COLORS['text'], font=font_medium)
        draw.text((row_x + 380, pos_y), avg, fill=COLORS['text_muted'], font=font_medium)
        draw.text((row_x + 570, pos_y), current, fill=COLORS['text'], font=font_medium)
        draw.text((row_x + 760, pos_y), pnl, fill=color, font=font_medium)
        draw_button(draw, row_x + 970, pos_y - 5, "平仓", (80, 80, 100), 80, 30)
        pos_y += 60

    # 交易历史
    draw_card(draw, right_x, panel_y + 380, 1190, 370, "交易历史")

    # 历史表头
    hist_headers = ["时间", "类型", "交易对", "价格", "数量", "状态"]
    header_x = right_x + 20
    for header in hist_headers:
        draw.text((header_x, panel_y + 440), header, fill=COLORS['text_muted'], font=font_small)
        header_x += 190

    # 历史数据
    history = [
        ("14:32:15", "买入", "BTC/USDT", "$98,500", "0.1 BTC", "已成交"),
        ("14:28:00", "卖出", "ETH/USDT", "$3,180", "2.0 ETH", "已成交"),
        ("13:55:30", "买入", "SOL/USDT", "$190", "50 SOL", "已成交"),
        ("13:30:00", "买入", "BTC/USDT", "$97,800", "0.2 BTC", "已成交"),
    ]

    hist_y = panel_y + 475
    for time, type_, pair, price, amount, status in history:
        row_x = right_x + 20
        draw.text((row_x, hist_y), time, fill=COLORS['text_muted'], font=font_small)
        color = COLORS['success'] if type_ == "买入" else COLORS['danger']
        draw.text((row_x + 190, hist_y), type_, fill=color, font=font_small)
        draw.text((row_x + 380, hist_y), pair, fill=COLORS['text'], font=font_small)
        draw.text((row_x + 570, hist_y), price, fill=COLORS['text'], font=font_small)
        draw.text((row_x + 760, hist_y), amount, fill=COLORS['text'], font=font_small)
        draw.text((row_x + 950, hist_y), status, fill=COLORS['success'], font=font_small)
        hist_y += 50

    img.save(f"{OUTPUT_DIR}/f2-paper-trading.png", 'PNG')
    print("✅ F2: 模拟交易 已生成")


# ====== F4: 风险控制 ======
def generate_f4_risk_control():
    img = Image.new('RGB', (WIDTH, HEIGHT), BG_COLOR)
    draw = ImageDraw.Draw(img, 'RGBA')

    # 标题
    draw.text((50, 30), "OpenAlpha F4: 风险控制系统", fill=COLORS['text'], font=font_title)

    # 紧急停止按钮 (Kill Switch)
    draw.rounded_rectangle(
        [50, 90, 400, 200],
        radius=15,
        fill=(50, 20, 20),
        outline=COLORS['danger'],
        width=3
    )
    draw.text((70, 110), "🔴 紧急停止 (Kill Switch)", fill=COLORS['danger'], font=font_medium)
    draw.rounded_rectangle([70, 150, 380, 185], radius=10, fill=COLORS['danger'])
    draw.text((160, 158), "一键停止所有交易", fill=(255, 255, 255), font=font_small)

    # 熔断状态
    draw.rounded_rectangle(
        [430, 90, 780, 200],
        radius=15,
        fill=COLORS['card_bg'],
        outline=COLORS['border'],
        width=1
    )
    draw.text((450, 110), "⚡ 熔断状态", fill=COLORS['text'], font=font_medium)
    draw.ellipse([450, 150, 480, 180], fill=COLORS['success'])
    draw.text((495, 153), "正常运行", fill=COLORS['success'], font=font_medium)

    # 风险等级
    draw.rounded_rectangle(
        [810, 90, 1160, 200],
        radius=15,
        fill=COLORS['card_bg'],
        outline=COLORS['border'],
        width=1
    )
    draw.text((830, 110), "📊 当前风险等级", fill=COLORS['text'], font=font_medium)
    draw.text((830, 150), "中等", fill=COLORS['warning'], font=font_large)
    # 风险进度条
    draw.rounded_rectangle([950, 155, 1140, 175], radius=5, fill=(60, 60, 80))
    draw.rounded_rectangle([950, 155, 1045, 175], radius=5, fill=COLORS['warning'])

    # 最大回撤
    draw.rounded_rectangle(
        [1190, 90, 1870, 200],
        radius=15,
        fill=COLORS['card_bg'],
        outline=COLORS['border'],
        width=1
    )
    draw.text((1210, 110), "📉 今日最大回撤", fill=COLORS['text'], font=font_medium)
    draw.text((1210, 150), "-3.2%", fill=COLORS['warning'], font=font_large)
    draw.text((1330, 158), "/ 限制 -10%", fill=COLORS['text_muted'], font=font_small)

    # 左侧：风险参数设置
    settings_y = 230
    draw_card(draw, 50, settings_y, 900, 740, "风险参数设置")

    # 参数列表
    params = [
        ("单笔最大亏损", "-2%", "触发止损", COLORS['danger']),
        ("日最大亏损", "-5%", "暂停当日交易", COLORS['danger']),
        ("总最大回撤", "-10%", "触发熔断", COLORS['danger']),
        ("单仓位上限", "20%", "限制单一持仓", COLORS['warning']),
        ("杠杆倍数上限", "3x", "限制杠杆", COLORS['warning']),
        ("日交易次数", "50 次", "防止过度交易", COLORS['primary']),
    ]

    param_y = settings_y + 70
    for label, value, trigger, color in params:
        # 参数行背景
        draw.rounded_rectangle(
            [70, param_y, 930, param_y + 80],
            radius=10,
            fill=(30, 30, 50),
        )
        # 标签
        draw.text((90, param_y + 10), label, fill=COLORS['text'], font=font_medium)
        draw.text((90, param_y + 40), trigger, fill=COLORS['text_muted'], font=font_small)
        # 数值
        draw.text((500, param_y + 25), value, fill=color, font=font_large)
        # 编辑按钮
        draw_button(draw, 800, param_y + 22, "编辑", (60, 60, 80), 100, 36)
        param_y += 100

    # 保存按钮
    draw_button(draw, 70, settings_y + 690, "保存设置", COLORS['primary'], 200, 40)
    draw_button(draw, 290, settings_y + 690, "恢复默认", (80, 80, 100), 200, 40)

    # 右侧：熔断规则
    rules_x = 980
    draw_card(draw, rules_x, settings_y, 890, 400, "熔断规则配置")

    rules = [
        ("连续亏损 3 次", "暂停 30 分钟", True),
        ("1 小时亏损 > 3%", "暂停 1 小时", True),
        ("单日亏损 > 5%", "停止当日交易", True),
        ("周亏损 > 10%", "人工审核", False),
    ]

    rule_y = settings_y + 70
    for condition, action, enabled in rules:
        # 开关
        toggle_color = COLORS['success'] if enabled else (80, 80, 100)
        draw.rounded_rectangle([rules_x + 20, rule_y + 5, rules_x + 70, rule_y + 30], radius=12, fill=toggle_color)
        toggle_pos = rules_x + 45 if enabled else rules_x + 25
        draw.ellipse([toggle_pos, rule_y + 8, toggle_pos + 22, rule_y + 28], fill=(255, 255, 255))
        # 条件
        draw.text((rules_x + 90, rule_y), condition, fill=COLORS['text'], font=font_medium)
        draw.text((rules_x + 90, rule_y + 30), f"→ {action}", fill=COLORS['text_muted'], font=font_small)
        rule_y += 75

    # 风险日志
    draw_card(draw, rules_x, settings_y + 430, 890, 310, "风险事件日志")

    events = [
        ("14:32:15", "⚠️ 单笔亏损触发止损", "BTC 策略自动平仓", COLORS['warning']),
        ("13:15:00", "✅ 风险检查通过", "所有参数在安全范围", COLORS['success']),
        ("12:45:30", "🔴 接近日亏损限制", "当前 -4.2% / 限制 -5%", COLORS['danger']),
        ("11:30:00", "✅ 熔断解除", "暂停期结束，恢复交易", COLORS['success']),
    ]

    event_y = settings_y + 490
    for time, event, detail, color in events:
        draw.text((rules_x + 20, event_y), time, fill=COLORS['text_muted'], font=font_tiny)
        draw.text((rules_x + 120, event_y), event, fill=color, font=font_small)
        draw.text((rules_x + 120, event_y + 22), detail, fill=COLORS['text_muted'], font=font_tiny)
        event_y += 55

    img.save(f"{OUTPUT_DIR}/f4-risk-control.png", 'PNG')
    print("✅ F4: 风险控制 已生成")


# ====== F5: 基础仪表盘 ======
def generate_f5_dashboard():
    img = Image.new('RGB', (WIDTH, HEIGHT), BG_COLOR)
    draw = ImageDraw.Draw(img, 'RGBA')

    # 标题
    draw.text((50, 30), "OpenAlpha F5: 基础仪表盘", fill=COLORS['text'], font=font_title)

    # 顶部指标卡片
    metrics = [
        ("总资产", "$12,345.67", COLORS['primary']),
        ("今日盈亏", "+$234.56", COLORS['success']),
        ("活跃策略", "3 个", COLORS['purple']),
        ("整体胜率", "65.2%", COLORS['warning']),
    ]

    metric_x = 50
    for label, value, color in metrics:
        draw_metric_card(draw, metric_x, 90, label, value, color, 430, 110)
        metric_x += 460

    # 资产曲线图区域
    chart_y = 220
    draw_card(draw, 50, chart_y, 1100, 400, "资产曲线")

    # 时间范围按钮
    ranges = ["1D", "1W", "1M", "3M", "1Y"]
    range_x = 950
    for i, r in enumerate(ranges):
        bg = COLORS['primary'] if r == "1M" else (60, 60, 80)
        draw.rounded_rectangle([range_x, chart_y + 15, range_x + 40, chart_y + 40], radius=5, fill=bg)
        draw.text((range_x + 10, chart_y + 20), r, fill=(255, 255, 255), font=font_tiny)
        range_x += 50

    # 绘制曲线图
    chart_x = 100
    chart_y_start = chart_y + 80
    chart_width = 1000
    chart_height = 280

    # 网格线
    for i in range(5):
        y = chart_y_start + i * (chart_height // 4)
        draw.line([chart_x, y, chart_x + chart_width, y], fill=(60, 60, 80), width=1)

    # 曲线数据
    np.random.seed(42)
    points = []
    value = 10000
    for i in range(50):
        value += np.random.randn() * 100 + 30
        x = chart_x + i * (chart_width // 50)
        y = chart_y_start + chart_height - int((value - 9500) / 30)
        points.append((x, y))

    # 绘制曲线
    for i in range(len(points) - 1):
        draw.line([points[i], points[i + 1]], fill=COLORS['primary'], width=3)

    # 填充区域
    polygon_points = points + [(chart_x + chart_width, chart_y_start + chart_height), (chart_x, chart_y_start + chart_height)]
    draw.polygon(polygon_points, fill=(59, 130, 246, 30))

    # 右侧：持仓分布
    pie_x = 1180
    draw_card(draw, pie_x, chart_y, 690, 400, "持仓分布")

    # 饼图
    pie_center = (pie_x + 200, chart_y + 230)
    pie_radius = 100

    # 绘制饼图扇区
    colors = [(247, 147, 26), (98, 126, 234), (38, 161, 123), (139, 92, 246)]
    percentages = [0.4, 0.3, 0.2, 0.1]
    labels = [("BTC", "40%"), ("ETH", "30%"), ("USDT", "20%"), ("其他", "10%")]

    start_angle = 0
    for i, (pct, color) in enumerate(zip(percentages, colors)):
        end_angle = start_angle + 360 * pct
        draw.pieslice(
            [pie_center[0] - pie_radius, pie_center[1] - pie_radius,
             pie_center[0] + pie_radius, pie_center[1] + pie_radius],
            start=start_angle,
            end=end_angle,
            fill=color
        )
        start_angle = end_angle

    # 中心圆
    draw.ellipse(
        [pie_center[0] - 50, pie_center[1] - 50, pie_center[0] + 50, pie_center[1] + 50],
        fill=COLORS['card_bg']
    )
    draw.text((pie_center[0] - 30, pie_center[1] - 15), "$8,234", fill=COLORS['text'], font=font_medium)

    # 图例
    legend_x = pie_x + 400
    legend_y = chart_y + 130
    for (label, pct), color in zip(labels, colors):
        draw.rectangle([legend_x, legend_y, legend_x + 15, legend_y + 15], fill=color)
        draw.text((legend_x + 25, legend_y), f"{label} - {pct}", fill=COLORS['text'], font=font_small)
        legend_y += 35

    # 策略列表
    strategy_y = 650
    draw_card(draw, 50, strategy_y, 900, 320, "运行中的策略")

    strategies = [
        ("趋势追踪 Alpha", "运行中", "+12.5%", 85, COLORS['success']),
        ("网格套利 Pro", "运行中", "+8.3%", 72, COLORS['warning']),
        ("均值回归 Beta", "已暂停", "+5.7%", 60, COLORS['text_muted']),
    ]

    strat_y = strategy_y + 60
    for name, status, profit, health, color in strategies:
        # 背景
        draw.rounded_rectangle([70, strat_y, 930, strat_y + 75], radius=10, fill=(30, 30, 50))
        # 名称
        draw.text((90, strat_y + 10), name, fill=COLORS['text'], font=font_medium)
        # 状态
        status_color = COLORS['success'] if status == "运行中" else COLORS['text_muted']
        draw.text((90, strat_y + 40), status, fill=status_color, font=font_small)
        # 收益
        draw.text((450, strat_y + 25), profit, fill=COLORS['success'], font=font_large)
        # 健康分数
        draw.text((650, strat_y + 10), "健康分", fill=COLORS['text_muted'], font=font_tiny)
        draw.text((650, strat_y + 30), str(health), fill=color, font=font_large)
        # 操作按钮
        draw_button(draw, 800, strat_y + 20, "详情", (60, 60, 80), 100, 36)
        strat_y += 90

    # AI 建议
    ai_x = 980
    draw_card(draw, ai_x, strategy_y, 890, 320, "AI 优化建议")

    suggestions = [
        ("降低风险敞口", "建议将趋势追踪仓位从40%降至25%"),
        ("多元化配置", "当前策略相关系数0.72偏高，建议增加低相关策略"),
        ("参数优化", "网格间距可优化至1.5%，预计提升3-5%收益"),
    ]

    sug_y = strategy_y + 60
    for title, desc in suggestions:
        draw.rounded_rectangle([ai_x + 20, sug_y, ai_x + 870, sug_y + 75], radius=8, fill=(30, 50, 80, 150))
        draw.text((ai_x + 40, sug_y + 10), f"💡 {title}", fill=COLORS['primary'], font=font_medium)
        draw.text((ai_x + 40, sug_y + 40), desc, fill=COLORS['text_muted'], font=font_small)
        sug_y += 90

    img.save(f"{OUTPUT_DIR}/f5-dashboard.png", 'PNG')
    print("✅ F5: 基础仪表盘 已生成")


# ====== F6: 交易所连接 ======
def generate_f6_exchange():
    img = Image.new('RGB', (WIDTH, HEIGHT), BG_COLOR)
    draw = ImageDraw.Draw(img, 'RGBA')

    # 标题
    draw.text((50, 30), "OpenAlpha F6: 交易所连接管理", fill=COLORS['text'], font=font_title)

    # 已连接的交易所
    draw_card(draw, 50, 100, 900, 450, "已连接的交易所")

    exchanges = [
        ("Binance", "现货 + 合约", "$45,678.90", "已连接", COLORS['success'], True),
        ("OKX", "现货", "$12,345.67", "已连接", COLORS['success'], True),
        ("Bybit", "合约", "-", "未配置", COLORS['text_muted'], False),
    ]

    ex_y = 160
    for name, markets, balance, status, color, connected in exchanges:
        # 卡片背景
        bg_color = (30, 40, 50) if connected else (30, 30, 40)
        border_color = COLORS['success'] if connected else COLORS['border']
        draw.rounded_rectangle(
            [70, ex_y, 930, ex_y + 120],
            radius=12,
            fill=bg_color,
            outline=border_color,
            width=2 if connected else 1
        )

        # Logo 占位
        draw.rounded_rectangle([90, ex_y + 20, 150, ex_y + 80], radius=10, fill=(60, 60, 80))
        draw.text((100, ex_y + 40), name[0:2], fill=COLORS['text'], font=font_medium)

        # 名称和市场
        draw.text((170, ex_y + 25), name, fill=COLORS['text'], font=font_large)
        draw.text((170, ex_y + 60), markets, fill=COLORS['text_muted'], font=font_small)

        # 余额
        draw.text((450, ex_y + 25), "余额", fill=COLORS['text_muted'], font=font_small)
        draw.text((450, ex_y + 50), balance, fill=COLORS['text'], font=font_medium)

        # 状态
        draw.ellipse([650, ex_y + 45, 670, ex_y + 65], fill=color)
        draw.text((680, ex_y + 45), status, fill=color, font=font_small)

        # 操作按钮
        if connected:
            draw_button(draw, 820, ex_y + 25, "断开", COLORS['danger'], 90, 30)
            draw_button(draw, 820, ex_y + 65, "编辑", (60, 60, 80), 90, 30)
        else:
            draw_button(draw, 820, ex_y + 40, "连接", COLORS['primary'], 90, 36)

        ex_y += 135

    # 添加新交易所
    draw.rounded_rectangle(
        [70, ex_y, 930, ex_y + 80],
        radius=12,
        fill=(25, 25, 35),
        outline=COLORS['border'],
        width=1
    )
    draw.text((420, ex_y + 25), "+ 添加新交易所", fill=COLORS['primary'], font=font_medium)

    # 右侧：API 配置表单
    form_x = 980
    draw_card(draw, form_x, 100, 890, 450, "API 密钥配置")

    # 交易所选择
    draw.text((form_x + 20, 160), "选择交易所", fill=COLORS['text_muted'], font=font_small)
    draw.rounded_rectangle(
        [form_x + 20, 185, form_x + 850, 230],
        radius=8,
        fill=(30, 30, 50),
        outline=COLORS['border'],
        width=1
    )
    draw.text((form_x + 40, 195), "Binance", fill=COLORS['text'], font=font_medium)
    draw.text((form_x + 810, 195), "▼", fill=COLORS['text_muted'], font=font_medium)

    # API Key
    draw.text((form_x + 20, 250), "API Key", fill=COLORS['text_muted'], font=font_small)
    draw.rounded_rectangle(
        [form_x + 20, 275, form_x + 850, 320],
        radius=8,
        fill=(30, 30, 50),
        outline=COLORS['border'],
        width=1
    )
    draw.text((form_x + 40, 288), "sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", fill=COLORS['text_muted'], font=font_small)

    # Secret Key
    draw.text((form_x + 20, 340), "Secret Key", fill=COLORS['text_muted'], font=font_small)
    draw.rounded_rectangle(
        [form_x + 20, 365, form_x + 850, 410],
        radius=8,
        fill=(30, 30, 50),
        outline=COLORS['border'],
        width=1
    )
    draw.text((form_x + 40, 378), "••••••••••••••••••••••••••••••••", fill=COLORS['text_muted'], font=font_small)

    # 权限设置
    draw.text((form_x + 20, 430), "权限设置", fill=COLORS['text_muted'], font=font_small)
    permissions = ["只读", "现货交易", "合约交易"]
    perm_x = form_x + 20
    for i, perm in enumerate(permissions):
        checked = i < 2
        box_color = COLORS['primary'] if checked else (60, 60, 80)
        draw.rounded_rectangle([perm_x, 455, perm_x + 24, 479], radius=4, fill=box_color, outline=COLORS['primary'], width=2)
        if checked:
            draw.text((perm_x + 5, 457), "✓", fill=(255, 255, 255), font=font_small)
        draw.text((perm_x + 35, 458), perm, fill=COLORS['text'], font=font_small)
        perm_x += 150

    # 保存按钮
    draw_button(draw, form_x + 20, 500, "保存配置", COLORS['success'], 200, 40)
    draw_button(draw, form_x + 240, 500, "测试连接", COLORS['primary'], 200, 40)

    # 安全提示
    draw_card(draw, 50, 580, 1820, 130, "⚠️ 安全提示")
    tips = [
        "• 请确保 API Key 仅开启必要的权限，建议禁用提现功能",
        "• 所有 API 密钥均使用 AES-256 加密存储，从不传输原始密钥",
        "• 定期轮换 API 密钥以提高安全性",
    ]
    tip_y = 640
    for tip in tips:
        draw.text((70, tip_y), tip, fill=COLORS['warning'], font=font_small)
        tip_y += 30

    # 连接日志
    draw_card(draw, 50, 740, 1820, 230, "连接日志")

    logs = [
        ("14:32:15", "✅ Binance 连接成功", "延迟 45ms"),
        ("14:30:00", "🔄 OKX 重新连接", "WebSocket 断线重连"),
        ("14:25:30", "⚠️ Bybit API 验证失败", "请检查 API Key 是否正确"),
        ("14:20:00", "✅ Binance 余额同步完成", "更新 12 个交易对"),
    ]

    log_y = 800
    for time, event, detail in logs:
        draw.text((70, log_y), time, fill=COLORS['text_muted'], font=font_tiny)
        color = COLORS['success'] if "✅" in event else COLORS['warning'] if "⚠️" in event else COLORS['primary']
        draw.text((180, log_y), event, fill=color, font=font_small)
        draw.text((600, log_y), detail, fill=COLORS['text_muted'], font=font_small)
        log_y += 45

    img.save(f"{OUTPUT_DIR}/f6-exchange-connection.png", 'PNG')
    print("✅ F6: 交易所连接 已生成")


# ====== F8: 策略健康评分 ======
def generate_f8_health_score():
    img = Image.new('RGB', (WIDTH, HEIGHT), BG_COLOR)
    draw = ImageDraw.Draw(img, 'RGBA')

    # 标题
    draw.text((50, 30), "OpenAlpha F8: 策略健康评分系统", fill=COLORS['text'], font=font_title)

    # 策略选择器
    draw.rounded_rectangle([50, 90, 600, 140], radius=10, fill=COLORS['card_bg'], outline=COLORS['border'], width=1)
    draw.text((70, 103), "趋势追踪 Alpha", fill=COLORS['text'], font=font_medium)
    draw.text((550, 103), "▼", fill=COLORS['text_muted'], font=font_medium)

    # 综合评分
    score_x = 650
    draw.rounded_rectangle(
        [score_x, 90, score_x + 300, 200],
        radius=15,
        fill=COLORS['card_bg'],
        outline=COLORS['success'],
        width=2
    )
    draw.text((score_x + 20, 110), "综合健康评分", fill=COLORS['text_muted'], font=font_small)
    draw.text((score_x + 100, 140), "78", fill=COLORS['success'], font=font_title)
    draw.text((score_x + 180, 155), "/ 100", fill=COLORS['text_muted'], font=font_medium)

    # 状态标签
    draw.rounded_rectangle([score_x + 220, 110, score_x + 280, 135], radius=5, fill=COLORS['success'])
    draw.text((score_x + 232, 113), "良好", fill=(255, 255, 255), font=font_small)

    # 评分趋势
    trend_x = 980
    draw.rounded_rectangle([trend_x, 90, trend_x + 890, 200], radius=15, fill=COLORS['card_bg'], outline=COLORS['border'], width=1)
    draw.text((trend_x + 20, 110), "📈 评分趋势 (近 30 天)", fill=COLORS['text'], font=font_medium)

    # 简单趋势线
    trend_points = [(trend_x + 50 + i * 25, 170 - np.random.randint(-15, 20)) for i in range(30)]
    for i in range(len(trend_points) - 1):
        draw.line([trend_points[i], trend_points[i + 1]], fill=COLORS['primary'], width=2)

    # 雷达图区域
    radar_y = 230
    draw_card(draw, 50, radar_y, 700, 500, "多维度评分雷达图")

    # 绘制雷达图
    center = (400, radar_y + 280)
    radius = 180
    dimensions = ["收益稳定", "风险控制", "执行效率", "回撤控制", "市场适应", "参数健康"]
    scores = [0.85, 0.72, 0.90, 0.65, 0.78, 0.82]

    # 背景网格
    for r in [0.25, 0.5, 0.75, 1.0]:
        points = []
        for i in range(6):
            angle = math.pi / 2 - i * math.pi / 3
            x = center[0] + radius * r * math.cos(angle)
            y = center[1] - radius * r * math.sin(angle)
            points.append((x, y))
        draw.polygon(points, outline=(60, 60, 80), width=1)

    # 轴线
    for i in range(6):
        angle = math.pi / 2 - i * math.pi / 3
        x = center[0] + radius * math.cos(angle)
        y = center[1] - radius * math.sin(angle)
        draw.line([center, (x, y)], fill=(60, 60, 80), width=1)
        # 标签
        label_x = center[0] + (radius + 30) * math.cos(angle) - 40
        label_y = center[1] - (radius + 30) * math.sin(angle) - 10
        draw.text((label_x, label_y), dimensions[i], fill=COLORS['text'], font=font_small)

    # 数据多边形
    data_points = []
    for i, score in enumerate(scores):
        angle = math.pi / 2 - i * math.pi / 3
        x = center[0] + radius * score * math.cos(angle)
        y = center[1] - radius * score * math.sin(angle)
        data_points.append((x, y))

    draw.polygon(data_points, fill=(59, 130, 246, 50), outline=COLORS['primary'], width=2)

    # 数据点
    for point in data_points:
        draw.ellipse([point[0] - 5, point[1] - 5, point[0] + 5, point[1] + 5], fill=COLORS['primary'])

    # 右侧：各维度详情
    detail_x = 780
    draw_card(draw, detail_x, radar_y, 1090, 500, "各维度评分详情")

    details = [
        ("收益稳定", 85, "策略收益波动较小，表现稳定"),
        ("风险控制", 72, "建议优化止损位置，当前过于宽松"),
        ("执行效率", 90, "订单执行快速，滑点控制良好"),
        ("回撤控制", 65, "近期最大回撤偏高，需要关注"),
        ("市场适应", 78, "在震荡市表现较好，趋势市待优化"),
        ("参数健康", 82, "参数设置合理，无过拟合风险"),
    ]

    det_y = radar_y + 60
    for name, score, comment in details:
        # 名称
        draw.text((detail_x + 20, det_y), name, fill=COLORS['text'], font=font_medium)
        # 分数
        score_color = COLORS['success'] if score >= 80 else COLORS['warning'] if score >= 60 else COLORS['danger']
        draw.text((detail_x + 200, det_y), str(score), fill=score_color, font=font_large)
        # 进度条
        draw.rounded_rectangle([detail_x + 280, det_y + 10, detail_x + 600, det_y + 25], radius=5, fill=(60, 60, 80))
        progress = int(320 * score / 100)
        draw.rounded_rectangle([detail_x + 280, det_y + 10, detail_x + 280 + progress, det_y + 25], radius=5, fill=score_color)
        # 评语
        draw.text((detail_x + 620, det_y + 5), comment, fill=COLORS['text_muted'], font=font_small)
        det_y += 70

    # 优化建议
    suggest_y = 760
    draw_card(draw, 50, suggest_y, 1820, 210, "AI 优化建议")

    suggestions = [
        ("🎯 调整止损位置", "建议将止损从 -5% 收紧至 -3%，可降低最大回撤约 2%", COLORS['danger']),
        ("📊 优化入场时机", "增加 RSI 超卖条件，提升趋势判断准确率约 8%", COLORS['primary']),
        ("⚡ 降低持仓周期", "缩短平均持仓时间，可提升资金利用率 15%", COLORS['warning']),
    ]

    sug_x = 70
    for title, desc, color in suggestions:
        draw.rounded_rectangle(
            [sug_x, suggest_y + 60, sug_x + 570, suggest_y + 180],
            radius=10,
            fill=(30, 30, 50),
            outline=color,
            width=2
        )
        draw.text((sug_x + 20, suggest_y + 80), title, fill=color, font=font_medium)
        draw.text((sug_x + 20, suggest_y + 115), desc, fill=COLORS['text_muted'], font=font_small)
        draw_button(draw, sug_x + 400, suggest_y + 130, "应用", color, 140, 36)
        sug_x += 600

    img.save(f"{OUTPUT_DIR}/f8-health-score.png", 'PNG')
    print("✅ F8: 策略健康评分 已生成")


# ====== F9: 多因子策略 ======
def generate_f9_multifactor():
    img = Image.new('RGB', (WIDTH, HEIGHT), BG_COLOR)
    draw = ImageDraw.Draw(img, 'RGBA')

    # 标题
    draw.text((50, 30), "OpenAlpha F9: 多因子策略构建", fill=COLORS['text'], font=font_title)

    # 左侧：条件树构建器
    tree_y = 100
    draw_card(draw, 50, tree_y, 1000, 700, "条件逻辑树")

    # 根节点
    root_y = tree_y + 80
    draw.rounded_rectangle([100, root_y, 250, root_y + 50], radius=10, fill=COLORS['primary'])
    draw.text((140, root_y + 13), "AND", fill=(255, 255, 255), font=font_medium)

    # 第一层分支
    branch1_y = root_y + 100
    draw.line([175, root_y + 50, 175, branch1_y], fill=(100, 100, 120), width=2)
    draw.line([175, branch1_y, 300, branch1_y], fill=(100, 100, 120), width=2)
    draw.line([175, branch1_y, 700, branch1_y], fill=(100, 100, 120), width=2)

    # 条件节点
    conditions = [
        (300, "RSI < 30", "超卖信号"),
        (550, "MACD 金叉", "趋势信号"),
        (800, "成交量 > MA20", "放量确认"),
    ]

    for x, condition, desc in conditions:
        draw.line([x, branch1_y, x, branch1_y + 30], fill=(100, 100, 120), width=2)
        draw.rounded_rectangle([x - 80, branch1_y + 30, x + 80, branch1_y + 100], radius=10, fill=COLORS['card_bg'], outline=COLORS['success'], width=2)
        draw.text((x - 60, branch1_y + 45), condition, fill=COLORS['success'], font=font_small)
        draw.text((x - 60, branch1_y + 70), desc, fill=COLORS['text_muted'], font=font_tiny)

    # OR 分支
    or_y = branch1_y + 150
    draw.line([300, branch1_y + 100, 300, or_y], fill=(100, 100, 120), width=2)
    draw.rounded_rectangle([250, or_y, 350, or_y + 40], radius=10, fill=COLORS['warning'])
    draw.text((285, or_y + 8), "OR", fill=(255, 255, 255), font=font_medium)

    # OR 子条件
    or_conditions = [
        (200, "布林带下轨", "价格触及下轨"),
        (400, "KDJ 金叉", "动量反转"),
    ]

    sub_y = or_y + 80
    draw.line([300, or_y + 40, 300, sub_y], fill=(100, 100, 120), width=2)
    draw.line([200, sub_y, 400, sub_y], fill=(100, 100, 120), width=2)

    for x, condition, desc in or_conditions:
        draw.line([x, sub_y, x, sub_y + 30], fill=(100, 100, 120), width=2)
        draw.rounded_rectangle([x - 70, sub_y + 30, x + 70, sub_y + 90], radius=10, fill=COLORS['card_bg'], outline=COLORS['primary'], width=2)
        draw.text((x - 55, sub_y + 42), condition, fill=COLORS['primary'], font=font_small)
        draw.text((x - 55, sub_y + 65), desc, fill=COLORS['text_muted'], font=font_tiny)

    # 添加条件按钮
    draw.rounded_rectangle([400, tree_y + 600, 600, tree_y + 650], radius=10, fill=(40, 40, 60), outline=COLORS['primary'], width=2)
    draw.text((450, tree_y + 615), "+ 添加条件", fill=COLORS['primary'], font=font_medium)

    # 右侧：因子权重配置
    weight_x = 1080
    draw_card(draw, weight_x, tree_y, 790, 400, "因子权重配置")

    factors = [
        ("RSI 信号", 0.3, COLORS['success']),
        ("MACD 信号", 0.25, COLORS['primary']),
        ("成交量信号", 0.2, COLORS['warning']),
        ("布林带信号", 0.15, COLORS['purple']),
        ("KDJ 信号", 0.1, COLORS['danger']),
    ]

    factor_y = tree_y + 70
    for name, weight, color in factors:
        # 名称
        draw.text((weight_x + 20, factor_y), name, fill=COLORS['text'], font=font_medium)
        # 权重值
        draw.text((weight_x + 200, factor_y), f"{int(weight * 100)}%", fill=color, font=font_medium)
        # 滑块
        slider_x = weight_x + 280
        slider_width = 400
        draw.rounded_rectangle([slider_x, factor_y + 8, slider_x + slider_width, factor_y + 16], radius=4, fill=(60, 60, 80))
        progress = int(slider_width * weight)
        draw.rounded_rectangle([slider_x, factor_y + 8, slider_x + progress, factor_y + 16], radius=4, fill=color)
        draw.ellipse([slider_x + progress - 8, factor_y + 2, slider_x + progress + 8, factor_y + 22], fill=color, outline=(255, 255, 255), width=2)
        factor_y += 55

    # 总权重
    draw.text((weight_x + 20, factor_y + 20), "总权重:", fill=COLORS['text_muted'], font=font_small)
    draw.text((weight_x + 100, factor_y + 20), "100%", fill=COLORS['success'], font=font_medium)
    draw.text((weight_x + 180, factor_y + 20), "✓ 权重分配正确", fill=COLORS['success'], font=font_small)

    # 冲突警告
    conflict_y = tree_y + 420
    draw_card(draw, weight_x, conflict_y, 790, 150, "⚠️ 冲突检测")

    draw.rounded_rectangle(
        [weight_x + 20, conflict_y + 55, weight_x + 750, conflict_y + 120],
        radius=10,
        fill=(50, 40, 30),
        outline=COLORS['warning'],
        width=2
    )
    draw.text((weight_x + 40, conflict_y + 70), "检测到潜在冲突:", fill=COLORS['warning'], font=font_medium)
    draw.text((weight_x + 40, conflict_y + 95), "RSI < 30 与 RSI > 70 条件互斥，请检查逻辑", fill=COLORS['text_muted'], font=font_small)

    # 回测预览
    backtest_y = tree_y + 590
    draw_card(draw, weight_x, backtest_y, 790, 210, "策略回测预览")

    # 指标
    preview_metrics = [
        ("预期年化", "+28.5%", COLORS['success']),
        ("最大回撤", "-12.3%", COLORS['danger']),
        ("夏普比率", "1.82", COLORS['primary']),
        ("胜率", "62.5%", COLORS['warning']),
    ]

    metric_x = weight_x + 30
    for label, value, color in preview_metrics:
        draw.text((metric_x, backtest_y + 60), label, fill=COLORS['text_muted'], font=font_small)
        draw.text((metric_x, backtest_y + 85), value, fill=color, font=font_medium)
        metric_x += 180

    # 操作按钮
    draw_button(draw, weight_x + 20, backtest_y + 140, "完整回测", COLORS['primary'], 200, 40)
    draw_button(draw, weight_x + 240, backtest_y + 140, "保存策略", COLORS['success'], 200, 40)
    draw_button(draw, weight_x + 460, backtest_y + 140, "模拟运行", (80, 80, 100), 200, 40)

    # 底部：信号组合说明
    signal_y = 830
    draw_card(draw, 50, signal_y, 1820, 140, "信号组合逻辑说明")

    logic_text = """当前策略逻辑: (RSI < 30 OR 布林带下轨 OR KDJ金叉) AND MACD金叉 AND 成交量 > MA20
触发条件: 任意超卖信号 + 趋势确认 + 放量确认 = 买入信号
综合评分阈值: 70 分以上触发交易"""

    line_y = signal_y + 60
    for line in logic_text.split('\n'):
        draw.text((70, line_y), line, fill=COLORS['text'], font=font_small)
        line_y += 28

    img.save(f"{OUTPUT_DIR}/f9-multifactor-strategy.png", 'PNG')
    print("✅ F9: 多因子策略 已生成")


# ====== 主函数 ======
def main():
    # 确保输出目录存在
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    print("开始生成 OpenAlpha MVP 原型图...\n")

    # 生成所有原型图
    generate_f1_ai_chat()
    generate_f2_paper_trading()
    generate_f4_risk_control()
    generate_f5_dashboard()
    generate_f6_exchange()
    generate_f8_health_score()
    generate_f9_multifactor()

    print("\n✅ 所有原型图生成完成！")
    print(f"输出目录: {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
