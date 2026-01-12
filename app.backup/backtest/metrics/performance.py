"""
性能指标计算

主要功能:
- 收益指标: 总收益率、年化收益、累计收益
- 交易统计: 胜率、盈亏比、平均盈亏
"""

from typing import List, Dict, Any, Optional, Union
import logging

try:
    import pandas as pd
    import numpy as np
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False

logger = logging.getLogger(__name__)


def calculate_returns(equity_curve: List[float]) -> Dict[str, float]:
    """
    计算收益指标

    Args:
        equity_curve: 权益曲线列表

    Returns:
        包含各项收益指标的字典
    """
    if not equity_curve or len(equity_curve) < 2:
        return {
            'total_return': 0.0,
            'total_return_pct': 0.0,
            'average_daily_return': 0.0,
        }

    initial = equity_curve[0]
    final = equity_curve[-1]

    if initial == 0:
        return {
            'total_return': 0.0,
            'total_return_pct': 0.0,
            'average_daily_return': 0.0,
        }

    total_return = (final - initial) / initial

    # 计算日收益率
    if PANDAS_AVAILABLE:
        equity_series = pd.Series(equity_curve)
        daily_returns = equity_series.pct_change().dropna()
        avg_daily_return = daily_returns.mean() if len(daily_returns) > 0 else 0.0
    else:
        daily_returns = [(equity_curve[i] - equity_curve[i-1]) / equity_curve[i-1]
                         for i in range(1, len(equity_curve)) if equity_curve[i-1] != 0]
        avg_daily_return = sum(daily_returns) / len(daily_returns) if daily_returns else 0.0

    return {
        'total_return': total_return,
        'total_return_pct': total_return * 100,
        'average_daily_return': avg_daily_return,
    }


def calculate_sharpe_ratio(
    returns: List[float],
    risk_free_rate: float = 0.0,
    periods_per_year: int = 252
) -> float:
    """
    计算夏普比率

    Sharpe Ratio = (年化收益 - 无风险利率) / 年化波动率

    Args:
        returns: 收益率序列
        risk_free_rate: 年化无风险利率
        periods_per_year: 每年周期数 (日数据=252, 小时数据=252*24)

    Returns:
        夏普比率
    """
    if not returns or len(returns) < 2:
        return 0.0

    if PANDAS_AVAILABLE:
        returns_series = pd.Series(returns)
        mean_return = returns_series.mean()
        std_return = returns_series.std()
    else:
        mean_return = sum(returns) / len(returns)
        variance = sum((r - mean_return) ** 2 for r in returns) / len(returns)
        std_return = variance ** 0.5

    if std_return == 0:
        return 0.0

    # 年化
    annual_return = mean_return * periods_per_year
    annual_std = std_return * (periods_per_year ** 0.5)

    sharpe = (annual_return - risk_free_rate) / annual_std
    return float(sharpe)


def calculate_sortino_ratio(
    returns: List[float],
    risk_free_rate: float = 0.0,
    target_return: float = 0.0,
    periods_per_year: int = 252
) -> float:
    """
    计算索提诺比率

    Sortino Ratio = (年化收益 - 目标收益) / 下行波动率

    Args:
        returns: 收益率序列
        risk_free_rate: 年化无风险利率
        target_return: 目标收益率
        periods_per_year: 每年周期数

    Returns:
        索提诺比率
    """
    if not returns or len(returns) < 2:
        return 0.0

    if PANDAS_AVAILABLE:
        returns_series = pd.Series(returns)
        mean_return = returns_series.mean()

        # 下行收益
        downside_returns = returns_series[returns_series < target_return]
        if len(downside_returns) == 0:
            return 0.0
        downside_std = downside_returns.std()
    else:
        mean_return = sum(returns) / len(returns)
        downside_returns = [r for r in returns if r < target_return]
        if not downside_returns:
            return 0.0
        downside_mean = sum(downside_returns) / len(downside_returns)
        downside_variance = sum((r - downside_mean) ** 2 for r in downside_returns) / len(downside_returns)
        downside_std = downside_variance ** 0.5

    if downside_std == 0:
        return 0.0

    # 年化
    annual_return = mean_return * periods_per_year
    annual_downside_std = downside_std * (periods_per_year ** 0.5)

    sortino = (annual_return - target_return) / annual_downside_std
    return float(sortino)


