# Nutrify Backend Architecture

Nutrify runs a modular **Node.js + Express + Mongoose (MongoDB)** backend (`Nutrify Super Backend` v2.0.0) that serves REST APIs, manages authentication and nutrition analytics, integrates two-way WhatsApp Cloud API support, and optionally hosts the built React SPA (`client/dist`) in production.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    Client["Client Browser / React SPA"] --> Express["Express App (createApp in src/app.js)"]

    subgraph Middleware["Security & Request Pipeline"]
        TrustProxy["app.set('trust proxy', 1)"]
        JSON["express.json (limit: 2mb)"]
        Helmet["helmet (CSP directives)"]
        CORS["cors"]
        Limiter["authLimiter (express-rate-limit)"]
        Auth["authenticate & requireAdmin (src/middleware/auth.js)"]
        Validate["validateBody (src/middleware/validate.js)"]
        Async["asyncHandler & errorHandler"]
    end

    Express --> Middleware

    subgraph Routes["Express Route Modules (src/routes/)"]
        RAuth["/api/auth -> authRoutes.js"]
        RFood["/api/foods -> foodRoutes.js"]
        RTrack["/api/tracks -> trackRoutes.js"]
        RAnalytics["/api/analytics -> analyticsRoutes.js"]
        RProgress["/api/progress -> progressRoutes.js"]
        RRecipe["/api/recipes -> recipeRoutes.js"]
        RContact["/api/contact -> contactRoutes.js"]
        RAdmin["/api/admin -> adminRoutes.js"]
        RLegacy["/ -> legacyRoutes.js"]
    end

    Middleware --> Routes

    subgraph Controllers["Domain Controllers & Services"]
        Ctrl["src/controllers/*Controller.js"]
        NutriUtil["src/utils/nutrition.js (BMI, TDEE, Date Normalization)"]
        TokenUtil["src/utils/tokens.js (JWT Access/Refresh, SHA-256 Reset)"]
        SeedUtil["src/utils/seed.js (ensureSeedData)"]
        WA["src/services/whatsappService.js"]
    end

    Routes --> Ctrl
    Ctrl --> NutriUtil
    Ctrl --> TokenUtil
    Ctrl --> WA

    subgraph Data["Persistence & External Services"]
        Mongo["MongoDB via Mongoose (src/config/db.js)"]
        Uploads["Local Disk (/uploads static assets)"]
        MetaWA["Meta WhatsApp Cloud API (graph.facebook.com v20.0)"]
    end

    Ctrl --> Mongo
    SeedUtil --> Mongo
    Ctrl --> Uploads
    WA --> MetaWA
