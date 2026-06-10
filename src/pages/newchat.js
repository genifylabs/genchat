// Search Users and Chat Launcher screen

import { auth } from '../firebase.js';
import { searchAllUsers, createChat } from '../db.js';
import { showToast } from '../components/dialogs.js';

export function renderNewChat(container) {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) return;

  let activeMode = 'direct'; // 'direct' or 'group_build'
  let selectedGroupMembers = []; // array of user objects
  let usersList = []; // searched users list

  container.className = "flex flex-col h-full bg-[#0a1628] text-white overflow-hidden relative safe-bottom";

  // Glow layout
  const glow = document.createElement('div');
  glow.className = "absolute inset-0 radial-glow pointer-events-none";
  container.appendChild(glow);

  container.innerHTML = `
    <!-- Header -->
    <header class="flex items-center justify-between px-6 pt-6 pb-2 z-10 select-none">
      <div class="flex items-center gap-3">
        <button id="newchat-back-btn" class="touch-target text-slate-400 hover:text-white">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7"/></svg>
        </button>
        <h1 class="text-lg font-bold tracking-wide" id="newchat-title">New Secure Chat</h1>
      </div>
      <button id="group-toggle-btn" class="px-4 py-1.5 bg-blue-600/25 border border-blue-500/30 hover:bg-blue-600/50 text-[11px] font-semibold text-blue-400 rounded-full transition-all active:scale-95">
        Create Group
      </button>
    </header>

    <!-- Search Zone -->
    <div class="px-6 py-3 z-10">
      <div class="relative flex items-center mb-2">
        <span class="absolute left-4 text-slate-400">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        </span>
        <input type="text" id="user-search-input" placeholder="Type name or email address..." class="w-full pl-11 pr-4 py-3 text-xs rounded-2xl glass-panel glass-input outline-none focus:border-blue-500/50 transition-all duration-300">
      </div>
      
      <!-- Collapsible Group Creator Metadata Panel -->
      <div id="group-meta-card" class="hidden glass-panel p-4 rounded-2xl border border-white/5 space-y-3 mt-4 animate-sheet-up">
        <span class="text-[9px] text-blue-400 uppercase tracking-widest font-bold">Group Metadata Setup</span>
        <div class="flex gap-3">
          <div class="w-12 h-12 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 flex items-center justify-center text-2xl cursor-pointer select-none relative" id="group-emoji-avatar" title="Change Group Emoji">
            💬
          </div>
          <input type="text" id="group-name-input" placeholder="Enter Group name (e.g. Genify Techs)..." class="flex-1 px-4 py-2 text-xs rounded-xl glass-input outline-none border border-white/5">
        </div>
        
        <!-- Drawer Selected Counts badges -->
        <div class="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-white/5">
          <span id="group-members-lbl">0 Members Selected</span>
          <button id="group-launch-btn" class="px-4 py-1.5 bg-green-600 hover:bg-green-500 text-white rounded-full text-[10px] font-semibold flex items-center gap-1">Launch Group</button>
        </div>
      </div>
    </div>

    <!-- User lists dynamic panel container -->
    <div class="flex-1 overflow-y-auto no-scrollbar px-6 pb-24 z-10" id="users-feed">
      <div class="text-slate-400 text-xs py-16 text-center">
        Type above to uncover members on GenChat network.
      </div>
    </div>

    <!-- Navigation Tab bar -->
    <nav class="absolute bottom-0 left-0 right-0 h-20 frosted-nav flex items-center justify-around px-4 z-20">
      <button id="nav-chats-btn" class="flex flex-col items-center gap-1 active:scale-95 transition-all text-slate-400 hover:text-slate-200">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm1-13v4h3v2h-5V8h2z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-medium">Chats</span>
      </button>
      <button class="flex flex-col items-center gap-1 active:scale-95 transition-all text-blue-500">
        <svg class="w-5 h-5 filter drop-shadow-[0_0_8px_rgba(37,99,235,0.4)]" fill="currentColor" viewBox="0 0 24 24"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-semibold text-blue-500">Search</span>
      </button>
      <button id="nav-profile-btn" class="flex flex-col items-center gap-1 active:scale-95 transition-all text-slate-400 hover:text-slate-200">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-medium">Profile</span>
      </button>
      <button id="nav-settings-btn" class="flex flex-col items-center gap-1 active:scale-95 transition-all text-slate-400 hover:text-slate-200">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-medium">Settings</span>
      </button>
    </nav>
  `;

  // Go back click
  container.querySelector('#newchat-back-btn').addEventListener('click', () => {
    window.navigateTo('chats');
  });

  const searchInput = container.querySelector('#user-search-input');
  const feed = container.querySelector('#users-feed');

  // Trigger search actions
  let currentSearchText = '';
  const performSearch = async () => {
    if (!currentSearchText) {
      feed.innerHTML = `
        <div class="text-slate-400 text-xs py-16 text-center">
          Type above to uncover members on GenChat network.
        </div>
      `;
      return;
    }

    feed.innerHTML = `
      <div class="flex justify-center items-center h-48">
        <div class="w-6 h-6 border-2 border-blue-500 border-t-transparent animate-spin rounded-full"></div>
      </div>
    `;

    usersList = await searchAllUsers(currentSearchText);
    renderResults();
  };

  searchInput.addEventListener('input', (e) => {
    currentSearchText = e.target.value.trim();
    performSearch();
  });

  // Group selector modes toggle
  const groupToggleBtn = container.querySelector('#group-toggle-btn');
  const groupMeta = container.querySelector('#group-meta-card');
  const titleHeader = container.querySelector('#newchat-title');

  groupToggleBtn.addEventListener('click', () => {
    if (activeMode === 'direct') {
      activeMode = 'group_build';
      groupToggleBtn.innerText = 'Cancel Group';
      groupToggleBtn.className = "px-4 py-1.5 bg-red-600/20 border border-red-500/30 text-[11px] font-semibold text-red-400 rounded-full transition-all active:scale-95";
      groupMeta.classList.remove('hidden');
      titleHeader.innerText = 'Create GenGroup';
    } else {
      activeMode = 'direct';
      groupToggleBtn.innerText = 'Create Group';
      groupToggleBtn.className = "px-4 py-1.5 bg-blue-600/25 border border-blue-500/30 hover:bg-blue-600/50 text-[11px] font-semibold text-blue-400 rounded-full transition-all active:scale-95";
      groupMeta.classList.add('hidden');
      titleHeader.innerText = 'New Secure Chat';
      selectedGroupMembers = [];
    }
    renderResults();
  });

  // Change group icon emoji
  const groupEmojiBtn = container.querySelector('#group-emoji-avatar');
  const emojis = ['💬', '🚀', '🔥', '💻', '💡', '🏆', '🎉', '🌟', '👾', '🎨'];
  let currentEmojiIdx = 0;
  groupEmojiBtn.addEventListener('click', () => {
    currentEmojiIdx = (currentEmojiIdx + 1) % emojis.length;
    groupEmojiBtn.innerText = emojis[currentEmojiIdx];
  });

  // Create real-time Group thread
  container.querySelector('#group-launch-btn').addEventListener('click', async () => {
    const groupNameInput = container.querySelector('#group-name-input').value.trim();
    if (!groupNameInput) {
      showToast("Please assign a valid group identifier name.", "warning");
      return;
    }
    if (selectedGroupMembers.length === 0) {
      showToast("Groups require at least 1 other valid network member.", "warning");
      return;
    }

    const membersUIDs = [currentUid, ...selectedGroupMembers.map(u => u.uid)];
    const emojiSymbol = groupEmojiBtn.innerText;
    const launchAvatarUrl = `https://api.dicebear.com/7.x/initials/svg?seed=${groupNameInput}&icon=chat`;

    const chatId = await createChat('group', membersUIDs, {
      name: `${emojiSymbol} ${groupNameInput}`,
      photo: launchAvatarUrl
    });

    if (chatId) {
      window.navigateTo('chat', { chatId, title: `${emojiSymbol} ${groupNameInput}`, avatar: launchAvatarUrl });
    }
  });

  // Render list rows matching Search users
  function renderResults() {
    if (usersList.length === 0) {
      if (currentSearchText) {
        feed.innerHTML = `
          <div class="text-slate-400 text-xs py-16 text-center">
            No secure network users match "${currentSearchText}"
          </div>
        `;
      }
      return;
    }

    feed.innerHTML = '';
    usersList.forEach((user) => {
      const isSelected = selectedGroupMembers.some(u => u.uid === user.uid);
      const row = document.createElement('div');
      row.className = `glass-panel p-4 mb-3 rounded-2xl flex items-center justify-between cursor-pointer hover-scale ${isSelected ? 'border border-blue-500/50 bg-blue-500/5' : 'border border-white/5'}`;
      
      row.innerHTML = `
        <div class="flex items-center gap-4">
          <div class="w-11 h-11 rounded-full overflow-hidden border border-white/5 bg-slate-900 neumorphic-inset">
            <img src="${user.photoURL}" alt="Discovered User" class="w-full h-full object-cover">
          </div>
          <div>
            <h3 class="text-xs font-semibold text-white leading-tight">${user.displayName}</h3>
            <p class="text-[10px] text-slate-400 truncate mt-0.5">${user.email}</p>
          </div>
        </div>

        <div>
          ${activeMode === 'group_build' ? `
            <div class="w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? 'border-green-500 bg-green-500 text-white' : 'border-slate-500'}">
              ${isSelected ? '✓' : ''}
            </div>
          ` : `
            <div class="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 flex items-center justify-center">
              <svg class="w-4 h-4 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
            </div>
          `}
        </div>
      `;

      // Select row action
      row.addEventListener('click', async () => {
        if (activeMode === 'group_build') {
          if (isSelected) {
            selectedGroupMembers = selectedGroupMembers.filter(u => u.uid !== user.uid);
          } else {
            selectedGroupMembers.push(user);
          }
          container.querySelector('#group-members-lbl').innerText = `${selectedGroupMembers.length} Members Selected`;
          renderResults();
        } else {
          // Direct chat creation & launch
          const chatId = await createChat('private', [currentUid, user.uid]);
          if (chatId) {
            window.navigateTo('chat', { 
              chatId, 
              title: user.displayName, 
              avatar: user.photoURL,
              otherUid: user.uid 
            });
          }
        }
      });

      feed.appendChild(row);
    });
  }

  // Navigation binders
  container.querySelector('#nav-chats-btn').addEventListener('click', () => window.navigateTo('chats'));
  container.querySelector('#nav-profile-btn').addEventListener('click', () => window.navigateTo('profile'));
  container.querySelector('#nav-settings-btn').addEventListener('click', () => window.navigateTo('settings'));
}
