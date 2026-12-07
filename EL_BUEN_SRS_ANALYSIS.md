# El Buen Massage Center — SRS Analysis & Implementation Plan

## Executive Summary

Your current Spa POS is a solid **full-stack foundation** (NestJS + React + Prisma + PostgreSQL) covering ~60% of the SRS requirements. The main gaps are **offline-first architecture**, **therapist rotation queue**, **hybrid session timer**, **editable payslip builder**, **AI summaries**, **manual expense logging**, and **daily uniform color theming**.

---

## Requirement Mapping Matrix

| SRS Module | Current Status | Gap Analysis | Priority |
|------------|----------------|--------------|----------|
| **1. Access Control & Offline-First** | ❌ Missing | No offline support, no role-based PIN override | 🔴 Critical |
| **2. Service Menu & Pricing** | ✅ Partial | Services exist but not fully editable in UI; missing add-ons/tips | 🟡 High |
| **3. Live Operations Dashboard** | ❌ Missing | No rotation queue, no real-time therapist board, no daily KPI strip | 🔴 Critical |
| **4. Order Flow (Reservations + Walk-ins)** | ✅ Partial | Appointments exist; missing walk-in flow, check-in conversion, hybrid timer | 🔴 Critical |
| **5. Therapist Profiles & Performance** | ✅ Partial | Staff page basic; missing attendance log, mishap log, graphs, AI summary, editable payslip | 🔴 Critical |
| **6. Manual Inventory & Expense Log** | ❌ Missing | Inventory tracks stock but not manual expense categories per SRS | 🟡 High |
| **7. Financial Reports** | ✅ Partial | Reports exist; missing net operating profit, expense+commission combo, Excel export | 🟡 High |
| **8. QoL: Uniform Color Theme** | ❌ Missing | No theming system | 🟢 Medium |
| **9. QoL: AI Spa Companion** | ❌ Missing | No AI integration | 🟢 Medium |

---

## Detailed Gap Analysis

### 🔴 CRITICAL: Offline-First Architecture (Module 1)
**SRS Requirement:** All bookings, active session timers, attendance toggles, checkout records save locally on tablet, auto-sync to cloud when reconnected.

**Current State:** Pure online web app. No service worker, no IndexedDB, no background sync.

**Implementation Needed:**
```
1. Add service worker (Workbox/Vite PWA plugin)
2. IndexedDB schema for: appointments, orders, cash_sessions, attendance, therapists
3. Background sync queue with conflict resolution (last-write-wins + server authority)
4. Network status indicator in header
5. "Pending sync" badges on records
```

### 🔴 CRITICAL: Live Operations Dashboard & Rotation Queue (Module 3)
**SRS Requirement:** 
- Daily Present/Absent check-in at shift open
- Live board: Available (green, sorted by rotation queue, next pinned top) vs In Session (amber/blue with live timer)
- Rotation queue logic: completing walk-in moves therapist to bottom; client request overrides with configurable rule
- Daily KPI strip: Active Sessions, Waiting Reservations, Today's Collected, Uncollected/Pending

**Current State:** DashboardPage shows basic stats only. No therapist board, no rotation queue, no attendance check-in.

**Implementation Needed:**
```
Backend:
- Add `attendance` table (already in schema ✓)
- Add `rotation_position` to Staff model
- Add `rotation_rule` to Setting (HOLD_POSITION | COUNT_AS_TURN)
- New endpoints: POST /attendance/check-in, GET /dashboard/live-board, POST /rotation/advance

Frontend:
- New LiveDashboardPage (replaces/current DashboardPage for front desk)
- Real-time updates via WebSocket/SSE
- Drag-to-reorder rotation queue (admin only)
```

### 🔴 CRITICAL: Hybrid Session Timer (Module 2.3)
**SRS Requirement:** Dual readout — Countdown (60:00 → 00:00) + Elapsed (00:00 ↑), turns red in overtime (+01:30), no screen lock.

**Current State:** No timer component exists.

