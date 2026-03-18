"use client";
import { useState, useCallback, useRef } from "react";
import { useWriteContract, useWatchContractEvent, useAccount } from "wagmi";
import { CONSUMER_ADDRESS, PROVIDER_ADDRESS, MODEL_FEE } from "@/lib/config";
import { CHAT_CONSUMER_ABI, PROVIDER_ABI } from "@/lib/abi";
import { fetchFromIpfs, parseIpfsResponse, choiceLabel } from "@/lib/ipfs";

export interface ReasoningStep {
  type: "tool_call" | "tool_output" | "choice" | "reasoning";
  name?: string;
  content: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  requestId?: string;
  ipfsCid?: string;
  choice?: number;
  numChoices?: number;
  reasoning?: ReasoningStep[];
  timestamp: number;
}

// Detect if the message is asking about a token/CA
function isTokenQuery(text: string): boolean {
  return /0x[0-9a-fA-F]{40}/.test(text) ||
    /(能不能买|该不该买|值得买|安全吗|rug|风险|代币|token|CA)/i.test(text);
}

// Build a prompt + numChoices appropriate for the question type
function buildPrompt(
  userMessage: string,
  history: Message[]
): { prompt: string; numChoices: number } {
  const recentHistory = history
    .filter((m) => m.role !== "system")
    .slice(-6)
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");

  const contextBlock = recentHistory
    ? `Previous conversation:\n${recentHistory}\n\n`
    : "";

  if (isTokenQuery(userMessage)) {
    // Token analysis: 3 choices
    return {
      numChoices: 3,
      prompt:
        `You are a professional DeFi token analyst on BNB Chain. ` +
        `Use the ave_token_info tool to fetch market data for any token address mentioned. ` +
        `${contextBlock}` +
        `User question: "${userMessage}"\n\n` +
        `After analyzing the data, return your verdict:\n` +
        `0 = Looks okay / bullish signal\n` +
        `1 = Uncertain / mixed signals, proceed with caution\n` +
        `2 = Risky / bearish signal, avoid`,
    };
  }

  // General chat: 1 choice (LLM just acknowledges, data is in tool outputs / reasoning)
  return {
    numChoices: 1,
    prompt:
      `You are a helpful, knowledgeable AI assistant. ` +
      `${contextBlock}` +
      `User: "${userMessage}"\n\n` +
      `Respond thoughtfully. Choose 0 when done.`,
  };
}

// Format the IPFS response into a human-readable message
function formatResponse(
  cid: string,
  choice: number | null,
  toolOutputs: { name: string; output: string }[],
  rawText: string | null,
  numChoices: number
): string {
  const parts: string[] = [];

  // Show tool outputs (market data, security checks)
  for (const tool of toolOutputs) {
    if (tool.name === "ave_token_info" || tool.name.includes("token")) {
      parts.push(formatTokenData(tool.output));
    } else {
      parts.push(tool.output);
    }
  }

  // Show LLM verdict
  if (choice !== null) {
    const label = choiceLabel(choice, numChoices);
    parts.push(`\n**AI 判断：${label}**`);
  }

  if (rawText && !rawText.includes('"choice"')) {
    parts.push(rawText);
  }

  if (parts.length === 0) {
    return `[响应已上链，CID: ${cid.slice(0, 16)}...]`;
  }

  return parts.join("\n\n");
}

function formatTokenData(raw: string): string {
  // Parse the flat key:value format from ave_token_info
  const lines = raw.split("\n").filter(Boolean);
  const result: string[] = [];

  for (const line of lines) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) { result.push(line); continue; }
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim();

    const labels: Record<string, string> = {
      Token: "🪙 代币",
      current_price_usd: "💰 价格",
      token_price_change_5m: "📊 5分钟",
      token_price_change_1h: "📊 1小时",
      token_price_change_4h: "📊 4小时",
      token_price_change_24h: "📊 24小时",
      market_cap: "🏦 市值",
      tx_volume_u_24h: "🔄 24h交易量",
      holders: "👥 持币地址",
      token_buy_tx_count_5m: "🟢 5分钟买入笔数",
      token_sell_tx_count_5m: "🔴 5分钟卖出笔数",
      token_buyers_5m: "👤 5分钟买入人数",
    };

    const label = labels[key] ?? key;
    let formattedVal = val;
    if (key === "market_cap" || key === "tx_volume_u_24h" || key === "fdv") {
      const num = parseFloat(val);
      if (!isNaN(num)) {
        formattedVal = num >= 1_000_000
          ? `$${(num / 1_000_000).toFixed(2)}M`
          : `$${num.toLocaleString()}`;
      }
    }
    if (key === "current_price_usd") formattedVal = `$${val}`;

    result.push(`${label}: ${formattedVal}`);
  }

  return result.join("\n");
}

