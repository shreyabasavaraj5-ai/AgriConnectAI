# AgriConnect AI
### An Intelligent Farmer-to-Market Direct Trading and Bidding Platform

AgriConnect AI is a full-stack agricultural trading, live WebSocket bidding, market intelligence, and multilingual voice-assisted platform built with **React + Vite + Tailwind CSS** on the frontend and **Python FastAPI + SQLAlchemy + SQLite** on the backend.

---

## Quick Startup on Windows (VS Code)

### 1. Start the Backend Server (Terminal 1)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
The SQLite database (`backend/agriconnect.db`), local SVG crop/equipment images (`backend/static/images/`), and realistic sample data are automatically initialized and seeded on first startup.

- Backend Health Check: http://127.0.0.1:8000/api/health
- Interactive Swagger API Docs: http://127.0.0.1:8000/docs

### 2. Start the Frontend Dev Server (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173 in your browser.

---

## Demo Login Credentials

| Role | Email | Mobile | Password |
| :--- | :--- | :--- | :--- |
| **Farmer** | `farmer@agriconnect.ai` | `9845011223` | `Farmer@123` |
| **Buyer** | `buyer@agriconnect.ai` | `9900112233` | `Buyer@123` |
| **Administrator** | `admin@agriconnect.ai` | `9000000001` | `Admin@123` |

*(You can also register brand-new Farmer and Buyer accounts from `/register`, or click "Use Demo" on `/login`.)*

---

## Optional External AI Credentials
Agri AI Assistant works out of the box with its built-in database-aware **local fallback assistant**. To enable Gemini or OpenAI responses, copy `backend/.env.example` to `backend/.env` and set either:
```env
GEMINI_API_KEY=your_key_here
# or
OPENAI_API_KEY=your_key_here
```

---

## Running Automated Backend Tests
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v tests/test_api.py
```
