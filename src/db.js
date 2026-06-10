import { 
  collection, 
  doc, 
  setDoc, 
  addDoc, 
  updateDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  onSnapshot, 
  serverTimestamp,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase.js';

// --- Users and Profile Presence ---

// Get active profile stream
export function subscribeToUserProfile(uid, callback) {
  const userRef = doc(db, 'users', uid);
  return onSnapshot(userRef, (snap) => {
    if (snap.exists()) {
      callback(snap.data());
    } else {
      callback(null);
    }
  }, (err) => {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  });
}

// Search all users by name or email
export async function searchAllUsers(searchText) {
  const colRef = collection(db, 'users');
  try {
    const snap = await getDocs(colRef);
    const users = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (docSnap.id !== auth.currentUser?.uid) {
        const text = searchText.toLowerCase();
        const matchesName = data.displayName?.toLowerCase().includes(text);
        const matchesEmail = data.email?.toLowerCase().includes(text);
        if (matchesName || matchesEmail) {
          users.push({ uid: docSnap.id, ...data });
        }
      }
    });
    return users;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

// Update profile fields
export async function updateUserProfile(uid, updates) {
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// Helper to update online status
export async function updateOnlineStatus(online) {
  const user = auth.currentUser;
  if (!user) return;
  const userRef = doc(db, 'users', user.uid);
  try {
    await updateDoc(userRef, {
      onlineStatus: online,
      lastSeen: serverTimestamp()
    });
  } catch (err) {
    console.warn("Failed updating user presence", err);
  }
}

// --- Chat Conversations ---

// Subscribe to active user's chat threads
export function subscribeToUserChats(uid, callback) {
  const colRef = collection(db, 'chats');
  const q = query(colRef, where('members', 'array-contains', uid));
  
  return onSnapshot(q, (snap) => {
    const chats = [];
    snap.forEach((docSnap) => {
      chats.push({ chatId: docSnap.id, ...docSnap.data() });
    });
    // Sort locally by latest message timestamp or creation
    chats.sort((a, b) => {
      const timeA = a.lastMessage?.timestamp?.seconds || a.createdAt?.seconds || 0;
      const timeB = b.lastMessage?.timestamp?.seconds || b.createdAt?.seconds || 0;
      return timeB - timeA;
    });
    callback(chats);
  }, (err) => {
    handleFirestoreError(err, OperationType.LIST, 'chats');
  });
}

// Create a new direct chat (private) or group
export async function createChat(type, membersList, groupDetails = {}) {
  const colRef = collection(db, 'chats');
  const user = auth.currentUser;
  if (!user) throw new Error("A authenticated session is required.");

  // For private chats, check if one already exists
  if (type === 'private' && membersList.length === 2) {
    const existing = await queryPrivateChat(membersList[0], membersList[1]);
    if (existing) return existing;
  }

  const payload = {
    type,
    members: membersList,
    createdAt: serverTimestamp(),
    createdBy: user.uid,
    unreadCount: membersList.reduce((acc, uid) => {
      acc[uid] = 0;
      return acc;
    }, {})
  };

  if (type === 'group') {
    payload.groupName = groupDetails.name || 'GenGroup';
    payload.groupPhoto = groupDetails.photo || `https://api.dicebear.com/7.x/identicon/svg?seed=${Date.now()}`;
    payload.challenge = null; // No pinned challenge initially
    payload.roles = {
      [user.uid]: 'admin'
    };
  }

  try {
    const newDoc = await addDoc(colRef, payload);
    return newDoc.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'chats');
  }
}

// Find existing private chat between two users
async function queryPrivateChat(userA, userB) {
  const colRef = collection(db, 'chats');
  const q = query(colRef, where('type', '==', 'private'), where('members', 'array-contains', userA));
  try {
    const snap = await getDocs(q);
    let matchedChatId = null;
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.members.includes(userB)) {
        matchedChatId = docSnap.id;
      }
    });
    return matchedChatId;
  } catch (err) {
    console.error("Query private chats error:", err);
    return null;
  }
}

