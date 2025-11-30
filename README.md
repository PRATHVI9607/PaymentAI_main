# PaymentAI - Next.js

AI-powered shopping assistant with real-time balance updates and smart product recommendations.

## Features

- 🎨 Premium glass-morphism login UI
- 🤖 AI shopping assistant powered by Groq (Llama 3.3 70B)
- 💰 Real-time balance tracking
- 🛍️ Product catalog with 10 items (phones, laptops, accessories)
- 💸 Money transfers between users
- 📊 Transaction history
- 🔍 NLP support for "cheap" and "costly" keyword preferences

## Demo Accounts

- **Alice**: `alice` / `alice123` (Balance: $5000)
- **Bob**: `bob` / `bob123` (Balance: $3000)
- **Carol**: `carol` / `carol123` (Balance: $8000)

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Create `.env.local` and add your Groq API key:
```
GROQ_API_KEY=your_groq_api_key_here
```

3. Run development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000)

## Deploy to Vercel

1. Push to GitHub
2. Import project in Vercel
3. Add `GROQ_API_KEY` environment variable
4. Deploy!

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS
- Groq SDK (Llama 3.3 70B)
- In-memory database

## API Routes

- `POST /api/login` - User authentication
- `GET /api/products` - Fetch products
- `POST /api/agent` - AI assistant chat
- `POST /api/transfer` - Send money
- `GET /api/transactions` - Transaction history
- `GET /api/balance` - Real-time balance

