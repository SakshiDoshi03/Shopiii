# Shopiii

Shopiii is a simple Node.js + Express e-commerce demo application using EJS templates and MongoDB (Mongoose). It demonstrates product CRUD, user accounts, shopping cart, and image handling where product images can be stored in MongoDB as binary Buffers and served by Express routes.

## Features
- Product listing, add, update, delete (admin)
- Image upload: in-memory uploads saved to MongoDB as Buffer (`image.data`) or referenced via `imageUrl`
- User registration, login, and profile editing (`myprofile`)
- Demo admin creation script to lock admin access to a single email (optional)
- Simple cart and order flow (demo)

## Prerequisites
- Node.js 16+ (or compatible LTS)
- MongoDB instance (local or Atlas)

## Quickstart
1. Install dependencies

```bash
npm install
```

2. Create a `.env` in the project root with the following minimal vars:

```
MONGODB_URI=your_mongo_connection_string
JWT_SECRET=your_jwt_secret
PORT=3000

```

3. Run the app

```bash
npm start
```

Open http://localhost:3000

## Uploads and Images
- The app supports storing uploaded product images in MongoDB as `{ data: Buffer, contentType: String }` (see `models/productSchema.js`).
- Images are served via the route `GET /images/:id` which returns binary image data when present, or redirects to an external `imageUrl` fallback.
- There is also an `uploads/` folder used previously for filesystem storage. In this repository the folder may be empty; images saved to MongoDB do not require filesystem storage.


## Security notes
- The project is a demo and not hardened for production. Some protections (token expiry, cookie flags, input sanitization) may have been modified or reverted during development. Review the code in `routes/` and `middleware/` before deploying publicly.

## Project structure
- `app.js` — application entry
- `routes/` — Express routes (products, users, etc.)
- `models/` — Mongoose schemas
- `views/` — EJS templates
- `uploads/` — legacy filesystem upload folder (may be empty)
- `scripts/` — helper scripts (e.g., create demo admin)

## Helpful commands
- Install deps: `npm install`
- Start server: `npm start`

#GET LIVE DEMO
https://shopiii-s341.onrender.com

## License
This project is provided as-is for demo/learning purposes.

---
If you'd like, I can also add a brief `CONTRIBUTING.md`, CI config, or help you create a GitHub repo and push this project. Tell me which next step you want.
