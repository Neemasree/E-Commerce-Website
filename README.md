# FreshMart

**A full-stack grocery storefront with two-step checkout, inventory tracking, and an admin dashboard.**

FreshMart is a MERN portfolio project. Shop a searchable catalog, review delivery details before placing a Cash on Delivery order, and follow the order through fulfillment. Administrators can manage products and move orders from pending to delivered.

[Try it locally](#run-locally) · [High-level design](#high-level-design) · [Low-level design](#low-level-design) · [Test coverage](#verification)

## Storefront preview

| Desktop catalog | Mobile catalog |
| :---: | :---: |
| <img src="docs/screenshots/catalog-desktop.jpg" alt="FreshMart catalog showing search, categories and grocery product cards on desktop" width="680"> | <img src="docs/screenshots/catalog-mobile.jpg" alt="FreshMart catalog showing the same shopping controls at a phone width" width="235"> |

Screenshots from the local storefront, which displays the FreshCart brand, with the sample grocery catalog.

## What you can do

| Shopper | Administrator |
| --- | --- |
| Search, filter, and sort products, then open a product’s details and check stock. | Create, edit, and delete products and manage their prices and stock. |
| Add items to a persistent cart and complete delivery details and order review. | View customer orders and advance them through confirmation, shipping, and delivery. |
| View order history, track status, cancel a pending order, or add past items back to the cart. | Sign in through the same account flow and access role-protected admin screens. |

**Stack** · React, Vite, React Router, Axios, Node.js, Express, MongoDB, Mongoose, bcryptjs, JWT, GitHub Actions.

## Low-level design

### How checkout works

```mermaid
sequenceDiagram
    actor Shopper
    participant UI as React storefront
    participant API as Express API
    participant DB as MongoDB replica set
    Shopper->>UI: Enter delivery details and review order
    Shopper->>UI: Place Cash on Delivery order
    UI->>API: POST /api/orders with bearer token
    API->>API: Verify token and validate delivery and items
    API->>DB: Read current prices and stock
    API->>API: Calculate subtotal, delivery fee, and total
    API->>DB: In one transaction, decrement stock and save the order
    alt Transaction commits
        API-->>UI: 201 Created with order confirmation
    else Stock is no longer available
        API-->>UI: 409 Conflict with stock message
    end
```

- **Pricing and stock.** The API calculates the final total from current catalog prices. Its stock update checks availability before decrementing quantities. A failed inventory update or order write rolls back the transaction. Cancelling a pending order restores inventory in a transaction.
- **Order history.** Each order stores delivery details and a snapshot of item names, prices, and images so historical orders remain readable after catalog edits.
- **Authentication.** Express hashes passwords with bcrypt at cost 12 and issues 12-hour JWTs. React stores the token in browser storage and Axios attaches it as a bearer token. Express verifies the signature and checks roles on admin routes. Customer order queries and cancellations are scoped to the signed-in user's ID. Logout clears the browser session. [Auth routes](backend/server.js) · [Authorization middleware](backend/middleware/auth.js) · [Order routes](backend/routes/orderRoutes.js)

### Order lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: Checkout succeeds
    Pending --> Confirmed: Admin confirms
    Confirmed --> Shipped: Admin ships
    Shipped --> Delivered: Admin completes delivery
    Pending --> Cancelled: Customer cancels and stock is restored
    Cancelled --> [*]
    Delivered --> [*]
```

### MongoDB data model

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : embeds
    PRODUCT o|--o{ ORDER_ITEM : references
    USER {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt hash"
        string role
    }
    PRODUCT {
        ObjectId _id PK
        string name
        string category
        number price
        number offerPrice
        number stock
        string image
    }
    ORDER {
        ObjectId _id PK
        ObjectId user FK
        number total
        string status
        string paymentMethod
        object address "embedded delivery details"
    }
    ORDER_ITEM {
        ObjectId product FK "optional catalog reference"
        string name "snapshot"
        number price "unit price snapshot"
        number quantity
        string image "snapshot"
    }
```

Order items are embedded in the order document. The product reference lets the app look up current catalog information, while the stored snapshot keeps past orders readable after a product changes or is deleted. [Mongoose models](backend/models)

## Run locally

You need **Node.js 22**, **npm**, and a **MongoDB replica set** for checkout and cancellation. A local single-node replica set or an Atlas connection works.

```powershell
git clone https://github.com/Neemasree/E-Commerce-Website.git
cd E-Commerce-Website
npm ci --prefix backend
npm ci --prefix frontend
Copy-Item backend/.env.example backend/.env
```

Set `MONGO_URI` in `backend/.env` to your replica-set connection string. Set `JWT_SECRET` to a random value of at least 32 characters. This command prints a value you can paste into that file:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### VS Code terminal 1 · API

Run from the repository root. The seed command adds the sample catalog so you can start shopping immediately.

```powershell
npm run seed --prefix backend
npm start --prefix backend
```

### VS Code terminal 2 · Storefront

```powershell
npm run dev --prefix frontend
```

Open [the storefront](http://localhost:5173) and [check API health](http://localhost:5000/health). The frontend defaults to `http://localhost:5000/api`. To use another API URL, copy [the frontend environment template](frontend/.env.example) to `frontend/.env.local` and set `VITE_API_BASE_URL`.

For an admin walkthrough, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters in `backend/.env`. From the repository root, run `npm run create-admin --prefix backend` and then sign in with that account. Keep your `.env` file private.

### A quick demo

1. Filter the catalog by category, open a product, and add it to your cart.
2. Sign up, enter delivery details, and review the order. Go back to edit the address, then return to the review step and place the order.
3. Open **Orders** to see its status. Cancel a pending order to try restocking, or use an admin account to move a different order from pending to confirmed, shipped, and delivered.

## Verification

- **20 backend tests passed**, including a real MongoDB replica-set integration test covering authentication, product CRUD, checkout, stock changes, order ownership, cancellation, and fulfillment. CI also passed frontend lint and the production build. [GitHub Actions run](https://github.com/Neemasree/E-Commerce-Website/actions/runs/46351335652)
- **Local Edge checks** covered the customer purchase flow and admin sign-in. The home page, catalog, product details, cart, sign-in, and both checkout steps were checked at widths from 320 to 1440 pixels.

```powershell
npm test --prefix backend
npm run lint --prefix frontend
npm run build --prefix frontend
```

Set `MONGO_INTEGRATION_URI` to a **disposable test replica-set database** before running the backend tests to include MongoDB integration coverage. CI provisions its own MongoDB instance.

## Repository guide

| Path | What to look for |
| --- | --- |
| [`frontend/src`](frontend/src) | React storefront, admin screens, cart and auth state, and the Axios API client |
| [`backend/server.js`](backend/server.js) | Express setup, account routes, admin fulfillment, and the health endpoint |
| [`backend/routes`](backend/routes) | Product catalog and customer order endpoints |
| [`backend/tests`](backend/tests) | Unit, API, and replica-set integration tests |
| [`render.yaml`](render.yaml) | Optional Render deployment blueprint |

[Feature inventory](FEATURES.md) · [Manual testing checklist](TESTING_CHECKLIST.md) · [Deployment and setup notes](FINAL_SETUP.md)

**Project scope** · Checkout currently supports Cash on Delivery. Online payments and a public production deployment are outside the verified scope.

**Neema Sree** · [GitHub profile](https://github.com/Neemasree)

## High-level design

FreshMart has three layers. The React app serves shoppers and administrators through the same frontend. Express handles pricing and authorization, and MongoDB persists users, products, and orders.

```mermaid
flowchart TB
    Shopper["Shopper"] --> Storefront
    Admin["Administrator"] --> Dashboard

    subgraph Browser["Presentation layer · React and Vite"]
        direction LR
        Storefront["Storefront and cart"]
        Dashboard["Admin dashboard"]
    end

    subgraph Server["Application layer · Node.js and Express"]
        direction TB
        API["REST API · validates requests and checks access"]
        API --> Accounts["Accounts and JWT authentication"]
        API --> Catalog["Product catalog and inventory"]
        API --> Orders["Checkout, orders, and fulfillment"]
    end

    subgraph Storage["Data layer"]
        Database[("MongoDB replica set · users, products, and orders")]
    end

    Storefront -->|"Public catalog and authenticated checkout"| API
    Dashboard -->|"REST requests with an admin bearer token"| API
    Accounts -->|"Mongoose"| Database
    Catalog -->|"Mongoose"| Database
    Orders -->|"Transactions for checkout and cancellation"| Database
```
