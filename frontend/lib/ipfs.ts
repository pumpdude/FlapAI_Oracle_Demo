const IPFS_GATEWAYS = [
  "https://ipfs.io/ipfs/",
  "https://cloudflare-ipfs.com/ipfs/",
  "https://gateway.pinata.cloud/ipfs/",
];

export interface IpfsMessage {
  role?: string;
  type?: string;
  content?: string | { type: string; text: string }[];
  output?: string;
  name?: string;
  [key: string]: unknown;
}

export interface ReasoningData {
  messages?: IpfsMessage[];
  raw_input_outputs?: unknown[];
  [key: string]: unknown;
}

export interface ParsedResponse {
  choice: number | null;
  toolOutputs: { name: string; output: string }[];
  reasoningTexts: string[];
  rawText: string | null;
}

export async function fetchFromIpfs(cid: string): Promise<ReasoningData> {
  for (const gateway of IPFS_GATEWAYS) {
    try {
      const res = await fetch(`${gateway}${cid}`, {
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) return await res.json();
    } catch {
      // try next gateway
    }
  }
  throw new Error(`Failed to fetch IPFS content: ${cid}`);
}

export function parseIpfsResponse(data: ReasoningData): ParsedResponse {
  const result: ParsedResponse = { choice: null, toolOutputs: [], reasoningTexts: [], rawText: null };

  if (!Array.isArray(data.messages)) return result;

  // Track which tool call maps to which tool name
  const callIdToName: Record<string, string> = {};

  for (const msg of data.messages) {
    // AI reasoning block
    if (msg.type === "reasoning" && Array.isArray(msg.content)) {
      for (const c of msg.content as { type: string; text: string }[]) {
        if (c.type === "reasoning_text" && c.text) {
          result.reasoningTexts.push(c.text.trim());
        }
      }
    }

    // Tool was called — record call_id → tool name
    if (msg.type === "function_call" && msg.name && msg.call_id) {
      callIdToName[msg.call_id as string] = msg.name as string;
    }

    // Tool returned data
    if (msg.type === "function_call_output" && msg.output) {
      const name = msg.call_id ? (callIdToName[msg.call_id as string] ?? "tool") : "tool";
      result.toolOutputs.push({ name, output: msg.output as string });
    }

    // Final assistant message with choice
    if (msg.role === "assistant" && Array.isArray(msg.content)) {
      for (const c of msg.content as { type: string; text: string }[]) {
        if (c.type === "output_text" && c.text) {
          try {
            const parsed = JSON.parse(c.text);
            if (parsed.choice !== undefined) result.choice = parsed.choice;
          } catch {
            result.rawText = c.text;
          }
        }
      }
    }
  }

  return result;
}

// Choice labels: maps numChoices → label per choice index
export const CHOICE_LABELS: Record<number, string[]> = {
  1: ["✓ 已回复"],
  3: ["✅ 可以买", "⚠️ 谨慎观望", "❌ 不建议买"],
};

export function choiceLabel(choice: number, numChoices: number): string {
  return CHOICE_LABELS[numChoices]?.[choice] ?? `选择 ${choice}`;
}