export function useChat() {
  const { address } = useAccount();
  const [messages, setMessages] = useState<Message[]>([]);
  const messagesRef = useRef<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { writeContractAsync } = useWriteContract();

  // Keep ref in sync so sendMessage can read latest messages without being a dependency
  const updateMessages = useCallback((updater: (prev: Message[]) => Message[]) => {
    setMessages((prev) => {
      const next = updater(prev);
      messagesRef.current = next;
      return next;
    });
  }, []);

  // Track pending request metadata (numChoices)
  const [pendingMeta, setPendingMeta] = useState<{ numChoices: number } | null>(null);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || !address) return;
      setError(null);

      const userMsg: Message = {
        id: Date.now().toString(),
        role: "user",
        content: text,
        timestamp: Date.now(),
      };

      // 1. Add user message to state
      updateMessages((prev) => [...prev, userMsg]);

      // 2. Build prompt from current messages (via ref, avoids stale closure)
      const { prompt, numChoices } = buildPrompt(text, messagesRef.current);

      // 3. Call contract — outside any state updater
      setIsLoading(true);
      try {
        const hash = await writeContractAsync({
          address: CONSUMER_ADDRESS,
          abi: CHAT_CONSUMER_ABI,
          functionName: "chat",
          args: [prompt, numChoices],
          value: MODEL_FEE,
        });

        setPendingMeta({ numChoices });
        updateMessages((m) => [
          ...m,
          {
            id: `sys-${Date.now()}`,
            role: "system",
            content: `交易已提交，等待 Oracle 响应... (tx: ${hash.slice(0, 10)}...)`,
            timestamp: Date.now(),
          },
        ]);
      } catch (e: unknown) {
        setIsLoading(false);
        const msg = e instanceof Error ? e.message : String(e);
        setError(msg.includes("User rejected") ? "用户取消了交易" : `交易失败: ${msg.slice(0, 80)}`);
        updateMessages((m) => m.filter((m) => m.id !== userMsg.id));
      }
    },
    [address, writeContractAsync, updateMessages]
  );

  useWatchContractEvent({
    address: PROVIDER_ADDRESS,
    abi: PROVIDER_ABI,
    eventName: "FlapAIProviderRequestFulfilled",
    onLogs: async (logs) => {
      for (const log of logs) {
        const args = log.args as {
          requestId: bigint;
          consumer: string;
          choice: number;
          reasoningDetailsIpfsCid: string;
        };

        if (args.consumer?.toLowerCase() !== CONSUMER_ADDRESS.toLowerCase()) continue;

        const cid = args.reasoningDetailsIpfsCid;
        const reqId = args.requestId?.toString();
        const numChoices = pendingMeta?.numChoices ?? 1;

        updateMessages((prev) => prev.filter((m) => m.role !== "system"));

        try {
          const data = await fetchFromIpfs(cid);
          const { choice, toolOutputs, reasoningTexts, rawText } = parseIpfsResponse(data);
          const content = formatResponse(cid, choice ?? args.choice, toolOutputs, rawText, numChoices);

          // Build reasoning timeline (interleave reasoning texts with tool calls)
          const reasoning: ReasoningStep[] = [];
          let rIdx = 0;

          // First reasoning text (before tool calls)
          if (rIdx < reasoningTexts.length) {
            reasoning.push({ type: "reasoning", content: reasoningTexts[rIdx++] });
          }

          for (const t of toolOutputs) {
            reasoning.push({ type: "tool_call", name: t.name, content: `调用工具：${t.name}` });
            reasoning.push({ type: "tool_output", name: t.name, content: t.output });
            // Reasoning text after each tool output (if available)
            if (rIdx < reasoningTexts.length) {
              reasoning.push({ type: "reasoning", content: reasoningTexts[rIdx++] });
            }
          }

          // Any remaining reasoning texts
          while (rIdx < reasoningTexts.length) {
            reasoning.push({ type: "reasoning", content: reasoningTexts[rIdx++] });
          }

          const finalChoice = choice ?? args.choice;
          reasoning.push({
            type: "choice",
            content: `最终判断：choice = ${finalChoice}（${choiceLabel(finalChoice, numChoices)}）`,
          });

          updateMessages((prev) => [
            ...prev,
            {
              id: `ai-${reqId}`,
              role: "assistant",
              content,
              requestId: reqId,
              ipfsCid: cid,
              choice: finalChoice,
              numChoices,
              reasoning,
              timestamp: Date.now(),
            },
          ]);
        } catch {
          updateMessages((prev) => [
            ...prev,
            {
              id: `ai-${reqId}`,
              role: "assistant",
              content: `[IPFS 获取失败，响应已上链。CID: ${cid}]`,
              requestId: reqId,
              ipfsCid: cid,
              timestamp: Date.now(),
            },
          ]);
        }

        setPendingMeta(null);
        setIsLoading(false);
      }
    },
  });

  useWatchContractEvent({
    address: PROVIDER_ADDRESS,
    abi: PROVIDER_ABI,
    eventName: "FlapAIProviderRequestRefunded",
    onLogs: (logs) => {
      for (const log of logs) {
        const args = log.args as { consumer: string };
        if (args.consumer?.toLowerCase() !== CONSUMER_ADDRESS.toLowerCase()) continue;
        updateMessages((prev) => [
          ...prev.filter((m) => m.role !== "system"),
          {
            id: `refund-${Date.now()}`,
            role: "system",
            content: "Oracle 无法处理请求，已退款。",
            timestamp: Date.now(),
          },
        ]);
        setIsLoading(false);
        setPendingMeta(null);
      }
    },
  });

  const clearMessages = useCallback(() => {
    updateMessages(() => []);
    setError(null);
  }, []);

  return { messages, sendMessage, isLoading, error, clearMessages };
}
