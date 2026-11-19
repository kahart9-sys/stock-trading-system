const TEST_MODE = false;
const homepageCashBalance =
    document.getElementById("homepage-cash-balance");
const loggedInUser =
    JSON.parse(localStorage.getItem("loggedInUser"));

if (!loggedInUser) {
    window.location.href = "index.html";
}
const USER_ID = loggedInUser.user_id;

// ADMIN CONSOLE 
const adminNavLink =
    document.getElementById("admin-nav-link");

if (
    loggedInUser.user_type === "admin" &&
    adminNavLink
) {
    adminNavLink.hidden = false;
}

async function loadUserCash() {
    try {
        const response = await fetch(
            `http://localhost:3000/api/users/${USER_ID}`
        );
        if (!response.ok) {
            throw new Error("Unable to load cash balance.");
        }
        const user = await response.json()
        homepageCashBalance.textContent =
            Number(user.cash_balance).toLocaleString("en-US", {
                style: "currency",
                currency: "USD"
            });
    } catch (error) {
        console.error(
            "Unable to load cash balance:",
            error
        );

    }
}

let stocks = [];
let previousPrices = {};

// LOAD STOCKS
async function loadStocks() {
    try {
        const response =
            await fetch("http://localhost:3000/api/stocks");
        if (!response.ok) {
            throw new Error("Unable to retrieve stocks");
        }
        const updatedStocks = await response.json();
        previousPrices = {};
        stocks.forEach(function(stock) {
            previousPrices[stock.stock_id] =
                Number(stock.current_price);
        });
        stocks = updatedStocks;
        displayStocks();
    } catch (error) {
        console.error("Unable to load stocks:", error);
    }
}

// AUTOMATICALLY REFRESH STOCK PRICES EVERY 30 SECONDS
setInterval(async () => {
    await loadStocks();
}, 30000);

const stockTableBody =
    document.getElementById("stock-table-body");
const tradePanel =
    document.getElementById("trade-panel");
const tradeStockName =
    document.getElementById("trade-stock-name");
const tradeStockPrice =
    document.getElementById("trade-stock-price");
const tradeStockId =
    document.getElementById("trade-stock-id");
const orderType =
    document.getElementById("order-type");
const sharesInput =
    document.getElementById("shares");
const tradeTotal =
    document.getElementById("trade-total");
const tradeForm =
    document.getElementById("trade-form");
const tradeError =
    document.getElementById("trade-error");
const cancelTradeButton =
    document.getElementById("cancel-trade");
const orderConfirmationModal =
    document.getElementById("order-confirmation-modal");
const orderConfirmationMessage =
    document.getElementById("order-confirmation-message");
const closeOrderModal =
    document.getElementById("close-order-modal");

// MODAL
function showOrderConfirmation(message) {
    orderConfirmationMessage.textContent =
        message;
    orderConfirmationModal.classList.remove(
        "hidden"
    );
}
closeOrderModal.addEventListener(
    "click",
    function() {
        orderConfirmationModal.classList.add(
            "hidden"
        );
    }
);

//BUILD TABLE
function displayStocks() {
    stockTableBody.innerHTML = "";
    stocks.forEach(function(stock) {
        const row =
            document.createElement("tr");
        const marketCap =
            stock.volume * stock.current_price;
        const previousPrice = previousPrices[stock.stock_id];
        const currentPrice = Number(stock.current_price);
        const openingPrice = Number(stock.opening_price);
        const dailyChange = openingPrice > 0
            ? ((currentPrice - openingPrice) / openingPrice) * 100
            : 0;
        let dailyChangeClass = "";
        if (dailyChange > 0) {
            dailyChangeClass = "price-up";
        } else if (dailyChange < 0) {
            dailyChangeClass = "price-down";
        }
        const formattedDailyChange =
            `${dailyChange > 0 ? "+" : ""}${dailyChange.toFixed(2)}%`;
        let priceClass = "";
        if (previousPrice !== undefined) {
            if (currentPrice > previousPrice) {
                priceClass = "price-up";
            } else if (currentPrice < previousPrice) {
                priceClass = "price-down";
            }
        }
        row.innerHTML = `
            <td>
                <button
                    type="button"
                    class="stock-chart-button"
                    data-stock-id="${stock.stock_id}"
                >
                    ${stock.ticker}
                </button>
            </td>
            <td>${stock.company_name}</td>
            <td class="${priceClass}">
                ${currentPrice.toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD"
                })}
            </td>
            <td class="${dailyChangeClass}">
                ${formattedDailyChange}
            </td>
            <td>
                ${stock.volume.toLocaleString("en-US")}
            </td>
            <td>
                ${marketCap.toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD"
                })}
            </td>
            <td>
                ${Number(stock.opening_price).toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD"
                })}
            </td>
            <td>
                ${Number(stock.high_price).toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD"
                })}
            </td>
            <td>
                ${Number(stock.low_price).toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD"
                })}
            </td>
            <td>
                <button
                    class="trade-button"
                    data-stock-id="${stock.stock_id}"
                >
                    Trade
                </button>
            </td>
        `;
        stockTableBody.appendChild(row);
    });
    document
        .querySelectorAll(".trade-button")
        .forEach(function(button) {
            button.addEventListener("click", function() {
                const stockId =
                    Number(button.dataset.stockId);
                openTradePanel(stockId);
            });
        });
    document
        .querySelectorAll(".stock-chart-button")
        .forEach(function(button) {
            button.addEventListener("click", function() {
                const stockId =
                    Number(button.dataset.stockId);
                loadStockPriceChart(stockId);
                startStockChartAutoRefresh();
            });
        });
}

