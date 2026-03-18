# 部署步骤

## 1. 获取测试网 BNB
从水龙头获取 tBNB：
- https://testnet.bnbchain.org/faucet-smart
- 需要 MetaMask 切换到 BSC Testnet (Chain ID: 97)

## 2. 部署合约

```bash
cd contracts

# 复制环境变量文件
cp .env.example .env
# 编辑 .env，填入你的私钥（不带 0x 前缀）
# PRIVATE_KEY=你的私钥

# 部署到测试网
npm run deploy:testnet
```

部署完成后，终端会输出合约地址，例如：
```
NEXT_PUBLIC_CONTRACT_ADDRESS=0x1234...
```

## 3. 配置前端

```bash
cd frontend
cp .env.local.example .env.local
# 填入上一步输出的合约地址
```

## 4. 启动前端

```bash
cd frontend
npm run dev
```

打开 http://localhost:3000

## 5. 使用方式

1. 连接 MetaMask（BSC Testnet）
2. 在输入框输入消息，点击发送
3. MetaMask 弹出确认交易（0.01 tBNB）
4. 等待 30-60 秒，AI 响应会自动显示

## 项目结构

```
FlapAI/
├── contracts/
│   ├── contracts/
│   │   ├── IFlapAIProvider.sol   # FlapAI Oracle 接口
│   │   └── ChatConsumer.sol      # 我们的聊天合约
│   ├── scripts/deploy.js
│   └── hardhat.config.js
└── frontend/
    ├── app/
    │   ├── page.tsx              # 聊天 UI
    │   └── providers.tsx         # wagmi 配置
    ├── hooks/useChat.ts          # 核心对话逻辑
    ├── lib/
    │   ├── abi.ts                # 合约 ABI
    │   ├── config.ts             # wagmi + 链配置
    │   └── ipfs.ts               # IPFS 响应解析
    └── .env.local                # 合约地址配置
```
