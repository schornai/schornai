export function GET() {
  return new Response(null, {
    status: 307,
    headers: {
      Location: "/api/v1/openapi.json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
