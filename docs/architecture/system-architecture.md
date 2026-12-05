# System architecture

`frontend/` is an independent TanStack/React client. `backend/` is a FastAPI service organised into API delivery, application policy, domain concepts, and infrastructure adapters. The browser calls versioned `/api/v1` endpoints; only the backend may access TiDB or Cloudinary credentials.

The initial release exposes health checks only. Authentication, business workflows, uploads, and third-party callbacks remain deliberately unimplemented.
