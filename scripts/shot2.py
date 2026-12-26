"""Playwright visual verification script (pass 2).
Tests interactive flows (budgets, goals, transactions search, bills, SMS confirmation, and dark mode)
and saves screenshots into shots/.
"""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

# Paths and local port for the static web server.
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.join(BASE, "dist")
SHOTS = os.path.join(BASE, "shots")
os.makedirs(SHOTS, exist_ok=True)
PORT = 8098


# HTTP request handler that hides normal request logs to keep script output clean.
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


# Starts the static server, runs through interactive UI flows, and records any browser console errors.
def main():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), partial(QuietHandler, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    errors, log = [], []

    # Helper that runs one UI action and logs OK or FAIL so all flows are tested.
    def step(name, fn):
        try:
            fn()
            log.append(f"OK   {name}")
        except Exception as exc:
            log.append(f"FAIL {name}: {str(exc).splitlines()[0]}")

    # Saves a screenshot into the shots/ folder.
    def shot(page, name):
        page.screenshot(path=os.path.join(SHOTS, name))

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        page = context.new_page()
        page.set_default_timeout(7000)
        page.on("console", lambda m: errors.append(f"[console.{m.type}] {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))

        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="load", timeout=45000)
        page.wait_for_timeout(2500)
        page.wait_for_timeout(1400)
        step("onboarding", lambda: page.get_by_text("Get started").click())
        page.wait_for_timeout(900)

        # --- Budgets ---
        step("more tab", lambda: page.get_by_label("More").last.click())
        page.wait_for_timeout(700)
        step("budgets", lambda: page.get_by_text("Budgets", exact=True).last.click())
        page.wait_for_timeout(800)
        shot(page, "30_budgets.png")
        step("budget form", lambda: page.get_by_text("Add a budget").click())
        page.wait_for_timeout(700)
        shot(page, "31_budget_form.png")
        step("close budget form", lambda: page.get_by_label("Close").last.click())
        page.wait_for_timeout(500)
        step("budget edit", lambda: page.get_by_text("Food & Drink", exact=True).last.click())
        page.wait_for_timeout(700)
        shot(page, "32_budget_edit.png")
        step("close budget edit", lambda: page.get_by_label("Close").last.click())
        page.wait_for_timeout(500)
        step("back budgets", lambda: page.get_by_label("Go back").last.click())
        page.wait_for_timeout(600)

        # --- Goals ---
        step("goals", lambda: page.get_by_text("Savings goals", exact=True).last.click())
        page.wait_for_timeout(800)
        shot(page, "33_goals.png")
        step("add money", lambda: page.get_by_text("Add money").first.click())
        page.wait_for_timeout(700)
        shot(page, "34_goal_contribute.png")
        step("quick amount", lambda: page.get_by_text("UGX 50,000", exact=True).last.click())
        page.wait_for_timeout(300)
        step("confirm contribution", lambda: page.get_by_text("Add to goal").click())
        page.wait_for_timeout(900)
        shot(page, "35_goals_after.png")
        step("back goals", lambda: page.get_by_label("Go back").last.click())
        page.wait_for_timeout(600)

        # --- Transactions ---
        step("all transactions", lambda: page.get_by_text("All transactions", exact=True).last.click())
        page.wait_for_timeout(800)
        shot(page, "36_transactions.png")
        step("search", lambda: page.get_by_placeholder("Search notes, categories, wallets…").fill("food"))
        page.wait_for_timeout(700)
        shot(page, "37_transactions_search.png")
        step("tx detail", lambda: page.get_by_text("Food & Drink").first.click())
        page.wait_for_timeout(800)
        shot(page, "38_tx_detail.png")
        step("close tx detail", lambda: page.get_by_label("Close").last.click())
        page.wait_for_timeout(500)
        step("back transactions", lambda: page.get_by_label("Go back").last.click())
        page.wait_for_timeout(600)

        # --- Bills: mark Umeme paid ---
        step("bills", lambda: page.get_by_text("Bills", exact=True).last.click())
        page.wait_for_timeout(800)
        step("mark paid", lambda: page.get_by_text("Mark paid").first.click())
        page.wait_for_timeout(900)
        shot(page, "39_bills_paid.png")
        step("back bills", lambda: page.get_by_label("Go back").last.click())
        page.wait_for_timeout(600)

        # --- SMS: confirm pending alert ---
        step("sms capture", lambda: page.get_by_text("SMS capture", exact=True).last.click())
        page.wait_for_timeout(800)
        step("confirm sms", lambda: page.get_by_text("Confirm", exact=True).first.click())
        page.wait_for_timeout(900)
        shot(page, "40_sms_confirmed.png")
        step("back sms", lambda: page.get_by_label("Go back").last.click())
        page.wait_for_timeout(600)

        # --- Dark mode ---
        step("settings", lambda: page.get_by_text("Settings", exact=True).last.click())
        page.wait_for_timeout(700)
        step("dark mode", lambda: page.get_by_text("Dark", exact=True).last.click())
        page.wait_for_timeout(700)
        shot(page, "41_settings_dark.png")
        step("back settings", lambda: page.get_by_label("Go back").last.click())
        page.wait_for_timeout(600)
        shot(page, "42_more_dark.png")
        step("home tab", lambda: page.get_by_label("Home").last.click())
        page.wait_for_timeout(800)
        shot(page, "43_home_dark.png")
        step("insights tab", lambda: page.get_by_label("Insights").last.click())
        page.wait_for_timeout(800)
        shot(page, "44_insights_dark.png")
        step("wallets tab", lambda: page.get_by_label("Wallets").last.click())
        page.wait_for_timeout(700)
        step("add wallet", lambda: page.get_by_label("Add wallet").last.click())
        page.wait_for_timeout(700)
        shot(page, "45_wallet_form_dark.png")

        browser.close()
    server.shutdown()
    print("\n".join(log))
    print("--- console ---")
    print("\n".join(errors) if errors else "NO CONSOLE ERRORS")


if __name__ == "__main__":
    main()
