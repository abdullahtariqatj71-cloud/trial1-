const priceInput = document.getElementById("priceInput");
const csvInput = document.getElementById("csvInput");
const analyzeBtn = document.getElementById("analyzeBtn");
const resetBtn = document.getElementById("resetBtn");
const signalsContainer = document.getElementById("signals");

let chartInstance;

const SHORT_WINDOW = 5;
const LONG_WINDOW = 12;

const parsePrices = (text) =>
  text
    .split(/\s+/)
    .map((value) => Number.parseFloat(value))
    .filter((value) => !Number.isNaN(value));

const movingAverage = (data, window) =>
  data.map((_, index) => {
    if (index + 1 < window) {
      return null;
    }
    const slice = data.slice(index + 1 - window, index + 1);
    const sum = slice.reduce((acc, value) => acc + value, 0);
    return sum / window;
  });

const computeSignals = (data, shortMA, longMA) => {
  const signals = [];
  for (let i = 1; i < data.length; i += 1) {
    if (shortMA[i] === null || longMA[i] === null) {
      continue;
    }

    const prevSpread = shortMA[i - 1] - longMA[i - 1];
    const currentSpread = shortMA[i] - longMA[i];

    if (prevSpread <= 0 && currentSpread > 0) {
      signals.push({ type: "Buy", index: i, price: data[i] });
    }

    if (prevSpread >= 0 && currentSpread < 0) {
      signals.push({ type: "Sell", index: i, price: data[i] });
    }
  }
  return signals;
};

const renderSignals = (signals) => {
  signalsContainer.innerHTML = "";
  if (!signals.length) {
    signalsContainer.innerHTML =
      "<p class=\"hint\">No crossover signals detected. Add more data for analysis.</p>";
    return;
  }

  signals.forEach((signal) => {
    const item = document.createElement("div");
    item.className = `signal ${signal.type.toLowerCase()}`;
    item.innerHTML = `
      <strong>${signal.type} point</strong>
      <span>Index ${signal.index + 1} · $${signal.price.toFixed(2)}</span>
    `;
    signalsContainer.appendChild(item);
  });
};

const buildChart = (labels, prices, shortMA, longMA, signals) => {
  const signalPoints = prices.map((price, index) => {
    const hit = signals.find((signal) => signal.index === index);
    return hit ? price : null;
  });

  if (chartInstance) {
    chartInstance.destroy();
  }

  const ctx = document.getElementById("ethChart");
  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "ETH Price",
          data: prices,
          borderColor: "#6ee7ff",
          backgroundColor: "rgba(110, 231, 255, 0.15)",
          tension: 0.3,
        },
        {
          label: `Short MA (${SHORT_WINDOW})`,
          data: shortMA,
          borderColor: "#9dff9f",
          tension: 0.3,
        },
        {
          label: `Long MA (${LONG_WINDOW})`,
          data: longMA,
          borderColor: "#ff8f8f",
          tension: 0.3,
        },
        {
          label: "Signals",
          data: signalPoints,
          borderColor: "#f5f5f5",
          pointRadius: 6,
          pointBackgroundColor: "#f5f5f5",
          showLine: false,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          labels: {
            color: "#e6edf3",
          },
        },
        tooltip: {
          mode: "index",
          intersect: false,
        },
      },
      scales: {
        x: {
          ticks: {
            color: "#9aa6b2",
          },
          grid: {
            color: "rgba(255, 255, 255, 0.05)",
          },
        },
        y: {
          ticks: {
            color: "#9aa6b2",
          },
          grid: {
            color: "rgba(255, 255, 255, 0.05)",
          },
        },
      },
    },
  });
};

const analyzeData = (prices) => {
  if (!prices.length) {
    renderSignals([]);
    return;
  }

  const labels = prices.map((_, index) => `T${index + 1}`);
  const shortMA = movingAverage(prices, SHORT_WINDOW);
  const longMA = movingAverage(prices, LONG_WINDOW);
  const signals = computeSignals(prices, shortMA, longMA);

  buildChart(labels, prices, shortMA, longMA, signals);
  renderSignals(signals);
};

const parseCsv = async (file) => {
  const text = await file.text();
  const [headerLine, ...rows] = text.trim().split(/\r?\n/);
  const headers = headerLine.split(",").map((value) => value.trim().toLowerCase());
  const priceIndex = headers.indexOf("price");
  if (priceIndex === -1) {
    return [];
  }
  return rows
    .map((row) => row.split(","))
    .map((values) => Number.parseFloat(values[priceIndex]))
    .filter((value) => !Number.isNaN(value));
};

analyzeBtn.addEventListener("click", () => {
  const prices = parsePrices(priceInput.value);
  analyzeData(prices);
});

resetBtn.addEventListener("click", () => {
  priceInput.value = "";
  csvInput.value = "";
  signalsContainer.innerHTML = "";
  if (chartInstance) {
    chartInstance.destroy();
  }
});

csvInput.addEventListener("change", async (event) => {
  const [file] = event.target.files;
  if (!file) {
    return;
  }
  const prices = await parseCsv(file);
  priceInput.value = prices.join("\n");
  analyzeData(prices);
});
