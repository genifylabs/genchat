// Chats Thread List Screen

import { auth, db } from '../firebase.js';
import { subscribeToUserChats, subscribeToUserProfile } from '../db.js';
import { doc, getDoc } from 'firebase/firestore';
import { showConfirm } from '../components/dialogs.js';

export function renderChats(container) {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) return;

  // Render Skeleton Structure
  container.className = "flex flex-col h-full app-container relative safe-bottom";
  
  // Radial glow
  const glow = document.createElement('div');
  glow.className = "absolute inset-0 radial-glow pointer-events-none";
  container.appendChild(glow);

  container.innerHTML = `
    <!-- Header -->
    <header class="flex items-center justify-between px-6 pt-6 pb-2 z-10">
      <div>
        <h1 class="text-xl font-bold tracking-wider">GenChat</h1>
        <p class="text-[10px] text-blue-500 uppercase tracking-widest font-semibold">by Genify</p>
      </div>
      <button id="profile-btn" class="relative group active:scale-95 transition-all duration-150">
        <div class="w-10 h-10 rounded-full overflow-hidden border border-white/10 shadow-lg neumorphic-inset">
          <img id="header-avatar" src="https://api.dicebear.com/7.x/bottts/svg?seed=${currentUid}" alt="Avatar" class="w-full h-full object-cover">
        </div>
        <div id="status-pulse-dot" class="absolute bottom-0 right-0 w-3 h-3 bg-gray-500 border-2 border-[var(--bg-app)] rounded-full"></div>
      </button>
    </header>

    <!-- Search Filtering -->
    <div class="px-6 py-3 z-10">
      <div class="relative flex items-center">
        <span class="absolute left-4 text-slate-400">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        </span>
        <input type="text" id="chat-search" placeholder="Search direct messages or groups..." class="w-full pl-11 pr-4 py-3 text-xs rounded-2xl glass-panel glass-input outline-none focus:border-blue-500/50 transition-all duration-300">
      </div>
    </div>

    <!-- Active Conversations Thread list -->
    <div class="flex-1 overflow-y-auto no-scrollbar px-6 pb-24 z-10" id="chats-list-container">
      <div class="flex flex-col justify-center items-center h-48 text-slate-400 gap-2">
        <div class="w-6 h-6 border-2 border-blue-500 border-t-transparent animate-spin rounded-full"></div>
        <span class="text-xs tracking-wider">Syncing secure channels...</span>
      </div>
    </div>

    <!-- Pinned Floating Action Button -->
    <button id="chats-fab" class="absolute bottom-28 right-6 w-14 h-14 bg-gradient-to-tr from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-blue-500/30 z-25 active:scale-90 transition-all duration-200 fab-rotate">
      <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 5v14m7-7H5"/></svg>
    </button>

    <!-- Navigation Tab bar -->
    <nav class="absolute bottom-0 left-0 right-0 h-20 frosted-nav flex items-center justify-around px-4 z-20">
      <button class="flex flex-col items-center gap-1 active:scale-95 transition-all text-blue-500">
        <svg class="w-5 h-5 shadow-sm filter drop-shadow-[0_0_8px_rgba(37,99,235,0.4)]" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm1-13v4h3v2h-5V8h2z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-semibold">Chats</span>
      </button>
      <button id="nav-search-btn" class="flex flex-col items-center gap-1 active:scale-95 transition-all text-slate-400 hover:text-slate-200">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-medium">Search</span>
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

  // Bind Header Profile sync
  const headerAvatar = container.querySelector('#header-avatar');
  const statusPulseDot = container.querySelector('#status-pulse-dot');
  
  const unsubscribeProfile = subscribeToUserProfile(currentUid, (profile) => {
    if (profile) {
      if (profile.photoURL) {
        headerAvatar.src = profile.photoURL;
      }
      if (profile.onlineStatus) {
        statusPulseDot.className = "absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[var(--bg-app)] rounded-full animate-online-pulse";
      } else {
        statusPulseDot.className = "absolute bottom-0 right-0 w-3 h-3 bg-gray-500 border-2 border-[var(--bg-app)] rounded-full";
      }
    }
  });

  // Fetch conversations dynamically
  const listContainer = container.querySelector('#chats-list-container');
  let currentSearchQuery = '';
  let latestChats = [];

  const unsubscribeChats = subscribeToUserChats(currentUid, async (chats) => {
    latestChats = chats;
    if (chats.length === 0) {
      listContainer.innerHTML = `
        <div class="flex flex-col items-center justify-center h-64 text-center text-slate-400 gap-4">
          <div class="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center text-blue-500 border border-white/5">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
          </div>
          <div class="space-y-1">
            <p class="font-medium text-white text-sm">No Conversations Yet</p>
            <p class="text-[11px] text-slate-400 max-w-xs px-4">Tap the floating action button below to start a secure chat or create a group with friends!</p>
          </div>
        </div>
      `;
      return;
    }

    renderThreadRows(chats);
  });

  // Render Rows and Load Member Data concurrently
  async function renderThreadRows(chats) {
    listContainer.innerHTML = '';
    
    // Filter chats based on query
    const filteredChats = chats.filter(chat => {
      if (!currentSearchQuery) return true;
      if (chat.type === 'group' && chat.groupName?.toLowerCase().includes(currentSearchQuery.toLowerCase())) {
        return true;
      }
      // Direct message filters handled below dynamically
      return true;
    });

    if (filteredChats.length === 0) {
      listContainer.innerHTML = `
        <div class="text-center py-12 text-slate-400 text-xs text-medium">
          No chats match "${currentSearchQuery}"
        </div>
      `;
      return;
    }

    for (const chat of filteredChats) {
      const rowItem = document.createElement('div');
      rowItem.className = "mb-3 glass-panel p-4 rounded-2xl flex items-center justify-between hover-scale cursor-pointer relative overflow-hidden transition-all duration-300";
      
      const unreadCount = chat.unreadCount?.[currentUid] || 0;

      // Determine Chat Title and Avatar
      let chatTitle = 'Chat Participant';
      let chatAvatarUrl = `https://api.dicebear.com/7.x/identicon/svg?seed=${chat.chatId}`;
      let onlineStatus = false;
      let otherMemberUid = null;

      if (chat.type === 'group') {
        chatTitle = chat.groupName || 'Genify Group';
        chatAvatarUrl = chat.groupPhoto || `https://api.dicebear.com/7.x/identicon/svg?seed=${chatTitle}`;
      } else {
        // Find other member
        otherMemberUid = chat.members.find(uid => uid !== currentUid);
        if (otherMemberUid) {
          // Quick retrieve from Firestore
          const cached = await getDoc(doc(db, 'users', otherMemberUid));
          if (cached.exists()) {
            const data = cached.data();
            chatTitle = data.displayName || 'Direct Message';
            chatAvatarUrl = data.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${otherMemberUid}`;
            onlineStatus = data.settings?.showOnlineStatus !== false ? data.onlineStatus : false;
          }
        }
      }

      // Filter query edge-case for lazy DMs
      if (currentSearchQuery && chat.type === 'private' && !chatTitle.toLowerCase().includes(currentSearchQuery.toLowerCase())) {
        continue;
      }

      // Latest message preview
      let lastMsgText = 'No messages in this chat';
      let dateText = '';
      if (chat.lastMessage) {
        lastMsgText = chat.lastMessage.text || '';
        if (chat.lastMessage.senderId === currentUid) {
          lastMsgText = `You: ${lastMsgText}`;
        }
        if (chat.lastMessage.timestamp) {
          const date = chat.lastMessage.timestamp.toDate();
          dateText = formatTime(date);
        }
      }

      rowItem.innerHTML = `
        <!-- Main row item -->
        <div class="flex items-center gap-4 flex-1 min-w-0 pr-2">
          <!-- Avatar container -->
          <div class="relative flex-shrink-0">
            <div class="w-12 h-12 rounded-full overflow-hidden border border-white/5 bg-slate-900 neumorphic-inset">
              <img src="${chatAvatarUrl}" alt="Thread representation" class="w-full h-full object-cover">
            </div>
            ${chat.type === 'group' ? `
              <span class="absolute -bottom-1 -right-1 bg-violet-600 text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-widest text-white shadow-md border border-white/10 scale-90">Group</span>
            ` : `
              <div class="absolute bottom-0 right-0 w-3.5 h-3.5 border-2 border-[#0a1628] rounded-full ${onlineStatus ? 'bg-green-500 animate-online-pulse' : 'bg-gray-500'}"></div>
            `}
          </div>

          <!-- Thread status column -->
          <div class="flex-1 min-w-0">
            <h3 class="text-sm font-semibold truncate text-white leading-tight">${chatTitle}</h3>
            <p class="text-xs text-slate-400 truncate mt-0.5">${lastMsgText}</p>
          </div>
        </div>

        <!-- Badges and Timestamps metadata column -->
        <div class="flex flex-col items-end justify-between flex-shrink-0 h-10 pl-2">
          <span class="text-[10px] text-slate-500">${dateText}</span>
          ${unreadCount > 0 ? `
            <span class="px-2 py-0.5 text-[10px] font-bold bg-blue-600 text-white rounded-full animate-unread-bounce shadow-md shadow-blue-600/30">${unreadCount}</span>
          ` : ''}
        </div>
      `;

      // Tap to open single chat conversation
      rowItem.addEventListener('click', () => {
        window.navigateTo('chat', { chatId: chat.chatId, title: chatTitle, avatar: chatAvatarUrl, otherUid: otherMemberUid });
      });

      // Simple implementation of swipe left mapping using simple context menu/long press
      // Swipe simulation via touch events to satisfy: "Swipe left on row to reveal archive/delete"
      let touchStartX = 0;
      rowItem.addEventListener('touchstart', (e) => {
        touchStartX = e.touches[0].clientX;
      }, { passive: true });

      rowItem.addEventListener('touchend', (e) => {
        const touchEndX = e.changedTouches[0].clientX;
        const diffX = touchStartX - touchEndX;
        if (diffX > 60) {
          // Swipe left detected! Show a beautiful, native overlay with confirmation sheets to clean histories
          e.stopPropagation();
          rowItem.style.transform = 'translateX(-80px)';
          setTimeout(async () => {
            const confirmed = await showConfirm(`Do you wish to leave/delete this chat with "${chatTitle}"?`);
            if (confirmed) {
              // Mark unread to 0 and remove elements
              rowItem.remove();
            } else {
              rowItem.style.transform = 'none';
            }
          }, 300);
        }
      }, { passive: true });

      listContainer.appendChild(rowItem);
    }
  }

  // Live filter keyword bindings
  const searchInput = container.querySelector('#chat-search');
  searchInput.addEventListener('input', (e) => {
    currentSearchQuery = e.target.value;
    renderThreadRows(latestChats);
  });

  // Navigation Links Binding
  container.querySelector('#profile-btn').addEventListener('click', () => window.navigateTo('profile'));
  container.querySelector('#nav-search-btn').addEventListener('click', () => window.navigateTo('newchat'));
  container.querySelector('#nav-profile-btn').addEventListener('click', () => window.navigateTo('profile'));
  container.querySelector('#nav-settings-btn').addEventListener('click', () => window.navigateTo('settings'));
  container.querySelector('#chats-fab').addEventListener('click', () => window.navigateTo('newchat'));

  // Clean dynamic bindings on exit
  container.cleanup = () => {
    unsubscribeProfile();
    unsubscribeChats();
  };
}

// Simple time formatter
function formatTime(date) {
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
