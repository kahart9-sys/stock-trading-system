# Stock Trading Simulation System

A full-stack stock trading simulation developed as a senior capstone project for Arizona State University's Bachelor of Science in Information Technology program.

The application simulates stock market operations, allowing users to manage accounts, trade stocks, monitor investments, and review transaction histories. Administrative tools provide control over stock listings, market hours, and scheduled market closures.

## Technologies Used

**Frontend**
- HTML5
- CSS3
- JavaScript
- Chart.js

**Backend**
- Node.js
- Express.js
- REST APIs

**Database**
- PostgreSQL
- Supabase

**Deployment**
- Amazon Web Services (AWS)

## Application Screenshots

### Homepage
![Stock Trading System Homepage](screenshots/homepage.png)

### Stock Price Charts
![Historical Stock Price Charts](screenshots/history_chart.png)

### Portfolio
![User Portfolio](screenshots/portfolio.png)

### Transaction History
![Transaction History](screenshots/transaction_history.png)

### Administrator Dashboard
![Administrator Dashboard](screenshots/admin_dashboard.png)

### Administrator Dashboard - Market Hours
![Administrator Dashboard - Market Hours](screenshots/admin_market_hours.png)

### Administrator Dashboard - Market Schedule
![Administrator Dashboard - Market Schedule](screenshots/admin_market_schedule.png)


---

## Application Features

### User Account Management
- Account registration and authentication
- User and administrator access
- Account validation
- Cash account management

### Stock Trading
- View available stocks and current prices
- Submit buy and sell orders
- Track pending and completed transactions
- Cancel eligible pending orders
- Monitor stock holdings and portfolio value

### Market Operations
- Market open and closed status
- Configurable trading hours
- Scheduled market closures
- Pending-order processing based on market availability

### Administrative Controls
- Create and manage stock listings
- Generate simulated stock data
- Modify market operating hours
- Schedule market closures
- Manage administrative settings

### Data Visualization
- Historical stock price charts
- Multiple chart time ranges
- Stock price and performance information
- Portfolio and transaction displays

## System Architecture

The application follows a client-server architecture:

**Frontend (HTML/CSS/JavaScript)**  
↓ REST API requests  
**Backend (Node.js/Express)**  
↓ SQL queries  
**PostgreSQL Database (Supabase)**

The application was also deployed using AWS infrastructure.

## My Contributions

My primary responsibility was application development, including user interfaces, administrative functionality, and integration with backend services.

Key contributions included:

- Developing and refining interactive frontend interfaces.
- Implementing administrative stock management functionality.
- Developing market hours and market closure controls.
- Implementing simulated stock generation functionality.
- Integrating frontend components with REST API endpoints.
- Creating historical stock price charts using Chart.js.
- Implementing input validation and user-facing error handling.
- Contributing to backend application logic and debugging.
- Improving application usability, responsiveness, and visual consistency.

## Team Collaboration

This application was developed collaboratively by a three-person team.

Responsibilities were divided across application development, backend/database infrastructure, cloud deployment, and quality assurance.

My teammates contributed substantially to database development, backend services, AWS deployment, and software testing.

## Local Development

### Prerequisites

- Node.js
- npm
- Access to a PostgreSQL database

### Installation

Clone the repository:

```bash
git clone https://github.com/kahart9-sys/stock-trading-system.git
```

Navigate to the backend directory:

```bash
cd stock-trading-system/backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the backend directory containing the appropriate database connection configuration:

```env
DATABASE_URL=your_database_connection_string
```

Start the backend:

```bash
node server.js
```

The frontend consists of HTML, CSS, and JavaScript files located in the `frontend` directory.

**Note:** Database access and configuration are required for full application functionality.

## Project Context

This project was developed for educational purposes. Stock prices, transactions, and trading operations are simulated and do not involve real financial trading.

## Author

**Kristen Hart**  
Bachelor of Science in Information Technology  
Arizona State University — December 2026  
Summa Cum Laude