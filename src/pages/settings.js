// Settings Screen Component

import { auth } from '../firebase.js';
import { subscribeToUserProfile, updateUserProfile, clearChatHistory } from '../db.js';
import { logoutUser } from '../auth.js';
import { showToast, showConfirm } from '../components/dialogs.js';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase.js';

export function renderSettings(container) {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) return;

  container.className = "flex flex-col h-full bg-[#0a1628] text-white overflow-hidden relative safe-bottom";

  // Glow layout
  const glow = document.createElement('div');
  glow.className = "absolute inset-0 radial-glow pointer-events-none";
  container.appendChild(glow);

  container.innerHTML = `
    <!-- Header -->
    <header class="flex items-center justify-between px-6 pt-6 pb-2 z-10 select-none">
      <div class="flex items-center gap-3">
        <button id="settings-back-btn" class="touch-target text-slate-400 hover:text-white">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7"/></svg>
        </button>
        <h1 class="text-lg font-bold tracking-wide">GenChat Settings</h1>
      </div>
      <button id="signout-btn" class="px-4 py-1.5 bg-red-600/20 border border-red-500/30 hover:bg-red-600/40 text-[11px] font-bold text-red-400 rounded-full transition-all active:scale-95">
        Log Out
      </button>
    </header>

    <!-- Main Settings Scroller Grid -->
    <div class="flex-1 overflow-y-auto no-scrollbar px-6 pb-32 z-10 space-y-6">
      
      <!-- Appearance Preset parameters -->
      <div class="glass-panel p-5 rounded-3xl border border-white/5 space-y-4">
        <span class="text-[9px] text-blue-400 uppercase tracking-widest font-bold block mb-1">Visual Appearance</span>
        
        <!-- Theme Switcher -->
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold">Light Mode</p>
            <p class="text-[10px] text-slate-400 mt-0.5">Toggle clean frosted light theme</p>
          </div>
          <div id="theme-toggle" class="neumorphic-switch">
            <div class="neumorphic-switch-handle"></div>
          </div>
        </div>

        <div class="h-px bg-white/5 my-2.5"></div>

        <!-- Chat Bubble presets -->
        <div>
          <p class="text-xs font-semibold mb-2">Preset bubble accents</p>
          <div class="flex items-center gap-3 mt-1.5" id="presets-container">
            <div class="w-7.5 h-7.5 rounded-full bg-[#2563eb] cursor-pointer ring-offset-2 ring-offset-slate-900 border border-white/15 color-bubble" data-color="#2563eb"></div>
            <div class="w-7.5 h-7.5 rounded-full bg-[#7c3aed] cursor-pointer border border-white/15 color-bubble" data-color="#7c3aed"></div>
            <div class="w-7.5 h-7.5 rounded-full bg-[#059669] cursor-pointer border border-white/15 color-bubble" data-color="#059669"></div>
            <div class="w-7.5 h-7.5 rounded-full bg-[#db2777] cursor-pointer border border-white/15 color-bubble" data-color="#db2777"></div>
            <div class="w-7.5 h-7.5 rounded-full bg-[#ca8a04] cursor-pointer border border-white/15 color-bubble" data-color="#ca8a04"></div>
            <div class="w-7.5 h-7.5 rounded-full bg-[#ea580c] cursor-pointer border border-white/15 color-bubble" data-color="#ea580c"></div>
          </div>
        </div>

        <div class="h-px bg-white/5 my-2.5"></div>

        <!-- Font sizing multipliers -->
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold">Font Sizing multipliers</p>
            <p class="text-[10px] text-slate-400 mt-0.5">Control bubble scale</p>
          </div>
          <select id="font-select" class="bg-slate-900 text-xs px-3 py-1.5 rounded-lg border border-white/10 outline-none">
            <option value="small">Small (13px)</option>
            <option value="medium" selected>Medium (15px)</option>
            <option value="large">Large (17px)</option>
          </select>
        </div>
      </div>

      <!-- Notifications Configurations -->
      <div class="glass-panel p-5 rounded-3xl border border-white/5 space-y-4">
        <span class="text-[9px] text-indigo-400 uppercase tracking-widest font-bold block mb-1">Alert Notifications</span>
        
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold">Push Previews</p>
            <p class="text-[10px] text-slate-400 mt-0.5">Toggle push banners</p>
          </div>
          <div id="notif-toggle" class="neumorphic-switch">
            <div class="neumorphic-switch-handle"></div>
          </div>
        </div>

        <div class="h-px bg-white/5 my-2.5"></div>

        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold">Group notifications</p>
            <p class="text-[10px] text-slate-400 mt-0.5">Toggle group threads</p>
          </div>
          <div id="group-notif-toggle" class="neumorphic-switch">
            <div class="neumorphic-switch-handle"></div>
          </div>
        </div>
      </div>

      <!-- Privacy Configurations -->
      <div class="glass-panel p-5 rounded-3xl border border-white/5 space-y-4">
        <span class="text-[9px] text-purple-400 uppercase tracking-widest font-bold block mb-1">Privacy & Shield</span>
        
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold">Online Status visibility</p>
            <p class="text-[10px] text-slate-400 mt-0.5">Toggle green present indicator</p>
          </div>
          <div id="privacy-online" class="neumorphic-switch">
            <div class="neumorphic-switch-handle"></div>
          </div>
        </div>

        <div class="h-px bg-white/5 my-2.5"></div>

        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold">Currently status visibility</p>
            <p class="text-[10px] text-slate-400 mt-0.5">Display custom tags</p>
          </div>
          <div id="privacy-status" class="neumorphic-switch">
            <div class="neumorphic-switch-handle"></div>
          </div>
        </div>
      </div>

      <!-- Clean actions -->
      <div class="glass-panel p-5 rounded-3xl border border-white/5 space-y-4">
        <span class="text-[9px] text-red-400 uppercase tracking-widest font-bold block mb-1">Channel Maintenance</span>
        <button id="clear-all-dirs-btn" class="w-full py-3 bg-red-600/10 hover:bg-red-600/25 border border-red-500/25 text-red-400 hover:text-red-300 rounded-xl text-center text-xs font-bold transition-all active:scale-95">Clear Conversational Footprints</button>
      </div>

      <!-- About metadata -->
      <div class="text-center text-[10px] text-slate-500 space-y-1 pt-4">
        <p class="font-semibold text-slate-400">GenChat Mobile-First PWA v1.0.0</p>
        <p>Built upon Frosted Signal UI Design Language</p>
        <a href="https://meetgenify.vercel.app" target="_blank" class="text-blue-500 hover:underline">meetgenify.vercel.app</a>
      </div>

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
      <button id="nav-profile-btn" class="flex flex-col items-center gap-1 active:scale-95 transition-all text-slate-400 hover:text-slate-200">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-medium">Profile</span>
      </button>
      <button class="flex flex-col items-center gap-1 active:scale-95 transition-all text-blue-500">
        <svg class="w-5 h-5 filter drop-shadow-[0_0_8px_rgba(37,99,235,0.4)]" fill="currentColor" viewBox="0 0 24 24"><path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
        <span class="text-[9px] uppercase tracking-widest font-semibold">Settings</span>
      </button>
    </nav>
  `;

  // Go Back
  container.querySelector('#settings-back-btn').addEventListener('click', () => {
    window.navigateTo('chats');
  });

  // Bind Logout
  container.querySelector('#signout-btn').addEventListener('click', async () => {
    const confirmed = await showConfirm("Do you wish to log out from GenChat?");
    if (confirmed) {
      await logoutUser();
      window.navigateTo('auth');
    }
  });

  // Bind settings toggles dynamically
  let userSettingsRef = null;

  const unsubscribeProfile = subscribeToUserProfile(currentUid, (profile) => {
    if (profile) {
      const settings = profile.settings || {};
      userSettingsRef = settings;

      // Theme toggle sync visual
      const lightThemeActive = settings.theme === 'light';
      syncToggleElement('#theme-toggle', lightThemeActive);

      // Bubble color ring offsets sync
      const activeColor = settings.bubbleColor || '#2563eb';
      container.querySelectorAll('.color-bubble').forEach(b => {
        if (b.getAttribute('data-color') === activeColor) {
          b.className = "w-7.5 h-7.5 rounded-full cursor-pointer ring-2 ring-blue-500 ring-offset-2 ring-offset-slate-900 border border-white/15 color-bubble";
        } else {
          b.className = "w-7.5 h-7.5 rounded-full cursor-pointer border border-white/15 color-bubble";
        }
      });

      // Font select sync
      const fontSel = container.querySelector('#font-select');
      fontSel.value = settings.fontSize || 'medium';

      // Notif sync
      syncToggleElement('#notif-toggle', settings.notificationsEnabled !== false);
      syncToggleElement('#group-notif-toggle', settings.groupNotifications !== false);

      // Privacy sync
      syncToggleElement('#privacy-online', !profile.settings || settings.showOnlineStatus !== false);
      syncToggleElement('#privacy-status', !profile.settings || settings.showCurrently !== false);
    }
  });

  // Helper toggle sync
  function syncToggleElement(selector, val) {
    const el = container.querySelector(selector);
    if (!el) return;
    if (val) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  }

  // Set up click handlers of switches
  setupSwitchHandler('#theme-toggle', 'theme', (curr) => curr === 'light' ? 'dark' : 'light');
  setupSwitchHandler('#notif-toggle', 'notificationsEnabled', (curr) => curr === undefined ? false : !curr);
  setupSwitchHandler('#group-notif-toggle', 'groupNotifications', (curr) => curr === undefined ? false : !curr);
  setupSwitchHandler('#privacy-online', 'showOnlineStatus', (curr) => curr === undefined ? false : !curr);
  setupSwitchHandler('#privacy-status', 'showCurrently', (curr) => curr === undefined ? false : !curr);

  function setupSwitchHandler(selector, settingKey, toggleValueFn) {
    const el = container.querySelector(selector);
    el.addEventListener('click', async () => {
      if (userSettingsRef) {
        const nextVal = toggleValueFn(userSettingsRef[settingKey]);
        const updated = { ...userSettingsRef, [settingKey]: nextVal };
        await updateUserProfile(currentUid, { settings: updated });
      }
    });
  }

  // Preset bubble click Accent modifiers
  container.querySelectorAll('.color-bubble').forEach(b => {
    b.addEventListener('click', async () => {
      const color = b.getAttribute('data-color');
      if (userSettingsRef) {
        const updated = { ...userSettingsRef, bubbleColor: color };
        await updateUserProfile(currentUid, { settings: updated });
      }
    });
  });

  // Font select modifiers
  const fontSel = container.querySelector('#font-select');
  fontSel.addEventListener('change', async (e) => {
    const value = e.target.value;
    if (userSettingsRef) {
      const updated = { ...userSettingsRef, fontSize: value };
      await updateUserProfile(currentUid, { settings: updated });
    }
  });

  // Main chat footprint clears
  container.querySelector('#clear-all-dirs-btn').addEventListener('click', async () => {
    const confirmed = await showConfirm("WARNING: Proceeding will erase all messaging traces across your chats. This is permanent and irreversible. Continue?");
    if (confirmed) {
      try {
        const chatsRef = collection(db, 'chats');
        const q = query(chatsRef, where('members', 'array-contains', currentUid));
        const snap = await getDocs(q);
        for (const docSnap of snap.docs) {
          await clearChatHistory(docSnap.id);
        }
        showToast("Successfully purged all chat thread footprints.", "success");
      } catch (err) {
        showToast("Error during purging footprints: " + err.message, "error");
      }
    }
  });

  // Navigation binders
  container.querySelector('#nav-chats-btn').addEventListener('click', () => window.navigateTo('chats'));
  container.querySelector('#nav-search-btn').addEventListener('click', () => window.navigateTo('newchat'));
  container.querySelector('#nav-profile-btn').addEventListener('click', () => window.navigateTo('profile'));

  // Clean dynamic bindings on exit
  container.cleanup = () => {
    unsubscribeProfile();
  };
}
