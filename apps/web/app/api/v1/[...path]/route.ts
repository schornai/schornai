import { restRequest } from "@/lib/rest/handleRequest";

async function handle(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  return restRequest(request, (await context.params).path);
}
export {
  handle as GET,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
  handle as HEAD,
  handle as OPTIONS,
};
