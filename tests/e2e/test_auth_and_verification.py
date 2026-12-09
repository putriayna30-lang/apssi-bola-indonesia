import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright

BASE_URL = os.environ.get("E2E_BASE_URL", "http://localhost:8080")
SCREENSHOTS = Path(__file__).parent / "screenshots"
SCREENSHOTS.mkdir(parents=True, exist_ok=True)


async def test_public_pages_navigation():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 800})
        page = await context.new_page()

        print("[E2E] 1. Menguji halaman Beranda...")
        await page.goto(f"{BASE_URL}/", wait_until="domcontentloaded")
        await page.screenshot(path=str(SCREENSHOTS / "1_homepage.png"))
        assert "APSSI" in await page.title() or await page.locator("text=Sepakbola").count() > 0

        print("[E2E] 2. Menguji halaman Verifikasi Publik...")
        await page.goto(f"{BASE_URL}/verifikasi", wait_until="domcontentloaded")
        await page.screenshot(path=str(SCREENSHOTS / "2_verifikasi.png"))
        assert await page.locator("input").count() > 0

        print("[E2E] 3. Menguji halaman Auth...")
        await page.goto(f"{BASE_URL}/auth", wait_until="domcontentloaded")
        await page.screenshot(path=str(SCREENSHOTS / "3_auth.png"))
        assert await page.locator("text=Masuk").count() > 0

        print("[E2E] 4. Menguji halaman Match Center Publik...")
        await page.goto(f"{BASE_URL}/kompetisi", wait_until="domcontentloaded")
        await page.screenshot(path=str(SCREENSHOTS / "4_kompetisi.png"))
        assert await page.locator("text=Match Center").count() > 0 or await page.locator("text=Jadwal").count() > 0

        await browser.close()
        print("[E2E] Seluruh pengujian navigasi publik LULUS!")


if __name__ == "__main__":
    asyncio.run(test_public_pages_navigation())
