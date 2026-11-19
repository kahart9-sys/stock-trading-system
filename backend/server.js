const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const pool = require("./db");

const app = express();

app.use(cors());
app.use(express.json());

// MARKET OPEN?
async function isMarketOpen() {
    // TESTING ONLY
//    return true;
    const formatter = new Intl.DateTimeFormat(
        "en-US",
        {
            timeZone: "America/New_York",
            weekday: "short",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        }
    );
    const parts =
        formatter.formatToParts(new Date());
    const values = {};
    parts.forEach(function(part) {
        values[part.type] = part.value;
    });
    const weekday = values.weekday;
    const hour = Number(values.hour);
    const minute = Number(values.minute);
    const currentDate =
        `${values.year}-${values.month}-${values.day}`;
    if (
        weekday === "Sat" ||
        weekday === "Sun"
    ) {
        return false;
    }
    const closureResult = await pool.query(
        `
        SELECT closure_id
        FROM market_closures
        WHERE closure_date = $1
        LIMIT 1
        `,
        [currentDate]
    );
    if (closureResult.rows.length > 0) {
        return false;
    }
    const result = await pool.query(
        `
        SELECT 
            open_time,
            close_time,
            manual_close
        FROM market_schedule
        LIMIT 1
        `
    );
    if (result.rows.length === 0) {
        return false;
    }
    const schedule = result.rows[0];
    if (schedule.manual_close) {
        return false;
    }
    const openParts =
        schedule.open_time.split(":");
    const closeParts =
        schedule.close_time.split(":");
    const marketOpen =
        Number(openParts[0]) * 60 +
        Number(openParts[1]);
    const marketClose =
        Number(closeParts[0]) * 60 +
        Number(closeParts[1]);
    const currentMinutes =
        hour * 60 + minute;
    return (
        currentMinutes >= marketOpen &&
        currentMinutes < marketClose
    );
}
async function isMarketManuallyClosed() {
    try {
        const result = await pool.query(
            `
            SELECT manual_close
            FROM market_schedule
            WHERE manual_close = true
            LIMIT 1
            `
        );
        return result.rows.length > 0;
    } catch (error) {
        console.error(
            "Unable to check manual market status:",
            error
        );
        return false;
    }
}

// SIMULATE STOCK PRICE FLUCTUATIONS
async function updateStockPrices() {
    try {
        if (!(await isMarketOpen())) {
            return;
        }
        const today = new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/New_York",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date());
        const result = await pool.query(`
            SELECT
                stock_id,
                current_price,
                last_price_reset
            FROM stocks
        `);
        for (const stock of result.rows) {
            const currentPrice = Number(stock.current_price);
            const lastReset = stock.last_price_reset
                ? new Date(stock.last_price_reset)
                    .toISOString()
                    .split("T")[0]
                : null;
            if (lastReset !== today) {
                await pool.query(`
                    UPDATE stocks
                    SET
                        opening_price = current_price,
                        high_price = current_price,
                        low_price = current_price,
                        last_price_reset = $1
                    WHERE stock_id = $2
                `, [today, stock.stock_id]);
                console.log(
                    `Daily prices reset for stock ${stock.stock_id}`
                );
            }
            const changePercent = (Math.random() - 0.5) * 0.01;
            const newPrice = Math.max(
                0.01,
                Math.round(
                    currentPrice * (1 + changePercent) * 100
                ) / 100
            );
            await pool.query(`
                UPDATE stocks
                SET
                    current_price = $1,
                    high_price = GREATEST(high_price, $1),
                    low_price = LEAST(low_price, $1)
                WHERE stock_id = $2
            `, [newPrice, stock.stock_id]);
            await pool.query(`
                INSERT INTO stock_price_history
                    (stock_id, price)
                VALUES ($1, $2)
            `, [stock.stock_id, newPrice]);
            console.log(
                `Stock ${stock.stock_id}: $${currentPrice} -> $${newPrice}`
            );
        }
    } catch (error) {
        console.error("Stock price update error:", error);
    }
}

