import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const backendOrigin = (process.env.BACKEND_ORIGIN || "http://127.0.0.1:8000").replace(/\/$/, "");
  const query = req.nextUrl.search || "";
  const targetUrl = `${backendOrigin}/api/v1/${path.join("/")}${query}`;

  const forwardHeaders = new Headers();
  const auth = req.headers.get("authorization");
  const contentType = req.headers.get("content-type");
  if (auth) forwardHeaders.set("authorization", auth);
  if (contentType) forwardHeaders.set("content-type", contentType);

  const method = req.method.toUpperCase();
  const body =
    method === "GET" || method === "HEAD" ? undefined : await req.arrayBuffer();

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers: forwardHeaders,
      body,
      cache: "no-store",
    });

    const respHeaders = new Headers();
    const outContentType = upstream.headers.get("content-type");
    const outDisposition = upstream.headers.get("content-disposition");
    if (outContentType) respHeaders.set("content-type", outContentType);
    if (outDisposition) respHeaders.set("content-disposition", outDisposition);

    if (upstream.status === 204) {
      return new Response(null, { status: 204, headers: respHeaders });
    }
    const respBody = await upstream.arrayBuffer();
    return new Response(respBody, { status: upstream.status, headers: respHeaders });
  } catch (err) {
    return Response.json(
      { detail: err instanceof Error ? err.message : "Backend service unreachable" },
      { status: 502 }
    );
  }
}

export async function GET(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, context);
}

export async function POST(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, context);
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, context);
}

export async function PUT(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, context);
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, context);
}
