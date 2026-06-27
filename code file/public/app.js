// Color constants for radar chart series
const CHART_COLORS = [
  { fill: 'rgba(0, 242, 254, 0.2)', border: 'rgba(0, 242, 254, 1)', point: '#00f2fe' },
  { fill: 'rgba(139, 92, 246, 0.2)', border: 'rgba(139, 92, 246, 1)', point: '#8b5cf6' },
  { fill: 'rgba(16, 185, 129, 0.2)', border: 'rgba(16, 185, 129, 1)', point: '#10b981' },
  { fill: 'rgba(245, 158, 11, 0.2)', border: 'rgba(245, 158, 11, 1)', point: '#f59e0b' },
  { fill: 'rgba(239, 68, 68, 0.2)', border: 'rgba(239, 68, 68, 1)', point: '#ef4444' }
];

// App State
let colleges = [];
let selectedIds = new Set();
let radarChartInstance = null;
let editingId = null;
let isAdmin = false;
let compareMode = 'online'; // 'online' or 'vsoffline'

// DOM Elements
const collegeCheckboxList = document.getElementById('collegeCheckboxList');
const customLegend = document.getElementById('customLegend');
const compareTable = document.getElementById('compareTable');
const tableEmptyState = document.getElementById('tableEmptyState');
const compareCountBadge = document.getElementById('compareCount');

// Modal Elements
const collegeModal = document.getElementById('collegeModal');
const modalTitle = document.getElementById('modalTitle');
const collegeForm = document.getElementById('collegeForm');
const collegeIdInput = document.getElementById('collegeId');
const openAddModalBtn = document.getElementById('openAddModalBtn');
const closeModalBtn = document.getElementById('closeModalBtn');
const btnCancelModal = document.getElementById('btnCancelModal');

// Admin Auth DOM Elements
const loginBtn = document.getElementById('loginBtn');
const logoutBtn = document.getElementById('logoutBtn');
const adminStatus = document.getElementById('adminStatus');
const loginModal = document.getElementById('loginModal');
const loginForm = document.getElementById('loginForm');
const closeLoginModalBtn = document.getElementById('closeLoginModalBtn');
const btnCancelLoginModal = document.getElementById('btnCancelLoginModal');

// ROI Calc Elements
const rangePlacement = document.getElementById('minPlacement');
const rangePlacementVal = document.getElementById('minPlacementVal');
const maxFeesInput = document.getElementById('maxFees');
const btnFilterRoi = document.getElementById('btnFilterRoi');

// Toast Element
const toast = document.getElementById('toast');

// API Functions
async function fetchColleges() {
  try {
    const response = await fetch('/api/colleges');
    if (!response.ok) throw new Error('Failed to fetch colleges');
    colleges = await response.json();
    return colleges;
  } catch (error) {
    console.error('Error fetching colleges:', error);
    showToast('Error loading colleges from database', 'danger');
    return [];
  }
}

async function saveCollege(data) {
  const isEdit = !!data.id;
  const url = isEdit ? `/api/colleges/${data.id}` : '/api/colleges';
  const method = isEdit ? 'PUT' : 'POST';

  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('adminToken');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('Failed to save college');
    showToast(isEdit ? 'College updated successfully!' : 'College added successfully!');
    return await response.json();
  } catch (error) {
    console.error('Error saving college:', error);
    showToast('Failed to save college data', 'danger');
    return null;
  }
}

async function deleteCollege(id) {
  const headers = {};
  const token = localStorage.getItem('adminToken');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`/api/colleges/${id}`, { 
      method: 'DELETE',
      headers
    });
    if (!response.ok) throw new Error('Failed to delete college');
    showToast('College deleted from database');
    selectedIds.delete(id);
    return true;
  } catch (error) {
    console.error('Error deleting college:', error);
    showToast('Failed to delete college', 'danger');
    return false;
  }
}

