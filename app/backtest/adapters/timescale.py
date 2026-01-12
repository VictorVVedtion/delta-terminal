"""TimescaleDB 适配器 - 用于从 Tradecat 数据库读取历史 K 线

基于 tradecat/services/data-service/src/adapters/timescale.py 简化
仅保留回测所需的查询功能
"""

from __future__ import annotations

import logging
import os
from contextlib import contextmanager
from datetime import datetime
from typing import Dict, Iterator, List, Optional

import pandas as pd

logger = logging.getLogger(__name__)

# 延迟导入，避免未安装时报错
_PSYCOPG_AVAILABLE = False
try:
    from psycopg.rows import dict_row
    from psycopg_pool import ConnectionPool

    _PSYCOPG_AVAILABLE = True
except ImportError:
    pass


class TimescaleAdapter:
    """
    TimescaleDB 查询适配器

    用于从 Tradecat 的 TimescaleDB 读取历史 K 线数据

    表结构 (market_data.candles_1m):
        exchange, symbol, bucket_ts, open, high, low, close, volume, ...
    """

    def __init__(
        self,
        db_url: Optional[str] = None,
        schema: str = "market_data",
        pool_min: int = 1,
        pool_max: int = 5,
        timeout: float = 30.0,
    ):
        """
        Args:
            db_url: PostgreSQL 连接串，默认从环境变量 TRADECAT_DB_URL 获取
            schema: 数据库 schema，默认 market_data
            pool_min: 连接池最小连接数
            pool_max: 连接池最大连接数
            timeout: 连接超时时间（秒）
        """
        if not _PSYCOPG_AVAILABLE:
            raise ImportError(
                "psycopg 未安装。请运行: pip install psycopg[binary] psycopg_pool"
            )

        self.db_url = db_url or os.getenv("TRADECAT_DB_URL")
        if not self.db_url:
            raise ValueError(
                "数据库连接串未配置。请设置环境变量 TRADECAT_DB_URL 或传入 db_url 参数"
            )

        self.schema = schema
        self._pool_min = pool_min
        self._pool_max = pool_max
        self._timeout = timeout
        self._pool: Optional[ConnectionPool] = None

    @property
    def pool(self) -> ConnectionPool:
        """延迟初始化连接池"""
        if self._pool is None:
            self._pool = ConnectionPool(
                self.db_url,
                min_size=self._pool_min,
                max_size=self._pool_max,
                timeout=self._timeout,
                max_idle=300,
                max_lifetime=3600,
            )
        return self._pool

    def close(self) -> None:
        """关闭连接池"""
        if self._pool:
            self._pool.close()
            self._pool = None

    @contextmanager
    def connection(self) -> Iterator:
        """获取数据库连接"""
        with self.pool.connection() as conn:
            yield conn

    def query(
        self,
        exchange: str,
        symbol: str,
        interval: str = "1m",
        start: Optional[datetime] = None,
        end: Optional[datetime] = None,
        limit: int = 100000,
    ) -> List[dict]:
        """
        查询 K 线数据

        Args:
            exchange: 交易所名称 (如 "binance")
            symbol: 交易对 (如 "BTCUSDT")
            interval: K 线周期 (如 "1m", "1h")
            start: 开始时间
            end: 结束时间
            limit: 最大返回条数

        Returns:
            K 线数据列表，每条包含 bucket_ts, open, high, low, close, volume
        """
        table = f"{self.schema}.candles_{self._normalize_interval(interval)}"

        conditions = ["exchange = %s", "symbol = %s"]
        params: List = [exchange, symbol.upper()]

        if start:
            conditions.append("bucket_ts >= %s")
            params.append(start)
        if end:
            conditions.append("bucket_ts <= %s")
            params.append(end)

        params.append(limit)

        sql = f"""
            SELECT bucket_ts, open, high, low, close, volume
            FROM {table}
            WHERE {" AND ".join(conditions)}
            ORDER BY bucket_ts ASC
            LIMIT %s
        """

        with self.connection() as conn:
            with conn.cursor(row_factory=dict_row) as cur:
                cur.execute(sql, params)
                return cur.fetchall()

    def query_df(
        self,
        exchange: str,
        symbol: str,
        interval: str = "1m",
        start: Optional[datetime] = None,
        end: Optional[datetime] = None,
        limit: int = 100000,
    ) -> pd.DataFrame:
        """
        查询 K 线数据并返回 DataFrame

        返回的 DataFrame 包含列: timestamp, open, high, low, close, volume, symbol
        """
        rows = self.query(exchange, symbol, interval, start, end, limit)

        if not rows:
            return pd.DataFrame(
                columns=[
                    "timestamp",
                    "open",
                    "high",
                    "low",
                    "close",
                    "volume",
                    "symbol",
                ]
            )

        df = pd.DataFrame(rows)
        df = df.rename(columns={"bucket_ts": "timestamp"})
        df["symbol"] = symbol.upper()

        # 转换数值类型
        for col in ["open", "high", "low", "close", "volume"]:
            df[col] = pd.to_numeric(df[col], errors="coerce")

        return df

    def get_symbols(self, exchange: str, interval: str = "1m") -> List[str]:
        """获取指定交易所的所有交易对"""
        table = f"{self.schema}.candles_{self._normalize_interval(interval)}"

        with self.connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT DISTINCT symbol FROM {table} WHERE exchange = %s ORDER BY symbol",
                    (exchange,),
                )
                return [r[0] for r in cur.fetchall()]

    def get_date_range(
        self, exchange: str, symbol: str, interval: str = "1m"
    ) -> Dict[str, datetime]:
        """获取指定交易对的数据时间范围"""
        table = f"{self.schema}.candles_{self._normalize_interval(interval)}"

        with self.connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT MIN(bucket_ts), MAX(bucket_ts) FROM {table} WHERE exchange = %s AND symbol = %s",
                    (exchange, symbol.upper()),
                )
                row = cur.fetchone()
                return {
                    "start": row[0] if row else None,
                    "end": row[1] if row else None,
                }

    def get_count(self, exchange: str, symbol: str, interval: str = "1m") -> int:
        """获取指定交易对的数据条数"""
        table = f"{self.schema}.candles_{self._normalize_interval(interval)}"

        with self.connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    f"SELECT COUNT(*) FROM {table} WHERE exchange = %s AND symbol = %s",
                    (exchange, symbol.upper()),
                )
                row = cur.fetchone()
                return row[0] if row else 0

    @staticmethod
    def _normalize_interval(interval: str) -> str:
        """标准化 K 线周期格式"""
        mapping = {
            "1min": "1m",
            "1minute": "1m",
            "5min": "5m",
            "5minute": "5m",
            "15min": "15m",
            "15minute": "15m",
            "30min": "30m",
            "30minute": "30m",
            "1hour": "1h",
            "60m": "1h",
            "4hour": "4h",
            "240m": "4h",
            "1day": "1d",
            "1440m": "1d",
        }
        return mapping.get(interval.lower(), interval.lower())
