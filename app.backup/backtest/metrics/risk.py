"""
风险指标计算

主要功能:
- 波动率指标: 年化波动率、下行波动率
- 风险调整收益: 夏普比率、索提诺比率、卡玛比率
- 回撤指标: 最大回撤、回撤持续时间
- VaR/CVaR: 风险价值、条件风险价值
"""

from typing import Dict, List, Any, Optional, Union
import logging

try:
    import pandas as pd
    import numpy as np
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False

logger = logging.getLogger(__name__)


def calculate_volatility(
    returns: List[float],
    annualized: bool = True,
    periods_per_year: int = 252
) -> float:
    """
    计算波动率 (标准差)

    Args:
        returns: 收益率序列
        annualized: 是否年化
        periods_per_year: 每年周期数

    Returns:
        波动率
    """
    if not returns or len(returns) < 2:
        return 0.0

    if PANDAS_AVAILABLE:
        vol = pd.Series(returns).std()
    else:
        mean = sum(returns) / len(returns)
        variance = sum((r - mean) ** 2 for r in returns) / len(returns)
        vol = variance ** 0.5

    if annualized:
        vol = vol * (periods_per_year ** 0.5)

    return float(vol)


def calculate_var(
    returns: List[float],
    confidence: float = 0.95
) -> float:
    """
    计算VaR (Value at Risk)

    Args:
        returns: 收益率序列
        confidence: 置信水平 (0.95 = 95%)

    Returns:
        VaR值 (负数表示损失)
    """
    if not returns or len(returns) < 2:
        return 0.0

    if PANDAS_AVAILABLE:
        var = pd.Series(returns).quantile(1 - confidence)
    else:
        sorted_returns = sorted(returns)
        idx = int((1 - confidence) * len(sorted_returns))
        var = sorted_returns[idx]

    return float(var)


def calculate_cvar(
    returns: List[float],
    confidence: float = 0.95
) -> float:
    """
    计算CVaR (Conditional VaR) / Expected Shortfall

    超过VaR的平均损失

    Args:
        returns: 收益率序列
        confidence: 置信水平

    Returns:
        CVaR值
    """
    if not returns or len(returns) < 2:
        return 0.0

    var = calculate_var(returns, confidence)

    if PANDAS_AVAILABLE:
        returns_series = pd.Series(returns)
        tail_returns = returns_series[returns_series <= var]
        cvar = tail_returns.mean() if len(tail_returns) > 0 else var
    else:
        tail_returns = [r for r in returns if r <= var]
        cvar = sum(tail_returns) / len(tail_returns) if tail_returns else var

    return float(cvar)


