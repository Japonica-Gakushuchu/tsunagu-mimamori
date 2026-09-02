import { POST } from "../../app/api/internal/family-conversation-context/route.js";

export default {
  fetch(request: Request) {
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "POST" },
      });
    }
    return POST(request);
  },
};
