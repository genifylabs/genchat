// Authentication Page Component (Sign In / Sign Up)

import { signUpWithEmail, signInWithEmail, signInWithGoogle } from '../auth.js';

export function renderAuth(container) {
  let activeTab = 'signin'; // 'signin' or 'signup'

  // Parent background with radial blue glow
  container.className = "flex items-center justify-center min-h-[100dvh] bg-[#0a1628] relative px-4 overflow-hidden";
  
  // Radial glow overlay
  const glow = document.createElement('div');
  glow.className = "absolute inset-0 radial-glow pointer-events-none";
  container.appendChild(glow);

  const mainCard = document.createElement('div');
  mainCard.className = "w-full max-w-md glass-panel p-8 rounded-3xl relative z-10 transition-all duration-300 shadow-2xl border border-white/10";
  container.appendChild(mainCard);

  function drawCard() {
    mainCard.innerHTML = `
      <div class="text-center mb-8">
        <h1 class="text-3xl font-bold text-white tracking-wider mb-1">GenChat</h1>
        <p class="text-xs text-blue-400 tracking-widest uppercase mb-1">by Genify</p>
        <p class="text-xs text-slate-400">Frosted Signal Chat Experience</p>
      </div>

      <!-- Tab Switcher -->
      <div class="flex bg-white/5 p-1 rounded-xl mb-6 border border-white/5">
        <button id="tab-signin" class="flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${activeTab === 'signin' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/40' : 'text-slate-400 hover:text-white'}">
          Sign In
        </button>
        <button id="tab-signup" class="flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${activeTab === 'signup' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/40' : 'text-slate-400 hover:text-white'}">
          Sign Up
        </button>
      </div>

      <!-- Alert Notification -->
      <div id="auth-alert" class="hidden mb-4 p-3 bg-red-500/15 border border-red-500/30 text-red-200 text-xs rounded-xl text-center"></div>

      <!-- Form -->
      <form id="auth-form" class="space-y-4">
        ${activeTab === 'signup' ? `
          <div>
            <label class="block text-xs text-slate-400 font-medium mb-1.5 uppercase tracking-wider">Display Name</label>
            <input type="text" id="auth-name" required placeholder="John Doe" class="w-full px-4 py-3 text-sm rounded-xl glass-input outline-none focus:border-blue-500 transition-all duration-200 lowercase tracking-wide" />
          </div>
        ` : ''}

        <div>
          <label class="block text-xs text-slate-400 font-medium mb-1.5 uppercase tracking-wider">Email Address</label>
          <input type="email" id="auth-email" required placeholder="name@example.com" class="w-full px-4 py-3 text-sm rounded-xl glass-input outline-none focus:border-blue-500 transition-all duration-200" />
        </div>

        <div>
          <label class="block text-xs text-slate-400 font-medium mb-1.5 uppercase tracking-wider">Password</label>
          <input type="password" id="auth-password" required placeholder="••••••••" class="w-full px-4 py-3 text-sm rounded-xl glass-input outline-none focus:border-blue-500 transition-all duration-200" />
        </div>

        <button type="submit" id="submit-btn" class="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-blue-600/30 active:scale-95 transition-all duration-150 flex items-center justify-center gap-2">
          <span>${activeTab === 'signin' ? 'Sign In' : 'Create Account'}</span>
        </button>
      </form>

      <!-- Divider -->
      <div class="flex items-center my-6">
        <div class="flex-1 h-px bg-white/10"></div>
        <span class="px-3 text-[10px] text-slate-500 uppercase tracking-widest">Or connect with</span>
        <div class="flex-1 h-px bg-white/10"></div>
      </div>

      <!-- Google Authentication button -->
      <button id="google-btn" class="w-full py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm font-medium rounded-xl active:scale-95 transition-all duration-150 flex items-center justify-center gap-3">
        <svg class="w-4 h-4" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        <span>Google Sign In</span>
      </button>
    `;

    // Sign In tab handler
    mainCard.querySelector('#tab-signin').addEventListener('click', () => {
      activeTab = 'signin';
      drawCard();
    });

    // Sign Up tab handler
    mainCard.querySelector('#tab-signup').addEventListener('click', () => {
      activeTab = 'signup';
      drawCard();
    });

    // Handle Form Submit
    const authForm = mainCard.querySelector('#auth-form');
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = mainCard.querySelector('#auth-email').value;
      const password = mainCard.querySelector('#auth-password').value;
      const submitBtn = mainCard.querySelector('#submit-btn');
      const docAlert = mainCard.querySelector('#auth-alert');

      // Visual feedback loading
      submitBtn.disabled = true;
      submitBtn.querySelector('span').innerText = 'Processing...';
      docAlert.classList.add('hidden');

      try {
        if (activeTab === 'signup') {
          const name = mainCard.querySelector('#auth-name').value;
          await signUpWithEmail(email, password, name);
        } else {
          await signInWithEmail(email, password);
        }
      } catch (err) {
        docAlert.classList.remove('hidden');
        docAlert.innerText = err.message;
        submitBtn.disabled = false;
        submitBtn.querySelector('span').innerText = activeTab === 'signin' ? 'Sign In' : 'Create Account';
      }
    });

    // Handle Google Connect
    mainCard.querySelector('#google-btn').addEventListener('click', async () => {
      const docAlert = mainCard.querySelector('#auth-alert');
      docAlert.classList.add('hidden');
      try {
        await signInWithGoogle();
      } catch (err) {
        docAlert.classList.remove('hidden');
        docAlert.innerText = err.message;
      }
    });
  }

  drawCard();
}
