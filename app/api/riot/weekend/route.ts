import { fetchWeekend, parseTeam, RiotError } from "@/lib/riot";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new RiotError(
        400,
        "Le corps de la requête doit être un objet JSON.",
      );
    }
    const result = await fetchWeekend(parseTeam(body));
    return Response.json(result, { headers });
  } catch (error) {
    if (error instanceof RiotError) {
      if (error.retryAfter)
        headers.set("Retry-After", String(error.retryAfter));
      return Response.json(
        { error: error.message },
        { status: error.status, headers },
      );
    }
    return Response.json(
      {
        error: "La synchronisation a échoué. Réessayez dans quelques instants.",
      },
      { status: 500, headers },
    );
  }
}