// UI Rendering Functions
function renderCollegeList() {
  collegeCheckboxList.innerHTML = '';
  
  if (colleges.length === 0) {
    collegeCheckboxList.innerHTML = '<p class="section-help">No colleges in database. Add one to start!</p>';
    return;
  }

  colleges.forEach(college => {
    const isChecked = selectedIds.has(college.id);
    
    const item = document.createElement('div');
    item.className = 'college-item-container';
    
    item.innerHTML = `
      <div class="college-item-left" data-id="${college.id}">
        <input type="checkbox" class="college-checkbox" data-id="${college.id}" ${isChecked ? 'checked' : ''}>
        <span class="college-label" title="${college.name}">${truncateString(college.name, 26)}</span>
      </div>
      <div class="college-actions" style="display: ${isAdmin ? 'flex' : 'none'}">
        <button class="btn-icon-only edit-btn" data-id="${college.id}" title="Edit Stats">
          <i class="fa-solid fa-pen-to-square"></i>
        </button>
        <button class="btn-icon-only delete-btn" data-id="${college.id}" title="Delete College">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    `;
    
    // Checkbox toggle logic
    item.querySelector('.college-item-left').addEventListener('click', (e) => {
      // Prevent double trigger if clicking directly on checkbox
      if (e.target.tagName === 'INPUT') return;
      
      const checkbox = item.querySelector('.college-checkbox');
      checkbox.checked = !checkbox.checked;
      toggleSelection(college.id, checkbox.checked);
    });

    item.querySelector('.college-checkbox').addEventListener('change', (e) => {
      toggleSelection(college.id, e.target.checked);
    });

    // Edit button click
    item.querySelector('.edit-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      openEditModal(college);
    });

    // Delete button click
    item.querySelector('.delete-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm(`Are you sure you want to delete ${college.name}?`)) {
        handleDelete(college.id);
      }
    });

    collegeCheckboxList.appendChild(item);
  });
}

function toggleSelection(id, isSelected) {
  if (isSelected) {
    if (selectedIds.size >= 5) {
      showToast('Maximum 5 colleges can be compared on the chart', 'warning');
      renderCollegeList(); // reset checkbox state visually
      return;
    }
    selectedIds.add(id);
  } else {
    selectedIds.delete(id);
  }
  updateDashboard();
}

function updateDashboard() {
  const selectedColleges = colleges.filter(c => selectedIds.has(c.id));
  
  // Update count badge
  compareCountBadge.textContent = `Comparing ${selectedColleges.length} College${selectedColleges.length === 1 ? '' : 's'}`;

  // Update Radar Chart
  renderRadarChart(selectedColleges);

  // Update Table
  renderComparisonTable(selectedColleges);

  // Update Highlight Metrics
  renderHighlights(selectedColleges);
}

// Normalization Helpers for Radar Chart
// Normalizes fees: lower fees -> higher affordability rating (1-10)
function getAffordabilityScore(fees, allColleges) {
  const allFees = allColleges.map(c => c.fees);
  const maxFees = Math.max(...allFees, 60000); // safety fallback bounds
  const minFees = Math.min(...allFees, 10000);
  
  if (maxFees === minFees) return 10;
  
  // Affordability: 10 = cheapest, 1 = most expensive
  const score = 1 + 9 * (1 - (fees - minFees) / (maxFees - minFees));
  return Math.round(score * 10) / 10;
}

// Normalizes packages: higher package -> higher score (1-10)
function getPackageScore(packageAmt, allColleges) {
  const allPkgs = allColleges.map(c => c.average_package);
  const maxPkg = Math.max(...allPkgs, 100000);
  const minPkg = Math.min(...allPkgs, 30000);
  
  if (maxPkg === minPkg) return 10;
  
  const score = 1 + 9 * ((packageAmt - minPkg) / (maxPkg - minPkg));
  return Math.round(score * 10) / 10;
}

function renderRadarChart(selectedColleges) {
  if (radarChartInstance) {
    radarChartInstance.destroy();
  }

  // Clear custom legend
  customLegend.innerHTML = '';

  if (selectedColleges.length === 0) {
    // Render blank placeholder chart
    const ctx = document.getElementById('radarChart').getContext('2d');
    radarChartInstance = new Chart(ctx, {
      type: 'radar',
      data: {
        labels: ['ROI', 'Academics', 'Affordability', 'Placement', 'Campus Life', 'Package Score'],
        datasets: []
      },
      options: getChartOptions()
    });
    return;
  }

  const datasets = selectedColleges.map((college, index) => {
    const colorScheme = CHART_COLORS[index % CHART_COLORS.length];
    
    // Add custom legend item
    const legendItem = document.createElement('div');
    legendItem.className = 'legend-item';
    legendItem.innerHTML = `
      <div class="legend-color" style="background-color: ${colorScheme.border}; box-shadow: 0 0 6px ${colorScheme.border}"></div>
      <span>${truncateString(college.name, 18)}</span>
    `;
    customLegend.appendChild(legendItem);

    // Compute normalized values (1-10 scale)
    const normalizedData = [
      college.roi,
      college.academics,
      getAffordabilityScore(college.fees, colleges),
      Math.round((college.placement_rate / 10) * 10) / 10,
      college.campus_life,
      getPackageScore(college.average_package, colleges)
    ];

    return {
      label: college.name,
      data: normalizedData,
      backgroundColor: colorScheme.fill,
      borderColor: colorScheme.border,
      borderWidth: 2.5,
      pointBackgroundColor: colorScheme.point,
      pointBorderColor: '#ffffff',
      pointHoverBackgroundColor: '#ffffff',
      pointHoverBorderColor: colorScheme.border,
      pointRadius: 4,
      pointHoverRadius: 6
    };
  });

  const ctx = document.getElementById('radarChart').getContext('2d');
  
  radarChartInstance = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: ['ROI Value', 'Academics', 'Affordability', 'Placement Rate', 'Campus Life', 'Avg Package'],
      datasets: datasets
    },
    options: getChartOptions()
  });
}

function getChartOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      r: {
        grid: {
          color: 'rgba(255, 255, 255, 0.08)'
        },
        angleLines: {
          color: 'rgba(255, 255, 255, 0.08)'
        },
        ticks: {
          display: false,
          maxTicksLimit: 5,
        },
        pointLabels: {
          color: '#94a3b8',
          font: {
            family: 'Outfit',
            size: 11,
            weight: '600'
          }
        },
        suggestedMin: 0,
        suggestedMax: 10
      }
    },
    plugins: {
      legend: {
        display: false // We use our own clean custom legend HTML
      },
      tooltip: {
        backgroundColor: '#111625',
        titleFont: { family: 'Outfit', size: 14, weight: 'bold' },
        bodyFont: { family: 'Plus Jakarta Sans', size: 12 },
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        padding: 12,
        displayColors: true,
        callbacks: {
          label: function(context) {
            const college = colleges.find(c => c.name === context.dataset.label);
            if (!college) return '';
            
            const index = context.dataIndex;
            const normalizedVal = context.raw;
            let displayVal = '';

            switch (index) {
              case 0: displayVal = `${college.roi}/10 (ROI Rating)`; break;
              case 1: displayVal = `${college.academics}/10`; break;
              case 2: displayVal = `₹${college.fees.toLocaleString()}/yr (Affordability score: ${normalizedVal})`; break;
              case 3: displayVal = `${college.placement_rate}%`; break;
              case 4: displayVal = `${college.campus_life}/10`; break;
              case 5: displayVal = `₹${college.average_package.toLocaleString()}/yr`; break;
            }
            return ` ${context.label}: ${displayVal}`;
          }
        }
      }
    }
  };
}

