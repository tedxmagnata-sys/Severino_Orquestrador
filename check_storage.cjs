const { ethers } = require("ethers");

async function main() {
  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  
  const vaultAddr = "0x17CcB86BcAd08dB4BBB13827b609e8bd632F89b5";
  
  // Check storage slots for cooldown/lastSwapTime
  // Common slots: 0, 1, 2, 3, 4, 5, 10, 20, 30, 50, 100
  for (let slot = 0; slot < 20; slot++) {
    const result = await provider.getStorage(vaultAddr, slot);
    if (result !== "0x0000000000000000000000000000000000000000000000000000000000000000") {
      console.log(`Slot ${slot}: ${result}`);
    }
  }
  
  // Check larger slots
  for (const slot of [20, 30, 40, 50, 100, 200, 500, 1000]) {
    const result = await provider.getStorage(vaultAddr, slot);
    if (result !== "0x0000000000000000000000000000000000000000000000000000000000000000") {
      console.log(`Slot ${slot}: ${result}`);
    }
  }
}

main().catch(e => { console.error(e); process.exit(1); });