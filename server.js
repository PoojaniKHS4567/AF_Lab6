const express = require("express");
const jwt = require("jsonwebtoken");
const bodyParser = require("body-parser");
const multer = require("multer");
const methodOverride = require("method-override");
const path = require("path");

const app = express();
const SECRET = "mysecretkey";

// ===== MIDDLEWARE =====
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static("public"));
app.use(methodOverride("_method"));
app.use("/uploads", express.static("uploads"));

// ===== FILE UPLOAD =====
const storage = multer.diskStorage({
  destination: "./uploads/",
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});
const upload = multer({ storage });

// ===== DATA =====
let users = [];
let posts = [];
let postId = 1;

// ===== AUTH =====
function auth(req, res, next) {
  const token = req.query.token || req.headers["authorization"];

  if (!token) return res.send("Access denied");

  try {
    const verified = jwt.verify(token, SECRET);
    req.user = verified;
    req.token = token;
    next();
  } catch {
    res.send("Invalid token");
  }
}

// ===== ROUTES =====

// Home
app.get("/", (req, res) => {
  res.render("home");
});

// Register
app.get("/register", (req, res) => {
  res.render("register");
});

app.post("/register", (req, res) => {
  users.push(req.body);
  res.redirect("/login");
});

// Login
app.get("/login", (req, res) => {
  res.render("login");
});

app.post("/login", (req, res) => {
  const user = users.find(
    (u) => u.username === req.body.username && u.password === req.body.password,
  );

  if (!user) return res.send("Invalid login");

  const token = jwt.sign({ username: user.username }, SECRET);

  res.render("success", { token });
});

// ===== UI PAGE WITH PAGINATION =====
app.get("/ui/posts", auth, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const perPage = 5; // number of posts per page
  const start = (page - 1) * perPage;
  const end = start + perPage;

  const paginatedPosts = posts.slice(start, end);

  res.render("posts", {
    posts: paginatedPosts,
    user: req.user.username,
    token: req.token,
    currentPage: page,
    totalPages: Math.ceil(posts.length / perPage),
  });
});

// ===== CREATE POST =====
app.post("/posts", auth, upload.single("image"), (req, res) => {
  const post = {
    id: postId++,
    title: req.body.title,
    content: req.body.content,
    image: req.file ? req.file.filename : null,
    author: req.user.username,
  };

  posts.push(post);
  res.redirect("/ui/posts?token=" + req.token);
});

// ===== EDIT PAGE =====
app.get("/edit/:id", auth, (req, res) => {
  const post = posts.find(
    (p) => p.id == req.params.id && p.author === req.user.username,
  );

  if (!post) return res.send("Not allowed");

  res.render("edit", { post, token: req.token });
});

// ===== UPDATE POST =====
app.put("/posts/:id", auth, upload.single("image"), (req, res) => {
  const post = posts.find(
    (p) => p.id == req.params.id && p.author === req.user.username,
  );

  if (!post) return res.send("Not allowed");

  post.title = req.body.title;
  post.content = req.body.content;

  // Update image if a new one is uploaded
  if (req.file) {
    post.image = req.file.filename;
  }

  res.redirect("/ui/posts?token=" + req.token);
});

// ===== DELETE POST =====
app.delete("/posts/:id", auth, (req, res) => {
  posts = posts.filter(
    (p) => !(p.id == req.params.id && p.author === req.user.username),
  );

  res.redirect("/ui/posts?token=" + req.token);
});

// ===== START SERVER =====
app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
