
<div align="center">

# 🔷 BluHarbor

### Smarter Financial Decisions. A Better Way Forward.

**A Modern US Finance Platform by BluConnet Media**

Explore banking solutions, compare financial offers, discover credit cards and find financing options through one seamless digital experience.

<br/>

[![Live Website](https://img.shields.io/badge/LIVE%20WEBSITE-Visit%20BluHarbor-245BFF?style=for-the-badge)](https://finance.bluconnetmedia.com/)
[![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/shubham4dey/BluHarbor-Finance)

<br/>

</div>

---

## 🌐 Live Preview

**Website:** https://finance.bluconnetmedia.com/

BluHarbor is a digital finance and comparison platform designed to help users explore financial products and discover suitable options from third-party banks and lenders.

---

## 📸 Website Preview

### Homepage
![BluHarbor Homepage](docs/screenshots/homepage.png)

### Login & Authentication
![BluHarbor Login](docs/screenshots/login.png)

### User Dashboard
![BluHarbor Dashboard](docs/screenshots/dashboard.png)

---

## ✨ Key Features

- **Modern Landing Page** – Premium, responsive finance website.
- **Banking Solutions** – Explore checking and savings options.
- **Credit Cards** – Discover and compare card offers.
- **Loan Options** – Explore personal and home financing.
- **Mortgage Calculator** – Estimate monthly mortgage payments.
- **Financial Rates** – View illustrative rates and financing information.
- **User Authentication** – Signup, login and logout.
- **Password Recovery** – Forgot and reset password workflows.
- **Protected Dashboard** – Authenticated user access.
- **Security** – Password hashing, JWT-based authentication and secure cookies.
- **Responsive Design** – Designed for desktop and mobile experiences.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Styling and responsive UI |
| JavaScript | Frontend functionality |
| Node.js | Backend runtime |
| Express.js | Server and API |
| SQLite | Database |
| JWT | Authentication |
| bcrypt | Password hashing |

## 📂 Project Structure

```text
BluHarbor-Finance/
│
├── backend/
│   └── server.js
│
├── public/
│   ├── index.html
│   ├── login.html
│   ├── signup.html
│   ├── forgot-password.html
│   ├── reset-password.html
│   ├── dashboard.html
│   └── assets/
│
├── docs/
│   └── screenshots/
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── start.bat
├── start.sh
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or higher
- npm
- Git

### 1. Clone Repository

```bash
git clone https://github.com/shubham4dey/BluHarbor-Finance.git
```

### 2. Navigate to Project

```bash
cd BluHarbor-Finance
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start Development Server

```bash
npm start
```

### 5. Open in Browser

```text
http://localhost:3000
```

The server automatically initializes the SQLite database when required.

## 🔐 Authentication Features

| Feature | Route |
|---|---|
| Homepage | `/` |
| Signup | `/signup` |
| Login | `/login` |
| Forgot Password | `/forgot-password` |
| Reset Password | `/reset-password` |
| Dashboard | `/dashboard` |

### Security Highlights

- Password hashing with bcrypt.
- JWT-based authentication.
- HTTP-only authentication cookies.
- Session invalidation on logout.
- Password reset token protection.
- Login and signup rate limiting.
- Server-side protected routes.

## ⚙️ Environment Configuration

The application can run with its automatically generated JWT secret.

For custom configuration, copy `.env.example` to `.env` and configure:

```env
PORT=3000
JWT_SECRET=your_secure_secret
BASE_URL=http://localhost:3000
NODE_ENV=development
```

Never commit your actual `.env` file or private credentials.

## 🧪 Testing

1. Create an account using the signup page.
2. Verify successful dashboard access.
3. Log out from the application.
4. Log in again using your credentials.
5. Test the forgot-password and reset-password workflows.

**Note:** Email delivery is not configured in the current implementation. Password reset links are printed in the server terminal.

## 🏢 About BluConnet Media

BluHarbor is a finance brand developed by **BluConnet Media**, focused on delivering accessible and user-friendly digital financial experiences.

**Brand:** BluHarbor  
**Company:** BluConnet Media  
**Industry:** Financial Technology

## ⚠️ Disclaimer

BluHarbor is an advertising and financial comparison service, not a bank, lender or financial institution. Offers and rates displayed may be illustrative and are subject to change, eligibility and third-party approval.

## 📄 License

This repository is published for project showcase and development reference. All rights reserved by BluConnet Media unless otherwise specified.

---

<div align="center">

### Built with ❤️ by BluConnet Media

**BluHarbor – Smarter Money Decisions.**

[Live Website](https://finance.bluconnetmedia.com/) · [GitHub Repository](https://github.com/shubham4dey/BluHarbor-Finance)

</div>
