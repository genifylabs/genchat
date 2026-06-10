// Individual Chat Conversation Workspace Component

import { auth, db } from '../firebase.js';
import { 
  subscribeToMessages, 
  subscribeToUserProfile, 
  sendMessage, 
  unsendMessage, 
  toggleMessageReaction, 
  toggleMessageBookmark, 
  updateChatMetadata,
  votePollOption,
  voteEventOption
} from '../db.js';
import { doc, onSnapshot, getDoc, serverTimestamp } from 'firebase/firestore';
import { scheduleReplyReminder } from '../notifications.js';
import { showToast, showConfirm, showPrompt } from '../components/dialogs.js';

export function renderChat(container, params) {
  const chatId = params.chatId;
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) return;

  let activeMessages = [];
  let otherProfileSubscription = null;
  let replyTarget = null; // message object to reply to
  let isRecording = false; // simulated voice state
  let selectedMessageForMenu = null; // message object for long-press menu

  // Keep track of group status
  let chatMembers = [];
  let chatType = 'private';

  // Container styling - full height chat room layout
  container.className = "flex flex-col h-full app-container overflow-hidden relative";

  // Radial glow overlay
  const glow = document.createElement('div');
  glow.className = "absolute inset-0 radial-glow pointer-events-none z-0";
  container.appendChild(glow);

  // Render Frame Structure
  container.innerHTML = `
    <!-- Chat Header -->
    <header class="flex items-center justify-between px-4 py-3 chat-header backdrop-blur-md z-20">
      <div class="flex items-center gap-3">
        <!-- Back Arrow -->
        <button id="chat-back-btn" class="touch-target text-slate-400 hover:text-white active:scale-95 transition-all">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7"/></svg>
        </button>
 
        <!-- Avatar + status descriptor -->
        <div id="chat-hdr-user-info" class="flex items-center gap-3 cursor-pointer select-none hover:opacity-85 transition-opacity">
          <div class="relative">
            <div class="w-10 h-10 rounded-full overflow-hidden border border-white/5 bg-slate-900 neumorphic-inset">
              <img id="chat-hdr-avatar" src="${params.avatar || 'https://api.dicebear.com/7.x/identicon/svg?seed=' + chatId}" alt="Chat Represent" class="w-full h-full object-cover">
            </div>
            <div id="chat-hdr-badge" class="absolute bottom-0 right-0 w-3 h-3 bg-gray-500 border-2 border-[var(--bg-app)] rounded-full hidden"></div>
          </div>
          <div>
            <h2 id="chat-hdr-title" class="text-xs font-semibold tracking-wide text-white leading-tight max-w-[160px] truncate">${params.title || 'Conversation'}</h2>
            <p id="chat-hdr-subtitle" class="text-[9px] text-slate-400 leading-tight truncate max-w-[160px]"></p>
          </div>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex items-center gap-1">
        <button id="group-info-btn" class="touch-target text-slate-400 hover:text-white hidden">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        </button>
      </div>
    </header>

    <!-- Group Challenge pinned at top if active -->
    <div id="challenge-pinned-banner" class="hidden px-4 py-2 bg-gradient-to-r from-violet-600/30 to-indigo-600/30 border-b border-violet-500/20 backdrop-blur-md z-15 flex items-center justify-between transition-all duration-300">
      <div class="flex items-center gap-2">
        <span class="text-xs">🏆 <span id="challenge-banner-text" class="font-medium">Active Challenge</span></span>
      </div>
      <button id="challenge-checkin-btn" class="px-2.5 py-0.5 bg-violet-600 hover:bg-violet-500 text-[10px] font-semibold text-white rounded-full transition-all active:scale-95">Check-In</button>
    </div>

    <!-- Messages Container Area -->
    <div id="message-feed" class="flex-1 overflow-y-auto no-scrollbar px-4 py-4 space-y-4 z-10">
      <div class="flex justify-center py-12">
        <div class="w-6 h-6 border-2 border-blue-500 border-t-transparent animate-spin rounded-full"></div>
      </div>
    </div>

    <!-- Typing bar indicator -->
    <div id="typing-box" class="px-4 py-1.5 bg-transparent hidden z-10 flex items-center gap-2">
      <div id="typing-avatars" class="flex -space-x-1"></div>
      <div class="glass-panel px-3 py-1.5 rounded-full flex items-center gap-1.5 text-[9px] text-slate-400">
        <div class="flex gap-1">
          <span class="w-1.5 h-1.5 bg-blue-500 rounded-full typing-dot"></span>
          <span class="w-1.5 h-1.5 bg-blue-500 rounded-full typing-dot"></span>
          <span class="w-1.5 h-1.5 bg-blue-500 rounded-full typing-dot"></span>
        </div>
        <span id="typing-lbl">typing...</span>
      </div>
    </div>

    <!-- Reply Preview Area -->
    <div id="reply-box-bar" class="hidden px-4 py-2.5 chat-reply-bar flex items-center justify-between z-15">
      <div class="flex items-center gap-2.5 text-xs border-l-2 border-blue-500 pl-3">
        <div>
          <p class="font-bold text-blue-400" id="reply-sender-name">Reply To User</p>
          <p class="text-slate-400 text-[11px] truncate max-w-[200px]" id="reply-text-preview">Sample text</p>
        </div>
      </div>
      <button id="cancel-reply-btn" class="text-slate-400 hover:text-white">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
    </div>

    <!-- Chat input workspace -->
    <div class="px-4 py-3 chat-input-workspace backdrop-blur-md z-20 flex items-end gap-2 shrink-0">
      <!-- Media Actions -->
      <button id="input-poll-btn" class="touch-target text-slate-400 hover:text-white active:scale-95 transition-all flex items-center justify-center rounded-xl" title="Create Poll">
        <svg class="w-5.5 h-5.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
      </button>

      <button id="input-event-btn" class="touch-target text-slate-400 hover:text-white active:scale-95 transition-all flex items-center justify-center rounded-xl" title="Propose Event">
        <svg class="w-5.5 h-5.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
      </button>

      <!-- PWA Input bubble text -->
      <div class="flex-1 glass-panel rounded-2xl flex items-center px-4 py-1 border border-white/5 shadow-inner">
        <textarea id="chat-text-area" rows="1" placeholder="Type a message..." class="flex-1 bg-transparent text-sm py-2 resize-none outline-none text-white max-h-24 min-h-[36px] items-center placeholder-slate-400 leading-snug"></textarea>
        <!-- Ghost Mode Toggle -->
        <button id="ghost-toggle-btn" class="touch-target text-slate-400 hover:text-indigo-400 transition-all flex items-center justify-center" title="Go Anonymous (Ghost)">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12.075 19H12a7.5 7.5 0 01-4.8-1.78l-.34-.285A4 4 0 004 20h16a4 4 0 00-2.86-3.065l-.34.285c-1.34 1.13-3.1 1.78-4.8 1.78zM12 4a5 5 0 00-5 5v3.4c0 .4.15.75.4 1.05l1.6 1.9a1.5 1.5 0 01.35.95v1H12v-1c0-.33.12-.66.35-.95l1.6-1.9c.25-.3.4-.65.4-1.05V9a5 5 0 00-5-5z"/></svg>
        </button>
      </div>

      <!-- Send Trigger / Voice simulated recorder -->
      <button id="input-send-btn" class="touch-target bg-blue-600 hover:bg-blue-500 text-white rounded-2xl shadow-lg flex items-center justify-center shadow-blue-500/20 active:scale-90 transition-all duration-200">
        <svg class="w-5 h-5 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
      </button>
      
      <button id="input-voice-btn" class="touch-target text-slate-400 hover:text-red-400 transition-all flex items-center justify-center" title="Record Voice Note">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"/></svg>
      </button>
    </div>

    <!-- Long-Press Bottom Action Sheet Menu modal -->
    <div id="longpress-overlay" class="absolute inset-0 bg-black/60 z-30 hidden transition-opacity duration-300 opacity-0 justify-end flex-col">
      <div id="longpress-sheet" class="w-full action-sheet rounded-t-3xl p-6 pb-8 transition-transform duration-300 transform translate-y-full safe-bottom flex flex-col gap-4">
        <!-- Quick reactions -->
        <div class="flex items-center justify-between px-2 bg-white/5 py-2.5 rounded-2xl mb-2">
          <span class="reaction-menu-item" data-emoji="👍">👍</span>
          <span class="reaction-menu-item" data-emoji="❤️">❤️</span>
          <span class="reaction-menu-item" data-emoji="😂">😂</span>
          <span class="reaction-menu-item" data-emoji="🔥">🔥</span>
          <span class="reaction-menu-item" data-emoji="😮">😮</span>
          <span class="reaction-menu-item" data-emoji="😢">😢</span>
        </div>

        <button id="menu-action-reply" class="w-full text-left py-3.5 px-4 rounded-xl hover:bg-white/5 active:scale-98 transition-all flex items-center gap-3 border-b border-white/5">
          <svg class="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"/></svg>
          <span class="text-sm font-medium text-inherit">Reply to message</span>
        </button>

        <button id="menu-action-bookmark" class="w-full text-left py-3.5 px-4 rounded-xl hover:bg-white/5 active:scale-98 transition-all flex items-center gap-3 border-b border-white/5">
          <svg class="w-5 h-5 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/></svg>
          <span class="text-sm font-medium text-inherit">Bookmark message</span>
        </button>

        <button id="menu-action-schedule" class="w-full text-left py-3.5 px-4 rounded-xl hover:bg-white/5 active:scale-98 transition-all flex items-center gap-3 border-b border-white/5">
          <svg class="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          <span class="text-sm font-medium text-inherit">Schedule message</span>
        </button>

        <button id="menu-action-remind" class="w-full text-left py-3.5 px-4 rounded-xl hover:bg-white/5 active:scale-98 transition-all flex items-center gap-3 border-b border-white/5">
          <svg class="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
          <span class="text-sm font-medium text-inherit">Remind me to reply</span>
        </button>

        <button id="menu-action-unsend" class="w-full text-left py-3.5 px-4 rounded-xl hover:bg-red-500/10 active:scale-98 transition-all flex items-center gap-3 hidden text-red-400 font-bold">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          <span>Unsend (honestly)</span>
        </button>

        <button id="close-menu-btn" class="w-full text-center py-3.5 border border-white/10 rounded-2xl text-slate-400 font-medium hover:text-white">Cancel</button>
      </div>
    </div>

    <!-- Group Members List Modal -->
    <div id="group-modal-overlay" class="fixed inset-0 bg-black/70 z-[80] hidden transition-opacity duration-300 opacity-0 justify-end flex-col">
      <div id="group-modal-sheet" class="w-full max-w-md mx-auto bg-slate-950 border-t border-white/10 rounded-t-3xl p-6 pb-8 transition-transform duration-300 transform translate-y-full safe-bottom flex flex-col gap-4 max-h-[85%] overflow-y-auto no-scrollbar">
        <div class="flex items-center justify-between pb-3 border-b border-white/5">
          <h3 class="font-bold text-base text-white">Group Members</h3>
          <button id="close-group-modal-btn" class="touch-target text-slate-400 hover:text-white">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <div id="group-members-list-content" class="flex flex-col gap-3 pt-2 overflow-y-auto max-h-[300px] no-scrollbar">
          <!-- dynamically populated list -->
        </div>
      </div>
    </div>
  `;

  // Bind Back navigation
  container.querySelector('#chat-back-btn').addEventListener('click', () => {
    window.navigateTo('chats');
  });

  // Group Details Modal State and Controller
  const groupOverlay = container.querySelector('#group-modal-overlay');
  const groupSheet = container.querySelector('#group-modal-sheet');
  const groupListContent = container.querySelector('#group-members-list-content');

  const closeGroupModal = () => {
    groupOverlay.style.opacity = '0';
    groupSheet.style.transform = 'translateY(100%)';
    setTimeout(() => {
      groupOverlay.classList.remove('flex');
      groupOverlay.classList.add('hidden');
    }, 285);
  };

  container.querySelector('#close-group-modal-btn').addEventListener('click', closeGroupModal);
  groupOverlay.addEventListener('click', (e) => {
    if (e.target === groupOverlay) closeGroupModal();
  });

  const showGroupInfoModal = async (memberUids) => {
    groupOverlay.classList.remove('hidden');
    groupOverlay.classList.add('flex');
    setTimeout(() => {
      groupOverlay.style.opacity = '1';
      groupSheet.style.transform = 'translateY(0)';
    }, 15);

    groupListContent.innerHTML = `
      <div class="flex justify-center py-6">
        <div class="w-6 h-6 border-2 border-blue-500 border-t-transparent animate-spin rounded-full"></div>
      </div>
    `;

    try {
      const membersData = [];
      for (const uid of memberUids) {
        const uSnap = await getDoc(doc(db, 'users', uid));
        if (uSnap.exists()) {
          membersData.push({ uid, ...uSnap.data() });
        }
      }

      groupListContent.innerHTML = '';
      if (membersData.length === 0) {
        groupListContent.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">No active group participants found.</p>`;
        return;
      }

      membersData.forEach(member => {
        const row = document.createElement('div');
        row.className = "flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5 cursor-pointer hover:bg-white/10 active:scale-[0.98] transition-all";
        row.innerHTML = `
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-full overflow-hidden border border-white/5 bg-slate-900 neumorphic-inset flex-shrink-0">
              <img src="${member.photoURL || `https://api.dicebear.com/7.x/identicon/svg?seed=${member.uid}`}" alt="Group Member" class="w-full h-full object-cover">
            </div>
            <div>
              <p class="text-xs font-semibold text-white">${member.displayName || 'Anonymous User'}</p>
              <p class="text-[9px] text-slate-400 truncate max-w-[170px]">${member.currentlyStatus || member.email || ''}</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            ${member.onlineStatus ? `<span class="w-1.5 h-1.5 bg-green-500 rounded-full"></span>` : `<span class="w-1.5 h-1.5 bg-gray-500 rounded-full"></span>`}
            <span class="text-[9px] text-slate-400">${member.onlineStatus ? 'Online' : 'Offline'}</span>
          </div>
        `;

        row.addEventListener('click', () => {
          closeGroupModal();
          setTimeout(() => {
            window.navigateTo('profile', { uid: member.uid });
          }, 300);
        });

        groupListContent.appendChild(row);
      });
    } catch (err) {
      groupListContent.innerHTML = `<p class="text-xs text-red-400 text-center py-4">Error loading group members: ${err.message}</p>`;
    }
  };

  // Header user info click behavior
  container.querySelector('#chat-hdr-user-info').addEventListener('click', () => {
    if (chatType === 'group') {
      showGroupInfoModal(chatMembers);
    } else {
      const otherUid = chatMembers.find(uid => uid !== currentUid) || params.otherUid;
      if (otherUid) {
        window.navigateTo('profile', { uid: otherUid });
      }
    }
  });

  // Group Details metadata panel button trigger
  container.querySelector('#group-info-btn').addEventListener('click', () => {
    if (chatType === 'group') {
      showGroupInfoModal(chatMembers);
    }
  });

  // Keep Track of Anonymous/Ghost Mode State
  let isGhostMode = false;
  const ghostToggle = container.querySelector('#ghost-toggle-btn');
  ghostToggle.addEventListener('click', () => {
    isGhostMode = !isGhostMode;
    if (isGhostMode) {
      ghostToggle.className = "touch-target text-indigo-400 animate-online-pulse filter drop-shadow-[0_0_8px_rgba(124,58,237,0.8)]";
      ghostToggle.setAttribute('title', 'Ghost Mode Active');
    } else {
      ghostToggle.className = "touch-target text-slate-400 hover:text-indigo-400 transition-all flex items-center justify-center";
      ghostToggle.setAttribute('title', 'Go Anonymous (Ghost)');
    }
  });

  // Simulate Voice Note sending
  const voiceBtn = container.querySelector('#input-voice-btn');
  voiceBtn.addEventListener('click', async () => {
    if (!isRecording) {
      isRecording = true;
      voiceBtn.className = "touch-target text-red-500 animate-online-pulse";
      showToast("Simulating voice recording clip... Tap microphone icon again to stop and send note.", "info");
    } else {
      isRecording = false;
      voiceBtn.className = "touch-target text-slate-400 hover:text-red-400 transition-all flex items-center justify-center";
      await sendMessage(chatId, {
        text: "🎙️ Simulated Voice Note [0:04]",
        type: 'voice',
        isAnonymous: isGhostMode
      });
    }
  });

  // Track chat document to check typing states, Challenges, event planning
  let pinnedChallengeActive = null;
  const chatDocRef = doc(db, 'chats', chatId);
  const unsubscribeChatDoc = onSnapshot(chatDocRef, (snap) => {
    if (snap.exists()) {
      const data = snap.data();
      chatMembers = data.members || [];
      chatType = data.type || 'private';
      // Manage group button show
      if (data.type === 'group') {
        container.querySelector('#group-info-btn').classList.remove('hidden');
      }

      // Sync Pinned challenge
      if (data.challenge) {
        pinnedChallengeActive = data.challenge;
        container.querySelector('#challenge-pinned-banner').classList.remove('hidden');
        container.querySelector('#challenge-banner-text').innerText = `${data.challenge.name} (${Object.keys(data.challenge.checkIns || {}).length} check-ins)`;
      } else {
        container.querySelector('#challenge-pinned-banner').classList.add('hidden');
      }
    }
  });

  // Handle Challenge Checkin tap
  container.querySelector('#challenge-checkin-btn').addEventListener('click', async () => {
    if (pinnedChallengeActive) {
      const checkInsList = { ...(pinnedChallengeActive.checkIns || {}) };
      const currentVal = checkInsList[currentUid] || 0;
      checkInsList[currentUid] = currentVal + 1;
      
      await updateChatMetadata(chatId, {
        "challenge.checkIns": checkInsList
      });
      showToast(`Success! Checked-in to ${pinnedChallengeActive.name}! Total: ${currentVal + 1}`, "success");
    }
  });

  // Manage private presence subtitle
  if (params.otherUid) {
    otherProfileSubscription = subscribeToUserProfile(params.otherUid, (profile) => {
      if (profile) {
        const hdrBadge = container.querySelector('#chat-hdr-badge');
        hdrBadge.classList.remove('hidden');
        
        let sub = 'Offline';
        if (profile.settings?.showOnlineStatus !== false && profile.onlineStatus) {
          hdrBadge.className = "absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[var(--bg-app)] rounded-full animate-online-pulse";
          sub = 'Online';
        } else {
          hdrBadge.className = "absolute bottom-0 right-0 w-3 h-3 bg-gray-500 border-2 border-[var(--bg-app)] rounded-full";
        }

        if (profile.settings?.showCurrently !== false && profile.currentlyStatus) {
          sub += ` • "${profile.currentlyStatus}"`;
        }
        container.querySelector('#chat-hdr-subtitle').innerText = sub;
      }
    });
  }

  // Poll creation drawer
  container.querySelector('#input-poll-btn').addEventListener('click', async () => {
    const question = await showPrompt("Enter Poll Question:", "", "e.g. Favorite JavaScript framework?");
    if (!question) return;
    const option1 = await showPrompt("Option 1:", "", "e.g. React");
    const option2 = await showPrompt("Option 2:", "", "e.g. Vue");
    if (!option1 || !option2) return;

    await sendMessage(chatId, {
      text: question,
      poll: {
        question,
        options: [option1, option2]
      },
      isAnonymous: isGhostMode
    });
  });

  // Propose event date options
  container.querySelector('#input-event-btn').addEventListener('click', async () => {
    const title = await showPrompt("Enter Event Name:", "", "e.g. Friday Tech Hangout");
    if (!title) return;
    const date1 = await showPrompt("Proposed Date Option A:", "", "e.g. Mon 6PM");
    const date2 = await showPrompt("Proposed Date Option B:", "", "e.g. Fri 4PM");
    if (!date1 || !date2) return;

    await sendMessage(chatId, {
      text: `Proposed Event: ${title}`,
      event: {
        title,
        dates: [date1, date2]
      },
      isAnonymous: isGhostMode
    });
  });

  // Sync Messages real-time stream
  const feed = container.querySelector('#message-feed');
  const unsubscribeMsg = subscribeToMessages(chatId, (messages) => {
    activeMessages = messages;
    renderMessagesFeed(messages);
  });

  function renderMessagesFeed(messages) {
    feed.innerHTML = '';
    
    if (messages.length === 0) {
      feed.innerHTML = `
        <div class="text-center text-slate-500 text-xs py-24">
          No secure conversation traces found. Begin typing below.
        </div>
      `;
      return;
    }

    let lastDateStr = '';

    messages.forEach((msg) => {
      // Date Pill divider grouping
      let timestamp = msg.timestamp?.toDate ? msg.timestamp.toDate() : new Date();
      let dateStr = timestamp.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      if (dateStr !== lastDateStr) {
        lastDateStr = dateStr;
        const divider = document.createElement('div');
        divider.className = "flex justify-center my-4";
        divider.innerHTML = `<span class="bg-slate-900/40 border border-white/5 px-3 py-1 rounded-full text-[10px] text-slate-400 uppercase tracking-widest font-semibold">${dateStr}</span>`;
        feed.appendChild(divider);
      }

      // Check scheduled status
      if (msg.scheduledAt) {
        const scheduledTime = new Date(msg.scheduledAt);
        // If scheduled date is in future, don't show to other users
        if (scheduledTime > new Date() && msg.senderId !== currentUid) {
          return;
        }
      }

      // Message block bubble construction
      const isSentByMe = msg.senderId === currentUid;
      const block = document.createElement('div');
      block.className = `flex flex-col ${isSentByMe ? 'items-end' : 'items-start'} my-2`;

      // Read state single/double tick indicator
      let tickMarkHtml = '';
      if (isSentByMe && msg.timestamp) {
        const readByArray = msg.readBy || [];
        if (readByArray.length > 1) {
          tickMarkHtml = `<span class="text-blue-500 ml-1">✓✓</span>`; // Read
        } else {
          tickMarkHtml = `<span class="text-slate-500 ml-1">✓✓</span>`; // Delivered / Sent
        }
      }

      const bubbleClass = isSentByMe ? 'sent-bubble text-white rounded-br-none' : 'received-bubble text-slate-100 rounded-bl-none';
      const replyMarkup = msg.replyTo ? `
        <div class="bg-black/20 px-3 py-1.5 rounded-lg border-l-2 border-blue-400 mb-2 text-[11px] text-slate-200">
          <p class="font-bold text-blue-300 pointer-events-none">${msg.replyTo.senderName}</p>
          <p class="truncate opacity-80 pointer-events-none">${msg.replyTo.text}</p>
        </div>
      ` : '';

      // Standard message rendering / Poll rendering / Event card
      let contentHtml = `<p class="text-sm select-all whitespace-pre-line break-words">${msg.text}</p>`;
      
      if (msg.isRemoved) {
        contentHtml = `<p class="text-xs italic text-slate-500">[message removed]</p>`;
      } else if (msg.poll) {
        // Draw Poll Results Progress Bars
        const totalVotes = msg.poll.options.reduce((acc, opt) => acc + (opt.votes?.length || 0), 0);
        const optionsHtml = msg.poll.options.map((opt, idx) => {
          const votesCount = opt.votes?.length || 0;
          const percent = totalVotes > 0 ? Math.round((votesCount / totalVotes) * 100) : 0;
          return `
            <div class="space-y-1 mt-2.5 cursor-pointer vote-trigger" data-option="${idx}">
              <div class="flex justify-between text-xs font-semibold">
                <span>${opt.text}</span>
                <span>${percent}% (${votesCount})</span>
              </div>
              <div class="w-full bg-slate-800 rounded-full h-2">
                <div class="bg-blue-500 h-2 rounded-full" style="width: ${percent}%"></div>
              </div>
            </div>
          `;
        }).join('');
        
        contentHtml = `
          <div class="glass-panel p-4 rounded-xl border border-white/5 space-y-2 mt-1 select-none">
            <span class="text-[10px] text-blue-400 uppercase tracking-wider font-semibold">📊 Poll</span>
            <p class="text-sm font-bold text-white">${msg.poll.question}</p>
            ${optionsHtml}
          </div>
        `;
      } else if (msg.event) {
        const optionsHtml = msg.event.options.map((opt, idx) => {
          const votesCount = opt.votes?.length || 0;
          return `
            <button class="w-full mt-2 py-2 px-3 bg-white/5 hover:bg-white/10 rounded-xl text-left text-xs text-white border border-white/5 flex items-center justify-between event-vote-trigger" data-option="${idx}">
              <span>📅 ${opt.text}</span>
              <span class="bg-indigo-600/50 px-2 py-0.5 rounded text-[10px]">${votesCount} votes</span>
            </button>
          `;
        }).join('');

        contentHtml = `
          <div class="glass-panel p-4 rounded-xl border border-white/5 space-y-2 mt-1">
            <span class="text-[10px] text-indigo-400 uppercase tracking-wider font-semibold">📅 Propose Event Date</span>
            <p class="text-sm font-bold text-white">${msg.event.title}</p>
            ${optionsHtml}
          </div>
        `;
      }

      // Draw custom reaction badges
      let reactionsHtml = '';
      const reactions = msg.reactions || {};
      const reactionEmojis = Object.keys(reactions);
      if (reactionEmojis.length > 0) {
        reactionsHtml = `
          <div class="flex flex-wrap gap-1.5 mt-1.5 select-none message-reaction-badges">
            ${reactionEmojis.map(emoji => `
              <span class="px-2 py-0.5 bg-white/5 border border-white/5 hover:bg-white/10 rounded-full text-xs cursor-pointer inline-flex items-center gap-1 active:scale-90 transition-all text-slate-300" data-emoji="${emoji}">
                <span>${emoji}</span>
                <span class="text-[10px] opacity-75">${reactions[emoji].length}</span>
              </span>
            `).join('')}
          </div>
        `;
      }

      block.innerHTML = `
        <div class="flex items-end gap-2.5 max-w-[85%] ${isSentByMe ? 'flex-row-reverse' : 'flex-row'}">
          <!-- Profile photo -->
          ${!isSentByMe ? `
            <div class="w-7.5 h-7.5 rounded-full overflow-hidden flex-shrink-0 neumorphic-inset bg-slate-900 border border-white/5 cursor-pointer message-sender-avatar">
              <img src="${msg.senderPhoto}" alt="Sender Avatar" class="w-full h-full object-cover">
            </div>
          ` : ''}

          <!-- Bubble -->
          <div class="flex flex-col ${isSentByMe ? 'items-end' : 'items-start'}">
            <!-- Username descriptor -->
            ${!isSentByMe ? `<span class="text-[9px] text-slate-400 mb-0.5 ml-1 font-semibold cursor-pointer message-sender-name hover:text-blue-400 transition-colors">${msg.senderName}</span>` : ''}
            
            <div class="${bubbleClass} p-3.5 rounded-2xl relative shadow-md select-none longpress-target animate-bubble-${isSentByMe ? 'send' : 'receive'}">
              ${replyMarkup}
              ${contentHtml}
            </div>
            
            <!-- Reactions and scheduled metadata -->
            ${reactionsHtml}
          </div>
        </div>

        <!-- Timestamp status metadata line -->
        <div class="flex items-center mt-1 text-[9px] text-slate-500 px-10">
          <span>${msg.scheduledAt ? '⏰ Scheduled for ' + new Date(msg.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          ${isSentByMe ? tickMarkHtml : ''}
        </div>
      `;

      // Setup click on user photo & name to navigate to profile details
      if (!isSentByMe) {
        block.querySelectorAll('.message-sender-avatar, .message-sender-name').forEach(el => {
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            window.navigateTo('profile', { uid: msg.senderId });
          });
        });
      }

      // Set up Poll Voting bindings
      if (msg.poll) {
        block.querySelectorAll('.vote-trigger').forEach(trigger => {
          trigger.addEventListener('click', async (e) => {
            e.stopPropagation();
            const idx = parseInt(trigger.getAttribute('data-option'));
            await votePollOption(chatId, msg.messageId, idx);
          });
        });
      }

      // Set up Event Proposed Date voting
      if (msg.event) {
        block.querySelectorAll('.event-vote-trigger').forEach(trigger => {
          trigger.addEventListener('click', async (e) => {
            e.stopPropagation();
            const idx = parseInt(trigger.getAttribute('data-option'));
            await voteEventOption(chatId, msg.messageId, idx);
          });
        });
      }

      // Reactions toggle binding from badge tap
      block.querySelectorAll('.message-reaction-badges span').forEach(badge => {
        badge.addEventListener('click', async (e) => {
          e.stopPropagation();
          const emoji = badge.getAttribute('data-emoji');
          await toggleMessageReaction(chatId, msg.messageId, emoji);
        });
      });

      // Implement long-press trigger with visual response scale
      const bubble = block.querySelector('.longpress-target');
      let pressTimer;

      const triggerLongPressMenu = () => {
        selectedMessageForMenu = msg;
        
        // Show menu
        const overlay = container.querySelector('#longpress-overlay');
        const sheet = container.querySelector('#longpress-sheet');
        overlay.classList.remove('hidden');
        overlay.classList.add('flex');
        
        // Unsend only for own messages
        const unsendBtn = container.querySelector('#menu-action-unsend');
        if (msg.senderId === currentUid && !msg.isRemoved) {
          unsendBtn.classList.remove('hidden');
        } else {
          unsendBtn.classList.add('hidden');
        }

        setTimeout(() => {
          overlay.style.opacity = '1';
          sheet.style.transform = 'translateY(0)';
        }, 10);
      };

      // Desktop and Mobile event listeners
      bubble.addEventListener('mousedown', () => {
        bubble.classList.add('scale-95');
        pressTimer = setTimeout(triggerLongPressMenu, 600);
      });
      bubble.addEventListener('mouseup', () => {
        bubble.classList.remove('scale-95');
        clearTimeout(pressTimer);
      });
      bubble.addEventListener('mouseleave', () => {
        bubble.classList.remove('scale-95');
        clearTimeout(pressTimer);
      });

      bubble.addEventListener('touchstart', (e) => {
        bubble.classList.add('scale-95');
        pressTimer = setTimeout(triggerLongPressMenu, 600);
      }, { passive: true });

      bubble.addEventListener('touchend', () => {
        bubble.classList.remove('scale-95');
        clearTimeout(pressTimer);
      }, { passive: true });

      feed.appendChild(block);
    });

    // Automatic scroll anchoring
    feed.scrollTop = feed.scrollHeight;
  }

  // Handle Input text area size expansion and glows
  const txtArea = container.querySelector('#chat-text-area');
  const sendBtn = container.querySelector('#input-send-btn');
  txtArea.addEventListener('input', () => {
    if (txtArea.value.trim().length > 0) {
      sendBtn.className = "touch-target bg-blue-600 shadow-xl shadow-blue-500/40 text-white rounded-2xl flex items-center justify-center scale-100 transition-all duration-200";
    } else {
      sendBtn.className = "touch-target bg-blue-600/30 text-white/50 rounded-2xl flex items-center justify-center scale-95 transition-all duration-150";
    }
  });

  // Handle standard Message submission
  sendBtn.addEventListener('click', async () => {
    const txt = txtArea.value.trim();
    if (!txt) return;

    txtArea.value = '';
    sendBtn.className = "touch-target bg-blue-600/30 text-white/50 rounded-2xl flex items-center justify-center scale-95 transition-all duration-150";

    const payload = {
      text: txt,
      isAnonymous: isGhostMode
    };

    if (replyTarget) {
      payload.replyTo = {
        messageId: replyTarget.messageId,
        text: replyTarget.text,
        senderName: replyTarget.senderName
      };
      // Hide reply bar preview
      replyTarget = null;
      container.querySelector('#reply-box-bar').classList.add('hidden');
    }

    await sendMessage(chatId, payload);
  });

  // Longpress interactions menu button configurations
  const overlay = container.querySelector('#longpress-overlay');
  const sheet = container.querySelector('#longpress-sheet');

  const closeMenu = () => {
    overlay.style.opacity = '0';
    sheet.style.transform = 'translateY(100%)';
    setTimeout(() => {
      overlay.classList.add('hidden');
      overlay.classList.remove('flex');
    }, 280);
  };

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeMenu();
  });
  container.querySelector('#close-menu-btn').addEventListener('click', closeMenu);

  // Menu Action: Reactions Picker clicks
  container.querySelectorAll('.reaction-menu-item').forEach(item => {
    item.addEventListener('click', async () => {
      const emoji = item.getAttribute('data-emoji');
      if (selectedMessageForMenu) {
        await toggleMessageReaction(chatId, selectedMessageForMenu.messageId, emoji);
      }
      closeMenu();
    });
  });

  // Menu Action: Reply Trigger click
  container.querySelector('#menu-action-reply').addEventListener('click', () => {
    if (selectedMessageForMenu) {
      replyTarget = selectedMessageForMenu;
      container.querySelector('#reply-box-bar').classList.remove('hidden');
      container.querySelector('#reply-sender-name').innerText = replyTarget.senderName;
      container.querySelector('#reply-text-preview').innerText = replyTarget.text;
      txtArea.focus();
    }
    closeMenu();
  });

  // Menu Action: Close Reply preview click
  container.querySelector('#cancel-reply-btn').addEventListener('click', () => {
    replyTarget = null;
    container.querySelector('#reply-box-bar').classList.add('hidden');
  });

  // Menu Action: Bookmark toggle click
  container.querySelector('#menu-action-bookmark').addEventListener('click', async () => {
    if (selectedMessageForMenu) {
      await toggleMessageBookmark(chatId, selectedMessageForMenu.messageId);
      showToast("Bookmark toggled!", "success");
    }
    closeMenu();
  });

  // Menu Action: Message Scheduling drawer setup
  container.querySelector('#menu-action-schedule').addEventListener('click', async () => {
    const dateInput = await showPrompt("Enter delivery delay in seconds (e.g., 10):", "10");
    if (!dateInput) {
      closeMenu();
      return;
    }
    const secs = parseInt(dateInput);
    if (isNaN(secs) || secs <= 0) {
      showToast("Invalid duration setup.", "error");
      closeMenu();
      return;
    }

    const deliverTime = new Date();
    deliverTime.setSeconds(deliverTime.getSeconds() + secs);

    if (selectedMessageForMenu) {
      await sendMessage(chatId, {
        text: `⏰ Scheduled Reminder Note: "${selectedMessageForMenu.text}"`,
        scheduledAt: deliverTime.toISOString(),
        isAnonymous: isGhostMode
      });
      showToast(`Message delivery successfully queued for ${deliverTime.toLocaleTimeString()}`, "success");
    }
    closeMenu();
  });

  // Menu Action: Reply Reminders scheduler
  container.querySelector('#menu-action-remind').addEventListener('click', async () => {
    if (selectedMessageForMenu) {
      // Simulate choosing reminder hours
      const option = await showPrompt("Remind me to reply in:\n1 - In 1 hour\n2 - In 3 hours\n3 - Tomorrow morning", "1");
      let hours = 1;
      if (option === '2') hours = 3;
      if (option === '3') hours = 18;

      scheduleReplyReminder(selectedMessageForMenu.text, selectedMessageForMenu.senderName, hours);
      showToast(`Successfully programmed locally. Look out for a reminder in ${hours} hours!`, "success");
    }
    closeMenu();
  });

  // Menu Action: Message honest unsend
  container.querySelector('#menu-action-unsend').addEventListener('click', async () => {
    if (selectedMessageForMenu) {
      await unsendMessage(chatId, selectedMessageForMenu.messageId);
    }
    closeMenu();
  });

  // Clean dynamic subscriptions on unload
  container.cleanup = () => {
    unsubscribeMsg();
    unsubscribeChatDoc();
    if (otherProfileSubscription) {
      otherProfileSubscription();
    }
  };
}