function renderComparisonTable(selectedColleges) {
  const thead = compareTable.querySelector('thead');
  const tbody = compareTable.querySelector('tbody');

  thead.innerHTML = '';
  tbody.innerHTML = '';

  if (selectedColleges.length === 0) {
    tableEmptyState.style.display = 'flex';
    compareTable.style.display = 'none';
    return;
  }

  tableEmptyState.style.display = 'none';
  compareTable.style.display = 'table';

  // Build headers
  let headerRow = '<tr><th class="metric-name-col">Statistical Parameter</th>';
  selectedColleges.forEach(college => {
    headerRow += `<th>${college.name}</th>`;
  });
  headerRow += '</tr>';
  thead.innerHTML = headerRow;

  // If compareMode is offline comparison, render specific offline comparative rows
  if (compareMode === 'vsoffline') {
    const vsofflineMetrics = [
      { name: 'Total Program Fee', type: 'currency_vs' },
      { name: 'Admission & Eligibility', type: 'eligibility_vs' },
      { name: 'Learning Schedule Flexibility', type: 'flexibility_vs' },
      { name: 'Degree Validity & Recognition', type: 'validity_vs' },
      { name: 'Key Edge & Advantage', type: 'edge_vs' }
    ];

    vsofflineMetrics.forEach(metric => {
      let rowHtml = `<tr><td class="metric-name-col">${metric.name}</td>`;

      selectedColleges.forEach(college => {
        let formattedVal = '';
        if (metric.type === 'currency_vs') {
          const online = college.fees;
          const offline = college.offline_fees || (online * 8);
          const savings = offline - online;
          formattedVal = `
            <div class="offline-comparison-val">
              <div style="font-weight: 700; color: #fff;">Online Total: ₹${online.toLocaleString()}</div>
              <div style="color: var(--text-muted); text-decoration: line-through; font-size: 12px; margin-top: 2px;">Offline Total: ₹${offline.toLocaleString()}</div>
              <div class="offline-val-highlight">₹${savings.toLocaleString()} Saved! (${Math.round(offline / online)}x cheaper)</div>
            </div>
          `;
        } else if (metric.type === 'eligibility_vs') {
          const offlineReq = college.offline_eligibility || 'Hard cutoffs, entrance exams (CAT/XAT/NMAT)';
          formattedVal = `
            <div class="offline-comparison-val">
              <div style="font-weight: 600; color: #fff;"><span style="color: #34d399;"><i class="fa-solid fa-circle-check"></i> 100% Flexible Entry</span></div>
              <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px; line-height: 1.4;"><strong>Regular Offline:</strong> ${offlineReq}</div>
              <div class="offline-rigid-highlight">Rigid Entrance Cutoffs</div>
            </div>
          `;
        } else if (metric.type === 'flexibility_vs') {
          formattedVal = `
            <div class="offline-comparison-val">
              <div style="font-weight: 600; color: #fff;"><span style="color: #34d399;"><i class="fa-solid fa-circle-check"></i> Study Anywhere, Anytime</span></div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px; line-height: 1.3;">Weekend live sessions, 24/7 LMS archives, keep your full job and salary.</div>
              <div style="font-size: 12px; color: var(--text-muted); margin-top: 6px; line-height: 1.4;"><strong>Regular Offline:</strong> Relocation to campus, daily commute, mandatory 75% attendance</div>
              <div class="offline-rigid-highlight">Rigid Classroom Schedule</div>
            </div>
          `;
        } else if (metric.type === 'validity_vs') {
          formattedVal = `
            <div class="offline-comparison-val">
              <div style="font-weight: 600; color: #fff;">UGC & DEB Approved</div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px; line-height: 1.3;">100% Equivalent to regular degrees under UGC guidelines. Valid for UPSC, Govt jobs & Bank exams.</div>
              <div class="offline-val-highlight">Fully Recognized Equivalent Degree</div>
            </div>
          `;
        } else if (metric.type === 'edge_vs') {
          const offlineEdge = college.offline_key_edge || 'Physical classroom environment';
          formattedVal = `
            <div class="offline-comparison-val">
              <div style="font-weight: 600; color: #fff;"><strong>Online:</strong> ${college.special_features || 'Digital learning'}</div>
              <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px; line-height: 1.4;"><strong>Offline:</strong> ${offlineEdge}</div>
            </div>
          `;
        }
        rowHtml += `<td>${formattedVal}</td>`;
      });

      rowHtml += '</tr>';
      tbody.innerHTML += rowHtml;
    });
    return;
  }

  // Define rows to build
  const metrics = [
    { name: 'Academics & Brand', key: 'academics', type: 'rating', higherBetter: true },
    { name: 'Annual Tuition Fees', key: 'fees', type: 'currency', higherBetter: false },
    { name: 'Earning Package / Yr', key: 'average_package', type: 'currency', higherBetter: true },
    { name: 'Placement Success Rate', key: 'placement_rate', type: 'percentage', higherBetter: true },
    { name: 'ROI Index Rating', key: 'roi', type: 'rating', higherBetter: true },
    { name: 'Campus Life & Vibe', key: 'campus_life', type: 'rating', higherBetter: true },
    { name: 'Accreditations & Approvals', key: 'accreditations', type: 'text' },
    { name: 'Key Placements & Services', key: 'key_placements', type: 'text' },
    { name: 'Special LMS & Features', key: 'special_features', type: 'text' }
  ];

  // Render metric rows
  metrics.forEach(metric => {
    let rowHtml = `<tr><td class="metric-name-col">${metric.name}</td>`;
    
    // Find winning values (only for numeric rating/currency/percentage types)
    let winningValue = null;
    let hasWinner = false;
    if (metric.type !== 'text') {
      winningValue = metric.higherBetter ? -Infinity : Infinity;
      selectedColleges.forEach(college => {
        const val = college[metric.key];
        if (metric.higherBetter) {
          if (val > winningValue) winningValue = val;
        } else {
          if (val < winningValue) winningValue = val;
        }
      });
      hasWinner = selectedColleges.length > 1;
    }

    selectedColleges.forEach(college => {
      const val = college[metric.key];
      const isWinner = hasWinner && val === winningValue;
      const winnerClass = isWinner ? 'class="cell-winner"' : '';
      
      let formattedVal = val || '-';
      if (metric.type === 'currency' && typeof val === 'number') {
        formattedVal = `₹${val.toLocaleString()}`;
      } else if (metric.type === 'percentage' && typeof val === 'number') {
        formattedVal = `${val}%`;
      } else if (metric.type === 'rating' && typeof val === 'number') {
        formattedVal = `${val} / 10`;
      }

      rowHtml += `<td ${winnerClass}>${formattedVal}</td>`;
    });

    rowHtml += '</tr>';
    tbody.innerHTML += rowHtml;
  });
}

