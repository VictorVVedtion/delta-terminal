#!/usr/bin/env python3
"""
OpenAlpha F2 模拟盘交易界面 - 高保真 UI 原型生成器
使用 PIL (Pillow) 生成设计规范中的界面原型
"""

from PIL import Image, ImageDraw, ImageFont
import os

# 颜色定义
COLORS = {
    'bg_primary': '#0A0A0F',
    'bg_secondary': '#1A1A24',
    'bg_tertiary': '#2A2A3A',
    'profit_green': '#22C55E',
    'loss_red': '#EF4444',
    'accent_cyan': '#06B6D4',
    'warning_yellow': '#FACC15',
    'text_primary': '#FFFFFF',
    'text_secondary': '#9CA3AF',
    'text_tertiary': '#6B7280',
}

def hex_to_rgb(hex_color):
    """将十六进制颜色转换为 RGB 元组"""
    hex_color = hex_color.lstrip('#')
    return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))

def draw_rounded_rectangle(draw, xy, radius, fill, outline=None, width=1):
    """绘制圆角矩形"""
    x1, y1, x2, y2 = xy
    draw.rectangle([x1 + radius, y1, x2 - radius, y2], fill=fill, outline=outline, width=width)
    draw.rectangle([x1, y1 + radius, x2, y2 - radius], fill=fill, outline=outline, width=width)
    draw.pieslice([x1, y1, x1 + radius * 2, y1 + radius * 2], 180, 270, fill=fill, outline=outline)
    draw.pieslice([x2 - radius * 2, y1, x2, y1 + radius * 2], 270, 360, fill=fill, outline=outline)
    draw.pieslice([x1, y2 - radius * 2, x1 + radius * 2, y2], 90, 180, fill=fill, outline=outline)
    draw.pieslice([x2 - radius * 2, y2 - radius * 2, x2, y2], 0, 90, fill=fill, outline=outline)

