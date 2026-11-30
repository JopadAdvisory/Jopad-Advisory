# 🚀 JOPAD Advisory Website

A modern, responsive web platform for JOPAD Advisory, built to deliver seamless advisory booking, client intake, and automated communication workflows.

![Homepage](./frontend/images/homepage.png)
---

## 🌐 Live Site  
https://jopadconsulting.com  

---

## 📌 Overview  

This project is a full-stack advisory platform, not just a static website.  

It enables clients to:  
- Book advisory sessions  
- Submit intake forms  
- Receive automated confirmations  
- Get calendar scheduling via Google Calendar  

At the same time, it provides the business with:  
- Data storage (MongoDB)  
- Backup (Airtable)  
- Automated email workflows  

---

## 📸 Screenshots

### Booking System
![Booking](./frontend/images/booking.png)

### Intake Form
![Intake](./frontend/images/intake.png)


## 🚀 Features  

### 🎯 Frontend
- Fully responsive design (mobile, tablet, desktop)  
- Clean, modern UI/UX  
- Optimized performance  
- SEO-ready structure  

### 📅 Advisory Booking System
- Real-time booking with conflict detection  
- Google Meet link auto-generation  
- Google Calendar integration  
- Time slot validation  

### 📝 Intake System
- Custom intake form 
- Spam protection (honeypot field)  
- Structured data collection  

### 📧 Email System (Resend)
- Branded email notifications  
- Client confirmation emails  
- Admin alert emails  

### 🗄 Data Management
- MongoDB (primary database)  
- Airtable (backup + external access)  

---

## 🛠 Tech Stack  

### Frontend
- HTML5  
- CSS3  
- JavaScript  

### Backend
- Node.js  
- Express.js  

### Services & Integrations
- Vercel – frontend hosting  
- Render – backend hosting  
- MongoDB – primary database  
- Airtable – backup storage  
- Resend – email delivery  
- Google Calendar – scheduling integration  

---

## 📁 Project Structure  

```
/project-root
├── frontend/                 Website source (plain HTML, CSS, JavaScript)
│   ├── *.html                Pages (index, insights, testimonials, solutions, advisorySession)
│   ├── partials/             Shared nav.html, footer.html, head.html (edit once, every page updates)
│   ├── templates/article.html  Template for every Insights article page
│   ├── data/solutions.js     Content of the Solutions page
│   ├── css/  javaScript/  images/  fonts/  vendor/  documents/
├── build/                    Build step (plain Node, no dependencies)
│   ├── build.js              Assembles frontend/ into dist/
│   ├── articles.js           Article pages, Insights cards, sitemap
│   ├── solutions.js          Renders the Solutions page from data/solutions.js
│   └── site.config.js        Site-wide settings
├── backend/                  Express API (bookings, intake, articles)
└── vercel.json               Build command, redirects, caching
```

---

## 🧑‍💻 Working on the Site  

| Task | How |
|---|---|
| Preview locally | `npm run preview`, then open http://localhost:5050 (needs Node 18+). Offline: `ARTICLES_FILE=articles.json npm run preview` |
| Change the nav, footer or shared `<head>` | Edit `frontend/partials/*.html` |
| Publish a new article | Add it to the database (e.g. `backend/seedArticles.js`), then redeploy on Vercel. Each article becomes a page at `/insights/<slug>` and is added to the sitemap |
| Share images (Open Graph) | `npm run og` regenerates `frontend/images/og/` for every page and article (needs Playwright: `npm install --no-save playwright && npx playwright install chromium`). Run after publishing an article, then commit the new image |
| Add an article image | Put it in `frontend/images/insights/`. Optionally add a 960px-wide copy named `name-960.webp` for faster cards |
| Launch a Solutions practice area | In `frontend/data/solutions.js`, set `status: "available"` and add a `detail` block |
| Make the Solutions page public | Set `solutionsPageLive: true` in `build/site.config.js` (nav links switch to it and it joins the sitemap) |

The build fails, and Vercel keeps the current site live, if a partial or placeholder is missing or the articles API can't be reached.

---

## ⚙️ Deployment  

- Frontend deployed via Vercel (runs `npm run build`, serves `dist/`)  
- Backend deployed via Render  

Note:  
Render free tier may experience cold starts, which can delay API responses.

---

## 📧 Email Workflow  

Powered by Resend  

### Booking Flow:
1. User books session  
2. Data saved to MongoDB  
3. Backup sent to Airtable 
3. Backend creates Google Calendar event  
4. Emails sent:
   - Client confirmation  
   - Admin notification  

### Intake Flow:
1. User submits intake form  
2. Data saved to MongoDB  
3. Backup sent to Airtable  
4. Emails sent:
   - Admin notification  
   - client acknowledgment  

---

## 📈 SEO & Optimization  

- Meta tags implemented  
- Open Graph tags configured  
- Sitemap and robots.txt included  
- Optimized assets and images  

---

## 🔐 Security Considerations  

- Environment variables for API keys  
- Honeypot spam protection  
- Backend validation for all requests  
- No sensitive data exposed on frontend  

---

## 📄 License  

This project is proprietary and developed for client use only.

---

## 🤝 Acknowledgements  

Developed as a full-stack advisory platform for JOPAD Advisory, combining scheduling, communication, and client management into one seamless system.

---

<!-- ## 🔥 Future Improvements  

- Email analytics & delivery tracking  
- Admin dashboard  
- Payment integration  
- Custom domain email (Google Workspace)  
- Queue system for bookings -->