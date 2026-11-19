const fundAccountSection =
    document.getElementById("fund-account-section");
const cashAccountSection =
    document.getElementById("cash-account-section");
const fundAccountForm =
    document.getElementById("fund-account-form");
const cashBalanceDisplay =
    document.getElementById("cash-balance");
const depositForm =
    document.getElementById("deposit-form");
const withdrawForm =
    document.getElementById("withdraw-form");
const showDepositButton =
    document.getElementById("show-deposit");
const showWithdrawButton =
    document.getElementById("show-withdraw");
const fundError =
    document.getElementById("fund-error");
const withdrawError =
    document.getElementById("withdraw-error");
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

let cashBalance = 0;

async function loadCashBalance() {
    try {
        const response = await fetch(
            `http://localhost:3000/api/users/${USER_ID}`
        );
        if (!response.ok) {
            throw new Error("Unable to load cash balance.");
        }
        const user = await response.json();
        cashBalance =
            Number(user.cash_balance);
        bankAccountLinked =
            user.bank_account_linked;
        showCorrectScreen();
    } catch (error) {
        console.error(error);
    }
}

// FAKE MONEY
function addTransaction(type, amount) {
    const transactions =
        JSON.parse(localStorage.getItem("transactions")) || [];
    const transaction = {
        type: type,
        amount: amount,
        date: new Date().toLocaleString()
    };
    transactions.push(transaction);
    localStorage.setItem(
        "transactions",
        JSON.stringify(transactions)
    );
}

let bankAccountLinked = false;

function updateBalanceDisplay() {
    cashBalanceDisplay.textContent =
        "$" + cashBalance.toFixed(2);
}

function showCorrectScreen() {
    if (bankAccountLinked) {
        fundAccountSection.classList.add("hidden");
        cashAccountSection.classList.remove("hidden");
        updateBalanceDisplay();
    } else {
        cashAccountSection.classList.add("hidden");
        fundAccountSection.classList.remove("hidden");
    }
}

function validRoutingNumber(routingNumber) {
    if (!/^\d{9}$/.test(routingNumber)) {
        return false;
    }
    const digits =
        routingNumber.split("").map(Number);
    const checksum =
        3 * (digits[0] + digits[3] + digits[6]) +
        7 * (digits[1] + digits[4] + digits[7]) +
        1 * (digits[2] + digits[5] + digits[8]);
    return checksum % 10 === 0;
}

fundAccountForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const routingNumber =
        document.getElementById("routing-number").value.trim();
    const accountNumber =
        document.getElementById("account-number").value.trim();
    const depositAmount =
        Number(document.getElementById("initial-deposit").value);
    if (!validRoutingNumber(routingNumber)) {
        fundError.textContent =
            "Please enter a valid 9-digit routing number.";
        return;
    }
    if (!/^\d{6,17}$/.test(accountNumber)) {
        fundError.textContent =
            "Please enter a valid bank account number.";
        return;
    }
    if (depositAmount <= 0) {
        fundError.textContent =
            "Deposit amount must be greater than $0.";
        return;
    }
    fundError.textContent = "";
    try {
        const response = await fetch(
            `http://localhost:3000/api/users/${USER_ID}/link-bank`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    amount: depositAmount
                })
            }
        );
        const result = await response.json();
        if (!response.ok) {
            throw new Error(
                result.error ||
                "Unable to link bank account."
            );
        }
        cashBalance =
            Number(result.cash_balance);
        bankAccountLinked =
            result.bank_account_linked;
        showCorrectScreen();
    } catch (error) {
        console.error(error);
        fundError.textContent =
            error.message;
    }
});

showDepositButton.addEventListener("click", function() {
    depositForm.classList.remove("hidden");
    withdrawForm.classList.add("hidden");
});

showWithdrawButton.addEventListener("click", function() {
    withdrawForm.classList.remove("hidden");
    depositForm.classList.add("hidden");
});

depositForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const amount =
        Number(document.getElementById("deposit-amount").value);
    if (amount <= 0) {
        return;
    }
    try {
        const response = await fetch(
            `http://localhost:3000/api/users/${USER_ID}/deposit`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    amount: amount
                })
            }
        );
        const result = await response.json();
        if (!response.ok) {
            throw new Error(
                result.error || "Unable to deposit funds."
            );
        }
        cashBalance =
            Number(result.cash_balance);

        updateBalanceDisplay();
        depositForm.reset();
        depositForm.classList.add("hidden");
    } catch (error) {
        console.error(error);
        alert(error.message);
    }
});

withdrawForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const amount =
        Number(document.getElementById("withdraw-amount").value);
    if (amount <= 0) {
        return;
    }
    withdrawError.textContent = "";
    try {
        const response = await fetch(
            `http://localhost:3000/api/users/${USER_ID}/withdraw`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    amount: amount
                })
            }
        );
        const result = await response.json();
        if (!response.ok) {
            throw new Error(
                result.error || "Unable to withdraw funds."
            );
        }
        cashBalance =
            Number(result.cash_balance);

        updateBalanceDisplay();
        withdrawForm.reset();
        withdrawForm.classList.add("hidden");
    } catch (error) {
        console.error(error);
        withdrawError.textContent =
            error.message;
    }
});

document
    .querySelectorAll(".cancel-cash-action")
    .forEach(function(button) {
        button.addEventListener("click", function() {
            depositForm.classList.add("hidden");
            withdrawForm.classList.add("hidden");
        });
    });

loadCashBalance();