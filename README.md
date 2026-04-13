<div align="center">
  <img src="frontend/src/style/images/logo.svg" width="100px" alt="Aiappsy ERP Logo" />
  <h1>Aiappsy ERP</h1>
  <p>Open Source ERP & CRM · Invoice · Quote · Accounting · Inventory</p>
  <p>
    <img src="https://img.shields.io/badge/Stack-MERN-blue?style=flat-square" />
    <img src="https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-61DAFB?style=flat-square&logo=react" />
    <img src="https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933?style=flat-square&logo=node.js" />
    <img src="https://img.shields.io/badge/Database-MongoDB-47A248?style=flat-square&logo=mongodb" />
    <img src="https://img.shields.io/badge/UI-Ant%20Design-0170FE?style=flat-square&logo=antdesign" />
    <img src="https://img.shields.io/badge/License-Fair--Code-orange?style=flat-square" />
  </p>
</div>

---

**Aiappsy ERP** is a production-ready, open-source ERP / CRM platform built on the MERN stack (MongoDB · Express.js · React 18 · Node.js) with Ant Design and Redux. It provides a comprehensive suite of business management tools, from invoicing and quoting to inventory and customer management — all fully containerized and ready for self-hosting.

---

## ✨ Features

| Module | Description |
| :--- | :--- |
| 📄 **Invoice Management** | Create, send, and track professional invoices |
| 💬 **Quote Management** | Generate and manage client quotations |
| 💳 **Payment Management** | Record and reconcile payments |
| 👤 **Customer Management** | Full CRM with client history and contacts |
| 📦 **Inventory Management** | Track products and stock levels |
| 📊 **Accounting** | Financial reporting and expense tracking |
| 🌍 **Multi-Language** | 10 supported languages (EN, DE, FR, ES, NL, DA, NO, PL, SV, EN-GB) |
| 🐳 **Docker Ready** | Full `docker-compose` setup for one-command deployment |

---

## 🌐 Supported Languages

| Language | Code |
| :--- | :--- |
| English (US) | `en_us` |
| English (UK) | `en_gb` |
| German | `de_de` |
| French | `fr_fr` |
| Spanish | `es_es` |
| Dutch | `nl_nl` |
| Danish | `da_dk` |
| Norwegian | `no_no` |
| Polish | `pl_pl` |
| Swedish | `sv_se` |

---

## 🚀 Quick Start (Docker)

The fastest way to get running:

```bash
# 1. Clone the repository
git clone https://github.com/aiappsy/ERP.git
cd ERP

# 2. Set up environment variables
cp backend/.env.example backend/.env
# Edit backend/.env with your JWT_SECRET and MongoDB URI

# 3. Launch all services
docker-compose up -d
```

The app will be available at:
- **Frontend**: `http://localhost:3000`
- **Backend API**: `http://localhost:8888`

---

## 🛠️ Local Development Setup

### Prerequisites
- Node.js `>= 20.9.0`
- MongoDB (local or [MongoDB Atlas](https://www.mongodb.com/cloud/atlas))

### Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your settings

npm install
npm run setup    # Initialize the database with default data
npm run dev      # Starts backend on http://localhost:8888
```

### Frontend

```bash
cd frontend
cp .env.example .env
# Edit .env: set VITE_BACKEND_SERVER=http://localhost:8888/

npm install
npm run dev      # Starts frontend on http://localhost:3000
```

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `DATABASE` | MongoDB connection string | `mongodb://localhost:27017/aiappsy-erp` |
| `JWT_SECRET` | Secret key for token signing | *(required)* |
| `PORT` | Server port | `8888` |
| `NODE_ENV` | `development` or `production` | `development` |
| `PUBLIC_SERVER_FILE` | Public URL of your backend | `http://localhost:8888/` |

### Frontend (`frontend/.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `VITE_BACKEND_SERVER` | Backend API URL | `http://localhost:8888/` |
| `VITE_FILE_BASE_URL` | URL for accessing uploaded files | `http://localhost:8888/` |

---

## ☁️ Production Deployment

See the full [**DEPLOYMENT.md**](./DEPLOYMENT.md) guide for step-by-step instructions on:
- 🟦 **Google Cloud (Cloud Run)**
- 🟩 **Coolify** (self-hosted VPS)
- 🍃 **MongoDB Atlas** configuration

---

## 🏗️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend Framework | React 18 + Vite 5 |
| UI Library | Ant Design 5 |
| State Management | Redux Toolkit |
| Backend Framework | Express.js 4 |
| Database | MongoDB 8 + Mongoose |
| ORM / ODM | Mongoose |
| Containerization | Docker + Docker Compose |
| Language (Frontend) | JavaScript (ES Modules) |
| Language (Backend) | Node.js (CommonJS) |

---

## 📜 License

Aiappsy ERP is released under the **Fair-Code License**.
Free for personal and commercial use. Modifications must remain open source.

---

<div align="center">
  <p>Built with ❤️ by the <a href="https://aiappsy.com">Aiappsy</a> team</p>
  <p>Questions? Contact us at <a href="mailto:hello@aiappsy.com">hello@aiappsy.com</a></p>
</div>