// Update chat settings or metadata
export async function updateChatMetadata(chatId, updates) {
  const chatRef = doc(db, 'chats', chatId);
  try {
    await updateDoc(chatRef, updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}`);
  }
}

// Clear chat history
export async function clearChatHistory(chatId) {
  // Rather than batch-deleting all messages client-side (unreliable),
  // we can record a 'clearedAt' timestamp for this user inside their local application cache
  // or store it in the user's document/chat settings. For true vanilla purity, we can delete the chat messages
  // or simply update the lastClearedTimestamp. Let's do a fast query and delete current messages in the chat
  // if permitted, or mark them so client filters them out.
  const colRef = collection(db, 'chats', chatId, 'messages');
  try {
    const snap = await getDocs(colRef);
    snap.forEach(async (docSnap) => {
      await updateDoc(docSnap.ref, { isRemoved: true, text: "[history cleared]" });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages`);
  }
}

// --- Messages Handling ---

// Subscribe to real-time messages within a chat thread
export function subscribeToMessages(chatId, callback) {
  const colRef = collection(db, 'chats', chatId, 'messages');
  const q = query(colRef, orderBy('timestamp', 'asc'));

  return onSnapshot(q, (snap) => {
    const msgs = [];
    snap.forEach((docSnap) => {
      msgs.push({ messageId: docSnap.id, ...docSnap.data() });
    });
    callback(msgs);
  }, (err) => {
    handleFirestoreError(err, OperationType.LIST, `chats/${chatId}/messages`);
  });
}

