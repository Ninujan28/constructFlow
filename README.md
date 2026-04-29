# Inventory Management System

A modern, full-stack inventory management system built with Next.js 14, MongoDB, and TypeScript.

## Features

- **Dashboard**: Overview of inventory status, equipment, alerts, and recent activity
- **Inventory Management**: Track items with categories, stock levels, and transaction history
- **Equipment Management**: Manage equipment with maintenance schedules and status tracking
- **User Management**: Role-based access control with 7 different user roles
- **Alerts System**: Low stock alerts, expiry notifications, and maintenance reminders
- **Authentication**: Secure login with NextAuth.js and JWT sessions

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: NextAuth.js v5 (beta)
- **Styling**: Tailwind CSS + shadcn/ui components
- **Forms**: React Hook Form + Zod validation
- **Icons**: Lucide React
- **Notifications**: React Hot Toast

## Prerequisites

- Node.js 18.x or later
- MongoDB (local or Atlas)
- npm or yarn

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd inventory-react
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file and fill in your values:

```bash
cp .env.example .env.local
```

Required environment variables:

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB connection string |
| `NEXTAUTH_SECRET` | Secret for JWT encryption (generate with `openssl rand -base64 32`) |
| `NEXTAUTH_URL` | Your application URL (e.g., `http://localhost:3000`) |

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Deployment to Vercel

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin <your-github-repo>
git push -u origin main
```

### 2. Import to Vercel

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click "Add New Project"
3. Import your GitHub repository
4. Configure environment variables:
   - `MONGODB_URI`: Your MongoDB Atlas connection string
   - `NEXTAUTH_SECRET`: A secure random string
   - `NEXTAUTH_URL`: Your Vercel deployment URL (e.g., `https://your-app.vercel.app`)
5. Click "Deploy"

### MongoDB Atlas Setup

1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Create a database user with read/write permissions
3. Whitelist `0.0.0.0/0` in Network Access (or use Vercel's IP addresses)
4. Get your connection string from "Connect" > "Connect your application"

## User Roles

| Role | Permissions |
|------|-------------|
| `super_admin` | Full system access, manage all users |
| `admin` | Manage users (except super admins), full data access |
| `manager` | Manage inventory/equipment, approve transactions |
| `inventory_staff` | Manage inventory items and transactions |
| `equipment_staff` | Manage equipment and maintenance |
| `viewer` | Read-only access to data |
| `user` | Limited dashboard access |

## Project Structure

```
src/
├── app/
│   ├── (auth)/          # Auth pages (login, signup, etc.)
│   ├── (dashboard)/     # Protected dashboard pages
│   └── api/             # API routes
├── components/
│   ├── dashboard/       # Dashboard-specific components
│   └── ui/              # shadcn/ui components
├── lib/
│   ├── auth.ts          # NextAuth configuration
│   ├── db.ts            # MongoDB connection
│   └── utils.ts         # Utility functions
├── models/              # Mongoose models
└── types/               # TypeScript types
```

## API Routes

| Route | Methods | Description |
|-------|---------|-------------|
| `/api/auth/*` | Various | NextAuth.js authentication |
| `/api/dashboard` | GET | Dashboard statistics |
| `/api/inventory` | GET, POST | List/create inventory items |
| `/api/inventory/[id]` | GET, PUT, DELETE | Single item operations |
| `/api/inventory/[id]/transactions` | GET, POST | Stock adjustments |
| `/api/equipment` | GET, POST | List/create equipment |
| `/api/equipment/[id]` | GET, PUT, DELETE | Single equipment operations |
| `/api/equipment/[id]/maintenance` | GET, POST | Maintenance records |
| `/api/categories` | GET, POST | Manage categories |
| `/api/users` | GET, POST | User management |
| `/api/alerts` | GET, POST | Alert management |

## Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

## License

MIT
