const loggedInUser =
    JSON.parse(localStorage.getItem("loggedInUser"));
if (!loggedInUser) {
    window.location.href = "index.html";
}
else if (loggedInUser.user_type !== "admin") {
    alert(
        "Administrator access is required to view this page."
    );
    window.location.href = "homepage.html";
}

// ADMIN CONSOLE NAVIGATION
const adminNavLink =
    document.getElementById("admin-nav-link");
if (loggedInUser && loggedInUser.user_type === "admin" && adminNavLink) {
    adminNavLink.hidden = false;
}

const createStockForm =
    document.getElementById("create-stock-form");


createStockForm.addEventListener(
    "submit",
    async function(event) {
        event.preventDefault();
        const companyName =
            document.getElementById("company-name")
                .value.trim();
        const ticker =
            document.getElementById("ticker")
                .value.trim();
        const volume =
            Number(
                document.getElementById("volume").value
            );
        const initialPrice =
            Number(
                document.getElementById("initial-price").value
            );
        const newStock = {
            company_name: companyName,
            ticker: ticker,
            volume: volume,
            initial_price: initialPrice,
            user_id: loggedInUser.user_id
        };
        try {
            const response = await fetch(
                "http://localhost:3000/api/stocks",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(newStock)
                }
            );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to create stock."
                );
            }
            alert(
                result.ticker +
                " was created successfully."
            );
            createStockForm.reset();
            await loadStocksForDeletion();
        } catch (error) {
            console.error(
                "Unable to create stock:",
                error
            );
            alert(error.message);
        }
    }
);

// DELETE STOCK
const deleteStockForm =
    document.getElementById("delete-stock-form");

const deleteStockSelect =
    document.getElementById("delete-stock-select");

const deleteStockMessage =
    document.getElementById("delete-stock-message");

// LOAD AVAILABLE STOCKS
async function loadStocksForDeletion() {
    try {
        const response = await fetch(
            "http://localhost:3000/api/stocks"
        );

        if (!response.ok) {
            throw new Error("Unable to load stocks.");
        }

        const stocks = await response.json();

        deleteStockSelect.innerHTML =
            '<option value="">Select a stock</option>';

        stocks.forEach(function(stock) {
            const option =
                document.createElement("option");

            option.value = stock.stock_id;

            option.textContent =
                stock.company_name +
                " (" + stock.ticker + ")";

            deleteStockSelect.appendChild(option);
        });

    } catch (error) {
        console.error(
            "Unable to load stocks:",
            error
        );

        deleteStockMessage.textContent =
            "Unable to load available stocks.";
    }
}

loadStocksForDeletion();

// HANDLE STOCK DELETION
deleteStockForm.addEventListener(
    "submit",
    async function(event) {
        event.preventDefault();
        const stockId = deleteStockSelect.value;
        if (!stockId) {
            alert("Please select a stock.");
            return;
        }
        const selectedStock =
            deleteStockSelect.options[
                deleteStockSelect.selectedIndex
            ].textContent;
        const confirmed = confirm(
            "Are you sure you want to delete " +
            selectedStock + "?\n\n" +
            "This action cannot be undone."
        );
        if (!confirmed) {
            return;
        }
        try {
            const response = await fetch(
                "http://localhost:3000/api/stocks/" +
                stockId,
                {
                    method: "DELETE",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        user_id: loggedInUser.user_id
                    })
                }
            );
            const result = await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to delete stock."
                );
            }
            deleteStockMessage.textContent =
                selectedStock +
                " was deleted successfully.";
            await loadStocksForDeletion();
        } catch (error) {
            console.error(
                "Unable to delete stock:",
                error
            );
            deleteStockMessage.textContent =
                error.message;
        }
    }
);

// UPDATE MARKET HOURS
const marketHoursForm =
    document.getElementById("market-hours-form");
marketHoursForm.addEventListener(
    "submit",
    async function(event) {
        event.preventDefault();
        const openTime =
            document.getElementById("open-time").value;
        const closeTime =
            document.getElementById("close-time").value;
        try {
            const response = await fetch(
                "http://localhost:3000/api/market-hours",
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        open_time: openTime,
                        close_time: closeTime
                    })
                }
            );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to update market hours."
                );
            }
            alert(
                "Market hours updated successfully."
            );
        } catch (error) {
            console.error(
                "Unable to update market hours:",
                error
            );
            alert(error.message);
        }
    }
);

// LOAD CURRENT MARKET HOURS
async function loadMarketHours() {
    try {
        const response = await fetch(
            "http://localhost:3000/api/market-hours"
        );
        const result =
            await response.json();
        if (!response.ok) {
            throw new Error(
                result.error ||
                "Unable to load market hours."
            );
        }
        document.getElementById("open-time").value =
            result.open_time.substring(0, 5);

        document.getElementById("close-time").value =
            result.close_time.substring(0, 5);
    } catch (error) {
        console.error(
            "Unable to load market hours:",
            error
        );
    }
}
loadMarketHours();

// MANUALLY CLOSE MARKET
const closeMarketButton =
    document.getElementById("close-market-now");

const resumeMarketButton =
    document.getElementById("resume-scheduled-market");

