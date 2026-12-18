# Online Flower Shop – IFQ636 Assignment 1

An online flower shop built by extending the IFQ636 MERN starter project (Node.js, Express, React, MongoDB).
Customers browse flowers and place delivery orders; admins manage the catalogue and process orders.

> **Deployment URL:** http://16.176.15.66 (university EC2 instance – see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md))
>
> **Release:** `v1.0`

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

### End-to-end workflows
1. **Catalogue management (Admin):** log in → Manage Flowers → add / edit / delete a flower → customers see the change in the catalogue.
2. **Ordering (Customer → Admin):** customer browses → places an order (status *Pending*, stock reduced) → admin marks it *Delivered* or *Cancelled* → customer sees the new status in My Orders.

---

## Architecture

```
Browser ──HTTP :80──► Nginx (EC2)
                        ├── /        → React production build
                        └── /api/... → Node.js / Express (PM2) on 127.0.0.1:5001 ──► MongoDB Atlas
```

- **Frontend:** React single-page app (React Router, Tailwind CSS, Axios). In production it calls the API with relative `/api` paths, so the build does not depend on the server IP.
- **Backend:** Express REST API with JWT authentication. Role checks are done in middleware (`protect`, `adminOnly`, `customerOnly`).
- **Database:** MongoDB Atlas accessed through Mongoose models `User`, `Flower` and `Order`.
- **Deployment:** Nginx serves the React build and reverse-proxies `/api` to the backend, which is not exposed publicly. Full procedure in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Load balancing:** two EC2 instances run behind an AWS Application Load Balancer. CloudWatch alarms watch the CPU of each instance.

### Data model

| Model | Key fields |
|---|---|
| `User` | name, email (unique, lower-case), password (bcrypt hash), role (`admin` / `customer`) |
| `Flower` | name, description, price, stock, category, imageUrl |
| `Order` | customerId, flowerId, flowerName and unitPrice (snapshot at purchase), quantity, totalPrice, deliveryAddress, deliveryDate, cardMessage, status (`Pending` / `Delivered` / `Cancelled`) |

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
| POST | `/api/orders` | Customer | Place an order |
| GET | `/api/orders/my` | Customer | List own orders |
| GET | `/api/orders` | Admin | List all orders |
| PUT | `/api/orders/:id/status` | Admin | Change order status (Pending → Delivering → Delivered, or Cancelled) |
| GET | `/api/notifications` | Customer | List own notifications, newest first |
| GET | `/api/server` | Public | Show which server answered (load balancing check) |

### Project structure

```
backend/
  config/db.js            MongoDB connection
  controllers/            auth, flower and order logic (validation lives here)
  middleware/             JWT protect, adminOnly, customerOnly
  models/                 User, Flower, Order
  routes/                 Express routers
  server.js               App entry point
frontend/src/
  components/             Navbar, ProtectedRoute, FlowerForm, StatusBadge
  context/AuthContext.js  Logged-in user (persisted in localStorage)
  pages/                  Catalogue, OrderForm, OrderSuccess, MyOrders,
                          ManageFlowers, ManageOrders, AdminUsers, Login, Register, RegisterAdmin
docs/DEPLOYMENT.md        EC2 deployment procedure
```

---

## Local setup

### Prerequisites
- Node.js (LTS) and npm
- Git
- A MongoDB Atlas cluster and database user

### Steps
1. Clone the repository
   ```bash
   git clone https://github.com/Thuy-Tran-QUT/online-flower-shop.git
   cd online-flower-shop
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
4. Create `frontend/.env` from `frontend/.env.example`
   ```
   REACT_APP_API_URL=http://localhost:5001
   ```
5. Add your current IP address in **MongoDB Atlas → Network Access**
6. Start backend and frontend together
   ```bash
   npm run dev
   ```
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5001
7. Create an admin at http://localhost:3000/register-admin using your `ADMIN_SECRET`, then register customers normally at `/register`.

---

## Security
- `.env` files are git-ignored; secrets exist only on the developer machine and the EC2 server.
- Passwords are hashed with bcrypt; API responses never include password hashes.
- Public registration always creates customers. Admin registration requires `ADMIN_SECRET`, compared in constant time.
- Every protected route checks the JWT on the server; role checks are enforced in middleware, not only in the UI.
- Customers can only read their own orders (the customer id comes from the token, not the request).
- Stock is decreased atomically when ordering and returned when an order is cancelled, so it cannot go negative or be restocked twice.
- On EC2, only port 80 is public, SSH is restricted to one IP, and the backend port is not exposed.
- The Atlas database user has the `readWriteAnyDatabase` role rather than `atlasAdmin`.

---

## Testing
Testing was done manually and recorded against each Jira story's acceptance criteria:
- **API:** Postman requests for valid input, invalid input (`400`), missing token (`401`), wrong role (`403`) and unknown ids (`404`).
- **UI:** normal, empty, validation-error and success states on each page.
- **End-to-end on EC2:** both workflows executed on the deployment URL (Jira: *End-to-end testing on EC2*).

---

## Known limitations
- One flower type per order; there is no multi-item cart.
- No online payment or email notifications.
- Flower images are referenced by URL; file upload is not supported.
- The JWT is stored in `localStorage` so sessions survive a reload. This is readable by JavaScript and therefore exposed to XSS; a production system would use httpOnly cookies and shorter-lived tokens.
- Anyone who knows `ADMIN_SECRET` can create an admin; a production system would use invitations from an existing admin.
- Notifications cannot be marked as read yet.
- The EC2 instances stop every night, so use the load balancer address instead of the IP.
- No automated test suite; verification is manual (see Testing).
- Lists are not paginated.
- The app is served over HTTP, not HTTPS, and the EC2 public IP changes if the instance is stopped and started.
- Unused starter *Task Manager* code (Task model, `/api/tasks`, Tasks page) is still present in the repository.

---

## Project management
- **Jira:** Online Flower Shop (key `OFS`), two time-boxed sprints.
- **Branches:** `feature/OFS-<id>-<short-name>`, merged to `main` through pull requests with merge commits.
- **Commits:** start with the Jira issue key so they link to the backlog.
- **Release:** tagged `v1.0` on the submitted version.

---

## Credits
Based on the IFQ636 starter project: https://github.com/nahaQUT/taskmanagerv1
(authentication, profile and the original Task Manager scaffold).