def calculate_max_drawdown(equity_curve: List[float]) -> tuple:
    """
    计算最大回撤

    Args:
        equity_curve: 权益曲线列表

    Returns:
        (最大回撤比例, 峰值索引, 谷底索引)
    """
    if not equity_curve or len(equity_curve) < 2:
        return (0.0, 0, 0)

    if PANDAS_AVAILABLE:
        equity_series = pd.Series(equity_curve)
        cummax = equity_series.cummax()
        drawdown = (equity_series - cummax) / cummax
        max_dd = drawdown.min()
        trough_idx = int(drawdown.idxmin())

        # 找到峰值索引
        peak_idx = int(cummax[:trough_idx + 1].idxmax()) if trough_idx > 0 else 0
    else:
        max_dd = 0.0
        peak_idx = 0
        trough_idx = 0
        running_max = equity_curve[0]

        for i, value in enumerate(equity_curve):
            if value > running_max:
                running_max = value
                peak_idx = i

            if running_max > 0:
                dd = (value - running_max) / running_max
                if dd < max_dd:
                    max_dd = dd
                    trough_idx = i

    return (float(max_dd), peak_idx, trough_idx)


def calculate_win_rate(trades: List[Dict[str, Any]]) -> float:
    """
    计算胜率

    Args:
        trades: 交易记录列表

    Returns:
        胜率 (0-1)
    """
    if not trades:
        return 0.0

    # 计算每笔交易的盈亏
    pnls = _calculate_trade_pnls(trades)
    if not pnls:
        return 0.0

    wins = sum(1 for pnl in pnls if pnl > 0)
    return wins / len(pnls)


def calculate_profit_factor(trades: List[Dict[str, Any]]) -> float:
    """
    计算盈亏比 (总盈利/总亏损)

    Args:
        trades: 交易记录列表

    Returns:
        盈亏比
    """
    if not trades:
        return 0.0

    pnls = _calculate_trade_pnls(trades)
    if not pnls:
        return 0.0

    total_profit = sum(pnl for pnl in pnls if pnl > 0)
    total_loss = abs(sum(pnl for pnl in pnls if pnl < 0))

    if total_loss == 0:
        return float('inf') if total_profit > 0 else 0.0

    return total_profit / total_loss


def _calculate_trade_pnls(trades: List[Dict[str, Any]]) -> List[float]:
    """
    计算每笔交易的盈亏

    简化处理: 将买卖配对计算盈亏
    """
    if not trades:
        return []

    # 按品种分组
    trades_by_symbol: Dict[str, List[Dict]] = {}
    for trade in trades:
        symbol = trade.get('symbol', 'unknown')
        if symbol not in trades_by_symbol:
            trades_by_symbol[symbol] = []
        trades_by_symbol[symbol].append(trade)

    pnls = []
    for symbol, symbol_trades in trades_by_symbol.items():
        # 按时间排序
        symbol_trades = sorted(symbol_trades, key=lambda x: x.get('timestamp', 0))

        # 配对买卖
        position = 0.0
        avg_price = 0.0

        for trade in symbol_trades:
            side = trade.get('side', '')
            quantity = trade.get('quantity', 0.0)
            price = trade.get('price', 0.0)
            commission = trade.get('commission', 0.0)
            slippage = trade.get('slippage', 0.0)

            if side == 'buy':
                # 买入
                new_position = position + quantity
                if new_position != 0:
                    avg_price = (
                        (position * avg_price + quantity * price) / new_position
                    )
                position = new_position

            elif side == 'sell':
                # 卖出 - 计算盈亏
                if position > 0:
                    pnl = (price - avg_price) * quantity
                    pnl -= commission + slippage
                    pnls.append(pnl)

                position -= quantity
                if position <= 0:
                    position = 0.0
                    avg_price = 0.0

    return pnls


