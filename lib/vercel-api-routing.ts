export type VercelApiHandler = (
  request: Request,
) => Response | Promise<Response>;

export type VercelApiRoute = ReadonlyMap<string, VercelApiHandler>;
export type VercelApiRoutes = ReadonlyMap<string, VercelApiRoute>;

function requestApiPath(request: Request) {
  return new URL(request.url).pathname;
}

export function dispatchVercelApiRequest(
  routes: VercelApiRoutes,
  request: Request,
) {
  const route = routes.get(requestApiPath(request));
  if (!route) {
    return Response.json(
      { error: { code: "not_found", message: "APIが見つかりません。" } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const handler = route.get(request.method);
  if (!handler) {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: {
        Allow: [...route.keys()].join(", "),
        "Cache-Control": "no-store",
      },
    });
  }

  return handler(request);
}
