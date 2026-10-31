# Wonderchef Assistant

**Production URL**: [https://wcf-phi.vercel.app](https://wcf-phi.vercel.app)

**Wonderchef Assistant** is an Android-first, offline-capable Progressive Web Application (PWA) tailored specifically for Wonderchef distributors. It provides sub-second product search across the entire Wonderchef catalogue, complete pricing visibility (including distributor internal costs), manual customer quotation generation, promotional offer management, and one-tap professional WhatsApp price response sharing.

---

## 🚀 Key Capabilities & Design Highlights

1. **15-Second Performance Guarantee**
   - Distributor can search any product (by full/partial name, SKU, or category) and generate a customized WhatsApp price quotation within **under 15 seconds**.
   - Client-side offline indexing via **IndexedDB (Dexie.js)** with pre-compiled search tokens.
   - Built-in phonetic and culinary spelling variation handling (e.g. `air fryer` / `air frier`, `kettle` / `ketle`, `pan` / `panv`, `blender` / `nutri-blend`).

2. **Accurate Seed Database (401 Products)**
   - Pre-seeded with all 401 products directly from `Book1.xlsx`.
   - Preserves exact SKUs, official product names, categories, MOP, MRP, Distributor Amount, Member Amount, Unit, and Remarks.

3. **Multiple Product Selection & Quotation Cart**
   - Pick products across different categories.
   - Adjust quantities (1, 2, 5...) and enter custom customer selling prices manually.
   - Automatic line-item subtotals and grand total calculation.
   - Quotation state persists across screen transitions and app minimizes.

4. **WhatsApp Sharing with STRICT PRIVACY PROTECTION**
   - Generates clean, professional WhatsApp text messages with itemized pricing, quantities, and grand total.
   - **Internal Confidentiality Guarantee**: Internal prices (`DistributorAmount` and `MemberAmount`) are **strictly excluded by default** from all customer-facing messages.
   - Live editable message preview allows adding customer names or personalized greetings before sending.
   - Uses Android native **Web Share API** (`navigator.share`) to open WhatsApp directly, with seamless clipboard and WhatsApp URL fallbacks.

5. **Promotional Offers Management**
   - Create, edit, and schedule promotional offers with custom validity dates (`startDate` and `endDate`).
   - One-tap activation / deactivation toggle.
   - Purge expired promotional offers with a single tap.
   - **Offer Isolation Guarantee**: Promotional offers never overwrite original base prices (MRP, MOP, or Distributor costs) and are preserved during future Excel re-imports.

6. **Excel Import, Export & Data Backup**
   - **Update & Merge Mode**: Imports updated price lists by matching SKUs, adding new items while keeping existing offers safe.
   - **Full Replacement Mode**: Option to completely reload the catalogue.
   - **Duplicate Detection**: Validates workbook integrity and detects duplicate SKUs.
   - **Export to Excel**: Exports the current local catalogue to standard `.xlsx`.
   - **JSON Backup & Restore**: One-click full snapshot backup of all products and custom offers.

7. **100% Offline PWA**
   - Built-in Service Worker with CacheFirst / StaleWhileRevalidate strategies.
   - Standalone Android display mode, high-resolution maskable app icons, splash screen, and safe-area notch handling.

---

## 🛠️ Technology Stack

- **Framework**: React 18 + TypeScript + Vite 6
- **Styling**: Tailwind CSS
- **Local Database**: IndexedDB with Dexie.js
- **Excel Engine**: SheetJS (`xlsx`)
- **PWA / Service Worker**: `vite-plugin-pwa` + Workbox
- **Icons**: Lucide Icons
- **Testing**: Vitest

---

## 📦 Local Development & Production Build Commands

All commands run using Node.js and npm in the project directory:

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Server
```bash
npm run dev
```
Opens local development server at `http://localhost:5173`.

### 3. Run Automated QA Tests
```bash
npm test
```
Executes all 22 Vitest integration and business logic tests.

### 4. Build for Production
```bash
npm run build
```
Generates the optimized standalone PWA in the `dist/` directory with code splitting and Service Worker precache.

### 5. Preview Production Build Locally
```bash
npm run preview
```

---

## 📱 Android Installation Instructions (PWA)

Wonderchef Assistant is configured as an Android-installable Progressive Web Application (PWA) that installs directly without requiring the Google Play Store:

1. **Access the Application**:
   - Host the `dist/` folder on any HTTPS web host (e.g. Vercel, Netlify, Cloudflare Pages, GitHub Pages) or access your local network IP over HTTPS/localhost.
2. **Open in Chrome on Android**:
   - Open Chrome on your Android smartphone and navigate to the application URL.
3. **Install the App**:
   - Tap the top banner: **"Install Wonderchef App"** OR tap the Chrome menu (three dots in the upper right corner) and select **"Install App"** (or **"Add to Home screen"**).
4. **Launch**:
   - The Wonderchef Assistant app icon will appear on your Android home screen and in your app drawer.
   - Tap to launch: it opens in full-screen standalone mode without any browser address bar or controls, feeling just like a native Android app.
   - Works 100% offline without requiring internet.

---

## 📊 Excel Import & Data Management Guide

### Importing a New Excel File
1. Navigate to the **Data** tab in the bottom navigation bar.
2. Under **Import Excel Workbook**, tap **"Select Excel File to Import"**.
3. Choose the updated `.xlsx` or `.xls` file from your device.
4. The application previews valid products, detects duplicate SKUs, and displays an import preview.
5. Select **"Update & Merge"** (preserves existing items and promotional offers) or **"Full Replacement"**.
6. Tap **"Commit Import"**.

### Creating Backups
1. On the **Data** tab, tap **"Full Backup"** to download a `.json` snapshot of your catalogue and promotional offers.
2. To restore, tap **"Restore from JSON Backup File"** and select your previous backup.

---

## 🔒 Confidential Pricing Safeguard

- **Distributor Cost** (`DistributorAmount`) and **Member Cost** (`MemberAmount`) are strictly tagged as confidential internal distributor pricing.
- In the **Product Details** view, they are highlighted with a lock icon.
- In the **WhatsApp Share** modal, these internal values are excluded by default. They can only be included if the distributor manually checks the explicit override box in the configuration drawer.
