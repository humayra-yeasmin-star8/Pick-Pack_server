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
- Order steps from pending to delivered
- Store registration with admin approval
- Product photo upload, stored online with Cloudinary
- Admin control of stores, products, categories and users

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
| `BETTER_AUTH_URL` | Public address of this API |
| `BETTER_AUTH_SECRET` | Long random text that protects logins |
| `Mongodb_URL` | MongoDB Atlas connection string |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google login |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Online photo storage; needed on the live server |

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API and restarts it when code changes |
| `npm test` | Runs the tests. Most use fake data, but a few read from the database in `.env` |
| `npm run build` | Compiles to `dist/` |
| `npm start` | Runs the compiled API |

## Main addresses

All start with `/api/v1`.

| Address | Who can use it |
|---|---|
| `/auth/*` | Everyone |
| `/homepage/*`, `/products`, `/stores` | Everyone |
| `/cart`, `/checkout`, `/orders` | Customers |
| `/users/me` | Anyone logged in |
| `/stores/registrations`, `/store-manager/*` | Store managers |
| `/admin/*` | Admins |

With the Cloudinary settings filled in, product photos are stored online. Without them, photos go to `uploads/` on the server's disk, which many hosts clear on each deploy, so fill them in on the live server.
