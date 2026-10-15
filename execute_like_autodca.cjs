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
  const cbBTCAddr = "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf";
  const usdcAddr = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  
  // Check vault USDC
  const usdcAbi = new ethers.Interface(["function balanceOf(address) view returns (uint256)"]);
  const vaultBalCalldata = usdcAbi.encodeFunctionData("balanceOf", [vaultAddr]);
  const vaultBalResult = await provider.call({ to: usdcAddr, data: vaultBalCalldata });
  const vaultBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], vaultBalResult)[0];
  console.log("Vault USDC:", ethers.formatUnits(vaultBal, 6));
  
  if (vaultBal === 0n) {
    console.log("No USDC in vault");
    return;
  }
  
  // Use ethers Contract like auto-dca.js
  const vault = new ethers.Contract(vaultAddr, [
    "function executeDCA(uint256,uint160) external",
    "function withdraw() external"
  ], wallet);
  
  // Get BTC price and calculate minOut like auto-dca
  const btcPrice = 82500;
  const amountSwap = Number(ethers.formatUnits(vaultBal, 6));
  const minOut = ethers.parseUnits(((amountSwap / btcPrice) * 0.99).toFixed(8), 8);
  console.log("Amount:", amountSwap, "USDC");
  console.log("MinOut:", ethers.formatUnits(minOut, 8), "cbBTC");
  
  // Try with deadline = 0 like auto-dca
  console.log("Executing DCA with deadline=0...");
  const tx = await vault.executeDCA(minOut, 0, { gasLimit: 500000 });
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("executeDCA confirmed:", receipt.hash);
  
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
  
  // Withdraw
  console.log("Withdrawing...");
  const tx2 = await vault.withdraw({ gasLimit: 300000 });
  console.log("Withdraw tx sent:", tx2.hash);
  const receipt2 = await tx2.wait();
  console.log("Withdraw confirmed:", receipt2.hash);
  
  // Final balance
  const finalBalResult = await provider.call({ to: cbBTCAddr, data: cbbtcAbi.encodeFunctionData("balanceOf", [wallet.address]) });
  const finalBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], finalBalResult)[0];
  console.log("Final cbBTC:", ethers.formatUnits(finalBal, dec));
}

main().catch(e => { console.error(e); process.exit(1); });