**Implementation Needed:**
```
- New React component: HybridSessionTimer
- Props: durationMin, startTime, onComplete, onOvertime
- State: countdown, elapsed, isOvertime
- Persist to IndexedDB every 10s for offline recovery
- WebSocket sync for multi-device visibility
```

### 🔴 CRITICAL: Therapist Profiles + Editable Payslip Builder (Module 3)
**SRS Requirement:**
- Filterable by Weekly/Monthly/Custom date range
- Attendance history (Present/Absent/Late + exact dates)
- Workplace mishap/incident log (editable, timestamped)
- Daily assignment view (service, duration, start/end, gross, commission)
- Performance graphs: sessions + gross sales, period-over-period comparison
- AI Performance Summary card (plain English)
- Editable commission rates (global default + per-therapist override)
- **100% Editable Printable Payslip** (A4/PDF/Print) matching existing layout:
  - All labels & values editable before print
  - Earnings: Commission, Allowance, Additionals, [+ Add Custom Row]
  - Deductions: Cash Advance, Loan, Other, [+ Add Custom Row e.g., PhilHealth, SSS, PagIBIG]
  - Auto-summed totals (editable), Net Pay
  - Signature lines

**Current State:** StaffPage is basic list. No profiles, no attendance log, no mishap log, no graphs, no AI, no payslip builder.

**Implementation Needed:**
```
Backend:
- Add `TherapistProfile` aggregate endpoint
- Add `WorkplaceIncident` model (mishap log)
- Add `CommissionRule` per-therapist override (already in schema ✓)
- Add payslip generation endpoint (HTML → PDF via Puppeteer)
- AI summary: integrate with LLM API (structured prompt with therapist data)

Frontend:
- TherapistProfilePage with tabs: Overview, Attendance, Incidents, Assignments, Performance, Payslip
- EditablePayslipBuilder component (react-hook-form + dynamic rows)
- Print/PDF export with @media print styles
- Chart.js or Recharts for performance graphs
```

### 🟡 HIGH: Manual Expense Log (Module 4)
**SRS Requirement:** No auto-deduction. Manual entry with categories:
1. Massage Oils, Alcohol & Consumables
2. Bed Linens, Towels & Room Supplies
3. Cleaning, Laundry & Disinfectants
4. Utilities & Rent
5. Others / Special Expenses

Fields: Date, Category, Item Description, Supplier/Vendor, Quantity, Total Amount (₱), Payment Method, Notes.

**Current State:** Inventory tracks stock movements but not expense categories per SRS.

**Implementation Needed:**
```
Backend:
- Add `Expense` model (or extend StockMovement with expense_category enum)
- New endpoints: CRUD /expenses, GET /reports/expenses
- Expense categories as Setting or enum

Frontend:
- ExpenseLogPage with category filter, date range, Excel export
- Quick-add modal matching SRS fields
```

### 🟡 HIGH: Financial Reports Enhancement (Module 5)
**SRS Requirement:**
- Date ranges: Today, Weekly (Weeks 1-5), Monthly, Custom
- Metrics: Gross Sales Billed vs Collected vs Uncollected/Pending; Payment Method Breakdown; Total Combined Expenses (Manual Operating Expenses + Therapist Commissions & Allowances); Net Operating Profit & Profit Margin %
- One-click Excel (.xlsx) / CSV export matching workbook tabs (Dashboard, Sales Log, Expense Log, Staff Payroll)

**Current State:** ReportsPage has basic sales, payment methods, top services. Missing: uncollected/pending, combined expenses, net profit, Excel export.

**Implementation Needed:**
```
Backend:
- New report endpoints with computed metrics
- ExcelJS for .xlsx export with multiple sheets
- Net Operating Profit = Collected Revenue - (Manual Expenses + Commissions + Allowances)

Frontend:
- Enhanced ReportsPage with date range presets
- KPI cards for Gross Billed / Collected / Pending / Net Profit / Margin %
- Export button → triggers backend Excel generation
```

### 🟢 MEDIUM: Daily Uniform Color Theme (Module 6.1)
**SRS Requirement:** Admin assigns color per day (Mon-Sun). POS auto-updates primary UI theme color (headers, highlights, primary buttons) to match. Preserve high-contrast readability. Manual override toggle.

