# 🛒 Freshmart — MERN Grocery E-Commerce Platform

Freshmart is a full-stack grocery shopping application built with React, Vite, Node.js, Express, and MongoDB. The app includes a searchable product catalog, shopping cart, checkout flow, customer order history, and protected admin screens.

> **Project status:** Portfolio/learning project. Cash on Delivery is the only enabled payment method. Card and UPI processing are not implemented.

## Features

### Shopping experience
- Responsive homepage with promotional banners and featured categories.
- Product catalog with name/category/description search, category filtering, and sorting.
- Product details and stock information.
- Cart with quantity controls and persistent client-side state.
- Two-step checkout with validated delivery details followed by order review and Cash on Delivery confirmation.
- Customer order history, order progress timeline, pending-order cancellation, and reorder flow.

### Accounts and administration
- Registration and login with bcrypt password hashing and JWT authentication.
- Role-aware admin pages.
- Admin order listing with guarded fulfillment status transitions.
- Product create, update, and delete endpoints guarded by JWT authentication and an admin-role check.

### Stack
| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, React Router, Axios, CSS |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens, bcryptjs |
| Tooling | npm, ESLint |

## Architecture

```mermaid
flowchart LR
    Customer[Customer / Admin] --> UI[React + Vite Frontend]
    UI -->|Axios + Bearer token| API[Express REST API]
    API --> Auth[JWT Authentication / Role Checks]
    API --> DB[(MongoDB via Mongoose)]
    DB --> API
    API --> UI
```

### Checkout sequence

```mermaid
sequenceDiagram
    actor Customer
    participant UI as React Storefront
    participant API as Express API
    participant DB as MongoDB Replica Set
    Customer->>UI: Submit cart and delivery address
    UI->>API: POST /api/orders with JWT
    API->>API: Validate address, items, and payment method
    API->>DB: Read current product prices and stock
    DB-->>API: Current catalog records
    API->>API: Calculate item totals and delivery fee
    API->>DB: Start transaction
    API->>DB: Atomically decrement stock
    API->>DB: Create order with price/address snapshots
    API->>DB: Commit transaction
    DB-->>API: Created order
    API-->>UI: 201 Created
    UI-->>Customer: Confirmation and order history
```

### Order lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Confirmed: Admin confirms
    Confirmed --> Shipped: Admin ships
    Shipped --> Delivered: Admin delivers
    Pending --> Cancelled: Customer cancels
    Cancelled --> [*]
    Delivered --> [*]
```


### Data model

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT o|--o{ ORDER_ITEM : references
    USER {
        ObjectId id PK
        string name
        string email UK
        string password_hash
        string role
    }
    PRODUCT {
        ObjectId id PK
        string name
        string category
        number price
        number offer_price
        number stock
        string image
    }
    ORDER {
        ObjectId id PK
        ObjectId user FK
        number total
        string payment_method
        string status
        object address_snapshot
    }
    ORDER_ITEM {
        ObjectId product FK
        string name_snapshot
        number unit_price_snapshot
        number quantity
        string image_snapshot
    }
```

## Repository layout

```text
E-Commerce-Website/
├── frontend/             # React + Vite application
│   └── .env.example      # Frontend API URL template
├── backend/
│   ├── middleware/       # Authentication and admin authorization
│   ├── models/           # Mongoose models
│   ├── routes/           # API routes
│   ├── .env.example      # Safe local environment template
│   └── server.js         # Express app and API endpoints
├── .github/workflows/ci.yml
├── render.yaml          # Render API + frontend deployment blueprint
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js 22 (pinned in `.nvmrc` and used by CI)
- npm
- MongoDB locally or a MongoDB connection string

## Local setup

Run the following commands from the repository root unless a step says otherwise.

### 1. Clone and install

```bash
git clone https://github.com/Neemasree/E-Commerce-Website.git
cd E-Commerce-Website
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure backend environment

