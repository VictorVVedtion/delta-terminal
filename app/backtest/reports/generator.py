"""报告生成器 - 生成HTML/PDF/Excel回测报告"""

import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List

import pandas as pd

from app.backtest.config import settings
from app.backtest.models.schemas import BacktestResult

logger = logging.getLogger(__name__)


class ReportGenerator:
    """
    回测报告生成器

    支持格式:
    - HTML (带可视化图表)
    - Excel (详细数据表)
    - PDF (TODO)
    """

    def __init__(self, output_dir: str = None):
        """
        Args:
            output_dir: 输出目录
        """
        self.output_dir = output_dir or settings.report_output_dir
        Path(self.output_dir).mkdir(parents=True, exist_ok=True)

    def generate(self, backtest_result: BacktestResult, format: str = "html") -> str:
        """
        生成回测报告

        Args:
            backtest_result: 回测结果
            format: 报告格式 (html/excel/pdf)

        Returns:
            报告文件路径
        """
        logger.info(
            f"开始生成 {format.upper()} 报告 | ID: {backtest_result.backtest_id}"
        )

        if format == "html":
            return self.generate_html(backtest_result)
        elif format == "excel":
            return self.generate_excel(backtest_result)
        elif format == "pdf":
            return self.generate_pdf(backtest_result)
        else:
            raise ValueError(f"不支持的报告格式: {format}")

    def generate_html(self, result: BacktestResult) -> str:
        """生成HTML报告"""
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"backtest_{result.backtest_id}_{timestamp}.html"
        filepath = os.path.join(self.output_dir, filename)

        # 准备数据
        summary = self._prepare_summary(result)
        metrics_table = self._prepare_metrics_table(result.metrics)
        trades_table = self._prepare_trades_table(result.trades)

        # 生成HTML
        html_content = self._build_html(
            result=result,
            summary=summary,
            metrics_table=metrics_table,
            trades_table=trades_table,
        )

        # 写入文件
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(html_content)

        logger.info(f"HTML报告已生成: {filepath}")
        return filepath

    def generate_excel(self, result: BacktestResult) -> str:
        """生成Excel报告"""
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"backtest_{result.backtest_id}_{timestamp}.xlsx"
        filepath = os.path.join(self.output_dir, filename)

        with pd.ExcelWriter(filepath, engine="xlsxwriter") as writer:
            # Sheet 1: 摘要
            summary_df = pd.DataFrame([self._prepare_summary(result)])
            summary_df.to_excel(writer, sheet_name="摘要", index=False)

            # Sheet 2: 性能指标
            metrics_dict = result.metrics.model_dump()
            metrics_df = pd.DataFrame([metrics_dict])
            metrics_df.to_excel(writer, sheet_name="性能指标", index=False)

            # Sheet 3: 权益曲线
            equity_df = pd.DataFrame(result.equity_curve)
            if not equity_df.empty:
                equity_df.to_excel(writer, sheet_name="权益曲线", index=False)

            # Sheet 4: 交易记录
            if result.trades:
                trades_df = pd.DataFrame([t.model_dump() for t in result.trades])
                trades_df.to_excel(writer, sheet_name="交易记录", index=False)

        logger.info(f"Excel报告已生成: {filepath}")
        return filepath

    def generate_pdf(self, result: BacktestResult) -> str:
        """生成PDF报告 (TODO)"""
        raise NotImplementedError("PDF报告生成尚未实现")

    # ========== 辅助方法 ==========

    def _prepare_summary(self, result: BacktestResult) -> Dict[str, Any]:
        """准备摘要数据"""
        return {
            "回测ID": result.backtest_id,
            "策略ID": result.config.strategy_id,
            "交易品种": ", ".join(result.config.symbols),
            "开始日期": result.config.start_date.strftime("%Y-%m-%d"),
            "结束日期": result.config.end_date.strftime("%Y-%m-%d"),
            "初始资金": f"${result.config.initial_capital:,.2f}",
            "手续费率": f"{result.config.commission * 100:.2f}%",
            "滑点率": f"{result.config.slippage * 100:.2f}%",
            "执行耗时": f"{result.duration_seconds:.2f}秒",
            "状态": result.status,
        }

    def _prepare_metrics_table(self, metrics) -> List[Dict[str, Any]]:
        """准备指标表格"""
        return [
            {"指标": "总收益率", "数值": f"{metrics.total_return * 100:.2f}%"},
            {"指标": "年化收益率", "数值": f"{metrics.annual_return * 100:.2f}%"},
            {"指标": "波动率", "数值": f"{metrics.volatility * 100:.2f}%"},
            {"指标": "夏普比率", "数值": f"{metrics.sharpe_ratio:.2f}"},
            {"指标": "索提诺比率", "数值": f"{metrics.sortino_ratio:.2f}"},
            {"指标": "卡玛比率", "数值": f"{metrics.calmar_ratio:.2f}"},
            {"指标": "最大回撤", "数值": f"{metrics.max_drawdown * 100:.2f}%"},
            {"指标": "最大回撤时长", "数值": f"{metrics.max_drawdown_duration}天"},
            {"指标": "总交易数", "数值": str(metrics.total_trades)},
            {"指标": "胜率", "数值": f"{metrics.win_rate * 100:.2f}%"},
            {"指标": "盈亏比", "数值": f"{metrics.profit_factor:.2f}"},
            {"指标": "平均盈利", "数值": f"${metrics.average_win:.2f}"},
            {"指标": "平均亏损", "数值": f"${metrics.average_loss:.2f}"},
        ]

    def _prepare_trades_table(self, trades) -> List[Dict[str, Any]]:
        """准备交易表格"""
        if not trades:
            return []

        return [
            {
                "时间": t.timestamp.strftime("%Y-%m-%d %H:%M"),
                "品种": t.symbol,
                "方向": t.side.upper(),
                "数量": f"{t.quantity:.4f}",
                "价格": f"${t.price:.2f}",
                "手续费": f"${t.commission:.2f}",
                "滑点": f"${t.slippage:.2f}",
            }
            for t in trades[:100]  # 限制显示前100条
        ]

    def _build_html(
        self,
        result: BacktestResult,
        summary: Dict,
        metrics_table: List[Dict],
        trades_table: List[Dict],
    ) -> str:
        """构建HTML内容"""
        # 简化版HTML模板
        html = f"""
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>回测报告 - {result.backtest_id}</title>
    <style>
        * {{ margin: 0; padding: 0; box-sizing: border-box; }}
        body {{
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: #f5f5f5;
            padding: 20px;
        }}
        .container {{
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            padding: 40px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }}
        h1 {{
            color: #1a1a1a;
            margin-bottom: 10px;
            font-size: 32px;
        }}
        h2 {{
            color: #333;
            margin: 30px 0 15px;
            padding-bottom: 10px;
            border-bottom: 2px solid #e0e0e0;
            font-size: 24px;
        }}
        .header {{
            margin-bottom: 40px;
            padding-bottom: 20px;
            border-bottom: 3px solid #4CAF50;
        }}
        .subtitle {{
            color: #666;
            font-size: 14px;
        }}
        .summary-grid {{
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }}
        .summary-item {{
            background: #f9f9f9;
            padding: 15px;
            border-radius: 6px;
            border-left: 4px solid #4CAF50;
        }}
        .summary-label {{
            font-size: 12px;
            color: #666;
            margin-bottom: 5px;
        }}
        .summary-value {{
            font-size: 18px;
            font-weight: 600;
            color: #1a1a1a;
        }}
        table {{
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
        }}
        th, td {{
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e0e0e0;
        }}
        th {{
            background: #f5f5f5;
            font-weight: 600;
            color: #333;
        }}
        tr:hover {{
            background: #fafafa;
        }}
        .metric-positive {{
            color: #4CAF50;
        }}
        .metric-negative {{
            color: #f44336;
        }}
        .footer {{
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #e0e0e0;
            text-align: center;
            color: #666;
            font-size: 12px;
        }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Riverbit AI 回测报告</h1>
            <p class="subtitle">生成时间: {
            datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }</p>
        </div>

        <h2>回测摘要</h2>
        <div class="summary-grid">
            {
            "".join(
                [
                    f'''
            <div class="summary-item">
                <div class="summary-label">{k}</div>
                <div class="summary-value">{v}</div>
            </div>
            '''
                    for k, v in summary.items()
                ]
            )
        }
        </div>

        <h2>性能指标</h2>
        <table>
            <thead>
                <tr>
                    <th>指标</th>
                    <th>数值</th>
                </tr>
            </thead>
            <tbody>
                {
            "".join(
                [
                    f'''
                <tr>
                    <td>{m["指标"]}</td>
                    <td>{m["数值"]}</td>
                </tr>
                '''
                    for m in metrics_table
                ]
            )
        }
            </tbody>
        </table>

        <h2>交易记录 (最近100条)</h2>
        <table>
            <thead>
                <tr>
                    <th>时间</th>
                    <th>品种</th>
                    <th>方向</th>
                    <th>数量</th>
                    <th>价格</th>
                    <th>手续费</th>
                    <th>滑点</th>
                </tr>
            </thead>
            <tbody>
                {
            "".join(
                [
                    f'''
                <tr>
                    <td>{t["时间"]}</td>
                    <td>{t["品种"]}</td>
                    <td class="{"metric-positive" if t["方向"] == "BUY" else "metric-negative"}">{t["方向"]}</td>
                    <td>{t["数量"]}</td>
                    <td>{t["价格"]}</td>
                    <td>{t["手续费"]}</td>
                    <td>{t["滑点"]}</td>
                </tr>
                '''
                    for t in trades_table
                ]
            )
            if trades_table
            else '<tr><td colspan="7">暂无交易记录</td></tr>'
        }
            </tbody>
        </table>

        <div class="footer">
            <p>Riverbit AI - AI驱动的智能交易终端</p>
            <p>Report ID: {result.backtest_id}</p>
        </div>
    </div>
</body>
</html>
        """
        return html
