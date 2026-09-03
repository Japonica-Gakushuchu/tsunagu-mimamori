import { GET, PATCH } from "../../app/api/family/profile/route.js";

export default {
  fetch(request: Request) {
    if (request.method === "GET") return GET(request);
    if (request.method === "PATCH") return PATCH(request);
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET, PATCH" },
    });
  },
};
