// Mad Loot waitlist: posts to the public Kit form endpoint (no secret keys).
(function () {
  var FORM_URL = "https://app.convertkit.com/forms/10249059/subscriptions";
  var SUCCESS_MESSAGE = "You're on the list. We'll email you when Mad Loot is available.";
  var ERROR_MESSAGE = "Something went wrong. Please try again, or email alex@genalexindustries.com.";
  var form = document.getElementById("waitlist-form");
  if (!form) return;

  var emailInput = document.getElementById("waitlist-email");
  var honey = document.getElementById("waitlist-company");
  var fields = form.querySelector(".waitlist-fields");
  var button = form.querySelector("[type=submit]");
  var status = form.querySelector(".form-status");
  var defaultLabel = button ? button.textContent : "Notify me";

  function setStatus(kind, message) {
    if (!status) return;
    status.hidden = false;
    status.className = "form-status " + kind;
    status.textContent = message;
  }

  function isValidEmail(value) {
    if (!value || value.length > 254) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function showSuccess() {
    form.classList.add("is-success");
    if (fields) fields.hidden = true;
    setStatus("is-success", SUCCESS_MESSAGE);
    if (button) {
      button.disabled = false;
      button.textContent = defaultLabel;
    }
  }

  function showError() {
    setStatus("is-error", ERROR_MESSAGE);
    if (button) {
      button.disabled = false;
      button.textContent = defaultLabel;
    }
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    // Honeypot: pretend it worked, do not send.
    if (honey && honey.value) {
      showSuccess();
      return;
    }

    var email = (emailInput && emailInput.value ? emailInput.value : "").trim();
    if (!isValidEmail(email)) {
      setStatus("is-error", "Please enter a valid email address.");
      if (emailInput) emailInput.focus();
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = "Joining…";
    }
    setStatus("is-loading", "Adding you to the list…");

    fetch(FORM_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ email_address: email }).toString()
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        var data = result.data || {};
        // Kit returns status: "success" for new and duplicate signups.
        if (data.status === "success") {
          showSuccess();
          form.reset();
          return;
        }
        showError();
      })
      .catch(function () {
        showError();
      });
  });
})();
