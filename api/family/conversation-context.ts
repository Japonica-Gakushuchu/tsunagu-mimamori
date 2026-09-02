import {
  DELETE,
  GET,
  POST,
} from "../../app/api/family/conversation-context/route.js";

export default {
  fetch(request: Request) {
    switch (request.method) {
      case "GET":
        return GET(request);
      case "POST":
        return POST(request);
      case "DELETE":
        return DELETE(request);
      default:
        return new Response("Method Not Allowed", {
          status: 405,
          headers: { Allow: "GET, POST, DELETE" },
        });
    }
  },
};
