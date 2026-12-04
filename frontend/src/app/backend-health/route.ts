export const dynamic = "force-dynamic";

export async function GET() {
  const backendOrigin = (process.env.BACKEND_ORIGIN || "http://127.0.0.1:8000").replace(/\/$/, "");
  try {
    const upstream = await fetch(`${backendOrigin}/health`, { cache: "no-store" });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") || "application/json" },
    });
  } catch (err) {
    return Response.json(
      { detail: err instanceof Error ? err.message : "Backend service unreachable" },
      { status: 502 }
    );
  }
}
