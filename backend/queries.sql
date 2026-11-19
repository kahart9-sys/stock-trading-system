
---------------------------------------- Users ----------------------------------------
-- Create new customer account
INSERT INTO users
    (full_name, username, email)
VALUES
    ($1, $2, $3)
RETURNING *;


-- Create new admin account
INSERT INTO users
    (full_name, username, email, user_type)
VALUES
    ($1, $2, $3, 'admin')
RETURNING *;


---------------------------------------- Stocks ----------------------------------------
-- Admin creates stock
INSERT INTO stocks
    (company_name, ticker, volume, current_price, opening_price, high_price, low_price)
VALUES
    ($1, $2, $3, $4, $4, $4, $4)
RETURNING *;


-- Get all available stocks for homepage
SELECT
    stock_id,
    company_name,
    ticker,
    volume,
    current_price,
    opening_price,
    high_price,
    low_price
FROM stocks;



---------------------------------- Orders / Transactions ----------------------------------
-- Get transaction history for one user
SELECT
    orders.order_id,
    stocks.company_name,
    stocks.ticker,
    orders.order_type,
    orders.shares,
    orders.price,
    orders.status,
    orders.date_time
FROM orders
JOIN stocks
    ON orders.stock_id = stocks.stock_id
WHERE orders.user_id = $1
ORDER BY orders.date_time DESC;


-- Create pending buy/sell order
INSERT INTO orders
    (user_id, stock_id, order_type, shares)
VALUES
    ($1, $2, $3, $4);
