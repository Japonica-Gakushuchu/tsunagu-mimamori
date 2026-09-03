import { GET } from "../../app/api/family/records/route.js";

export default {
  fetch(request: Request) {
    if (request.method !== "GET") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET" },
      });
    }
    return GET(request);
  },
};
