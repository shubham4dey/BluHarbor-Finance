# BluHarbor - website + Login / Signup

Landing page + poora authentication system (signup, login, logout, forgot password,
reset password, protected dashboard).

## Kaise chalu karein

**Windows (sabse aasaan):** `start.bat` pe double-click karein.
Browser apne aap `http://localhost:3000` khol dega.

**Ya terminal se (Windows / Mac / Linux):**

```
cd us
npm install        (sirf pehli baar, ya node_modules na ho to)
npm start
```

Phir browser mein kholein: http://localhost:3000

Band karne ke liye terminal mein `Ctrl + C`.

> Node.js 18 ya usse naya chahiye. Check: `node -v`  (download: https://nodejs.org)

## Pages

| URL                  | Kya hai                                                   |
|----------------------|-----------------------------------------------------------|
| `/`                  | Main website (header mein Log in / Get started)           |
| `/signup`            | Naya account banao                                        |
| `/login`             | Login                                                     |
| `/forgot-password`   | Reset link mangao                                         |
| `/reset-password`    | Naya password set karo (email wale link se khulta hai)    |
| `/dashboard`         | Sirf logged-in users ke liye (warna login pe bhej deta hai) |

## Test kaise karein

1. `/signup` pe account banao -> seedha dashboard khul jaata hai.
2. Log out dabao, phir `/login` se wapas login karo.
3. Forgot password: email daalo. **Abhi email service laga nahi hai, isliye reset link
   terminal (jahan `npm start` chal raha hai) mein print hota hai.** Wo link browser mein
   paste karke naya password set karein.

## Settings (optional)

Sab kuch bina settings ke chalta hai. Badalna ho to `.env.example` ko copy karke `.env` naam dein:

- `PORT` - port number (default 3000)
- `JWT_SECRET` - agar na do to pehli baar apne aap ban kar `.env` mein save ho jaata hai
- `REQUIRE_EMAIL_VERIFICATION=true` - signup ke baad email verify karna zaroori
  (ye tabhi use karein jab real email bhejna set ho jaye)
- `BASE_URL` - live site ka address (email ke links ke liye)
- `NODE_ENV=production` - live HTTPS server pe zaroor lagayein

## Live (production) karne se pehle

1. **Email bhejna set karein.** `backend/server.js` mein `sendMail()` function hai, abhi sirf
   terminal mein print karta hai. Usme nodemailer / SendGrid / Resend etc. laga dein.
2. `NODE_ENV=production`, `BASE_URL=https://aapka-domain.com` set karein, aur site HTTPS pe chalayein.
3. Agar Nginx / Render / Railway ke peeche hai to `TRUST_PROXY=1` set karein.

## Folder

```
us/
  backend/server.js     - server + saari API (signup, login, reset...)
  backend/bluharbor.db  - database (pehli run pe apne aap banta hai)
  public/               - website ki files (sirf yahi browser ko dikhti hain)
    index.html, login.html, signup.html, forgot-password.html,
    reset-password.html, dashboard.html
    assets/auth.css, assets/auth.js
  start.bat / start.sh  - ek click se chalane ke liye
```

## Security jo laga hai

- Password bcrypt se hash hote hain (kabhi plain save nahi)
- Login cookie httpOnly + sameSite, 7 din ki, logout / password reset pe session delete
- Reset / verify tokens database mein hashed save hote hain, reset link 1 ghante mein expire
- Login/signup pe rate limit (15 minute mein 20 koshish per IP)
- Database aur server code browser se download nahi ho sakte (sirf `public/` serve hota hai)
- "Email exist karta hai ya nahi" forgot-password se pata nahi chalta

## Problems

- **Port 3000 busy hai** -> `.env` mein `PORT=3001` likhein.
- **Mac/Linux pe sqlite3 / bcrypt error** -> `node_modules` folder delete karke `npm install` chalayein.
- **Saare users hatane hain** -> server band karke `backend/bluharbor.db` delete kar dein.
