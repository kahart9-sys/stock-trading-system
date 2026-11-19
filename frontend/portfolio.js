const portfolioCashBalance =
    document.getElementById("portfolio-cash-balance");
const portfolioStockValue =
    document.getElementById("portfolio-stock-value");
const portfolioGainLoss =
    document.getElementById("portfolio-gain-loss");
const portfolioGainLossPercent =
    document.getElementById("portfolio-gain-loss-percent");
const portfolioTotalValue =
    document.getElementById("portfolio-total-value");
const portfolioTable =
    document.getElementById("portfolio-table");
const portfolioBody =
    document.getElementById("portfolio-body");
const noHoldingsMessage =
    document.getElementById("no-holdings-message");
const orderConfirmationModal =
    document.getElementById("order-confirmation-modal");
const orderConfirmationMessage =
    document.getElementById("order-confirmation-message");
const closeOrderModal =
    document.getElementById("close-order-modal");
const loggedInUser =
    JSON.parse(localStorage.getItem("loggedInUser"));
if (!loggedInUser) {
    window.location.href = "index.html";
}
const USER_ID = loggedInUser.user_id;
// ADMIN CONSOLE NAVIGATION
const adminNavLink =
    document.getElementById("admin-nav-link");

if (
    loggedInUser &&
    loggedInUser.user_type === "admin" &&
    adminNavLink
) {
    adminNavLink.hidden = false;
}

function formatCurrency(amount) {
    return Number(amount).toLocaleString("en-US", {
        style: "currency",
        currency: "USD"
    });
}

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
async function loadPortfolio() {
    try {
        const portfolioResponse = await fetch(
            `http://localhost:3000/api/portfolio/${USER_ID}`
        );
        const userResponse = await fetch(
            `http://localhost:3000/api/users/${USER_ID}`
        );
        if (!portfolioResponse.ok || !userResponse.ok) {
            throw new Error("Unable to load portfolio data.");
        }
        const portfolio =
            await portfolioResponse.json();
        const user =
            await userResponse.json();
        displayPortfolio(
            portfolio,
            Number(user.cash_balance)
        );
    } catch (error) {
        console.error(
            "Unable to load portfolio:",
            error
        );
    }
}

