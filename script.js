// Application State
let trainsData = [];
let currentSort = { column: null, direction: 'asc' };
let editingTrainId = null;
let refreshInterval = null;
let autoRefreshEnabled = true;

// Initialize the application
document.addEventListener('DOMContentLoaded', async () => {
    initializeTheme();
    await loadTrainsData();
    initializeClock();
    initializeEventListeners();
    updateDashboard();
    updateTable();
    updateFilterOptions();
    startAutoRefresh();
    generateNotifications();
});

// Theme Management
function initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeButton(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeButton(newTheme);
}

function updateThemeButton(theme) {
    const btn = document.getElementById('themeToggle');
    btn.textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
}

// Live Clock
function initializeClock() {
    updateClock();
    setInterval(updateClock, 1000);
}

function updateClock() {
    const now = new Date();
    const timeElement = document.getElementById('time');
    const dateElement = document.getElementById('date');
    
    const time = now.toLocaleTimeString('en-US', { 
        hour12: false, 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit' 
    });
    
    const date = now.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
    
    timeElement.textContent = time;
    dateElement.textContent = date;
}

// Data Management
async function loadTrainsData() {
    const saved = localStorage.getItem('trainsData');
    if (saved) {
        trainsData = JSON.parse(saved);
        // Normalize status field (convert "On Time" to "On-Time")
        trainsData = trainsData.map(train => ({
            ...train,
            status: train.status === 'On Time' ? 'On-Time' : train.status
        }));
    } else {
        // Try to load from backend API (Render) or fall back to local JSON
        try {
            const apiBase = (window && window.API_BASE) ? window.API_BASE : '';
            const apiUrl = apiBase ? `${apiBase}/api/trains` : '/api/trains';
            const response = await fetch(apiUrl).catch(() => fetch('trains-data.json'));
            if (response && response.ok) {
                const jsonData = await response.json();
                // Map JSON data to internal format
                trainsData = jsonData.trains.map((train, index) => ({
                    id: index + 1,
                    number: train.trainNumber,
                    name: train.trainName,
                    source: train.source,
                    destination: train.destination,
                    departure: train.departureTime,
                    arrival: train.arrivalTime,
                    status: train.status === 'On Time' ? 'On-Time' : train.status, // Normalize status
                    delay: train.delayMinutes || 0,
                    route: train.route || `${train.source}–${train.destination}`,
                    date: train.date || null
                }));
                saveTrainsData();
            } else {
                throw new Error('Failed to load JSON file');
            }
        } catch (error) {
            console.error('Error loading trains data:', error);
            // Fallback to empty array if JSON load fails
            trainsData = [];
        }
    }
}

function saveTrainsData() {
    localStorage.setItem('trainsData', JSON.stringify(trainsData));
}

function getNextId() {
    return trainsData.length > 0 ? Math.max(...trainsData.map(t => t.id)) + 1 : 1;
}

// Event Listeners
function initializeEventListeners() {
    // Theme toggle
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    
    // Refresh button
    document.getElementById('refreshBtn').addEventListener('click', () => {
        updateDashboard();
        updateTable();
        generateNotifications();
    });
    
    // Tab navigation
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.getAttribute('data-section');
            switchSection(section);
        });
    });
    
    // Search and filters
    document.getElementById('searchInput').addEventListener('input', applyFilters);
    document.getElementById('sourceFilter').addEventListener('change', applyFilters);
    document.getElementById('destinationFilter').addEventListener('change', applyFilters);
    document.getElementById('timeRangeStart').addEventListener('change', applyFilters);
    document.getElementById('timeRangeEnd').addEventListener('change', applyFilters);
    document.getElementById('clearFiltersBtn').addEventListener('click', clearFilters);
    
    // Admin form
    document.getElementById('trainForm').addEventListener('submit', handleFormSubmit);
    document.getElementById('cancelBtn').addEventListener('click', resetForm);
    
    // Add train button
    document.getElementById('addTrainBtn').addEventListener('click', () => {
        resetForm();
        switchSection('adminPanel');
    });
    
    // Modal close
    document.querySelector('.close').addEventListener('click', () => {
        document.getElementById('trainDetailsModal').style.display = 'none';
    });
    
    window.addEventListener('click', (e) => {
        const modal = document.getElementById('trainDetailsModal');
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// Section Navigation
function switchSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Show selected section
    document.getElementById(sectionName).classList.add('active');
    
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-section') === sectionName) {
            btn.classList.add('active');
        }
    });
    
    // Update data if needed
    if (sectionName === 'trainsTable') {
        updateTable();
        updateFilterOptions();
    } else if (sectionName === 'dashboard') {
        updateDashboard();
    }
}

// Dashboard Updates
function updateDashboard() {
    const today = new Date().toDateString();
    const todayTrains = trainsData.filter(train => {
        // For demo, consider all trains as today's trains
        return true;
    });
    
    const totalTrains = todayTrains.length;
    const onTimeTrains = todayTrains.filter(t => t.status === 'On-Time').length;
    const delayedTrains = todayTrains.filter(t => t.status === 'Delayed').length;
    
    // Update stats
    document.getElementById('totalTrains').textContent = totalTrains;
    document.getElementById('onTimeTrains').textContent = onTimeTrains;
    document.getElementById('delayedTrains').textContent = delayedTrains;
}

