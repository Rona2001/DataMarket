# DataMarket Frontend

Next.js 14 frontend for DataMarket — connected to the live backend API.

## Live Backend
`https://datamarket-6j7p.onrender.com`

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Environment Variables

Create a `.env.local` file:
```
NEXT_PUBLIC_API_URL=https://datamarket-6j7p.onrender.com
```

## Deploy to Vercel

```bash
vercel
```

Set `NEXT_PUBLIC_API_URL` in Vercel environment variables.

## Features Connected to API
- ✅ Auth (register, login, JWT + auto-refresh)
- ✅ Browse marketplace (search, filter, paginate)
- ✅ Dataset detail page
- ✅ Seller dashboard (my datasets, publish/unpublish/delete)
- ✅ Upload dataset (multipart form with file + metadata)
- ✅ Buyer dashboard (purchases + download signed URLs)
- ✅ Profile page
