import { FastifyInstance } from 'fastify';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyPlugin = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyOptions = any;

export function registerPlugin(app: FastifyInstance) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (app as any).register.bind(app) as (plugin: AnyPlugin, opts?: AnyOptions) => Promise<void>;
}
