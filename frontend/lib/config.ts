import { http, createConfig } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { injected } from "wagmi/connectors";

export const config = createConfig({
  chains: [bscTestnet],
  connectors: [
    // MetaMask / 浏览器默认注入钱包
    injected({ target: "metaMask" }),
    // OKX Wallet
    injected({
      target: {
        id: "okxWallet",
        name: "OKX Wallet",
        provider: () =>
          typeof window !== "undefined"
            ? (window as Window & { okxwallet?: any }).okxwallet
            : undefined,
      },
    }),
  ],
  transports: {
    [bscTestnet.id]: http("https://data-seed-prebsc-1-s1.binance.org:8545"),
  },
});

// BSC Testnet FlapAI Provider contract
export const PROVIDER_ADDRESS = "0xFfddcE44e8cFf7703Fd85118524bfC8B2f70b744" as const;

// Your deployed ChatConsumer contract (fill in after deploying)
export const CONSUMER_ADDRESS = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "") as `0x${string}`;

// Model fee on testnet: 0.01 BNB for Gemini Flash
export const MODEL_FEE = BigInt("10000000000000000"); // 0.01 BNB in wei