**Current State:** Tailwind config only, no dynamic theming.

**Implementation Needed:**
```
- Setting table: uniform_color_monday ... uniform_color_sunday (hex)
- CSS custom properties for primary/accent colors
- ThemeProvider context applying day's color on load
- Admin UI: color picker per day + override toggle
- Ensure WCAG AA contrast for text on colored backgrounds
```

### 🟢 MEDIUM: AI Spa Companion (Module 6.2)
**SRS Requirement:** Conversational assistant accessible from dashboard. Owner/Manager asks natural questions: "Who had highest sales this week?", "Net profit Dec 1-15?", "Summarize Elena's performance this month".

**Current State:** No AI integration.

**Implementation Needed:**
```
- Backend: /ai/ask endpoint → constructs context (recent reports, therapist data) → calls LLM API → returns answer
- Frontend: Floating chat widget or modal
- Pre-defined prompt templates for common queries
- Rate limiting & cost control
```

---

## Database Schema Additions

```prisma
// Add to schema.prisma

model WorkplaceIncident {
  id          String   @id @default(cuid())
  type        String   // MISHAP | COMPLAINT | COMMENDATION
  description String
  date        DateTime @db.Date
  staffId     String
  staff       Staff    @relation(fields: [staffId], references: [id])
  createdById String
  createdBy   User     @relation(fields: [createdById], references: [id])
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@index([staffId, date])
}

model Expense {
  id            String   @id @default(cuid())
  date          DateTime @db.Date
  category      ExpenseCategory
  description   String
  supplier      String?
  quantity      Decimal? @db.Decimal(10,3)
  totalAmount   Int      // centavos
  paymentMethod PaymentMethod
  notes         String?
  branchId      String
  branch        Branch   @relation(fields: [branchId], references: [id])
  createdById   String
  createdBy     User     @relation(fields: [createdById], references: [id])
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@index([branchId, date])
  @@index([category])
}

enum ExpenseCategory {
  OILS_CONSUMABLES
  LINENS_TOWELS_ROOM
  CLEANING_LAUNDRY
  UTILITIES_RENT
  OTHER
}

model UniformTheme {
  id        String   @id @default(cuid())
  dayOfWeek Int      // 0=Sun ... 6=Sat
  colorHex  String   // #1a5c2e
  branchId  String
  branch    Branch   @relation(fields: [branchId], references: [id])
  isActive  Boolean  @default(true)

  @@unique([branchId, dayOfWeek])
}

model RotationRule {
  id        String   @id @default(cuid())
  branchId  String   @unique
  branch    Branch   @relation(fields: [branchId], references: [id])
  rule      RotationRuleType @default(COUNT_AS_TURN)
}

enum RotationRuleType {
  HOLD_POSITION
  COUNT_AS_TURN
}

// Add to Staff model:
model Staff {
  // ... existing fields
  rotationPosition Int @default(0)
}
```

---

## Frontend Architecture Changes

### New Pages to Create
```
apps/web/src/features/
├── live-dashboard/
│   ├── LiveDashboardPage.tsx          # Main front-desk screen
│   ├── TherapistBoard.tsx             # Green/amber cards with rotation order
│   ├── RotationQueue.tsx              # Draggable queue (admin)
│   ├── AttendanceCheckIn.tsx          # Present/Absent toggle modal
│   └── KPIStrip.tsx                   # Active/Waiting/Collected/Pending
├── therapist-profile/
│   ├── TherapistProfilePage.tsx       # Tabbed container
│   ├── AttendanceTab.tsx              # History + calendar view
│   ├── IncidentsTab.tsx               # Mishap log CRUD
│   ├── AssignmentsTab.tsx             # Daily session log
│   ├── PerformanceTab.tsx             # Graphs + period comparison
│   ├── AISummaryCard.tsx              # AI-generated summary
│   └── PayslipBuilder.tsx             # 100% editable payslip
├── expense-log/
│   ├── ExpenseLogPage.tsx             # List + filters + export
│   └── ExpenseForm.tsx                # Modal per SRS fields
├── reports-enhanced/
│   └── ReportsPage.tsx                # Enhanced with net profit, Excel export
├── ai-companion/
│   └── AIChatWidget.tsx               # Floating chat
└── settings/
    └── UniformThemeSettings.tsx       # Color picker per day
```

