#!/usr/bin/env python3
"""
Backend API Testing for Photobooth Application
Tests all backend endpoints according to test_result.md requirements
"""

import requests
import json
from datetime import datetime, date
from zoneinfo import ZoneInfo
import sys
import os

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
print(f"Testing backend at: {API_BASE}")

# Global variables for test data
auth_token = None
test_booking_id = None

# Use Asia/Jakarta timezone to match backend
TZ = ZoneInfo("Asia/Jakarta")
today_wib = datetime.now(TZ).date().isoformat()

test_data = {
    "name": "Sarah Johnson",
    "email": "sarah.johnson@email.com", 
    "whatsapp": "081234567890",
    "booking_date": today_wib,  # Today's date in Asia/Jakarta timezone
    "package_id": "p3",
    "frame_id": "frame1",
    "print_copies": 2
}

def test_get_packages():
    """Test GET /api/packages - should return p3/p5 packages"""
    print("\n=== Testing GET /api/packages ===")
    try:
        response = requests.get(f"{API_BASE}/packages")
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            packages = response.json()
            print(f"Response: {json.dumps(packages, indent=2)}")
            
            # Verify we have packages
            if not packages:
                print("❌ FAIL: No packages returned")
                return False
                
            # Check for p3 and p5 packages
            package_ids = [pkg.get('id') for pkg in packages]
            if 'p3' not in package_ids or 'p5' not in package_ids:
                print(f"❌ FAIL: Missing p3 or p5 packages. Found: {package_ids}")
                return False
                
            # Verify package structure
            for pkg in packages:
                required_fields = ['id', 'price_idr', 'duration_minutes', 'active']
                missing_fields = [field for field in required_fields if field not in pkg]
                if missing_fields:
                    print(f"❌ FAIL: Package {pkg.get('id')} missing fields: {missing_fields}")
                    return False
                    
            print("✅ PASS: Packages endpoint working correctly")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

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

