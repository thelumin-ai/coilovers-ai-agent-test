import { NextResponse } from "next/server";

export async function POST() {
  const apiKey = process.env.RETELL_API_KEY;
  const agentId = process.env.RETELL_AGENT_ID;

  if (!apiKey) {
    console.error("Server Configuration Error: RETELL_API_KEY is missing.");
    return NextResponse.json(
      { error: "Server configuration error: Retell API key is missing." },
      { status: 500 }
    );
  }

  if (!agentId) {
    console.error("Server Configuration Error: RETELL_AGENT_ID is missing.");
    return NextResponse.json(
      { error: "Server configuration error: Retell Agent ID is missing." },
      { status: 500 }
    );
  }

  try {
    const response = await fetch("https://api.retellai.com/v2/create-web-call", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        agent_id: agentId,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Retell API responded with status ${response.status}:`, errorText);
      return NextResponse.json(
        { error: `Retell API error: ${response.status} ${response.statusText}` },
        { status: response.status }
      );
    }

    const data = await response.json();

    // The server should return only the access_token and call_id to the frontend.
    return NextResponse.json({
      access_token: data.access_token,
      call_id: data.call_id,
    });
  } catch (error: any) {
    console.error("Exception in /api/create-web-call route:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error while creating call session" },
      { status: 500 }
    );
  }
}
