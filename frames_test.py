#!/usr/bin/env python3
"""
Frames Backend API Testing for Photobooth Application
Tests the newly added frame upload endpoints according to review request
"""

import requests
import json
import io
import os
from PIL import Image
import sys

# Get backend URL from frontend .env file
def get_backend_url():
    try:
        with open('/app/frontend/.env', 'r') as f:
            for line in f:
                if line.startswith('REACT_APP_BACKEND_URL='):
                    return line.split('=', 1)[1].strip()
    except Exception as e:
        print(f"Error reading frontend .env: {e}")
        return None
    return None

BASE_URL = get_backend_url()
if not BASE_URL:
    print("ERROR: Could not get REACT_APP_BACKEND_URL from frontend/.env")
    sys.exit(1)

API_BASE = f"{BASE_URL}/api"
print(f"Testing frames endpoints at: {API_BASE}")

# Global variables for test data
auth_token = None
upload_id = None
frame_id = None
frame_urls = {}

def create_test_png():
    """Create a small test PNG image for upload testing"""
    # Create a simple 100x100 PNG with some content
    img = Image.new('RGBA', (100, 100), (255, 0, 0, 255))  # Red background
    # Add some simple pattern
    for x in range(0, 100, 10):
        for y in range(0, 100, 10):
            img.putpixel((x, y), (0, 255, 0, 255))  # Green dots
    
    # Save to bytes
    img_bytes = io.BytesIO()
    img.save(img_bytes, format='PNG')
    img_bytes.seek(0)
    return img_bytes.getvalue()

