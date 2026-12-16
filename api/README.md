# HardwareSoftwarePOS API (NestJS + MongoDB Atlas)
1. Atlas: create a free cluster, a database user, and allow your IP (Network Access).
2. `cp .env.example .env` and paste your connection string + a JWT_SECRET.
3. `npm install && npm run start:dev`  -> http://localhost:4000/api

Try it:
  curl -X POST localhost:4000/api/auth/register -H "Content-Type: application/json" \
   -d '{"name":"John","businessName":"J.Hardware","email":"john@jhardware.co.ke","password":"password123"}'
  curl -X POST localhost:4000/api/auth/login -H "Content-Type: application/json" \
   -d '{"email":"john@jhardware.co.ke","password":"password123","role":"owner_manager"}'
Use the returned token:  -H "Authorization: Bearer <token>"  on GET /api/auth/me, GET/POST /api/users

New in step 6 (all need the Bearer token):
  GET /api/branches              (owner: all branches; staff: only their own)
  POST /api/branches             {name, location?, phone?, code?}   owner only
  PATCH /api/branches/:id        edit a branch                      owner only
  POST /api/users                {name,email,password,role,branchId} owner only (cashier | stock_manager)
  PATCH /api/users/:id           {active?, branchId?}               owner only
