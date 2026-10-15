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
  
  // Get balances exactly like auto-dca
  const usdcAbi = new ethers.Interface(["function balanceOf(address) view returns (uint256)"]);
  const vaultBalCalldata = usdcAbi.encodeFunctionData("balanceOf", [vaultAddr]);
  const vaultBalResult = await provider.call({ to: usdcAddr, data: vaultBalCalldata });
  const vaultBal = ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], vaultBalResult)[0];
  console.log("Vault USDC (balanceOf):", ethers.formatUnits(vaultBal, 6));
  
  // Get BTC price from CoinGecko like auto-dca
  const https = require("https");
  let precoBTC = 0;
  try {
    const j = await new Promise((resolve, reject) => {
      https.get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd', (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => resolve(JSON.parse(data)));
      }).on('error', reject);
    });
    if (j && j.bitcoin && j.bitcoin.usd) precoBTC = j.bitcoin.usd;
  } catch(e) {
    console.log("CoinGecko failed:", e.message);
  }
  if (!precoBTC) {
    try {
      const j = await new Promise((resolve, reject) => {
        https.get('https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=2', (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => resolve(JSON.parse(data)));
        }).on('error', reject);
      });
      if (Array.isArray(j) && j.length) precoBTC = parseFloat(j[j.length-1][4]);
    } catch(e) {
      console.log("Binance failed:", e.message);
    }
  }
  console.log("BTC price:", precoBTC);
  
  if (!precoBTC || vaultBal === 0n) {
    console.log("No price or no balance");
    return;
  }
  
  const amountSwap = Number(ethers.formatUnits(vaultBal, 6));
  const minOut = ethers.parseUnits(((amountSwap / precoBTC) * 0.99).toFixed(8), 8);
  console.log("Amount:", amountSwap, "USDC");
  console.log("MinOut:", ethers.formatUnits(minOut, 8), "cbBTC");
  
  // Use exact same contract setup as auto-dca
  const vault = new ethers.Contract(vaultAddr, [
    "function executeDCA(uint256,uint160) external",
    "function withdraw() external"
  ], wallet);
  
  console.log("Executing DCA with deadline=0...");
  const tx = await vault.executeDCA(minOut, 0, { gasLimit: 500000 });
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("executeDCA confirmed:", receipt.hash);
  
  // Withdraw
  console.log("Withdrawing...");
  const tx2 = await vault.withdraw({ gasLimit: 300000 });
  console.log("Withdraw tx sent:", tx2.hash);
  const receipt2 = await tx2.wait();
  console.log("Withdraw confirmed:", receipt2.hash);
  
  // Final cbBTC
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
  console.log("Final cbBTC:", ethers.formatUnits(bal, dec));
}

main().catch(e => { console.error(e); process.exit(1); });