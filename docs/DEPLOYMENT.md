# Deployment Guide – Online Flower Shop

This document describes how the Online Flower Shop is deployed manually to the
provided AWS EC2 instance. CI/CD is out of scope for this assignment.

- **Deployment URL:** http://16.176.15.66
- **Jira story:** OFS-50 Deploy to university EC2

> The public IPv4 address changes whenever the instance is **stopped and started** (a reboot keeps it).
> It has already changed once (from 32.236.173.211). An Elastic IP could not be allocated because the
> shared university account has reached its Elastic IP limit, so the instance is kept running and the
> procedure in [section 6](#6-redeploying-a-new-version) is followed if the address changes.
> The application itself does not need to be rebuilt when the IP changes.

---

## 1. Architecture

```
Browser ──HTTP :80──► Nginx (EC2)
                        ├── /        → React production build (/var/www/flowershop)
                        └── /api/... → Node.js / Express (PM2) on 127.0.0.1:5001 ──► MongoDB Atlas
```

| Component | Technology | Location |
|---|---|---|
| Web server / reverse proxy | Nginx 1.24 | EC2, port 80 |
| Frontend | React production build (static files) | `/var/www/flowershop` |
| Backend API | Node.js 22, Express, managed by PM2 (`flowershop-api`) | EC2, `127.0.0.1:5001` (not public) |
| Database | MongoDB Atlas (M0), database `flowershop` | Atlas, Sydney region |

The frontend calls the API with relative paths (`/api/...`). Because the API base
URL is empty in production, the same build works for any IP address and does not
need to be rebuilt when the instance IP changes.

---

## 2. Infrastructure

| Item | Value |
|---|---|
| Region | ap-southeast-2 (Sydney) |
| AMI | Ubuntu Server 24.04 LTS |
| Instance type | t2.micro (1 GB RAM) + 2 GB swap file |
| Storage | 20 GiB gp3 |
| Subnet | `PublicSubnet1` (university public subnet) |
| IAM instance profile | `IFQ636-EC2-Role` (as specified in the unit's EC2 setup guide) |
| Public IPv4 | Auto-assigned (no Elastic IP – account limit reached) |
| Security groups | `default` (HTTP 80) and `student-allowed-sg-8` (SSH 22 from my IP) |
| Key pair | Personal key pair, stored outside the repository |
| Process manager | PM2 with the `pm2-ubuntu` systemd service enabled (starts on boot) |

### Security configuration

| Control | Implementation |
|---|---|
| SSH access | Port 22 allowed only from my own IP (`/32`) in `student-allowed-sg-8` |
| Web access | Only HTTP port 80 is public |
| Backend port | Port 5001 is **not** opened in any security group; Nginx proxies to it locally |
| Secrets | `backend/.env` created directly on the server, `chmod 600`, git-ignored, never committed |
| Repository access | Read-only GitHub **deploy key** scoped to this repository; no personal credentials stored on the server |
| Database access | Atlas IP access list contains only my local IP and the EC2 public IP; the database user has the `readWriteAnyDatabase` role instead of `atlasAdmin` (least privilege) |
| Admin accounts | Self-registration always creates customers; admins require `ADMIN_SECRET` stored only in `.env` |

---

## 3. Prerequisites

- Access to the AWS console through the QUT SSO portal
- The EC2 key pair file (`.pem`) on the local machine
- A MongoDB Atlas cluster, database user and connection string
- Values for `JWT_SECRET` and `ADMIN_SECRET`

---

## 4. First-time deployment

### 4.1 Prepare AWS

1. Launch the instance in `PublicSubnet1` or `PublicSubnet2` and note its **Public IPv4 address**.
2. Attach the IAM instance profile **`IFQ636-EC2-Role`**
   (at launch under *Advanced details*, or later via **Actions → Security → Modify IAM role**).
3. In `student-allowed-sg-8`, add an inbound rule: **SSH, port 22, Source = My IP**.
4. Confirm the `default` security group allows **HTTP, port 80, Source = 0.0.0.0/0**.
5. Confirm both security groups are attached to the instance.

### 4.2 Connect with SSH (Windows PowerShell)

Restrict the key file permissions once:

```powershell
icacls .\thuy-ifq636-key.pem /reset
icacls .\thuy-ifq636-key.pem /inheritance:r
icacls .\thuy-ifq636-key.pem /grant:r "$($env:USERNAME):(R)"
```

Connect:

```powershell
ssh -i .\thuy-ifq636-key.pem ubuntu@<EC2-IP>
```

### 4.3 Install the runtime (on EC2)

```bash
sudo apt update && sudo apt upgrade -y

# 2 GB swap so the React build does not run out of memory on t2.micro
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Node.js 22 LTS, Git, Nginx, PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git nginx
sudo npm install -g pm2

# Verify
node -v && npm -v && pm2 -v && nginx -v && free -h
```

### 4.4 Get the code with a read-only deploy key

```bash
ssh-keygen -t ed25519 -C "ec2-flowershop-deploy" -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub
```

Add the printed public key in GitHub: **Repository → Settings → Deploy keys → Add deploy key**
(leave *Allow write access* unticked). Then:

```bash
printf "Host github.com\n  IdentityFile ~/.ssh/github_deploy\n  IdentitiesOnly yes\n" >> ~/.ssh/config
chmod 600 ~/.ssh/config
git clone git@github.com:Thuy-Tran-QUT/online-flower-shop.git
```

### 4.5 Backend

1. In MongoDB Atlas → **Database & Network Access → IP Access List**, add `<EC2-IP>/32`.
2. Install dependencies and create the environment file:

```bash
cd ~/online-flower-shop/backend
npm ci --omit=dev
nano .env
chmod 600 .env
```

`backend/.env` (values are not stored in the repository):

```
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/flowershop
JWT_SECRET=<long random string>
ADMIN_SECRET=<secret code for admin registration>
PORT=5001
```

3. Start the API with PM2 and enable start-on-boot:

```bash
pm2 start server.js --name flowershop-api
pm2 logs flowershop-api --lines 20     # expect "MongoDB connected successfully"

# Install the systemd service so PM2 starts on boot.
# (Running "pm2 startup" alone only prints this command – it must be executed.)
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu
pm2 save                               # remember the running apps
systemctl is-enabled pm2-ubuntu        # expect "enabled"

curl http://127.0.0.1:5001/api/flowers # expect JSON
```

Verify start-on-boot once with `sudo reboot`; after about a minute, `pm2 status` must show
`flowershop-api` as `online` without starting it manually.

### 4.6 Frontend

No `frontend/.env` is created on the server, so the API base URL is empty and
requests go to `/api` on the same host.

```bash
cd ~/online-flower-shop/frontend
npm ci
npm run build
sudo mkdir -p /var/www/flowershop
sudo cp -r build/* /var/www/flowershop/
```

The build is copied to `/var/www` because Nginx cannot read files under
`/home/ubuntu` on Ubuntu 24.04.

### 4.7 Nginx reverse proxy

Create `/etc/nginx/sites-available/flowershop`:

```nginx
server {
    listen 80 default_server;
    server_name _;

    root /var/www/flowershop;
    index index.html;

    # API requests go to the Node backend, which is only reachable locally
    location /api/ {
        proxy_pass http://127.0.0.1:5001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # React Router: unknown paths fall back to index.html
    location / {
        try_files $uri /index.html;
    }
}
```

Enable it:

```bash
sudo ln -s /etc/nginx/sites-available/flowershop /etc/nginx/sites-enabled/flowershop
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

---

## 5. Verification

| Check | Expected result |
|---|---|
| `http://<EC2-IP>` | Flower catalogue loads |
| Register and log in as a customer | Redirected to the catalogue with a `customer` badge |
| Log in as admin → Manage Flowers | Add, edit and delete flowers work |
| Refresh on `/catalogue` | Page reloads without a 404 (Nginx `try_files`) |
| `http://<EC2-IP>/api/flowers` | JSON returned through Nginx |
| `http://<EC2-IP>:5001/api/flowers` | Times out – backend port is not exposed |
| `pm2 status` | `flowershop-api` is `online` |

---

## 6. Redeploying a new version

```bash
cd ~/online-flower-shop && git pull

# Backend
cd backend && npm ci --omit=dev && pm2 restart flowershop-api

# Frontend
cd ../frontend && npm ci && npm run build
sudo rm -rf /var/www/flowershop/* && sudo cp -r build/* /var/www/flowershop/
```

### If the instance was stopped and started (new public IP)

No code change or rebuild is needed: the frontend uses relative `/api` paths and Nginx
accepts requests for any host (`server_name _`).

1. Note the new **Public IPv4 address** in the EC2 console.
2. Add `<new-IP>/32` to the Atlas IP access list (and remove the old IP).
3. SSH with the new IP and check the API:
   ```bash
   pm2 status                              # flowershop-api should be online
   pm2 restart flowershop-api              # needed if it started before Atlas allowed the new IP
   pm2 logs flowershop-api --lines 15      # expect "MongoDB connected successfully"
   ```
4. Update the deployment URL in this file, the README and the report.

The SSH rule in `student-allowed-sg-8` depends on **my** network IP, not the EC2 IP, so it
only needs updating when my own connection changes.

---

## 7. Troubleshooting

| Symptom | Likely cause | Check / fix |
|---|---|---|
| SSH `Connection timed out` | My IP changed or SSH rule missing | Update the SSH rule in `student-allowed-sg-8` to the current IP |
| SSH `bad permissions` | Key file readable by other users | Re-run the `icacls` commands in 4.2 |
| Browser shows "Welcome to nginx!" | Default site still enabled | Remove `sites-enabled/default`, reload Nginx |
| `502 Bad Gateway` on API calls | Backend not running | `pm2 status`, `pm2 logs flowershop-api` |
| `pm2 status` is empty after a stop/start; `systemctl is-enabled pm2-ubuntu` → `not-found` | PM2 startup service was never installed (`pm2 startup` only prints the command) | Start the app, run the `sudo env ... pm2 startup` command from 4.5, then `pm2 save`; verify with a reboot |
| Site loads but login / catalogue fails after the IP changed | Backend exited because Atlas did not yet allow the new IP | Add the new IP in Atlas, then `pm2 restart flowershop-api` |
| Backend log `MongoDB connection error` | EC2 IP not in Atlas access list | Add `<EC2-IP>/32` in Atlas |
| `Elastic IP address could not be allocated – maximum number of addresses has been reached` | Shared account Elastic IP quota is used up | Keep the instance running (reboot instead of stop); follow section 6 if the IP changes |
| `npm run build` ends with `Killed` | Out of memory | Check swap with `free -h` |
| New features missing on the site although the API is up to date | The new React build was not copied to `/var/www/flowershop` (Nginx still serves the old bundle) | `sudo rm -rf /var/www/flowershop/* && sudo cp -r ~/online-flower-shop/frontend/build/* /var/www/flowershop/`, then `grep -c "api/orders" /var/www/flowershop/static/js/main.*.js` should be ≥ 1 |
| `403 Forbidden` on the home page | Build not copied or wrong permissions | `ls /var/www/flowershop`, `sudo tail -n 20 /var/log/nginx/error.log` |

---

## 8. Deployment decisions

| Decision | Reason |
|---|---|
| t2.micro instead of t3 | The university service control policy denied launching t3 instances |
| 2 GB swap file | t2.micro has 1 GB RAM, which is not enough for the React production build |
| Nginx reverse proxy, backend on localhost | Only port 80 is public; the API port is not exposed |
| Relative API URL in production | The same build works when the instance IP changes |
| Read-only deploy key | The private repository can be cloned without storing personal GitHub credentials |
| PM2 with the `pm2-ubuntu` systemd service and `save` | The API restarts automatically after crashes, reboots and stop/start. The service was missing at first (the API did not return after the IP change) and was fixed and verified with a reboot |
| No Elastic IP; instance kept running | Elastic IP allocation failed (shared account limit). The app is IP-independent, so only Atlas and the published URL need updating if the IP changes |
| `IFQ636-EC2-Role` instance profile, public subnet | Required by the unit's EC2 setup guide |
| Atlas user downgraded from `atlasAdmin` to `readWriteAnyDatabase` | The application only reads and writes data; it never needs to manage the cluster |
| Manual deployment | CI/CD is out of scope for the assignment |
