// Mad Loot sponsor giveaway submissions.
// Posts straight to Supabase (table sponsor_submissions). The public key can
// only INSERT into that table; it cannot read submissions back. No tracking.
(function () {
  var SUPABASE_URL = "https://lugritvyzepietmcobdw.supabase.co";
  var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1Z3JpdHZ5emVwaWV0bWNvYmR3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUxNzMzMDgsImV4cCI6MjExMDc0OTMwOH0.e_i8NrF7QRZwTM_JSxafGyU8CJwAlYkdsWjx-ICUqno";
  var ENDPOINT = SUPABASE_URL + "/rest/v1/sponsor_submissions";
  var SUCCESS = "Thanks! We got your giveaway. We review every submission and will email you if we have questions or once it's listed.";
  var ERROR = "Something went wrong. Please try again, or email alex@genalexindustries.com.";

  var form = document.getElementById("submit-form");
  if (!form) return;
  var status = form.querySelector(".form-status");
  var button = form.querySelector("[type=submit]");
  var defaultLabel = button ? button.textContent : "Submit giveaway";

  function val(name) {
    var el = form.elements[name];
    if (!el) return "";
    if (el.length && !el.tagName) {
      for (var i = 0; i < el.length; i++) if (el[i].checked) return el[i].value;
      return "";
    }
    return String(el.value || "").trim();
  }
  function setStatus(kind, msg) {
    status.hidden = false;
    status.className = "form-status " + kind;
    status.textContent = msg;
  }
  function fail(msg, field) {
    setStatus("is-error", msg);
    if (field && form.elements[field] && form.elements[field].focus) form.elements[field].focus();
    if (button) { button.disabled = false; button.textContent = defaultLabel; }
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (val("website")) { // honeypot: pretend it worked
      form.reset();
      setStatus("is-success", SUCCESS);
      return;
    }
    var row = {
      company_name: val("company_name"),
      contact_name: val("contact_name"),
      email: val("email"),
      giveaway_title: val("giveaway_title"),
      giveaway_url: val("giveaway_url"),
      prize: val("prize"),
      prize_value_usd: val("prize_value_usd") === "" ? null : Number(val("prize_value_usd")),
      end_date: val("end_date"),
      us_eligibility: val("us_eligibility") || "all_us",
      eligibility_details: val("eligibility_details") || null
    };
    if (!row.company_name) return fail("Please enter your company name.", "company_name");
    if (!row.contact_name) return fail("Please enter your name.", "contact_name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) return fail("Please enter a valid email address.", "email");
    if (!row.giveaway_title) return fail("Please enter the giveaway title.", "giveaway_title");
    if (!/^https?:\/\/\S+$/i.test(row.giveaway_url)) return fail("Please enter the full link, starting with https://", "giveaway_url");
    if (!row.prize) return fail("Please describe the prize.", "prize");
    if (row.prize_value_usd !== null && (!isFinite(row.prize_value_usd) || row.prize_value_usd < 0)) return fail("Please enter the prize value as a number, like 1000.", "prize_value_usd");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.end_date)) return fail("Please pick the end date.", "end_date");
    if (row.end_date < today()) return fail("The end date has already passed.", "end_date");
    if (row.us_eligibility === "some_states" && !row.eligibility_details) return fail("Please list which US states can enter.", "eligibility_details");

    if (button) { button.disabled = true; button.textContent = "Sending…"; }
    setStatus("is-loading", "Sending your giveaway…");
    fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify(row)
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      form.reset();
      if (button) { button.disabled = false; button.textContent = defaultLabel; }
      setStatus("is-success", SUCCESS);
    }).catch(function () {
      fail(ERROR);
    });
  });
})();
