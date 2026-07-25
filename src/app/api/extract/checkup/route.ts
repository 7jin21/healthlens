import { handleExtractRequest } from "@/lib/extract-route";
import { EXTRACT_CHECKUP_INSTRUCTION } from "@/lib/ai/prompts";
import { checkupExtractSchema } from "@/lib/schemas";

export const maxDuration = 120;

export async function POST(request: Request) {
  return handleExtractRequest(request, {
    schema: checkupExtractSchema,
    instruction: EXTRACT_CHECKUP_INSTRUCTION,
  });
}
