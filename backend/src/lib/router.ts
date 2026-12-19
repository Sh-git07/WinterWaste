import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { handleError, HttpError, json } from './http';

export interface RouteContext {
  event: APIGatewayProxyEventV2;
  params: Record<string, string>;
  query: Record<string, string | undefined>;
}

export type RouteHandler = (ctx: RouteContext) => Promise<APIGatewayProxyStructuredResultV2>;

interface CompiledRoute {
  method: string;
  regex: RegExp;
  paramNames: string[];
  handler: RouteHandler;
}

export class Router {
  private routes: CompiledRoute[] = [];

  add(method: string, pattern: string, handler: RouteHandler): this {
    const paramNames: string[] = [];
    const regexSource =
      '^' +
      pattern
        .replace(/\/+$/, '')
        .replace(/:([A-Za-z0-9_]+)/g, (_, name: string) => {
          paramNames.push(name);
          return '([^/]+)';
        }) +
      '$';
    this.routes.push({
      method: method.toUpperCase(),
      regex: new RegExp(regexSource),
      paramNames,
      handler,
    });
    return this;
  }

  get(pattern: string, handler: RouteHandler): this {
    return this.add('GET', pattern, handler);
  }

  post(pattern: string, handler: RouteHandler): this {
    return this.add('POST', pattern, handler);
  }

  async handle(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
    try {
      const method = (event.requestContext?.http?.method || 'GET').toUpperCase();
      if (method === 'OPTIONS') {
        return json(204, {});
      }

      const rawPath = (event.rawPath || event.requestContext?.http?.path || '/').replace(/\/+$/, '') || '/';

      for (const route of this.routes) {
        if (route.method !== method) continue;
        const match = route.regex.exec(rawPath);
        if (!match) continue;
        const params: Record<string, string> = {};
        route.paramNames.forEach((name, idx) => {
          params[name] = decodeURIComponent(match[idx + 1]);
        });
        return await route.handler({
          event,
          params,
          query: event.queryStringParameters ?? {},
        });
      }

      throw new HttpError(404, `Route not found: ${method} ${rawPath}`, 'NOT_FOUND');
    } catch (err) {
      return handleError(err);
    }
  }
}
