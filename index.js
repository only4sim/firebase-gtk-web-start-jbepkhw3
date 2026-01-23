// Import stylesheets
import './style.css';
// Firebase App (the core Firebase SDK) is always required
import { initializeApp } from 'firebase/app';

// Add the Firebase products and methods that you want to use
import {
  getAuth,
  EmailAuthProvider,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  sendEmailVerification,
} from 'firebase/auth';

// ...
import {
  getFirestore,
  addDoc,
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  setDoc,
  where,
} from 'firebase/firestore';

import * as firebaseui from 'firebaseui';

// Document elements
const startRsvpButton = document.getElementById('startRsvp');
const guestbookContainer = document.getElementById('guestbook-container');

const form = document.getElementById('leave-message');
const input = document.getElementById('message');
const guestbook = document.getElementById('guestbook');
const numberAttending = document.getElementById('number-attending');
const numberNoAttending = document.getElementById('number-no-attending');
const rsvpYes = document.getElementById('rsvp-yes');
const rsvpNo = document.getElementById('rsvp-no');
const verificationWarning = document.getElementById('verification-warning');
const btnCheckVerification = document.getElementById('btn-check-verification');
const verificationStatus = document.getElementById('verification-status');

let rsvpListener = null;
let guestbookListener = null;

let db, auth;

