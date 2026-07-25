# 💼 EMS Core — Enterprise Employee Management & Agency Payroll System

[![React](https://img.shields.io/badge/React-19.0-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![IndexedDB](https://img.shields.io/badge/Storage-IndexedDB%20v2-10B981)](https://dexie.org/)
[![PWA](https://img.shields.io/badge/PWA-Installable-4F46E5?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **EMS Core** is a modern, offline-first Enterprise Employee Management & Agency Payroll Platform built with **React 19, TypeScript, Vite, and Dexie.js (IndexedDB)**. It combines real-time reactive data updates, mobile PWA responsiveness, mandatory business validations (GST/Aadhar), and automated professional Excel payroll generation.

---

## 📌 GitHub Repository Short Description (About Section)
> *An offline-first, real-time reactive Employee Management & Payroll System (PWA) built with React 19, TypeScript, and IndexedDB. Features live salary aggregation, GST/Aadhar validation, desktop/mobile responsive UI, and automated Excel dashboard exports.*

---

## ✨ Key Features & Capabilities

### ⚡ Real-Time Reactive Live Update System
- **Zero Page Refresh:** Powered by Dexie `useLiveQuery` observables. Any data change (marking attendance, giving an advance, adding staff) instantly updates metrics, cards, and payslips in real-time across all views.
- **Visual Live Sync Indicator:** Includes a top-bar pulsing status badge confirming active real-time IndexedDB subscriptions.

### 📱 Responsive Cross-Platform UI (Web & Mobile App)
- **Mobile PWA & Native Feel:** Installable on iOS (Safari) and Android (Chrome) as a standalone home-screen application with offline caching (`vite-plugin-pwa` + Service Worker).
- **Adaptive Layouts:**
  - **Desktop (>768px):** Left Sidebar Navigation, sticky multi-column Attendance Matrix Table, and centered Glassmorphism Modals.
  - **Mobile (≤768px):** Bottom Glass Navigation Bar, per-employee **Attendance Accordion Day Grid**, stacked summary cards, and native **Bottom Sheet Modals**.
- **Touch & Accessibility:** Touch target optimization (≥44px) and input font locking (`16px`) to prevent mobile auto-zoom.

### 🛡️ Enterprise Field Validation Engine
- **Mandatory GST Registration:** Enforces Indian 15-character GST format regex (`27AAPFU0939F1ZV`) with live character counters and uniqueness checks across companies.
- **Aadhar Verification:** Enforces 12-digit numeric format with DB uniqueness validation to prevent duplicate worker registration.
- **Salary & Advance Caps:** Validates cash advances against employee base monthly salary limits, date ranges, and future-date boundaries.

### 📊 Professional Excel Payroll Export
- **Automated Dashboard Generation:** Generates styled `.xlsx` workbooks using `exceljs` with custom header palettes, workable day math, advance deductions, net payable calculations, and visual completion confetti.

---

## 🏗️ 2D System Architecture

```
+------------------------------------------------------------------------------+
|                           CLIENT / PRESENTATION LAYER                        |
|                                                                              |
|  +-----------------------------------+  +---------------------------------+  |
|  |     DESKTOP VIEW (Width >768px)   |  |   MOBILE VIEW (Width <=768px)   |  |
|  |  * Left Sidebar Navigation        |  |  * Bottom Glass Navigation Bar  |  |
|  |  * Sticky Attendance Matrix Table |  |  * Employee Accordion Day Grid  |  |
|  |  * Centered Glass Modals          |  |  * Native Bottom Sheet Modals   |  |
|  +-----------------------------------+  +---------------------------------+  |
+--------------------------------------++--------------------------------------+
                                       ||
                                       || [User Actions / Event Triggers]
                                       \/
+------------------------------------------------------------------------------+
|                         APPLICATION & VALIDATION LAYER                       |
|                                                                              |
|  * Form Validation Engine (GST 15-char Regex, 12-digit Aadhar, Salary Caps)  |
|  * ExcelJS Export Engine (Formatted Workbooks & Net Disbursed Math)          |
+--------------------------------------++--------------------------------------+
                                       ||
                                       || [Live Data Pipeline]
                                       \/
+------------------------------------------------------------------------------+
|                     LIVE REACTIVE LAYER (Dexie useLiveQuery)                 |
|                                                                              |
|  * Listens to IndexedDB Mutations in Real-Time (Zero Page Refresh)           |
|  * Auto-computes Gross Payroll, Net Pay, Attendance Rates, & Payslips        |
+--------------------------------------++--------------------------------------+
                                       ||
                                       || [IndexedDB Transactions]
                                       \/
+------------------------------------------------------------------------------+
|                      OFFLINE PERSISTENCE LAYER (IndexedDB v2)                |
|                                                                              |
|   companies DB    |    employees DB    |    attendance DB & transactions DB   |
+------------------------------------------------------------------------------+
```

---

## 🛠️ Technology Stack

| Category | Technology |
|---|---|
| **Core Framework** | React 19, TypeScript 5, Vite 6 |
| **Database & ORM** | Dexie.js v4 (IndexedDB) + `dexie-react-hooks` |
| **PWA & Offline** | `vite-plugin-pwa`, Workbox Service Worker |
| **Styling** | Vanilla CSS Tokens (Glassmorphism, Dark/Light Mode, Mobile Sheets) |
| **Icons & UI** | Lucide React |
| **Export & Reporting** | ExcelJS, FileSaver |

---

## 🚀 Getting Started

### Prerequisites
- **Node.js**: v18.0 or higher
- **npm**: v9.0 or higher

### Local Development Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/EMS.git
   cd EMS
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the local development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

4. **Build for production:**
   ```bash
   npm run build
   ```

---

## 📦 Deployment Options

Detailed step-by-step instructions are available in [Deploye-app.txt](Deploye-app.txt).

- **Vercel / Netlify Web Hosting:** Import Git repo -> Set build command `npm run build` -> Output directory `dist`.
- **Mobile PWA Install:** Open deployed HTTPS URL on phone -> Tap **"Add to Home Screen"**.
- **Android APK / iOS App:** Package Vite `dist` with Capacitor JS (`npx cap add android && npx cap open android`).

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
