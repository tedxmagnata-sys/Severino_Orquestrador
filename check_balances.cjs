const { ethers } = require("ethers");

async function main() {
  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  
  const vaultAddr = "0x17CcB86BcAd08dB4BBB13827b609e8bd632F89b5";
  const usdcAddr = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const walletAddr = "0xf7326Fe0a38916B46928A7f8BFA7BA80b380c381";
  
  // Check USDC balance of vault address
  const usdcAbi = new ethers.Interface(["function balanceOf(address) view returns (uint256)"]);
  const balCalldata = usdcAbi.encodeFunctionData("balanceOf", [vaultAddr]);
  const balResult = await provider.call({ to: usdcAddr, data: balCalldata });
  const bal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], balResult)[0];
  console.log("USDC balance of vault address:", ethers.formatUnits(bal, 6));
  
  // Check USDC balance of hot wallet
  const hotBalCalldata = usdcAbi.encodeFunctionData("balanceOf", [walletAddr]);
  const hotBalResult = await provider.call({ to: usdcAddr, data: hotBalCalldata });
  const hotBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], hotBalResult)[0];
  console.log("USDC balance of hot wallet:", ethers.formatUnits(hotBal, 6));
  
  // Check vault's usdcBalance function (if it exists)
  const vaultAbi = new ethers.Interface(["function usdcBalance(address) view returns (uint256)"]);
  try {
    const vaultBalCalldata = vaultAbi.encodeFunctionData("usdcBalance", [walletAddr]);
    const vaultBalResult = await provider.call({ to: vaultAddr, data: vaultBalCalldata });
    const vaultBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], vaultBalResult)[0];
    console.log("Vault usdcBalance(wallet):", ethers.formatUnits(vaultBal, 6));
  } catch (e) {
    console.log("usdcBalance call failed:", e.message);
  }
  
  // Check deposit function selector
  console.log("\nKnown selectors:");
  console.log("deposit(uint256): 0xb6b55f25");
  console.log("executeDCA(uint256,uint160): 0x8f503055");
  console.log("withdraw(): 0x3ccfd60b");
  console.log("usdcBalance(address): 0x10684667 (from error)");
}

main().catch(e => { console.error(e); process.exit(1); });