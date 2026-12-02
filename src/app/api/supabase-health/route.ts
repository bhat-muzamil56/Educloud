export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return Response.json({
      connected: false,
      message: "Environment variables are missing"
    });
  }

  try {
    const response = await fetch(`${url}/auth/v1/health`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`
      },
      cache: "no-store"
    });

    return Response.json({
      connected: response.ok,
      status: response.status,
      message: response.ok
        ? "Supabase connection successful!"
        : "Supabase returned an error"
    });
  } catch (error) {
    return Response.json({
      connected: false,
      message: error instanceof Error ? error.message : String(error)
    });
  }
}
