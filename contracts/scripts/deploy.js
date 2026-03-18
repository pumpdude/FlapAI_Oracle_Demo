const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);
  console.log("Balance:", hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address)), "BNB");

  const ChatConsumer = await hre.ethers.getContractFactory("ChatConsumer");
  const contract = await ChatConsumer.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("\nChatConsumer deployed to:", address);
  console.log("BSC Testnet Explorer: https://testnet.bscscan.com/address/" + address);
  console.log("\nCopy this address into frontend/.env.local:");
  console.log(`NEXT_PUBLIC_CONTRACT_ADDRESS=${address}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
