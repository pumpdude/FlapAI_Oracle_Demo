# FlapAI Oracle Demo

A demo DApp showcasing **FlapAI Oracle** — an on-chain AI reasoning oracle on BNB Chain. Users send prompts via smart contracts, and an off-chain AI (Gemini Flash) processes the request with full reasoning traces stored on IPFS for transparency.

## How It Works

```
User → Frontend → Smart Contract → FlapAI Oracle Provider
                                          ↓
                                    Off-chain AI (Gemini Flash)
                                          ↓
                                    Reasoning + Choice stored on IPFS
                                          ↓
                                    Result written back on-chain
                                          ↓
                                    Frontend listens for event & displays result
```

1. User connects wallet (MetaMask / OKX) and sends a message
2. Frontend constructs a prompt and calls `ChatConsumer.chat()` with 0.01 tBNB fee
3. FlapAI Oracle picks up the request, runs AI inference off-chain
4. AI reasoning process (tool calls, thinking steps, final choice) is pinned to IPFS
5. Oracle writes the result back on-chain, emitting `FlapAIProviderRequestFulfilled` event
6. Frontend detects the event, fetches IPFS data, and renders the full reasoning timeline

## Project Structure

```
FlapAI/
├── contracts/
│   ├── contracts/
│   │   ├── IFlapAIProvider.sol    # FlapAI Oracle interface & consumer base
│   │   └── ChatConsumer.sol       # Chat consumer contract
│   ├── scripts/deploy.js          # Deployment script
│   └── hardhat.config.js
└── frontend/
    ├── app/
    │   ├── page.tsx               # Chat UI + reasoning panel
    │   ├── layout.tsx             # Root layout
    │   └── providers.tsx          # Wagmi provider setup
    ├── hooks/useChat.ts           # Core chat logic & on-chain event listener
    └── lib/
        ├── abi.ts                 # Contract ABIs
        ├── config.ts              # Wagmi config, chain & contract addresses
        └── ipfs.ts                # IPFS fetching & response parsing
```

## Tech Stack

- **Smart Contracts**: Solidity 0.8.20, Hardhat
- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS
- **Web3**: wagmi v3, viem
- **Chain**: BNB Smart Chain (Testnet / Mainnet)
- **AI Model**: Gemini Flash (via FlapAI Oracle)
- **Storage**: IPFS (reasoning traces)

## Quick Start

### Prerequisites

- Node.js >= 18
- MetaMask or OKX Wallet
- BSC Testnet tBNB ([Faucet](https://testnet.bnbchain.org/faucet-smart))

### 1. Deploy Contract

```bash
cd contracts
npm install

cp .env.example .env
# Edit .env, fill in your wallet private key
# PRIVATE_KEY=your_private_key_here

npm run deploy:testnet
```

Save the outputted contract address for the next step.

### 2. Start Frontend

```bash
cd frontend
npm install

cp .env.local.example .env.local
# Edit .env.local, fill in the contract address from step 1
# NEXT_PUBLIC_CONTRACT_ADDRESS=0x...

npm run dev
```

Open http://localhost:3000

### 3. Use the DApp

1. Connect your wallet (BSC Testnet)
2. Type a message and send
3. Confirm the transaction in your wallet (0.01 tBNB)
4. Wait ~30-60s for AI response
5. Click "查看链上推理过程" to inspect the full on-chain reasoning trace

## Contract Addresses

| Network      | FlapAI Provider                              |
|-------------|----------------------------------------------|
| BSC Mainnet | `0xaEe3a7Ca6fe6b53f6c32a3e8407eC5A9dF8B7E39` |
| BSC Testnet | `0xFfddcE44e8cFf7703Fd85118524bfC8B2f70b744` |

## License

MIT