class PerformanceCalculator:
    """
    性能指标计算器

    计算收益、交易相关指标

    使用示例:
    ```python
    calculator = PerformanceCalculator(
        equity_curve=pd.DataFrame(...),
        trades=[...],
        initial_capital=100000.0
    )
    stats = calculator.get_statistics()
    ```
    """

    def __init__(
        self,
        equity_curve: Union[pd.DataFrame, List[Dict[str, Any]]],
        trades: List[Dict[str, Any]],
        initial_capital: float
    ):
        """
        Args:
            equity_curve: 权益曲线 DataFrame 或字典列表
            trades: 交易记录列表
            initial_capital: 初始资金
        """
        self.trades = trades
        self.initial_capital = initial_capital

        # 处理权益曲线
        if PANDAS_AVAILABLE:
            if isinstance(equity_curve, pd.DataFrame):
                self.equity_curve = equity_curve
            else:
                self.equity_curve = pd.DataFrame(equity_curve) if equity_curve else pd.DataFrame()

            # 预处理
            if not self.equity_curve.empty:
                if 'timestamp' in self.equity_curve.columns:
                    self.equity_curve = self.equity_curve.sort_values('timestamp').reset_index(drop=True)
                self.returns = self._calculate_returns()
            else:
                self.returns = pd.Series(dtype=float)
        else:
            self.equity_curve = equity_curve if equity_curve else []
            self.returns = []

    def _calculate_returns(self) -> pd.Series:
        """计算收益率序列"""
        if not PANDAS_AVAILABLE:
            return []

        if len(self.equity_curve) < 2:
            return pd.Series(dtype=float)

        equity_series = self.equity_curve['equity']
        returns = equity_series.pct_change().dropna()
        return returns

    # ========== 收益指标 ==========

    def total_return(self) -> float:
        """总收益率"""
        if PANDAS_AVAILABLE:
            if self.equity_curve.empty:
                return 0.0
            final_equity = self.equity_curve['equity'].iloc[-1]
        else:
            if not self.equity_curve:
                return 0.0
            final_equity = self.equity_curve[-1].get('equity', self.initial_capital)

        return (final_equity - self.initial_capital) / self.initial_capital

    def cumulative_return(self) -> float:
        """累计收益率 (同total_return)"""
        return self.total_return()

    def annual_return(self) -> float:
        """年化收益率"""
        if PANDAS_AVAILABLE:
            if self.equity_curve.empty or len(self.equity_curve) < 2:
                return 0.0

            # 计算交易天数
            start_date = self.equity_curve['timestamp'].iloc[0]
            end_date = self.equity_curve['timestamp'].iloc[-1]
            days = (end_date - start_date).days
        else:
            if not self.equity_curve or len(self.equity_curve) < 2:
                return 0.0
            days = len(self.equity_curve)  # 简化处理

        if days == 0:
            return 0.0

        total_ret = self.total_return()
        years = days / 365.25

        if years == 0:
            return 0.0

        # 年化公式: (1 + total_return) ^ (1/years) - 1
        if total_ret <= -1:
            return -1.0  # 全部亏损

        annual_ret = (1 + total_ret) ** (1 / years) - 1
        return annual_ret

    # ========== 交易指标 ==========

    def total_trades(self) -> int:
        """总交易数"""
        return len(self.trades)

    def win_rate(self) -> float:
        """胜率"""
        return calculate_win_rate(self.trades)

    def profit_factor(self) -> float:
        """盈亏比"""
        return calculate_profit_factor(self.trades)

    def average_win(self) -> float:
        """平均盈利"""
        pnls = _calculate_trade_pnls(self.trades)
        wins = [pnl for pnl in pnls if pnl > 0]
        if PANDAS_AVAILABLE:
            return float(np.mean(wins)) if wins else 0.0
        return sum(wins) / len(wins) if wins else 0.0

    def average_loss(self) -> float:
        """平均亏损"""
        pnls = _calculate_trade_pnls(self.trades)
        losses = [pnl for pnl in pnls if pnl < 0]
        if PANDAS_AVAILABLE:
            return float(np.mean(losses)) if losses else 0.0
        return sum(losses) / len(losses) if losses else 0.0

    def largest_win(self) -> float:
        """最大单笔盈利"""
        pnls = _calculate_trade_pnls(self.trades)
        wins = [pnl for pnl in pnls if pnl > 0]
        return max(wins) if wins else 0.0

    def largest_loss(self) -> float:
        """最大单笔亏损"""
        pnls = _calculate_trade_pnls(self.trades)
        losses = [pnl for pnl in pnls if pnl < 0]
        return min(losses) if losses else 0.0

    def get_monthly_returns(self) -> Any:
        """获取月度收益率"""
        if not PANDAS_AVAILABLE or self.equity_curve.empty:
            return None

        df = self.equity_curve.copy()
        df['timestamp'] = pd.to_datetime(df['timestamp'])
        df = df.set_index('timestamp')

        # 按月重采样
        monthly = df['equity'].resample('M').last()
        monthly_returns = monthly.pct_change().dropna()

        return monthly_returns

    def get_statistics(self) -> Dict[str, float]:
        """获取所有统计指标"""
        return {
            'total_return': self.total_return(),
            'annual_return': self.annual_return(),
            'cumulative_return': self.cumulative_return(),
            'total_trades': self.total_trades(),
            'win_rate': self.win_rate(),
            'profit_factor': self.profit_factor(),
            'average_win': self.average_win(),
            'average_loss': self.average_loss(),
            'largest_win': self.largest_win(),
            'largest_loss': self.largest_loss()
        }
