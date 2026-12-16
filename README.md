# Littlefolk Commerce

Full-stack small shop starter: React + Vite storefront, Node.js + Express API, MongoDB Atlas with Mongoose, and an importable Postman API collection.

## Structure

```text
E commernce/
├── frontend/                 React + Vite app
│   ├── src/App.jsx            Storefront, cart, account and checkout UI
│   ├── src/components/        Admin workspace and account styles
│   ├── src/data/products.js   Demo seed catalogue
│   └── vite.config.js         /api and /health dev proxy
├── backend/                  Express API + MongoDB models
│   ├── src/config/            Atlas connection
│   ├── src/middleware/        Authentication, admin guard, errors
│   ├── src/models/            User, Product and Order schemas
│   ├── src/routes/            Auth, catalogue, orders and admin APIs
│   ├── scripts/seed.js        Sample products and one-time admin setup
│   └── .env.example           Local configuration template
├── postman/
│   ├── Littlefolk-Commerce.postman_collection.json
│   └── Littlefolk-Local.postman_environment.json
├── package.json              Root scripts for both apps
└── README.md
```

## First setup (PowerShell)

1. Create a MongoDB Atlas cluster and database user. Add your development IP in Atlas Network Access and copy the app connection string.
2. Make the private backend environment file:

   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```

   Edit `backend/.env`: set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, `BOOTSTRAP_ADMIN_EMAIL`, and a temporary `BOOTSTRAP_ADMIN_PASSWORD` of at least 8 characters. Never share or commit `.env`.
3. Optional email alerts: configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM` in `backend/.env`. Leave them empty to keep notifications queued until an SMTP provider is configured. The app sends contact acknowledgements, order confirmations, payment/status updates and successful-login alerts. SMTP credentials must come from your mail provider; do not put them in chat or commit `.env`. After setting them, run `npm run email:verify` to test the connection without sending a message.

   Optional integrations: set `WHATSAPP_NUMBER` in international digits-only format, fill the Easypaisa/JazzCash/bank account fields to enable those manual methods, and configure all three `GOOGLE_` values for Google OAuth. Add the exact `GOOGLE_REDIRECT_URI` as an authorized redirect URI in the Google Cloud web client.
4. Install the root, frontend and backend dependencies:

   ```powershell
   npm install
   npm --prefix frontend install
   npm --prefix backend install
   ```
5. Seed sample products and create/update the admin login:

   ```powershell
   npm run seed
   ```

   Sign in using the bootstrap admin email/password. In the shop's account menu, change that password; then remove `BOOTSTRAP_ADMIN_PASSWORD` from `backend/.env`.
6. Start the frontend and backend together:

   ```powershell
   npm run dev
   ```

   Storefront: <http://localhost:5173>  
   API health: <http://localhost:4000/health>

## Postman

1. In Postman, import the collection and `Littlefolk-Local.postman_environment.example.json` from `postman/`, then select **Littlefolk Local API**. Keep any environment export containing credentials out of Git.
2. Set `customerEmail` to a new email and `customerPassword` to a strong local test password. Set `adminEmail` and `adminPassword` to match the bootstrap account in `backend/.env`.
3. Start the API and seed products as above. In the collection, run **Health check**, then **List products** first; the collection saves the first product ID for the detail and checkout requests.
4. In **Customer account & orders**, run **Register customer** once for a new email, then **Login customer**, **Current customer session**, **Place cash-on-delivery order**, **Customer order history**, and **Look up order by email**. The collection's Postman test scripts check status codes and important response fields. Postman keeps the session cookie for the API host.
5. In **Admin**, run **Login admin** before the admin requests. Run **Create admin product** before **Archive admin product**.

If you run Register more than once, use another `customerEmail` or skip registration and run Login with the existing account. Changing order or customer environment variables is done in Postman's environment editor.

## Included functionality

- Storefront product search, categories, sorting, product details, favourites and cart saved in the browser.
- Checkout with cash on delivery plus configurable manual Easypaisa, JazzCash and bank-transfer instructions; the API validates product IDs/quantities, takes prices from MongoDB, decrements stock in a transaction and computes delivery fees server-side (free from Rs. 5,000; otherwise Rs. 250). Manual payments remain pending until an admin verifies them.
- Customer register/login/logout, optional verified Google OAuth, signed HTTP-only session cookies, browser password autofill, email-code password recovery (10-minute expiry, single use and attempt limits), password change and paginated order history. Customers can email-verify and link earlier guest orders to their account. Guest checkout does not require an account.
- Separate `/admin` dashboard with server-side role enforcement, product creation/editing/archive/restore, stock and low-inventory summary, order list/status flow, manual payment verification, customer messages, and inventory restoration when a cancellable order is cancelled.
- Contact acknowledgement and support emails, order confirmation/status emails with complaint links, and configurable WhatsApp messages pre-filled with cart items.
- MongoDB schemas/indexes, Zod request validation, API rate limits, CORS allowlist, Helmet headers, compression, pagination and central error responses.

## API routes

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | API + database readiness |
| `GET` | `/api/v1/products` | Search/filter/sort/paginate products |
| `GET` | `/api/v1/products/:idOrSlug` | Product detail |
| `POST` | `/api/v1/auth/register` | Customer account |
| `POST` | `/api/v1/auth/login` | Create session |
| `GET` | `/api/v1/auth/me` | Current session |
| `POST` | `/api/v1/auth/logout` | Clear session |
| `POST` | `/api/v1/auth/password/forgot` | Request an email verification code for password reset |
| `POST` | `/api/v1/auth/password/reset` | Verify code, set a new password and revoke old sessions |
| `POST` | `/api/v1/auth/change-password` | Change password and revoke old sessions |
| `POST` | `/api/v1/orders` | Create cash-on-delivery order |
| `GET` | `/api/v1/orders/mine` | Signed-in order history |
| `GET` | `/api/v1/orders/lookup/:orderNumber?email=...` | Guest order lookup by order number and checkout email |
| `PATCH` | `/api/v1/orders/lookup/:orderNumber` | Edit a placed guest order before confirmation; refreshes inventory and totals |
| `POST` | `/api/v1/orders/lookup/:orderNumber/cancel` | Cancel a placed guest order and return items to inventory |
| `GET` | `/api/v1/admin/summary` | Admin summary |
| `POST` | `/api/v1/admin/products` | Create product |
| `PATCH` / `DELETE` | `/api/v1/admin/products/:id` | Update/archive product |
| `GET` | `/api/v1/admin/orders` | Admin order list |
| `PATCH` | `/api/v1/admin/orders/:id/status` | Move order through allowed states |

## Build and production

```powershell
npm run build
npm start
```

The backend serves `frontend/dist` after the production build. Set `NODE_ENV=production`, production Atlas credentials, a new JWT secret, and the correct trusted proxy configuration before deployment.

Easypaisa, JazzCash and bank transfer are manual payment methods, not automatic gateway integrations. Before a public launch, add signed payment-provider webhooks if automatic online verification is needed, and configure a courier, production SMTP, your final policies, domain, monitoring and backups. Product ratings and catalogue content are sample data.
