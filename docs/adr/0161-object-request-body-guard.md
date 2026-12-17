# ADR 0161: Object request-body guard

Status: Accepted (2026-12-05)

Express 5 leaves `req.body` undefined when no JSON body is sent, so handlers that read body fields answered 500. One middleware, `requireObjectBody` (`middleware/RequestBody.ts`), is registered once under `/api` after body parsing. For POST, PUT, PATCH and DELETE a missing body becomes `{}`, so each handler's own validation returns its 400; an array or scalar body returns 400 'Send a JSON object as the request body.'. Multipart uploads are unaffected. No migration; deploy with the API.