function displayPortfolio(portfolio, cashBalance) {
    portfolioBody.innerHTML = "";
    portfolioCashBalance.textContent =
    formatCurrency(cashBalance);
    if (portfolio.length === 0) {
        portfolioTable.classList.add("hidden");
        noHoldingsMessage.classList.remove("hidden");
        portfolioStockValue.textContent =
            formatCurrency(0);
        portfolioTotalValue.textContent =
            formatCurrency(
                cashBalance
            );
        portfolioGainLoss.textContent = formatCurrency(0);
        portfolioGainLossPercent.textContent = "(0.00%)";

        portfolioGainLoss.className = "";
        portfolioGainLossPercent.className = "";
        return;
}
    noHoldingsMessage.classList.add("hidden");
    portfolioTable.classList.remove("hidden");
    let totalStockValue = 0;
    let totalPurchaseCost = 0;
    let totalUnrealizedGainLoss = 0;
    let hasUnknownCostBasis = false;
    portfolio.forEach(function(holding) {
        const currentPrice =
            Number(holding.current_price);
        const sharesOwned =
            Number(holding.shares_owned);
        const marketValue =
            currentPrice * sharesOwned;
        totalStockValue += marketValue;
        const purchasePrice =
            holding.average_purchase_price === null
                ? null
                : Number(holding.average_purchase_price);
        const totalInvestment =
            purchasePrice === null
                ? null
                : purchasePrice * sharesOwned;
        const gainLoss =
            totalInvestment === null
                ? null
                : marketValue - totalInvestment;
        const gainLossPercent =
            totalInvestment > 0
                ? (gainLoss / totalInvestment) * 100
                : null;
        if (totalInvestment !== null && gainLoss !== null) {
            totalPurchaseCost += totalInvestment;
            totalUnrealizedGainLoss += gainLoss;
        } else {
            hasUnknownCostBasis = true;
        }
        let gainLossClass = "";
        if (gainLoss !== null) {
            if (gainLoss > 0) {
                gainLossClass = "price-up";
            } else if (gainLoss < 0) {
                gainLossClass = "price-down";
            }
        }
        const formattedGainLoss =
            gainLoss === null
                ? "N/A"
                : `${gainLoss > 0 ? "+" : gainLoss < 0 ? "-" : ""}${formatCurrency(Math.abs(gainLoss))}`;
        const formattedGainLossPercent =
            gainLossPercent === null
                ? "N/A"
                : `${gainLossPercent > 0 ? "+" : ""}${gainLossPercent.toFixed(2)}%`;
        const row =
            document.createElement("tr");
        row.innerHTML = `
            <td>${holding.ticker}</td>
            <td>${holding.company_name}</td>
            <td>${sharesOwned}</td>
            <td>
                ${purchasePrice === null
                    ? "N/A"
                    : formatCurrency(purchasePrice)}
            </td>
            <td>${formatCurrency(currentPrice)}</td>
            <td>${formatCurrency(marketValue)}</td>
            <td class="${gainLossClass}">
                ${formattedGainLoss}
            </td>
            <td class="${gainLossClass}">
                ${formattedGainLossPercent}
            </td>
            <td>
                <button
                    class="sell-button"
                    data-stock-id="${holding.stock_id}"
                    data-shares-owned="${sharesOwned}"
                >
                    Sell
                </button>
            </td>
        `;
        portfolioBody.appendChild(row);
        const sellButton =
            row.querySelector(".sell-button");
        sellButton.addEventListener("click", async function() {
            const sharesToSell = Number(
                prompt(
                    `How many shares of ${holding.ticker} would you like to sell?`
                )
            );
            if (!sharesToSell || sharesToSell < 1) {
                return;
            }
            if (sharesToSell > sharesOwned) {
                alert(
                    `You only own ${sharesOwned} share${sharesOwned === 1 ? "" : "s"}.`
                );
                return;
            }
            try {
                const orderResponse = await fetch(
                    "http://localhost:3000/api/orders",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            user_id: USER_ID,
                            stock_id: holding.stock_id,
                            order_type: "sell",
                            shares: sharesToSell
                        })
                    }
                );
                const createdOrder =
                    await orderResponse.json();
                if (!orderResponse.ok) {
                    throw new Error(
                        createdOrder.error ||
                        "Unable to submit sell order."
                    );
                }
                const marketResponse = await fetch(
                    "http://localhost:3000/api/market-status"
                );
                const marketResult =
                    await marketResponse.json();
                if (marketResult.is_open) {
                    showOrderConfirmation(
                        "Sell order submitted successfully. " +
                        "The market is open. " +
                        "The order will execute after the 10-second pending period."
                    );
                } else {
                    showOrderConfirmation(
                        "Sell order submitted successfully. " +
                        "The market is currently closed. " +
                        "The order will remain pending until the market opens."
                    );
                }
            } catch (error) {
                console.error(error);
                alert(error.message);
            }
        });
    });
    portfolioStockValue.textContent =
        formatCurrency(totalStockValue);
    portfolioTotalValue.textContent =
        formatCurrency(
            cashBalance + totalStockValue
        );
    if (hasUnknownCostBasis) {
        portfolioGainLoss.textContent = "N/A";
        portfolioGainLossPercent.textContent = "";
    } else {
        const totalGainLossPercent =
            totalPurchaseCost > 0
                ? (totalUnrealizedGainLoss / totalPurchaseCost) * 100
                : 0;

        const gainLossClass =
            totalUnrealizedGainLoss > 0
                ? "price-up"
                : totalUnrealizedGainLoss < 0
                    ? "price-down"
                    : "";

        portfolioGainLoss.textContent =
            `${totalUnrealizedGainLoss > 0 ? "+" : totalUnrealizedGainLoss < 0 ? "-" : ""}${formatCurrency(Math.abs(totalUnrealizedGainLoss))}`;

        portfolioGainLossPercent.textContent =
            `(${totalGainLossPercent > 0 ? "+" : ""}${totalGainLossPercent.toFixed(2)}%)`;

        portfolioGainLoss.className = gainLossClass;
        portfolioGainLossPercent.className = gainLossClass;
    }
}

loadPortfolio();

setInterval(async () => {
    await loadPortfolio();
}, 30000);