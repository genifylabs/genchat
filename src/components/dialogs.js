// High-fidelity Custom Toast, Confirm & Prompt overlays
// Engineered to bypass blocking browser dialog constraints within iFrames

let toastContainer = null;

function ensureToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.className = "fixed top-6 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2.5 w-full max-w-sm px-4 pointer-events-none";
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

export function showToast(message, type = 'info') {
  const container = ensureToastContainer();
  const toast = document.createElement('div');
  
  // Style according to type
  let iconHtml = '';
  let borderClass = 'border-white/10';
  let badgeColor = 'text-blue-400 bg-blue-500/10';
  
  if (type === 'success') {
    iconHtml = `<svg class="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>`;
    borderClass = 'border-green-500/20';
    badgeColor = 'text-green-400 bg-green-500/10';
  } else if (type === 'error') {
    iconHtml = `<svg class="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`;
    borderClass = 'border-red-500/20';
    badgeColor = 'text-red-400 bg-red-500/10';
  } else if (type === 'warning') {
    iconHtml = `<svg class="w-4 h-4 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`;
    borderClass = 'border-yellow-500/20';
    badgeColor = 'text-yellow-400 bg-yellow-500/10';
  } else {
    // Info
    iconHtml = `<svg class="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
    borderClass = 'border-blue-500/10';
    badgeColor = 'text-blue-400 bg-blue-500/10';
  }

  toast.className = `w-full glass-panel pl-4 pr-5 py-3.5 rounded-2xl border ${borderClass} flex items-center gap-3 shadow-2xl pointer-events-auto transition-all duration-300 translate-y-[-10px] opacity-0`;
  toast.innerHTML = `
    <div class="flex-shrink-0 w-8 h-8 rounded-xl ${badgeColor} flex items-center justify-center">
      ${iconHtml}
    </div>
    <div class="flex-1 min-w-0">
      <p class="text-xs font-semibold text-white leading-snug">${message}</p>
    </div>
    <button class="flex-shrink-0 text-slate-400 hover:text-white" id="close-toast">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
    </button>
  `;

  container.appendChild(toast);

  // Trigger entering transition
  setTimeout(() => {
    toast.style.transform = 'translateY(0)';
    toast.style.opacity = '1';
  }, 10);

  // Close handler
  const closeBtn = toast.querySelector('#close-toast');
  const dismissToast = () => {
    toast.style.transform = 'translateY(-10px)';
    toast.style.opacity = '0';
    setTimeout(() => {
      toast.remove();
    }, 300);
  };
  
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissToast();
  });

  // Auto self-destruct
  setTimeout(() => {
    if (toast.parentNode) {
      dismissToast();
    }
  }, 4000);
}

export function showConfirm(message, confirmText = 'Confirm', cancelText = 'Cancel') {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = "fixed inset-0 bg-black/60 backdrop-blur-sm z-[150] flex items-center justify-center p-6 transition-opacity duration-200 opacity-0";
    
    const card = document.createElement('div');
    card.className = "w-full max-w-sm glass-panel p-6 rounded-3xl border border-white/10 shadow-2xl flex flex-col gap-5 text-center transition-all duration-200 scale-95 opacity-0";
    card.innerHTML = `
      <div class="mx-auto w-12 h-12 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-400">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
        </svg>
      </div>
      <div class="space-y-1">
        <h3 class="text-sm font-bold text-white tracking-wide">Are you sure?</h3>
        <p class="text-[11px] text-slate-300 leading-relaxed">${message}</p>
      </div>
      <div class="flex gap-3">
        <button id="confirm-cancel" class="flex-1 py-2.5 border border-white/10 hover:bg-white/5 text-xs font-semibold rounded-xl text-slate-400 hover:text-white active:scale-95 transition-all">
          ${cancelText}
        </button>
        <button id="confirm-submit" class="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-xs font-semibold rounded-xl text-white shadow-lg shadow-blue-600/20 active:scale-95 transition-all">
          ${confirmText}
        </button>
      </div>
    `;

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    // Fade in
    setTimeout(() => {
      backdrop.style.opacity = '1';
      card.style.transform = 'scale(1)';
      card.style.opacity = '1';
    }, 10);

    const close = (value) => {
      backdrop.style.opacity = '0';
      card.style.transform = 'scale(0.95)';
      card.style.opacity = '0';
      setTimeout(() => {
        backdrop.remove();
        resolve(value);
      }, 200);
    };

    backdrop.querySelector('#confirm-cancel').addEventListener('click', () => close(false));
    backdrop.querySelector('#confirm-submit').addEventListener('click', () => close(true));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close(false);
    });
  });
}

export function showPrompt(message, defaultValue = '', inputPlaceholder = 'Type here...') {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = "fixed inset-0 bg-black/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4 transition-opacity duration-200 opacity-0";
    
    const card = document.createElement('div');
    card.className = "w-full max-w-sm glass-panel p-6 rounded-3xl border border-white/10 shadow-2xl flex flex-col gap-4 text-center transition-all duration-200 scale-95 opacity-0";
    card.innerHTML = `
      <div class="space-y-1.5 text-center">
        <h3 class="text-sm font-bold text-white tracking-wide">${message}</h3>
      </div>
      <div>
        <input type="text" id="prompt-val" value="${defaultValue}" placeholder="${inputPlaceholder}" class="w-full px-4 py-3 text-xs rounded-xl glass-input outline-none focus:border-blue-500 transition-all duration-200 font-medium text-center">
      </div>
      <div class="flex gap-3">
        <button id="prompt-cancel" class="flex-1 py-2.5 border border-white/10 hover:bg-white/5 text-xs font-semibold rounded-xl text-slate-400 hover:text-white active:scale-95 transition-all">
          Cancel
        </button>
        <button id="prompt-submit" class="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-xs font-semibold rounded-xl text-white shadow-lg shadow-blue-600/20 active:scale-95 transition-all">
          Submit
        </button>
      </div>
    `;

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    const inputNode = card.querySelector('#prompt-val');
    inputNode.focus();
    // Move cursor to end of text
    inputNode.selectionStart = inputNode.selectionEnd = inputNode.value.length;

    // Fade in
    setTimeout(() => {
      backdrop.style.opacity = '1';
      card.style.transform = 'scale(1)';
      card.style.opacity = '1';
    }, 10);

    const close = (value) => {
      backdrop.style.opacity = '0';
      card.style.transform = 'scale(0.95)';
      card.style.opacity = '0';
      setTimeout(() => {
        backdrop.remove();
        resolve(value);
      }, 200);
    };

    backdrop.querySelector('#prompt-cancel').addEventListener('click', () => close(null));
    backdrop.querySelector('#prompt-submit').addEventListener('click', () => {
      const val = inputNode.value;
      close(val);
    });

    inputNode.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = inputNode.value;
        close(val);
      } else if (e.key === 'Escape') {
        close(null);
      }
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close(null);
    });
  });
}
