"""回测引擎配置管理

从 app.config.settings 继承基础配置，定义回测特定的配置项
"""

from pydantic_settings import BaseSettings, SettingsConfigDict

# 从主应用导入基础配置


class BacktestSettings(BaseSettings):
    """回测引擎专用配置"""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        env_prefix="BACKTEST_",  # 使用 BACKTEST_ 前缀的环境变量
        extra="ignore",  # 忽略 .env 中未定义的字段
    )

    # 回测引擎配置
    default_initial_capital: float = 100000.0
    default_commission: float = 0.001  # 0.1%
    default_slippage: float = 0.0005  # 0.05%
    max_concurrent_backtests: int = 4
    backtest_timeout_seconds: int = 300

    # 数据存储配置
    data_cache_ttl: int = 3600  # 1小时
    max_data_points: int = 1000000

    # 性能优化配置
    enable_numba: bool = True
    parallel_processing: bool = True
    chunk_size: int = 10000

    # 报告配置
    report_output_dir: str = "./reports"
    enable_html_report: bool = True
    enable_pdf_report: bool = False
    enable_excel_report: bool = True

    # 日志配置
    log_level: str = "INFO"


# 回测配置实例
backtest_settings = BacktestSettings()

# 为了兼容性，也导出 settings 别名
settings = backtest_settings
