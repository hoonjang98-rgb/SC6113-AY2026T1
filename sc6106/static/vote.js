(() => {
  'use strict';
  const E = window.ethers;
  const C = window.SC6106;
  const $ = id => document.getElementById(id);
  const wallet = window.ethereum;
  const setup = $('deploy-vote');
  const form = $('create-vote');
  const connect = $('vote-connect');
  const select = $('poll-select');
  const older = $('older-polls');
  const results = $('vote-results');
  const pageSize = 12n;
  const explorer = 'https://sepolia.etherscan.io/tx/';
  let config, artifact, context, busy = false, walletChanged = false, refreshPending = false;
  let oldest = 0n;

  function showStatus(message, kind = '', hash) {
    const status = $('status');
    status.hidden = !message;
    status.textContent = message;
    status.className = `status ${kind}`;
    if (!hash) return;
    const link = document.createElement('a');
    link.href = explorer + hash;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'View on Sepolia Etherscan';
    status.append(link);
  }

  async function run(action) {
    if (busy) return;
    busy = true;
    showStatus('');
    setControls();
    try {
      await action();
    } catch (error) {
      showStatus(C.errorMessage(error), 'error');
    } finally {
      busy = false;
      setControls();
      if (refreshPending) {
        refreshPending = false;
        run(() => loadWallet(false));
      }
    }
  }

  function setControls() {
    if (setup) {
      setup.disabled = busy || !config || !!config.address || !$('vote-deployment-result').hidden;
      return;
    }
    connect.disabled = busy;
    select.disabled = busy;
    older.disabled = busy;
    form.querySelector('button').disabled = busy || !config?.address;
    for (const button of $('poll-options').querySelectorAll('button')) {
      button.disabled = busy || !$('already-voted').hidden;
    }
  }

  async function loadJson(path) {
    const response = await fetch(path, {cache: 'no-store'});
    if (!response.ok) throw new C.AppError('Simple Vote configuration is unavailable. Please reload.');
    return response.json();
  }

  async function getWallet(prompt) {
    if (!wallet?.request) throw new C.AppError('Open this page in a browser with an Ethereum wallet, such as MetaMask.');
    const accounts = await wallet.request({method: prompt ? 'eth_requestAccounts' : 'eth_accounts'});
    if (!accounts.length) return null;
    C.assertChain(await wallet.request({method: 'eth_chainId'}));
    return {address: C.walletAddress(accounts[0]), provider: new E.BrowserProvider(wallet, 'any')};
  }

  async function verifyCode(provider, address, blockTag = 'latest') {
    const code = await provider.getCode(address, blockTag);
    if (code === '0x' || E.keccak256(code) !== artifact.runtimeCodeHash) {
      throw new C.AppError('The Simple Vote contract could not be verified on Sepolia.');
    }
  }

  async function loadWallet(prompt) {
    context = null;
    results.hidden = true;
    connect.hidden = false;
    $('vote-loading').hidden = false;
    $('vote-loading').textContent = 'Connect your wallet to load votes.';
    if (!prompt && !wallet?.request) return;
    const connected = await getWallet(prompt);
    if (!connected) return;
    const address = C.walletAddress(config.address);
    await verifyCode(connected.provider, address);
    context = {...connected, contract: new E.Contract(address, artifact.abi, connected.provider)};
    await loadPolls();
    connect.hidden = true;
    $('vote-loading').hidden = true;
    results.hidden = false;
  }

  async function appendPolls(end, stop, blockTag) {
    const ids = [];
    for (let i = end; i > stop; i--) ids.push(i - 1n);
    const topics = await Promise.all(ids.map(id => context.contract.pollTopic(id, {blockTag})));
    const options = ids.map((id, i) => new Option(`#${id} ${topics[i]}`, String(id)));
    const present = new Set(Array.from(select.options, option => option.value));
    select.append(...options.filter(option => !present.has(option.value)));
    oldest = stop;
    older.hidden = oldest === 0n;
  }

  async function loadPolls(preferred, blockTag = 'latest') {
    const count = await context.contract.pollCount({blockTag});
    select.replaceChildren();
    await appendPolls(count, count > pageSize ? count - pageSize : 0n, blockTag);
    if (preferred !== undefined && preferred < oldest) {
      const topic = await context.contract.pollTopic(preferred, {blockTag});
      select.append(new Option(`#${preferred} ${topic}`, String(preferred)));
    }
    if (preferred !== undefined) select.value = String(preferred);
    await renderPoll(blockTag);
  }

  async function renderPoll(blockTag = 'latest') {
    const id = BigInt(select.value);
    const [labels, counts, voted] = await context.contract.results(id, context.address, {blockTag});
    const total = counts.reduce((sum, count) => sum + count, 0n);
    $('poll-topic').textContent = select.selectedOptions[0].textContent.replace(/^#\d+ /, '');
    $('vote-total').textContent = `Total votes: ${total}`;
    $('already-voted').hidden = !voted;
    const items = labels.map((label, i) => {
      const item = document.createElement('li');
      const tally = document.createElement('div');
      tally.className = 'vote-tally';
      const name = document.createElement('span');
      const count = document.createElement('span');
      name.textContent = label;
      const share = total ? (counts[i] * 100n + total / 2n) / total : 0n;
      count.textContent = `${counts[i]} (${share}%)`;
      tally.append(name, count);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Vote';
      button.setAttribute('aria-label', `Vote for ${label}`);
      button.addEventListener('click', () => write(() => castVote(id, i, label)));
      item.append(tally, button);
      return item;
    });
    $('poll-options').replaceChildren(...items);
  }

  async function send(connected, request, message) {
    const signer = await connected.provider.getSigner(connected.address);
    C.assertChain(await wallet.request({method: 'eth_chainId'}));
    const accounts = await wallet.request({method: 'eth_accounts'});
    C.assertSameAccount(accounts[0], connected.address);
    if (walletChanged) throw new C.AppError('Wallet account or network changed. Please try again.');
    showStatus(message);
    const transaction = await signer.sendTransaction({...request, chainId: C.CHAIN_ID});
    showStatus('Transaction submitted. Waiting for confirmation…', '', transaction.hash);
    let receipt;
    try {
      receipt = await transaction.wait();
    } catch (error) {
      if (error.code !== 'TRANSACTION_REPLACED' || error.reason !== 'repriced') throw error;
      receipt = error.receipt;
    }
    if (receipt?.status !== 1) throw new C.AppError('The transaction did not succeed. Check it in your wallet.');
    return receipt;
  }

  async function castVote(id, index, label) {
    const active = context;
    const request = await active.contract.vote.populateTransaction(id, index);
    const receipt = await send(active, request, `Confirm your vote for ${label} in your wallet.`);
    showStatus('Vote confirmed on Sepolia.', 'success', receipt.hash);
    if (!walletChanged) await updateResults(receipt, () => renderPoll(receipt.blockNumber));
  }

  async function createPoll() {
    const topic = $('vote-topic').value.trim();
    const options = $('vote-options').value.split(',').map(option => option.trim());
    const bytes = value => new TextEncoder().encode(value).length;
    if (!topic || bytes(topic) > 160) throw new C.AppError('Enter a vote topic of up to 160 UTF-8 bytes.');
    if (options.length < 2 || options.length > 8 || options.some(option => !option || bytes(option) > 80)) {
      throw new C.AppError('Enter 2 to 8 non-empty options of up to 80 UTF-8 bytes each, separated by commas.');
    }
    if (new Set(options.map(option => option.toLowerCase())).size !== options.length) {
      throw new C.AppError('Enter different options.');
    }
    if (!context) {
      await loadWallet(true);
      walletChanged = false;
    }
    if (!context) return;
    const active = context;
    const request = await active.contract.createPoll.populateTransaction(topic, options);
    const receipt = await send(active, request, 'Confirm the new poll in your wallet. The topic and options will be public on Sepolia.');
    form.reset();
    showStatus('Poll created on Sepolia.', 'success', receipt.hash);
    if (!walletChanged) await updateResults(receipt, async () => {
      const event = receipt.logs
        .filter(log => log.address.toLowerCase() === active.contract.target.toLowerCase())
        .map(log => active.contract.interface.parseLog(log))
        .find(log => log?.name === 'PollCreated');
      await loadPolls(event?.args.pollId, receipt.blockNumber);
    });
  }

  async function updateResults(receipt, refresh) {
    try {
      await refresh();
    } catch {
      showStatus('Transaction confirmed. Reload this page to refresh the results.', 'success', receipt.hash);
    }
  }

  async function deploy() {
    if (config.address) return;
    const connected = await getWallet(true);
    if (!connected) return;
    const factory = new E.ContractFactory(artifact.abi, artifact.bytecode);
    const request = await factory.getDeployTransaction();
    const receipt = await send(connected, request, 'Confirm deployment in your wallet. Only Sepolia test ETH gas is required.');
    await verifyCode(connected.provider, receipt.contractAddress, receipt.blockNumber);
    const output = $('vote-deployment-result');
    output.textContent = JSON.stringify({
      chainId: Number(C.CHAIN_ID),
      address: receipt.contractAddress,
      transactionHash: receipt.hash
    }, null, 2);
    output.hidden = false;
    showStatus('Contract deployed and verified. Save the transaction hash to configure the shared site.', 'success', receipt.hash);
  }

  function handleWalletChange() {
    walletChanged = true;
    if (!form || !config?.address) return;
    if (busy) {
      refreshPending = true;
      return;
    }
    run(() => loadWallet(false));
  }

  async function initialize() {
    [config, artifact] = await Promise.all([
      loadJson('/static/vote-deployment.json'),
      loadJson('/static/contracts/SimpleVote.json')
    ]);
    C.assertChain(config.chainId);
    if (setup) {
      if (config.address) showStatus('Simple Vote is already configured.', 'success');
      return;
    }
    if (!config.address) {
      $('vote-loading').textContent = 'The Simple Vote contract is awaiting Sepolia deployment.';
      $('vote-setup-link').hidden = false;
      return;
    }
    wallet?.on?.('accountsChanged', handleWalletChange);
    wallet?.on?.('chainChanged', handleWalletChange);
    await loadWallet(false);
  }

  function write(action) {
    return run(() => {
      walletChanged = false;
      return action();
    });
  }

  setup?.addEventListener('click', () => write(deploy));
  connect?.addEventListener('click', () => run(() => loadWallet(true)));
  select?.addEventListener('change', () => run(async () => {
    try {
      await renderPoll();
    } catch (error) {
      $('poll-topic').textContent = '';
      $('poll-options').replaceChildren();
      $('vote-total').textContent = '';
      $('already-voted').hidden = true;
      throw error;
    }
  }));
  older?.addEventListener('click', () => run(() => appendPolls(oldest, oldest > pageSize ? oldest - pageSize : 0n, 'latest')));
  form?.addEventListener('submit', event => {
    event.preventDefault();
    if (config?.address) write(createPoll);
  });
  run(async () => {
    try {
      await initialize();
    } catch (error) {
      if (form && !config?.address) $('vote-loading').textContent = 'Unable to load votes.';
      throw error;
    }
  });
})();
