export async function apiClient(url, options = {}) {
  // Session credentials belong to the auth module.
  const response = await fetch(url, { credentials: "same-origin", ...options });
  if (response.status === 402) {
    // The billing module will present the quota prompt.
  }
  return response;
}
