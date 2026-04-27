const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api/v1";

function parseErrorPayload(payload) {
  if (!payload) {
    return "Request failed.";
  }

  if (typeof payload === "string") {
    return payload;
  }

  if (payload.detail) {
    return payload.detail;
  }

  if (payload.non_field_errors && Array.isArray(payload.non_field_errors)) {
    return payload.non_field_errors.join(", ");
  }

  const fieldErrors = Object.entries(payload)
    .map(([key, value]) => {
      if (Array.isArray(value)) {
        return `${key}: ${value.join(", ")}`;
      }
      if (typeof value === "string") {
        return `${key}: ${value}`;
      }
      return null;
    })
    .filter(Boolean);

  return fieldErrors.length > 0 ? fieldErrors.join(" | ") : "Request failed.";
}

export async function apiRequest(path, options = {}) {
  const { token, body, isFormData = false, ...rest } = options;
  const headers = { ...(rest.headers || {}) };

  if (token) {
    headers.Authorization = `Token ${token}`;
  }

  let requestBody = body;
  if (body && !isFormData) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers,
    body: requestBody
  });

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    payload = await response.json();
  } else {
    payload = await response.text();
  }

  if (!response.ok) {
    throw new Error(parseErrorPayload(payload));
  }

  return payload;
}