async function main() {
  // Add Firebase project configuration object here
  const firebaseConfig = {
    apiKey: 'AIzaSyAIYpTBHGRqZlhFdOx62MnDNIhwXniuqL4',
    authDomain: 'fir-web-codelab-4ab51.firebaseapp.com',
    projectId: 'fir-web-codelab-4ab51',
    storageBucket: 'fir-web-codelab-4ab51.firebasestorage.app',
    messagingSenderId: '1064203920938',
    appId: '1:1064203920938:web:80a9c9fee13d1a3b09c553',
    measurementId: 'G-0D8N2W9GC0',
  };
  initializeApp(firebaseConfig);
  auth = getAuth();
  db = getFirestore();

  // FirebaseUI config
  const uiConfig = {
    credentialHelper: firebaseui.auth.CredentialHelper.NONE,
    signInFlow: 'popup',
    signInOptions: [
      // Email / Password Provider.
      {
        provider: EmailAuthProvider.PROVIDER_ID,
        // Whether the display name should be displayed in Sign Up page.
        requireDisplayName: true,
      },
      // signInWithEmailAndPassword,
      // Whether the display name should be displayed in Sign Up page.
    ],
    callbacks: {
      signInSuccessWithAuthResult: function (authResult, redirectUrl) {
        // Handle sign-in.

        const user = authResult.user;
        const isNewUser = authResult.additionalUserInfo.isNewUser;

        // For newly registered users, send a verification email.
        if (isNewUser) {
          sendEmailVerification(user).then(() => {
            console.log('The verification email has been sent.');
            alert(
              'Registration successful! Please check your email and click the verification link.'
            );
          });
        }

        // Return false to avoid redirect.
        return false;
      },
    },
  };

  const ui = new firebaseui.auth.AuthUI(auth);
  ui.disableAutoSignIn();

  //  Define two helper functions to control the display/hiding of the interface.

  //  A. Display Core Features (Verified Users)
  function showAppContent(user) {
    guestbookContainer.style.display = 'block'; // Display message board
    verificationWarning.style.display = 'none'; // Hide warning dialog
    startRsvpButton.textContent = 'LOGOUT';

    // Subscription Data
    subscribeGuestbook();
    subscribeCurrentRSVP(user);
  }

  // B. Hide core features (unverified users or not logged in)
  function hideAppContent(isLoggedInButUnverified = false) {
    guestbookContainer.style.display = 'none'; // Hide Message Board
    unsubscribeGuestbook();
    unsubscribeCurrentRSVP();

    if (isLoggedInButUnverified) {
      // If logged in but not verified: Display a warning dialog
      verificationWarning.style.display = 'block';
      startRsvpButton.textContent = 'LOGOUT';
    } else {
      // If not logged in at all: Hide the warning dialog
      verificationWarning.style.display = 'none';
      startRsvpButton.textContent = 'RSVP';
    }
  }

  // Listen to RSVP button clicks
  // Called when the user clicks the RSVP button
  startRsvpButton.addEventListener('click', () => {
    if (auth.currentUser) {
      // User is signed in; allows user to sign out
      signOut(auth);
    } else {
      // No user is signed in; allows user to sign in
      ui.start('#firebaseui-auth-container', uiConfig);
    }
  });
  // Listen to the current Auth state
  onAuthStateChanged(auth, (user) => {
    if (user) {
      startRsvpButton.textContent = 'LOGOUT';

      if (user.emailVerified) {
        // --- Case A: Email verified ---
        // Allow access to core features
        // Show guestbook to logged-in users
        showAppContent(user);
      } else {
        // --- Situation B: Email Not Verified ---
        // Hide core functionality
        hideAppContent(true);
      }
    } else {
      hideAppContent(false);
    }
  });

  // Listen to the form submission
  form.addEventListener('submit', async (e) => {
    // Prevent the default form redirect
    e.preventDefault();
    // Write a new message to the database collection "guestbook"
    addDoc(collection(db, 'guestbook'), {
      text: input.value,
      timestamp: Date.now(),
      name: auth.currentUser.displayName,
      userId: auth.currentUser.uid,
    });
    // clear message input field
    input.value = '';
    // Return false to avoid redirect
    return false;
  });

  // Listen to guestbook updates
  function subscribeGuestbook() {
    const q = query(collection(db, 'guestbook'), orderBy('timestamp', 'desc'));
    guestbookListener = onSnapshot(q, (snaps) => {
      // Reset page
      guestbook.innerHTML = '';
      // Loop through documents in database
      snaps.forEach((doc) => {
        // Create an HTML entry for each document and add it to the chat
        const entry = document.createElement('p');
        entry.textContent = doc.data().name + ': ' + doc.data().text;
        guestbook.appendChild(entry);
      });
    });
  }

  // Unsubscribe from guestbook updates
  function unsubscribeGuestbook() {
    if (guestbookListener != null) {
      guestbookListener();
      guestbookListener = null;
    }
  }

  // Listen to RSVP responses
  rsvpYes.onclick = async () => {
    // Get a reference to the user's document in the attendees collection
    const userRef = doc(db, 'attendees', auth.currentUser.uid);

    // If they RSVP'd yes, save a document with attending: true
    try {
      await setDoc(userRef, {
        attending: true,
      });
    } catch (e) {
      console.error(e);
    }
  };
  rsvpNo.onclick = async () => {
    // Get a reference to the user's document in the attendees collection
    const userRef = doc(db, 'attendees', auth.currentUser.uid);

    // If they RSVP'd false, save a document with attending: false
    try {
      await setDoc(userRef, {
        attending: false,
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Listen for attendee list
  const attendingQuery = query(
    collection(db, 'attendees'),
    where('attending', '==', true)
  );
  const unsubscribe = onSnapshot(attendingQuery, (snap) => {
    const newAttendeeCount = snap.docs.length;
    numberAttending.innerHTML = newAttendeeCount + ' people going';
  });

  // Listen for attendee list
  const noAttendingQuery = query(
    collection(db, 'attendees'),
    where('attending', '==', false)
  );
  const nounsubscribe = onSnapshot(noAttendingQuery, (snap) => {
    const newNoAttendeeCount = snap.docs.length;
    numberNoAttending.innerHTML = newNoAttendeeCount + ' people are not going';
  });

  // Listen for attendee list
  function subscribeCurrentRSVP(user) {
    const ref = doc(db, 'attendees', user.uid);
    rsvpListener = onSnapshot(ref, (doc) => {
      if (doc && doc.data()) {
        const attendingResponse = doc.data().attending;

        // Update css classes for buttons
        if (attendingResponse) {
          rsvpYes.className = 'clicked';
          rsvpNo.className = '';
        } else {
          rsvpYes.className = '';
          rsvpNo.className = 'clicked';
        }
      }
    });
  }

  function unsubscribeCurrentRSVP() {
    if (rsvpListener != null) {
      rsvpListener();
      rsvpListener = null;
    }
    rsvpYes.className = '';
    rsvpNo.className = '';
  }

  btnCheckVerification.addEventListener('click', async () => {
    const user = auth.currentUser;

    if (user) {
      verificationStatus.textContent = 'Checking...';

      try {
        // Force refresh user data without reloading the page
        await user.reload();

        // After reload completes, the user.emailVerified property will be updated.
        if (user.emailVerified) {
          verificationStatus.textContent = 'Verification successful!';
          verificationStatus.style.color = 'green';

          // Delay for 1 second to allow the user to see the success prompt, then switch to the next interface
          setTimeout(() => {
            showAppContent(user);
          }, 1000);
        } else {
          verificationStatus.textContent =
            'System verification is still pending. Please try again later.';
          verificationStatus.style.color = 'red';
        }
      } catch (error) {
        console.error('Refresh failed', error);
        verificationStatus.textContent = 'Check failed. Please try again.';
      }
    }
  });
}
main();
