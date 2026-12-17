# 📸 Memory Gallery — Cloud-Based Photo & Video Sharing Platform

Memory Gallery is a modern, responsive, full-stack web application designed to capture, upload, organize and share beautiful memories. It integrates Google Drive for cloud storage, Google OAuth 2.0 for authentication and MongoDB for managing users and file metadata.

The application provides personalized uploader folders, photo and video previews, original file downloads and a dedicated admin dashboard.

---

## 🌐 Live Project Links

| Service | Link |
|---|---|
| 🖥️ Frontend — Netlify | [Live Website](https://ansuman-gallery.netlify.app) |
| ⚙️ Backend — Render | [Backend API](https://memory-gallery-server.onrender.com/api/config) |
| 💻 Source Code | [GitHub Repository](https://github.com/bittu90060/memory-gallery) |

---

## ✨ Key Features

### 🔐 Authentication & Security

- Google OAuth 2.0 authentication
- Verified Google account login
- JWT-based session management
- HTTP-only authentication cookies
- Protected backend API routes
- Admin-only access control
- API rate limiting
- Request origin validation

### 📁 Personalized User Folders

- Organize uploaded files by uploader
- Display uploader names
- Display file counts
- Open individual user folders
- Preserve original uploaded file names
- Browse photos, videos and documents

### 🖼️ Shared Gallery

- Responsive media gallery
- Image and video thumbnails
- Full-screen image preview
- Built-in video player
- File search functionality
- File type filtering
- Original file downloads
- Gallery refresh functionality

### ☁️ Cloud File Upload

- Google Drive cloud storage
- Multiple file selection
- Drag-and-drop uploads
- Real-time upload progress
- File size validation
- File type validation
- Upload success and error notifications
- Personal upload history

### 🛡️ Admin Dashboard

- Restricted access to the configured administrator
- View registered users
- View uploader names and email addresses
- Monitor recent uploads
- View user login history
- Delete files from the gallery
- Move deleted files to Google Drive trash

### 📱 Responsive Design

- Mobile-friendly interface
- Tablet and desktop support
- Responsive gallery grid
- Modern cream and golden color palette
- Lucide React icons
- User-friendly navigation
- Clean and accessible interface

---

## 🛠️ Technology Stack

### Frontend

- React.js
- Vite
- JavaScript ES6+
- HTML5
- CSS3
- Lucide React
- Google Identity Services

### Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- Google Drive API
- Google Auth Library
- JSON Web Token (JWT)
- Multer
- Cookie Parser
- Helmet
- Express Rate Limit
- Dotenv

### Cloud & Deployment

- Netlify — Frontend hosting
- Render — Backend hosting
- MongoDB Atlas — Cloud database
- Google Drive — File storage
- Google Cloud Console — OAuth configuration
- GitHub — Source code management

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[User Browser] --> B[React Frontend - Netlify]
    B --> C[Express REST API - Render]
    B --> D[Google Identity Services]
    C --> D
    C --> E[MongoDB Atlas]
    C --> F[Google Drive API]
    F --> G[Cloud Media Storage]
    C --> H[Admin Dashboard API]
```

---

## 📂 Project Structure

```text
memory-gallery/
│
├── client/
│   ├── src/
│   │   ├── main.jsx
│   │   └── style.css
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── package-lock.json
│
├── server/
│   ├── index.js
│   ├── authorize-drive.js
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
│
├── netlify.toml
├── .gitignore
└── README.md
```

---

## 📸 Application Pages

| Page | Description |
|---|---|
| Home | Welcome screen and quick navigation |
| Google Login | Secure Google account authentication |
| Gallery | Browse shared photos, videos and documents |
| Files | Browse personalized uploader folders |
| My Uploads | View files uploaded by the current user |
| Upload | Upload multiple files with progress tracking |
| Admin | Manage users and uploaded files |
| Preview | View images and play videos |

---

## 👥 User Roles & Permissions

| Feature | Guest | Signed-in User | Admin |
|---|---|---|---|
| Open website | ✅ | ✅ | ✅ |
| Google Login | ✅ | ✅ | ✅ |
| View shared gallery | ❌ | ✅ | ✅ |
| Upload files | ❌ | ✅ | ✅ |
| Download files | ❌ | ✅ | ✅ |
| View personal uploads | ❌ | ✅ | ✅ |
| View uploader folders | ❌ | ✅ | ✅ |
| View registered users | ❌ | ❌ | ✅ |
| View uploader emails | ❌ | ❌ | ✅ |
| Delete shared files | ❌ | ❌ | ✅ |
| Access admin dashboard | ❌ | ❌ | ✅ |

Admin access is determined by the administrator email configured on the backend.

---

## 📄 Supported File Formats

| Category | Supported formats |
|---|---|
| Images | JPG, JPEG, PNG, WEBP, GIF |
| Videos | MP4, WEBM, MOV |
| Documents | PDF |

Maximum upload size is configurable through backend environment variables and subject to hosting platform limits.

---

## 🚀 Local Installation

### 1. Clone the Repository

```bash
git clone https://github.com/bittu90060/memory-gallery.git
cd memory-gallery
```

### 2. Install Backend Dependencies

```bash
cd server
npm install
```

### 3. Configure Backend Environment Variables

Create a `.env` file inside the `server` directory.

```env
PORT=5000
NODE_ENV=development

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_secure_random_secret

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

GOOGLE_DRIVE_REFRESH_TOKEN=your_google_refresh_token
GOOGLE_DRIVE_FOLDER_ID=your_google_drive_folder_id

ADMIN_EMAIL=your_admin_email

APP_ORIGIN=http://localhost:5173

MAX_UPLOAD_MB=100
```

The JWT secret must contain at least 32 characters.

Never commit the `.env` file or real credentials to GitHub.

### 4. Start Backend Server

```bash
npm start
```

Backend URL:

```text
http://localhost:5000
```

### 5. Install Frontend Dependencies

Open a new terminal from the project root.

```bash
cd client
npm install
```

### 6. Start Frontend

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

---

## 🔑 Google OAuth Configuration

Open [Google Cloud Console](https://console.cloud.google.com/).

1. Create or select a Google Cloud project.
2. Enable the Google Drive API.
3. Configure the OAuth consent screen.
4. Create an OAuth 2.0 Web Application client.
5. Configure authorized JavaScript origins.
6. Configure the callback URI used by the Drive authorization script.
7. Obtain the required Google Drive refresh token.
8. Store credentials securely in the backend environment.

### Authorized JavaScript Origins

```text
http://localhost:5173
https://ansuman-gallery.netlify.app
```

Google OAuth publishing and verification requirements must be satisfied before providing access to the intended users.

---

## 🔗 REST API Endpoints

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/config` | Get public app configuration | Public |
| POST | `/api/login` | Google authentication | Public |
| POST | `/api/logout` | End user session | Public |
| GET | `/api/me` | Get current user profile | User |
| GET | `/api/files` | Get shared gallery files | User |
| GET | `/api/files?mine=1` | Get personal uploads | User |
| POST | `/api/files` | Upload a file | User |
| GET | `/api/files/:id/content` | Preview a file | User |
| GET | `/api/files/:id/content?download=1` | Download a file | User |
| GET | `/api/admin` | Get admin dashboard data | Admin |
| DELETE | `/api/files/:id` | Delete a file | Admin |

### API Base URL

```text
https://memory-gallery-server.onrender.com/api
```

---

## 🗄️ Database Structure

### User Collection

Stores user account information.

- Google account identifier
- Name
- Email address
- Profile picture
- Last login date

### File Collection

Stores uploaded file metadata.

- Google Drive file ID
- Original file name
- MIME type
- File size
- Owner identifier
- Uploader name
- Uploader email
- Created date
- Updated date

Original media files are stored in Google Drive rather than MongoDB.

---

## 🌍 Production Deployment

### Backend — Render

| Setting | Value |
|---|---|
| Service Name | memory-gallery-server |
| Service Type | Web Service |
| Runtime | Node.js |
| Branch | main |
| Root Directory | server |
| Build Command | npm install |
| Start Command | npm start |

Production environment:

```env
NODE_ENV=production
APP_ORIGIN=https://ansuman-gallery.netlify.app
```

Configure all remaining backend secrets through the Render environment settings.

Backend API:

https://memory-gallery-server.onrender.com/api/config

### Frontend — Netlify

| Setting | Value |
|---|---|
| Project Name | ansuman-gallery |
| Branch | main |
| Base Directory | client |
| Build Command | npm run build |
| Publish Directory | dist |

### Netlify Configuration

Create `netlify.toml` in the project root.

```toml
[build]
  base = "client"
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/api/*"
  to = "https://memory-gallery-server.onrender.com/api/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

The API proxy connects the frontend with the Render backend while keeping browser requests on the frontend origin.

Live website:

https://ansuman-gallery.netlify.app

---

## 🔒 Privacy & Security

Memory Gallery is designed to store files explicitly selected and uploaded by users.

- Google account verification
- Authenticated media access
- HTTP-only session cookies
- Server-side administrator verification
- Restricted administrative operations
- API request validation
- Private backend credentials
- Controlled file uploads
- Google Drive storage integration

Users should upload only content they own or have permission to share. Anyone granted gallery access may be able to view and download shared files.

---

## 📊 Project Status

- [x] React frontend
- [x] Express backend
- [x] MongoDB Atlas integration
- [x] Google Drive integration
- [x] Google OAuth integration
- [x] Shared media gallery
- [x] File upload and download functionality
- [x] Admin dashboard implementation
- [x] Responsive UI
- [x] Render backend deployment
- [x] Netlify frontend deployment
- [x] Frontend and backend API connection
- [ ] Final production authentication testing
- [ ] Production upload and download testing
- [ ] Final security and permissions testing

---

## 🔮 Future Enhancements

- Dark and light mode
- Custom photo albums
- Date-wise media organization
- Favorite photos and videos
- Bulk file downloads
- File sharing permissions
- Duplicate file detection
- Advanced admin analytics
- Resumable large-file uploads
- Storage usage dashboard
- Progressive Web App support
- Improved accessibility

---

## 👨‍💻 Developer

**Bittu Kumar**

Full Stack Developer | BCA Student

Passionate about building modern, responsive and scalable web applications using React.js, Node.js, Express.js and MongoDB.

### Connect With Me

- GitHub: [bittu90060](https://github.com/bittu90060)
- LinkedIn: [Bittu Kumar](https://www.linkedin.com/in/bittu-kumar-19856727b/)
- Portfolio: [Visit Portfolio](https://my-portfolio-vevn.onrender.com/)

---

## 🤝 Contributing

Suggestions, improvements and bug reports are welcome.

To contribute, fork the repository, create a feature branch and submit a pull request. Do not include private credentials or personal media in contributions.

---

## ⭐ Support

If you find this project useful, consider giving the repository a star.

---

## 💛 Memory Gallery

**Capture · Upload · Organize · Share**

Built using React, Node.js, MongoDB and Google Drive.

Developed by Bittu Kumar.
