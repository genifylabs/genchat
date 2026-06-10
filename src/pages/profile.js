// User Profile, status updates, and bookmark collection view

import { auth } from '../firebase.js';
import { subscribeToUserProfile, updateUserProfile, fetchUserBookmarks } from '../db.js';
import { uploadProfilePhoto } from '../storage.js';
import { showToast, showConfirm, showPrompt } from '../components/dialogs.js';

export function renderProfile(container, params = null) {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) return;

  const targetUid = params?.uid || currentUid;
  const isOwnProfile = targetUid === currentUid;

  let activeUserProfile = null;
  let bookmarkedMessages = [];

  container.className = "flex flex-col h-full bg-[#0a1628] text-white overflow-hidden relative safe-bottom";

  // Glow layer
  const glow = document.createElement('div');
  glow.className = "absolute inset-0 radial-glow pointer-events-none";
  container.appendChild(glow);

  container.innerHTML = `
    <!-- Header -->
    <header class="flex items-center justify-between px-6 pt-6 pb-2 z-10 select-none">
      <div class="flex items-center gap-3">
        <button id="profile-back-btn" class="touch-target text-slate-400 hover:text-white">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7"/></svg>
        </button>
        <h1 class="text-lg font-bold tracking-wide">${isOwnProfile ? 'Your Profile' : 'Contact Sheet'}</h1>
      </div>
    </header>

    <!-- Main Workspace Scrollable Container -->
    <div class="flex-1 overflow-y-auto no-scrollbar px-6 pb-32 z-10 space-y-6">
      
      <!-- Avatar Card block -->
      <div class="flex flex-col items-center justify-center text-center py-4">
        <div class="relative group cursor-pointer" id="avatar-container">
          <div class="w-28 h-28 rounded-full overflow-hidden border-2 border-blue-500 shadow-xl neumorphic-inset bg-slate-900">
            <img id="profile-avatar" src="https://api.dicebear.com/7.x/bottts/svg?seed=${targetUid}" alt="Avatar profile representation" class="w-full h-full object-cover">
          </div>
          ${isOwnProfile ? `
            <div class="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
            </div>
            <input type="file" id="avatar-input" accept="image/*" class="hidden">
          ` : ''}
        </div>

        <div class="mt-4 space-y-1 w-full max-w-sm px-4">
          <!-- Inline Editable Name -->
          <div class="flex items-center justify-center gap-2">
            <h2 id="profile-display-name" class="text-lg font-bold truncate tracking-wide text-white">Genify Member</h2>
            ${isOwnProfile ? `
              <button id="edit-name-btn" class="text-slate-400 hover:text-white" title="Rename Account">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>
              </button>
            ` : ''}
          </div>
          <p id="profile-email-desc" class="text-xs text-slate-400">member@meetgenify.app</p>
        </div>
      </div>

      <!-- Breathing Pulse Currently Status Box -->
      <div class="glass-panel p-5 rounded-3xl border border-white/5 space-y-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 bg-blue-500 rounded-full animate-breathing-pulse"></span>
            <span class="text-[10px] text-blue-400 uppercase tracking-widest font-semibold">Currently Status</span>
          </div>
          ${isOwnProfile ? `
            <button id="clear-status-btn" class="text-[10px] text-slate-400 hover:text-red-400 font-medium">Clear Status</button>
          ` : ''}
        </div>

        <div class="pt-1">
          ${isOwnProfile ? `
            <div class="flex gap-2.5">
              <input type="text" id="status-edit-input" maxlength="60" placeholder="Set public status (e.g. 🧘 focusing, 💻 coding)..." class="flex-1 px-4 py-2.5 text-xs rounded-xl glass-input outline-none border border-white/5 font-medium">
              <button id="save-status-btn" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-xs font-semibold rounded-xl text-white">Update</button>
            </div>
          ` : `
            <p id="currently-status-para" class="text-sm italic text-slate-300">"No public status trace currently set"</p>
          `}
        </div>
      </div>

      <!-- Bookmarked section or mutual links depending on profile level ownership -->
      ${isOwnProfile ? `
        <!-- Bookmarked messages list -->
        <div class="space-y-4">
          <div class="flex items-center justify-between px-1">
            <h3 class="text-xs uppercase tracking-widest text-slate-400 font-bold">Bookmarked Clippings</h3>
            <span id="bookmarks-count-badge" class="px-2 py-0.5 bg-white/5 border border-white/5 rounded text-[10px] text-slate-300">0 Items</span>
          </div>

          <div id="bookmarks-feed" class="space-y-3">
            <div class="flex justify-center p-8">
              <div class="w-6 h-6 border-2 border-blue-500 border-t-transparent animate-spin rounded-full"></div>
            </div>
          </div>
        </div>
      ` : `
        <!-- Mutual threads button launcher -->
        <button id="start-private-chat-btn" class="w-full py-3.5 bg-blue-600 hover:bg-blue-500 rounded-2xl font-semibold shadow-lg shadow-blue-600/20 active:scale-95 transition-all text-sm">
          Launch Encrypted Chat
        </button>
      `}

    </div>

    <!-- Navigation Tab bar -->
    <nav class="absolute bottom-0 left-0 right-0 h-20 frosted-nav flex items-center justify-around px-4 z-20 select-none">
      <button id="nav-chats-btn" class="flex flex-col items-center gap-1 active:scale-95 transition-all text-slate-400 hover:text-slate-200">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm1-13v4h3v2h-5V8h2z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-medium">Chats</span>
      </button>
      <button id="nav-search-btn" class="flex flex-col items-center gap-1 active:scale-95 transition-all text-slate-400 hover:text-slate-200">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-medium">Search</span>
      </button>
      <button class="flex flex-col items-center gap-1 active:scale-95 transition-all text-blue-500">
        <svg class="w-5 h-5 filter drop-shadow-[0_0_8px_rgba(37,99,235,0.4)]" fill="currentColor" viewBox="0 0 24 24"><path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-semibold">Profile</span>
      </button>
      <button id="nav-settings-btn" class="flex flex-col items-center gap-1 active:scale-95 transition-all text-slate-400 hover:text-slate-200">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-medium">Settings</span>
      </button>
    </nav>
  `;

  // General profile sync elements setup
  const avatarImg = container.querySelector('#profile-avatar');
  const nameLabel = container.querySelector('#profile-display-name');
  const emailLabel = container.querySelector('#profile-email-desc');

  // Go Back
  container.querySelector('#profile-back-btn').addEventListener('click', () => {
    window.navigateTo('chats');
  });

  const unsubscribeProfile = subscribeToUserProfile(targetUid, (profile) => {
    if (profile) {
      activeUserProfile = profile;
      nameLabel.innerText = profile.displayName || 'Unrevealed';
      emailLabel.innerText = profile.email || 'hidden';
      if (profile.photoURL) {
        avatarImg.src = profile.photoURL;
      }

      if (isOwnProfile) {
        // Sync currently status in editable input
        const statusInput = container.querySelector('#status-edit-input');
        statusInput.value = profile.currentlyStatus || '';
      } else {
        const statusPara = container.querySelector('#currently-status-para');
        if (profile.currentlyStatus && profile.settings?.showCurrently !== false) {
          statusPara.innerText = `"${profile.currentlyStatus}"`;
          statusPara.className = "text-sm italic font-medium text-white select-all leading-relaxed";
        } else {
          statusPara.innerText = `"Shh... profile is offline or hidden"`;
          statusPara.className = "text-sm italic text-slate-500 leading-relaxed";
        }
      }
    }
  });

  // Tap avatar area to trigger image file picks (own only)
  if (isOwnProfile) {
    const avatarInput = container.querySelector('#avatar-input');
    container.querySelector('#avatar-container').addEventListener('click', () => {
      avatarInput.click();
    });

    avatarInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (file) {
        try {
          avatarImg.src = 'https://global.discourse-cdn.com/framer/original/3X/f/a/fa7b12ec706249de697a810f3c5b597ec532f703.gif'; // loading spinner
          await uploadProfilePhoto(file);
          showToast("Profile Avatar updated successfully via Google Storage bucket!", "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      }
    });

    // Handle Rename click
    container.querySelector('#edit-name-btn').addEventListener('click', async () => {
      const currentName = activeUserProfile?.displayName || '';
      const response = await showPrompt("Input new display user profile name:", currentName);
      if (response && response.trim()) {
        await updateUserProfile(currentUid, { displayName: response.trim() });
      }
    });

    // Handlers for Currently status editing / clearing
    const statusInput = container.querySelector('#status-edit-input');
    container.querySelector('#save-status-btn').addEventListener('click', async () => {
      const text = statusInput.value.trim();
      await updateUserProfile(currentUid, { currentlyStatus: text });
      showToast("Public pulse status altered.", "success");
    });

    container.querySelector('#clear-status-btn').addEventListener('click', async () => {
      statusInput.value = '';
      await updateUserProfile(currentUid, { currentlyStatus: '' });
      showToast("Pulse status is cleared.", "info");
    });

    // Populate bookmarks clippings listing
    const bookmarksFeed = container.querySelector('#bookmarks-feed');
    const bBadge = container.querySelector('#bookmarks-count-badge');
    
    const loadBookmarks = async () => {
      bookmarkedMessages = await fetchUserBookmarks();
      bookmarksFeed.innerHTML = '';
      bBadge.innerText = `${bookmarkedMessages.length} Items`;

      if (bookmarkedMessages.length === 0) {
        bookmarksFeed.innerHTML = `
          <div class="p-6 bg-white/5 border border-white/5 text-slate-400 text-xs text-center rounded-2xl">
            No bookmarked traces kept. Press and hold messages inside threads to pin clippings.
          </div>
        `;
        return;
      }

      bookmarkedMessages.forEach(msg => {
        const item = document.createElement('div');
        item.className = "p-4 glass-panel rounded-2xl border border-white/5 space-y-2 hover-scale relative";
        item.innerHTML = `
          <div class="flex justify-between items-center text-[10px] text-slate-400 select-none pb-1.5 border-b border-white/5">
            <span class="font-bold text-blue-400 uppercase tracking-widest">${msg.chatName}</span>
            <span>${msg.senderName} • ${msg.timestamp?.toDate ? msg.timestamp.toDate().toLocaleDateString() : 'recent'}</span>
          </div>
          <p class="text-sm select-all pt-1 leading-snug break-words">${msg.text}</p>
        `;
        
        // Tap bookmark card to auto relocate / open Chat
        item.addEventListener('click', () => {
          window.navigateTo('chat', { chatId: msg.chatId, title: msg.chatName });
        });

        bookmarksFeed.appendChild(item);
      });
    };
    loadBookmarks();
  } else {
    // Other profile actions: launch encrypted direct messaging thread
    container.querySelector('#start-private-chat-btn').addEventListener('click', async () => {
      window.navigateTo('newchat'); // Relocate to search-start
    });
  }

  // Navigation Links Binding
  container.querySelector('#nav-chats-btn').addEventListener('click', () => window.navigateTo('chats'));
  container.querySelector('#nav-search-btn').addEventListener('click', () => window.navigateTo('newchat'));
  container.querySelector('#nav-settings-btn').addEventListener('click', () => window.navigateTo('settings'));

  // Clean dynamic bindings on exit
  container.cleanup = () => {
    unsubscribeProfile();
  };
}