// Table Management
function updateTable(filteredData = null) {
    const tbody = document.getElementById('trainsTableBody');
    const data = filteredData || trainsData;
    
    tbody.innerHTML = '';
    
    data.forEach(train => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${train.number}</td>
            <td>${train.name}</td>
            <td>${train.source}</td>
            <td>${train.destination}</td>
            <td>${train.departure}</td>
            <td>${train.arrival}</td>
            <td><span class="status-badge status-${train.status.toLowerCase().replace(/\s+/g, '-')}">${train.status}${train.delay > 0 ? ` (+${train.delay} min)` : ''}</span></td>
        `;
        row.addEventListener('click', () => {
            showTrainDetails(train);
        });
        tbody.appendChild(row);
    });
}

function sortTable(columnIndex) {
    const columns = ['number', 'name', 'source', 'destination', 'departure', 'arrival', 'status'];
    const column = columns[columnIndex];
    
    if (currentSort.column === column) {
        currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
        currentSort.column = column;
        currentSort.direction = 'asc';
    }
    
    trainsData.sort((a, b) => {
        let aVal = a[column];
        let bVal = b[column];
        
        if (column === 'departure' || column === 'arrival') {
            aVal = timeToMinutes(aVal);
            bVal = timeToMinutes(bVal);
        } else if (typeof aVal === 'string') {
            aVal = aVal.toLowerCase();
            bVal = bVal.toLowerCase();
        }
        
        if (currentSort.direction === 'asc') {
            return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
        } else {
            return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
        }
    });
    
    applyFilters();
}

function timeToMinutes(time) {
    const [hours, minutes] = time.split(':');
    return parseInt(hours) * 60 + parseInt(minutes);
}

// Search and Filters
function updateFilterOptions() {
    const sources = [...new Set(trainsData.map(t => t.source))].sort();
    const destinations = [...new Set(trainsData.map(t => t.destination))].sort();
    
    const sourceFilter = document.getElementById('sourceFilter');
    const destinationFilter = document.getElementById('destinationFilter');
    
    // Clear existing options except "All"
    sourceFilter.innerHTML = '<option value="">All Sources</option>';
    destinationFilter.innerHTML = '<option value="">All Destinations</option>';
    
    sources.forEach(source => {
        const option = document.createElement('option');
        option.value = source;
        option.textContent = source;
        sourceFilter.appendChild(option);
    });
    
    destinations.forEach(destination => {
        const option = document.createElement('option');
        option.value = destination;
        option.textContent = destination;
        destinationFilter.appendChild(option);
    });
}

function applyFilters() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const sourceFilter = document.getElementById('sourceFilter').value;
    const destinationFilter = document.getElementById('destinationFilter').value;
    const timeStart = document.getElementById('timeRangeStart').value;
    const timeEnd = document.getElementById('timeRangeEnd').value;
    
    let filtered = trainsData.filter(train => {
        // Search filter
        if (searchTerm && !train.number.toLowerCase().includes(searchTerm) && 
            !train.name.toLowerCase().includes(searchTerm)) {
            return false;
        }
        
        // Source filter
        if (sourceFilter && train.source !== sourceFilter) {
            return false;
        }
        
        // Destination filter
        if (destinationFilter && train.destination !== destinationFilter) {
            return false;
        }
        
        // Time range filter
        if (timeStart || timeEnd) {
            const trainTime = timeToMinutes(train.departure);
            if (timeStart && trainTime < timeToMinutes(timeStart)) {
                return false;
            }
            if (timeEnd && trainTime > timeToMinutes(timeEnd)) {
                return false;
            }
        }
        
        return true;
    });
    
    updateTable(filtered);
}

function clearFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('sourceFilter').value = '';
    document.getElementById('destinationFilter').value = '';
    document.getElementById('timeRangeStart').value = '';
    document.getElementById('timeRangeEnd').value = '';
    applyFilters();
}

// Train Details Modal
function showTrainDetails(train) {
    const modal = document.getElementById('trainDetailsModal');
    const modalContent = document.getElementById('modalContent');
    const modalTitle = document.getElementById('modalTrainName');
    
    modalTitle.textContent = `${train.name} (${train.number})`;
    modalContent.innerHTML = `
        <div style="display: grid; gap: 1rem; margin-top: 1rem;">
            <div><strong>Train Number:</strong> ${train.number}</div>
            <div><strong>Train Name:</strong> ${train.name}</div>
            ${train.route ? `<div><strong>Route:</strong> ${train.route}</div>` : ''}
            <div><strong>Source:</strong> ${train.source}</div>
            <div><strong>Destination:</strong> ${train.destination}</div>
            <div><strong>Departure Time:</strong> ${train.departure}</div>
            <div><strong>Arrival Time:</strong> ${train.arrival}</div>
            ${train.date ? `<div><strong>Date:</strong> ${train.date}</div>` : ''}
            <div><strong>Status:</strong> <span class="status-badge status-${train.status.toLowerCase().replace(/\s+/g, '-')}">${train.status}</span></div>
            ${train.delay > 0 ? `<div><strong>Delay:</strong> ${train.delay} minutes</div>` : ''}
        </div>
    `;
    
    modal.style.display = 'block';
}

// Admin Functions
function handleFormSubmit(e) {
    e.preventDefault();
    
    const trainData = {
        number: document.getElementById('trainNumber').value,
        name: document.getElementById('trainName').value,
        source: document.getElementById('source').value,
        destination: document.getElementById('destination').value,
        departure: document.getElementById('departureTime').value,
        arrival: document.getElementById('arrivalTime').value,
        status: document.getElementById('status').value,
        delay: parseInt(document.getElementById('delayMinutes').value) || 0
    };
    
    if (editingTrainId) {
        // Update existing train (preserve route and date if they exist)
        const index = trainsData.findIndex(t => t.id === editingTrainId);
        if (index !== -1) {
            trainsData[index] = { 
                ...trainsData[index], 
                ...trainData,
                route: trainsData[index].route || `${trainData.source}–${trainData.destination}`,
                date: trainsData[index].date || null
            };
        }
    } else {
        // Add new train
        trainsData.push({
            id: getNextId(),
            ...trainData,
            route: `${trainData.source}–${trainData.destination}`,
            date: null
        });
    }
    
    saveTrainsData();
    resetForm();
    updateTable();
    updateDashboard();
    updateFilterOptions();
    generateNotifications();
    
    // Switch to trains table to see the update
    switchSection('trainsTable');
}

function editTrain(id) {
    const train = trainsData.find(t => t.id === id);
    if (!train) return;
    
    editingTrainId = id;
    document.getElementById('formTitle').textContent = 'Edit Train';
    document.getElementById('trainNumber').value = train.number;
    document.getElementById('trainName').value = train.name;
    document.getElementById('source').value = train.source;
    document.getElementById('destination').value = train.destination;
    document.getElementById('departureTime').value = train.departure;
    document.getElementById('arrivalTime').value = train.arrival;
    document.getElementById('status').value = train.status;
    document.getElementById('delayMinutes').value = train.delay || 0;
    
    switchSection('adminPanel');
    
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function deleteTrain(id) {
    if (confirm('Are you sure you want to delete this train?')) {
        trainsData = trainsData.filter(t => t.id !== id);
        saveTrainsData();
        updateTable();
        updateDashboard();
        updateFilterOptions();
        generateNotifications();
    }
}

function resetForm() {
    editingTrainId = null;
    document.getElementById('trainForm').reset();
    document.getElementById('formTitle').textContent = 'Add New Train';
    document.getElementById('delayMinutes').value = 0;
}

// Notifications
function generateNotifications() {
    const notificationsList = document.getElementById('notificationsList');
    notificationsList.innerHTML = '';
    
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    
    // Generate notifications for delayed trains
    trainsData.filter(t => t.status === 'Delayed' && t.delay > 0).forEach(train => {
        const notification = createNotification(
            `Train ${train.number} (${train.name}) delayed by ${train.delay} minutes`,
            'delayed'
        );
        notificationsList.appendChild(notification);
    });
    
    // Generate notifications for upcoming trains (within 30 minutes)
    trainsData.filter(t => {
        const [hours, minutes] = t.departure.split(':');
        const trainTime = parseInt(hours) * 60 + parseInt(minutes);
        const timeDiff = trainTime - currentTime;
        return timeDiff >= 0 && timeDiff <= 30 && t.status !== 'Cancelled';
    }).forEach(train => {
        const [hours, minutes] = train.departure.split(':');
        const trainTime = parseInt(hours) * 60 + parseInt(minutes);
        const timeDiff = trainTime - currentTime;
        const notification = createNotification(
            `Train ${train.number} (${train.name}) departing in ${timeDiff} minutes`,
            'arriving'
        );
        notificationsList.appendChild(notification);
    });
    
    // Add some on-time notifications
    if (notificationsList.children.length === 0) {
        const onTimeCount = trainsData.filter(t => t.status === 'On-Time').length;
        if (onTimeCount > 0) {
            const notification = createNotification(
                `All systems operational. ${onTimeCount} trains running on time.`,
                'on-time'
            );
            notificationsList.appendChild(notification);
        }
    }
}

function createNotification(message, type) {
    const notification = document.createElement('div');
    notification.className = `notification-item ${type}`;
    notification.textContent = message;
    return notification;
}

// Auto Refresh
function startAutoRefresh() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
    }
    
    refreshInterval = setInterval(() => {
        if (autoRefreshEnabled) {
            updateDashboard();
            generateNotifications();
            
            // Check if we're on the trains table, update it too
            if (document.getElementById('trainsTable').classList.contains('active')) {
                applyFilters();
            }
        }
    }, 30000); // Refresh every 30 seconds
}

// Make functions available globally for onclick handlers
window.sortTable = sortTable;