Create `backend/.env` based on `backend/.env.example`:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/grocery_db
JWT_SECRET=replace_with_a_random_secret_at_least_32_characters_long
PORT=5000
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Optional; only needed when creating/resetting an admin account
ADMIN_NAME=Store Admin
ADMIN_EMAIL=
ADMIN_PASSWORD=
```

Use a unique, randomly generated secret for your own machine and a different secret in production. Never commit `.env` or real credentials. If a real secret was ever committed, rotate it even after removing the file from the current branch.

### 3. Provision an administrator (optional)

There are no hard-coded default admin or demo credentials. To create or reset an admin account, fill in `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters in the ignored `backend/.env` file, then run:

```bash
npm --prefix backend run create-admin
```

This command creates or resets only the explicitly configured email. Never commit `backend/.env`. If an older local database was created by a previous version, review any legacy seeded accounts and rotate or remove them before exposing that database.

### 4. Seed the sample catalog (optional)

The server no longer creates demo products or default accounts on startup. To add or refresh the sample grocery catalog without deleting other products:

```bash
npm --prefix backend run seed
```

### 5. Start the backend

```bash
npm --prefix backend run dev
```

The API defaults to `http://localhost:5000`. The backend allows browser origins listed in `CORS_ORIGINS`; set this to your frontend's exact origin in deployment. Set frontend `VITE_API_BASE_URL` to the backend API origin ending in `/api` (for example, `https://your-backend.example/api`). The `/health` endpoint reports whether MongoDB is connected.

### 6. Start the frontend

Copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_API_BASE_URL` to the backend API URL. Then, in a second terminal opened at the repository root:

```bash
npm --prefix frontend run dev
```

Vite normally serves the frontend at `http://localhost:5173`.

## Engineering decisions worth discussing

- **Server-authoritative pricing:** checkout ignores client-supplied prices and reads current prices from MongoDB.
- **Transactional inventory:** order creation decrements stock and writes the order in one MongoDB transaction; cancellation restores stock in a transaction.
- **Ownership enforcement:** customers can only read/cancel their own orders; admin actions are protected by backend JWT role checks.
- **Historical order display:** each line item keeps a name, price, and image snapshot so order history remains readable if a catalog product is later edited or removed.
- **Safe operational defaults:** demo account seeding and the arbitrary URL image proxy are removed; catalog seeding and admin provisioning are explicit commands.

## API overview

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Register a customer | Public |
| POST | `/api/auth/login` | Log in | Public |
| GET | `/health` | Readiness check | Public |
| GET | `/api/products` | List/search/filter/sort products | Public |
| GET | `/api/products/:id` | Fetch product details | Public |
| POST | `/api/products` | Create a product | Admin token |
| PUT | `/api/products/:id` | Update a product | Admin token |
| DELETE | `/api/products/:id` | Delete a product | Admin token |
| POST | `/api/orders` | Place an order | Authenticated customer |
| GET | `/api/orders` | View own orders | Authenticated customer |
| PUT | `/api/orders/:id/cancel` | Cancel own pending order and restore stock | Authenticated customer |
| GET | `/api/admin/orders` | View all orders | Admin token |
| PATCH | `/api/admin/orders/:id/status` | Advance pending → confirmed → shipped → delivered | Admin token |

All protected requests should send `Authorization: Bearer <token>`.

## Scripts

Run scripts from the relevant folder. Backend and frontend dependencies are managed separately.

**Backend**
- `npm start` — start the server.
- `npm run dev` — start with nodemon.
- `npm run seed` — insert or update the sample catalog by product name without deleting other products. It is optional and must be run explicitly.
- `npm run create-admin` — create or reset the admin account configured in environment variables.

**Frontend**
- `npm run dev` — start Vite.
- `npm run build` — create a production build.
- `npm run lint` — run ESLint.
- `npm run preview` — preview the production build.