### New Components
```
apps/web/src/components/
├── timer/
│   └── HybridSessionTimer.tsx         # Dual countdown + elapsed
├── payslip/
│   ├── PayslipEditor.tsx              # Dynamic rows, editable labels
│   ├── PayslipPreview.tsx             # A4 print layout
│   └── PayslipPDFExport.tsx           # Puppeteer/html2canvas
├── charts/
│   ├── PerformanceBarChart.tsx        # Sessions + revenue
│   └── PeriodComparisonChart.tsx      # This vs Last period
└── ui/
    ├── ColorPicker.tsx                # For uniform themes
    └── NetworkStatusIndicator.tsx     # Online/offline badge
```

### Offline-First Infrastructure
```
apps/web/
├── public/sw.js                       # Workbox service worker
├── src/lib/
│   ├── indexedDB.ts                   # Dexie.js wrapper
│   ├── syncQueue.ts                   # Background sync manager
│   └── network.ts                     # Online/offline detection
├── vite.config.ts                     # + VitePWA plugin
└── src/hooks/
    ├── useOfflineMutation.ts          # Optimistic updates + queue
    └── useSyncedQuery.ts              # Query with local fallback
```

---

## Backend API Endpoints to Add

| Module | Endpoint | Description |
|--------|----------|-------------|
| **Attendance** | `POST /attendance/check-in` | Bulk Present/Absent for shift |
| | `GET /attendance/today` | Today's attendance status |
| **Live Dashboard** | `GET /dashboard/live-board` | Therapists with rotation position, current session, timer |
| | `GET /dashboard/kpi-strip` | Active, Waiting, Collected, Pending |
| **Rotation** | `POST /rotation/advance` | Move completed therapist to bottom |
| | `POST /rotation/request` | Client request override |
| | `GET /settings/rotation-rule` | Get/Set HOLD_POSITION \| COUNT_AS_TURN |
| **Hybrid Timer** | `POST /sessions/start` | Create session with timer state |
| | `PATCH /sessions/:id/tick` | Persist timer state (offline sync) |
| | `POST /sessions/:id/complete` | Stop timer, log end time |
| **Therapist Profile** | `GET /therapists/:id/profile?range=week\|month\|custom` | Aggregate profile data |
| | `GET /therapists/:id/incidents` | Workplace incidents |
| | `POST /therapists/:id/incidents` | Add incident |
| | `GET /therapists/:id/performance?from&to` | Graph data + period comparison |
| | `GET /therapists/:id/ai-summary?from&to` | AI-generated summary |
| **Payslip** | `GET /therapists/:id/payslip?periodStart&periodEnd` | Payslip data (editable) |
| | `POST /therapists/:id/payslip/generate` | Generate PDF |
| **Expenses** | `CRUD /expenses` | Manual expense log |
| | `GET /reports/expenses?from&to` | Expense summary by category |
| **Financial Reports** | `GET /reports/financial?from&to&preset` | Gross/Collected/Pending/Net Profit/Margin |
| | `GET /reports/financial/export?from&to` | Excel (.xlsx) multi-sheet |
| **Uniform Theme** | `CRUD /settings/uniform-theme` | Color per day |
| **AI Companion** | `POST /ai/ask` | Natural language query → answer |

---

## Implementation Phases

### Phase 1: Foundation (Week 1-2) 🔴
- [ ] PWA/Offline infrastructure (service worker, IndexedDB, sync queue)
- [ ] Network status indicator
- [ ] Database migrations for new models
- [ ] Basic attendance check-in endpoint + UI

### Phase 2: Live Dashboard & Rotation (Week 2-3) 🔴
- [ ] Live dashboard page with real-time therapist board
- [ ] Rotation queue logic (advance, client request override)
- [ ] Daily KPI strip
- [ ] WebSocket/SSE for real-time updates

