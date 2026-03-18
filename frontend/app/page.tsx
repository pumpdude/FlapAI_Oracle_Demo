"use client";
import { useEffect, useRef, useState } from "react";
import { useAccount, useConnect, useDisconnect, useBalance, useChainId, useSwitchChain, useConnectors } from "wagmi";
import { formatEther } from "viem";
import { bscTestnet } from "wagmi/chains";
import { useChat, type Message } from "@/hooks/useChat";
import { CONSUMER_ADDRESS, MODEL_FEE } from "@/lib/config";

function ReasoningPanel({ msg }: { msg: Message }) {
  const [open, setOpen] = useState(false);
  if (!msg.reasoning?.length) return null;
  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen((v) => !v)}
        className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors"
      >
        <span>{open ? "▾" : "▸"}</span>
        <span>查看链上推理过程</span>
      </button>
      {open && (
        <div className="mt-2 space-y-2 border-l-2 border-gray-700 pl-3">
          {msg.reasoning.map((step, i) => (
            <div key={i} className="text-xs">
              {step.type === "reasoning" && (
                <div className="text-blue-300 whitespace-pre-wrap text-xs leading-relaxed">
                  💭 {step.content}
                </div>
              )}
              {step.type === "tool_call" && (
                <div className="text-yellow-400 font-mono">⚙ {step.content}</div>
              )}
              {step.type === "tool_output" && (
                <pre className="text-gray-400 whitespace-pre-wrap font-mono bg-gray-900 rounded p-2 mt-1 overflow-x-auto">
                  {step.content}
                </pre>
              )}
              {step.type === "choice" && (
                <div className="text-green-400 font-semibold mt-1">✓ {step.content}</div>
              )}
            </div>
          ))}
          {msg.ipfsCid && (
            <a
              href={`https://ipfs.io/ipfs/${msg.ipfsCid}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-gray-600 hover:text-gray-400 transition-colors font-mono"
            >
              原始数据 → ipfs://{msg.ipfsCid.slice(0, 20)}...
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const connectors = useConnectors();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const isWrongNetwork = isConnected && chainId !== bscTestnet.id;
  const { data: balance } = useBalance({ address, chainId: bscTestnet.id });
  const { messages, sendMessage, isLoading, error, clearMessages } = useChat();
  const [input, setInput] = useState("");
  const [showWalletMenu, setShowWalletMenu] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!showWalletMenu) return;
    const close = () => setShowWalletMenu(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [showWalletMenu]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    const text = input.trim();
    setInput("");
    await sendMessage(text);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const contractConfigured = CONSUMER_ADDRESS.length > 2;

  return (
    <div className="flex flex-col h-screen max-w-3xl mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400" />
          <span className="font-semibold text-sm">FlapAI Chat</span>
          <span className="text-xs text-gray-500">BSC Testnet · Gemini Flash</span>
        </div>
        <div className="flex items-center gap-3">
          {isConnected && !isWrongNetwork && balance && (
            <span className="text-xs text-gray-400">
              {parseFloat(formatEther(balance.value)).toFixed(4)} tBNB
            </span>
          )}
          {isWrongNetwork ? (
            <button
              onClick={() => switchChain({ chainId: bscTestnet.id })}
              className="text-xs bg-orange-600 hover:bg-orange-500 px-3 py-1.5 rounded-lg transition-colors font-medium animate-pulse"
            >
              切换到 BSC 测试网
            </button>
          ) : isConnected ? (
            <button
              onClick={() => disconnect()}
              className="text-xs bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-lg transition-colors"
            >
              {address?.slice(0, 6)}...{address?.slice(-4)}
            </button>
          ) : (
            <div className="relative">
              <button
                onClick={() => setShowWalletMenu((v) => !v)}
                className="text-xs bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 rounded-lg transition-colors"
              >
                连接钱包 ▾
              </button>
              {showWalletMenu && (
                <div className="absolute right-0 mt-1 w-44 bg-gray-800 border border-gray-700 rounded-xl shadow-xl z-50 overflow-hidden">
                  {connectors.map((connector) => (
                    <button
                      key={connector.id}
                      onClick={() => {
                        connect({ connector });
                        setShowWalletMenu(false);
                      }}
                      className="w-full text-left text-xs px-4 py-2.5 hover:bg-gray-700 transition-colors flex items-center gap-2"
                    >
                      <span>{connector.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Wrong network banner */}
      {isWrongNetwork && (
        <div className="mx-4 mt-3 p-3 bg-orange-900/30 border border-orange-700/50 rounded-lg text-xs text-orange-400 flex items-center justify-between">
          <span>当前网络不是 BSC 测试网，无法发送消息。</span>
          <button
            onClick={() => switchChain({ chainId: bscTestnet.id })}
            className="ml-3 underline hover:no-underline whitespace-nowrap"
          >
            立即切换
          </button>
        </div>
      )}

      {/* Contract not configured warning */}
      {!contractConfigured && (
        <div className="mx-4 mt-3 p-3 bg-yellow-900/30 border border-yellow-700/50 rounded-lg text-xs text-yellow-400">
          合约未配置。请先部署 ChatConsumer 合约并在 <code>frontend/.env.local</code> 中设置{" "}
          <code>NEXT_PUBLIC_CONTRACT_ADDRESS</code>。
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center text-gray-600 space-y-2">
            <div className="text-4xl">⛓️</div>
            <p className="font-medium text-gray-400">链上 AI 对话</p>
            <p className="text-xs max-w-sm">
              每条消息通过 BSC 智能合约发送，由 FlapAI Oracle 调用 Gemini Flash 处理，
              响应存储在 IPFS 上。每次约 <strong className="text-gray-300">0.01 tBNB</strong>。
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {msg.role === "system" ? (
              <div className="w-full text-center text-xs text-gray-500 py-1">
                {msg.content}
              </div>
            ) : (
              <div className="max-w-[80%]">
                <div
                  className={`rounded-2xl px-4 py-3 text-sm ${
                    msg.role === "user"
                      ? "bg-indigo-600 text-white rounded-br-sm"
                      : "bg-gray-800 text-gray-100 rounded-bl-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                </div>
                {msg.role === "assistant" && <ReasoningPanel msg={msg} />}
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-800 rounded-2xl rounded-bl-sm px-4 py-3">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {error && (
        <div className="mx-4 mb-2 p-2 bg-red-900/30 border border-red-700/50 rounded-lg text-xs text-red-400">
          {error}
        </div>
      )}

      {/* Input */}
      <div className="px-4 pb-4">
        <div className="flex gap-2 bg-gray-800 rounded-2xl p-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              !isConnected
                ? "请先连接钱包..."
                : isWrongNetwork
                ? "请先切换到 BSC 测试网..."
                : !contractConfigured
                ? "请先部署合约..."
                : isLoading
                ? "等待链上响应（约30-60秒）..."
                : "输入消息... (Enter 发送，Shift+Enter 换行)"
            }
            disabled={!isConnected || isWrongNetwork || !contractConfigured || isLoading}
            rows={1}
            className="flex-1 bg-transparent resize-none outline-none text-sm placeholder-gray-600 max-h-32 py-1.5 px-2 disabled:opacity-40"
          />
          <div className="flex flex-col justify-end gap-1">
            {messages.length > 0 && (
              <button
                onClick={clearMessages}
                className="text-xs text-gray-600 hover:text-gray-400 px-2 py-1 transition-colors"
                title="清空对话"
              >
                清空
              </button>
            )}
            <button
              onClick={handleSend}
              disabled={!isConnected || isWrongNetwork || !contractConfigured || isLoading || !input.trim()}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:opacity-40 text-white text-xs px-3 py-2 rounded-xl transition-colors font-medium"
            >
              发送
            </button>
          </div>
        </div>
        <p className="text-center text-xs text-gray-700 mt-1.5">
          每条消息消耗 {formatEther(MODEL_FEE)} tBNB · 需要从水龙头获取测试币
        </p>
      </div>
    </div>
  );
}
