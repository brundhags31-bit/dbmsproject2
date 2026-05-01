# Smart Library Management System

Full-stack DBMS project with:
- **Frontend:** React + Tailwind CSS
- **Backend:** Node.js + Express
- **Database:** MySQL

## Folder Structure

```text
dbms1/
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── auth.js
│   │   ├── db.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── api.js
│   │   ├── App.jsx
│   │   ├── main.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── sql/
    └── schema.sql
```

## ER Diagram (Text Representation)

```text
Users (1) --------< (M) Borrows (M) >-------- (1) Books
  |                                      |
  |                                      └── available_copies, total_copies
  |
  └--------< (M) Book_Reviews (M) >----- (1) Books

Borrows (1) -------- (0..1) Fines

Admins (separate management table)
```

### Key Relationships
- `users.user_id` → `borrows.user_id` (1:M)
- `books.book_id` → `borrows.book_id` (1:M)
- `borrows.borrow_id` → `fines.borrow_id` (1:0..1, unique FK)
- `users.user_id` → `book_reviews.user_id` (1:M)
- `books.book_id` → `book_reviews.book_id` (1:M)

## DBMS Requirements Covered

- 5+ normalized tables up to **3NF**:
  - `users`, `books`, `borrows`, `fines`, `admins` (+ `book_reviews`)
- DDL + DML included in `sql/schema.sql`
- Trigger:
  - `trg_borrows_after_update_fine` (auto fine calculation on late return)
- Stored procedures:
  - `sp_issue_book` (only if book available)
  - `sp_return_book` (return workflow + trigger fine)
- Sample seed data included

## API Routes

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`

### Books
- `GET /api/books`
- `GET /api/books/categories`
- `GET /api/books/:bookId`
- `GET /api/books/me/eco-score`

### Borrow / Return
- `GET /api/borrows/me`
- `POST /api/borrows/issue`
- `POST /api/borrows/return`
- `GET /api/borrows/me/fines`

### Reviews / Ratings
- `GET /api/reviews/book/:bookId`
- `POST /api/reviews`

### Recommendations (AI-style history-based)
- `GET /api/recommend/me`

### Analytics
- `GET /api/analytics/overview`
- `GET /api/analytics/most-borrowed`
- `GET /api/analytics/active-users`

### Admin
- `GET /api/admin/users`
- `POST /api/admin/books`
- `PUT /api/admin/books/:bookId`
- `DELETE /api/admin/books/:bookId`

### QR
- `POST /api/qr/generate`

## Advanced Features Implemented

- Authentication (register/login with JWT)
- Smart search (title/author/category)
- Issue/return via stored procedures
- Auto fine trigger for overdue returns
- Admin dashboard + analytics
- Recommendation engine from user borrowing history
- QR code issue/return workflow support
- Email due-date reminder scheduler (SMTP)
- Eco-score tracking
- Real-time availability updates using Socket.IO
- Voice search in frontend (Web Speech API)
- Rating/review system

## Run Locally

## 1) Database setup (MySQL 8+)

1. Start MySQL server.
2. Import schema:
   - Open MySQL client/Workbench
   - Run `sql/schema.sql`

## 2) Backend setup

```bash
cd backend
cp .env.example .env
# edit .env with your DB + JWT + SMTP values
npm install
npm run dev
```

Backend runs at `http://localhost:5000`.

## 3) Frontend setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

## Optional Environment Variables

Frontend (`frontend/.env`):
```env
VITE_API_BASE=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Backend (`backend/.env`):
```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=smart_library
JWT_SECRET=change_me
JWT_EXPIRES_IN=7d
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@example.com
SMTP_PASS=your_app_password
FROM_EMAIL="Smart Library <no-reply@smartlibrary.local>"
```

## Notes

- You need MySQL installed/running (or use Docker MySQL).
- Sample data is already included in `schema.sql`.
- For reminders, SMTP credentials are required; otherwise reminder scheduler silently skips emails.