// Send a new Chat Message (handling anonymous, scheduling, reply)
export async function sendMessage(chatId, messagePayload) {
  const colRef = collection(db, 'chats', chatId, 'messages');
  const user = auth.currentUser;
  if (!user) throw new Error("Credentials missing.");

  const payload = {
    senderId: user.uid,
    senderName: messagePayload.isAnonymous ? 'Ghost' : (user.displayName || 'User'),
    senderPhoto: messagePayload.isAnonymous 
      ? 'https://api.dicebear.com/7.x/identicon/svg?seed=ghost' 
      : (user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.uid}`),
    text: messagePayload.text,
    type: messagePayload.type || 'text',
    timestamp: serverTimestamp(),
    readBy: [user.uid],
    reactions: {},
    replyTo: messagePayload.replyTo || null,
    scheduledAt: messagePayload.scheduledAt || null,
    bookmarked: [],
    isRemoved: false
  };

  // If anonymous, save decryption reveal info for group creators/admins
  if (messagePayload.isAnonymous) {
    payload.isAnonymous = true;
    payload.revealInfo = {
      uid: user.uid,
      name: user.displayName || 'Unrevealed',
      photo: user.photoURL
    };
  }

  // Handle embedded Poll structure
  if (messagePayload.poll) {
    payload.poll = {
      question: messagePayload.poll.question,
      options: messagePayload.poll.options.map(opt => ({ text: opt, votes: [] }))
    };
    payload.type = 'text'; // standard card render
  }

  // Handle embedded Event structure
  if (messagePayload.event) {
    payload.event = {
      title: messagePayload.event.title,
      options: messagePayload.event.dates.map(date => ({ text: date, votes: [] }))
    };
    payload.type = 'text';
  }

  try {
    const ref = await addDoc(colRef, payload);
    
    // Update lastMessage on parent Chat doc
    const chatRef = doc(db, 'chats', chatId);
    await updateDoc(chatRef, {
      lastMessage: {
        text: messagePayload.poll ? '📊 New Poll' : (messagePayload.event ? '📅 New Event Proposed' : messagePayload.text),
        senderId: user.uid,
        timestamp: serverTimestamp()
      }
    });

    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `chats/${chatId}/messages`);
  }
}

// Unsend message with honesty - replaces text with "[message removed]"
export async function unsendMessage(chatId, messageId) {
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  try {
    await updateDoc(msgRef, {
      text: '[message removed]',
      isRemoved: true
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
  }
}

// Mark dynamic reaction updates (toggle)
export async function toggleMessageReaction(chatId, messageId, emoji) {
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  const user = auth.currentUser;
  if (!user) return;

  try {
    const snap = await getDoc(msgRef);
    if (snap.exists()) {
      const reactions = snap.data().reactions || {};
      const currentList = reactions[emoji] || [];
      let newList;
      if (currentList.includes(user.uid)) {
        newList = currentList.filter(uid => uid !== user.uid);
      } else {
        newList = [...currentList, user.uid];
      }

      const updatedReactions = { ...reactions };
      if (newList.length === 0) {
        delete updatedReactions[emoji];
      } else {
        updatedReactions[emoji] = newList;
      }

      await updateDoc(msgRef, { reactions: updatedReactions });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
  }
}

// Toggle bookmark status
export async function toggleMessageBookmark(chatId, messageId) {
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  const user = auth.currentUser;
  if (!user) return;

  try {
    const snap = await getDoc(msgRef);
    if (snap.exists()) {
      const bookmarked = snap.data().bookmarked || [];
      if (bookmarked.includes(user.uid)) {
        await updateDoc(msgRef, { bookmarked: arrayRemove(user.uid) });
      } else {
        await updateDoc(msgRef, { bookmarked: arrayUnion(user.uid) });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
  }
}

// Vote on real-time Poll options
export async function votePollOption(chatId, messageId, optionIndex) {
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  const user = auth.currentUser;
  if (!user) return;

  try {
    const snap = await getDoc(msgRef);
    if (snap.exists()) {
      const poll = snap.data().poll;
      if (poll && poll.options) {
        // Simple toggle of votes for this option, and remove from any other option (optional or pure single choice)
        poll.options.forEach((opt, idx) => {
          if (idx === optionIndex) {
            if (opt.votes.includes(user.uid)) {
              opt.votes = opt.votes.filter(u => u !== user.uid);
            } else {
              opt.votes.push(user.uid);
            }
          } else {
            // Unvote others for clean single-choice poll feel
            opt.votes = opt.votes.filter(u => u !== user.uid);
          }
        });
        await updateDoc(msgRef, { poll });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
  }
}

// Vote on Event Proposed Dates
export async function voteEventOption(chatId, messageId, optionIndex) {
  const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
  const user = auth.currentUser;
  if (!user) return;

  try {
    const snap = await getDoc(msgRef);
    if (snap.exists()) {
      const eventObj = snap.data().event;
      if (eventObj && eventObj.options) {
        eventObj.options.forEach((opt, idx) => {
          if (idx === optionIndex) {
            if (opt.votes.includes(user.uid)) {
              opt.votes = opt.votes.filter(u => u !== user.uid);
            } else {
              opt.votes.push(user.uid);
            }
          }
        });
        await updateDoc(msgRef, { event: eventObj });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
  }
}

// Pull-to-refresh helper to query bookmarked items for Profile view
export async function fetchUserBookmarks() {
  const user = auth.currentUser;
  if (!user) return [];
  
  // Since subcollections cannot be queried easily globally in a simple schema without collection group indexes,
  // we can list active chats the user is in, and retrieve bookmarked messages from their messages collection.
  const colRef = collection(db, 'chats');
  const q = query(colRef, where('members', 'array-contains', user.uid));
  
  try {
    const chatSnap = await getDocs(q);
    const bookmarksList = [];
    
    for (const chatDoc of chatSnap.docs) {
      const msgCol = collection(db, 'chats', chatDoc.id, 'messages');
      const msgSnap = await getDocs(msgCol);
      msgSnap.forEach((msgDoc) => {
        const msgData = msgDoc.data();
        if (msgData.bookmarked && msgData.bookmarked.includes(user.uid)) {
          bookmarksList.push({
            messageId: msgDoc.id,
            chatId: chatDoc.id,
            chatName: chatDoc.data().type === 'group' ? chatDoc.data().groupName : 'Direct Message',
            ...msgData
          });
        }
      });
    }
    
    return bookmarksList;
  } catch (err) {
    console.error("Fetch user bookmarks error", err);
    return [];
  }
}
