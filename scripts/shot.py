"""Playwright visual verification script (pass 1).
Serves the built web app from dist/ and captures screenshots of main screens and flows into shots/.
"""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

# Paths and local port for the static web server.
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dist")
SHOTS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "shots")
os.makedirs(SHOTS, exist_ok=True)
PORT = 8099


# HTTP request handler that hides normal request logs to keep script output clean.
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


# Starts a background local web server pointing at the built dist/ folder.
def serve():
    handler = partial(QuietHandler, directory=ROOT)
    server = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server


# Opens the app in a mobile-sized headless Chromium browser, walks through screens, and saves screenshots.
def main():
    server = serve()
    errors = []
    step_log = []

    # Helper that runs one UI action and logs OK or FAIL without stopping the whole run.
    def step(name, fn):
        try:
            fn()
            step_log.append(f"OK   {name}")
        except Exception as exc:  # keep going so we capture as much as possible
            step_log.append(f"FAIL {name}: {str(exc).splitlines()[0]}")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        page = context.new_page()
        page.on("console", lambda msg: errors.append(f"[console.{msg.type}] {msg.text}") if msg.type in ("error",) else None)
        page.on("pageerror", lambda err: errors.append(f"[pageerror] {err}"))

        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
        page.wait_for_timeout(1500)
        page.screenshot(path=os.path.join(SHOTS, "01_onboarding.png"))

        step("onboarding", lambda: page.get_by_text("Get started").click())
        page.wait_for_timeout(1200)
        page.screenshot(path=os.path.join(SHOTS, "02_dashboard_top.png"))

        page.mouse.move(195, 500)
        page.mouse.wheel(0, 700)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "03_dashboard_mid.png"))
        page.mouse.wheel(0, 700)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "04_dashboard_mid2.png"))
        page.mouse.wheel(0, 900)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "05_dashboard_bottom.png"))

        step("wallets tab", lambda: page.get_by_label("Wallets").last.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "06_wallets.png"))
        page.mouse.move(195, 500)
        page.mouse.wheel(0, 600)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "07_wallets_bottom.png"))

        step("wallet detail", lambda: page.get_by_text("UGX 1,282,000").first.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "08_wallet_detail.png"))
        page.mouse.move(195, 500)
        page.mouse.wheel(0, 700)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "09_wallet_detail_tx.png"))
        step("back from wallet", lambda: page.get_by_label("Go back").first.click())
        page.wait_for_timeout(700)

        step("insights tab", lambda: page.get_by_label("Insights").last.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "10_insights_top.png"))
        page.mouse.move(195, 500)
        page.mouse.wheel(0, 800)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "11_insights_mid.png"))
        page.mouse.wheel(0, 900)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "12_insights_bottom.png"))

        step("more tab", lambda: page.get_by_label("More").last.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "13_more.png"))

        step("budgets", lambda: page.get_by_text("Budgets", exact=True).first.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "14_budgets.png"))
        page.mouse.move(195, 500)
        page.mouse.wheel(0, 600)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "15_budgets_bottom.png"))
        step("budget edit sheet", lambda: page.get_by_text("Food & Drink").first.click())
        page.wait_for_timeout(800)
        page.screenshot(path=os.path.join(SHOTS, "15b_budget_edit.png"))
        step("close budget sheet", lambda: page.get_by_label("Close").first.click())
        page.wait_for_timeout(600)
        step("back from budgets", lambda: page.get_by_label("Go back").first.click())
        page.wait_for_timeout(700)

        step("goals", lambda: page.get_by_text("Savings goals", exact=True).first.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "16_goals.png"))
        step("contribute sheet", lambda: page.get_by_text("Add money").first.click())
        page.wait_for_timeout(800)
        page.screenshot(path=os.path.join(SHOTS, "17_goal_contribute.png"))
        step("close contribute", lambda: page.get_by_label("Close").first.click())
        page.wait_for_timeout(600)
        step("back from goals", lambda: page.get_by_label("Go back").first.click())
        page.wait_for_timeout(700)

        step("bills", lambda: page.get_by_text("Bills", exact=True).first.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "18_bills.png"))
        page.mouse.move(195, 500)
        page.mouse.wheel(0, 700)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "19_bills_bottom.png"))
        step("back from bills", lambda: page.get_by_label("Go back").first.click())
        page.wait_for_timeout(700)

        step("sms capture", lambda: page.get_by_text("SMS capture", exact=True).first.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "20_sms_top.png"))
        page.mouse.move(195, 500)
        page.mouse.wheel(0, 700)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "21_sms_mid.png"))
        page.mouse.wheel(0, 700)
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOTS, "22_sms_bottom.png"))

        page.mouse.wheel(0, -1500)
        page.wait_for_timeout(500)
        step("sample alert", lambda: page.get_by_text("MTN received").first.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "23_sms_captured.png"))
        step("back from sms", lambda: page.get_by_label("Go back").first.click())
        page.wait_for_timeout(700)

        step("settings", lambda: page.get_by_text("Settings", exact=True).first.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "24_settings.png"))
        step("back from settings", lambda: page.get_by_label("Go back").first.click())
        page.wait_for_timeout(700)

        step("add tx", lambda: page.get_by_label("Add transaction").last.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "25_add_tx_empty.png"))
        for key in ["1", "2", "5", "0", "0", "0"]:
            step(f"key {key}", lambda k=key: page.get_by_text(k, exact=True).last.click())
            page.wait_for_timeout(120)
        page.screenshot(path=os.path.join(SHOTS, "26_add_tx_amount.png"))
        step("save tx", lambda: page.get_by_label("Save transaction").click())
        page.wait_for_timeout(1300)
        page.screenshot(path=os.path.join(SHOTS, "27_after_save.png"))

        step("home tab", lambda: page.get_by_label("Home").last.click())
        page.wait_for_timeout(900)
        page.screenshot(path=os.path.join(SHOTS, "28_home_after.png"))

        browser.close()
    server.shutdown()
    print("\n".join(step_log))
    print("--- console ---")
    print("\n".join(errors) if errors else "NO CONSOLE ERRORS")


if __name__ == "__main__":
    main()