function renderHighlights(selectedColleges) {
  const hlBestRoi = document.getElementById('hlBestRoi');
  const hlBestRoiDetail = document.getElementById('hlBestRoiDetail');
  const hlBestFees = document.getElementById('hlBestFees');
  const hlBestFeesDetail = document.getElementById('hlBestFeesDetail');
  const hlBestPlacement = document.getElementById('hlBestPlacement');
  const hlBestPlacementDetail = document.getElementById('hlBestPlacementDetail');

  if (selectedColleges.length === 0) {
    hlBestRoi.textContent = '-';
    hlBestRoiDetail.textContent = 'Based on salary-to-fees ratio';
    hlBestFees.textContent = '-';
    hlBestFeesDetail.textContent = 'Most affordable option';
    hlBestPlacement.textContent = '-';
    hlBestPlacementDetail.textContent = 'Highest employment rate';
    return;
  }

  // 1. Highest ROI
  let bestRoiCol = selectedColleges[0];
  selectedColleges.forEach(c => {
    if (c.roi > bestRoiCol.roi) bestRoiCol = c;
  });
  hlBestRoi.textContent = `${bestRoiCol.roi} / 10`;
  hlBestRoiDetail.textContent = truncateString(bestRoiCol.name, 22);

  // 2. Lowest Fees
  let bestFeesCol = selectedColleges[0];
  selectedColleges.forEach(c => {
    if (c.fees < bestFeesCol.fees) bestFeesCol = c;
  });
  hlBestFees.textContent = `₹${bestFeesCol.fees.toLocaleString()}`;
  hlBestFeesDetail.textContent = truncateString(bestFeesCol.name, 22);

  // 3. Best Placement
  let bestPlacementCol = selectedColleges[0];
  selectedColleges.forEach(c => {
    if (c.placement_rate > bestPlacementCol.placement_rate) bestPlacementCol = c;
  });
  hlBestPlacement.textContent = `${bestPlacementCol.placement_rate}%`;
  hlBestPlacementDetail.textContent = truncateString(bestPlacementCol.name, 22);
}

// Preset Action Handler
function applyPreset(presetType) {
  if (colleges.length === 0) return;

  selectedIds.clear();

  if (presetType === 'all') {
    colleges.slice(0, 5).forEach(c => selectedIds.add(c.id));
    if (colleges.length > 5) {
      showToast('Selected first 5 colleges (chart limit)', 'warning');
    }
  } else if (presetType === 'top3') {
    // Sort by academics descending
    const sorted = [...colleges].sort((a, b) => b.academics - a.academics);
    sorted.slice(0, 3).forEach(c => selectedIds.add(c.id));
  } else if (presetType === 'affordable') {
    // Sort by fees ascending
    const sorted = [...colleges].sort((a, b) => a.fees - b.fees);
    sorted.slice(0, 3).forEach(c => selectedIds.add(c.id));
  }

  renderCollegeList();
  updateDashboard();
}

// ROI Finder matching
function handleRoiFilter() {
  const maxFees = parseFloat(maxFeesInput.value);
  const minPlacement = parseFloat(rangePlacement.value);

  if (isNaN(maxFees)) {
    showToast('Please specify a Maximum Budget limit', 'warning');
    return;
  }

  // Filter list
  const matches = colleges.filter(c => c.fees <= maxFees && c.placement_rate >= minPlacement);

  if (matches.length === 0) {
    showToast('No colleges match your budget and placement requirements.', 'warning');
    return;
  }

  selectedIds.clear();
  matches.slice(0, 5).forEach(c => selectedIds.add(c.id));
  
  showToast(`Found ${matches.length} matching college${matches.length === 1 ? '' : 's'}!`);
  renderCollegeList();
  updateDashboard();
}

// Modal handling
function openAddModal() {
  editingId = null;
  modalTitle.innerHTML = '<i class="fa-solid fa-plus-circle"></i> Add New College';
  collegeIdInput.value = '';
  collegeForm.reset();
  collegeModal.classList.add('active');
}