//TRADE BUTTON
function openTradePanel(stockId) {
    const stock =
        stocks.find(function(stock) {
            return stock.stock_id === stockId;
        });
    if (!stock) {
        return;
    }
    tradeStockId.value =
        stock.stock_id;
    tradeStockName.textContent =
        stock.ticker + " - " + stock.company_name;
    tradeStockPrice.textContent =
        stock.current_price.toLocaleString("en-US", {
            style: "currency",
            currency: "USD"
        });
    sharesInput.value = "";
    tradeTotal.textContent =
        "Estimated Total: $0.00";
    tradeError.textContent = "";
    tradePanel.classList.remove("hidden");
}

//CANCEL TRADE BUTTON
cancelTradeButton.addEventListener("click", function() {
    tradePanel.classList.add("hidden");
    tradeForm.reset();
});

//UPDATE PRICE ESTIMATE
sharesInput.addEventListener("input", function() {
    const stockId =
        Number(tradeStockId.value);
    const stock =
        stocks.find(function(stock) {
            return stock.stock_id === stockId;
        });
    const shares =
        Number(sharesInput.value) || 0;
    if (!stock) {
        return;
    }
    const total =
        stock.current_price * shares;
    tradeTotal.textContent =
        "Estimated Total: " +
        total.toLocaleString("en-US", {
            style: "currency",
            currency: "USD"
        });
});

// SUBMIT BUY / SELL ORDER
tradeForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    tradeError.textContent = "";
    const stockId =
        Number(tradeStockId.value);
    const shares =
        Number(sharesInput.value);
    const selectedOrderType =
        orderType.value;
    if (!stockId || shares < 1) {
        tradeError.textContent =
            "Please enter a valid number of shares.";
        return;
    }
    const order = {
        user_id: USER_ID,
        stock_id: stockId,
        order_type: selectedOrderType,
        shares: shares
    };
    try {
        const response =
            await fetch("http://localhost:3000/api/orders", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(order)
            });
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(
                errorData.error || "Unable to submit order."
            );
        }
        const createdOrder =
            await response.json();
        console.log(
            "Order created:",
            createdOrder
        );
        tradePanel.classList.add("hidden");
        tradeForm.reset();
        const marketResponse = await fetch(
            "http://localhost:3000/api/market-status"
        );
        const marketResult =
            await marketResponse.json();
        if (marketResult.is_open) {
            showOrderConfirmation(
                "Order submitted successfully. " +
                "The market is open. " +
                "The order will execute after the 10-second pending period."
            );
        } else {
            showOrderConfirmation(
                "Order submitted successfully. " +
                "The market is currently closed. " +
                "The order will remain pending until the market opens."
            );
        }
        } catch (error) {
            console.error(error);
            tradeError.textContent = error.message;
        }
});

const marketStatus =
    document.getElementById("market-status");

function getEasternDateParts() {
    const formatter =
        new Intl.DateTimeFormat("en-US", {
            timeZone: "America/New_York",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        });
    const parts = formatter.formatToParts(new Date());
    const values = {};
    parts.forEach(function(part) {
        values[part.type] = part.value;
    });
    return {
        year: Number(values.year),
        month: Number(values.month),
        day: Number(values.day),
        weekday: values.weekday,
        hour: Number(values.hour),
        minute: Number(values.minute)
    };
}

function isMarketHoliday(year, month, day) {
    const date =
        `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const holidays2026 = [
        "2026-01-01",
        "2026-01-19",
        "2026-02-16",
        "2026-04-03",
        "2026-05-25",
        "2026-06-19",
        "2026-07-03",
        "2026-09-07",
        "2026-11-26",
        "2026-12-25"
    ];
    return holidays2026.includes(date);
}

function isEarlyCloseDay(year, month, day) {
    const date =
        `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const earlyCloseDays2026 = [
        "2026-11-27",
        "2026-12-24"
    ];
    return earlyCloseDays2026.includes(date);
}

function checkMarketStatus() {
    if (TEST_MODE) {
        return true;
    }
    const easternTime = getEasternDateParts();
    const {
        year,
        month,
        day,
        weekday,
        hour,
        minute
    } = easternTime;
    if (weekday === "Sat" || weekday === "Sun") {
        return false;
    }
    if (isMarketHoliday(year, month, day)) {
        return false;
    }
    const currentMinutes =
        hour * 60 + minute;
    const marketOpen =
        9 * 60 + 30;
    let marketClose =
        16 * 60;
    if (isEarlyCloseDay(year, month, day)) {
        marketClose = 13 * 60;
    }
    return (
        currentMinutes >= marketOpen &&
        currentMinutes < marketClose
    );
}

