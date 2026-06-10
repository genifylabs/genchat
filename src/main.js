// Applet Bootstrap Launcher

import './index.css';
import { auth, isFirebaseValid, firebaseInitError } from './firebase.js';
import { onAuthChanged } from './auth.js';
import { updateOnlineStatus } from './db.js';
import { router } from './router.js';

// If Firebase is invalid, display a gorgeous, high-fidelity setup guide
if (!isFirebaseValid) {
  const root = document.getElementById('root');
  if (root) {
    root.className = "w-full min-h-[100dvh] overflow-y-auto bg-[#0a1628] text-slate-100 font-sans p-6 md:p-12 relative flex flex-col items-center select-text";
    
    // Add glowing background layer
    const glow = document.createElement('div');
    glow.className = "absolute inset-0 radial-glow pointer-events-none z-0";
    root.appendChild(glow);

    const container = document.createElement('div');
    container.className = "w-full max-w-3xl glass-panel p-8 md:p-12 rounded-3xl relative z-10 border border-white/10 shadow-2xl space-y-8 my-auto";
    container.innerHTML = `
      <div class="text-center space-y-3">
        <div class="inline-flex items-center justify-center p-3.5 bg-blue-600/10 border border-blue-500/20 text-blue-400 rounded-2xl mb-2 animate-pulse">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M13 10V3L4 14h7v7l9-11h-7z" stroke-dasharray="100" stroke-dashoffset="0"></path>
          </svg>
        </div>
        <h1 class="text-3xl font-extrabold tracking-tight text-white md:text-4xl text-transparent bg-clip-text bg-gradient-to-r from-white to-blue-200">Firebase Setup Assistant</h1>
        <p class="text-sm text-slate-400 max-w-xl mx-auto">Link your custom Firebase project by placing your configuration inside <code class="px-2 py-0.5 bg-white/5 border border-white/10 rounded font-mono text-blue-300">firebase-applet-config.json</code> in the sidebar.</p>
        
        ${firebaseInitError ? `
          <div class="mt-4 p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-200 font-mono text-left max-w-xl mx-auto space-y-1">
            <span class="font-bold block text-red-400">Initialization Error:</span>
            <span>${firebaseInitError}</span>
          </div>
        ` : ''}
      </div>

      <div class="space-y-6">
        <h2 class="text-lg font-bold text-white flex items-center gap-3 border-b border-white/5 pb-2">
          <span class="flex items-center justify-center w-5 h-5 bg-blue-600 text-white rounded-md text-xs font-bold font-mono">1</span>
          Create a New Firebase Project
        </h2>
        <div class="pl-8 text-sm text-slate-300 space-y-2 leading-relaxed">
          <p>Go to the official <a href="https://console.firebase.google.com/" target="_blank" class="text-blue-400 hover:underline inline-flex items-center gap-1 font-medium">Firebase Console <svg class="w-3.5 h-3.5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg></a>.</p>
          <p>Click <strong>Add Project</strong>, enter a project name (e.g., <code class="px-1.5 py-0.5 bg-white/5 rounded font-mono text-xs">my-genchat-experience</code>), and hit proceed.</p>
        </div>

        <h2 class="text-lg font-bold text-white flex items-center gap-3 border-b border-white/5 pb-2">
          <span class="flex items-center justify-center w-5 h-5 bg-blue-600 text-white rounded-md text-xs font-bold font-mono">2</span>
          Enable Authentication Providers
        </h2>
        <div class="pl-8 text-sm text-slate-300 space-y-2 leading-relaxed">
          <p>Navigate to <strong>Authentication</strong> > <strong>Get Started</strong>, and switch to the <strong>Sign-in method</strong> tab.</p>
          <p>Enable the <strong>Email/Password</strong> provider (required for sign-up/login).</p>
          <p>Optionally enable the <strong>Google Sign-In</strong> provider if you intend to use single sign-on.</p>
        </div>

        <h2 class="text-lg font-bold text-white flex items-center gap-3 border-b border-white/5 pb-2">
          <span class="flex items-center justify-center w-5 h-5 bg-blue-600 text-white rounded-md text-xs font-bold font-mono">3</span>
          Provision Firestore Database
        </h2>
        <div class="pl-8 text-sm text-slate-300 space-y-2 leading-relaxed">
          <p>Go to <strong>Firestore Database</strong> and click <strong>Create Database</strong>.</p>
          <p>Select your preferred cloud region and proceed in <strong>Production Mode</strong>.</p>
          <p>Choose <strong>Start a database</strong> with standard configuration settings.</p>
        </div>

        <h2 class="text-lg font-bold text-white flex items-center gap-3 border-b border-white/5 pb-2">
          <span class="flex items-center justify-center w-5 h-5 bg-blue-600 text-white rounded-md text-xs font-bold font-mono">4</span>
          Configure Secure Security Rules
        </h2>
        <div class="pl-8 text-sm text-slate-300 space-y-3 leading-relaxed">
          <p>To ensure robust security and prevent unauthorized leakages, switch to the <strong>Rules</strong> tab inside your Cloud Firestore dashboard, paste the rules pattern below, and click <strong>Publish</strong>:</p>
          
          <pre class="w-full bg-slate-950/85 text-xs text-blue-300 p-5 rounded-2xl overflow-x-auto border border-white/5 shadow-inner leading-relaxed select-all max-h-80 font-mono">rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
    function isSignedIn() {
      return request.auth != null;
    }
    function isOwner(uid) {
      return isSignedIn() && request.auth.uid == uid;
    }
    match /users/{uid} {
      allow read: if isSignedIn();
      allow write: if isOwner(uid);
    }
    match /chats/{chatId} {
      allow read: if isSignedIn() && (resource == null || (request.auth.uid in resource.data.members));
      allow create: if isSignedIn() && (request.auth.uid in request.resource.data.members);
      allow update: if isSignedIn() && (request.auth.uid in resource.data.members);
      allow delete: if false;
    }
    match /chats/{chatId}/messages/{messageId} {
      allow read: if isSignedIn();
      allow create: if isSignedIn() && request.resource.data.senderId == request.auth.uid;
      allow update, delete: if false;
    }
  }
}</pre>
        </div>

        <h2 class="text-lg font-bold text-white flex items-center gap-3 border-b border-white/5 pb-2">
          <span class="flex items-center justify-center w-5 h-5 bg-blue-600 text-white rounded-md text-xs font-bold font-mono">5</span>
          Paste Your Credentials
        </h2>
        <div class="pl-8 text-sm text-slate-300 space-y-3 leading-relaxed">
          <p>In your Firebase project settings, click the <strong>Web App (</>)</strong> icon to register your application, copy the generated <code class="px-1 py-0.5 bg-white/5 rounded font-mono text-xs">firebaseConfig</code> JSON block, and overwrite the contents of <code class="px-1.5 py-0.5 bg-white/5 rounded font-mono text-xs">firebase-applet-config.json</code> in this IDE:</p>
          <pre class="w-full bg-slate-950/85 text-xs text-blue-300 p-5 rounded-2xl overflow-x-auto border border-white/5 shadow-inner leading-relaxed font-mono">{
  "apiKey": "YOUR_API_KEY",
  "authDomain": "YOUR_PROJECT_ID.firebaseapp.com",
  "projectId": "YOUR_PROJECT_ID",
  "storageBucket": "YOUR_PROJECT_ID.firebasestorage.app",
  "messagingSenderId": "YOUR_SENDER_ID",
  "appId": "YOUR_APP_ID",
  "firestoreDatabaseId": "(default)"
}</pre>
          <p class="text-xs text-yellow-500/80 italic font-medium">💡 GenChat will reload and boot up automatically once valid credentials are saved in the config.</p>
        </div>
      </div>
    `;
    root.appendChild(container);
  }
} else {
  // Global single initialization state
  let isAuthSynced = false;

  // Initialize secure Auth changed listener
  onAuthChanged((user, profile) => {
    const prevUser = router.user;
    router.user = user;
    router.profile = profile;

    if (!isAuthSynced) {
      isAuthSynced = true;
      router.init(user, profile);
    } else {
      // If state changes dynamically (such as logs out or upgrades profile fields live)
      // sync internal properties and handle immediate redirections
      if (!user) {
        router.navigateTo('auth');
      } else if (!prevUser && user) {
        router.navigateTo('chats');
      }
    }
  });

  // Presence syncing: tab visibility focus tracking
  window.addEventListener('focus', () => {
    updateOnlineStatus(true);
  });

  window.addEventListener('blur', () => {
    updateOnlineStatus(false);
  });

  // Periodic presence pulse checks
  setInterval(() => {
    if (auth && auth.currentUser) {
      updateOnlineStatus(true);
    }
  }, 35000);
}

