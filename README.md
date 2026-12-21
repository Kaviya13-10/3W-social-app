# Mini Social Post Application

A simple social feed where users can create an account, post text and/or images,
see posts from everyone, and like and comment — inspired by the TaskPlanet social page.

## Tech stack
- Frontend: React.js (Vite) + plain CSS (no Tailwind, per the assignment)
- Backend: Node.js + Express
- Database: MongoDB (Mongoose) — only two collections: `users` and `posts`
- Auth: email + password (bcrypt-hashed) with JWT

## Features
- Signup and login with email and password
- Create a post with text, an image, or both (neither is mandatory on its own)
- Public feed showing username, content, like count and comment count, with pagination
- Like / unlike any post; usernames of people who liked are saved and shown
- Comment on any post; commenter usernames are saved and shown
- Like and comment updates reflect instantly in the UI

## Run locally
Backend:
```bash
cd backend
cp .env.example .env   # fill in your MongoDB Atlas URI and a JWT secret
npm install
npm start              # http://localhost:5000
```
Frontend:
```bash
cd frontend
npm install
npm run dev            # http://localhost:5173
```
Set `VITE_API_URL` in `frontend/.env` if the backend runs somewhere else.

## Deployment
- Database: MongoDB Atlas (free cluster; allow network access from anywhere for Render)
- Backend: Render Web Service from the `backend/` folder — build `npm install`,
  start `npm start`, env vars `MONGO_URI` and `JWT_SECRET`
- Frontend: Vercel or Netlify from the `frontend/` folder — build `npm run build`,
  output `dist`, env var `VITE_API_URL` set to the Render backend URL

## Project structure
```
frontend/   React app (src/App.jsx, src/styles.css)
backend/    Express API (server.js — auth, posts, likes, comments)
```
