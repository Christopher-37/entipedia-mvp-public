# 🚀 Entipedia MVP

> A modern, full-stack business management platform built with Next.js 14, tRPC, and PostgreSQL

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![tRPC](https://img.shields.io/badge/tRPC-11-blue)](https://trpc.io/)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

Entipedia is a SaaS-style application designed to help organizations manage **Projects**, **Clients**, and **Files** efficiently. Built with modern technologies and best practices, it features end-to-end type safety, real-time updates, and a beautiful, responsive UI.

---

## ✨ Features

### 📋 **Projects Management**
- **Kanban Board** with drag-and-drop functionality
- Visual status tracking (To Do, In Progress, Done)
- Priority levels (Low, Medium, High)
- Cross-column moves
- Real-time project creation, editing, and deletion
- Creation date tracking

### 👥 **Client Management**
- **Interactive table** with pagination (10 per page)
- Inline editing for all fields
- Client types (Person/Company)
- Value tracking in DOP currency
- Date range tracking (since/until)

### 📁 **File Management**
- **Drag-and-drop uploads** with real-time progress
- AWS S3 cloud storage integration
- Multiple view modes (Cards/Table)
- File metadata (name, description, size, type)
- Download with size limits (1MB for MVP)
- Storage quota tracking (10MB per user, 5 files max)
- Visual storage usage indicators

### 🔐 **Authentication & Security**
- GitHub OAuth integration via NextAuth
- Protected routes with automatic redirects
- Session-based authentication
- User-specific data isolation
- Secure file access with presigned URLs

### 🎨 **UI/UX**
- Modern, responsive design with TailwindCSS
- Toast notifications for all actions
- Loading states and error handling
- Consistent color scheme (#F5C400 primary yellow)
- Accessibility features (ARIA labels, keyboard navigation)

---

## 🏗️ Architecture

### **Tech Stack**

**Frontend:**
- **Next.js 14** (App Router) - React framework with server components
- **TypeScript** - Type-safe development
- **TailwindCSS** - Utility-first styling
- **@dnd-kit** - Drag-and-drop functionality
- **Lucide React** - Icon library

**Backend:**
- **tRPC v11** - End-to-end typesafe APIs
- **Drizzle ORM** - Type-safe database toolkit
- **Zod** - Schema validation
- **NextAuth** - Authentication solution

**Database & Storage:**
- **PostgreSQL** (Neon) - Primary database
- **AWS S3** - File storage
- **Neon HTTP Adapter** - Bun runtime compatibility

**Development:**
- **Bun** - Fast JavaScript runtime and package manager
- **ESLint + Prettier** - Code quality and formatting
- **Husky + commitlint** - Git hooks and commit standards

### **Monorepo Structure**

```
entipedia-mvp/
├── apps/
│   └── web/                    # Next.js application
│       ├── src/
│       │   ├── app/            # App Router pages
│       │   │   ├── (app)/      # Protected routes
│       │   │   │   ├── projects/
│       │   │   │   ├── clients/
│       │   │   │   └── files/
│       │   │   ├── auth/       # Authentication pages
│       │   │   └── api/        # API routes (NextAuth)
│       │   ├── components/     # React components
│       │   ├── lib/            # Utilities and configs
│       │   └── server/         # Server-side code
│       │       └── api/        # tRPC routers
│       └── public/             # Static assets
└── packages/
    ├── core/                   # Domain models & business logic
    ├── db/                     # Drizzle schema & migrations
    ├── ui/                     # Shared UI components
    ├── config/                 # Shared configs (ESLint, TS)
    └── utils/                  # Shared utilities & Zod schemas
```

---

## 🚀 Getting Started

### **Prerequisites**

- **Bun** v1.0.0+ ([Install Bun](https://bun.sh/))
- **Node.js** v18+ (for compatibility)
- **GitHub Account** (for OAuth)
- **Neon Account** (for PostgreSQL database)
- **AWS Account** (for S3 file storage)

### **Installation**

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd entipedia-mvp
   ```

2. **Install dependencies**
   ```bash
   bun install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```

   Fill in your environment variables:
   ```env
   # Database
   DATABASE_URL="postgresql://..."

   # NextAuth
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-secret-key"
   GITHUB_ID="your-github-oauth-id"
   GITHUB_SECRET="your-github-oauth-secret"

   # AWS S3
   AWS_S3_REGION="us-east-1"
   AWS_S3_BUCKET_NAME="your-bucket-name"
   AWS_S3_ACCESS_KEY_ID="your-access-key"
   AWS_S3_SECRET_ACCESS_KEY="your-secret-key"
   ```

4. **Setup database**
   ```bash
   # Generate migrations
   bun run db:generate

   # Apply migrations
   bun run db:migrate

   # (Optional) Seed demo data
   bun run db:seed
   ```

5. **Start development server**
   ```bash
   bun run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📚 Available Scripts

```bash
# Development
bun run dev              # Start dev server (port 3000)
bun run build            # Build for production
bun run start            # Start production server

# Code Quality
bun run lint             # Run ESLint
bun run type-check       # Run TypeScript compiler check

# Database
bun run db:generate      # Generate migrations from schema
bun run db:migrate       # Apply migrations to database
bun run db:seed          # Seed database with demo data
bun run db:studio        # Open Drizzle Studio (GUI)
bun run db:push          # Push schema changes (dev only)
```

---

## 🗄️ Database Schema

### **Users**
```typescript
- id (uuid, primary key)
- name (varchar)
- email (varchar, unique)
- image (varchar, nullable)
- emailVerified (timestamp, nullable)
```

### **Projects**
```typescript
- id (uuid, primary key)
- name (varchar)
- description (text, nullable)
- status (enum: TODO, IN_PROGRESS, DONE)
- priority (enum: LOW, MEDIUM, HIGH)
- createdAt (timestamp)
- updatedAt (timestamp)
- userId (uuid, foreign key)
```

### **Clients**
```typescript
- id (uuid, primary key)
- name (varchar)
- type (enum: PERSON, COMPANY)
- value (numeric)
- since (date)
- until (date, nullable)
- createdAt (timestamp)
- userId (uuid, foreign key)
```

### **Files**
```typescript
- id (uuid, primary key)
- name (varchar)
- description (text, nullable)
- key (varchar) - S3 object key
- size (integer) - in bytes
- type (varchar) - MIME type
- createdAt (timestamp)
- userId (uuid, foreign key)
```

---

## 🔐 Authentication Setup

### **GitHub OAuth Configuration**

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click **"New OAuth App"**
3. Fill in the details:
   - **Application name:** Entipedia MVP
   - **Homepage URL:** `http://localhost:3000` (dev) or your production URL
   - **Authorization callback URL:** `http://localhost:3000/api/auth/callback/github`
4. Copy the **Client ID** and generate a **Client Secret**
5. Add them to your `.env` file:
   ```env
   GITHUB_ID="your-client-id"
   GITHUB_SECRET="your-client-secret"
   ```

### **NextAuth Secret**

Generate a secure secret:
```bash
openssl rand -base64 32
```

Add to `.env`:
```env
NEXTAUTH_SECRET="your-generated-secret"
```

---

## ☁️ AWS S3 Setup

### **Create S3 Bucket**

1. Log in to [AWS Console](https://console.aws.amazon.com/s3/)
2. Click **"Create bucket"**
3. Configure:
   - **Bucket name:** `entipedia-files-<your-name>`
   - **Region:** Choose closest to your users
   - **Block all public access:** ✅ Enabled (use presigned URLs)
4. Click **"Create bucket"**

### **Configure CORS**

Add CORS policy to your bucket:
```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "POST", "GET", "HEAD"],
    "AllowedOrigins": ["http://localhost:3000", "https://your-domain.com"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

### **Create IAM User**

1. Go to [IAM Console](https://console.aws.amazon.com/iam/)
2. Create user with programmatic access
3. Attach policy with S3 permissions:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": [
           "s3:PutObject",
           "s3:GetObject",
           "s3:DeleteObject",
           "s3:ListBucket"
         ],
         "Resource": [
           "arn:aws:s3:::your-bucket-name/*",
           "arn:aws:s3:::your-bucket-name"
         ]
       }
     ]
   }
   ```
4. Save **Access Key ID** and **Secret Access Key**

---

## 🗃️ Neon Database Setup

1. Sign up at [Neon](https://neon.tech)
2. Create a new project
3. Copy the connection string
4. Add to `.env`:
   ```env
   DATABASE_URL="postgresql://user:password@host/database?sslmode=require"
   ```

---

## 📊 File Upload Constraints

**Storage Limits (MVP):**
- **Max file size:** 5MB per file
- **Total storage:** 100MB per user
- **Max files:** 5 files per user
- **Download limit:** 1MB (cost control for MVP)

**Validation:**
- ✅ Client-side validation (immediate feedback)
- ✅ Server-side validation (security)
- ✅ Real-time storage tracking
- ✅ Clear error messages

---

## 🎨 Design System

### **Colors**

```css
/* Primary */
--primary: #F5C400       /* Yellow */
--primary-dark: #E5B700  /* Hover state */

/* Neutrals */
--dark: #1A1A1A          /* Text, headers */
--gray: #6D6D6D          /* Secondary text */
--light-gray: #F9FAFB    /* Background */

/* Status Colors */
--success: #2FB7A3       /* Done, success */
--warning: #F5C400       /* In Progress, warnings */
--error: #FF6B6B         /* Errors, delete */
--info: #3B82F6          /* Info messages */
```

### **Typography**

- **Font Family:** System font stack (optimized for performance)
- **Headings:** Bold, #1A1A1A
- **Body:** Regular, #6D6D6D
- **Small:** 0.875rem (14px)

### **Components**

All UI components follow shadcn/ui patterns with custom design customizations.

---

## 🚢 Deployment

### **Vercel (Recommended)**

1. **Connect Repository**
   - Go to [Vercel](https://vercel.com)
   - Import your Git repository
   - Select the `apps/web` directory as root

2. **Environment Variables**
   Add all variables from `.env` to Vercel dashboard

3. **Build Settings**
   - **Build Command:** `bun run build`
   - **Output Directory:** `apps/web/.next`
   - **Install Command:** `bun install`

4. **Deploy**
   - Click "Deploy"
   - Your app will be live at `https://your-app.vercel.app`

### **Database Migration**

Run migrations before first deployment:
```bash
bun run db:migrate
```

---

## 🐛 Troubleshooting

### **Build Errors**

```bash
# Clear cache and rebuild
rm -rf .next node_modules
bun install
bun run build
```

### **Database Connection Issues**

1. Check `DATABASE_URL` format
2. Verify Neon database is active
3. Ensure SSL mode is enabled
4. Test connection:
   ```bash
   bun run db:studio
   ```

### **S3 Upload Failures**

1. Verify CORS configuration
2. Check IAM permissions
3. Confirm bucket region matches `.env`
4. Test presigned URL generation in dev

### **Authentication Issues**

1. Verify GitHub OAuth callback URL
2. Check `NEXTAUTH_URL` matches your domain
3. Regenerate `NEXTAUTH_SECRET`
4. Clear browser cookies and try again

---

## 📝 API Documentation

### **tRPC Endpoints**

All endpoints are type-safe and require authentication.

#### **Projects Router**

```typescript
// List projects with pagination
project.list({ page: 1, limit: 100 })

// Create project
project.create({
  name: "New Project",
  description: "Description",
  status: "TODO",
  priority: "MEDIUM"
})

// Update project
project.update({
  id: "uuid",
  status: "IN_PROGRESS"
})

// Delete project
project.delete({ id: "uuid" })
```

#### **Clients Router**

```typescript
// List clients with pagination
client.list({ page: 1, limit: 10 })

// Create client
client.create({
  name: "John Doe",
  type: "PERSON",
  value: 5000,
  since: "2025-01-01",
  until: "2025-12-31"
})

// Update client
client.update({
  id: "uuid",
  value: 6000
})

// Delete client
client.delete({ id: "uuid" })
```

#### **Files Router**

```typescript
// List files
file.list({ page: 1, limit: 50 })

// Generate upload URL
file.generateUploadUrl({
  filename: "document.pdf",
  size: 1024000,
  contentType: "application/pdf"
})

// Create file record
file.create({
  name: "Document",
  description: "My file",
  key: "s3-key",
  size: 1024000,
  type: "application/pdf"
})

// Generate download URL
file.generateDownloadUrl({ fileId: "uuid" })

// Get storage usage
file.getStorageUsage()

// Delete file
file.delete({ id: "uuid" })
```

---

## 🧪 Testing

Testing infrastructure is not currently implemented due to time constraints.

---

## 🔒 Security Best Practices

✅ **Implemented:**
- Environment variables for secrets
- Zod validation on all inputs
- Protected API routes with authentication
- User-scoped data queries
- Presigned URLs for S3 (no direct access)
- HTTPS enforcement (production)
- Secure session cookies
- CORS configuration

⚠️ **Important:**
- Never commit `.env` file
- Rotate secrets regularly
- Use least-privilege IAM policies
- Enable S3 bucket versioning
- Regular security audits

---

## 📈 Performance Optimization

- **Server Components** - Reduced client-side JavaScript
- **tRPC** - No REST overhead, efficient data fetching
- **Drizzle ORM** - Optimized database queries
- **React Query** - Smart caching and background updates
- **Image Optimization** - Next.js automatic optimization
- **Code Splitting** - Automatic by Next.js App Router
- **Bun Runtime** - Fast package management and execution

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

**Commit Convention:** We follow [Conventional Commits](https://www.conventionalcommits.org/)

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 👥 Authors

**Christopher Velazco**

---

## 🙏 Acknowledgments

- **Next.js** team for the amazing framework
- **tRPC** for end-to-end type safety
- **shadcn/ui** for beautiful components
- **Drizzle** team for the excellent ORM
- **Neon** for serverless PostgreSQL

---

## 📞 Support

For issues, questions, or suggestions:
- 📧 Email: support@entipedia.com
- 🐛 Issues: [GitHub Issues](https://github.com/your-repo/issues)
- 💬 Discussions: [GitHub Discussions](https://github.com/your-repo/discussions)

---

**Built with ❤️ using modern web technologies**