const manualMarketStatus =
    document.getElementById("manual-market-status");

closeMarketButton.addEventListener(
    "click",
    async function() {
        try {
            const response = await fetch(
                "http://localhost:3000/api/market-manual-close",
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        manual_close: true
                    })
                }
            );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to close the market."
                );
            }
            manualMarketStatus.textContent =
                "Manually Closed";
            closeMarketButton.hidden = true;
            resumeMarketButton.hidden = false;
            alert(
                "The market has been manually closed."
            );
        } catch (error) {

            console.error(
                "Unable to close market:",
                error
            );
            alert(error.message);
        }
    }
);

// RESUME SCHEDULED MARKET
resumeMarketButton.addEventListener(
    "click",
    async function() {
        try {
            const response = await fetch(
                "http://localhost:3000/api/market-manual-close",
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        manual_close: false
                    })
                }
            );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to resume scheduled market."
                );
            }
            manualMarketStatus.textContent =
                "Following Scheduled Hours";
            closeMarketButton.hidden = false;
            resumeMarketButton.hidden = true;
            alert(
                "The market is now following scheduled hours."
            );
        } catch (error) {
            console.error(
                "Unable to resume scheduled market:",
                error
            );
            alert(error.message);
        }
    }
);

// LOAD MANUAL MARKET STATUS
async function loadManualMarketStatus() {
    try {
        const response = await fetch(
            "http://localhost:3000/api/market-status"
        );
        const result =
            await response.json();
        if (!response.ok) {
            throw new Error(
                result.error ||
                "Unable to load market status."
            );
        }
        if (result.manual_close) {
            manualMarketStatus.textContent =
                "Manually Closed";
            closeMarketButton.hidden = true;
            resumeMarketButton.hidden = false;
        } else {
            manualMarketStatus.textContent =
                "Following Scheduled Hours";
            closeMarketButton.hidden = false;
            resumeMarketButton.hidden = true;
        }
    } catch (error) {
        console.error(
            "Unable to load manual market status:",
            error
        );
    }
}
loadManualMarketStatus();

// MARKET SCHEDULE
const marketClosureForm =
    document.getElementById("market-closure-form");
const closureDateInput =
    document.getElementById("closure-date");
const closureReasonInput =
    document.getElementById("closure-reason");
const marketClosuresBody =
    document.getElementById("market-closures-body");

let marketClosures = [];

marketClosureForm.addEventListener(
    "submit",
    async function(event) {
        event.preventDefault();
        const closureDate =
            closureDateInput.value;
        const closureReason =
            closureReasonInput.value.trim();
        if (!closureDate || !closureReason) {
            alert(
                "Please enter a closure date and reason."
            );
            return;
        }
        try {
            const response = await fetch(
                "http://localhost:3000/api/market-closures",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        closure_date: closureDate,
                        reason: closureReason
                    })
                }
            );
            const result =
                await response.json();
            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Unable to add market closure."
                );
            }
            marketClosures.push(result);
            displayMarketClosures();
            marketClosureForm.reset();
            alert(
                "Market closure added successfully."
            );
        } catch (error) {
            console.error(
                "Unable to add market closure:",
                error
            );
            alert(error.message);
        }
    }
);

function displayMarketClosures() {
    marketClosuresBody.innerHTML = "";
    marketClosures.forEach(
        function(closure, index) {
            const row =
                document.createElement("tr");
            const dateCell =
                document.createElement("td");
            const reasonCell =
                document.createElement("td");
            const actionCell =
                document.createElement("td");
            const removeButton =
                document.createElement("button");
            removeButton.classList.add("danger-button");
            dateCell.textContent =
                closure.closure_date;
            reasonCell.textContent =
                closure.reason;
            removeButton.textContent =
                "Remove";
            removeButton.addEventListener(
                "click",
                async function() {
                    try {
                        const response = await fetch(
                            "http://localhost:3000/api/market-closures/" +
                            closure.closure_id,
                            {
                                method: "DELETE"
                            }
                        );
                        const result =
                            await response.json();
                        if (!response.ok) {
                            throw new Error(
                                result.error ||
                                "Unable to remove market closure."
                            );
                        }
                        marketClosures.splice(
                            index,
                            1
                        );
                        displayMarketClosures();
                    } catch (error) {
                        console.error(
                            "Unable to remove market closure:",
                            error
                        );
                        alert(error.message);
                    }
                }
            );
            actionCell.appendChild(
                removeButton
            );
            row.appendChild(dateCell);
            row.appendChild(reasonCell);
            row.appendChild(actionCell);
            marketClosuresBody.appendChild(
                row
            );
        }
    );
}

// LOAD MARKET CLOSURES
async function loadMarketClosures() {
    try {
        const response = await fetch(
            "http://localhost:3000/api/market-closures"
        );
        const result =
            await response.json();
        if (!response.ok) {
            throw new Error(
                result.error ||
                "Unable to load market closures."
            );
        }
        marketClosures = result;
        displayMarketClosures();
    } catch (error) {
        console.error(
            "Unable to load market closures:",
            error
        );
    }
}
loadMarketClosures();