import { createServer } from "node:http";

// A local HTTP server whose answers are scripted per request.
// `respond(n, req)` returns { status, type, body } for the n-th request (0-based).
export async function scriptedServer(respond) {
  const seen = [];
  const server = createServer((req, res) => {
    const n = seen.length;
    seen.push(req.url);
    const { status = 200, type = "application/json", body = "" } = respond(n, req);
    res.writeHead(status, { "content-type": type });
    res.end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    base: `http://127.0.0.1:${port}`,
    seen,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