// AUTOMATIC STOCK PRICE UPDATES
setInterval(async () => {
    await updateStockPrices();
}, 30000);

// MARKET STATUS
app.get(
    "/api/market-status",
    async function(req, res) {
        try {
            const scheduleOpen =
                await isMarketOpen();
            const manuallyClosed =
                await isMarketManuallyClosed();
            const marketOpen =
                scheduleOpen && !manuallyClosed;
            res.json({
                is_open: marketOpen,
                manual_close: manuallyClosed
            });
        } catch (error) {
            console.error(
                "Unable to determine market status:",
                error
            );
            res.status(500).json({
                error:
                    "Unable to determine market status."
            });
        }
    }
);

// UPDATE MARKET HOURS
app.put(
    "/api/market-hours",
    async function(req, res) {
        try {
            const {
                open_time,
                close_time
            } = req.body;
            if (!open_time || !close_time) {
                return res.status(400).json({
                    error:
                        "Open time and close time are required."
                });
            }
            const permittedOpen = "09:30";
            const permittedClose = "16:00";

            if (open_time < permittedOpen) {
                return res.status(400).json({
                    error:
                        "The market cannot open earlier than 9:30 AM."
                });
            }
            if (close_time > permittedClose) {
                return res.status(400).json({
                    error:
                        "The market cannot close later than 4:00 PM."
                });
            }
            if (close_time <= open_time) {
                return res.status(400).json({
                    error:
                        "The market closing time must be later than the opening time."
                });
            }
            const result = await pool.query(
                `
                UPDATE market_schedule
                SET open_time = $1,
                    close_time = $2
                RETURNING *
                `,
                [
                    open_time,
                    close_time
                ]
            );
            if (result.rows.length === 0) {
                return res.status(404).json({
                    error:
                        "Market schedule was not found."
                });
            }
            res.json({
                message:
                    "Market hours updated successfully.",
                schedule: result.rows[0]
            });
        } catch (error) {
            console.error(
                "Unable to update market hours:",
                error
            );
            res.status(500).json({
                error:
                    "Unable to update market hours."
            });
        }
    }
);

// GET MARKET HOURS
app.get(
    "/api/market-hours",
    async function(req, res) {
        try {
            const result = await pool.query(
                `
                SELECT
                    open_time,
                    close_time
                FROM market_schedule
                LIMIT 1
                `
            );
            if (result.rows.length === 0) {
                return res.status(404).json({
                    error:
                        "Market schedule was not found."
                });
            }
            res.json(result.rows[0]);
        } catch (error) {
            console.error(
                "Unable to retrieve market hours:",
                error
            );
            res.status(500).json({
                error:
                    "Unable to retrieve market hours."
            });
        }
    }
);

// UPDATE MANUAL MARKET CLOSURE
app.put(
    "/api/market-manual-close",
    async function(req, res) {
        try {
            const { manual_close } = req.body;
            if (typeof manual_close !== "boolean") {
                return res.status(400).json({
                    error:
                        "Manual close status must be true or false."
                });
            }
            const result = await pool.query(
                `
                UPDATE market_schedule
                SET manual_close = $1
                RETURNING *
                `,
                [manual_close]
            );
            if (result.rows.length === 0) {
                return res.status(404).json({
                    error:
                        "Market schedule was not found."
                });
            }
            res.json({
                message:
                    "Manual market status updated successfully.",
                schedule: result.rows[0]
            });
        } catch (error) {
            console.error(
                "Unable to update manual market status:",
                error
            );
            res.status(500).json({
                error:
                    "Unable to update manual market status."
            });
        }
    }
);

