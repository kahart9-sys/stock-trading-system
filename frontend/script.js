const createAccountForm = document.getElementById("create-account-form");
const signInForm = document.getElementById("signin-form");
const signInSection = document.getElementById("signin-section");
const createAccountSection = document.getElementById("create-account-section");
const showCreateAccountButton =
    document.getElementById("show-create-account");
const cancelCreateAccountButton =
    document.getElementById("cancel-create-account");

showCreateAccountButton.addEventListener("click", function () {
    signInSection.classList.add("hidden");
    createAccountSection.classList.remove("hidden");
});

cancelCreateAccountButton.addEventListener("click", function () {
    createAccountSection.classList.add("hidden");
    signInSection.classList.remove("hidden");
});

createAccountForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const name =
        document.getElementById("name").value.trim();
    const username =
        document.getElementById("username").value.trim();
    const email =
        document.getElementById("email").value.trim();
    const password =
        document.getElementById("password").value;
    try {
        const response = await fetch(
            "http://localhost:3000/api/register",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    full_name: name,
                    username: username,
                    email: email,
                    password: password
                })
            }
        );
        const data = await response.json();
        if (!response.ok) {
            throw new Error(
                data.error || "Unable to create account."
            );
        }
        localStorage.setItem(
            "loggedInUser",
            JSON.stringify(data)
        );
        window.location.href = "homepage.html";
    } catch (error) {
        console.error(error);
        alert(error.message);
    }
});

signInForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const enteredUsername =
        document.getElementById("signin-username").value.trim();
    const enteredPassword =
        document.getElementById("signin-password").value;
    try {
        const response = await fetch(
            "http://localhost:3000/api/login",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username: enteredUsername,
                    password: enteredPassword
                })
            }
        );
        const data = await response.json();
        if (!response.ok) {
            throw new Error(
                data.error || "Unable to sign in."
            );
        }
        localStorage.setItem(
            "loggedInUser",
            JSON.stringify(data)
        );
        window.location.href = "homepage.html";
    } catch (error) {
        console.error(error);
        alert(error.message);
    }
});