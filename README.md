# Pick&Pack (API)

The server for Pick&Pack, an online grocery marketplace for Bangladesh. It stores products, carts, orders and payments in MongoDB, and checks who may see or change them.

- **Live API:** _add after deployment_
- **Website repository:** https://github.com/humayra-yeasmin-star8/Pick-Pack_client

## Features

- Login with email or Google, with three roles: customer, store manager and admin
- Product search that understands spelling mistakes, plus filters, sorting and pages
- Public store list and home page content
- One cart per customer, holding one store's products
- Checkout that calculates every price on the server and never sells more than the stock
- Cash on Delivery payments, saved as unpaid and marked paid on delivery
- Online payments with SSLCommerz, marked paid only after SSLCommerz confirms them
- Order steps from pending to delivered
- Store registration with admin approval
- Product photos by image link
- AI shopping assistant (Google Gemini) that suggests products from the real catalogue
- Admin control of stores, products, categories and users
- Blocking a store manager stops their login, hides their store and refuses new orders until they are reactivated

## Packages

| Package | Used for |
|---|---|
| `express` | Web server |
| `mongodb` | Database driver |
| `better-auth` | Login, sessions and roles |
| `cors` | Lets the website call the API |
| `dotenv` | Reads the `.env` file |
| `typescript`, `tsx` | Types, and running TypeScript directly |

## Run it on your computer

You need Node.js 20.19 or newer and a MongoDB Atlas database.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values. Never commit `.env`.

3. Start the API at http://localhost:5000:

   ```bash
   npm run dev
   ```

### Settings

| Name | What it is |
|---|---|
| `PORT` | Port the API listens on (5000 by default) |
| `WEB_ORIGIN` | Address of the website, without a slash at the end |
| `BETTER_AUTH_URL` | Address the browser uses to reach this API: `http://localhost:5000` on your computer, the website address on the live server |
| `BETTER_AUTH_SECRET` | Long random text that protects logins |
| `Mongodb_URL` | MongoDB Atlas connection string |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google login |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD` | SSLCommerz store keys |
| `SSLCOMMERZ_LIVE` | `false` for test payments, `true` for real ones |
| `GEMINI_API_KEY` | Google Gemini key for the shopping assistant |

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API and restarts it when code changes |
| `npm test` | Runs the tests. Most use fake data, but a few read from the database in `.env` |
| `npm run build` | Compiles to `dist/` |
| `npm start` | Runs the compiled API |

## Put it online (Vercel)

1. Import this repository in Vercel. It is recognised as an Express app, so no build settings are needed.
2. Add the settings above as environment variables, except `PORT`.
3. In MongoDB Atlas, open Network Access and allow `0.0.0.0/0`, because Vercel has no fixed address.
4. Deploy the website with `API_URL` set to this API's address. The website passes `/api/v1` requests on to the API, so the browser only ever sees the website address and login cookies work in every browser.
5. Set `BETTER_AUTH_URL` and `WEB_ORIGIN` to the website address and redeploy this API.
6. In Google Cloud, add `https://YOUR-WEBSITE/api/v1/auth/callback/google` as a redirect address.

## Main addresses

All start with `/api/v1`.

| Address | Who can use it |
|---|---|
| `/auth/*` | Everyone |
| `/homepage/*`, `/products`, `/stores` | Everyone |
| `/cart`, `/checkout`, `/orders`, `/ai/chat` | Customers |
| `/payments/sslcommerz/initiate` | Customers, for their own order |
| `/payments/sslcommerz/ipn`, `/success`, `/fail`, `/cancel` | Called when SSLCommerz sends a result |
| `/users/me` | Anyone logged in |
| `/stores/registrations`, `/store-manager/*` | Store managers |
| `/admin/*` | Admins |

## Shopping assistant

`POST /ai/chat` sends the conversation and the current product list to Gemini. Names, prices and stock in the suggestions come from the database, not from the AI. No customer details are sent. Each customer can ask 8 questions a minute and 50 a day.

## Online payments

1. The customer chooses "Pay online", and the API opens an SSLCommerz payment page.
2. SSLCommerz sends the result back, and the API checks the payment, amount and currency with SSLCommerz before marking the order paid.
3. The store can start on an online order only after it is paid. An unpaid order keeps its stock until the store cancels it.

Refunds are made in the SSLCommerz panel.

On the live server:

- Set both `BETTER_AUTH_URL` and `WEB_ORIGIN` to the website address (see "Put it online").
- In the SSLCommerz panel, set the IPN address to `https://YOUR-WEBSITE/api/v1/payments/sslcommerz/ipn`. It can't reach `localhost`.
- Keep `SSLCOMMERZ_LIVE=false` for a demo. For real payments, use live store keys and set it to `true`.