// GET MARKET CLOSURES
app.get(
    "/api/market-closures",
    async function(req, res) {
        try {
            const result = await pool.query(
                `
                SELECT
                    closure_id,
                    closure_date::text AS closure_date,
                    reason
                FROM market_closures
                ORDER BY closure_date ASC
                `
            );
            res.json(result.rows);
        } catch (error) {
            console.error(
                "Unable to retrieve market closures:",
                error
            );
            res.status(500).json({
                error:
                    "Unable to retrieve market closures."
            });
        }
    }
);

// ADD MARKET CLOSURE
app.post(
    "/api/market-closures",
    async function(req, res) {
        try {
            const {
                closure_date,
                reason
            } = req.body;
            if (!closure_date || !reason) {
                return res.status(400).json({
                    error:
                        "Closure date and reason are required."
                });
            }
            const result = await pool.query(
                `
                INSERT INTO market_closures
                    (closure_date, reason)
                VALUES
                    ($1, $2)
                RETURNING
                    closure_id,
                    closure_date::text AS closure_date,
                    reason
                `,
                [
                    closure_date,
                    reason.trim()
                ]
            );
            res.status(201).json(
                result.rows[0]
            );
        } catch (error) {
            console.error(
                "Unable to add market closure:",
                error
            );
            if (error.code === "23505") {
                return res.status(400).json({
                    error:
                        "A market closure already exists for this date."
                });
            }
            res.status(500).json({
                error:
                    "Unable to add market closure."
            });
        }
    }
);

// DELETE MARKET CLOSURE
app.delete(
    "/api/market-closures/:closureId",
    async function(req, res) {
        try {
            const closureId =
                Number(req.params.closureId);
            if (!Number.isInteger(closureId)) {
                return res.status(400).json({
                    error:
                        "Invalid market closure."
                });
            }
            const result = await pool.query(
                `
                DELETE FROM market_closures
                WHERE closure_id = $1
                RETURNING closure_id
                `,
                [closureId]
            );
            if (result.rows.length === 0) {
                return res.status(404).json({
                    error:
                        "Market closure was not found."
                });
            }
            res.json({
                message:
                    "Market closure removed successfully."
            });
        } catch (error) {
            console.error(
                "Unable to remove market closure:",
                error
            );
            res.status(500).json({
                error:
                    "Unable to remove market closure."
            });
        }
    }
);