### Phase 3: Order Flow & Hybrid Timer (Week 3-4) 🔴
- [ ] Walk-in intake flow (integrate with rotation queue)
- [ ] Reservation check-in → active order conversion
- [ ] HybridSessionTimer component (countdown + elapsed + overtime)
- [ ] Offline timer persistence
- [ ] Checkout with payment methods (Cash, GCash, Bank Transfer, Unpaid)

### Phase 4: Therapist Profiles & Payslip (Week 4-6) 🔴
- [ ] TherapistProfilePage with tabs
- [ ] Attendance history view
- [ ] Workplace incident log (CRUD)
- [ ] Daily assignments log
- [ ] Performance graphs (Recharts) + period comparison
- [ ] AI summary integration
- [ ] **Editable Payslip Builder** (dynamic rows, print/PDF)
- [ ] Commission rate management (global + per-therapist)

### Phase 5: Expenses & Financial Reports (Week 6-7) 🟡
- [ ] ExpenseLogPage with SRS categories
- [ ] Enhanced financial reports (Gross/Collected/Pending/Net Profit/Margin)
- [ ] Excel export (Dashboard, Sales Log, Expense Log, Staff Payroll sheets)

### Phase 6: QoL Features (Week 7-8) 🟢
- [ ] Daily uniform color theme system
- [ ] AI Spa Companion chat widget
- [ ] Polish, testing, documentation

---

## Key Technical Decisions

| Decision | Recommendation | Rationale |
|----------|----------------|-----------|
| **Offline DB** | Dexie.js (IndexedDB wrapper) | Type-safe, reactive, good React integration |
| **Sync Strategy** | Optimistic UI + background sync queue | Best UX for POS; conflict resolution via server authority |
| **Real-time** | Socket.io (WebSocket) | Bidirectional, rooms for branch isolation |
| **Charts** | Recharts | React-native, lightweight, good customization |
| **PDF Generation** | Puppeteer (backend) + @media print (frontend fallback) | Pixel-perfect payslip matching existing layout |
| **AI Integration** | Structured prompt → LLM API (OpenAI/Anthropic) | Controlled context, cost-effective |
| **Excel Export** | ExcelJS | Multi-sheet, styling, streaming for large datasets |
| **Theming** | CSS Custom Properties + Tailwind `arbitrary values` | Dynamic without rebuild, works with dark mode |

---

## Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| Offline sync conflicts | Data loss | Server-authoritative; last-write-wins with user notification |
| Timer drift across devices | Billing disputes | Single source of truth (server); client syncs every 10s |
| Payslip layout mismatch | Compliance issues | Pixel-perfect Puppeteer template; print preview before PDF |
| AI hallucinations | Wrong business decisions | Structured prompts with data injection; cite sources; low temperature |
| Performance on low-end tablets | UX degradation | Code splitting; lazy load charts/AI; virtualized lists |

---

## Estimated Effort

| Phase | Backend (days) | Frontend (days) | Total |
|-------|----------------|-----------------|-------|
| 1: Foundation | 3 | 4 | 7 |
| 2: Live Dashboard | 4 | 5 | 9 |
| 3: Order Flow + Timer | 3 | 6 | 9 |
| 4: Therapist Profiles + Payslip | 5 | 10 | 15 |
| 5: Expenses + Reports | 4 | 4 | 8 |
| 6: QoL Features | 2 | 4 | 6 |
| **Total** | **21** | **33** | **~54 days** |

---

## Next Steps

1. **Confirm priority** — Which modules are must-have for MVP vs Phase 2?
2. **Set up PWA** — Add `vite-plugin-pwa` and configure service worker
3. **Run migrations** — Add new Prisma models
4. **Start Phase 1** — Offline infrastructure + attendance check-in

Would you like me to start implementing any specific phase? I can begin with:
- **Phase 1**: PWA/offline setup + attendance check-in
- **Phase 2**: Live dashboard with rotation queue
- **Phase 3**: Hybrid session timer component

Or would you prefer a detailed spec document for any single module first?