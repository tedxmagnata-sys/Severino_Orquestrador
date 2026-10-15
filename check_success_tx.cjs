const { ethers } = require("ethers");

async function main() {
  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  
  // Check the previously successful executeDCA tx
  const successTx = "0xb86bded5d5c84357c55f3e3c67f0a48e7d7686d5619860f9f34c8b6d7f2a1b45";
  console.log("Checking successful tx:", successTx);
  
  const receipt = await provider.getTransactionReceipt(successTx);
  console.log("Status:", receipt.status);
  console.log("Gas used:", receipt.gasUsed.toString());
  console.log("Logs:", receipt.logs.length);
  
  for (const log of receipt.logs) {
    console.log("Log:", log.address, log.topics, log.data);
  }
  
  // Get transaction details
  const tx = await provider.getTransaction(successTx);
  console.log("\nTx data:", tx.data);
  console.log("From:", tx.from);
  console.log("To:", tx.to);
  console.log("Value:", tx.value.toString());
  console.log("Gas limit:", tx.gasLimit.toString());
  console.log("Gas price:", tx.gasPrice?.toString());
}

main().catch(e => { console.error(e); process.exit(1); });