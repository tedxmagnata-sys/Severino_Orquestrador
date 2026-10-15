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
  
  // Check USDC balance in vault first
  const vaultAbi = [
    "function usdcBalance(address) view returns (uint256)",
    "function executeDCA(uint256 minOut, uint160 deadline) external",
    "function withdraw() external"
  ];
  const vault = new ethers.Contract(vaultAddr, vaultAbi, wallet);
  
  const usdcBal = await vault.usdcBalance(wallet.address);
  console.log("USDC in vault:", ethers.formatUnits(usdcBal, 6));
  
  if (usdcBal === 0n) {
    console.log("No USDC to swap");
    return;
  }
  
  // Execute DCA with correct ABI encoding
  // Function: executeDCA(uint256 minOut, uint160 deadline)
  // Selector: 0x8f503055
  // We need to pass minOut=0, deadline=0
  console.log("Executing DCA via raw transaction with correct selector...");
  
  // Build calldata manually to ensure correct encoding
  const iface = new ethers.Interface(["function executeDCA(uint256 minOut, uint160 deadline)"]);
  const calldata = iface.encodeFunctionData("executeDCA", [0, 0]);
  console.log("Calldata:", calldata);
  
  // Check gas estimate
  try {
    const gasEstimate = await provider.estimateGas({
      to: vaultAddr,
      data: calldata,
      from: wallet.address
    });
    console.log("Gas estimate:", gasEstimate.toString());
  } catch (e) {
    console.log("Gas estimate failed:", e.message);
  }
  
  // Send transaction
  const tx = await wallet.sendTransaction({
    to: vaultAddr,
    data: calldata,
    gasLimit: 500000
  });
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
  
  // Now withdraw from vault
  console.log("Withdrawing cbBTC from vault...");
  const withdrawIface = new ethers.Interface(["function withdraw()"]);
  const withdrawCalldata = withdrawIface.encodeFunctionData("withdraw", []);
  
  const tx2 = await wallet.sendTransaction({
    to: vaultAddr,
    data: withdrawCalldata,
    gasLimit: 300000
  });
  console.log("Withdraw tx sent:", tx2.hash);
  const receipt2 = await tx2.wait();
  console.log("Withdraw confirmed:", receipt2.hash);
  
  // Final cbBTC balance
  const finalBal = await cbbtcContract.balanceOf(wallet.address);
  console.log("Final cbBTC balance:", ethers.formatUnits(finalBal, dec));
}

main().catch(e => { console.error(e); process.exit(1); });