```

---

## 2. Startup Lifecycle (`index.js` -> `src/app.js`)

1. `index.js` loads environment variables (`dotenv`), connects to MongoDB via `connectDB()` (`MONGO_URL` in `src/config/db.js`).
2. Unless `AUTO_SEED === "false"`, `ensureSeedData()` populates default food catalog items and default admin/seed records.
3. `createApp()` builds the Express application with:
   - `app.set("trust proxy", 1)` for rate limiting behind reverse proxies.
   - `express.json({ limit: "2mb" })` (supports base64 profile avatar uploads and JSON payloads).
   - `helmet` with explicit `contentSecurityPolicy` (`defaultSrc: 'self'`, `scriptSrc: 'self'`, `styleSrc: 'self' 'unsafe-inline'`, `imgSrc: 'self' data: blob: https:`).
   - `cors()`.
   - Static serving for `/uploads` (`uploadsDir`) and production React build (`client/dist`).
   - `/api/health` returning `{ status, service, version, database, uptimeSeconds }`.
   - Catch-all `/api` `404` JSON handler, `/{*splat}` SPA fallback to `client/dist/index.html`, and centralized `errorHandler`.
4. Server binds to `process.env.PORT || process.env.port || 3000`.

---

## 3. Data Model & Entity Relationships (`Schemas/`)

```mermaid
erDiagram
    users ||--o{ tracks : "logs"
    foods ||--o{ tracks : "referenced by"
    users ||--o{ waterlogs : "logs hydration"
    users ||--o{ weightlogs : "logs body weight"
    users ||--o{ recipes : "creates"
    foods ||--o{ recipes : "ingredient in"
    users ||--o{ contacts : "submits tickets"

    users {
        ObjectId _id PK
        string name
        string username UK
        number age
        string email UK
        string password
        number height
        number weight
        string gender
        string activityLevel
        string goal
        number dailyCalorieGoal
        number dailyWaterGoalMl
        string language
        string avatar
        string role
        boolean isActive
        array refreshTokens
    }

    foods {
        ObjectId _id PK
        string name
        string category
        string image
        number servingSize
        string servingUnit
        number calories
        number protein
        number carbs
        number fats
        number fiber
        number sugar
        number sodium
        number vitaminC
        number calcium
        number iron
    }

    tracks {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId foodId FK
        string date
        string dateKey
        string mealType
        number quantity
        string notes
        object nutrition
    }

    recipes {
        ObjectId _id PK
        ObjectId userId FK
        string name
        string mealType
        array ingredients
        object totalNutrition
    }

    waterlogs {
        ObjectId _id PK
        ObjectId userId FK
        number amountMl
        string dateKey
    }

    weightlogs {
        ObjectId _id PK
        ObjectId userId FK
        number weightKg
        string dateKey
        string note
    }

    contacts {
        ObjectId _id PK
        ObjectId userId FK
        string name
        string email
        string phone
        string whatsappTarget
        string subject
        string message
        object whatsappDelivery
        array replies
        string status
    }
```

### Schema Highlights
- **`users` (`Schemas/userSchema.js`)**: Password (`bcrypt` hash), `role` (`"student" | "admin" | "user"`), goals (`dailyCalorieGoal`, `dailyWaterGoalMl`), `refreshTokens`, reset token hash/expiry. `toJSON` transform strips `password`, `resetPasswordTokenHash`, `resetPasswordExpires`, and `refreshTokens` before returning responses.
- **`foods` (`Schemas/foodSchema.js`)**: 12 category enums (`Fruits`, `Vegetables`, `Grains`, `Indian Dishes`, `Protein`, `High Protein`, `Healthy Bowls`, `Breakfast`, `Beverages`, `Snacks`, `Dairy`, `Nuts`), full macro & micronutrient profile per `servingSize`/`servingUnit`.
- **`tracks` (`Schemas/trackSchema.js`)**: Compound index `{ userId: 1, dateKey: 1 }`, dual date formatting (`dateKey` as `YYYY-MM-DD` and legacy `date` as `D/M/YYYY`), embedded `nutrition` snapshot (`calories`, `protein`, `carbs`, `fats`, `fiber`, `sugar`, `sodium`).
- **`recipes` (`Schemas/recipeSchema.js`)**: Composite meal builder storing `ingredients` (`foodId` + `grams`) and precomputed `totalNutrition`.
- **`waterlogs` & `weightlogs` (`Schemas/progressSchema.js`)**: Indexed by `userId` and `dateKey`; bounded validation (`amountMl`: `10..5000`, `weightKg`: `20..400`).
- **`contacts` (`Schemas/contactSchema.js`)**: Support ticket thread with embedded `replies` (`sender`: `"user" | "support" | "whatsapp"`, `channel`: `"app" | "whatsapp"`) and `whatsappDelivery` state (`mode`: `"cloud_api" | "wa_link" | "pending"`).

---

## 4. Core Request Flows

### A. JWT Authentication & Refresh Flow
```mermaid
sequenceDiagram
    participant C as Client
    participant R as authRoutes (authLimiter)
    participant A as authController
    participant T as tokens.js
    participant DB as MongoDB (users)

    C->>R: POST /api/auth/login
    R->>A: Check credentials
    A->>DB: Find user by email or username
    A->>A: bcrypt.compare(password, hash)
    A->>T: signAccessToken (7d) & signRefreshToken (30d)
    A->>DB: Persist hashed/stored refreshToken
    A-->>C: 200 OK { token, refreshToken, user }

    C->>R: POST /api/auth/refresh { refreshToken }
    R->>T: verifyRefreshToken
    T-->>R: Decoded user id
    R->>A: Validate token in user.refreshTokens
    A-->>C: 200 OK { token, refreshToken }
```

### B. Two-Way Contact & WhatsApp Support Flow
```mermaid
sequenceDiagram
    participant U as User / App UI
    participant CR as contactRoutes (/api/contact)
    participant WA as whatsappService.js
    participant Meta as Meta Graph API (v20.0)
    participant DB as MongoDB (contacts)

    U->>CR: POST /api/contact { name, email, subject, message }
    CR->>DB: Create contact ticket (whatsappTarget: 918056922644)
    CR->>WA: dispatchToWhatsapp(ticket)
    alt WHATSAPP_CLOUD_TOKEN and WHATSAPP_PHONE_NUMBER_ID set
        WA->>Meta: POST /{phoneNumberId}/messages
        Meta-->>WA: externalMessageId (mode: cloud_api)
    else Fallback mode
        WA-->>CR: Build https://wa.me/{target}?text=... (mode: wa_link)
    end
    CR-->>U: Ticket + whatsappDelivery metadata

    Meta->>CR: POST /api/contact/webhook/whatsapp
    CR->>DB: Append reply { sender: "whatsapp", channel: "whatsapp" }
    U->>CR: GET /api/contact/tickets/:id
    CR-->>U: Updated ticket thread with WhatsApp reply
```

---

## 5. Complete API Surface

| Module | Base Path | Auth / Guards | Key Endpoints |
| :--- | :--- | :--- | :--- |
| **Health** | `/api/health` | Public | `GET /` (DB state, uptime, service version) |
| **Auth** | `/api/auth` | `authLimiter` (25 req / 5 min, 500 in test), `authenticate` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `POST /forgot-password`, `POST /reset-password`, `GET /me`, `PATCH /me`, `POST /avatar`, `POST /change-password` |
| **Foods** | `/api/foods` | `authenticate`, Admin writes (`requireAdmin`) | `GET /`, `GET /:idOrName`, `POST /`, `POST /seed`, `PATCH /:id`, `DELETE /:id` |
| **Tracks** | `/api/tracks` | `authenticate` + `validateBody` | `POST /`, `POST /copy-day`, `GET /`, `PATCH /:id`, `DELETE /:id` |
| **Analytics** | `/api/analytics` | `authenticate` | `GET /summary`, `GET /weekly`, `GET /categories`, `GET /daily-report`, `GET /recommendations`, `GET /consistency` |
| **Progress** | `/api/progress` | `authenticate` + `validateBody` | `POST /water`, `GET /water`, `DELETE /water/:id`, `POST /weight`, `GET /weight`, `DELETE /weight/:id` |
| **Recipes** | `/api/recipes` | `authenticate` + `validateBody` | `GET /`, `POST /`, `DELETE /:id`, `POST /:id/log` |
| **Contact** | `/api/contact` | `optionalAuth` + `validateBody` / Public Webhook | `POST /`, `GET /my-tickets`, `GET /tickets/:id`, `POST /tickets/:id/reply`, `GET /webhook/whatsapp`, `POST /webhook/whatsapp` |
| **Admin** | `/api/admin` | `authenticate` + `requireAdmin` | `GET /overview`, `GET /users`, `PATCH /users/:id`, `DELETE /users/:id`, `GET /contacts`, `PATCH /contacts/:id`, `POST /contacts/:id/reply` |
| **Legacy** | `/` | Mixed (`authenticate`, `requireAdmin`, `requireSelfOrAdmin`) | `POST /register`, `POST /login`, `POST /addfood`, `GET /foods`, `POST /addfoodtracks`, `GET /mytrack/:id/:date`, `GET /users` |

---

## 6. Security, Validation & Error Handling

1. **Authentication (`src/middleware/auth.js` & `src/utils/tokens.js`)**:
   - Bearer JWT verification (`Authorization: Bearer <token>`), falling back across `secret_Key`, `JWT_SECRET`, or dev default `"nutrify-super-secret-key"`.
   - Role-based access guards (`requireAdmin` enforces `role === "admin"`; `requireSelfOrAdmin` prevents horizontal privilege escalation).
   - Admin registration gated behind `ADMIN_REGISTER_KEY`.
   - Rate limiting via `authLimiter` (`5 * 60 * 1000` ms window, `25` requests in standard mode, `500` in `NODE_ENV=test`).
2. **Schema & Payload Validation (`src/middleware/validate.js`)**:
   - Declarative `validateBody(rules)` middleware checks `required`, `type` (`number`/`string`/`array`), numeric `min`/`max`, string `minLength`/`maxLength`, array `minItems`, `enum`, and `email` format before entering controllers.
3. **Centralized Error Normalization (`errorHandler`)**:
   - Maps Mongoose `ValidationError` -> `400`, Mongo duplicate key `11000` -> `409`, `CastError` -> `400`, and explicit `err.statusCode` or `500`.

---

## 7. Deployment & Environment Configuration

Nutrify supports unified single-service hosting (API + static `client/dist`) using either Node runtime or Docker:
- **Render Blueprint (`render.yaml`)**: Node 22+ web service running `npm install && npm --prefix client install && npm run client:build`, started with `npm start`, health-checked at `/api/health`.
- **Container (`Dockerfile`)**: Multi-stage copy on `node:22-alpine`, builds React bundle into `client/dist`, exposes port `3000`, runs `npm start`.
- **Environment Variables (`.env.example`)**:
  - Core: `PORT`, `NODE_ENV`, `MONGO_URL`, `secret_Key`, `REFRESH_SECRET`
  - Admin / Seeding: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `ADMIN_REGISTER_KEY`, `AUTO_SEED`
  - WhatsApp Support: `SUPPORT_WHATSAPP_NUMBER` (default `918056922644`), `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`