// STOCKS
app.get("/api/stocks", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                stock_id,
                company_name,
                ticker,
                volume,
                current_price,
                opening_price,
                high_price,
                low_price
            FROM stocks
            ORDER BY company_name ASC
        `);
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Database error" });
    }
});

// STOCK PRICE HISTORY
app.get("/api/stocks/:stockId/history", async (req, res) => {
    try {
        const stockId = Number(req.params.stockId);
        if (!Number.isInteger(stockId) || stockId < 1) {
            return res.status(400).json({
                error: "Invalid stock ID."
            });
        }
        const result = await pool.query(
            `
            SELECT
                price,
                recorded_at
            FROM stock_price_history
            WHERE stock_id = $1
            ORDER BY recorded_at ASC, history_id ASC
            `,
            [stockId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(
            "Unable to retrieve stock price history:",
            error
        );
        res.status(500).json({
            error: "Unable to retrieve stock price history."
        });
    }
});

// CREATE NEW STOCK - ADMIN
app.post("/api/stocks", async (req, res) => {
    const {
        company_name,
        ticker,
        volume,
        initial_price,
        user_id
    } = req.body;
    try {
        const userResult = await pool.query(
            `
            SELECT user_type
            FROM users
            WHERE user_id = $1
            `,
            [user_id]
        );
        if (userResult.rows.length === 0) {
            return res.status(404).json({
                error: "User not found."
            });
        }
        if (userResult.rows[0].user_type !== "admin") {
            return res.status(403).json({
                error: "Administrator access is required."
            });
        }
        if (
            !company_name ||
            !ticker ||
            !volume ||
            !initial_price
        ) {
            return res.status(400).json({
                error: "All stock fields are required."
            });
        }
        const formattedTicker =
            ticker.trim().toUpperCase();
        const existingStock = await pool.query(
            `
            SELECT stock_id
            FROM stocks
            WHERE UPPER(ticker) = $1
            `,
            [formattedTicker]
        );
        if (existingStock.rows.length > 0) {
            return res.status(409).json({
                error: "That stock ticker already exists."
            });
        }
        const result = await pool.query(
            `
            INSERT INTO stocks
                (
                    company_name,
                    ticker,
                    volume,
                    current_price,
                    opening_price,
                    high_price,
                    low_price
                )
            VALUES
                ($1, $2, $3, $4, $4, $4, $4)
            RETURNING *
            `,
            [
                company_name.trim(),
                formattedTicker,
                volume,
                initial_price
            ]
        );
        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error(
            "Unable to create stock:",
            error
        );
        res.status(500).json({
            error: "Unable to create stock."
        });
    }
});

// DELETE STOCK - ADMIN
app.delete("/api/stocks/:stockId", async (req, res) => {
    const stockId = Number(req.params.stockId);
    const { user_id } = req.body;
    if (!Number.isInteger(stockId) || stockId <= 0) {
        return res.status(400).json({
            error: "Invalid stock ID."
        });
    }
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const userResult = await client.query(
            `
            SELECT user_type
            FROM users
            WHERE user_id = $1
            `,
            [user_id]
        );
        if (
            userResult.rows.length === 0 ||
            userResult.rows[0].user_type !== "admin"
        ) {
            await client.query("ROLLBACK");
            return res.status(403).json({
                error: "Administrator access is required."
            });
        }
        const stockResult = await client.query(
            `
            SELECT stock_id, company_name, ticker
            FROM stocks
            WHERE stock_id = $1
            FOR UPDATE
            `,
            [stockId]
        );
        if (stockResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                error: "Stock not found."
            });
        }
        const ordersResult = await client.query(
            `
            SELECT COUNT(*) AS total
            FROM orders
            WHERE stock_id = $1
            `,
            [stockId]
        );
        const portfolioResult = await client.query(
            `
            SELECT COUNT(*) AS total
            FROM portfolio
            WHERE stock_id = $1
            `,
            [stockId]
        );
        if (
            Number(ordersResult.rows[0].total) > 0 ||
            Number(portfolioResult.rows[0].total) > 0
        ) {
            await client.query("ROLLBACK");

            return res.status(409).json({
                error:
                    "This stock cannot be deleted because " +
                    "it has existing orders or portfolio holdings."
            });
        }
        await client.query(
            `
            DELETE FROM stock_price_history
            WHERE stock_id = $1
            `,
            [stockId]
        );
        await client.query(
            `
            DELETE FROM stocks
            WHERE stock_id = $1
            `,
            [stockId]
        );
        await client.query("COMMIT");
        res.json({
            message: "Stock deleted successfully.",
            ticker: stockResult.rows[0].ticker
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error(
            "Unable to delete stock:",
            error
        );
        res.status(500).json({
            error: "Unable to delete stock."
        });
    } finally {
        client.release();
    }
});

//ORDER
app.post("/api/orders", async (req, res) => {
    try {
        const {
            user_id,
            stock_id,
            order_type,
            shares
        } = req.body;
        if (!user_id || !stock_id || !order_type || shares < 1) {
            return res.status(400).json({
                error: "Invalid order information."
            });
        }
        const stockResult = await pool.query(
            `
            SELECT current_price
            FROM stocks
            WHERE stock_id = $1
            `,
            [stock_id]
        );
        if (stockResult.rows.length === 0) {
            return res.status(404).json({
                error: "Stock not found."
            });
        }
        const currentPrice =
            Number(stockResult.rows[0].current_price);
        const totalCost =
            currentPrice * Number(shares);
        if (order_type === "buy") {
            const userResult = await pool.query(
                `
                SELECT cash_balance
                FROM users
                WHERE user_id = $1
                `,
                [user_id]
            );
            if (userResult.rows.length === 0) {
                return res.status(404).json({
                    error: "User not found."
                });
            }
            const cashBalance =
                Number(userResult.rows[0].cash_balance);
            if (cashBalance < totalCost) {
                return res.status(400).json({
                    error: "Insufficient funds for this purchase."
                });
            }
        }
        const result = await pool.query(
            `
            INSERT INTO orders
                (
                    user_id,
                    stock_id,
                    order_type,
                    shares
                )
            VALUES
                ($1, $2, $3, $4)
            RETURNING *
            `,
            [
                user_id,
                stock_id,
                order_type,
                shares
            ]
        );
        const createdOrder = result.rows[0];
        res.status(201).json(createdOrder);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Unable to create order."
        });
    }
});

//USER PORTFOLIO
app.get("/api/portfolio/:userId", async (req, res) => {
    try {
        const userId = Number(req.params.userId);
        const result = await pool.query(
            `
            SELECT
                portfolio.portfolio_id,
                portfolio.user_id,
                portfolio.stock_id,
                portfolio.shares_owned,
                portfolio.average_purchase_price,
                stocks.company_name,
                stocks.ticker,
                stocks.current_price
            FROM portfolio
            JOIN stocks
                ON portfolio.stock_id = stocks.stock_id
            WHERE portfolio.user_id = $1
            ORDER BY stocks.ticker
            `,
            [userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Unable to load portfolio"
        });
    }
});

// EXECUTE ORDER
app.post("/api/orders/:orderId/execute", async (req, res) => {
    if (!(await isMarketOpen())) {
        return res.status(400).json({
            error:
                "The market is closed. " +
                "This order will remain pending."
        });
    }
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const orderId = Number(req.params.orderId);
        const orderResult = await client.query(
            `
            SELECT
                orders.order_id,
                orders.user_id,
                orders.stock_id,
                orders.order_type,
                orders.shares,
                orders.status,
                stocks.current_price
            FROM orders
            JOIN stocks
                ON orders.stock_id = stocks.stock_id
            WHERE orders.order_id = $1
            FOR UPDATE
            `,
            [orderId]
        );
        if (orderResult.rows.length === 0) {
            throw new Error("Order not found");
        }
        const order = orderResult.rows[0];
        if (order.status !== "pending") {
            throw new Error("Order is not pending");
        }
        const price = Number(order.current_price);
        const shares = Number(order.shares);
        const total = price * shares;
        if (order.order_type === "buy") {
            const userResult = await client.query(
                `
                SELECT cash_balance
                FROM users
                WHERE user_id = $1
                FOR UPDATE
                `,
                [order.user_id]
            );
            if (userResult.rows.length === 0) {
                throw new Error("User not found");
            }
            const cashBalance =
                Number(userResult.rows[0].cash_balance);
            if (cashBalance < total) {
                throw new Error("Insufficient funds");
            }
            await client.query(
                `
                UPDATE users
                SET cash_balance = cash_balance - $1
                WHERE user_id = $2
                `,
                [total, order.user_id]
            );
            const holdingResult = await client.query(
                `
                SELECT
                    portfolio_id,
                    shares_owned,
                    average_purchase_price
                FROM portfolio
                WHERE user_id = $1
                AND stock_id = $2
                FOR UPDATE
                `,
                [order.user_id, order.stock_id]
            );
            if (holdingResult.rows.length > 0) {
                const holding = holdingResult.rows[0];
                const existingShares =
                    Number(holding.shares_owned);
                const existingAverage =
                    holding.average_purchase_price === null
                        ? null
                        : Number(holding.average_purchase_price);
                const newTotalShares =
                    existingShares + shares;
                const newAverage =
                    existingAverage === null
                        ? null
                        : (
                            (existingShares * existingAverage) +
                            (shares * price)
                        ) / newTotalShares;
                await client.query(
                    `
                    UPDATE portfolio
                    SET
                        shares_owned = $1,
                        average_purchase_price = $2
                    WHERE portfolio_id = $3
                    `,
                    [
                        newTotalShares,
                        newAverage,
                        holding.portfolio_id
                    ]
                );
            } else {
                await client.query(
                    `
                    INSERT INTO portfolio
                        (
                            user_id,
                            stock_id,
                            shares_owned,
                            average_purchase_price
                        )
                    VALUES
                        ($1, $2, $3, $4)
                    `,
                    [
                        order.user_id,
                        order.stock_id,
                        shares,
                        price
                    ]
                );
            }
        } else if (order.order_type === "sell") {
            const holdingResult = await client.query(
                `
                SELECT
                    portfolio_id,
                    shares_owned
                FROM portfolio
                WHERE user_id = $1
                AND stock_id = $2
                FOR UPDATE
                `,
                [order.user_id, order.stock_id]
            );
            if (holdingResult.rows.length === 0) {
                throw new Error(
                    "You do not own this stock."
                );
            }
            const sharesOwned =
                Number(holdingResult.rows[0].shares_owned);
            if (sharesOwned < shares) {
                throw new Error(
                    "You do not own enough shares."
                );
            }
            const newShareBalance =
                sharesOwned - shares;
            await client.query(
                `
                UPDATE users
                SET cash_balance = cash_balance + $1
                WHERE user_id = $2
                `,
                [total, order.user_id]
            );
            if (newShareBalance === 0) {
                await client.query(
                    `
                    DELETE FROM portfolio
                    WHERE portfolio_id = $1
                    `,
                    [holdingResult.rows[0].portfolio_id]
                );
            } else {
                await client.query(
                    `
                    UPDATE portfolio
                    SET shares_owned = $1
                    WHERE portfolio_id = $2
                    `,
                    [
                        newShareBalance,
                        holdingResult.rows[0].portfolio_id
                    ]
                );
            }
        } else {
            throw new Error(
                "Invalid order type."
            );
        }
        const executedOrder = await client.query(
            `
            UPDATE orders
            SET
                price = $1,
                status = 'executed'
            WHERE order_id = $2
            RETURNING *
            `,
            [price, order.order_id]
        );
        await client.query("COMMIT");
        res.json(executedOrder.rows[0]);
    } catch (error) {
        await client.query("ROLLBACK");
        console.error(error);
        res.status(400).json({
            error: error.message
        });
    } finally {
        client.release();
    }
});

// USER ID
app.get("/api/users/:userId", async (req, res) => {
    try {
        const userId = Number(req.params.userId);
        const result = await pool.query(
            `
            SELECT
                user_id,
                full_name,
                username,
                email,
                user_type,
                cash_balance,
                bank_account_linked
            FROM users
            WHERE user_id = $1
            `,
            [userId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "User not found"
            });
        }
        res.json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Unable to load user"
        });
    }
});

// NEW USER ACCOUNT
app.post("/api/register", async (req, res) => {
    try {
        const {
            full_name,
            username,
            email,
            password
        } = req.body;
        if (!full_name || !username || !email || !password) {
            return res.status(400).json({
                error: "All fields are required."
            });
        }
        const existingUser = await pool.query(
            `
            SELECT user_id
            FROM users
            WHERE LOWER(username) = LOWER($1)
               OR LOWER(email) = LOWER($2)
            `,
            [username, email]
        );
        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                error: "Username or email is already in use."
            });
        }
        const passwordHash =
            await bcrypt.hash(password, 10);
        const result = await pool.query(
            `
            INSERT INTO users
                (
                    full_name,
                    username,
                    email,
                    user_type,
                    cash_balance,
                    password_hash
                )
            VALUES
                ($1, $2, $3, 'customer', 0, $4)
            RETURNING
                user_id,
                full_name,
                username,
                email,
                user_type,
                cash_balance,
                bank_account_linked
            `,
            [
                full_name,
                username,
                email,
                passwordHash
            ]
        );
        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Unable to create account."
        });
    }
});

// LOGIN
app.post("/api/login", async (req, res) => {
    try {
        const {
            username,
            password
        } = req.body;
        if (!username || !password) {
            return res.status(400).json({
                error: "Username and password are required."
            });
        }
        const result = await pool.query(
            `
            SELECT
                user_id,
                full_name,
                username,
                email,
                user_type,
                cash_balance,
                bank_account_linked,
                password_hash
            FROM users
            WHERE LOWER(username) = LOWER($1)
            `,
            [username]
        );
        if (result.rows.length === 0) {
            return res.status(401).json({
                error: "Incorrect username or password."
            });
        }
        const user = result.rows[0];
        if (!user.password_hash) {
            return res.status(401).json({
                error: "This account does not have a password."
            });
        }
        const passwordMatches =
            await bcrypt.compare(
                password,
                user.password_hash
            );
        if (!passwordMatches) {
            return res.status(401).json({
                error: "Incorrect username or password."
            });
        }
        res.json({
            user_id: user.user_id,
            full_name: user.full_name,
            username: user.username,
            email: user.email,
            user_type: user.user_type,
            cash_balance: user.cash_balance,
            bank_account_linked: user.bank_account_linked
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Unable to sign in."
        });
    }
});

//DEPOSIT ROUTE
app.post("/api/users/:userId/deposit", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const userId = Number(req.params.userId);
        const amount = Number(req.body.amount);
        if (!amount || amount <= 0) {
            throw new Error(
                "Deposit amount must be greater than $0."
            );
        }
        const balanceResult = await client.query(
            `
            UPDATE users
            SET cash_balance = cash_balance + $1
            WHERE user_id = $2
            RETURNING cash_balance
            `,
            [amount, userId]
        );
        if (balanceResult.rows.length === 0) {
            throw new Error("User not found.");
        }
        await client.query(
            `
            INSERT INTO cash_transactions
                (
                    user_id,
                    transaction_type,
                    amount
                )
            VALUES
                ($1, 'deposit', $2)
            `,
            [userId, amount]
        );
        await client.query("COMMIT");
        res.json({
            cash_balance:
                balanceResult.rows[0].cash_balance
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error(error);
        res.status(400).json({
            error: error.message
        });
    } finally {
        client.release();
    }
});


//WITHDRAW ROUTE
app.post("/api/users/:userId/withdraw", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const userId = Number(req.params.userId);
        const amount = Number(req.body.amount);
        if (!amount || amount <= 0) {
            throw new Error(
                "Withdrawal amount must be greater than $0."
            );
        }
        const balanceResult = await client.query(
            `
            UPDATE users
            SET cash_balance = cash_balance - $1
            WHERE user_id = $2
              AND cash_balance >= $1
            RETURNING cash_balance
            `,
            [amount, userId]
        );
        if (balanceResult.rows.length === 0) {
            throw new Error("Insufficient funds.");
        }
        await client.query(
            `
            INSERT INTO cash_transactions
                (
                    user_id,
                    transaction_type,
                    amount
                )
            VALUES
                ($1, 'withdrawal', $2)
            `,
            [userId, amount]
        );
        await client.query("COMMIT");
        res.json({
            cash_balance:
                balanceResult.rows[0].cash_balance
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error(error);
        res.status(400).json({
            error: error.message
        });
    } finally {
        client.release();
    }
});

//TRANSACTIONS
app.get("/api/transactions/:userId", async (req, res) => {
    try {
        const userId = Number(req.params.userId);
        const cashResult = await pool.query(
            `
            SELECT
                NULL::integer AS order_id,
                date_time,
                transaction_type AS type,
                amount,
                NULL::text AS ticker,
                NULL::integer AS shares,
                NULL::numeric AS price,
                'completed' AS status,
                'cash' AS category
            FROM cash_transactions
            WHERE user_id = $1
            `,
            [userId]
        );
        const orderResult = await pool.query(
            `
            SELECT
                orders.order_id,
                orders.date_time,
                orders.order_type AS type,
                NULL::numeric AS amount,
                stocks.ticker,
                orders.shares,
                orders.price,
                orders.status,
                'stock' AS category
            FROM orders
            JOIN stocks
                ON orders.stock_id = stocks.stock_id
            WHERE orders.user_id = $1
            `,
            [userId]
        );
        const transactions = [
            ...cashResult.rows,
            ...orderResult.rows
        ];
        transactions.sort(function(a, b) {
            return new Date(b.date_time) - new Date(a.date_time);
        });
        res.json(transactions);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Unable to load transaction history."
        });
    }
});

// ADD BANK ACCOUNT
app.post("/api/users/:userId/link-bank", async (req, res) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const userId = Number(req.params.userId);
        const amount = Number(req.body.amount);
        if (!amount || amount <= 0) {
            throw new Error(
                "Initial deposit must be greater than $0."
            );
        }
        const result = await client.query(
            `
            UPDATE users
            SET
                cash_balance = cash_balance + $1,
                bank_account_linked = true
            WHERE user_id = $2
            RETURNING
                cash_balance,
                bank_account_linked
            `,
            [amount, userId]
        );
        if (result.rows.length === 0) {
            throw new Error("User not found.");
        }
        await client.query(
            `
            INSERT INTO cash_transactions
                (
                    user_id,
                    transaction_type,
                    amount
                )
            VALUES
                ($1, 'deposit', $2)
            `,
            [userId, amount]
        );
        await client.query("COMMIT");
        res.json(result.rows[0]);
    } catch (error) {
        await client.query("ROLLBACK");
        console.error(error);
        res.status(400).json({
            error: error.message
        });
    } finally {
        client.release();
    }
});

// CANCEL PENDING ORDER
app.post("/api/orders/:orderId/cancel", async (req, res) => {
    try {
        const orderId =
            Number(req.params.orderId);
        const userId =
            Number(req.body.user_id);
        if (!orderId || !userId) {
            return res.status(400).json({
                error: "Invalid order information."
            });
        }
        const result = await pool.query(
            `
            UPDATE orders
            SET status = 'canceled'
            WHERE order_id = $1
              AND user_id = $2
              AND status = 'pending'
            RETURNING *
            `,
            [
                orderId,
                userId
            ]
        );
        if (result.rows.length === 0) {
            return res.status(400).json({
                error:
                    "This order cannot be canceled."
            });
        }
        res.json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Unable to cancel order."
        });
    }
});

// PROCESS PENDING ORDERS
async function processPendingOrders() {
    try {
        if (!(await isMarketOpen())) {
            return;
        }
        const result = await pool.query(
            `
            SELECT order_id
            FROM orders
            WHERE status = 'pending'
                AND date_time <= NOW() - INTERVAL '10 seconds'
            ORDER BY date_time ASC
            `
        );
        for (const order of result.rows) {
            try {
                const response = await fetch(
                    `http://localhost:3000/api/orders/${order.order_id}/execute`,
                    {
                        method: "POST"
                    }
                );
                if (response.ok) {
                    console.log(
                        `Order ${order.order_id} executed.`
                    );
                } else {
                    const error =
                        await response.json();

                    console.error(
                        `Order ${order.order_id} could not execute:`,
                        error.error
                    );
                }
            } catch (error) {
                console.error(
                    `Error processing order ${order.order_id}:`,
                    error
                );
            }
        }
    } catch (error) {
        console.error(
            "Unable to process pending orders:",
            error
        );
    }
}

setInterval(
    processPendingOrders,
    10000
);

app.listen(3000, () => {
    console.log("Server running at http://localhost:3000");
});