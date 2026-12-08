// Spike test page: one button per question. No build step, no framework.
const config = window.__APP_CONFIG__;
const root = document.getElementById("root");

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

async function call(method, path, { body, xsrf = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (xsrf) headers["X-CSRFToken"] = getCookie("_xsrf") ?? "";
  const response = await fetch(`${config.apiUrl}${path}`, {
    method,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: response.status, contentType: response.headers.get("content-type"), body: parsed };
}

const checks = {
  "List assignments": () => call("GET", "/assignments"),
  "Get missing assignment (expect 404 problem+json)": () => call("GET", "/assignments/does-not-exist"),
  "Set due date of first assignment (with XSRF header)": async () => {
    const list = await call("GET", "/assignments");
    const first = list.body.assignments?.[0];
    if (!first) return "No assignments in the gradebook.";
    return call("PATCH", `/assignments/${first.name}`, { body: { duedate: new Date().toISOString() } });
  },
  "Same PATCH without XSRF header (expect 403)": async () => {
    const list = await call("GET", "/assignments");
    const first = list.body.assignments?.[0];
    if (!first) return "No assignments in the gradebook.";
    return call("PATCH", `/assignments/${first.name}`, { body: { duedate: null }, xsrf: false });
  },
  "Inspect GET as seen by FastAPI": () => call("GET", "/_spike/request"),
  "Inspect POST without XSRF header": () => call("POST", "/_spike/request", { xsrf: false }),
};

root.innerHTML = `
  <h1>e2xgrader teacher – spike</h1>
  <pre id="config">${JSON.stringify(config, null, 2)}\n_xsrf cookie present: ${getCookie("_xsrf") !== undefined}</pre>
  <div id="buttons"></div>
  <pre id="out" style="background:#f5f7fb;padding:1em;white-space:pre-wrap"></pre>
`;
const out = document.getElementById("out");
for (const [label, run] of Object.entries(checks)) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.style.margin = "0.25em";
  button.onclick = async () => {
    out.textContent = "…";
    try {
      out.textContent = JSON.stringify(await run(), null, 2);
    } catch (error) {
      out.textContent = String(error);
    }
  };
  document.getElementById("buttons").append(button);
}
