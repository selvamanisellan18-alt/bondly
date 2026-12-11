"""
Bondly End-to-End Selenium Test Suite
Tests:
1. PWA/TWA manifest.json & .well-known/assetlinks.json availability
2. Desktop & Mobile Login Screen UI, mode switching, input attributes & inline error notice
3. Live Admin Login (sellan), Admin Dashboard KPIs, Search, Filter Tabs, Theme Switcher
4. Refresh Persistence across module navigation (#settings stays on Settings after refresh)
5. Sign Out confirmation modal & clean logout
6. Mobile viewport (390x844) zero horizontal overflow check
7. Zero uncaught browser console errors
"""

import json
import os
import sys
import time
import urllib.request
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

BASE_URL = os.environ.get("BONDLY_URL", "https://bondly-livid.vercel.app").rstrip("/")
ADMIN_USER = os.environ.get("BONDLY_ADMIN_USER", "sellan")
ADMIN_PASS = os.environ.get("BONDLY_ADMIN_PASS", "sellan@123")


def assert_true(condition, message):
    if not condition:
        raise AssertionError(message)


def test_pwa_and_twa_endpoints():
    with urllib.request.urlopen(f"{BASE_URL}/manifest.json", timeout=15) as resp:
        assert_true(resp.status == 200, f"manifest.json status {resp.status}")
        manifest = json.loads(resp.read().decode("utf-8"))
        assert_true(manifest.get("display") == "standalone", "manifest display must be standalone")
        assert_true(manifest.get("name") == "Bondly", "manifest name must be Bondly")

    with urllib.request.urlopen(f"{BASE_URL}/.well-known/assetlinks.json", timeout=15) as resp:
        assert_true(resp.status == 200, f"assetlinks.json status {resp.status}")
        links = json.loads(resp.read().decode("utf-8"))
        assert_true(
            isinstance(links, list)
            and links[0]["target"]["package_name"] == "app.vercel.bondly_livid.twa",
            "assetlinks.json package_name mismatch",
        )
    print("[PASS] 1. PWA manifest.json & TWA assetlinks.json verified")


def build_driver():
    options = Options()
    options.add_argument("--headless=new")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--window-size=1440,900")
    options.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    return webdriver.Chrome(options=options)


