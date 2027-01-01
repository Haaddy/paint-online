export const BASE_URL = import.meta.env.VITE_API_URL ?? "/api";

export const jsonHeaders = {
  "Content-Type": "application/json",
};

export async function handleResponse(response) {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.error || "Request failed.");
    error.status = response.status;
    throw error;
  }

  return data;
}
