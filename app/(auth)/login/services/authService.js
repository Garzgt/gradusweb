export async function login({ email, password, captchaToken, rememberMe }) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, captchaToken, rememberMe }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error ?? "Invalid credentials or verification failed. Please try again.");
  }

  return data;
}
