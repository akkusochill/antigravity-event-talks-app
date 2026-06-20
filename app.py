import datetime
import hashlib
import re
import urllib.parse
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request
import requests

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache to prevent hitting Google's feed on every page load
cache = {
    "items": None,
    "last_fetched": None,
    "ttl_seconds": 1800  # 30 minutes cache duration
}

def clean_text(html_text):
    """Extracts clean plain text from HTML, formatting links and removing markup."""
    soup = BeautifulSoup(html_text, 'html.parser')
    
    # Replace anchor tags with text + URL in parentheses for plain text snippet
    for a in soup.find_all('a'):
        href = a.get('href', '')
        if href:
            # Resolve relative URLs
            if href.startswith('/'):
                href = f"https://docs.cloud.google.com{href}"
            # E.g. "autonomous embedding (https://...)"
            a.replace_with(f"{a.get_text()} ({href})")
            
    text = soup.get_text()
    # Normalize whitespaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def get_release_notes(force_refresh=False):
    """Fetches and parses release notes, using cache unless expired or force_refresh is True."""
    now = datetime.datetime.now()
    
    # Return cached data if available and not expired
    if not force_refresh and cache["items"] is not None and cache["last_fetched"] is not None:
        elapsed = (now - cache["last_fetched"]).total_seconds()
        if elapsed < cache["ttl_seconds"]:
            return cache["items"], cache["last_fetched"], False

    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
    except Exception as e:
        print(f"Error fetching feed: {e}")
        # If fetch fails but we have cached data, return cache as fallback
        if cache["items"] is not None:
            return cache["items"], cache["last_fetched"], True
        return None, None, True

    try:
        root = ET.fromstring(response.content)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = root.findall('atom:entry', ns)
        parsed_items = []
        
        for entry in entries:
            date_str = entry.find('atom:title', ns).text.strip()
            updated_str = entry.find('atom:updated', ns).text.strip()
            
            # Find the alternate link
            link_el = entry.find("atom:link[@rel='alternate']", ns)
            if link_el is None:
                link_el = entry.find("atom:link", ns)
            link_href = link_el.attrib.get('href', '') if link_el is not None else ''
            
            # Extract content HTML
            content_el = entry.find('atom:content', ns)
            content_html = content_el.text if content_el is not None else ''
            
            if not content_html:
                continue
                
            content_soup = BeautifulSoup(content_html, 'html.parser')
            temp_type = None
            temp_nodes = []
            
            for child in content_soup.contents:
                if getattr(child, 'name', None) == 'h3':
                    if temp_type is not None or temp_nodes:
                        item_html = ''.join(str(n) for n in temp_nodes)
                        item_text = clean_text(item_html)
                        
                        # Generate unique ID
                        hash_input = f"{date_str}-{temp_type or 'Update'}-{item_text[:50]}"
                        item_id = hashlib.md5(hash_input.encode('utf-8')).hexdigest()
                        
                        parsed_items.append({
                            'id': item_id,
                            'date': date_str,
                            'updated': updated_str,
                            'link': link_href,
                            'type': temp_type or 'Update',
                            'html': item_html,
                            'text': item_text
                        })
                        temp_nodes = []
                    temp_type = child.get_text().strip()
                else:
                    temp_nodes.append(child)
                    
            # Parse the last/only section
            if temp_type is not None or temp_nodes:
                item_html = ''.join(str(n) for n in temp_nodes)
                item_text = clean_text(item_html)
                hash_input = f"{date_str}-{temp_type or 'Update'}-{item_text[:50]}"
                item_id = hashlib.md5(hash_input.encode('utf-8')).hexdigest()
                
                parsed_items.append({
                    'id': item_id,
                    'date': date_str,
                    'updated': updated_str,
                    'link': link_href,
                    'type': temp_type or 'Update',
                    'html': item_html,
                    'text': item_text
                })
                
        # Update cache
        cache["items"] = parsed_items
        cache["last_fetched"] = now
        return parsed_items, now, False
        
    except Exception as e:
        print(f"Error parsing feed XML: {e}")
        if cache["items"] is not None:
            return cache["items"], cache["last_fetched"], True
        return None, None, True

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    items, last_fetched, failed = get_release_notes(force_refresh=force_refresh)
    
    if items is None:
        return jsonify({
            'success': False,
            'error': 'Failed to fetch release notes feed. Please check your connection and try again.'
        }), 500
        
    return jsonify({
        'success': True,
        'items': items,
        'last_fetched': last_fetched.isoformat() if last_fetched else None,
        'fallback_used': failed
    })

if __name__ == '__main__':
    # Running on port 5001 to prevent conflicts with default macOS port 5000 (AirPlay Receiver)
    app.run(debug=True, host='0.0.0.0', port=5001)
