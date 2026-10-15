const { ethers } = require("ethers");

async function main() {
  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  
  // Check the deposit transaction
  const depositTx = "0x243cb945c51bdec3a3a0230f2c7c9349d235f14ea4093631da7df997be51fb67";
  console.log("Checking deposit tx:", depositTx);
  
  const receipt = await provider.getTransactionReceipt(depositTx);
  console.log("Status:", receipt.status);
  console.log("Gas used:", receipt.gasUsed.toString());
  console.log("Logs:", receipt.logs.length);
  
  for (const log of receipt.logs) {
    console.log("Log:", log.address, log.topics, log.data);
  }
  
  // Check the transfer tx
  const transferTx = "0x90f0d0fe0b47c3dfb95640583650a73225670772ccabfb8c5b976d0ba9b23706";
  console.log("\nChecking transfer tx:", transferTx);
  
  const receipt2 = await provider.getTransactionReceipt(transferTx);
  console.log("Status:", receipt2.status);
  console.log("Gas used:", receipt2.gasUsed.toString());
  console.log("Logs:", receipt2.logs.length);
  
  for (const log of receipt2.logs) {
    console.log("Log:", log.address, log.topics, log.data);
  }
}

main().catch(e => { console.error(e); process.exit(1); });