function openEditModal(college) {
  editingId = college.id;
  modalTitle.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit College Details';
  
  collegeIdInput.value = college.id;
  document.getElementById('colName').value = college.name;
  document.getElementById('colAcademics').value = college.academics;
  document.getElementById('colCampusLife').value = college.campus_life;
  document.getElementById('colFees').value = college.fees;
  document.getElementById('colAvgPackage').value = college.average_package;
  document.getElementById('colPlacement').value = college.placement_rate;
  document.getElementById('colRoi').value = college.roi;
  document.getElementById('colAccreditations').value = college.accreditations || '';
  document.getElementById('colKeyPlacements').value = college.key_placements || '';
  document.getElementById('colSpecialFeatures').value = college.special_features || '';
  
  collegeModal.classList.add('active');
}

function closeModal() {
  collegeModal.classList.remove('active');
}

async function handleFormSubmit(e) {
  e.preventDefault();
  
  const formData = {
    name: document.getElementById('colName').value,
    academics: parseFloat(document.getElementById('colAcademics').value),
    campus_life: parseFloat(document.getElementById('colCampusLife').value),
    fees: parseFloat(document.getElementById('colFees').value),
    average_package: parseFloat(document.getElementById('colAvgPackage').value),
    placement_rate: parseFloat(document.getElementById('colPlacement').value),
    roi: parseFloat(document.getElementById('colRoi').value),
    accreditations: document.getElementById('colAccreditations').value,
    key_placements: document.getElementById('colKeyPlacements').value,
    special_features: document.getElementById('colSpecialFeatures').value
  };

  if (editingId) {
    formData.id = editingId;
  }

  const result = await saveCollege(formData);
  if (result) {
    closeModal();
    await loadInitialData();
  }
}

async function handleDelete(id) {
  const success = await deleteCollege(id);
  if (success) {
    await loadInitialData();
  }
}

// Helpers
function truncateString(str, num) {
  if (str.length <= num) return str;
  return str.slice(0, num) + '...';
}

function showToast(message, type = 'success') {
  toast.textContent = message;
  
  // Set style based on type
  toast.className = 'toast active';
  if (type === 'danger') {
    toast.style.background = 'var(--danger-gradient)';
  } else if (type === 'warning') {
    toast.style.background = 'var(--color-warning)';
  } else {
    toast.style.background = 'var(--success-gradient)';
  }

  setTimeout(() => {
    toast.classList.remove('active');
  }, 3000);
}

// Auto-Calculate ROI for form edits (Quality of Life feature)
function setupAutoRoiCalculation() {
  const feesField = document.getElementById('colFees');
  const pkgField = document.getElementById('colAvgPackage');
  const roiField = document.getElementById('colRoi');

  const recompute = () => {
    const fees = parseFloat(feesField.value);
    const pkg = parseFloat(pkgField.value);
    
    if (fees > 0 && pkg > 0) {
      // Formula: min(10, (Package / (Fees * 1.5)) * 10)
      const calculatedRoi = Math.min(10, (pkg / (fees * 1.5)) * 10);
      roiField.value = calculatedRoi.toFixed(1);
    }
  };

  feesField.addEventListener('input', recompute);
  pkgField.addEventListener('input', recompute);
}

// Admin Authentication State Management
function updateAuthState() {
  const token = localStorage.getItem('adminToken');
  isAdmin = !!token;
  
  if (isAdmin) {
    loginBtn.style.display = 'none';
    adminStatus.style.display = 'flex';
    openAddModalBtn.style.display = 'inline-flex';
  } else {
    loginBtn.style.display = 'inline-flex';
    adminStatus.style.display = 'none';
    openAddModalBtn.style.display = 'none';
  }
}

function openLoginModal() {
  loginModal.classList.add('active');
  document.getElementById('loginUsername').focus();
}

function closeLoginModal() {
  loginModal.classList.remove('active');
  loginForm.reset();
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value;
  const password = document.getElementById('loginPassword').value;

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();
    if (response.ok && data.success) {
      localStorage.setItem('adminToken', data.token);
      showToast('Login successful! Welcome Admin.');
      closeLoginModal();
      updateAuthState();
      renderCollegeList(); // refresh list to show Edit/Delete buttons
    } else {
      showToast(data.error || 'Invalid credentials', 'danger');
    }
  } catch (error) {
    console.error('Login error:', error);
    showToast('Connection error during login', 'danger');
  }
}

function handleLogout() {
  localStorage.removeItem('adminToken');
  showToast('Logged out of Admin Mode');
  updateAuthState();
  renderCollegeList(); // refresh list to hide Edit/Delete buttons
}

// Initial Data Load
async function loadInitialData() {
  await fetchColleges();
  renderCollegeList();
  updateDashboard();
}

