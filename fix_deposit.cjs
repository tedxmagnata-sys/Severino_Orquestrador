const { ethers } = require("ethers");

async function main() {
  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  
  const fs = require("fs");
  const envContent = fs.readFileSync("/root/severino/.env", "utf8");
  const keyMatch = envContent.match(/WOW_WALLET_KEY=(.+)/);
  const privateKey = keyMatch ? keyMatch[1].trim() : null;
  
  const wallet = new ethers.Wallet(privateKey, provider);
  console.log("Wallet:", wallet.address);
  
  const vaultAddr = "0x17CcB86BcAd08dB4BBB13827b609e8bd632F89b5";
  const usdcAddr = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  
  // Check hot wallet USDC
  const usdcAbi = new ethers.Interface(["function balanceOf(address) view returns (uint256)"]);
  const hotBalCalldata = usdcAbi.encodeFunctionData("balanceOf", [wallet.address]);
  const hotBalResult = await provider.call({ to: usdcAddr, data: hotBalCalldata });
  const hotBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], hotBalResult)[0];
  console.log("Hot wallet USDC:", ethers.formatUnits(hotBal, 6));
  
  if (hotBal === 0n) {
    console.log("No USDC in hot wallet");
    return;
  }
  
  // Approve vault
  const usdcAbi2 = new ethers.Interface(["function approve(address,uint256) returns (bool)"]);
  const amount = hotBal;
  const approveCalldata = new ethers.Interface(["function approve(address,uint256) returns (bool)"])
    .encodeFunctionData("approve", [vaultAddr, amount]);
  
  console.log("Approving vault...");
  const tx1 = await wallet.sendTransaction({
    to: usdcAddr,
    data: approveCalldata,
    gasLimit: 100000
  });
  console.log("Approve tx:", tx1.hash);
  await tx1.wait();
  console.log("Approved");
  
  // Call deposit with high gas
  const depositCalldata = "0xb6b55f25" + amount.toString(16).padStart(64, '0');
  console.log("Calling deposit with high gas...");
  
  const tx2 = await wallet.sendTransaction({
    to: "0x17CcB86BcAd08dB4BBB13827b609e8bd632F89b5",
    data: depositCalldata,
    gasLimit: 300000
  });
  console.log("Deposit tx:", tx2.hash);
  const receipt = await tx2.wait();
  console.log("Deposit status:", receipt.status);
  console.log("Gas used:", receipt.gasUsed.toString());
  
  if (receipt.status === 1) {
    console.log("DEPOSIT SUCCESS - internal accounting should be fixed");
  }
}

main().catch(e => { console.error(e); process.exit(1); });