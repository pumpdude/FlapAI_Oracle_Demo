export const CHAT_CONSUMER_ABI = [
  {
    type: "function",
    name: "chat",
    inputs: [
      { name: "prompt", type: "string" },
      { name: "numChoices", type: "uint8" },
    ],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "lastRequestId",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "requests",
    inputs: [{ name: "requestId", type: "uint256" }],
    outputs: [
      { name: "sender", type: "address" },
      { name: "fulfilled", type: "bool" },
      { name: "refunded", type: "bool" },
    ],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "ChatRequested",
    inputs: [
      { name: "requestId", type: "uint256", indexed: true },
      { name: "sender", type: "address", indexed: true },
      { name: "message", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "ChatFulfilled",
    inputs: [
      { name: "requestId", type: "uint256", indexed: true },
      { name: "sender", type: "address", indexed: true },
    ],
  },
] as const;

export const PROVIDER_ABI = [
  {
    type: "event",
    name: "FlapAIProviderRequestFulfilled",
    inputs: [
      { name: "requestId", type: "uint256", indexed: false },
      { name: "consumer", type: "address", indexed: false },
      { name: "choice", type: "uint8", indexed: false },
      { name: "reasoningDetailsIpfsCid", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "FlapAIProviderRequestRefunded",
    inputs: [
      { name: "requestId", type: "uint256", indexed: false },
      { name: "consumer", type: "address", indexed: false },
      { name: "refundAmount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "function",
    name: "getModel",
    inputs: [{ name: "modelId", type: "uint256" }],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "name", type: "string" },
          { name: "price", type: "uint256" },
          { name: "enabled", type: "bool" },
        ],
      },
    ],
    stateMutability: "view",
  },
] as const;
