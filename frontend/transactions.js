const transactionsBody =
    document.getElementById("transactions-body");
const transactionsTable =
    document.getElementById("transactions-table");
const noTransactionsMessage =
    document.getElementById("no-transactions-message");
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

function capitalize(word) {
    if (!word) {
        return "";
    }
    return word.charAt(0).toUpperCase() + word.slice(1);
}

async function loadTransactions() {
    try {
        const response = await fetch(
            `http://localhost:3000/api/transactions/${USER_ID}`
        );
        if (!response.ok) {
            throw new Error(
                "Unable to load transaction history."
            );
        }
        const transactions =
            await response.json();
        displayTransactions(transactions);
    } catch (error) {
        console.error(
            "Unable to load transactions:",
            error
        );
    }
}

function displayTransactions(transactions) {
    transactionsBody.innerHTML = "";
    if (transactions.length === 0) {
        transactionsTable.classList.add("hidden");
        noTransactionsMessage.classList.remove("hidden");
        return;
    }
    noTransactionsMessage.classList.add("hidden");
    transactionsTable.classList.remove("hidden");
    transactions.forEach(function(transaction) {
        const row =
            document.createElement("tr");
        const dateCell =
            document.createElement("td");
        dateCell.textContent =
            new Date(transaction.date_time).toLocaleString();
        const typeCell =
            document.createElement("td");
        typeCell.textContent =
            capitalize(transaction.type);
        const detailsCell =
            document.createElement("td");
        const amountCell =
            document.createElement("td");
        const statusCell =
            document.createElement("td");
        statusCell.textContent =
            capitalize(transaction.status);
        const actionCell =
            document.createElement("td");
        if (transaction.category === "cash") {
            detailsCell.textContent =
                transaction.type === "deposit"
                    ? "Cash deposit"
                    : "Cash withdrawal";
            const amount =
                Number(transaction.amount);
            amountCell.textContent =
                transaction.type === "deposit"
                    ? "+" + formatCurrency(amount)
                    : "-" + formatCurrency(amount);
        } else {
            const shares =
                Number(transaction.shares);
            detailsCell.textContent =
                `${shares} share${shares === 1 ? "" : "s"} of ${transaction.ticker}`;
            if (transaction.price !== null) {
                const total =
                    Number(transaction.price) * shares;
                amountCell.textContent =
                    transaction.type === "buy"
                        ? "-" + formatCurrency(total)
                        : "+" + formatCurrency(total);
            } else {
                amountCell.textContent =
                    "—";
            }
        }
        if (
            transaction.category === "stock" &&
            transaction.status === "pending"
        ) {
            const cancelButton =
                document.createElement("button");
            cancelButton.classList.add("danger-button");
            cancelButton.textContent =
                "Cancel Order";
            cancelButton.addEventListener(
                "click",
                async function() {
                    try {
                        const response = await fetch(
                            `http://localhost:3000/api/orders/${transaction.order_id}/cancel`,
                            {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/json"
                                },
                                body: JSON.stringify({
                                    user_id: USER_ID
                                })
                            }
                        );
                        const result =
                            await response.json();
                        if (!response.ok) {
                            throw new Error(
                                result.error ||
                                "Unable to cancel order."
                            );
                        }
                        await loadTransactions();
                    } catch (error) {
                        console.error(error);
                        alert(error.message);
                    }
                }
            );
            actionCell.appendChild(
                cancelButton
            );
        }
        row.appendChild(dateCell);
        row.appendChild(typeCell);
        row.appendChild(detailsCell);
        row.appendChild(amountCell);
        row.appendChild(statusCell);
        row.appendChild(actionCell);
        transactionsBody.appendChild(row);
    });
}

loadTransactions();