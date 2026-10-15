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
  
  // Try with the correct ABI from bytecode analysis: executeDCA(uint256,uint160)
  // selector 0x8f503055
  const vault = new ethers.Contract(vaultAddr, [
    "function executeDCA(uint256 minOut, uint160 deadline) external",
    "function withdraw() external",
    "function usdcBalance(address) view returns (uint256)",
    "function balanceOf(address) view returns (uint256)"
  ], wallet);
  
  // Check USDC balance in vault
  const usdcBal = await vault.usdcBalance(wallet.address);
  console.log("USDC in vault:", ethers.formatUnits(usdcBal, 6));
  
  // Execute DCA - minOut=0 (accept any), deadline=0 (no deadline)
  console.log("Executing DCA (selector 0x8f503055)...");
  const tx = await vault.executeDCA(0, 0, { gasLimit: 500000 });
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("Confirmed:", receipt.hash);
  
  // Check cbBTC balance
  const cbBTC = "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf";
  const cbbtcContract = new ethers.Contract(cbBTC, [
    "function balanceOf(address) view returns (uint256)",
    "function decimals() view returns (uint8)"
  ], provider);
  const bal = await cbbtcContract.balanceOf(wallet.address);
  const dec = await cbbtcContract.decimals();
  console.log("cbBTC balance:", ethers.formatUnits(bal, dec));
}

main().catch(e => { console.error(e); process.exit(1); });