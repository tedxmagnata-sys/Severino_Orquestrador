const { ethers } = require("ethers");

async function main() {
  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  
  const fs = require("fs");
  const envContent = fs.readFileSync("/root/severino/.env", "utf8");
  const keyMatch = envContent.match(/WOW_WALLET_KEY=(.+)/);
  const privateKey = keyMatch ? keyMatch[1].trim() : null;
  
  if (!privateKey) {
    console.log("ERROR: No WOW_WALLET_KEY found");
    process.exit(1);
  }
  
  const wallet = new ethers.Wallet(privateKey, provider);
  console.log("Wallet:", wallet.address);
  
  const vaultAddr = "0x17CcB86BcAd08dB4BBB13827b609e8bd632F89b5";
  const usdcAddr = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const cbBTCAddr = "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf";
  
  // Check hot wallet USDC balance
  const usdcAbi = new ethers.Interface(["function balanceOf(address) view returns (uint256)", "function transfer(address,uint256) returns (bool)"]);
  const hotBalCalldata = usdcAbi.encodeFunctionData("balanceOf", [wallet.address]);
  const hotBalResult = await provider.call({ to: usdcAddr, data: hotBalCalldata });
  const hotBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], hotBalResult)[0];
  console.log("Hot wallet USDC:", ethers.formatUnits(hotBal, 6));
  
  if (hotBal === 0n) {
    console.log("No USDC to transfer");
    return;
  }
  
  // Transfer all USDC to vault
  console.log("Transferring USDC to vault...");
  const transferCalldata = usdcAbi.encodeFunctionData("transfer", [vaultAddr, hotBal]);
  
  const tx1 = await wallet.sendTransaction({
    to: usdcAddr,
    data: transferCalldata,
    gasLimit: 100000
  });
  console.log("Transfer tx sent:", tx1.hash);
  const receipt1 = await tx1.wait();
  console.log("Transfer confirmed:", receipt1.hash);
  
  // Verify vault received USDC
  const vaultBalCalldata = usdcAbi.encodeFunctionData("balanceOf", [vaultAddr]);
  const vaultBalResult = await provider.call({ to: usdcAddr, data: vaultBalCalldata });
  const vaultBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], vaultBalResult)[0];
  console.log("Vault USDC after transfer:", ethers.formatUnits(vaultBal, 6));
  
  if (vaultBal === 0n) {
    console.log("ERROR: Vault still has 0 USDC");
    return;
  }
  
  // Now executeDCA
  const btcPrice = 82500;
  const amountSwap = Number(ethers.formatUnits(vaultBal, 6));
  const minOut = ethers.parseUnits(((amountSwap / btcPrice) * 0.99).toFixed(8), 8);
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  
  const minOutHex = minOut.toString(16).padStart(64, '0');
  const deadlineHex = deadline.toString(16).padStart(64, '0');
  const executeCalldata = "0x8f503055" + minOutHex + deadlineHex;
  
  console.log("Executing DCA...");
  const tx2 = await wallet.sendTransaction({
    to: vaultAddr,
    data: executeCalldata,
    gasLimit: 500000
  });
  console.log("executeDCA tx sent:", tx2.hash);
  const receipt2 = await tx2.wait();
  console.log("executeDCA confirmed:", receipt2.hash);
  
  // Check cbBTC balance
  const cbbtcAbi = new ethers.Interface([
    "function balanceOf(address) view returns (uint256)",
    "function decimals() view returns (uint8)"
  ]);
  const balCalldata = cbbtcAbi.encodeFunctionData("balanceOf", [wallet.address]);
  const balResult = await provider.call({ to: cbBTCAddr, data: balCalldata });
  const bal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], balResult)[0];
  const decCalldata = cbbtcAbi.encodeFunctionData("decimals", []);
  const decResult = await provider.call({ to: cbBTCAddr, data: decCalldata });
  const dec = ethers.AbiCoder.defaultAbiCoder().decode(["uint8"], decResult)[0];
  console.log("cbBTC balance:", ethers.formatUnits(bal, dec));
  
  // Withdraw from vault
  console.log("Withdrawing cbBTC from vault...");
  const withdrawCalldata = "0x3ccfd60b";
  
  const tx3 = await wallet.sendTransaction({
    to: vaultAddr,
    data: withdrawCalldata,
    gasLimit: 300000
  });
  console.log("Withdraw tx sent:", tx3.hash);
  const receipt3 = await tx3.wait();
  console.log("Withdraw confirmed:", receipt3.hash);
  
  // Final cbBTC balance
  const finalBalResult = await provider.call({ to: cbBTCAddr, data: balCalldata });
  const finalBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], finalBalResult)[0];
  console.log("Final cbBTC balance:", ethers.formatUnits(finalBal, dec));
}

main().catch(e => { console.error(e); process.exit(1); });