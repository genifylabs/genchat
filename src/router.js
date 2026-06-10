// Single Page Application Router for GenChat

import { auth } from './firebase.js';
import { renderAuth } from './pages/auth.js';
import { renderChats } from './pages/chats.js';
import { renderChat } from './pages/chat.js';
import { renderNewChat } from './pages/newchat.js';
import { renderProfile } from './pages/profile.js';
import { renderSettings } from './pages/settings.js';

class Router {
  constructor() {
    this.root = document.getElementById('root');
    this.currentPage = 'auth';
    this.currentParams = null;
    this.user = null;
    this.profile = null;
  }

  // Handle initialization/redirect checks
  init(user, profile) {
    this.user = user;
    this.profile = profile;

    if (user) {
      // Authenticated users default to chats threads listing
      if (this.currentPage === 'auth') {
        this.navigateTo('chats');
      } else {
        this.navigateTo(this.currentPage, this.currentParams);
      }
    } else {
      // Force auth screen
      this.navigateTo('auth');
    }
  }

  // Navigate to target view with optional parameters
  navigateTo(page, params = null) {
    this.currentPage = page;
    this.currentParams = params;

    if (!auth.currentUser && page !== 'auth') {
      this.currentPage = 'auth';
    }

    this.root.innerHTML = ''; // Clean canvas

    // Frame with animation wrapper
    const transitionContainer = document.createElement('div');
    transitionContainer.className = 'w-full h-full animate-page-in flex flex-col overflow-hidden';
    this.root.appendChild(transitionContainer);

    // Load light/dark class on root HTML
    const theme = this.profile?.settings?.theme || 'dark';
    if (theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }

    // Direct routing map
    switch (this.currentPage) {
      case 'auth':
        renderAuth(transitionContainer);
        break;
      case 'chats':
        renderChats(transitionContainer);
        break;
      case 'chat':
        renderChat(transitionContainer, params);
        break;
      case 'newchat':
        renderNewChat(transitionContainer);
        break;
      case 'profile':
        renderProfile(transitionContainer, params);
        break;
      case 'settings':
        renderSettings(transitionContainer);
        break;
      default:
        renderChats(transitionContainer);
    }
  }
}

export const router = new Router();
window.navigateTo = (page, params) => router.navigateTo(page, params);
