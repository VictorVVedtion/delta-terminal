/**
 * Spirit Service 入口
 */
import { createApp } from './app.js';
import { config } from './config/index.js';

async function main() {
  const app = await createApp();

  try {
    await app.listen({
      port: config.service.port,
      host: config.service.host,
    });

    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   👻  Spirit Service 已启动                               ║
║                                                           ║
║   HTTP:      http://${config.service.host}:${config.service.port}                    ║
║   WebSocket: ws://${config.service.host}:${config.service.port}/api/v1/spirit/ws     ║
║   Health:    http://${config.service.host}:${config.service.port}/health             ║
║                                                           ║
║   环境: ${config.service.nodeEnv.padEnd(12)}                            ║
║   Redis: ${config.redis.host}:${config.redis.port}                            ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);

  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }

  // 优雅关闭
  const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
  for (const signal of signals) {
    process.on(signal, async () => {
      app.log.info({ signal }, '收到关闭信号');
      await app.close();
      process.exit(0);
    });
  }
}

main();
