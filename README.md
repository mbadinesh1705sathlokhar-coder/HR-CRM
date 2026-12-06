# Sathlokhar - HR Recruiter CRM & Candidate Management System

A full-stack HR Recruiter application featuring an **Express & Sequelize (MySQL)** backend and a modern **Angular (v21)** frontend client.

---

## 🚀 Architecture Overview

- **Frontend (`/client`)**:
  - **Framework**: Angular 21 with Standalone Components & Signals
  - **Styles**: Custom modern CSS Design System with Plus Jakarta Sans typography, Bootstrap Icons, responsive flex/grid layouts, smooth animations, and status color coding
  - **Features**:
    - **Interactive Pipeline Dashboard**: Real-time metric cards for `Total`, `Applied`, `Screening`, `Interview`, `Selected`, and `Rejected` candidates (clicking any card automatically filters the list).
    - **Dual View Modes**: Switch seamlessly between a high-density **Data Table** and a visual **Card Grid**.
    - **Recruiter Search & Filters**: Live search across Name, Email, Phone, Target Role, and Skills.
    - **Multi-Sort & Pagination**: Sort by Newest, Oldest, Experience (High to Low), Experience (Low to High), with configurable page sizing (5, 10, 25, 50).
    - **1-Click Pipeline Progression**: Quick-update status dropdowns directly from rows and cards.
    - **Candidate Dossier Modal**: Comprehensive profile viewer with an interactive 4-stage pipeline stepper, direct contact shortcuts (`mailto:` & `tel:`), skills breakdown, and inline recruiter remarks editor.
    - **Add & Edit Candidate Modal**: Reactive forms with validation, pre-configured role suggestions, and quick-add skill tags.
    - **Safe Deletion Modal**: Protective confirmation modal before permanently removing candidate records.
    - **Floating Toast Alerts**: Instant feedback for successful actions and errors.

- **Backend (`/server/server`)**:
  - **Runtime**: Node.js & Express
  - **ORM**: Sequelize with MySQL dialect
  - **Database**: MySQL database (`recruitpro`)
  - **Routes**:
    - `GET /candidates`: Paginated list with search, status filtering, and sorting
    - `GET /candidates/:id`: Retrieve single candidate profile
    - `POST /candidates`: Create new candidate record
    - `PUT /candidates/:id`: Update candidate details and recruitment stage
    - `DELETE /candidates/:id`: Remove candidate record

---

## 🛠️ Getting Started

### 1. Start the Backend Server

```bash
cd server/server
npm start
```

The Express server will start on port `5000`:
- **API URL**: `http://localhost:5000`
- **Database**: Automatically connects and synchronizes models with MySQL.

### 2. Start the Angular Client

Open a second terminal window:

```bash
cd client
npm start
```

- **Application URL**: `http://localhost:4200`
- The client is pre-configured to communicate with the backend at `http://localhost:5000`.

---

## 📁 Project Structure

```text
HR CRM/
├── client/                               # Angular 21 Client Application
│   ├── src/
│   │   ├── app/
│   │   │   ├── components/
│   │   │   │   ├── candidate-list/       # Core recruiter dashboard & table/grid
│   │   │   │   ├── candidate-form-modal/ # Create & edit candidate modal
│   │   │   │   ├── candidate-detail-modal/# Detailed profile dossier & pipeline stepper
│   │   │   │   └── toast-container/      # Floating notifications
│   │   │   ├── models/                   # TypeScript interfaces & types
│   │   │   ├── services/                 # CandidateService & ToastService
│   │   │   ├── app.routes.ts             # Application routing
│   │   │   └── app.config.ts             # HTTP & provider setup
│   │   ├── environments/                 # API endpoint environments
│   │   ├── styles.css                    # Design system & tokens
│   │   └── index.html                    # Fonts & icon libraries
│   ├── proxy.conf.json                   # Dev proxy configuration
│   └── package.json
└── server/
    └── server/                           # Express Backend
        ├── config/db.js                  # Sequelize MySQL connection
        ├── controller/candidateController.js # Candidate CRUD logic
        ├── models/Candidate.js           # Candidate Sequelize model
        ├── routes/candidateRoutes.js     # API endpoints
        ├── server.js                     # Server entry point
        └── .env                          # Server configuration
```
