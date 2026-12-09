import subprocess
import sys
from pathlib import Path


def main():
    e2e_dir = Path(__file__).parent
    tests = [
        e2e_dir / "test_auth_and_verification.py",
    ]

    print("==================================================")
    print("      MEMULAI SUITE E2E BROWSER APSSI-BOLAID      ")
    print("==================================================")

    failed = False
    for test in tests:
        print(f"\nMenjalankan: {test.name}")
        result = subprocess.run([sys.executable, str(test)])
        if result.returncode != 0:
            print(f"[GAGAL] {test.name} keluar dengan kode {result.returncode}")
            failed = True
        else:
            print(f"[SUKSES] {test.name} selesai dengan baik.")

    if failed:
        sys.exit(1)
    else:
        print("\n[SELESAI] Seluruh skenario E2E Playwright berhasil dijalankan!")


if __name__ == "__main__":
    main()
