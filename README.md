# Online Flower Shop – IFQ636 Assignment 2 (Team 02E)

An online flower shop built with the MERN stack (Node.js, Express, React, MongoDB).
Customers browse flowers, fill a shopping cart and place delivery orders; admins manage the catalogue and process orders.
Assignment 2 extends the Assignment 1 application with new features, automated tests, a CI/CD pipeline and load balancing on AWS.

> **Deployment URL (Application Load Balancer):** http://ofs-a2-alb-1959051362.ap-southeast-2.elb.amazonaws.com
>
> **Which instance answered:** [`/api/server`](http://ofs-a2-alb-1959051362.ap-southeast-2.elb.amazonaws.com/api/server)
>
> **Release:** `v2.0`

---

## Team and contributions

| Member | New feature | Design pattern | OOP principle |
|---|---|---|---|
| Daisy (Qian Zhang) | In-app order notifications | Observer (`OrderStatusSubject`) | Polymorphism |
| Sudeepthi Theertham | Reorder a previous order | Factory (`ReorderFactory`) | Abstraction |
| Thuy Tran | Shopping cart and multi-item orders; CI/CD pipeline | Facade (`OrderService`) | Encapsulation |

---

## Features

### Customer
- Register and log in (email format, password length and duplicate email are validated)
- Browse the flower catalogue, filter by category, see out-of-stock items
- Place an order for one flower type with quantity, delivery address, delivery date and an optional card message
- View their own orders and the current status of each order
- Track order status: Pending → Delivering → Delivered (or Cancelled)
- See a notification when an order's status changes

### Admin
- Create an admin account at `/register-admin` with the secret admin code
- Add, edit and delete flowers (name, price, stock, category, image URL)
- View all orders with customer details and filter by status
- Move an order to **Delivering**, then **Delivered**, or **Cancel** a pending order (stock is returned)
- View the list of registered users

#### Reorder (Sudeepthi)
- Reorder feature allows authenticated customers to purchase previously delivered orders without manually browsing the catalogue again 
- Reorder button is displayed only for the orders with **Delivered** status
- `ReorderFactory` creates reorder data, supporting both legacy single-item order and the new multi-item orders.
- Real-time price and stock availability are retrieved. Items with zero stock or insufficient stock are excluded with appropriate error messages.
- Available flowers are added to the shopping cart and redirected to Checkout page.
- Delivery address and card message are pre-populated from previous order, while the delivery date is left blank.
- Customer can review, add the delivery date and submit the order.
- This implementation reuses the existing shopping cart, checkout, backend APIs and models without introducing additional backend endpoints.

#### Shopping cart and multi-item orders (Thuy)
- Add several different flowers to a cart (up to **10 different flowers**), change quantities or remove items. A quantity can never exceed the available stock.
- The cart is saved in the browser (`localStorage`), so it survives a page reload.
- Checkout places **one order containing all cart items**, with a delivery address, delivery date and optional card message.
- Orders are **all-or-nothing**: if any item is out of stock, no stock is changed and the customer sees which flower is short (e.g. *"Only 2 left in stock for Rose"*). The cart is kept so the customer can adjust it.
- Each order item keeps a **snapshot of the flower name and unit price**, so later catalogue price changes do not alter past orders.

#### Order tracking and notifications (Daisy)
- Admins move an order Pending → Delivering → Delivered, or Pending → Cancelled; any other change returns 400.
- Each status change creates a notification for the customer (Observer pattern: `OrderStatusSubject` → `NotificationObserver`).
- The message lists every flower in the order (e.g. "Rose × 2, Tulip × 1"); older single-flower orders still work.
- Customers see only their own notifications on the Notifications page, newest first.

---

## Architecture

```
                     ┌──────────────── AWS ────────────────────────────────┐
Browser ──HTTP :80──►│ Application Load Balancer ──► Target group          │
                     │      health check: GET /                            │
                     │        ├──► EC2 ofs-a2-1: Nginx ─► Express (PM2)    │──► MongoDB Atlas
                     │        └──► EC2 ofs-a2-2: Nginx ─► Express (PM2)    │
                     └─────────────────────────────────────────────────────┘

GitHub push / PR ──► GitHub Actions: Test and build ──► Deploy (self-hosted runner on each EC2)
```

- **Frontend:** React single-page app (React Router, Tailwind CSS, Axios). In production it calls the API with relative `/api` paths, so the build does not depend on the server IP.
- **Backend:** Express REST API with JWT authentication. Role checks are done in middleware (`protect`, `adminOnly`, `customerOnly`).
- **Database:** MongoDB Atlas accessed through Mongoose models `User`, `Flower`, `Order` and `Notification`.
- **Deployment:** Nginx serves the React build and reverse-proxies `/api` to the backend, which is not exposed publicly. Full procedure in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Load balancing:** two EC2 instances run behind an AWS Application Load Balancer. CloudWatch alarms watch the CPU of each instance.

### Data model

| Model | Key fields |
|---|---|
| `User` | name, email (unique), password (bcrypt hash), role (`admin` / `customer`) |
| `Flower` | name, description, price, stock, category, imageUrl |
| `Order` | customerId, `items[]` (flowerId, flowerName and unitPrice snapshot, quantity, subtotal), totalPrice, deliveryAddress, deliveryDate, cardMessage, status. Older single-flower orders are still returned with an `items` array. |
| `Notification` | customerId, orderId, status, message, read (default false), createdAt |

### API

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a customer |
| POST | `/api/auth/register-admin` | Admin code | Register an admin |
| POST | `/api/auth/login` | Public | Log in, returns JWT and role |
| GET / PUT | `/api/auth/profile` | Logged in | View / update own profile |
| GET | `/api/auth/users` | Admin | List users |
| GET | `/api/flowers` | Public | List flowers |
| GET | `/api/flowers/:id` | Public | Get one flower |
| POST | `/api/flowers` | Admin | Add a flower |
| PUT / DELETE | `/api/flowers/:id` | Admin | Edit / delete a flower |
| POST | `/api/orders` | Customer | Place an order: `{ items: [{ flowerId, quantity }], deliveryAddress, deliveryDate, cardMessage }` |
| GET | `/api/orders/my` | Customer | List own orders |
| GET | `/api/orders` | Admin | List all orders |
| PUT | `/api/orders/:id/status` | Admin | Change order status (Pending → Delivering → Delivered, or Cancelled) |
| GET | `/api/notifications` | Customer | List own notifications, newest first |
| GET | `/api/server` | Public | Show which server answered (load balancing check) |

### Project structure

```
backend/
  config/db.js            MongoDB connection
  controllers/            auth, flower, order, notification and server endpoints
  errors/                 AppError hierarchy (400 / 401 / 403 / 404 / 409)
  middleware/             JWT protect, adminOnly, customerOnly, error handler
  models/                 User, Flower, Order, Notification
  observers/              OrderStatusSubject, NotificationObserver (Observer pattern)
  services/               OrderService (Facade pattern)
  validators/             Flower, Order, Registration and Login validators
  routes/                 Express routers
  scripts/                seedNotifications.js (50 test notifications for OFS-84)
  test/                   Mocha / Chai unit tests
  server.js               App entry point
frontend/src/
  context/                AuthContext, CartContext
  pages/                  Catalogue, Cart, Checkout, MyOrders, Notifications, ManageFlowers,
                          ManageOrders, AdminUsers, Login, Register, RegisterAdmin, Profile
  utils/                  cart helpers, ReorderFactory
  tests/                  Jest / React Testing Library tests
.github/workflows/ci-cd.yml   CI/CD pipeline
docs/postman/                 Postman collections
docs/DEPLOYMENT.md            EC2 deployment procedure
```

---

## CI/CD pipeline

Workflow: [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml)

| Job | Runs on | When | Steps |
|---|---|---|---|
| **Test and build** | GitHub-hosted (`ubuntu-latest`) | every push and pull request to `main` | backend `npm ci` + Mocha tests, frontend production build (`CI=true`), upload the build |
| **Deploy** (`ofs-a2-1`, `ofs-a2-2` in parallel) | self-hosted runner on each EC2 | push to `main` only (after tests pass) | write `backend/.env` from GitHub Secrets, `npm ci`, restart the API with PM2, publish the React build to Nginx, health check |

- Secrets (`MONGO_URI`, `JWT_SECRET`, `ADMIN_SECRET`) are stored in **GitHub Secrets**, never in the repository.
- `main` is protected: changes go through pull requests with one approval.
- The runners and PM2 are installed as services so they start again after an instance reboot. 
- Each deploy job ends with a health check and prints the deployed commit.

---

## Testing

| Type | Tool | How to run | Notes |
|---|---|---|---|
| Backend unit tests | Mocha, Chai, Sinon | `cd backend && npm test` | Validators, error handling, `OrderService` (multi-item, all-or-nothing, concurrency), order status, notifications. Runs in CI. |
| Frontend tests | Jest, React Testing Library | `cd frontend && npm run test:reorder` | Place reorder, stock validations, error handling |
| API tests | Postman | Import a collection from `docs/postman/`, set `baseUrl` to the deployment URL, run the collection | Multi-item orders (OFS-130), notifications (OFS-84; run `node scripts/seedNotifications.js` in backend/ first), reorder (OFS-88) |
| Load tests | Apache Benchmark | `ab -n 500 -c 50 <ALB-URL>/api/flowers` (also `-n 100 -c 10` and `-n 2000 -c 100`; the same on `/api/server` as a control; a 10-minute `ab -t 600 -c 50` from inside AWS) | Results and CloudWatch CPU in report section 6 |

---

## Local setup

### Prerequisites
- Node.js (LTS) and npm, Git
- A MongoDB Atlas cluster and database user

### Steps
1. Clone the repository
   ```bash
   git clone https://github.com/Thuy-Tran-QUT/02ETeam-OnlineFlowerShop.git
   cd 02ETeam-OnlineFlowerShop
   ```
2. Install all dependencies (root, backend, frontend)
   ```bash
   npm run install-all
   ```
3. Create `backend/.env` from `backend/.env.example`
   ```
   MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/flowershop
   JWT_SECRET=<a long random string>
   ADMIN_SECRET=<a secret code for admin registration>
   PORT=5001
   ```
4. Create `frontend/.env`
   ```
   REACT_APP_API_URL=http://localhost:5001
   ```
5. Allow your IP address in **MongoDB Atlas → Network Access**
6. Start backend and frontend together
   ```bash
   npm run dev
   ```
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5001
7. Create an admin at http://localhost:3000/register-admin using your `ADMIN_SECRET`, then register customers at `/register`.

---

## Security
- `.env` files are git-ignored; production secrets come from GitHub Secrets at deploy time.
- Passwords are hashed with bcrypt; API responses never include password hashes.
- Public registration always creates customers. Admin registration requires `ADMIN_SECRET`, compared in constant time.
- Every protected route checks the JWT on the server; role checks are enforced in middleware, not only in the UI.
- Customers can only read their own orders and notifications (the customer id comes from the token).
- Stock is reserved with a single atomic update and returned on failure or cancellation, so it cannot go negative or be oversold by concurrent orders.
- Only port 80 of the load balancer is public; the backend port is not exposed.

---

## Known limitations
- One flower type per order; there is no multi-item cart.
- No online payment or email notifications.
- Flower images are referenced by URL; file upload is not supported.
- The JWT is stored in `localStorage` so sessions survive a reload. This is readable by JavaScript and therefore exposed to XSS; a production system would use httpOnly cookies and shorter-lived tokens.
- Anyone who knows `ADMIN_SECRET` can create an admin; a production system would use invitations from an existing admin.
- Notifications cannot be marked as read yet.
- Notifications are in-app only and appear when the page is opened or refreshed (no email or real-time push).
- The EC2 instances stop every night, so use the load balancer address instead of the IP.
- No automated test suite; verification is manual (see Testing).
- Lists are not paginated.
- Unused starter *Task Manager* code (Task model, `/api/tasks`, Tasks page) is still present.

---

## Project management
- **Jira:** Online Flower Shop (key `OFS`).
- **Branches:** `feature/OFS-<id>-<short-name>`, merged into `main` through pull requests reviewed by another team member.
- **Commits:** start with the Jira issue key so they link to the backlog.

---

## Credits
Based on the IFQ636 starter project: https://github.com/nahaQUT/taskmanagerv1
(authentication, profile and the original Task Manager scaffold).