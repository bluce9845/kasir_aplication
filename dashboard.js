// ==========================================
//   DASHBOARD FUNCTIONS - MULTI-CHART SYSTEM
//   ==========================================

let dashboardData = {
  sales: [],
  products: [],
  customers: [],
};

// Chart configuration
let chartConfig = {
  type: "area",
  animationProgress: 0,
  isAnimating: false,
};

// ==========================================
//   LOAD DASHBOARD DATA
//   ==========================================
async function loadDashboardData() {
  try {
    await Promise.all([
      loadDashboardStats(),
      loadRecentTransactions(),
      loadSalesChart(),
    ]);
  } catch (error) {
    console.error("Error loading dashboard:", error);
  }
}

// ==========================================
// LOAD STATS
//   ==========================================
async function loadDashboardStats() {
  try {
    // Get today's sales
    const salesResponse = await fetch(`${API_URL}?action=get_sales`);
    const salesResult = await salesResponse.json();

    if (salesResult.status === 200) {
      const today = new Date().toISOString().split("T")[0];
      const todaySales = salesResult.data.filter((sale) => {
        const saleDate = new Date(sale.tanggal_penjualan)
          .toISOString()
          .split("T")[0];
        return saleDate === today && sale.status === "selesai";
      });

      const todayRevenue = todaySales.reduce(
        (sum, sale) => sum + parseFloat(sale.total_harga),
        0
      );
      const transactionCount = todaySales.length;

      document.getElementById("revenueToday").textContent =
        "Rp " + formatNumber(todayRevenue);
      document.getElementById("transactionCount").textContent =
        transactionCount;
    }

    // Get products count
    const productsResponse = await fetch(`${API_URL}?action=get_all_products`);
    const productsResult = await productsResponse.json();

    if (productsResult.status === 200) {
      document.getElementById("productCount").textContent =
        productsResult.data.length;
    }

    // Get customers count
    const customersResponse = await fetch(`${API_URL}?action=get_customers`);
    const customersResult = await customersResponse.json();

    if (customersResult.status === 200) {
      document.getElementById("customerCount").textContent =
        customersResult.data.length;
    }
  } catch (error) {
    console.error("Error loading stats:", error);
  }
}

// ==========================================
// LOAD RECENT TRANSACTIONS
//   ==========================================
async function loadRecentTransactions() {
  try {
    const response = await fetch(`${API_URL}?action=get_sales`);
    const result = await response.json();

    if (result.status === 200) {
      const today = new Date().toISOString().split("T")[0];
      const todayTransactions = result.data
        .filter((sale) => {
          const saleDate = new Date(sale.tanggal_penjualan)
            .toISOString()
            .split("T")[0];
          return saleDate === today;
        })
        .slice(0, 5); // Get last 5 transactions

      renderRecentTransactions(todayTransactions);
    }
  } catch (error) {
    console.error("Error loading recent transactions:", error);
  }
}

