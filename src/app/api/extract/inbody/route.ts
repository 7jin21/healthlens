import { handleExtractRequest } from "@/lib/extract-route";
import { EXTRACT_INBODY_INSTRUCTION } from "@/lib/ai/prompts";
import { inbodyExtractSchema } from "@/lib/schemas";

export const maxDuration = 120;

export async function POST(request: Request) {
  return handleExtractRequest(request, {
    schema: inbodyExtractSchema,
    instruction: EXTRACT_INBODY_INSTRUCTION,
  });
}
