"""
报告生成器 - 生成回测报告

支持的格式:
- HTML: 可视化交互式报告
- Excel: 详细数据表格
- JSON: 结构化数据
"""

from datetime import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional, Union
import json
import logging

try:
    import pandas as pd
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False

from app.backtest.metrics.performance import PerformanceCalculator
from app.backtest.metrics.risk import RiskCalculator

logger = logging.getLogger(__name__)


class ReportGenerator:
    """
    报告生成器

    生成回测结果报告

    使用示例:
    ```python
    generator = ReportGenerator(
        backtest_id="bt_001",
        equity_curve=equity_data,
        trades=trades_list,
        initial_capital=100000.0,
        config={...}
    )

    # 生成HTML报告
    html_path = generator.generate_html("./reports")

    # 生成Excel报告
    excel_path = generator.generate_excel("./reports")

    # 获取所有统计数据
    stats = generator.get_all_statistics()
    ```
    """

    def __init__(
        self,
        backtest_id: str,
        equity_curve: Union[pd.DataFrame, List[Dict[str, Any]]],
        trades: List[Dict[str, Any]],
        initial_capital: float,
        config: Optional[Dict[str, Any]] = None
    ):
        """
        Args:
            backtest_id: 回测ID
            equity_curve: 权益曲线
            trades: 交易记录
            initial_capital: 初始资金
            config: 回测配置
        """
        self.backtest_id = backtest_id
        self.initial_capital = initial_capital
        self.config = config or {}
        self.trades = trades

        # 处理权益曲线
        if PANDAS_AVAILABLE:
            if isinstance(equity_curve, pd.DataFrame):
                self.equity_curve = equity_curve
            else:
                self.equity_curve = pd.DataFrame(equity_curve) if equity_curve else pd.DataFrame()
        else:
            self.equity_curve = equity_curve if equity_curve else []

        # 初始化指标计算器
        self.perf_calc = PerformanceCalculator(
            equity_curve=self.equity_curve,
            trades=trades,
            initial_capital=initial_capital
        )
        self.risk_calc = RiskCalculator(
            equity_curve=self.equity_curve
        )

    def get_all_statistics(self) -> Dict[str, Any]:
        """
        获取所有统计指标

        Returns:
            包含所有统计指标的字典
        """
        perf_stats = self.perf_calc.get_statistics()
        risk_stats = self.risk_calc.get_statistics()

        return {
            'backtest_id': self.backtest_id,
            'initial_capital': self.initial_capital,
            'final_equity': self._get_final_equity(),
            'performance': perf_stats,
            'risk': risk_stats,
            'config': self.config,
            'generated_at': datetime.now().isoformat()
        }

    def _get_final_equity(self) -> float:
        """获取最终权益"""
        if PANDAS_AVAILABLE:
            if self.equity_curve.empty:
                return self.initial_capital
            return float(self.equity_curve['equity'].iloc[-1])
        else:
            if not self.equity_curve:
                return self.initial_capital
            return self.equity_curve[-1].get('equity', self.initial_capital)

    def generate_html(self, output_dir: str = "./reports") -> str:
        """
        生成HTML报告

        Args:
            output_dir: 输出目录

        Returns:
            报告文件路径
        """
        output_path = Path(output_dir)
        output_path.mkdir(parents=True, exist_ok=True)

        filename = f"backtest_report_{self.backtest_id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.html"
        file_path = output_path / filename

        stats = self.get_all_statistics()
        html_content = self._generate_html_content(stats)

        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(html_content)

        logger.info(f"HTML报告已生成: {file_path}")
        return str(file_path)

    def _generate_html_content(self, stats: Dict[str, Any]) -> str:
        """生成HTML内容"""
        perf = stats['performance']
        risk = stats['risk']

        # 生成权益曲线数据
        equity_data_js = self._get_equity_curve_js()
        drawdown_data_js = self._get_drawdown_js()

        html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>回测报告 - {self.backtest_id}</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        * {{
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }}
        body {{
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #f5f5f5;
            color: #333;
            line-height: 1.6;
        }}
        .container {{
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }}
        .header {{
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            border-radius: 10px;
            margin-bottom: 20px;
        }}
        .header h1 {{
            font-size: 24px;
            margin-bottom: 10px;
        }}
        .header p {{
            opacity: 0.9;
        }}
        .cards {{
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-bottom: 20px;
        }}
        .card {{
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }}
        .card h3 {{
            font-size: 14px;
            color: #666;
            margin-bottom: 5px;
        }}
        .card .value {{
            font-size: 24px;
            font-weight: bold;
            color: #333;
        }}
        .card .value.positive {{ color: #10b981; }}
        .card .value.negative {{ color: #ef4444; }}
        .section {{
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            margin-bottom: 20px;
        }}
        .section h2 {{
            font-size: 18px;
            margin-bottom: 15px;
            padding-bottom: 10px;
            border-bottom: 1px solid #eee;
        }}
        .chart-container {{
            position: relative;
            height: 300px;
        }}
        table {{
            width: 100%;
            border-collapse: collapse;
        }}
        table th, table td {{
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #eee;
        }}
        table th {{
            background: #f9f9f9;
            font-weight: 600;
        }}
        .footer {{
            text-align: center;
            padding: 20px;
            color: #666;
            font-size: 14px;
        }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>回测报告</h1>
            <p>回测ID: {self.backtest_id} | 生成时间: {stats['generated_at']}</p>
        </div>

        <div class="cards">
            <div class="card">
                <h3>初始资金</h3>
                <div class="value">${self.initial_capital:,.2f}</div>
            </div>
            <div class="card">
                <h3>最终权益</h3>
                <div class="value">${stats['final_equity']:,.2f}</div>
            </div>
            <div class="card">
                <h3>总收益率</h3>
                <div class="value {'positive' if perf['total_return'] >= 0 else 'negative'}">
                    {perf['total_return']*100:.2f}%
                </div>
            </div>
            <div class="card">
                <h3>年化收益</h3>
                <div class="value {'positive' if perf['annual_return'] >= 0 else 'negative'}">
                    {perf['annual_return']*100:.2f}%
                </div>
            </div>
            <div class="card">
                <h3>夏普比率</h3>
                <div class="value">{risk['sharpe_ratio']:.2f}</div>
            </div>
            <div class="card">
                <h3>最大回撤</h3>
                <div class="value negative">{risk['max_drawdown']*100:.2f}%</div>
            </div>
            <div class="card">
                <h3>胜率</h3>
                <div class="value">{perf['win_rate']*100:.1f}%</div>
            </div>
            <div class="card">
                <h3>盈亏比</h3>
                <div class="value">{perf['profit_factor']:.2f}</div>
            </div>
        </div>

        <div class="section">
            <h2>权益曲线</h2>
            <div class="chart-container">
                <canvas id="equityChart"></canvas>
            </div>
        </div>

        <div class="section">
            <h2>回撤曲线</h2>
            <div class="chart-container">
                <canvas id="drawdownChart"></canvas>
            </div>
        </div>

        <div class="section">
            <h2>性能指标</h2>
            <table>
                <tr><th>指标</th><th>值</th></tr>
                <tr><td>总收益率</td><td>{perf['total_return']*100:.2f}%</td></tr>
                <tr><td>年化收益</td><td>{perf['annual_return']*100:.2f}%</td></tr>
                <tr><td>总交易数</td><td>{perf['total_trades']}</td></tr>
                <tr><td>胜率</td><td>{perf['win_rate']*100:.1f}%</td></tr>
                <tr><td>盈亏比</td><td>{perf['profit_factor']:.2f}</td></tr>
                <tr><td>平均盈利</td><td>${perf['average_win']:.2f}</td></tr>
                <tr><td>平均亏损</td><td>${perf['average_loss']:.2f}</td></tr>
                <tr><td>最大单笔盈利</td><td>${perf['largest_win']:.2f}</td></tr>
                <tr><td>最大单笔亏损</td><td>${perf['largest_loss']:.2f}</td></tr>
            </table>
        </div>

        <div class="section">
            <h2>风险指标</h2>
            <table>
                <tr><th>指标</th><th>值</th></tr>
                <tr><td>年化波动率</td><td>{risk['volatility']*100:.2f}%</td></tr>
                <tr><td>夏普比率</td><td>{risk['sharpe_ratio']:.2f}</td></tr>
                <tr><td>索提诺比率</td><td>{risk['sortino_ratio']:.2f}</td></tr>
                <tr><td>卡玛比率</td><td>{risk['calmar_ratio']:.2f}</td></tr>
                <tr><td>最大回撤</td><td>{risk['max_drawdown']*100:.2f}%</td></tr>
                <tr><td>最大回撤持续</td><td>{risk['max_drawdown_duration']} 天</td></tr>
                <tr><td>VaR (95%)</td><td>{risk['var_95']*100:.2f}%</td></tr>
                <tr><td>CVaR (95%)</td><td>{risk['cvar_95']*100:.2f}%</td></tr>
            </table>
        </div>

        <div class="footer">
            <p>Delta Terminal Backtest Engine | Generated at {stats['generated_at']}</p>
        </div>
    </div>

    <script>
        // 权益曲线
        const equityCtx = document.getElementById('equityChart').getContext('2d');
        new Chart(equityCtx, {{
            type: 'line',
            data: {{
                labels: {equity_data_js['labels']},
                datasets: [{{
                    label: 'Equity',
                    data: {equity_data_js['values']},
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    fill: true,
                    tension: 0.1,
                    pointRadius: 0
                }}]
            }},
            options: {{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {{
                    legend: {{ display: false }}
                }},
                scales: {{
                    x: {{ display: true }},
                    y: {{ display: true }}
                }}
            }}
        }});

        // 回撤曲线
        const ddCtx = document.getElementById('drawdownChart').getContext('2d');
        new Chart(ddCtx, {{
            type: 'line',
            data: {{
                labels: {drawdown_data_js['labels']},
                datasets: [{{
                    label: 'Drawdown',
                    data: {drawdown_data_js['values']},
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    fill: true,
                    tension: 0.1,
                    pointRadius: 0
                }}]
            }},
            options: {{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {{
                    legend: {{ display: false }}
                }},
                scales: {{
                    x: {{ display: true }},
                    y: {{ display: true }}
                }}
            }}
        }});
    </script>
</body>
</html>"""
        return html

    def _get_equity_curve_js(self) -> Dict[str, str]:
        """获取权益曲线的JS数据"""
        if PANDAS_AVAILABLE and not self.equity_curve.empty:
            labels = [str(t) for t in self.equity_curve['timestamp'].tolist()]
            values = self.equity_curve['equity'].tolist()
        elif self.equity_curve:
            labels = [str(e.get('timestamp', i)) for i, e in enumerate(self.equity_curve)]
            values = [e.get('equity', 0) for e in self.equity_curve]
        else:
            labels = []
            values = []

        # 采样以减少数据量
        if len(labels) > 100:
            step = len(labels) // 100
            labels = labels[::step]
            values = values[::step]

        return {
            'labels': json.dumps(labels),
            'values': json.dumps(values)
        }

    def _get_drawdown_js(self) -> Dict[str, str]:
        """获取回撤曲线的JS数据"""
        if PANDAS_AVAILABLE and not self.equity_curve.empty:
            equity_series = self.equity_curve['equity']
            cummax = equity_series.cummax()
            drawdown = ((equity_series - cummax) / cummax * 100).tolist()
            labels = [str(t) for t in self.equity_curve['timestamp'].tolist()]
        else:
            labels = []
            drawdown = []

        # 采样
        if len(labels) > 100:
            step = len(labels) // 100
            labels = labels[::step]
            drawdown = drawdown[::step]

        return {
            'labels': json.dumps(labels),
            'values': json.dumps(drawdown)
        }

    def generate_excel(self, output_dir: str = "./reports") -> str:
        """
        生成Excel报告

        Args:
            output_dir: 输出目录

        Returns:
            报告文件路径
        """
        if not PANDAS_AVAILABLE:
            raise ImportError("pandas is required for Excel report generation")

        try:
            import openpyxl
        except ImportError:
            raise ImportError("openpyxl is required for Excel report generation")

        output_path = Path(output_dir)
        output_path.mkdir(parents=True, exist_ok=True)

        filename = f"backtest_report_{self.backtest_id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        file_path = output_path / filename

        stats = self.get_all_statistics()

        with pd.ExcelWriter(file_path, engine='openpyxl') as writer:
            # 摘要
            summary_df = pd.DataFrame([{
                '回测ID': self.backtest_id,
                '初始资金': self.initial_capital,
                '最终权益': stats['final_equity'],
                '总收益率': f"{stats['performance']['total_return']*100:.2f}%",
                '年化收益': f"{stats['performance']['annual_return']*100:.2f}%",
                '夏普比率': f"{stats['risk']['sharpe_ratio']:.2f}",
                '最大回撤': f"{stats['risk']['max_drawdown']*100:.2f}%",
                '胜率': f"{stats['performance']['win_rate']*100:.1f}%",
            }])
            summary_df.to_excel(writer, sheet_name='摘要', index=False)

            # 权益曲线
            if not self.equity_curve.empty:
                self.equity_curve.to_excel(writer, sheet_name='权益曲线', index=False)

            # 交易记录
            if self.trades:
                trades_df = pd.DataFrame(self.trades)
                trades_df.to_excel(writer, sheet_name='交易记录', index=False)

            # 性能指标
            perf_df = pd.DataFrame([stats['performance']])
            perf_df.to_excel(writer, sheet_name='性能指标', index=False)

            # 风险指标
            risk_df = pd.DataFrame([stats['risk']])
            risk_df.to_excel(writer, sheet_name='风险指标', index=False)

        logger.info(f"Excel报告已生成: {file_path}")
        return str(file_path)

    def generate_json(self, output_dir: str = "./reports") -> str:
        """
        生成JSON报告

        Args:
            output_dir: 输出目录

        Returns:
            报告文件路径
        """
        output_path = Path(output_dir)
        output_path.mkdir(parents=True, exist_ok=True)

        filename = f"backtest_report_{self.backtest_id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
        file_path = output_path / filename

        stats = self.get_all_statistics()

        # 添加交易记录
        stats['trades'] = self.trades

        # 添加权益曲线 (采样)
        if PANDAS_AVAILABLE and not self.equity_curve.empty:
            equity_list = self.equity_curve.to_dict('records')
            if len(equity_list) > 1000:
                step = len(equity_list) // 1000
                equity_list = equity_list[::step]
            # 转换datetime为字符串
            for item in equity_list:
                if 'timestamp' in item:
                    item['timestamp'] = str(item['timestamp'])
            stats['equity_curve'] = equity_list

        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(stats, f, indent=2, ensure_ascii=False, default=str)

        logger.info(f"JSON报告已生成: {file_path}")
        return str(file_path)