def test_operator_me():
    """Test GET /api/operators/me with bearer token"""
    print("\n=== Testing GET /api/operators/me ===")
    
    if not auth_token:
        print("❌ FAIL: No auth token available")
        return False
        
    try:
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{API_BASE}/operators/me", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            # Verify operator data
            if 'id' not in data:
                print("❌ FAIL: No operator ID in response")
                return False
                
            print("✅ PASS: Operator me endpoint working")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_create_booking():
    """Test POST /api/bookings - should create booking with status=pending_payment"""
    global test_booking_id
    print("\n=== Testing POST /api/bookings ===")
    
    try:
        response = requests.post(f"{API_BASE}/bookings", json=test_data)
        print(f"Status: {response.status_code}")
        print(f"Payload sent: {json.dumps(test_data, indent=2)}")
        
        if response.status_code == 200:
            booking = response.json()
            print(f"Response: {json.dumps(booking, indent=2)}")
            
            # Verify booking structure and status
            if booking.get('status') != 'pending_payment':
                print(f"❌ FAIL: Expected status 'pending_payment', got '{booking.get('status')}'")
                return False
                
            required_fields = ['id', 'status', 'name', 'email', 'whatsapp', 'booking_date', 'package_id']
            missing_fields = [field for field in required_fields if field not in booking]
            if missing_fields:
                print(f"❌ FAIL: Missing fields in booking: {missing_fields}")
                return False
                
            test_booking_id = booking['id']
            print(f"✅ PASS: Booking created successfully, ID: {test_booking_id}")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_mark_paid():
    """Test POST /api/bookings/{id}/mark_paid - should work only for today's bookings"""
    print("\n=== Testing POST /api/bookings/{id}/mark_paid ===")
    
    if not auth_token:
        print("❌ FAIL: No auth token available")
        return False
        
    if not test_booking_id:
        print("❌ FAIL: No test booking ID available")
        return False
        
    try:
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {"method": "offline"}
        response = requests.post(f"{API_BASE}/bookings/{test_booking_id}/mark_paid", 
                               json=payload, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            booking = response.json()
            print(f"Response: {json.dumps(booking, indent=2)}")
            
            # Verify status changed to paid
            if booking.get('status') != 'paid':
                print(f"❌ FAIL: Expected status 'paid', got '{booking.get('status')}'")
                return False
                
            print("✅ PASS: Booking marked as paid successfully")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            # If it's a date-related error, that's expected behavior for non-today bookings
            if "hangus" in response.text.lower() or "expired" in response.text.lower():
                print("ℹ️  NOTE: This might be expected if booking_date is not today")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_booth_start():
    """Test POST /api/booth/start - should set status=active and timestamps"""
    print("\n=== Testing POST /api/booth/start ===")
    
    if not auth_token:
        print("❌ FAIL: No auth token available")
        return False
        
    if not test_booking_id:
        print("❌ FAIL: No test booking ID available")
        return False
        
    try:
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {"booking_id": test_booking_id}
        response = requests.post(f"{API_BASE}/booth/start", json=payload, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            booking = response.json()
            print(f"Response: {json.dumps(booking, indent=2)}")
            
            # Verify status and timestamps
            if booking.get('status') != 'active':
                print(f"❌ FAIL: Expected status 'active', got '{booking.get('status')}'")
                return False
                
            if not booking.get('start_at') or not booking.get('expires_at'):
                print("❌ FAIL: Missing start_at or expires_at timestamps")
                return False
                
            print("✅ PASS: Booth started successfully")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_bookings_search():
    """Test POST /api/bookings/search using whatsapp/email"""
    print("\n=== Testing POST /api/bookings/search ===")
    
    if not auth_token:
        print("❌ FAIL: No auth token available")
        return False
        
    try:
        headers = {"Authorization": f"Bearer {auth_token}"}
        
        # Test search by whatsapp
        payload = {
            "booking_date": test_data["booking_date"],
            "whatsapp": test_data["whatsapp"]
        }
        response = requests.post(f"{API_BASE}/bookings/search", json=payload, headers=headers)
        print(f"Search by WhatsApp - Status: {response.status_code}")
        
        if response.status_code == 200:
            bookings = response.json()
            print(f"WhatsApp search results: {len(bookings)} bookings found")
            
            # Test search by email
            payload = {
                "booking_date": test_data["booking_date"],
                "email": test_data["email"]
            }
            response = requests.post(f"{API_BASE}/bookings/search", json=payload, headers=headers)
            print(f"Search by Email - Status: {response.status_code}")
            
            if response.status_code == 200:
                bookings = response.json()
                print(f"Email search results: {len(bookings)} bookings found")
                print("✅ PASS: Booking search working")
                return True
            else:
                print(f"❌ FAIL: Email search failed - HTTP {response.status_code}")
                return False
        else:
            print(f"❌ FAIL: WhatsApp search failed - HTTP {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_bookings_today():
    """Test GET /api/bookings/today - should list paid/active bookings for today"""
    print("\n=== Testing GET /api/bookings/today ===")
    
    if not auth_token:
        print("❌ FAIL: No auth token available")
        return False
        
    try:
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{API_BASE}/bookings/today", headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            bookings = response.json()
            print(f"Today's bookings: {len(bookings)} found")
            
            # Verify all bookings are for today and have correct status
            today_str = today_wib  # Use WIB timezone date
            for booking in bookings:
                if booking.get('booking_date') != today_str:
                    print(f"❌ FAIL: Found booking not for today: {booking.get('booking_date')}")
                    return False
                if booking.get('status') not in ['paid', 'active']:
                    print(f"❌ FAIL: Found booking with wrong status: {booking.get('status')}")
                    return False
                    
            print("✅ PASS: Today's bookings endpoint working")
            return True
        else:
            print(f"❌ FAIL: HTTP {response.status_code} - {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_mongo_connectivity():
    """Test if MongoDB writes are working by creating a test booking"""
    print("\n=== Testing MongoDB Connectivity ===")
    
    # Create a test booking to verify Mongo writes
    test_mongo_data = {
        "name": "MongoDB Test User",
        "email": "mongotest@example.com",
        "whatsapp": "081999888777",
        "booking_date": today_wib,  # Use WIB timezone date
        "package_id": "p3",
        "frame_id": "test_frame",
        "print_copies": 1
    }
    
    try:
        response = requests.post(f"{API_BASE}/bookings", json=test_mongo_data)
        if response.status_code == 200:
            booking = response.json()
            print(f"✅ PASS: MongoDB write successful - Booking ID: {booking.get('id')}")
            return True
        else:
            print(f"❌ FAIL: MongoDB write failed - HTTP {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: MongoDB connectivity issue - {e}")
        return False

def main():
    """Run all backend tests"""
    print("🚀 Starting Backend API Tests")
    print("=" * 50)
    
    test_results = {}
    
    # Test sequence following the review requirements
    test_results['packages'] = test_get_packages()
    test_results['operator_login'] = test_operator_login()
    test_results['operator_me'] = test_operator_me()
    test_results['create_booking'] = test_create_booking()
    test_results['mark_paid'] = test_mark_paid()
    test_results['booth_start'] = test_booth_start()
    test_results['bookings_search'] = test_bookings_search()
    test_results['bookings_today'] = test_bookings_today()
    test_results['mongo_connectivity'] = test_mongo_connectivity()
    
    # Summary
    print("\n" + "=" * 50)
    print("📊 TEST SUMMARY")
    print("=" * 50)
    
    passed = sum(1 for result in test_results.values() if result)
    total = len(test_results)
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{test_name:20} : {status}")
    
    print(f"\nOverall: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All backend tests PASSED!")
        return 0
    else:
        print("⚠️  Some backend tests FAILED!")
        return 1

if __name__ == "__main__":
    sys.exit(main())