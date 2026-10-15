const { ethers } = require("ethers");

async function main() {
  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  
  const vaultAddr = "0x17CcB86BcAd08dB4BBB13827b609e8bd632F89b5";
  
  // Check common admin functions
  const adminAbi = new ethers.Interface([
    "function owner() view returns (address)",
    "function paused() view returns (bool)",
    "function pause()",
    "function unpause()",
    "function admin() view returns (address)"
  ]);
  
  const calls = [
    { name: "owner", data: adminAbi.encodeFunctionData("owner", []) },
    { name: "paused", data: adminAbi.encodeFunctionData("paused", []) },
    { name: "admin", data: adminAbi.encodeFunctionData("admin", []) }
  ];
  
  for (const call of calls) {
    try {
      const result = await provider.call({ to: vaultAddr, data: call.data });
      const decoded = ethers.AbiCoder.defaultAbiCoder().decode(
        call.name === "paused" ? ["bool"] : ["address"], 
        result
      )[0];
      console.log(call.name, ":", decoded);
    } catch (e) {
      console.log(call.name, "failed:", e.message);
    }
  }
  
  // Check if contract has code
  const code = await provider.getCode(vaultAddr);
  console.log("\nContract code length:", code.length);
  console.log("Is contract:", code !== "0x");
  
  // Check if it's a proxy (EIP-1967)
  const implSlot = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
  const adminSlot = "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103";
  
  const implResult = await provider.getStorage(vaultAddr, implSlot);
  console.log("Implementation slot:", implResult);
  
  const adminResult = await provider.getStorage(vaultAddr, adminSlot);
  console.log("Admin slot:", adminResult);
}

main().catch(e => { console.error(e); process.exit(1); });