// Tab Switching
function initTabNavigation() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      // Remove active from all btns and contents
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      // Add active
      btn.classList.add('active');
      const targetId = btn.dataset.tab;
      document.getElementById(targetId).classList.add('active');
      
      // If switching to compare tab, make sure chart renders
      if (targetId === 'compareTabContent') {
        updateDashboard();
      }
    });
  });
}

// Compare Mode (Online vs Offline) Toggle
function initCompareModeToggle() {
  const btnOnline = document.getElementById('btnModeOnline');
  const btnVsOffline = document.getElementById('btnModeVsOffline');

  if (btnOnline && btnVsOffline) {
    btnOnline.addEventListener('click', () => {
      btnOnline.classList.add('active');
      btnVsOffline.classList.remove('active');
      compareMode = 'online';
      updateDashboard();
    });

    btnVsOffline.addEventListener('click', () => {
      btnVsOffline.classList.add('active');
      btnOnline.classList.remove('active');
      compareMode = 'vsoffline';
      updateDashboard();
    });
  }
}

// AI Recommender Engine
function initAIRecommender() {
  const form = document.getElementById('aiFinderForm');
  const resultContainer = document.getElementById('aiResultContainer');
  const matchCollegeName = document.getElementById('matchCollegeName');
  const matchPackage = document.getElementById('matchPackage');
  const matchFee = document.getElementById('matchFee');
  const matchAccreditation = document.getElementById('matchAccreditation');
  const matchExplanation = document.getElementById('matchExplanation');
  const matchSavings = document.getElementById('matchSavings');
  const btnCompareMatch = document.getElementById('btnCompareMatch');
  
  let recommendedCollege = null;

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const designation = document.getElementById('aiDesignation').value;
      const experience = parseInt(document.getElementById('aiExperience').value) || 0;
      const currentSalary = parseFloat(document.getElementById('aiCurrentPkg').value) || 0;
      const budgetPref = document.getElementById('aiTargetBudget').value;

      let match = null;
      let bestScore = -Infinity;

      colleges.forEach(col => {
        let score = 0;

        // Budget check
        if (budgetPref === 'low' && col.fees > 100000) return;
        if (budgetPref === 'mid' && col.fees > 150000) return;
        if (budgetPref === 'high' && col.fees > 220000) return;

        // Base scores reflecting college brand strength
        if (col.name.includes('NMIMS')) score += 10;
        else if (col.name.includes('Amity')) score += 8;
        else if (col.name.includes('DY Patil')) score += 7;
        else if (col.name.includes('Manipal')) score += 7.5;
        else if (col.name.includes('MIT')) score += 6.5;
        else score += 5;

        // Adjust scores based on candidate profile
        // Senior and High Package -> NMIMS or Amity
        if (currentSalary > 600000 || experience > 5) {
          if (col.name.includes('NMIMS')) score += 5;
          if (col.name.includes('Amity')) score += 4;
        }
        // Low package & tight budget -> MIT Pune (MITSDE) or Sikkim Manipal (SMU)
        if (currentSalary < 400000 || budgetPref === 'low') {
          if (col.name.includes('MIT')) score += 6;
          if (col.name.includes('Sikkim Manipal')) score += 4;
        }
        // Mid Mgmt looking for certifications/LMS -> Amity / DY Patil
        if (designation === 'mid_mgmt' || designation === 'tech') {
          if (col.name.includes('Amity')) score += 3;
          if (col.name.includes('DY Patil')) score += 2;
        }
        // Self Employed -> Sandeep or DY Patil
        if (designation === 'self_employed') {
          if (col.name.includes('Sandeep')) score += 4;
          if (col.name.includes('DY Patil')) score += 2;
        }

        if (score > bestScore) {
          bestScore = score;
          match = col;
        }
      });

      if (!match) {
        // Fallback to most affordable
        match = colleges.reduce((min, c) => c.fees < min.fees ? c : min, colleges[0]);
      }

      recommendedCollege = match;

      // Set results
      matchCollegeName.textContent = match.name;
      matchPackage.textContent = `₹${match.average_package.toLocaleString()} / Yr`;
      matchFee.textContent = `₹${match.fees.toLocaleString()} (Total Fee)`;
      matchAccreditation.textContent = match.accreditations.split(',')[0];

      const savingsVal = (match.offline_fees || (match.fees * 8)) - match.fees;
      matchSavings.textContent = `₹${savingsVal.toLocaleString()} Saved compared to Offline Campus! (${Math.round((match.offline_fees || (match.fees * 8)) / match.fees)}x cheaper)`;

      // Rationale generation
      let rationale = '';
      if (match.name.includes('NMIMS')) {
        rationale = `Based on your profile, we highly recommend **NMIMS Online**. As a premier B-school (NAAC A+, Category-I Autonomy), it offers the highest brand value and a stellar average placement package of **₹14 Lakhs/yr**. It provides robust 4-tier career services and mock interviews, perfectly matching your experience and salary ambitions while saving you over **₹25 Lakhs** compared to NMIMS's regular offline campus.`;
      } else if (match.name.includes('Amity')) {
        rationale = `We recommend **Amity University Online**. It holds premier international credentials (WASC USA and WES Canada/USA), making it highly valuable if you wish to work globally or relocate. With 150+ corporate tie-ups and strong placement support, it offers the ultimate flexibility to learn 24/7 on their advanced LMS, yielding savings of **₹10 Lakhs** over Noida's regular classroom fee.`;
      } else if (match.name.includes('Manipal')) {
        rationale = `We suggest **Sikkim Manipal University Online**, ranked #1 online university by IIRF. It offers UGC & DEB approvals that are fully recognized for government sector examinations (UGC NET, UPSC, Banking), making it ideal if you are looking for career safety on a budget. It includes complete digital e-books and PPT study material with 100% remote exams, saving you over **₹5.5 Lakhs** compared to Sikkim SMIT campus.`;
      } else if (match.name.includes('MIT')) {
        rationale = `We highly recommend **MIT Pune (MITSDE) Online**. It is the most budget-friendly option at just **₹96,000** for the entire program, featuring 10+ specializations tailored for working professionals. With a proctored assessment system and 30/70 flexibility, you can balance your current employment easily, saving **₹8 Lakhs to ₹15 Lakhs** compared to MIT-WPU's regular offline MBA.`;
      } else if (match.name.includes('DY Patil')) {
        rationale = `We recommend **DY Patil University Online**. Boasting a stellar NAAC A++ accreditation (3.64 CGPA), it offers a premium management curriculum with paid virtual internships. Its flexible 30/70 assessment system allows you to complete your course on your own terms while saving an incredible **₹17.3 Lakhs** compared to Navi Mumbai's offline campus program.`;
      } else {
        rationale = `We suggest **Sandeep University Online**. It offers highly flexible learning via a dedicated mobile app LMS, self-paced study tracks, and virtual classrooms. With a counseling support structure and 100% placement assistance, it is a smart, flexible option that saves you **₹2 Lakhs** compared to Nashik regular classes.`;
      }

      matchExplanation.innerHTML = rationale.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

      resultContainer.style.display = 'block';
      resultContainer.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (btnCompareMatch) {
    btnCompareMatch.addEventListener('click', () => {
      if (!recommendedCollege) return;

      // Add recommended college to selection
      selectedIds.clear();
      selectedIds.add(recommendedCollege.id);

      // Refresh checklists
      document.querySelectorAll('.college-checkbox').forEach(chk => {
        chk.checked = parseInt(chk.value) === recommendedCollege.id;
      });

      // Switch tab
      const compTabBtn = document.querySelector('[data-tab="compareTabContent"]');
      if (compTabBtn) compTabBtn.click();
      
      showToast(`Showing comparison stats for ${recommendedCollege.name}!`);
    });
  }
}

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
  // Bind slider values
  rangePlacement.addEventListener('input', (e) => {
    rangePlacementVal.textContent = `${e.target.value}%`;
  });

  // Bind College Modal Buttons
  openAddModalBtn.addEventListener('click', openAddModal);
  closeModalBtn.addEventListener('click', closeModal);
  btnCancelModal.addEventListener('click', closeModal);
  collegeForm.addEventListener('submit', handleFormSubmit);

  // Bind Login Modal Buttons
  loginBtn.addEventListener('click', openLoginModal);
  logoutBtn.addEventListener('click', handleLogout);
  closeLoginModalBtn.addEventListener('click', closeLoginModal);
  btnCancelLoginModal.addEventListener('click', closeLoginModal);
  loginForm.addEventListener('submit', handleLoginSubmit);

  // Bind presets
  document.querySelectorAll('.btn-preset').forEach(btn => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
  });

  // Bind filter button
  btnFilterRoi.addEventListener('click', handleRoiFilter);

  // Set up form helper auto-calculation
  setupAutoRoiCalculation();

  // Load auth state
  updateAuthState();

  // Load database content
  await loadInitialData();

  // Select initial presets (compare top 3) to prevent blank initial chart
  applyPreset('top3');

  // Initialize tabs, online vs offline switches, and AI Finder
  initTabNavigation();
  initCompareModeToggle();
  initAIRecommender();
});