function renderRecentTransactions(transactions) {
  const container = document.getElementById("recentTransactionsList");

  if (!transactions || transactions.length === 0) {
    container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="bi bi-graph-up"></i></div>
                <p class="empty-text">Belum ada transaksi hari ini</p>
            </div>
        `;
    return;
  }

  container.innerHTML = transactions
    .map(
      (sale) => `
        <div class="transaction-item">
            <div class="transaction-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M19 14V6c0-1.1-.9-2-2-2H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zm-9-1c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm13-6v11c0 1.1-.9 2-2 2H4v-2h17V7h2z" fill="currentColor"/>
                </svg>
            </div>
            <div class="transaction-details">
                <div class="transaction-header">
                    <span class="transaction-id">#${sale.id_penjualan}</span>
                    <span class="transaction-time">${formatTime(
                      sale.tanggal_penjualan
                    )}</span>
                </div>
                <div class="transaction-customer">${
                  sale.nama_pelanggan || "Pelanggan Umum"
                }</div>
                <div class="transaction-amount">Rp ${formatNumber(
                  sale.total_harga
                )}</div>
            </div>
            <button class="transaction-action" onclick="printReceipt(${
              sale.id_penjualan
            })" title="Cetak Nota">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z" fill="currentColor"/>
                </svg>
            </button>
        </div>
    `
    )
    .join("");
}

// Update time and date display
function updateDateTime() {
  const now = new Date();
  const dateElement = document.getElementById("currentDate");
  const timeElement = document.getElementById("currentTime");

  if (dateElement) {
    dateElement.textContent = now.toLocaleDateString("id-ID", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  if (timeElement) {
    timeElement.textContent = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }
}

// Start clock
setInterval(updateDateTime, 1000);
updateDateTime();

// ==========================================
//  MULTI-TYPE CHART SYSTEM
//   ==========================================
async function loadSalesChart() {
  try {
    const response = await fetch(`${API_URL}?action=get_sales`);
    const result = await response.json();

    if (result.status === 200) {
      const salesData = result.data;

      // Get last 7 days
      const last7Days = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        last7Days.push(date.toISOString().split("T")[0]);
      }

      // Calculate daily sales
      const dailySales = last7Days.map((date) => {
        const daySales = salesData.filter((sale) => {
          const saleDate = new Date(sale.tanggal_penjualan)
            .toISOString()
            .split("T")[0];
          return saleDate === date && sale.status === "selesai";
        });

        return daySales.reduce(
          (sum, sale) => sum + parseFloat(sale.total_harga),
          0
        );
      });

      // Setup chart type selector
      setupChartTypeSelector();

      // Render chart with current type
      renderChart(last7Days, dailySales);
    }
  } catch (error) {
    console.error("Error loading chart:", error);
  }
}

function setupChartTypeSelector() {
  const chartTypeSelector = document.getElementById("chartType");

  if (chartTypeSelector) {
    chartTypeSelector.addEventListener("change", function () {
      chartConfig.type = this.value;

      // Reload chart data with new type
      loadSalesChart();
    });
  }
}

function renderChart(labels, data) {
  const canvas = document.getElementById("salesChart");
  const ctx = canvas.getContext("2d");

  // Set canvas size for high DPI displays
  const dpr = window.devicePixelRatio || 1;
  const container = canvas.parentElement;
  const rect = container.getBoundingClientRect();

  canvas.width = rect.width * dpr;
  canvas.height = 350 * dpr;
  canvas.style.width = rect.width + "px";
  canvas.style.height = "350px";

  ctx.scale(dpr, dpr);

  const width = rect.width;
  const height = 350;
  const padding = { top: 40, right: 40, bottom: 60, left: 60 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  // Clear canvas
  ctx.clearRect(0, 0, width, height);

  // Calculate max value for scaling
  const maxValue = Math.max(...data, 1);
  const scale = chartHeight / maxValue;

  // Draw background elements
  drawGrid(ctx, padding, chartWidth, chartHeight, maxValue);
  drawAxes(ctx, padding, chartWidth, chartHeight);

  // Render chart based on type
  switch (chartConfig.type) {
    case "area":
      drawAreaChart(
        ctx,
        padding,
        chartWidth,
        chartHeight,
        data,
        scale,
        maxValue
      );
      drawLineChart(ctx, padding, chartWidth, chartHeight, data, scale);
      break;
    case "line":
      drawLineChart(ctx, padding, chartWidth, chartHeight, data, scale);
      break;
    case "bar":
      drawBarChart(
        ctx,
        padding,
        chartWidth,
        chartHeight,
        data,
        scale,
        maxValue
      );
      break;
    case "mixed":
      drawMixedChart(
        ctx,
        padding,
        chartWidth,
        chartHeight,
        data,
        scale,
        maxValue
      );
      break;
    case "smooth":
      drawSmoothChart(
        ctx,
        padding,
        chartWidth,
        chartHeight,
        data,
        scale,
        maxValue
      );
      break;
    case "stepped":
      drawSteppedChart(ctx, padding, chartWidth, chartHeight, data, scale);
      break;
    default:
      drawAreaChart(
        ctx,
        padding,
        chartWidth,
        chartHeight,
        data,
        scale,
        maxValue
      );
      drawLineChart(ctx, padding, chartWidth, chartHeight, data, scale);
  }

  // Draw data points for line-based charts
  if (
    ["area", "line", "mixed", "smooth", "stepped"].includes(chartConfig.type)
  ) {
    drawDataPoints(ctx, padding, chartWidth, chartHeight, data, scale);
  }

  // Draw labels
  drawLabels(ctx, padding, chartWidth, chartHeight, labels, data, maxValue);

  // Draw legend
  drawLegend(ctx, width, height);

  // Add animation class
  canvas.classList.add("chart-animate");
  setTimeout(() => canvas.classList.remove("chart-animate"), 800);
}

// ==========================================
//CHART RENDERING FUNCTIONS
//  ==========================================

function drawGrid(ctx, padding, chartWidth, chartHeight, maxValue) {
  ctx.strokeStyle = "rgba(0, 0, 0, 0.05)";
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);

  // Horizontal grid lines
  for (let i = 0; i <= 5; i++) {
    const y = padding.top + (chartHeight / 5) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + chartWidth, y);
    ctx.stroke();
  }

  ctx.setLineDash([]);
}

function drawAxes(ctx, padding, chartWidth, chartHeight) {
  ctx.strokeStyle = "#e0e0e0";
  ctx.lineWidth = 2;

  // Y-axis
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + chartHeight);
  ctx.stroke();

  // X-axis
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top + chartHeight);
  ctx.lineTo(padding.left + chartWidth, padding.top + chartHeight);
  ctx.stroke();
}

function drawAreaChart(
  ctx,
  padding,
  chartWidth,
  chartHeight,
  data,
  scale,
  maxValue
) {
  const stepX = chartWidth / (data.length - 1);

  // Create gradient
  const gradient = ctx.createLinearGradient(
    0,
    padding.top,
    0,
    padding.top + chartHeight
  );
  gradient.addColorStop(0, "rgba(52, 152, 219, 0.3)");
  gradient.addColorStop(0.5, "rgba(52, 152, 219, 0.1)");
  gradient.addColorStop(1, "rgba(52, 152, 219, 0.01)");

  // Draw area
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top + chartHeight);

  data.forEach((value, index) => {
    const x = padding.left + index * stepX;
    const y = padding.top + chartHeight - value * scale;

    if (index === 0) {
      ctx.lineTo(x, y);
    } else {
      // Smooth curve
      const prevX = padding.left + (index - 1) * stepX;
      const prevY = padding.top + chartHeight - data[index - 1] * scale;
      const cpX = (prevX + x) / 2;

      ctx.quadraticCurveTo(prevX, prevY, cpX, (prevY + y) / 2);
      ctx.quadraticCurveTo(x, y, x, y);
    }
  });

  ctx.lineTo(padding.left + chartWidth, padding.top + chartHeight);
  ctx.closePath();
  ctx.fill();
}

function drawLineChart(ctx, padding, chartWidth, chartHeight, data, scale) {
  const stepX = chartWidth / (data.length - 1);

  // Create gradient for line
  const gradient = ctx.createLinearGradient(
    padding.left,
    0,
    padding.left + chartWidth,
    0
  );
  gradient.addColorStop(0, "#3498db");
  gradient.addColorStop(0.5, "#2980b9");
  gradient.addColorStop(1, "#3498db");

  ctx.strokeStyle = gradient;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Draw line
  ctx.beginPath();
  data.forEach((value, index) => {
    const x = padding.left + index * stepX;
    const y = padding.top + chartHeight - value * scale;

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();
}

function drawBarChart(
  ctx,
  padding,
  chartWidth,
  chartHeight,
  data,
  scale,
  maxValue
) {
  const stepX = chartWidth / data.length;
  const barWidth = stepX * 0.6;
  const barSpacing = stepX * 0.4;

  data.forEach((value, index) => {
    const barHeight = (value / maxValue) * chartHeight;
    const x = padding.left + index * stepX + barSpacing / 2;
    const y = padding.top + chartHeight - barHeight;

    // Create gradient for each bar
    const gradient = ctx.createLinearGradient(x, y, x, y + barHeight);
    gradient.addColorStop(0, "#3498db");
    gradient.addColorStop(1, "#2980b9");

    // Draw bar with rounded top
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(x, y, barWidth, barHeight, [8, 8, 0, 0]);
    ctx.fill();

    // Draw value on top of bar if there's space
    if (value > 0) {
      ctx.fillStyle = "#333";
      ctx.font = "bold 11px Arial";
      ctx.textAlign = "center";
      const valueText =
        "Rp " + (value >= 1000 ? (value / 1000).toFixed(0) + "k" : value);
      ctx.fillText(valueText, x + barWidth / 2, y - 5);
    }
  });
}

function drawMixedChart(
  ctx,
  padding,
  chartWidth,
  chartHeight,
  data,
  scale,
  maxValue
) {
  // Draw area chart first
  drawAreaChart(ctx, padding, chartWidth, chartHeight, data, scale, maxValue);

  // Draw bars on top
  const stepX = chartWidth / data.length;
  const barWidth = stepX * 0.3;

  data.forEach((value, index) => {
    const barHeight = (value / maxValue) * chartHeight * 0.7; // 70% height to not cover area
    const x = padding.left + index * stepX + (stepX - barWidth) / 2;
    const y = padding.top + chartHeight - barHeight;

    // Create gradient for bars
    const gradient = ctx.createLinearGradient(x, y, x, y + barHeight);
    gradient.addColorStop(0, "rgba(243, 156, 18, 0.8)");
    gradient.addColorStop(1, "rgba(230, 126, 34, 0.8)");

    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, barWidth, barHeight);
  });

  // Draw line on top
  drawLineChart(ctx, padding, chartWidth, chartHeight, data, scale);
}

function drawSmoothChart(
  ctx,
  padding,
  chartWidth,
  chartHeight,
  data,
  scale,
  maxValue
) {
  const stepX = chartWidth / (data.length - 1);

  // Create area gradient
  const gradient = ctx.createLinearGradient(
    0,
    padding.top,
    0,
    padding.top + chartHeight
  );
  gradient.addColorStop(0, "rgba(155, 89, 182, 0.3)");
  gradient.addColorStop(0.5, "rgba(142, 68, 173, 0.1)");
  gradient.addColorStop(1, "rgba(155, 89, 182, 0.01)");

  // Draw smooth area
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top + chartHeight);

  // Use bezier curves for smoothness
  data.forEach((value, index) => {
    const x = padding.left + index * stepX;
    const y = padding.top + chartHeight - value * scale;

    if (index === 0) {
      ctx.lineTo(x, y);
    } else {
      const prevX = padding.left + (index - 1) * stepX;
      const prevY = padding.top + chartHeight - data[index - 1] * scale;
      const cp1x = prevX + stepX * 0.3;
      const cp1y = prevY;
      const cp2x = x - stepX * 0.3;
      const cp2y = y;

      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y);
    }
  });

  ctx.lineTo(padding.left + chartWidth, padding.top + chartHeight);
  ctx.closePath();
  ctx.fill();

  // Draw smooth line
  const lineGradient = ctx.createLinearGradient(
    padding.left,
    0,
    padding.left + chartWidth,
    0
  );
  lineGradient.addColorStop(0, "#9b59b6");
  lineGradient.addColorStop(0.5, "#8e44ad");
  lineGradient.addColorStop(1, "#9b59b6");

  ctx.strokeStyle = lineGradient;
  ctx.lineWidth = 3;
  ctx.beginPath();

  data.forEach((value, index) => {
    const x = padding.left + index * stepX;
    const y = padding.top + chartHeight - value * scale;

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      const prevX = padding.left + (index - 1) * stepX;
      const prevY = padding.top + chartHeight - data[index - 1] * scale;
      const cp1x = prevX + stepX * 0.3;
      const cp1y = prevY;
      const cp2x = x - stepX * 0.3;
      const cp2y = y;

      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y);
    }
  });
  ctx.stroke();
}

function drawSteppedChart(ctx, padding, chartWidth, chartHeight, data, scale) {
  const stepX = chartWidth / (data.length - 1);

  // Create gradient
  const gradient = ctx.createLinearGradient(
    padding.left,
    0,
    padding.left + chartWidth,
    0
  );
  gradient.addColorStop(0, "#e74c3c");
  gradient.addColorStop(0.5, "#c0392b");
  gradient.addColorStop(1, "#e74c3c");

  ctx.strokeStyle = gradient;
  ctx.lineWidth = 3;
  ctx.lineJoin = "miter";

  // Draw stepped line
  ctx.beginPath();
  data.forEach((value, index) => {
    const x = padding.left + index * stepX;
    const y = padding.top + chartHeight - value * scale;

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      const prevX = padding.left + (index - 1) * stepX;
      const prevY = padding.top + chartHeight - data[index - 1] * scale;

      // Horizontal line then vertical line
      ctx.lineTo(x, prevY);
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();
}

function drawDataPoints(ctx, padding, chartWidth, chartHeight, data, scale) {
  const stepX = chartWidth / (data.length - 1);

  data.forEach((value, index) => {
    const x = padding.left + index * stepX;
    const y = padding.top + chartHeight - value * scale;

    // Outer circle (white)
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#3498db";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner circle (blue)
    ctx.fillStyle = "#3498db";
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawLabels(
  ctx,
  padding,
  chartWidth,
  chartHeight,
  labels,
  data,
  maxValue
) {
  ctx.fillStyle = "#666";
  ctx.font = "12px Segoe UI, sans-serif";

  // X-axis labels
  ctx.textAlign = "center";
  labels.forEach((label, index) => {
    const x = padding.left + index * (chartWidth / (labels.length - 1));
    const date = new Date(label);
    const dateLabel = date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
    });
    ctx.fillText(dateLabel, x, padding.top + chartHeight + 25);
  });

  // Y-axis labels
  ctx.textAlign = "right";
  for (let i = 0; i <= 5; i++) {
    const value = maxValue - (maxValue / 5) * i;
    const y = padding.top + (chartHeight / 5) * i;
    const label =
      value >= 1000 ? (value / 1000).toFixed(0) + "k" : value.toString();
    ctx.fillText("Rp " + label, padding.left - 10, y + 4);
  }
}

function drawLegend(ctx, width, height) {
  const legendContainer = document.getElementById("chartLegend");
  if (!legendContainer) return;

  const chartTypes = {
    area: { color: "#3498db", label: "Area Chart" },
    line: { color: "#3498db", label: "Line Chart" },
    bar: { color: "#3498db", label: "Bar Chart" },
    mixed: { color: "#f39c12", label: "Mixed Chart" },
    smooth: { color: "#9b59b6", label: "Smooth Curve" },
    stepped: { color: "#e74c3c", label: "Stepped Chart" },
  };

  const currentType = chartTypes[chartConfig.type];

  legendContainer.innerHTML = `
        <div class="legend-item">
            <div class="legend-color" style="background: ${currentType.color}"></div>
            <span>${currentType.label}</span>
        </div>
    `;
}

// ==========================================
//SALES HISTORY
//   ==========================================
async function loadSalesHistory() {
  try {
    const response = await fetch(`${API_URL}?action=get_sales`);
    const result = await response.json();

    if (result.status === 200) {
      renderSalesHistory(result.data);
    }
  } catch (error) {
    console.error("Error loading sales history:", error);
  }
}

// ==========================================
// SALES HISTORY
// ==========================================
async function loadSalesHistory() {
  try {
    const response = await fetch(`${API_URL}?action=get_sales`);
    const result = await response.json();

    if (result.status === 200) {
      renderSalesHistory(result.data);
    }
  } catch (error) {
    console.error("Error loading sales history:", error);
  }
}

function renderSalesHistory(sales) {
  const tbody = document.getElementById("salesHistoryBody");

  if (!sales || sales.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="5" class="text-center">Belum ada transaksi</td></tr>';
    return;
  }

  tbody.innerHTML = sales
    .map(
      (sale) => `
        <tr>
            <td>#${sale.id_penjualan}</td>
            <td>${formatDateTime(sale.tanggal_penjualan)}</td>
            <td>${sale.nama_pelanggan || "Pelanggan Umum"}</td>
            <td>Rp ${formatNumber(sale.total_harga)}</td>
            <td>
                <button class="btn btn-sm btn-primary" onclick="printReceipt(${
                  sale.id_penjualan
                })">
                    <i class="bi bi-printer"></i> Cetak
                </button>
                <button class="btn btn-sm btn-success" onclick="sendReceiptToWhatsApp(${
                  sale.id_penjualan
                })">
                    <i class="bi bi-whatsapp"></i> WhatsApp
                </button>
            </td>
        </tr>
    `
    )
    .join("");
}

function filterByDate() {
  const filterDate = document.getElementById("filterDate").value;
  // Implementation for date filtering
  loadSalesHistory();
}

// ==========================================
// UTILITY FUNCTIONS
// ==========================================
function formatTime(dateString) {
  const date = new Date(dateString);
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateTime(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Make functions globally accessible
window.loadSalesHistory = loadSalesHistory;
window.filterByDate = filterByDate;

function filterByDate() {
  const filterDate = document.getElementById("filterDate").value;
  // Implementation for date filtering
  loadSalesHistory();
}

// ==========================================
//UTILITY FUNCTIONS
//   ==========================================
function formatTime(dateString) {
  const date = new Date(dateString);
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateTime(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Make functions globally accessible
window.loadDashboardData = loadDashboardData;
window.loadSalesHistory = loadSalesHistory;
window.filterByDate = filterByDate;
