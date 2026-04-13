# Aiappsy ERP — Frontend

The frontend is a **React 18 + Vite 5** single-page application using **Ant Design** for the UI and **Redux Toolkit** for state management.

> For full project setup instructions, see the [root README](../README.md) or the [DEPLOYMENT.md](../DEPLOYMENT.md) guide.

---

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Environment Variables

Create a `.env` file in this directory (copy from `.env.example`):

```env
VITE_BACKEND_SERVER=http://localhost:8888/
VITE_FILE_BASE_URL=http://localhost:8888/
```

## Supported Languages

The app includes translation files for 10 locales located in `src/locale/translation/`:

`en_us` · `en_gb` · `de_de` · `fr_fr` · `es_es` · `nl_nl` · `da_dk` · `no_no` · `pl_pl` · `sv_se`

## Tech Stack

- **React 18** + **Vite 5**
- **Ant Design 5**
- **Redux Toolkit**
- **React Router 6**
- **Axios**

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start development server on `http://localhost:3000` |
| `npm run build` | Build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
