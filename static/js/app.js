/**
 * BigQuery Release Pulse - Client App Logic
 * Vanilla JavaScript (ES6+)
 */

document.addEventListener('DOMContentLoaded', () => {
    // STATE MANAGEMENT
    let allNotes = [];
    let activeFilter = 'all';
    let searchQuery = '';
    let selectedNote = null;

    // DOM ELEMENTS
    const btnRefresh = document.getElementById('btn-refresh');
    const refreshIcon = document.getElementById('refresh-icon');
    const lastUpdatedText = document.getElementById('last-updated-text');
    const searchInput = document.getElementById('search-input');
    const btnClearSearch = document.getElementById('btn-clear-search');
    const filterChipsList = document.getElementById('filter-chips-list');
    const feedStatus = document.getElementById('feed-status');
    const feedStatusMessage = document.getElementById('feed-status-message');
    const releaseNotesFeed = document.getElementById('release-notes-feed');
    
    // Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const btnCancelTweet = document.getElementById('btn-cancel-tweet');
    const btnPublishTweet = document.getElementById('btn-publish-tweet');
    const btnAddTags = document.getElementById('btn-add-tags');
    const btnResetTweet = document.getElementById('btn-reset-tweet');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const modalNoteType = document.getElementById('modal-note-type');
    const modalNoteDate = document.getElementById('modal-note-date');
    const modalNoteContent = document.getElementById('modal-note-content');
    const charCount = document.getElementById('char-count');
    const charCounterContainer = document.getElementById('char-counter-container');
    const charWarning = document.getElementById('char-warning');
    
    // Toast Elements
    const appToast = document.getElementById('app-toast');
    const toastIcon = document.getElementById('toast-icon');
    const toastMessage = document.getElementById('toast-message');

    // INITIALIZATION
    fetchNotes(false);

    // EVENT LISTENERS
    btnRefresh.addEventListener('click', () => fetchNotes(true));
    
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        btnClearSearch.style.display = searchQuery ? 'flex' : 'none';
        filterAndRenderFeed();
    });

    btnClearSearch.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        btnClearSearch.style.display = 'none';
        searchInput.focus();
        filterAndRenderFeed();
    });

    // Filter Chips Event Delegation
    filterChipsList.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;

        // Update active class
        document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        activeFilter = chip.dataset.type;
        filterAndRenderFeed();
    });

    // Modal Control Events
    btnCloseModal.addEventListener('click', closeModal);
    btnCancelTweet.addEventListener('click', closeModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeModal();
    });

    // Textarea changes
    tweetTextarea.addEventListener('input', updateCharCount);

    // Helpers inside Modal
    btnAddTags.addEventListener('click', addHashtags);
    btnResetTweet.addEventListener('click', resetTweetText);
    
    // Publish
    btnPublishTweet.addEventListener('click', publishTweet);

    // ----------------------------------------------------
    // API CALLS
    // ----------------------------------------------------
    async function fetchNotes(forceRefresh = false) {
        // Toggle loading UI
        setLoading(true, forceRefresh ? 'Fetching fresh updates from Google Cloud...' : 'Loading release notes...');
        
        try {
            const url = `/api/notes${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            const data = await response.json();
            
            if (data.success) {
                allNotes = data.items;
                
                // Update Last Updated Timestamp
                if (data.last_fetched) {
                    const date = new Date(data.last_fetched);
                    lastUpdatedText.textContent = `Last updated: ${formatTimeAgo(date)}`;
                } else {
                    lastUpdatedText.textContent = 'Updated just now';
                }
                
                // Update UI Filters Count
                updateFilterCounters();
                
                // Render feed
                filterAndRenderFeed();
                
                if (forceRefresh) {
                    showToast('Feed refreshed successfully!');
                }
            } else {
                showErrorState(data.error || 'Failed to fetch release notes.');
            }
        } catch (error) {
            console.error('API Error:', error);
            showErrorState('Network error occurred. Please verify your connection.');
        } finally {
            setLoading(false);
        }
    }

    // ----------------------------------------------------
    // SEARCH & FILTER SYSTEM
    // ----------------------------------------------------
    function filterAndRenderFeed() {
        // Apply search query and filter
        const filtered = allNotes.filter(note => {
            const matchesFilter = activeFilter === 'all' || note.type === activeFilter;
            
            const matchesSearch = !searchQuery || 
                note.date.toLowerCase().includes(searchQuery) ||
                note.type.toLowerCase().includes(searchQuery) ||
                note.text.toLowerCase().includes(searchQuery);
                
            return matchesFilter && matchesSearch;
        });

        renderFeed(filtered);
    }

    function updateFilterCounters() {
        const counts = {
            all: allNotes.length,
            Feature: 0,
            Announcement: 0,
            Issue: 0,
            Deprecation: 0,
            Resolved: 0
        };

        allNotes.forEach(note => {
            if (counts[note.type] !== undefined) {
                counts[note.type]++;
            }
        });

        // Update HTML counters
        document.getElementById('count-all').textContent = counts.all;
        document.getElementById('count-feature').textContent = counts.Feature;
        document.getElementById('count-announcement').textContent = counts.Announcement;
        document.getElementById('count-issue').textContent = counts.Issue;
        document.getElementById('count-deprecation').textContent = counts.Deprecation;
        document.getElementById('count-resolved').textContent = counts.Resolved;
    }

    // ----------------------------------------------------
    // HTML RENDERING
    // ----------------------------------------------------
    function renderFeed(notes) {
        releaseNotesFeed.innerHTML = '';

        if (notes.length === 0) {
            releaseNotesFeed.innerHTML = `
                <div class="empty-feed">
                    <span class="material-symbols-round empty-feed-icon">search_off</span>
                    <h3>No updates found</h3>
                    <p>Try refining your search text or switching to another filter tab.</p>
                </div>
            `;
            return;
        }

        // Group notes by date
        const grouped = {};
        notes.forEach(note => {
            if (!grouped[note.date]) {
                grouped[note.date] = [];
            }
            grouped[note.date].push(note);
        });

        // Create HTML nodes for each date group
        Object.keys(grouped).forEach(date => {
            const dateGroup = document.createElement('article');
            dateGroup.className = 'date-group';

            const headerWrapper = document.createElement('div');
            headerWrapper.className = 'date-header-wrapper';
            headerWrapper.innerHTML = `<h3 class="date-title">${date}</h3>`;
            dateGroup.appendChild(headerWrapper);

            const notesList = document.createElement('div');
            notesList.className = 'date-notes-list';

            grouped[date].forEach(note => {
                const typeLower = note.type.toLowerCase();
                const card = document.createElement('div');
                card.className = 'note-card glass';
                card.id = `note-${note.id}`;

                card.innerHTML = `
                    <div class="card-accent-strip card-accent-${typeLower}"></div>
                    <div class="card-header">
                        <span class="badge badge-${typeLower}">${note.type}</span>
                        <div class="card-actions">
                            <a href="${note.link}" target="_blank" rel="noopener noreferrer" class="btn-card-action" title="View in Google Cloud Docs">
                                <span class="material-symbols-round" style="font-size:1.1rem;">open_in_new</span>
                                <span>Docs</span>
                            </a>
                            <button class="btn-card-action btn-card-tweet" data-id="${note.id}" title="Select and Tweet this update">
                                <svg class="x-logo" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                </svg>
                                <span>Tweet</span>
                            </button>
                        </div>
                    </div>
                    <div class="note-body">
                        ${note.html}
                    </div>
                `;

                // Add tweet listener to button
                const btnTweet = card.querySelector('.btn-card-tweet');
                btnTweet.addEventListener('click', () => openTweetModal(note));

                notesList.appendChild(card);
            });

            dateGroup.appendChild(notesList);
            releaseNotesFeed.appendChild(dateGroup);
        });
    }

    // ----------------------------------------------------
    // MODAL & TWITTER SHARING LOGIC
    // ----------------------------------------------------
    function openTweetModal(note) {
        selectedNote = note;
        
        // Highlight active card
        document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
        const cardEl = document.getElementById(`note-${note.id}`);
        if (cardEl) cardEl.classList.add('selected');

        // Set static modal data
        modalNoteType.className = `badge badge-${note.type.toLowerCase()}`;
        modalNoteType.textContent = note.type;
        modalNoteDate.textContent = note.date;
        modalNoteContent.innerHTML = note.html;

        // Reset and generate compose text
        resetTweetText();
        
        // Open Modal
        tweetModal.classList.add('active');
        tweetModal.setAttribute('aria-hidden', 'false');
        tweetTextarea.focus();
    }

    function closeModal() {
        tweetModal.classList.remove('active');
        tweetModal.setAttribute('aria-hidden', 'true');
        
        // Remove highlighs
        document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
        selectedNote = null;
    }

    function generateDefaultTweetText(note) {
        // Format snippet
        // Cut description down if it is too long to leave room for link and tags
        let snippet = note.text;
        
        // Max chars for snippet to ensure the whole tweet fits under 280
        // Standard Link counts as 23 chars, "New BigQuery Feature (June 17): " is ~35 chars, tags are ~25 chars.
        // So snippet should fit in ~180 chars.
        if (snippet.length > 180) {
            snippet = snippet.substring(0, 177) + '...';
        }

        const typeLabel = note.type === 'Update' ? 'Update' : `BigQuery ${note.type}`;
        return `New ${typeLabel} (${note.date}): ${snippet}\n\nDetails: ${note.link}`;
    }

    function resetTweetText() {
        if (!selectedNote) return;
        tweetTextarea.value = generateDefaultTweetText(selectedNote);
        updateCharCount();
    }

    function updateCharCount() {
        const count = tweetTextarea.value.length;
        charCount.textContent = count;
        
        // Clean warning states
        charCounterContainer.classList.remove('warning', 'danger');
        charWarning.style.display = 'none';

        if (count > 280) {
            charCounterContainer.classList.add('danger');
            charWarning.style.display = 'block';
        } else if (count > 250) {
            charCounterContainer.classList.add('warning');
        }
    }

    function addHashtags() {
        const tags = " #GoogleCloud #BigQuery";
        // Check if tags are already in there
        if (tweetTextarea.value.includes("#BigQuery")) {
            showToast('Hashtags already present', 'error');
            return;
        }
        
        // Find insert location (usually before the link, or at the end)
        const detailsIdx = tweetTextarea.value.indexOf('\n\nDetails:');
        if (detailsIdx !== -1) {
            tweetTextarea.value = tweetTextarea.value.substring(0, detailsIdx) + tags + tweetTextarea.value.substring(detailsIdx);
        } else {
            tweetTextarea.value += tags;
        }
        updateCharCount();
    }

    function publishTweet() {
        if (!selectedNote) return;
        
        const text = tweetTextarea.value.trim();
        if (!text) {
            showToast('Tweet content cannot be empty!', 'error');
            return;
        }

        // Open tweet intent URL in a new window
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterIntentUrl, '_blank', 'width=550,height=420,referrer=no,noopener=yes');
        
        // Feedback
        showToast('Opening tweet composer on X!');
        closeModal();
    }

    // ----------------------------------------------------
    // SYSTEM FEEDBACK & LOADER UTILS
    // ----------------------------------------------------
    function setLoading(isLoading, message = 'Loading release notes...') {
        if (isLoading) {
            feedStatusMessage.textContent = message;
            feedStatus.style.display = 'flex';
            releaseNotesFeed.style.opacity = '0.4';
            btnRefresh.disabled = true;
            refreshIcon.classList.add('spinning');
        } else {
            feedStatus.style.display = 'none';
            releaseNotesFeed.style.opacity = '1';
            btnRefresh.disabled = false;
            refreshIcon.classList.remove('spinning');
        }
    }

    function showErrorState(errorMessage) {
        releaseNotesFeed.innerHTML = `
            <div class="empty-feed">
                <span class="material-symbols-round empty-feed-icon" style="color:var(--color-issue);">error</span>
                <h3>System error</h3>
                <p>${errorMessage}</p>
                <button class="btn btn-secondary btn-small" id="btn-retry" style="margin-top:1.25rem;">
                    <span class="material-symbols-round" style="font-size:1.1rem;">refresh</span> Retry Fetching
                </button>
            </div>
        `;
        // Setup retry listener
        const btnRetry = document.getElementById('btn-retry');
        if (btnRetry) {
            btnRetry.addEventListener('click', () => fetchNotes(true));
        }
        showToast('Error syncing release notes feed', 'error');
    }

    // ----------------------------------------------------
    // TOAST NOTIFICATIONS
    // ----------------------------------------------------
    let toastTimeout;
    function showToast(message, type = 'success') {
        clearTimeout(toastTimeout);
        
        toastMessage.textContent = message;
        
        if (type === 'success') {
            appToast.classList.remove('error');
            toastIcon.textContent = 'check_circle';
            appToast.style.borderColor = 'var(--color-feature)';
        } else {
            appToast.classList.add('error');
            toastIcon.textContent = 'error';
            appToast.style.borderColor = 'var(--color-issue)';
        }
        
        appToast.classList.add('active');
        
        toastTimeout = setTimeout(() => {
            appToast.classList.remove('active');
        }, 3200);
    }

    // ----------------------------------------------------
    // GENERAL HELPERS
    // ----------------------------------------------------
    function formatTimeAgo(date) {
        const seconds = Math.floor((new Date() - date) / 1000);
        if (seconds < 5) return 'just now';
        
        let interval = seconds / 31536000;
        if (interval > 1) return Math.floor(interval) + ' years ago';
        
        interval = seconds / 2592000;
        if (interval > 1) return Math.floor(interval) + ' months ago';
        
        interval = seconds / 86400;
        if (interval > 1) return Math.floor(interval) + ' days ago';
        
        interval = seconds / 3600;
        if (interval > 1) return Math.floor(interval) + ' hours ago';
        
        interval = seconds / 60;
        if (interval > 1) return Math.floor(interval) + ' minutes ago';
        
        return Math.floor(seconds) + ' seconds ago';
    }
});
