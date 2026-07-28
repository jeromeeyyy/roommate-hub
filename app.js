/**
 * RoomSync - Main Application Script
 * Features: Presence Board, Live Entry Logs, Roommate Chat, Chores, Expense Splitter, Groceries, Notice Board, and Broadcast Channel Sync.
 */

(function () {
  'use strict';

  // State Management
  const STORAGE_KEY = 'ROOMSYNC_APP_DATA_V1';
  const BROADCAST_CHANNEL_NAME = 'ROOMSYNC_LIVE_SYNC';

  // Default Demo Data
  const defaultState = {
    roomCode: '302',
    roomName: 'Room #302 Private Hub',
    currentUser: null,
    roommates: [
      { id: 'u1', name: 'Alex', avatar: '😎', status: 'in_room', statusNote: 'Working on laptop 💻', roomNo: 'Bed 1', lastUpdated: new Date().toISOString() },
      { id: 'u2', name: 'Jordan', avatar: '🎧', status: 'studying', statusNote: 'Library prep - Quiet plx', roomNo: 'Bed 2', lastUpdated: new Date(Date.now() - 3600000).toISOString() },
      { id: 'u3', name: 'Taylor', avatar: '🍕', status: 'out', statusNote: 'Grocery shopping 🛍️', roomNo: 'Bed 3', lastUpdated: new Date(Date.now() - 7200000).toISOString() },
      { id: 'u4', name: 'Sam', avatar: '😴', status: 'sleeping', statusNote: 'Do not disturb', roomNo: 'Bed 4', lastUpdated: new Date(Date.now() - 14400000).toISOString() }
    ],
    chatMessages: [
      { id: 'm1', authorId: 'u1', authorName: 'Alex', avatar: '😎', text: 'Hey roomies! Don\'t forget we have utility bills due this Friday! ⚡', timestamp: new Date(Date.now() - 7200000).toISOString(), type: 'user' },
      { id: 'm2', type: 'system', text: '🟢 Alex stepped into the room' },
      { id: 'm3', authorId: 'u3', authorName: 'Taylor', avatar: '🍕', text: 'Got it! I paid for the Wi-Fi yesterday, added it to Expenses 💰', timestamp: new Date(Date.now() - 3600000).toISOString(), type: 'user' }
    ],
    entryLogs: [
      { id: 'l1', name: 'Alex', status: 'in_room', text: '🟢 Entered Room', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
      { id: 'l2', name: 'Taylor', status: 'out', text: '🔴 Stepped Out', time: new Date(Date.now() - 7200000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
    ],
    chores: [
      { id: 'c1', title: 'Take out kitchen trash & recycling', assigneeId: 'u1', assigneeName: 'Alex', dueDate: '2026-07-30', completed: false },
      { id: 'c2', title: 'Clean bathroom sink and counter', assigneeId: 'u2', assigneeName: 'Jordan', dueDate: '2026-07-29', completed: true },
      { id: 'c3', title: 'Wipe down kitchen stove after dinner', assigneeId: 'u3', assigneeName: 'Taylor', dueDate: '2026-07-31', completed: false }
    ],
    expenses: [
      { id: 'e1', title: 'High Speed Wi-Fi Internet', amount: 60.00, paidById: 'u3', paidByName: 'Taylor', timestamp: '2026-07-25' },
      { id: 'e2', title: 'Paper Towels & Trash Bags', amount: 24.00, paidById: 'u1', paidByName: 'Alex', timestamp: '2026-07-26' }
    ],
    groceries: [
      { id: 'g1', title: 'Almond Milk 🥛', category: 'Essential', bought: false },
      { id: 'g2', title: 'Dishwasher Pods 🧼', category: 'Cleaning', bought: true },
      { id: 'g3', title: 'Coffee Beans ☕', category: 'Food', bought: false }
    ],
    notices: [
      { id: 'n1', title: 'Landlord Inspection Scheduled', content: 'Landlord will drop by on Thursday at 2 PM to inspect HVAC filters.', author: 'Alex', date: '2026-07-27' },
      { id: 'n2', title: 'AC Temperature Setting', content: 'Please keep thermostat at 74°F during daytime to avoid high electric bills!', author: 'Jordan', date: '2026-07-26' }
    ],
    firebaseConfig: null
  };

  let state = loadState();
  let syncChannel = null;

  // Initialize BroadcastChannel for cross-tab realtime sync
  if ('BroadcastChannel' in window) {
    syncChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    syncChannel.onmessage = (event) => {
      if (event.data && event.data.type === 'STATE_UPDATE') {
        state = event.data.state;
        saveStateLocally(state);
        renderApp();
      }
    };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Failed to load state from localStorage', e);
    }
    return defaultState;
  }

  function saveState(newState) {
    state = newState || state;
    saveStateLocally(state);
    if (syncChannel) {
      syncChannel.postMessage({ type: 'STATE_UPDATE', state: state });
    }
  }

  function saveStateLocally(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Could not save to localStorage', e);
    }
  }

  // DOM Elements Initialization
  document.addEventListener('DOMContentLoaded', () => {
    initApp();
  });

  function initApp() {
    setupNavigation();
    setupModals();
    setupEventListeners();

    // Check if user is logged in
    if (!state.currentUser) {
      showModal('modalRoomAccess');
      renderProfileSelector();
    } else {
      hideModal('modalRoomAccess');
      renderApp();
    }
  }

  // Render Everything
  function renderApp() {
    if (!state.currentUser) return;

    // Header updates
    document.getElementById('headerRoomName').textContent = state.roomName || 'Room Hub';
    document.getElementById('headerUserName').textContent = state.currentUser.name;
    document.getElementById('headerAvatar').textContent = state.currentUser.avatar;

    // Quick status dropdown setup
    const userInList = state.roommates.find(r => r.id === state.currentUser.id);
    if (userInList) {
      document.getElementById('quickStatusSelect').value = userInList.status;
    }

    renderPresenceBoard();
    renderChat();
    renderChores();
    renderExpenses();
    renderGroceries();
    renderBulletin();
  }

  // Navigation Tabs Logic
  function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const tabContents = document.querySelectorAll('.tab-content');

    navItems.forEach(item => {
      item.addEventListener('click', () => {
        const targetTab = item.getAttribute('data-tab');

        navItems.forEach(n => n.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));

        item.classList.add('active');
        document.getElementById(`tab-${targetTab}`).classList.add('active');
      });
    });
  }

  // Presence Board Rendering & Room Entry Feature
  function renderPresenceBoard() {
    const grid = document.getElementById('presenceGrid');
    const entryList = document.getElementById('entryLogList');
    grid.innerHTML = '';
    entryList.innerHTML = '';

    let homeCount = 0;

    state.roommates.forEach(r => {
      if (r.status === 'in_room') homeCount++;

      const statusLabels = {
        in_room: '🟢 In Room',
        out: '🔴 Out',
        studying: '🟡 Studying / DND',
        sleeping: '🌙 Sleeping',
        back_soon: '⏱️ Back Soon'
      };

      const card = document.createElement('div');
      card.className = `glass-card roommate-card status-${r.status}`;
      card.innerHTML = `
        <div class="roommate-header">
          <div class="roommate-avatar">${r.avatar}</div>
          <div class="roommate-info">
            <h3>${r.name}</h3>
            <span class="roommate-sub">${r.roomNo || 'Roommate'}</span>
          </div>
        </div>
        <div class="status-tag ${r.status}">
          ${statusLabels[r.status] || r.status}
        </div>
        ${r.statusNote ? `<div class="status-note">"${escapeHTML(r.statusNote)}"</div>` : ''}
        <div class="last-update">Updated ${formatTimeAgo(r.lastUpdated)}</div>
      `;
      grid.appendChild(card);
    });

    document.getElementById('homeCountBadge').textContent = homeCount;

    // Render Entry Logs
    if (state.entryLogs.length === 0) {
      entryList.innerHTML = '<div class="log-item">No recent room entry updates.</div>';
    } else {
      state.entryLogs.slice(0, 10).forEach(log => {
        const item = document.createElement('div');
        item.className = 'log-item';
        item.innerHTML = `
          <span><strong>${escapeHTML(log.name)}</strong>: ${escapeHTML(log.text)}</span>
          <span class="log-time">${log.time}</span>
        `;
        entryList.appendChild(item);
      });
    }
  }

  // Live Presence Update Action
  function updateMyPresence(newStatus, note = '') {
    if (!state.currentUser) return;

    const index = state.roommates.findIndex(r => r.id === state.currentUser.id);
    const oldStatus = index !== -1 ? state.roommates[index].status : '';

    const updatedUser = {
      id: state.currentUser.id,
      name: state.currentUser.name,
      avatar: state.currentUser.avatar,
      status: newStatus,
      statusNote: note,
      roomNo: state.currentUser.roomNo || 'Roommate',
      lastUpdated: new Date().toISOString()
    };

    if (index !== -1) {
      state.roommates[index] = updatedUser;
    } else {
      state.roommates.push(updatedUser);
    }

    // Add entry log & broadcast to room chat
    const statusTextMap = {
      in_room: '🟢 stepped into the room!',
      out: '🔴 stepped out of the room.',
      studying: '🟡 set status to Studying / DND',
      sleeping: '🌙 set status to Sleeping',
      back_soon: '⏱️ set status to Returning Soon'
    };

    const actionText = statusTextMap[newStatus] || `updated status to ${newStatus}`;

    // Add log
    state.entryLogs.unshift({
      id: 'l_' + Date.now(),
      name: state.currentUser.name,
      status: newStatus,
      text: actionText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    // Add system notification in Chat Feed
    state.chatMessages.push({
      id: 'm_' + Date.now(),
      type: 'system',
      text: `${state.currentUser.avatar} ${state.currentUser.name} ${actionText}`
    });

    saveState();
    renderApp();
  }

  // Chat Module
  function renderChat() {
    const chatContainer = document.getElementById('chatMessages');
    chatContainer.innerHTML = '';

    state.chatMessages.forEach(msg => {
      if (msg.type === 'system') {
        const sysDiv = document.createElement('div');
        sysDiv.className = 'system-event-message';
        sysDiv.textContent = msg.text;
        chatContainer.appendChild(sysDiv);
      } else {
        const isMine = state.currentUser && msg.authorId === state.currentUser.id;
        const msgDiv = document.createElement('div');
        msgDiv.className = `message-bubble ${isMine ? 'my-message' : ''}`;
        msgDiv.innerHTML = `
          <div class="message-avatar">${msg.avatar || '👤'}</div>
          <div class="message-content">
            <div class="message-author">${escapeHTML(msg.authorName)}</div>
            <div class="message-text">${escapeHTML(msg.text)}</div>
            <div class="message-time">${new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        `;
        chatContainer.appendChild(msgDiv);
      }
    });

    chatContainer.scrollTop = chatContainer.scrollHeight;
  }

  // Chores Module
  function renderChores() {
    const list = document.getElementById('choresList');
    list.innerHTML = '';

    let pendingCount = 0;
    let completedCount = 0;
    const karmaMap = {};

    state.chores.forEach(chore => {
      if (chore.completed) {
        completedCount++;
        karmaMap[chore.assigneeName] = (karmaMap[chore.assigneeName] || 0) + 1;
      } else {
        pendingCount++;
      }

      const item = document.createElement('div');
      item.className = `chore-item ${chore.completed ? 'done' : ''}`;
      item.innerHTML = `
        <div class="chore-info">
          <input type="checkbox" class="chore-checkbox" data-id="${chore.id}" ${chore.completed ? 'checked' : ''}>
          <div>
            <strong>${escapeHTML(chore.title)}</strong>
            <div style="font-size:0.75rem; color:var(--text-muted)">Due: ${chore.dueDate || 'Flexible'}</div>
          </div>
        </div>
        <span class="chore-assignee">👤 ${escapeHTML(chore.assigneeName)}</span>
      `;
      list.appendChild(item);
    });

    document.getElementById('statPendingChores').textContent = pendingCount;
    document.getElementById('statCompletedChores').textContent = completedCount;

    // MVP Clean Roommate calculation
    let topCleaner = 'None';
    let maxKarma = 0;
    Object.keys(karmaMap).forEach(name => {
      if (karmaMap[name] > maxKarma) {
        maxKarma = karmaMap[name];
        topCleaner = name;
      }
    });
    document.getElementById('statTopCleaner').textContent = topCleaner;

    // Add checkbox handlers
    list.querySelectorAll('.chore-checkbox').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const id = e.target.getAttribute('data-id');
        const targetChore = state.chores.find(c => c.id === id);
        if (targetChore) {
          targetChore.completed = e.target.checked;
          saveState();
          renderApp();
        }
      });
    });
  }

  // Expenses & Equal Debt Calculator
  function renderExpenses() {
    const expList = document.getElementById('expenseList');
    const settleList = document.getElementById('settlementList');
    expList.innerHTML = '';
    settleList.innerHTML = '';

    const balances = {}; // { roommateName: balance }
    state.roommates.forEach(r => balances[r.name] = 0);

    let totalExpensePool = 0;

    state.expenses.forEach(exp => {
      totalExpensePool += Number(exp.amount);
      const paidBy = exp.paidByName;
      balances[paidBy] = (balances[paidBy] || 0) + Number(exp.amount);

      const item = document.createElement('div');
      item.className = 'expense-item';
      item.innerHTML = `
        <div>
          <strong>${escapeHTML(exp.title)}</strong>
          <div style="font-size:0.75rem; color:var(--text-muted)">Paid by ${escapeHTML(paidBy)} on ${exp.timestamp}</div>
        </div>
        <div class="expense-amount">$${Number(exp.amount).toFixed(2)}</div>
      `;
      expList.appendChild(item);
    });

    // Calculate Equal Share per Roommate
    const numRoommates = state.roommates.length || 1;
    const equalShare = totalExpensePool / numRoommates;

    // Calculate Net Balances (Paid - Fair Share)
    const netBalances = {};
    state.roommates.forEach(r => {
      netBalances[r.name] = (balances[r.name] || 0) - equalShare;
    });

    // Generate "Who Owes Who" settlements
    const debtors = [];
    const creditors = [];

    Object.keys(netBalances).forEach(name => {
      const bal = netBalances[name];
      if (bal < -0.01) debtors.push({ name, amount: -bal });
      else if (bal > 0.01) creditors.push({ name, amount: bal });
    });

    if (debtors.length === 0 && creditors.length === 0) {
      settleList.innerHTML = '<div class="settlement-item">✅ All room expenses are settled!</div>';
    } else {
      let i = 0, j = 0;
      while (i < debtors.length && j < creditors.length) {
        const debtor = debtors[i];
        const creditor = creditors[j];

        const amountToPay = Math.min(debtor.amount, creditor.amount);

        const div = document.createElement('div');
        div.className = 'settlement-item';
        div.innerHTML = `
          <span>💸 <strong>${debtor.name}</strong> owes <strong>${creditor.name}</strong></span>
          <span class="settlement-amount">$${amountToPay.toFixed(2)}</span>
        `;
        settleList.appendChild(div);

        debtor.amount -= amountToPay;
        creditor.amount -= amountToPay;

        if (debtor.amount < 0.01) i++;
        if (creditor.amount < 0.01) j++;
      }
    }
  }

  // Groceries Module
  function renderGroceries() {
    const list = document.getElementById('groceryList');
    list.innerHTML = '';

    state.groceries.forEach(item => {
      const div = document.createElement('div');
      div.className = 'grocery-item';
      div.innerHTML = `
        <div style="display:flex; align-items:center; gap:0.6rem;">
          <input type="checkbox" class="grocery-cb" data-id="${item.id}" ${item.bought ? 'checked' : ''}>
          <span style="${item.bought ? 'text-decoration:line-through; opacity:0.6;' : ''}">
            ${escapeHTML(item.title)}
          </span>
        </div>
        <span class="badge" style="background:rgba(255,255,255,0.1); color:var(--text-muted);">${item.category}</span>
      `;
      list.appendChild(div);
    });

    list.querySelectorAll('.grocery-cb').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const id = e.target.getAttribute('data-id');
        const target = state.groceries.find(g => g.id === id);
        if (target) {
          target.bought = e.target.checked;
          saveState();
          renderApp();
        }
      });
    });
  }

  // Bulletin Notice Board
  function renderBulletin() {
    const list = document.getElementById('noticesList');
    list.innerHTML = '';

    state.notices.forEach(n => {
      const card = document.createElement('div');
      card.className = 'notice-card';
      card.innerHTML = `
        <h4>📌 ${escapeHTML(n.title)}</h4>
        <p style="font-size:0.9rem; margin-top:0.3rem;">${escapeHTML(n.content)}</p>
        <div style="font-size:0.75rem; color:var(--text-dim); margin-top:0.4rem;">Posted by ${escapeHTML(n.author)} on ${n.date}</div>
      `;
      list.appendChild(card);
    });
  }

  // Event Listeners & Modals Setup
  function setupEventListeners() {
    // Quick status check-in button in header
    document.getElementById('btnQuickCheckIn').addEventListener('click', () => {
      const selectedStatus = document.getElementById('quickStatusSelect').value;
      updateMyPresence(selectedStatus, 'Checked in from header');
    });

    document.getElementById('btnUpdateMyStatus').addEventListener('click', () => {
      showModal('modalUpdateStatus');
    });

    // Chat submit
    document.getElementById('chatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('chatInput');
      const val = input.value.trim();
      if (!val || !state.currentUser) return;

      state.chatMessages.push({
        id: 'm_' + Date.now(),
        authorId: state.currentUser.id,
        authorName: state.currentUser.name,
        avatar: state.currentUser.avatar,
        text: val,
        timestamp: new Date().toISOString(),
        type: 'user'
      });

      input.value = '';
      saveState();
      renderApp();
    });

    // Quick emoji bar
    document.querySelectorAll('.quick-emoji').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById('chatInput');
        input.value += btn.textContent;
        input.focus();
      });
    });

    // Modal Form Submissions
    document.getElementById('formUpdateStatus').addEventListener('submit', (e) => {
      e.preventDefault();
      const status = document.getElementById('modalStatusSelect').value;
      const note = document.getElementById('inputStatusNote').value.trim();
      updateMyPresence(status, note);
      hideModal('modalUpdateStatus');
    });

    // Add Chore
    document.getElementById('btnAddChoreModal').addEventListener('click', () => {
      populateAssigneeDropdowns();
      showModal('modalAddChore');
    });

    document.getElementById('formAddChore').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('inputChoreTitle').value.trim();
      const assigneeId = document.getElementById('selectChoreAssignee').value;
      const assignee = state.roommates.find(r => r.id === assigneeId) || { name: 'Unassigned' };
      const dueDate = document.getElementById('inputChoreDueDate').value;

      if (title) {
        state.chores.push({
          id: 'c_' + Date.now(),
          title,
          assigneeId,
          assigneeName: assignee.name,
          dueDate,
          completed: false
        });
        saveState();
        renderApp();
        hideModal('modalAddChore');
        document.getElementById('formAddChore').reset();
      }
    });

    // Add Expense
    document.getElementById('btnAddExpenseModal').addEventListener('click', () => {
      populateAssigneeDropdowns();
      showModal('modalAddExpense');
    });

    document.getElementById('formAddExpense').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('inputExpenseTitle').value.trim();
      const amount = parseFloat(document.getElementById('inputExpenseAmount').value);
      const paidById = document.getElementById('selectExpensePaidBy').value;
      const paidBy = state.roommates.find(r => r.id === paidById) || { name: 'Someone' };

      if (title && !isNaN(amount)) {
        state.expenses.push({
          id: 'e_' + Date.now(),
          title,
          amount,
          paidById,
          paidByName: paidBy.name,
          timestamp: new Date().toLocaleDateString()
        });

        // Add notice to chat
        state.chatMessages.push({
          id: 'm_' + Date.now(),
          type: 'system',
          text: `💰 ${paidBy.name} added shared expense: "${title}" ($${amount.toFixed(2)})`
        });

        saveState();
        renderApp();
        hideModal('modalAddExpense');
        document.getElementById('formAddExpense').reset();
      }
    });

    // Add Grocery
    document.getElementById('formAddGrocery').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('groceryInput').value.trim();
      const category = document.getElementById('groceryCategorySelect').value;

      if (title) {
        state.groceries.push({
          id: 'g_' + Date.now(),
          title,
          category,
          bought: false
        });
        saveState();
        renderApp();
        document.getElementById('formAddGrocery').reset();
      }
    });

    // Add Notice
    document.getElementById('btnAddNoticeModal').addEventListener('click', () => {
      showModal('modalAddNotice');
    });

    document.getElementById('formAddNotice').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('inputNoticeTitle').value.trim();
      const content = document.getElementById('inputNoticeContent').value.trim();

      if (title && content) {
        state.notices.unshift({
          id: 'n_' + Date.now(),
          title,
          content,
          author: state.currentUser ? state.currentUser.name : 'Roommate',
          date: new Date().toLocaleDateString()
        });
        saveState();
        renderApp();
        hideModal('modalAddNotice');
        document.getElementById('formAddNotice').reset();
      }
    });

    // Copy Wi-Fi & info handlers
    document.querySelectorAll('.btn-copy').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-copy');
        const text = document.getElementById(targetId).textContent;
        navigator.clipboard.writeText(text).then(() => {
          btn.textContent = 'Copied! ✅';
          setTimeout(() => btn.textContent = 'Copy 📋', 2000);
        });
      });
    });

    // Switch Profile / Settings Button
    document.getElementById('btnSwitchProfile').addEventListener('click', () => {
      renderProfileSelector();
      showModal('modalRoomAccess');
    });

    // Clear Chat
    document.getElementById('btnClearChat').addEventListener('click', () => {
      if (confirm('Clear room chat history?')) {
        state.chatMessages = [{ type: 'system', text: 'Chat history was reset by roommate.' }];
        saveState();
        renderApp();
      }
    });
  }

  // Profile Selector & Room Login
  function renderProfileSelector() {
    const container = document.getElementById('profileSelector');
    container.innerHTML = '';

    state.roommates.forEach(r => {
      const chip = document.createElement('div');
      chip.className = `profile-chip ${state.currentUser && state.currentUser.id === r.id ? 'selected' : ''}`;
      chip.setAttribute('data-id', r.id);
      chip.innerHTML = `
        <span style="font-size:1.5rem;">${r.avatar}</span>
        <strong style="font-size:0.85rem; margin-top:0.2rem;">${r.name}</strong>
      `;
      chip.addEventListener('click', () => {
        document.querySelectorAll('.profile-chip').forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        chip.dataset.selectedId = r.id;
      });
      container.appendChild(chip);
    });

    // Room Code Auth Form submit
    document.getElementById('formRoomAccess').onsubmit = (e) => {
      e.preventDefault();
      const enteredCode = document.getElementById('inputRoomCode').value.trim();
      
      if (enteredCode !== state.roomCode) {
        alert('Invalid Room Passcode! Default is: 302');
        return;
      }

      const selectedChip = container.querySelector('.profile-chip.selected');
      const customName = document.getElementById('inputCustomName').value.trim();
      const customAvatar = document.getElementById('inputCustomAvatar').value.trim() || '🐱';

      if (customName) {
        const newUser = {
          id: 'u_' + Date.now(),
          name: customName,
          avatar: customAvatar,
          status: 'in_room',
          statusNote: 'Just joined RoomSync!',
          roomNo: 'Roommate',
          lastUpdated: new Date().toISOString()
        };
        state.roommates.push(newUser);
        state.currentUser = newUser;
      } else if (selectedChip) {
        const selectedId = selectedChip.getAttribute('data-id');
        state.currentUser = state.roommates.find(r => r.id === selectedId);
      } else {
        alert('Please select who you are or type a new roommate name!');
        return;
      }

      saveState();
      hideModal('modalRoomAccess');
      renderApp();
    };
  }

  function populateAssigneeDropdowns() {
    const choreSelect = document.getElementById('selectChoreAssignee');
    const expSelect = document.getElementById('selectExpensePaidBy');

    choreSelect.innerHTML = '';
    expSelect.innerHTML = '';

    state.roommates.forEach(r => {
      choreSelect.innerHTML += `<option value="${r.id}">${r.avatar} ${r.name}</option>`;
      expSelect.innerHTML += `<option value="${r.id}">${r.avatar} ${r.name}</option>`;
    });
  }

  // Modal Controls
  function setupModals() {
    document.querySelectorAll('.btn-close-modal, [data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        const modalId = btn.getAttribute('data-close');
        if (modalId) hideModal(modalId);
      });
    });
  }

  function showModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  function hideModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  }

  // Helper Functions
  function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }

  function formatTimeAgo(isoDateStr) {
    if (!isoDateStr) return 'recently';
    const seconds = Math.floor((new Date() - new Date(isoDateStr)) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  }

})();
