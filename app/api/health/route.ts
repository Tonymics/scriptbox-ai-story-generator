import { connection } from "next/server";

export async function GET() {
  await connection();
  const hasServerKey = Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY.trim() !== "" &&
      process.env.GEMINI_API_KEY !== "your_gemini_free_api_key_here"
  );

  return Response.json({
    ok: true,
    hasServerKey,
    defaultModel: "gemini-4-hydrogen",
  });
}