class RiskCalculator:
    """
    风险指标计算器

    计算波动率、夏普比率、最大回撤等风险相关指标

    使用示例:
    ```python
    calculator = RiskCalculator(
        equity_curve=pd.DataFrame(...),
        risk_free_rate=0.02
    )
    stats = calculator.get_statistics()
    ```
    """

    def __init__(
        self,
        equity_curve: Union[pd.DataFrame, List[Dict[str, Any]]],
        risk_free_rate: float = 0.02
    ):
        """
        Args:
            equity_curve: 权益曲线 DataFrame 或字典列表
            risk_free_rate: 无风险利率 (默认2%)
        """
        self.risk_free_rate = risk_free_rate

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

    # ========== 波动率指标 ==========

    def volatility(self, annualized: bool = True) -> float:
        """
        波动率 (标准差)

        Args:
            annualized: 是否年化

        Returns:
            波动率
        """
        if PANDAS_AVAILABLE:
            if self.returns.empty:
                return 0.0
            vol = self.returns.std()
        else:
            if not self.returns:
                return 0.0
            mean = sum(self.returns) / len(self.returns)
            variance = sum((r - mean) ** 2 for r in self.returns) / len(self.returns)
            vol = variance ** 0.5

        if annualized:
            # 假设日数据
            vol = vol * (252 ** 0.5)

        return float(vol)

    def downside_volatility(self, target_return: float = 0.0) -> float:
        """
        下行波动率 (只计算低于目标收益的波动)

        Args:
            target_return: 目标收益率

        Returns:
            下行波动率
        """
        if PANDAS_AVAILABLE:
            if self.returns.empty:
                return 0.0
            downside_returns = self.returns[self.returns < target_return]
            if downside_returns.empty:
                return 0.0
            downside_vol = downside_returns.std()
        else:
            if not self.returns:
                return 0.0
            downside_returns = [r for r in self.returns if r < target_return]
            if not downside_returns:
                return 0.0
            mean = sum(downside_returns) / len(downside_returns)
            variance = sum((r - mean) ** 2 for r in downside_returns) / len(downside_returns)
            downside_vol = variance ** 0.5

        return float(downside_vol * (252 ** 0.5))

    # ========== 风险调整收益指标 ==========

    def sharpe_ratio(self) -> float:
        """
        夏普比率 = (年化收益 - 无风险利率) / 年化波动率

        衡量单位风险的超额收益
        """
        if PANDAS_AVAILABLE:
            if self.returns.empty:
                return 0.0
            mean_return = self.returns.mean()
        else:
            if not self.returns:
                return 0.0
            mean_return = sum(self.returns) / len(self.returns)

        annual_return = mean_return * 252
        vol = self.volatility(annualized=True)

        if vol == 0:
            return 0.0

        sharpe = (annual_return - self.risk_free_rate) / vol
        return float(sharpe)

    def sortino_ratio(self, target_return: float = 0.0) -> float:
        """
        索提诺比率 = (年化收益 - 目标收益) / 下行波动率

        类似夏普比率,但只考虑下行风险
        """
        if PANDAS_AVAILABLE:
            if self.returns.empty:
                return 0.0
            mean_return = self.returns.mean()
        else:
            if not self.returns:
                return 0.0
            mean_return = sum(self.returns) / len(self.returns)

        annual_return = mean_return * 252
        downside_vol = self.downside_volatility(target_return)

        if downside_vol == 0:
            return 0.0

        sortino = (annual_return - target_return) / downside_vol
        return float(sortino)

    def calmar_ratio(self) -> float:
        """
        卡玛比率 = 年化收益 / 最大回撤

        衡量收益与最大回撤的比率
        """
        if PANDAS_AVAILABLE:
            if self.returns.empty:
                return 0.0
            mean_return = self.returns.mean()
        else:
            if not self.returns:
                return 0.0
            mean_return = sum(self.returns) / len(self.returns)

        annual_return = mean_return * 252
        max_dd = self.max_drawdown()

        if max_dd == 0:
            return 0.0

        calmar = annual_return / abs(max_dd)
        return float(calmar)

    # ========== 回撤指标 ==========

    def max_drawdown(self) -> float:
        """
        最大回撤 (MDD)

        Returns:
            最大回撤比例 (负数)
        """
        if PANDAS_AVAILABLE:
            if self.equity_curve.empty:
                return 0.0

            equity_series = self.equity_curve['equity']
            cummax = equity_series.cummax()
            drawdown = (equity_series - cummax) / cummax
            max_dd = drawdown.min()
        else:
            if not self.equity_curve:
                return 0.0

            equity_values = [e.get('equity', 0) for e in self.equity_curve]
            max_dd = 0.0
            running_max = equity_values[0]

            for value in equity_values:
                if value > running_max:
                    running_max = value
                if running_max > 0:
                    dd = (value - running_max) / running_max
                    if dd < max_dd:
                        max_dd = dd

        return float(max_dd)

    def max_drawdown_duration(self) -> int:
        """
        最大回撤持续时间 (天数)

        Returns:
            持续天数
        """
        if PANDAS_AVAILABLE:
            if self.equity_curve.empty:
                return 0

            equity_series = self.equity_curve['equity']
            cummax = equity_series.cummax()
            drawdown = (equity_series - cummax) / cummax

            # 找到所有回撤期
            in_drawdown = drawdown < 0
            drawdown_periods = []
            start = None

            for i, is_dd in enumerate(in_drawdown):
                if is_dd and start is None:
                    start = i
                elif not is_dd and start is not None:
                    drawdown_periods.append((start, i - 1))
                    start = None

            # 最后一个回撤期
            if start is not None:
                drawdown_periods.append((start, len(in_drawdown) - 1))

            if not drawdown_periods:
                return 0

            # 计算最长回撤期
            max_duration = max(end - start + 1 for start, end in drawdown_periods)
            return max_duration
        else:
            return 0

    def drawdown_series(self) -> Any:
        """
        获取回撤序列

        Returns:
            回撤序列 (负值表示回撤)
        """
        if not PANDAS_AVAILABLE or self.equity_curve.empty:
            return None

        equity_series = self.equity_curve['equity']
        cummax = equity_series.cummax()
        drawdown = (equity_series - cummax) / cummax

        return drawdown

    # ========== 其他风险指标 ==========

    def value_at_risk(self, confidence: float = 0.95) -> float:
        """
        VaR (Value at Risk)

        Args:
            confidence: 置信水平 (0.95 = 95%)

        Returns:
            VaR值 (损失)
        """
        if PANDAS_AVAILABLE:
            if self.returns.empty:
                return 0.0
            var = self.returns.quantile(1 - confidence)
        else:
            if not self.returns:
                return 0.0
            sorted_returns = sorted(self.returns)
            idx = int((1 - confidence) * len(sorted_returns))
            var = sorted_returns[idx]

        return float(var)

    def conditional_var(self, confidence: float = 0.95) -> float:
        """
        CVaR (Conditional VaR) / Expected Shortfall

        超过VaR的平均损失

        Args:
            confidence: 置信水平

        Returns:
            CVaR值
        """
        var = self.value_at_risk(confidence)

        if PANDAS_AVAILABLE:
            if self.returns.empty:
                return 0.0
            cvar = self.returns[self.returns <= var].mean()
        else:
            if not self.returns:
                return 0.0
            tail = [r for r in self.returns if r <= var]
            cvar = sum(tail) / len(tail) if tail else var

        return float(cvar)

    def beta(self, benchmark_returns: Optional[Any] = None) -> float:
        """
        Beta系数 (相对基准的系统风险)

        Args:
            benchmark_returns: 基准收益率序列

        Returns:
            Beta值
        """
        if not PANDAS_AVAILABLE:
            return 0.0

        if benchmark_returns is None or self.returns.empty:
            return 0.0

        # 确保索引对齐
        aligned_returns, aligned_benchmark = self.returns.align(
            benchmark_returns, join='inner'
        )

        if len(aligned_returns) < 2:
            return 0.0

        # 计算协方差和方差
        covariance = aligned_returns.cov(aligned_benchmark)
        benchmark_variance = aligned_benchmark.var()

        if benchmark_variance == 0:
            return 0.0

        beta = covariance / benchmark_variance
        return float(beta)

    def alpha(
        self,
        benchmark_returns: Optional[Any] = None,
        beta: Optional[float] = None
    ) -> float:
        """
        Alpha (超额收益)

        Args:
            benchmark_returns: 基准收益率序列
            beta: Beta值 (如已计算)

        Returns:
            Alpha值
        """
        if not PANDAS_AVAILABLE:
            return 0.0

        if benchmark_returns is None or self.returns.empty:
            return 0.0

        if beta is None:
            beta = self.beta(benchmark_returns)

        # 年化收益
        portfolio_return = self.returns.mean() * 252
        benchmark_return = benchmark_returns.mean() * 252

        # Alpha = 组合收益 - (无风险利率 + Beta * (基准收益 - 无风险利率))
        alpha = portfolio_return - (
            self.risk_free_rate + beta * (benchmark_return - self.risk_free_rate)
        )

        return float(alpha)

    def get_statistics(self) -> Dict[str, float]:
        """获取所有风险指标"""
        return {
            'volatility': self.volatility(),
            'sharpe_ratio': self.sharpe_ratio(),
            'sortino_ratio': self.sortino_ratio(),
            'calmar_ratio': self.calmar_ratio(),
            'max_drawdown': self.max_drawdown(),
            'max_drawdown_duration': self.max_drawdown_duration(),
            'var_95': self.value_at_risk(0.95),
            'cvar_95': self.conditional_var(0.95)
        }
