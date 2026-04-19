import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/);
  const env = {};

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    env[key] = value;
  }

  return env;
}

function loadLocalEnv() {
  const envPath = path.join(process.cwd(), ".env.local");
  const parsed = parseEnvFile(envPath);

  for (const [key, value] of Object.entries(parsed)) {
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function requireEnv(name) {
  const value = process.env[name];

  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value.trim();
}

function toResult(label, ok, detail) {
  return { label, ok, detail };
}

async function main() {
  loadLocalEnv();

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const serviceRoleKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");

  const normalizedUrl = url.replace(/\/$/, "");
  const results = [];

  if (!/^https:\/\//i.test(normalizedUrl)) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must start with https://");
  }

  try {
    const restResponse = await fetch(`${normalizedUrl}/rest/v1/`, {
      method: "GET",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    });

    if (restResponse.ok) {
      results.push(toResult("REST endpoint reachability", true, `HTTP ${restResponse.status}`));
    } else {
      const text = await restResponse.text();
      const looksLikeExpectedPolicyResponse =
        restResponse.status === 401 &&
        text.toLowerCase().includes("only the `service_role` api key can be used");

      if (looksLikeExpectedPolicyResponse) {
        results.push(
          toResult(
            "REST endpoint reachability",
            true,
            "Reachable (anon key blocked for this endpoint by project policy)",
          ),
        );
      } else {
        results.push(
          toResult(
            "REST endpoint reachability",
            false,
            `HTTP ${restResponse.status} ${text.slice(0, 120)}`,
          ),
        );
      }
    }
  } catch (error) {
    results.push(toResult("REST endpoint reachability", false, error.message));
  }

  try {
    const authResponse = await fetch(`${normalizedUrl}/auth/v1/settings`, {
      method: "GET",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    });

    if (authResponse.ok) {
      results.push(toResult("Anon key auth endpoint", true, `HTTP ${authResponse.status}`));
    } else {
      const text = await authResponse.text();
      results.push(
        toResult(
          "Anon key auth endpoint",
          false,
          `HTTP ${authResponse.status} ${text.slice(0, 120)}`,
        ),
      );
    }
  } catch (error) {
    results.push(toResult("Anon key auth endpoint", false, error.message));
  }

  try {
    const adminClient = createClient(normalizedUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { error } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1,
    });

    if (error) {
      results.push(toResult("Service role admin access", false, error.message));
    } else {
      results.push(toResult("Service role admin access", true, "listUsers succeeded"));
    }
  } catch (error) {
    results.push(toResult("Service role admin access", false, error.message));
  }

  let allPassed = true;
  for (const result of results) {
    const marker = result.ok ? "PASS" : "FAIL";
    if (!result.ok) {
      allPassed = false;
    }
    console.log(`${marker}: ${result.label} -> ${result.detail}`);
  }

  if (!allPassed) {
    process.exitCode = 1;
    return;
  }

  console.log("PASS: Supabase connection checks completed successfully.");
}

main().catch((error) => {
  console.error(`FAIL: Test script crashed -> ${error.message}`);
  process.exit(1);
});
