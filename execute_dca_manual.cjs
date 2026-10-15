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
  
  // executeDCA(uint256,uint160) selector = 0x8f503055
  // params: minOut=0, deadline=0
  const executeCalldata = "0x8f503055" + 
    "0000000000000000000000000000000000000000000000000000000000000000" +  // minOut = 0
    "0000000000000000000000000000000000000000000000000000000000000000";  // deadline = 0
  
  console.log("executeDCA calldata:", executeCalldata);
  
  // Estimate gas
  try {
    const gasEstimate = await provider.estimateGas({
      to: vaultAddr,
      data: executeCalldata,
      from: wallet.address
    });
    console.log("Gas estimate:", gasEstimate.toString());
  } catch (e) {
    console.log("Gas estimate failed:", e.message);
  }
  
  // Send executeDCA transaction
  console.log("Executing DCA...");
  const tx = await wallet.sendTransaction({
    to: vaultAddr,
    data: executeCalldata,
    gasLimit: 500000
  });
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("executeDCA confirmed:", receipt.hash);
  
  // Check cbBTC balance
  const cbBTCAddr2 = "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf";
  const cbbtcIface = new ethers.Interface([
    "function balanceOf(address) view returns (uint256)",
    "function decimals() view returns (uint8)"
  ]);
  const balCalldata = cbbtcIface.encodeFunctionData("balanceOf", [wallet.address]);
  const balResult = await provider.call({ to: cbBTCAddr2, data: balCalldata });
  const bal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], balResult)[0];
  const decCalldata = cbbtcIface.encodeFunctionData("decimals", []);
  const decResult = await provider.call({ to: cbBTCAddr2, data: decCalldata });
  const dec = ethers.AbiCoder.defaultAbiCoder().decode(["uint8"], decResult)[0];
  console.log("cbBTC balance:", ethers.formatUnits(bal, dec));
  
  // Withdraw from vault
  console.log("Withdrawing cbBTC from vault...");
  const withdrawCalldata = "0x3ccfd60b"; // withdraw() selector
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
  const finalBalResult = await provider.call({ to: cbBTCAddr2, data: balCalldata });
  const finalBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], finalBalResult)[0];
  console.log("Final cbBTC balance:", ethers.formatUnits(finalBal, dec));
}

main().catch(e => { console.error(e); process.exit(1); });