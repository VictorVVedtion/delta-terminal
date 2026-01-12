"""数据处理器 - 管理历史数据加载与迭代"""

import logging
from datetime import datetime
from typing import Dict, List, Optional

import numpy as np
import pandas as pd

try:
    import ccxt

    CCXT_AVAILABLE = True
except ImportError:
    CCXT_AVAILABLE = False

try:
    from app.backtest.adapters.timescale import TimescaleAdapter

    TIMESCALE_AVAILABLE = True
except ImportError:
    TIMESCALE_AVAILABLE = False

from app.backtest.engine.event_engine import EventEngine, MarketEvent

logger = logging.getLogger(__name__)


class DataHandler:
    """
    数据处理器

    职责:
    1. 加载历史OHLCV数据
    2. 按时间顺序迭代数据
    3. 生成MarketEvent事件
    4. 提供数据查询接口
    """

    def __init__(
        self,
        symbols: List[str],
        start_date: datetime,
        end_date: datetime,
        event_engine: EventEngine,
    ):
        self.symbols = symbols
        self.start_date = start_date
        self.end_date = end_date
        self.event_engine = event_engine

        # 数据存储: {symbol: DataFrame}
        self.data: Dict[str, pd.DataFrame] = {}

        # 当前数据索引
        self.current_index: Dict[str, int] = {symbol: 0 for symbol in symbols}

        # 最新数据缓存
        self.latest_data: Dict[str, Dict[str, float]] = {}

        self._is_loaded = False

    def load_data(
        self, data_source: str = "tradecat", exchange: str = "binance"
    ) -> None:
        """
        加载历史数据

        Args:
            data_source: 数据源 ("tradecat", "okx", "mock", "timescaledb", "csv")
            exchange: 交易所名称 (用于 tradecat 数据源)
        """
        logger.info(f"开始加载数据 | 品种: {self.symbols} | 数据源: {data_source}")

        if data_source == "tradecat":
            self._load_from_tradecat(exchange)
        elif data_source == "okx":
            self._load_from_okx()
        elif data_source == "mock":
            self._load_mock_data()
        elif data_source == "timescaledb":
            self._load_from_timescaledb()
        elif data_source == "csv":
            self._load_from_csv()
        else:
            raise ValueError(f"不支持的数据源: {data_source}")

        self._is_loaded = True
        logger.info(
            f"数据加载完成 | 总记录数: {sum(len(df) for df in self.data.values())}"
        )

    def _load_from_tradecat(self, exchange: str = "binance") -> None:
        """
        从 Tradecat TimescaleDB 加载历史 K 线数据

        优势:
        - 本地数据库查询，速度快
        - 数据已经过清洗和补齐
        - 支持 615+ 交易对
        - 支持多周期 (1m, 5m, 15m, 1h, 4h, 1d)

        Args:
            exchange: 交易所名称，默认 "binance"
        """
        if not TIMESCALE_AVAILABLE:
            logger.warning("TimescaleDB 适配器不可用，回退到 OKX 数据源")
            self._load_from_okx()
            return

        try:
            ts = TimescaleAdapter()
            logger.info("已连接 Tradecat TimescaleDB")

            for symbol in self.symbols:
                # 标准化交易对格式: BTC/USDT:USDT -> BTCUSDT
                normalized = self._normalize_symbol_for_tradecat(symbol)
                logger.info(f"从 Tradecat 加载 {normalized} ({exchange}) ...")

                # 查询数据
                df = ts.query_df(
                    exchange=exchange,
                    symbol=normalized,
                    interval="1m",  # 默认使用 1 分钟数据
                    start=self.start_date,
                    end=self.end_date,
                    limit=500000,  # 最多 50 万条
                )

                if df.empty:
                    logger.warning(f"Tradecat 无 {normalized} 数据，尝试 OKX")
                    self._load_okx_symbol(symbol)
                    continue

                # 重采样到 1h (回测引擎默认用 1h)
                df = self._resample_to_hourly(df)
                df["symbol"] = symbol  # 保持原始 symbol 格式

                self.data[symbol] = df
                logger.info(f"Tradecat 数据加载完成: {symbol} | 记录数: {len(df)}")

            ts.close()

        except Exception as e:
            logger.error(f"Tradecat 数据加载失败: {e}，回退到 OKX")
            self._load_from_okx()

    def _normalize_symbol_for_tradecat(self, symbol: str) -> str:
        """
        标准化交易对格式为 Tradecat 格式

        输入: BTC/USDT:USDT, BTCUSDT, BTC/USDT
        输出: BTCUSDT
        """
        s = symbol.upper()
        s = s.replace("/", "").replace(":", "").replace("-", "")
        # 去掉重复的 USDT (如 BTCUSDTUSDT -> BTCUSDT)
        if s.endswith("USDTUSDT"):
            s = s[:-4]
        return s

    def _resample_to_hourly(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        将 1 分钟数据重采样到 1 小时

        Args:
            df: 包含 timestamp, open, high, low, close, volume 的 DataFrame

        Returns:
            重采样后的 DataFrame
        """
        if df.empty:
            return df

        df = df.set_index("timestamp")

        resampled = (
            df.resample("1h")
            .agg(
                {
                    "open": "first",
                    "high": "max",
                    "low": "min",
                    "close": "last",
                    "volume": "sum",
                }
            )
            .dropna()
        )

        resampled = resampled.reset_index()
        resampled["symbol"] = df["symbol"].iloc[0] if "symbol" in df.columns else ""

        return resampled

    def _load_okx_symbol(self, symbol: str) -> None:
        """加载单个 OKX 交易对数据"""
        if not CCXT_AVAILABLE:
            self._load_mock_symbol(symbol)
            return

        try:
            exchange = ccxt.okx({"enableRateLimit": True})
            ccxt_symbol = self._normalize_symbol(symbol)

            all_ohlcv = []
            since = int(self.start_date.timestamp() * 1000)
            end_ts = int(self.end_date.timestamp() * 1000)

            while since < end_ts:
                ohlcv = exchange.fetch_ohlcv(ccxt_symbol, "1h", since=since, limit=1000)
                if not ohlcv:
                    break
                all_ohlcv.extend(ohlcv)
                since = ohlcv[-1][0] + 3600000

            if all_ohlcv:
                df = pd.DataFrame(
                    all_ohlcv,
                    columns=["timestamp", "open", "high", "low", "close", "volume"],
                )
                df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms")
                df["symbol"] = symbol
                df = df[
                    (df["timestamp"] >= self.start_date)
                    & (df["timestamp"] <= self.end_date)
                ]
                self.data[symbol] = df.reset_index(drop=True)
            else:
                self._load_mock_symbol(symbol)

        except Exception as e:
            logger.warning(f"OKX {symbol} 加载失败: {e}，使用模拟数据")
            self._load_mock_symbol(symbol)

    def _load_from_okx(self) -> None:
        """从 OKX 加载真实历史 K 线数据"""
        if not CCXT_AVAILABLE:
            logger.warning("CCXT 未安装，回退到模拟数据")
            self._load_mock_data()
            return

        try:
            exchange = ccxt.okx(
                {
                    "enableRateLimit": True,
                }
            )

            for symbol in self.symbols:
                logger.info(f"从 OKX 加载 {symbol} 历史数据...")

                # 标准化交易对格式 (BTCUSDT -> BTC/USDT)
                ccxt_symbol = self._normalize_symbol(symbol)

                # 计算需要的 K 线数量
                hours = int((self.end_date - self.start_date).total_seconds() / 3600)
                limit = min(hours, 1000)  # OKX 单次最多返回 1000 条

                all_ohlcv = []
                since = int(self.start_date.timestamp() * 1000)
                end_ts = int(self.end_date.timestamp() * 1000)

                # 分批获取数据
                while since < end_ts:
                    try:
                        ohlcv = exchange.fetch_ohlcv(
                            ccxt_symbol,
                            timeframe="1h",
                            since=since,
                            limit=limit,
                        )
                        if not ohlcv:
                            break

                        all_ohlcv.extend(ohlcv)
                        since = ohlcv[-1][0] + 3600000  # 下一小时

                        # 避免请求过快
                        if len(all_ohlcv) % 500 == 0:
                            logger.debug(f"已加载 {len(all_ohlcv)} 条 {symbol} 数据")

                    except Exception as e:
                        logger.warning(f"获取 {symbol} 数据失败: {e}")
                        break

                if all_ohlcv:
                    df = pd.DataFrame(
                        all_ohlcv,
                        columns=["timestamp", "open", "high", "low", "close", "volume"],
                    )
                    df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms")
                    df["symbol"] = symbol
                    df = df.sort_values("timestamp").reset_index(drop=True)

                    # 过滤时间范围
                    df = df[
                        (df["timestamp"] >= self.start_date)
                        & (df["timestamp"] <= self.end_date)
                    ]

                    self.data[symbol] = df
                    logger.info(f"OKX 数据加载完成: {symbol} | 记录数: {len(df)}")
                else:
                    logger.warning(f"无法获取 {symbol} 数据，使用模拟数据")
                    self._load_mock_symbol(symbol)

        except Exception as e:
            logger.error(f"OKX 数据加载失败: {e}，回退到模拟数据")
            self._load_mock_data()

    def _normalize_symbol(self, symbol: str) -> str:
        """标准化交易对格式 (BTCUSDT -> BTC/USDT)"""
        symbol = symbol.upper()
        if "/" in symbol:
            return symbol
        # 常见稳定币后缀
        for quote in ["USDT", "USDC", "BUSD", "USD"]:
            if symbol.endswith(quote):
                return f"{symbol[: -len(quote)]}/{quote}"
        return f"{symbol}/USDT"

    def _load_mock_symbol(self, symbol: str) -> None:
        """为单个品种生成模拟数据"""
        dates = pd.date_range(start=self.start_date, end=self.end_date, freq="1h")
        n = len(dates)

        np.random.seed(hash(symbol) % 2**32)
        base_price = 100.0
        returns = np.random.normal(0.0001, 0.02, n)
        prices = base_price * np.exp(np.cumsum(returns))

        df = pd.DataFrame(
            {
                "timestamp": dates,
                "symbol": symbol,
                "open": prices * (1 + np.random.uniform(-0.005, 0.005, n)),
                "high": prices * (1 + np.random.uniform(0.001, 0.01, n)),
                "low": prices * (1 + np.random.uniform(-0.01, -0.001, n)),
                "close": prices,
                "volume": np.random.uniform(1000, 10000, n),
            }
        )

        df = df.sort_values("timestamp").reset_index(drop=True)
        self.data[symbol] = df

    def _load_mock_data(self) -> None:
        """生成模拟数据 (用于测试)"""
        for symbol in self.symbols:
            dates = pd.date_range(start=self.start_date, end=self.end_date, freq="1h")
            n = len(dates)

            # 生成随机价格数据
            np.random.seed(hash(symbol) % 2**32)
            base_price = 100.0
            returns = np.random.normal(0.0001, 0.02, n)
            prices = base_price * np.exp(np.cumsum(returns))

            df = pd.DataFrame(
                {
                    "timestamp": dates,
                    "symbol": symbol,
                    "open": prices * (1 + np.random.uniform(-0.005, 0.005, n)),
                    "high": prices * (1 + np.random.uniform(0.001, 0.01, n)),
                    "low": prices * (1 + np.random.uniform(-0.01, -0.001, n)),
                    "close": prices,
                    "volume": np.random.uniform(1000, 10000, n),
                }
            )

            df = df.sort_values("timestamp").reset_index(drop=True)
            self.data[symbol] = df

            logger.debug(f"生成模拟数据: {symbol} | 记录数: {len(df)}")

    def _load_from_timescaledb(self) -> None:
        """从TimescaleDB加载数据"""
        # TODO: 实现数据库连接与查询
        logger.warning("TimescaleDB加载未实现,使用模拟数据")
        self._load_mock_data()

    def _load_from_csv(self) -> None:
        """从CSV文件加载数据"""
        # TODO: 实现CSV加载
        logger.warning("CSV加载未实现,使用模拟数据")
        self._load_mock_data()

    def get_latest_data(self, symbol: str, n: int = 1) -> Optional[pd.DataFrame]:
        """
        获取最新N条数据

        Args:
            symbol: 交易品种
            n: 数据条数

        Returns:
            DataFrame或None
        """
        if symbol not in self.data:
            return None

        idx = self.current_index[symbol]
        if idx == 0:
            return None

        start_idx = max(0, idx - n)
        return self.data[symbol].iloc[start_idx:idx].copy()

    def get_current_price(self, symbol: str) -> Optional[float]:
        """获取当前收盘价"""
        latest = self.latest_data.get(symbol)
        return latest.get("close") if latest else None

    def continue_backtest(self) -> bool:
        """
        检查是否还有数据未处理

        Returns:
            True if more data available
        """
        if not self._is_loaded:
            return False

        for symbol in self.symbols:
            if self.current_index[symbol] < len(self.data[symbol]):
                return True
        return False

    def update_bars(self) -> None:
        """
        更新下一根K线数据,生成MarketEvent

        按时间顺序从所有品种中取出下一条数据
        """
        if not self._is_loaded:
            raise RuntimeError("数据未加载,请先调用load_data()")

        # 找到所有品种中最早的下一个时间戳
        next_timestamps = {}
        for symbol in self.symbols:
            idx = self.current_index[symbol]
            if idx < len(self.data[symbol]):
                next_timestamps[symbol] = self.data[symbol].iloc[idx]["timestamp"]

        if not next_timestamps:
            logger.debug("所有数据已处理完毕")
            return

        # 找到最早的时间戳
        earliest_symbol = min(next_timestamps, key=next_timestamps.get)
        earliest_time = next_timestamps[earliest_symbol]

        # 处理该时间戳的所有品种数据
        market_data = {}
        for symbol in self.symbols:
            idx = self.current_index[symbol]
            if idx < len(self.data[symbol]):
                row = self.data[symbol].iloc[idx]
                if row["timestamp"] == earliest_time:
                    bar_data = {
                        "timestamp": row["timestamp"],
                        "open": row["open"],
                        "high": row["high"],
                        "low": row["low"],
                        "close": row["close"],
                        "volume": row["volume"],
                    }
                    market_data[symbol] = bar_data
                    self.latest_data[symbol] = bar_data
                    self.current_index[symbol] += 1

        # 生成MarketEvent
        if market_data:
            event = MarketEvent(timestamp=earliest_time, market_data=market_data)
            self.event_engine.put_event(event)

    def get_all_timestamps(self) -> List[datetime]:
        """获取所有唯一时间戳(已排序)"""
        all_timestamps = set()
        for df in self.data.values():
            all_timestamps.update(df["timestamp"].tolist())
        return sorted(list(all_timestamps))

    def reset(self) -> None:
        """重置数据索引"""
        self.current_index = {symbol: 0 for symbol in self.symbols}
        self.latest_data.clear()
        logger.info("数据处理器已重置")

    def get_stats(self) -> Dict[str, any]:
        """获取统计信息"""
        return {
            "symbols": self.symbols,
            "start_date": self.start_date.isoformat(),
            "end_date": self.end_date.isoformat(),
            "is_loaded": self._is_loaded,
            "data_points": {symbol: len(df) for symbol, df in self.data.items()},
            "current_progress": {
                symbol: f"{idx}/{len(self.data[symbol])}"
                for symbol, idx in self.current_index.items()
            },
        }