The backend `npm test` command runs the built-in Node.js test runner against dedicated `tests/*.test.js` files. The latest verified CI run completed **20/20 backend tests** with no failures, and the frontend lint and production build both passed ([GitHub Actions run](https://github.com/Neemasree/E-Commerce-Website/actions/runs/45129093694)). Unit tests cover JWT/admin middleware, product/order schema validation, checkout pricing and inventory updates, and cancellation stock restoration with isolated mocks. The MongoDB integration suite additionally exercises registration/login, admin-only product CRUD, checkout and inventory transactions, customer order isolation, cancellation/restocking, admin order listing, fulfillment transitions, and JSON error responses. To run it locally, set `MONGO_INTEGRATION_URI` to a MongoDB replica-set connection string before running `npm test`; without it, that integration test is skipped. In CI, a disposable MongoDB 7 replica set is started automatically so transaction-backed integration tests run against a real database. Browser-level end-to-end tests against a deployed frontend and production MongoDB are still outstanding.

## Security and known limitations

- Configure `JWT_SECRET` with a strong random value of at least 32 characters. The backend refuses to start without it.
- Browser requests are restricted by the `CORS_ORIGINS` allowlist. Configure the exact frontend origin for deployment. API responses disable caching, the Express fingerprint header is disabled, and baseline content-type, frame, referrer, and permissions headers are set.
- Registration normalizes email addresses, validates input, hashes passwords with bcrypt, and issues 12-hour JWTs. Registration requires passwords between 8 and 128 characters.
- Registration and login are throttled to 10 attempts per 15 minutes per IP and route in each API process. Multi-instance deployments should replace this in-memory guard with a shared rate-limit store.
- Hard-coded default admin/demo account creation, automatic sample seeding at server startup, and the arbitrary-URL image proxy have been removed.
- The product mutation endpoints require authentication and an admin role.
- `.env`, environment-specific files, dependencies, logs, and build output are excluded by `.gitignore`.
- Removing a file from the latest commit does not erase it from historical Git commits. Rotate any credentials that may have been exposed in prior history.
- Installed `node_modules` folders have been removed from the current tracked tree. Git history may still contain older copies; rewrite history only if you deliberately choose to clean old commits.
- Order creation calculates prices on the server and wraps stock decrements plus order persistence in a MongoDB transaction. Cancellation restores inventory in a transaction as well. Transactions require a MongoDB deployment that supports them (such as a replica set); verify this against your target environment.
- Real card/UPI processing requires a verified payment-provider integration. Current payment method labels are not proof that payments are processed.
- CI prints dependency audit findings for both backend and frontend. Review these reports and update vulnerable dependencies before production deployment.
- Deployment URLs, screenshots, and license information should be added only after they have been verified.

## Deployment (Render)

A starter Render Blueprint is included in `render.yaml` for a Node API and a static Vite frontend.

1. Push the repository to GitHub and create a new Blueprint in Render using this repository.
2. Create a MongoDB Atlas database (or another MongoDB replica-set deployment) and provide its connection string as the API service's `MONGO_URI`. The database must support transactions because checkout and cancellation use MongoDB sessions.
3. Keep the generated `JWT_SECRET` private. Render generates a value for this environment variable in the Blueprint.
4. Confirm the frontend URL and backend URL shown by Render match the `CORS_ORIGINS` and `VITE_API_BASE_URL` values in `render.yaml`. If Render assigns different hostnames, update those values in the Render dashboard and redeploy.
5. Deploy the backend and verify `https://<your-api-host>/health` returns HTTP 200 with `{"status":"ok","database":"connected"}`.
6. Open the frontend URL and verify registration, login, product browsing, COD checkout, order history, cancellation, and admin fulfillment using a separately provisioned admin account.

The Blueprint is configuration, not proof of a live deployment. No production URL, MongoDB connection, admin credentials, or payment-provider account is committed. Card and UPI processing are not integrated; checkout currently accepts Cash on Delivery only.

## Project documentation

- [Verified feature inventory](FEATURES.md)
- [Local setup and launch guide](FINAL_SETUP.md)
- [Manual acceptance checklist](TESTING_CHECKLIST.md)
- [Remaining production work](TODO.md)

## License

No license has been verified for this repository yet. Add a license file if you intend to publish reuse permissions.

## Author

**Neema Sree** — [GitHub](https://github.com/Neemasree)