def create_trading_ui():
    """创建完整的交易界面原型"""

    # 画布尺寸
    width, height = 1920, 1080

    # 创建画布
    img = Image.new('RGB', (width, height), hex_to_rgb(COLORS['bg_primary']))
    draw = ImageDraw.Draw(img)

    # 尝试加载字体
    try:
        font_title = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 24)
        font_large = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 20)
        font_medium = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 16)
        font_small = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 14)
        font_tiny = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 12)
    except:
        # 如果系统字体不可用，使用默认字体
        font_title = ImageFont.load_default()
        font_large = ImageFont.load_default()
        font_medium = ImageFont.load_default()
        font_small = ImageFont.load_default()
        font_tiny = ImageFont.load_default()

    # ============ 顶部导航栏 ============
    # 背景
    draw.rectangle([0, 0, width, 60], fill=hex_to_rgb(COLORS['bg_secondary']))

    # Logo + 产品名
    draw.ellipse([24, 14, 56, 46], fill=hex_to_rgb(COLORS['accent_cyan']))
    draw.text((68, 18), "OpenAlpha", fill=hex_to_rgb(COLORS['text_primary']), font=font_large)

    # 模拟盘/实盘切换
    # 模拟盘 (激活状态)
    draw_rounded_rectangle(
        draw,
        [180, 12, 260, 48],
        8,
        fill=(34, 197, 94, 32),  # #22C55E20
        outline=hex_to_rgb(COLORS['profit_green']),
        width=1
    )
    draw.ellipse([190, 23, 196, 29], fill=hex_to_rgb(COLORS['profit_green']))  # 绿点
    draw.text((205, 18), "模拟盘", fill=hex_to_rgb(COLORS['profit_green']), font=font_medium)

    # 实盘 (未激活)
    draw_rounded_rectangle(draw, [268, 12, 348, 48], 8, fill=hex_to_rgb(COLORS['bg_tertiary']))
    draw.text((283, 18), "实盘", fill=hex_to_rgb(COLORS['text_secondary']), font=font_medium)

    # 账户信息
    draw.text((width - 280, 10), "账户余额", fill=hex_to_rgb(COLORS['text_secondary']), font=font_tiny)
    draw.text((width - 280, 28), "$10,000.00", fill=hex_to_rgb(COLORS['text_primary']), font=font_large)

    draw.text((width - 150, 10), "今日盈亏", fill=hex_to_rgb(COLORS['text_secondary']), font=font_tiny)
    draw.text((width - 150, 28), "+$234.56 ↑", fill=hex_to_rgb(COLORS['profit_green']), font=font_large)

    # ============ 左侧交易图表区 ============
    chart_width = int(width * 0.6)

    # 交易对选择器
    draw.rectangle([0, 60, chart_width, 120], fill=hex_to_rgb(COLORS['bg_secondary']))
    draw.text((20, 70), "BTC/USDT ▼", fill=hex_to_rgb(COLORS['text_primary']), font=font_large)
    draw.text((180, 68), "$42,356.78", fill=hex_to_rgb(COLORS['text_primary']), font=font_title)

    # 24h 涨跌幅标签
    draw_rounded_rectangle(
        draw,
        [350, 73, 430, 97],
        4,
        fill=(34, 197, 94, 32)
    )
    draw.text((360, 75), "+2.34%", fill=hex_to_rgb(COLORS['profit_green']), font=font_medium)

    # 时间周期工具栏
    periods = ['1m', '5m', '15m', '1h', '4h', '1d']
    for i, period in enumerate(periods):
        x_start = 20 + i * 60
        color = COLORS['accent_cyan'] if i == 2 else COLORS['text_secondary']  # 15m 激活
        draw.text((x_start, 130), period, fill=hex_to_rgb(color), font=font_medium)
        if i == 2:  # 激活状态下划线
            draw.line([x_start, 152, x_start + 40, 152], fill=hex_to_rgb(COLORS['accent_cyan']), width=2)

    # 图表区域
    chart_area = [20, 160, chart_width - 20, height - 20]
    draw.rectangle(chart_area, fill=hex_to_rgb(COLORS['bg_primary']), outline=hex_to_rgb(COLORS['bg_tertiary']))

    # 模拟网格线
    for i in range(5):
        y = chart_area[1] + (chart_area[3] - chart_area[1]) * i // 5
        draw.line([chart_area[0], y, chart_area[2], y], fill=hex_to_rgb(COLORS['bg_tertiary']), width=1)

    # 模拟 K 线蜡烛图
    candle_count = 40
    candle_width = (chart_area[2] - chart_area[0] - 40) // candle_count

    import random
    random.seed(42)

    for i in range(candle_count):
        x = chart_area[0] + 20 + i * candle_width

        # 随机生成蜡烛数据
        is_green = random.choice([True, False])
        low = random.randint(100, 180)
        high = random.randint(low + 30, 300)
        open_price = random.randint(low + 5, high - 5)
        close_price = random.randint(low + 5, high - 5)

        color = COLORS['profit_green'] if is_green else COLORS['loss_red']

        # 绘制影线
        y_high = chart_area[3] - high * 2
        y_low = chart_area[3] - low * 2
        draw.line([x + candle_width // 2, y_high, x + candle_width // 2, y_low],
                 fill=hex_to_rgb(color), width=1)

        # 绘制实体
        y_open = chart_area[3] - open_price * 2
        y_close = chart_area[3] - close_price * 2
        body_top = min(y_open, y_close)
        body_bottom = max(y_open, y_close)

        draw.rectangle([x, body_top, x + candle_width - 2, body_bottom],
                      fill=hex_to_rgb(color), outline=hex_to_rgb(color))

    # 成交量柱状图 (底部)
    volume_height = 80
    volume_y_start = chart_area[3] - volume_height

    for i in range(candle_count):
        x = chart_area[0] + 20 + i * candle_width
        vol_height = random.randint(10, volume_height - 10)
        is_green = random.choice([True, False])
        color = COLORS['profit_green'] if is_green else COLORS['loss_red']

        # 半透明成交量
        vol_color = hex_to_rgb(color) + (64,)  # 添加 alpha 通道
        draw.rectangle([x, volume_y_start + volume_height - vol_height,
                       x + candle_width - 2, volume_y_start + volume_height],
                      fill=hex_to_rgb(color))

    # ============ 中间下单面板 ============
    panel_x = chart_width + 10
    panel_width = int(width * 0.25)
    panel_right = panel_x + panel_width - 10

    # 面板背景
    draw.rectangle([panel_x, 70, panel_right, height - 20],
                  fill=hex_to_rgb(COLORS['bg_secondary']),
                  outline=hex_to_rgb(COLORS['bg_tertiary']))

    y_offset = 90

    # 做多/做空按钮
    button_width = (panel_width - 40) // 2

    # 做多按钮 (激活)
    draw_rounded_rectangle(
        draw,
        [panel_x + 20, y_offset, panel_x + 20 + button_width, y_offset + 48],
        8,
        fill=hex_to_rgb(COLORS['profit_green'])
    )
    draw.text((panel_x + 50, y_offset + 13), "↑ 做多", fill=hex_to_rgb(COLORS['text_primary']), font=font_large)

    # 做空按钮
    draw_rounded_rectangle(
        draw,
        [panel_x + 30 + button_width, y_offset, panel_right - 20, y_offset + 48],
        8,
        fill=hex_to_rgb(COLORS['bg_tertiary'])
    )
    draw.text((panel_x + 60 + button_width, y_offset + 13), "↓ 做空",
             fill=hex_to_rgb(COLORS['text_secondary']), font=font_large)

    y_offset += 70

    # 订单类型
    draw.text((panel_x + 20, y_offset), "订单类型", fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)
    draw.ellipse([panel_x + 100, y_offset + 2, panel_x + 110, y_offset + 12],
                fill=hex_to_rgb(COLORS['accent_cyan']))
    draw.text((panel_x + 115, y_offset), "限价单", fill=hex_to_rgb(COLORS['text_primary']), font=font_small)

    draw.ellipse([panel_x + 190, y_offset + 2, panel_x + 200, y_offset + 12],
                outline=hex_to_rgb(COLORS['text_tertiary']))
    draw.text((panel_x + 205, y_offset), "市价单", fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)

    y_offset += 35

    # 价格输入框
    draw.text((panel_x + 20, y_offset), "价格", fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)
    y_offset += 25
    draw_rounded_rectangle(
        draw,
        [panel_x + 20, y_offset, panel_right - 20, y_offset + 44],
        6,
        fill=hex_to_rgb(COLORS['bg_primary']),
        outline=hex_to_rgb(COLORS['bg_tertiary'])
    )
    draw.text((panel_x + 30, y_offset + 12), "42,356.78",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_medium)
    draw.text((panel_right - 70, y_offset + 12), "USDT",
             fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)

    y_offset += 60

    # 数量输入框
    draw.text((panel_x + 20, y_offset), "数量", fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)
    y_offset += 25
    draw_rounded_rectangle(
        draw,
        [panel_x + 20, y_offset, panel_right - 20, y_offset + 44],
        6,
        fill=hex_to_rgb(COLORS['bg_primary']),
        outline=hex_to_rgb(COLORS['bg_tertiary'])
    )
    draw.text((panel_x + 30, y_offset + 12), "0.05",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_medium)
    draw.text((panel_right - 60, y_offset + 12), "BTC",
             fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)

    y_offset += 55

    # 百分比按钮
    percentages = ['25%', '50%', '75%', '100%']
    btn_width = (panel_width - 55) // 4
    for i, pct in enumerate(percentages):
        x_start = panel_x + 20 + i * (btn_width + 5)
        draw_rounded_rectangle(
            draw,
            [x_start, y_offset, x_start + btn_width, y_offset + 32],
            4,
            fill=hex_to_rgb(COLORS['bg_primary']),
            outline=hex_to_rgb(COLORS['bg_tertiary'])
        )
        draw.text((x_start + 12, y_offset + 8), pct,
                 fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)

    y_offset += 50

    # 杠杆滑块
    draw.text((panel_x + 20, y_offset), "杠杆", fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)
    draw.text((panel_right - 50, y_offset), "5x", fill=hex_to_rgb(COLORS['accent_cyan']), font=font_large)
    y_offset += 30

    # 滑块轨道
    slider_start_x = panel_x + 20
    slider_end_x = panel_right - 20
    slider_y = y_offset + 10
    draw.line([slider_start_x, slider_y, slider_end_x, slider_y],
             fill=hex_to_rgb(COLORS['bg_tertiary']), width=4)

    # 激活部分
    slider_value_x = slider_start_x + (slider_end_x - slider_start_x) // 4
    draw.line([slider_start_x, slider_y, slider_value_x, slider_y],
             fill=hex_to_rgb(COLORS['accent_cyan']), width=4)

    # 滑块
    draw.ellipse([slider_value_x - 10, slider_y - 10, slider_value_x + 10, slider_y + 10],
                fill=hex_to_rgb(COLORS['accent_cyan']),
                outline=hex_to_rgb(COLORS['text_primary']),
                width=2)

    # 刻度标签
    labels = ['1x', '5x', '10x', '20x']
    for i, label in enumerate(labels):
        x = slider_start_x + i * (slider_end_x - slider_start_x) // 3
        draw.text((x - 10, slider_y + 15), label,
                 fill=hex_to_rgb(COLORS['text_tertiary']), font=font_tiny)

    y_offset += 50

    # 止损输入框
    draw.text((panel_x + 20, y_offset), "止损", fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)
    y_offset += 25
    draw_rounded_rectangle(
        draw,
        [panel_x + 20, y_offset, panel_right - 20, y_offset + 44],
        6,
        fill=hex_to_rgb(COLORS['bg_primary']),
        outline=hex_to_rgb(COLORS['bg_tertiary'])
    )
    draw.text((panel_x + 30, y_offset + 12), "40,000.00",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_medium)
    draw.text((panel_x + 25, y_offset + 15), "↓", fill=hex_to_rgb(COLORS['loss_red']), font=font_small)

    y_offset += 60

    # 止盈输入框
    draw.text((panel_x + 20, y_offset), "止盈", fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)
    y_offset += 25
    draw_rounded_rectangle(
        draw,
        [panel_x + 20, y_offset, panel_right - 20, y_offset + 44],
        6,
        fill=hex_to_rgb(COLORS['bg_primary']),
        outline=hex_to_rgb(COLORS['bg_tertiary'])
    )
    draw.text((panel_x + 30, y_offset + 12), "45,000.00",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_medium)
    draw.text((panel_x + 25, y_offset + 15), "↑", fill=hex_to_rgb(COLORS['profit_green']), font=font_small)

    y_offset += 60

    # 预估信息区
    draw_rounded_rectangle(
        draw,
        [panel_x + 20, y_offset, panel_right - 20, y_offset + 60],
        6,
        fill=(26, 26, 36, 128)  # 半透明
    )
    draw.text((panel_x + 30, y_offset + 10), "预估开仓价值",
             fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)
    draw.text((panel_right - 120, y_offset + 10), "$2,117.84",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_medium)

    draw.text((panel_x + 30, y_offset + 35), "手续费",
             fill=hex_to_rgb(COLORS['text_secondary']), font=font_small)
    draw.text((panel_right - 70, y_offset + 35), "$1.06",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_small)

    y_offset += 80

    # 确认按钮
    draw_rounded_rectangle(
        draw,
        [panel_x + 20, y_offset, panel_right - 20, y_offset + 48],
        8,
        fill=hex_to_rgb(COLORS['profit_green'])
    )
    draw.text((panel_x + panel_width // 2 - 50, y_offset + 13), "确认做多",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_large)

    # ============ 右侧持仓/历史区 ============
    position_x = panel_right + 10
    position_width = width - position_x - 10

    # 标签切换
    draw.rectangle([position_x, 70, width - 10, 110],
                  fill=hex_to_rgb(COLORS['bg_secondary']))

    tabs = ['持仓', '历史', '挂单']
    tab_width = position_width // 3
    for i, tab in enumerate(tabs):
        x_start = position_x + i * tab_width
        color = COLORS['text_primary'] if i == 0 else COLORS['text_secondary']
        draw.text((x_start + 20, 80), tab, fill=hex_to_rgb(color), font=font_medium)
        if i == 0:  # 激活状态下划线
            draw.line([x_start + 15, 105, x_start + 65, 105],
                     fill=hex_to_rgb(COLORS['accent_cyan']), width=2)

    # 持仓列表
    y_pos = 130

    # 第一个持仓项
    draw_rounded_rectangle(
        draw,
        [position_x + 10, y_pos, width - 20, y_pos + 100],
        6,
        fill=hex_to_rgb(COLORS['bg_secondary']),
        outline=hex_to_rgb(COLORS['bg_tertiary'])
    )

    # 交易对 + 方向标签
    draw.text((position_x + 20, y_pos + 10), "BTC/USDT",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_medium)

    # 做多标签
    draw_rounded_rectangle(
        draw,
        [position_x + 120, y_pos + 12, position_x + 165, y_pos + 30],
        3,
        fill=(34, 197, 94, 32)
    )
    draw.text((position_x + 128, y_pos + 12), "多 10x",
             fill=hex_to_rgb(COLORS['profit_green']), font=font_tiny)

    # 盈亏显示
    draw.text((position_x + 20, y_pos + 40), "+$45.32",
             fill=hex_to_rgb(COLORS['profit_green']), font=font_large)
    draw.text((position_x + 120, y_pos + 43), "+2.14% ↑",
             fill=hex_to_rgb(COLORS['profit_green']), font=font_small)

    # 平仓按钮
    draw_rounded_rectangle(
        draw,
        [position_x + 20, y_pos + 68, width - 30, y_pos + 90],
        4,
        fill=hex_to_rgb(COLORS['bg_tertiary']),
        outline=hex_to_rgb('#3A3A4A')
    )
    draw.text((position_x + 80, y_pos + 72), "平仓",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_small)

    # 第二个持仓项
    y_pos += 110
    draw_rounded_rectangle(
        draw,
        [position_x + 10, y_pos, width - 20, y_pos + 100],
        6,
        fill=hex_to_rgb(COLORS['bg_secondary']),
        outline=hex_to_rgb(COLORS['bg_tertiary'])
    )

    draw.text((position_x + 20, y_pos + 10), "ETH/USDT",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_medium)

    # 做空标签
    draw_rounded_rectangle(
        draw,
        [position_x + 120, y_pos + 12, position_x + 165, y_pos + 30],
        3,
        fill=(239, 68, 68, 32)
    )
    draw.text((position_x + 128, y_pos + 12), "空 5x",
             fill=hex_to_rgb(COLORS['loss_red']), font=font_tiny)

    # 亏损显示
    draw.text((position_x + 20, y_pos + 40), "-$12.56",
             fill=hex_to_rgb(COLORS['loss_red']), font=font_large)
    draw.text((position_x + 120, y_pos + 43), "-0.87% ↓",
             fill=hex_to_rgb(COLORS['loss_red']), font=font_small)

    # 平仓按钮
    draw_rounded_rectangle(
        draw,
        [position_x + 20, y_pos + 68, width - 30, y_pos + 90],
        4,
        fill=hex_to_rgb(COLORS['bg_tertiary']),
        outline=hex_to_rgb('#3A3A4A')
    )
    draw.text((position_x + 80, y_pos + 72), "平仓",
             fill=hex_to_rgb(COLORS['text_primary']), font=font_small)

    return img

def main():
    """主函数"""
    print("正在生成 OpenAlpha F2 模拟盘交易界面原型...")

    # 创建界面
    img = create_trading_ui()

    # 保存图片
    output_path = "/Users/victor/delta terminal/docs/prototypes/f2-paper-trading.png"
    img.save(output_path, quality=95)

    print(f"✅ UI 原型已生成: {output_path}")
    print(f"   尺寸: {img.width}x{img.height}px")
    print(f"   文件大小: {os.path.getsize(output_path) / 1024:.2f} KB")

if __name__ == "__main__":
    main()