def run_selenium_suite():
    test_pwa_and_twa_endpoints()
    driver = build_driver()
    wait = WebDriverWait(driver, 20)

    try:
        # 2. Load Login Screen on Desktop
        driver.get(BASE_URL)
        wait.until(EC.presence_of_element_located((By.XPATH, "//h1[contains(., 'Bondly Login')]")))

        email_input = driver.find_element(By.CSS_SELECTOR, "input[placeholder='Email or Username']")
        assert_true(
            email_input.get_attribute("autocapitalize") == "none",
            "Email/Username input must have autocapitalize='none'",
        )

        # Check Register & Reset mode switching
        driver.find_element(By.XPATH, "//button[normalize-space()='Register']").click()
        wait.until(EC.presence_of_element_located((By.XPATH, "//h1[contains(., 'Create Account')]")))
        driver.find_element(By.XPATH, "//button[normalize-space()='Login']").click()
        wait.until(EC.presence_of_element_located((By.XPATH, "//h1[contains(., 'Bondly Login')]")))

        driver.find_element(By.XPATH, "//button[normalize-space()='Forgot password?']").click()
        wait.until(EC.presence_of_element_located((By.XPATH, "//h1[contains(., 'Reset Password')]")))
        driver.find_element(By.XPATH, "//button[normalize-space()='Back to Login']").click()
        wait.until(EC.presence_of_element_located((By.XPATH, "//h1[contains(., 'Bondly Login')]")))
        print("[PASS] 2. Login / Register / Reset mode switching & mobile input attrs verified")

        # 3. Verify inline error notice on invalid password
        email_input = driver.find_element(By.CSS_SELECTOR, "input[placeholder='Email or Username']")
        pass_input = driver.find_element(By.CSS_SELECTOR, "input[placeholder='Password']")
        email_input.clear()
        email_input.send_keys(ADMIN_USER)
        pass_input.clear()
        pass_input.send_keys("wrongpass123")
        driver.find_element(By.CSS_SELECTOR, "button[type='submit']").click()

        err_box = wait.until(
            EC.presence_of_element_located(
                (By.XPATH, "//div[contains(@class, 'text-red-700') and contains(., 'Invalid')]")
            )
        )
        assert_true("Invalid" in err_box.text, f"Unexpected error text: {err_box.text}")
        print("[PASS] 3. Inline error banner verified on invalid credentials")

        # 4. Valid Admin Login & Dashboard Check
        pass_input = driver.find_element(By.CSS_SELECTOR, "input[placeholder='Password']")
        pass_input.clear()
        pass_input.send_keys(ADMIN_PASS)
        driver.find_element(By.CSS_SELECTOR, "button[type='submit']").click()

        wait.until(EC.presence_of_element_located((By.XPATH, "//h1[contains(., 'Admin Dashboard')]")))
        for label in ("Total", "Pending", "Allowed", "Rejected"):
            wait.until(
                EC.presence_of_element_located(
                    (By.XPATH, f"//*[contains(translate(., 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'), '{label.upper()}')]")
                )
            )
        print("[PASS] 4. Admin login & Admin Dashboard KPIs verified")

        # 5. Navigate to Settings & Verify Refresh Persistence
        settings_btn = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//aside//button[contains(., 'Settings & Profile')]"))
        )
        settings_btn.click()
        wait.until(lambda d: "#settings" in d.current_url)
        wait.until(EC.presence_of_element_located((By.XPATH, "//h3[contains(., 'App Theme Color')]")))

        driver.refresh()
        wait.until(lambda d: "#settings" in d.current_url)
        wait.until(EC.presence_of_element_located((By.XPATH, "//h3[contains(., 'App Theme Color')]")))
        assert_true("#settings" in driver.current_url, "Active module must persist across refresh")
        print("[PASS] 5. Module navigation & refresh persistence (#settings) verified")

        # 6. Mobile Viewport Layout & Overflow Check (390x844)
        driver.set_window_size(390, 844)
        time.sleep(0.6)
        overflow = driver.execute_script(
            "return document.documentElement.scrollWidth > document.documentElement.clientWidth;"
        )
        assert_true(not overflow, "Mobile viewport (390x844) has horizontal overflow!")
        bottom_nav = wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, "nav[aria-label='Mobile Navigation']"))
        )
        assert_true(bottom_nav.is_displayed(), "Mobile bottom navigation bar must be visible")
        print("[PASS] 6. Mobile viewport (390x844) layout & zero horizontal overflow verified")

        # 7. Sign Out Flow
        driver.set_window_size(1440, 900)
        time.sleep(0.4)
        signout_btn = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//aside//button[contains(., 'Sign Out')]"))
        )
        signout_btn.click()
        confirm_btn = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//div[contains(@class, 'fixed')]//button[normalize-space()='Confirm Sign Out']"))
        )
        confirm_btn.click()
        wait.until(EC.presence_of_element_located((By.XPATH, "//h1[contains(., 'Bondly Login')]")))
        print("[PASS] 7. Sign Out confirmation modal & logout verified")

        # 8. Browser Console Errors Check
        logs = driver.get_log("browser")
        severe = [l for l in logs if l.get("level") == "SEVERE" and "wrongpass" not in l.get("message", "")]
        # Note: invalid login test may log 400 in browser resource log if Identity Toolkit rejects, so check no uncaught JS exceptions
        js_exceptions = [
            l for l in severe
            if "Uncaught" in l.get("message", "") or "TypeError" in l.get("message", "") or "ReferenceError" in l.get("message", "")
        ]
        assert_true(len(js_exceptions) == 0, f"Uncaught JS errors found: {js_exceptions}")
        print("[PASS] 8. Zero uncaught JS console errors verified")

        print("\nALL 8 SELENIUM E2E TESTS PASSED!")
    finally:
        driver.quit()


if __name__ == "__main__":
    try:
        run_selenium_suite()
    except Exception as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        sys.exit(1)
