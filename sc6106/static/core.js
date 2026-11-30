(function(root) {
  'use strict';
  const E = typeof module === 'object' && module.exports ? require('ethers') : root.ethers;
  const CHAIN_ID = 11155111n;
  class AppError extends Error {}
  function walletAddress(value) {
    let address;
    try { address = E.getAddress(String(value).trim()); } catch { throw new AppError('Enter a valid wallet address.'); }
    if (address === E.ZeroAddress) throw new AppError('The zero address cannot own stored ETH.');
    return address;
  }
  function amountWei(value) {
    const text = String(value).trim();
    if (text.length > 80) throw new AppError('The amount is too large.');
    if (!/^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,18})?$/.test(text)) throw new AppError('Enter an ETH amount with up to 18 decimal places.');
    let result;
    try { result = E.parseEther(text); } catch { throw new AppError('The amount is too large.'); }
    if (result <= 0n || result > E.MaxUint256) throw new AppError('Enter an ETH amount greater than zero and within range.');
    return result;
  }
  function errorMessage(error) {
    const code = error?.code ?? error?.info?.error?.code;
    if (code === 4001 || code === 'ACTION_REJECTED') return 'Request cancelled in your wallet.';
    if (code === -32002) return 'A wallet request is already open. Check your wallet.';
    if (code === 'INSUFFICIENT_FUNDS') return 'Your wallet needs enough Sepolia ETH for the amount and gas fee.';
    if (error instanceof AppError) return error.message;
    return 'The request failed. Please try again or check your wallet for details.';
  }
  function assertChain(chain) {
    if (BigInt(chain) !== CHAIN_ID) throw new AppError('Switch your wallet to Ethereum Sepolia (chain ID 11155111), then try again.');
  }
  function assertSameAccount(actual, expected) {
    if (!actual || actual.toLowerCase() !== expected.toLowerCase()) throw new AppError('Wallet account changed. Review the details and try again.');
  }
  function ensureVault(address, bytecode, expectedHash) {
    walletAddress(address);
    if (!bytecode || bytecode === '0x' || E.keccak256(bytecode) !== expectedHash) throw new AppError('The Store contract could not be verified on Sepolia. No transaction was sent.');
  }
  const api = {CHAIN_ID,AppError,walletAddress,amountWei,errorMessage,assertChain,assertSameAccount,ensureVault};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SC6106 = api;
})(typeof window === 'object' ? window : globalThis);
