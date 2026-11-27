// Mad Loot waitlist signup.
// Posts to Kit's public form endpoint for "Mad Loot Waitlist"
// (form ID 10249059). No API key is used.
(function () {
  var KIT_SUBSCRIBE_URL = "https://app.kit.com/forms/10249059/subscriptions";
  var TAG_WAITLIST = "26469645"; // madloot-waitlist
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

  function showError(message) {
    setStatus("is-error", message || ERROR_MESSAGE);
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
      showError("Please enter a valid email address.");
      if (emailInput) emailInput.focus();
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = "Joining…";
    }
    setStatus("is-loading", "Adding you to the list…");

    var params = new URLSearchParams();
    params.append("email_address", email);
    params.append("tags[]", TAG_WAITLIST);

    fetch(KIT_SUBSCRIBE_URL, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
      },
      body: params.toString()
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
        var messages = data.errors && data.errors.messages;
        var msg = Array.isArray(messages) ? messages.join(" ") : "";
        if (/email address is invalid/i.test(msg)) {
          showError("Please enter a valid email address.");
          if (emailInput) emailInput.focus();
          return;
        }
        showError();
      })
      .catch(function () {
        showError();
      });
  });
})();
