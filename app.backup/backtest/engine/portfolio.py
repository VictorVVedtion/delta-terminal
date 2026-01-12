"""
投资组合管理 - 持仓、资金、PnL计算

主要功能:
- 持仓管理 (开仓/平仓/更新)
- 资金管理 (现金/权益)
- PnL计算 (已实现/未实现)
- 组合价值追踪
"""

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Dict, List, Optional, Any
import logging

from app.backtest.engine.event_engine import FillEvent

logger = logging.getLogger(__name__)


class PositionSide(str, Enum):
    """持仓方向"""
    LONG = "long"
    SHORT = "short"
    FLAT = "flat"


@dataclass
class Position:
    """
    持仓数据类

    Attributes:
        symbol: 交易品种
        quantity: 持仓数量
        entry_price: 入场价格 (平均成本)
        current_price: 当前价格
        unrealized_pnl: 未实现盈亏
        realized_pnl: 已实现盈亏
        side: 持仓方向
    """
    symbol: str
    quantity: float
    entry_price: float
    current_price: float
    unrealized_pnl: float = 0.0
    realized_pnl: float = 0.0
    side: PositionSide = PositionSide.LONG

    def update_price(self, price: float) -> None:
        """更新当前价格并计算未实现盈亏"""
        self.current_price = price
        self.unrealized_pnl = (self.current_price - self.entry_price) * self.quantity

    @property
    def market_value(self) -> float:
        """市值"""
        return self.quantity * self.current_price

    @property
    def cost_basis(self) -> float:
        """成本"""
        return self.quantity * self.entry_price


