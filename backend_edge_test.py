#!/usr/bin/env python3
"""
Backend Edge Case Testing for Photobooth Application
Tests error conditions and edge cases
"""

import requests
import json
from datetime import datetime, date, timedelta
from zoneinfo import ZoneInfo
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
API_BASE = f"{BASE_URL}/api"

# Use Asia/Jakarta timezone to match backend
TZ = ZoneInfo("Asia/Jakarta")
today_wib = datetime.now(TZ).date().isoformat()
yesterday_wib = (datetime.now(TZ).date() - timedelta(days=1)).isoformat()

def test_invalid_pin():
    """Test operator login with invalid PIN"""
    print("\n=== Testing Invalid PIN ===")
    try:
        payload = {"pin": "999999"}
        response = requests.post(f"{API_BASE}/operators/login", json=payload)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 401:
            print("✅ PASS: Invalid PIN correctly rejected")
            return True
        else:
            print(f"❌ FAIL: Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_unauthorized_access():
    """Test accessing protected endpoints without token"""
    print("\n=== Testing Unauthorized Access ===")
    try:
        response = requests.get(f"{API_BASE}/operators/me")
        print(f"Status: {response.status_code}")
        
        if response.status_code == 401:
            print("✅ PASS: Unauthorized access correctly rejected")
            return True
        else:
            print(f"❌ FAIL: Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_invalid_package_booking():
    """Test booking with invalid package ID"""
    print("\n=== Testing Invalid Package Booking ===")
    try:
        payload = {
            "name": "Test User",
            "email": "test@example.com",
            "whatsapp": "081234567890",
            "booking_date": today_wib,
            "package_id": "invalid_package",
            "frame_id": "frame1",
            "print_copies": 1
        }
        response = requests.post(f"{API_BASE}/bookings", json=payload)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 400:
            print("✅ PASS: Invalid package correctly rejected")
            return True
        else:
            print(f"❌ FAIL: Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_expired_booking_payment():
    """Test marking payment for yesterday's booking (should expire)"""
    print("\n=== Testing Expired Booking Payment ===")
    
    # First get a valid token
    login_payload = {"pin": "170304"}
    login_response = requests.post(f"{API_BASE}/operators/login", json=login_payload)
    if login_response.status_code != 200:
        print("❌ FAIL: Could not get auth token")
        return False
    
    token = login_response.json()['token']
    headers = {"Authorization": f"Bearer {token}"}
    
    # Create a booking for yesterday
    booking_payload = {
        "name": "Yesterday User",
        "email": "yesterday@example.com",
        "whatsapp": "081999888777",
        "booking_date": yesterday_wib,
        "package_id": "p3",
        "frame_id": "frame1",
        "print_copies": 1
    }
    
    try:
        booking_response = requests.post(f"{API_BASE}/bookings", json=booking_payload)
        if booking_response.status_code != 200:
            print("❌ FAIL: Could not create yesterday's booking")
            return False
            
        booking_id = booking_response.json()['id']
        
        # Try to mark it as paid (should fail and expire)
        payment_payload = {"method": "offline"}
        payment_response = requests.post(f"{API_BASE}/bookings/{booking_id}/mark_paid", 
                                       json=payment_payload, headers=headers)
        print(f"Status: {payment_response.status_code}")
        
        if payment_response.status_code == 400 and "hangus" in payment_response.text.lower():
            print("✅ PASS: Yesterday's booking correctly expired")
            return True
        else:
            print(f"❌ FAIL: Expected 400 with 'hangus', got {payment_response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def test_nonexistent_booking():
    """Test operations on non-existent booking"""
    print("\n=== Testing Non-existent Booking ===")
    
    # Get auth token
    login_payload = {"pin": "170304"}
    login_response = requests.post(f"{API_BASE}/operators/login", json=login_payload)
    if login_response.status_code != 200:
        print("❌ FAIL: Could not get auth token")
        return False
    
    token = login_response.json()['token']
    headers = {"Authorization": f"Bearer {token}"}
    
    try:
        # Try to mark non-existent booking as paid
        fake_id = "00000000-0000-0000-0000-000000000000"
        payment_payload = {"method": "offline"}
        response = requests.post(f"{API_BASE}/bookings/{fake_id}/mark_paid", 
                               json=payment_payload, headers=headers)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 404:
            print("✅ PASS: Non-existent booking correctly handled")
            return True
        else:
            print(f"❌ FAIL: Expected 404, got {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ FAIL: Exception - {e}")
        return False

def main():
    """Run edge case tests"""
    print("🧪 Starting Backend Edge Case Tests")
    print("=" * 50)
    
    test_results = {}
    
    test_results['invalid_pin'] = test_invalid_pin()
    test_results['unauthorized_access'] = test_unauthorized_access()
    test_results['invalid_package'] = test_invalid_package_booking()
    test_results['expired_booking'] = test_expired_booking_payment()
    test_results['nonexistent_booking'] = test_nonexistent_booking()
    
    # Summary
    print("\n" + "=" * 50)
    print("📊 EDGE CASE TEST SUMMARY")
    print("=" * 50)
    
    passed = sum(1 for result in test_results.values() if result)
    total = len(test_results)
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{test_name:20} : {status}")
    
    print(f"\nOverall: {passed}/{total} edge case tests passed")
    
    if passed == total:
        print("🎉 All edge case tests PASSED!")
        return 0
    else:
        print("⚠️  Some edge case tests FAILED!")
        return 1

if __name__ == "__main__":
    sys.exit(main())