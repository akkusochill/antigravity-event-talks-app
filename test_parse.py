import xml.etree.ElementTree as ET
import requests
from bs4 import BeautifulSoup
import hashlib
import re

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_text(html_text):
    soup = BeautifulSoup(html_text, 'html.parser')
    text = soup.get_text()
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def test_fetch():
    print("Fetching feed...")
    response = requests.get(FEED_URL)
    print(f"Status code: {response.status_code}")
    
    print("Parsing Atom XML...")
    root = ET.fromstring(response.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = root.findall('atom:entry', ns)
    print(f"Found {len(entries)} entries.")
    
    parsed_items = []
    
    for i, entry in enumerate(entries[:5]):
        date_str = entry.find('atom:title', ns).text.strip()
        updated_str = entry.find('atom:updated', ns).text.strip()
        
        link_el = entry.find("atom:link[@rel='alternate']", ns)
        if link_el is None:
            link_el = entry.find("atom:link", ns)
        link_href = link_el.attrib.get('href', '') if link_el is not None else ''
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ''
        
        print(f"\nEntry {i+1}: Date: {date_str}, Updated: {updated_str}, Link: {link_href}")
        
        if not content_html:
            print("  No HTML content.")
            continue
            
        content_soup = BeautifulSoup(content_html, 'html.parser')
        temp_type = None
        temp_nodes = []
        
        for child in content_soup.contents:
            # Check if this is an h3 tag
            if getattr(child, 'name', None) == 'h3':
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
                    print(f"  Parsed item ({temp_type or 'Update'}): {item_text[:60]}...")
                    temp_nodes = []
                temp_type = child.get_text().strip()
            else:
                temp_nodes.append(child)
                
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
            print(f"  Parsed item ({temp_type or 'Update'}): {item_text[:60]}...")

if __name__ == "__main__":
    test_fetch()