class Portfolio:
    """
    投资组合管理器

    职责:
    1. 持仓管理 (开仓/平仓/更新)
    2. 资金管理 (现金/权益)
    3. PnL计算 (已实现/未实现)
    4. 组合价值追踪

    使用示例:
    ```python
    portfolio = Portfolio(initial_capital=100000.0)
    portfolio.update_position("BTCUSDT", 0.5, 50000.0)
    portfolio.record_equity()
    print(portfolio.get_total_equity())
    ```
    """

    def __init__(self, initial_capital: float):
        """
        初始化投资组合

        Args:
            initial_capital: 初始资金
        """
        self.initial_capital = initial_capital
        self.cash = initial_capital
        self.equity = initial_capital

        # 持仓: {symbol: Position}
        self.positions: Dict[str, Position] = {}

        # 历史权益曲线
        self.equity_curve: List[Dict[str, Any]] = []

        # 交易记录
        self.trades: List[Dict[str, Any]] = []

        # 已实现盈亏
        self.realized_pnl = 0.0

        # 统计
        self.total_commission = 0.0
        self.total_slippage = 0.0

    def update_fill(self, fill_event: FillEvent) -> None:
        """
        处理成交事件,更新持仓

        Args:
            fill_event: 成交事件
        """
        data = fill_event.data
        symbol = data['symbol']
        side = data['side']
        quantity = data['quantity']
        price = data['price']
        commission = data['commission']
        slippage = data['slippage']

        # 更新统计
        self.total_commission += commission
        self.total_slippage += slippage

        # 交易成本
        cost = quantity * price + commission + slippage

        if side == 'buy':
            # 买入
            self._update_position_buy(symbol, quantity, price)
            self.cash -= cost
        elif side == 'sell':
            # 卖出
            realized_pnl = self._update_position_sell(symbol, quantity, price)
            self.cash += (quantity * price - commission - slippage)
            self.realized_pnl += realized_pnl

        # 记录交易
        self.trades.append({
            'timestamp': fill_event.timestamp,
            'symbol': symbol,
            'side': side,
            'quantity': quantity,
            'price': price,
            'commission': commission,
            'slippage': slippage
        })

        logger.debug(
            f"持仓更新: {symbol} {side.upper()} {quantity}@{price} "
            f"| 现金: {self.cash:.2f}"
        )

    def update_position(self, symbol: str, quantity: float, price: float) -> None:
        """
        直接更新持仓 (简化接口)

        Args:
            symbol: 交易品种
            quantity: 数量变化 (正数买入,负数卖出)
            price: 成交价格
        """
        if quantity > 0:
            self._update_position_buy(symbol, quantity, price)
            self.cash -= quantity * price
        elif quantity < 0:
            realized_pnl = self._update_position_sell(symbol, abs(quantity), price)
            self.cash += abs(quantity) * price
            self.realized_pnl += realized_pnl

    def _update_position_buy(self, symbol: str, quantity: float, price: float) -> None:
        """更新买入持仓"""
        if symbol not in self.positions:
            # 新建持仓
            self.positions[symbol] = Position(
                symbol=symbol,
                quantity=quantity,
                entry_price=price,
                current_price=price,
                unrealized_pnl=0.0,
                realized_pnl=0.0,
                side=PositionSide.LONG
            )
        else:
            # 加仓 - 计算新的平均成本
            pos = self.positions[symbol]
            total_quantity = pos.quantity + quantity
            new_avg_price = (
                (pos.quantity * pos.entry_price + quantity * price) / total_quantity
            )
            pos.quantity = total_quantity
            pos.entry_price = new_avg_price
            pos.current_price = price

    def _update_position_sell(self, symbol: str, quantity: float, price: float) -> float:
        """
        更新卖出持仓

        Returns:
            realized_pnl: 已实现盈亏
        """
        if symbol not in self.positions:
            logger.warning(f"卖出失败: {symbol} 无持仓")
            return 0.0

        pos = self.positions[symbol]
        if quantity > pos.quantity:
            logger.warning(f"卖出数量 {quantity} 超过持仓 {pos.quantity}")
            quantity = pos.quantity

        # 计算已实现盈亏
        realized_pnl = (price - pos.entry_price) * quantity

        # 更新持仓
        pos.quantity -= quantity
        pos.current_price = price
        pos.realized_pnl += realized_pnl

        # 清空持仓
        if pos.quantity <= 0:
            del self.positions[symbol]

        return realized_pnl

    def close_position(self, symbol: str, price: float) -> float:
        """
        平仓

        Args:
            symbol: 交易品种
            price: 平仓价格

        Returns:
            realized_pnl: 已实现盈亏
        """
        if symbol not in self.positions:
            logger.warning(f"平仓失败: {symbol} 无持仓")
            return 0.0

        pos = self.positions[symbol]
        return self._update_position_sell(symbol, pos.quantity, price)

    def update_market_value(self, current_prices: Dict[str, float]) -> None:
        """
        更新持仓市值与未实现盈亏

        Args:
            current_prices: {symbol: current_price}
        """
        total_unrealized_pnl = 0.0

        for symbol, pos in self.positions.items():
            if symbol in current_prices:
                pos.update_price(current_prices[symbol])
                total_unrealized_pnl += pos.unrealized_pnl

        # 计算总权益
        position_value = sum(
            pos.quantity * pos.current_price
            for pos in self.positions.values()
        )
        self.equity = self.cash + position_value

    def get_total_equity(self) -> float:
        """获取组合总权益"""
        position_value = sum(
            pos.quantity * pos.current_price
            for pos in self.positions.values()
        )
        return self.cash + position_value

    def record_equity(self, timestamp: Optional[datetime] = None) -> None:
        """记录权益曲线"""
        if timestamp is None:
            timestamp = datetime.now()

        self.equity_curve.append({
            'timestamp': timestamp,
            'equity': self.get_total_equity(),
            'cash': self.cash,
            'unrealized_pnl': sum(pos.unrealized_pnl for pos in self.positions.values()),
            'realized_pnl': self.realized_pnl
        })

    def get_position(self, symbol: str) -> Optional[Position]:
        """获取指定品种持仓"""
        return self.positions.get(symbol)

    def has_position(self, symbol: str) -> bool:
        """是否持有该品种"""
        return symbol in self.positions

    def get_available_cash(self) -> float:
        """获取可用资金"""
        return self.cash

    def get_position_value(self, symbol: str) -> float:
        """获取持仓市值"""
        pos = self.positions.get(symbol)
        if pos:
            return pos.quantity * pos.current_price
        return 0.0

    def get_equity_curve_df(self):
        """获取权益曲线DataFrame"""
        try:
            import pandas as pd
            if not self.equity_curve:
                return pd.DataFrame()
            return pd.DataFrame(self.equity_curve)
        except ImportError:
            logger.warning("pandas未安装, 返回原始数据")
            return self.equity_curve

    def get_summary(self) -> Dict[str, Any]:
        """获取组合摘要"""
        total_value = self.get_total_equity()
        total_return = (total_value - self.initial_capital) / self.initial_capital

        return {
            'initial_capital': self.initial_capital,
            'cash': self.cash,
            'equity': self.equity,
            'total_value': total_value,
            'total_return': total_return,
            'total_return_pct': total_return * 100,
            'realized_pnl': self.realized_pnl,
            'unrealized_pnl': sum(pos.unrealized_pnl for pos in self.positions.values()),
            'total_commission': self.total_commission,
            'total_slippage': self.total_slippage,
            'positions_count': len(self.positions),
            'total_trades': len(self.trades),
            'positions': [
                {
                    'symbol': pos.symbol,
                    'quantity': pos.quantity,
                    'entry_price': pos.entry_price,
                    'current_price': pos.current_price,
                    'value': pos.quantity * pos.current_price,
                    'pnl': pos.unrealized_pnl
                }
                for pos in self.positions.values()
            ]
        }

    def reset(self) -> None:
        """重置组合"""
        self.cash = self.initial_capital
        self.equity = self.initial_capital
        self.positions.clear()
        self.equity_curve.clear()
        self.trades.clear()
        self.realized_pnl = 0.0
        self.total_commission = 0.0
        self.total_slippage = 0.0
        logger.info("投资组合已重置")
