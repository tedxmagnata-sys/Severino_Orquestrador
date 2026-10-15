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
  
  // Check USDC balance in vault using raw call
  const usdcBalAbi = new ethers.Interface(["function usdcBalance(address) view returns (uint256)"]);
  const usdcBalCalldata = usdcBalAbi.encodeFunctionData("usdcBalance", [wallet.address]);
  console.log("usdcBalance calldata:", usdcBalCalldata);
  
  const usdcBalResult = await provider.call({
    to: vaultAddr,
    data: usdcBalCalldata
  });
  const usdcBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], usdcBalResult)[0];
  console.log("USDC in vault:", ethers.formatUnits(usdcBal, 6));
  
  if (usdcBal === 0n) {
    console.log("No USDC to swap");
    return;
  }
  
  // Execute DCA with manual calldata
  // executeDCA(uint256 minOut, uint160 deadline)
  // selector: 0x8f503055
  const iface = new ethers.Interface(["function executeDCA(uint256 minOut, uint160 deadline)"]);
  const calldata = iface.encodeFunctionData("executeDCA", [0, 0]);
  console.log("executeDCA calldata:", calldata);
  console.log("Expected selector: 0x8f503055");
  console.log("Actual selector:  ", calldata.slice(0, 10));
  
  // Estimate gas
  try {
    const gasEstimate = await provider.estimateGas({
      to: vaultAddr,
      data: calldata,
      from: wallet.address
    });
    console.log("Gas estimate:", gasEstimate.toString());
  } catch (e) {
    console.log("Gas estimate failed:", e.message);
    console.log("Trying sendTransaction anyway...");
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
  const cbbtcIface = new ethers.Interface([
    "function balanceOf(address) view returns (uint256)",
    "function decimals() view returns (uint8)"
  ]);
  const balCalldata = cbbtcIface.encodeFunctionData("balanceOf", [wallet.address]);
  const balResult = await provider.call({ to: cbBTC, data: balCalldata });
  const bal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], balResult)[0];
  const decCalldata = cbbtcIface.encodeFunctionData("decimals", []);
  const decResult = await provider.call({ to: cbBTC, data: decCalldata });
  const dec = ethers.AbiCoder.defaultAbiCoder().decode(["uint8"], decResult)[0];
  console.log("cbBTC balance:", ethers.formatUnits(bal, dec));
  
  // Withdraw from vault
  console.log("Withdrawing cbBTC from vault...");
  const withdrawIface = new ethers.Interface(["function withdraw()"]);
  const withdrawCalldata = withdrawIface.encodeFunctionData("withdraw", []);
  console.log("withdraw calldata:", withdrawCalldata);
  
  const tx2 = await wallet.sendTransaction({
    to: vaultAddr,
    data: withdrawCalldata,
    gasLimit: 300000
  });
  console.log("Withdraw tx sent:", tx2.hash);
  const receipt2 = await tx2.wait();
  console.log("Withdraw confirmed:", receipt2.hash);
  
  // Final cbBTC balance
  const finalBalResult = await provider.call({ to: cbBTC, data: balCalldata });
  const finalBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], finalBalResult)[0];
  console.log("Final cbBTC balance:", ethers.formatUnits(finalBal, dec));
}

main().catch(e => { console.error(e); process.exit(1); });