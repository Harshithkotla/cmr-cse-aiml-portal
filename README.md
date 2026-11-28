# CMR CSE AI & ML — Faculty Learning & Academic Resources Portal

## Production-Ready React + Vite Application (v2.0)

A premium, production-quality academic learning portal for the Department of Computer Science & Engineering (Artificial Intelligence & Machine Learning), CMR College of Engineering & Technology, Hyderabad.

---

## 🚀 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite + TypeScript |
| Styling | Tailwind CSS v4 |
| Icons | Lucide React |
| Routing | React Router v7 |
| Data Storage | JSON files in GitHub repo (read/written via GitHub API) |
| Backend | Netlify Serverless Functions (TypeScript) |
| Auth | HMAC-SHA256 signed session tokens (HttpOnly cookies) |
| Video Hosting | Internet Archive (external; embedded via trusted `archive.org` only) |

---

## 📁 Project Structure

```
/
├── src/
│   ├── App.tsx                          # Router + providers
│   ├── main.tsx                         # Entry point
│   ├── index.css                        # Tailwind CSS v4
│   ├── types/portal.ts                  # Shared TypeScript types
│   ├── contexts/
│   │   ├── AuthContext.tsx              # Auth state + login/logout
│   │   └── DataContext.tsx              # Public data (faculty, recordings)
│   ├── components/
│   │   ├── auth/ProtectedRoute.tsx      # Route guard
│   │   ├── layout/PublicNav.tsx         # Site navigation
│   │   ├── layout/PublicFooter.tsx      # Site footer
│   │   ├── public/
│   │   │   ├── LeadershipSection.tsx    # Principal → Deans → HOD
│   │   │   ├── FacultyCard.tsx          # Faculty gallery card
│   │   │   └── VideoPlayer.tsx          # Secure Internet Archive embed
│   │   └── ui/
│   │       ├── FacultyAvatar.tsx        # Avatar with initials fallback
│   │       ├── LoadingSpinner.tsx
│   │       ├── EmptyState.tsx
│   │       └── ErrorMessage.tsx
│   ├── pages/
│   │   ├── public/
│   │   │   ├── HomePage.tsx             # /
│   │   │   ├── FacultyDirectoryPage.tsx # /faculty
│   │   │   └── FacultyProfilePage.tsx   # /faculty/:id
│   │   ├── admin/
│   │   │   ├── AdminLoginPage.tsx       # /admin/login
│   │   │   └── AdminDashboardPage.tsx   # /admin
│   │   └── teacher/
│   │       ├── TeacherLoginPage.tsx     # /teacher/login
│   │       └── TeacherDashboardPage.tsx # /teacher
│   └── utils/archive.ts                 # Internet Archive URL validator
├── netlify/functions/
│   ├── _lib/
│   │   ├── crypto.ts                    # PBKDF2 hashing, session signing
│   │   ├── github.ts                    # GitHub API read/write
│   │   └── archive.ts                   # Server-side URL validator
│   ├── auth.ts                          # POST/GET/DELETE /api/auth
│   ├── public-data.ts                   # GET /api/public-data
│   ├── admin.ts                         # /api/admin/* (admin only)
│   └── teacher.ts                       # /api/teacher/* (teacher only)
├── data/
│   ├── faculty.json                     # 57 CSE AI&ML faculty (with photos)
│   ├── leadership.json                  # Principal, Deans, HOD
│   ├── recordings.json                  # Published class recordings
│   ├── subjects.json                    # Subject catalog
│   └── users.json                       # Teacher accounts (hashed passwords)
├── public/
│   └── assets/
│       ├── cmr-logo.png
│       ├── leadership/                  # Downloaded official photos
│       └── faculty/                     # 55 downloaded faculty photos
└── netlify.toml                         # Build + redirect config
```

---

## ⚙️ Required Environment Variables (Netlify)

Set these in your **Netlify Dashboard → Site → Environment Variables**:

| Variable | Description | Required |
|---|---|---|
| `ADMIN_USERNAME` | Admin login username (e.g. `admin`) | Optional (default: `admin`) |
| `ADMIN_PASSWORD_HASH` | PBKDF2 hash of admin password | **Required in production** |
| `SESSION_SECRET` | Random secret for signing session tokens (min 32 chars) | **Required** |
| `GITHUB_TOKEN` | Personal Access Token with `repo` scope | **Required for persistence** |
| `GITHUB_REPO` | Repository path e.g. `Harshithkotla/cmr-cse-aiml-portal` | **Required for persistence** |
| `GITHUB_BRANCH` | Branch to read/write JSON (default: `main`) | Optional |

### Generate admin password hash:
```bash
node scripts/hash-password.mjs
# Enter your chosen password at the prompt
# Copy the output ADMIN_PASSWORD_HASH=... into Netlify env vars
```

### Generate SESSION_SECRET:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 🔐 GitHub Token Setup

1. Go to GitHub → Settings → Developer Settings → Personal Access Tokens → Fine-grained tokens
2. Create a token with **read and write** access to `Contents` on the `cmr-cse-aiml-portal` repository
3. Set it as `GITHUB_TOKEN` in Netlify environment variables

> **Note:** Without `GITHUB_TOKEN` + `GITHUB_REPO`, the app still works in read-only mode (using the bundled JSON files). Writes (publishing recordings, managing faculty) require the GitHub API connection.

---

## 🏃 Local Development

```bash
npm install
npm run dev
# App available at http://localhost:5173

# Local dev admin credentials (DEV ONLY - only when ADMIN_PASSWORD_HASH is not set):
# Username: admin
# Password: admin1234
```

---

## 🌐 Netlify Deployment

1. Push this repository to GitHub
2. Connect to Netlify and set the build settings:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
3. Add all required environment variables
4. Deploy

The `netlify.toml` handles all redirects and function paths automatically.

---

## 🎯 Routes

| Route | Access | Description |
|---|---|---|
| `/` | Public | Homepage with leadership, faculty preview, about |
| `/faculty` | Public | Full searchable faculty directory |
| `/faculty/:id` | Public | Individual faculty profile + embedded recordings |
| `/admin/login` | Public | Admin login page |
| `/admin` | Admin only | Faculty management, teacher accounts, recordings |
| `/teacher/login` | Public | Teacher login page |
| `/teacher` | Teacher only | Personal dashboard + recording publisher |

---

## 📹 Publishing Recordings (Teacher Workflow)

1. Upload your class video to [Internet Archive](https://archive.org/upload)
2. Copy the resulting URL: `https://archive.org/details/YOUR-VIDEO-ID`
3. Log in to `/teacher`
4. Paste the URL → preview appears instantly
5. Fill in title, subject, unit, topic, date
6. Click **Publish** → visible on your faculty profile immediately

---

## 🔒 Security Design

- Admin password hashed with PBKDF2 (120,000 iterations, SHA-256)
- Teacher passwords hashed identically; stored in `users.json` (server-side only)
- Session tokens: HMAC-SHA256 signed, HttpOnly, SameSite=Lax cookies
- GitHub token never exposed to frontend; all writes via Netlify Functions
- Internet Archive embeds restricted to `archive.org` domain only (no arbitrary iframes)
- Teachers can only edit/delete their own recordings (server-side ownership check)
- Admin-only endpoints reject non-admin sessions server-side