def test_operator_login():
    """Test POST /api/operators/login with PIN 170304"""
    global auth_token
    print("\n=== Testing POST /api/operators/login ===")
    
    try:
        payload = {"pin": "170304"}
        response = requests.post(f"{API_BASE}/operators/login", json=payload)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            # Verify response structure
            required_fields = ['token', 'operator', 'expires_at']
            missing_fields = [field for field in required_fields if field not in data]
            if missing_fields:
                print(f"❌ FAIL: Missing fields in response: {missing_fields}")
                return False
                
            auth_token = data['token']
            print(f"✅ PASS: Login successful, token: {auth_token[:20]}...")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_frames_upload_init():
    """Test POST /api/frames/upload/init"""
    global upload_id
    print("\n=== Testing POST /api/frames/upload/init ===")
    
    if not auth_token:
        print("❌ FAIL: No auth token available")
        return False
    
    # Create test PNG data
    png_data = create_test_png()
    total_bytes = len(png_data)
    total_parts = 2  # Split into 2 parts for testing
    
    try:
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "filename": "test-frame.png",
            "content_type": "image/png",
            "total_bytes": total_bytes,
            "total_parts": total_parts,
            "meta": {
                "name": "Test Frame Upload",
                "tags": ["test", "upload"],
                "active": True
            }
        }
        
        response = requests.post(f"{API_BASE}/frames/upload/init", json=payload, headers=headers)
        print(f"Status: {response.status_code}")
        print(f"Payload: {json.dumps(payload, indent=2)}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            if 'upload_id' not in data:
                print("❌ FAIL: No upload_id in response")
                return False
                
            upload_id = data['upload_id']
            print(f"✅ PASS: Upload init successful, upload_id: {upload_id}")
            
            # Store PNG data for part upload
            global test_png_data
            test_png_data = png_data
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_frames_upload_parts():
    """Test POST /api/frames/upload/part for all parts"""
    print("\n=== Testing POST /api/frames/upload/part ===")
    
    if not auth_token or not upload_id:
        print("❌ FAIL: Missing auth token or upload_id")
        return False
    
    try:
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # Split PNG data into 2 parts
        png_data = test_png_data
        part_size = len(png_data) // 2
        parts = [
            png_data[:part_size],
            png_data[part_size:]
        ]
        
        # Upload each part
        for i, part_data in enumerate(parts, 1):
            print(f"\nUploading part {i}/{len(parts)} ({len(part_data)} bytes)")
            
            # Create multipart form data
            files = {
                'upload_id': (None, upload_id),
                'part_number': (None, str(i)),
                'chunk': ('chunk.png', io.BytesIO(part_data), 'image/png')
            }
            
            response = requests.post(f"{API_BASE}/frames/upload/part", files=files, headers=headers)
            print(f"Part {i} Status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"Part {i} Response: {json.dumps(data, indent=2)}")
                
                if data.get('part') != i:
                    print(f"❌ FAIL: Part number mismatch, expected {i}, got {data.get('part')}")
                    return False
            else:
                print(f"❌ FAIL: Part {i} upload failed - HTTP {response.status_code} - {response.text}")
                return False
        
        print("✅ PASS: All parts uploaded successfully")
        return True
        
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_frames_upload_complete():
    """Test POST /api/frames/upload/complete"""
    global frame_id, frame_urls
    print("\n=== Testing POST /api/frames/upload/complete ===")
    
    if not auth_token or not upload_id:
        print("❌ FAIL: Missing auth token or upload_id")
        return False
    
    try:
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {"upload_id": upload_id}
        
        response = requests.post(f"{API_BASE}/frames/upload/complete", json=payload, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            # Verify frame document structure
            required_fields = ['id', 'name', 'tags', 'active', 'created_at', 'urls']
            missing_fields = [field for field in required_fields if field not in data]
            if missing_fields:
                print(f"❌ FAIL: Missing fields in frame document: {missing_fields}")
                return False
            
            # Verify URLs structure
            urls = data.get('urls', {})
            expected_variants = ['r2', 'r4', 'original']
            missing_variants = [variant for variant in expected_variants if variant not in urls]
            if missing_variants:
                print(f"❌ FAIL: Missing URL variants: {missing_variants}")
                return False
            
            frame_id = data['id']
            frame_urls = urls
            print(f"✅ PASS: Upload complete successful, frame_id: {frame_id}")
            print(f"Frame URLs: {json.dumps(urls, indent=2)}")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_get_frames():
    """Test GET /api/frames should return the newly uploaded frame"""
    print("\n=== Testing GET /api/frames ===")
    
    try:
        response = requests.get(f"{API_BASE}/frames")
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            frames = response.json()
            print(f"Response: Found {len(frames)} frames")
            
            # Look for our uploaded frame
            our_frame = None
            for frame in frames:
                if frame.get('id') == frame_id:
                    our_frame = frame
                    break
            
            if not our_frame:
                print(f"❌ FAIL: Uploaded frame {frame_id} not found in frames list")
                return False
            
            print(f"Found our frame: {json.dumps(our_frame, indent=2)}")
            print("✅ PASS: Frames list includes newly uploaded frame")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_frame_file_access():
    """Test GET /api/files/frames/{frame_id}/{filename} for all variants"""
    print("\n=== Testing GET /api/files/frames/{frame_id}/{filename} ===")
    
    if not frame_id or not frame_urls:
        print("❌ FAIL: Missing frame_id or frame_urls")
        return False
    
    try:
        success_count = 0
        total_variants = len(frame_urls)
        
        for variant, url_path in frame_urls.items():
            print(f"\nTesting {variant} variant: {url_path}")
            
            # Extract filename from URL path
            filename = url_path.split('/')[-1]
            full_url = f"{API_BASE}/files/frames/{frame_id}/{filename}"
            
            response = requests.get(full_url)
            print(f"{variant} Status: {response.status_code}")
            print(f"Content-Type: {response.headers.get('content-type', 'Not set')}")
            print(f"Content-Length: {len(response.content)} bytes")
            
            if response.status_code == 200:
                # Verify content type
                content_type = response.headers.get('content-type', '')
                if 'image/png' not in content_type:
                    print(f"❌ FAIL: Wrong content type for {variant}, expected image/png, got {content_type}")
                    continue
                
                # Verify it's actually a PNG by checking signature
                if len(response.content) >= 8:
                    png_signature = response.content[:8]
                    if png_signature == b'\x89PNG\r\n\x1a\n':
                        print(f"✅ PASS: {variant} variant accessible and valid PNG")
                        success_count += 1
                    else:
                        print(f"❌ FAIL: {variant} variant not a valid PNG (bad signature)")
                else:
                    print(f"❌ FAIL: {variant} variant too small to be valid PNG")
            else:
                print(f"❌ FAIL: {variant} variant not accessible - HTTP {response.status_code}")
        
        if success_count == total_variants:
            print(f"\n✅ PASS: All {total_variants} frame variants accessible")
            return True
        else:
            print(f"\n❌ FAIL: Only {success_count}/{total_variants} variants accessible")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_variant_sizes():
    """Verify the server created variant sizes: r2=750x1050 and r4=1200x1800"""
    print("\n=== Testing Frame Variant Sizes ===")
    
    if not frame_id or not frame_urls:
        print("❌ FAIL: Missing frame_id or frame_urls")
        return False
    
    expected_sizes = {
        'r2': (750, 1050),
        'r4': (1200, 1800)
    }
    
    try:
        success_count = 0
        
        for variant, expected_size in expected_sizes.items():
            if variant not in frame_urls:
                print(f"❌ FAIL: Variant {variant} not found in frame URLs")
                continue
            
            # Download the variant image
            url_path = frame_urls[variant]
            filename = url_path.split('/')[-1]
            full_url = f"{API_BASE}/files/frames/{frame_id}/{filename}"
            
            response = requests.get(full_url)
            if response.status_code != 200:
                print(f"❌ FAIL: Could not download {variant} variant")
                continue
            
            # Check image dimensions using PIL
            try:
                img = Image.open(io.BytesIO(response.content))
                actual_size = img.size
                print(f"{variant} variant: {actual_size} (expected: {expected_size})")
                
                if actual_size == expected_size:
                    print(f"✅ PASS: {variant} variant has correct size")
                    success_count += 1
                else:
                    print(f"❌ FAIL: {variant} variant size mismatch")
            except Exception as e:
                print(f"❌ FAIL: Could not read {variant} variant image: {e}")
        
        if success_count == len(expected_sizes):
            print(f"\n✅ PASS: All variant sizes correct")
            return True
        else:
            print(f"\n❌ FAIL: Only {success_count}/{len(expected_sizes)} variants have correct sizes")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def main():
    """Run all frames endpoint tests"""
    print("🚀 Starting Frames Backend API Tests")
    print("=" * 60)
    
    test_results = {}
    
    # Test sequence following the review requirements
    test_results['operator_login'] = test_operator_login()
    test_results['frames_upload_init'] = test_frames_upload_init()
    test_results['frames_upload_parts'] = test_frames_upload_parts()
    test_results['frames_upload_complete'] = test_frames_upload_complete()
    test_results['get_frames'] = test_get_frames()
    test_results['frame_file_access'] = test_frame_file_access()
    test_results['variant_sizes'] = test_variant_sizes()
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 FRAMES TEST SUMMARY")
    print("=" * 60)
    
    passed = sum(1 for result in test_results.values() if result)
    total = len(test_results)
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{test_name:25} : {status}")
    
    print(f"\nOverall: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All frames tests PASSED!")
        return 0
    else:
        print("⚠️  Some frames tests FAILED!")
        return 1

if __name__ == "__main__":
    sys.exit(main())