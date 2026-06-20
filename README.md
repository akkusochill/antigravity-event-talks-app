# BigQuery Release Pulse

A sleek, responsive, and modern web application built using **Python Flask** and plain **Vanilla HTML, JavaScript, and CSS** that tracks Google Cloud BigQuery release notes. It fetches updates from the official Atom XML feed, groups them chronologically, supports instant searching/filtering, and provides a customized interface to preview and tweet specific updates.

## Key Features

1. **Feed Parsing**: Parses Google's official BigQuery Atom XML feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`) using Python's standard `xml.etree.ElementTree`.
2. **Granular Release Extraction**: Atom feed entries are structured on a daily basis. The Python backend uses `BeautifulSoup` to parse each entry's HTML and split daily notes into individual update items (e.g., separating a single day's Features, Issues, and Announcements).
3. **Smart In-Memory Caching**: Implements a 30-minute backend cache for the release feed. Clicking the **Refresh** button bypasses the cache to fetch real-time updates directly from Google.
4. **Rich Glassmorphic Design**: Features a dark mode UI with glassmorphism panels, glowing indicator highlights, responsive timelines, smooth loading spinners, and micro-animations.
5. **Interactive Search & Filter**: Real-time client-side search matches text in update types, descriptions, or dates. Interactive filter chips display live counts of each update category.
6. **X (Twitter) Draft Composer**: Select any update to launch a custom composer modal. It auto-generates a concise tweet template, tracks the 280-character limit, highlights warnings, offers formatting helpers (like appending popular hashtags), and redirects to the Twitter Web Intent editor.

## Project Structure

```text
bigquery_release_notes_app/
├── app.py                  # Flask backend with feed parser and cache
├── requirements.txt        # Python dependency list
├── test_parse.py           # Feed parsing diagnostic script
├── templates/
│   └── index.html          # Main HTML structure with SEO meta-tags
└── static/
    ├── css/
    │   └── style.css       # Custom stylesheets (glassmorphism theme)
    └── js/
        └── app.js          # App state, search/filter logic, modal logic
```

## Setup & Running Locally

Ensure you have Python 3 installed.

1. **Navigate to the project directory**:
   ```bash
   cd bigquery_release_notes_app
   ```

2. **Initialize and activate the virtual environment**:
   * **macOS/Linux**:
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```
   * **Windows**:
     ```cmd
     python -m venv venv
     venv\Scripts\activate
     ```

3. **Install the dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the Flask application**:
   ```bash
   python app.py
   ```

5. **Access the application**:
   Open [http://localhost:5001](http://localhost:5001) in your browser.
   *(Note: The app is configured on port `5001` to avoid conflicts with macOS AirPlay Receiver which uses port `5000` by default).*

## Design System Custom Colors

* **Features**: `#10b981` (Green)
* **Announcements**: `#3b82f6` (Blue)
* **Issues**: `#ef4444` (Red)
* **Deprecations**: `#f97316` (Orange)
* **Resolved**: `#06b6d4` (Teal)