async function updateMarketStatus() {
    try {
        const response = await fetch(
            "http://localhost:3000/api/market-status"
        );
        if (!response.ok) {
            throw new Error(
                "Unable to check market status."
            );
        }
        const result = await response.json();
        if (result.is_open) {
            marketStatus.textContent = "Open";
        } else {
            marketStatus.textContent = "Closed";
        }
    } catch (error) {
        console.error(
            "Unable to check market status:",
            error
        );
        marketStatus.textContent = "Unavailable";
    }
}
updateMarketStatus();

// STOCK PRICE HISTORY CHART
let stockPriceChart = null;
let selectedChartRange = "all";
let selectedChartStockId = null;
let stockChartRefreshInterval = null;
async function loadStockPriceChart(stockId) {
    try {
        const response = await fetch(
            `http://localhost:3000/api/stocks/${stockId}/history`
        );
        if (!response.ok) {
            throw new Error(
                "Unable to retrieve stock price history."
            );
        }
        const history = await response.json();
        selectedChartStockId = stockId;
        const now = Date.now();
        let cutoffTime = 0;
        if (selectedChartRange === "1h") {
            cutoffTime = now - (60 * 60 * 1000);
        } else if (selectedChartRange === "1d") {
            cutoffTime = now - (24 * 60 * 60 * 1000);
        } else if (selectedChartRange === "1w") {
            cutoffTime = now - (7 * 24 * 60 * 60 * 1000);
        }
        const filteredHistory = history.filter(function(record) {
            const recordTime = new Date(record.recorded_at).getTime();
            return recordTime >= cutoffTime;
        });
        document
            .querySelectorAll(".chart-filter-button")
            .forEach(function(button) {
                button.classList.toggle(
                    "active",
                    button.dataset.range === selectedChartRange
                );
            });
        const selectedStock = stocks.find(
            stock => Number(stock.stock_id) === Number(stockId)
        );
        if (!selectedStock) {
            return;
        }
        const chartSection = document.getElementById(
            "stock-chart-section"
        );
        const chartTitle = document.getElementById(
            "stock-chart-title"
        );
        chartTitle.textContent =
            `${selectedStock.company_name} (${selectedStock.ticker}) - Price History`;
        chartSection.classList.remove("hidden");
        const labels = filteredHistory.map(record => {
            return new Date(record.recorded_at).toLocaleString();
        });
        const prices = filteredHistory.map(record => {
            return Number(record.price);
        });
        // EMPTY CHART
        const noDataMessage = document.getElementById(
            "chart-no-data-message"
        );

        const chartContainer = document.querySelector(
            ".stock-chart-container"
        );

        if (filteredHistory.length === 0) {
            noDataMessage.classList.remove("hidden");
            chartContainer.classList.add("hidden");

            if (stockPriceChart) {
                stockPriceChart.destroy();
                stockPriceChart = null;
            }

            return;
        }

        noDataMessage.classList.add("hidden");
        chartContainer.classList.remove("hidden");
        const canvas = document.getElementById(
            "stock-price-chart"
        );
        if (stockPriceChart) {
            stockPriceChart.destroy();
        }
        stockPriceChart = new Chart(canvas, {
            type: "line",
            data: {
                labels: labels,
                datasets: [{
                    label: "Stock Price ($)",
                    data: prices,
                    borderColor: "rgb(34, 139, 34)",
                    backgroundColor: "rgba(34, 139, 34, 0.1)",
                    borderWidth: 2,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    tension: 0.2,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    intersect: false,
                    mode: "index"
                },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return (
                                    "Price: $" +
                                    context.parsed.y.toFixed(2)
                                );
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: "Date and Time"
                        },
                        ticks: {
                            maxTicksLimit: 8
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: "Stock Price ($)"
                        },
                        ticks: {
                            callback: function(value) {
                                return "$" + value.toFixed(2);
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error(
            "Unable to display stock price chart:",
            error
        );
    }
}

// STOCK CHART TIME RANGE BUTTONS
document
    .querySelectorAll(".chart-filter-button")
    .forEach(function(button) {
        button.addEventListener("click", function() {
            selectedChartRange = button.dataset.range;
            if (selectedChartStockId !== null) {
                loadStockPriceChart(selectedChartStockId);
            }
        });
    });

// AUTOMATIC STOCK CHART UPDATES
function startStockChartAutoRefresh() {
    if (stockChartRefreshInterval !== null) {
        clearInterval(stockChartRefreshInterval);
    }
    stockChartRefreshInterval = setInterval(function() {
        if (selectedChartStockId !== null) {
            loadStockPriceChart(selectedChartStockId);
        }
    }, 30000);
}

setInterval(updateMarketStatus, 60000);

loadStocks();
loadUserCash();