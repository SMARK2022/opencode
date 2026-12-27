# Responses WebSocket

Streamed `POST /responses` requests with an existing session header can use WebSocket through the default model fetch or the built-in Codex fetch after authentication. Custom fetch implementations stay in control. There is no capability probe or provider list.

The transport reuses connections by session, request purpose, URL and handshake headers (excluding per-request trace IDs). The WebSocket runtime negotiates frame compression. A failed upgrade sends the original request over HTTP and remembers that choice for the lane.

After a completed response, an append-only request with compatible settings sends the new input and `previous_response_id`. Otherwise it sends the full request. Explicit continuation IDs and conversations belong to the caller. If the server rejects the automatic ID before output, the transport retries the original body once on a new connection.
