import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import 'dotenv/config';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' })); // image posts arrive as data URLs

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

// Only two collections, as the assignment requires: users and posts.
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true });

const postSchema = new mongoose.Schema({
  author: { type: String, required: true }, // username
  text: { type: String, default: '', trim: true },
  image: { type: String, default: '' }, // data URL or image URL
  likes: [{ type: String }], // usernames who liked
  comments: [{
    username: String,
    text: String,
    createdAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Post = mongoose.model('Post', postSchema);

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Please log in again.' });
  }
}
const sign = (u) => jwt.sign({ id: u._id, username: u.username }, JWT_SECRET, { expiresIn: '7d' });

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/auth/signup', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) return res.status(400).json({ error: 'Username, email and password are required.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    const exists = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username }] });
    if (exists) return res.status(409).json({ error: 'That username or email is already registered.' });
    const user = await User.create({ username, email, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: sign(user), username: user.username });
  } catch (e) { res.status(500).json({ error: 'Signup failed. Please try again.' }); }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() });
    if (!user || !(await bcrypt.compare(password || '', user.passwordHash)))
      return res.status(401).json({ error: 'Invalid email or password.' });
    res.json({ token: sign(user), username: user.username });
  } catch { res.status(500).json({ error: 'Login failed. Please try again.' }); }
});

// Public feed with simple pagination (?page=1&limit=10)
app.get('/api/posts', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, parseInt(req.query.limit) || 10);
  const [posts, total] = await Promise.all([
    Post.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Post.countDocuments(),
  ]);
  res.json({ posts, page, hasMore: page * limit < total });
});

app.post('/api/posts', auth, async (req, res) => {
  const { text = '', image = '' } = req.body;
  if (!text.trim() && !image) return res.status(400).json({ error: 'Add text, an image, or both.' });
  const post = await Post.create({ author: req.user.username, text, image });
  res.status(201).json(post);
});

app.post('/api/posts/:id/like', auth, async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  const i = post.likes.indexOf(req.user.username);
  if (i >= 0) post.likes.splice(i, 1); else post.likes.push(req.user.username);
  await post.save();
  res.json(post);
});

app.post('/api/posts/:id/comments', auth, async (req, res) => {
  const text = (req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Comment cannot be empty.' });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  post.comments.push({ username: req.user.username, text });
  await post.save();
  res.json(post);
});

const PORT = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI)
  .then(() => app.listen(PORT, () => console.log(`Backend on :${PORT}`)))
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
