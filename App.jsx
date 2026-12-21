import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [username, setUsername] = useState(localStorage.getItem('username') || '');
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [image, setImage] = useState('');
  const [commentDrafts, setCommentDrafts] = useState({});
  const [openComments, setOpenComments] = useState({});
  const [error, setError] = useState('');

  async function loadFeed(p = 1) {
    const data = await api(`/api/posts?page=${p}&limit=10`);
    setPosts((prev) => (p === 1 ? data.posts : [...prev, ...data.posts]));
    setPage(p); setHasMore(data.hasMore);
  }
  useEffect(() => { loadFeed().catch((e) => setError(e.message)); }, []);

  async function handleAuth(e) {
    e.preventDefault(); setError('');
    try {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: form });
      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.username);
      setToken(data.token); setUsername(data.username);
    } catch (err) { setError(err.message); }
  }
  function logout() {
    localStorage.removeItem('token'); localStorage.removeItem('username');
    setToken(''); setUsername('');
  }
  function pickImage(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result);
    reader.readAsDataURL(file);
  }
  async function createPost(e) {
    e.preventDefault(); setError('');
    try {
      const post = await api('/api/posts', { method: 'POST', token, body: { text, image } });
      setPosts((prev) => [post, ...prev]); setText(''); setImage('');
    } catch (err) { setError(err.message); }
  }
  const replacePost = (updated) => setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
  async function toggleLike(post) {
    // Optimistic update so the like reflects instantly, then confirm with the server.
    const liked = post.likes.includes(username);
    replacePost({ ...post, likes: liked ? post.likes.filter((u) => u !== username) : [...post.likes, username] });
    try { replacePost(await api(`/api/posts/${post._id}/like`, { method: 'POST', token })); }
    catch (err) { setError(err.message); loadFeed(1); }
  }
  async function addComment(post) {
    const draft = (commentDrafts[post._id] || '').trim();
    if (!draft) return;
    try {
      replacePost(await api(`/api/posts/${post._id}/comments`, { method: 'POST', token, body: { text: draft } }));
      setCommentDrafts((d) => ({ ...d, [post._id]: '' }));
    } catch (err) { setError(err.message); }
  }

  if (!token) return (
    <main className="wrap narrow">
      <h1>Social Feed</h1>
      <p className="muted">Share a post, see what everyone is posting, like and comment.</p>
      {error && <p className="error">{error}</p>}
      <form className="card" onSubmit={handleAuth}>
        {mode === 'signup' && (
          <input placeholder="Username" value={form.username} required
            onChange={(e) => setForm({ ...form, username: e.target.value })} />
        )}
        <input type="email" placeholder="Email" value={form.email} required
          onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input type="password" placeholder="Password" value={form.password} required
          onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <button className="primary">{mode === 'signup' ? 'Create account' : 'Log in'}</button>
      </form>
      <button className="link" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
        {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Log in'}
      </button>
      <Feed posts={posts} username="" hasMore={hasMore} onMore={() => loadFeed(page + 1)}
        openComments={openComments} setOpenComments={setOpenComments} />
    </main>
  );

  return (
    <main className="wrap">
      <header className="topbar">
        <h1>Social Feed</h1>
        <div><span className="muted">Hi, {username}</span> <button onClick={logout}>Log out</button></div>
      </header>
      {error && <p className="error">{error}</p>}
      <form className="card" onSubmit={createPost}>
        <textarea placeholder="What's on your mind?" value={text} rows={3}
          onChange={(e) => setText(e.target.value)} />
        {image && <img className="preview" src={image} alt="Selected" />}
        <div className="row">
          <label className="fileBtn">Add image<input type="file" accept="image/*" hidden onChange={pickImage} /></label>
          <button className="primary" disabled={!text.trim() && !image}>Post</button>
        </div>
      </form>
      <Feed posts={posts} username={username} hasMore={hasMore} onMore={() => loadFeed(page + 1)}
        onLike={toggleLike} commentDrafts={commentDrafts} setCommentDrafts={setCommentDrafts}
        onComment={addComment} openComments={openComments} setOpenComments={setOpenComments} />
    </main>
  );
}

function Feed({ posts, username, hasMore, onMore, onLike, commentDrafts = {}, setCommentDrafts, onComment, openComments, setOpenComments }) {
  if (!posts.length) return <p className="muted center">No posts yet. Be the first to share something.</p>;
  return (
    <section>
      {posts.map((post) => (
        <article className="card post" key={post._id}>
          <div className="row between">
            <strong>@{post.author}</strong>
            <span className="muted small">{new Date(post.createdAt).toLocaleString()}</span>
          </div>
          {post.text && <p>{post.text}</p>}
          {post.image && <img className="postImage" src={post.image} alt="Post" />}
          <div className="row actions">
            <button disabled={!username} onClick={() => onLike?.(post)}>
              {post.likes.includes(username) ? '♥' : '♡'} {post.likes.length} Like{post.likes.length === 1 ? '' : 's'}
            </button>
            <button onClick={() => setOpenComments((o) => ({ ...o, [post._id]: !o[post._id] }))}>
              💬 {post.comments.length} Comment{post.comments.length === 1 ? '' : 's'}
            </button>
          </div>
          {post.likes.length > 0 && <p className="muted small">Liked by {post.likes.join(', ')}</p>}
          {openComments[post._id] && (
            <div className="comments">
              {post.comments.map((c, i) => (
                <p key={i}><strong>@{c.username}</strong> {c.text}</p>
              ))}
              {username && (
                <div className="row">
                  <input placeholder="Write a comment…" value={commentDrafts[post._id] || ''}
                    onChange={(e) => setCommentDrafts((d) => ({ ...d, [post._id]: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && onComment(post)} />
                  <button onClick={() => onComment(post)}>Comment</button>
                </div>
              )}
            </div>
          )}
        </article>
      ))}
      {hasMore && <button className="link center" onClick={onMore}>Load more posts</button>}
    </section>
  );
}
