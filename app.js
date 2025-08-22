// Basic Data & DOM Handles

const COINS = [
    { id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
    { id: "ethereum", symbol: "ETH", name: "Ethereum" },
    { id: "solana", symbol: "SOL", name: "Solana" },
    { id: "binancecoin", symbol: "BNB", name: "BNB" },
    { id: "ripple", symbol: "XRP", name: "Ripple" },
    { id: "cardano", symbol: "ADA", name: "Cardano" },
    { id: "dogecoin", symbol: "DOGE", name: "Dogecoin" },
    { id: "tron", symbol: "TRX", name: "TRON" },
    { id: "polygon", symbol: "MATIC", name: "Polygon" },
    { id: "litecoin", symbol: "LTC", name: "Litecoin" },
];

const currencySelect = document.getElementById("currency");
const intervalSelect = document.getElementById("interval");
const refreshBtn = document.getElementById("refreshBtn");
const coinPicker = document.getElementById("coinPicker");
const tableBody = document.getElementById("tableBody");
const statusEl = document.getElementById("status");
const updatedAtEl = document.getElementById("updatedAt");

// Keep track of which coins are checked

let selectedCoinIds = new Set(["bitcoin", "ethereum", "solana"]); // Fixed "solona" to "solana"
let timer = null; // for auto-refresh

// Utilities

const currencySymbols = { usd: "$", ngn: "₦" };

function formatNumber(num) {
    if (num == null || Number.isNaN(num)) return "-";

    // Format with commas and up to 2 decimals
    return Number(num).toLocaleString(undefined, { maximumFractionDigits: 2})
}

function setStatus(text, kind = "") {
    statusEl.textContent = text;
    statusEl.className = `status ${kind}`;
}

function setUpdatedAt(date = new Date()) {
    updatedAtEl.textContent = `Last updated: ${date.toLocaleTimeString()}`;
}

// UI: Build coin checkboxes

function renderCoinPicker() {
    coinPicker.innerHTML = "";
    COINS.forEach((coin) => {
        const id = `coin-${coin.id}`;
        const wrapper = document.createElement("label");
        wrapper.className = "coin-pill";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.id = id;
        checkbox.value = coin.id;
        checkbox.checked = selectedCoinIds.has(coin.id);
        checkbox.addEventListener("change", () => {
         if (checkbox.checked) selectedCoinIds.add(coin.id);
         else selectedCoinIds.delete(coin.id);
        fetchAndRender();  
    });


       const span = document.createElement("span");
       span.textContent = `${coin.symbol}`;

       wrapper.appendChild(checkbox);
       wrapper.appendChild(span);
       coinPicker.appendChild(wrapper);
    });
}

// Fetch prices from CoinGecko
async function fetchPrices({ ids, vsCurrency }) {
    if(!ids.length) return {};
    const idParam = ids.join(",");
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
        idParam
    )}&vs_currencies=${encodeURIComponent(
        vsCurrency
    )}&include_24hr_change=true`;

    try {
        const res = await fetch(url, {
            headers: { "accept": "application/json" },
        });

        if (!res.ok) {
            throw new Error(`API error: ${res.status} ${res.statusText}`);
        }
        
        const data = await res.json();
        
        // Check if we got a valid response with data
        if (Object.keys(data).length === 0) {
            throw new Error("No data returned from API");
        }
        
        return data;
    } catch (err) {
        console.error("Fetch error:", err);
        throw new Error("Failed to fetch data from CoinGecko API");
    }
}

// Render table rows

function renderTable(data, vsCurrency) {
    const rows = [];
    const symbol = currencySymbols[vsCurrency] || "";

    COINS.forEach((coin) => {
        if (!selectedCoinIds.has(coin.id)) return;  // skip unselected

        const d = data[coin.id] || {};
        const price = d[vsCurrency];
        const change = d[`${vsCurrency}_24h_change`];

        const changeClass = change >= 0 ? "up" : "down";
        const changeText = change == null ? "-" : `${change.toFixed(2)}%`;


        rows.push(`
            <tr>
            <td><strong>${coin.name}</strong> <span class="muted">${coin.symbol}</span></td>
            <td>${symbol}${formatNumber(price)}</td>
            <td><span class="badge ${changeClass}">${changeText}</span></td>
            </tr>
            `);
    });

    tableBody.innerHTML = rows.join("");
}


// === Orchestrated Fetch -> Render -> Status ===

// Prevent overlapping requests
let fetching = false;

// Core orchestration
async function fetchAndRender() {
  if (fetching) return; // don't overlap
  fetching = true;
  try {
    setStatus("Loading…", "loading");

    const vsCurrency = currencySelect.value;
    const ids = Array.from(selectedCoinIds);

    // 1. Fetch
    const data = await fetchPrices({ ids, vsCurrency });

    // 2. Render
    renderTable(data, vsCurrency);

    // 3. Status
    setUpdatedAt(new Date());
    setStatus(""); // clear message
  } catch (err) {
    console.error(err);
    setStatus(err.message || "Something went wrong", "error");
  } finally {
    fetching = false;
  }
}

// Auto-refresh handling
function applyInterval({ runNow = false } = {}) {
  const ms = Number(intervalSelect.value);

  // Clear any existing interval first
  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  // Recreate interval if turned on
  if (ms > 0) {
    timer = setInterval(() => {
      if (!fetching) fetchAndRender();
    }, ms);
  }

  // Optionally run immediately
  if (runNow && !fetching) fetchAndRender();
}

// Init sequence
function init() {
  renderCoinPicker();
  applyInterval({ runNow: true }); // triggers first fetch immediately
}

// Event listeners
currencySelect.addEventListener("change", () => fetchAndRender());
intervalSelect.addEventListener("change", () => applyInterval({ runNow: true }));
refreshBtn.addEventListener("click", () => fetchAndRender());

// Start app
init();